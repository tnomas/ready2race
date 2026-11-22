package de.lambda9.ready2race.backend.app.organizer

import de.lambda9.ready2race.backend.app.bankAccount.boundary.BankAccountService
import de.lambda9.ready2race.backend.app.bankAccount.control.BankAccountRepo
import de.lambda9.ready2race.backend.app.bankAccount.control.PayeeBankAccountRepo
import de.lambda9.ready2race.backend.app.bankAccount.entity.AssignBankAccountRequest
import de.lambda9.ready2race.backend.app.bankAccount.entity.BankAccountRequest
import de.lambda9.ready2race.backend.app.competitionCategory.boundary.CompetitionCategoryService
import de.lambda9.ready2race.backend.app.competitionCategory.entity.CompetitionCategoryRequest
import de.lambda9.ready2race.backend.app.email.boundary.EmailService
import de.lambda9.ready2race.backend.app.email.control.EmailIndividualTemplateRepo
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplateKey
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplateRequest
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.event.entity.CreateEventRequest
import de.lambda9.ready2race.backend.app.fee.boundary.FeeService
import de.lambda9.ready2race.backend.database.generated.tables.references.FEE
import de.lambda9.ready2race.backend.app.fee.entity.FeeRequest
import de.lambda9.ready2race.backend.app.organizer.boundary.OrganizerContext
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_CATEGORY
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.testing.testComprehension
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Neu Angelegtes trägt den Ausrichter der Anfrage (ADR-0113). In B1 ist das der erste Ausrichter;
 * entscheidend ist, dass der Wert über [OrganizerContext.ofRequest] kommt und nicht nur über den
 * Übergangs-Default der Spalte.
 */
class OrganizerOnWriteTest {

    @Test
    fun `die eine Stelle liefert in B1 den ersten Ausrichter`() = testComprehension {
        assertEquals(FIRST_ORGANIZER, !OrganizerContext.ofRequest())
    }

    @Test
    fun `Veranstaltung und Katalogeinträge tragen den Ausrichter`() = testComprehension {
        val event = !EventService.addEvent(CreateEventRequest.example, SYSTEM_USER)
        assertEquals(FIRST_ORGANIZER, (!EventRepo.get(event.id))!!.organizer)

        val fee = !FeeService.addFee(FeeRequest(name = "Meldegeld", description = null), SYSTEM_USER)
        assertEquals(FIRST_ORGANIZER, (!FEE.selectOne { ID.eq(fee.id) })!!.organizer)

        val category = !CompetitionCategoryService.addCompetitionCategory(
            CompetitionCategoryRequest(name = "Masters", description = null),
            SYSTEM_USER,
        )
        assertEquals(FIRST_ORGANIZER, (!COMPETITION_CATEGORY.selectOne { ID.eq(category.id) })!!.organizer)
    }

    @Test
    fun `der Standard des Ausrichters trägt ihn, die Zuordnung je Veranstaltung nicht`() = testComprehension {
        val account = !BankAccountService.addAccount(
            BankAccountRequest(holder = "Regattaverein", iban = "DE02120300000000202051", bic = "BYLADEM1001", bank = "Bank"),
            SYSTEM_USER,
        )
        assertEquals(FIRST_ORGANIZER, (!BankAccountRepo.get(account.id))!!.organizer)

        !BankAccountService.assignAccount(AssignBankAccountRequest(bankAccount = account.id, event = null), SYSTEM_USER)
        assertEquals(FIRST_ORGANIZER, (!PayeeBankAccountRepo.getDefault(FIRST_ORGANIZER))!!.organizer)

        val event = !EventService.addEvent(CreateEventRequest.example, SYSTEM_USER)
        !BankAccountService.assignAccount(AssignBankAccountRequest(bankAccount = account.id, event = event.id), SYSTEM_USER)
        assertEquals(null, (!PayeeBankAccountRepo.getByEvent(event.id))!!.organizer)

        // Ein zweites Setzen des Standards ersetzt ihn, statt eine zweite Zeile anzulegen.
        !BankAccountService.assignAccount(AssignBankAccountRequest(bankAccount = account.id, event = null), SYSTEM_USER)
        assertEquals(FIRST_ORGANIZER, (!PayeeBankAccountRepo.getDefault(FIRST_ORGANIZER))!!.organizer)
    }

    @Test
    fun `eigene Mailvorlage gehört dem Ausrichter`() = testComprehension {
        !EmailService.setTemplate(
            EmailTemplateKey.USER_REGISTRATION,
            EmailLanguage.DE,
            SYSTEM_USER,
            EmailTemplateRequest(subject = "Willkommen", body = "Hallo", bodyIsHtml = false),
        )
        !EmailService.setTemplate(
            EmailTemplateKey.USER_REGISTRATION,
            EmailLanguage.DE,
            SYSTEM_USER,
            EmailTemplateRequest(subject = "Willkommen 2", body = "Hallo", bodyIsHtml = false),
        )
        val stored = !EmailIndividualTemplateRepo.get(EmailTemplateKey.USER_REGISTRATION, EmailLanguage.DE, FIRST_ORGANIZER)
        assertEquals(FIRST_ORGANIZER, stored!!.organizer)
        assertEquals("Willkommen 2", stored.subject)
    }
}
