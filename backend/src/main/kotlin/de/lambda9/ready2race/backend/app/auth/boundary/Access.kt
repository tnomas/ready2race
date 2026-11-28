package de.lambda9.ready2race.backend.app.auth.boundary

import de.lambda9.ready2race.backend.app.auth.entity.AccessScope
import de.lambda9.ready2race.backend.app.auth.entity.Grant
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.auth.entity.RequestContext
import de.lambda9.ready2race.backend.app.auth.entity.ResourceLevel
import de.lambda9.ready2race.backend.app.auth.entity.level
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.PrivilegeRecord
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_WITH_PRIVILEGES
import java.util.UUID

/**
 * Die zentrale Zugehörigkeitsprüfung (Design 6.5, ADR-0115) als reine Funktion: Welche Privilegien
 * eines Kontos gelten im Kontext einer Anfrage?
 *
 * - Eine Zuweisung ohne Kontext wirkt überall, eine beim Ausrichter in jeder Anfrage dieses
 *   Ausrichters, eine an einer Veranstaltung nur in Anfragen dieser Veranstaltung.
 * - Privilegien, die nur plattformweit wirken ([Grant.platformOnly]), zählen nur ohne Kontext.
 * - Privilegien, die nur beim Ausrichter wirken ([Grant.organizerOnly]: Veranstaltung anlegen/löschen,
 *   Kataloge und Rollen schreiben), zählen nie aus einer Zuweisung an einer Veranstaltung (ADR-0117).
 * - OWN (Verein, Anbieter, Selbst) an einer Veranstaltung setzt voraus, dass sie veröffentlicht ist
 *   (Vereinsressourcen) bzw. den Anbieter eingeladen hat (Material); gegen den Verein bzw. Anbieter des
 *   Objekts prüft weiter die Route (OWN-Helfer).
 */
object Access {

    private val clubOwnResources = setOf(
        Privilege.Resource.CLUB.name,
        Privilege.Resource.EVENT.name,
        Privilege.Resource.REGISTRATION.name,
        Privilege.Resource.INVOICE.name,
        Privilege.Resource.RESULT.name,
        Privilege.Resource.SUBSTITUTION.name,
    )

    fun applies(grant: Grant, context: RequestContext, materialProvider: UUID?): Boolean {
        if (grant.platformOnly && grant.cap != AccessScope.GLOBAL) return false
        if (grant.organizerOnly && grant.cap == AccessScope.EVENT) return false

        val inContext = when (grant.cap) {
            AccessScope.GLOBAL -> true
            AccessScope.ORGANIZER -> context.organizerId != null && context.organizerId == grant.organizer
            AccessScope.EVENT -> context is RequestContext.Event && context.id == grant.event
            AccessScope.OWN -> false
        }
        if (!inContext) return false

        if (grant.effective == AccessScope.OWN && context is RequestContext.Event) {
            return when (grant.resource) {
                Privilege.Resource.MATERIAL.name -> materialProvider != null && materialProvider in context.invitedProviders
                in clubOwnResources -> context.published
                else -> true
            }
        }
        return true
    }

    fun grantsOf(user: AppUserWithPrivilegesRecord): List<Grant> = Grant.parse(user.grants?.data())

    fun applicableGrants(user: AppUserWithPrivilegesRecord, context: RequestContext): List<Grant> =
        grantsOf(user).filter { applies(it, context, user.materialProvider) }

    /**
     * Der Nutzer, verengt auf den Kontext: `privileges` enthält nur, was dort gilt. `GLOBAL` heißt in
     * diesem Datensatz "voll im geprüften Kontext" - deshalb bleiben alle nachgelagerten Prüfungen
     * (`hasPrivilege`, `covers`, Scope-Vergleiche in Routen) unverändert und werden doch
     * kontextbewusst. Die Spalte `grants` bleibt vollständig, damit ein Dienst für einen anderen
     * Kontext (z. B. Zuweisung an einer Veranstaltung) erneut verengen kann.
     */
    fun narrow(user: AppUserWithPrivilegesRecord, context: RequestContext): AppUserWithPrivilegesRecord {
        // Aus den Grants gebaut, nicht aus der flachen Liste: so lässt sich ein schon verengter
        // Datensatz für einen anderen Kontext erneut verengen.
        val privileges = applicableGrants(user, context)
            .distinctBy { it.privilege }
            .map { PrivilegeRecord(id = it.privilege, action = it.action, resource = it.resource, scope = it.scope) }
        val narrowed = user.into(APP_USER_WITH_PRIVILEGES)
        narrowed.privileges = privileges.toTypedArray()
        return narrowed
    }

    /** Höchster wirksamer Geltungsbereich eines Privilegs im Kontext (für Auskunft und Tests). */
    fun scopeIn(
        user: AppUserWithPrivilegesRecord,
        action: Privilege.Action,
        resource: Privilege.Resource,
        context: RequestContext,
    ): AccessScope? = applicableGrants(user, context)
        .filter { it.action == action.name && it.resource == resource.name }
        .maxByOrNull { it.effective.level }
        ?.effective

    /**
     * Die Ausrichter, an die das Konto über Zuweisungen mit Kontext gebunden ist - nennt sie genau
     * einen, ist er der Kontext einer Anfrage ohne Objekt und ohne Kopfzeile (ADR-0123).
     */
    fun bondOrganizers(user: AppUserWithPrivilegesRecord): Set<UUID> =
        grantsOf(user).mapNotNull { it.bondOrganizer }.toSet()

    /**
     * Arbeitet das Konto bei jedem Ausrichter (ADR-0127)? Ja, wenn eine Zuweisung ohne Kontext ein volles
     * Privileg auf einer Ressource des Ausrichters oder der Veranstaltung trägt (Betreiber). Dann sind alle
     * Ausrichter erreichbar und wählbar, sonst nur die aus den Zuweisungen ([bondOrganizers]).
     */
    fun reachesEveryOrganizer(user: AppUserWithPrivilegesRecord): Boolean =
        grantsOf(user).any {
            it.cap == AccessScope.GLOBAL &&
                it.scope == Privilege.Scope.GLOBAL.name &&
                Privilege.Resource.entries.firstOrNull { r -> r.name == it.resource }?.level.let { level ->
                    level != null && level != ResourceLevel.PLATFORM
                }
        }
}
