package de.lambda9.ready2race.backend.app.organizer.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.boundary.RequestContextResolver
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.orDie
import java.util.UUID

/**
 * Die eine Stelle, die den Ausrichter einer Anfrage liefert (ADR-0113, ADR-0115).
 *
 * Jeder Schreibweg, der einen Katalogeintrag, eine Vorlage, einen Standard des Ausrichters, eine
 * eigene Rolle oder eine Veranstaltung anlegt, holt den Ausrichter hier. Was an einer
 * Veranstaltung hängt (Rechnungen, Zähler), leitet ihn aus der Veranstaltung ab, nicht von hier.
 *
 * Ab B2 kommt er aus dem geprüften Kontext: `authenticate…` trägt ihn ein, sobald ein Recht im
 * Kontext der Anfrage (Veranstaltung → ihr Ausrichter, Kopfzeile `X-Organizer`, Übergangs-Rückfall)
 * bestanden ist; Hintergrundjobs bringen ihn über `RequestScope.forOrganizer` mit.
 *
 * ÜBERGANG bis B4: Ohne geprüften Kontext (Tests, Dienste außerhalb einer Anfrage) gilt der Ausrichter,
 * wenn es genau einen gibt. Gibt es mehrere, ist ein Aufruf ohne Kontext ein Programmfehler.
 */
object OrganizerContext {

    fun ofRequest(): App<Nothing, UUID> = KIO.comprehension {
        val fixed: UUID? = !KIO.access<JEnv, UUID?> { it.env.request?.organizer }
        if (fixed != null) {
            KIO.ok(fixed)
        } else {
            val single = !RequestContextResolver.singleOrganizer().orDie()
            if (single != null) {
                KIO.ok(single)
            } else {
                KIO.fail(IllegalStateException("Kein Ausrichter im Kontext der Anfrage")).orDie()
            }
        }
    }

    /** Der geprüfte Kontext der Anfrage, falls eine Prüfung ihn schon festgestellt hat. */
    fun requestContext(): App<Nothing, RequestContext?> = KIO.access<JEnv, RequestContext?> { it.env.request?.context }
}
