package de.lambda9.ready2race.backend.app.material.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.IntValidators.notNegative
import java.math.BigDecimal
import java.util.UUID

class MaterialOfferRequest(
    val materialType: UUID,
    val priceText: String?,
    val plannedCount: Int,
    val changeoverMinutes: Int,
    /**
     * Betrag je Stück und Tag als Zahl - nur für den Abrechnungs-Export (ADR-0142). Die Preisangabe
     * für die Vereine bleibt [priceText]; ohne Betrag rechnet der Export keine Summe.
     */
    val pricePerDay: BigDecimal? = null,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::plannedCount validate notNegative,
        this::changeoverMinutes validate notNegative,
        MaterialBilling.validAmount("pricePerDay", pricePerDay),
    )

    companion object {
        val example get() = MaterialOfferRequest(
            materialType = UUID.randomUUID(),
            priceText = "45 €",
            plannedCount = 5,
            changeoverMinutes = 30,
            pricePerDay = BigDecimal("45.00"),
        )
    }
}
