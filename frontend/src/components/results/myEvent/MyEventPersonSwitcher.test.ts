// @vitest-environment jsdom
import {createElement} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {it, expect, vi} from 'vitest'
import {MyEventPersonSwitcher} from './MyEventPersonSwitcher'
vi.mock('react-i18next', () => ({useTranslation: () => ({t: (key: string) => key})}))
it('trennt die Auswahl vom Entfernen und behält das Entfernen beim letzten Band', () => {
    const codes = ['Anna', 'Bo'].map(displayName => ({
        displayName,
        eventId: 'e',
        qrCode: 'id-' + displayName,
    }))
    const onRemove = vi.fn(),
        onSelect = vi.fn()
    const props = {codes, activeQrCode: 'id-Anna', onSelect, onRemove}
    const view = render(createElement(MyEventPersonSwitcher, props))
    try {
        fireEvent.click(view.getByRole('button', {name: 'Anna'}))
        expect(onSelect).not.toHaveBeenCalled()
        fireEvent.click(view.getByRole('button', {name: 'Bo'}))
        expect(onSelect).toHaveBeenCalledWith('id-Bo')
        expect(onRemove).not.toHaveBeenCalled()
        view.rerender(
            createElement(MyEventPersonSwitcher, {
                ...props,
                codes: codes.slice(1),
                activeQrCode: 'id-Bo',
            }),
        )
        expect(view.getByRole('button').getAttribute('aria-label')).toBe('myEvent.remove: Bo')
        fireEvent.click(view.getByRole('button'))
        expect(onRemove).toHaveBeenCalledWith('id-Bo')
    } finally {
        view.unmount()
    }
})
