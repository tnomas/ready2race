package de.lambda9.ready2race.backend.app.material.entity

import java.time.LocalDate
import java.time.LocalDateTime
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
    /** Zustand der Einladung (ADR-0142); eine abgelehnte Einladung steht nicht in der Liste. */
    val invitationStatus: MaterialInvitationStatus,
    val invitedAt: LocalDateTime,
    /** Text des Ausrichters zur Einladung. */
    val message: String?,
    /** Name des Ausrichters der Veranstaltung: wer einlädt. */
    val organizerName: String?,
)
