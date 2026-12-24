package de.lambda9.ready2race.backend.app.material.boundary

import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.app.material.control.EventHasMaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.control.MaterialProviderRepo
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderByOrganizerRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderClaimSendRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderMergeRequest
import de.lambda9.ready2race.backend.calls.requests.checkCallbackUrl
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.ready2race.backend.app.auth.boundary.OwnAccess

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.material.entity.MaterialAssignmentsRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialDamageSort
import de.lambda9.ready2race.backend.app.material.entity.MaterialDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialError
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialInvitationResponseRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemSort
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDecisionRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferDemandRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialParty
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeActor
import de.lambda9.ready2race.backend.app.organizer.boundary.OrganizerContext
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderSort
import de.lambda9.ready2race.backend.app.material.entity.MaterialRequestsUpsertRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeSort
import de.lambda9.ready2race.backend.app.material.entity.SetRequestsClosedRequest
import de.lambda9.ready2race.backend.calls.requests.RequestError
import de.lambda9.ready2race.backend.calls.requests.authenticate
import de.lambda9.ready2race.backend.calls.requests.authenticateAll
import de.lambda9.ready2race.backend.calls.requests.authenticateAny
import de.lambda9.ready2race.backend.calls.requests.hasPrivilege
import de.lambda9.ready2race.backend.calls.requests.optionalQueryParam
import de.lambda9.ready2race.backend.calls.requests.pagination
import de.lambda9.ready2race.backend.calls.requests.pathParam
import de.lambda9.ready2race.backend.calls.requests.queryParam
import de.lambda9.ready2race.backend.calls.requests.receiveKIO
import de.lambda9.ready2race.backend.calls.requests.receiveNullableKIO
import de.lambda9.ready2race.backend.calls.requests.requireInContext
import de.lambda9.ready2race.backend.calls.requests.receiveUploads
import de.lambda9.ready2race.backend.calls.responses.ToApiError
import de.lambda9.ready2race.backend.calls.responses.respondComprehension
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.parsing.Parser.Companion.uuid
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.andThen
import io.ktor.http.HttpHeaders
import io.ktor.server.application.ApplicationCall
import io.ktor.server.plugins.ratelimit.RateLimitName
import io.ktor.server.plugins.ratelimit.rateLimit
import io.ktor.server.routing.Route
import io.ktor.server.routing.delete
import io.ktor.server.routing.get
import io.ktor.server.routing.post
import io.ktor.server.routing.put
import io.ktor.server.routing.route
import java.util.UUID

fun Route.material() {
    route("/materialProvider") {

        get {
            call.respondComprehension {
                !authenticate(Privilege.ReadMaterialGlobal)
                val params = !pagination<MaterialProviderSort>()
                MaterialService.pageProviders(params)
            }
        }

        post {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateMaterialGlobal)
                val body = !receiveKIO(MaterialProviderRequest.example)
                MaterialService.addProvider(body, user.id!!)
            }
        }

        route("/{providerId}") {

            get {
                call.respondComprehension {
                    val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.MATERIAL)
                    val id = !pathParam("providerId", uuid)
                    !OwnAccess.requireProvider(user, scope, id)
                    MaterialService.getProvider(id)
                }
            }

            put {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateMaterialGlobal)
                    val id = !pathParam("providerId", uuid)
                    val body = !receiveKIO(MaterialProviderRequest.example)
                    MaterialService.updateProvider(id, body, user.id!!)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateMaterialGlobal)
                    val id = !pathParam("providerId", uuid)
                    MaterialService.deleteProvider(id)
                }
            }

            // Betreiber führen zwei Anbieter zusammen (ADR-0142): Dieser geht im Ziel auf. Die Vorschau nennt,
            // was wandert und was es verhindert.
            get("/merge") {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateMaterialGlobal)
                    val providerId = !pathParam("providerId", uuid)
                    val into = !queryParam("into", uuid)
                    MaterialProviderClaimService.mergePreview(providerId, into)
                }
            }

            post("/merge") {
                call.respondComprehension {
                    val user = !authenticate(Privilege.UpdateMaterialGlobal)
                    val providerId = !pathParam("providerId", uuid)
                    val body = !receiveKIO(MaterialProviderMergeRequest.example)
                    MaterialProviderClaimService.merge(providerId, body.into, user.id!!)
                }
            }

            route("/item") {

                get {
                    call.respondComprehension {
                        val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.MATERIAL)
                        val providerId = !pathParam("providerId", uuid)
                        !OwnAccess.requireProvider(user, scope, providerId)
                        val params = !pagination<MaterialItemSort>()
                        MaterialService.pageItems(providerId, params)
                    }
                }

                // Stücke legt der Anbieter an - und der Ausrichter für einen Anbieter, den er angelegt hat und
                // noch vertritt (ADR-0142): Ohne Stücke könnte er dort nichts zuteilen.
                post {
                    call.respondComprehension {
                        val providerId = !pathParam("providerId", uuid)
                        val user = !call.authenticateRepresenting(providerId, eventId = null)
                        val body = !receiveKIO(MaterialItemRequest.example)
                        MaterialService.addItem(providerId, body, user.id!!)
                    }
                }

                route("/{itemId}") {

                    put {
                        call.respondComprehension {
                            val providerId = !pathParam("providerId", uuid)
                            val user = !call.authenticateRepresenting(providerId, eventId = null)
                            val itemId = !pathParam("itemId", uuid)
                            val body = !receiveKIO(MaterialItemRequest.example)
                            MaterialService.updateItem(providerId, itemId, body, user.id!!)
                        }
                    }

                    delete {
                        call.respondComprehension {
                            val providerId = !pathParam("providerId", uuid)
                            !call.authenticateRepresenting(providerId, eventId = null)
                            val itemId = !pathParam("itemId", uuid)
                            MaterialService.deleteItem(providerId, itemId)
                        }
                    }
                }
            }

            // Veranstaltungswahl des Anbieters - zu welchen Veranstaltungen ist er eingeladen.
            route("/event") {

                get {
                    call.respondComprehension {
                        val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.MATERIAL)
                        val providerId = !pathParam("providerId", uuid)
                        !OwnAccess.requireProvider(user, scope, providerId)
                        MaterialService.getProviderEvents(providerId)
                    }
                }
            }

            // Schadensakte des Anbieters, veranstaltungsübergreifend (Task 5.1).
            route("/damage") {

                get {
                    call.respondComprehension {
                        val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.MATERIAL)
                        val providerId = !pathParam("providerId", uuid)
                        !OwnAccess.requireProvider(user, scope, providerId)
                        val params = !pagination<MaterialDamageSort>()
                        val eventId = !optionalQueryParam("eventId", uuid)
                        val itemId = !optionalQueryParam("itemId", uuid)
                        MaterialService.pageDamages(providerId, params, eventId, itemId)
                    }
                }

                post {
                    call.respondComprehension {
                        val (user, scope) = !authenticate(Privilege.Action.UPDATE, Privilege.Resource.MATERIAL)
                        val providerId = !pathParam("providerId", uuid)
                        !OwnAccess.requireProvider(user, scope, providerId)
                        val body = !receiveKIO(MaterialDamageRequest.example)
                        MaterialService.addDamage(providerId, body, user.id!!)
                    }
                }

                route("/{damageId}") {

                    get {
                        call.respondComprehension {
                            val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.MATERIAL)
                            val providerId = !pathParam("providerId", uuid)
                            !OwnAccess.requireProvider(user, scope, providerId)
                            val damageId = !pathParam("damageId", uuid)
                            MaterialService.getDamage(providerId, damageId)
                        }
                    }

                    put {
                        call.respondComprehension {
                            val (user, scope) = !authenticate(Privilege.Action.UPDATE, Privilege.Resource.MATERIAL)
                            val providerId = !pathParam("providerId", uuid)
                            !OwnAccess.requireProvider(user, scope, providerId)
                            val damageId = !pathParam("damageId", uuid)
                            val body = !receiveKIO(MaterialDamageRequest.example)
                            MaterialService.updateDamage(providerId, damageId, body, user.id!!)
                        }
                    }

                    // Erst anmelden und die Zuständigkeit prüfen, dann lesen (`receiveUploads`):
                    // sonst landet der Körper eines anonymen oder fremden Aufrufers komplett im
                    // Speicher, bevor er abgewiesen wird.
                    post("/photo") {
                        call.respondComprehension {
                            val (user, scope) = !authenticate(Privilege.Action.UPDATE, Privilege.Resource.MATERIAL)
                            val providerId = !pathParam("providerId", uuid)
                            !OwnAccess.requireProvider(user, scope, providerId)
                            val damageId = !pathParam("damageId", uuid)
                            // Grenzen schon beim Lesen (je Datei 10 MB, je Anfrage
                            // MATERIAL_PHOTOS_MAX_TOTAL_BYTES): Darüber endet das Lesen sofort, und
                            // der Fehler ist derselbe wie bei der Prüfung im Service.
                            val upload = !receiveUploads(
                                maxFiles = MATERIAL_PHOTOS_PER_UPLOAD,
                                maxFileBytes = MATERIAL_PHOTO_MAX_BYTES,
                                maxTotalBytes = MATERIAL_PHOTOS_MAX_TOTAL_BYTES,
                            ).mapError<ToApiError> { if (it == RequestError.File.TooLarge) MaterialError.PhotoTooLarge else it }
                            MaterialService.addPhotos(providerId, damageId, upload.files)
                        }
                    }
                }
            }

            route("/photo/{photoId}") {

                get {
                    call.respondComprehension {
                        val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.MATERIAL)
                        val providerId = !pathParam("providerId", uuid)
                        !OwnAccess.requireProvider(user, scope, providerId)
                        val photoId = !pathParam("photoId", uuid)
                        MaterialService.getPhoto(providerId, photoId)
                    }
                }

                delete {
                    call.respondComprehension {
                        val (user, scope) = !authenticate(Privilege.Action.UPDATE, Privilege.Resource.MATERIAL)
                        val providerId = !pathParam("providerId", uuid)
                        !OwnAccess.requireProvider(user, scope, providerId)
                        val photoId = !pathParam("photoId", uuid)
                        MaterialService.deletePhoto(providerId, photoId)
                    }
                }
            }
        }
    }

    route("/materialType") {

        get {
            call.respondComprehension {
                // Lesen der Arten auch mit dem Recht der Planung (Bedarf im Wettkampf-Dialog,
                // Befund R-45) und mit „Veranstaltung einrichten“ (Bedarf an einen Anbieter melden,
                // ADR-0142) - wie andere Kataloge im Veranstaltungskontext über `?event=`.
                val user = !authenticateAny(Privilege.ReadMaterialOwn, Privilege.UpdateCompetitionGlobal, Privilege.UpdateEventGlobal, Privilege.UpdateTemplateGlobal)
                val params = !pagination<MaterialTypeSort>()
                MaterialService.pageTypes(params, !typeActor(user))
            }
        }

        // Ein Katalog für alle (ADR-0142, Stufe 4): Anlegen dürfen Betreiber, Anbieter und Ausrichter
        // (UPDATE EVENT an der Veranstaltung über `?event=`, UPDATE TEMPLATE beim Ausrichter).
        post {
            call.respondComprehension {
                val user = !authenticateAny(*typeWriters)
                val body = !receiveKIO(MaterialTypeRequest.example)
                MaterialService.addType(body, user.id!!, !typeActor(user))
            }
        }

        route("/{typeId}") {

            put {
                call.respondComprehension {
                    val user = !authenticateAny(*typeWriters)
                    val id = !pathParam("typeId", uuid)
                    val body = !receiveKIO(MaterialTypeRequest.example)
                    MaterialService.updateType(id, body, user.id!!, !typeActor(user))
                }
            }

            delete {
                call.respondComprehension {
                    val user = !authenticateAny(*typeWriters)
                    val id = !pathParam("typeId", uuid)
                    MaterialService.deleteType(id, !typeActor(user))
                }
            }
        }
    }
}

/** Wer Materialarten anlegt: Anbieter (und Betreiber), wer eine Veranstaltung einrichtet, wer die Kataloge des Ausrichters pflegt. */
private val typeWriters = arrayOf(Privilege.UpdateMaterialOwn, Privilege.UpdateEventGlobal, Privilege.UpdateTemplateGlobal)

/**
 * Als wer das Konto im Katalog der Materialarten handelt: Betreiber (UPDATE MATERIAL plattformweit),
 * Anbieter (UPDATE MATERIAL am eigenen Anbieter), Ausrichter (UPDATE EVENT an der Veranstaltung der
 * Anfrage oder UPDATE TEMPLATE beim Ausrichter), sonst niemand. Wer Anbieter und Ausrichter zugleich
 * ist, legt als Anbieter an - die Art reist dann mit seiner Flotte.
 */
private fun typeActor(user: AppUserWithPrivilegesRecord): App<Nothing, MaterialTypeActor> = KIO.comprehension {
    val provider = user.materialProvider
    when {
        user.hasPrivilege(Privilege.UpdateMaterialGlobal) -> KIO.ok(MaterialTypeActor.Operator)
        user.hasPrivilege(Privilege.UpdateMaterialOwn) && provider != null -> KIO.ok(MaterialTypeActor.Provider(provider))
        user.hasPrivilege(Privilege.UpdateEventGlobal) || user.hasPrivilege(Privilege.UpdateTemplateGlobal) -> {
            val organizer = !OrganizerContext.ofRequestOrNull()
            KIO.ok(organizer?.let { MaterialTypeActor.Organizer(it) } ?: MaterialTypeActor.None)
        }
        else -> KIO.ok(MaterialTypeActor.None)
    }
}

/**
 * "ODER zweier Rechte" der lesenden Routen an der Veranstaltung: Wer die Veranstaltung voll liest
 * (READ EVENT im Kontext, der Ausrichter), liest jeden ihrer Anbieter; sonst gilt READ MATERIAL und bei
 * OWN nur der eigene Anbieter. Ein plattformweites READ MATERIAL liest wie bisher jeden Anbieter.
 */
private fun requireOwnProviderUnlessEventReader(user: AppUserWithPrivilegesRecord, providerId: UUID): App<AuthError, Unit> =
    if (user.hasPrivilege(Privilege.ReadEventGlobal) || user.hasPrivilege(Privilege.ReadMaterialGlobal)) KIO.unit
    else OwnAccess.requireProvider(user, Privilege.Scope.OWN, providerId)

/**
 * Liest das Konto als Anbieter (eigenes Konto oder Betreiber mit READ MATERIAL) oder als Ausrichter? Der
 * Ausrichter sieht von der Flotte und der Schadensakte nur, was seine Veranstaltung betrifft.
 */
private fun AppUserWithPrivilegesRecord.readsAsProvider(providerId: UUID): Boolean =
    hasPrivilege(Privilege.ReadMaterialGlobal) || (hasPrivilege(Privilege.ReadMaterialOwn) && materialProvider == providerId)

/**
 * Wer an der Veranstaltung für diesen Anbieter handelt (ADR-0142, Stufe 4): Anfragen entscheiden, Stücke
 * zuteilen und die Vergabe schließen dürfen der Anbieter selbst (UPDATE MATERIAL, OWN am eigenen Anbieter)
 * und der Ausrichter der Veranstaltung (UPDATE EVENT im Kontext). Das eigene Konto des Anbieters handelt
 * immer als Anbieter; wer die Veranstaltung einrichtet, als Ausrichter - auch ein Betreiber, der beides
 * dürfte. Ein plattformweites UPDATE MATERIAL ohne Recht an der Veranstaltung zählt zur Seite des Anbieters.
 */
private fun ApplicationCall.authenticateActing(providerId: UUID): App<AuthError, Pair<AppUserWithPrivilegesRecord, MaterialParty>> =
    authenticateAny(Privilege.UpdateMaterialOwn, Privilege.UpdateEventGlobal).andThen { user ->
        when {
            user.hasPrivilege(Privilege.UpdateMaterialOwn) && user.materialProvider == providerId ->
                KIO.ok(user to MaterialParty.PROVIDER)
            user.hasPrivilege(Privilege.UpdateEventGlobal) -> KIO.ok(user to MaterialParty.ORGANIZER)
            user.hasPrivilege(Privilege.UpdateMaterialGlobal) -> KIO.ok(user to MaterialParty.PROVIDER)
            else -> KIO.fail(AuthError.PrivilegeMissing)
        }
    }

/**
 * Wer für den Anbieter schreibt, was sonst nur er selbst schreibt (Angebote, Stücke; ADR-0142, Stufe 4): der
 * Anbieter und der Betreiber wie bisher - und der Ausrichter, solange er den Anbieter **vertritt**: Er hat ihn
 * angelegt, und der Kontakt hat ihn noch nicht übernommen. An einer Veranstaltung zählt ihr Ausrichter, sonst
 * der Ausrichter der Anfrage; ein Konto nur an einer Veranstaltung (`?event=`) vertritt nur Anbieter, die dort
 * eingeladen sind, nicht die der anderen Veranstaltungen desselben Ausrichters. Mit der Übernahme endet das Vertreten; entscheiden und zuteilen darf der
 * Ausrichter an seiner Veranstaltung weiter ([authenticateActing]).
 */
private fun ApplicationCall.authenticateRepresenting(providerId: UUID, eventId: UUID?): App<AuthError, AppUserWithPrivilegesRecord> =
    authenticateActing(providerId).andThen { (user, party) ->
        if (party == MaterialParty.PROVIDER) {
            KIO.ok(user)
        } else {
            KIO.comprehension {
                val organizer =
                    if (eventId != null) !MaterialProviderRepo.organizerOfEvent(eventId).orDie()
                    else !OrganizerContext.ofRequestOrNull()
                val managed = !MaterialProviderRepo.managedBy(providerId, organizer).orDie()
                val atEvent = eventId ?: ((!OrganizerContext.requestContext()) as? RequestContext.Event)?.id
                val represents = managed && (atEvent == null || !EventHasMaterialProviderRepo.exists(atEvent, providerId).orDie())
                if (represents || user.hasPrivilege(Privilege.UpdateMaterialGlobal)) KIO.ok(user)
                else KIO.fail(AuthError.PrivilegeMissing)
            }
        }
    }

/** Der Übernahme-Link eines Anbieters (ADR-0142): ansehen und bestätigen kann nur ein angemeldetes Konto. */
fun Route.materialProviderClaim() {
    route("/materialProviderClaim/{claimToken}") {
        get {
            call.respondComprehension {
                !authenticate()
                val token = !pathParam("claimToken")
                MaterialProviderClaimService.preview(token)
            }
        }

        post("/confirm") {
            call.respondComprehension {
                val user = !authenticate()
                val token = !pathParam("claimToken")
                MaterialProviderClaimService.confirm(token, user.id!!)
            }
        }
    }
}

/**
 * Einladung, Freigabe und Angebote je Veranstaltung - eingehängt in `event.kt` unter
 * `route("/{eventId}")`, Muster `eventDocument()`.
 */
fun Route.eventMaterial() {
    route("/materialProvider") {

        // Der Ausrichter sieht alle Anbieter seiner Veranstaltung, ein Anbieter-Konto nur die eigene
        // Zeile (ADR-0142): Beide Seiten lesen den Stand an derselben Stelle.
        get {
            call.respondComprehension {
                val user = !authenticateAny(Privilege.ReadEventGlobal, Privilege.ReadMaterialOwn)
                val eventId = !pathParam("eventId", uuid)
                val all = user.hasPrivilege(Privilege.ReadEventGlobal) || user.hasPrivilege(Privilege.ReadMaterialGlobal)
                MaterialService.getEventProviders(
                    eventId,
                    onlyProvider = user.materialProvider.takeIf { !all },
                    restricted = !all,
                    showClaimEmail = user.hasPrivilege(Privilege.UpdateEventGlobal),
                )
            }
        }

        // Auswahl für „Anbieter einladen“ (ADR-0119): wer die Veranstaltung einrichtet, sieht alle Anbieter
        // mit Kennung und Name - ohne das Plattform-Recht READ MATERIAL, das an einer Veranstaltung nie wirkt.
        get("/candidates") {
            call.respondComprehension {
                !authenticate(Privilege.UpdateEventGlobal)
                val eventId = !pathParam("eventId", uuid)
                MaterialService.getProviderCandidates(eventId)
            }
        }

        // Neuer Anbieter durch den Ausrichter (ADR-0142): anlegen, einladen und den Übernahme-Link schicken.
        post {
            call.respondComprehension {
                val user = !authenticate(Privilege.UpdateEventGlobal)
                val eventId = !pathParam("eventId", uuid)
                val body = !receiveKIO(MaterialProviderByOrganizerRequest.example)
                !checkCallbackUrl(body.callbackUrl)
                MaterialProviderClaimService.createByOrganizer(eventId, body, user.id!!)
            }
        }

        route("/{providerId}") {

            // „Link erneut senden“ und „Link zurückziehen“ für einen Anbieter, den dieser Ausrichter angelegt
            // hat. Je Anbieter begrenzt (Requests.kt): Erneut senden darf keine Adresse fluten.
            rateLimit(RateLimitName("materialProviderClaim")) {
                post("/claim") {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateEventGlobal)
                        val eventId = !pathParam("eventId", uuid)
                        val providerId = !pathParam("providerId", uuid)
                        val body = !receiveKIO(MaterialProviderClaimSendRequest.example)
                        !checkCallbackUrl(body.callbackUrl)
                        MaterialProviderClaimService.resend(eventId, providerId, body, user.id!!)
                    }
                }
            }

            delete("/claim") {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateEventGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    MaterialProviderClaimService.withdraw(eventId, providerId)
                }
            }

            put {
                call.respondComprehension {
                    // Anbieter einladen ist eine Entscheidung über die Veranstaltung wie das Team
                    // (ADR-0117): UPDATE EVENT. Das frühere Zusatzrecht READ MATERIAL ist ein
                    // Plattform-Recht und wirkte an einer Veranstaltung nie; die Auswahl liefert ab B3b
                    // eine eigene Kandidatenliste. Ausladen ebenso.
                    val user = !authenticate(Privilege.UpdateEventGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    // Der Rumpf darf fehlen: nur der optionale Text an den Anbieter (ADR-0142).
                    val hasBody = call.request.headers[HttpHeaders.ContentType] != null
                    val body = if (hasBody) !receiveNullableKIO(MaterialInvitationRequest.example) else null
                    MaterialPartiesService.invite(eventId, providerId, body?.message, user.id!!)
                }
            }

            delete {
                call.respondComprehension {
                    !authenticate(Privilege.UpdateEventGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    MaterialService.uninviteProvider(eventId, providerId)
                }
            }

            // Der Anbieter beantwortet die Einladung: annehmen oder ablehnen (ADR-0142). OWN wirkt hier,
            // solange die Einladung wartet oder angenommen ist (`Access.applies`).
            put("/invitation") {
                call.respondComprehension {
                    val (user, scope) = !authenticate(Privilege.Action.UPDATE, Privilege.Resource.MATERIAL)
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    !OwnAccess.requireProvider(user, scope, providerId)
                    val body = !receiveKIO(MaterialInvitationResponseRequest.example)
                    MaterialPartiesService.answerInvitation(eventId, providerId, body, user.id!!)
                }
            }

            // Die Vergabe schließt der Anbieter oder, an seiner Veranstaltung, der Ausrichter (ADR-0142).
            put("/requestsClosed") {
                call.respondComprehension {
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    val (user, party) = !call.authenticateActing(providerId)
                    val body = !receiveKIO(SetRequestsClosedRequest.example)
                    MaterialService.setRequestsClosed(eventId, providerId, body.requestsClosed, user.id!!, party)
                }
            }

            route("/offer") {

                get {
                    call.respondComprehension {
                        // "ODER zweier Rechte": Veranstalter (READ EVENT GLOBAL) oder der eigene
                        // Anbieter (READ MATERIAL OWN) dürfen die Angebote sehen - die OWN-Prüfung
                        // greift nur, wenn das globale Recht fehlt.
                        val user = !authenticateAny(Privilege.ReadMaterialOwn, Privilege.ReadEventGlobal)
                        val eventId = !pathParam("eventId", uuid)
                        val providerId = !pathParam("providerId", uuid)
                        !requireOwnProviderUnlessEventReader(user, providerId)
                        MaterialService.listOffers(eventId, providerId)
                    }
                }

                // Angebote schreibt der Anbieter - und der Ausrichter, solange er den Anbieter vertritt
                // (von ihm angelegt, noch nicht übernommen; ADR-0142).
                post {
                    call.respondComprehension {
                        val eventId = !pathParam("eventId", uuid)
                        val providerId = !pathParam("providerId", uuid)
                        val user = !call.authenticateRepresenting(providerId, eventId)
                        val body = !receiveKIO(MaterialOfferRequest.example)
                        MaterialService.addOffer(eventId, providerId, body, user.id!!)
                    }
                }

                route("/{offerId}") {

                    put {
                        call.respondComprehension {
                            val eventId = !pathParam("eventId", uuid)
                            val providerId = !pathParam("providerId", uuid)
                            val user = !call.authenticateRepresenting(providerId, eventId)
                            val offerId = !pathParam("offerId", uuid)
                            val body = !receiveKIO(MaterialOfferRequest.example)
                            MaterialService.updateOffer(eventId, providerId, offerId, body, user.id!!)
                        }
                    }

                    delete {
                        call.respondComprehension {
                            val eventId = !pathParam("eventId", uuid)
                            val providerId = !pathParam("providerId", uuid)
                            !call.authenticateRepresenting(providerId, eventId)
                            val offerId = !pathParam("offerId", uuid)
                            MaterialService.deleteOffer(eventId, providerId, offerId)
                        }
                    }

                    // Der Anbieter beantwortet einen Bedarf des Ausrichters: Zusage (mit eigenen Zahlen)
                    // oder Ablehnung (ADR-0142). Solange der Ausrichter ihn vertritt, beantwortet er ihn selbst.
                    put("/decision") {
                        call.respondComprehension {
                            val eventId = !pathParam("eventId", uuid)
                            val providerId = !pathParam("providerId", uuid)
                            val user = !call.authenticateRepresenting(providerId, eventId)
                            val offerId = !pathParam("offerId", uuid)
                            val body = !receiveKIO(MaterialOfferDecisionRequest.example)
                            MaterialPartiesService.decideOffer(eventId, providerId, offerId, body, user.id!!)
                        }
                    }
                }
            }

            // Bedarf des Ausrichters an diesen Anbieter (ADR-0142): ein Angebot im Zustand PROPOSED, das
            // der Anbieter zusagt oder ablehnt. Melden, ändern und löschen ist eine Entscheidung über die
            // Veranstaltung wie das Einladen: UPDATE EVENT.
            route("/demand") {

                post {
                    call.respondComprehension {
                        val user = !authenticate(Privilege.UpdateEventGlobal)
                        val eventId = !pathParam("eventId", uuid)
                        val providerId = !pathParam("providerId", uuid)
                        val body = !receiveKIO(MaterialOfferDemandRequest.example)
                        MaterialPartiesService.addDemand(eventId, providerId, body, user.id!!)
                    }
                }

                route("/{offerId}") {

                    put {
                        call.respondComprehension {
                            val user = !authenticate(Privilege.UpdateEventGlobal)
                            val eventId = !pathParam("eventId", uuid)
                            val providerId = !pathParam("providerId", uuid)
                            val offerId = !pathParam("offerId", uuid)
                            val body = !receiveKIO(MaterialOfferDemandRequest.example)
                            MaterialPartiesService.updateDemand(eventId, providerId, offerId, body, user.id!!)
                        }
                    }

                    delete {
                        call.respondComprehension {
                            !authenticate(Privilege.UpdateEventGlobal)
                            val eventId = !pathParam("eventId", uuid)
                            val providerId = !pathParam("providerId", uuid)
                            val offerId = !pathParam("offerId", uuid)
                            MaterialPartiesService.deleteDemand(eventId, providerId, offerId)
                        }
                    }
                }
            }

            // Übersicht, Entscheidung und Zuteilung - das Anbieter-Dashboard für diese Veranstaltung.
            // Der Ausrichter liest alles, was seine Veranstaltung betrifft (ADR-0142): READ EVENT voll im
            // Kontext genügt, der Anbieter liest mit READ MATERIAL am eigenen Anbieter.
            get("/overview") {
                call.respondComprehension {
                    val user = !authenticateAny(Privilege.ReadMaterialOwn, Privilege.ReadEventGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    !requireOwnProviderUnlessEventReader(user, providerId)
                    MaterialService.getOverview(eventId, providerId, asProvider = user.readsAsProvider(providerId))
                }
            }

            // Schäden dieser Veranstaltung samt Fotos, lesend auch für den Ausrichter (ADR-0142). Die
            // Schadensakte selbst (anlegen, ändern, Fotos) bleibt unter /materialProvider beim Anbieter.
            get("/damage") {
                call.respondComprehension {
                    val user = !authenticateAny(Privilege.ReadMaterialOwn, Privilege.ReadEventGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    !requireOwnProviderUnlessEventReader(user, providerId)
                    val params = !pagination<MaterialDamageSort>()
                    MaterialService.pageEventDamages(eventId, providerId, params, asProvider = user.readsAsProvider(providerId))
                }
            }

            get("/damagePhoto/{photoId}") {
                call.respondComprehension {
                    val user = !authenticateAny(Privilege.ReadMaterialOwn, Privilege.ReadEventGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    !requireOwnProviderUnlessEventReader(user, providerId)
                    val photoId = !pathParam("photoId", uuid)
                    MaterialService.getEventPhoto(eventId, providerId, photoId, asProvider = user.readsAsProvider(providerId))
                }
            }

            route("/request/{requestId}") {

                // Entscheiden und zuteilen: der Anbieter oder der Ausrichter für ihn (ADR-0142). Wer es
                // war, steht an der Anfrage.
                put("/decision") {
                    call.respondComprehension {
                        val eventId = !pathParam("eventId", uuid)
                        val providerId = !pathParam("providerId", uuid)
                        val (user, party) = !call.authenticateActing(providerId)
                        val requestId = !pathParam("requestId", uuid)
                        val body = !receiveKIO(MaterialDecisionRequest.example)
                        MaterialService.decideRequest(eventId, providerId, requestId, body, user.id!!, party)
                    }
                }

                put("/assignments") {
                    call.respondComprehension {
                        val eventId = !pathParam("eventId", uuid)
                        val providerId = !pathParam("providerId", uuid)
                        val (user, party) = !call.authenticateActing(providerId)
                        val requestId = !pathParam("requestId", uuid)
                        val body = !receiveKIO(MaterialAssignmentsRequest.example)
                        // Objekte im Rumpf gehören zur Veranstaltung des Pfads (ADR-0115).
                        !requireInContext("matchId" to body.assignments.mapNotNull { it.competitionMatch })
                        MaterialService.setAssignments(eventId, providerId, requestId, body, user.id!!, party)
                    }
                }
            }

            // Abrechnung als Export, für den Anbieter und den Ausrichter (ADR-0142): kein Rechnungslauf.
            get("/billing/csv") {
                call.respondComprehension {
                    val user = !authenticateAny(Privilege.ReadMaterialOwn, Privilege.ReadEventGlobal)
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    !requireOwnProviderUnlessEventReader(user, providerId)
                    MaterialService.billingCsv(eventId, providerId)
                }
            }

            // Schadensakte dieser Veranstaltung als CSV (Task 5.1).
            get("/damage/csv") {
                call.respondComprehension {
                    val (user, scope) = !authenticate(Privilege.Action.READ, Privilege.Resource.MATERIAL)
                    val eventId = !pathParam("eventId", uuid)
                    val providerId = !pathParam("providerId", uuid)
                    !OwnAccess.requireProvider(user, scope, providerId)
                    MaterialService.damagesCsv(eventId, providerId)
                }
            }
        }
    }

    // Anfragen einer Meldung - nicht unter /materialProvider, weil OWN hier den Verein des
    // Nutzers meint (wie bei competitionRegistration), nicht dessen Materialanbieter.
    route("/competitionRegistration/{competitionRegistrationId}/materialRequests") {

        put {
            call.respondComprehension {
                val (user, scope) = !authenticate(Privilege.Action.UPDATE, Privilege.Resource.REGISTRATION)
                val eventId = !pathParam("eventId", uuid)
                val competitionRegistrationId = !pathParam("competitionRegistrationId", uuid)
                val body = !receiveKIO(MaterialRequestsUpsertRequest.example)
                MaterialService.setRequestsForRegistration(eventId, competitionRegistrationId, scope to user.club, body.offerIds, user.id!!)
            }
        }
    }
}
