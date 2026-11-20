package de.lambda9.ready2race.backend.app.bankAccount

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.RequestScope
import de.lambda9.ready2race.backend.app.bankAccount.boundary.BankAccountService
import de.lambda9.ready2race.backend.app.bankAccount.control.PayeeBankAccountRepo
import de.lambda9.ready2race.backend.app.bankAccount.entity.AssignBankAccountRequest
import de.lambda9.ready2race.backend.app.bankAccount.entity.BankAccountRequest
import de.lambda9.ready2race.backend.app.contactInformation.boundary.ContactInformationService
import de.lambda9.ready2race.backend.app.contactInformation.control.ContactInformationUsageRepo
import de.lambda9.ready2race.backend.app.contactInformation.entity.AssignContactInformationRequest
import de.lambda9.ready2race.backend.app.contactInformation.entity.ContactInformationRequest
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.event.entity.CreateEventRequest
import de.lambda9.ready2race.backend.app.withRequestScope
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.records.OrganizerRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.ORGANIZER
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.KIO.Companion.unsafeRunSync
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertNull

/**
 * Review B3b: Die Vorgabe (Bankverbindung, Kontakt ohne Veranstaltung) gehört genau einem Ausrichter.
 * Lesen, Löschen und der Rückfall der Rechnungserzeugung greifen nur die Vorgabe des eigenen Ausrichters;
 * mit `event` liefert das Lesen zusätzlich die geerbte Vorgabe (`inherited`), damit ein Konto nur an der
 * Veranstaltung sie nicht über den Katalog-Abruf ohne `event` (403) holen muss.
 */
class OrganizerDefaultsTest {

    /** Läuft [this] im geprüften Kontext des Ausrichters [organizer] (wie nach der zentralen Prüfung), in derselben Transaktion. */
    private fun <E, A> App<E, A>.inOrganizer(organizer: UUID): App<E, A> = KIO.comprehension {
        val env = !KIO.access<JEnv>()
        unsafeRunSync(env.withRequestScope(RequestScope.forOrganizer(organizer))).fold(
            onError = { cause -> error("im Ausrichter $organizer gescheitert: $cause") },
            onSuccess = { KIO.ok(it) },
        )
    }

    @Test
    fun `Vorgabe je Ausrichter - lesen, erben, löschen`() = testComprehension {
        val account = !BankAccountService.addAccount(
            BankAccountRequest(holder = "Erster", iban = "DE02120300000000202051", bic = "BYLADEM1001", bank = "Bank"),
            SYSTEM_USER,
        )
        val contact = !ContactInformationService.addContact(ContactInformationRequest.example, SYSTEM_USER)
        val event = !EventService.addEvent(CreateEventRequest.example, SYSTEM_USER)

        // Ohne eigene Zuordnung und ohne Vorgabe: nichts geerbt.
        val empty = !BankAccountService.getAssigned(event.id)
        assertNull(empty.dto.assigned)
        assertNull(empty.dto.inherited)

        !BankAccountService.assignAccount(AssignBankAccountRequest(bankAccount = account.id, event = null), SYSTEM_USER)
        !ContactInformationService.assignContact(AssignContactInformationRequest(contact = contact.id, event = null), SYSTEM_USER)

        // Zweiter Ausrichter mit eigener Vorgabe: Die Lesepfade des ersten dürfen sie weder sehen noch an ihr
        // scheitern (früher: fetchOne über alle Zeilen ohne Veranstaltung, mit zweien ein 500er).
        val second = UUID.randomUUID()
        val now = LocalDateTime.now()
        !ORGANIZER.insert(OrganizerRecord(second, "Zweiter", "zweiter-vorgabe", now, null, now, null))
        val foreign = !BankAccountService.addAccount(
            BankAccountRequest(holder = "Zweiter", iban = "DE89370400440532013000", bic = "COBADEFFXXX", bank = "Bank"),
            SYSTEM_USER,
        ).inOrganizer(second)
        !BankAccountService.assignAccount(AssignBankAccountRequest(bankAccount = foreign.id, event = null), SYSTEM_USER)
            .inOrganizer(second)

        val withEvent = !BankAccountService.getAssigned(event.id).inOrganizer(FIRST_ORGANIZER)
        assertNull(withEvent.dto.assigned, "die Veranstaltung hat keine eigene")
        assertEquals(account.id, assertNotNull(withEvent.dto.inherited).id, "geerbt vom eigenen Ausrichter")
        val withoutEvent = !BankAccountService.getAssigned(null).inOrganizer(FIRST_ORGANIZER)
        assertEquals(account.id, assertNotNull(withoutEvent.dto.assigned).id)
        assertNull(withoutEvent.dto.inherited, "ohne event kein inherited")
        assertEquals(foreign.id, (!BankAccountService.getAssigned(null).inOrganizer(second)).dto.assigned?.id)

        val contactWithEvent = !ContactInformationService.getAssigned(event.id).inOrganizer(FIRST_ORGANIZER)
        assertEquals(contact.id, assertNotNull(contactWithEvent.dto.inherited).id)

        // Rückfall der Rechnungserzeugung: die Vorgabe des Ausrichters der Veranstaltung.
        assertEquals(account.id, (!PayeeBankAccountRepo.getDefault(FIRST_ORGANIZER))?.bankAccount)

        // Löschen der Vorgabe trifft nur den eigenen Ausrichter (früher: alle Zeilen ohne Veranstaltung).
        !BankAccountService.assignAccount(AssignBankAccountRequest(bankAccount = null, event = null), SYSTEM_USER)
            .inOrganizer(FIRST_ORGANIZER)
        assertNull(!PayeeBankAccountRepo.getDefault(FIRST_ORGANIZER))
        assertEquals(foreign.id, (!PayeeBankAccountRepo.getDefault(second))?.bankAccount)
        !ContactInformationService.assignContact(AssignContactInformationRequest(contact = null, event = null), SYSTEM_USER)
            .inOrganizer(second)
        assertEquals(contact.id, (!ContactInformationUsageRepo.getDefault(FIRST_ORGANIZER))?.contactInformation)
    }
}
