package de.lambda9.ready2race.backend.app.event.boundary

import java.time.LocalDate
import java.time.temporal.ChronoUnit

object EventCopyLogic {

    /**
     * Um wie viele Tage die Termine der Kopie wandern: der Abstand vom bisherigen zum neuen ersten
     * Veranstaltungstag. Ohne einen der beiden bleibt alles stehen.
     */
    fun offsetDays(sourceFirstDay: LocalDate?, newFirstDay: LocalDate?): Long =
        if (sourceFirstDay == null || newFirstDay == null) 0 else ChronoUnit.DAYS.between(sourceFirstDay, newFirstDay)
}
