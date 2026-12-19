// @vitest-environment jsdom
import {createElement} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import {browserStore} from '@utils/navigation/lastEvent'
import {personalChecks} from './personalChecks'
import {PersonalChecklist} from './PersonalChecklist'
import {EVENT_APPS} from './eventApps'

vi.mock('@utils/navigation/lastEvent', () => ({browserStore: vi.fn(() => null)}))
vi.mock('react-i18next', () => ({useTranslation: () => ({t: (key: string) => key})}))
vi.mock('@components/event/apps/AreaButton', () => ({default: () => null}))
it('beschränkt die Checkliste bei einem Rollenwechsel auf sichtbare Bereiche', () => {
    const office = EVENT_APPS.find(a => a.id === 'raceOffice')!
    const list = (id: string) =>
        createElement(PersonalChecklist, {
            eventId: 'e',
            userId: 'u',
            apps: [{...office, visibleAreas: office.areas.filter(a => a.id === id)}],
        })
    const view = render(list('planning'))
    try {
        fireEvent.click(view.getByRole('button'))
        fireEvent.click(view.getByRole('checkbox', {name: 'personalChecks.planning'}))
        view.rerender(list('cash'))
        expect(view.queryByText('personalChecks.planning')).toBeNull()
        expect(
            (view.getByRole('checkbox', {name: 'personalChecks.cash'}) as HTMLInputElement).checked,
        ).toBe(false)
        view.rerender(list('planning'))
        expect((view.getByRole('checkbox') as HTMLInputElement).checked).toBe(true)
    } finally {
        view.unmount()
    }
})

it('übernimmt Änderungen anderer Fenster für dasselbe Konto und dieselbe Veranstaltung', () => {
    const data = new Map<string, string>()
    const store = {
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key, value),
        removeItem: (key: string) => data.delete(key),
    }
    const notify = (key: string) =>
        fireEvent(window, Object.assign(new Event('storage'), {key, storageArea: store}))
    vi.mocked(browserStore).mockReturnValue(store)
    const office = EVENT_APPS.find(a => a.id === 'raceOffice')!
    const checks = personalChecks(store, 'u', 'e')
    const key = checks.key('planning')
    const view = render(
        createElement(PersonalChecklist, {
            eventId: 'e',
            userId: 'u',
            apps: [{...office, visibleAreas: office.areas.filter(a => a.id === 'planning')}],
        }),
    )
    try {
        fireEvent.click(view.getByRole('button'))
        const box = view.getByRole('checkbox') as HTMLInputElement
        fireEvent.click(box)
        expect(box.checked).toBe(true)
        store.removeItem(key)
        notify(key)
        expect(box.checked).toBe(false)
        store.setItem(key, '1')
        notify(key)
        expect(box.checked).toBe(true)
    } finally {
        view.unmount()
        store.removeItem(key)
        vi.mocked(browserStore).mockReturnValue(null)
    }
})
