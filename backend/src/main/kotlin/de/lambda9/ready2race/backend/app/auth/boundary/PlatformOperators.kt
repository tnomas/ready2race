package de.lambda9.ready2race.backend.app.auth.boundary

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.ServiceError
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.auth.entity.ResourceLevel
import de.lambda9.ready2race.backend.app.auth.entity.level
import de.lambda9.ready2race.backend.calls.responses.ApiError
import de.lambda9.ready2race.backend.calls.responses.ErrorCode
import de.lambda9.ready2race.backend.database.AdvisoryLock
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.references.APP_USER_HAS_ROLE
import de.lambda9.ready2race.backend.database.generated.tables.references.PRIVILEGE
import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE_HAS_PRIVILEGE
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import io.ktor.http.HttpStatusCode
import org.jooq.Condition
import java.util.UUID

/**
 * Wer die Plattform betreibt (ADR-0127), und die Sperre gegen „keiner mehr“.
 *
 * **Betreiber** ist ein Konto außer dem Systemkonto mit einer Zuweisung ohne Kontext an eine Rolle, die
 * mindestens ein volles (GLOBAL) Privileg trägt, das nur plattformweit wirkt ([isPlatformOnly]): Admin,
 * Superadmin und ihre Kopien. Das Systemkonto steht zwar in den Zuweisungen (Superadmin, beim Start neu
 * gesät), zählt aber nicht: Es ist per API unveränderlich und in keiner Liste sichtbar - mitgezählt griffe
 * die Sperre nie.
 *
 * Die Sperre ([requireRemaining]) ist die eine Stelle; jeder Schreibweg, der plattformweite Zuweisungen
 * oder die Rechte einer Rolle verändert, ruft sie nach seiner Änderung in derselben Transaktion auf.
 * Schlägt sie fehl, rollt die Anfrage zurück.
 */
object PlatformOperators {

    data object LastOperator : ServiceError {
        override fun respond(): ApiError = ApiError(
            status = HttpStatusCode.Conflict,
            message = "The platform would be left without an operator",
            errorCode = ErrorCode.LAST_OPERATOR,
        )
    }

    private val platformResources = Privilege.Resource.entries.filter { it.level == ResourceLevel.PLATFORM }.map { it.name }

    /** Volle Privilegien, die nur plattformweit wirken (Spiegel von [isPlatformOnly], als SQL). */
    fun platformOnlyPrivilege(): Condition =
        PRIVILEGE.SCOPE.eq(Privilege.Scope.GLOBAL.name)
            .and(PRIVILEGE.RESOURCE.`in`(platformResources))
            .andNot(
                PRIVILEGE.ACTION.eq(Privilege.Action.READ.name)
                    .and(PRIVILEGE.RESOURCE.`in`(Privilege.Resource.USER.name, Privilege.Resource.CLUB.name))
            )

    /** Trägt die Rolle ein volles Plattform-Privileg (Betreiber-Rolle)? */
    fun operatorRoles(roles: Collection<UUID>): JIO<Set<UUID>> = Jooq.query {
        selectDistinct(ROLE_HAS_PRIVILEGE.ROLE)
            .from(ROLE_HAS_PRIVILEGE)
            .join(PRIVILEGE).on(PRIVILEGE.ID.eq(ROLE_HAS_PRIVILEGE.PRIVILEGE))
            .where(ROLE_HAS_PRIVILEGE.ROLE.`in`(roles))
            .and(platformOnlyPrivilege())
            .fetch { it.value1()!! }
            .toSet()
    }

    /** Die Betreiber (ohne Systemkonto). */
    fun operators(): JIO<Set<UUID>> = Jooq.query {
        selectDistinct(APP_USER_HAS_ROLE.APP_USER)
            .from(APP_USER_HAS_ROLE)
            .join(ROLE_HAS_PRIVILEGE).on(ROLE_HAS_PRIVILEGE.ROLE.eq(APP_USER_HAS_ROLE.ROLE))
            .join(PRIVILEGE).on(PRIVILEGE.ID.eq(ROLE_HAS_PRIVILEGE.PRIVILEGE))
            .where(APP_USER_HAS_ROLE.ORGANIZER.isNull)
            .and(APP_USER_HAS_ROLE.EVENT.isNull)
            .and(APP_USER_HAS_ROLE.APP_USER.ne(SYSTEM_USER))
            .and(platformOnlyPrivilege())
            .fetch { it.value1()!! }
            .toSet()
    }

    /**
     * Die Sperre: Gab es vor der Änderung einen Betreiber ([before]) und danach keinen, scheitert die Anfrage
     * mit 409 `LAST_OPERATOR`. Eine Installation, die nie einen persönlichen Betreiber hatte (nur das
     * Systemkonto), wird so nicht blockiert.
     */
    fun requireRemaining(before: Set<UUID>): App<ServiceError, Unit> = KIO.comprehension {
        // Zwei gleichzeitige Änderungen (zwei Betreiber herabgestuft) sähen sonst je den anderen noch und
        // committeten beide. Die Sperre reiht sie hinter einander; die zweite liest danach (READ COMMITTED,
        // neue Anweisung) den Stand der ersten. Sie gilt bis zum Ende der Transaktion.
        !AdvisoryLock.lock("platform-operators", SYSTEM_USER).orDie()
        val after = !operators().orDie()
        KIO.failOn(before.isNotEmpty() && after.isEmpty()) { LastOperator }
    }
}
