package de.lambda9.ready2race.backend.app.eventInfo

import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventInfoService
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Befund R-35 (Regatta-Durchlauf 21.11.): Das Sprecher-Board nannte die Wertungskategorie eines
 * Bootes erst im Ergebnis. Die Startliste (anstehender Lauf) trägt sie jetzt ebenso.
 */
class StartListRatingCategoryTest {

    @Test
    fun `anstehender Lauf nennt die Wertungskategorie je Boot`() = testComprehension {
        val fixture = !MyEventFixture.create()
        val categoryId = UUID.randomUUID()
        !Jooq.query {
            execute(
                "insert into rating_category (id, name, organizer, created_at, updated_at) values (?, 'Masters', ?, now(), now())",
                categoryId, FIRST_ORGANIZER,
            )
            execute("update competition_registration set rating_category = ? where id = ?", categoryId, fixture.ownRegistrationId)
        }

        val upcoming = (!EventInfoService.getUpcomingCompetitionMatches(fixture.eventId, 10)).data
        val teams = upcoming.first { it.matchId == fixture.ownMatchId }.teams
        val own = teams.first { it.teamId == fixture.ownRegistrationId }
        assertEquals("Masters", own.ratingCategory?.name)
    }
}
