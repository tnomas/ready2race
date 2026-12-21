package de.lambda9.ready2race.backend.app.timing.entity

import java.time.LocalDateTime
import java.util.UUID

data class TimingTeamDto(
    val competitionMatchTeam: UUID,
    val startNumber: Int?,
    val teamName: String?,
    val clubName: String?,
    val participantNames: List<String>,
    val competitionName: String?,
    val matchName: String?,
    /** See [TimingMatchPhase] - lets boards put the currently expected teams first. */
    val matchPhase: TimingMatchPhase,
    /**
     * Der Lauf des Boots (Kennung des Setup-Laufs). Damit gruppiert der Leitstand seine Ergebnisse
     * je Lauf und trägt einen vergessenen Start am Lauf nach - nie über den Namen zuordnen.
     */
    val competitionMatch: UUID? = null,
    /** Ist-Start des Laufs, wie ihn Steg oder Zeitnahme erfasst haben - Vorschlag beim Nachtragen. */
    val matchStartedAt: LocalDateTime? = null,
)
