package de.lambda9.ready2race.backend.app.material

import de.lambda9.ready2race.backend.app.JEnv
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.material.boundary.MaterialService
import de.lambda9.ready2race.backend.app.material.entity.MaterialCategory
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialOfferRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialTypeRequest
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.MATERIAL_PROVIDER_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_HAS_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.EMAIL
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT_HAS_MATERIAL_PROVIDER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_ITEM
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_OFFER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_PROVIDER
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_PROVIDER_CLAIM
import de.lambda9.ready2race.testing.TestApplicationComprehensionScope
import de.lambda9.ready2race.testing.loginWith
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.client.request.*
import io.ktor.http.*
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertNotNull
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Neuer Anbieter durch den Ausrichter (ADR-0142, Stufe 4): Der Ausrichter legt ihn an seiner Veranstaltung an
 * und vertritt ihn, bis der Kontakt ihn über den Link mit seinem Konto übernommen hat. Bis dahin sehen ihn
 * nur dieser Ausrichter und die Betreiber. Betreiber führen Dubletten zusammen.
 */
class MaterialProviderByOrganizerTest {

    private val idPattern = Regex("[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")

    private fun body(name: String, email: String) =
        """{"name":"$name","contactName":"Erika Muster","contactEmail":"$email","message":"Zehn Gig-Vierer bitte.","callbackUrl":"http://localhost/materialProviderClaim/","language":"DE"}"""

    private fun TestApplicationComprehensionScope<JEnv>.tokenOf(providerId: UUID): String? =
        !Jooq.query {
            select(MATERIAL_PROVIDER_CLAIM.TOKEN).from(MATERIAL_PROVIDER_CLAIM)
                .where(MATERIAL_PROVIDER_CLAIM.MATERIAL_PROVIDER.eq(providerId)).fetchOne()?.value1()
        }

    private suspend fun TestApplicationComprehensionScope<JEnv>.createProvider(session: String, eventId: UUID, name: String, email: String): UUID {
        val (status, created) = call(session, HttpMethod.Post, "/api/event/$eventId/materialProvider", body(name, email))
        assertEquals(HttpStatusCode.Created, status, created)
        return UUID.fromString(assertNotNull(idPattern.find(created)).value)
    }

    @Test
    fun `der Ausrichter legt einen Anbieter an, der Kontakt bekommt den Link, und andere sehen ihn nicht`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val reader = loginWith(listOf(Privilege.ReadEventGlobal))
        val name = "Ruderwerkstatt ${UUID.randomUUID()}"
        val email = "werkstatt-${UUID.randomUUID()}@example.org"

        // Wer die Veranstaltung nur liest, legt nichts an; eine fremde Rückruf-Adresse wird abgewiesen.
        assertEquals(HttpStatusCode.Forbidden, call(reader, HttpMethod.Post, "/api/event/${seeded.eventId}/materialProvider", body(name, email)).first)
        assertEquals(
            HttpStatusCode.UnprocessableEntity,
            call(organizer, HttpMethod.Post, "/api/event/${seeded.eventId}/materialProvider", body(name, email).replace("http://localhost/", "https://boese.example/")).first,
        )

        val providerId = createProvider(organizer, seeded.eventId, name, email)

        // Die Einladung gilt sofort (der Ausrichter vertritt), der Link ist unterwegs.
        val (_, list) = call(organizer, HttpMethod.Get, "/api/event/${seeded.eventId}/materialProvider")
        assertTrue(list.contains("\"managedByOrganizer\":true"), list)
        assertTrue(list.contains("\"status\":\"ACCEPTED\""), list)
        assertTrue(list.contains("\"claimEmail\":\"$email\""), list)
        val token = assertNotNull(tokenOf(providerId))
        val mail = !Jooq.query { select(EMAIL.BODY).from(EMAIL).where(EMAIL.RECIPIENT.eq(email)).fetch { it.value1()!! } }
        assertEquals(1, mail.size)
        assertTrue(mail.single().contains("http://localhost/materialProviderClaim/$token"), mail.single())

        // Derselbe Name ein zweites Mal: einladen statt anlegen.
        val (again, againBody) = call(organizer, HttpMethod.Post, "/api/event/${seeded.eventId}/materialProvider", body(name.uppercase(), email))
        assertEquals(HttpStatusCode.Conflict, again, againBody)
        assertTrue(againBody.contains("MATERIAL_PROVIDER_NAME_TAKEN"), againBody)

        // Ein anderer Ausrichter: nicht in seiner Auswahl, nicht einladbar, und der Name ist für ihn frei.
        val (foreign, foreignOrganizer) = loginAtNewOrganizer(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val foreignEvent = UUID.randomUUID()
        !Jooq.query {
            execute(
                "insert into event (id, name, organizer, apps, created_at, updated_at) select ?, 'Fremde Regatta', ?, apps, now(), now() from event where id = ?",
                foreignEvent, foreignOrganizer, seeded.eventId,
            )
        }
        val (_, candidates) = call(foreign, HttpMethod.Get, "/api/event/$foreignEvent/materialProvider/candidates")
        assertFalse(candidates.contains(providerId.toString()), candidates)
        assertEquals(HttpStatusCode.NotFound, call(foreign, HttpMethod.Put, "/api/event/$foreignEvent/materialProvider/$providerId").first)
        // An der fremden Veranstaltung erreicht er nichts.
        assertEquals(HttpStatusCode.Forbidden, call(foreign, HttpMethod.Get, "/api/event/${seeded.eventId}/materialProvider").first)
        val (_, ownCandidates) = call(organizer, HttpMethod.Get, "/api/event/${seeded.eventId}/materialProvider/candidates")
        assertTrue(ownCandidates.contains(providerId.toString()), ownCandidates)

        // „Link erneut senden“ ersetzt das Token; der fremde Ausrichter kann es nicht.
        val resend = """{"callbackUrl":"http://localhost/materialProviderClaim/","language":"DE"}"""
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Post, "/api/event/${seeded.eventId}/materialProvider/$providerId/claim", resend).first)
        assertTrue(tokenOf(providerId) != token)
        assertEquals(HttpStatusCode.Forbidden, call(foreign, HttpMethod.Post, "/api/event/${seeded.eventId}/materialProvider/$providerId/claim", resend).first)
    }

    @Test
    fun `der Ausrichter vertritt den Anbieter bis zur Uebernahme - Angebote und Stuecke legt er selbst an`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val providerId = createProvider(organizer, seeded.eventId, "Ruderwerkstatt ${UUID.randomUUID()}", "w-${UUID.randomUUID()}@example.org")
        val type = (
            !MaterialService.addType(MaterialTypeRequest("C4x+ ${UUID.randomUUID()}", MaterialCategory.BOAT, null), !createTestUser())
                as ApiResponse.Created
            ).id
        val offer = """{"materialType":"$type","priceText":"45 € pro Tag","pricePerDay":45,"plannedCount":2,"changeoverMinutes":30}"""
        val item = """{"materialType":"$type","number":1,"label":"Möwe","status":"ACTIVE"}"""
        val base = "/api/event/${seeded.eventId}/materialProvider/$providerId"

        val (offerStatus, offerBody) = call(organizer, HttpMethod.Post, "$base/offer", offer)
        assertEquals(HttpStatusCode.Created, offerStatus, offerBody)
        val offerId = assertNotNull(idPattern.find(offerBody)).value
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Put, "$base/offer/$offerId", offer.replace("\"plannedCount\":2", "\"plannedCount\":3")).first)
        val (itemStatus, itemBody) = call(organizer, HttpMethod.Post, "/api/materialProvider/$providerId/item?event=${seeded.eventId}", item)
        assertEquals(HttpStatusCode.Created, itemStatus, itemBody)
        assertEquals(1, !Jooq.query { fetchCount(MATERIAL_ITEM, MATERIAL_ITEM.MATERIAL_PROVIDER.eq(providerId)) })

        // Ein anderer Ausrichter und ein Konto ohne UPDATE EVENT erreichen weder Angebote noch Stücke.
        val (foreign, _) = loginAtNewOrganizer(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        assertEquals(HttpStatusCode.Forbidden, call(foreign, HttpMethod.Post, "/api/materialProvider/$providerId/item", item.replace("\"number\":1", "\"number\":2")).first)
        assertEquals(HttpStatusCode.Forbidden, call(foreign, HttpMethod.Post, "$base/offer", offer).first)
        val reader = loginWith(listOf(Privilege.ReadEventGlobal))
        assertEquals(HttpStatusCode.Forbidden, call(reader, HttpMethod.Post, "$base/offer", offer).first)

        // Einen Anbieter des Betreibers vertritt der Ausrichter nicht: Dort bleibt es beim Bedarf.
        val platformProvider = (
            !MaterialService.addProvider(MaterialProviderRequest("Bootshaus ${UUID.randomUUID()}", null, null, null, null), !createTestUser())
                as ApiResponse.Created
            ).id
        !inviteAccepted(seeded.eventId, platformProvider, !createTestUser())
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Post, "/api/event/${seeded.eventId}/materialProvider/$platformProvider/offer", offer).first)
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Post, "/api/materialProvider/$platformProvider/item?event=${seeded.eventId}", item).first)

        // Nach der Übernahme endet das Vertreten.
        !Jooq.query { update(MATERIAL_PROVIDER).set(MATERIAL_PROVIDER.CONFIRMED_AT, LocalDateTime.now()).where(MATERIAL_PROVIDER.ID.eq(providerId)).execute() }
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Delete, "$base/offer/$offerId").first)
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Post, "/api/materialProvider/$providerId/item?event=${seeded.eventId}", item.replace("\"number\":1", "\"number\":3")).first)
    }

    @Test
    fun `nur das angemeldete Konto uebernimmt - mit Rolle, sichtbar fuer alle, Link verbraucht`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val name = "Ruderwerkstatt ${UUID.randomUUID()}"
        val providerId = createProvider(organizer, seeded.eventId, name, "w-${UUID.randomUUID()}@example.org")
        val token = assertNotNull(tokenOf(providerId))

        // Ohne Anmeldung nichts; ein unbekannter Link antwortet wie ein abgelaufener.
        assertEquals(HttpStatusCode.Unauthorized, client.get("/api/materialProviderClaim/$token").status)
        val contact = loginWith(emptyList())
        assertEquals(HttpStatusCode.NotFound, call(contact, HttpMethod.Get, "/api/materialProviderClaim/unbekannt").first)
        !Jooq.query { update(MATERIAL_PROVIDER_CLAIM).set(MATERIAL_PROVIDER_CLAIM.EXPIRES_AT, LocalDateTime.now().minusMinutes(1)).execute() }
        assertEquals(HttpStatusCode.NotFound, call(contact, HttpMethod.Post, "/api/materialProviderClaim/$token/confirm").first)
        !Jooq.query { update(MATERIAL_PROVIDER_CLAIM).set(MATERIAL_PROVIDER_CLAIM.EXPIRES_AT, LocalDateTime.now().plusDays(1)).execute() }

        val (previewStatus, preview) = call(contact, HttpMethod.Get, "/api/materialProviderClaim/$token")
        assertEquals(HttpStatusCode.OK, previewStatus, preview)
        assertTrue(preview.contains(name), preview)
        // Die Vorschau allein ändert nichts.
        assertEquals(0, !Jooq.query { fetchCount(APP_USER, APP_USER.MATERIAL_PROVIDER.eq(providerId)) })

        // Ein Konto, das schon einen Anbieter führt, übernimmt keinen zweiten.
        val other = (
            !MaterialService.addProvider(MaterialProviderRequest("Bootshaus ${UUID.randomUUID()}", null, null, null, null), !createTestUser())
                as ApiResponse.Created
            ).id
        val busy = loginAsProvider(other)
        val (busyStatus, busyBody) = call(busy, HttpMethod.Post, "/api/materialProviderClaim/$token/confirm")
        assertEquals(HttpStatusCode.Conflict, busyStatus, busyBody)
        assertTrue(busyBody.contains("MATERIAL_ACCOUNT_HAS_PROVIDER"), busyBody)

        assertEquals(HttpStatusCode.NoContent, call(contact, HttpMethod.Post, "/api/materialProviderClaim/$token/confirm").first)
        val account = !Jooq.query { select(APP_USER.ID).from(APP_USER).where(APP_USER.MATERIAL_PROVIDER.eq(providerId)).fetch { it.value1()!! } }
        assertEquals(1, account.size)
        assertEquals(
            1,
            !Jooq.query {
                fetchCount(APP_USER_HAS_ROLE, APP_USER_HAS_ROLE.APP_USER.eq(account.single()).and(APP_USER_HAS_ROLE.ROLE.eq(MATERIAL_PROVIDER_ROLE)))
            },
        )
        assertNull(tokenOf(providerId))
        assertEquals(HttpStatusCode.NotFound, call(contact, HttpMethod.Post, "/api/materialProviderClaim/$token/confirm").first)

        // Das Konto arbeitet jetzt als Anbieter an der Veranstaltung, und der Ausrichter vertritt nicht mehr.
        val (overviewStatus, overview) = call(contact, HttpMethod.Get, "/api/event/${seeded.eventId}/materialProvider/$providerId/overview")
        assertEquals(HttpStatusCode.OK, overviewStatus, overview)
        val (_, list) = call(organizer, HttpMethod.Get, "/api/event/${seeded.eventId}/materialProvider")
        assertTrue(list.contains("\"managedByOrganizer\":false"), list)
        val resend = """{"callbackUrl":"http://localhost/materialProviderClaim/","language":"DE"}"""
        val (resendStatus, resendBody) = call(organizer, HttpMethod.Post, "/api/event/${seeded.eventId}/materialProvider/$providerId/claim", resend)
        assertEquals(HttpStatusCode.Conflict, resendStatus, resendBody)
        assertTrue(resendBody.contains("MATERIAL_PROVIDER_CLAIMED"), resendBody)
    }

    @Test
    fun `Betreiber fuehren zwei Anbieter zusammen - alles wandert, Uneindeutiges bricht mit 409 ab`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val operator = loginWith(listOf(Privilege.UpdateMaterialGlobal, Privilege.ReadMaterialGlobal))
        val userId = !createTestUser()
        val source = createProvider(organizer, seeded.eventId, "Ruderwerkstat ${UUID.randomUUID()}", "w-${UUID.randomUUID()}@example.org")
        val target = (
            !MaterialService.addProvider(MaterialProviderRequest("Ruderwerkstatt ${UUID.randomUUID()}", null, null, null, null), userId)
                as ApiResponse.Created
            ).id
        val type = (!MaterialService.addType(MaterialTypeRequest("C4x+ ${UUID.randomUUID()}", MaterialCategory.BOAT, null), userId) as ApiResponse.Created).id
        !MaterialService.addOffer(seeded.eventId, source, MaterialOfferRequest(type, "45 €", 2, 30), userId)
        !MaterialService.addItem(source, MaterialItemRequest(type, 1, "Möwe", null, MaterialItemStatus.ACTIVE), userId)
        val clash = (!MaterialService.addItem(target, MaterialItemRequest(type, 1, "Albatros", null, MaterialItemStatus.ACTIVE), userId) as ApiResponse.Created).id
        val merge = """{"into":"$target"}"""

        // Nur Betreiber.
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Post, "/api/materialProvider/$source/merge", merge).first)
        // Gleiche Art und Nummer bei beiden: nicht eindeutig.
        val (clashStatus, clashBody) = call(operator, HttpMethod.Post, "/api/materialProvider/$source/merge", merge)
        assertEquals(HttpStatusCode.Conflict, clashStatus, clashBody)
        assertTrue(clashBody.contains("MATERIAL_MERGE_ITEM_CLASH"), clashBody)
        val (_, clashPreview) = call(operator, HttpMethod.Get, "/api/materialProvider/$source/merge?into=$target")
        assertTrue(clashPreview.contains(" Nr. 1\"]"), clashPreview)
        !Jooq.query { update(MATERIAL_ITEM).set(MATERIAL_ITEM.NUMBER, 2).where(MATERIAL_ITEM.ID.eq(clash)).execute() }
        // Beide an derselben Veranstaltung: nicht eindeutig.
        !inviteAccepted(seeded.eventId, target, userId)
        val (sharedStatus, sharedBody) = call(operator, HttpMethod.Post, "/api/materialProvider/$source/merge", merge)
        assertEquals(HttpStatusCode.Conflict, sharedStatus, sharedBody)
        assertTrue(sharedBody.contains("MATERIAL_MERGE_SHARED_EVENT"), sharedBody)
        !Jooq.query {
            deleteFrom(EVENT_HAS_MATERIAL_PROVIDER)
                .where(EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(target)).execute()
        }

        // Die Rückfrage nennt, was wandert; sie gehört wie das Zusammenführen den Betreibern.
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Get, "/api/materialProvider/$source/merge?into=$target").first)
        val (_, preview) = call(operator, HttpMethod.Get, "/api/materialProvider/$source/merge?into=$target")
        assertTrue(preview.contains("\"items\":1,\"accounts\":0,\"events\":1,\"offers\":1,\"requests\":0"), preview)
        assertTrue(preview.contains("\"openClaim\":true,\"confirmsTarget\":false,\"sharedEvents\":[],\"clashingItems\":[]"), preview)

        val (status, body) = call(operator, HttpMethod.Post, "/api/materialProvider/$source/merge", merge)
        assertEquals(HttpStatusCode.NoContent, status, body)
        assertEquals(0, !Jooq.query { fetchCount(MATERIAL_PROVIDER, MATERIAL_PROVIDER.ID.eq(source)) })
        assertEquals(2, !Jooq.query { fetchCount(MATERIAL_ITEM, MATERIAL_ITEM.MATERIAL_PROVIDER.eq(target)) })
        assertEquals(1, !Jooq.query { fetchCount(MATERIAL_OFFER, MATERIAL_OFFER.MATERIAL_PROVIDER.eq(target).and(MATERIAL_OFFER.EVENT.eq(seeded.eventId))) })
        assertEquals(
            1,
            !Jooq.query {
                fetchCount(
                    EVENT_HAS_MATERIAL_PROVIDER,
                    EVENT_HAS_MATERIAL_PROVIDER.MATERIAL_PROVIDER.eq(target).and(EVENT_HAS_MATERIAL_PROVIDER.EVENT.eq(seeded.eventId)),
                )
            },
        )
        // Kontakt und Name des aufgegangenen Anbieters gehen nicht verloren.
        val merged = !Jooq.query { selectFrom(MATERIAL_PROVIDER).where(MATERIAL_PROVIDER.ID.eq(target)).fetchOne()!! }
        assertEquals("Erika Muster", merged.contactName)
        assertTrue(merged.note!!.contains("Ruderwerkstat "), merged.note)
        assertEquals(HttpStatusCode.Conflict, call(operator, HttpMethod.Post, "/api/materialProvider/$target/merge", merge).first)
    }

    @Test
    fun `Link berichtigen und zurueckziehen, ungueltige Adressen abweisen`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val reader = loginWith(listOf(Privilege.ReadEventGlobal))
        val base = "/api/event/${seeded.eventId}/materialProvider"
        assertEquals(HttpStatusCode.UnprocessableEntity, call(organizer, HttpMethod.Post, base, body("Ohne Adresse", "keine-adresse")).first)

        val providerId = createProvider(organizer, seeded.eventId, "Ruderwerkstatt ${UUID.randomUUID()}", "tippfeler@example.org")
        val old = assertNotNull(tokenOf(providerId))
        val corrected = "richtig-${UUID.randomUUID()}@example.org"
        fun resend(email: String) = """{"callbackUrl":"http://localhost/materialProviderClaim/","language":"DE","contactEmail":"$email"}"""
        assertEquals(HttpStatusCode.UnprocessableEntity, call(organizer, HttpMethod.Post, "$base/$providerId/claim", resend("falsch")).first)
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Post, "$base/$providerId/claim", resend(corrected)).first)
        assertEquals(1, !Jooq.query { fetchCount(EMAIL, EMAIL.RECIPIENT.eq(corrected)) })
        assertEquals(HttpStatusCode.NotFound, call(reader, HttpMethod.Get, "/api/materialProviderClaim/$old").first)
        val token = assertNotNull(tokenOf(providerId))
        assertEquals(HttpStatusCode.OK, call(reader, HttpMethod.Get, "/api/materialProviderClaim/$token").first)

        // Die Kontaktadresse sieht nur, wer die Veranstaltung einrichtet.
        assertTrue(call(organizer, HttpMethod.Get, base).second.contains(corrected))
        assertFalse(call(reader, HttpMethod.Get, base).second.contains(corrected))

        assertEquals(HttpStatusCode.Forbidden, call(reader, HttpMethod.Delete, "$base/$providerId/claim").first)
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Delete, "$base/$providerId/claim").first)
        assertEquals(HttpStatusCode.NotFound, call(reader, HttpMethod.Post, "/api/materialProviderClaim/$token/confirm").first)
        assertTrue(call(organizer, HttpMethod.Get, base).second.contains("\"managedByOrganizer\":true"))
    }

    @Test
    fun `aus einer Testveranstaltung geht kein Link hinaus, an der naechsten Veranstaltung gilt die Einladung sofort`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val testEvent = UUID.randomUUID()
        val email = "w-${UUID.randomUUID()}@example.org"
        !Jooq.query {
            execute(
                "insert into event (id, name, organizer, apps, test, created_at, updated_at) select ?, 'Probe', organizer, apps, true, now(), now() from event where id = ?",
                testEvent, seeded.eventId,
            )
        }
        val providerId = createProvider(organizer, testEvent, "Ruderwerkstatt ${UUID.randomUUID()}", email)
        assertNull(tokenOf(providerId))
        val resend = """{"callbackUrl":"http://localhost/materialProviderClaim/","language":"DE"}"""
        val (status, body) = call(organizer, HttpMethod.Post, "/api/event/$testEvent/materialProvider/$providerId/claim", resend)
        assertEquals(HttpStatusCode.Conflict, status, body)
        assertTrue(body.contains("EVENT_IS_TEST"), body)

        // Niemand könnte die Einladung beantworten: Sie gilt sofort, ohne Mail an den Kontakt.
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Put, "/api/event/${seeded.eventId}/materialProvider/$providerId").first)
        assertTrue(call(organizer, HttpMethod.Get, "/api/event/${seeded.eventId}/materialProvider").second.contains("\"status\":\"ACCEPTED\""))
        assertEquals(0, !Jooq.query { fetchCount(EMAIL, EMAIL.RECIPIENT.eq(email)) })
        // Dort darf der Link jetzt hinaus.
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Post, "/api/event/${seeded.eventId}/materialProvider/$providerId/claim", resend).first)
        assertNotNull(tokenOf(providerId))
    }

    @Test
    fun `ein Konto nur an einer Veranstaltung vertritt nur Anbieter, die dort eingeladen sind`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val providerId = createProvider(organizer, seeded.eventId, "Ruderwerkstatt ${UUID.randomUUID()}", "w-${UUID.randomUUID()}@example.org")
        val type = (
            !MaterialService.addType(MaterialTypeRequest("C4x+ ${UUID.randomUUID()}", MaterialCategory.BOAT, null), !createTestUser())
                as ApiResponse.Created
            ).id
        val otherEvent = UUID.randomUUID()
        !Jooq.query {
            execute(
                "insert into event (id, name, organizer, apps, created_at, updated_at) select ?, 'Zweite Regatta', organizer, apps, now(), now() from event where id = ?",
                otherEvent, seeded.eventId,
            )
        }
        val item = """{"materialType":"$type","number":1,"label":"Möwe","status":"ACTIVE"}"""
        val path = "/api/materialProvider/$providerId/item"
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Post, "$path?event=$otherEvent", item).first)
        val (status, created) = call(organizer, HttpMethod.Post, "$path?event=${seeded.eventId}", item)
        assertEquals(HttpStatusCode.Created, status, created)
        val itemId = assertNotNull(idPattern.find(created)).value
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Put, "$path/$itemId?event=$otherEvent", item).first)
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Put, "$path/$itemId?event=${seeded.eventId}", item.replace("Möwe", "Albatros")).first)
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Delete, "$path/$itemId?event=${seeded.eventId}").first)
    }

    @Test
    fun `ein Ziel, das noch ein Ausrichter vertritt, gilt nach dem Zusammenfuehren mit einem Plattform-Anbieter als bestaetigt`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val operator = loginWith(listOf(Privilege.UpdateMaterialGlobal, Privilege.ReadMaterialGlobal))
        val name = "Ruderwerkstatt ${UUID.randomUUID()}"
        val target = createProvider(organizer, seeded.eventId, name, "w-${UUID.randomUUID()}@example.org")
        // Der Betreiber hat denselben Namen gleichzeitig angelegt: sichtbar für alle.
        val source = (
            !MaterialService.addProvider(MaterialProviderRequest(name, null, null, null, null), !createTestUser()) as ApiResponse.Created
            ).id
        assertTrue(call(operator, HttpMethod.Get, "/api/materialProvider/$source/merge?into=$target").second.contains("\"confirmsTarget\":true"))
        val (status, body) = call(operator, HttpMethod.Post, "/api/materialProvider/$source/merge", """{"into":"$target"}""")
        assertEquals(HttpStatusCode.NoContent, status, body)
        assertNull(tokenOf(target))
        assertNotNull(!Jooq.query { select(MATERIAL_PROVIDER.CONFIRMED_AT).from(MATERIAL_PROVIDER).where(MATERIAL_PROVIDER.ID.eq(target)).fetchOne()!!.value1() })
    }
}
