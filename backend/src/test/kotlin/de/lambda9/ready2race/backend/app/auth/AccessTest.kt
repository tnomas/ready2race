package de.lambda9.ready2race.backend.app.auth

import de.lambda9.ready2race.backend.app.auth.boundary.Access
import de.lambda9.ready2race.backend.app.auth.entity.AccessScope
import de.lambda9.ready2race.backend.app.auth.entity.Grant
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.app.auth.entity.isOrganizerOnly
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

/** Die Regeln der zentralen Prüfung (ADR-0115) ohne Datenbank. */
class AccessTest {

    private val orgA = UUID.randomUUID()
    private val orgB = UUID.randomUUID()
    private val eventA1 = UUID.randomUUID()
    private val eventA2 = UUID.randomUUID()
    private val provider = UUID.randomUUID()

    private fun event(id: UUID, org: UUID, published: Boolean = true, providers: Set<UUID> = emptySet()) =
        RequestContext.Event(id, org, published, providers)

    private fun grant(p: Privilege, organizer: UUID? = null, event: UUID? = null, eventOrganizer: UUID? = null) =
        Grant(UUID.randomUUID(), p.action.name, p.resource.name, p.scope.name, UUID.randomUUID(), UUID.randomUUID(), organizer, event, eventOrganizer)

    @Test
    fun `Zuweisung ohne Kontext gilt ueberall`() {
        val g = grant(Privilege.UpdateEventGlobal)
        assertEquals(AccessScope.GLOBAL, g.effective)
        assertTrue(Access.applies(g, event(eventA1, orgA), null))
        assertTrue(Access.applies(g, RequestContext.Organizer(orgB), null))
        assertTrue(Access.applies(g, RequestContext.Platform, null))
    }

    @Test
    fun `Zuweisung beim Ausrichter gilt nur bei ihm und seinen Veranstaltungen`() {
        val g = grant(Privilege.UpdateEventGlobal, organizer = orgA)
        assertEquals(AccessScope.ORGANIZER, g.effective)
        assertTrue(Access.applies(g, RequestContext.Organizer(orgA), null))
        assertTrue(Access.applies(g, event(eventA1, orgA), null))
        assertFalse(Access.applies(g, RequestContext.Organizer(orgB), null))
        assertFalse(Access.applies(g, event(UUID.randomUUID(), orgB), null))
        assertFalse(Access.applies(g, RequestContext.Platform, null))
    }

    @Test
    fun `Zuweisung an einer Veranstaltung gilt nur dort`() {
        val g = grant(Privilege.ReadEventGlobal, event = eventA1, eventOrganizer = orgA)
        assertEquals(AccessScope.EVENT, g.effective)
        assertTrue(Access.applies(g, event(eventA1, orgA), null))
        assertFalse(Access.applies(g, event(eventA2, orgA), null))
        assertFalse(Access.applies(g, RequestContext.Organizer(orgA), null))
    }

    @Test
    fun `Plattform-Rechte wirken nur ohne Kontext, Lesen von Konten und Vereinen auch beim Ausrichter`() {
        assertFalse(Access.applies(grant(Privilege.UpdateUserGlobal, organizer = orgA), RequestContext.Organizer(orgA), null))
        assertFalse(Access.applies(grant(Privilege.UpdateSystemGlobal, organizer = orgA), RequestContext.Organizer(orgA), null))
        assertFalse(Access.applies(grant(Privilege.UpdateMaterialGlobal, organizer = orgA), event(eventA1, orgA), null))
        assertTrue(Access.applies(grant(Privilege.ReadClubGlobal, organizer = orgA), RequestContext.Organizer(orgA), null))
        assertTrue(Access.applies(grant(Privilege.ReadUserGlobal, event = eventA1, eventOrganizer = orgA), event(eventA1, orgA), null))
        assertTrue(Access.applies(grant(Privilege.UpdateUserGlobal), RequestContext.Organizer(orgA), null))
    }

    @Test
    fun `OWN an einer Veranstaltung braucht Veroeffentlichung bzw Einladung des Anbieters`() {
        val club = grant(Privilege.ReadRegistrationOwn)
        assertEquals(AccessScope.OWN, club.effective)
        assertTrue(Access.applies(club, event(eventA1, orgA, published = true), null))
        assertFalse(Access.applies(club, event(eventA1, orgA, published = false), null))
        assertTrue(Access.applies(club, RequestContext.Organizer(orgA), null))

        val material = grant(Privilege.UpdateMaterialOwn)
        assertTrue(Access.applies(material, event(eventA1, orgA, providers = setOf(provider)), provider))
        assertFalse(Access.applies(material, event(eventA1, orgA), provider))
        assertTrue(Access.applies(material, RequestContext.Organizer(orgA), provider))

        val self = grant(Privilege.UpdateUserOwn)
        assertTrue(Access.applies(self, event(eventA1, orgA, published = false), null))
    }

    @Test
    fun `Rueckfall nimmt nur Ausrichter-Bezuege aus Zuweisungen mit Kontext`() {
        val grants = listOf(
            grant(Privilege.ReadUserOwn),
            grant(Privilege.ReadEventGlobal, event = eventA1, eventOrganizer = orgA),
            grant(Privilege.UpdateEventGlobal, organizer = orgA),
        )
        assertEquals(setOf(orgA), grants.mapNotNull { it.bondOrganizer }.toSet())
    }

    @Test
    fun `nur beim Ausrichter - welche Privilegien`() {
        val organizerOnly = Privilege.entries.filter { it.isOrganizerOnly() }.toSet()
        assertEquals(
            setOf(
                Privilege.CreateEventGlobal, Privilege.DeleteEventGlobal, Privilege.UpdateTemplateGlobal,
                Privilege.CreateRoleGlobal, Privilege.UpdateRoleGlobal, Privilege.DeleteRoleGlobal,
            ),
            organizerOnly,
        )
    }

    @Test
    fun `Anlegen, Loeschen, Kataloge und Rollen schreiben wirken nie aus einer Zuweisung an einer Veranstaltung`() {
        listOf(
            Privilege.CreateEventGlobal, Privilege.DeleteEventGlobal, Privilege.UpdateTemplateGlobal,
            Privilege.CreateRoleGlobal, Privilege.UpdateRoleGlobal, Privilege.DeleteRoleGlobal,
        ).forEach { p ->
            val atEvent = grant(p, event = eventA1, eventOrganizer = orgA)
            assertFalse(Access.applies(atEvent, event(eventA1, orgA), null), "$p an der Veranstaltung")
            assertFalse(Access.applies(atEvent, RequestContext.Organizer(orgA), null), "$p beim Ausrichter")

            val atOrganizer = grant(p, organizer = orgA)
            assertTrue(Access.applies(atOrganizer, event(eventA1, orgA), null), "$p beim Ausrichter, Kontext Veranstaltung")
            assertTrue(Access.applies(atOrganizer, RequestContext.Organizer(orgA), null), "$p beim Ausrichter")
            assertTrue(Access.applies(grant(p), event(eventA1, orgA), null), "$p plattformweit")
        }
        // Lesen und die Bereichsrechte wirken an der Veranstaltung weiter.
        listOf(
            Privilege.ReadTemplateGlobal, Privilege.ReadRoleGlobal, Privilege.UpdateEventGlobal,
            Privilege.UpdateCompetitionGlobal, Privilege.UpdateExecutionGlobal, Privilege.UpdateTimingGlobal,
            Privilege.UpdateTaskGlobal,
        ).forEach { p ->
            assertTrue(Access.applies(grant(p, event = eventA1, eventOrganizer = orgA), event(eventA1, orgA), null), "$p an der Veranstaltung")
        }
    }
}
