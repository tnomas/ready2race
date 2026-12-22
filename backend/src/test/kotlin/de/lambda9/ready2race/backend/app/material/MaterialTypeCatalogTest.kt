package de.lambda9.ready2race.backend.app.material

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.competitionProperties.control.CompetitionPropertiesHasMaterialTypeRepo
import de.lambda9.ready2race.backend.app.material.boundary.MaterialService
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemRequest
import de.lambda9.ready2race.backend.app.material.entity.MaterialItemStatus
import de.lambda9.ready2race.backend.app.material.entity.MaterialProviderRequest
import de.lambda9.ready2race.backend.calls.responses.ApiResponse
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.generated.tables.records.CompetitionPropertiesHasMaterialTypeRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.MATERIAL_TYPE
import de.lambda9.ready2race.testing.loginWith
import de.lambda9.ready2race.testing.testApplicationComprehension
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.http.*
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNull
import kotlin.test.assertTrue

/**
 * Der eine Katalog der Materialarten (ADR-0142, Stufe 4): Anlegen dürfen Betreiber, Anbieter und Ausrichter;
 * die Art gehört, wer sie angelegt hat. Ändern und löschen darf der Besitzer, solange niemand sonst sie
 * nutzt, sonst nur der Betreiber. Der Name ist ohne Groß- und Kleinschreibung eindeutig.
 */
class MaterialTypeCatalogTest {

    private fun body(name: String) = """{"name":"$name","category":"BOAT"}"""

    private fun idOf(response: String) = UUID.fromString(response.trim().trim('"'))

    @Test
    fun `Anbieter, Ausrichter und Betreiber legen an - die Art gehoert, wer sie angelegt hat`() = testApplicationComprehension {
        val userId = !createTestUser()
        val providerId = (
            !MaterialService.addProvider(MaterialProviderRequest("Werkstatt ${UUID.randomUUID()}", null, null, null, null), userId)
                as ApiResponse.Created
            ).id
        val provider = loginAsProvider(providerId)
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val catalogs = loginWith(listOf(Privilege.UpdateTemplateGlobal, Privilege.ReadTemplateGlobal))
        val operator = loginWith(listOf(Privilege.UpdateMaterialGlobal, Privilege.ReadMaterialGlobal))
        val planner = loginWith(listOf(Privilege.UpdateCompetitionGlobal))
        val tag = UUID.randomUUID().toString().take(8)

        val (ps, pBody) = call(provider, HttpMethod.Post, "/api/materialType", body("Gig $tag"))
        assertEquals(HttpStatusCode.Created, ps, pBody)
        val (os, oBody) = call(organizer, HttpMethod.Post, "/api/materialType", body("Skull $tag"))
        assertEquals(HttpStatusCode.Created, os, oBody)
        assertEquals(HttpStatusCode.Created, call(catalogs, HttpMethod.Post, "/api/materialType", body("Riemen $tag")).first)
        val (xs, xBody) = call(operator, HttpMethod.Post, "/api/materialType", body("Weste $tag"))
        assertEquals(HttpStatusCode.Created, xs, xBody)
        // Wer nur plant, liest den Katalog, legt aber nichts an.
        assertEquals(HttpStatusCode.Forbidden, call(planner, HttpMethod.Post, "/api/materialType", body("Paddel $tag")).first)

        val owners = !Jooq.query {
            selectFrom(MATERIAL_TYPE).where(MATERIAL_TYPE.NAME.like("% $tag")).fetch().associateBy { it.name }
        }
        assertEquals(providerId, owners["Gig $tag"]!!.ownerProvider)
        assertEquals(FIRST_ORGANIZER, owners["Skull $tag"]!!.ownerOrganizer)
        assertEquals(FIRST_ORGANIZER, owners["Riemen $tag"]!!.ownerOrganizer)
        assertNull(owners["Weste $tag"]!!.ownerProvider)
        assertNull(owners["Weste $tag"]!!.ownerOrganizer)

        // Derselbe Name in anderer Schreibweise ist dieselbe Art - für jeden.
        val (dup, dupBody) = call(organizer, HttpMethod.Post, "/api/materialType", body("  gig $tag "))
        assertEquals(HttpStatusCode.Conflict, dup, dupBody)
        assertTrue(dupBody.contains("MATERIAL_TYPE_NAME_TAKEN"), dupBody)

        // Die Liste sagt, wem die Art gehört und ob das anfragende Konto sie ändern darf.
        val list = call(provider, HttpMethod.Get, "/api/materialType?search=$tag&limit=50").second
        assertTrue(Regex(""""name":"Gig $tag"[^}]*"owner":"PROVIDER"[^}]*"editable":true""").containsMatchIn(list), list)
        assertTrue(Regex(""""name":"Skull $tag"[^}]*"owner":"ORGANIZER"[^}]*"editable":false""").containsMatchIn(list), list)
        assertTrue(Regex(""""name":"Weste $tag"[^}]*"owner":"PLATFORM"[^}]*"editable":false""").containsMatchIn(list), list)
    }

    @Test
    fun `aendern und loeschen darf der Besitzer, solange niemand sonst die Art nutzt - sonst der Betreiber`() = testApplicationComprehension {
        val seeded = seedOpenTeamEvent()
        val userId = !createTestUser()
        val providerId = (
            !MaterialService.addProvider(MaterialProviderRequest("Werkstatt ${UUID.randomUUID()}", null, null, null, null), userId)
                as ApiResponse.Created
            ).id
        val otherProviderId = (
            !MaterialService.addProvider(MaterialProviderRequest("Bootshaus ${UUID.randomUUID()}", null, null, null, null), userId)
                as ApiResponse.Created
            ).id
        val provider = loginAsProvider(providerId)
        val other = loginAsProvider(otherProviderId)
        val organizer = loginWith(listOf(Privilege.UpdateEventGlobal, Privilege.ReadEventGlobal))
        val operator = loginWith(listOf(Privilege.UpdateMaterialGlobal, Privilege.ReadMaterialGlobal))
        val tag = UUID.randomUUID().toString().take(8)

        val typeId = idOf(call(provider, HttpMethod.Post, "/api/materialType", body("Gig $tag")).second)
        val path = "/api/materialType/$typeId"

        // Fremde ändern und löschen nicht: weder ein anderer Anbieter noch ein Ausrichter.
        val (foreign, foreignBody) = call(other, HttpMethod.Put, path, body("Gig $tag neu"))
        assertEquals(HttpStatusCode.Forbidden, foreign, foreignBody)
        assertTrue(foreignBody.contains("MATERIAL_TYPE_FOREIGN"), foreignBody)
        assertEquals(HttpStatusCode.Forbidden, call(organizer, HttpMethod.Delete, path).first)

        // Der Besitzer ändert, auch wenn er selbst die Art schon nutzt.
        !MaterialService.addItem(providerId, MaterialItemRequest(typeId, 1, "Boot 1", null, MaterialItemStatus.ACTIVE), userId)
        assertEquals(HttpStatusCode.NoContent, call(provider, HttpMethod.Put, path, body("Gig $tag A")).first)

        // Nutzt ein Ausrichter die Art als Bedarf an einem Wettkampf, bleibt das Ändern beim Betreiber.
        !CompetitionPropertiesHasMaterialTypeRepo.create(
            listOf(CompetitionPropertiesHasMaterialTypeRecord(competitionProperties = seeded.propertiesId, materialType = typeId, count = 1))
        )
        val (used, usedBody) = call(provider, HttpMethod.Put, path, body("Gig $tag B"))
        assertEquals(HttpStatusCode.Conflict, used, usedBody)
        assertTrue(usedBody.contains("MATERIAL_TYPE_USED_BY_OTHERS"), usedBody)
        assertEquals(HttpStatusCode.NoContent, call(operator, HttpMethod.Put, path, body("Gig $tag C")).first)

        // Eine Art des Ausrichters: Er ändert sie, bis ein Anbieter ein Stück davon führt.
        val ownId = idOf(call(organizer, HttpMethod.Post, "/api/materialType", body("Skull $tag")).second)
        assertEquals(HttpStatusCode.NoContent, call(organizer, HttpMethod.Put, "/api/materialType/$ownId", body("Skull $tag A")).first)
        !MaterialService.addItem(otherProviderId, MaterialItemRequest(ownId, 1, "Skull 1", null, MaterialItemStatus.ACTIVE), userId)
        assertEquals(HttpStatusCode.Conflict, call(organizer, HttpMethod.Put, "/api/materialType/$ownId", body("Skull $tag B")).first)

        // Löschen: eine unbenutzte eigene Art ja, eine benutzte nie (auch nicht der Betreiber).
        val spare = idOf(call(provider, HttpMethod.Post, "/api/materialType", body("Ersatz $tag")).second)
        assertEquals(HttpStatusCode.NoContent, call(provider, HttpMethod.Delete, "/api/materialType/$spare").first)
        val (inUse, inUseBody) = call(operator, HttpMethod.Delete, path)
        assertEquals(HttpStatusCode.Conflict, inUse, inUseBody)
        assertTrue(inUseBody.contains("MATERIAL_TYPE_IN_USE"), inUseBody)
    }
}
