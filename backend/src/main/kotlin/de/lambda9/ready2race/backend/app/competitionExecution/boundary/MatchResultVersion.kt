package de.lambda9.ready2race.backend.app.competitionExecution.boundary

import de.lambda9.ready2race.backend.app.competitionExecution.entity.CompetitionMatchTeamWithRegistration
import java.security.MessageDigest

/**
 * Der Stand eines Lauf-Ergebnisses als kurze Kennung (Befund N-18 vom 21.12.2026): Zwei Leute am
 * selben Ergebnis haben einander still überschrieben. Die Ergebnis-Sicht liefert die Kennung mit,
 * das Speichern sendet sie zurück (`basedOnVersion`); steht inzwischen etwas anderes am Lauf,
 * antwortet der Server 409 statt zu überschreiben.
 *
 * Abgeleitet aus dem, was am Lauf steht - je Boot Platz, Zeit, Ausscheidung und Strafe -, nicht
 * aus einem Zähler: So zählt jede Quelle (Handeingabe, Datei, Zeitnahme, RaceClocker-Abruf), ohne
 * dass ein Schreibweg vergessen kann, den Zähler zu erhöhen. Was das Ergebnis nicht ändert, ändert
 * die Kennung nicht - ein Abruf, der dasselbe noch einmal schreibt, stört keine offene Eingabe.
 */
object MatchResultVersion {

    fun of(teams: List<CompetitionMatchTeamWithRegistration>): String {
        val canonical = teams.sortedBy { it.competitionRegistration }.joinToString("\n") { team ->
            listOf(
                team.competitionRegistration,
                team.place,
                team.timeString,
                team.failed,
                team.failedReason,
                team.penaltySeconds,
                team.penaltyNote,
            ).joinToString("|") { field -> field?.toString()?.let { "${it.length}:$it" } ?: "_" }
        }
        return MessageDigest.getInstance("SHA-256")
            .digest(canonical.toByteArray(Charsets.UTF_8))
            .take(12)
            .joinToString("") { "%02x".format(it) }
    }
}
