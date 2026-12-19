// @vitest-environment jsdom
import {createElement} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import {PersonalChecklist} from './PersonalChecklist'
import {EVENT_APPS} from './eventApps'

vi.mock('@utils/navigation/lastEvent', () => ({browserStore: () => null}))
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
