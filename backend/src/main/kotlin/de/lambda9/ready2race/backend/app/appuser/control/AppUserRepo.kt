package de.lambda9.ready2race.backend.app.appuser.control

import java.util.UUID
import org.jooq.Field
import org.jooq.Condition
import de.lambda9.ready2race.backend.app.appuser.entity.AppUserWithRolesSort
import de.lambda9.ready2race.backend.app.appuser.entity.EveryAppUserWithRolesSort
import de.lambda9.ready2race.backend.database.*
import de.lambda9.ready2race.backend.database.generated.tables.AppUserWithRoles
import de.lambda9.ready2race.backend.database.generated.tables.EveryAppUserWithRoles
import de.lambda9.ready2race.backend.database.generated.tables.records.*
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_HAS_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_WITH_PRIVILEGES
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_WITH_ROLES
import de.lambda9.ready2race.backend.database.generated.tables.references.EVERY_APP_USER_WITH_ROLES
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.impl.DSL
import java.util.*

object AppUserRepo {

    private fun AppUserWithRoles.searchFields() = listOf(FIRSTNAME, LASTNAME, EMAIL)
    private fun EveryAppUserWithRoles.searchFields() = listOf(FIRSTNAME, LASTNAME, EMAIL)

    fun exists(id: UUID) = APP_USER.exists { ID.eq(id) }

    fun create(record: AppUserRecord) = APP_USER.insertReturning(record) { ID }

    fun update(id: UUID, f: AppUserRecord.() -> Unit) = APP_USER.update(f) { ID.eq(id) }

    fun updateByRecord(record: AppUserRecord, f: AppUserRecord.() -> Unit) = APP_USER.update(record, f)

    /** Ersetzt den Passwort-Hash nur, wenn noch [expected] gespeichert ist (Neu-Hashen beim Login). */
    fun replacePasswordIfUnchanged(id: UUID, expected: String, replacement: String): JIO<Int> = Jooq.query {
        update(APP_USER)
            .set(APP_USER.PASSWORD, replacement)
            .where(APP_USER.ID.eq(id))
            .and(APP_USER.PASSWORD.eq(expected))
            .execute()
    }

    fun get(id: UUID) = APP_USER.selectOne { ID.eq(id) }

    fun getByEmail(
        email: String,
    ): JIO<AppUserRecord?> = Jooq.query {
        with(APP_USER) {
            selectFrom(this)
                .where(EMAIL.equalIgnoreCase(email))
                .fetchOne()
        }
    }

    fun getWithRoles(
        id: UUID,
    ): JIO<AppUserWithRolesRecord?> = Jooq.query {
        with(APP_USER_WITH_ROLES) {
            selectFrom(this)
                .where(ID.eq(id))
                .fetchOne()
        }
    }

    fun getWithRolesIncludingSuperadmins(
        id: UUID,
    ): JIO<EveryAppUserWithRolesRecord?> = Jooq.query {
        with(EVERY_APP_USER_WITH_ROLES) {
            selectFrom(this)
                .where(ID.eq(id))
                .fetchOne()
        }
    }

    fun getAllByClubIdWithRoles(
        clubId: UUID
    ): JIO<List<AppUserWithRolesRecord>> = Jooq.query {
        with(APP_USER_WITH_ROLES) {
            selectFrom(this)
                .where(CLUB.eq(clubId))
                .fetch()
        }
    }

    // Alle Nutzer mehrerer Vereine in einer Abfrage - fuer Listen, die je Zeile den Verein
    // wechseln (z.B. die Rechnungstabelle) und sonst pro Zeile nachladen muessten.
    fun getByClubs(
        clubIds: List<UUID>
    ): JIO<List<AppUserRecord>> = Jooq.query {
        with(APP_USER) {
            selectFrom(this)
                .where(CLUB.`in`(clubIds))
                .orderBy(LASTNAME.asc(), FIRSTNAME.asc())
                .fetch()
        }
    }

    // Used to notify all current club representatives by email (e.g. pending approvals, edited
    // registrations). Queried from the base table (not app_user_with_roles) because it needs
    // `language`, which the view does not expose.
    fun getClubRepresentatives(
        clubId: UUID
    ): JIO<List<AppUserRecord>> = Jooq.query {
        with(APP_USER) {
            selectFrom(this)
                .where(
                    CLUB.eq(clubId)
                        .and(
                            DSL.exists(
                                DSL.selectOne()
                                    .from(APP_USER_HAS_ROLE)
                                    .where(
                                        APP_USER_HAS_ROLE.APP_USER.eq(ID)
                                            .and(APP_USER_HAS_ROLE.ROLE.eq(CLUB_REPRESENTATIVE_ROLE))
                                    )
                            )
                        )
                )
                .fetch()
        }
    }

    /**
     * Konten gehören der Plattform (B4a, ADR-0123): Ein Ausrichter sieht jedes Konto, das nicht
     * ausschließlich an andere Ausrichter gebunden ist (Zuweisung bei ihm oder an seinen
     * Veranstaltungen, oder gar keine Bindung - Vereinsvertreter, Anbieter, Nutzer). `null`: alle.
     */
    fun visibleTo(id: Field<UUID?>, organizer: UUID?): Condition =
        if (organizer == null) DSL.trueCondition() else DSL.condition(
            """{0} not in (select ahr.app_user
                          from app_user_has_role ahr
                                   left join event e on e.id = ahr.event
                          where coalesce(ahr.organizer, e.organizer) is not null
                          group by ahr.app_user
                          having bool_and(coalesce(ahr.organizer, e.organizer) <> {1}))""",
            id, DSL.value(organizer),
        )

    /** Ist das Konto für den Ausrichter [organizer] sichtbar ([visibleTo])? */
    fun isVisibleTo(id: UUID, organizer: UUID): JIO<Boolean> = Jooq.query {
        fetchExists(DSL.selectOne().from(APP_USER).where(APP_USER.ID.eq(id)).and(visibleTo(APP_USER.ID, organizer)))
    }

    /** Welche der Veranstaltungen [events] gehören dem Ausrichter [organizer]? */
    fun eventsOfOrganizer(events: Collection<UUID>, organizer: UUID): JIO<Set<UUID>> = Jooq.query {
        if (events.isEmpty()) emptySet() else
            select(EVENT.ID).from(EVENT).where(EVENT.ID.`in`(events)).and(EVENT.ORGANIZER.eq(organizer))
                .fetch { it.value1()!! }.toSet()
    }

    fun countWithRoles(
        organizer: UUID?,
        search: String?,
        noClub: Boolean?
    ): JIO<Int> = Jooq.query {

        val noClubCondition = if (noClub == true) {
            APP_USER_WITH_ROLES.CLUB.isNull
        } else DSL.trueCondition()

        with(APP_USER_WITH_ROLES) {
            fetchCount(this, search.metaSearch(searchFields()).and(noClubCondition).and(visibleTo(ID, organizer)))
        }
    }

    fun pageWithRoles(
        organizer: UUID?,
        params: PaginationParameters<AppUserWithRolesSort>,
        noClub: Boolean?
    ): JIO<List<AppUserWithRolesRecord>> = Jooq.query {

        val noClubCondition = if (noClub == true) {
            APP_USER_WITH_ROLES.CLUB.isNull
        } else DSL.trueCondition()

        with(APP_USER_WITH_ROLES) {
            selectFrom(this)
                .page(params, searchFields()) {
                    noClubCondition.and(visibleTo(ID, organizer))
                }
                .fetch()
        }
    }

    fun countWithRolesIncludingSuperadmins(
        organizer: UUID?,
        search: String?,
        noClub: Boolean?
    ): JIO<Int> = Jooq.query {

        val noClubCondition = if (noClub == true) {
            EVERY_APP_USER_WITH_ROLES.CLUB.isNull
        } else DSL.trueCondition()

        with(EVERY_APP_USER_WITH_ROLES) {
            fetchCount(this, search.metaSearch(searchFields()).and(ID.ne(SYSTEM_USER).and(noClubCondition)).and(visibleTo(ID, organizer)))
        }
    }

    fun pageWithRolesIncludingSuperadmins(
        organizer: UUID?,
        params: PaginationParameters<EveryAppUserWithRolesSort>,
        noClub: Boolean?
    ): JIO<List<EveryAppUserWithRolesRecord>> = Jooq.query {

        val noClubCondition = if (noClub == true) {
            EVERY_APP_USER_WITH_ROLES.CLUB.isNull
        } else DSL.trueCondition()

        with(EVERY_APP_USER_WITH_ROLES) {
            selectFrom(this)
                .page(params, searchFields()) {
                    ID.ne(SYSTEM_USER).and(noClubCondition).and(visibleTo(ID, organizer))
                }
                .fetch()
        }
    }

    fun getWithPrivileges(
        id: UUID
    ): JIO<AppUserWithPrivilegesRecord?> = Jooq.query {
        with(APP_USER_WITH_PRIVILEGES) {
            selectFrom(this)
                .where(ID.eq(id))
                .fetchOne()
        }
    }

    fun getWithPrivilegesByEmail(
        email: String
    ): JIO<AppUserWithPrivilegesRecord?> = Jooq.query {
        with(APP_USER_WITH_PRIVILEGES) {
            selectFrom(this)
                .where(EMAIL.equalIgnoreCase(email))
                .fetchOne()
        }
    }

    fun getManyById(
        ids: List<UUID>
    ): JIO<List<AppUserRecord>> = Jooq.query {
        with(APP_USER) {
            selectFrom(this)
                .where(ID.`in`(ids))
                .fetch()
        }
    }

    fun getAllIdsExceptSystemAdmin() = APP_USER.select({ ID }) { ID.ne(SYSTEM_USER) }

    fun getAllExceptSystemAdminAsJson() = APP_USER.selectAsJson { ID.ne(SYSTEM_USER) }

    fun insert(records: List<AppUserRecord>) = APP_USER.insert(records)

    fun getOverlapIds(ids: List<UUID>) = APP_USER.select({ ID }) { ID.`in`(ids) }

    fun getOverlappingEmails(emails: List<String>) = APP_USER.select({ EMAIL }) { EMAIL.`in`(emails) }

    fun parseJsonToRecord(data: String) = APP_USER.parseJsonToRecords(data)
}