/** Erst das System festlegen, dann die Strecke, Abläufe und ihre Zuordnung. */
export const LEITSTAND_SETUP_PARTS = ['basics', 'course', 'flows', 'profiles'] as const
export type LeitstandSetupPart = (typeof LEITSTAND_SETUP_PARTS)[number]

/** `?setup=` lesen; Unbekanntes heißt „nicht einrichten". */
export const parseLeitstandSetup = (raw: unknown): LeitstandSetupPart | undefined =>
    typeof raw === 'string' && (LEITSTAND_SETUP_PARTS as readonly string[]).includes(raw)
        ? (raw as LeitstandSetupPart)
        : undefined
