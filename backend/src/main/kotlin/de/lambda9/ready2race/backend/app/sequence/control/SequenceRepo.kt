package de.lambda9.ready2race.backend.app.sequence.control

import de.lambda9.ready2race.backend.app.sequence.entity.SequenceConsumer
import de.lambda9.ready2race.backend.database.generated.tables.records.SequenceRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.ORGANIZER
import de.lambda9.ready2race.backend.database.generated.tables.references.SEQUENCE
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.DSLContext
import java.util.UUID

object SequenceRepo {

    /** Legt je Ausrichter die fehlenden Zähler an (Rechnungsnummern sind je Ausrichter, ADR-0113). */
    fun addMissing(): JIO<Unit> = Jooq.query {
        val persisted = fetch(SEQUENCE).map { it.organizer to it.consumer }.toSet()
        val new = fetch(ORGANIZER).map { it.id!! }.flatMap { organizer ->
            SequenceConsumer.entries
                .filter { (organizer to it.name) !in persisted }
                .map {
                    SequenceRecord(
                        organizer = organizer,
                        consumer = it.name,
                        value = 1,
                        step = 1,
                    )
                }
        }
        batchInsert(new).execute()
    }

    fun getAndIncrement(
        organizer: UUID,
        consumer: SequenceConsumer,
    ): JIO<Long> = Jooq.query {
        with(SEQUENCE) {
            selectFrom(this)
                .where(ORGANIZER.eq(organizer))
                .and(CONSUMER.eq(consumer.name))
                .forUpdate()
                .fetchOne()!!.let {
                    val value = it.value
                    it.value = value + 1
                    it.update()
                    value
                }
        }
    }

    fun set(
        organizer: UUID,
        consumer: SequenceConsumer,
        value: Long,
    ): JIO<Unit> = Jooq.query {
        with(SEQUENCE) {
            selectFrom(this)
                .where(ORGANIZER.eq(organizer))
                .and(CONSUMER.eq(consumer.name))
                .forUpdate()
                .fetchOne()!!
                .apply { this.value = value }
                .update()
        }
    }
}