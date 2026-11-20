package de.lambda9.ready2race.backend.app.auth

import de.lambda9.ready2race.backend.app.auth.control.ClubFilter
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/** Der eine Vereinsfilter des eigenen Geltungsbereichs (ADR-0119). */
class ClubFilterTest {

    private val club = UUID.randomUUID()
    private val other = UUID.randomUUID()

    @Test
    fun `voller Scope sieht alles, OWN den eigenen Verein, OWN ohne Verein nichts`() {
        assertEquals(ClubFilter.All, ClubFilter.of(Privilege.Scope.GLOBAL, null))
        assertEquals(ClubFilter.All, ClubFilter.of(Privilege.Scope.GLOBAL, club))
        assertEquals(ClubFilter.Only(club), ClubFilter.of(Privilege.Scope.OWN, club))
        assertEquals(ClubFilter.None, ClubFilter.of(Privilege.Scope.OWN, null))

        assertTrue(ClubFilter.All.admits(null))
        assertTrue(ClubFilter.Only(club).admits(club))
        assertFalse(ClubFilter.Only(club).admits(other))
        assertFalse(ClubFilter.Only(club).admits(null))
        // Früher ließ `scope == OWN && clubId != object.club` ein Konto ohne Verein an Objekte ohne Verein.
        assertFalse(ClubFilter.None.admits(null))
    }
}
