package de.lambda9.ready2race.backend.app.material.entity

import de.lambda9.ready2race.backend.validation.ValidationResult
import java.math.BigDecimal
import java.math.RoundingMode
import java.util.UUID

/**
 * Die Abrechnung der Materialvermietung als Export (ADR-0142, Stufe 4). Das System stellt keine Rechnung:
 * Es legt dem Anbieter und dem Ausrichter eine Liste hin, mit der sie selbst abrechnen. Eine Zeile je
 * bestätigter Anfrage, je Verein eine Summenzeile, am Ende die Gesamtsumme.
 *
 * Gerechnet wird nur, wo das Angebot einen Betrag je Tag trägt und die Veranstaltung Tage hat:
 * Betrag × Anzahl × Veranstaltungstage. Die Preisangabe für die Vereine (`priceText`) ist freier Text
 * („45 € pro Tag, Wochenende 80 €“) und wird nie gedeutet - sie steht nur daneben.
 */
object MaterialBilling {

    enum class Kind { REQUEST, CLUB_TOTAL, TOTAL }

    data class Line(
        val kind: Kind,
        val club: String,
        val team: String?,
        val teamNumber: Int?,
        val competition: String?,
        val materialType: String?,
        val count: Int?,
        val items: String?,
        val priceText: String?,
        val pricePerDay: BigDecimal?,
        val days: Int?,
        val total: BigDecimal?,
        /** Bei Summenzeilen: wie viele Zeilen darüber ohne Betrag blieben. */
        val withoutAmount: Int = 0,
    )

    /** Ein Betrag ist nie negativ und trägt höchstens zwei Nachkommastellen. */
    fun validAmount(field: String, amount: BigDecimal?): ValidationResult = when {
        amount == null -> ValidationResult.Valid
        amount.signum() < 0 ->
            ValidationResult.Invalid.Field(field, ValidationResult.Invalid.Message { "must not be negative" })
        amount.stripTrailingZeros().scale() > 2 ->
            ValidationResult.Invalid.Field(field, ValidationResult.Invalid.Message { "must not have more than two decimal places" })
        amount >= BigDecimal("100000000") ->
            ValidationResult.Invalid.Field(field, ValidationResult.Invalid.Message { "is too large" })
        else -> ValidationResult.Valid
    }

    /** Summe einer Anfrage, wenn sie rechenbar ist. */
    fun totalOf(pricePerDay: BigDecimal?, count: Int, days: Int): BigDecimal? =
        if (pricePerDay == null || days <= 0) null
        else pricePerDay.multiply(BigDecimal(count)).multiply(BigDecimal(days)).setScale(2, RoundingMode.HALF_UP)

    /**
     * Die Zeilen des Exports: bestätigte Anfragen nach Verein, Wettkampf und Meldungsnummer; nach jedem
     * Verein seine Summe, am Ende die Gesamtsumme. Eine Summe über Zeilen ohne Betrag nennt, wie viele fehlen.
     */
    fun lines(
        requests: List<MaterialOverviewRequestDto>,
        offers: Map<UUID, MaterialOfferDto>,
        itemLabels: Map<UUID, String>,
        days: Int,
    ): List<Line> {
        val confirmed = requests
            .filter { it.status == MaterialRequestStatus.CONFIRMED }
            .sortedWith(
                compareBy<MaterialOverviewRequestDto> { it.clubName.lowercase() }
                    .thenBy { it.competitionIdentifier }
                    .thenBy { it.teamNumber ?: Int.MAX_VALUE }
                    .thenBy { it.materialTypeName }
            )
        val rows = confirmed.map { request ->
            val offer = offers[request.materialOffer]
            Line(
                kind = Kind.REQUEST,
                club = request.clubName,
                team = request.teamName,
                teamNumber = request.teamNumber,
                competition = listOf(request.competitionIdentifier, request.competitionName).filter { it.isNotBlank() }.joinToString(" "),
                materialType = request.materialTypeName,
                count = request.count,
                // Abgerechnet wird das Stück der Grundzuteilung; ein Ersatz je Lauf ändert die Miete nicht.
                items = request.assignments.filter { it.competitionMatch == null }
                    .mapNotNull { itemLabels[it.materialItem] }.sorted().joinToString(", ").ifEmpty { null },
                priceText = offer?.priceText,
                pricePerDay = offer?.pricePerDay,
                days = days,
                total = totalOf(offer?.pricePerDay, request.count, days),
            )
        }
        fun sum(kind: Kind, club: String, of: List<Line>) = Line(
            kind = kind, club = club, team = null, teamNumber = null, competition = null, materialType = null,
            count = of.sumOf { it.count ?: 0 }, items = null, priceText = null, pricePerDay = null, days = null,
            total = of.mapNotNull { it.total }.takeIf { it.isNotEmpty() }?.fold(BigDecimal.ZERO, BigDecimal::add),
            withoutAmount = of.count { it.total == null },
        )
        // Nach Vereinskennung gruppieren, nicht nach Name: zwei Vereine können gleich heißen.
        val byClub = confirmed.zip(rows).groupBy({ it.first.clubId }, { it.second })
        val result = byClub.values.flatMap { clubRows -> clubRows + sum(Kind.CLUB_TOTAL, clubRows.first().club, clubRows) }
        return if (rows.isEmpty()) result else result + sum(Kind.TOTAL, "", rows)
    }
}
