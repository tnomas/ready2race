import type {EventDto, RegistrationInvoiceType} from '@api/types.gen.ts'

/**
 * Welches Zahlungsziel die Rechnungen eines Laufs „Rechnungen erstellen“ bekommen – dieselbe Wahl wie
 * im Server (`InvoiceService`: REGULAR → paymentDueBy, LATE → latePaymentDueBy). Ohne Ziel gilt dort
 * der Standard von 14 Tagen ab Erstellung; nur dann warnt der Dialog davor (Befund D-5).
 */
export const dueDateForInvoiceType = (
    type: RegistrationInvoiceType,
    event: Pick<EventDto, 'paymentDueBy' | 'latePaymentDueBy'>,
): string | undefined =>
    (type === 'REGULAR' ? event.paymentDueBy : event.latePaymentDueBy) ?? undefined

/** Der Rechnungslauf braucht einen abgelaufenen Meldeschluss, unabhängig vom Meldebeginn. */
export const invoiceDeadlineProblem = (
    type: RegistrationInvoiceType,
    event: Pick<EventDto, 'registrationAvailableTo' | 'lateRegistrationAvailableTo'>,
    now = Date.now(),
) => {
    const deadline = Date.parse(
        (type === 'REGULAR' ? event.registrationAvailableTo : event.lateRegistrationAvailableTo) ??
            '',
    )
    if (!Number.isFinite(deadline)) return 'MISSING_DEADLINE' as const
    return deadline > now ? ('EVENT_REGISTRATION_ONGOING' as const) : null
}

/**
 * Stand der Kasse in einem Satz mit dem nächsten Schritt. Die Reihenfolge ist die der Hindernisse:
 * erst was den Rechnungslauf verhindert, dann worauf er wartet, dann was er tut.
 */
export type CashStatusId =
    | 'test'
    | 'producing'
    | 'noBank'
    | 'noDeadline'
    | 'ongoing'
    | 'noRegistrations'
    | 'ready'
    | 'lateOpen'
    | 'lateReady'
    | 'done'

export type CashStatusFacts = Pick<
    EventDto,
    | 'registrationAvailableTo'
    | 'lateRegistrationAvailableTo'
    | 'invoicesProduced'
    | 'lateInvoicesProduced'
    | 'hasLateRegistrations'
> & {
    test: boolean
    registrationCount: number
    /** Ob eine Bankverbindung gilt (eigene oder Vorgabe); `null`, solange das lädt. */
    bankAccount: boolean | null
    /** Der Rechnungslauf arbeitet gerade. */
    producing: boolean
}

export function cashStatus(facts: CashStatusFacts, now = Date.now()): CashStatusId | null {
    if (facts.test) return 'test'
    if (facts.producing) return 'producing'
    if (facts.invoicesProduced) {
        if (facts.lateInvoicesProduced) return 'done'
        if (!facts.hasLateRegistrations) {
            // Läuft die Nachmeldung noch, können Nachmeldungen dazukommen.
            return invoiceDeadlineProblem('LATE', facts, now) === 'EVENT_REGISTRATION_ONGOING'
                ? 'lateOpen'
                : 'done'
        }
        return invoiceDeadlineProblem('LATE', facts, now) === null ? 'lateReady' : 'lateOpen'
    }
    if (facts.bankAccount === false) return 'noBank'
    const deadline = invoiceDeadlineProblem('REGULAR', facts, now)
    if (deadline === 'MISSING_DEADLINE') return 'noDeadline'
    if (deadline === 'EVENT_REGISTRATION_ONGOING') return 'ongoing'
    if (facts.registrationCount === 0) return 'noRegistrations'
    // Ohne Antwort zur Bankverbindung nichts behaupten.
    return facts.bankAccount === null ? null : 'ready'
}

/** Ob der Zustand etwas verlangt (`warning`), zum Handeln einlädt (`action`) oder nur berichtet. */
export const cashStatusTone = (id: CashStatusId): 'warning' | 'action' | 'info' =>
    id === 'noBank' || id === 'noDeadline' || id === 'test'
        ? 'warning'
        : id === 'ready' || id === 'lateReady'
          ? 'action'
          : 'info'
