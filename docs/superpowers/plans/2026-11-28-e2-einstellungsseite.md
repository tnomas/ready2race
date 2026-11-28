# Stufe E2 – Einstellungsseite, Umzug, Listen-Unterseiten

Teil von `2026-11-28-einstellungen-und-arbeitsplaetze.md`; Spec
`specs/2026-11-28-einstellungen-und-arbeitsplaetze-design.md` (4.1, 4.2, 4.4, 6, Abnahme 8).

**Ziel:** Die Einstellungen einer Veranstaltung liegen auf einer Seite im Rahmen,
`/event/$eventId/settings/$section` (Listen `/settings/$section/$list`): links die Navigation aus dem App-Verzeichnis,
rechts genau ein Abschnitt. Seitenfläche `AppSettingsSheet` und „Veranstaltung einrichten“ (`/setup`) gehen darin
auf und verschwinden; alte Adressen leiten weiter. Das Zahnrad der Kopfleiste ist ein Link auf die Seite. Listen
werden Unterseiten in voller Breite. „Dieses Gerät“ ist ein eigener Abschnitt, auch ohne geöffnetes Dashboard.
Sichtbarkeit und Schreibrecht bleiben exakt wie heute.

## Dateien

- `pages/event/eventApps.ts` (+ Test): `SettingsSectionId` um `basics | publication | apps | providers | team |
  device`, Gruppe „Veranstaltung“ (`EVENT_SETUP_SECTIONS`), `settingsNav`, `resolveSettingsSection`,
  `settingsLinkFor`, `deviceSettingsApps`; `workplaceBackLink` bleibt (W1).
- neu `pages/event/eventSettingsPageLogic.ts` (+ Test): Listen (`SETTINGS_LISTS`, `resolveSettingsList`),
  `legacySettingsRedirect`, `settingsListSummary`, `fromOf`/`splitFrom` (Rückweg `?from=`).
- `pages/event/appSettingsLogic.ts` (+ Test) entfällt; was davon bleibt (Übersetzung alter Adressen), steht in
  `legacySettingsRedirect`.
- `routes.tsx`: `/event/$eventId/settings[/$section[/$list]]`, Weiterleitungen von `/setup`, `?settings=`,
  `&pane=device`, `?tab=settings` (Veranstaltung und Material).
- neu `pages/event/EventSettingsPage.tsx`, `components/event/settings/SettingsNav.tsx`, `SettingsListPage.tsx`,
  `SettingsListRow.tsx`, `EventSetupSections.tsx`, `DeviceSettingsSection.tsx`; `AppSettingsContent.tsx` →
  `SettingsSectionContent.tsx`.
- `components/appbar/AppSettingsButton.tsx` (Link), `layouts/RootLayout.tsx` (kein Provider, Zahnrad auch auf der
  Startseite und der Einstellungsseite).
- entfernt: `AppSettingsSheet.tsx`, `appSettingsContext.ts`, `EventSetupPage.tsx`, `canOpenSetup` (wandert ins
  App-Verzeichnis), `?settings=`/`?pane=` in `searchParams.ts`.
- Aufrufer: `EventPage`, `LiveDashboardPage` (Portal weg, Chip → Link), `CompetitionsAndEventDays`,
  `RoundProgressionSetting`, `RaceDayBand`, `FinalizeRegistrations`, `InvoicesTab`, `MaterialDashboardPage`,
  `EventSettingFields`, `RaceOfficeSettings`, `AppNotActivatedState`, `EventDialog`, `EventStartPage`.
- `i18n/{de,en,da}/translations.json`.

## Aufgaben

- [x] `eventApps.test.ts` rot: `settingsNav` je Rolle (Leitung alles; Kasse Kasse + Meldungen lesend; Beobachter
      nur READ EVENT ⇒ nichts; nur Zeitnahme ⇒ nur „Zeitnahme einrichten ↗“; Konto nur an der Veranstaltung;
      UPDATE EVENT allein ⇒ Gruppe Veranstaltung ohne Team; READ STAFF ⇒ Team und lesende Stammdaten;
      abgeschaltete App fehlt samt Gruppe; Anbieter nur mit aktiver Materialvermietung; Einträge „einrichten ↗“ nur
      mit UPDATE TIMING/STREAM; „Dieses Gerät“ für Renntag bzw. Dashboard), `resolveSettingsSection`,
      `settingsLinkFor` (Bereich → sein Abschnitt, sonst erster; nur Arbeitsplätze ⇒ Übersicht; nichts ⇒ `null`).
- [x] `eventSettingsPageLogic.test.ts` rot: Listen je Abschnitt, unbekannte/fremde Liste; alle alten Adressen
      (`?settings=<app>[.<abschnitt>]`, `&pane=device`, `timing|livestream` mit und ohne Recht, unbekannte App,
      `?tab=settings#…`); Zusammenfassungen; `from` nur als eigener Pfad.
- [x] Logik umsetzen, grün.
- [x] Seite, Navigation (240 px, am Telefon erste Ebene), Abschnitte, Listen-Zeilen und -Unterseiten, Gerät.
- [x] Routen und Weiterleitungen; Zahnrad als Link; alte Orte und Aufrufer umstellen; tote Schlüssel weg.
- [x] Prüfbefehle; Belege im Browser (Leitung, Kasse, Beobachter, nur-DM; alte Adressen; Längen; Liste; 375 px).

## Entscheidungen

- **Gruppe „Veranstaltung“** sieht, wer heute „Veranstaltung einrichten“ öffnet (UPDATE EVENT ab OWN oder READ
  STAFF); ändern Stammdaten/Veröffentlichung/Apps nur mit UPDATE EVENT, Lesesicht mit Hinweis. Anbieter zusätzlich
  nur mit aktiver Materialvermietung (Einladen prüft die Liste weiter mit UPDATE EVENT GLOBAL), Team nur mit READ
  STAFF. Die Bedingungen wandern aus `canOpenSetup` ins App-Verzeichnis.
- **Kein Kontext für `notifyChanged`/`close`:** Die Seitenfläche lag über der Seite, die deshalb nach jeder Änderung
  neu laden musste. Die Einstellungsseite ist eine eigene Route; wer zurückgeht, lädt die Seite neu. Der Kontext
  entfällt ersatzlos (Abweichung vom Plan, der einen Seitenkontext vorsah).
- **Nur Arbeitsplätze:** Wer nur „Zeitnahme einrichten ↗“ sieht, bekommt das Zahnrad und landet auf
  `/settings` mit der Navigation als Inhalt; `resolveSettingsSection` liefert dort `null`, die Seite zeigt dann die
  Übersicht statt der Startseite. Ohne jeden Eintrag führt `/settings` auf die Startseite.
- **`legacySettingsRedirect(eventId, search, access)`** bekommt den Zugang dazu (Abweichung von der Signatur):
  `?settings=timing|livestream` führt wie heute nur mit dem Recht des Zahnrads in den Arbeitsplatz, sonst auf die
  Seite. Weitergeleitet wird im `beforeLoad` der Veranstaltungsseite (Lesezeichen, Mails).
- **Rückweg `?from=`:** der Pfad ohne Basis, nur eigene Pfade (`/…`, nicht `//…`); ohne ihn die Startseite.
- **Gerät des Schiedsrichters ohne Dashboard:** Der Abschnitt lädt das Dashboard einmal (dasselbe Recht wie der
  Bereich) für die Wettkampfliste; alle Werte stehen im Browser wie bisher.
- **Listen-Zeile:** „Bearbeiten“, wer den Abschnitt ändert, sonst „Ansehen“; der Zustand kommt aus demselben Abruf
  wie die Tabelle (kein neues Recht).

## Ergebnis (28.11.2026)

- Prüfung: tsc 0 Fehler, Lint 0 Fehler/80 Warnungen, 226 Testdateien/2767 Tests grün, Build grün.
- Abschnittslängen bei 1440 × 900 (Leitung, Abschlussregatta / DM): Stammdaten 417, Veröffentlichung 147, Apps 622,
  Anbieter – / 90, Team 107, Planung 300, Meldungen 380, Renntag 254, Ergebnisse 436 / 417, Kasse 621 / 625,
  Prüfungen 187, Anzeigen 110, Dieses Gerät 1258 / 1321 px – alle ≤ 1350.
- Im Browser belegt: Navigation je Rolle (Leitung, Kasse, Beobachter, nur-DM an beiden Veranstaltungen), kein
  4xx beim Öffnen jedes Abschnitts, Schreiben (Anzeigen, Kasse › Rechnungspräfix, Tage › Beschreibung) mit
  Rückstellung, alle alten Adressen, unbekannte und verbotene Kennungen, Rückweg `?from=`, 375 px ohne seitlichen
  Überlauf (auch Export-Mappe).
