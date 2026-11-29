package de.lambda9.ready2race.backend.app.qrCodeApp.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.StringValidators.notBlank
import de.lambda9.ready2race.backend.validation.validators.StringValidators.pattern
import java.util.*

/**
 * Ein Band-Code ist eine Kennung (UUID) – dieselbe Regel wie in der Helfer-App, die aus jedem
 * gescannten Text nur die Kennung liest (`parseBandCode`). Freier Text ließe sich speichern, aber nie
 * scannen (Befund D-7).
 */
private val BAND_CODE = Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")

sealed class QrCodeUpdateDto() : Validatable {
    data class QrCodeAppuserUpdate(
        val id: UUID,
        val qrCodeId: String,
        val eventId: UUID,
    ) : QrCodeUpdateDto() {
        override fun validate(): ValidationResult = ValidationResult.allOf(
            this::qrCodeId validate notBlank,
            this::qrCodeId validate pattern(BAND_CODE),
        )

        companion object {
            val example
                get() = QrCodeAppuserUpdate(
                    id = UUID.randomUUID(),
                    qrCodeId = UUID.randomUUID().toString(),
                    eventId = UUID.randomUUID(),
                )
        }
    }

    data class QrCodeParticipantUpdate(
        val id: UUID,
        val qrCodeId: String,
        val eventId: UUID,
    ) : QrCodeUpdateDto() {
        override fun validate(): ValidationResult = ValidationResult.allOf(
            this::qrCodeId validate notBlank,
            this::qrCodeId validate pattern(BAND_CODE),
        )

        companion object {
            val example
                get() = QrCodeParticipantUpdate(
                    id = UUID.randomUUID(),
                    qrCodeId = UUID.randomUUID().toString(),
                    eventId = UUID.randomUUID(),
                )
        }
    }
}
