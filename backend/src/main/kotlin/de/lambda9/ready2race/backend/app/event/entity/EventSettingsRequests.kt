package de.lambda9.ready2race.backend.app.event.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.StringValidators.notBlank
import java.time.LocalDate
import java.time.LocalDateTime

/*
 * Abschnitte der Veranstaltung (ADR-0119): Jeder Abschnitt schreibt nur seine Spalten und verlangt das
 * Recht seines Bereichs. Teil-Update: Ein fehlendes oder `null`-Feld bleibt unverändert; geleert wird
 * ein nullbares Feld nur ausdrücklich über `clear`. Ein Feld in `clear` und zugleich gesetzt ist ein
 * Widerspruch (400).
 */

/** Ein Feld, das gesetzt und zugleich in `clear` steht. */
private fun <F : Enum<F>> clearConflicts(clear: List<F>?, set: Map<F, Any?>): ValidationResult =
    ValidationResult.allOf(
        *(clear.orEmpty().distinct().filter { set[it] != null }.map { field ->
            ValidationResult.Invalid.Field(
                "clear",
                ValidationResult.Invalid.Message { "${field.name} is set and cleared at the same time" },
            )
        }.toTypedArray())
    )

/** Einrichten (UPDATE EVENT): Stammdaten und Veröffentlichung. */
data class EventSetupRequest(
    val name: String? = null,
    val description: String? = null,
    val location: String? = null,
    val published: Boolean? = null,
    /** Nur bei Challenge-Veranstaltungen; sonst 400. Leeren lässt es sich nicht. */
    val challengeResultType: MatchResultType? = null,
    /**
     * Die aktivierten Apps als vollständige Liste (ADR-0125); `null` = unverändert. Das Regattabüro ist
     * immer dabei, auch wenn es fehlt.
     */
    val apps: List<EventAppKey>? = null,
    val clear: List<Clearable>? = null,
) : Validatable {
    enum class Clearable { description, location }

    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::name validate notBlank,
        this::description validate notBlank,
        this::location validate notBlank,
        clearConflicts(clear, mapOf(Clearable.description to description, Clearable.location to location)),
    )

    companion object {
        val example get() = EventSetupRequest(name = "Regatta", location = "Flensburg", published = true, clear = listOf(Clearable.description))
    }
}

/** Planung (UPDATE COMPETITION). */
data class EventPlanningSettingsRequest(
    val mixedTeamTerm: String? = null,
    val clear: List<Clearable>? = null,
) : Validatable {
    enum class Clearable { mixedTeamTerm }

    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::mixedTeamTerm validate notBlank,
        clearConflicts(clear, mapOf(Clearable.mixedTeamTerm to mixedTeamTerm)),
    )

    companion object {
        val example get() = EventPlanningSettingsRequest(mixedTeamTerm = "Renngemeinschaft")
    }
}

/** Meldungen (UPDATE REGISTRATION), mit der Meldungsnummern-Regel. */
data class EventRegistrationSettingsRequest(
    val registrationAvailableFrom: LocalDateTime? = null,
    val registrationAvailableTo: LocalDateTime? = null,
    val lateRegistrationAvailableTo: LocalDateTime? = null,
    val allowParticipantSelfRegistration: Boolean? = null,
    val allowCrossClubRegistration: Boolean? = null,
    val allowSelfSubmission: Boolean? = null,
    val submissionNeedsVerification: Boolean? = null,
    /**
     * Meldungsnummern-Regel: Die nächste Rundenanlage übernimmt die Meldungsnummer als Startnummer
     * (ADR-0111). Bestehende Läufe tragen ihren Stempel und bleiben unverändert.
     */
    val teamNumbersAsStartNumbers: Boolean? = null,
    val clear: List<Clearable>? = null,
) : Validatable {
    enum class Clearable { registrationAvailableFrom, registrationAvailableTo, lateRegistrationAvailableTo }

    override fun validate(): ValidationResult = clearConflicts(
        clear,
        mapOf(
            Clearable.registrationAvailableFrom to registrationAvailableFrom,
            Clearable.registrationAvailableTo to registrationAvailableTo,
            Clearable.lateRegistrationAvailableTo to lateRegistrationAvailableTo,
        ),
    )

    companion object {
        val example
            get() = EventRegistrationSettingsRequest(
                registrationAvailableFrom = LocalDateTime.now(),
                registrationAvailableTo = LocalDateTime.now().plusDays(7),
                teamNumbersAsStartNumbers = false,
                clear = listOf(Clearable.lateRegistrationAvailableTo),
            )
    }
}

/** Renntag (UPDATE EXECUTION). */
data class EventRaceDaySettingsRequest(
    val chainProgressionMode: ChainProgressionMode? = null,
    val autoCreateFollowingRounds: Boolean? = null,
    val executionAutoRefresh: Boolean? = null,
    val executionAutoRefreshSeconds: Int? = null,
) : Validatable {
    override fun validate(): ValidationResult =
        executionAutoRefreshSeconds?.let { ExecutionAutoRefresh.validateSeconds(it) } ?: ValidationResult.Valid

    companion object {
        val example get() = EventRaceDaySettingsRequest(chainProgressionMode = ChainProgressionMode.DEAKTIVIERT, executionAutoRefresh = true)
    }
}

/** Ergebnisse (UPDATE RESULT). */
data class EventResultsSettingsRequest(
    val publicResultsVisibility: PublicResultsVisibility? = null,
    /** Ergebnisse erst nach „Ergebnis freigeben“ öffentlich (ADR-0122); Vorgabe aus. */
    val resultsRequireRelease: Boolean? = null,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.Valid

    companion object {
        val example get() = EventResultsSettingsRequest(publicResultsVisibility = PublicResultsVisibility.FINISHED_ONLY)
    }
}

/** Kasse (UPDATE INVOICE). */
data class EventCashSettingsRequest(
    val invoicePrefix: String? = null,
    val paymentDueBy: LocalDate? = null,
    val latePaymentDueBy: LocalDate? = null,
    val clear: List<Clearable>? = null,
) : Validatable {
    enum class Clearable { invoicePrefix, paymentDueBy, latePaymentDueBy }

    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::invoicePrefix validate notBlank,
        clearConflicts(
            clear,
            mapOf(
                Clearable.invoicePrefix to invoicePrefix,
                Clearable.paymentDueBy to paymentDueBy,
                Clearable.latePaymentDueBy to latePaymentDueBy,
            ),
        ),
    )

    companion object {
        val example get() = EventCashSettingsRequest(invoicePrefix = "CRF26", paymentDueBy = LocalDate.now().plusDays(14))
    }
}

/** Anzeigen (UPDATE BOARD). */
data class EventDisplaysSettingsRequest(
    val showBreaksOnPublicBoards: Boolean? = null,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.Valid

    companion object {
        val example get() = EventDisplaysSettingsRequest(showBreaksOnPublicBoards = true)
    }
}
