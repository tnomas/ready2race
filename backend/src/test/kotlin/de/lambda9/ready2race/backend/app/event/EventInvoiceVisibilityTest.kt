package de.lambda9.ready2race.backend.app.event

import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.PrivilegeRecord
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * Review B3b: Präfix und Rechnungsstand stehen in `GET /event` nur für Veranstaltungen des Ausrichters, in
 * dessen Kontext das Kasse-Recht geprüft wurde - die Liste enthält bis B4 auch Veranstaltungen anderer
 * Ausrichter.
 */
class EventInvoiceVisibilityTest {

    private val own = UUID.randomUUID()
    private val foreign = UUID.randomUUID()

    private fun user(vararg privileges: Pair<String, String>) = AppUserWithPrivilegesRecord().apply {
        this.privileges = privileges.map { (action, resource) ->
            PrivilegeRecord(id = UUID.randomUUID(), action = action, resource = resource, scope = "GLOBAL")
        }.toTypedArray()
    }

    @Test
    fun `Kasse sieht Präfix nur an Veranstaltungen ihres Ausrichters`() {
        val cash = user("READ" to "EVENT", "READ" to "INVOICE")
        assertTrue(EventService.invoiceVisible(cash, own, own))
        assertFalse(EventService.invoiceVisible(cash, foreign, own), "fremder Ausrichter in der Liste")
        assertTrue(EventService.invoiceVisible(cash, foreign, null), "Plattform-Kontext")
    }

    @Test
    fun `ohne Kasse-Recht nie`() {
        assertFalse(EventService.invoiceVisible(user("READ" to "EVENT"), own, own))
        assertFalse(EventService.invoiceVisible(null, own, own))
        assertTrue(EventService.invoiceVisible(user("UPDATE" to "INVOICE"), own, own))
    }
}
