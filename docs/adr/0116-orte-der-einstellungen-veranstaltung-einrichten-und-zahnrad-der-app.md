# ADR-0116: Jede Einstellung hat genau einen Ort: „Veranstaltung einrichten“ oder das Zahnrad ihrer App

- Status: angenommen; in Teilen ersetzt durch ADR-0131 (Seitenfläche, „Übernehmen“, Reiter „Dieses Gerät“; „ein Ort je Einstellung“ und die Schreibstelle gelten weiter)
- Datum: 2026-11-15
- Bereich: frontend

## Kontext

Die Einstellungen einer Veranstaltung lagen an zwei konkurrierenden Orten – dem Dialog „Veranstaltung bearbeiten“
(19 Felder ungruppiert) und dem Bereich „Einstellungen“ (eine 3849 px lange Seite mit Sprungleiste) – und an acht
weiteren Stellen (Zahnrad-Popover im Zeitplan, im Dashboard und in der Durchführung, Dialog „Prüfungen verwalten“,
Reiter „Einstellungen“ der Materialvermietung, Fixieren-Dialog). Beide Formulare schrieben über `PUT /event` das
ganze Objekt und trugen die Werte des anderen aus ihrem Ladestand mit. Der Besitzer wollte jede Einstellung dort,
wo man sie erwartet, mit verständlicher Wirkung, und ausdrücklich ein mutiges Design (Design 2.2, 3.6, 7).

## Entscheidung

1. **Zwei Orte.** Was die Veranstaltung als Ganzes ausmacht (Stammdaten, Veröffentlichung, später Apps und Team),
   steht auf der Seite **„Veranstaltung einrichten“** (`/event/$eventId/setup`, erreichbar von der Startseite, Recht
   UPDATE EVENT ab OWN). Alles, was die Arbeit einer App bestimmt, steht im **Zahnrad der App** in der Kopfleiste.
   Angelegt wird eine Veranstaltung in einem knappen Dialog (Name, Beschreibung, Ort, Challenge-Modus).
2. **Das Zahnrad öffnet eine Seitenfläche** über dem Arbeitsbild (rechts, auf dem Telefon von unten), mit den Reitern
   „Für die Veranstaltung“ und „Dieses Gerät“. Die Abschnitte stehen im App-Verzeichnis (`AppSettings.kind =
   'sheet'`, `SettingsSection` mit `area`, `edit`, optional `see`): Einen Abschnitt sieht, wer den zugehörigen
   Bereich bedient; ändern darf, wer `edit` erfüllt, alle anderen sehen die Werte ohne Bedienelemente. Das
   Regattabüro hat einen Abschnitt je Bereich. Eine Lesesicht hat kein Zahnrad. Adresse: `?settings=<app>[.<abschnitt>]
   [&pane=device]` auf der Veranstaltungsseite; alte Adressen `?tab=settings#…` und `material?tab=settings` leiten
   dorthin um.
3. **So sieht eine Einstellung aus** (`SettingRow`/`SettingSection` in `@components/ui`): Bezeichnung und Wert in
   einer Zeile, darunter ein Satz zur Wirkung, „Wirkt auf“ als Marken, längere Erklärung hinter „Mehr dazu“,
   Selteneres unter „Erweitert“; geerbte bzw. leere Werte nennen, was dann gilt („Vorgabe des Ausrichters: …“,
   „Ohne Wert: 14 Tage nach Rechnungsstellung“). Die einzige Bewegung ist die Antwort auf das eigene Speichern: Die
   linke Kante der Zeile leuchtet kurz auf, ein Fehler bleibt rot stehen.
4. **Speichern sofort je Einstellung.** Schalter und Auswahlen speichern beim Umlegen, Text und Datum mit
   „Übernehmen“ oder Enter. Jede Zeile schreibt über **eine** Schreibstelle (`writeEventSettings`): Veranstaltung
   frisch lesen, nur die Felder des Patch ersetzen, schreiben; Schreibvorgänge derselben Veranstaltung laufen
   nacheinander. Nur Matrizen, die der Server als Ganzes ersetzt (Prüfungsschweregrad), speichern je Abschnitt
   mit einem Knopf.
5. **Abweichung am Objekt.** „Folgerunden automatisch erzeugen“ zeigt am Wettkampf nur „Vorgabe der Veranstaltung ·
   abweichen“; „Vorgabe“ öffnet das Zahnrad an der Stelle, die Erklärung steht dort.
6. **„Dieses Gerät“** kommt aus geräte-lokalen Schaltern (`deviceSettings`, `shortLabels`). Hängt der Zustand an der
   Seite (Schiedsrichter-Dashboard), rendert die Seite ihn per Portal in die Fläche; außerhalb des Rahmens
   (Helfer-App) behält sie eine eigene Fläche.

## Verworfene Alternativen

- **Eine große Einstellungsseite** (alle Abschnitte untereinander, wie der bisherige Bereich): wiederholt das
  Problem – lange Seite, kein Bezug zur Arbeit, jeder sieht alles.
- **Einstellungen als eigene Seiten je App:** verliert das Arbeitsbild; man sieht die Wirkung nicht und muss
  zurückfinden. Für Zeitnahme und Livestream folgt in A3b das Einrichten direkt im Arbeitsbild (Design 7.5).
- **Ein Speichern-Knopf je Abschnitt für alle Felder:** wieder ein Formular mit einem Knopf unten; ungespeicherte
  Änderungen gehen beim Schließen verloren. Sofortiges Speichern mit Rückmeldung an der Zeile ist leichter, und die
  Schreibstelle verhindert das Überschreiben fremder Werte.
- **Ladestand der Seite als Basis des Schreibens:** genau das unsichtbare Mittragen, das abgeschafft wird.
- **Zahnrad für Helfer und Sprecher im Rahmen:** Die Helfer-App hat keine Einstellungen, die nicht die Arbeit selbst
  sind (Aufgaben, Schichten); das Sprecher-Board ist ein Arbeitsplatz ohne Rahmen und behält seinen Dialog „Anzeige
  anpassen“ (gerätelokal) am Board.

## Konsequenzen

- `PUT /event` bleibt ein Ganzes; Stufe B3 teilt ihn in Abschnitte mit eigenem Recht. Dann ändert sich nur
  `components/event/settings/eventSettingsWrite.ts` und die `edit`-Regeln im App-Verzeichnis.
- Mit den heutigen Rechten ändert nur UPDATE EVENT; Kasse, Meldestelle, Schiedsrichter, Sprecher sehen ihre
  Abschnitte lesend. Die Wettkampfleitung sieht die Materialvermietung weiter nicht (A1-Review O3).
- Die Rechnungsvorlage je Veranstaltung lässt sich schreiben, aber nicht lesen (`GET /documentTemplateType` ohne
  `event`); die Urkunden- und Listenvorlagen gelten nur global. Gezeigt wird der wirksame Wert des Ausrichters.
- Die Meldungsnummern-Regel schreibt weiter die Fixierung; das Zahnrad zeigt sie mit Sprung dorthin.
- Zeitnahme zeigt bis A3b die alte Konfiguration unverändert in der Fläche, Livestream springt auf die
  Szenen-Verwaltung; der Bereich „Szenen“ bleibt bis dahin die Heimat der Regie im Rahmen.
- Der Prüfungsschweregrad hat keine Vorgabe je Veranstaltung, nur Werte je Wettkampf; deshalb gibt es am
  Wettkampf keine „Vorgabe · abweichen“-Zeile dafür.

## Quellen

- Commits: `e24f9b7a` (Plan), `8c7dce6c` (Schreibstelle), `019ad769` (Zahnrad und Einrichten), `cc410f2f`, `36662d01`
- Specs: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (7), Plan
  `docs/superpowers/plans/2026-11-14-a3a-einstellungen.md`
- Verwandte ADRs: ADR-0112, ADR-0114
