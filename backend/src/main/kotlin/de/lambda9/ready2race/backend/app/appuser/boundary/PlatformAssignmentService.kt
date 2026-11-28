package de.lambda9.ready2race.backend.app.appuser.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.appuser.control.AppUserHasRoleRepo
import de.lambda9.ready2race.backend.app.appuser.entity.AppUserError
import de.lambda9.ready2race.backend.app.appuser.entity.DemoteAssignmentRequest
import de.lambda9.ready2race.backend.app.appuser.entity.PlatformAssignmentDto
import de.lambda9.ready2race.backend.app.auth.boundary.PlatformOperators
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerRepo
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerError
import de.lambda9.ready2race.backend.app.role.boundary.RoleService
import de.lambda9.ready2race.backend.app.role.control.RoleHasPrivilegeRepo
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.calls.requests.hasPrivilege
import de.lambda9.ready2race.backend.calls.responses.ApiError
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ErrorCode
import de.lambda9.ready2race.backend.database.ORGANIZER_MANAGEMENT_ROLE
import de.lambda9.ready2race.backend.database.ROLES_MANAGED_ELSEWHERE
import de.lambda9.ready2race.backend.database.SUPERADMIN_ROLE
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_HAS_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.http.HttpStatusCode
import java.util.UUID

/**
 * Plattformweite Zuweisungen sichtbar machen und herabstufen (C3, ADR-0127). Bestehende Betreiber bleiben
 * plattformweit, bis jemand sie hier herabstuft; niemand verliert ein Recht durch eine Migration.
 */
object PlatformAssignmentService {

    /** Herabstufen machte aus einer Plattform-Rolle mit weniger Rechten die Leitung des Ausrichters. */
    data object WouldWiden : ServiceError {
        override fun respond(): ApiError = ApiError(
            status = HttpStatusCode.Conflict,
            message = "Demoting would turn this role into organizer management with more rights than it holds",
            errorCode = ErrorCode.DEMOTE_WOULD_WIDEN,
        )
    }

    /** Zuweisungen ohne Kontext, ohne Systemkonto und systemverwaltete Rollen. */
    private fun platformWide(): JIO<List<PlatformAssignmentDto>> = Jooq.query {
        select(
            APP_USER_HAS_ROLE.ID, APP_USER.ID, APP_USER.FIRSTNAME, APP_USER.LASTNAME, APP_USER.EMAIL,
            ROLE.ID, ROLE.NAME, ROLE.JOB,
        )
            .from(APP_USER_HAS_ROLE)
            .join(APP_USER).on(APP_USER.ID.eq(APP_USER_HAS_ROLE.APP_USER))
            .join(ROLE).on(ROLE.ID.eq(APP_USER_HAS_ROLE.ROLE))
            .where(APP_USER_HAS_ROLE.ORGANIZER.isNull)
            .and(APP_USER_HAS_ROLE.EVENT.isNull)
            .and(APP_USER_HAS_ROLE.APP_USER.ne(SYSTEM_USER))
            .and(APP_USER_HAS_ROLE.ROLE.notIn(ROLES_MANAGED_ELSEWHERE))
            .orderBy(APP_USER.LASTNAME, APP_USER.FIRSTNAME, ROLE.NAME)
            .fetch {
                PlatformAssignmentDto(
                    id = it.value1()!!,
                    userId = it.value2()!!,
                    firstname = it.value3()!!,
                    lastname = it.value4()!!,
                    email = it.value5()!!,
                    roleId = it.value6()!!,
                    roleName = it.value7()!!,
                    roleJob = it.value8(),
                    operatorRole = false,
                )
            }
    }

    /**
     * Die Liste. Konten mit Superadmin-Rolle sieht nur, wer UPDATE SYSTEM trägt (Vergaberegel 3) - wie in
     * der Kontenliste.
     */
    fun list(requester: AppUserWithPrivilegesRecord): App<Nothing, ApiResponse.ListDto<PlatformAssignmentDto>> =
        KIO.comprehension {
            val rows = !platformWide().orDie()
            val operatorRoles = !PlatformOperators.operatorRoles(rows.map { it.roleId }.toSet()).orDie()
            val superadmins = rows.filter { it.roleId == SUPERADMIN_ROLE }.map { it.userId }.toSet()
            val visible = if (requester.hasPrivilege(Privilege.UpdateSystemGlobal)) rows
            else rows.filter { it.userId !in superadmins }
            KIO.ok(ApiResponse.ListDto(visible.map { it.copy(operatorRole = it.roleId in operatorRoles) }))
        }

    /**
     * Herabstufen: Die Zuweisung ohne Kontext wird zu einer beim Ausrichter [DemoteAssignmentRequest.organizerId].
     * Eine Betreiber-Rolle (volles Plattform-Recht) wird dort zur **Leitung des Ausrichters** – dieselben
     * Rechte beim Ausrichter, keine auf der Plattform; jede andere Rolle bleibt dieselbe.
     *
     * Geprüft wie jede Vergabe: Entziehen der alten Rolle nach den drei Regeln (STAFF, Teilmenge, nicht sich
     * selbst, Superadmin nur mit UPDATE SYSTEM), Vergeben der neuen nach den Regeln des Teams im Kontext des
     * Ausrichters. Danach die Sperre gegen den letzten Betreiber.
     */
    fun demote(
        assignmentId: UUID,
        request: DemoteAssignmentRequest,
        requester: AppUserWithPrivilegesRecord,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        val record = !AppUserHasRoleRepo.get(assignmentId).orDie().onNullFail { AppUserError.AssignmentNotFound }
        val platformWide = record.organizer == null && record.event == null
        !KIO.failOn(!platformWide || record.appUser == SYSTEM_USER || record.role in ROLES_MANAGED_ELSEWHERE) {
            AppUserError.AssignmentNotFound
        }
        val organizerExists = !OrganizerRepo.exists(request.organizerId).orDie()
        !KIO.failOn(!organizerExists) { OrganizerError.NotFound }

        val before = !PlatformOperators.operators().orDie()
        !RoleService.checkAssignable(requester, listOf(record.role!!), record.appUser)
        val operatorRole = record.role!! in !PlatformOperators.operatorRoles(listOf(record.role!!)).orDie()
        // Herabstufen weitet nie aus: Zur Leitung wird nur eine Betreiber-Rolle, die jedes Recht der Leitung
        // schon trägt (Admin, Superadmin, volle Kopien). Eine Plattform-Rolle mit weniger (etwa nur Vereine)
        // passt an keinen Ausrichter - sie bleibt plattformweit, bis jemand sie im Konto-Dialog entzieht.
        if (operatorRole) {
            val held = (!RoleHasPrivilegeRepo.getPrivilegeRecordsByRoles(listOf(record.role!!)).orDie())[record.role!!]
                ?.map { Triple(it.action, it.resource, it.scope) }?.toSet() ?: emptySet()
            val coversLead = Job.OrganizerManagement.privileges.all {
                Triple(it.action.name, it.resource.name, it.scope.name) in held
            }
            !KIO.failOn(!coversLead) { WouldWiden }
        }
        val target = if (operatorRole || record.role == SUPERADMIN_ROLE) ORGANIZER_MANAGEMENT_ROLE else record.role!!

        val context = RequestContext.Organizer(request.organizerId)
        !RoleService.checkAssignableIn(StaffService.narrowedTo(requester, context), listOf(target), record.appUser, context)

        !AppUserHasRoleRepo.deleteById(assignmentId).orDie()
        !AppUserHasRoleRepo.assign(record.appUser!!, target, request.organizerId, null).orDie()

        !PlatformOperators.requireRemaining(before)
        KIO.ok(ApiResponse.NoData)
    }
}
