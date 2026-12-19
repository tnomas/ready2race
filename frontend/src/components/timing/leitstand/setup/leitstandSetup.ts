import {TimingSystem} from '@api/types.gen.ts'

/** Erst das System festlegen, dann die Strecke, Abläufe und ihre Zuordnung. */
export const LEITSTAND_SETUP_PARTS = ['basics', 'course', 'flows', 'profiles'] as const
export type LeitstandSetupPart = (typeof LEITSTAND_SETUP_PARTS)[number]

/** `?setup=` lesen; Unbekanntes heißt „nicht einrichten". */
export const parseLeitstandSetup = (raw: unknown): LeitstandSetupPart | undefined =>
    typeof raw === 'string' && (LEITSTAND_SETUP_PARTS as readonly string[]).includes(raw)
        ? (raw as LeitstandSetupPart)
        : undefined

/**
 * Welche Teile es für ein System gibt: Strecke und Abläufe gehören der internen Zeitnahme, Profile
 * brauchen Abläufe oder RaceClocker-Rennen. `undefined` heißt „noch nicht geladen" und zeigt alle,
 * damit ein tiefer Link nicht erst verschwindet und dann wiederkommt; `null` heißt „keine Zeitnahme".
 */
export const setupPartsFor = (
    system: TimingSystem | null | undefined,
): readonly LeitstandSetupPart[] =>
    system === undefined || system === 'INTERN'
        ? LEITSTAND_SETUP_PARTS
        : system === 'RACECLOCKER'
          ? ['basics', 'profiles']
          : ['basics']
