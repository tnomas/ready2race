package de.lambda9.ready2race.backend.app.role.control

import de.lambda9.ready2race.backend.app.App
import de.lambda9.ready2race.backend.app.auth.control.toPrivilegeDto
import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.auth.entity.isOrganizerOnly
import de.lambda9.ready2race.backend.app.role.entity.RoleDto
import de.lambda9.ready2race.backend.calls.requests.covers
import de.lambda9.ready2race.backend.calls.requests.hasPrivilege
import de.lambda9.ready2race.backend.database.generated.tables.records.AppUserWithPrivilegesRecord
import de.lambda9.ready2race.backend.database.generated.tables.records.EveryRoleWithPrivilegesRecord
import de.lambda9.tailwind.core.extensions.kio.traverse

/**
 * [requester] ist der Abrufende, an dem `assignable` hängt: er muss alle Privilegien der Rolle
 * selbst decken (Regel 1) und das Personalrecht tragen. Wo die Rolle ohne Vergabe-Absicht
 * ausgegeben wird - etwa als Rolle an einem Konto - bleibt er null und `assignable` ist `false`.
 * [atEvent]: Abruf im Kontext einer Veranstaltung - dann zählen Privilegien, die nur beim Ausrichter
 * wirken, nicht zur Teilmengenregel (dieselbe Ausnahme wie `RoleService.checkRules(atEvent)`).
 */
fun EveryRoleWithPrivilegesRecord.toDto(
    requester: AppUserWithPrivilegesRecord? = null,
    atEvent: Boolean = false,
): App<Nothing, RoleDto> =
    privileges!!.toList().traverse { it!!.toPrivilegeDto() }.map { dtos ->
        RoleDto(
            id = id!!,
            name = name!!,
            description = description,
            static = static!!,
            job = job,
            level = level!!,
            assignable = requester != null
                && requester.hasPrivilege(Privilege.UpdateStaffGlobal)
                && privileges!!
                    .filterNot { atEvent && isOrganizerOnly(it!!.action!!, it.resource!!) }
                    .all { requester.covers(it!!) },
            privileges = dtos,
        )
    }
