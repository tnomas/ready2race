package de.lambda9.ready2race.backend.calls.requests

import de.lambda9.ready2race.backend.app.auth.entity.level
import de.lambda9.ready2race.backend.app.auth.entity.ResourceLevel
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.auth.boundary.Access
import de.lambda9.ready2race.backend.app.auth.boundary.AuthService
import de.lambda9.ready2race.backend.app.auth.boundary.RequestContextResolver
import de.lambda9.ready2race.backend.app.auth.boundary.ContextParams
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.plugins.kioEnv
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.captcha.boundary.CaptchaService
import de.lambda9.ready2race.backend.pagination.Order
import de.lambda9.ready2race.backend.pagination.PaginationParameters
import de.lambda9.ready2race.backend.pagination.Sortable
import de.lambda9.ready2race.backend.calls.responses.ToApiError
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.PrivilegeRecord
import de.lambda9.ready2race.backend.parsing.Parser
import de.lambda9.ready2race.backend.parsing.Parser.Companion.int
import de.lambda9.ready2race.backend.parsing.Parser.Companion.json
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import de.lambda9.ready2race.backend.sessions.UserSession
import de.lambda9.ready2race.backend.validation.Validatable
import de.lambda9.ready2race.backend.validation.ValidationResult
import de.lambda9.ready2race.backend.validation.validators.IntValidators
import de.lambda9.tailwind.core.IO
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.andThen
import de.lambda9.tailwind.core.extensions.kio.andThenNotNull
import de.lambda9.tailwind.core.extensions.kio.failIf
import de.lambda9.tailwind.core.extensions.kio.onNullFail
import de.lambda9.tailwind.core.extensions.kio.recoverDefault
import de.lambda9.tailwind.core.extensions.kio.recover
import io.github.oshai.kotlinlogging.KotlinLogging
import io.ktor.server.application.*
import io.ktor.server.request.*
import io.ktor.server.sessions.*
import kotlin.reflect.KClass
import de.lambda9.ready2race.backend.validation.fold

val logger = KotlinLogging.logger {}

suspend inline fun <reified V : Validatable> ApplicationCall.receiveNullableKIO(example: V): IO<RequestError, V?> =
    try {
        val payload = receiveNullable<V>()
        val result = payload?.validate()
        if (result is ValidationResult.Invalid) {
            KIO.fail(RequestError.BodyValidationFailed(result))
        } else {
            KIO.ok(payload)
        }
    } catch (ex: Exception) {
        // Ein kaputter oder abgebrochener Body ist ein Client-Fehler (400), kein Serverfehler: ohne
        // Stacktrace und ohne Body-Inhalt loggen.
        logger.info { "Error during receiving body: ${ex::class.simpleName}: ${ex.message}" }
        KIO.fail(RequestError.Other(ex))
    }

suspend inline fun <reified V : Validatable> ApplicationCall.receiveKIO(example: V): IO<RequestError, V> =
    receiveNullableKIO(example).onNullFail { RequestError.BodyMissing(example) }

fun AppUserWithPrivilegesRecord.hasPrivilege(privilege: Privilege): Boolean =
    privileges!!.any {
        it!!.action == privilege.action.name
            && it.resource == privilege.resource.name
            && Privilege.Scope.valueOf(it.scope).level >= privilege.scope.level
    }

/** Deckt der Nutzer diesen Privileg-Datensatz ab (gleiche Aktion und Ressource, Scope mindestens so hoch)? */
fun AppUserWithPrivilegesRecord.covers(record: PrivilegeRecord): Boolean =
    privileges!!.any {
        it!!.action == record.action
            && it.resource == record.resource
            && Privilege.Scope.valueOf(it.scope).level >= Privilege.Scope.valueOf(record.scope).level
    }

/**
 * Der Nutzer der Sitzung, geprüft im Kontext dieser Anfrage (ADR-0115, Design 6.5): Der Kontext
 * (Veranstaltung → Ausrichter, sonst Ausrichter, sonst Plattform) wird einmal aufgelöst, der Nutzer
 * auf die dort geltenden Privilegien verengt. Alle `authenticate…` laufen hier durch; die Route nennt
 * weiter nur das Recht.
 */
private fun ApplicationCall.userInContext(): App<AuthError, Pair<AppUserWithPrivilegesRecord, RequestContext>> =
    KIO.comprehension {
        val user = !AuthService.useSessionToken(sessions.get<UserSession>()?.token)
        val context = !RequestContextResolver.resolve(this@userInContext, user)
        KIO.ok(Access.narrow(user, context) to context)
    }

/**
 * Ein Recht ist im Kontext geprüft: Ab jetzt liefert `OrganizerContext.ofRequest()` dessen
 * Ausrichter.
 */
internal fun ApplicationCall.contextVerified(context: RequestContext) {
    kioEnv.env.request?.let {
        it.context = context
        it.organizer = context.organizerId
    }
}

/**
 * Braucht die Anfrage einen Ausrichter, den die Auflösung nicht bestimmen konnte (ADR-0123)? Ja, wenn
 * sie unbestimmt blieb und jedes tragende Recht ein volles auf einer Ressource des Ausrichters bzw. der
 * Veranstaltung ist. Plattform-Rechte und OWN (Verein, Anbieter) arbeiten ohne Ausrichter.
 */
internal fun organizerRequired(
    undetermined: Boolean,
    user: AppUserWithPrivilegesRecord,
    resources: Collection<Privilege.Resource>,
): Boolean = undetermined && resources.isNotEmpty() && resources.all { resource ->
    resource.level != ResourceLevel.PLATFORM && user.privileges!!.any {
        it!!.resource == resource.name && it.scope == Privilege.Scope.GLOBAL.name
    }
}

/**
 * Für Routen, die ein Plattform-Recht verlangen, deren Daten aber einem Ausrichter gehören (Mailvorlagen,
 * ADR-0123): Blieb der Ausrichter nach der Prüfung unbestimmt, antwortet die Route 400
 * [AuthError.OrganizerRequired] statt im Dienst ohne Ausrichter abzustürzen. Nach `authenticate…` rufen.
 */
fun ApplicationCall.requireOrganizer(): App<AuthError, Unit> =
    if (RequestContextResolver.isUndetermined(this)) KIO.fail(AuthError.OrganizerRequired) else KIO.unit

private fun ApplicationCall.checked(
    privileges: List<Privilege>,
    condition: (AppUserWithPrivilegesRecord) -> Boolean,
): App<AuthError, AppUserWithPrivilegesRecord> = userInContext().andThen { (user, context) ->
    if (condition(user)) {
        val carrying = privileges.filter { user.hasPrivilege(it) }.map { it.resource }
        if (organizerRequired(RequestContextResolver.isUndetermined(this), user, carrying)) {
            KIO.fail(AuthError.OrganizerRequired)
        } else {
            contextVerified(context)
            KIO.ok(user)
        }
    } else {
        KIO.fail(AuthError.PrivilegeMissing)
    }
}

fun ApplicationCall.authenticate(
    privilege: Privilege,
): App<AuthError, AppUserWithPrivilegesRecord> = checked(listOf(privilege)) { it.hasPrivilege(privilege) }

/**
 * Wie [authenticate], aber ohne Recht bzw. ohne Sitzung `null` (öffentliche Sicht). Die
 * Kontextprüfung der Objekte gilt trotzdem: Gehören sie nicht zusammen, antwortet die Anfrage 404 -
 * auch anonym, damit eine öffentliche Route nichts unter fremdem Pfad ausliefert.
 */
fun ApplicationCall.optionalAuthenticate(
    privilege: Privilege
): App<AuthError, AppUserWithPrivilegesRecord?> = optionally { authenticate(privilege) }

private fun <A> ApplicationCall.optionally(auth: () -> App<AuthError, A>): App<AuthError, A?> = KIO.comprehension {
    !RequestContextResolver.checkConsistent(RequestContextResolver.contextParameters(this@optionally), request.path())
    auth().map<A?> { it }.recover { error ->
        if (error == AuthError.ContextMismatch) KIO.fail(error) else KIO.ok(null)
    }
}

fun ApplicationCall.authenticateAny(
    vararg privileges: Privilege,
): App<AuthError, AppUserWithPrivilegesRecord> = checked(privileges.toList()) { user -> privileges.any { user.hasPrivilege(it) } }

/** Wie [ApplicationCall.authenticate], verlangt aber **alle** genannten Rechte zugleich. */
fun ApplicationCall.authenticateAll(
    vararg privileges: Privilege,
): App<AuthError, AppUserWithPrivilegesRecord> = checked(privileges.toList()) { user -> privileges.all { user.hasPrivilege(it) } }

/**
 * Für Websocket-Handshakes, bei denen der Browser `X-Api-Session` nicht setzen kann und der Token im
 * `Sec-WebSocket-Protocol` kommt. [contextParams] sind die Objekte des Kanals (z. B.
 * `eventId`, `boardId`); geprüft wird wie bei jeder Anfrage in deren Kontext.
 */
fun authenticateAnyWithToken(
    token: String?,
    contextParams: List<Pair<String, String>>,
    vararg privileges: Privilege,
): App<AuthError, AppUserWithPrivilegesRecord> = KIO.comprehension {
    val user = !AuthService.useSessionToken(token)
    val context = !RequestContextResolver.resolve(contextParams, "", null, user)
    val narrowed = Access.narrow(user, context)
    if (privileges.any { narrowed.hasPrivilege(it) }) KIO.ok(narrowed) else KIO.fail(AuthError.PrivilegeMissing)
}

/**
 * Nutzer und höchster Scope des Rechts im Kontext der Anfrage. `GLOBAL` heißt hier "voll im
 * geprüften Kontext" (an der Veranstaltung, beim Ausrichter oder plattformweit); `OWN` prüft die
 * Route gegen Verein bzw. Anbieter.
 */
fun ApplicationCall.authenticate(
    action: Privilege.Action,
    resource: Privilege.Resource,
): App<AuthError, Pair<AppUserWithPrivilegesRecord, Privilege.Scope>> =
    userInContext().andThen { (user, context) ->
        val scope = user.privileges!!
            .filter { it!!.action == action.name && it.resource == resource.name }
            .map { Privilege.Scope.valueOf(it!!.scope) }
            .maxByOrNull { it.level }
        if (scope == null) {
            KIO.fail(AuthError.PrivilegeMissing)
        } else if (scope == Privilege.Scope.GLOBAL && organizerRequired(RequestContextResolver.isUndetermined(this), user, listOf(resource))) {
            KIO.fail(AuthError.OrganizerRequired)
        } else {
            contextVerified(context)
            KIO.ok(user to scope)
        }
    }

fun ApplicationCall.optionalAuthenticate(
    action: Privilege.Action,
    resource: Privilege.Resource,
): App<AuthError, Pair<AppUserWithPrivilegesRecord, Privilege.Scope>?> =
    optionally { authenticate(action, resource) }

/** Nur angemeldet, ohne Recht: der Nutzer, verengt auf den Kontext der Anfrage. */
fun ApplicationCall.authenticate(): App<AuthError, AppUserWithPrivilegesRecord> =
    userInContext().map { it.first }

fun ApplicationCall.optionalAuthenticate(): App<AuthError, AppUserWithPrivilegesRecord?> =
    optionally { authenticate() }

fun <T: Any> Parser<T>.param(key: String, input: String, kClass: KClass<T>): IO<RequestError, T> =
    invoke(input) { task ->
        task.mapError { RequestError.ParameterUnparsable(key, input, kClass) }
    }

inline fun <reified T : Any> ApplicationCall.pathParam(
    key: String,
    parser: Parser<T>,
): IO<RequestError, T> =
    KIO.ok(parameters[key])
        .onNullFail { RequestError.PathParameterMissing(key) }
        .andThen { parser.param(key, it, T::class) }

fun ApplicationCall.pathParam(
    key: String,
): IO<RequestError, String> = pathParam(key) { it }

inline fun <reified T : Any> ApplicationCall.optionalQueryParam(
    key: String,
    parser: Parser<T>,
): IO<RequestError, T?> =
    KIO.ok(request.queryParameters[key]).andThenNotNull { parser.param(key, it, T::class) }

fun ApplicationCall.optionalQueryParam(
    key: String,
): IO<RequestError, String?> = optionalQueryParam(key) { it }

inline fun <reified T : Any> ApplicationCall.queryParam(
    key: String,
    parser: Parser<T>,
): IO<RequestError, T> =
    optionalQueryParam(key, parser).onNullFail { RequestError.RequiredQueryParameterMissing(key) }

fun ApplicationCall.queryParam(
    key: String,
): IO<RequestError, String> = queryParam(key) { it }

inline fun <reified S> ApplicationCall.pagination(): IO<RequestError, PaginationParameters<S>>
    where S : Sortable, S : Enum<S> = KIO.comprehension {

    val limit = !optionalQueryParam("limit", int)
    val offset = !optionalQueryParam("offset", int)
    val sort = !optionalQueryParam("sort", json<List<Order<S>>>())
    val search = !optionalQueryParam("search")

    ValidationResult.allOf(
        IntValidators.notNegative(offset),
        IntValidators.min(1)(limit)
    ).fold(
        onValid = { KIO.ok(PaginationParameters(limit, offset, sort, search)) },
        onInvalid = { KIO.fail(RequestError.InvalidPagination(it)) }
    )
}

fun ApplicationCall.checkCaptcha(): App<ToApiError, Unit> = KIO.comprehension {
    val captchaId = !queryParam("challenge", uuid)
    val captchaInput = !queryParam("input", int)
    CaptchaService.trySolution(captchaId, captchaInput)
}
/** Der von `authenticate…` aufgelöste Kontext dieser Anfrage (ADR-0115). */
fun ApplicationCall.requestContext(): App<AuthError, RequestContext> =
    kioEnv.env.request?.context?.let { KIO.ok(it) } ?: KIO.fail(AuthError.PrivilegeMissing)

private fun bodyParams(params: Array<out Pair<String, Any?>>): List<Pair<String, String>> =
    params.flatMap { (name, value) ->
        when (value) {
            null -> emptyList()
            is Collection<*> -> value.filterNotNull().map { name to it.toString() }
            else -> listOf(name to value.toString())
        }
    }

/**
 * Wie [authenticate], aber der Kontext kommt zusätzlich aus Objekten im **Rumpf** (z. B. die
 * Veranstaltung einer Bankverbindungs-Zuordnung). Für Routen, deren Pfad die Veranstaltung nicht
 * nennt; die Namen sind die der [de.lambda9.ready2race.backend.app.auth.boundary.ContextParams].
 */
fun ApplicationCall.authenticateIn(
    privilege: Privilege,
    vararg bodyContext: Pair<String, Any?>,
): App<AuthError, AppUserWithPrivilegesRecord> = KIO.comprehension {
    val user = !AuthService.useSessionToken(sessions.get<UserSession>()?.token)
    val params = RequestContextResolver.contextParameters(this@authenticateIn) + bodyParams(bodyContext)
    val (context, undetermined) = !RequestContextResolver.resolveMarked(params, request.path(), RequestContextResolver.headerOrganizer(this@authenticateIn), user)
    val narrowed = Access.narrow(user, context)
    if (narrowed.hasPrivilege(privilege) && organizerRequired(undetermined, narrowed, listOf(privilege.resource))) {
        KIO.fail(AuthError.OrganizerRequired)
    } else if (narrowed.hasPrivilege(privilege)) {
        contextVerified(context)
        KIO.ok(narrowed)
    } else {
        KIO.fail(AuthError.PrivilegeMissing)
    }
}

/**
 * Objekte im Rumpf einer Route, deren Kontext schon geprüft ist (Pfad mit Veranstaltung): Sie müssen
 * zu demselben Kontext gehören, sonst 404 wie ein fremdes Objekt im Pfad.
 */
fun ApplicationCall.requireInContext(
    vararg bodyContext: Pair<String, Any?>,
): App<AuthError, Unit> = KIO.comprehension {
    val current = !requestContext()
    val params = RequestContextResolver.contextParameters(this@requireInContext) + bodyParams(bodyContext)
    val owners = !RequestContextResolver.ownersOf(params, request.path())
    val mismatch = owners.any { owner ->
        when (owner) {
            is ContextParams.Owner.OfEvent -> current !is RequestContext.Event || current.id != owner.event
            is ContextParams.Owner.OfOrganizer -> current.organizerId != owner.organizer
        }
    }
    if (mismatch) KIO.fail(AuthError.ContextMismatch) else KIO.unit
}
