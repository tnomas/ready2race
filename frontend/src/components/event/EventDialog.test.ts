// @vitest-environment jsdom
import {createElement, useEffect} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import type {EventDto} from '@api/types.gen'
import type {UseFormReturn} from 'react-hook-form-mui'
import type {EventCreateForm} from './eventCreateRequest'
import EventDialog from './EventDialog'

const {save, showDraft} = vi.hoisted(() => ({save: vi.fn(), showDraft: vi.fn()}))
vi.mock('@api/sdk.gen.ts', () => ({addEvent: save}))
vi.mock('react-i18next', () => ({useTranslation: () => ({t: (key: string) => key})}))
vi.mock('@contexts/user/UserContext', () => ({useUser: () => ({checkPrivilege: () => false})}))
vi.mock('@tanstack/react-router', () => ({useNavigate: () => vi.fn()}))
vi.mock('@components/ui', () => ({TextLink: () => null}))
vi.mock('@components/form/input/FormInputText.tsx', () => ({FormInputText: () => null}))
vi.mock('@components/form/input/FormInputSelect.tsx', () => ({FormInputSelect: () => null}))
vi.mock('@components/form/input/FormInputCheckbox.tsx', () => ({FormInputCheckbox: () => null}))
vi.mock('@components/EntityDialog.tsx', () => ({
    default: function Draft({
        onOpen,
        formContext,
    }: {
        onOpen: () => void
        formContext: UseFormReturn<EventCreateForm>
    }) {
        useEffect(() => {
            onOpen()
            showDraft(formContext.getValues())
        }, [onOpen, formContext])
        return null
    },
}))

it('öffnet nach der Auswahl nur einen Entwurf und verwirft die Auswahl beim Schließen', () => {
    const source = {
        id: 'a',
        name: 'Regatta',
        description: 'Vorjahr',
        location: 'Kiel',
        apps: ['timing', 'material'],
    } as EventDto
    const dialog = (open: boolean) =>
        createElement(EventDialog, {
            entity: source,
            entityName: 'Regatta',
            dialogIsOpen: open,
            closeDialog: vi.fn(),
            reloadData: vi.fn(),
        })
    const view = render(dialog(true))
    try {
        const toggle = (name: string) => view.getByRole('checkbox', {name}) as HTMLInputElement
        expect(toggle('event.description').checked).toBe(false)
        fireEvent.click(toggle('event.description'))
        fireEvent.click(toggle('event.location'))
        fireEvent.click(toggle('settings.create.apps'))
        fireEvent.click(view.getByRole('button', {name: 'common.next'}))
        expect(showDraft).toHaveBeenLastCalledWith(
            expect.objectContaining({name: '', description: 'Vorjahr', location: '', apps: []}),
        )
        expect(save).not.toHaveBeenCalled()
        view.rerender(dialog(false))
        view.rerender(dialog(true))
        expect(toggle('event.description').checked).toBe(false)
        expect(toggle('event.location').checked).toBe(true)
        fireEvent.click(toggle('apps.ids.timing.name'))
        expect(toggle('apps.ids.material.name').checked).toBe(true)
        fireEvent.click(view.getByRole('button', {name: 'common.next'}))
        expect(showDraft).toHaveBeenLastCalledWith(expect.objectContaining({apps: ['material']}))
        expect(save).not.toHaveBeenCalled()
    } finally {
        view.unmount()
    }
})
