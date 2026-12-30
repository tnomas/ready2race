// @vitest-environment jsdom
import {fireEvent, render, within} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import {DayGroups} from './DayGroups'
vi.mock('react-i18next', () => ({
    useTranslation: () => ({t: () => 'dd.MM.yyyy', i18n: {language: 'de'}}),
}))
const a = {startTime: '2027-08-14T12:00:00'},
    b = {startTime: '2027-08-15T12:00:00'}
it('springt bei wiederkehrenden Tagen zum ersten Block und lässt offene Zeiten stehen', () => {
    const view = render(
        <DayGroups items={[b, a, b, {startTime: null}]} showDays>
            {items => <div>{items[0].startTime ?? 'offen'}</div>}
        </DayGroups>,
    )
    try {
        const buttons = within(view.getByRole('group')).getAllByRole('button')
        expect(buttons).toHaveLength(2)
        const headings = view.getAllByRole('heading')
        expect(headings.map(h => h.textContent)).toEqual(['15.08.2027', '14.08.2027', '15.08.2027'])
        const scroll = vi.fn()
        headings[0].scrollIntoView = scroll
        fireEvent.click(buttons[0])
        expect(document.activeElement).toBe(headings[0])
        expect(scroll).toHaveBeenCalledOnce()
        expect(view.getByText('offen')).toBeTruthy()
    } finally {
        view.unmount()
    }
})
it('spart die Navigation bei einem einzelnen Tag aus', () => {
    const view = render(
        <DayGroups items={[a, a]} showDays>
            {items => <div>{items.length}</div>}
        </DayGroups>,
    )
    try {
        expect(view.queryByRole('group')).toBeNull()
        expect(view.getByText('2')).toBeTruthy()
    } finally {
        view.unmount()
    }
})

it('unterscheidet auch in der Kurzform gleiche Kalendertage aus verschiedenen Jahren', () => {
    const view = render(
        <DayGroups items={[a, {startTime: '2028-08-14T12:00:00'}]} showDays program>
            {rows => <div>{rows.length}</div>}
        </DayGroups>,
    )
    try {
        for (const year of [2027, 2028]) {
            const button = view.getByRole('button', {name: new RegExp('14. August ' + year)})
            expect(button.textContent).toContain('14.08.' + year)
        }
    } finally {
        view.unmount()
    }
})

it('führt auch aus einem wiederkehrenden Tagesblock zur passenden Taste derselben Liste zurück', () => {
    const list = (
        <DayGroups items={[a, b, a]} showDays>
            {items => <div>{items.length}</div>}
        </DayGroups>
    )
    const view = render(
        <>
            {list}
            {list}
        </>,
    )
    try {
        const groups = view.getAllByRole('group')
        const keys = within(groups[1]).getAllByRole('button')
        const sections = view.container.querySelectorAll('section')
        for (const [section, key] of [
            [4, 1],
            [5, 0],
        ]) {
            const scroll = vi.fn()
            keys[key].scrollIntoView = scroll
            fireEvent.click(within(sections[section]).getByRole('button'))
            expect(document.activeElement).toBe(keys[key])
            expect(scroll).toHaveBeenCalledOnce()
        }
    } finally {
        view.unmount()
    }
})
