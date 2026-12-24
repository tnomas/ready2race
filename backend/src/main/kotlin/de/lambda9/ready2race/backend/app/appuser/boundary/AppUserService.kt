package de.lambda9.ready2race.backend.app.appuser.boundary

import de.lambda9.ready2race.backend.app.participantLink.boundary.ParticipantLinkService
import de.lambda9.ready2race.backend.app.participantLink.entity.ParticipantLinkOrigin
import de.lambda9.ready2race.backend.app.auth.entity.AccessScope
import de.lambda9.ready2race.backend.app.auth.boundary.OwnAccess
import de.lambda9.ready2race.backend.app.auth.boundary.PlatformOperators
import de.lambda9.ready2race.backend.app.auth.boundary.Access
import de.lambda9.ready2race.backend.app.auth.boundary.RequestContextResolver

import de.lambda9.ready2race.backend.afterNow
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.tailwind.core.extensions.kio.recoverDefault
import io.github.oshai.kotlinlogging.KotlinLogging
import de.lambda9.ready2race.backend.app.appuser.control.*
import de.lambda9.ready2race.backend.app.appuser.entity.*
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.control.AppUserSessionRepo
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.club.control.ClubRepo
import de.lambda9.ready2race.backend.app.competition.control.CompetitionRepo
import de.lambda9.ready2race.backend.app.competition.entity.CompetitionError
import de.lambda9.ready2race.backend.app.competitionRegistration.boundary.CompetitionRegistrationService
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationNamedParticipantRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationOptionalFeeRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationRepo
import de.lambda9.ready2race.backend.app.competitionRegistration.control.CompetitionRegistrationValidation
import de.lambda9.ready2race.backend.app.email.boundary.EmailService
import de.lambda9.ready2race.backend.app.email.entity.EmailLanguage
import de.lambda9.ready2race.backend.app.email.entity.EmailPriority
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplateKey
import de.lambda9.ready2race.backend.app.email.entity.EmailTemplatePlaceholder
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.event.entity.EventError
import de.lambda9.ready2race.backend.app.eventRegistration.control.EventRegistrationRepo
import de.lambda9.ready2race.backend.app.eventRegistration.entity.EventRegistrationError
import de.lambda9.ready2race.backend.app.eventRegistration.entity.OpenForRegistrationType
import de.lambda9.ready2race.backend.app.material.boundary.MaterialProviderClaimService
import de.lambda9.ready2race.backend.app.material.control.MaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.entity.MaterialError
import de.lambda9.ready2race.backend.app.participant.control.ParticipantRepo
import de.lambda9.ready2race.backend.app.role.boundary.RoleService
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.app.organizer.boundary.OrganizerContext
import de.lambda9.ready2race.backend.app.role.entity.RoleError
import de.lambda9.ready2race.backend.calls.requests.hasPrivilege
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.database.CLUB_REPRESENTATIVE_ROLE
import de.lambda9.ready2race.backend.database.MATERIAL_PROVIDER_ROLE
import de.lambda9.ready2race.backend.database.ROLES_MANAGED_ELSEWHERE
import de.lambda9.ready2race.backend.database.SUPERADMIN_ROLE
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.records.*
import de.lambda9.ready2race.backend.kio.onNullDie
import de.lambda9.ready2race.backend.kio.onTrueFail
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.ready2race.backend.security.PasswordUtilities
import de.lambda9.ready2race.backend.security.RandomUtilities
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.KIO.Companion.unit
import de.lambda9.tailwind.core.extensions.kio.failIf
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.core.extensions.kio.traverse
import java.time.LocalDateTime
import java.util.*
import kotlin.time.Duration.Companion.days

object AppUserService {

    private val logger = KotlinLogging.logger {}


    fun AppUserRecord.fullName(): String = "$firstname $lastname"

    private val registrationLifeTime = 1.days
    private val invitationLifeTime = 7.days
    private val passwordResetLifeTime = 1.days

    /**
     * Ein Konto über seine Kennung - nur, wenn es auch in der Kontenliste des Betrachters [viewer] stünde
     * (B4a, ADR-0123), und mit den Zuweisungen, die dessen Ausrichter betreffen.
     */
    fun get(
        id: UUID,
        viewer: AppUserWithPrivilegesRecord,
    ): App<AppUserError, ApiResponse.Dto<AppUserDto>> = KIO.comprehension {
        val organizer = !accountsOrganizerFilter(viewer)
        val record = !AppUserRepo.getWithRoles(id).orDie().onNullFail { AppUserError.NotFound }
        val visible = organizer == null || !AppUserRepo.isVisibleTo(id, organizer).orDie()
        !KIO.failOn(!visible) { AppUserError.NotFound }
        val dto = !record.appUserDto()
        KIO.ok(ApiResponse.Dto(!onlyAssignmentsOf(listOf(dto), organizer).map { it.single() }))
    }

    /**
     * Zuweisungen und Rollen eines Kontos, die einen anderen Ausrichter betreffen, zeigt die Kontenansicht
     * eines Ausrichters nicht (B4a): nur Zuweisungen ohne Kontext, beim Ausrichter [organizer] oder an
     * seinen Veranstaltungen. `null` (Betreiber): alles.
     */
    internal fun onlyAssignmentsOf(accounts: List<AppUserDto>, organizer: UUID?): App<Nothing, List<AppUserDto>> =
        if (organizer == null) KIO.ok(accounts) else KIO.comprehension {
            val events = accounts.flatMap { a -> a.assignments.mapNotNull { it.eventId } }.toSet()
            val ownEvents = !AppUserRepo.eventsOfOrganizer(events, organizer).orDie()
            KIO.ok(accounts.map { account ->
                val kept = account.assignments.filter {
                    when {
                        it.eventId != null -> it.eventId in ownEvents
                        it.organizerId != null -> it.organizerId == organizer
                        else -> true
                    }
                }
                val keptRoles = kept.map { it.roleId }.toSet()
                account.copy(assignments = kept, roles = account.roles.filter { it.id in keptRoles })
            })
        }

    fun getIncludingSuperadmins(
        id: UUID,
    ): App<AppUserError, ApiResponse.Dto<AppUserDto>> = KIO.comprehension {
        val record = !AppUserRepo.getWithRolesIncludingSuperadmins(id).orDie().onNullFail { AppUserError.NotFound }
        record.appUserDto().map {
            ApiResponse.Dto(it)
        }
    }

    fun getAllByClubId(
        clubId: UUID,
    ): App<AppUserError, ApiResponse.ListDto<AppUserDto>> = KIO.comprehension {
        val list = !AppUserRepo.getAllByClubIdWithRoles(clubId).orDie()

        list.traverse { it.appUserDto() }.map {
            ApiResponse.ListDto(
                data = it
            )
        }
    }

    /**
     * Wessen Konten eine Liste zeigt (B4a, ADR-0123): Betreiber (plattformweite Zuweisung mit vollem
     * Lesen von Konten) alle - `null`; sonst die, die nicht ausschließlich an andere Ausrichter als den
     * der Anfrage gebunden sind.
     */
    internal fun accountsOrganizerFilter(user: AppUserWithPrivilegesRecord): App<Nothing, UUID?> = KIO.comprehension {
        val operator = Access.grantsOf(user).any {
            it.cap == AccessScope.GLOBAL && it.resource == Privilege.Resource.USER.name &&
                it.action == Privilege.Action.READ.name && it.scope == Privilege.Scope.GLOBAL.name
        }
        if (operator) KIO.ok(null) else {
            // Ohne bestimmbaren Ausrichter nur die ungebundenen Konten (Kennung, die kein Ausrichter trägt).
            KIO.ok((!OrganizerContext.ofRequestOrNull()) ?: UUID(0, 0))
        }
    }

    fun page(
        params: PaginationParameters<AppUserWithRolesSort>,
        noClub: Boolean?,
        user: AppUserWithPrivilegesRecord,
    ): App<Nothing, ApiResponse.Page<AppUserDto, AppUserWithRolesSort>> = KIO.comprehension {
        val organizer = !accountsOrganizerFilter(user)
        val total = !AppUserRepo.countWithRoles(organizer, params.search, noClub).orDie()
        val page = !AppUserRepo.pageWithRoles(organizer, params, noClub).orDie()

        val accounts = !page.traverse { it.appUserDto() }
        KIO.ok(ApiResponse.Page(data = !onlyAssignmentsOf(accounts, organizer), pagination = params.toPagination(total)))
    }

    fun pageIncludingSuperadmins(
        params: PaginationParameters<EveryAppUserWithRolesSort>,
        noClub: Boolean?,
        user: AppUserWithPrivilegesRecord,
    ): App<Nothing, ApiResponse.Page<AppUserDto, EveryAppUserWithRolesSort>> = KIO.comprehension {
        val organizer = !accountsOrganizerFilter(user)
        val total = !AppUserRepo.countWithRolesIncludingSuperadmins(organizer, params.search, noClub).orDie()
        val page = !AppUserRepo.pageWithRolesIncludingSuperadmins(organizer, params, noClub).orDie()

        val accounts = !page.traverse { it.appUserDto() }
        KIO.ok(ApiResponse.Page(data = !onlyAssignmentsOf(accounts, organizer), pagination = params.toPagination(total)))
    }

    fun update(
        request: UpdateAppUserRequest,
        scope: Privilege.Scope,
        requester: AppUserWithPrivilegesRecord,
        targetUserId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        val requestingUserId = requester.id!!
        val targetIsSuperadmin = !AppUserHasRoleRepo.exists(targetUserId, SUPERADMIN_ROLE).orDie()

        // Regel 3: ein Superadmin-Konto fasst nur an, wer selbst UPDATE SYSTEM trägt.
        !KIO.failOn(
            OwnAccess.deniesSelf(requester, scope, targetUserId)
                || targetIsSuperadmin && requestingUserId != targetUserId && !requester.hasPrivilege(Privilege.UpdateSystemGlobal)
        ) { AuthError.PrivilegeMissing }

        !AppUserRepo.update(targetUserId) {
            firstname = request.firstname
            lastname = request.lastname
            updatedBy = requestingUserId
            updatedAt = LocalDateTime.now()
        }.orDie()
            .onNullFail { AppUserError.NotFound }
            .map { ApiResponse.NoData }

        // roles == null heißt: Rollen bleiben, wie sie sind (Formulare ohne Rollenauswahl,
        // z.B. das eigene Profil ohne STAFF-Recht). Dann greift der ganze Block hier nicht -
        // insbesondere nicht die STAFF-Wache, die sonst das bloße Ändern des eigenen Namens
        // verhindern würde.
        val requestedRoles = request.roles
        if (requestedRoles != null) {
            // Rollen nur anfassen, wenn sich die verwalteten Rollen ändern; sonst griffe Regel 2
            // schon beim Ändern des eigenen Namens.
            // Systemverwaltete Rollen (USER, Vereinsvertreter, Materialanbieter) zählen weder
            // zum Ist- noch zum Soll-Stand: sie vergeben andere Abläufe, und deleteManaged lässt sie stehen.
            // Seit B2 (ADR-0115) verwaltet dieser Dialog die Zuweisungen ohne Kontext und die beim
            // Ausrichter der Anfrage; Zuweisungen an Veranstaltungen und bei anderen Ausrichtern
            // bleiben unberührt (dafür gibt es die Team-Routen).
            val organizer = !OrganizerContext.ofRequestOrNull()
            val managed = !AppUserHasRoleRepo.getDialogManaged(targetUserId, organizer).orDie()
            val current = managed.map { it.role!! }.toSet()
            val wanted = requestedRoles.filter { it !in ROLES_MANAGED_ELSEWHERE }.toSet()

            if (wanted != current) {
                // Die Rollen des Systemkontos sind per API nicht änderbar - sonst könnte ein
                // Fehlgriff der Anlage den letzten Superadmin nehmen.
                !KIO.failOn(targetUserId == SYSTEM_USER) { AuthError.PrivilegeMissing }

                // `checkAssignable` kurzschließt bei leerer Rollenliste (das trägt die rollenlose
                // Einladung), das darf beim Entziehen aber nicht der einzige Wächter sein - sonst
                // schickt ein Konto mit bloßem UPDATE USER GLOBAL `roles: []` an ein fremdes Konto
                // und entzieht ohne STAFF-Recht alle verwalteten Rollen. Deshalb hier unabhängig
                // von der übergebenen Liste geprüft.
                !KIO.failOn(!requester.hasPrivilege(Privilege.UpdateStaffGlobal)) { AuthError.PrivilegeMissing }
                !KIO.failOn(targetUserId == requestingUserId) { RoleError.SelfAssignment }

                // Regel 1 gilt für Vergeben und Entziehen: geprüft wird die Vereinigung aus alter
                // und neuer Menge, damit auch das Entziehen einer Rolle nicht über die eigenen
                // Privilegien hinausgeht.
                !RoleService.checkAssignable(requester, (wanted + current).toList(), targetUserId)

                val operatorsBefore = !PlatformOperators.operators().orDie()
                managed.filter { it.role !in wanted }.forEach { !AppUserHasRoleRepo.deleteById(it.id!!).orDie() }
                val contexts = !RoleService.defaultContexts(wanted - current, organizer)
                (wanted - current).forEach { role ->
                    !AppUserHasRoleRepo.assign(targetUserId, role, contexts[role], null).orDie()
                }
                !PlatformOperators.requireRemaining(operatorsBefore)
            }
        }

        noData
    }

    /**
     * Ordnet den Nutzer einem Materialanbieter zu (oder löst die Zuordnung mit `providerId = null`).
     * Nur die Nutzerseite - die Einladung bekommt bewusst keinen Anbieter, siehe Task 1.6.
     *
     * Die Zuordnung vergibt bzw. entzieht die systemverwaltete Rolle Materialanbieter und
     * unterliegt deshalb denselben drei Vergaberegeln wie jede Rollenvergabe (UPDATE STAFF,
     * Teilmenge, nicht an sich selbst, Superadmin-Konten nur mit UPDATE SYSTEM).
     */
    fun setMaterialProvider(
        targetUserId: UUID,
        providerId: UUID?,
        requester: AppUserWithPrivilegesRecord,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        // Wie beim Nutzer-Update: die Rollen des Systemkontos sind per API nicht änderbar.
        !KIO.failOn(targetUserId == SYSTEM_USER) { AuthError.PrivilegeMissing }
        !RoleService.checkSystemManagedAssignable(requester, MATERIAL_PROVIDER_ROLE, targetUserId)

        if (providerId != null) {
            !MaterialProviderRepo.get(providerId).orDie().onNullFail { MaterialError.ProviderNotFound }
            // Ordnet der Betreiber einem Anbieter, den noch sein Ausrichter vertritt, selbst ein Konto zu, ist
            // er damit übernommen (ADR-0142): sichtbar für alle, der Übernahme-Link erlischt.
            !MaterialProviderClaimService.confirmProvider(providerId, requester.id!!)
        }

        !AppUserRepo.update(targetUserId) {
            materialProvider = providerId
            updatedAt = LocalDateTime.now()
            updatedBy = requester.id!!
        }.orDie().onNullFail { AppUserError.NotFound }

        !ensureMaterialProviderRole(targetUserId, providerId != null)

        noData
    }

    /**
     * Ordnet das Konto dem Anbieter zu, den es über den Übernahme-Link selbst bestätigt hat (ADR-0142), und
     * gibt ihm die Rolle Materialanbieter. Ohne die Vergaberegeln von [setMaterialProvider]: Hier vergibt
     * niemand eine Rolle an einen anderen - das angemeldete Konto nimmt an, was der Link ihm anbietet, und der
     * Link stammt vom Ausrichter, der den Anbieter angelegt hat. Nur [MaterialProviderClaimService] ruft das.
     */
    fun attachClaimedMaterialProvider(appUser: UUID, providerId: UUID): App<Nothing, Unit> = KIO.comprehension {
        !AppUserRepo.update(appUser) {
            materialProvider = providerId
            updatedAt = LocalDateTime.now()
            updatedBy = appUser
        }.orDie()
        !ensureMaterialProviderRole(appUser, true)
        unit
    }

    /**
     * Sorgt dafür, dass die Rolle Materialanbieter genau dann gesetzt ist, wenn `shouldHaveRole`
     * es verlangt, damit die Rolle immer der Anbieter-Zuordnung folgt. Das Nutzer-Update fasst
     * sie nicht an (ROLES_MANAGED_ELSEWHERE, deleteManaged).
     */
    private fun ensureMaterialProviderRole(
        targetUserId: UUID,
        shouldHaveRole: Boolean,
    ): App<Nothing, Unit> = KIO.comprehension {
        if (shouldHaveRole) {
            val hasRole = !AppUserHasRoleRepo.exists(targetUserId, MATERIAL_PROVIDER_ROLE).orDie()
            if (!hasRole) {
                !AppUserHasRoleRepo.create(
                    AppUserHasRoleRecord(
                        appUser = targetUserId,
                        role = MATERIAL_PROVIDER_ROLE,
                    )
                ).orDie()
            }
        } else {
            !AppUserHasRoleRepo.delete(targetUserId, MATERIAL_PROVIDER_ROLE).orDie()
        }

        unit
    }

    fun pageInvitations(
        params: PaginationParameters<AppUserInvitationWithRolesSort>,
        user: AppUserWithPrivilegesRecord,
    ): App<Nothing, ApiResponse.Page<AppUserInvitationDto, AppUserInvitationWithRolesSort>> = KIO.comprehension {
        val organizer = !accountsOrganizerFilter(user)
        val total = !AppUserInvitationRepo.countWithRoles(organizer, params.search).orDie()
        val page = !AppUserInvitationRepo.pageWithRoles(organizer, params).orDie()

        page.traverse { it.toDto() }.map {
            ApiResponse.Page(
                data = it,
                pagination = params.toPagination(total)
            )
        }
    }

    fun pageRegistrations(
        params: PaginationParameters<AppUserRegistrationSort>,
    ): App<Nothing, ApiResponse.Page<AppUserRegistrationDto, AppUserRegistrationSort>> = KIO.comprehension {
        val total = !AppUserRegistrationRepo.count(params.search).orDie()
        val page = !AppUserRegistrationRepo.page(params).orDie()

        page.traverse { it.toDto() }.map {
            ApiResponse.Page(
                data = it,
                pagination = params.toPagination(total)
            )
        }
    }

    /**
     * Lädt eine Adresse in Rollen ein (Design 6.3, ADR-0115). Mit [context] (Team-Route einer
     * Veranstaltung bzw. eines Ausrichters) gelten alle Rollen dort, sonst landet jede Rolle in ihrem
     * Standardkontext ([RoleService.defaultContexts]). Hat die Adresse schon ein Konto, scheitert die
     * Einladung nicht mehr: Sie trägt das Konto, und dieses bestätigt sie angemeldet
     * ([confirmInvitation]).
     */
    fun invite(
        request: InviteRequest,
        inviter: AppUserWithPrivilegesRecord,
        context: RequestContext? = null,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        val existing = !AppUserRepo.getByEmail(request.email).orDie()
        if (existing == null) {
            !EmailAddressRepo.exists(request.email).orDie()
                .onTrueFail { AppUserError.EmailAlreadyInUse }
        }

        val record = !request.toRecord(inviter.id!!, invitationLifeTime)
        record.appUser = existing?.id
        val id = !AppUserInvitationRepo.create(record).orDie()

        // Die Vergaberegeln greifen hier; die Einladung trägt danach nur noch, was der
        // Einladende auch selbst vergeben darf - im Kontext, in dem die Rollen gelten werden.
        val targets: Map<UUID, Pair<UUID?, UUID?>> = if (context != null) {
            !RoleService.checkAssignableIn(inviter, request.roles, existing?.id, context)
            val target = when (context) {
                is RequestContext.Event -> null to context.id
                is RequestContext.Organizer -> context.id to null
                RequestContext.Platform -> null to null
            }
            request.roles.associateWith { target }
        } else {
            !RoleService.checkAssignable(inviter, request.roles, existing?.id)
            val organizer = !OrganizerContext.ofRequestOrNull()
            (!RoleService.defaultContexts(request.roles, organizer)).mapValues { (_, org) -> org to null }
        }
        !AppUserInvitationHasRoleRepo.create(
            request.roles.map {
                AppUserInvitationHasRoleRecord(
                    appUserInvitation = id,
                    role = it,
                    organizer = targets[it]?.first,
                    event = targets[it]?.second,
                )
            }
        ).orDie()

        val content = !EmailService.getTemplate(
            EmailTemplateKey.USER_INVITATION,
            request.language,
        ).map { template ->
            template.toContent(
                EmailTemplatePlaceholder.RECIPIENT to request.firstname + " " + request.lastname,
                EmailTemplatePlaceholder.SENDER to inviter.firstname + " " + inviter.lastname,
                EmailTemplatePlaceholder.LINK to request.callbackUrl + record.token,
            )
        }

        val emailId = !EmailService.enqueue(
            recipient = request.email,
            content = content,
            priority = EmailPriority.HIGH,
        )

        !AppUserInvitationToEmailRepo.create(
            AppUserInvitationToEmailRecord(
                appUserInvitation = id,
                email = emailId,
            )
        ).orDie()

        noData
    }

    /**
     * Zieht eine noch nicht angenommene Einladung zurueck. Rollen und Mail-Verknuepfung haengen
     * per Fremdschluessel daran, und eine Regel gibt die Adresse in email_address wieder frei -
     * dieselbe Person kann also anschliessend neu eingeladen werden.
     */
    fun deleteInvitation(
        invitationId: UUID,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        val deleted = !AppUserInvitationRepo.delete(invitationId).orDie()
        !KIO.failOn(deleted == 0) { AppUserError.InvitationNotFound }

        noData
    }

    /**
     * Verschickt die Einladung erneut - mit neuem Token und voller Laufzeit. Der Link aus der
     * ersten Mail wird dadurch ungueltig.
     */
    fun resendInvitation(
        request: ResendInvitationRequest,
        invitationId: UUID,
        sender: AppUserWithPrivilegesRecord,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        val newToken = RandomUtilities.token()

        val invitation = !AppUserInvitationRepo.refreshToken(invitationId, newToken, invitationLifeTime).orDie()
            .onNullFail { AppUserError.InvitationNotFound }

        val content = !EmailService.getTemplate(
            EmailTemplateKey.USER_INVITATION,
            EmailLanguage.fromStored(invitation.language),
        ).map { template ->
            template.toContent(
                EmailTemplatePlaceholder.RECIPIENT to invitation.firstname + " " + invitation.lastname,
                EmailTemplatePlaceholder.SENDER to sender.firstname + " " + sender.lastname,
                EmailTemplatePlaceholder.LINK to request.callbackUrl + newToken,
            )
        }

        val emailId = !EmailService.enqueue(
            recipient = invitation.email,
            content = content,
            priority = EmailPriority.HIGH,
        )

        !AppUserInvitationToEmailRepo.upsert(
            AppUserInvitationToEmailRecord(
                appUserInvitation = invitationId,
                email = emailId,
            )
        ).orDie()

        noData
    }

    fun acceptInvitation(
        request: AcceptInvitationRequest,
    ): App<ServiceError, ApiResponse.Created> = KIO.comprehension {

        val invitation = !AppUserInvitationRepo.consumeWithRoles(request.token).orDie()
            .onNullFail { AppUserError.InvitationNotFound }

        // Eine Einladung an ein bestehendes Konto legt kein zweites an (Rollback der Transaktion
        // stellt die Einladung wieder her).
        !KIO.failOn(invitation.appUser != null) { AppUserError.InvitationForExistingAccount }

        val record = !invitation.toAppUser(request.password)
        val id = !createUser(record, listOf(USER_ROLE))

        // Ist das einladende Konto inzwischen weg oder hat es sein Recht im Kontext der Einladung
        // verloren, gilt die Einladung nicht mehr - lieber eine neue verschicken, als eine Vergabe
        // ohne berechtigten Absender auszuführen.
        !recheckInviter(invitation, id)

        !assignInvitedRoles(id, invitation)

        KIO.ok(
            ApiResponse.Created(id)
        )
    }

    /**
     * Eine Einladung an eine Adresse mit Konto: Das angemeldete Konto bestätigt sie mit dem Token
     * der Mail und bekommt die Rollen in ihrem Kontext dazu (Design 6.3).
     */
    fun confirmInvitation(
        request: ConfirmInvitationRequest,
        user: AppUserWithPrivilegesRecord,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {
        val invitation = !AppUserInvitationRepo.consumeWithRoles(request.token).orDie()
            .onNullFail { AppUserError.InvitationNotFound }
        !KIO.failOn(invitation.appUser != user.id) { AppUserError.InvitationNotFound }
        !recheckInviter(invitation, user.id)
        !assignInvitedRoles(user.id!!, invitation)
        noData
    }

    /**
     * Die Vergaberegeln noch einmal mit dem heutigen Stand des Einladenden, je Rolle im Kontext der
     * Zuweisung (ADR-0115): Wer sein Team-Recht an der Veranstaltung verloren hat, vergibt über
     * eine offene Einladung nichts mehr. Fehlschlag sieht aus wie eine unbekannte Einladung.
     */
    private fun recheckInviter(
        invitation: AppUserInvitationWithRolesRecord,
        targetUserId: UUID?,
    ): App<AppUserError, Unit> = KIO.comprehension {
        val inviterId = invitation.createdBy?.id
            ?: return@comprehension KIO.fail(AppUserError.InvitationNotFound)
        val inviter = !AppUserRepo.getWithPrivileges(inviterId).orDie()
            .onNullFail { AppUserError.InvitationNotFound }
        InvitationAssignment.parse(invitation.assignments?.data()).forEach { assignment ->
            val context = when {
                assignment.event != null -> !RequestContextResolver.loadEvent(assignment.event).orDie()
                    ?: RequestContext.Platform
                assignment.organizer != null -> RequestContext.Organizer(assignment.organizer)
                else -> RequestContext.Platform
            }
            !RoleService.checkRules(Access.narrow(inviter, context), listOf(assignment.role), targetUserId, atEvent = context is RequestContext.Event)
                .mapError { AppUserError.InvitationNotFound }
        }
        KIO.unit
    }

    private fun assignInvitedRoles(
        userId: UUID,
        invitation: AppUserInvitationWithRolesRecord,
    ): App<Nothing, Unit> = KIO.comprehension {
        InvitationAssignment.parse(invitation.assignments?.data()).forEach {
            !AppUserHasRoleRepo.assign(userId, it.role, it.organizer, it.event).orDie()
        }
        KIO.unit
    }

    fun register(
        request: AppUserRegisterRequest,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        !EmailAddressRepo.exists(request.email).orDie()
            .onTrueFail { AppUserError.EmailAlreadyInUse }

        request.clubname?.let {
            val nameExists = !ClubRepo.nameExists(it).orDie()
            !KIO.failOn(nameExists) {
                AppUserError.ClubNameAlreadyExists
            }
        }

        val record = !request.toAppUserRegistrationRecord(registrationLifeTime)
        val id = !AppUserRegistrationRepo.create(record).orDie()


        // Competition registrations
        // Mit Wettkämpfen gehört die Registrierung zu einer Veranstaltung: Deren Ausrichter schickt die Mail
        // (ADR-0128). Er folgt aus den geprüften Wettkämpfen, nicht aus einer Kopfzeile des Anfragenden.
        var eventOrganizer: UUID? = null
        if (request.registerToSingleCompetitions.isNotEmpty()) {

            val birthYear = request.birthYear!! // Has to be not-null because of validations (list is not empty)

            val competitions =
                !CompetitionRepo.getByIds(request.registerToSingleCompetitions.map { it.competitionId }).orDie()

            !KIO.failOn(request.registerToSingleCompetitions.size != competitions.size) {
                CompetitionError.CompetitionNotFound
            }
            val eventId = competitions.first().event!!
            eventOrganizer = !EventRepo.get(eventId).orDie().onNullDie("Veranstaltung $eventId des Wettkampfs fehlt").map { it.organizer }

            // Dieselben Bedingungen wie bei der Teilnehmer-Selbstmeldung: alle Wettkämpfe aus
            // DIESER Veranstaltung, Einer, Selbstmeldung erlaubt, veröffentlicht und offen.
            // Vorher ließ sich ein Wettkampf einer geschlossenen oder unveröffentlichten
            // Veranstaltung an die Meldung einer offenen hängen.
            !CompetitionRegistrationValidation.validateSelfRegistration(
                eventId = eventId,
                expectedCount = request.registerToSingleCompetitions.size,
                competitions = competitions,
            )

            // Get rating category restrictions
            val (ratingCategoryAgeRestrictions, ratingCategoryExistsForEvent) =
                !CompetitionRegistrationValidation.getRatingCategoryRestrictions(eventId)

            // Competition registration
            val competitionRegistrationRecords = request.registerToSingleCompetitions.map {
                AppUserRegistrationCompetitionRegistrationRecord(
                    id = UUID.randomUUID(),
                    appUserRegistration = id,
                    competitionId = it.competitionId,
                    ratingcategory = it.ratingCategory,
                )
            }
            !AppUserRegistrationCompetitionRegistrationRepo.create(competitionRegistrationRecords).orDie()

            !request.registerToSingleCompetitions.traverse { competitionRegistration ->
                KIO.comprehension {

                    val competition = competitions.first { it.id == competitionRegistration.competitionId }

                    val competitionRegRecord =
                        competitionRegistrationRecords.first { it.competitionId == competitionRegistration.competitionId }


                    val participantName = "${request.firstname} ${request.lastname}"

                    // Validate rating category required
                    !CompetitionRegistrationValidation.validateRatingCategoryRequired(
                        ratingCategoryExistsForEvent = ratingCategoryExistsForEvent,
                        competitionRatingCategoryRequired = competition.ratingCategoryRequired!!,
                        providedRatingCategory = competitionRegistration.ratingCategory,
                        teamName = participantName,
                        competitionName = competition.name!!
                    )

                    // Validate age if rating category is provided
                    competitionRegistration.ratingCategory?.let { ratingCategoryId ->
                        !CompetitionRegistrationValidation.validateAgeRestriction(
                            birthYear = birthYear,
                            ratingCategoryId = ratingCategoryId,
                            ratingCategoryRestrictions = ratingCategoryAgeRestrictions,
                            participantName = participantName,
                            teamName = null,
                            competitionName = competition.name!!
                        )
                    }

                    // Optional fees
                    if (competitionRegistration.optionalFees?.isNotEmpty() ?: false) {
                        val optionalCompetitionFees =
                            competition.fees!!.filter { it?.required == false }.map { it!!.id!! }

                        val feeRecords = !competitionRegistration.optionalFees!!.traverse { registrationFee ->
                            KIO.comprehension {
                                !CompetitionRegistrationValidation.validateOptionalFee(
                                    feeId = registrationFee,
                                    competitionFees = optionalCompetitionFees,
                                    competitionName = competition.name!!
                                )
                                KIO.ok(
                                    AppUserRegistrationCompetitionRegistrationFeeRecord(
                                        appUserRegistrationCompetitionRegistration = competitionRegRecord.id,
                                        optionalFee = registrationFee,
                                    )
                                )
                            }
                        }
                        !AppUserRegistrationCompetitionRegistrationFeeRepo.create(feeRecords).orDie()
                    }
                    unit
                }
            }

            noData
        }

        val (template, sender) = !EmailService.accountMail(
            EmailTemplateKey.USER_REGISTRATION,
            request.language,
            eventOrganizer,
        )
        val content = template.toContent(
            EmailTemplatePlaceholder.RECIPIENT to request.firstname + " " + request.lastname,
            EmailTemplatePlaceholder.LINK to request.callbackUrl + record.token
        )

        val emailId = !EmailService.enqueue(
            recipient = request.email,
            content = content,
            priority = EmailPriority.HIGH,
            sender = sender,
        )

        !AppUserRegistrationToEmailRepo.create(
            AppUserRegistrationToEmailRecord(
                appUserRegistration = id,
                email = emailId,
            )
        ).orDie()

        noData
    }

    fun verifyRegistration(
        request: VerifyRegistrationRequest,
    ): App<ServiceError, ApiResponse.Created> = KIO.comprehension {

        // Fetch
        val registration = !AppUserRegistrationRepo.get(request.token).orDie()
            .onNullFail { AppUserError.RegistrationNotFound }
        val competitionRegistrations =
            !AppUserRegistrationCompetitionRegistrationRepo.getByAppUserRegistration(registration.id).orDie()
        val feeRecsForRegistration = !AppUserRegistrationCompetitionRegistrationFeeRepo.getByCompetitionRegistrations(
            competitionRegistrations.map { it.id }
        ).orDie()
        val competitionRegToFees =
            competitionRegistrations.associate { compRec -> compRec.id to feeRecsForRegistration.filter { it.appUserRegistrationCompetitionRegistration == compRec.id } }


        // Delete
        !AppUserRegistrationCompetitionRegistrationFeeRepo.deleteByCompetitionRegistrations(
            competitionRegistrations.map { it.id }
        ).orDie()
        !AppUserRegistrationCompetitionRegistrationRepo.deleteByAppUserRegistration(registration.id).orDie()
        registration.delete()

        val now = LocalDateTime.now()

        val clubId = if (registration.clubname != null) {

            val nameExists = !ClubRepo.nameExists(registration.clubname!!).orDie()
            !KIO.failOn(nameExists) {
                AppUserError.ClubNameAlreadyExists
            }

            !ClubRepo.create(
                ClubRecord(
                    UUID.randomUUID(),
                    registration.clubname!!,
                    now,
                    SYSTEM_USER,
                    now,
                    SYSTEM_USER
                )
            ).orDie()
        } else {
            registration.clubId!!
        }

        val userId = if (registration.clubname != null) {
            val record = !registration.toAppUser(clubId)
            !createUser(record, listOf(USER_ROLE, CLUB_REPRESENTATIVE_ROLE))
        } else {
            val record = !registration.toAppUser(clubId = null)
            val userId = !createUser(record, listOf(USER_ROLE))

            !AppUserClubRepresentativeApprovalRepo.create(
                AppUserClubRepresentativeApprovalRecord(
                    id = UUID.randomUUID(),
                    appUser = userId,
                    club = clubId,
                    approved = null,
                    createdAt = now,
                    updatedAt = now,
                    updatedBy = userId
                )
            ).orDie()

            !notifyClubRepresentativesAboutPendingApproval(
                clubId = clubId,
                requesterFullName = "${registration.firstname} ${registration.lastname}",
            )

            userId
        }

        if (registration.year != null && registration.gender != null) {
            // Create a participant with the data of the registration IF year and gender were provided
            val participantRecord = ParticipantRecord(
                id = UUID.randomUUID(),
                club = clubId,
                firstname = registration.firstname,
                lastname = registration.lastname,
                year = registration.year!!,
                gender = registration.gender!!,
                phone = null,
                external = false,
                externalClubName = null,
                createdAt = now,
                createdBy = userId,
                updatedAt = now,
                updatedBy = userId,
                email = registration.email,
            )
            val participantId = !ParticipantRepo.create(participantRecord).orDie()
            // Konto und Person entstehen hier im selben Schritt durch die Person selbst: das ist die
            // Bestätigung, also ausdrücklich verbinden statt nur dieselbe E-Mail einzutragen (ADR-0129).
            !ParticipantLinkService.link(participantRecord, userId, ParticipantLinkOrigin.SELF_REGISTRATION)

            // Handle competition registrations if present
            val competitions = if (competitionRegistrations.isEmpty()) emptyList()
            else !CompetitionRepo.getByIds(competitionRegistrations.map { it.competitionId }).orDie()

            // Zwischen Registrierung und Bestätigung kann die Veranstaltung schließen, die
            // Selbstmeldung abschalten oder ein Wettkampf verschwinden - deshalb hier noch einmal
            // alles. Scheitert die Prüfung, entfällt nur die Wettkampfmeldung: Konto, Verein und
            // Teilnehmer entstehen trotzdem. Früher scheiterte die ganze Bestätigung, und weil
            // sich am Grund nichts mehr ändert, kam die Person nie zu ihrem Konto. Melden kann sie
            // sich danach regulär über ihren Verein (Nachmeldung), soweit die Veranstaltung das zulässt.
            val openForRegistrationType: OpenForRegistrationType? =
                if (competitions.isEmpty()) null
                else !CompetitionRegistrationValidation.validateSelfRegistration(
                    eventId = competitions.first().event!!,
                    expectedCount = competitionRegistrations.size,
                    competitions = competitions,
                ).recoverDefault { null }

            if (competitionRegistrations.isNotEmpty() && openForRegistrationType == null) {
                logger.info {
                    "Registration of app user $userId confirmed without its ${competitionRegistrations.size} " +
                        "competition registration(s): self registration no longer possible"
                }
            }

            if (openForRegistrationType != null) {
                val eventId = competitions.first().event!!

                val eventRegistration = !EventRegistrationRepo.getByEventAndClub(eventId, clubId).orDie()
                val eventRegistrationId = if (eventRegistration == null) {
                    !EventRegistrationRepo.create(
                        EventRegistrationRecord(
                            id = UUID.randomUUID(),
                            event = eventId,
                            club = clubId,
                            message = null,
                            createdAt = now,
                            createdBy = userId,
                            updatedAt = now,
                            updatedBy = userId,
                            eventDocumentsOfficiallyAcceptedAt = now,
                            eventDocumentsOfficiallyAcceptedBy = userId,
                        )
                    ).orDie()
                } else eventRegistration.id!!

                val event = !EventRepo.get(eventId).orDie()
                    .onNullDie("Event must be provided")

                !competitionRegistrations.traverse { competitionRegistration ->
                    KIO.comprehension {
                        val competition = competitions.first { it.id == competitionRegistration.competitionId }

                        val existingCount = !CompetitionRegistrationRepo.countForCompetitionAndClub(
                            competitionRegistration.competitionId,
                            clubId
                        ).orDie()
                        val registrationName = when {
                            existingCount < 1 -> null
                            existingCount == 1 -> {
                                val first = !CompetitionRegistrationRepo.getByCompetitionAndClub(
                                    competitionRegistration.competitionId,
                                    clubId
                                ).orDie()
                                    .map { it.singleOrNull() }
                                    .onNullDie("Count returned 1 row, select returned NOT 1 row.")
                                first.name = "#1"
                                first.update()
                                "#2"
                            }

                            else -> "#${existingCount + 1}"
                        }

                        val competitionRegistrationId = !CompetitionRegistrationRepo.create(
                            CompetitionRegistrationRecord(
                                id = UUID.randomUUID(),
                                eventRegistration = eventRegistrationId,
                                competition = competitionRegistration.competitionId,
                                club = clubId,
                                name = registrationName,
                                createdAt = now,
                                createdBy = userId,
                                updatedAt = now,
                                updatedBy = userId,
                                teamNumber = null,
                                isLate = openForRegistrationType == OpenForRegistrationType.LATE,
                                ratingCategory = competitionRegistration.ratingcategory
                            )
                        ).orDie()

                        !CompetitionRegistrationNamedParticipantRepo.create(
                            CompetitionRegistrationNamedParticipantRecord(
                                competitionRegistration = competitionRegistrationId,
                                namedParticipant = competition.namedParticipants!!.first()?.id!!,
                                participant = participantId
                            )
                        ).orDie()
                        val fees = competitionRegToFees[competitionRegistration.id]!!
                        !fees.traverse { feeRecord ->
                            CompetitionRegistrationOptionalFeeRepo.create(
                                CompetitionRegistrationOptionalFeeRecord(
                                    competitionRegistrationId,
                                    feeRecord.optionalFee
                                )
                            ).orDie()
                        }

                        if (participantRecord.email != null && event.challengeEvent == true && event.selfSubmission == true) {
                            !CompetitionRegistrationService.createParticipantAccess(
                                participantId = participantRecord.id,
                                participantFirstName = participantRecord.firstname,
                                participantLastName = participantRecord.lastname,
                                participantEmail = participantRecord.email!!,
                                event = event,
                                emailLanguage = EmailLanguage.DE, // TODO: somehow get a language,
                                callbackUrl = request.callbackUrl
                            )
                        }

                        unit
                    }
                }

            }
        }

        KIO.ok(
            ApiResponse.Created(userId)
        )
    }


    // Error-Codes 404 and 409 are reserved by the Captcha errors. Should another 404 or 409 be created, the Error Display in the Frontend-Application needs to be updated
    fun initPasswordReset(
        request: PasswordResetInitRequest,
    ): App<Nothing, ApiResponse.NoData> = KIO.comprehension {
        val appUser = !AppUserRepo.getByEmail(request.email).orDie()

        if (appUser != null) {
            !AppUserPasswordResetRepo.deleteByAppUserId(appUser.id).orDie()

            val token = !AppUserPasswordResetRepo.create(
                AppUserPasswordResetRecord(
                    token = RandomUtilities.token(),
                    appUser = appUser.id,
                    expiresAt = passwordResetLifeTime.afterNow(),
                )
            ).orDie()

            val (template, sender) = !EmailService.accountMail(
                EmailTemplateKey.USER_RESET_PASSWORD,
                request.language,
            )
            val content = template.toContent(
                EmailTemplatePlaceholder.RECIPIENT to appUser.firstname + " " + appUser.lastname,
                EmailTemplatePlaceholder.LINK to request.callbackUrl + token
            )

            !EmailService.enqueue(
                recipient = request.email,
                content = content,
                // todo: Email Priority = high?
                sender = sender,
            )
        }
        noData
    }

    fun resetPassword(
        token: String,
        request: PasswordResetRequest,
    ): App<AppUserError, ApiResponse.NoData> = KIO.comprehension {

        val passwordReset =
            !AppUserPasswordResetRepo.consume(token).orDie().onNullFail { AppUserError.PasswordResetNotFound }

        val newPassword = !PasswordUtilities.hash(request.password)
        !AppUserRepo.update(passwordReset.appUser) { password = newPassword }.orDie()

        // Wer das Konto übernommen hatte, behielte mit einer laufenden Sitzung den Zugriff (6 h
        // gleitend, bei Aktivität also unbegrenzt). Nach dem Reset meldet man sich neu an.
        !AppUserSessionRepo.deleteByUser(passwordReset.appUser).orDie()

        noData
    }

    private fun createUser(
        record: AppUserRecord,
        roles: List<UUID>
    ): App<Nothing, UUID> = KIO.comprehension {
        val userId = !AppUserRepo.create(record).orDie()

        val appUserHasRoleRecords = roles.map {
            AppUserHasRoleRecord(
                appUser = userId,
                role = it,
            )
        }

        !AppUserHasRoleRepo.create(
            appUserHasRoleRecords
        ).orDie()

        KIO.ok(userId)
    }


    fun deleteExpiredInvitations(): App<Nothing, Int> =
        AppUserInvitationRepo.deleteExpired().orDie()

    fun deleteExpiredRegistrations(): App<Nothing, Int> =
        AppUserRegistrationRepo.deleteExpired().orDie()

    fun deleteExpiredPasswordResets(): App<Nothing, Int> =
        AppUserPasswordResetRepo.deleteExpired().orDie()


    fun getAllAppUsersForEvent(
        eventId: UUID,
        params: PaginationParameters<AppUserForEventSort>
    ): App<EventError, ApiResponse.Page<AppUserForEventDto, AppUserForEventSort>> = KIO.comprehension {
        val total = !AppUserForEventRepo.countForEvent(eventId, params.search).orDie()
        val page = !AppUserForEventRepo.pageForEvent(eventId, params).orDie()

        page.traverse { it.toDto() }.map {
            ApiResponse.Page(
                data = it,
                pagination = params.toPagination(total)
            )
        }
    }

    fun getPendingClubRepresentativeApprovals(
        clubId: UUID,
    ): App<ServiceError, ApiResponse.ListDto<PendingClubRepresentativeApprovalDto>> = KIO.comprehension {
        val pending = !AppUserClubRepresentativeApprovalRepo.getPendingByClubId(clubId).orDie()

        KIO.ok(ApiResponse.ListDto(pending))
    }

    fun getOwnPendingClubRepresentativeApproval(
        userId: UUID,
    ): App<ServiceError, ApiResponse> = KIO.comprehension {
        val pending = !AppUserClubRepresentativeApprovalRepo.getOpenByUserIdWithClub(userId).orDie()

        KIO.ok(pending?.let { ApiResponse.Dto(it) } ?: ApiResponse.NoData)
    }

    fun updateClubRepresentativeApproval(
        user: AppUserWithPrivilegesRecord,
        scope: Privilege.Scope,
        targetUser: UUID,
        approve: Boolean,
    ): App<ServiceError, ApiResponse.NoData> = KIO.comprehension {

        val approval = !AppUserClubRepresentativeApprovalRepo.getOpenByUserId(targetUser).orDie()
            .onNullFail { AppUserError.NotFound }

        !KIO.failOn(OwnAccess.deniesClub(user, scope, approval.club)) {
            AuthError.PrivilegeMissing
        }

        val userToApprove = !AppUserRepo.get(targetUser).orDie()
            .onNullFail { AppUserError.NotFound }

        !KIO.failOn(userToApprove.club != null) {
            AppUserError.ClubRepresentativeCanNotBeApproved
        }

        !AppUserClubRepresentativeApprovalRepo.update(approval) {
            approved = approve
            updatedAt = LocalDateTime.now()
            updatedBy = user.id
        }.orDie()

        if (approve) {
            !AppUserRepo.updateByRecord(userToApprove) {
                club = approval.club
                updatedAt = LocalDateTime.now()
                updatedBy = user.id
            }.orDie()

            !AppUserHasRoleRepo.create(
                AppUserHasRoleRecord(
                    appUser = targetUser,
                    role = CLUB_REPRESENTATIVE_ROLE,
                )
            ).orDie()
        }

        noData
    }

    internal fun notifyClubRepresentativesAboutPendingApproval(
        clubId: UUID,
        requesterFullName: String,
    ): App<Nothing, Unit> = KIO.comprehension {
        val clubName = !ClubRepo.getName(clubId).orDie().onNullDie("Referenced entity must exist.")
        val representatives = !AppUserRepo.getClubRepresentatives(clubId).orDie()

        !representatives.traverse { representative ->
            KIO.comprehension {
                val (template, sender) = !EmailService.accountMail(
                    EmailTemplateKey.CLUB_REPRESENTATIVE_APPROVAL_REQUESTED,
                    EmailLanguage.fromStored(representative.language),
                )
                val content = template.toContent(
                    EmailTemplatePlaceholder.RECIPIENT to representative.fullName(),
                    EmailTemplatePlaceholder.SENDER to requesterFullName,
                    EmailTemplatePlaceholder.CLUB to clubName,
                )

                EmailService.enqueue(
                    recipient = representative.email,
                    content = content,
                    sender = sender,
                )
            }
        }

        unit
    }
}