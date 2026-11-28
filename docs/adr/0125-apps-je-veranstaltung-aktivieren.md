# ADR-0125: Apps werden je Veranstaltung aktiviert; die Aktivierung ist Darstellung, die Außenwirkung einer abgeschalteten App ruht

- Status: angenommen; in einem Punkt ersetzt durch [ADR-0130](0130-ruhende-app-am-geraete-link-und-freigabe-als-juengste-aenderung.md) (ein gültiger Geräte-Link einer abgeschalteten App bekommt den eigenen Fehler `EVENT_APP_INACTIVE` statt desselben wie ein ungültiges Token)
- Datum: 2026-11-22
- Bereich: domäne
- Rekonstruiert: nein

## Kontext

Der Besitzer hat am 14.11.2026 entschieden, dass Apps aktivierbar sind, „damit es Endanwender nicht erschlägt“, und
dass sie je Veranstaltung neu gewählt werden – oft wird ein Teil gar nicht gebraucht. Das App-Verzeichnis
(ADR-0112) kannte dafür seit A1 die Stelle `isAppActive`, die bis C1 immer „aktiv“ sagte. Rechte sind seit ADR-0115
und ADR-0117 allein Sache der Zuweisungen; eine zweite Grenze daneben hätte jede Route doppelt geprüft. Was ohne
Konto nach außen wirkt (geteilte Geräte-Links, das Leihmaterial im Meldeassistenten der Vereine), darf aber nicht
unbemerkt weiterlaufen, wenn die App aus der Oberfläche verschwindet.

## Entscheidung

- **Wählbare Apps** sind die des App-Verzeichnisses außer „Verein“: `raceOffice, referee, timing, boards, speaker,
  livestream, helpers, material` – eine Liste: Kotlin-Enum `EventAppKey`, Schema `EventAppKey` in
  `documentation.yaml`, `api/src/event.tsp`, `ACTIVATABLE_APPS` im Frontend (`EventAppsTest` und `eventApps.test.ts`
  halten sie deckungsgleich). Das Regattabüro ist immer aktiv und nicht abschaltbar, die Vereins-App ebenso.
- **Speicherform:** Spalte `event.apps text[]` (Migration `V202611221100`). Gelesen wird über
  `EventAppKey.fromColumn` (Regattabüro immer, Unbekanntes zählt nicht). Eine künftige App fehlt in den gespeicherten
  Listen und ist im Bestand damit aus, bis jemand sie einschaltet – außer ihre Migration sagt anderes.
- **Vorgaben:** Der Bestand hat nach der Migration alle Apps (Design 8); dieselbe Spaltenvorgabe gilt für
  Direkt-Inserts (Seeds, Tests). Eine über die API angelegte Veranstaltung hat ohne Angabe nur das Regattabüro
  (Design 8/11.8, `CreateEventRequest.apps`); die übrigen schaltet man direkt danach ein.
- **Schreiben:** `PUT /event/{id}/setup` mit `apps` als vollständiger Liste (fehlend/`null` = unverändert), Recht
  UPDATE EVENT, bumpt den `EventChangeMarker`. Die Oberfläche: „Veranstaltung einrichten › Apps“ (`EventAppsSection`,
  `writeEventSettings`, Feld `apps` im Abschnitt Einrichten). `GET /event/{id}` liefert `apps`.
- **Aktivierung ist Darstellung.** Routen mit Konto prüfen weiter nur Rechte. Das App-Verzeichnis entscheidet an einer
  Stelle „aktiviert und sichtbar“ (`isAppActive` mit `EventAppAccess.activeApps`, von `EventUserScope` aus der
  Veranstaltung gesetzt; ohne Angabe gilt jede App). Umschalter, Startseite, Seitenleiste, Schnellsprung, Breadcrumbs,
  Zahnrad und Rückwege folgen ohne eigene Prüfung. „Anbieter einladen“ steht nur bei aktiver Materialvermietung.
- **Tiefer Link** in eine abgeschaltete App: weder leere Seite noch 403, sondern „<App> ist für diese Veranstaltung
  nicht aktiviert“ (`inactiveAppAt`, `AppNotActivatedState` im Rahmen bzw. auf der Sprecherseite), mit „Apps
  einrichten“ für die, die UPDATE EVENT haben. Wer die App ohnehin nicht sähe, bekommt keinen Hinweis auf sie.
- **Die Außenwirkung ruht** – eine Regel für alle Apps: Was ohne Konto von außen wirkt, hört auf, solange die App aus
  ist, und gilt ohne Zutun wieder, wenn sie eingeschaltet wird. Daten und Token bleiben.
  - Zeitnahme: Geräte-Links der Posten werden abgewiesen (dasselbe `DeviceTokenInvalid` wie ein ungültiges Token).
  - Anzeigen: Geräte-Links der Boards ebenso.
  - Livestream: Geräte-Links der Stream-Szenen (Wirecast/OBS) ebenso.
  - Eine Stelle: `TimingDeviceTokenService.validate*` → `requireAppActive`. Beim Abschalten trennt der Commit die
    offenen Verbindungen dieser Token (`disconnectApps`, wie ein Widerruf).
  - Materialvermietung: Der Meldeassistent bekommt keine Materialangebote; gestellte Anfragen bleiben (das Formular
    sendet nur geänderte Auswahlen).
  - Schiedsrichter, Sprecher, Helfer: keine Außenwirkung ohne Konto; nur Darstellung. Die Helfer-App (eigene PWA mit
    Konto) bleibt erreichbar.

## Verworfene Alternativen

- **Aktivierung als Rechtegrenze im Server** (jede Route einer abgeschalteten App 403/404, wie Design 8 es skizzierte):
  verworfen, weil die Rechte allein an den Zuweisungen hängen (ADR-0115/0117) und eine zweite Grenze rund 450 Routen
  doppelt geprüft hätte; abgewiesen wird nur, was ohne Konto wirkt (die Geräte-Token, wie im Design).
- **Aktivierung je Ausrichter statt je Veranstaltung:** verworfen, weil der Besitzer die Auswahl ausdrücklich je
  Veranstaltung trifft („werden je Veranstaltung neu gewählt“).
- **„Abschalten nur, solange nichts Aktives daran hängt“** (Dialog zählt laufende Links auf): verworfen zugunsten der
  ruhenden Außenwirkung – einheitlich, ohne Zählung je App, und Abschalten bleibt jederzeit möglich.
- **Eigene Tabelle `event_app(event, app)`:** verworfen; jede Abfrage der Veranstaltung braucht die Apps, die Tabelle
  hätte einen Verbund mehr in `event_view` gekostet, ohne etwas zu gewinnen.
- **Spaltenvorgabe nur Regattabüro:** verworfen, weil Seeds und Direkt-Inserts sonst Veranstaltungen ohne Apps
  erzeugten; die Vorgabe für neue Veranstaltungen setzt die API.

## Konsequenzen

- Eine neue App braucht: Enum-Wert, YAML, tsp, `ACTIVATABLE_APPS`, i18n `settings.setup.apps.<id>`; im Bestand ist sie
  aus, außer ihre Migration ergänzt `event.apps`. Die Spaltenvorgabe ist dann mitzuziehen.
- Ein abgewiesener Geräte-Link zeigt am Gerät dasselbe wie ein ungültiger; wer die App wieder einschaltet, braucht
  keinen neuen Link.
- Noch nicht umgesetzt (Design 8, Rest für spätere Stufen): Spuren abgeschalteter Apps in anderen Apps (Zeitnahme-
  Abweichung am Wettkampf, Spalte „Material“ im Dashboard, Livestream-Elemente im Board-Editor), Rollen abgeschalteter
  Apps im Team ausblenden, „Zeitnahme-System nicht gesetzt“ als inaktive Zeitnahme, Bereich „Kasse“ abschaltbar,
  Auswahl der Apps im Anlegen-Dialog.

- **Nachtrag aus dem Review (22.11.2026):** Die Rückfrage beim Abschalten kam doch, aber ohne Sperre: Wer
  Zeitnahme, Anzeigen oder Livestream abschaltet, während gültige Geräte-Links daran hängen, bestätigt eine
  Rückfrage mit deren Zahl und den offenen Verbindungen (`GET /event/{id}/appUsage`, UPDATE EVENT,
  `TimingDeviceTokenService.appUsage`). Abschalten bleibt jederzeit möglich; die verworfene Alternative
  („nur, solange nichts daran hängt“) bleibt verworfen. Grund: Ein Klick legte sonst die Posten einer laufenden
  Regatta still, ohne dass es jemand sah. Laufende Startsequenzen und Läufe zählt die Rückfrage nicht; sie hängen
  an Konten, nicht an Geräte-Links.
- Der Anlegen-Dialog fragt die Apps ab (nichts vorgewählt außer dem Regattabüro); die API-Vorgabe bleibt.

## Quellen

- Commits: `7fcc7f5d` (Plan), `a6041a20` (Schema, Vertrag, Außenwirkung), `03958d9c` (Oberfläche)
- Specs: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (5.4, 8, 10 C1, 11.8, 11.11),
  `docs/superpowers/plans/2026-11-22-c1-apps-aktivieren.md`
- Verwandte ADRs: ADR-0112, ADR-0115, ADR-0116, ADR-0117, ADR-0119, ADR-0124
