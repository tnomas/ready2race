package de.lambda9.ready2race.backend.app.webDAV

import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.node.ArrayNode
import com.fasterxml.jackson.databind.node.ObjectNode
import com.fasterxml.jackson.databind.node.TextNode
import de.lambda9.ready2race.backend.app.bankAccount.control.PayeeBankAccountRepo
import de.lambda9.ready2race.backend.app.contactInformation.control.ContactInformationUsageRepo
import de.lambda9.ready2race.backend.app.event.boundary.EventService
import de.lambda9.ready2race.backend.app.event.control.EventRepo
import de.lambda9.ready2race.backend.app.eventDay.control.EventDayRepo
import de.lambda9.ready2race.backend.app.eventInfo.control.BoardRepo
import de.lambda9.ready2race.backend.app.participantRequirement.control.EventHasParticipantRequirementRepo
import de.lambda9.ready2race.backend.app.event.entity.CreateEventRequest
import de.lambda9.ready2race.backend.app.fee.boundary.FeeService
import de.lambda9.ready2race.backend.app.fee.entity.FeeRequest
import de.lambda9.ready2race.backend.app.webDAV.entity.DataEventExport
import de.lambda9.ready2race.backend.app.webDAV.entity.DataFeesExport
import de.lambda9.ready2race.backend.app.webDAV.entity.DataUsersExport
import de.lambda9.ready2race.backend.calls.serialization.jsonMapper
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.records.RoleRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_HAS_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.CLUB
import de.lambda9.ready2race.backend.database.generated.tables.references.EVENT
import de.lambda9.ready2race.backend.database.generated.tables.references.FEE
import de.lambda9.ready2race.backend.database.generated.tables.references.PRIVILEGE
import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE_HAS_PRIVILEGE
import de.lambda9.ready2race.backend.database.delete
import de.lambda9.ready2race.backend.database.insert
import de.lambda9.ready2race.backend.database.selectAsJson
import de.lambda9.ready2race.backend.database.selectOne
import de.lambda9.ready2race.testing.testComprehension
import org.jooq.impl.DSL
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull

/**
 * WebDAV-Import und Ausrichter (ADR-0113): Importierte Zeilen gehören dem Ausrichter, in den
 * importiert wird – gleich, ob der Export von vor B1 stammt (ohne Spalte `organizer`) oder eine
 * fremde Ausrichter-Kennung trägt. Eine fremde Kennung zu übernehmen schriebe entweder einen
 * Fremdschlüsselfehler oder Daten in einen fremden Mandanten.
 */
class WebDAVImportOrganizerTest {

    private val foreignOrganizer = UUID.fromString("00000000-0000-0000-0001-0000000000ff")

    @Test
    fun `eigene Rolle aus einem Export von vor dem Ausrichter kommt an`() = testComprehension {
        val roleId = UUID.randomUUID()
        val now = LocalDateTime.now()
        !ROLE.insert(
            RoleRecord(
                id = roleId, name = "Eigene Rolle", description = null, static = false,
                organizer = FIRST_ORGANIZER, job = null, level = "GLOBAL",
                createdAt = now, createdBy = null, updatedAt = now, updatedBy = null,
            )
        )
        val roles = !ROLE.selectAsJson { ID.eq(roleId) }
        !ROLE.delete { ID.eq(roleId) }

        val export = DataUsersExport(
            appUsers = jsonMapper.readTree(!APP_USER.selectAsJson { DSL.falseCondition() }),
            roles = withoutOrganizer(roles),
            privileges = jsonMapper.readTree(!PRIVILEGE.selectAsJson { DSL.falseCondition() }),
            roleHasPrivileges = jsonMapper.readTree(!ROLE_HAS_PRIVILEGE.selectAsJson { DSL.falseCondition() }),
            appUserHasRoles = jsonMapper.readTree(!APP_USER_HAS_ROLE.selectAsJson { DSL.falseCondition() }),
            clubs = jsonMapper.readTree(!CLUB.selectAsJson { DSL.falseCondition() }),
        )
        !DataUsersExport.importData(export)

        val imported = !ROLE.selectOne { ID.eq(roleId) }
        assertNotNull(imported, "Rolle aus altem Export fehlt nach dem Import")
        assertEquals(FIRST_ORGANIZER, imported.organizer)
    }

    @Test
    fun `fremde Ausrichter-Kennung wird zum Zielausrichter`() = testComprehension {
        val fee = !FeeService.addFee(FeeRequest(name = "Meldegeld Import", description = null), SYSTEM_USER)
        val fees = !FEE.selectAsJson { ID.eq(fee.id) }
        !FEE.delete { ID.eq(fee.id) }

        !DataFeesExport.importData(DataFeesExport(withOrganizer(fees, foreignOrganizer)))

        assertEquals(FIRST_ORGANIZER, (!FEE.selectOne { ID.eq(fee.id) })?.organizer)
    }

    @Test
    fun `Katalog aus einem Export von vor dem Ausrichter gehört dem Zielausrichter`() = testComprehension {
        val fee = !FeeService.addFee(FeeRequest(name = "Meldegeld Alt", description = null), SYSTEM_USER)
        val fees = !FEE.selectAsJson { ID.eq(fee.id) }
        !FEE.delete { ID.eq(fee.id) }

        !DataFeesExport.importData(DataFeesExport(withoutOrganizer(fees)))

        assertEquals(FIRST_ORGANIZER, (!FEE.selectOne { ID.eq(fee.id) })?.organizer)
    }

    @Test
    fun `Veranstaltung mit fremder Kennung landet beim Zielausrichter`() = testComprehension {
        val event = !EventService.addEvent(CreateEventRequest.example, SYSTEM_USER)
        val eventJson = !EventRepo.getAsJson(event.id)
        val export = DataEventExport(
            event = withOrganizer(eventJson, foreignOrganizer),
            contactInformationUsage = jsonMapper.readTree(!ContactInformationUsageRepo.getAsJson(event.id)),
            payeeBankAccount = jsonMapper.readTree(!PayeeBankAccountRepo.getAsJson(event.id)),
            eventDays = jsonMapper.readTree(!EventDayRepo.getAsJson(event.id)),
            eventHasParticipantRequirements = jsonMapper.readTree(!EventHasParticipantRequirementRepo.getAsJson(event.id)),
            boards = jsonMapper.readTree(!BoardRepo.getAsJson(event.id)),
        )
        !EVENT.delete { ID.eq(event.id) }

        !DataEventExport.importData(export)

        assertEquals(FIRST_ORGANIZER, (!EVENT.selectOne { ID.eq(event.id) })?.organizer)
    }

    /** Wie ein Export von vor B1: ohne Spalte organizer. */
    private fun withoutOrganizer(json: String): JsonNode {
        val root = jsonMapper.readTree(json) as ObjectNode
        val fields = root["fields"] as ArrayNode
        val index = fields.indexOfFirst { it["name"].asText() == "organizer" }
        fields.remove(index)
        (root["records"] as ArrayNode).forEach { (it as ArrayNode).remove(index) }
        return root
    }

    private fun withOrganizer(json: String, organizer: UUID): JsonNode {
        val root = jsonMapper.readTree(json) as ObjectNode
        val index = (root["fields"] as ArrayNode).indexOfFirst { it["name"].asText() == "organizer" }
        (root["records"] as ArrayNode).forEach { (it as ArrayNode).set(index, TextNode(organizer.toString())) }
        return root
    }
}
