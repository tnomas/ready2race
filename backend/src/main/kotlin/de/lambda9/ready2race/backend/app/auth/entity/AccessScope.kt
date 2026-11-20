package de.lambda9.ready2race.backend.app.auth.entity

/**
 * Die Leiter der Geltungsbereiche (ADR-0115): eigener Bereich · Veranstaltung · Ausrichter · Plattform.
 *
 * Ein Privileg einer Rolle ist `OWN` oder `GLOBAL` ("voll"); die Zuweisung der Rolle deckelt es:
 * mit Veranstaltung auf [EVENT], mit Ausrichter auf [ORGANIZER], ohne Kontext bleibt es [GLOBAL]
 * (plattformweit). Der wirksame Geltungsbereich ist das Minimum aus beidem.
 */
enum class AccessScope(val level: Int) {
    OWN(1),
    EVENT(2),
    ORGANIZER(3),
    GLOBAL(4),
}

/** Wo eine Ressource lebt. Bestimmt, aus welchen Zuweisungen ihre Privilegien wirken können. */
enum class ResourceLevel {
    PLATFORM,
    ORGANIZER,
    EVENT,
}

val Privilege.Resource.level: ResourceLevel
    get() = when (this) {
        Privilege.Resource.SYSTEM,
        Privilege.Resource.ADMINISTRATION,
        Privilege.Resource.WEB_DAV,
        Privilege.Resource.MATERIAL,
        Privilege.Resource.USER,
        Privilege.Resource.CLUB,
        -> ResourceLevel.PLATFORM

        Privilege.Resource.EVENT,
        Privilege.Resource.REGISTRATION,
        Privilege.Resource.INVOICE,
        Privilege.Resource.SUBSTITUTION,
        Privilege.Resource.ROLE,
        Privilege.Resource.STAFF,
        Privilege.Resource.TEMPLATE,
        -> ResourceLevel.ORGANIZER

        Privilege.Resource.APP_EVENT_REQUIREMENT,
        Privilege.Resource.APP_QR_MANAGEMENT,
        Privilege.Resource.APP_COMPETITION_CHECK,
        Privilege.Resource.APP_CATERER,
        Privilege.Resource.APP_TIMING,
        Privilege.Resource.RESULT,
        Privilege.Resource.LIVE_DASHBOARD,
        Privilege.Resource.BOARD,
        Privilege.Resource.STREAM,
        Privilege.Resource.COMPETITION,
        Privilege.Resource.EXECUTION,
        Privilege.Resource.TIMING,
        Privilege.Resource.TASK,
        -> ResourceLevel.EVENT
    }

/**
 * Wirkt dieses Privileg nur aus einer Zuweisung ohne Kontext (plattformweit)? Ja für alles auf einer
 * Ressource der Plattform - außer Lesen von Konten und Vereinen: Wer bei einem Ausrichter Meldungen
 * bearbeitet oder ein Team zusammenstellt, muss Vereine und Konten der Plattform sehen. Schreiben auf
 * Konten, Vereinen, Material, Mailserver, WebDAV und System bleibt dem Betreiber.
 *
 * Dieselbe Regel steht in der Migration V202611142300 (welche Zuweisungen plattformweit bleiben).
 */
fun isPlatformOnly(action: String, resource: String): Boolean {
    val res = Privilege.Resource.entries.firstOrNull { it.name == resource } ?: return true
    if (res.level != ResourceLevel.PLATFORM) return false
    return !(action == Privilege.Action.READ.name && (res == Privilege.Resource.USER || res == Privilege.Resource.CLUB))
}

fun Privilege.isPlatformOnly(): Boolean = isPlatformOnly(action.name, resource.name)

/**
 * Wirkt dieses Privileg nur aus Zuweisungen beim Ausrichter oder ohne Kontext, nie aus einer Zuweisung
 * an einer Veranstaltung (ADR-0117)? Ja für Veranstaltungen anlegen und löschen und für jedes Schreiben
 * auf Kataloge/Vorlagen und Rollen des Ausrichters. Grund: Der Kontext lässt sich mit `?event=X` an jede
 * Route hängen; ohne die Regel schriebe ein Konto mit Rolle nur an X beim Ausrichter (`POST /fee?event=X`,
 * `POST /role?event=X`, `POST /event?event=X`) oder löschte X (`DELETE /event/X`). Rollen mit solchen
 * Privilegien bleiben an Veranstaltungen zuweisbar; die Privilegien schweigen dort.
 */
fun isOrganizerOnly(action: String, resource: String): Boolean = when (resource) {
    Privilege.Resource.EVENT.name -> action == Privilege.Action.CREATE.name || action == Privilege.Action.DELETE.name
    Privilege.Resource.TEMPLATE.name, Privilege.Resource.ROLE.name -> action != Privilege.Action.READ.name
    else -> false
}

fun Privilege.isOrganizerOnly(): Boolean = isOrganizerOnly(action.name, resource.name)
