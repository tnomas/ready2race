package de.lambda9.ready2race.backend.database

import java.util.UUID

// users
val SYSTEM_USER = UUID.fromString("00000000-0000-0000-0000-000000000000")!!

// roles
val ADMIN_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000000")!!
val USER_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000001")!!
val CLUB_REPRESENTATIVE_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000002")!!
val SUPERADMIN_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000003")!!

// Jobs der Ebene Ausrichter (Zuweisung beim Ausrichter, ADR-0115)
val COMPETITION_MANAGEMENT_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000010")!!
val REGISTRATION_OFFICE_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000011")!!
val FINANCE_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000012")!!
val ORGANIZER_MANAGEMENT_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000013")!!

// Jobs der Ebene Veranstaltung (Zuweisung an einer Veranstaltung oder beim Ausrichter, ADR-0115)
val JUDGE_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000020")!!
val TIMEKEEPER_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000021")!!
val ANNOUNCER_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000022")!!
val STREAM_DIRECTOR_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000023")!!
val DISPLAYS_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000024")!!
val HELPER_REQUIREMENTS_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000030")!!
val HELPER_ACCESS_PASS_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000031")!!
val HELPER_CHECK_IN_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000032")!!
val HELPER_CATERING_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000033")!!
val HELPER_COORDINATION_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000034")!!

// Systemverwaltete Rolle der Materialvermietung: folgt allein der Anbieter-Zuordnung
// (`app_user.material_provider`, AppUserService.setMaterialProvider). Bewusst außerhalb der
// belegten Bereiche 0000-0003 und 0010-0034 - die frühere Kennung …0003 war die Superadmin-Rolle.
val MATERIAL_PROVIDER_ROLE = UUID.fromString("00000000-0000-0000-0000-000000000040")!!

// Rollen, die andere Abläufe verwalten und die die Rollenverwaltung weder vergibt noch entzieht:
// jedes Konto trägt USER, die Vereinsfreigabe vergibt CLUB_REPRESENTATIVE, die Anbieter-Zuordnung
// MATERIAL_PROVIDER. Siehe AppUserHasRoleRepo.deleteManaged und AppUserService.update.
val ROLES_MANAGED_ELSEWHERE = setOf(USER_ROLE, CLUB_REPRESENTATIVE_ROLE, MATERIAL_PROVIDER_ROLE)

// Ausrichter (ADR-0113): Der Bestand jeder Installation wird bei der Migration V202611142100 zu
// diesem einen Ausrichter. Die Kennung ist in jeder Datenbank dieselbe, damit Seeds, Tests und
// WebDAV-Exporte zwischen Installationen auf ihn zeigen. Wer den Ausrichter einer Anfrage braucht,
// fragt OrganizerContext.ofRequest(), nicht diese Konstante.
val FIRST_ORGANIZER = UUID.fromString("00000000-0000-0000-0001-000000000001")!!
