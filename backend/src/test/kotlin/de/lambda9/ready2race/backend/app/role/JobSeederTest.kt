package de.lambda9.ready2race.backend.app.role

import de.lambda9.ready2race.backend.database.FIRST_ORGANIZER
import de.lambda9.ready2race.backend.app.auth.control.PrivilegeRepo
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.role.boundary.JobSeeder
import de.lambda9.ready2race.backend.app.role.control.RoleHasPrivilegeRepo
import de.lambda9.ready2race.backend.app.role.control.RoleJobBaselineRepo
import de.lambda9.ready2race.backend.app.role.control.RoleRepo
import de.lambda9.ready2race.backend.app.role.entity.Job
import de.lambda9.ready2race.backend.database.SYSTEM_USER
import de.lambda9.ready2race.backend.database.generated.tables.records.PrivilegeRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.RoleHasPrivilegeRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.RoleRecord
import de.lambda9.ready2race.testing.testComprehension
import java.time.LocalDateTime
import java.util.UUID
import kotlin.test.Test
import kotlin.test.assertEquals
import kotlin.test.assertNotNull
import kotlin.test.assertTrue

/** Legt eine Kopie des Jobs beim ersten Ausrichter an (ohne Privilegien und ohne Grundlinie). */
internal fun testCopy(job: Job, now: LocalDateTime) = RoleRepo.create(
    RoleRecord(
        id = UUID.randomUUID(), name = "Kopie ${job.key}", description = null, static = false, organizer = FIRST_ORGANIZER,
        job = job.key, level = job.level.name,
        createdAt = now, createdBy = SYSTEM_USER, updatedAt = now, updatedBy = SYSTEM_USER,
    )
)

class JobSeederTest {

    private val now = LocalDateTime.of(2026, 9, 7, 10, 0)

    private fun privilegeId(all: List<PrivilegeRecord>, p: Privilege): UUID =
        all.first { it.action == p.action.name && it.resource == p.resource.name && it.scope == p.scope.name }.id

    /** initializeDatabase läuft im Testrunner; jeder Job muss danach als statische Rolle liegen. */
    @Test
    fun everyJobExistsAsStaticRoleWithExactlyItsPrivileges() = testComprehension {
        val all = !PrivilegeRepo.all()
        Job.entries.forEach { job ->
            val role = assertNotNull(!RoleRepo.get(job.roleId), "Rolle für ${job.key}")
            assertTrue(role.static, job.key)
            assertEquals(job.key, role.job)
            assertEquals(job.level.name, role.level)

            val expected = job.privileges.map { privilegeId(all, it) }.toSet()
            val actual = (!RoleHasPrivilegeRepo.getPrivilegesByRole(job.roleId)).toSet()
            assertEquals(expected, actual, "Privilegien von ${job.key}")
        }
    }

    /** Ein Privileg zu viel an einer statischen Rolle wird beim nächsten Start entfernt. */
    @Test
    fun syncRemovesStrayPrivilegesFromStaticRoles() = testComprehension {
        val all = !PrivilegeRepo.all()
        val stray = privilegeId(all, Privilege.UpdateSystemGlobal)
        !RoleHasPrivilegeRepo.create(listOf(RoleHasPrivilegeRecord(role = Job.Timekeeper.roleId, privilege = stray)))

        !JobSeeder.sync(now)

        val after = !RoleHasPrivilegeRepo.getPrivilegesByRole(Job.Timekeeper.roleId)
        assertTrue(stray !in after)
    }

    /** Eine Kopie bekommt neue Job-Privilegien nachgetragen, behält aber eigene Abweichungen. */
    @Test
    fun syncAddsJobPrivilegesToCopiesButKeepsTheirDeviations() = testComprehension {
        val all = !PrivilegeRepo.all()
        val copyId = UUID.randomUUID()
        !RoleRepo.create(
            RoleRecord(
                id = copyId, name = "Zeitnahme mit Boards", description = null, static = false, organizer = FIRST_ORGANIZER,
                job = Job.Timekeeper.key, level = Job.Timekeeper.level.name,
                createdAt = now, createdBy = SYSTEM_USER, updatedAt = now, updatedBy = SYSTEM_USER,
            )
        )
        val deviation = privilegeId(all, Privilege.UpdateBoardGlobal)
        val jobPrivileges = Job.Timekeeper.privileges.map { privilegeId(all, it) }.toSet()
        val timing = privilegeId(all, Privilege.UpdateTimingGlobal)
        // Die Kopie kennt den Job ohne UPDATE TIMING und trägt zusätzlich UPDATE BOARD.
        !RoleJobBaselineRepo.set(copyId, jobPrivileges - timing)
        !RoleHasPrivilegeRepo.create((jobPrivileges - timing + deviation).map { RoleHasPrivilegeRecord(role = copyId, privilege = it) })

        !JobSeeder.sync(now)

        val after = (!RoleHasPrivilegeRepo.getPrivilegesByRole(copyId)).toSet()
        assertEquals(jobPrivileges + deviation, after)
    }

    private fun copyOf(job: Job) = testCopy(job, now)

    /**
     * Review-Befund N4 (ADR-0119): Was die Leitung einer Kopie genommen hat, gibt der Start nicht zurück;
     * nur was neu im Job ist, kommt dazu. Was der Job verliert, behält die Kopie.
     */
    @Test
    fun syncGivesCopiesOnlyWhatIsNewInTheJob() = testComprehension {
        val all = !PrivilegeRepo.all()
        val job = Job.Timekeeper.privileges.map { privilegeId(all, it) }.toSet()
        val timing = privilegeId(all, Privilege.UpdateTimingGlobal)
        val withdrawn = privilegeId(all, Privilege.ReadTemplateGlobal)
        val oldInJob = privilegeId(all, Privilege.UpdateBoardGlobal)

        // Kopie aus der Zeit vor B3b: kennt den Job ohne UPDATE TIMING, dafür mit UPDATE BOARD (das der
        // Job inzwischen verloren hat); die Leitung hat ihr READ TEMPLATE genommen.
        val copyId = !copyOf(Job.Timekeeper)
        val baseline = job - timing + oldInJob
        !RoleJobBaselineRepo.set(copyId, baseline)
        !RoleHasPrivilegeRepo.create((baseline - withdrawn).map { RoleHasPrivilegeRecord(role = copyId, privilege = it) })

        !JobSeeder.sync(now)
        !JobSeeder.sync(now)

        val after = (!RoleHasPrivilegeRepo.getPrivilegesByRole(copyId)).toSet()
        assertTrue(timing in after, "neu im Job: nachgetragen")
        assertTrue(withdrawn !in after, "bewusst genommen: bleibt weg, auch nach dem zweiten Start")
        assertTrue(oldInJob in after, "vom Job verloren: die Kopie behält es")
        assertEquals(job, !RoleJobBaselineRepo.get(copyId), "Grundlinie folgt dem Job")
    }

    /**
     * Review B3b: Eine Kopie ohne Grundlinie (WebDAV-Import, per SQL angelegt) bekommt nichts nachgetragen -
     * sonst gäbe ein Import zurück, was die Leitung der Kopie im Quellsystem genommen hatte. Sie lernt den
     * heutigen Job als Grundlinie; erst was danach neu in den Job kommt, wird ihr nachgetragen.
     */
    @Test
    fun copyWithoutBaselineKeepsItsPrivilegesAndLearnsTheJob() = testComprehension {
        val all = !PrivilegeRepo.all()
        val copyId = !copyOf(Job.Judge)
        val job = Job.Judge.privileges.map { privilegeId(all, it) }.toSet()
        val withdrawn = privilegeId(all, Privilege.UpdateLiveDashboardGlobal)
        !RoleHasPrivilegeRepo.create((job - withdrawn).map { RoleHasPrivilegeRecord(role = copyId, privilege = it) })

        !JobSeeder.sync(now)
        assertEquals(job - withdrawn, (!RoleHasPrivilegeRepo.getPrivilegesByRole(copyId)).toSet(), "nichts zurückgegeben")
        assertEquals(job, !RoleJobBaselineRepo.get(copyId), "Grundlinie = heutiger Job")

        // Zweiter Start: unverändert.
        !JobSeeder.sync(now)
        assertEquals(job - withdrawn, (!RoleHasPrivilegeRepo.getPrivilegesByRole(copyId)).toSet())

        // Kommt später etwas neu in den Job (hier: die Grundlinie kennt READ RESULT noch nicht), wird nur das nachgetragen.
        val newInJob = privilegeId(all, Privilege.ReadResultGlobal)
        !RoleJobBaselineRepo.set(copyId, job - newInJob)
        !RoleHasPrivilegeRepo.delete(copyId, listOf(newInJob))
        !JobSeeder.sync(now)
        assertEquals(job - withdrawn, (!RoleHasPrivilegeRepo.getPrivilegesByRole(copyId)).toSet())
    }

    @Test
    fun syncIsIdempotent() = testComprehension {
        !JobSeeder.sync(now)
        !JobSeeder.sync(now)
        val count = (!RoleHasPrivilegeRepo.getPrivilegesByRole(Job.Admin.roleId)).size
        assertEquals(Job.Admin.privileges.size, count)
    }
}
