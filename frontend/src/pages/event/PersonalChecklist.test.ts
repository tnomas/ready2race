// @vitest-environment jsdom
import {createElement} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import {browserStore} from '@utils/navigation/lastEvent'
import {personalChecks} from './personalChecks'
import {PersonalChecklist} from './PersonalChecklist'
import {EVENT_APPS} from './eventApps'

vi.mock('@utils/navigation/lastEvent', () => ({browserStore: vi.fn(() => null)}))
vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, values?: {label: string; remaining: number}) =>
            key === 'personalChecks.scopeLabel' && values
                ? values.label + '-' + values.remaining
                : key,
    }),
}))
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

it('filtert offene Aufgaben und macht abgehakte Aufgaben wieder zugänglich', () => {
    const office = EVENT_APPS.find(a => a.id === 'raceOffice')!
    const view = render(
        createElement(PersonalChecklist, {
            eventId: 'e',
            userId: 'u',
            apps: [{...office, visibleAreas: office.areas.slice(0, 2)}],
        }),
    )
    try {
        fireEvent.click(view.getByRole('button'))
        const filter = view.getByRole('button', {name: /personalChecks.onlyOpen/})
        fireEvent.click(filter)
        view.getAllByRole('checkbox')[0].focus()
        fireEvent.click(view.getAllByRole('checkbox')[0])
        expect(document.activeElement).toBe(view.getByRole('checkbox'))
        expect(view.getAllByRole('checkbox')).toHaveLength(1)
        fireEvent.click(view.getByRole('checkbox'))
        expect(document.activeElement).toBe(filter)
        expect(view.getByText('personalChecks.allDone')).toBeTruthy()
        fireEvent.click(view.getByRole('button', {name: 'personalChecks.undo'}))
        const restored = view.getByRole('checkbox')
        expect(document.activeElement).toBe(restored)
        expect(view.queryByText('personalChecks.allDone')).toBeNull()
        fireEvent.click(restored)
        fireEvent.click(filter)
        expect(view.getAllByRole('checkbox', {checked: true})).toHaveLength(2)
    } finally {
        view.unmount()
    }
})

it('filtert nach App und fällt beim Entzug der Rolle auf die sichtbaren Aufgaben zurück', () => {
    const apps = EVENT_APPS.filter(app => app.id === 'raceOffice' || app.id === 'timing').map(
        app => ({...app, visibleAreas: app.areas.slice(0, 1)}),
    )
    const list = (count: number) =>
        createElement(PersonalChecklist, {
            eventId: 'scope',
            userId: 'u',
            apps: apps.slice(0, count),
        })
    const view = render(list(2))
    try {
        fireEvent.click(view.getByRole('button'))
        const input = view.getByRole('combobox').parentElement!.querySelector('input')!
        expect(view.getByRole('combobox').textContent).toContain('personalChecks.allApps-2')
        fireEvent.change(input, {target: {value: 'timing'}})
        expect(view.getByRole('combobox').textContent).toContain(apps[1].nameKey + '-1')
        fireEvent.click(view.getByRole('checkbox'))
        expect(view.getByRole('combobox').textContent).toContain(apps[1].nameKey + '-0')
        expect(view.getAllByRole('checkbox')).toHaveLength(1)
        expect(view.getByText('personalChecks.' + apps[1].visibleAreas[0].id)).toBeTruthy()
        view.rerender(list(1))
        expect(view.queryByRole('combobox')).toBeNull()
        expect(view.getByText('personalChecks.' + apps[0].visibleAreas[0].id)).toBeTruthy()
    } finally {
        view.unmount()
    }
})
