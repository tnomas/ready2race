package de.lambda9.ready2race.backend.app.timing.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.StringValidators.notBlank
import de.lambda9.ready2race.backend.validation.validators.Validator
import java.util.UUID
import kotlin.math.abs

/**
 * „Start nachtragen“ (Befund N-9 vom 21.12.2026): Der Start eines Laufs wurde nicht gemessen, die
 * Zielzeiten stehen ohne Startzeit da. Der Leitstand trägt die Startzeit als Uhrzeit nach; daraus
 * entsteht je Boot eine Startmarke mit der Herkunft `MANUAL`.
 *
 * [teams] `null` heißt: alle Boote des Laufs, die noch keinen Start haben (Massenstart, der
 * Normalfall). Mit Liste gilt die Zeit nur für diese Boote (Einzelstart). [station] `null` nimmt
 * den ersten START-Posten der Veranstaltung.
 */
data class ManualStartRequest(
    val timestampMillis: Long,
    val station: UUID? = null,
    val teams: List<UUID>? = null,
    val reason: String? = null,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::timestampMillis validate withinClockSkew,
        this::reason validate notBlank,
    )

    // Dieselbe Grenze wie bei der Erfassung (CreateTimeMarkRequest): Ein Start von vorgestern ist
    // ein Tippfehler im Datum, kein Nachtrag.
    private val withinClockSkew: Validator<Long?>
        get() = Validator { value ->
            if (value != null && abs(value - System.currentTimeMillis()) > CreateTimeMarkRequest.MAX_CLOCK_SKEW_MILLIS) {
                ValidationResult.Invalid.Message {
                    "is more than ${CreateTimeMarkRequest.MAX_CLOCK_SKEW_MILLIS} ms away from the server clock"
                }
            } else {
                ValidationResult.Valid
            }
        }

    companion object {
        val example
            get() = ManualStartRequest(
                timestampMillis = 1755430000000,
                station = UUID.randomUUID(),
                teams = listOf(UUID.randomUUID()),
                reason = "Startsequenz nicht ausgelöst",
            )
    }
}
