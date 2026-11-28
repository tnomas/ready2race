# Stufe E1 – Kompakte Zeilen, ein Speicherverhalten

Teil von `2026-11-28-einstellungen-und-arbeitsplaetze.md`; Spec
`specs/2026-11-28-einstellungen-und-arbeitsplaetze-design.md` (4.3, 4.5, 4.7, Abnahme 8).

**Ziel:** Jede Einstellungszeile ist kompakt (Schalter ≤ 72 px), „Wirkt auf“ und „Mehr dazu“ liegen hinter einem
Info-Symbol, Zeilen stehen in umrandeten Gruppen. Es gibt ein Speicherverhalten: sofort; Text-, Zahl- und
Datumsfelder beim Verlassen oder mit Enter, Esc verwirft. Kein „Übernehmen“, kein „Prüfungen speichern“, keine
Rückfrage bei Entwürfen. Der Ort der Einstellungen (Seitenfläche, „Veranstaltung einrichten“) bleibt (E2).

## Dateien

- `components/ui/SettingRow.tsx` (kompakt, Info-Popover, Fehlertext), neu `SettingInfo.tsx`, neu `SettingGroup.tsx`,
  `SettingSection.tsx` (Gruppen; lose Zeilen bilden eine Gruppe ohne Titel), `index.ts`.
- neu `components/event/settings/inputCommitLogic.ts` (+ Test), neu `CommitTextField.tsx` (ein Feld mit
  Entwurf, Speichern beim Verlassen/Enter/Aushängen, Esc verwirft).
- neu `components/event/settings/registrationPeriodLogic.ts` (+ Test).
- `EventSettingFields.tsx` (Feld über `CommitTextField`, Fehlergrund und zuletzt gespeicherter Wert an der Zeile),
  `eventSettingsContext.ts` (`errorOf`), `RaceOfficeSettings.tsx` (Gruppen Meldezeitraum, Zahlungsziele,
  Aktualisierung), `liveDashboard/CheckSeverityPanel.tsx` (sofort, `keyedQueue`, Zustand je Prüfung).
- `appbar/appSettingsContext.ts`, `appbar/AppSettingsSheet.tsx`: `useSettingsDraft`/`reportDraft` und die Rückfrage
  entfallen (kein Aufrufer mehr).
- `timing/leitstand/setup/BasicsSetup.tsx`, `stream/director/setup/GraphicSetupCard.tsx`: nur den überzähligen Knopf
  „Übernehmen“ entfernen (die Felder speichern dort schon beim Verlassen).
- `i18n/{de,en,da}/translations.json`.

## Aufgaben

- [x] `inputCommitLogic.test.ts` rot: unverändert + blur/enter → `none`; geändert + blur/enter → `save`; escape →
      `reset`; nur Leerraum geändert → `none`. Dann `commitDecision`.
- [x] `registrationPeriodLogic.test.ts` rot: vor Beginn (mit/ohne Nachmeldung, ohne Schluss), offen (mit/ohne
      Nachmeldung, ohne Schluss), Nachmeldung, geschlossen, ohne Werte, Schluss vor Beginn, Nachmeldung vor Schluss.
      Dann `registrationPeriodSummary`.
- [x] `SettingInfo`, `SettingGroup`, kompakte `SettingRow`, `SettingSection` mit Gruppen; Aufrufer prüfen
      (Leitstand `BasicsSetup`, Regie, Ausrichter-Seite, Dashboard-Gerät, Material, Apps, Einrichten).
- [x] `CommitTextField` + `EventInputSetting` darauf; Fehlergrund (403, Abweisung mit Meldung, sonst allgemein) und
      zuletzt gespeicherter Wert an der Zeile; Eingabe bleibt stehen.
- [x] Gruppen Meldezeitraum (drei Felder, Satz aus `registrationPeriodSummary`), Zahlungsziele (zwei Felder),
      Aktualisierung (Takt und Schalter in einer Zeile; Takt speichert beim Verlassen).
- [x] `CheckSeverityPanel` sofort: jede Änderung ein Schreiben über die Schlange je Veranstaltung mit dem ganzen
      Stand; Zustand an der Prüfung; Knopf und Schlüssel `settings.referee.checks.save` weg.
- [x] `useSettingsDraft`, `reportDraft`, Rückfrage und `settings.sheet.drafts.*`, `settings.row.apply|more|less` weg.
- [x] Prüfbefehle; Belege im Browser (Höhe Schalter, Länge der Fläche vorher/nachher, ein Schreiben beim Verlassen,
      keines mit Esc, abgelehnter Wert, Prüfung ohne Knopf, 375 px).

## Entscheidungen

- **Gruppen in `SettingSection`:** lose Zeilen hintereinander werden zu einer Gruppe ohne Titel zusammengefasst,
  `SettingGroup` steht für sich. So sieht jeder Abschnitt gleich aus, ohne dass jeder Aufrufer umbaut. `wide`
  (Leitstand › Grundlagen, Team) behält das Zwei-Spalten-Raster.
- **Meldezeitraum und Zahlungsziele** sind je eine Zeile mit `stacked`-Bedienelement aus mehreren beschrifteten
  Feldern; der Satz der Zeile ist beim Meldezeitraum abgeleitet. Zustand der Zeile = schlimmster Zustand ihrer Felder.
- **Speichern beim Aushängen:** Ein Feld, das beim Schließen der Fläche oder Abschnittswechsel noch einen geänderten
  Entwurf hat, schreibt beim Aushängen genau einmal (Browser feuern `blur` beim Entfernen nicht verlässlich). Ein
  Wert, der gerade geschrieben wird oder abgelehnt wurde, wird beim Verlassen nicht noch einmal geschickt; Enter
  versucht es erneut.
- **Datumsparameter** liefert `registrationPeriodSummary` als ISO-Text; formatiert wird in der Zeile mit
  `format.datetime` der Sprache.
- **Prüfungen:** der Endpunkt ersetzt die ganze Matrix; jede Änderung reiht ein Schreiben ein, das beim Start den
  jüngsten Stand nimmt. Ein Fehler bleibt an der Prüfung stehen, die Werte bleiben, bis ein Schreiben gelingt.
- **Ausrichter-Seite** (`/organizer`) behält ihr Formular mit „Speichern“ – das baut Stufe E4 um.

## Ergebnis (28.11.2026)

- Seitenfläche Regattabüro bei 1440 × 900: 4728 px → 3041 px Inhalt, 24 → 20 Zeilen; Schalter 124–155 px →
  54–71 px. „Veranstaltung einrichten“: 3455 px → 2720 px, Schalter 94–135 px → 51–86 px (86 px: Satz „Apps ›
  Materialvermietung“ mit 220 Zeichen, kürzt E3).
- Im Browser belegt: unverändert verlassen und Esc schreiben nicht, Verlassen schreibt einmal, Schließen der
  Fläche mit Fokus im geänderten Feld schreibt einmal, abgelehnter Wert (Ablehnung im Browser simuliert, der
  Server weist Meldeschluss vor „Meldung ab“ nicht ab) bleibt mit Grund und gespeichertem Wert stehen, eine
  Prüfung ändern ist ein Schreiben ohne Knopf, bei 375 px stehen die drei Felder des Meldezeitraums untereinander.
- In der 640-px-Fläche bricht das dritte Feld des Meldezeitraums in die nächste Zeile (ein Datum mit Uhrzeit
  braucht rund 200 px); auf der Seite aus E2 (880 px) stehen sie nebeneinander.
