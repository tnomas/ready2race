package de.lambda9.ready2race.backend.app.organizer.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.appuser.boundary.AppUserService
import de.lambda9.ready2race.backend.app.appuser.boundary.StaffService
import de.lambda9.ready2race.backend.app.appuser.entity.AssignRoleRequest
import de.lambda9.ready2race.backend.app.appuser.entity.InviteRequest
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerRepo
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerTemplateCopy
import de.lambda9.ready2race.backend.app.organizer.entity.CreateOrganizerRequest
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerError
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerOptionDto
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerOverviewDto
import de.lambda9.ready2race.backend.app.organizer.entity.UpdatePlatformOrganizerRequest
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.ORGANIZER_MANAGEMENT_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.OrganizerRecord
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import java.time.LocalDateTime
import java.util.UUID

/**
 * Ausrichter aus Sicht der Plattform (ADR-0127): Liste mit Zustand, anlegen, Name und Kurzadresse ändern.
 * Die Routen verlangen READ bzw. UPDATE ADMINISTRATION (wirkt nur aus Zuweisungen ohne Kontext: Betreiber).
 * Gelöscht wird kein Ausrichter (Konsequenzen im ADR).
 */
object PlatformOrganizerService {

    fun OrganizerRecord.toOption() = OrganizerOptionDto(id = id, name = name, shortName = shortName)

    fun list(): App<Nothing, ApiResponse.ListDto<OrganizerOverviewDto>> = KIO.comprehension {
        val organizers = !OrganizerRepo.all().orDie()
        val counts = !OrganizerRepo.eventCounts().orDie()
        val leads = !OrganizerRepo.leads().orDie()
        val invitations = !OrganizerRepo.pendingLeadInvitations().orDie()
        KIO.ok(
            ApiResponse.ListDto(
                organizers.map {
                    OrganizerOverviewDto(
                        id = it.id,
                        name = it.name,
                        shortName = it.shortName,
                        eventCount = counts[it.id]?.first ?: 0,
                        publishedEventCount = counts[it.id]?.second ?: 0,
                        leads = leads[it.id] ?: emptyList(),
                        pendingLeadInvitations = invitations[it.id] ?: 0,
                    )
                }
            )
        )
    }

    /**
     * Legt den Ausrichter an – leer oder mit einer Kopie der Vorlagen eines bestehenden – und, wenn verlangt,
     * seine erste Leitung, alles in derselben Transaktion: Scheitert
     * die Zuweisung oder Einladung (Vergaberegeln, Adresse belegt), gibt es auch den Ausrichter nicht.
     * Die Leitung wird mit den Regeln des Teams vergeben (`StaffService`, Kontext = neuer Ausrichter).
     */
    fun create(
        request: CreateOrganizerRequest,
        requester: AppUserWithPrivilegesRecord,
    ): App<ServiceError, ApiResponse.Created> = KIO.comprehension {
        val shortName = request.shortName.trim()
        val taken = !OrganizerRepo.shortNameTaken(shortName, UUID(0, 0)).orDie()
        !KIO.failOn(taken) { OrganizerError.ShortNameTaken }

        val source = request.copyFrom
        if (source != null) {
            val sourceExists = !OrganizerRepo.exists(source).orDie()
            !KIO.failOn(!sourceExists) { OrganizerError.NotFound }
        }

        val id = UUID.randomUUID()
        val now = LocalDateTime.now()
        val created = !OrganizerRepo.createUnlessShortNameTaken(
            OrganizerRecord(
                id = id,
                name = request.name.trim(),
                shortName = shortName,
                createdAt = now,
                createdBy = requester.id,
                updatedAt = now,
                updatedBy = requester.id,
            )
        ).orDie()
        !KIO.failOn(!created) { OrganizerError.ShortNameTaken }

        if (source != null) {
            !OrganizerTemplateCopy.copy(source, id).orDie()
        }

        val context = RequestContext.Organizer(id)
        val inContext = StaffService.narrowedTo(requester, context)
        if (request.leadUserId != null) {
            !StaffService.assign(AssignRoleRequest(request.leadUserId, ORGANIZER_MANAGEMENT_ROLE), inContext, context)
        }
        val invitation = request.leadInvitation
        if (invitation != null) {
            !AppUserService.invite(
                InviteRequest(
                    email = invitation.email,
                    firstname = invitation.firstname,
                    lastname = invitation.lastname,
                    language = invitation.language,
                    roles = listOf(ORGANIZER_MANAGEMENT_ROLE),
                    callbackUrl = invitation.callbackUrl,
                ),
                inContext,
                context,
            )
        }
        KIO.ok(ApiResponse.Created(id))
    }

    fun update(
        id: UUID,
        request: UpdatePlatformOrganizerRequest,
        userId: UUID,
    ): App<OrganizerError, ApiResponse.NoData> = KIO.comprehension {
        val organizer = !OrganizerRepo.get(id).orDie().onNullFail { OrganizerError.NotFound }
        val shortName = request.shortName.trim()
        val taken = !OrganizerRepo.shortNameTaken(shortName, id).orDie()
        !KIO.failOn(taken) { OrganizerError.ShortNameTaken }
        val saved = !OrganizerRepo.updateUnlessShortNameTaken(organizer) {
            name = request.name.trim()
            this.shortName = shortName
            updatedAt = LocalDateTime.now()
            updatedBy = userId
        }.orDie()
        !KIO.failOn(!saved) { OrganizerError.ShortNameTaken }
        KIO.ok(ApiResponse.NoData)
    }

    /** Öffentliche Liste der Ausrichter mit veröffentlichter Veranstaltung (Wurzel `/`, Design 6.6). */
    fun listPublic(): App<Nothing, ApiResponse.ListDto<OrganizerOptionDto>> =
        OrganizerRepo.withPublishedEvents().orDie().map { list -> ApiResponse.ListDto(list.map { it.toOption() }) }
}
