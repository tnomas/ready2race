package de.lambda9.ready2race.backend.app.auth.control

import de.lambda9.ready2race.backend.app.auth.entity.Grant
import de.lambda9.ready2race.backend.app.auth.entity.GrantDto
import de.lambda9.ready2race.backend.app.auth.entity.Privilege

import de.lambda9.ready2race.backend.afterNow
import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.auth.entity.LoginDto
import de.lambda9.ready2race.backend.app.auth.entity.PrivilegeDto
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserSessionRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.PrivilegeRecord
import de.lambda9.ready2race.backend.security.RandomUtilities
import de.lambda9.tailwind.core.KIO
import de.lambda9.tailwind.core.extensions.kio.traverse
import de.lambda9.tailwind.core.extensions.kio.orDie
import de.lambda9.ready2race.backend.app.auth.boundary.Access
import de.lambda9.ready2race.backend.app.organizer.control.OrganizerRepo
import de.lambda9.ready2race.backend.app.organizer.entity.OrganizerOptionDto
import java.time.LocalDateTime
import kotlin.time.Duration

fun AppUserWithPrivilegesRecord.loginDto(): App<Nothing, LoginDto> = KIO.comprehension {
    val privilegeDtos = !privileges!!.toList().traverse { it!!.toPrivilegeDto() }
    val everyOrganizer = Access.reachesEveryOrganizer(this@loginDto)
    val bonds = Access.bondOrganizers(this@loginDto)
    val organizers = (!OrganizerRepo.all().orDie())
        .filter { everyOrganizer || it.id in bonds }
        .map { OrganizerOptionDto(id = it.id, name = it.name, shortName = it.shortName) }
    privilegeDtos.let {
        KIO.ok(LoginDto(
            id = id!!,
            clubId = club,
            materialProviderId = materialProvider,
            privileges = it,
            grants = Grant.parse(grants?.data())
                .filter { g -> Privilege.Action.entries.any { a -> a.name == g.action } && Privilege.Resource.entries.any { r -> r.name == g.resource } }
                .map { g ->
                    GrantDto(
                        privilegeId = g.privilege,
                        action = Privilege.Action.valueOf(g.action),
                        resource = Privilege.Resource.valueOf(g.resource),
                        scope = Privilege.Scope.valueOf(g.scope),
                        organizerId = g.organizer,
                        eventId = g.event,
                        eventOrganizerId = g.eventOrganizer,
                    )
                },
            organizers = organizers,
        ))
    }
}

fun AppUserWithPrivilegesRecord.toSession(
    lifetime: Duration,
): App<Nothing, AppUserSessionRecord> =
    KIO.ok(
        AppUserSessionRecord(
            token = RandomUtilities.token(),
            appUser = id!!,
            expiresAt = lifetime.afterNow(),
            createdAt = LocalDateTime.now(),
        )
    )

fun PrivilegeRecord.toPrivilegeDto(): App<Nothing, PrivilegeDto> =
    KIO.ok(
        PrivilegeDto(
            id = id,
            action = action,
            resource = resource,
            scope = scope
        )
    )
