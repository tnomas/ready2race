package de.lambda9.ready2race.backend.app

import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import java.util.UUID

/**
 * Der Kontext einer laufenden Anfrage bzw. eines Auftrags (ADR-0115). `authenticate…` setzt ihn,
 * sobald ein Recht in diesem Kontext geprüft ist; `OrganizerContext.ofRequest()` liest daraus den
 * Ausrichter. Veränderlich, weil die Prüfung erst innerhalb der Anfrage läuft, die Umgebung aber
 * schon vorher entsteht.
 */
class RequestScope(
    @Volatile var context: RequestContext? = null,
    /** Ausrichter, dessen Mitgliedschaft geprüft ist (oder den ein Auftrag mitbringt). */
    @Volatile var organizer: UUID? = null,
) {
    companion object {
        /** Für Hintergrundjobs: der beim Anstoßen festgehaltene Zielausrichter. */
        fun forOrganizer(organizer: UUID) = RequestScope(RequestContext.Organizer(organizer), organizer)
    }
}

/** Dieselbe Umgebung, aber mit eigenem Anfrage-Kontext. */
fun JEnv.withRequestScope(scope: RequestScope): JEnv = copy(env = env.copy(request = scope))
