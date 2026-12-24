package de.lambda9.ready2race.backend.app.material.entity

import java.time.LocalDateTime
import java.util.UUID

/**
 * Ein zur Veranstaltung eingeladener Anbieter, aus Sicht des Veranstalters. openRequests/openDamages
 * werden erst mit den Anfragen (4.1) und Schäden (5.1) gefüllt - die Sub-Selects stehen schon
 * jetzt gegen die leeren Tabellen und liefern 0.
 */
data class EventMaterialProviderDto(
    val materialProvider: UUID,
    val name: String,
    val requestsClosed: Boolean,
    val openRequests: Int,
    val openDamages: Int,
    /** Bedarfe des Ausrichters, die auf die Zusage dieses Anbieters warten (ADR-0142). */
    val openDemands: Int,
    /** Zustand der Einladung (ADR-0142): eingeladen, angenommen, abgelehnt. */
    val status: MaterialInvitationStatus,
    val invitedAt: LocalDateTime,
    /** Text des Ausrichters zur Einladung. */
    val message: String?,
    val respondedAt: LocalDateTime?,
    /** Notiz des Anbieters zu seiner Antwort. */
    val responseNote: String?,
    /**
     * Der Ausrichter dieser Veranstaltung hat den Anbieter angelegt, und der Kontakt hat ihn noch nicht mit
     * seinem Konto übernommen (ADR-0142): Bis dahin vertritt ihn der Ausrichter - Angebote und Stücke legt er
     * selbst an - und nur er und die Betreiber sehen den Anbieter.
     */
    val managedByOrganizer: Boolean,
    /** Kontaktadresse, an die der Übernahme-Link ging; nur bei [managedByOrganizer]. */
    val claimEmail: String?,
    /** Bis wann der zuletzt gesendete Link gilt; fehlt, wenn keiner offen ist. */
    val claimExpiresAt: LocalDateTime?,
)
