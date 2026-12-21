package de.lambda9.ready2race.backend.app.event.control

import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.*

/**
 * Löscht eine Veranstaltung mit allem, was an ihr hängt (ADR-0135).
 *
 * Die meisten Tabellen folgen der Veranstaltung per `on delete cascade`. Was das nicht tut – Meldungen,
 * Läufe, Protokolle, die Marken der Zeitnahme –, wird hier vorher ausdrücklich entfernt, in der
 * Reihenfolge der Fremdschlüssel. Rechnungen fasst die Stelle nicht an: Eine Veranstaltung mit
 * Rechnungen scheitert am Fremdschlüssel, und das ist gewollt.
 */
object EventPurgeRepo {

    private const val COMPETITIONS = "(select id from competition where event = ?)"
    private const val REGISTRATIONS = "(select id from competition_registration where competition in $COMPETITIONS)"

    private val statements = listOf(
        "delete from timing_start_sequence where event = ?",
        "delete from timing_time_mark where event = ?",
        "delete from timing_profile_assignment where event = ?",
        "delete from substitution where competition_registration in $REGISTRATIONS",
        "delete from competition_deregistration where competition_registration in $REGISTRATIONS",
        "delete from competition_match_team where competition_registration in $REGISTRATIONS",
        """delete from competition_match where competition_setup_match in (
               select m.id from competition_setup_match m
                   join competition_setup_round r on r.id = m.competition_setup_round
                   join competition_properties p on p.id = r.competition_setup
               where p.competition in $COMPETITIONS)""",
        "delete from competition_registration where competition in $COMPETITIONS",
        """delete from app_user_registration_competition_registration_fee
           where app_user_registration_competition_registration in (
               select id from app_user_registration_competition_registration where competition_id in $COMPETITIONS)""",
        "delete from app_user_registration_competition_registration where competition_id in $COMPETITIONS",
        "delete from produce_invoice_for_registration where event_registration in (select id from event_registration where event = ?)",
        "delete from event_registration where event = ?",
        "delete from event_participant where event = ?",
        "delete from participant_tracking_change where event = ?",
        "delete from participant_tracking where event = ?",
        "delete from participant_requirement_log where event = ?",
        "delete from caterer_transaction where event_id = ?",
        "delete from certificate_of_event_participation_sending_job where event = ?",
        "delete from event where id = ?",
    )

    /** Liefert, ob es die Veranstaltung gab. */
    fun purge(eventId: UUID): JIO<Boolean> = Jooq.query {
        statements.map { execute(it, eventId) }.last() > 0
    }
}
