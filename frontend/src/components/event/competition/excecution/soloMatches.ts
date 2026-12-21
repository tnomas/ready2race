import {CompetitionMatchDto} from '@api/types.gen.ts'

/**
 * Läufe mit nur einem Boot, das noch kein Ergebnis hat (Befund N-21 vom 21.12.2026): Die nächste
 * Runde wartet auf Platz 1 in jedem Lauf, auch wenn dort niemand gegen das Boot fährt - etwa
 * „Direkt 1“ in einer Pflichtrunde, oder ein Lauf, dessen Gegner abgemeldet sind. Die Regel bleibt
 * (ein Freilos ist nur ein Lauf einer Runde, die nicht gefahren werden muss); die Durchführung
 * nennt diese Läufe und trägt Platz 1 mit einem Klick ein.
 *
 * Übergeben werden die Läufe, die als Karte erscheinen (`raceableMatches`): Freilose stehen im
 * Freilos-Panel und halten nichts auf.
 */
export type SoloMatch = {
    match: CompetitionMatchDto
    /** Die Meldung des einen Boots. */
    registrationId: string
}

export function soloMatchesWithoutResult(matches: CompetitionMatchDto[]): SoloMatch[] {
    return matches.flatMap(match => {
        const racing = match.teams.filter(team => !team.deregistered)
        if (racing.length !== 1) return []
        const [team] = racing
        // Ein Boot mit Ergebnis (Platz oder ohne Wertung) hält nichts mehr auf.
        if (team.failed || team.place != null) return []
        return [{match, registrationId: team.registrationId}]
    })
}
