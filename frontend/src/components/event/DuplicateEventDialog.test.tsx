// @vitest-environment jsdom
import {fireEvent, render} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import type {EventDto} from '@api/types.gen'
import {DuplicateEventDialog} from './DuplicateEventDialog'

vi.mock('react-i18next', () => ({
    useTranslation: () => ({t: (key: string) => key, i18n: {language: 'de'}}),
}))
vi.mock('@components/ui', () => ({TextLink: () => null}))
vi.mock('@tanstack/react-router', () => ({useNavigate: () => vi.fn()}))
vi.mock('@contexts/user/UserContext', () => ({useUser: () => ({checkPrivilege: () => true})}))
vi.mock('@utils/hooks.ts', () => ({useFeedback: () => ({})}))
const duplicate = vi.hoisted(() => vi.fn())
vi.mock('@api/sdk.gen.ts', () => ({duplicateEvent: duplicate}))

it('behält den eigenen Namen und folgt nur auf Wunsch wieder dem Termin', () => {
    const source = {
        id: 'a',
        name: 'Regatta 2020',
        firstEventDay: '2020-08-08',
        lastEventDay: '2020-08-09',
    } as EventDto
    const view = render(<DuplicateEventDialog source={source} onClose={vi.fn()} />)
    try {
        const name = view.getByRole('textbox') as HTMLInputElement
        const date = view.getByLabelText('duplicateEvent.firstDay')
        expect(name.value).toBe('Regatta 2021')
        fireEvent.change(name, {target: {value: 'Sommercup'}})
        fireEvent.change(date, {target: {value: '2027-08-14'}})
        expect(name.value).toBe('Sommercup')
        fireEvent.click(view.getByText('duplicateEvent.useSuggestion'))
        expect(name.value).toBe('Regatta 2027')
        fireEvent.change(date, {target: {value: '2028-08-12'}})
        expect(name.value).toBe('Regatta 2028')
        fireEvent.click(view.getByText('duplicateEvent.restoreName'))
        expect(name.value).toBe('Sommercup')
    } finally {
        view.unmount()
    }
})

it.each([403, 409, 500, 422])(
    'behandelt Fehler %i beim Kopieren mit Team ohne automatischen zweiten Versuch',
    async status => {
        duplicate.mockReset().mockResolvedValue({error: {status: {value: status}}})
        const source = {
            id: 'a',
            name: 'Regatta 2020',
            firstEventDay: '2020-08-08',
            lastEventDay: '2020-08-09',
        } as EventDto
        const view = render(<DuplicateEventDialog source={source} onClose={vi.fn()} />)
        try {
            fireEvent.click(view.getByText('duplicateEvent.purpose.rehearsal.label'))
            const submit = view.getByText('duplicateEvent.submit')
            fireEvent.click(submit)
            const teamProblem = status === 403 || status === 409
            await view.findByText(teamProblem ? 'duplicateEvent.errorTeam' : 'duplicateEvent.error')
            const before = duplicate.mock.calls[0][0].body
            expect(before.parts).toContain('TEAM')
            const remove = view.queryByText('duplicateEvent.removeTeam')
            if (teamProblem) {
                fireEvent.click(remove!)
                expect(duplicate).toHaveBeenCalledTimes(1)
                expect(view.queryByText('duplicateEvent.errorTeam')).toBeNull()
                fireEvent.click(submit)
                await view.findByText('duplicateEvent.error')
                expect(duplicate.mock.calls[1][0].body).toEqual({
                    ...before,
                    parts: before.parts.filter((part: string) => part !== 'TEAM'),
                })
            } else expect(remove).toBeNull()
        } finally {
            view.unmount()
        }
    },
)

it('zeigt zur ausgewählten Vorlage genau eine Erklärung und sendet beim Wechsel nichts', () => {
    duplicate.mockReset()
    const source = {id: 'a', name: 'Regatta', firstEventDay: '2027-08-08'} as EventDto
    const view = render(<DuplicateEventDialog source={source} onClose={vi.fn()} />)
    try {
        for (const purpose of ['rehearsal', 'custom', 'nextYear']) {
            const radio = view.getByRole('radio', {
                name: 'duplicateEvent.purpose.' + purpose + '.label',
            })
            fireEvent.click(radio)
            expect((radio as HTMLInputElement).checked).toBe(true)
            expect(
                view.getAllByText(/^duplicateEvent\.purpose\..*\.hint$/).map(el => el.textContent),
            ).toEqual(['duplicateEvent.purpose.' + purpose + '.hint'])
        }
        expect(duplicate).not.toHaveBeenCalled()
    } finally {
        view.unmount()
    }
})
