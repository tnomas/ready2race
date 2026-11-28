# C3 – Bereiche „Ausrichter“ und „Plattform“ (Plan, 28.11.2026)

Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` 5.1, 5.2, 6.1–6.3, 6.6, 7.3, 11.
Auftrag: `.claude/umbau/20-c3-auftrag.md` (sieben Punkte). ADR: 0127. Zweig `claude/apps-ausrichter-05a36e`.

## Ziel

Die Verwaltung außerhalb einer Veranstaltung zerfällt in zwei Bereiche: **Ausrichter** (der gewählte Mandant:
Auftritt, Mitglieder & Rollen, Vorlagen, Daten) und **Plattform** (nur Betreiber: Ausrichter, Konten, Vereine,
Material, System). Betreiber legen Ausrichter an, wählen einen aus und stufen plattformweite Zuweisungen herab. Mit
genau einem Ausrichter ändert sich für niemanden ein Weg; alte Adressen leiten um.

## Entscheidungen (Begründung im ADR-0127)

1. **Recht:** Ausrichter anlegen/bearbeiten, Liste der Ausrichter, plattformweite Zuweisungen lesen und herabstufen
   verlangen `READ`/`UPDATE ADMINISTRATION` (Plattform-Ressource, wirkt nur aus Zuweisungen ohne Kontext). Kein neues
   Privileg, keine Migration. Das Herabstufen prüft zusätzlich die Vergaberegeln (STAFF, Teilmenge, nicht sich selbst,
   Superadmin nur mit UPDATE SYSTEM) über `RoleService.checkAssignable`.
2. **Betreiber** = Konto außer dem Systemkonto mit einer Zuweisung ohne Kontext an eine Rolle mit mindestens einem
   vollen (GLOBAL) Plattform-Privileg. Das Systemkonto (`SYSTEM_USER`) steht zwar in den Zuweisungen (Superadmin, beim
   Start neu gesät), zählt aber nicht: es ist per API unveränderlich, in keiner Liste sichtbar und wäre sonst immer
   „noch ein Betreiber“ – die Sperre griffe nie. **Sperre** an einer Stelle: `PlatformOperators.requireRemaining()`,
   aufgerufen am Ende jedes Schreibwegs, der plattformweite Zuweisungen oder Rollen mit Plattform-Rechten verändert
   (Konto-Dialog, Herabstufen, Rolle ändern/löschen); 409 `LAST_OPERATOR`, die Transaktion rollt zurück.
3. **Herabstufen:** Zuweisung ohne Kontext → Zuweisung beim gewählten Ausrichter. Trägt die Rolle Plattform-Rechte
   (Betreiber-Rolle), wird sie dort zur **Leitung des Ausrichters** (`ORGANIZER_MANAGEMENT`, identische Rechte beim
   Ausrichter), sonst dieselbe Rolle. Systemverwaltete Rollen und das Systemkonto erscheinen nicht.
4. **Erreichbare Ausrichter:** `GET /login` liefert `organizers` (Kennung, Name, Kurzadresse): alle, wenn eine Zuweisung
   ohne Kontext ein volles Recht auf einer Ressource des Ausrichters oder der Veranstaltung trägt (Betreiber), sonst
   die aus den Zuweisungen. Ein Backend ohne Feld ⇒ Ableitung aus `grants` wie bisher.
5. **Auswahl:** Bei mehr als einem erreichbaren Ausrichter gilt die gemerkte Auswahl (`organizer.selected`), **ohne
   stillen Rückfall auf den ersten**: ohne Auswahl zeigt der Bereich „Ausrichter“ die Auswahl statt der Seite, die
   Seitenleiste den Umschalter. Eine Stelle schreibt die Auswahl (`selectOrganizer` im `UserProvider`); nach einem
   Wechsel baut der Rahmen den Inhalt neu auf (Schlüssel am `Outlet`), jeder Abruf läuft neu. Bei einem Ausrichter: kein
   Umschalter, keine Kopfzeile wie bisher.
6. **Navigation** (Rahmen außerhalb einer Veranstaltung): oben Dashboard, Veranstaltungen, Mein Verein, Material
   (Arbeitsplatz), Rechnungen; Abschnitt **Ausrichter** (Name des gewählten): Erscheinungsbild & Absender `/organizer`,
   Mitglieder & Rollen `/organizer/members`, Vorlagen: Regattabüro `/organizer/templates`, Vorlagen: Zeitnahme
   `/organizer/templates/timing`, Vorlagen: Helfer `/organizer/templates/helpers`, Daten `/organizer/data`; Abschnitt
   **Plattform** (nur Betreiber): Ausrichter `/platform/organizers`, Konten `/user`, Vereine `/club`, Material
   `/material/admin`, System `/administration`. Konten und Vereine stehen für Nicht-Betreiber mit Leserecht weiter im
   Abschnitt Ausrichter bzw. oben (eine Seite, ein Eintrag). Umleitungen: `/config?tab=…#anker` → neue Vorlagen-Seiten,
   `/role` → `/organizer/members`. Die Logik steht in `components/sidebar/managementNavLogic.ts` (Vitest).
7. **Konto-Dialog:** `RoleService.defaultContexts` hebt eine Rolle ohne Plattform-Recht nie mehr auf die Plattform: ohne
   bestimmbaren Ausrichter 400 `ORGANIZER_REQUIRED` (gilt auch für `POST /user/invitation`). Die Oberfläche zeigt die
   Rollenauswahl nur mit bestimmtem Ausrichter.
8. **Wurzel `/`:** ein öffentlicher Ausrichter ⇒ wie heute; mehrere ⇒ dieselbe Seite, die Veranstaltungen nach
   Ausrichter gruppiert, je Gruppe Name und Weg zu `/o/<kurzadresse>`. Dafür `GET /organizer/public` (nur Ausrichter mit
   veröffentlichter Veranstaltung) und `organizerId` an `EventPublicDto`.
9. **Kurzadresse im Wettlauf:** Unique-Verletzung beim Speichern/Anlegen wird 409 `ORGANIZER_SHORT_NAME_TAKEN`.
10. **Kopie der Vorlagen** (letzte Aufgabe): flache Kataloge und ihre Standards; Umfang und Ausschlüsse im ADR und im
    Stand-Dokument.

## Schnittstellen

| Route | Recht | Inhalt |
|---|---|---|
| `GET /platform/organizer` | READ ADMINISTRATION | Liste mit Zustand: Name, Kurzadresse, Zahl der Veranstaltungen, Leitung (Namen) |
| `POST /platform/organizer` | UPDATE ADMINISTRATION | Name, Kurzadresse, erste Leitung (Konto **oder** Einladung), `copyFrom?`; 201 |
| `PUT /platform/organizer/{organizerId}` | UPDATE ADMINISTRATION | Name, Kurzadresse |
| `GET /platform/assignment` | READ ADMINISTRATION | plattformweite Zuweisungen (ohne Systemkonto/systemverwaltete Rollen) |
| `POST /platform/assignment/{assignmentId}/demote` | UPDATE ADMINISTRATION | `{organizerId}` |
| `GET /organizer/public` | öffentlich | Ausrichter mit veröffentlichter Veranstaltung |
| `GET /login` | – | zusätzlich `organizers` |

Neue Fehlercodes: `LAST_OPERATOR`. Pfadparameter `organizerId`, `assignmentId` sind in `ContextParams` bekannt.

## Aufgaben

1. **Backend Plattform-Ausrichter** – `app/organizer/boundary/platformOrganizer.kt`, `PlatformOrganizerService`,
   Repo-Erweiterungen, DTOs; Tests `PlatformOrganizerTest` (anlegen leer, mit Konto, mit Einladung, Kurzadresse belegt
   409 auch im Wettlauf über die Unique-Verletzung, Leitung B sieht/ändert nichts, neuer Ausrichter in keiner fremden
   Liste). `OrganizerListSeparationTest` (neue GET-Listen), YAML, tsp.
2. **Backend Zuweisungen/Betreiber** – `PlatformOperators`, `GET /platform/assignment`, Herabstufen, Sperre in
   `AppUserService.update`, `RoleService.updateRole/deleteRole`; `defaultContexts` ohne Hochheben. Tests
   `PlatformAssignmentTest`, `LastOperatorTest`, Konto-Dialog bei zwei Ausrichtern.
3. **Backend Auskunft** – `LoginDto.organizers`, `GET /organizer/public`, `EventPublicDto.organizerId`; Tests.
4. **Frontend Auswahl** – `utils/organizerSelection.ts` (Vitest), `UserProvider` (`organizers`, `organizerId`,
   `selectOrganizer`), Kopfzeile, `scopeUserOutside`, `UserPage`, `UsersPage`.
5. **Frontend Navigation** – `managementNavLogic.ts` (Vitest), `SidebarContent` mit zwei Abschnitten und Umschalter,
   Routen `/organizer/*`, `/platform/organizers`, Umleitungen `/config`, `/role`, Links über `templatesLink`.
6. **Frontend Seiten** – Mitglieder & Rollen, Vorlagen-Seiten (aus `ConfigurationPage`), Daten, Plattform › Ausrichter
   (Liste mit Zustand, Anlegen/Bearbeiten), Konten › plattformweite Zuweisungen mit Herabstufen, Auswahl bei
   fehlendem Ausrichter, Dialogtext „wie die Installation“.
7. **Frontend Gruppierung** – Veranstaltungsmenü und Wurzel nach Ausrichter (`organizerGroupingLogic.ts`, Vitest).
8. **Kopie der Vorlagen** – `OrganizerTemplateCopy` mit Test (Fremdschlüssel zeigen auf Kopien).
9. **Doku und Nachtest** – ADR-0127, README-Index, AGENTS.md, `docs/rechte.md`, Testkatalog Block C3, Stand-Dokument,
   Übergabe; Belege an 8141/5180 (zwei Ausrichter) und 5179/8139 (ein Ausrichter, nur Oberfläche).
