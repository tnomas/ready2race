package de.lambda9.ready2race.backend.app.eventRegistration

import de.lambda9.ready2race.backend.app.eventRegistration.boundary.EventRegistrationService
import de.lambda9.ready2race.backend.app.material.createTestUser
import de.lambda9.ready2race.backend.app.material.seedTime
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionDeregistrationRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_DEREGISTRATION
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_REGISTRATION
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import com.fasterxml.jackson.module.kotlin.readValue
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.database.generated.tables.records.ParticipantRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.PARTICIPANT
import org.apache.pdfbox.Loader
import org.apache.pdfbox.text.PDFTextStripper
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertTrue

/**
 * R-20: Das Meldeergebnis nennt die Meldungsnummern (die Oberfläche verweist dafür auf das PDF),
 * seinen Stand, Nachmeldungen und Abmeldungen - und zeigt den Stand beim Abruf, nicht den der
 * Fixierung.
 */
class RegistrationResultDocumentTest {

    private fun text(bytes: ByteArray): String = Loader.loadPDF(bytes).use { PDFTextStripper().getText(it) }

    @Test
    fun resultShowsNumbersStandLateEntriesAndWithdrawals() = testComprehension {
        val m = seedMixedBoat()
        val adminId = !createTestUser()
        val second = UUID.randomUUID()
        // Zweites Boot desselben Vereins dazu (Körper wie `formDataToRequest`).
        val extra = UUID.randomUUID()
        !PARTICIPANT.insert(
            ParticipantRecord(
                id = extra, club = m.seeded.clubId, firstname = "Ruder", lastname = "Extra", year = 1995,
                gender = Gender.M, external = false, createdAt = seedTime, updatedAt = seedTime,
            )
        )
        val persons = listOf(m.seeded.participant1, m.seeded.participant2, m.foreign, extra)
        fun person(id: UUID) = """{"id":"$id","isNew":false,"hasChanged":false,"firstname":"Ruder","lastname":"Person","year":1995,"gender":"M","email":null,"external":false,"externalClubName":null,"competitionsSingle":[]}"""
        fun boat(id: UUID, crew: List<UUID>) = """{"id":"$id","optionalFees":[],"namedParticipants":[{"namedParticipantId":"${m.seeded.namedParticipantId}","participantIds":[${crew.joinToString(",") { "\"$it\"" }}]}]}"""
        val json = """{"participants":[${persons.joinToString(",") { person(it) }}],""" +
            """"competitionRegistrations":[{"competitionId":"${m.seeded.competitionId}","teams":[""" +
            boat(m.team, listOf(m.seeded.participant1, m.foreign)) + "," + boat(second, listOf(m.seeded.participant2, extra)) +
            """]}],"callbackUrl":"http://localhost:5123/challenge/"}"""
        !EventRegistrationService.upsertRegistrationForEvent(m.seeded.eventId, jsonMapper.readValue(json), m.seeded.user)
        !EventRegistrationService.finalizeRegistrations(adminId, m.seeded.eventId, keepNumbers = false, alignMaterialNumbers = false)

        // Nach der Fixierung: das zweite Boot ist Nachmeldung, das erste wird abgemeldet.
        !Jooq.query {
            update(COMPETITION_REGISTRATION).set(COMPETITION_REGISTRATION.IS_LATE, true)
                .where(COMPETITION_REGISTRATION.ID.eq(second)).execute()
        }
        !COMPETITION_DEREGISTRATION.insert(
            CompetitionDeregistrationRecord(
                competitionRegistration = m.team, reason = "krank", createdAt = seedTime, updatedAt = seedTime,
            )
        )

        val file = !EventRegistrationService.downloadResult(m.seeded.eventId) as ApiResponse.File
        val pdf = text(file.bytes)

        assertTrue(pdf.contains("Meldungsnr. 1") && pdf.contains("Meldungsnr. 2"), pdf)
        assertTrue(pdf.contains("Stand / As of"), pdf)
        assertTrue(pdf.contains("fixiert / finalized"), pdf)
        assertTrue(pdf.contains("Nachmeldung / late entry"), "Nachmeldungen stehen gekennzeichnet drin:\n$pdf")
        assertTrue(pdf.contains("ABGEMELDET / WITHDRAWN"), "Abmeldung wird erst beim Abruf sichtbar:\n$pdf")
        assertTrue(pdf.contains(m.foreignClubName.take(20)), "der Verein der fremden Person steht drin:\n$pdf")
    }
}
