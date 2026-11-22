# C1 – Apps je Veranstaltung aktivieren (Plan, 22.11.2026)

**Ziel:** Je Veranstaltung steht fest, welche Apps sie benutzt (Design 8, Entscheidung des Besitzers vom
14.11.2026). Eine nicht aktivierte App taucht in der Veranstaltung nirgends auf; gewählt wird auf
„Veranstaltung einrichten › Apps“ (UPDATE EVENT). ADR-0125.

## Entscheidungen

- **Speicherform:** Spalte `event.apps text[] not null` (Kennungen des App-Verzeichnisses). jOOQ typisiert sie als
  `Array<String?>`, Lesen übersetzt in das Enum `EventAppKey` und überspringt Unbekanntes; eine neue App braucht
  keine Migration der Bestandsdaten und ist dort aus. Eine eigene Tabelle `event_app` hätte je Lesen einen
  Verbund bzw. eine Aggregation in `event_view` gebraucht, ohne etwas zu gewinnen.
- **Eine Liste der Kennungen:** `raceOffice, referee, timing, boards, speaker, livestream, helpers, material` –
  Kotlin-Enum `EventAppKey`, `documentation.yaml` (Schema `EventAppKey`), `api/src/event.tsp`, Frontend
  (`EventAppId` ohne `club`). Tests: Backend vergleicht Enum und YAML, Vitest vergleicht App-Verzeichnis und
  generierten Typ. Die Vereins-App ist nicht wählbar (immer da, wo es Vereinsvertretung gibt).
- **Vorgaben:** Migration: alle Bestandsveranstaltungen bekommen alle acht Apps (Spaltenvorgabe; auch Seeds und
  Direkt-Inserts). Neue Veranstaltung über die API: nur das Regattabüro, außer `CreateEventRequest.apps` sagt
  anderes (Design 8/11.8 – „vorbelegt ist nichts außer dem Regattabüro“). Das Regattabüro ist immer dabei
  (Server ergänzt es beim Schreiben und Lesen).
- **Speichern:** `EventSetupRequest.apps` (vollständige Liste; fehlend/`null` = unverändert), Abschnitt Einrichten,
  bumpt den `EventChangeMarker` wie jeder Abschnitt.
- **Aktivierung ist Darstellung:** Routen mit Konto prüfen weiter nur Rechte. **Außenwirkung ruht:** Geräte-Links
  ohne Konto (Posten → Zeitnahme, Board → Anzeigen, Stream-Szene → Livestream) werden abgewiesen, solange ihre App
  aus ist (eine Stelle: `TimingDeviceTokenService.validate*`); offene Verbindungen dieser Token werden beim
  Abschalten getrennt. Der Meldeassistent bekommt ohne Materialvermietung keine Materialangebote. Daten und Token
  bleiben; nach dem Einschalten gilt alles wieder.
- **Frontend, eine Stelle:** `EventUserScope` liest die Apps der Veranstaltung und gibt sie im verengten Nutzer mit
  (`EventAppAccess.activeApps`, fehlend = alle, also Backend vor C1). `isAppActive(app, access)` im App-Verzeichnis
  entscheidet; alle Aufrufer folgen ohne eigene Prüfung. Tiefer Link in eine abgeschaltete App:
  `inactiveAppAt(loc, access)` → der Rahmen zeigt statt der Seite einen `EmptyState` mit dem Weg zu
  „Veranstaltung einrichten › Apps“ für die, die UPDATE EVENT haben.
- **Abschnitt „Apps“** auf `/event/$eventId/setup` (`SettingSection`/`SettingRow`, je App ein Schalter mit einem
  Satz, was die App ist und was mit ihr erscheint bzw. ruht); schreibt über `writeEventSettings` (`setup`).

## Aufgaben

1. Backend: Migration `V202611221100__event_apps.sql`, `event_view` um `apps`, Enum `EventAppKey`, `EventDto.apps`,
   `CreateEventRequest.apps`, `EventSetupRequest.apps`; Tests (Migration: Bestand hat alle Apps; Setup schreibt,
   null lässt; Anlegen ohne Angabe = nur Regattabüro; YAML deckungsgleich).
2. Backend: Außenwirkung (Token-Prüfung je App, Trennen beim Abschalten, Materialangebote im Meldeassistenten); Tests.
3. Vertrag: `documentation.yaml`, `api/src/event.tsp`, `npm run generate`.
4. Frontend: App-Verzeichnis (`activeApps`, `isAppActive`, `inactiveAppAt`) mit Vitest; `EventUserScope`;
   Rahmen-Zustand für den tiefen Link; Sprecherseite; Abschnitt „Apps“ in `EventSetupPage`; Anbieter einladen nur
   mit aktiver Materialvermietung; i18n de/en/da.
5. Doku: ADR-0125, AGENTS.md §5/§12, Testkatalog Block C1; Belege an 8141 (API) und 5179 (Oberfläche).
