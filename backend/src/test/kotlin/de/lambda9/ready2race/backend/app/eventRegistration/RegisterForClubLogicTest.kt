package de.lambda9.ready2race.backend.app.eventRegistration

import de.lambda9.ready2race.backend.app.eventRegistration.boundary.RegisterForClubLogic
import de.lambda9.ready2race.backend.app.eventRegistration.boundary.RegisterForClubLogic.Decision
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/** Melden für einen Verein (`?clubId=`): wer für wen melden darf. */
class RegisterForClubLogicTest {

    private val own = UUID.randomUUID()
    private val foreign = UUID.randomUUID()

    @Test
    fun aClubRegistersForItselfOnly() {
        assertEquals(Decision.For(own), RegisterForClubLogic.actingClub(null, own, mayOwn = true, mayOffice = false))
        assertEquals(Decision.For(own), RegisterForClubLogic.actingClub(own, own, mayOwn = true, mayOffice = false))
        assertEquals(Decision.Refused, RegisterForClubLogic.actingClub(foreign, own, mayOwn = true, mayOffice = false))
    }

    @Test
    fun theOfficeRegistersForAnyClub() {
        assertEquals(Decision.For(foreign), RegisterForClubLogic.actingClub(foreign, null, mayOwn = false, mayOffice = true))
        assertEquals(Decision.For(foreign), RegisterForClubLogic.actingClub(foreign, own, mayOwn = true, mayOffice = true))
    }

    /** Ein Büro-Konto mit Vereinszugehörigkeit wählt den eigenen Verein: kein zweites Recht nötig. */
    @Test
    fun theOfficeMayNameItsOwnClubWithoutTheClubRight() {
        assertEquals(Decision.For(own), RegisterForClubLogic.actingClub(own, own, mayOwn = false, mayOffice = true))
    }

    @Test
    fun withoutAnyRightNothingGoes() {
        assertEquals(Decision.Refused, RegisterForClubLogic.actingClub(null, own, mayOwn = false, mayOffice = false))
        assertEquals(Decision.Refused, RegisterForClubLogic.actingClub(own, own, mayOwn = false, mayOffice = false))
        // Das Büro ohne Angabe eines Vereins meldet für niemanden.
        assertEquals(Decision.Refused, RegisterForClubLogic.actingClub(null, null, mayOwn = false, mayOffice = true))
    }

    /** Konto mit Melderecht, aber ohne Verein und ohne Angabe: Die Route antwortet dann sprechend. */
    @Test
    fun anAccountWithoutAClubGetsNoClub() {
        assertEquals(Decision.For(null), RegisterForClubLogic.actingClub(null, null, mayOwn = true, mayOffice = false))
    }
}
