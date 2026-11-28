package de.lambda9.ready2race.backend.app.organizer.control

import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerAssetKind
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerPublicContactDto
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerPublicEventDto
import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.exists
import de.lambda9.ready2race.backend.database.generated.tables.records.OrganizerAssetRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.OrganizerRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.CONTACT_INFORMATION
import de.lambda9.ready2race.backend.database.generated.tables.references.CONTACT_INFORMATION_USAGE
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_DAY
import de.lambda9.ready2race.backend.database.generated.tables.references.ORGANIZER
import de.lambda9.ready2race.backend.database.generated.tables.references.ORGANIZER_ASSET
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.backend.database.update
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL
import java.util.UUID

object OrganizerRepo {

    fun get(id: UUID): JIO<OrganizerRecord?> = ORGANIZER.selectOne { ID.eq(id) }

    fun update(record: OrganizerRecord, f: OrganizerRecord.() -> Unit): JIO<OrganizerRecord> = ORGANIZER.update(record, f)

    fun getByShortName(shortName: String): JIO<OrganizerRecord?> = ORGANIZER.selectOne { SHORT_NAME.eq(shortName) }

    fun shortNameTaken(shortName: String, except: UUID): JIO<Boolean> =
        ORGANIZER.exists { SHORT_NAME.eq(shortName).and(ID.ne(except)) }

    /** Der Ausrichter einer Veranstaltung. */
    fun ofEvent(eventId: UUID): JIO<UUID?> = EVENT.selectOne({ ORGANIZER }) { ID.eq(eventId) }

    fun hasAsset(organizer: UUID, kind: OrganizerAssetKind): JIO<Boolean> =
        ORGANIZER_ASSET.exists { ORGANIZER.eq(organizer).and(KIND.eq(kind.name)) }

    fun getAsset(organizer: UUID, kind: OrganizerAssetKind): JIO<OrganizerAssetRecord?> =
        ORGANIZER_ASSET.selectOne { ORGANIZER.eq(organizer).and(KIND.eq(kind.name)) }

    fun upsertAsset(record: OrganizerAssetRecord): JIO<Unit> = Jooq.query {
        insertInto(ORGANIZER_ASSET)
            .set(record)
            .onConflict(ORGANIZER_ASSET.ORGANIZER, ORGANIZER_ASSET.KIND)
            .doUpdate()
            .set(record)
            .execute()
        Unit
    }

    fun deleteAsset(organizer: UUID, kind: OrganizerAssetKind): JIO<Int> =
        ORGANIZER_ASSET.delete { ORGANIZER.eq(organizer).and(KIND.eq(kind.name)) }

    /** Kontakt der Einstiegsseite: die Kontakt-Vorgabe des Ausrichters (ohne Veranstaltung). */
    fun defaultContact(organizer: UUID): JIO<OrganizerPublicContactDto?> = Jooq.query {
        select(
            CONTACT_INFORMATION.NAME,
            CONTACT_INFORMATION.ADDRESS_STREET,
            CONTACT_INFORMATION.ADDRESS_ZIP,
            CONTACT_INFORMATION.ADDRESS_CITY,
            CONTACT_INFORMATION.EMAIL,
        )
            .from(CONTACT_INFORMATION_USAGE)
            .join(CONTACT_INFORMATION).on(CONTACT_INFORMATION.ID.eq(CONTACT_INFORMATION_USAGE.CONTACT_INFORMATION))
            .where(CONTACT_INFORMATION_USAGE.EVENT.isNull)
            .and(CONTACT_INFORMATION_USAGE.ORGANIZER.eq(organizer))
            .fetchOne { r ->
                OrganizerPublicContactDto(
                    name = r.value1()!!,
                    addressStreet = r.value2()!!,
                    addressZip = r.value3()!!,
                    addressCity = r.value4()!!,
                    email = r.value5()!!,
                )
            }
    }

    /** Veröffentlichte Veranstaltungen des Ausrichters, auch vergangene (die Seite ordnet sie). */
    fun publishedEvents(organizer: UUID, limit: Int): JIO<List<OrganizerPublicEventDto>> = Jooq.query {
        val from = DSL.min(EVENT_DAY.DATE)
        val to = DSL.max(EVENT_DAY.DATE)
        select(EVENT.ID, EVENT.NAME, EVENT.LOCATION, from, to)
            .from(EVENT)
            .leftJoin(EVENT_DAY).on(EVENT_DAY.EVENT.eq(EVENT.ID))
            .where(EVENT.ORGANIZER.eq(organizer))
            .and(EVENT.PUBLISHED.isTrue)
            .groupBy(EVENT.ID, EVENT.NAME, EVENT.LOCATION)
            .orderBy(to.desc().nullsFirst(), EVENT.NAME)
            .limit(limit)
            .fetch { r ->
                OrganizerPublicEventDto(
                    id = r.value1()!!,
                    name = r.value2()!!,
                    location = r.value3(),
                    eventFrom = r.value4(),
                    eventTo = r.value5(),
                )
            }
    }
}
