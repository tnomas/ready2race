// @vitest-environment jsdom
import {createElement, type ReactNode} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import type {EventDto, Privilege} from '@api/types.gen'
import {hasPrivilege, privilegeScope} from '@authorization/access'
import {
    readEventGlobal,
    readInvoiceGlobal,
    createInvoiceGlobal,
    updateInvoiceGlobal,
    readRegistrationGlobal,
    updateRegistrationGlobal,
} from '@authorization/privileges'
import {startPageRedirect, visibleEventApps, type EventAppAccess} from './eventApps'
import {EventChecks} from './EventChecks'

const {bank, contact, numbers} = vi.hoisted(() => {
    const reply = (data: unknown) =>
        vi.fn(async () => ({data, response: new Response(null, {status: 200})}))
    return {bank: reply({}), contact: reply({}), numbers: reply([])}
})
vi.mock('@api/sdk.gen', () => ({
    getEvent: async () => ({data: {id: 'e'}, response: new Response()}),
    getRegistrationsWithoutTeamNumber: numbers,
    getOpenRequirementSummary: async () => ({data: {active: 0}, response: new Response()}),
    getAssignedBankAccount: bank,
    getAssignedContact: contact,
    getDocumentTemplateTypes: async () => ({data: [], response: new Response()}),
    getGapDocumentTemplateTypes: vi.fn(),
}))
vi.mock('react-i18next', () => ({
    useTranslation: () => ({i18n: {language: 'de'}, t: (key: string) => key}),
}))
vi.mock('@tanstack/react-router', () => ({
    useLocation: () => ({href: '/event/e?tab=invoices'}),
    useRouter: () => ({basepath: '/'}),
}))
vi.mock('@components/ui', async () => ({
    DisclosurePanel: (await import('@components/ui/DisclosurePanel')).DisclosurePanel,
    TextLink: ({
        children,
        search,
        params,
    }: {
        children: ReactNode
        search?: {focus?: string; from?: string}
        params?: {section?: string}
    }) =>
        createElement(
            'a',
            {
                'data-section': params?.section,
                'data-focus': search?.focus,
                'data-from': search?.from,
            },
            children,
        ),
}))
vi.mock('@components/event/apps/AreaButton', () => ({default: () => null}))
vi.mock('@utils/navigation/lastEvent', () => ({browserStore: () => null}))
let user: EventAppAccess & {id: string}
vi.mock('@contexts/user/UserContext', () => ({useUser: () => user}))
function open(grants: Privilege[]) {
    vi.clearAllMocks()
    const rights = [readEventGlobal, ...grants].map((p, i) => ({...p, id: String(i)}))
    user = {
        id: 'u',
        loggedIn: true,
        activeApps: ['raceOffice'],
        checkPrivilege: p => hasPrivilege(rights, p),
        getPrivilegeScope: (a, r) => privilegeScope(rights, a, r),
    }
    const view = render(
        createElement(EventChecks, {event: {id: 'e'} as EventDto, apps: visibleEventApps(user)}),
    )
    expect(bank).not.toHaveBeenCalled()
    expect(numbers).not.toHaveBeenCalled()
    fireEvent.click(view.getByRole('button', {name: 'officeCheck.title'}))
    return view
}
it('führt die Kasse bei fehlenden Angaben zur einzelnen Einstellung mit Rückweg', async () => {
    const v = open([
        readInvoiceGlobal,
        createInvoiceGlobal,
        updateInvoiceGlobal,
        readRegistrationGlobal,
    ])
    try {
        expect(startPageRedirect(user)?.id).toBe('cash')
        await v.findByText('officeCheck.noBank')
        for (const field of ['bankAccount', 'contact', 'invoiceTemplate']) {
            const link = v.getByText('settings.raceOffice.' + field + '.label')
            expect(link.dataset.section).toBe('cash')
            expect(link.dataset.focus).toBe('cash.' + field)
            expect(link.dataset.from).toBe('/event/e?tab=invoices')
        }
        expect(bank).toHaveBeenCalledWith(expect.objectContaining({query: {event: 'e'}}))
        expect(v.queryByText('officeCheck.setDeadline')).toBeNull()
    } finally {
        v.unmount()
    }
})
it('lädt für die Meldestelle keine Kontodaten', async () => {
    const v = open([readRegistrationGlobal, updateRegistrationGlobal])
    try {
        expect(startPageRedirect(user)?.id).toBe('registrations')
        await v.findByText('officeCheck.noMissingNumbers')
        expect(bank).not.toHaveBeenCalled()
        expect(contact).not.toHaveBeenCalled()
        expect(v.queryByText('officeCheck.cash')).toBeNull()
    } finally {
        v.unmount()
    }
})
it('zeigt mit Leserecht keine Links zur Bearbeitung der Kasse', async () => {
    const v = open([readInvoiceGlobal])
    try {
        await v.findByText('officeCheck.noBank')
        expect(v.queryByText('settings.raceOffice.bankAccount.label')).toBeNull()
        expect(v.queryByText('officeCheck.editCash')).toBeNull()
    } finally {
        v.unmount()
    }
})

it('wiederholt nach einem Ausfall nur die fehlende Abfrage und zeigt danach den Stand', async () => {
    bank.mockRejectedValueOnce(new Error('offline'))
    const v = open([readInvoiceGlobal, updateInvoiceGlobal])
    try {
        const retry = await v.findByRole('button', {name: 'officeCheck.retryFailed'})
        expect(v.queryByText('officeCheck.oldest')).toBeNull()
        fireEvent.click(retry)
        await v.findByText('officeCheck.oldest')
        expect(bank).toHaveBeenCalledTimes(2)
        expect(contact).toHaveBeenCalledTimes(1)
        expect(numbers).not.toHaveBeenCalled()
    } finally {
        v.unmount()
    }
})
