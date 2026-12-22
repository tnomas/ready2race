package de.lambda9.ready2race.backend.app.event.entity

import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validate
import de.lambda9.ready2race.backend.validation.validators.StringValidators.notBlank
import java.time.LocalDate

/**
 * Veranstaltung duplizieren (ADR-0135): Die Kopie übernimmt den Aufbau der Quelle und ist unveröffentlicht.
 *
 * [firstDay] verschiebt alle Termine um den Abstand zum bisherigen ersten Veranstaltungstag; ohne Angabe
 * (oder wenn die Quelle keine Tage hat) bleiben sie stehen. [withRegistrations] gibt es nur zusammen mit
 * [test]: Meldungen reisen nie in eine echte Veranstaltung.
 *
 * [parts] wählt, welche Teile des Aufbaus mitkommen (ADR-0141); ohne Angabe gilt
 * [EventCopyPart.DEFAULT], also alles wie vor der Auswahl. [dates] entscheidet, ob die Termine wandern
 * oder die Kopie ohne Termine entsteht. Welche Kombinationen gehen, prüft
 * [de.lambda9.ready2race.backend.app.event.boundary.EventCopyLogic.check].
 */
data class DuplicateEventRequest(
    val name: String,
    val firstDay: LocalDate? = null,
    val test: Boolean = false,
    val withRegistrations: Boolean = false,
    val parts: List<EventCopyPart>? = null,
    val dates: EventCopyDates? = null,
) : Validatable {
    override fun validate(): ValidationResult = this::name validate notBlank

    companion object {
        val example
            get() = DuplicateEventRequest(
                name = "Regatta 2027",
                firstDay = LocalDate.now().plusYears(1),
                test = false,
                withRegistrations = false,
                parts = listOf(EventCopyPart.DAYS, EventCopyPart.COMPETITIONS, EventCopyPart.SCHEDULE),
                dates = EventCopyDates.SHIFT,
            )
    }
}
