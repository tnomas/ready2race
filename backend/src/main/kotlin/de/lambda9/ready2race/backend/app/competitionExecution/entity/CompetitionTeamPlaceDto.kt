package de.lambda9.ready2race.backend.app.competitionExecution.entity

import de.lambda9.ready2race.backend.app.ratingcategory.entity.RatingCategoryRef
import java.util.UUID

data class CompetitionTeamPlaceDto(
    val competitionRegistrationId: UUID,
    val teamNumber: Int,
    val teamName: String?,
    val clubId: UUID,
    val clubName: String,
    val actualClubName: String?,
    val namedParticipants: List<CompetitionTeamNamedParticipantDto>,
    /**
     * Der wettkampfweite Platz aus der Rundenlogik. Er trägt weiterhin die Urkunde. `null` für ein
     * Boot ohne Wertung ([excluded]: abgemeldet, ausgeschieden mit DNF/DSQ/DNS): es steht mit, aber
     * ohne Platzzahl am Ende. Bis zum 22.12.2026 kam ein DNF/DSQ-Boot hier mit dem rechnerischen
     * Platz zurück - zwei davon teilten sich „Platz 5“ (Befund N-25).
     */
    val place: Int?,
    /** Die Wertungskategorie der Mannschaft, `null` ohne Zuordnung. */
    val ratingCategory: RatingCategoryRef?,
    /**
     * Der Platz innerhalb der Wertungskategorie, ab 1 — das ist die Zahl in der
     * Platzierungsansicht und im Ergebnis-PDF. `null` für ausgeschiedene und abgemeldete
     * Mannschaften.
     */
    val categoryPlace: Int?,
    /**
     * Die Partie, in der der Platz gefahren wurde — nur gesetzt, wenn die Runde je Partie
     * gewertet wird und mehrere Partien je einen Ersten haben.
     */
    val matchName: String?,
    val deregistered: Boolean,
    val deregistrationReason: String?,
    val excluded: Boolean,
    /** Ohne Wertung gefahren: DNF, DSQ, DNS … */
    val failed: Boolean = false,
    /** Der Grund dazu, wie er am Lauf steht („DNF“, „DSQ“, Freitext); `null` ohne Angabe. */
    val failedReason: String? = null,
)