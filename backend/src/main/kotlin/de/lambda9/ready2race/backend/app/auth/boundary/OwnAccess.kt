package de.lambda9.ready2race.backend.app.auth.boundary

import de.lambda9.ready2race.backend.app.auth.control.ClubFilter
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.auth.entity.AccessScope
import de.lambda9.ready2race.backend.app.auth.entity.AuthError
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.tailwind.core.KIO
import java.util.UUID

/**
 * Der eigene Geltungsbereich (OWN) an einer Stelle (Design 6.5, ADR-0115): Was heißt „eigen“ für
 * Verein, Anbieter und Konto? Die Kontextprüfung hat vorher entschieden, ob OWN an dieser
 * Veranstaltung überhaupt gilt (veröffentlicht bzw. Anbieter eingeladen, `Access.applies`); hier wird
 * nur noch gegen den Verein bzw. Anbieter des Objekts verglichen. Ein voller Scope im Kontext
 * besteht jede dieser Prüfungen.
 *
 * Die Routen und Dienste fragen diese Funktionen statt eigener Vergleiche; die Repo-Bedingungen bauen
 * ihren Vereinsfilter aus [ClubFilter] (OWN ohne Verein sieht nichts).
 */
object OwnAccess {

    /** Fehlt dem Konto der Zugriff auf ein Objekt des Vereins [clubId]? */
    fun deniesClub(user: AppUserWithPrivilegesRecord, scope: Privilege.Scope, clubId: UUID?): Boolean =
        scope == Privilege.Scope.OWN && (clubId == null || clubId != user.club)

    /** Ist [userId] das angemeldete Konto selbst? Die eigenen Daten brauchen kein Recht. */
    fun isSelf(user: AppUserWithPrivilegesRecord, userId: UUID?): Boolean = userId != null && userId == user.id

    /** Fehlt dem Konto der Zugriff auf das Konto [userId]? */
    fun deniesSelf(user: AppUserWithPrivilegesRecord, scope: Privilege.Scope, userId: UUID?): Boolean =
        scope == Privilege.Scope.OWN && userId != user.id

    /** Fehlt dem Konto der Zugriff auf ein Objekt des Materialanbieters [providerId]? */
    fun deniesProvider(user: AppUserWithPrivilegesRecord, scope: Privilege.Scope, providerId: UUID?): Boolean =
        scope == Privilege.Scope.OWN && (providerId == null || providerId != user.materialProvider)

    fun requireProvider(user: AppUserWithPrivilegesRecord, scope: Privilege.Scope, providerId: UUID): App<AuthError, Unit> =
        if (deniesProvider(user, scope, providerId)) KIO.fail(AuthError.PrivilegeMissing) else KIO.unit

    fun requireClub(user: AppUserWithPrivilegesRecord, scope: Privilege.Scope, clubId: UUID?): App<AuthError, Unit> =
        if (deniesClub(user, scope, clubId)) KIO.fail(AuthError.PrivilegeMissing) else KIO.unit

    /**
     * Liest das Konto Vereine plattformweit (READ CLUB voll aus einer Zuweisung ohne Kontext, Betreiber)? READ
     * CLUB wirkt auch aus Zuweisungen beim Ausrichter (`isPlatformOnly`); das genügt dort für Meldungen, nicht
     * für den Personenbestand eines Vereins (ADR-0129).
     */
    fun readsClubsPlatformWide(user: AppUserWithPrivilegesRecord): Boolean =
        Access.grantsOf(user).any {
            it.cap == AccessScope.GLOBAL &&
                it.action == Privilege.Action.READ.name &&
                it.resource == Privilege.Resource.CLUB.name &&
                it.scope == Privilege.Scope.GLOBAL.name
        }

    /**
     * Sieht das Konto den ganzen Personenbestand des Vereins [clubId]? OWN regelt der Vereinsfilter; voll nur
     * plattformweit oder für den eigenen Verein. Sonst (Ausrichter-Konto mit READ CLUB) nur Personen mit
     * Meldung zu einer Veranstaltung des Ausrichters der Anfrage (Design 6.4, ADR-0129).
     */
    fun seesWholeClub(user: AppUserWithPrivilegesRecord, scope: Privilege.Scope, clubId: UUID): Boolean =
        scope == Privilege.Scope.OWN || readsClubsPlatformWide(user) || clubId == user.club

    /** Pflege einer Person (Verbindung zum Konto): nur der eigene Verein oder plattformweit (ADR-0129). */
    fun requireClubAdministration(user: AppUserWithPrivilegesRecord, scope: Privilege.Scope, clubId: UUID): App<AuthError, Unit> =
        if (readsClubsPlatformWide(user) || (clubId == user.club && !deniesClub(user, scope, clubId))) KIO.unit
        else KIO.fail(AuthError.PrivilegeMissing)

    /** Der Vereinsfilter für Listen dieses Kontos ([ClubFilter]: OWN ohne Verein sieht nichts). */
    fun clubFilter(user: AppUserWithPrivilegesRecord, scope: Privilege.Scope): ClubFilter = ClubFilter.of(scope, user.club)

    /** Der Verein, auf den eine Liste bei OWN beschränkt wird; `null` heißt: ohne Beschränkung. */
    fun clubOf(user: AppUserWithPrivilegesRecord, scope: Privilege.Scope): UUID? =
        if (scope == Privilege.Scope.OWN) user.club else null
}
