package de.lambda9.ready2race.backend.app.auth

import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper
import de.lambda9.ready2race.backend.app.auth.boundary.ContextParams
import de.lambda9.ready2race.backend.app.competitionProperties.entity.CompetitionPropertiesRequest
import de.lambda9.ready2race.backend.app.timingConfig.entity.EventTimingConfigRequest
import de.lambda9.ready2race.backend.app.auth.boundary.ORGANIZER_HEADER
import de.lambda9.ready2race.backend.app.auth.boundary.RequestContextResolver
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.calls.requests.authenticateAnyWithToken
import de.lambda9.ready2race.backend.database.ADMIN_ROLE
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.USER_ROLE
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.core.extensions.kio.recoverDefault
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.client.statement.*
import io.ktor.http.*
import io.ktor.server.application.*
import io.ktor.server.routing.*
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertTrue
import kotlin.test.fail

/**
 * Abnahme der Trennung (Design 6.5, ADR-0115): Jede Route der laufenden Anwendung wird mit einem
 * Konto eines fremden Ausrichters und mit einem Konto, das nur an einer anderen Veranstaltung
 * desselben Ausrichters eine Rolle hat, angefahren; erwartet wird eine Ablehnung.
 *
 * - Die Routen kommen aus `RoutingRoot.getAllRoutes()`, nicht aus einer Liste: Eine neue Route ist
 *   automatisch dabei, ein neuer Pfadparameter muss in [ContextParams] stehen (sonst rot).
 * - Beide Konten tragen die Admin-Rolle - aber beim Ausrichter B bzw. an der Veranstaltung A1. Ihre
 *   Plattform-Privilegien wirken dort nicht; alles andere dürfen sie in ihrem Kontext.
 * - Ablehnung heißt 401/403 oder 404 aus der Kontextprüfung (Objekte gehören nicht zusammen).
 * - Durchlauf 1 ohne Kopfzeile: Die eine Zuweisung bestimmt den eigenen Ausrichter des Kontos; nur die
 *   Objekte im Pfad (Veranstaltung A1, Kataloge, Rolle, Rechnung, Band von A) schützen. Durchlauf 2
 *   mit `X-Organizer: A` für die Routen ohne Objekt. Durchlauf 3: eigene Veranstaltung im Pfad, aber
 *   Objekte aus A darunter (Wettkampf, Board, Tag …) - die Kontextprüfung muss 404 sagen.
 * - Was bewusst durchkommt, steht mit Grund in [exceptions]; eine Ausnahme, die nicht mehr gebraucht
 *   wird, fällt ebenfalls auf.
 */
class RouteSeparationTest {

    private val orgB = UUID.fromString("00000000-0000-0000-0001-0000000000b2")
    private val eventA1 = UUID.randomUUID()
    private val eventA2 = UUID.randomUUID()
    private val eventB1 = UUID.randomUUID()

    /** Objekte des Ausrichters A bzw. der Veranstaltung A1 (Name des Pfadparameters → Wert). */
    private val objectsOfA = mutableMapOf<String, String>()

    /** Objekte der Veranstaltung A2 (für das Konto, das nur an A1 arbeitet). */
    private val objectsOfA2 = mutableMapOf<String, String>()

    /**
     * Routen, die bewusst durchkommen (Methode + Pfad ohne `/api`), mit Grund. Sie bleiben trotzdem
     * in der Liste der geprüften Routen; nur ihr Ergebnis wird nicht als Ablehnung verlangt.
     */
    private val exceptions: Map<String, String> = linkedMapOf(
        // Öffentlich oder für jedes Konto
        "GET /health" to "öffentlich: Healthcheck",
        "GET /instance" to "öffentlich: Kennzeichnung der Installation (ADR-0135)",
        "GET /documentation" to "öffentlich: Swagger-UI",
        "GET /documentation/documentation.yaml" to "öffentlich: API-Beschreibung",
        "GET /login" to "eigene Sitzung",
        "POST /login" to "öffentlich: Anmeldung",
        "POST /app/login" to "öffentlich: Anmeldung Helfer-App",
        "POST /captcha" to "öffentlich: Captcha",
        "GET /event/public" to "öffentlich: veröffentlichte Veranstaltungen",
        "GET /event/{eventId}/theme" to "öffentlich: Erscheinungsbild des Ausrichters einer Veranstaltung (ADR-0126)",
        "GET /organizer/public" to "öffentlich: Ausrichter mit veröffentlichter Veranstaltung (ADR-0127)",
        "GET /organizer/public/{shortName}" to "öffentlich: Einstiegsseite des Ausrichters (ADR-0126)",
        "GET /organizer/{organizerId}/logo" to "öffentlich: Logo des Ausrichters (ADR-0126)",
        "GET /organizer/{organizerId}/font" to "öffentlich: Schrift des Ausrichters (ADR-0126)",
        "GET /event" to "Liste: ohne Recht im Kontext nur veröffentlichte (Filter je Ausrichter: OrganizerListSeparationTest)",
        "GET /event/registration" to "öffentlich: Veranstaltungen mit offener Meldung",
        "GET /club" to "öffentlich: Vereine der Plattform",
        "GET /club/search" to "öffentlich: Vereine der Plattform",
        "GET /ratingCategory" to "öffentlich: Wertungskategorien (Filter je Ausrichter: OrganizerListSeparationTest)",
        "GET /globalConfigurations/createClubOnRegistration" to "öffentlich: Schalter der Plattform",
        "GET /user/registration/singleCompetitionSelfRegistrationsAvailable" to "öffentlich",
        "POST /user/registration" to "öffentlich: Selbstregistrierung",
        "POST /user/registration/verify" to "öffentlich: Selbstregistrierung",
        "POST /user/invitation/accept" to "öffentlich: Einladung annehmen (Token)",
        "POST /user/invitation/confirm" to "eigenes Konto: Einladung bestätigen (Token)",
        "POST /user/resetPassword" to "öffentlich: Passwort vergessen",
        "PUT /user/resetPassword/{passwordResetToken}" to "öffentlich: Token",
        "GET /user/clubRepresentative/approval" to "eigenes Konto",
        // Verbindung Person–Konto (C4, ADR-0129): ohne Recht, jede Route nur mit den eigenen Verbindungen bzw.
        // einem Einladungstoken; ohne eigene Verbindung 404 wie ein unbekannter Code.
        "GET /participantLink" to "eigenes Konto: eigene Verbindungen",
        "DELETE /participantLink/{participantId}" to "eigenes Konto: nur eigene Verbindung (sonst 404)",
        "GET /participantLink/invitation/{linkToken}" to "eigenes Konto: Einladung ansehen (Token)",
        "POST /participantLink/invitation/{linkToken}/confirm" to "eigenes Konto: Einladung bestätigen (Token)",
        "GET /materialProviderClaim/{claimToken}" to "eigenes Konto: angebotenen Anbieter ansehen (Token, ADR-0142)",
        "POST /materialProviderClaim/{claimToken}/confirm" to "eigenes Konto: Anbieter übernehmen (Token, ADR-0142)",
        "GET /event/{eventId}/info/my-event/linked/{participantId}" to "eigenes Konto: nur eigene verbundene Person (sonst 404)",
        "GET /challenge/{accessToken}" to "öffentlich: Zugangstoken",
        "POST /timing/serverTime" to "öffentlich: Uhrzeitabgleich",
        "POST /caterer/transactions" to "Kontext im Rumpf: Rumpf zuerst (400 bei leerem Rumpf); mit Rumpf geprüft, siehe unten",
        "PUT /gapDocumentTemplateType/{documentType}/assignTemplate" to "Kontext im Rumpf: Rumpf zuerst (400 bei leerem Rumpf); mit Rumpf geprüft, siehe unten",
        "PUT /app/appuser" to "Kontext im Rumpf: Rumpf zuerst (400 bei leerem Rumpf); mit Rumpf geprüft, siehe unten",
        "PUT /app/participant" to "Kontext im Rumpf: Rumpf zuerst (400 bei leerem Rumpf); mit Rumpf geprüft, siehe unten",
        "PUT /user/{userId}" to "UPDATE USER OWN der Rolle Nutzer: Rumpf wird vor der Zielprüfung gelesen (400), ein fremdes Konto lehnt der Dienst ab",
        // Öffentliche Seiten einer veröffentlichten Veranstaltung (optionalAuthenticate bzw. ohne Anmeldung)
        "GET /app/{qrCodeId}" to "öffentlich: Band auflösen; Einzelheiten nur mit Recht in der Veranstaltung des Bands",
        "GET /event/{eventId}" to "öffentlich: veröffentlichte Veranstaltung",
        "GET /event/{eventId}/competition" to "öffentlich: Wettkämpfe einer veröffentlichten Veranstaltung",
        "GET /event/{eventId}/competition/{competitionId}" to "öffentlich: Wettkampf einer veröffentlichten Veranstaltung",
        "GET /event/{eventId}/competition/registration" to "öffentlich: Meldeauswahl (400 ohne Pflicht-Query)",
        "GET /event/{eventId}/competition/{competitionId}/competitionExecution/places" to "öffentlich: Platzierungen",
        "GET /event/{eventId}/competition/{competitionId}/competitionExecution/result-document/{resultDocumentId}/accessToken/{accessToken}" to "öffentlich: Zugangstoken",
        "POST /event/{eventId}/competition/{competitionId}/competitionExecution/challenge/team-results/{competitionRegistrationId}/accessToken/{accessToken}" to "öffentlich: Zugangstoken",
        "GET /event/{eventId}/eventDay" to "öffentlich: Tage einer veröffentlichten Veranstaltung",
        "GET /event/{eventId}/eventDay/{eventDayId}" to "öffentlich: Tag einer veröffentlichten Veranstaltung",
        "GET /event/{eventId}/info/latest-match-results" to "öffentlich: Info-Seite",
        "GET /event/{eventId}/info/live-matches" to "öffentlich: Info-Seite",
        "GET /event/{eventId}/info/running-matches" to "öffentlich: Info-Seite",
        "GET /event/{eventId}/info/upcoming-matches" to "öffentlich: Info-Seite",
        "GET /event/{eventId}/info/program" to "öffentlich: Info-Seite",
        "GET /event/{eventId}/info/my-event/{qrCode}" to "öffentlich: Mein Event über das Band",
        "GET /event/{eventId}/participantRequirement/active" to "öffentlich: Bedingungen der Meldung",
        "GET /event/{eventId}/ratingCategories" to "öffentlich: Wertungskategorien der Veranstaltung",
        "GET /event/{eventId}/registrationDocuments" to "öffentlich: Ausschreibungsunterlagen",
        "POST /event/{eventId}/selfRegister" to "öffentlich: Selbstmeldung mit Captcha",
        "GET /results/event/{eventId}" to "öffentlich: Ergebnisse (Sichtbarkeit je Veranstaltung)",
        "GET /results/event/{eventId}/competition" to "öffentlich: Ergebnisse",
        "GET /results/event/{eventId}/challenge/clubs" to "öffentlich: Ergebnisse",
        "GET /results/event/{eventId}/challenge/individual" to "öffentlich: Ergebnisse",
    )

    /** Routen, die der Test nicht aufruft (beendet die eigene Sitzung). */
    private val notCalled = setOf("DELETE /login")

    @Test
    fun `fremde Konten kommen an keiner Route durch`() = testApplicationComprehension {
        var routes: List<String> = emptyList()
        extendApplication {
            routes = plugin(RoutingRoot).getAllRoutes().mapNotNull { routeKey(it.toString()) }.distinct().sorted()
        }
        client.get("/api/health")
        assertTrue(routes.size > 400, "Routen der Anwendung: ${routes.size}")

        // Jeder Pfadparameter jeder Route ist in der Registry eingeordnet.
        val unknown = routes.flatMap { paramsOf(it) }.filterNot { ContextParams.isKnown(it) }.toSet()
        assertEquals(emptySet(), unknown, "Pfadparameter ohne Einordnung in ContextParams")

        !seed()
        // Die Auflösung Objekt -> Veranstaltung trifft für jedes Objekt der Veranstaltung A1 genau
        // A1 (Review B2: vorher für Läufe, Meldungen, Sequenzen und Material nur über den Pfad belegt).
        val deep = listOf(
            "competitionId", "setupRoundId", "competitionMatchId", "matchId", "eventRegistrationId",
            "competitionRegistrationId", "registrationId", "competitionMatchTeamId", "teamId", "noteId",
            "sequenceId", "timeMarkId", "modeId", "tokenId", "sceneId", "slotId", "workshiftId",
            "trackingId", "offerId", "requestId", "stationId", "boardId", "eventDayId", "taskId",
            "eventDocumentId", "toneSetId", "raceId", "qrCodeId",
        )
        deep.forEach { name ->
            val owners = !RequestContextResolver.ownersOf(listOf(name to objectsOfA.getValue(name)), "/api/event/x")
            assertEquals(listOf<ContextParams.Owner>(ContextParams.Owner.OfEvent(eventA1)), owners, "Auflösung von $name")
        }

        val foreign = !session(adminAt(organizer = orgB))
        val eventOnly = !session(adminAt(event = eventA1))

        val results = mutableMapOf<String, MutableList<String>>()
        fun record(pass: String, route: String, response: HttpResponse, body: String) {
            if (!refused(response.status, body)) {
                results.getOrPut(route) { mutableListOf() }.add("$pass:${response.status.value}")
            }
        }

        var checked = 0
        routes.filter { it !in notCalled && !it.contains("/ws/") }.forEach { route ->
            checked++
            val params = paramsOf(route)
            val hasContextObject = params.any { it == "eventId" || it in objectsOfA }

            // 1) Fremder Ausrichter, Objekte von A, keine Kopfzeile.
            if (hasContextObject) {
                val r = call(route, foreign, objectsOfA + ("eventId" to eventA1.toString()), header = null)
                record("fremd", route, r, r.bodyAsText())
            } else {
                // 2) Ohne Objekt: Kontext nur aus der Kopfzeile - A.
                val r = call(route, foreign, objectsOfA, header = FIRST_ORGANIZER)
                record("fremd+kopf", route, r, r.bodyAsText())
            }

            // 3) Konto nur an A1 gegen A2 (Objekte von A2, sonst A).
            val r2 = call(route, eventOnly, objectsOfA + objectsOfA2 + ("eventId" to eventA2.toString()), header = null)
            record("nurA1", route, r2, r2.bodyAsText())

            // 4) Eigene Veranstaltung im Pfad, Objekte von A darunter: Kontextprüfung (404).
            if ("eventId" in params && params.any { it != "eventId" && it in objectsOfA }) {
                val r3 = call(route, foreign, objectsOfA + ("eventId" to eventB1.toString()), header = null)
                record("eigeneVeranstaltung+fremdesObjekt", route, r3, r3.bodyAsText())
            }
        }

        // Kontext im Rumpf: mit gültigem Rumpf, der auf A zeigt, lehnt die Prüfung ab. Alle Fälle
        // laufen durch; die Liste der durchgekommenen steht am Ende in einer Meldung.
        val bodyLeaks = mutableListOf<String>()
        listOf(
            Triple("POST", "/caterer/transactions", """{"appUserId":"${UUID.randomUUID()}","price":1,"eventId":"$eventA1"}"""),
            Triple("PUT", "/gapDocumentTemplateType/CERTIFICATE_OF_PARTICIPATION/assignTemplate", """{"template":"${objectsOfA["gapDocumentTemplateId"]}"}"""),
            Triple("PUT", "/assignedBankAccount", """{"bankAccount":"${objectsOfA["bankAccountId"]}","event":"$eventA1"}"""),
            Triple("PUT", "/assignedContact", """{"contact":"${objectsOfA["contactId"]}","event":"$eventA1"}"""),
            Triple("PUT", "/documentTemplateType/INVOICE/assignTemplate", """{"template":"${objectsOfA["documentTemplateId"]}","event":"$eventA1"}"""),
            // Review B2: Veranstaltung nur im Rumpf - das Band einer fremden Veranstaltung.
            Triple("PUT", "/app/appuser", """{"id":"${UUID.randomUUID()}","qrCodeId":"${UUID.randomUUID()}","eventId":"$eventA1"}"""),
            Triple("PUT", "/app/participant", """{"id":"${UUID.randomUUID()}","qrCodeId":"${UUID.randomUUID()}","eventId":"$eventA1"}"""),
            // Review B2: eigene Veranstaltung im Pfad, Katalog-Objekte von A im Rumpf.
            Triple("POST", "/event/$eventB1/ratingCategories", """{"ratingCategories":[{"ratingCategory":"${objectsOfA["ratingCategoryId"]}","yearFrom":null,"yearTo":null}]}"""),
            Triple("POST", "/event/$eventB1/competition", propertiesWith(competitionCategory = objectsOfA["competitionCategoryId"])),
            Triple("POST", "/competitionTemplate", propertiesWith(competitionCategory = objectsOfA["competitionCategoryId"])),
            Triple("PUT", "/event/$eventB1/timing-config", jacksonObjectMapper().writeValueAsString(EventTimingConfigRequest.example.copy(startlistConfig = UUID.fromString(objectsOfA["startListConfigId"]), resultImportConfig = null))),
            Triple("POST", "/event/$eventB1/workshift", """{"workType":"${objectsOfA["workTypeId"]}","timeFrom":"2026-11-15T10:00:00","timeTo":"2026-11-15T11:00:00","minUser":1,"maxUser":null,"remark":null,"assignedUsers":[]}"""),
            Triple("POST", "/event/$eventB1/participantRequirement/namedParticipant/${UUID.randomUUID()}", """{"requirementId":"${objectsOfA["participantRequirementId"]}","qrCodeRequired":false}"""),
        ).forEach { (method, path, body) ->
            val r = client.request("/api$path") {
                this.method = HttpMethod.parse(method)
                header("X-Api-Session", foreign)
                contentType(ContentType.Application.Json)
                setBody(body)
            }
            if (!refused(r.status, r.bodyAsText())) bodyLeaks += "fremd: $method $path -> ${r.status.value} ${r.bodyAsText().take(300)}"
        }

        // Review B2: Konto nur an A1, Pfad in A1, Objekte von A2 im Rumpf.
        listOf(
            Triple("PUT", "/event/$eventA1/competition/${objectsOfA["competitionId"]}/days", """{"days":["${objectsOfA2["eventDayId"]}"]}"""),
            Triple("POST", "/event/$eventA1/participantRequirement/approve/participant", """{"requirementId":"${objectsOfA["participantRequirementId"]}","participantId":"${UUID.randomUUID()}","approved":true,"competitionId":"${objectsOfA2["competitionId"]}"}"""),
            Triple("PUT", "/event/$eventA1/eventDay/${objectsOfA["eventDayId"]}/competitions", """{"competitions":["${objectsOfA2["competitionId"]}"]}"""),
            Triple("PUT", "/app/appuser", """{"id":"${UUID.randomUUID()}","qrCodeId":"${UUID.randomUUID()}","eventId":"$eventA2"}"""),
        ).forEach { (method, path, body) ->
            val r = client.request("/api$path") {
                this.method = HttpMethod.parse(method)
                header("X-Api-Session", eventOnly)
                contentType(ContentType.Application.Json)
                setBody(body)
            }
            if (!refused(r.status, r.bodyAsText())) bodyLeaks += "nurA1: $method $path -> ${r.status.value}"
        }
        assertEquals(emptyList(), bodyLeaks, "Objekte im Rumpf nicht abgelehnt")

        // Gegenprobe: Ein Helfer nur an A1 ordnet dort ein Band zu (vorher 403, weil nur der
        // Ausrichter als Kontext galt).
        val ownQr = client.put("/api/app/appuser") {
            header("X-Api-Session", eventOnly)
            contentType(ContentType.Application.Json)
            // Das Systemkonto gibt es in jeder Datenbank (siehe Band im Seed).
            setBody("""{"id":"00000000-0000-0000-0000-000000000000","qrCodeId":"${UUID.randomUUID()}","eventId":"$eventA1"}""")
        }
        assertTrue(ownQr.status.isSuccess(), "Band an A1 mit Rolle an A1: ${ownQr.status} ${ownQr.bodyAsText()}")

        // Öffentliche Route, fremdes Objekt unter eigener Veranstaltung: auch anonym 404.
        val anonymous = client.get("/api/event/$eventB1/competition/${objectsOfA["competitionId"]}")
        assertTrue(refused(anonymous.status, anonymous.bodyAsText()), "anonym, fremder Wettkampf: ${anonymous.status}")

        // Websockets: derselbe Prüfweg mit der Veranstaltung des Kanals.
        listOf(foreign to eventA1, eventOnly to eventA2).forEach { (token, event) ->
            val rejected = !authenticateAnyWithToken(
                sessionToken(token), listOf("eventId" to event.toString()),
                Privilege.ReadEventGlobal, Privilege.ReadBoardGlobal, Privilege.ReadStreamGlobal, Privilege.UpdateAppTimingGlobal,
            ).map { false }.recoverDefault { true }
            assertTrue(rejected, "Websocket-Handshake an $event")
        }

        val unexpected = results.filterKeys { it !in exceptions }
        val report = unexpected.entries.joinToString("\n") { (route, passes) -> "$route  $passes" }
        println("RouteSeparationTest: $checked Routen geprüft, ${exceptions.size} Ausnahmen, ${results.size} nicht abgelehnt")
        if (unexpected.isNotEmpty()) fail("Nicht abgelehnt (${unexpected.size}):\n$report")

        val stale = exceptions.keys.filter { it in routes && it !in results }
        assertEquals(emptyList(), stale, "Ausnahmen, die nicht mehr gebraucht werden")
        val unknownExceptions = exceptions.keys.filter { it !in routes }
        assertEquals(emptyList(), unknownExceptions, "Ausnahmen ohne Route")
    }

    // ---------------------------------------------------------------------------------------------

    /** "GET /event/{eventId}" aus der Darstellung eines Routing-Knotens; null für Statisches. */
    private fun routeKey(node: String): String? {
        val method = Regex("""\(method:([A-Z]+)\)""").find(node)?.groupValues?.get(1) ?: return null
        if (node.contains("{...}")) return null
        val path = node
            .replace(Regex("""/\([^)]*\)"""), "")
            .removePrefix("/api")
            .trimEnd('/')
            .ifEmpty { "/" }
        return "$method $path"
    }

    private fun paramsOf(route: String): List<String> =
        Regex("""\{([^}?]+)\??}""").findAll(route).map { it.groupValues[1] }.toList()

    private val nonUuidValues = mapOf(
        "graphicType" to "CLOCK",
        "documentType" to "INVOICE",
        "nameKey" to "testverein",
        "folderName" to "ordner",
        "accessToken" to "x".repeat(30),
        "passwordResetToken" to "x".repeat(30),
        "qrCode" to "qr-unbekannt",
        "qrCodeId" to "qr-unbekannt",
    )

    private suspend fun de.lambda9.ready2race.testing.TestApplicationComprehensionScope<*>.call(
        route: String,
        token: String,
        values: Map<String, String>,
        header: UUID?,
    ): HttpResponse {
        val (method, template) = route.split(" ", limit = 2)
        val path = Regex("""\{([^}?]+)\??}""").replace(template) { m ->
            val name = m.groupValues[1]
            values[name] ?: nonUuidValues[name] ?: UUID.randomUUID().toString()
        }
        return client.request("/api$path") {
            this.method = HttpMethod.parse(method)
            header("X-Api-Session", token)
            if (header != null) header(ORGANIZER_HEADER, header.toString())
            if (method == "POST" || method == "PUT") {
                contentType(ContentType.Application.Json)
                setBody("{}")
            }
        }
    }

    private fun refused(status: HttpStatusCode, body: String): Boolean =
        status == HttpStatusCode.Unauthorized || status == HttpStatusCode.Forbidden ||
            (status == HttpStatusCode.NotFound && body.contains("Object not found in this context"))

    /** Ein gültiger Rumpf für Wettkampf bzw. Vorlage mit einem Katalog-Objekt. */
    private fun propertiesWith(competitionCategory: String?): String =
        jacksonObjectMapper().writeValueAsString(
            CompetitionPropertiesRequest.example.copy(competitionCategory = competitionCategory?.let(UUID::fromString), setupTemplate = null, challengeConfig = null)
        )

    private fun sessionToken(header: String): String = Regex("\"token\"\\s*:\\s*\"([^\"]+)\"").find(header)!!.groupValues[1]

    private data class Account(val organizer: UUID?, val event: UUID?)

    private fun adminAt(organizer: UUID? = null, event: UUID? = null) = Account(organizer, event)

    /** Konto mit Admin-Rolle im gegebenen Kontext; liefert den Kopf `X-Api-Session`. */
    private fun session(account: Account) = Jooq.query {
        val user = UUID.randomUUID()
        execute(
            "insert into app_user (id, email, password, firstname, lastname, language, created_at, updated_at) values (?, ?, 'x', 'Fremd', 'Konto', 'de', now(), now())",
            user, "$user@example.org",
        )
        execute("insert into app_user_has_role (app_user, role) values (?, ?)", user, USER_ROLE)
        execute(
            "insert into app_user_has_role (app_user, role, organizer, event) values (?, ?, ?, ?)",
            user, ADMIN_ROLE, account.organizer, account.event,
        )
        val token = user.toString().replace("-", "").take(30)
        execute("insert into app_user_session (token, app_user, expires_at, created_at) values (?, ?, now() + interval '1 day', now())", token, user)
        """{"token":"$token"}"""
    }

    private fun seed() = Jooq.query {
        execute("insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Fremder Ausrichter', 'fremd', now(), now())", orgB)
        listOf(eventA1 to FIRST_ORGANIZER, eventA2 to FIRST_ORGANIZER, eventB1 to orgB).forEach { (id, org) ->
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'Regatta', ?, true, now(), now())", id, org)
        }

        fun one(name: String, sql: String, vararg args: Any?): UUID {
            val id = UUID.randomUUID()
            execute(sql, id, *args)
            objectsOfA[name] = id.toString()
            return id
        }

        // Katalog und Vorlagen von A
        one("feeId", "insert into fee (id, name, organizer, created_at, updated_at) values (?, 'Gebühr', ?, now(), now())", FIRST_ORGANIZER)
        one("competitionCategoryId", "insert into competition_category (id, name, organizer, created_at, updated_at) values (?, 'Kategorie', ?, now(), now())", FIRST_ORGANIZER)
        one("ratingCategoryId", "insert into rating_category (id, name, organizer, created_at, updated_at) values (?, 'Wertung', ?, now(), now())", FIRST_ORGANIZER)
        one("namedParticipantId", "insert into named_participant (id, name, organizer, created_at, updated_at) values (?, 'Ruderer', ?, now(), now())", FIRST_ORGANIZER)
        one("paceReferenceId", "insert into pace_reference (id, name, mode, reference_meters, organizer, created_at, updated_at) values (?, '500 m', 'TIME_PER_DISTANCE', 500, ?, now(), now())", FIRST_ORGANIZER)
        one("participantRequirementId", "insert into participant_requirement (id, name, optional, organizer, created_at, updated_at) values (?, 'Attest', false, ?, now(), now())", FIRST_ORGANIZER)
        one("workTypeId", "insert into work_type (id, name, min_user, organizer, created_at, updated_at) values (?, 'Aufbau', 1, ?, now(), now())", FIRST_ORGANIZER)
        one("startListConfigId", "insert into startlist_export_config (id, name, organizer, created_at, updated_at) values (?, 'Startliste', ?, now(), now())", FIRST_ORGANIZER)
        one("matchResultImportConfigId", "insert into match_result_import_config (id, name, col_team_registration_id, col_team_place, organizer, created_at, updated_at) values (?, 'Import', 'ID', 'Platz', ?, now(), now())", FIRST_ORGANIZER)
        val setupTemplate = one("competitionSetupTemplateId", "insert into competition_setup_template (id, name, organizer, created_at, updated_at) values (?, 'K.-o.', ?, now(), now())", FIRST_ORGANIZER)
        one("competitionTemplateId", "insert into competition_template (id, competition_setup_template, organizer, created_at, updated_at) values (?, ?, ?, now(), now())", setupTemplate, FIRST_ORGANIZER)
        one("documentTemplateId", "insert into document_template (id, name, organizer) values (?, 'Briefbogen', ?)", FIRST_ORGANIZER)
        one("gapDocumentTemplateId", "insert into gap_document_template (id, name, type, organizer) values (?, 'Urkunde', 'CERTIFICATE_OF_PARTICIPATION', ?)", FIRST_ORGANIZER)
        one("eventDocumentTypeId", "insert into event_document_type (id, name, required, confirmation_required, organizer, created_at, updated_at) values (?, 'Ausschreibung', false, false, ?, now(), now())", FIRST_ORGANIZER)
        one("bankAccountId", "insert into bank_account (id, holder, iban, bic, bank, organizer, created_at, updated_at) values (?, 'Verein', 'DE00', 'BIC', 'Bank', ?, now(), now())", FIRST_ORGANIZER)
        one("contactId", "insert into contact_information (id, name, address_zip, address_city, address_street, email, organizer, created_at, updated_at) values (?, 'Büro', '24937', 'Flensburg', 'Hafen 1', 'a@example.org', ?, now(), now())", FIRST_ORGANIZER)
        one(
            "invoiceId",
            "insert into invoice (id, invoice_number, filename, payment_due_by, payee_holder, payee_iban, payee_bic, payee_bank, contact_name, contact_zip, contact_city, contact_street, contact_email, organizer, created_at) " +
                "values (?, 'R-1', 'r-1.pdf', current_date, 'Verein', 'DE00', 'BIC', 'Bank', 'Büro', '24937', 'Flensburg', 'Hafen 1', 'a@example.org', ?, now())",
            FIRST_ORGANIZER,
        )
        one("roleId", "insert into role (id, name, static, organizer, created_at, updated_at) values (?, 'Eigene Rolle A', false, ?, now(), now())", FIRST_ORGANIZER)

        val club = UUID.randomUUID()
        execute("insert into club (id, name, created_at, updated_at) values (?, 'Ruderverein', now(), now())", club)
        val participant = UUID.randomUUID()
        execute("insert into participant (id, club, firstname, lastname, gender, year, created_at, updated_at) values (?, ?, 'R', 'V', 'F'::gender, 2000, now(), now())", participant, club)
        val provider = UUID.randomUUID()
        execute("insert into material_provider (id, name, created_at, updated_at) values (?, 'Bootsverleih', now(), now())", provider)
        val materialType = UUID.randomUUID()
        execute("insert into material_type (id, name, category, created_at, updated_at) values (?, 'Gig-Vierer', 'BOAT', now(), now())", materialType)

        // Objekte der Veranstaltung A1 (für Durchlauf 4) und A2 (für das Konto nur an A1)
        fun eventObjects(event: UUID, into: MutableMap<String, String>) {
            fun obj(name: String, sql: String, vararg args: Any?) {
                val id = UUID.randomUUID()
                execute(sql, id, *args)
                into[name] = id.toString()
            }
            obj("competitionId", "insert into competition (id, event, created_at, updated_at) values (?, ?, now(), now())", event)
            val properties = UUID.randomUUID()
            execute(
                "insert into competition_properties (id, competition, identifier, name) values (?, ?, '1', 'Rennen')",
                properties, UUID.fromString(into["competitionId"]),
            )
            // Objekte tief unter der Veranstaltung (Review B2): Ablauf, Lauf, Meldung, Boot im Lauf,
            // Notiz, Sequenz, Material-Angebot und -Anfrage, Slot, Schicht, Modus, Szene, Marke,
            // Geräte-Token, Check-in.
            execute("insert into competition_setup (competition_properties, created_at, updated_at) values (?, now(), now())", properties)
            obj("setupRoundId", "insert into competition_setup_round (id, competition_setup, name, required, use_default_seeding, places_option) values (?, ?, 'Vorlauf', true, true, 'EQUAL')", properties)
            obj("competitionMatchId", "insert into competition_setup_match (id, competition_setup_round, weighting, execution_order) values (?, ?, 1, 1)", UUID.fromString(into["setupRoundId"]))
            into["matchId"] = into["competitionMatchId"]!!
            execute("insert into competition_match (competition_setup_match, created_at, updated_at) values (?, now(), now())", UUID.fromString(into["matchId"]))
            obj("eventRegistrationId", "insert into event_registration (id, event, club, created_at, updated_at) values (?, ?, ?, now(), now())", event, club)
            obj("competitionRegistrationId", "insert into competition_registration (id, competition, event_registration, club, created_at, updated_at) values (?, ?, ?, ?, now(), now())", UUID.fromString(into["competitionId"]), UUID.fromString(into["eventRegistrationId"]), club)
            into["registrationId"] = into["competitionRegistrationId"]!!
            obj("competitionMatchTeamId", "insert into competition_match_team (id, competition_match, competition_registration, start_number, created_at, updated_at) values (?, ?, ?, 1, now(), now())", UUID.fromString(into["matchId"]), UUID.fromString(into["registrationId"]))
            into["teamId"] = into["competitionMatchTeamId"]!!
            obj("noteId", "insert into match_team_note (id, competition_match_team, note, created_at) values (?, ?, 'Notiz', now())", UUID.fromString(into["teamId"]))
            val station = UUID.randomUUID()
            execute("insert into timing_station (id, event, name, type, sorting, created_at, updated_at) values (?, ?, 'Ziel', 'FINISH', 2, now(), now())", station, event)
            obj("sequenceId", "insert into timing_start_sequence (id, event, station, mode, created_at, updated_at) values (?, ?, ?, 'MASS', now(), now())", event, station)
            obj("timeMarkId", "insert into timing_time_mark (id, event, station, timestamp_millis, created_at) values (?, ?, ?, 0, now())", event, station)
            obj("modeId", "insert into timing_mode (id, event, name, start_grouping, created_at, updated_at) values (?, ?, 'Modus', 'EINZEL', now(), now())", event)
            obj("tokenId", "insert into timing_device_token (id, event, station, name, token_hash, created_at) values (?, ?, ?, 'Gerät', ?, now())", event, station, UUID.randomUUID().toString())
            obj("sceneId", "insert into stream_scene (id, event, name, created_at, updated_at) values (?, ?, 'Szene', now(), now())", event)
            obj("slotId", "insert into event_schedule_slot (id, event, name, start_time, created_at, updated_at) values (?, ?, 'Pause', now(), now(), now())", event)
            obj("workshiftId", "insert into work_shift (id, event, work_type, time_from, time_to, min_user, created_at, updated_at) values (?, ?, ?, now(), now(), 1, now(), now())", event, UUID.fromString(objectsOfA["workTypeId"]))
            obj("trackingId", "insert into participant_tracking (id, event, participant, scan_type, scanned_at) values (?, ?, ?, 'ENTRY', now())", event, participant)
            execute("insert into event_has_material_provider (event, material_provider, created_at, updated_at) values (?, ?, now(), now())", event, provider)
            obj("offerId", "insert into material_offer (id, event, material_provider, material_type, created_at, updated_at) values (?, ?, ?, ?, now(), now())", event, provider, materialType)
            obj("requestId", "insert into material_request (id, material_offer, competition_registration, count, status, requested_at, created_at, updated_at) values (?, ?, ?, 1, 'REQUESTED', now(), now(), now())", UUID.fromString(into["offerId"]), UUID.fromString(into["registrationId"]))
            obj("eventDayId", "insert into event_day (id, event, date, created_at, updated_at) values (?, ?, current_date, now(), now())", event)
            obj("eventDocumentId", "insert into event_document (id, event, name, created_at, updated_at) values (?, ?, 'Dokument', now(), now())", event)
            obj("taskId", "insert into task (id, event, name, created_at, updated_at) values (?, ?, 'Aufgabe', now(), now())", event)
            obj("boardId", "insert into board (id, event_id, name, config, created_at, updated_at) values (?, ?, 'Board', '{}'::jsonb, now(), now())", event)
            obj("stationId", "insert into timing_station (id, event, name, type, sorting, created_at, updated_at) values (?, ?, 'Start', 'START', 1, now(), now())", event)
            obj("toneSetId", "insert into timing_tone_set (id, event, name, created_at, updated_at) values (?, ?, 'Töne', now(), now())", event)
            obj("raceId", "insert into raceclocker_race (id, event, name, results_url, position, created_at, updated_at) values (?, ?, 'Rennen', 'https://example.org', 1, now(), now())", event)
            val qr = "qr-$event"
            execute("insert into qr_codes (id, qr_code_id, app_user, event, created_at) values (?, ?, '00000000-0000-0000-0000-000000000000', ?, now())", UUID.randomUUID(), qr, event)
            into["qrCodeId"] = qr
            into["qrCode"] = qr
        }
        eventObjects(eventA1, objectsOfA)
        eventObjects(eventA2, objectsOfA2)
    }
}
