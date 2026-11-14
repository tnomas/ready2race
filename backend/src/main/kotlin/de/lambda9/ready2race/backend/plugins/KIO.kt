package de.lambda9.ready2race.backend.plugins

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.RequestScope
import de.lambda9.ready2race.backend.app.withRequestScope
import io.ktor.server.application.*
import io.ktor.util.*

private val kioEnvKey = AttributeKey<JEnv>("kioEnv")

private val callKioEnvKey = AttributeKey<JEnv>("callKioEnv")

/**
 * Je Anfrage eine eigene Kopie der Umgebung mit leerem [RequestScope]: Die Prüfung in
 * `authenticate…` trägt dort den Kontext ein, Dienste lesen ihn (OrganizerContext) - auch über den
 * Wechsel zwischen Comprehension und Transaktion (zwei Threads) hinweg.
 */
val ApplicationCall.kioEnv get(): JEnv =
    attributes.computeIfAbsent(callKioEnvKey) {
        application.attributes[kioEnvKey].withRequestScope(RequestScope())
    }

fun Application.configureKIO(env: JEnv) {
    attributes.put(kioEnvKey, env)
}
