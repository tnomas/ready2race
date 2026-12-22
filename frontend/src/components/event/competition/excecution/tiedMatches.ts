import {CompetitionMatchDto} from '@api/types.gen.ts'

/**
 * Läufe, in denen sich Boote einen Platz teilen (Befund N-33 vom 22.12.2026): Die nächste Runde
 * verlangt in jedem Lauf die Plätze 1..n der gewerteten Boote
 * (`CompetitionExecutionService`, Grund `NOT_ALL_PLACES_SET`). Bei einem Gleichstand – 1., 2., 2. –
 * hat jedes Boot einen Platz, und doch fehlt die 3: Die Runde lässt sich nicht anlegen, und der
 * Satz „fehlende Platzierungen“ führt in die Irre. Die Durchführung nennt deshalb diese Läufe und
 * den geteilten Platz.
 *
 * Gewertet ist ein Boot, das fährt und nicht ausgeschieden ist (nicht abgemeldet, nicht `failed`).
 */
export type TiedMatch = {
    match: CompetitionMatchDto
    /** Die mehrfach vergebenen Plätze, aufsteigend. */
    places: number[]
}

export function matchesWithTiedPlaces(matches: CompetitionMatchDto[]): TiedMatch[] {
    return matches.flatMap(match => {
        const seen = new Set<number>()
        const tied = new Set<number>()
        for (const team of match.teams) {
            if (team.deregistered || team.failed || team.place == null) continue
            if (seen.has(team.place)) tied.add(team.place)
            seen.add(team.place)
        }
        return tied.size > 0 ? [{match, places: [...tied].sort((a, b) => a - b)}] : []
    })
}
