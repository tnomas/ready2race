package de.lambda9.ready2race.backend.app.material.entity

import java.util.UUID

/**
 * Eine Materialart des einen Plattform-Katalogs. [owner] sagt, wer sie angelegt hat; [editable], ob das
 * anfragende Konto sie ändern darf (wer sie angelegt hat, solange niemand sonst sie nutzt, sonst nur
 * der Betreiber).
 */
data class MaterialTypeDto(
    val id: UUID,
    val name: String,
    val category: MaterialCategory,
    val description: String?,
    val owner: MaterialTypeOwner,
    val ownerName: String?,
    val editable: Boolean,
)

/** Wer eine Materialart angelegt hat: der Betreiber (Plattform), ein Anbieter oder ein Ausrichter. */
enum class MaterialTypeOwner { PLATFORM, PROVIDER, ORGANIZER }

/**
 * Als wer ein Konto im Katalog der Materialarten handelt: der Betreiber (UPDATE MATERIAL plattformweit),
 * ein Anbieter (UPDATE MATERIAL am eigenen Anbieter) oder ein Ausrichter (UPDATE EVENT an einer seiner
 * Veranstaltungen bzw. UPDATE TEMPLATE beim Ausrichter). [None]: liest nur.
 */
sealed interface MaterialTypeActor {
    data object Operator : MaterialTypeActor
    data class Provider(val id: UUID) : MaterialTypeActor
    data class Organizer(val id: UUID) : MaterialTypeActor
    data object None : MaterialTypeActor
}
