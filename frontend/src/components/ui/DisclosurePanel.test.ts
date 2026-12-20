import {DisclosureGroup} from './DisclosureGroup'
import {useDisclosureState} from './useDisclosureState'
// @vitest-environment jsdom
import {createElement} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {expect, it} from 'vitest'
import {DisclosurePanel} from './DisclosurePanel'

function Panel({title}: {title: string}) {
    const [open, setOpen] = useDisclosureState()
    return createElement(DisclosurePanel, {
        title,
        open,
        onChange: setOpen,
        children: createElement('span', null, 'Inhalt ' + title),
    })
}
it('verknüpft mehrere Schalter eindeutig und entfernt geschlossene Inhalte', () => {
    const view = render(
        createElement(
            'form',
            null,
            createElement(Panel, {title: 'Büro'}),
            createElement(Panel, {title: 'Runden'}),
        ),
    )
    try {
        const office = view.getByRole('button', {name: 'Büro'})
        const rounds = view.getByRole('button', {name: 'Runden'})
        const target = document.getElementById(office.getAttribute('aria-controls')!)
        expect(office.getAttribute('type')).toBe('button')
        expect(target?.hidden).toBe(true)
        expect(view.queryByText('Inhalt Büro')).toBeNull()
        fireEvent.click(office)
        expect(office.getAttribute('aria-expanded')).toBe('true')
        expect(rounds.getAttribute('aria-expanded')).toBe('false')
        expect(target?.hidden).toBe(false)
        expect(target?.textContent).toBe('Inhalt Büro')
        fireEvent.click(office)
        expect(target?.hidden).toBe(true)
        expect(target?.childElementCount).toBe(0)
    } finally {
        view.unmount()
    }
})

it('hält nur einen Prüfbereich offen und entfernt dessen Inhalte beim Wechsel', () => {
    const view = render(
        createElement(DisclosureGroup, {
            children: [
                createElement(Panel, {key: 'a', title: 'Büro'}),
                createElement(Panel, {key: 'b', title: 'Runden'}),
            ],
        }),
    )
    try {
        const office = view.getByRole('button', {name: 'Büro'})
        const rounds = view.getByRole('button', {name: 'Runden'})
        fireEvent.click(office)
        expect(view.getByText('Inhalt Büro')).toBeTruthy()
        fireEvent.click(rounds)
        expect(view.queryByText('Inhalt Büro')).toBeNull()
        expect(office.getAttribute('aria-expanded')).toBe('false')
        expect(view.getByText('Inhalt Runden')).toBeTruthy()
        fireEvent.click(rounds)
        expect(view.queryByText('Inhalt Runden')).toBeNull()
    } finally {
        view.unmount()
    }
})

it('wechselt mit Pfeiltasten nur den Fokus und lässt den geöffneten Bereich stehen', () => {
    const view = render(
        createElement(DisclosureGroup, {
            children: ['A', 'B', 'C'].map(title => createElement(Panel, {title, key: title})),
        }),
    )
    try {
        const [a, b, c] = view.getAllByRole('button')
        fireEvent.click(a)
        a.focus()
        for (const [key, target] of [
            ['ArrowLeft', c],
            ['ArrowDown', a],
            ['ArrowRight', b],
            ['End', c],
            ['Home', a],
        ] as const) {
            fireEvent.keyDown(document.activeElement!, {key})
            expect(document.activeElement).toBe(target)
        }
        fireEvent.keyDown(a, {key: 'ArrowRight', altKey: true})
        expect(document.activeElement).toBe(a)
        expect(a.getAttribute('aria-expanded')).toBe('true')
    } finally {
        view.unmount()
    }
})

it('schließt den eigenen Prüfbereich mit Escape und setzt den Fokus zurück', () => {
    const view = render(
        createElement(DisclosureGroup, {children: createElement(Panel, {title: 'Kasse'})}),
    )
    try {
        const heading = view.getByRole('button')
        fireEvent.click(heading)
        const content = view.getByText('Inhalt Kasse')
        const input = document.createElement('input')
        content.append(input)
        fireEvent.keyDown(input, {key: 'Escape'})
        expect(heading.getAttribute('aria-expanded')).toBe('true')
        fireEvent.keyDown(content, {key: 'Escape'})
        expect(heading.getAttribute('aria-expanded')).toBe('false')
        expect(document.activeElement).toBe(heading)
    } finally {
        view.unmount()
    }
})
