package de.lambda9.ready2race.backend.app.organizer.control

import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerAssetKind
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerLeadDto
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.database.ORGANIZER_MANAGEMENT_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_HAS_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_INVITATION
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_INVITATION_HAS_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE
import org.jooq.exception.DataAccessException
import java.time.LocalDateTime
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

    /**
     * Wie [update], aber eine Verletzung der eindeutigen Kurzadresse (zwei gleichzeitige Speichervorgänge,
     * beide an der Vorabprüfung vorbei) ist `false` statt eines Defekts. Die Transaktion ist danach
     * abgebrochen; der Aufrufer schlägt sofort fehl (Rollback).
     */
    fun updateUnlessShortNameTaken(record: OrganizerRecord, f: OrganizerRecord.() -> Unit): JIO<Boolean> =
        Jooq.query { catchingShortNameConflict { record.apply(f).update() } }

    /** Legt einen Ausrichter an; `false`, wenn die Kurzadresse inzwischen vergeben ist (siehe oben). */
    fun createUnlessShortNameTaken(record: OrganizerRecord): JIO<Boolean> =
        Jooq.query { catchingShortNameConflict { insertInto(ORGANIZER).set(record).execute() } }

    private fun catchingShortNameConflict(block: () -> Unit): Boolean = try {
        block()
        true
    } catch (e: DataAccessException) {
        if (e.sqlState() == "23505" && e.message?.contains(SHORT_NAME_KEY) == true) false else throw e
    }

    private const val SHORT_NAME_KEY = "organizer_short_name_key"

    fun all(): JIO<List<OrganizerRecord>> = Jooq.query { selectFrom(ORGANIZER).orderBy(ORGANIZER.NAME, ORGANIZER.ID).fetch() }

    fun exists(id: UUID): JIO<Boolean> = ORGANIZER.exists { ID.eq(id) }

    /** Ausrichter, die mindestens eine veröffentlichte Veranstaltung haben (öffentliche Liste). */
    fun withPublishedEvents(): JIO<List<OrganizerRecord>> = Jooq.query {
        selectFrom(ORGANIZER)
            .whereExists(selectOne().from(EVENT).where(EVENT.ORGANIZER.eq(ORGANIZER.ID)).and(EVENT.PUBLISHED.isTrue))
            .orderBy(ORGANIZER.NAME, ORGANIZER.ID)
            .fetch()
    }

    /** Je Ausrichter: Zahl aller und der veröffentlichten Veranstaltungen. */
    fun eventCounts(): JIO<Map<UUID, Pair<Int, Int>>> = Jooq.query {
        select(EVENT.ORGANIZER, DSL.count(), DSL.count().filterWhere(EVENT.PUBLISHED.isTrue))
            .from(EVENT)
            .groupBy(EVENT.ORGANIZER)
            .fetch()
            .associate { it.value1()!! to (it.value2() to it.value3()) }
    }

    /** Rolle „Leitung des Ausrichters“ und ihre Kopien. */
    private fun leadRoleCondition() =
        ROLE.ID.eq(ORGANIZER_MANAGEMENT_ROLE).or(ROLE.JOB.eq(Job.OrganizerManagement.key))

    /** Je Ausrichter die Konten, die ihn leiten (Zuweisung bei ihm an die Leitung oder eine Kopie). */
    fun leads(): JIO<Map<UUID, List<OrganizerLeadDto>>> = Jooq.query {
        select(APP_USER_HAS_ROLE.ORGANIZER, APP_USER.ID, APP_USER.FIRSTNAME, APP_USER.LASTNAME, APP_USER.EMAIL)
            .from(APP_USER_HAS_ROLE)
            .join(ROLE).on(ROLE.ID.eq(APP_USER_HAS_ROLE.ROLE))
            .join(APP_USER).on(APP_USER.ID.eq(APP_USER_HAS_ROLE.APP_USER))
            .where(APP_USER_HAS_ROLE.ORGANIZER.isNotNull)
            .and(APP_USER_HAS_ROLE.EVENT.isNull)
            .and(leadRoleCondition())
            .orderBy(APP_USER.LASTNAME, APP_USER.FIRSTNAME)
            .fetch()
            .groupBy({ it.value1()!! }) {
                OrganizerLeadDto(userId = it.value2()!!, firstname = it.value3()!!, lastname = it.value4()!!, email = it.value5()!!)
            }
            .mapValues { (_, leads) -> leads.distinctBy { it.userId } }
    }

    /** Je Ausrichter die offenen Einladungen in die Leitung. */
    fun pendingLeadInvitations(): JIO<Map<UUID, Int>> = Jooq.query {
        select(APP_USER_INVITATION_HAS_ROLE.ORGANIZER, DSL.countDistinct(APP_USER_INVITATION.ID))
            .from(APP_USER_INVITATION_HAS_ROLE)
            .join(APP_USER_INVITATION).on(APP_USER_INVITATION.ID.eq(APP_USER_INVITATION_HAS_ROLE.APP_USER_INVITATION))
            .join(ROLE).on(ROLE.ID.eq(APP_USER_INVITATION_HAS_ROLE.ROLE))
            .where(APP_USER_INVITATION_HAS_ROLE.ORGANIZER.isNotNull)
            .and(APP_USER_INVITATION_HAS_ROLE.EVENT.isNull)
            .and(APP_USER_INVITATION.EXPIRES_AT.gt(LocalDateTime.now()))
            .and(leadRoleCondition())
            .groupBy(APP_USER_INVITATION_HAS_ROLE.ORGANIZER)
            .fetch()
            .associate { it.value1()!! to it.value2() }
    }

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
