package de.lambda9.ready2race.backend.app.auth.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.routing.*
import io.ktor.util.*
import java.util.UUID

/** Kopfzeile, mit der eine Anfrage ohne Veranstaltung ihren Ausrichter nennt (ADR-0115). */
const val ORGANIZER_HEADER = "X-Organizer"

/**
 * Löst den Kontext einer Anfrage einmal auf (Design 6.5): aus den Objekten in Pfad und Query
 * ([ContextParams]), sonst aus der Kopfzeile [ORGANIZER_HEADER], sonst aus dem Übergangs-Rückfall.
 *
 * Zeigen zwei Objekte einer Anfrage auf verschiedene Veranstaltungen bzw. Ausrichter (etwa ein
 * Wettkampf einer anderen Veranstaltung unter `/event/{eventId}`), lehnt sie die Prüfung ab
 * ([AuthError.ContextMismatch]) - bevor ein Dienst das Objekt anfasst.
 */
object RequestContextResolver {

    private val cacheKey = AttributeKey<RequestContext>("requestContext")

    fun resolve(call: ApplicationCall, user: AppUserWithPrivilegesRecord): App<AuthError, RequestContext> {
        call.attributes.getOrNull(cacheKey)?.let { return KIO.ok(it) }
        return resolve(contextParameters(call), call.request.path(), headerOrganizer(call), user).map {
            call.attributes.put(cacheKey, it)
            it
        }
    }

    /**
     * Dieselbe Auflösung ohne Ktor-Aufruf (Websocket-Handshake, Tests): [params] sind die
     * Kontext-Parameter (Name → Wert), [path] der Anfragepfad (für gleichnamige Parameter).
     */
    fun resolve(
        params: List<Pair<String, String>>,
        path: String,
        header: UUID?,
        user: AppUserWithPrivilegesRecord,
    ): App<AuthError, RequestContext> = KIO.comprehension {
        val explicit = !fromObjects(params, path, header)
        if (explicit != null) KIO.ok(explicit) else fromHeaderOrFallback(header, user)
    }

    /** Die Parameter einer Anfrage, die einen Kontext tragen können (Name → Wert). */
    fun contextParameters(call: ApplicationCall): List<Pair<String, String>> =
        call.parameters.entries()
            .filter { ContextParams.isKnown(it.key) }
            .flatMap { (k, v) -> v.map { k to it } }

    /** Gehören die Objekte dieser Parameter zusammen? Unabhängig von einer Sitzung. */
    fun checkConsistent(params: List<Pair<String, String>>, path: String): App<AuthError, Unit> =
        fromObjects(params, path, null).map { }

    /** Wem gehören die Objekte dieser Parameter? */
    fun ownersOf(params: List<Pair<String, String>>, path: String): App<Nothing, List<ContextParams.Owner>> =
        KIO.comprehension {
            KIO.ok(params.mapNotNull { (name, value) ->
                val param = ContextParams.lookup(name, path) ?: return@mapNotNull null
                !ContextParams.owner(param, value).orDie()
            })
        }

    private fun fromObjects(
        params: List<Pair<String, String>>,
        path: String,
        header: UUID?,
    ): App<AuthError, RequestContext?> = KIO.comprehension {
        val owners = params.mapNotNull { (name, value) ->
            val param = ContextParams.lookup(name, path) ?: return@mapNotNull null
            !ContextParams.owner(param, value).orDie()
        }

        val events = owners.filterIsInstance<ContextParams.Owner.OfEvent>().map { it.event }.toSet()
        val organizers = owners.filterIsInstance<ContextParams.Owner.OfOrganizer>().map { it.organizer }.toSet()
        !KIO.failOn(events.size > 1 || organizers.size > 1) { AuthError.ContextMismatch }

        val eventId = events.firstOrNull()
        val organizer = organizers.firstOrNull()
        if (eventId != null) {
            val event = !loadEvent(eventId).orDie()
            if (event == null) {
                // Die Veranstaltung gibt es nicht: nur plattformweite Rechte, der Dienst antwortet 404.
                KIO.ok(RequestContext.Platform)
            } else {
                !KIO.failOn(organizer != null && organizer != event.organizer) { AuthError.ContextMismatch }
                !KIO.failOn(header != null && header != event.organizer) { AuthError.ContextMismatch }
                KIO.ok(event)
            }
        } else if (organizer != null) {
            // Eine Kopfzeile, die einem Objekt der Anfrage widerspricht, ist ein Fehler, kein Hinweis.
            !KIO.failOn(header != null && header != organizer) { AuthError.ContextMismatch }
            KIO.ok(RequestContext.Organizer(organizer))
        } else {
            KIO.ok(null)
        }
    }

    fun headerOrganizer(call: ApplicationCall): UUID? =
        call.request.headers[ORGANIZER_HEADER]?.let { runCatching { UUID.fromString(it.trim()) }.getOrNull() }

    private fun fromHeaderOrFallback(
        header: UUID?,
        user: AppUserWithPrivilegesRecord,
    ): App<AuthError, RequestContext> = KIO.comprehension {
        if (header != null) {
            val exists = !organizerExists(header).orDie()
            !KIO.failOn(!exists) { AuthError.ContextMismatch }
            KIO.ok(RequestContext.Organizer(header))
        } else {
            // ÜBERGANG bis B4: Die Oberfläche sendet noch keinen Kontext. Genau ein Ausrichter-Bezug
            // des Kontos, sonst genau ein Ausrichter in der Datenbank, gilt als Kontext.
            val bonds = Access.bondOrganizers(user)
            if (bonds.size == 1) {
                KIO.ok(RequestContext.Organizer(bonds.first()))
            } else {
                val single = !singleOrganizer().orDie()
                KIO.ok(single?.let { RequestContext.Organizer(it) } ?: RequestContext.Platform)
            }
        }
    }

    fun loadEvent(eventId: UUID): JIO<RequestContext.Event?> = Jooq.query {
        fetchOne(
            """select e.organizer, e.published,
                      array(select material_provider from event_has_material_provider where event = e.id)
               from event e where e.id = ?""",
            eventId,
        )?.let { row ->
            @Suppress("UNCHECKED_CAST")
            val providers = (row.get(2) as Array<UUID?>?)?.filterNotNull()?.toSet() ?: emptySet()
            RequestContext.Event(
                id = eventId,
                organizer = row.get(0) as UUID,
                published = row.get(1) as Boolean? ?: false,
                invitedProviders = providers,
            )
        }
    }

    private fun organizerExists(id: UUID): JIO<Boolean> = Jooq.query {
        fetchOne("select exists(select 1 from organizer where id = ?)", id)?.get(0) as Boolean? ?: false
    }

    /** ÜBERGANG bis B4: der Ausrichter, wenn es genau einen gibt. */
    fun singleOrganizer(): JIO<UUID?> = Jooq.query {
        val ids = fetch("select id from organizer limit 2").map { it.get(0) as UUID }
        ids.singleOrNull()
    }
}
