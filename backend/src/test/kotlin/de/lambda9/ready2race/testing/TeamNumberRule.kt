package de.lambda9.ready2race.testing

import de.lambda9.ready2race.backend.app.event.boundary.EventSettingsService
import de.lambda9.ready2race.backend.app.event.entity.EventRegistrationSettingsRequest
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import java.util.UUID

/**
 * Stellt die Meldungsnummern-Regel der Veranstaltung (⚙ Meldungen, ADR-0119) über den Abschnitt
 * Meldungen. Die Fixierung folgt ihr und schreibt sie nicht mehr.
 */
fun teamNumberRule(eventId: UUID, on: Boolean) =
    EventSettingsService.updateRegistration(eventId, SYSTEM_USER, EventRegistrationSettingsRequest(teamNumbersAsStartNumbers = on))
