package de.lambda9.ready2race.backend.app.role.control

import de.lambda9.ready2race.backend.database.generated.tables.references.ROLE_JOB_BASELINE
import de.lambda9.tailwind.jooq.JIO
import de.lambda9.tailwind.jooq.Jooq
import java.util.UUID

/**
 * Grundlinie einer Job-Kopie (ADR-0119): die Privilegien ihres Jobs, die die Kopie schon kennt. Der Start
 * trägt einer Kopie nur nach, was neu im Job ist ([de.lambda9.ready2race.backend.app.role.boundary.JobSeeder]).
 */
object RoleJobBaselineRepo {

    fun get(roleId: UUID): JIO<Set<UUID>> = Jooq.query {
        select(ROLE_JOB_BASELINE.PRIVILEGE)
            .from(ROLE_JOB_BASELINE)
            .where(ROLE_JOB_BASELINE.ROLE.eq(roleId))
            .fetch { it.value1()!! }
            .toSet()
    }

    /** Setzt die Grundlinie der Rolle auf genau [privileges]. */
    fun set(roleId: UUID, privileges: Collection<UUID>): JIO<Unit> = Jooq.query {
        deleteFrom(ROLE_JOB_BASELINE).where(ROLE_JOB_BASELINE.ROLE.eq(roleId)).execute()
        if (privileges.isNotEmpty()) {
            privileges.fold(insertInto(ROLE_JOB_BASELINE, ROLE_JOB_BASELINE.ROLE, ROLE_JOB_BASELINE.PRIVILEGE)) { q, p ->
                q.values(roleId, p)
            }.execute()
        }
    }
}
