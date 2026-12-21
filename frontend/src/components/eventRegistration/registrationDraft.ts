import type {EventRegistrationFormData} from '../../pages/eventRegistration/EventRegistrationCreatePage.tsx'

/**
 * Entwurf der Meldung auf diesem Gerät. Gespeichert wird beim Server erst mit „Meldung absenden“;
 * wer vorher unterbrochen wird (Anruf, Akku, falscher Link), findet seine Eingaben beim nächsten
 * Öffnen wieder. Der Entwurf liegt nur im Browser, gilt für einen Verein an einer Veranstaltung
 * und verfällt nach zwei Wochen.
 */
export type RegistrationDraft = {
    version: 1
    /** ISO-Zeitpunkt der letzten Änderung. */
    savedAt: string
    data: EventRegistrationFormData
}

export const DRAFT_MAX_AGE_DAYS = 14

export const draftKey = (eventId: string, clubId: string): string =>
    `registration.draft.${eventId}.${clubId}`

export const serializeDraft = (data: EventRegistrationFormData, now: Date): string =>
    JSON.stringify({version: 1, savedAt: now.toISOString(), data} satisfies RegistrationDraft)

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null

/** Liest einen gespeicherten Entwurf; alles Unlesbare, Fremde oder Abgelaufene ist `null`. */
export const parseDraft = (raw: string | null, now: Date): RegistrationDraft | null => {
    if (!raw) return null
    let parsed: unknown
    try {
        parsed = JSON.parse(raw)
    } catch {
        return null
    }
    if (!isRecord(parsed) || parsed.version !== 1 || typeof parsed.savedAt !== 'string') return null
    const savedAt = new Date(parsed.savedAt).getTime()
    if (Number.isNaN(savedAt)) return null
    if (now.getTime() - savedAt > DRAFT_MAX_AGE_DAYS * 24 * 60 * 60 * 1000) return null
    const data = parsed.data
    if (
        !isRecord(data) ||
        !Array.isArray(data.participants) ||
        !Array.isArray(data.competitionRegistrations)
    )
        return null
    return {version: 1, savedAt: parsed.savedAt, data: data as EventRegistrationFormData}
}

/**
 * Ob ein Entwurf noch auf den Stand des Servers passt. Die Felder des Formulars hängen an der
 * Reihenfolge der Wettkämpfe und an den Personen des Vereins: Hat die Veranstaltung Wettkämpfe
 * geändert oder fehlt eine Person, die der Entwurf nennt, wird er nicht angeboten – ein halb
 * passender Entwurf würde still falsche Boote melden.
 */
export const draftFitsTemplate = (
    draft: EventRegistrationFormData,
    fresh: EventRegistrationFormData,
): boolean => {
    const ids = (d: EventRegistrationFormData) =>
        d.competitionRegistrations.map(c => c.competitionId)
    const a = ids(draft)
    const b = ids(fresh)
    if (a.length !== b.length || a.some((id, i) => id !== b[i])) return false
    const known = new Set(fresh.participants.map(p => p.id))
    // Gesperrte (verbindliche) Einträge kommen immer vom Server, nie aus dem Entwurf.
    const lockedCount = (d: EventRegistrationFormData) =>
        d.competitionRegistrations.reduce(
            (sum, c) => sum + (c.teams ?? []).filter(t => t.locked).length,
            0,
        ) +
        d.participants.reduce(
            (sum, p) => sum + (p.competitionsSingle ?? []).filter(c => c.locked).length,
            0,
        )
    if (lockedCount(draft) !== lockedCount(fresh)) return false
    return draft.participants.every(p => p.isNew || known.has(p.id))
}

/**
 * Leere Angaben zählen nicht als Unterschied: Das Formular füllt beim Öffnen von sich aus Felder
 * mit '' oder [] vor, ohne dass jemand etwas eingegeben hat.
 */
const withoutEmpty = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(withoutEmpty)
    if (typeof value === 'object' && value !== null) {
        return Object.fromEntries(
            Object.entries(value)
                .map(([key, v]) => [key, withoutEmpty(v)] as const)
                .filter(
                    ([, v]) =>
                        v !== undefined &&
                        v !== null &&
                        v !== '' &&
                        v !== false &&
                        !(Array.isArray(v) && v.length === 0),
                )
                .sort(([a], [b]) => a.localeCompare(b)),
        )
    }
    return value
}

/** Ob der Entwurf etwas anderes enthält als der Stand des Servers (sonst gibt es nichts anzubieten). */
export const draftDiffers = (
    draft: EventRegistrationFormData,
    fresh: EventRegistrationFormData,
): boolean => JSON.stringify(withoutEmpty(draft)) !== JSON.stringify(withoutEmpty(fresh))
