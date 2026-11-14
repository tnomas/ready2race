# Plan A3a – Einstellungen am richtigen Ort

Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (7.1–7.3, 7.5). ADR-0116.
Spur A: nur `frontend/` und Doku, kein Backend, keine `*.gen.ts`.

## Ziel

Jede Einstellung der Veranstaltung hat genau einen Ort: **„Veranstaltung einrichten"** (eigene Seite
`/event/$eventId/setup`) oder das **Zahnrad der App** (Seitenfläche über dem Arbeitsbild, Reiter „Für die
Veranstaltung" und „Dieses Gerät"). Der Dialog „Veranstaltung bearbeiten" und der Bereich „Einstellungen"
(`?tab=settings`) entfallen.

## Architektur

1. **Eine Schreibstelle** `components/event/settings/eventSettingsWrite.ts`:
   `writeEventSettings(eventId, patch, api?)` liest die Veranstaltung frisch (`getEvent`), setzt nur die Felder des
   `patch` auf `eventDtoToUpdateRequest(frisch)` und schreibt (`updateEvent`). Schreibvorgänge je Veranstaltung laufen
   nacheinander (Warteschlange), damit zwei schnelle Schalter sich nicht gegenseitig überschreiben. Reine Logik mit
   Vitest; B3 tauscht nur diese Datei gegen die Abschnitts-Endpunkte.
2. **Verzeichnis der Einstellungen** `pages/event/appSettingsLogic.ts`: je App die Abschnitte (Regattabüro nach
   Bereichen), wer sie sieht (bedient den Bereich), wer sie ändert (heute UPDATE EVENT; Material: Schreibrecht des
   Anbieters), welche Apps ein Zahnrad haben und welche Art (Seitenfläche oder Sprung), Umleitung alter Adressen
   (`?tab=settings#…`, `material?tab=settings`). Vitest.
3. **Seitenfläche** `components/appbar/AppSettingsSheet.tsx` mit Kontext `AppSettingsContext` (Öffnen von überall:
   Zahnrad, Band „Jetzt", „Vorgabe · abweichen" am Wettkampf, Filter-Chip im Dashboard). Tiefer Link
   `?settings=<app>[.<abschnitt>]` auf der Veranstaltungsseite. „Dieses Gerät" einer Seite, deren Zustand an der
   Seite hängt (Schiedsrichter-Dashboard), kommt per Portal aus der Seite in die Fläche.
4. **Baustein** `components/ui/SettingRow.tsx` + `SettingSection.tsx`: Bezeichnung und Wert in einer Zeile, ein Satz
   Wirkung (≤ 120 Zeichen), „Wirkt auf: …", „Mehr dazu" eingeklappt, „Erweitert" eingeklappt, Lesesicht ohne
   Bedienelement, Rückmeldung des Speicherns an der Zeile. `useEventSetting` verbindet Zeile und Schreibstelle.
5. **Speichern:** sofort je Einstellung (Schalter, Auswahl beim Wählen; Text und Datum beim Verlassen/Enter mit
   „Übernehmen"). Matrizen, die der Server als Ganzes ersetzt (Prüfungsschweregrad), speichern je Abschnitt.

## Zuordnung

| heute | Einstellung | neu |
|---|---|---|
| Dialog | Name, Beschreibung, Ort | Einrichten › Stammdaten |
| Dialog | Challenge-Modus, Ergebnistyp | Anlegen-Dialog; Einrichten zeigt ihn nur an |
| Dialog; Einstellungen › Dokumente | Veröffentlicht; Dokumente der Veranstaltung | Einrichten › Veröffentlichung |
| – | Apps, Team | Einrichten (Stelle vorgesehen, C1/C2) |
| Wettkämpfe & Tage; Einstellungen; Dialog | Veranstaltungstage mit „Betrieb ab"; Wertungskategorien; Bezeichnung gemischter Teams | ⚙ Regattabüro › Planung |
| Dialog; Einstellungen; Fixieren | Meldezeitraum, Nachmeldung bis, Selbstanmeldung, Personen anderer Vereine, Teilnahmebedingungen, Meldungsnummern (nur Anzeige + Sprung), Challenge einreichen/verifizieren | ⚙ Regattabüro › Meldungen |
| Einstellungen › Durchführung | Lauf beenden und nächsten aufrufen, Folgerunden; Erweitert: Durchführung aktualisiert sich selbst + Takt | ⚙ Regattabüro › Renntag |
| Dialog; Einstellungen › Dokumente; global | Ergebnisse öffentlich ab; Export-Mappe; Urkunden-/Listenvorlage (wirksamer Wert, Verweis) | ⚙ Regattabüro › Ergebnisse |
| Dialog; Globale Einstellungen | Rechnungspräfix, Zahlungsziele (14 Tage am Feld), Bankverbindung und Kontakt je Veranstaltung (Vorgabe sichtbar), Rechnungsvorlage (Verweis) | ⚙ Regattabüro › Kasse |
| Zeitplan-Popover | Zeitplan-Darstellung | ⚙ Regattabüro › Dieses Gerät |
| Kachel/Zahnrad „Prüfungen verwalten" | Prüfungsschweregrad | ⚙ Schiedsrichter |
| Dashboard-Popover | Schalter des Dashboards | ⚙ Schiedsrichter › Dieses Gerät |
| Dialog | Pausen auf Anzeigen zeigen | ⚙ Anzeigen |
| Einstellungen › Zeitnahme | Zeitnahme-Konfiguration (unverändert) | ⚙ Zeitnahme (Seitenfläche, A3b gestaltet) |
| Bereich „Szenen" | Szenen-Verwaltung | ⚙ Livestream (Sprung, A3b) |
| Material-Reiter „Einstellungen"; Einstellungen › Material | Vergabe geschlossen, Angebote; Anbieter einladen | ⚙ Materialvermietung |
| Zahnrad in der Durchführung | Folgerunden je Wettkampf | am Objekt: „Vorgabe: … · abweichen" |
| Sprecher-Board | Anzeige anpassen | bleibt am Board (Arbeitsplatz ohne Rahmen) |

## Entfällt

`SettingsTab.tsx` samt Sprungleiste und `EVENT_SETTINGS_ANCHORS`; `EventExecutionSettings.tsx`; der Bearbeiten-Teil
von `EventDialog` (bleibt nur zum Anlegen); `ScheduleSettingsPopover.tsx`; `DashboardSettingsPopover` als Popover;
`CheckSeverityDialog` als Dialog; `RoundProgressionSetting` als Popover; Reiter `settings` der Material-Seite;
`'settings'` aus `EVENT_TAB_KEYS`; Bereich „Szenen" der App Livestream; tote i18n-Schlüssel.

## Aufgaben

1. Schreibstelle + Tests. 2. Verzeichnis + Umleitungen + Tests. 3. Baustein, Fläche, Kontext, Zahnrad.
4. Inhalte je App. 5. Einrichten-Seite, Anlegen-Dialog knapp, Tabelle ohne Bearbeiten. 6. Alter Ort weg, Band,
Fixieren-Dialog, Folgerunden am Wettkampf. 7. App ansehen (Rollen, 375/768). 8. ADR-0116, Testkatalog A3a,
Prüfungen, Übergabe.
