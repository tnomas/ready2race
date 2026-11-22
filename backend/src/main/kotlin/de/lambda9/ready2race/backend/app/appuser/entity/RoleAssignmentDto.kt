package de.lambda9.ready2race.backend.app.appuser.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import java.time.LocalDateTime
import java.util.UUID

/**
 * Eine Rollenzuweisung mit Kontext (ADR-0115): ohne Ausrichter und Veranstaltung plattformweit,
 * sonst beim Ausrichter (für alle seine Veranstaltungen) bzw. an der Veranstaltung.
 */
data class RoleAssignmentDto(
    val id: UUID,
    val userId: UUID,
    val roleId: UUID,
    val organizerId: UUID?,
    val eventId: UUID?,
    /** Seit wann die Zuweisung gilt; fehlt bei Zuweisungen vor ADR-0124 und in Kontolisten. */
    val createdAt: LocalDateTime? = null,
)

/** Rolle an ein Konto im Kontext der Route geben (Veranstaltung bzw. Ausrichter im Pfad). */
data class AssignRoleRequest(
    val userId: UUID,
    val roleId: UUID,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.Valid

    companion object {
        val example get() = AssignRoleRequest(
            userId = UUID.randomUUID(),
            roleId = UUID.randomUUID(),
        )
    }
}

/** Eine Einladung an eine Adresse mit Konto bestätigt das angemeldete Konto mit dem Token der Mail. */
data class ConfirmInvitationRequest(
    val token: String,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.Valid

    companion object {
        val example get() = ConfirmInvitationRequest(token = "abcde12345...")
    }
}
