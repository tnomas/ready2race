package de.lambda9.ready2race.backend.app.auth.entity

import java.util.*

data class LoginDto(
    val id: UUID,
    val clubId: UUID?,
    val materialProviderId: UUID?,
    /** Vereinigung über alle Zuweisungen (wie bisher). */
    val privileges: List<PrivilegeDto>,
    /** Je Privileg und Zuweisung der Kontext (ADR-0115): ohne Ausrichter und Veranstaltung plattformweit. */
    val grants: List<GrantDto>,
)

data class GrantDto(
    val privilegeId: UUID,
    val action: Privilege.Action,
    val resource: Privilege.Resource,
    val scope: Privilege.Scope,
    val organizerId: UUID?,
    val eventId: UUID?,
    /** Ausrichter der Veranstaltung bei einer Zuweisung an einer Veranstaltung (ADR-0123). */
    val eventOrganizerId: UUID?,
)
