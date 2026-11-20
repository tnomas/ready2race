package de.lambda9.ready2race.backend.app.auth.entity

sealed class Privilege(
    val action: Action,
    val resource: Resource,
    val scope: Scope
) {

    enum class Action {
        CREATE,
        READ,
        UPDATE,
        DELETE,
    }

    enum class Resource {
        USER,
        EVENT,
        CLUB,
        REGISTRATION,
        INVOICE,
        SUBSTITUTION,
        APP_EVENT_REQUIREMENT,
        APP_QR_MANAGEMENT,
        APP_COMPETITION_CHECK,
        APP_CATERER,
        APP_TIMING,
        WEB_DAV,
        RESULT,
        LIVE_DASHBOARD,
        BOARD,
        STREAM,
        ADMINISTRATION,
        MATERIAL,
        ROLE,
        STAFF,
        SYSTEM,
        // Rechte je App (ADR-0117): Bereiche, die bis B3 nur an UPDATE EVENT hingen.
        COMPETITION,
        EXECUTION,
        TIMING,
        TASK,
        TEMPLATE,
    }

    enum class Scope(val level: Int) {
        OWN(1),
        GLOBAL(2),
    }

    data object CreateUserGlobal : Privilege(Action.CREATE, Resource.USER, Scope.GLOBAL)
    data object ReadUserGlobal : Privilege(Action.READ, Resource.USER, Scope.GLOBAL)
    data object ReadUserOwn : Privilege(Action.READ, Resource.USER, Scope.OWN)
    data object UpdateUserGlobal : Privilege(Action.UPDATE, Resource.USER, Scope.GLOBAL)
    data object UpdateUserOwn : Privilege(Action.UPDATE, Resource.USER, Scope.OWN)

    data object CreateEventGlobal : Privilege(Action.CREATE, Resource.EVENT, Scope.GLOBAL)
    data object ReadEventGlobal : Privilege(Action.READ, Resource.EVENT, Scope.GLOBAL)
    data object ReadEventOwn : Privilege(Action.READ, Resource.EVENT, Scope.OWN)
    data object UpdateEventGlobal : Privilege(Action.UPDATE, Resource.EVENT, Scope.GLOBAL)
    data object DeleteEventGlobal : Privilege(Action.DELETE, Resource.EVENT, Scope.GLOBAL)

    data object CreateClubGlobal : Privilege(Action.CREATE, Resource.CLUB, Scope.GLOBAL)
    data object CreateClubOwn : Privilege(Action.CREATE, Resource.CLUB, Scope.OWN)
    data object ReadClubGlobal : Privilege(Action.READ, Resource.CLUB, Scope.GLOBAL)
    data object ReadClubOwn : Privilege(Action.READ, Resource.CLUB, Scope.OWN)
    data object UpdateClubGlobal : Privilege(Action.UPDATE, Resource.CLUB, Scope.GLOBAL)
    data object UpdateClubOwn : Privilege(Action.UPDATE, Resource.CLUB, Scope.OWN)
    data object DeleteClubGlobal : Privilege(Action.DELETE, Resource.CLUB, Scope.GLOBAL)

    data object CreateRegistrationGlobal : Privilege(
        Action.CREATE,
        Resource.REGISTRATION,
        Scope.GLOBAL
    ) // TODO: remove, so that registration can only be created by themselves

    data object CreateRegistrationOwn : Privilege(Action.CREATE, Resource.REGISTRATION, Scope.OWN)
    data object ReadRegistrationGlobal : Privilege(Action.READ, Resource.REGISTRATION, Scope.GLOBAL)
    data object ReadRegistrationOwn : Privilege(Action.READ, Resource.REGISTRATION, Scope.OWN)
    data object UpdateRegistrationGlobal : Privilege(Action.UPDATE, Resource.REGISTRATION, Scope.GLOBAL)
    data object UpdateRegistrationOwn : Privilege(Action.UPDATE, Resource.REGISTRATION, Scope.OWN)
    data object DeleteRegistrationGlobal : Privilege(Action.DELETE, Resource.REGISTRATION, Scope.GLOBAL)
    data object DeleteRegistrationOwn : Privilege(Action.DELETE, Resource.REGISTRATION, Scope.OWN)

    data object UpdateAppEventRequirementGlobal : Privilege(Action.UPDATE, Resource.APP_EVENT_REQUIREMENT, Scope.GLOBAL)
    data object UpdateAppQrManagementGlobal : Privilege(Action.UPDATE, Resource.APP_QR_MANAGEMENT, Scope.GLOBAL)
    data object UpdateAppCompetitionCheckGlobal : Privilege(Action.UPDATE, Resource.APP_COMPETITION_CHECK, Scope.GLOBAL)
    data object UpdateAppCatererGlobal : Privilege(Action.UPDATE, Resource.APP_CATERER, Scope.GLOBAL)
    data object UpdateAppTimingGlobal : Privilege(Action.UPDATE, Resource.APP_TIMING, Scope.GLOBAL)

    data object CreateInvoiceGlobal : Privilege(Action.CREATE, Resource.INVOICE, Scope.GLOBAL)
    data object ReadInvoiceGlobal : Privilege(Action.READ, Resource.INVOICE, Scope.GLOBAL)
    data object ReadInvoiceOwn : Privilege(Action.READ, Resource.INVOICE, Scope.OWN)
    data object UpdateInvoiceGlobal : Privilege(Action.UPDATE, Resource.INVOICE, Scope.GLOBAL)

    data object CreateSubstitutionGlobal : Privilege(Action.CREATE, Resource.SUBSTITUTION, Scope.GLOBAL)
    data object DeleteSubstitutionGlobal : Privilege(Action.DELETE, Resource.SUBSTITUTION, Scope.GLOBAL)

    data object UpdateWebDavGlobal : Privilege(Action.UPDATE, Resource.WEB_DAV, Scope.GLOBAL)
    data object ReadWebDavGlobal : Privilege(Action.READ, Resource.WEB_DAV, Scope.GLOBAL)


    data object UpdateResultGlobal : Privilege(Action.UPDATE, Resource.RESULT, Scope.GLOBAL)
    data object UpdateResultOwn : Privilege(Action.UPDATE, Resource.RESULT, Scope.OWN)
    data object ReadResultGlobal : Privilege(Action.READ, Resource.RESULT, Scope.GLOBAL)
    data object ReadResultOwn : Privilege(Action.READ, Resource.RESULT, Scope.OWN)

    data object ReadLiveDashboardGlobal : Privilege(Action.READ, Resource.LIVE_DASHBOARD, Scope.GLOBAL)
    data object UpdateLiveDashboardGlobal : Privilege(Action.UPDATE, Resource.LIVE_DASHBOARD, Scope.GLOBAL)

    // Die Boards (öffentliche Anzeigen, Stream-Overlays) hingen bis zum 14.08.2026 am breiten
    // UPDATE EVENT. Wer sie pflegt - Sprecher, Streamer - braucht damit aber nicht auch Wettkämpfe,
    // Gebühren und Urkunden. Deshalb ein eigenes Paar; UPDATE EVENT gilt weiterhin mit, damit
    // bestehende Rollen nichts verlieren.
    data object ReadBoardGlobal : Privilege(Action.READ, Resource.BOARD, Scope.GLOBAL)
    data object UpdateBoardGlobal : Privilege(Action.UPDATE, Resource.BOARD, Scope.GLOBAL)

    // Der Stream (Livestream-Overlay) braucht dieselbe Trennung wie die Boards: Streamer
    // pflegen ihre Overlay-Konfiguration, aber nicht das ganze Event. Deshalb ein eigenes Paar
    // statt der Anbindung an UPDATE EVENT.
    data object ReadStreamGlobal : Privilege(Action.READ, Resource.STREAM, Scope.GLOBAL)
    data object UpdateStreamGlobal : Privilege(Action.UPDATE, Resource.STREAM, Scope.GLOBAL)

    data object UpdateAdministrationConfigGlobal : Privilege(Action.UPDATE, Resource.ADMINISTRATION, Scope.GLOBAL)
    data object ReadAdministrationConfigGlobal : Privilege(Action.READ, Resource.ADMINISTRATION, Scope.GLOBAL)

    // Rollen verwalten: anlegen (als Kopie eines Jobs), ändern, löschen. Nur GLOBAL.
    data object CreateRoleGlobal : Privilege(Action.CREATE, Resource.ROLE, Scope.GLOBAL)
    data object ReadRoleGlobal : Privilege(Action.READ, Resource.ROLE, Scope.GLOBAL)
    data object UpdateRoleGlobal : Privilege(Action.UPDATE, Resource.ROLE, Scope.GLOBAL)
    data object DeleteRoleGlobal : Privilege(Action.DELETE, Resource.ROLE, Scope.GLOBAL)

    // Rollen zuweisen und entziehen. Bekommt in Schritt 3 den Scope EVENT für Tagesteams.
    data object ReadStaffGlobal : Privilege(Action.READ, Resource.STAFF, Scope.GLOBAL)
    data object UpdateStaffGlobal : Privilege(Action.UPDATE, Resource.STAFF, Scope.GLOBAL)

    // Die Sperre nach oben: nur der Superadmin trägt es. Wer es nicht hat, kann weder die
    // Superadmin-Rolle vergeben (Teilmengenregel) noch Superadmin-Konten sehen.
    data object UpdateSystemGlobal : Privilege(Action.UPDATE, Resource.SYSTEM, Scope.GLOBAL)

    // Materialvermietung (Spec 2026-09-07): OWN meint den Anbieter, dem der Nutzer über
    // app_user.material_provider zugeordnet ist - dieselbe Mechanik wie beim Verein.
    data object ReadMaterialOwn : Privilege(Action.READ, Resource.MATERIAL, Scope.OWN)
    data object ReadMaterialGlobal : Privilege(Action.READ, Resource.MATERIAL, Scope.GLOBAL)
    data object UpdateMaterialOwn : Privilege(Action.UPDATE, Resource.MATERIAL, Scope.OWN)
    data object UpdateMaterialGlobal : Privilege(Action.UPDATE, Resource.MATERIAL, Scope.GLOBAL)

    // Rechte je App (ADR-0117): Wer die Rolle einer App hat, bedient sie und richtet sie ein. Lesen
    // bleibt READ EVENT (Lesesichten, ADR-0114); Helfer bedienen über die APP_*-Ressourcen.
    /** Regattabüro · Planung: Wettkämpfe, Tage, Rundenstruktur, Wertungskategorien der Veranstaltung. */
    data object UpdateCompetitionGlobal : Privilege(Action.UPDATE, Resource.COMPETITION, Scope.GLOBAL)
    /** Regattabüro · Renntag: Zeitplan, Aufrufen, Läufe durchführen, Lauf-Ergebnisse, Folgerunden. */
    data object UpdateExecutionGlobal : Privilege(Action.UPDATE, Resource.EXECUTION, Scope.GLOBAL)
    /** Zeitnahme: Leitstand, Posten, Typen, Ton-Sätze, Profil, Konfiguration, Geräte-Token, offizielle Zeiten. */
    data object UpdateTimingGlobal : Privilege(Action.UPDATE, Resource.TIMING, Scope.GLOBAL)
    /** Helfer: Aufgaben und Schichten der Veranstaltung. */
    data object UpdateTaskGlobal : Privilege(Action.UPDATE, Resource.TASK, Scope.GLOBAL)
    /** Kataloge und Vorlagen des Ausrichters lesen. */
    data object ReadTemplateGlobal : Privilege(Action.READ, Resource.TEMPLATE, Scope.GLOBAL)
    /** Kataloge und Vorlagen des Ausrichters ändern - wirkt nur aus Zuweisungen beim Ausrichter (`isOrganizerOnly`). */
    data object UpdateTemplateGlobal : Privilege(Action.UPDATE, Resource.TEMPLATE, Scope.GLOBAL)

    companion object {
        val entries get() = Privilege::class.sealedSubclasses.map { it.objectInstance!! }
    }
}
