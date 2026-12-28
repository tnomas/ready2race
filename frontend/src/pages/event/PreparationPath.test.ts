// @vitest-environment jsdom
import {createElement} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import type {EventDto} from '@api/types.gen'
import {PreparationPath} from './PreparationPath'

vi.mock('react-i18next', () => ({useTranslation: () => ({t: (key: string) => key})}))
vi.mock('@components/ui', () => ({ButtonLink: 'a', TextLink: 'a', visuallyHiddenSx: {}}))
vi.mock('@contexts/user/UserContext', () => ({useUser: () => ({checkPrivilege: () => true})}))
vi.mock('../../learn/useGuideSource', () => ({useGuideSource: () => ({data: null})}))
vi.mock('../../learn/usePreparationSteps', () => ({
    usePreparationRights: () => ({setup: true}),
    usePreparationPresentation: () => ({
        present: ({id}: {id: string}) => ({name: id, link: {href: '/' + id}}),
    }),
}))

it('zeigt den nächsten Schritt direkt und klappt die Liste beim Veranstaltungswechsel wieder ein', () => {
    const path = (id: string) =>
        createElement(PreparationPath, {event: {id, published: false} as EventDto, days: []})
    const view = render(path('a'))
    try {
        const toggle = view.getByRole('button', {name: 'learning.guide.progress'})
        expect(view.getByText('prepPath.go.days').getAttribute('href')).toBe('/days')
        expect(view.queryByRole('list')).toBeNull()
        fireEvent.click(toggle)
        expect(view.getByRole('list').id).toBe(toggle.getAttribute('aria-controls'))
        expect(view.getAllByRole('listitem')).toHaveLength(2)
        expect(toggle.getAttribute('aria-expanded')).toBe('true')
        view.rerender(path('b'))
        expect(view.queryByRole('list')).toBeNull()
        expect(toggle.getAttribute('aria-expanded')).toBe('false')
    } finally {
        view.unmount()
    }
})
