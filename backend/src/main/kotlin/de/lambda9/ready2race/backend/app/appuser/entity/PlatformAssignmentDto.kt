package de.lambda9.ready2race.backend.app.appuser.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import java.util.UUID

/**
 * Eine Zuweisung ohne Kontext (plattformweit, ADR-0127), wie der Bereich „Plattform › Konten“ sie zeigt.
 * Systemverwaltete Rollen und das Systemkonto erscheinen nicht.
 */
data class PlatformAssignmentDto(
    val id: UUID,
    val userId: UUID,
    val firstname: String,
    val lastname: String,
    val email: String,
    val roleId: UUID,
    val roleName: String,
    /** Job-Schlüssel der Rolle (Übersetzung in der Oberfläche); fehlt bei Rollen ohne Vorlage. */
    val roleJob: String?,
    /** Trägt die Rolle ein volles Plattform-Recht (Betreiber-Rolle)? Herabgestuft wird sie zur Leitung. */
    val operatorRole: Boolean,
)

/** Zuweisung ohne Kontext auf einen Ausrichter herabstufen. */
data class DemoteAssignmentRequest(
    val organizerId: UUID,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.Valid

    companion object {
        val example get() = DemoteAssignmentRequest(organizerId = UUID.randomUUID())
    }
}
