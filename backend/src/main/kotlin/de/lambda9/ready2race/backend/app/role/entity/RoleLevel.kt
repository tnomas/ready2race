package de.lambda9.ready2race.backend.app.role.entity

/**
 * Ebene, auf der eine Rolle typischerweise zugewiesen wird - eine Beschriftung für die Oberfläche
 * und die Prüfung, welche Scopes eine Rolle tragen darf (RoleService). Wo eine Zuweisung gilt,
 * bestimmt allein ihr Kontext (ADR-0115): ohne Kontext plattformweit, beim Ausrichter, an einer
 * Veranstaltung.
 */
enum class RoleLevel {
    SELF,
    CLUB,
    EVENT,
    ORGANIZER,
    GLOBAL,
}
