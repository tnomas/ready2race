package de.lambda9.ready2race.backend.app.appuser.entity

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper
import com.fasterxml.jackson.module.kotlin.readValue
import java.util.UUID

/** Eine Rolle einer Einladung mit ihrem Kontext (Spalte `assignments` der Einladungssicht). */
@JsonIgnoreProperties(ignoreUnknown = true)
data class InvitationAssignment(
    val role: UUID,
    val organizer: UUID?,
    val event: UUID?,
) {
    companion object {
        private val mapper = jacksonObjectMapper()

        fun parse(json: String?): List<InvitationAssignment> =
            if (json.isNullOrBlank()) emptyList() else mapper.readValue(json)
    }
}
