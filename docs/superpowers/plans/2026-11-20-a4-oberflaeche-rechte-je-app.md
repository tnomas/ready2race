# Plan A4 – Oberfläche auf Rechte je App und Abschnitte der Veranstaltung

Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (3.3, 5, 7.3, 7.4, 10).
Backend-Stand B3b: ADR-0117, ADR-0119, `docs/rechte.md`. Spur A: nur `frontend/` und Doku; kein Backend, kein
`api/`, keine `*.gen.ts`. Geprüft wird weiter die flache Privilegienliste des Kontos (`grants` erst in C2).

## Ziel

Jede Rolle sieht und bedient genau, was der Server ihr erlaubt: kein Knopf, der in 403 endet, keine erlaubte Arbeit,
die die Oberfläche versteckt. Die Einstellungen der Veranstaltung schreiben über die sieben Abschnitte; danach ruft
im Frontend niemand mehr das alte `PUT /event/{id}` (Voraussetzung für B3c).

## Zuordnung Bereich → Recht

| Bereich der Oberfläche | bedienen (`visible`/`writes`, Knöpfe, ⚙-Abschnitt) | lesend |
|---|---|---|
| Veranstaltung einrichten (Stammdaten, Veröffentlichung, Dokumente), Anbieter einladen | UPDATE EVENT | READ EVENT |
| Regattabüro · Planung (Wettkämpfe, Tage, Rundenstruktur, Wertungskategorien), ⚙ Planung | UPDATE COMPETITION | READ EVENT |
| Regattabüro · Meldungen (Fixieren, Bedingungen, Mail), ⚙ Meldungen | UPDATE REGISTRATION | READ REGISTRATION |
| Regattabüro · Renntag (Zeitplan, Aufrufen, Läufe, Folgerunden), ⚙ Renntag | UPDATE EXECUTION | READ EVENT |
| Regattabüro · Ergebnisse (Urkunden versenden, Export-Mappe), ⚙ Ergebnisse | UPDATE RESULT | READ EVENT |
| Regattabüro · Kasse, ⚙ Kasse | UPDATE INVOICE (Bereich: READ/CREATE INVOICE) | – |
| Schiedsrichter, ⚙ Prüfungsschweregrad | UPDATE LIVE_DASHBOARD | READ LIVE_DASHBOARD |
| Check-in/-out von Hand | UPDATE LIVE_DASHBOARD oder UPDATE EXECUTION | – |
| Zeitnahme (Leitstand, Einrichten, Posten-Tabelle) | UPDATE TIMING | – |
| Anzeigen, ⚙ Anzeigen | UPDATE BOARD | READ BOARD |
| Hinweis für alle | UPDATE EXECUTION oder UPDATE BOARD | – |
| Sprecher | READ BOARD | – |
| Livestream | UPDATE STREAM | READ STREAM |
| Helfer › Aufgaben/Schichten | UPDATE TASK | READ EVENT |
| Kataloge (Seite `/config`, Tabellen der Vorlagen) | UPDATE TEMPLATE | READ TEMPLATE |

Die Abschnitts-Notiz „Nur lesen – ändern darf …“ nennt je Abschnitt die zuständige Rolle.

## Architektur

1. **Feld → Abschnitt** (`components/event/settings/eventSettingsSections.ts`, rein, Vitest): Tabelle der sieben
   Abschnitte mit Feldern, leerbaren Feldern und Recht; `splitEventSettingsPatch(patch)` liefert je Abschnitt
   den Rumpf (nur die Felder des Patch, `undefined`/leer bei leerbaren Feldern ⇒ `clear`).
2. **Schreibstelle** `writeEventSettings`: schickt je Abschnitt `PUT …/setup|settings/<abschnitt>` nacheinander
   (Warteschlange je Veranstaltung bleibt), liest nicht mehr frisch (Teil-Update). `eventUpdateRequest.ts` entfällt.
3. **App-Verzeichnis** `eventApps.ts`: Bereichsregeln nach der Tabelle, `edit` und `readOnlyNoteKey` je Abschnitt.
4. **`EntityTable`** bekommt `readResource` neben `parentResource` (schreiben mit dem Bereichsrecht, lesen mit
   READ EVENT bzw. READ TEMPLATE); alle `parentResource={'EVENT'}` nach der Tabelle umgestellt.
5. **Kataloge mit `?event=`**: `catalogQuery(eventId)` (eine Stelle); jede Katalog-Lesung aus einer Veranstaltung
   heraus trägt den Parameter; gemeinsame Bausteine (Wettkampf-Formular, Rundenstruktur) bekommen die
   Veranstaltung als Eigenschaft.
6. **Fixieren** ohne Haken: Der Dialog zeigt die Regel (⚙ Meldungen, Schalter „Startnummer = Meldungsnummer“,
   jetzt dort schreibbar) und verweist dorthin; `finalizeSwitchState` entfällt.
7. **Anbieter einladen** über `getEventMaterialProviderCandidates`.
8. **Vereinsvertretung:** Abrufe, die ihr Recht nicht trägt, nur mit Recht.
9. **Anlegen:** `createEventRequest` schickt nur, was der Dialog abfragt (Vorgaben im Backend).
10. Gestaltung aus dem A3b-Review, soweit Zeit bleibt (Rangfolge laut Auftrag).

## Tests

- Vitest: `eventSettingsSections.test.ts` (jedes Feld genau ein Abschnitt, `clear`, Aufteilung),
  `eventSettingsWrite.test.ts` (Abschnitte, Reihenfolge, Fehler), `eventApps.test.ts` (Sichtbarkeit je Job:
  Meldestelle, Kasse, Renntag nur EXECUTION, Anzeigen, Sprecher nur READ BOARD, Abschnitte und `edit`),
  `eventPageLogic`/`competitionPageLogic` (Bereichsrechte), `catalogQuery`, `createEventRequest`.
- Prüfungen: `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint`, `npm test`, `npm run build`; `grep` auf
  `updateEvent(`, `alignMaterialNumbers`.
- Nachtest in der laufenden App (5179 → 8139) mit jedem Konto aus `testkonten.tsv`, `fetch`-Wrapper sammelt
  Antworten ≥ 400; Testkatalog Block A4.
