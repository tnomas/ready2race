# ADR-0131: Die Einstellungen einer Veranstaltung liegen auf einer Seite; alles speichert sofort

- Status: angenommen
- Datum: 2026-11-28
- Bereich: frontend
- Rekonstruiert: nein

## Kontext

ADR-0116 gab jeder Einstellung genau einen Ort: die Seite „Veranstaltung einrichten“ oder das Zahnrad ihrer App, das
eine Seitenfläche über dem Arbeitsbild öffnete. Nach dem Abschluss-Durchlauf (28.11.2026) war das Urteil des
Besitzers: zu komplex. Gemessen an der laufenden App bei 1440 × 900:

- Die Seitenfläche ist 640 px breit. Das Regattabüro brachte darin 24 Einstellungen auf 4763 px unter (gut sechs
  Bildschirme), samt ganzer Tabellen mit Suche und Blättern.
- Ein Schalter brauchte 124–180 px: Bezeichnung, Satz, Markenreihe „Wirkt auf“, Knopf „Mehr dazu“.
- Es gab vier Arten zu speichern: Schalter sofort, Textfelder mit „Übernehmen“, die Prüfungen des Schiedsrichters
  mit eigenem Knopf, die Arbeitsplätze sofort.
- Einstellungen lagen an rund 14 Orten ohne gemeinsame Übersicht und ohne Suche.

„Ein Ort je Einstellung“ hatte gehalten; es fehlte der eine Ort, an dem man alle findet, und der Platz.

## Entscheidung

1. **Eine Seite je Veranstaltung:** `/event/$eventId/settings/$section`, im Rahmen der Hauptanwendung. Links eine
   Navigation in Gruppen (Veranstaltung, je App mit Abschnitten, Arbeitsplätze, Dieses Gerät), rechts genau ein
   Abschnitt. Sie ersetzt die Seitenfläche und die Seite „Veranstaltung einrichten“; `/event/$eventId/setup`,
   `?settings=…` und `?tab=settings` leiten weiter. Welche Abschnitte es gibt, wer sie sieht und wer sie ändert,
   sagt weiter nur das App-Verzeichnis (`settingsNav`, `resolveSettingsSection` in `pages/event/eventApps.ts`); die
   Rechte je Abschnitt (ADR-0119, ADR-0120) ändern sich nicht.
2. **Ein Zahnrad in der Kopfleiste**, immer an derselben Stelle: Es führt in den Abschnitt des Bereichs, in dem man
   ist, sonst in den ersten sichtbaren, und verlässt die Hauptanwendung nie. Es erscheint nur, wenn die Person
   mindestens einen Eintrag sieht. Zeitnahme und Livestream stehen als Wege in ihren Arbeitsplatz auf der Seite
   (ADR-0132).
3. **Kompakte Zeilen in Gruppen:** Bezeichnung und ein Satz links, Bedienelement rechts; „Wirkt auf“ und „Mehr
   dazu“ hinter einem Info-Symbol. Zusammengehöriges ist eine Zeile mit mehreren Feldern und einem abgeleiteten Satz
   (Meldezeitraum, Zahlungsziele, Aktualisierung).
4. **Listen sind Unterseiten** (`/settings/$section/$list`) in voller Breite; im Abschnitt steht eine Zeile mit dem
   Zustand in Worten und „Bearbeiten“ (Tage, Wertungskategorien, Bedingungen, Export-Mappe, Dokumente, Team,
   Anbieter).
5. **Ein Speicherverhalten:** Jede Änderung gilt sofort – Schalter und Auswahlen beim Bedienen, Text-, Zahl- und
   Datumsfelder beim Verlassen des Felds oder mit Enter; Esc verwirft. Es gibt keinen Knopf „Übernehmen“ und keinen
   eigenen Speichern-Knopf mehr; die Rückfrage bei ungespeicherten Entwürfen entfällt. Ein abgelehnter Wert bleibt
   im Feld stehen, die Zeile nennt den Grund und den zuletzt gespeicherten Wert.
6. **Ein Katalog der Einstellungen** (`components/event/settings/settingsCatalog.ts`): Jede Einstellung steht dort
   einmal mit Abschnitt, Text-Schlüsseln und Stichwörtern; die Zeilen beziehen Bezeichnung und Satz von dort. Die
   Suche der Seite und der Schnellsprung der Kopfleiste durchsuchen ihn, gefiltert auf die sichtbaren Abschnitte.
7. **Regeln für den Satz einer Einstellung**, per Test gehalten (`i18n/settingsTexts.test.ts`): höchstens 90
   Zeichen, kein „Server“, keine Anrede mit Du. Er sagt, was für die Menschen an der Regatta geschieht; er muss
   weiter stimmen (gegen den Code lesen). Längeres gehört in „Mehr dazu“.

Das ersetzt in ADR-0116 die Seitenfläche, die Reiter „Für die Veranstaltung“/„Dieses Gerät“ (jetzt der Abschnitt
„Dieses Gerät“) und das Speichern mit „Übernehmen“. Es bleibt: jede Einstellung hat genau einen Ort, geschrieben
wird über `writeEventSettings` je Abschnitt als Teil-Update.

## Verworfene Alternativen

- **Nur verdichten, Seitenfläche behalten:** kleinster Umbau, aber die Tabellen bleiben in 640 px eingeklemmt und
  die vielen Orte bleiben ohne Übersicht.
- **Breitere Seitenfläche:** verdeckt das Arbeitsbild, das sie sichtbar lassen sollte, und bleibt eine lange Spalte.
- **Geführtes Einrichten in Schritten:** gut für die erste Regatta, langsam für die zehnte Änderung am Renntag;
  ersetzt die Seite nicht.
- **Der Katalog erzeugt die Zeilen:** Die Bedienelemente sind zu verschieden (Schalter, Feldgruppen, Listen,
  Zuordnungen); der Katalog liefert nur die Texte und bleibt damit die eine Quelle für Bezeichnung und Satz.
- **Ein Kontext, der nach einer Änderung das Arbeitsbild dahinter aktualisiert** (wie bei der Seitenfläche): Die
  Seite ist eine eigene Route; wer zurückgeht, lädt neu.

## Konsequenzen

- Wer einstellt, verlässt sein Arbeitsbild und kommt über den Rückweg (`?from=`) dorthin zurück. Für Einstellungen,
  deren Wirkung man sehen muss, gibt es weiter den Zustand „Einrichten“ im Arbeitsplatz (ADR-0118).
- Felder schreiben beim Verlassen: Ein Feld, das den Fokus hat, während die Seite verlassen wird, schreibt beim
  Aushängen genau einmal. Ein abgelehnter Wert wird beim Verlassen nicht erneut geschickt, Enter versucht es erneut.
- Die Prüfungen des Schiedsrichters schreiben jede Änderung mit dem ganzen Stand, nacheinander (`keyedQueue`).
- Eine neue Einstellung braucht einen Eintrag im Katalog (sonst findet die Suche sie nicht) und Texte in de, en, da,
  die den Text-Test bestehen. Eine neue Liste braucht eine Kennung in `SETTINGS_LISTS`.
- „Dieses Gerät“ des Schiedsrichters lädt die Wettkämpfe für seinen Filter mit einem Abruf des Dashboards; das
  Portal aus dem Dashboard in die Seitenfläche gibt es nicht mehr.
- Der Knopf „Veranstaltung einrichten“ auf der Startseite ist entfallen; das Zahnrad steht dort.
- Die Seiten des Ausrichters folgen denselben Regeln (`/organizer` „Stammdaten & Absender“, `/organizer/appearance`,
  `/organizer/mails`; Menüname gleich Überschrift). Seine Stammdaten nimmt der Server als Ganzes: Ein Feld schreibt
  über `writeOrganizerField` (frisch lesen, nur das Feld ersetzen, nacheinander), sonst überschreiben sich zwei
  Felder. Der Editor des Erscheinungsbilds und die Editoren der Mailvorlagen behalten ihren Knopf „Speichern“:
  Farben, Schrift und Logo gehören zusammen, ein halb geändertes Theme soll nicht öffentlich erscheinen.
- Die Suche kennt den Veranstaltungstyp nicht: Sie findet auch Zeilen, die es an dieser Veranstaltung nicht gibt
  (Challenge gegen Regatta), und öffnet dann nur den Abschnitt.
- Der Server weist einen Meldeschluss vor „Meldung ab“ nicht ab; den Widerspruch nennt der abgeleitete Satz der
  Gruppe „Meldezeitraum“.

## Quellen

- Spec: `docs/superpowers/specs/2026-11-28-einstellungen-und-arbeitsplaetze-design.md` (Abschnitt 4)
- Pläne: `docs/superpowers/plans/2026-11-28-einstellungen-und-arbeitsplaetze.md` und die Stufenpläne E1 bis E3
- Commits: `6417b4b4`, `3078e5c2` (Zeilen, Speichern), `0369be51`, `1f21b4ce` (Seite, Umzug), `b1b2881c`,
  `38c3f37a` (Katalog, Suche, Texte)
- Verwandte ADRs: ADR-0116 (in Teilen ersetzt), ADR-0112, ADR-0118, ADR-0119, ADR-0120, ADR-0132
