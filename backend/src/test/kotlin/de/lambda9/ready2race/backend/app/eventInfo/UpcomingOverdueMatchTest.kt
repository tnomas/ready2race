package de.lambda9.ready2race.backend.app.eventInfo

import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventInfoService
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * Befund D-2 (Regatta-Durchlauf 29.11.): Das Sprecher-Programm verlor einen Lauf, dessen geplante
 * Startzeit verstrichen war, der aber noch nicht aufgerufen war („Ausstehend (0)“). Wer überzieht,
 * muss den nächsten Lauf weiter ansagen können: Ein überfälliger, nicht aufgerufener, offener Lauf
 * bleibt in `upcoming-matches`. Aufgerufene Läufe kommen über `running-matches`, beendete über die
 * Ergebnisse – die bleiben hier draußen, sobald ihre Zeit vorbei ist.
 */
class UpcomingOverdueMatchTest {

    @Test
    fun `ueberfaelliger, nicht aufgerufener Lauf bleibt anstehend`() = testComprehension {
        val fixture = !MyEventFixture.create()
        !Jooq.query {
            execute(
                "update competition_match set start_time = now() at time zone 'Europe/Berlin' - interval '6 minutes' where competition_setup_match = ?",
                fixture.ownMatchId,
            )
        }

        val upcoming = (!EventInfoService.getUpcomingCompetitionMatches(fixture.eventId, 10)).data
        assertTrue(upcoming.any { it.matchId == fixture.ownMatchId })
    }

    @Test
    fun `ueberfaelliger Lauf, der aufgerufen oder beendet ist, steht nicht mehr an`() = testComprehension {
        val fixture = !MyEventFixture.create()
        !Jooq.query {
            execute(
                "update competition_match set start_time = now() at time zone 'Europe/Berlin' - interval '6 minutes', activated_at = now() at time zone 'Europe/Berlin' where competition_setup_match = ?",
                fixture.ownMatchId,
            )
            execute(
                "update competition_match set start_time = now() at time zone 'Europe/Berlin' - interval '6 minutes', finished_at = now() at time zone 'Europe/Berlin' where competition_setup_match = ?",
                fixture.foreignMatchId,
            )
        }

        val upcoming = (!EventInfoService.getUpcomingCompetitionMatches(fixture.eventId, 10)).data
        assertFalse(upcoming.any { it.matchId == fixture.ownMatchId })
        assertFalse(upcoming.any { it.matchId == fixture.foreignMatchId })
    }
}
