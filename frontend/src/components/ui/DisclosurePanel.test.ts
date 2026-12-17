// @vitest-environment jsdom
import {createElement, useState} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {expect, it} from 'vitest'
import {DisclosurePanel} from './DisclosurePanel'

function Panel({title}: {title: string}) {
    const [open, setOpen] = useState(false)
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
