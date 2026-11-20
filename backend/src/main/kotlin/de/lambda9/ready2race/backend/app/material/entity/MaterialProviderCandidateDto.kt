package de.lambda9.ready2race.backend.app.material.entity

import java.util.UUID

/**
 * Ein Anbieter in der Auswahl „Anbieter einladen“ einer Veranstaltung (ADR-0119): nur Kennung und Name,
 * dazu, ob er schon eingeladen ist. Die Liste der Anbieter selbst ist ein Plattform-Recht (READ
 * MATERIAL) und wirkt an einer Veranstaltung nie.
 */
data class MaterialProviderCandidateDto(
    val id: UUID,
    val name: String,
    val invited: Boolean,
)
