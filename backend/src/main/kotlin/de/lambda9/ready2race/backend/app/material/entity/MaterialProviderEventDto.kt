package de.lambda9.ready2race.backend.app.material.entity

import java.time.LocalDate
import java.util.UUID

/**
 * Eine Veranstaltung, zu der der eigene Anbieter eingeladen ist - Veranstaltungswahl des Anbieters,
 * mit Datum (erster und letzter Tag, leer ohne Tage) und offener Arbeit.
 */
data class MaterialProviderEventDto(
    val event: UUID,
    val eventName: String,
    val requestsClosed: Boolean,
    val dateFrom: LocalDate?,
    val dateTo: LocalDate?,
    val openRequests: Int,
    /** Bedarfe des Ausrichters, die auf die Zusage warten (ADR-0142). */
    val openDemands: Int,
)
