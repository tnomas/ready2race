package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_MATCH_TEAM
import de.lambda9.ready2race.backend.database.select
import de.lambda9.ready2race.backend.database.update
import de.lambda9.ready2race.testing.testComprehension
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Die eine Zählung der Plätze (ADR-0140, Befunde N-35 und N-36 vom 22.12.2026): Ein Boot ohne
 * Wertung zählt für die Plätze der anderen nicht mit, und es nennt den Grund seines Ausscheidens
 * auch dann, wenn es in der Folgerunde nur noch als Platzhalter steht.
 *
 * Der Aufbau: Vorlauf 1 mit drei Booten (1., 2., 3.), Vorlauf 2 mit zwei (1., DSQ), Finale mit vier
 * Setzplätzen. Im Finale fahren drei Boote, das disqualifizierte hält seinen Setzplatz als
 * Platzhalter; eines der drei kommt nicht ins Ziel. Gewertet sind danach genau drei Boote.
 */
class PlacesCountTest {

    private val now: LocalDateTime = LocalDateTime.of(2026, 12, 22, 10, 0)

    private data class Boats(val winnerA: UUID, val secondA: UUID, val thirdA: UUID, val winnerB: UUID, val dsqB: UUID)

    @Test
    fun aBoatWithoutResultDoesNotCountForThePlacesOfTheOthers() = testComprehension {
        val seed = seedTwoRoundCompetition()
        val thirdA = addThirdBoatToFirstHeat(seed)
        widenFinalToFourSeats(seed)

        val (heatA, heatB) = seed.firstRoundMatchIds
        fun registrationsOf(matchId: UUID) =
            (!COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(matchId) }).sortedBy { it.startNumber }
                .map { it.competitionRegistration!! }
        val a = registrationsOf(heatA)
        val b = registrationsOf(heatB)
        val boats = Boats(winnerA = a[0], secondA = a[1], thirdA = thirdA, winnerB = b[0], dsqB = b[1])

        finishFirstRound(seed, at = now)
        !COMPETITION_MATCH_TEAM.update(
            f = {
                place = null
                failed = true
                failedReason = "DSQ"
            },
            condition = { COMPETITION_MATCH.eq(heatB).and(COMPETITION_REGISTRATION.eq(boats.dsqB)) },
        )

        !CompetitionExecutionService.createNewRound(seed.eventId, seed.competitionId, seed.userId)

        val finalRows = !COMPETITION_MATCH_TEAM.select { COMPETITION_MATCH.eq(seed.secondRoundSetupMatchId) }
        assertEquals(4, finalRows.size)
        assertTrue(finalRows.single { it.competitionRegistration == boats.dsqB }.out!!, "Das DSQ-Boot hält seinen Setzplatz als Platzhalter")
        assertTrue(finalRows.none { it.competitionRegistration == boats.thirdA }, "Die Dritte des Vorlaufs kommt nicht ins Finale")

        fun setFinal(registrationId: UUID, newPlace: Int?, reason: String? = null) =
            !COMPETITION_MATCH_TEAM.update(
                f = {
                    place = newPlace
                    failed = reason != null
                    failedReason = reason
                },
                condition = {
                    COMPETITION_MATCH.eq(seed.secondRoundSetupMatchId).and(COMPETITION_REGISTRATION.eq(registrationId))
                },
            )
        setFinal(boats.winnerA, 1)
        setFinal(boats.winnerB, 2)
        setFinal(boats.secondA, null, "DNF")

        // Die Rundenlogik, an der Urkunde und CSV hängen ...
        val computed = (!CompetitionExecutionService.computeCompetitionPlaces(seed.competitionId))
            .associateBy { it.team.competitionRegistration }
        assertEquals(1, computed.getValue(boats.winnerA).place)
        assertEquals(2, computed.getValue(boats.winnerB).place)
        // ... zählt die Dritte des Vorlaufs als Dritte: Vor ihr stehen zwei gewertete Boote. Bis zum
        // 22.12.2026 war sie hier „Platz 5“ (vier Boote im Finale plus eins), in der Liste aber 3.
        assertEquals(3, computed.getValue(boats.thirdA).place)
        assertTrue(computed.getValue(boats.secondA).unranked)
        assertEquals("DNF", computed.getValue(boats.secondA).unrankedLabel)
        // Der Platzhalter im Finale kennt den Grund nicht - er kommt aus der Runde des Ausscheidens.
        assertTrue(computed.getValue(boats.dsqB).unranked)
        assertEquals("DSQ", computed.getValue(boats.dsqB).unrankedLabel)

        // Die Platzierungsansicht: dieselbe Zahl in beiden Feldern, kein Platz ohne Wertung.
        val places = (!CompetitionExecutionService.getCompetitionPlaces(
            seed.eventId, seed.competitionId, Privilege.Scope.GLOBAL, releasedOnly = false,
        )).data.associateBy { it.competitionRegistrationId }
        listOf(boats.winnerA to 1, boats.winnerB to 2, boats.thirdA to 3).forEach { (boat, expected) ->
            assertEquals(expected, places.getValue(boat).place)
            assertEquals(expected, places.getValue(boat).categoryPlace)
        }
        val dsq = places.getValue(boats.dsqB)
        assertNull(dsq.place)
        assertNull(dsq.categoryPlace)
        assertTrue(dsq.failed)
        assertEquals("DSQ", dsq.failedReason)
        assertEquals("DNF", places.getValue(boats.secondA).failedReason)
    }
}
