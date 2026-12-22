package de.lambda9.ready2race.backend.app.material.entity

import java.math.BigDecimal
import java.time.LocalDateTime
import java.util.UUID

data class MaterialOfferDto(
    val id: UUID,
    val event: UUID,
    val materialProvider: UUID,
    val materialType: UUID,
    val materialTypeName: String,
    val category: MaterialCategory,
    val priceText: String?,
    /** Betrag je Stück und Tag als Zahl, für den Abrechnungs-Export; `null` = ohne Betrag. */
    val pricePerDay: BigDecimal?,
    val plannedCount: Int,
    val changeoverMinutes: Int,
    /** `PROPOSED` (Bedarf, wartet auf Zusage), `ACTIVE` (Vereine können anfragen) oder `DECLINED`. */
    val status: MaterialOfferStatus,
    val origin: MaterialOfferOrigin,
    /** Was der Ausrichter gewünscht hat; `null` bei einem eigenen Angebot des Anbieters. */
    val requestedCount: Int?,
    val organizerNote: String?,
    val providerNote: String?,
    val decidedAt: LocalDateTime?,
)
