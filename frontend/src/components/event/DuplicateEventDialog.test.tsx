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
vi.mock('@api/sdk.gen.ts', () => ({duplicateEvent: vi.fn()}))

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
