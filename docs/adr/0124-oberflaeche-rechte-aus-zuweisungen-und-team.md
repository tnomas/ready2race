# ADR-0124: Die Oberfläche prüft Rechte im Kontext des Orts aus den Zuweisungen; das Team liegt bei der Veranstaltung bzw. beim Ausrichter

- Status: angenommen
- Datum: 2026-11-22
- Bereich: frontend
- Rekonstruiert: nein

## Kontext

Der Server prüft seit ADR-0115 jede Anfrage im Kontext (Veranstaltung, Ausrichter, Plattform) und verengt den Nutzer
auf die Zuweisungen, die dort gelten (`Access.narrow`, „nur beim Ausrichter“ aus ADR-0117). Die Oberfläche prüfte
dagegen die Vereinigung aller Zuweisungen (`LoginDto.privileges`): Ein Konto mit Rolle nur an einer Veranstaltung sah
in der Verwaltung „Vorlagen“, `/config` und „Veranstaltung anlegen“ und an fremden Veranstaltungen alle Apps – jeder
Klick endete in 403. Zugleich fehlte jede Fläche, um einer Veranstaltung jemanden zuzuweisen (Regatta-Durchspiel,
Befund R-3: nur per SQL), obwohl die Team-Routen seit B2 bereitstanden.

## Entscheidung

1. **Eine Stelle für Rechte im Kontext:** `frontend/src/authorization/access.ts` bildet `Access.applies` als reine
   Funktion nach (Fälle aus `AccessTest.kt` als Vitest-Tabelle):
   - Eine Zuweisung ohne Kontext wirkt überall, eine beim Ausrichter bei ihm und an seinen Veranstaltungen, eine an
     einer Veranstaltung nur dort.
   - Plattform-Ressourcen (SYSTEM, ADMINISTRATION, WEB_DAV, MATERIAL, USER, CLUB) wirken nur aus Zuweisungen ohne
     Kontext – außer Lesen von USER und CLUB.
   - „Nur beim Ausrichter“: CREATE/DELETE EVENT und jedes Schreiben auf TEMPLATE und ROLE wirken nie aus einer
     Zuweisung an einer Veranstaltung.
   - OWN bleibt OWN; an einer Veranstaltung gilt es für Vereinsressourcen nur veröffentlicht, für Material nur für
     eingeladene Anbieter.
   - Was die Oberfläche über die Veranstaltung nicht weiß (Ausrichter ohne eigene Zuweisung dort, Veröffentlichung,
     eingeladene Anbieter), liest sie großzügig; der Server bleibt die Instanz.
2. **Verengt wird der Nutzer, nicht jede Prüfstelle:** `scopeUser` gibt denselben `User` mit verengtem
   `checkPrivilege`/`getPrivilegeScope` zurück. Router: `mainLayoutRoute.beforeLoad` verengt auf den Kontext außerhalb
   einer Veranstaltung (gewählter Ausrichter der Kopfzeile bzw. einzige Bindung, sonst Plattform), `eventRoute`
   auf die Veranstaltung. React: `EventUserScope` im `RootLayout` stellt denselben Nutzer über `UserContext` bereit.
   App-Verzeichnis, Guards, Kopf- und Seitenleiste, `EntityTable` und Schreibknöpfe folgen ohne eigene Änderung. Ohne
   `grants` (altes Backend) gilt die Vereinigung; Helfer-App (`/app`), Anzeigen und Sonderseiten außerhalb des Rahmens
   behalten sie vorerst.
3. **Team-Flächen:** Das Team einer Veranstaltung ist ein Abschnitt von „Veranstaltung einrichten“ (sichtbar mit READ
   STAFF dort; die Seite öffnet auch, wer nur das Team sieht). Das Team des Ausrichters steht in der Kontenverwaltung
   (`/user`). Beide nutzen dieselbe Fläche (`components/team/TeamPanel.tsx`, Logik in `teamLogic.ts`) gegen die
   Staff-Routen: Konto wählen oder per E-Mail einladen, Rolle wechseln (neu zuweisen, dann alte entfernen), entfernen.
   Angeboten werden die Rollen, die der Server als vergebbar meldet und die kein Plattform-Recht tragen. Der
   Konto-Dialog (`PUT /user/{id}`) belegt nur noch die Zuweisungen vor, die er verwaltet (ohne Kontext und beim
   Ausrichter der Verwaltung).

## Verworfene Alternativen

- **Der Server liefert je Veranstaltung fertige Privilegien** (z. B. `GET /event/{id}/access`): ein Abruf je Ort vor
  jedem Guard und eine zweite Wahrheit neben `grants`; die Regeln sind klein und stabil genug für eine Kopie mit
  gemeinsamen Testfällen.
- **Jede Prüfstelle einzeln auf einen Kontext umstellen** (über 60 Dateien): jede neue Stelle vergäße es wieder.
- **Eine eigene Team-App:** Das Team gehört zur Veranstaltung als Ganzes (Design 7.1, „Veranstaltung einrichten“),
  nicht zu einer Arbeits-App.
- **Ein angereichertes Staff-DTO mit Namen:** hätte ein neues Backend für die Vorschau verlangt; Teams sind klein,
  Namen kommen je Konto aus `GET /user/{id}`.

## Konsequenzen

- Neue Prüfstellen lesen `useUser()` bzw. den Router-Kontext und sind damit automatisch im Kontext des Orts; eine
  Seite außerhalb des Rahmens, die Rechte einer Veranstaltung prüft, braucht `scopeUserToEvent` selbst.
- Ändert sich eine Regel in `AccessScope.kt`/`Access.kt`, ändert sich `access.ts` mit (gemeinsame Fälle in beiden
  Tests).
- Zuweisungen tragen seit Migration V202611220900 ihren Anlagezeitpunkt (`createdAt`); der Bestand bleibt ohne Datum.
- Ein Konto bei mehreren Ausrichtern: Das Objekt bestimmt den Kontext, die Kopfzeile wählt nur ohne Objekt (ADR-0123,
  Konsequenzen C2).
- Offen: Betreiber ohne Ausrichter-Bezug sehen das Team des Ausrichters erst mit der Ausrichter-Auswahl (C3); die
  Helfer-App prüft weiter die Vereinigung; ein Team-Mitglied nur an einer Veranstaltung bekommt `assignable` für Rollen
  mit „nur beim Ausrichter“-Rechten vom Server als `false`, obwohl die Vergabe dort erlaubt wäre (`GET /role` kennt
  die Ausnahme von `checkRules(atEvent)` nicht); Einladungen im Kontext zurückziehen/erneut senden fehlt.
- Review C2 (22.11.2026): `GET /role` rechnet `assignable` im Kontext einer Veranstaltung jetzt mit der Ausnahme von
  `checkRules(atEvent)` (der offene Punkt oben ist damit erledigt). Abrufe ohne Objekt, die eine Fläche an einer
  Veranstaltung braucht (Kontosuche im Team), senden `?event=<id>`; das Team des Ausrichters fragt die Team-Fläche nur
  mit READ STAFF beim Ausrichter. Der Anlagezeitpunkt folgt seit V202611221000 der Zone der App (`localtimestamp`).

## Quellen

- Commits: `b37c6e93` (Rechte aus den Zuweisungen), `52852638` (Team der Veranstaltung), `dee7c536` (Objekt vor
  Kopfzeile), `8adae9ce` (Anlagezeitpunkt), `2e552417` (Team des Ausrichters, Konto-Dialog), `2b23c96b` (Einladung
  annehmen)
- Plan: `docs/superpowers/plans/2026-11-22-c2-team-und-rechte-aus-zuweisungen.md`
- Specs: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (5, 7.1, 10)
- Verwandte ADRs: ADR-0115, ADR-0117, ADR-0120, ADR-0123
