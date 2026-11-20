package de.lambda9.ready2race.backend.app.contactInformation.control

import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.records.ContactInformationUsageRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.COMPETITION_SETUP_TEMPLATE
import de.lambda9.ready2race.backend.database.generated.tables.references.CONTACT_INFORMATION_USAGE
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.andThen
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID

object ContactInformationUsageRepo {

    fun upsert(
        record: ContactInformationUsageRecord,
    ): JIO<ContactInformationUsageRecord> = Jooq.query {
        with(CONTACT_INFORMATION_USAGE) {
            update(this)
                .set(record)
                .where(record.event?.let { EVENT.eq(it) } ?: EVENT.isNull.and(ORGANIZER.eq(record.organizer)))
                .execute()
        }
    }.andThen {
        if (it < 1) {
            CONTACT_INFORMATION_USAGE.insertReturning(record)
        } else {
            KIO.ok(record)
        }
    }

    fun getByEvent(eventId: UUID) =
        CONTACT_INFORMATION_USAGE.selectOne { EVENT.eq(eventId) }

    /** Die Vorgabe des Ausrichters [organizerId] (Zeile ohne Veranstaltung, ADR-0113). */
    fun getDefault(organizerId: UUID) =
        CONTACT_INFORMATION_USAGE.selectOne { EVENT.isNull.and(ORGANIZER.eq(organizerId)) }

    fun deleteByEvent(eventId: UUID) =
        CONTACT_INFORMATION_USAGE.delete { EVENT.eq(eventId) }

    fun deleteDefault(organizerId: UUID) =
        CONTACT_INFORMATION_USAGE.delete { EVENT.isNull.and(ORGANIZER.eq(organizerId)) }

    fun create(record: ContactInformationUsageRecord) = CONTACT_INFORMATION_USAGE.insert(record)

    fun getAsJson(eventId: UUID) = CONTACT_INFORMATION_USAGE.selectAsJson { EVENT.eq(eventId) }

    fun insertJsonData(data: String) = CONTACT_INFORMATION_USAGE.insertJsonDataIgnoringUniqueIndexes(data)

}