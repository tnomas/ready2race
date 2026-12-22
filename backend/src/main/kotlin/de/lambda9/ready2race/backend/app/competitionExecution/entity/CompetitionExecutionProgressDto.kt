package de.lambda9.ready2race.backend.app.competitionExecution.entity

data class CompetitionExecutionProgressDto(
    val rounds: List<CompetitionRoundDto>,
    val canNotCreateRoundReasons: List<CompetitionExecutionCanNotCreateRoundReason>,
    val isChallengeEvent: Boolean,
    /**
     * Die Läufe der aktuellen Runde, in denen ein Gleichstand einen Setzplatz der Folgerunde
     * berührt - die Einzelheiten zum Grund `TIED_PLACES` (ADR-0140). Sonst leer.
     */
    val tiedPlaces: List<TiedPlacesDto> = emptyList(),
)
