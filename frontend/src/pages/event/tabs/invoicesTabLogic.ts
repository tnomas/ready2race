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
