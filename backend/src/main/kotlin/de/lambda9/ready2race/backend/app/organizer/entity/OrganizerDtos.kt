package de.lambda9.ready2race.backend.app.organizer.entity

import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.globalConfigurations.entity.ThemeConfigDto
import de.lambda9.ready2race.backend.calls.responses.ApiError
import de.lambda9.ready2race.backend.calls.responses.ErrorCode
import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.emailPattern
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.StringValidators.maxLength
import de.lambda9.ready2race.backend.validation.validators.StringValidators.notBlank
import de.lambda9.ready2race.backend.validation.validators.StringValidators.pattern
import io.ktor.http.HttpStatusCode
import java.time.LocalDate
import java.util.UUID

/** Stammdaten eines Ausrichters für die Verwaltung (ADR-0126). `null` heißt jeweils „wie die Installation“. */
data class OrganizerDto(
    val id: UUID,
    val name: String,
    val shortName: String,
    val mailSenderName: String?,
    val mailReplyTo: String?,
    /** Eigenes Erscheinungsbild; `null` erbt das der Installation. */
    val theme: ThemeConfigDto?,
)

/** Kurzadresse: klein, Ziffern und Bindestriche, nicht am Rand (gleiche Regel wie der Check der Tabelle). */
val organizerShortNamePattern = Regex("^[a-z0-9]([a-z0-9-]*[a-z0-9])?$")

private val noControlCharacters = Regex("^\\P{Cntrl}*$")
private val blankOrEmail = Regex("^\\s*$|${emailPattern.pattern}")

data class OrganizerRequest(
    val name: String,
    val shortName: String,
    val mailSenderName: String?,
    val mailReplyTo: String?,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::name validate notBlank,
        this::name validate maxLength(200),
        this::shortName validate pattern(organizerShortNamePattern),
        this::shortName validate maxLength(60),
        this::mailSenderName validate maxLength(200),
        // Der Name steht in der From-Kopfzeile jeder Mail des Ausrichters: keine Zeilenumbrüche oder
        // anderen Steuerzeichen (sonst scheitert jeder Versand bzw. eine Kopfzeile ließe sich anhängen).
        this::mailSenderName validate pattern(noControlCharacters),
        this::mailReplyTo validate maxLength(200),
        // Leer heißt wie beim Namen „wie die Installation“ (der Dienst speichert dann null).
        this::mailReplyTo validate pattern(blankOrEmail),
    )

    companion object {
        val example
            get() = OrganizerRequest(
                name = "Ruderclub Beispiel e. V.",
                shortName = "rc-beispiel",
                mailSenderName = "Regattabüro RC Beispiel",
                mailReplyTo = "regatta@rc-beispiel.de",
            )
    }
}

/** Was eine öffentliche Seite über einen Ausrichter braucht – keine Absenderdaten. */
data class OrganizerPublicDto(
    val id: UUID,
    val name: String,
    val shortName: String,
    val hasLogo: Boolean,
    val contact: OrganizerPublicContactDto?,
    val theme: ThemeConfigDto?,
    val events: List<OrganizerPublicEventDto>,
)

data class OrganizerPublicContactDto(
    val name: String,
    val addressStreet: String,
    val addressZip: String,
    val addressCity: String,
    val email: String,
)

data class OrganizerPublicEventDto(
    val id: UUID,
    val name: String,
    val location: String?,
    val eventFrom: LocalDate?,
    val eventTo: LocalDate?,
)

/** Erscheinungsbild im Kontext einer Veranstaltung: ihr Ausrichter und sein Theme (`null` = Installation). */
data class OrganizerThemeDto(
    val organizerId: UUID,
    val theme: ThemeConfigDto?,
)

sealed interface OrganizerError : ServiceError {
    data object NotFound : OrganizerError
    data object ShortNameTaken : OrganizerError
    data object AssetNotFound : OrganizerError

    override fun respond(): ApiError = when (this) {
        NotFound -> ApiError(status = HttpStatusCode.NotFound, message = "Organizer not found")
        ShortNameTaken -> ApiError(
            status = HttpStatusCode.Conflict,
            message = "Short name is already taken",
            errorCode = ErrorCode.ORGANIZER_SHORT_NAME_TAKEN,
        )

        AssetNotFound -> ApiError(status = HttpStatusCode.NotFound, message = "Asset not found")
    }
}

enum class OrganizerAssetKind { LOGO, FONT }
