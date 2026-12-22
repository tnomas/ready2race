package de.lambda9.ready2race.backend.app.competitionExecution.entity

import java.util.UUID

/**
 * Ein Lauf, in dem sich Boote einen Platz teilen, der über einen Setzplatz der Folgerunde
 * entscheidet (ADR-0140). [places] nennt die mehrfach vergebenen Plätze aufsteigend.
 */
data class TiedPlacesDto(
    val matchId: UUID,
    val places: List<Int>,
)
