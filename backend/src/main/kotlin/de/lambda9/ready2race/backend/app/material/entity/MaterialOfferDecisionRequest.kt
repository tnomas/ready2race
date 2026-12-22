package de.lambda9.ready2race.backend.app.material.entity

import java.math.BigDecimal
import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.IntValidators.notNegative

/**
 * Antwort des Anbieters auf einen Bedarf. Mit `accept` wird das Angebot aktiv; Anzahl, Preis und
 * Wechselzeit darf der Anbieter dabei anders festlegen als gewünscht (fehlend = wie gewünscht bzw.
 * die Vorgabe). Ohne `accept` bleibt der Bedarf abgelehnt mit der Notiz stehen.
 */
class MaterialOfferDecisionRequest(
    val accept: Boolean,
    val plannedCount: Int?,
    val priceText: String?,
    val changeoverMinutes: Int?,
    val note: String?,
    /** Betrag je Stück und Tag als Zahl, für den Abrechnungs-Export; fehlend = ohne Betrag. */
    val pricePerDay: BigDecimal? = null,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::plannedCount validate notNegative,
        this::changeoverMinutes validate notNegative,
        MaterialBilling.validAmount("pricePerDay", pricePerDay),
    )

    companion object {
        val example get() = MaterialOfferDecisionRequest(
            accept = true,
            plannedCount = 6,
            priceText = "55 € pro Tag",
            changeoverMinutes = 30,
            note = "Zwei Boote sind in der Werft.",
            pricePerDay = BigDecimal("55.00"),
        )
    }
}
