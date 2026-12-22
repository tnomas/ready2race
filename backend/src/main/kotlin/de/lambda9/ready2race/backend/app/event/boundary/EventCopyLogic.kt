package de.lambda9.ready2race.backend.app.event.boundary

import de.lambda9.ready2race.backend.app.event.entity.EventCopyDates
import de.lambda9.ready2race.backend.app.event.entity.EventCopyPart
import de.lambda9.ready2race.backend.app.event.entity.EventError
import java.time.LocalDate
import java.time.temporal.ChronoUnit

object EventCopyLogic {

    /**
     * Um wie viele Tage die Termine der Kopie wandern: der Abstand vom bisherigen zum neuen ersten
     * Veranstaltungstag. Ohne einen der beiden bleibt alles stehen.
     */
    fun offsetDays(sourceFirstDay: LocalDate?, newFirstDay: LocalDate?): Long =
        if (sourceFirstDay == null || newFirstDay == null) 0 else ChronoUnit.DAYS.between(sourceFirstDay, newFirstDay)

    /**
     * Ob sich die gewählten Teile zusammen kopieren lassen (ADR-0141); `null` heißt ja.
     *
     * Ein Teil braucht die Teile, auf deren Zeilen seine zeigen ([EventCopyPart.requires]); Meldungen
     * brauchen die Wettkämpfe. Ohne Termine ([EventCopyDates.NONE]) entfällt, was aus Terminen besteht.
     */
    fun check(parts: Set<EventCopyPart>, dates: EventCopyDates, withRegistrations: Boolean): EventError? = when {
        parts.any { !parts.containsAll(it.requires) } -> EventError.CopyPartDependency
        withRegistrations && EventCopyPart.COMPETITIONS !in parts -> EventError.CopyPartDependency
        dates == EventCopyDates.NONE && parts.any { it.needsDates } -> EventError.CopyPartNeedsDates
        else -> null
    }
}
