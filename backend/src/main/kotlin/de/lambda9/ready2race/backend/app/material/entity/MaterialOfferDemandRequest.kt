package de.lambda9.ready2race.backend.app.material.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.IntValidators.min
import java.util.UUID

/** Bedarf des Ausrichters an einen Anbieter: welche Materialart, wie viele, und ein Satz dazu. */
class MaterialOfferDemandRequest(
    val materialType: UUID,
    val count: Int,
    val note: String?,
) : Validatable {
    override fun validate(): ValidationResult = ValidationResult.allOf(
        this::count validate min(1),
    )

    companion object {
        /** Vorgabe der Wechselzeit eines Bedarfs, wie die der Tabelle `material_offer`. */
        const val DEFAULT_CHANGEOVER_MINUTES = 30

        val example get() = MaterialOfferDemandRequest(
            materialType = UUID.randomUUID(),
            count = 8,
            note = "Für die Vierer am Samstag",
        )
    }
}
