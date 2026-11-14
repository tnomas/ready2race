package de.lambda9.ready2race.backend.app.organizer

import de.lambda9.ready2race.backend.app.sequence.control.SequenceRepo
import de.lambda9.ready2race.backend.app.sequence.entity.SequenceConsumer
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.generated.tables.records.OrganizerRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.ORGANIZER
import de.lambda9.ready2race.backend.database.generated.tables.references.SEQUENCE
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals

/**
 * Rechnungszähler je Ausrichter (ADR-0113): Der erste Ausrichter zählt mit dem Stand weiter, den
 * der installationsweite Zähler hatte – die nächste Rechnungsnummer schließt lückenlos an. Ein
 * weiterer Ausrichter beginnt bei 1, ohne den ersten zu berühren, und ein zweiter Start legt keinen
 * Zähler doppelt an.
 */
class InvoiceSequenceOrganizerTest {

    @Test
    fun `erster Ausrichter zählt lückenlos weiter, ein neuer beginnt bei 1`() = testComprehension {
        // Stand wie nach der Migration eines Bestands, dessen letzte Rechnung die 41 war.
        !SequenceRepo.set(FIRST_ORGANIZER, SequenceConsumer.INVOICE, 42)

        assertEquals(42, !SequenceRepo.getAndIncrement(FIRST_ORGANIZER, SequenceConsumer.INVOICE))
        assertEquals(43, !SequenceRepo.getAndIncrement(FIRST_ORGANIZER, SequenceConsumer.INVOICE))

        val second = UUID.randomUUID()
        val now = LocalDateTime.now()
        !ORGANIZER.insert(OrganizerRecord(second, "Zweiter", "zweiter-test", now, null, now, null))
        !SequenceRepo.addMissing()
        !SequenceRepo.addMissing() // zweiter Start: nichts doppelt

        assertEquals(1, !SequenceRepo.getAndIncrement(second, SequenceConsumer.INVOICE))
        assertEquals(44, !SequenceRepo.getAndIncrement(FIRST_ORGANIZER, SequenceConsumer.INVOICE))

        val rows = !Jooq.query {
            fetchCount(SEQUENCE, SEQUENCE.CONSUMER.eq(SequenceConsumer.INVOICE.name))
        }
        assertEquals(2, rows)
    }
}
