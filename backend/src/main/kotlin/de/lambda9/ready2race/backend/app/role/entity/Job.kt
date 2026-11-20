package de.lambda9.ready2race.backend.app.role.entity

import de.lambda9.ready2race.backend.app.auth.entity.Privilege
import de.lambda9.ready2race.backend.app.auth.entity.Privilege.*
import de.lambda9.ready2race.backend.app.auth.entity.isPlatformOnly
import de.lambda9.ready2race.backend.database.*
import java.util.UUID

/**
 * Ein Job ist eine im Code definierte Rolle: Schlüssel, feste Rollen-ID, Ebene und Privilegien.
 * Beim Start werden Jobs als statische Rollen gesät und synchronisiert; eigene Rollen entstehen
 * als Kopie eines Jobs und tragen dessen Schlüssel.
 *
 * Rechte je App (ADR-0117, neu gebündelt mit ADR-0119): Der Job einer App trägt das Recht der App und
 * richtet sie damit auch ein; jeder Job mit READ EVENT liest auch die Kataloge (READ TEMPLATE). Was ein
 * Job neu bekommt, trägt der Start den Kopien nach; was er verliert, behalten sie (`JobSeeder`).
 * Anzeigename und Beschreibung übersetzt das Frontend über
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
     * Leitung des Ausrichters (ADR-0119): jedes volle Privileg, das nicht der Plattform gehört -
     * Veranstaltungen anlegen und löschen, alle Apps und Bereiche, Kataloge, eigene Rollen, Team.
     */
    data object OrganizerManagement : Job(
        "ORGANIZER_MANAGEMENT", ORGANIZER_MANAGEMENT_ROLE, RoleLevel.ORGANIZER, "Organizer management",
        Privilege.entries.filter { it.scope == Scope.GLOBAL && !it.isPlatformOnly() },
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
        // Die Zeitnahme richtet ihre App ein (Leitstand, Posten, Typen, Profil): UPDATE TIMING.
        listOf(ReadEventGlobal, ReadTemplateGlobal, UpdateTimingGlobal, UpdateAppTimingGlobal),
    )

    data object Announcer : Job(
        "ANNOUNCER", ANNOUNCER_ROLE, RoleLevel.EVENT, "Announcer",
        // Der Sprecher liest (Boards, Sprecher-Board) und stellt nur „Dieses Gerät“ ein; Boards einrichten
        // und den Hinweis schalten gehört dem Job Anzeigen. Bestehende Sprecher-Zuweisungen bekamen ihn per
        // Migration V202611202210 dazu.
        listOf(ReadEventGlobal, ReadTemplateGlobal, ReadBoardGlobal, ReadResultGlobal),
    )

    /** Anzeigen (ADR-0119): Boards einrichten, Pausen auf Anzeigen, Hinweis für alle. */
    data object Displays : Job(
        "DISPLAYS", DISPLAYS_ROLE, RoleLevel.EVENT, "Displays",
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

    /**
     * Helfer-Koordination (ADR-0119): Aufgaben und Schichten, das Team der Veranstaltung und die vier
     * Helfer-Apps; vergibt die Helfer-Jobs nach der Teilmengenregel.
     */
    data object HelperCoordination : Job(
        "HELPER_COORDINATION", HELPER_COORDINATION_ROLE, RoleLevel.EVENT, "Helper coordination",
        listOf(
            ReadEventGlobal, ReadTemplateGlobal,
            UpdateTaskGlobal,
            ReadUserGlobal, ReadStaffGlobal, UpdateStaffGlobal,
            UpdateAppEventRequirementGlobal, UpdateAppQrManagementGlobal,
            UpdateAppCompetitionCheckGlobal, UpdateAppCatererGlobal,
        ),
    )

    companion object {
        /** Über Reflexion ermittelt, deshalb einmalig: [byKey] liegt auf dem Anfrageweg. */
        val entries: List<Job> by lazy { Job::class.sealedSubclasses.map { it.objectInstance!! } }
        fun byKey(key: String): Job? = entries.firstOrNull { it.key == key }
    }
}
