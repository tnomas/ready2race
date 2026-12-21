package de.lambda9.ready2race.backend.app.competitionExecution

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionExecution.RaceDayFixture.seedRaceDay
import de.lambda9.ready2race.backend.app.competitionExecution.boundary.CompetitionExecutionService
import de.lambda9.ready2race.backend.app.competitionExecution.control.CompetitionMatchTeamRepo
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.testing.testComprehension
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Befund N-25 vom 21.12.2026: Ein DNF- und ein DSQ-Boot standen beide auf „Platz 5“, ohne
 * Kennzeichen. Ein Boot ohne Wertung hat keine Platzzahl, steht am Ende und nennt seinen Grund -
 * in der Platzierung und in der CSV gleich.
 */
class FailedBoatPlacesTest {

    @Test
    fun failedBoatsCarryNoPlaceStandLastAndNameTheReason() = testComprehension {
        val seeded = seedRaceDay()
        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)
        val (first, second, dnf, dsq) = seeded.boats
        !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, first.registrationId) { place = 1 }
        !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, second.registrationId) { place = 2 }
        !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, dnf.registrationId) {
            failed = true
            failedReason = "DNF"
        }
        !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, dsq.registrationId) {
            failed = true
            failedReason = "DSQ"
        }

        val places = (!CompetitionExecutionService.getCompetitionPlaces(
            seeded.eventId, seeded.competitionId, Privilege.Scope.GLOBAL
        )).data

        // Die Zahl der Liste ist der Platz in der Wertung; der wettkampfweite Platz der Rundenlogik
        // (er trägt die Urkunde) steht daneben - beide fehlen einem Boot ohne Wertung.
        assertTrue(places.take(2).all { it.place != null && it.categoryPlace != null })
        assertTrue(places.drop(2).all { it.place == null })
        assertEquals(
            listOf(first.registrationId, second.registrationId),
            places.take(2).map { it.competitionRegistrationId },
        )
        val unranked = places.drop(2).associateBy { it.competitionRegistrationId }
        assertEquals("DNF", unranked.getValue(dnf.registrationId).failedReason)
        assertEquals("DSQ", unranked.getValue(dsq.registrationId).failedReason)
        assertTrue(unranked.values.all { it.failed && it.excluded && it.categoryPlace == null })
        assertFalse(places.first().failed)
        assertNull(places.first().failedReason)
    }

    @Test
    fun theCsvNamesTheReasonInsteadOfASharedPlace() = testComprehension {
        val seeded = seedRaceDay()
        !CompetitionExecutionService.createNewRound(seeded.eventId, seeded.competitionId, SYSTEM_USER)
        val (first, second, dnf, dsq) = seeded.boats
        !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, first.registrationId) { place = 1 }
        !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, second.registrationId) { place = 2 }
        !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, dnf.registrationId) {
            failed = true
            failedReason = "DNF"
        }
        !CompetitionMatchTeamRepo.updateByMatchAndRegistrationId(seeded.setupMatchId, dsq.registrationId) {
            failed = true
            failedReason = null
        }

        val csv = (!CompetitionExecutionService.downloadCompetitionPlacesCSV(seeded.eventId, seeded.competitionId))
            .bytes.toString(Charsets.UTF_8)
        val lines = csv.trim().lines()
        val header = lines.first().split(",").map { it.trim('"') }
        val placeColumn = header.indexOf("Platz")
        val rows = lines.drop(1).map { line -> line.split("\",\"").map { it.trim('"') } }

        assertTrue(rows.take(2).all { it[placeColumn].toIntOrNull() != null })
        // Ohne Wertung am Ende, mit Grund statt Zahl - ohne Angabe „ohne Wertung“.
        assertEquals(setOf("DNF", "ohne Wertung"), rows.drop(2).map { it[placeColumn] }.toSet())
        // Der meldende Verein hat keine eigene Spalte mehr.
        assertFalse("Anmelder" in header)
        assertTrue("Verein" in header)
    }
}
