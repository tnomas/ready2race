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
 * Er kommt aus dem geprüften Kontext: `authenticate…` trägt ihn ein, sobald ein Recht im Kontext der
 * Anfrage (Veranstaltung → ihr Ausrichter, Kopfzeile `X-Organizer`, eindeutige Zuweisungen, einziger
 * Ausrichter der Installation; ADR-0123) bestanden ist; Hintergrundjobs bringen ihn über
 * `RequestScope.forOrganizer` mit.
 *
 * Ohne geprüften Kontext (öffentliche Routen, Jobs ohne Auftrag, Tests) gilt die Regel der
 * Ein-Ausrichter-Installation: der Ausrichter, wenn es genau einen gibt. Gibt es mehrere, ist
 * [ofRequest] ohne Kontext ein Programmfehler - Routen, die einen Ausrichter brauchen, lehnt die
 * Prüfung vorher mit 400 ab (`AuthError.OrganizerRequired`).
 */
object OrganizerContext {

    fun ofRequest(): App<Nothing, UUID> = KIO.comprehension {
        val organizer = !ofRequestOrNull()
        if (organizer != null) {
            KIO.ok(organizer)
        } else {
            KIO.fail(IllegalStateException("Kein Ausrichter im Kontext der Anfrage")).orDie()
        }
    }

    /** Wie [ofRequest], aber `null`, wenn kein Ausrichter bestimmbar ist (öffentliche Sicht, Rückfall). */
    fun ofRequestOrNull(): App<Nothing, UUID?> = KIO.comprehension {
        val fixed: UUID? = !KIO.access<JEnv, UUID?> { it.env.request?.organizer }
        if (fixed != null) KIO.ok(fixed) else RequestContextResolver.singleOrganizer().orDie()
    }

    /**
     * Ausrichter einer öffentlichen Liste (B4a): der geprüfte, sonst der erbetene ([requested], Kopfzeile
     * `X-Organizer`), sonst der einzige der Installation; `null` heißt alle Ausrichter.
     */
    fun forPublicList(requested: UUID?): App<Nothing, UUID?> = KIO.comprehension {
        val fixed: UUID? = !KIO.access<JEnv, UUID?> { it.env.request?.organizer }
        when {
            fixed != null -> KIO.ok(fixed)
            requested != null -> KIO.ok(requested)
            else -> RequestContextResolver.singleOrganizer().orDie()
        }
    }

    /** Der geprüfte Kontext der Anfrage, falls eine Prüfung ihn schon festgestellt hat. */
    fun requestContext(): App<Nothing, RequestContext?> = KIO.access<JEnv, RequestContext?> { it.env.request?.context }
}
