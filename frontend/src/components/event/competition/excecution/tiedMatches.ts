import {CompetitionMatchDto, TiedPlacesDto} from '@api/types.gen.ts'

/**
 * Gleichstand an der Rundengrenze (ADR-0140, Befund N-33 vom 22.12.2026): Ein geteilter Platz ist
 * ein gültiges Ergebnis. Die nächste Runde hält er nur auf, wenn von ihm abhängt, wer dort startet
 * – der Server nennt dann den Grund `TIED_PLACES` und in `tiedPlaces` Lauf und Platz. Diese Stelle
 * ordnet die Angabe dem Lauf der aktuellen Runde zu, damit der Hinweis ihn beim Namen nennt; sie
 * rechnet nicht selbst, welcher Gleichstand zählt.
 */
export type TiedMatch = {
    match: CompetitionMatchDto
    /** Die geteilten Plätze, von denen die nächste Runde abhängt, aufsteigend. */
    places: number[]
}

export function tiedMatchesOf(
    tiedPlaces: TiedPlacesDto[] | undefined,
    matches: CompetitionMatchDto[],
): TiedMatch[] {
    const byMatch = new Map((tiedPlaces ?? []).map(tied => [tied.matchId, tied.places]))
    // In der Reihenfolge der Läufe, wie die Seite sie zeigt.
    return matches.flatMap(match => {
        const places = byMatch.get(match.id)
        return places && places.length > 0
            ? [{match, places: [...places].sort((a, b) => a - b)}]
            : []
    })
}
