package de.lambda9.ready2race.backend.app.role.entity

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.auth.entity.Privilege.*
import de.lambda9.ready2race.backend.database.*
import java.util.UUID

/**
 * Ein Job ist eine im Code definierte Rolle: Schlüssel, feste Rollen-ID, Ebene und Privilegien.
 * Beim Start werden Jobs als statische Rollen gesät und synchronisiert; eigene Rollen entstehen
 * als Kopie eines Jobs und tragen dessen Schlüssel.
 *
 * Stand B3a (ADR-0117): Die Jobs tragen genau, was die Migration V202611202100 Bestandsrollen gibt
 * (UPDATE EVENT ⇒ alle Teilrechte, READ EVENT ⇒ READ TEMPLATE) - sonst nähme `JobSeeder.syncExact`
 * es den statischen Rollen beim Start wieder weg. Neu gebündelt werden die Jobs in B3b. Anzeigename und Beschreibung übersetzt das Frontend über
 * `job.<key>.name` und `job.<key>.description`; `defaultName` ist nur der Datenbankname.
 */
sealed class Job(
    val key: String,
    val roleId: UUID,
    val level: RoleLevel,
    val defaultName: String,
    val privileges: List<Privilege>,
    /**
     * Ob aus diesem Job eine eigene Rolle als Kopie entstehen darf. Nein bei einem Job, dessen
     * Wirkung an einer Zuordnung außerhalb der Rolle hängt (Materialanbieter: OWN meint den über
     * `app_user.material_provider` zugeordneten Anbieter) - eine Kopie wäre frei vergebbar, aber
     * ohne Zuordnung wirkungslos bzw. mit ihr eine zweite, an der Anbieter-Zuordnung vorbei
     * vergebene Anbieter-Rolle.
     */
    val copyable: Boolean = true,
) {

    data object Superadmin : Job(
        "SUPERADMIN", SUPERADMIN_ROLE, RoleLevel.GLOBAL, "Superadmin",
        Privilege.entries,
    )

    data object Admin : Job(
        "ADMIN", ADMIN_ROLE, RoleLevel.GLOBAL, "Admin",
        Privilege.entries - UpdateSystemGlobal,
    )

    data object User : Job(
        "USER", USER_ROLE, RoleLevel.SELF, "User",
        listOf(ReadUserOwn, UpdateUserOwn),
    )

    data object ClubRepresentative : Job(
        "CLUB_REPRESENTATIVE", CLUB_REPRESENTATIVE_ROLE, RoleLevel.CLUB, "Club representative",
        listOf(
            ReadClubOwn, UpdateClubOwn,
            ReadEventOwn,
            ReadRegistrationOwn, CreateRegistrationOwn, UpdateRegistrationOwn,
            ReadInvoiceOwn,
            UpdateResultOwn, ReadResultOwn,
        ),
    )

    /**
     * Systemverwaltet wie USER und CLUB_REPRESENTATIVE: die Rolle folgt allein der
     * Anbieter-Zuordnung (`app_user.material_provider`) und wird von der Rollenverwaltung weder
     * vergeben noch entzogen (siehe ROLES_MANAGED_ELSEWHERE). Ebene CLUB, weil OWN hier wie beim
     * Verein die eigene Organisation meint - den zugeordneten Anbieter.
     */
    data object MaterialProvider : Job(
        "MATERIAL_PROVIDER", MATERIAL_PROVIDER_ROLE, RoleLevel.CLUB, "Material provider",
        listOf(ReadMaterialOwn, UpdateMaterialOwn),
        copyable = false,
    )

    /**
     * Trägt STAFF schon jetzt; nutzbar wird es mit dem Team-Reiter der Veranstaltung in
     * Schritt 3 - die Nutzerseite verlangt zusätzlich UPDATE USER.
     */
    data object CompetitionManagement : Job(
        "COMPETITION_MANAGEMENT", COMPETITION_MANAGEMENT_ROLE, RoleLevel.ORGANIZER, "Competition management",
        listOf(
            CreateEventGlobal, ReadEventGlobal, UpdateEventGlobal, DeleteEventGlobal,
            // Alle Teilrechte von UPDATE EVENT (ADR-0117, Migration V202611202100).
            UpdateCompetitionGlobal, UpdateExecutionGlobal, UpdateTimingGlobal, UpdateTaskGlobal,
            ReadTemplateGlobal, UpdateTemplateGlobal,
            ReadRegistrationGlobal, UpdateRegistrationGlobal,
            CreateSubstitutionGlobal, DeleteSubstitutionGlobal,
            ReadInvoiceGlobal, UpdateInvoiceGlobal,
            ReadClubGlobal,
            ReadResultGlobal, UpdateResultGlobal,
            ReadLiveDashboardGlobal, UpdateLiveDashboardGlobal,
            ReadBoardGlobal, UpdateBoardGlobal,
            ReadStreamGlobal, UpdateStreamGlobal,
            UpdateAppTimingGlobal, UpdateAppEventRequirementGlobal, UpdateAppQrManagementGlobal,
            UpdateAppCompetitionCheckGlobal, UpdateAppCatererGlobal,
            ReadUserGlobal,
            ReadStaffGlobal, UpdateStaffGlobal,
            ReadRoleGlobal,
        ),
    )

    data object RegistrationOffice : Job(
        "REGISTRATION_OFFICE", REGISTRATION_OFFICE_ROLE, RoleLevel.ORGANIZER, "Registration office",
        listOf(
            ReadEventGlobal, ReadTemplateGlobal,
            ReadRegistrationGlobal, UpdateRegistrationGlobal,
            CreateSubstitutionGlobal, DeleteSubstitutionGlobal,
            ReadClubGlobal,
        ),
    )

    data object Finance : Job(
        "FINANCE", FINANCE_ROLE, RoleLevel.ORGANIZER, "Finance",
        listOf(
            ReadEventGlobal, ReadTemplateGlobal,
            CreateInvoiceGlobal, ReadInvoiceGlobal, UpdateInvoiceGlobal,
            ReadRegistrationGlobal,
            ReadClubGlobal,
        ),
    )

    data object Judge : Job(
        "JUDGE", JUDGE_ROLE, RoleLevel.EVENT, "Judge",
        listOf(ReadEventGlobal, ReadTemplateGlobal, ReadLiveDashboardGlobal, UpdateLiveDashboardGlobal, ReadResultGlobal),
    )

    data object Timekeeper : Job(
        "TIMEKEEPER", TIMEKEEPER_ROLE, RoleLevel.EVENT, "Timekeeper",
        listOf(ReadEventGlobal, ReadTemplateGlobal, UpdateAppTimingGlobal),
    )

    data object Announcer : Job(
        "ANNOUNCER", ANNOUNCER_ROLE, RoleLevel.EVENT, "Announcer",
        listOf(ReadEventGlobal, ReadTemplateGlobal, ReadBoardGlobal, UpdateBoardGlobal, ReadResultGlobal),
    )

    data object StreamDirector : Job(
        "STREAM_DIRECTOR", STREAM_DIRECTOR_ROLE, RoleLevel.EVENT, "Stream director",
        listOf(ReadEventGlobal, ReadTemplateGlobal, ReadStreamGlobal, UpdateStreamGlobal, ReadResultGlobal),
    )

    data object HelperRequirements : Job(
        "HELPER_REQUIREMENTS", HELPER_REQUIREMENTS_ROLE, RoleLevel.EVENT, "Helper: requirements",
        listOf(UpdateAppEventRequirementGlobal),
    )

    data object HelperAccessPass : Job(
        "HELPER_ACCESS_PASS", HELPER_ACCESS_PASS_ROLE, RoleLevel.EVENT, "Helper: access passes",
        listOf(UpdateAppQrManagementGlobal),
    )

    data object HelperCheckIn : Job(
        "HELPER_CHECK_IN", HELPER_CHECK_IN_ROLE, RoleLevel.EVENT, "Helper: check-in",
        listOf(UpdateAppCompetitionCheckGlobal),
    )

    data object HelperCatering : Job(
        "HELPER_CATERING", HELPER_CATERING_ROLE, RoleLevel.EVENT, "Helper: catering",
        listOf(UpdateAppCatererGlobal),
    )

    companion object {
        /** Über Reflexion ermittelt, deshalb einmalig: [byKey] liegt auf dem Anfrageweg. */
        val entries: List<Job> by lazy { Job::class.sealedSubclasses.map { it.objectInstance!! } }
        fun byKey(key: String): Job? = entries.firstOrNull { it.key == key }
    }
}
