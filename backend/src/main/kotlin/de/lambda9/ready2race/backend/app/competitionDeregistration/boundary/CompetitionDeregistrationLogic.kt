package de.lambda9.ready2race.backend.app.competitionDeregistration.boundary

import de.lambda9.ready2race.backend.app.eventRegistration.entity.OpenForRegistrationType

/**
 * Die Entscheidung, ob eine Abmeldung noch in die Meldeliste gehört oder schon ins Ergebnis —
 * herausgezogen aus [CompetitionDeregistrationService], damit sie ohne Datenbank prüfbar ist.
 */
object CompetitionDeregistrationLogic {

    /**
     * Ob die Meldung noch änderbar ist und deshalb gelöscht statt abgemeldet wird (Entscheidung vom
     * 21.11.2026: Abmelden auch in der Nachmeldephase). In der regulären Meldephase ist jede Meldung
     * änderbar, in der Nachmeldephase nur die Nachmeldungen; nach dem Ende der Nachmeldung keine.
     * Dieselbe Regel wie `CompetitionRegistrationRepo` beim Ändern (REGULAR → nicht nachgemeldet,
     * LATE → nachgemeldet).
     *
     * Hat der Wettkampf schon Runden ([roundsExist]), ist keine Meldung mehr änderbar, gleich in
     * welcher Phase: Löschen lehnt der Server dann ab (`COMPETITION_REGISTRATION_ROUND_EXISTING`).
     * Ohne diese Ausnahme ließ sich ein Boot, das schon in Läufen stand, bei laufendem Meldezeitraum
     * weder löschen noch abmelden (Befund N-29 vom 22.12.2026).
     */
    fun stillChangeable(phase: OpenForRegistrationType, isLate: Boolean, roundsExist: Boolean = false): Boolean =
        !roundsExist && when (phase) {
            OpenForRegistrationType.REGULAR -> true
            OpenForRegistrationType.LATE -> isLate
            OpenForRegistrationType.CLOSED -> false
        }

    /**
     * Ob für ein Boot in seinem Lauf bereits gewertet wurde: entweder ist ein Platz vergeben oder
     * es ist als ausgeschieden (DNS/DNF/DQ) eingetragen. Beides trägt der Schiedsrichter im
     * Ergebnis ein, beides ist also eine Wertung.
     *
     * Bewusst nicht dabei: `out` und `deregistered`. Beide markieren Boote, die schon vor dieser
     * Runde weg waren und nur mitgeführt werden — in dieser Runde wurde für sie nichts gewertet.
     * Sonst würde eine einzige frühere Abmeldung jede weitere blockieren.
     */
    fun teamIsScored(place: Int?, failed: Boolean): Boolean = place != null || failed

    /**
     * Ob die Wertung des Laufs begonnen hat.
     *
     * Gefragt wird über **alle** Boote des Laufs, nicht nur über das abzumeldende: Plätze werden
     * innerhalb eines Laufs relativ vergeben (1..n über die tatsächlich gefahrenen Boote, siehe die
     * Platz-Prüfung in `CompetitionExecutionService.updateMatchResult`). Sobald für irgendein Boot
     * gewertet wurde, steht das Feld fest; ein Boot dann noch aus der Meldeliste zu nehmen, würde
     * die bereits vergebenen Plätze hinter dem Rücken des Schiedsrichters verschieben. Ab diesem
     * Punkt gehört die Abmeldung ins Ergebnis — dort als Ausscheidung.
     *
     * Vor der ersten Wertung ist der Lauf dagegen unangetastet: eine frisch gesetzte Runde ohne ein
     * einziges Ergebnis erlaubt die Abmeldung.
     */
    fun scoringHasStarted(teamsScored: List<Boolean>): Boolean = teamsScored.any { it }
}
