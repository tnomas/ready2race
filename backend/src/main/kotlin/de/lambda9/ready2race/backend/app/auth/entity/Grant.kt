package de.lambda9.ready2race.backend.app.auth.entity

import com.fasterxml.jackson.annotation.JsonIgnoreProperties
import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper
import com.fasterxml.jackson.module.kotlin.readValue
import java.util.UUID

/**
 * Ein Privileg aus genau einer Rollenzuweisung, mit deren Kontext (ADR-0115). Kommt mit der Sitzung
 * (Spalte `grants` der Sicht `app_user_with_privileges`), die Prüfung je Anfrage ist ein Durchlauf im
 * Speicher.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
data class Grant(
    val privilege: UUID,
    val action: String,
    val resource: String,
    /** Scope des Privilegs an der Rolle: `OWN` oder `GLOBAL` ("voll"). */
    val scope: String,
    val assignment: UUID,
    val role: UUID,
    val organizer: UUID?,
    val event: UUID?,
    /** Ausrichter der Veranstaltung bei einer Zuweisung an einer Veranstaltung. */
    val eventOrganizer: UUID?,
) {
    /** Der Deckel, den der Kontext der Zuweisung setzt. */
    val cap: AccessScope
        get() = when {
            event != null -> AccessScope.EVENT
            organizer != null -> AccessScope.ORGANIZER
            else -> AccessScope.GLOBAL
        }

    /** Wirksamer Geltungsbereich: Minimum aus Privileg und Deckel. */
    val effective: AccessScope
        get() = if (scope == Privilege.Scope.OWN.name) AccessScope.OWN else cap

    /** Der Ausrichter, an den die Zuweisung bindet (Kontextauflösung ohne Kopfzeile), sonst null. */
    val bondOrganizer: UUID?
        get() = organizer ?: eventOrganizer

    val platformOnly: Boolean
        get() = isPlatformOnly(action, resource)

    /** Wirkt nur beim Ausrichter oder plattformweit, nie aus einer Zuweisung an einer Veranstaltung (ADR-0117). */
    val organizerOnly: Boolean
        get() = isOrganizerOnly(action, resource)

    companion object {
        private val mapper = jacksonObjectMapper()

        fun parse(json: String?): List<Grant> =
            if (json.isNullOrBlank()) emptyList() else mapper.readValue(json)
    }
}

/**
 * Der Kontext einer Anfrage, einmal je Anfrage aufgelöst (`RequestContextResolver`). Eine Zuweisung
 * wirkt nur in ihrem Kontext: an der Veranstaltung, beim Ausrichter (für alle seine Veranstaltungen)
 * oder - ohne Kontext - überall.
 */
sealed interface RequestContext {
    val organizerId: UUID?

    data class Event(
        val id: UUID,
        val organizer: UUID,
        val published: Boolean,
        /**
         * Materialanbieter, deren Einladung wartet oder angenommen ist (ADR-0142): Dort wirkt ihr OWN,
         * sonst könnten sie nicht antworten. Nach einer Ablehnung nicht mehr.
         */
        val invitedProviders: Set<UUID>,
    ) : RequestContext {
        override val organizerId: UUID get() = organizer
    }

    data class Organizer(val id: UUID) : RequestContext {
        override val organizerId: UUID get() = id
    }

    /** Kein Ausrichter bestimmbar: nur plattformweite Zuweisungen wirken. */
    data object Platform : RequestContext {
        override val organizerId: UUID? get() = null
    }
}
