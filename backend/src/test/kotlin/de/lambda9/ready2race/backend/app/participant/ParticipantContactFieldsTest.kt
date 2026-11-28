package de.lambda9.ready2race.backend.app.participant

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.participant.boundary.ParticipantService
import de.lambda9.ready2race.backend.app.participant.control.ParticipantRepo
import de.lambda9.ready2race.backend.app.participant.entity.ParticipantUpsertDto
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.generated.enums.Gender
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.ClubRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.CLUB
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.testing.kio.TestComprehensionScope
import de.lambda9.ready2race.testing.testComprehension
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull

/**
 * Optionale Kontaktfelder einer Person: Ein geleertes Feld heißt „keine Angabe“ und steht als NULL
 * in der Datenbank, nicht als leere Zeichenkette. Die Oberfläche schickt beim Leeren `""`; die
 * Einladung zur Verbindung mit einem Konto (ADR-0129) und jede Liste, die nach „hat eine
 * Adresse“ fragt, sollen nicht zwischen beiden unterscheiden müssen.
 */
class ParticipantContactFieldsTest {

    private val seedTime: LocalDateTime = LocalDateTime.of(2026, 11, 28, 12, 0)

    private fun TestComprehensionScope<JEnv>.club(): UUID {
        val id = UUID.randomUUID()
        !CLUB.insert(ClubRecord(id = id, name = "Kontakt-RC", createdAt = seedTime, updatedAt = seedTime))
        return id
    }

    private fun request(email: String?, phone: String?) = ParticipantUpsertDto(
        firstname = "Merle",
        lastname = "Petersen",
        year = 2000,
        gender = Gender.F,
        phone = phone,
        external = false,
        externalClubName = null,
        email = email,
    )

    @Test
    fun `leere E-Mail und Telefonnummer werden beim Anlegen NULL`() = testComprehension {
        val clubId = club()
        val created = !ParticipantService.addParticipant(request(email = "  ", phone = ""), SYSTEM_USER, clubId)
        val id = (created as ApiResponse.Created).id

        val stored = (!ParticipantRepo.get(id))!!
        assertNull(stored.email)
        assertNull(stored.phone)
    }

    @Test
    fun `geleerte E-Mail wird beim Bearbeiten NULL, eine Adresse wird getrimmt`() = testComprehension {
        val clubId = club()
        val created = !ParticipantService.addParticipant(
            request(email = "merle@example.org", phone = "0461 1"),
            SYSTEM_USER,
            clubId,
        )
        val id = (created as ApiResponse.Created).id
        val user = AppUserWithPrivilegesRecord(id = UUID.randomUUID(), club = clubId)

        !ParticipantService.updateParticipant(
            request(email = "", phone = " "), SYSTEM_USER, clubId, id, user, Privilege.Scope.OWN,
        )
        val cleared = (!ParticipantRepo.get(id))!!
        assertNull(cleared.email)
        assertNull(cleared.phone)

        !ParticipantService.updateParticipant(
            request(email = " merle@example.org ", phone = null), SYSTEM_USER, clubId, id, user, Privilege.Scope.OWN,
        )
        assertEquals("merle@example.org", (!ParticipantRepo.get(id))!!.email)
    }
}
