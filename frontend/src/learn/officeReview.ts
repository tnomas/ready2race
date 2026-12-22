import type {Privilege} from '@api/types.gen'
import {
    readEventGlobal,
    readRegistrationGlobal,
    readInvoiceGlobal,
    updateInvoiceGlobal,
    updateRegistrationGlobal,
    updateResultGlobal,
} from '@authorization/privileges'
import type {
    AssignedBankAccountDto,
    AssignedContactInformationDto,
    EventDto,
    RegistrationInvoiceType,
} from '@api/types.gen'
import {payeeState} from '@components/event/settings/payeeLogic'
import {invoiceDeadlineProblem} from '../pages/event/tabs/invoicesTabLogic'

export function officeAccess(
    areas: readonly string[],
    challenge: boolean,
    can: (privilege: Privilege) => boolean,
) {
    const enabled = can(readEventGlobal) && !challenge
    return {
        entries: enabled && areas.includes('registrations') && can(readRegistrationGlobal),
        cash:
            enabled &&
            areas.includes('cash') &&
            (can(readInvoiceGlobal) || can(updateInvoiceGlobal)),
        results: enabled && areas.includes('results') && can(updateResultGlobal),
    }
}

export function cashChecks(
    event: EventDto,
    bank: AssignedBankAccountDto,
    contact: AssignedContactInformationDto,
    now = Date.now(),
) {
    const missing: ('noBank' | 'noContact')[] = []
    if (!payeeState(bank).effective) missing.push('noBank')
    if (!payeeState(contact).effective) missing.push('noContact')
    const types: RegistrationInvoiceType[] = event.hasLateRegistrations
        ? ['REGULAR', 'LATE']
        : ['REGULAR']
    const deadlines = types.map(type => {
        const produced = type === 'REGULAR' ? event.invoicesProduced : event.lateInvoicesProduced
        const problem = invoiceDeadlineProblem(type, event, now)
        const state = produced
            ? ('produced' as const)
            : problem === 'MISSING_DEADLINE'
              ? ('missingDeadline' as const)
              : problem
                ? ('ongoing' as const)
                : ('closed' as const)
        return {type, state}
    })
    return {missing, deadlines}
}

export function deadlineAction(
    billing: ReturnType<typeof cashChecks>,
    entries: boolean,
    can: (privilege: Privilege) => boolean,
) {
    if (!billing.deadlines.some(d => d.state === 'missingDeadline')) return null
    return entries && can(updateRegistrationGlobal)
        ? ('setDeadline' as const)
        : ('askRegistration' as const)
}

type OfficeSource = {
    pending: boolean
    error: boolean
    stale: boolean
    asOf?: number
    reload: () => void
}

/** Gemeinsame Quellen wie die Veranstaltung nur einmal laden, auch wenn mehrere Prüfungen sie benötigen. */
export function officeRefresh(groups: OfficeSource[][]) {
    const sources = [...new Set(groups.flat())]
    const failed = sources.filter(s => s.error || s.stale)
    const retry = failed.filter(s => !s.pending)
    const pending = sources.some(s => s.pending)
    const disabled = failed.length ? !retry.length : pending
    const oldest =
        !failed.length && sources.length && sources.every(s => s.asOf !== undefined)
            ? Math.min(...sources.map(s => s.asOf!))
            : undefined
    return {
        pending,
        disabled,
        oldest,
        incomplete: failed.length > 0,
        refresh: () => {
            if (disabled) return
            for (const source of failed.length ? retry : sources) source.reload()
        },
    }
}
