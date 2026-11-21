package de.lambda9.ready2race.backend.app.eventInfo.entity

import de.lambda9.ready2race.backend.app.event.entity.EventNoticeDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialCategory
import de.lambda9.ready2race.backend.app.material.entity.MaterialForTeamDto
import de.lambda9.ready2race.backend.app.material.entity.MaterialRequestStatus
import java.time.LocalDateTime
import java.util.UUID

/**
 * Das persönliche Dashboard eines Teilnehmenden, erreichbar über den QR-Code am Band.
 *
 * Bewusst nicht enthalten: E-Mail-Adresse, Geschlecht, Jahrgang, die Freitext-Notiz zu
 * einer Bedingung sowie deren interne Beschreibung (`description` — an ihrer Stelle steht
 * der öffentliche Text `publicNote`, siehe [MyEventRequirementDto]). Die ersten drei braucht
 * die Ansicht nicht, Notiz und Beschreibung sind für interne Augen geschrieben. Siehe
 * docs/superpowers/specs/2026-08-09-mein-event-design.md.
 */
data class MyEventDto(
    val displayName: String,
    val clubName: String?,
    val eventName: String,
    val serverTime: LocalDateTime,
    val refreshIntervalSeconds: Int,
    val running: List<MyEventMatchDto>,
    val upcoming: List<MyEventMatchDto>,
    val results: List<MyEventResultDto>,
    val unscheduled: List<MyEventRegistrationDto>,
    /**
     * Meldungen mit Lauf, die Materialanfragen tragen - der Materialblock je Meldung (Spec §11:
     * „immer sichtbar“). Meldungen ohne Lauf tragen ihn in [unscheduled].
     */
    val materialRegistrations: List<MyEventRegistrationDto> = emptyList(),
    val requirements: List<MyEventRequirementDto>,
    /** Der veranstaltungsweite Hinweisbanner (z.B. Wetterwarnung); null = kein Banner. */
    val notice: EventNoticeDto? = null,
)

data class MyEventMatchDto(
    val matchId: UUID,
    val competitionName: String,
    val categoryName: String?,
    val roundName: String?,
    val matchName: String?,
    val startTime: LocalDateTime?,
    val actualStartTime: LocalDateTime?,
    val startState: AthleteBoardStartState,
    val lane: Int?,
    /**
     * Startnummer der Meldung (`competition_registration.team_number`), gegen die die
     * Bootsnummer verglichen wird - nicht zu verwechseln mit `lane`, das die Bahn des Laufs
     * ist. Die Materialabweichung vergleicht das Boot mit dieser Nummer, nicht mit der Bahn.
     */
    val teamNumber: Int?,
    val teamName: String?,
    val clubName: String?,
    val teamMembers: List<MyEventTeamMemberDto>,
    /**
     * Zurückgezogen. Solange der Lauf noch kein öffentliches Ergebnis ist (bei
     * `FINISHED_ONLY` bis zum Beenden, unter Umständen bis zum nächsten Tag), steht die
     * Abmeldung nur hier — ohne dieses Feld sähe sie auf dem Telefon wie ein ganz normaler
     * kommender Lauf aus und schickte jemanden an den Start, der längst abgemeldet ist.
     */
    val deregistered: Boolean,
    val deregisteredReason: String?,
    /**
     * Das wirksame Materialstück des eigenen Bootes in diesem Lauf (Sicht
     * `effective_material_for_match_team`, Task 6.1) - null ohne bestätigte Boots-Anfrage.
     */
    val material: MaterialForTeamDto? = null,
)

data class MyEventTeamMemberDto(
    val name: String,
    val role: String?,
    /** true für die Person, der dieser QR-Code gehört — die Anzeige hebt sie hervor. */
    val self: Boolean,
)

data class MyEventResultDto(
    val matchId: UUID,
    /**
     * Die Meldung des eigenen Bootes — derselbe Schlüssel wie `teamId` in den Mannschaften
     * von `/latest-match-results`. Darüber markiert "Mein Event" das eigene Boot, wenn es
     * das komplette Feld des Laufs nachlädt.
     */
    val teamId: UUID?,
    val competitionName: String,
    val categoryName: String?,
    val roundName: String?,
    val matchName: String?,
    val startTime: LocalDateTime?,
    val actualStartTime: LocalDateTime?,
    val place: Int?,
    val timeString: String?,
    val penaltySeconds: Int?,
    val penaltyNote: String?,
    val failed: Boolean,
    val failedReason: String?,
    val deregistered: Boolean,
    val deregisteredReason: String?,
    /**
     * Beendet, das Ergebnis ist aber noch nicht freigegeben (ADR-0122): ohne Platz, Zeit, Strafe
     * und Ausscheidung; die Anzeige sagt „Ergebnis folgt“.
     */
    val resultPending: Boolean = false,
)

data class MyEventRegistrationDto(
    val competitionId: UUID,
    val competitionIdentifier: String,
    val competitionName: String,
    val categoryName: String?,
    val teamName: String?,
    val role: String?,
    /** Zurückgezogene Anfragen (WITHDRAWN) stehen hier nicht - siehe [MyEventMaterialDto]. */
    val material: List<MyEventMaterialDto>,
)

/**
 * Der Stand einer Materialanfrage dieser Meldung, aus Sicht des Sportlers auf den Status
 * verknappt - Angebot, Bedarf und Ampel der Veranstaltung gehen ihn nichts an, das ist Sache
 * des Vereins bei der Anmeldung. Kategorie OTHER (Riemen, Steuerausrüstung, ...) erscheint
 * bewusst mit: dies ist die einzige Stelle, an der ein Sportler nicht-Boot-Material sieht.
 */
data class MyEventMaterialDto(
    val typeName: String,
    val category: MaterialCategory,
    val providerName: String,
    val status: MaterialRequestStatus,
    val count: Int,
)

data class MyEventRequirementDto(
    val id: UUID,
    val name: String,
    /**
     * Der athletengerechte, öffentliche Text zur Bedingung (Spalte `public_note`, Migration
     * V202608111600). Die interne `description` ist eine Arbeitsanweisung für die Meldestelle
     * und wird seit dem 11.08.2026 bewusst nicht mehr ausgeliefert — wer hier einen Text
     * ergänzt, ergänzt ihn für die Öffentlichkeit.
     */
    val publicNote: String?,
    val optional: Boolean,
    /**
     * Erfüllt - und zwar VOLLSTÄNDIG: Bei einer Bedingung je Wettkampf und/oder je Tag heißt das
     * "für jeden Rahmen, in dem diese Person startet". Wer für einen von zwei Wettkämpfen
     * gewogen ist, steht hier auf nicht erfüllt und findet den Grund in [scopes].
     */
    val fulfilled: Boolean,
    /**
     * Die Aufschlüsselung, sobald die Bedingung je Tag oder je Wettkampf gilt - je Rahmen eine
     * Zeile, damit auf dem Telefon steht, WOFÜR noch etwas fehlt. Leer bei einer Bedingung ohne
     * Schalter: dort sagt [fulfilled] schon alles.
     */
    val scopes: List<MyEventRequirementScopeDto> = emptyList(),
    /**
     * Ab wann die Bedingung erledigt werden kann: erster künftiger Start der Person minus
     * `check_earliest_minutes_before`. null, wenn die Bedingung kein Fenster trägt oder kein
     * künftiger Start bekannt ist — dann zeigt die Anzeige keine Zeile.
     */
    val checkFrom: LocalDateTime?,
    /** Bis wann, analog aus `check_latest_minutes_before`. */
    val checkUntil: LocalDateTime?,
)

/**
 * Ein Bezugsrahmen einer Bedingung aus Sicht der Person: der Wettkampf und/oder der Tag, für den
 * sie erledigt sein muss.
 *
 * Die Zeitangaben rechnen gegen den ERSTEN Lauf dieses Rahmens - wer einmal für einen Wettkampf
 * an einem Tag gewogen ist, ist es für alle Runden, und der Bezugspunkt darf deshalb nicht mit
 * jeder Runde weiterwandern.
 */
data class MyEventRequirementScopeDto(
    /** Anzeigename des Wettkampfs (Kennung + Kürzel); null, wenn die Bedingung nicht je Wettkampf gilt. */
    val competitionName: String?,
    /** Der Wettkampftag; null, wenn die Bedingung nicht je Tag gilt. */
    val eventDayDate: java.time.LocalDate?,
    val fulfilled: Boolean,
    val checkFrom: LocalDateTime?,
    val checkUntil: LocalDateTime?,
)
