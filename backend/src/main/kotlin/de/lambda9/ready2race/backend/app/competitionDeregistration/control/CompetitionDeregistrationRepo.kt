package de.lambda9.ready2race.backend.app.competitionDeregistration.control

import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionDeregistrationRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_DEREGISTRATION
import org.jooq.Condition
import org.jooq.Field
import java.util.*

object CompetitionDeregistrationRepo {

    /**
     * Ob die (gejointe) Abmeldung die Runde [round] trifft - die eine Regel für jede Abfrage, die
     * ein Lauf-Team als abgemeldet ausweist. Die Views in `afterMigrate.sql` schreiben dieselbe
     * Bedingung aus.
     *
     * Eine Abmeldung mit Runde gilt in dieser Runde (in den Folgerunden steht das Boot ohnehin nur
     * noch als `out`). Eine Abmeldung **ohne** Runde wurde vor der Rundenanlage erklärt und gilt für
     * den ganzen Wettkampf: Die Rundenanlage setzt das Boot zwar als `out` in seinen Setzplatz (der
     * Gegner bekommt so sein „Freilos wegen Abmeldung“), gestartet ist es aber in keiner Runde. Der
     * reine Rundenvergleich traf sie nie, und das Boot stand öffentlich und auf den Posten als
     * Starter da (Befund R-23).
     */
    fun appliesToRound(round: Field<UUID?>): Condition =
        COMPETITION_DEREGISTRATION.COMPETITION_SETUP_ROUND.isNull
            .or(COMPETITION_DEREGISTRATION.COMPETITION_SETUP_ROUND.eq(round))

    /**
     * Wie [appliesToRound], dazu jede nicht fahrende Zeile (`out`) einer abgemeldeten Meldung: Ein
     * Boot, das in Runde n abgemeldet wurde und als `out` in eine Folgerunde getragen wird, ist dort
     * weiter „abgemeldet“ – die Abmeldung gilt **ab** ihrer Runde (Entscheidung vom 21.11.2026).
     * Die Abfragen, die `out`-Zeilen ohnehin ausschließen (Posten, Dashboard, Zeitplan), brauchen
     * den Zusatz nicht und bleiben bei [appliesToRound]; die View
     * `competition_match_team_with_registration` schreibt dieselbe Bedingung aus.
     */
    fun appliesToRow(round: Field<UUID?>, out: Field<Boolean?>): Condition =
        appliesToRound(round).or(out.isTrue)

    /**
     * Ob ein Lauf-Team in einer Liste der Boote des Laufs steht: jede fahrende Zeile und jede
     * abgemeldete (Entscheidung vom 21.11.2026: „bekommt keine Platzzahl, aber taucht mit auf“).
     * Nicht gelistet bleiben nur `out`-Platzhalter ohne Abmeldung (aus einer Vorrunde mitgeführte
     * ausgeschiedene Boote). Setzt den Join der Abmeldung über [appliesToRow] voraus.
     */
    fun listedInMatch(out: Field<Boolean?>): Condition =
        out.isFalse.or(COMPETITION_DEREGISTRATION.COMPETITION_REGISTRATION.isNotNull)

    fun create(record: CompetitionDeregistrationRecord) = COMPETITION_DEREGISTRATION.insert(record)

    fun get(competitionRegistrationId: UUID) =
        COMPETITION_DEREGISTRATION.selectOne { COMPETITION_REGISTRATION.eq(competitionRegistrationId) }

    fun delete(competitionRegistrationId: UUID) =
        COMPETITION_DEREGISTRATION.delete { COMPETITION_REGISTRATION.eq(competitionRegistrationId) }

    fun exists(competitionRegistrationId: UUID) =
        COMPETITION_DEREGISTRATION.exists { COMPETITION_REGISTRATION.eq(competitionRegistrationId) }

    fun getByRegistrations(competitionRegistrationIds: List<UUID>) =
        COMPETITION_DEREGISTRATION.select { COMPETITION_REGISTRATION.`in`(competitionRegistrationIds) }

}