package de.lambda9.ready2race.backend.app.auth

import com.fasterxml.jackson.module.kotlin.jacksonObjectMapper
import de.lambda9.ready2race.backend.app.auth.boundary.Access
import de.lambda9.ready2race.backend.app.auth.boundary.RequestContextResolver
import de.lambda9.ready2race.backend.app.auth.entity.Grant
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.calls.requests.organizerRequired
import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.PrivilegeRecord
import de.lambda9.ready2race.testing.testComprehension
import de.lambda9.tailwind.jooq.Jooq
import org.jooq.JSONB
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/**
 * Kontextauflösung ohne Objekt (B4a, ADR-0123): Kopfzeile → eindeutige Zuweisungen → einziger
 * Ausrichter der Installation → unbestimmt; und wann "unbestimmt" zu 400 führt.
 */
class OrganizerContextResolutionTest {

    private val orgB = UUID.fromString("00000000-0000-0000-0001-0000000000c4")
    private val mapper = jacksonObjectMapper()

    private fun grant(p: Privilege, organizer: UUID? = null, event: UUID? = null, eventOrganizer: UUID? = null) =
        Grant(UUID.randomUUID(), p.action.name, p.resource.name, p.scope.name, UUID.randomUUID(), UUID.randomUUID(), organizer, event, eventOrganizer)

    private fun user(vararg grants: Grant) = AppUserWithPrivilegesRecord(
        id = UUID.randomUUID(),
        privileges = grants.map { PrivilegeRecord(id = it.privilege, action = it.action, resource = it.resource, scope = it.scope) }.toTypedArray(),
        grants = JSONB.valueOf(mapper.writeValueAsString(grants.toList())),
    )

    private val operator = user(grant(Privilege.ReadTemplateGlobal), grant(Privilege.ReadUserGlobal))
    private val leaderB = user(grant(Privilege.ReadTemplateGlobal, organizer = orgB))
    private val helperAtEventOfB = user(grant(Privilege.ReadEventGlobal, event = UUID.randomUUID(), eventOrganizer = orgB))
    private val memberOfBoth = user(grant(Privilege.ReadTemplateGlobal, organizer = orgB), grant(Privilege.ReadTemplateGlobal, organizer = FIRST_ORGANIZER))

    private fun addOrganizerB() = Jooq.query {
        execute("insert into organizer (id, name, short_name, created_at, updated_at) values (?, 'Ausrichter C', 'c4', now(), now())", orgB)
    }

    private fun resolve(user: AppUserWithPrivilegesRecord, header: UUID? = null) =
        RequestContextResolver.resolveMarked(emptyList(), "/api/fee", header, user)

    @Test
    fun `ein Ausrichter in der Installation gilt für jedes Konto ohne Angabe`() = testComprehension {
        assertEquals(RequestContext.Organizer(FIRST_ORGANIZER) to false, !resolve(operator))
        assertEquals(RequestContext.Organizer(FIRST_ORGANIZER) to false, !resolve(user()))
    }

    @Test
    fun `genau ein Ausrichter aus den Zuweisungen`() = testComprehension {
        !addOrganizerB()
        assertEquals(RequestContext.Organizer(orgB) to false, !resolve(leaderB))
        // Auch eine Zuweisung nur an einer Veranstaltung bindet an deren Ausrichter.
        assertEquals(RequestContext.Organizer(orgB) to false, !resolve(helperAtEventOfB))
    }

    @Test
    fun `mehrere Ausrichter ohne Angabe bleiben unbestimmt, die Kopfzeile entscheidet`() = testComprehension {
        !addOrganizerB()
        assertEquals(RequestContext.Platform to true, !resolve(operator))
        assertEquals(RequestContext.Platform to true, !resolve(memberOfBoth))
        assertEquals(RequestContext.Organizer(orgB) to false, !resolve(operator, header = orgB))
        assertEquals(RequestContext.Organizer(FIRST_ORGANIZER) to false, !resolve(memberOfBoth, header = FIRST_ORGANIZER))
    }

    @Test
    fun `unbestimmt fuehrt nur bei vollem Recht des Ausrichters zu 400`() {
        assertTrue(organizerRequired(true, operator, listOf(Privilege.Resource.TEMPLATE)))
        assertFalse(organizerRequired(false, operator, listOf(Privilege.Resource.TEMPLATE)))
        // Plattform-Ressource: Betreiber arbeitet ohne Ausrichter.
        assertFalse(organizerRequired(true, operator, listOf(Privilege.Resource.USER)))
        // Nur eigener Bereich (Vereinsvertreter): kein Ausrichter nötig.
        val clubRep = user(grant(Privilege.ReadEventOwn))
        assertFalse(organizerRequired(true, clubRep, listOf(Privilege.Resource.EVENT)))
    }

    @Test
    fun `das Objekt bestimmt den Kontext, eine abweichende Kopfzeile waehlt nichts`() = testComprehension {
        !addOrganizerB()
        val eventA = UUID.randomUUID()
        val eventB = UUID.randomUUID()
        !Jooq.query {
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'A', ?, true, now(), now())", eventA, FIRST_ORGANIZER)
            execute("insert into event (id, name, organizer, published, created_at, updated_at) values (?, 'B', ?, true, now(), now())", eventB, orgB)
        }
        fun onEvent(event: UUID, header: UUID?, user: AppUserWithPrivilegesRecord) =
            RequestContextResolver.resolve(listOf("eventId" to event.toString()), "/api/event/$event", header, user)

        // Leitung von B, deren Oberfläche Kopfzeile A sendet (Konto bei mehreren Ausrichtern), auf ihre
        // eigene Veranstaltung: Kontext ist die Veranstaltung von B, ihre Rechte gelten dort.
        val leaderOfB = user(grant(Privilege.ReadEventGlobal, organizer = orgB), grant(Privilege.ReadEventGlobal, event = eventA, eventOrganizer = FIRST_ORGANIZER))
        val own = !onEvent(eventB, FIRST_ORGANIZER, leaderOfB)
        assertEquals(eventB, (own as RequestContext.Event).id)
        assertEquals(orgB, own.organizer)
        assertTrue(Access.narrow(leaderOfB, own).privileges!!.isNotEmpty())

        // Leitung von A mit Kopfzeile A auf die Veranstaltung von B: Kontext B, keine Rechte von A dort.
        val leaderOfA = user(grant(Privilege.ReadEventGlobal, organizer = FIRST_ORGANIZER))
        val foreign = !onEvent(eventB, FIRST_ORGANIZER, leaderOfA)
        assertEquals(orgB, foreign.organizerId)
        assertTrue(Access.narrow(leaderOfA, foreign).privileges!!.isEmpty())

        // Ohne Objekt wählt die Kopfzeile weiter.
        assertEquals(RequestContext.Organizer(orgB) to false, !resolve(leaderOfA, header = orgB))
    }
}
