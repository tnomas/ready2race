package de.lambda9.ready2race.backend.app.event.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.StringValidators.notBlank
import de.lambda9.ready2race.backend.validation.validators.Validator.Companion.isNull
import de.lambda9.ready2race.backend.validation.validators.Validator.Companion.isValue
import de.lambda9.ready2race.backend.validation.validators.Validator.Companion.notNull
import java.time.LocalDate
import java.time.LocalDateTime

/**
 * Anlegen einer Veranstaltung. Pflicht sind nur `name` und `challengeEvent` (bei Challenge zusätzlich
 * `challengeResultType`); alles andere hat Kotlin-Vorgaben, damit ein knapper Anlege-Dialog nicht an
 * Schaltern scheitert, die erst die Abschnitte der Veranstaltung einstellen (ADR-0119).
 */
data class CreateEventRequest(
    val name: String,
    val challengeEvent: Boolean,
    val description: String? = null,
    val location: String? = null,
    val registrationAvailableFrom: LocalDateTime? = null,
    val registrationAvailableTo: LocalDateTime? = null,
    val lateRegistrationAvailableTo: LocalDateTime? = null,
    val invoicePrefix: String? = null,
    val published: Boolean = false,
    val paymentDueBy: LocalDate? = null,
    val latePaymentDueBy: LocalDate? = null,
    val mixedTeamTerm: String? = null,
    val challengeResultType: MatchResultType? = null,
    val allowSelfSubmission: Boolean = false,
    val submissionNeedsVerification: Boolean = false,
    val allowParticipantSelfRegistration: Boolean = false,
    /** Zeigt Pausen/Programmpunkte aus dem Zeitplan auch auf Kiosk und Athleten-Anzeige. */
    val showBreaksOnPublicBoards: Boolean = false,
    /** Ab welchem Zustand ein Lauf als Ergebnis auf den öffentlichen Ansichten erscheint. */
    val publicResultsVisibility: PublicResultsVisibility = PublicResultsVisibility.FINISHED_ONLY,
    /**
     * Duerfen Meldende Personen anderer Vereine suchen und melden?
     *
     * Vorbelegung aus. Steht der Schalter an, findet die Meldemaske ueber eine Suche (ab zwei
     * Zeichen, gedeckelte Trefferzahl) auch Personen fremder Vereine, und die Vereinspruefung
     * beim Melden entfaellt. Die Stammdaten bleiben in jedem Fall beim Stammverein; siehe
     * Migration V202608142000.
     */
    val allowCrossClubRegistration: Boolean = false,
    /**
     * Die Apps der neuen Veranstaltung (ADR-0125); ohne Angabe nur das Regattabüro (Design 8). Das
     * Regattabüro ist immer dabei.
     */
    val apps: List<EventAppKey>? = null,
    /**
     * Als Testveranstaltung anlegen (ADR-0135): nie öffentlich, keine Rechnungen, keine Mails. Lässt sich
     * später nicht mehr ändern; zusammen mit `published` 422.
     */
    val test: Boolean = false,

    // chainProgressionMode, autoCreateFollowingRounds, executionAutoRefresh und
    // executionAutoRefreshSeconds fehlen bewusst: Sie leben erst im Einstellungen-Tab einer
    // bestehenden Veranstaltung (EventExecutionSettings), den es beim Anlegen noch nicht gibt.
    // Neue Events starten mit den Server-Defaults, siehe CreateEventRequest.toRecord.
) : Validatable {
    override fun validate(): ValidationResult =
        ValidationResult.allOf(
            this::name validate notBlank,
            this::description validate notBlank,
            this::location validate notBlank,
            this::invoicePrefix validate notBlank,
            this::mixedTeamTerm validate notBlank,
            if (test && published) ValidationResult.Invalid.Message { "A test event cannot be published" } else ValidationResult.Valid,
            ValidationResult.oneOf(
                ValidationResult.allOf(
                    this::challengeEvent validate isValue(true),
                    this::challengeResultType validate notNull
                ),
                ValidationResult.allOf(
                    this::challengeEvent validate isValue(false),
                    this::challengeResultType validate isNull
                )
            )
        )

    companion object {
        val example
            get() = CreateEventRequest(
                name = "Name",
                description = "Description",
                location = "Town",
                registrationAvailableFrom = LocalDateTime.now(),
                registrationAvailableTo = LocalDateTime.now().plusDays(7),
                lateRegistrationAvailableTo = LocalDateTime.now().plusDays(21),
                invoicePrefix = "Invoice-Prefix",
                published = false,
                paymentDueBy = LocalDate.now().plusDays(14),
                latePaymentDueBy = LocalDate.now().minusDays(28),
                mixedTeamTerm = "Renngemeinschaft",
                challengeEvent = true,
                challengeResultType = MatchResultType.DISTANCE,
                allowSelfSubmission = false,
                submissionNeedsVerification = false,
                allowParticipantSelfRegistration = false,
                showBreaksOnPublicBoards = false,
                publicResultsVisibility = PublicResultsVisibility.FINISHED_ONLY,
                allowCrossClubRegistration = false,
            )
    }
}