package de.lambda9.ready2race.backend.app.appuser.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.appuser.control.AppUserHasRoleRepo
import de.lambda9.ready2race.backend.app.appuser.control.AppUserInvitationRepo
import de.lambda9.ready2race.backend.app.appuser.control.toDto
import de.lambda9.ready2race.backend.app.appuser.entity.AppUserInvitationDto
import de.lambda9.ready2race.backend.app.appuser.entity.ResendInvitationRequest
import de.lambda9.ready2race.backend.app.appuser.control.AppUserRepo
import de.lambda9.ready2race.backend.app.appuser.entity.AppUserError
import de.lambda9.ready2race.backend.app.appuser.entity.AssignRoleRequest
import de.lambda9.ready2race.backend.app.appuser.entity.RoleAssignmentDto
import de.lambda9.ready2race.backend.app.auth.boundary.Access
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.app.role.boundary.RoleService
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserHasRoleRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.core.extensions.kio.traverse
import java.util.UUID

/**
 * Team einer Veranstaltung bzw. eines Ausrichters (ADR-0115, Design 6.3): Rollen im Kontext
 * vergeben, entziehen, auflisten. Der Kontext kommt aus dem Pfad der Route und ist von der zentralen
 * Prüfung schon aufgelöst; [requester] ist auf ihn verengt, STAFF und Teilmengenregel gelten damit im
 * Bereich, in dem der Vergebende das Recht selbst hält.
 */
object StaffService {

    fun AppUserHasRoleRecord.toDto() = RoleAssignmentDto(
        id = id!!,
        userId = appUser!!,
        roleId = role!!,
        organizerId = organizer,
        eventId = event,
        createdAt = createdAt,
    )

    private fun RequestContext.target(): Pair<UUID?, UUID?> = when (this) {
        is RequestContext.Event -> null to id
        is RequestContext.Organizer -> id to null
        RequestContext.Platform -> null to null
    }

    fun list(context: RequestContext): App<Nothing, ApiResponse.ListDto<RoleAssignmentDto>> = KIO.comprehension {
        val records = when (context) {
            is RequestContext.Event -> !AppUserHasRoleRepo.getByEvent(context.id).orDie()
            is RequestContext.Organizer -> !AppUserHasRoleRepo.getByOrganizer(context.id).orDie()
            RequestContext.Platform -> emptyList()
        }
        KIO.ok(ApiResponse.ListDto(records.map { it.toDto() }))
    }

    /** Offene (auch abgelaufene) Einladungen in Rollen dieses Kontexts, jüngste zuerst. */
    fun listInvitations(
        context: RequestContext,
    ): App<Nothing, ApiResponse.ListDto<AppUserInvitationDto>> = KIO.comprehension {
        val records = if (context == RequestContext.Platform) emptyList() else {
            val (organizer, event) = context.target()
            !AppUserInvitationRepo.getInContext(event, organizer).orDie()
        }
        records.traverse { it.toDto() }.map { ApiResponse.ListDto(it) }
    }

    /**
     * Die zentrale Prüfung ordnet `invitationId` ihrem Kontext zu; eine Einladung ohne Kontext
     * (Verwaltung) bindet sie an nichts. Deshalb prüft das Team selbst, dass die Einladung hierher
     * gehört – sonst zöge ein Team Einladungen der Verwaltung zurück.
     */
    private fun requireInvitationHere(
        invitationId: UUID,
        context: RequestContext,
    ): App<ServiceError, Unit> = KIO.comprehension {
        val here = context != RequestContext.Platform && run {
            val (organizer, event) = context.target()
            !AppUserInvitationRepo.existsInContext(invitationId, event, organizer).orDie()
        }
        KIO.failOn(!here) { AppUserError.InvitationNotFound }
    }

    fun deleteInvitation(
        invitationId: UUID,
        context: RequestContext,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !requireInvitationHere(invitationId, context)
        AppUserService.deleteInvitation(invitationId)
    }

    fun resendInvitation(
        request: ResendInvitationRequest,
        invitationId: UUID,
        sender: AppUserWithPrivilegesRecord,
        context: RequestContext,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        !requireInvitationHere(invitationId, context)
        AppUserService.resendInvitation(request, invitationId, sender)
    }

    fun assign(
        request: AssignRoleRequest,
        requester: AppUserWithPrivilegesRecord,
        context: RequestContext,
    ): App<ServiceError, ApiResponse.Created> = KIO.comprehension {
        val exists = !AppUserRepo.exists(request.userId).orDie()
        !KIO.failOn(!exists) { AppUserError.NotFound }
        !RoleService.checkAssignableIn(requester, listOf(request.roleId), request.userId, context)
        val (organizer, event) = context.target()
        val id = !AppUserHasRoleRepo.assign(request.userId, request.roleId, organizer, event).orDie()
        KIO.ok(ApiResponse.Created(id))
    }

    fun remove(
        assignmentId: UUID,
        requester: AppUserWithPrivilegesRecord,
        context: RequestContext,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        val record = !AppUserHasRoleRepo.get(assignmentId).orDie().onNullFail { AppUserError.AssignmentNotFound }
        val (organizer, event) = context.target()
        // Nur Zuweisungen genau dieses Kontexts: eine plattformweite oder die eines anderen Ausrichters
        // entzieht man hier nicht, auch wenn die Kennung im Pfad steht.
        !KIO.failOn(record.organizer != organizer || record.event != event) { AppUserError.AssignmentNotFound }
        !RoleService.checkAssignableIn(requester, listOf(record.role!!), record.appUser, context)
        !AppUserHasRoleRepo.deleteById(assignmentId).orDie()
        KIO.ok(ApiResponse.NoData)
    }

    /** Verengt einen (beliebig verengten) Nutzer neu auf einen anderen Kontext. */
    fun narrowedTo(user: AppUserWithPrivilegesRecord, context: RequestContext): AppUserWithPrivilegesRecord =
        Access.narrow(user, context)

    fun requireContext(context: RequestContext?): App<AuthError, RequestContext> =
        if (context == null) KIO.fail(AuthError.PrivilegeMissing) else KIO.ok(context)
}
