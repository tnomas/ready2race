/**
 * Die Teile des Einrichtens im Leitstand (ADR-0118), in der Reihenfolge, in der man eine
 * Zeitnahme aufbaut: wo gestoppt wird (Strecke), wie ein Start klingt und abläuft (Abläufe), womit
 * jeder Wettkampf gestoppt wird (Profile), was für alles gilt (Grundlagen).
 */
export const LEITSTAND_SETUP_PARTS = ['course', 'flows', 'profiles', 'basics'] as const
export type LeitstandSetupPart = (typeof LEITSTAND_SETUP_PARTS)[number]

/** `?setup=` lesen; Unbekanntes heißt „nicht einrichten". */
export const parseLeitstandSetup = (raw: unknown): LeitstandSetupPart | undefined =>
    typeof raw === 'string' && (LEITSTAND_SETUP_PARTS as readonly string[]).includes(raw)
        ? (raw as LeitstandSetupPart)
        : undefined
