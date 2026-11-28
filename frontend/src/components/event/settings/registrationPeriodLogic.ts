/**
 * Der abgeleitete Satz der Gruppe „Meldezeitraum“ (Spec 4.3): was aus „Meldung ab“, „Meldeschluss“
 * und „Nachmeldung bis“ für die Vereine folgt. Dieselben Regeln wie das Meldeformular
 * (`getRegistrationState` in `utils/helpers.ts`): ohne „Meldung ab“ ist die Meldung geschlossen,
 * ohne Meldeschluss offen ohne Ende, Nachmeldung nur zwischen Meldeschluss und „Nachmeldung bis“.
 *
 * Die Zeitpunkte gehen als ISO-Text in die Parameter; die Zeile formatiert sie in ihrer Sprache.
 */
export type RegistrationPeriodInput = {from?: string; to?: string; lateTo?: string}

const BASE = 'settings.raceOffice.registrationPeriod.summary'

export const registrationPeriodSummary = (
    {from, to, lateTo}: RegistrationPeriodInput,
    now: Date,
): {key: string; params: Record<string, string>} => {
    const result = (key: string, params: Record<string, string> = {}) => ({
        key: `${BASE}.${key}`,
        params,
    })
    if (!from) return result('notOpened')
    const start = new Date(from)
    const end = to ? new Date(to) : undefined
    const lateEnd = lateTo ? new Date(lateTo) : undefined
    if (end && end <= start) return result('toBeforeFrom')
    // Nachmeldung gibt es nur nach einem Meldeschluss; liegt sie davor, entfällt sie.
    if (end && lateEnd && lateEnd <= end) return result('lateBeforeTo')
    const late = end && lateEnd && lateTo ? lateTo : undefined

    if (now < start) {
        if (!to) return result('beforeOpenEnd', {from})
        return late
            ? result('beforeWithLate', {from, to, lateTo: late})
            : result('before', {from, to})
    }
    if (!end || !to) return result('regularOpenEnd')
    if (now < end) {
        return late ? result('regularWithLate', {to, lateTo: late}) : result('regular', {to})
    }
    if (late && lateEnd && now < lateEnd) return result('late', {lateTo: late})
    return result('closed')
}
