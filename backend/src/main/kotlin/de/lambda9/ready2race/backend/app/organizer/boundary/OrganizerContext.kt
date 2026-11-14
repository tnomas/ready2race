package de.lambda9.ready2race.backend.app.organizer.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.tailwind.core.KIO
import java.util.UUID

/**
 * Die eine Stelle, die den Ausrichter einer Anfrage liefert (ADR-0113).
 *
 * Jeder Schreibweg, der einen Katalogeintrag, eine Vorlage, einen Standard des Ausrichters, eine
 * eigene Rolle oder eine Veranstaltung anlegt, holt den Ausrichter hier. Was an einer
 * Veranstaltung hängt (Rechnungen, Zähler), leitet ihn aus der Veranstaltung ab, nicht von hier.
 *
 * Stufe B1: Es gibt genau einen Ausrichter, also liefert die Funktion ihn. Ab B2 kommt er aus dem
 * geprüften Kontext der Anfrage (Mitgliedschaft des Kontos bzw. Ausrichter der Veranstaltung); die
 * Aufrufer bleiben dann unverändert.
 */
object OrganizerContext {

    fun ofRequest(): App<Nothing, UUID> = KIO.ok(FIRST_ORGANIZER)
}
