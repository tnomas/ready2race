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
 * Löst den Kontext einer Anfrage einmal auf (Design 6.5, ADR-0123), in dieser Reihenfolge:
 *
 * 1. aus den Objekten in Pfad und Query ([ContextParams]); eine Kopfzeile wird dann nicht beachtet,
 * 2. ohne Objekt aus der Kopfzeile [ORGANIZER_HEADER],
 * 3. aus den Zuweisungen des Kontos, wenn sie genau einen Ausrichter nennen (beim Ausrichter oder an
 *    seinen Veranstaltungen),
 * 4. aus der Installation, wenn sie genau einen Ausrichter hat (Regel der Ein-Ausrichter-Installation,
 *    gilt auch für Betreiber und Konten ohne Ausrichter-Bezug),
 * 5. sonst ist kein Ausrichter bestimmbar: [RequestContext.Platform], als "unbestimmt" markiert
 *    ([isUndetermined]). Braucht die Anfrage dann ein volles Recht auf einer Ressource des Ausrichters
 *    oder der Veranstaltung, antwortet die Prüfung 400 [AuthError.OrganizerRequired]; Plattform-Routen
 *    und Konten, die nur im eigenen Bereich (Verein, Anbieter) arbeiten, laufen weiter.
 *
 * Zeigen zwei Objekte einer Anfrage auf verschiedene Veranstaltungen bzw. Ausrichter (etwa ein
 * Wettkampf einer anderen Veranstaltung unter `/event/{eventId}`), lehnt sie die Prüfung ab
 * ([AuthError.ContextMismatch]) - bevor ein Dienst das Objekt anfasst.
 */
object RequestContextResolver {

    private val cacheKey = AttributeKey<RequestContext>("requestContext")
    private val undeterminedKey = AttributeKey<Boolean>("organizerUndetermined")

    fun resolve(call: ApplicationCall, user: AppUserWithPrivilegesRecord): App<AuthError, RequestContext> {
        call.attributes.getOrNull(cacheKey)?.let { return KIO.ok(it) }
        return resolveMarked(contextParameters(call), call.request.path(), headerOrganizer(call), user).map { (context, undetermined) ->
            call.attributes.put(cacheKey, context)
            call.attributes.put(undeterminedKey, undetermined)
            context
        }
    }

    /** Konnte für diese Anfrage kein Ausrichter bestimmt werden (Schritt 5)? */
    fun isUndetermined(call: ApplicationCall): Boolean = call.attributes.getOrNull(undeterminedKey) ?: false

    /**
     * Dieselbe Auflösung ohne Ktor-Aufruf (Websocket-Handshake, Tests): [params] sind die
     * Kontext-Parameter (Name → Wert), [path] der Anfragepfad (für gleichnamige Parameter).
     */
    fun resolve(
        params: List<Pair<String, String>>,
        path: String,
        header: UUID?,
        user: AppUserWithPrivilegesRecord,
    ): App<AuthError, RequestContext> = resolveMarked(params, path, header, user).map { it.first }

    /** Wie [resolve], dazu ob der Ausrichter unbestimmt blieb (Schritt 5). */
    fun resolveMarked(
        params: List<Pair<String, String>>,
        path: String,
        header: UUID?,
        user: AppUserWithPrivilegesRecord,
    ): App<AuthError, Pair<RequestContext, Boolean>> = KIO.comprehension {
        val explicit = !fromObjects(params, path)
        if (explicit != null) KIO.ok(explicit to false) else fromHeaderOrAssignments(header, user)
    }

    /** Die Parameter einer Anfrage, die einen Kontext tragen können (Name → Wert). */
    fun contextParameters(call: ApplicationCall): List<Pair<String, String>> =
        call.parameters.entries()
            .filter { ContextParams.isKnown(it.key) }
            .flatMap { (k, v) -> v.map { k to it } }

    /** Gehören die Objekte dieser Parameter zusammen? Unabhängig von einer Sitzung. */
    fun checkConsistent(params: List<Pair<String, String>>, path: String): App<AuthError, Unit> =
        fromObjects(params, path).map { }

    /** Wem gehören die Objekte dieser Parameter? */
    fun ownersOf(params: List<Pair<String, String>>, path: String): App<Nothing, List<ContextParams.Owner>> =
        KIO.comprehension {
            KIO.ok(params.mapNotNull { (name, value) ->
                val param = ContextParams.lookup(name, path) ?: return@mapNotNull null
                !ContextParams.owner(param, value).orDie()
            })
        }

    /**
     * Der Kontext aus den Objekten der Anfrage. Eine Kopfzeile `X-Organizer` spielt hier keine Rolle
     * (ADR-0123, Konsequenzen C2): Die Oberfläche sendet sie bei jeder Anfrage eines Kontos mit
     * mehreren Ausrichtern; trägt die Anfrage ein Objekt, bestimmt dieses den Kontext, und die Rechte
     * kommen allein aus den Zuweisungen dort. Eine widersprechende Kopfzeile abzulehnen machte jedes
     * Objekt des nicht gewählten Ausrichters unerreichbar, ohne etwas zu schützen.
     */
    private fun fromObjects(
        params: List<Pair<String, String>>,
        path: String,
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
                KIO.ok(event)
            }
        } else if (organizer != null) {
            KIO.ok(RequestContext.Organizer(organizer))
        } else {
            KIO.ok(null)
        }
    }

    fun headerOrganizer(call: ApplicationCall): UUID? =
        call.request.headers[ORGANIZER_HEADER]?.let { runCatching { UUID.fromString(it.trim()) }.getOrNull() }

    private fun fromHeaderOrAssignments(
        header: UUID?,
        user: AppUserWithPrivilegesRecord,
    ): App<AuthError, Pair<RequestContext, Boolean>> = KIO.comprehension {
        if (header != null) {
            val exists = !organizerExists(header).orDie()
            !KIO.failOn(!exists) { AuthError.ContextMismatch }
            KIO.ok(RequestContext.Organizer(header) to false)
        } else {
            // Ohne Angabe: eindeutig aus den Zuweisungen, sonst der einzige Ausrichter der Installation.
            val bonds = Access.bondOrganizers(user)
            if (bonds.size == 1) {
                KIO.ok(RequestContext.Organizer(bonds.first()) to false)
            } else {
                val single = !singleOrganizer().orDie()
                KIO.ok(single?.let { RequestContext.Organizer(it) to false } ?: (RequestContext.Platform to true))
            }
        }
    }

    fun loadEvent(eventId: UUID): JIO<RequestContext.Event?> = Jooq.query {
        fetchOne(
            """select e.organizer, e.published,
                      array(select material_provider from event_has_material_provider
                            where event = e.id and status in ('INVITED', 'ACCEPTED'))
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

    /** Der Ausrichter, wenn die Installation genau einen hat (Regel der Ein-Ausrichter-Installation). */
    fun singleOrganizer(): JIO<UUID?> = Jooq.query {
        val ids = fetch("select id from organizer limit 2").map { it.get(0) as UUID }
        ids.singleOrNull()
    }
}
