# C2 – Team, Einladungen und Rechte der Oberfläche aus den Zuweisungen

Stand 22.11.2026 · Zweig `claude/apps-ausrichter-05a36e` · Design Abschnitte 5 („Team je Veranstaltung“) und 10 ·
ADR-0115, 0117, 0120, 0123 → ADR-0124

## Ziel

Die Oberfläche zeigt je Ort genau die Rechte, die der Server dort prüft, und jede Veranstaltung bekommt ein Team, das
sich ohne SQL pflegen lässt. Reihenfolge (Schnitt, falls die Zeit nicht reicht): 1 Rechte aus `grants`, 2 Team der
Veranstaltung, 5 Kopfzeile bei Objekten, 3 Team des Ausrichters, 4 Einladung annehmen.

## Architektur (Entscheidungen)

1. **Eine reine Funktion** `frontend/src/authorization/access.ts` bildet `Access.applies`/`Access.narrow` nach:
   `isPlatformOnly`, `isOrganizerOnly`, `grantApplies(grant, ctx, materialProvider)`, `privilegesIn(grants, ctx)`.
   Kontext: Veranstaltung (Kennung, Ausrichter, veröffentlicht, eingeladene Anbieter – Unbekanntes wird großzügig
   gelesen, der Server bleibt die Instanz), Ausrichter, Plattform. Vitest je Regel plus die Fälle aus `AccessTest.kt`.
2. **Der Nutzer wird verengt, nicht jede Prüfstelle:** `scopeUser(user, ctx)` liefert denselben `User` mit
   `checkPrivilege`/`getPrivilegeScope` aus `privilegesIn`. Ohne `grants` (altes Backend) bleibt alles wie bisher.
   - Router: `mainLayoutRoute.beforeLoad` verengt auf den Kontext außerhalb einer Veranstaltung (Ausrichter aus
     Kopfzeilen-Auswahl bzw. einziger Bindung, sonst Plattform), `eventRoute.beforeLoad` auf die Veranstaltung.
     Alle Guards darunter lesen damit ohne Einzeländerung den Kontext.
   - React: `EventUserScope` im `RootLayout` stellt denselben verengten Nutzer über `UserContext` bereit
     (Adresse → Veranstaltung oder Verwaltung). App-Verzeichnis, Kopfleiste, Seitenleiste, `EntityTable` und
     Schreibknöpfe folgen ohne Einzeländerung.
   - Helfer-App (`/app`), Anzeigen und Sonderseiten außerhalb des Rahmens behalten die Vereinigung (eigene Wahl der
     Veranstaltung; C3/Folge).
3. **Team der Veranstaltung** als `SettingSection` „Team“ auf „Veranstaltung einrichten“, Logik in
   `components/event/team/teamLogic.ts` (Tests). Daten aus den vorhandenen Routen, damit die Fläche gegen das
   Vorschau-Backend läuft: `GET /event/{id}/staff`, Namen über `GET /user/{id}`, Rollen über `GET /role`
   (`assignable` sagt der Server; Plattform-Rollen und systemverwaltete fallen nach derselben Regel weg),
   Zuweisungen beim Ausrichter lesend über `GET /organizer/{id}/staff`. Rolle ändern = neue Zuweisung, dann alte
   entfernen. Einladen über `POST /event/{id}/staff/invitation`.
4. **Kopfzeile und Objekt:** Im `RequestContextResolver` bestimmt das Objekt den Kontext; eine abweichende
   Kopfzeile wird ignoriert statt `ContextMismatch` (Tests in `OrganizerContextResolutionTest`).
5. **Seit wann:** Spalte `app_user_has_role.created_at` (Migration, Vorgabe Zeitpunkt der Anlage) und Feld
   `createdAt` im `RoleAssignmentDto`; die Oberfläche zeigt es, wenn der Server es liefert.

## Aufgaben

1. Plan (dieses Dokument).
2. `access.ts` + `access.test.ts` (Regeln, Tabelle aus `AccessTest.kt`); `scopeUser`, Kontext außerhalb.
3. Router-`beforeLoad` und `EventUserScope` im `RootLayout`; tsc, Vitest, Ansicht als `nurdm`, Leitung, Kasse,
   Meldestelle, Schiedsrichter.
4. Team-Abschnitt (Logik + Tests, Oberfläche, i18n de/en/da); Ansicht als Leitung an der DM.
5. Resolver: Objekt vor Kopfzeile, Tests, ADR-0123 „Konsequenzen“.
6. `created_at` (Migration, DTO, Vertrag, `npm run generate`).
7. Team des Ausrichters, Einladung annehmen bei 409 – soweit sauber möglich, sonst Rest.
8. Doku: ADR-0124, `AGENTS.md` §5/§12, `docs/rechte.md`, Testkatalog Block C2; volle Suite, Jar kopieren.
