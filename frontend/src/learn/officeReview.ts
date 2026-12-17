import type {Privilege} from '@api/types.gen'
import {
    readEventGlobal,
    readRegistrationGlobal,
    readInvoiceGlobal,
    updateInvoiceGlobal,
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
