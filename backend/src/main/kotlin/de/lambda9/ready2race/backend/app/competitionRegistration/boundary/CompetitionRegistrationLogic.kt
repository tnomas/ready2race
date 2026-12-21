package de.lambda9.ready2race.backend.app.competitionRegistration.boundary

import java.util.*

/**
 * Regeln der Wettkampfmeldung ohne Datenbank, herausgezogen aus [CompetitionRegistrationService].
 */
object CompetitionRegistrationLogic {

    /**
     * Ob eine Meldung jede Rolle des Wettkampfs genau einmal nennt. Eine Meldung, die Rollen
     * auslässt (im Grenzfall alle: die „leere Meldung“), ist nicht meldbar; wie viele Personen je
     * Rolle nötig sind, prüft der Service je genannter Rolle.
     */
    fun namesEveryRoleOnce(required: Set<UUID>, supplied: List<UUID>): Boolean =
        supplied.size == supplied.toSet().size && supplied.toSet() == required
}
