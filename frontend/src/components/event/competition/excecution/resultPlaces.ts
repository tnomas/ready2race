/**
 * Geteilte Plätze in der Ergebniseingabe (ADR-0140): Ein Platz darf mehrfach stehen, wenn alle Boote
 * darauf dieselbe Zeit tragen oder keines eine – ein totes Rennen. Verschiedene Zeiten auf demselben
 * Platz sind ein Tippfehler. Dieselbe Regel prüft der Server beim Speichern
 * (`CompetitionExecutionService.updateMatchResult`); bis zum 22.12.2026 lehnte der Dialog jeden
 * doppelten Platz ab und ließ damit ein totes Rennen von Hand gar nicht zu.
 *
 * Verglichen wird der eingegebene Text ohne Rand: Zwei Schreibweisen derselben Zeit („4:00,1“ und
 * „4:00.1“) gelten hier als verschieden – der Dialog fragt dann lieber einmal zu viel.
 */
export type ResultPlaceRow = {
    place: string
    timeString: string
    failed: boolean
}

/** Die mehrfach vergebenen Plätze, deren Boote verschiedene Zeiten tragen, aufsteigend. */
export function sharedPlacesWithDifferentTimes(rows: ResultPlaceRow[]): string[] {
    const timesByPlace = new Map<string, Set<string>>()
    const countByPlace = new Map<string, number>()
    for (const row of rows) {
        const place = row.place.trim()
        if (row.failed || place === '') continue
        countByPlace.set(place, (countByPlace.get(place) ?? 0) + 1)
        const times = timesByPlace.get(place) ?? new Set<string>()
        times.add(row.timeString.trim())
        timesByPlace.set(place, times)
    }
    return [...countByPlace.entries()]
        .filter(([place, count]) => count > 1 && (timesByPlace.get(place)?.size ?? 0) > 1)
        .map(([place]) => place)
        .sort((a, b) => Number(a) - Number(b))
}
