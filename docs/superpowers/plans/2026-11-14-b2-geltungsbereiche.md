# B2: Geltungsbereiche und zentrale Zugehörigkeitsprüfung

**Ziel:** Eine Rollenzuweisung gilt plattformweit, bei einem Ausrichter oder an einer Veranstaltung. Jede Anfrage
löst ihren Kontext (Veranstaltung → Ausrichter, sonst Ausrichter, sonst Plattform) an **einer** Stelle auf und prüft
das Recht dort. Ein Konto eines fremden Ausrichters und ein Konto mit Rolle nur an Veranstaltung A kommen an keiner
Route durch, die sie nichts angeht; alle bestehenden Konten behalten jedes Recht.

**Spec:** Design `2026-11-14-apps-einstellungen-ausrichter-design.md` 2.4, 3, 6.2–6.5, 10–13; Rechtekonzept §5, §6.4,
§7, §11; ADR-0113. **Migrationen:** `V202611142300__geltungsbereiche.sql` (Aufbau, Bestand), 
`V202611142310__geltungsbereiche_schluessel.sql` (alte Primärschlüssel ab). Sichten in `afterMigrate.sql`.

## Modell

- **Rolle** beschreibt, was man höchstens darf: Privilegien wie bisher `OWN` oder `GLOBAL` („voll“).
- **Zuweisung** `app_user_has_role(id, app_user, role, organizer?, event?)` – höchstens eins von beiden. Sie deckelt:
  mit Veranstaltung `EVENT`, mit Ausrichter `ORGANIZER`, ohne `GLOBAL` (Plattform).
- **Wirksamer Geltungsbereich** = Minimum aus Privileg und Deckel: `AccessScope { OWN, EVENT, ORGANIZER, GLOBAL }`.
  Keine neuen Privilegien-Zeilen, keine Rechte-Explosion; `role.level` bleibt Beschriftung (Job-Ebenen werden
  ehrlich: Wettkampfleitung, Meldestelle, Kasse → `ORGANIZER`).
- **Ebene der Ressource** (`Privilege.Resource.level`): Plattform = SYSTEM, ADMINISTRATION, WEB_DAV, MATERIAL, USER,
  CLUB; alles andere lebt am Ausrichter bzw. an der Veranstaltung. Plattform-Privilegien wirken nur aus einer
  Zuweisung ohne Kontext – Ausnahme lesend USER und CLUB (Vereine und Konten der Plattform sehen, wer im Kontext
  arbeitet).
- **OWN** (Verein, Anbieter, Selbst) gilt aus Zuweisungen ohne Kontext überall; an einer Veranstaltung nur, wenn sie
  veröffentlicht ist (Vereinsressourcen) bzw. den Anbieter eingeladen hat (MATERIAL).

## Zentrale Prüfung

- `RequestContext` (`app/auth/boundary/RequestContext.kt`): `Event(id, organizer, published)`, `Organizer(id)`,
  `Platform`. Aufgelöst einmal je Anfrage aus Pfad- und ausgewählten Query-Parametern über die Registry
  `ContextParams` (Name → Auflösung Objekt → Veranstaltung/Ausrichter/Plattform). Alle Objekt-Parameter eines Pfads
  müssen auf **dieselbe** Veranstaltung bzw. denselben Ausrichter zeigen, sonst 404. Ohne Objekt: Kopfzeile
  `X-Organizer`, sonst **Übergang (fällt in B4):** genau ein Ausrichter-Bezug des Kontos, sonst genau ein Ausrichter
  in der Datenbank, sonst Plattform.
- `Grants` (aus der Sitzung, Spalte `grants` an `app_user_with_privileges`, ein Abfrageweg wie bisher) und
  `Grants.applicableIn(ctx)`. `authenticate*` in `calls/requests/Extensions.kt` reichen einen **auf den Kontext
  verengten** Nutzerdatensatz weiter: `privileges` enthält nur, was im Kontext gilt (`GLOBAL` = voll im geprüften
  Kontext). Damit werden auch alle nachgelagerten `hasPrivilege`/`covers` kontextbewusst, ohne die 450 Routen
  anzufassen.
- Sitzung: wird je Anfrage aus der Sicht gelesen (wie bisher), also wirkt eine geänderte Zuweisung sofort.
- `OrganizerContext.ofRequest()` liest den geprüften Ausrichter aus dem Anfrage-Kontext (Feld `Env.request`, je
  Anfrage eine Kopie der Umgebung); Hintergrundjobs bekommen ihn ausdrücklich (`RequestScope.forOrganizer`).
- Websockets: `authenticateAnyWithToken(token, eventId, …)` mit Veranstaltungskontext.
- Body-IDs (Objekte im Rumpf statt im Pfad): `RequestContext.requireSameEvent` an den betroffenen Diensten.

## Einladen und Zuweisen

- `POST /user/{userId}/assignment` {roleId, organizerId?, eventId?}, `DELETE /user/{userId}/assignment/{id}`,
  `GET /event/{eventId}/staff`. STAFF und Teilmengenregel im Ziel-Kontext; Plattform-Rollen nur ohne Kontext.
- Einladung trägt optional Ausrichter/Veranstaltung; eine Adresse mit Konto bekommt eine Einladung mit
  `app_user`, die das Konto angemeldet bestätigt (`POST /user/invitation/confirm`).
- `PUT /user/{id}` mit `roles` (heutiger Dialog): verwaltet Plattform-Rollen und Rollen beim Kontext-Ausrichter.
- Auskunft: `LoginDto.grants`, `AppUserDto.assignments`, `EventDto.organizerId` (alles zusätzlich).

## Migrationsregel (Bestand)

USER, Vereinsvertreter, Materialanbieter, Superadmin und jede Rolle mit einem Plattform-Privileg (s. o.) bleiben
ohne Kontext; alle übrigen Zuweisungen und offenen Einladungen wandern zum ersten Ausrichter. Beleg: Migrationstest
„für jedes Konto: Rechte vorher ⊆ Rechte nachher“ in jedem Kontext einer Ein-Ausrichter-Installation.

## Abnahmetest

`RouteSeparationHttpIT`-artig, aber in der normalen Suite (`*Test`): Routenliste aus `RoutingRoot.getAllRoutes()`;
zweiter Ausrichter mit Veranstaltung, Katalogzeilen, Rollen; Konto „fremder Ausrichter“ (alle Jobs bei B) und
„nur Veranstaltung B1“ fahren jede Route mit IDs aus A bzw. A1; erwartet 401/403/404. Begründete Ausnahmeliste
(öffentlich, Geräte-Token, eigenes Konto). Zusätzlich: jeder Pfadparameter steht in der Registry.

## Reihenfolge

1. Migration + Sichten + Migrationstest. 2. Grants/RequestContext/Registry + Unit-Tests. 3. Extensions.kt,
per-call Env, OrganizerContext, Websockets, Body-IDs. 4. Abnahmetest. 5. Zuweisen/Einladen/API + generate.
6. WebDAV-Import mit Zielausrichter. 7. OWN-Helfer. 8. Doku (ADR-0115, rechte.md, AGENTS.md, Betrieb), 8141.
