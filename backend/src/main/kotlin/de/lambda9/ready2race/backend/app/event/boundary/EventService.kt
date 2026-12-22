package de.lambda9.ready2race.backend.app.event.boundary

import de.lambda9.ready2race.backend.app.auth.boundary.Access
import de.lambda9.ready2race.backend.app.organizer.boundary.OrganizerContext
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.app.role.boundary.RoleService
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.event.control.*
import de.lambda9.ready2race.backend.app.event.entity.*
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.app.eventRegistration.entity.OpenForRegistrationType
import de.lambda9.ready2race.backend.calls.requests.hasPrivilege
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.kio.discard
import de.lambda9.ready2race.backend.kio.onFalseFail
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.*
import java.time.LocalDateTime
import java.util.*

object EventService {

    /** Präfix und Rechnungsstand der Veranstaltung sieht nur die Kasse (ADR-0119). */
    private fun invoiceAccess(user: AppUserWithPrivilegesRecord?): Boolean =
        user != null && (user.hasPrivilege(Privilege.ReadInvoiceGlobal) || user.hasPrivilege(Privilege.UpdateInvoiceGlobal))

    /**
     * Das Kasse-Recht gilt im geprüften Kontext. In der Liste ist das der Ausrichter der Anfrage; bis B4 enthält
     * sie aber auch Veranstaltungen anderer Ausrichter - deren Präfix und Rechnungsstand bleiben verborgen
     * (Review B3b). Ohne Ausrichter im Kontext (Plattform) gilt das Recht überall.
     */
    internal fun invoiceVisible(user: AppUserWithPrivilegesRecord?, eventOrganizer: UUID?, contextOrganizer: UUID?): Boolean =
        invoiceAccess(user) && (contextOrganizer == null || eventOrganizer == contextOrganizer)

    fun addEvent(
        request: CreateEventRequest,
        userId: UUID,
    ): App<Nothing, ApiResponse.Created> = KIO.comprehension {
        val record = !request.toRecord(userId, !OrganizerContext.ofRequest())
        EventRepo.create(record).orDie().map {
            ApiResponse.Created(it)
        }
    }

    fun page(
        params: PaginationParameters<EventViewSort>,
        scope: Privilege.Scope?,
        user: AppUserWithPrivilegesRecord?,
        requestedOrganizer: UUID?,
        sessionUser: AppUserWithPrivilegesRecord? = user,
    ): App<Nothing, ApiResponse.Page<EventDto, EventViewSort>> = KIO.comprehension {
        val contextOrganizer = (!OrganizerContext.requestContext())?.organizerId
        // Volles Lesen: die Veranstaltungen des geprüften Ausrichters; sonst die veröffentlichten
        // (aller Ausrichter oder des per Kopfzeile genannten) und die eigenen (B4a, ADR-0123).
        val filter = EventRepo.EventListFilter(
            scope = scope,
            organizer = if (scope == Privilege.Scope.GLOBAL) contextOrganizer else requestedOrganizer,
            // Aus der Sitzung, nicht aus dem Lesrecht: Ein Konto nur an einer Veranstaltung hat im Kontext
            // seines Ausrichters kein READ EVENT und sähe seine eigene Veranstaltung sonst nicht.
            ownEvents = sessionUser?.let { Access.grantsOf(it).mapNotNull { g -> g.event }.toSet() } ?: emptySet(),
        )
        val total = !EventRepo.count(params.search, filter).orDie()
        val page = !EventRepo.page(params, filter).orDie()

        page.traverse { it.eventDto(scope, user?.club, invoiceVisible(user, it.organizer, contextOrganizer)) }.map {
            ApiResponse.Page(
                data = it,
                pagination = params.toPagination(total)
            )
        }
    }

    fun pagePublicView(
        params: PaginationParameters<EventPublicViewSort>,
        requestedOrganizer: UUID?,
    ): App<Nothing, ApiResponse.Page<EventPublicDto, EventPublicViewSort>> = KIO.comprehension {
        val total = !EventRepo.countForPublicView(params.search, requestedOrganizer).orDie()
        val page = !EventRepo.pageForPublicView(params, requestedOrganizer).orDie()

        page.traverse { it.eventPublicDto() }.map {
            ApiResponse.Page(
                data = it,
                pagination = params.toPagination(total)
            )
        }
    }

    fun getEvent(
        id: UUID,
        scope: Privilege.Scope?,
        user: AppUserWithPrivilegesRecord?
    ): App<EventError, ApiResponse.Dto<EventDto>> = KIO.comprehension {
        val event = !EventRepo.getScoped(id, scope).orDie().onNullFail { EventError.NotFound }
        event.eventDto(scope, user?.club, invoiceAccess(user)).map { ApiResponse.Dto(it) }
    }

    /**
     * Setzt oder löscht den veranstaltungsweiten Hinweis - der schmale Handgriff am Renntag,
     * bewusst getrennt von den Abschnitten der Veranstaltung (siehe [UpdateEventNoticeRequest]).
     *
     * Sichtbar wird die Änderung mit dem nächsten Poll der Geräte (bis 15 Sekunden): die
     * Zwischenspeicher der gepollten Antworten (MyEventService, BoardService,
     * EventInfoService.getLiveMatches) werden über den [EventChangeMarker]-Bump unten sofort
     * entwertet — ihre TTL kommt nicht mehr obendrauf, sie deckelt nur den Ruhezustand.
     */
    fun updateEventNotice(
        eventId: UUID,
        userId: UUID,
        request: UpdateEventNoticeRequest,
    ): App<EventError, ApiResponse.NoData> = KIO.comprehension {

        val eventRecord = !EventRepo.get(eventId).orDie().onNullFail { EventError.NotFound }

        !EventRepo.update(eventRecord) {
            noticeText = request.text
            noticeSeverity = request.severityOrNull()?.name
            updatedBy = userId
            updatedAt = LocalDateTime.now()
        }.orDie()

        // Der Hinweis liegt in den Antworten der öffentlichen Anzeigen eingebettet — ohne den
        // Bump hinge er dort noch bis zu TTL-Länge im Zwischenspeicher fest.
        EventChangeMarker.bump(eventId)

        noData
    }

    /**
     * Löscht die Veranstaltung mit allem, was an ihr hängt (ADR-0135). Eine Testveranstaltung immer; eine
     * echte nur, solange sie keine Meldungen hat – Meldungen, Läufe und Ergebnisse einer echten
     * Veranstaltung gehen nicht mit einem Klick verloren.
     */
    fun deleteEvent(
        id: UUID,
    ): App<EventError, ApiResponse.NoData> = KIO.comprehension {
        // Erst sperren, dann prüfen: Eine Meldung, die im selben Moment eingeht, wartet an der
        // Sperre und scheitert danach am Fremdschlüssel, statt nach der Prüfung mit gelöscht zu werden.
        !EventRepo.lock(id).orDie()
        val event = !EventRepo.get(id).orDie().onNullFail { EventError.NotFound }
        if (event.test != true) {
            val registered = !EventRepo.hasRegistrations(id).orDie()
            !KIO.failOn(registered) { EventError.HasRegistrations }
        }
        !EventPurgeRepo.purge(id).orDie()
        noData
    }

    /**
     * Dupliziert eine Veranstaltung beim selben Ausrichter (ADR-0135). Was kopiert wird, steht an einer
     * Stelle: [EventCopyRepo]. Die Kopie ist unveröffentlicht; alle Termine wandern um den Abstand
     * zwischen dem bisherigen und dem neuen ersten Veranstaltungstag.
     */
    /**
     * [staff]: der Anfragende, verengt auf den Kontext der Quelle, und dieser Kontext. Nur damit
     * reist das Team mit ([EventCopyPart.TEAM]): Kopiert wird eine Zuweisung nur, wenn der Anfragende
     * sie an der Quelle selbst vergeben dürfte (UPDATE STAFF und die Teilmengenregel, ADR-0141).
     */
    fun duplicateEvent(
        sourceId: UUID,
        request: DuplicateEventRequest,
        userId: UUID,
        staff: Pair<AppUserWithPrivilegesRecord, RequestContext>? = null,
    ): App<ServiceError, ApiResponse.Created> = KIO.comprehension {
        !EventRepo.exists(sourceId).orDie().onFalseFail { EventError.NotFound }
        !KIO.failOn(request.withRegistrations && !request.test) { EventError.RegistrationsOnlyIntoTestEvent }

        val parts = request.parts?.toSet() ?: EventCopyPart.DEFAULT
        val dates = request.dates ?: EventCopyDates.SHIFT
        EventCopyLogic.check(parts, dates, request.withRegistrations)?.let { !KIO.fail(it) }

        if (EventCopyPart.TEAM in parts) {
            !KIO.failOn(staff == null) { AuthError.PrivilegeMissing }
            val (requester, context) = staff!!
            !KIO.failOn(!requester.hasPrivilege(Privilege.UpdateStaffGlobal)) { AuthError.PrivilegeMissing }
            val team = !EventCopyRepo.teamOf(sourceId).orDie()
            team.filterKeys { it != userId }.forEach { (account, roles) ->
                !RoleService.checkAssignableIn(requester, roles, account, context)
            }
        }

        val sourceFirstDay = !EventRepo.firstDay(sourceId).orDie()
        val offsetDays =
            if (dates == EventCopyDates.NONE) 0 else EventCopyLogic.offsetDays(sourceFirstDay, request.firstDay)

        val newId = UUID.randomUUID()
        !EventCopyRepo.copy(
            sourceId,
            EventCopyRepo.Plan(
                newId = newId,
                name = request.name,
                test = request.test,
                offsetDays = offsetDays,
                withRegistrations = request.withRegistrations,
                parts = parts,
                dates = dates,
                userId = userId,
                now = LocalDateTime.now(),
            ),
        ).orDie()
        KIO.ok(ApiResponse.Created(newId))
    }

    fun checkEventExisting(
        eventId: UUID,
    ): App<EventError, Unit> = EventRepo.exists(eventId)
        .orDie()
        .onFalseFail { EventError.NotFound }

    fun checkEventPublished(
        id: UUID,
    ): App<EventError, Unit> = EventRepo.getPublished(id)
        .orDie()
        .failIf({ it != true }) { EventError.NotFound }
        .discard()

    /**
     * [rehearsal]: Die Anfrage kommt vom Regattabüro (UPDATE REGISTRATION im Kontext der
     * Veranstaltung). Nur dann gilt der Meldezeitraum auch in einer Testveranstaltung - sie ist nie
     * veröffentlicht, und ohne diese Ausnahme ließe sich das Melden in ihr nicht proben (ADR-0139).
     * Für alle anderen bleibt eine unveröffentlichte Veranstaltung geschlossen.
     */
    fun getOpenForRegistrationType(
        eventId: UUID,
        rehearsal: Boolean = false,
    ): App<EventError, OpenForRegistrationType> = KIO.comprehension {

        !checkEventExisting(eventId)

        val isRegular = !EventRepo.isOpenForRegistration(eventId, LocalDateTime.now(), rehearsal).orDie()
        val type = if (isRegular) {
            OpenForRegistrationType.REGULAR
        } else {
            val isLate = !EventRepo.isOpenForLateRegistration(eventId, LocalDateTime.now(), rehearsal).orDie()
            if (isLate) {
                OpenForRegistrationType.LATE
            } else {
                OpenForRegistrationType.CLOSED
            }
        }

        KIO.ok(type)
    }

    fun getEventsForExport(): App<Nothing, ApiResponse.ListDto<EventForExportDto>> =
        OrganizerContext.ofRequest().andThen { EventRepo.getEventsForExport(it).orDie() }.andThen { list ->
            list.traverse {
                it.toDto()
            }
        }.map { ApiResponse.ListDto(it) }

    fun checkIsChallengeEvent(
        eventId: UUID,
    ): App<EventError, Boolean> = EventRepo.isChallengeEvent(eventId)
        .orDie()
        .onNullFail { EventError.NotFound }
}