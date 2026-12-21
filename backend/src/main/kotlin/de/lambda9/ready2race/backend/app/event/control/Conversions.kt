package de.lambda9.ready2race.backend.app.event.control

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competition.entity.CompetitionForExportDto
import de.lambda9.ready2race.backend.app.event.entity.EventAppKey
import de.lambda9.ready2race.backend.app.event.entity.EventDto
import de.lambda9.ready2race.backend.app.event.entity.EventForExportDto
import de.lambda9.ready2race.backend.app.event.entity.EventPublicDto
import de.lambda9.ready2race.backend.database.generated.tables.records.EventForExportRecord
import de.lambda9.ready2race.backend.app.event.entity.ChainProgressionMode
import de.lambda9.ready2race.backend.app.event.entity.CreateEventRequest
import de.lambda9.ready2race.backend.app.event.entity.EventNoticeDto
import de.lambda9.ready2race.backend.app.event.entity.ExecutionAutoRefresh
import de.lambda9.ready2race.backend.app.event.entity.MatchResultType
import de.lambda9.ready2race.backend.app.event.entity.PublicResultsVisibility
import de.lambda9.ready2race.backend.database.generated.tables.records.EventPublicViewRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EventRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EventViewRecord
import de.lambda9.tailwind.core.KIO
import java.time.LocalDateTime
import java.util.*

fun CreateEventRequest.toRecord(userId: UUID, organizer: UUID): App<Nothing, EventRecord> =
    KIO.ok(
        LocalDateTime.now().let { now ->
            EventRecord(
                id = UUID.randomUUID(),
                organizer = organizer,
                name = name,
                description = description,
                location = location,
                registrationAvailableFrom = registrationAvailableFrom,
                registrationAvailableTo = registrationAvailableTo,
                lateRegistrationAvailableTo = lateRegistrationAvailableTo,
                invoicePrefix = invoicePrefix,
                published = published,
                test = test,
                paymentDueBy = paymentDueBy,
                latePaymentDueBy = latePaymentDueBy,
                mixedTeamTerm = mixedTeamTerm,
                challengeEvent = challengeEvent,
                challengeMatchResultType = challengeResultType?.name,
                selfSubmission = allowSelfSubmission,
                submissionNeedsVerification = submissionNeedsVerification,
                participantSelfRegistration = allowParticipantSelfRegistration,
                // Server-Defaults: diese Einstellungen leben erst im Einstellungen-Tab einer
                // bestehenden Veranstaltung (EventExecutionSettings), siehe CreateEventRequest.
                chainProgressionMode = ChainProgressionMode.DEAKTIVIERT.name,
                autoCreateFollowingRounds = false,
                showBreaksOnPublicBoards = showBreaksOnPublicBoards,
                publicResultsVisibility = publicResultsVisibility.name,
                crossClubRegistration = allowCrossClubRegistration,
                apps = EventAppKey.toColumn(apps ?: EventAppKey.DEFAULT_FOR_NEW),
                executionAutoRefresh = true,
                executionAutoRefreshSeconds = ExecutionAutoRefresh.DEFAULT_SECONDS,
                createdAt = now,
                createdBy = userId,
                updatedAt = now,
                updatedBy = userId,
            )
        }
    )

/**
 * [invoiceAccess]: Präfix und Stand der Rechnungserzeugung gehören der Kasse (ADR-0119) und stehen nur
 * mit READ oder UPDATE INVOICE (voll) in der Antwort.
 */
fun EventViewRecord.eventDto(scope: Privilege.Scope?, userClubId: UUID?, invoiceAccess: Boolean): App<Nothing, EventDto> = KIO.ok(
    EventDto(
        id = id!!,
        name = name!!,
        description = description,
        location = location,
        registrationAvailableFrom = registrationAvailableFrom,
        registrationAvailableTo = registrationAvailableTo,
        lateRegistrationAvailableTo = lateRegistrationAvailableTo,
        hasLateRegistrations = hasLateRegistrations!!,
        invoicePrefix = invoicePrefix.takeIf { invoiceAccess },
        published = published!!,
        invoicesProduced = invoicesProduced.takeIf { invoiceAccess },
        lateInvoicesProduced = lateInvoicesProduced.takeIf { invoiceAccess },
        paymentDueBy = paymentDueBy,
        latePaymentDueBy = latePaymentDueBy,
        registrationCount = when (scope) {
            Privilege.Scope.OWN -> registeredClubs?.count { it == userClubId }
            Privilege.Scope.GLOBAL -> registeredClubs?.size
            null -> null
        },
        registrationsFinalized = registrationsFinalized!!,
        teamNumbersAsStartNumbers = teamNumbersAsStartNumbers ?: false,
        mixedTeamTerm = mixedTeamTerm,
        challengeEvent = challengeEvent!!,
        challengeResultType = challengeMatchResultType?.let { MatchResultType.valueOf(it) },
        allowSelfSubmission = selfSubmission!!,
        submissionNeedsVerification = submissionNeedsVerification!!,
        allowParticipantSelfRegistration = participantSelfRegistration!!,
        chainProgressionMode = chainProgressionMode?.let { ChainProgressionMode.valueOf(it) }
            ?: ChainProgressionMode.DEAKTIVIERT,
        autoCreateFollowingRounds = autoCreateFollowingRounds ?: false,
        showBreaksOnPublicBoards = showBreaksOnPublicBoards ?: false,
        publicResultsVisibility = publicResultsVisibility?.let { PublicResultsVisibility.valueOf(it) }
            ?: PublicResultsVisibility.FINISHED_ONLY,
        resultsRequireRelease = resultsRequireRelease ?: false,
        allowCrossClubRegistration = crossClubRegistration ?: false,
        executionAutoRefresh = executionAutoRefresh ?: true,
        executionAutoRefreshSeconds = executionAutoRefreshSeconds ?: ExecutionAutoRefresh.DEFAULT_SECONDS,
        challengesFinished = challengeEnd?.let { it < LocalDateTime.now() },
        notice = EventNoticeDto.fromColumns(noticeText, noticeSeverity),
        operationsStartsAt = operationsStart,
        firstEventDay = firstEventDay,
        lastEventDay = lastEventDay,
        organizerId = organizer!!,
        apps = EventAppKey.fromColumn(apps),
        test = test ?: false,
    )
)

fun EventPublicViewRecord.eventPublicDto(): App<Nothing, EventPublicDto> = KIO.ok(
    EventPublicDto(
        id = id!!,
        organizerId = organizer!!,
        name = name!!,
        description = description,
        location = location,
        registrationAvailableFrom = registrationAvailableFrom,
        registrationAvailableTo = registrationAvailableTo,
        lateRegistrationAvailableTo = lateRegistrationAvailableTo,
        createdAt = createdAt!!,
        competitionCount = competitionCount!!,
        eventFrom = eventFrom,
        eventTo = eventTo,
        challengeEvent = challengeEvent!!,
        challengeResultType = challengeMatchResultType?.let { MatchResultType.valueOf(it) },
        allowSelfSubmission = selfSubmission!!,
        submissionNeedsVerification = submissionNeedsVerification!!,
        allowParticipantSelfRegistration = participantSelfRegistration!!,
    )
)

fun EventForExportRecord.toDto(): App<Nothing, EventForExportDto> = KIO.ok(
    EventForExportDto(
        id = id!!,
        name = name!!,
        competitions = competitions!!.map { competition ->
            CompetitionForExportDto(
                id = competition!!.id!!,
                identifier = competition.identifier!!,
                name = competition.name!!,
            )
        }
    )
)