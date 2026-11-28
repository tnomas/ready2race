/**
 * Die Reiter des Leitstands im Betrieb, in der Reihenfolge der Arbeit: Übersicht, Zeiten, Ergebnisse,
 * Geräte (Posten öffnen und teilen, mobile Erfassung, Geräte-Zugänge).
 */
export const LEITSTAND_TABS = ['overview', 'times', 'results', 'devices'] as const
export type LeitstandTab = (typeof LEITSTAND_TABS)[number]

/**
 * `?tab=` des Leitstands: der Reiter, mit dem er öffnet (etwa „Geräte“ aus der alten Adresse
 * `?tab=stations`). Unbekanntes fällt weg, dann zeigt er die Übersicht.
 */
export const parseLeitstandTab = (value: unknown): LeitstandTab | undefined =>
    typeof value === 'string' && (LEITSTAND_TABS as readonly string[]).includes(value)
        ? (value as LeitstandTab)
        : undefined
