package de.lambda9.ready2race.backend.app.event.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.competitionExecution.control.ResultRelease
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.event.entity.*
import de.lambda9.ready2race.backend.app.eventInfo.boundary.EventChangeMarker
import de.lambda9.ready2race.backend.app.timing.boundary.TimingDeviceTokenService
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.calls.responses.ApiResponse.Companion.noData
import de.lambda9.ready2race.backend.database.generated.tables.records.EventRecord
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.orDie
import java.time.LocalDateTime
import java.util.UUID

/**
 * Die Abschnitte der Veranstaltung (ADR-0119). Jeder Abschnitt setzt nur die Spalten seines Bereichs
 * (jOOQ schreibt nur geänderte Felder des Records); fehlende Felder bleiben unverändert, geleert wird
 * nur über `clear`. Jeder Abschnitt bumpt den [EventChangeMarker] –
 * die Felder speisen Anzeigen.
 */
object EventSettingsService {

    private fun write(
        eventId: UUID,
        userId: UUID,
        check: (EventRecord) -> App<EventError, Unit> = { KIO.unit },
        f: EventRecord.() -> Unit,
    ): App<EventError, ApiResponse.NoData> = KIO.comprehension {
        val record = !EventRepo.get(eventId).orDie().onNullFail { EventError.NotFound }
        !check(record)
        !EventRepo.update(record) {
            f()
            updatedBy = userId
            updatedAt = LocalDateTime.now()
        }.orDie()
        EventChangeMarker.bump(eventId)
        noData
    }

    /**
     * Mit den Apps (ADR-0125): Was abgeschaltet wird, verschwindet aus der Oberfläche; seine Geräte-Links
     * ruhen, offene Verbindungen trennt der Commit. Daten bleiben.
     */
    fun updateSetup(
        eventId: UUID,
        userId: UUID,
        request: EventSetupRequest,
    ): App<EventError, ApiResponse.NoData> = KIO.comprehension {
        var switchedOff = emptySet<EventAppKey>()
        val response = !writeSetup(eventId, userId, request) { before, after ->
            switchedOff = before.toSet() - after.toSet()
        }
        !TimingDeviceTokenService.disconnectApps(eventId, switchedOff)
        KIO.ok(response)
    }

    private fun writeSetup(
        eventId: UUID,
        userId: UUID,
        request: EventSetupRequest,
        appsChanged: (List<EventAppKey>, List<EventAppKey>) -> Unit,
    ) = write(
        eventId, userId,
        check = { record ->
            if (request.challengeResultType != null && record.challengeEvent != true) {
                KIO.fail(EventError.ChallengeResultTypeNotAllowed)
            } else if (request.published == true && record.test == true) {
                // Die Sperre liegt auch als Bedingung an der Tabelle; hier bekommt sie ihre Antwort.
                KIO.fail(EventError.TestEvent)
            } else {
                KIO.unit
            }
        },
    ) {
        val clear = request.clear.orEmpty()
        request.name?.let { name = it }
        request.description?.let { description = it }
        request.location?.let { location = it }
        request.published?.let { published = it }
        request.challengeResultType?.let { challengeMatchResultType = it.name }
        request.apps?.let {
            val before = EventAppKey.fromColumn(apps)
            apps = EventAppKey.toColumn(it)
            appsChanged(before, EventAppKey.fromColumn(apps))
        }
        if (EventSetupRequest.Clearable.description in clear) description = null
        if (EventSetupRequest.Clearable.location in clear) location = null
    }

    fun updatePlanning(eventId: UUID, userId: UUID, request: EventPlanningSettingsRequest) = write(eventId, userId) {
        request.mixedTeamTerm?.let { mixedTeamTerm = it }
        if (EventPlanningSettingsRequest.Clearable.mixedTeamTerm in request.clear.orEmpty()) mixedTeamTerm = null
    }

    /**
     * Mit der Meldungsnummern-Regel: Sie ändert nur die Veranstaltung. Bestehende Läufe tragen ihren
     * Stempel (`competition_match.team_numbers_as_start_numbers`) und bleiben unverändert; wirksam wird
     * die Regel bei der nächsten Rundenanlage, die Nummern setzt die nächste Fixierung (ADR-0111).
     */
    fun updateRegistration(eventId: UUID, userId: UUID, request: EventRegistrationSettingsRequest) = write(eventId, userId) {
        val clear = request.clear.orEmpty()
        request.registrationAvailableFrom?.let { registrationAvailableFrom = it }
        request.registrationAvailableTo?.let { registrationAvailableTo = it }
        request.lateRegistrationAvailableTo?.let { lateRegistrationAvailableTo = it }
        request.allowParticipantSelfRegistration?.let { participantSelfRegistration = it }
        request.allowCrossClubRegistration?.let { crossClubRegistration = it }
        request.allowSelfSubmission?.let { selfSubmission = it }
        request.submissionNeedsVerification?.let { submissionNeedsVerification = it }
        request.teamNumbersAsStartNumbers?.let { teamNumbersAsStartNumbers = it }
        if (EventRegistrationSettingsRequest.Clearable.registrationAvailableFrom in clear) registrationAvailableFrom = null
        if (EventRegistrationSettingsRequest.Clearable.registrationAvailableTo in clear) registrationAvailableTo = null
        if (EventRegistrationSettingsRequest.Clearable.lateRegistrationAvailableTo in clear) lateRegistrationAvailableTo = null
    }

    fun updateRaceDay(eventId: UUID, userId: UUID, request: EventRaceDaySettingsRequest) = write(eventId, userId) {
        request.chainProgressionMode?.let { chainProgressionMode = it.name }
        request.autoCreateFollowingRounds?.let { autoCreateFollowingRounds = it }
        request.executionAutoRefresh?.let { executionAutoRefresh = it }
        request.executionAutoRefreshSeconds?.let { executionAutoRefreshSeconds = it }
    }

    fun updateResults(
        eventId: UUID,
        userId: UUID,
        request: EventResultsSettingsRequest,
    ): App<EventError, ApiResponse.NoData> = KIO.comprehension {
        var switchedOn = false
        val response = !write(eventId, userId) {
            request.publicResultsVisibility?.let { publicResultsVisibility = it.name }
            request.resultsRequireRelease?.let {
                switchedOn = it && resultsRequireRelease != true
                resultsRequireRelease = it
            }
        }
        // ADR-0122, Review vom 21.11.2026: Was beim Einschalten schon beendet ist, war öffentlich
        // und bleibt es. Ausschalten braucht nichts – ohne Schalter gilt jedes Ergebnis als frei.
        if (switchedOn) {
            !ResultRelease.releaseFinishedOfEvent(eventId, userId, LocalDateTime.now()).orDie()
        }
        KIO.ok(response)
    }

    fun updateCash(eventId: UUID, userId: UUID, request: EventCashSettingsRequest) = write(eventId, userId) {
        val clear = request.clear.orEmpty()
        request.invoicePrefix?.let { invoicePrefix = it }
        request.paymentDueBy?.let { paymentDueBy = it }
        request.latePaymentDueBy?.let { latePaymentDueBy = it }
        if (EventCashSettingsRequest.Clearable.invoicePrefix in clear) invoicePrefix = null
        if (EventCashSettingsRequest.Clearable.paymentDueBy in clear) paymentDueBy = null
        if (EventCashSettingsRequest.Clearable.latePaymentDueBy in clear) latePaymentDueBy = null
    }

    fun updateDisplays(eventId: UUID, userId: UUID, request: EventDisplaysSettingsRequest) = write(eventId, userId) {
        request.showBreaksOnPublicBoards?.let { showBreaksOnPublicBoards = it }
    }
}
