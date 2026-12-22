package de.lambda9.ready2race.backend.app.competitionExecution.boundary

import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionMatchTeamWithRegistration
import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionMatchWithTeams
import de.lambda9.ready2race.backend.app.competitionExecution.entity.TiedPlacesDto
import java.util.UUID

/**
 * Wann die Plätze eines Laufs für die Rundenanlage genügen, und wann ein Gleichstand sie aufhält
 * (ADR-0140). Ohne Datenbank, damit der Knopf „Nächste Runde anlegen“ und die Folgerunden-Automatik
 * dieselbe Regel rufen.
 *
 * Ein Gleichstand ist eine gültige Platzfolge: 1, 2, 2 – der nächste Platz wäre 4. Welches von zwei
 * gleich platzierten Booten einen Setzplatz der Folgerunde bekommt, entscheidet aber nie die
 * Software (sie müsste nach Startnummer würfeln), sondern das Regattabüro, indem es die Plätze im
 * Ergebnisdialog von Hand setzt.
 */
object RoundPlacesLogic {

    /** Gewertet wird ein Boot, das fährt: nicht abgemeldet, nicht ausgeschieden, kein Platzhalter. */
    fun scoringTeams(match: CompetitionMatchWithTeams): List<CompetitionMatchTeamWithRegistration> =
        match.teams.filter { !it.deregistered && !it.failed && !it.out }

    /**
     * Ob in einem Lauf alle Plätze vergeben sind.
     *
     * Entweder enthalten die Plätze die Folge `1..n` der gewerteten Boote (die Regel bis zum
     * 22.12.2026, sie bleibt für Bestandsdaten gültig, in denen ein ausgeschiedenes Boot noch
     * einen Platz trägt) – oder jedes gewertete Boot hat einen Platz, und die Plätze sind eine
     * Wettkampfwertung mit Gleichständen: Jeder vergebene Platz ist die Zahl der Boote vor ihm
     * plus eins (1, 2, 2 oder 1, 1, 3; nicht 1, 3 und nicht 1, 1, 2). Dieselbe Bedingung prüft das
     * Speichern eines Ergebnisses (`PlacesNotContinuous`).
     */
    fun placesAreSet(match: CompetitionMatchWithTeams): Boolean {
        val scoring = scoringTeams(match)
        if (match.teams.map { it.place }.containsAll((1..scoring.size).toList())) return true

        val places = scoring.map { it.place ?: return false }.sorted()
        return places.distinct().all { place -> places.count { it < place } + 1 == place }
    }

    /**
     * Die Gleichstände der Runde, die einen Setzplatz der Folgerunde berühren.
     *
     * [outcomeByTeam] ist das Rundenergebnis je Lauf-Team, wie es die Rundenanlage rechnet
     * (`CompetitionExecutionService.teamsWithRoundOutcome`), [nextRoundSeeds] sind die Setzplätze
     * der Folgerunde. Ein Gleichstand berührt sie, sobald eines der gleich platzierten Boote ein
     * Rundenergebnis trägt, das in die Folgerunde führt: Dann hinge an der zufälligen Reihenfolge
     * innerhalb des Gleichstands, wer weiterkommt oder wer gegen wen fährt. Teilen sich nur Boote
     * einen Platz, die alle ausscheiden, bleibt der Gleichstand stehen und hält nichts auf.
     */
    fun tiesTouchingNextRound(
        matches: List<CompetitionMatchWithTeams>,
        outcomeByTeam: Map<UUID, Int?>,
        nextRoundSeeds: Set<Int>,
    ): List<TiedPlacesDto> =
        matches.mapNotNull { match ->
            val places = scoringTeams(match)
                .filter { it.place != null }
                .groupBy { it.place!! }
                .filter { (_, teams) -> teams.size > 1 }
                .filter { (_, teams) -> teams.any { outcomeByTeam[it.id] in nextRoundSeeds } }
                .keys.sorted()
            if (places.isEmpty()) null else TiedPlacesDto(matchId = match.competitionSetupMatch, places = places)
        }
}
