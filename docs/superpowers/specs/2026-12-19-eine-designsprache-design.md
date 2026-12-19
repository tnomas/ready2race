# Eine Designsprache für Ready2Race

Stand 19.12.2026. Auftrag: Die Anwendung soll sich wie aus einem Guss anfühlen. Sprecher-Ansicht und Regie
dürfen auf ihre Nutzer zugeschnitten bleiben, alles andere spricht eine Sprache. Funktionen bleiben, wie sie
sind; Abläufe (vor allem die Meldung von Booten) dürfen verständlicher werden.

## Befund aus dem Durchlauf

Durchgespielt am Testbestand (DM Coastal Rowing 2026, Zeitnahme- und Streamtest, Nachtregatta) in den Rollen
Besucher, Verein, Wettkampfleitung, Schiedsrichter, Zeitnahme, Helfer.

- Die Verwaltung (Rahmen, Einstellungen, Regattabüro) und die öffentlichen Ergebnisse sprechen bereits eine
  Sprache: Arbeitsfläche und Karten mit feinem Rahmen, Radien 8/12, Überschriften in 600.
- **Brüche:** Schiedsrichter-Dashboard, Leitstand, Zeitnahme-Posten, Startanzeige und die gesamte Helfer-App
  laufen im unveränderten Mandanten-Theme (Überschriften 3 rem in Normalschnitt, Knöpfe mit Schatten, große
  Felder mit schwebenden Beschriftungen, weiße Schrift auf der Primärfarbe). Wer vom Regattabüro an den Steg
  wechselt, wechselt sichtbar das Produkt.
- **Doppelte Überschriften:** „Wettkämpfe“, „Meldungen“, „Boards“ stehen als Seitenkopf und direkt darunter
  noch einmal als Abschnitt.
- **Leerzustände ohne Richtung:** „Noch keine Boards angelegt“, „Noch keine Einträge vorhanden“ als bloßer Text.
- **Meldung aus Vereinssicht:** „Meine Meldung“ zeigt dem Verein eine Tabelle mit „Erstellt am / Verein /
  Meldegelder / Nachricht“, in der höchstens eine Zeile steht; der Einstieg „Zur Meldung“ ist ein kleiner Knopf
  oben rechts. Im Assistenten steht je Wettkampf ein grauer Block mit Euro-Zeichen und „Gebühren –“, auch wenn
  nichts zu zahlen ist; die Wettkämpfe sind unsortiert (M2, M3, M1) und nicht durchsuchbar.
- **Öffentlicher Einstieg:** Startseite und Anmeldung stehen im Verwaltungsrahmen mit Seitenleiste, die
  Ergebnisse in einem eigenen Rahmen ohne Logo. „Hier registrieren“ klebt am unteren Fensterrand.
- **Kleinigkeiten mit großer Wirkung:** „Läuft · 50439 min“, Versal-Zwischenzeilen („IN VORBEREITUNG · LÄUFT ·
  KLÄRUNG“), Tabellenzellen oben, Aktionssymbole mittig.

## Wege

1. **Ein Theme mit zwei Dichten (gewählt).** `adminTheme` wird zur einen Designsprache und bekommt neben der
   Dichte „Schreibtisch“ die Dichte „Touch“ für Steg, Posten und Handy: dieselben Flächen, Radien, Rahmen,
   Farbableitungen, Fokusringe und Bausteine, aber größere Schrift und Klickziele. Regie und Sprecher bleiben
   unangetastet. Kleinster Eingriff mit größter Wirkung, kein Verhalten ändert sich.
2. Jede Arbeitsfläche einzeln neu gestalten. Verworfen: teuer, und die Einheit hinge wieder an Disziplin statt
   am Theme.
3. Neues Erscheinungsbild für alles (neue Schrift, neue Farben). Verworfen: Schrift und Farben gehören dem
   Ausrichter (ADR-0126); die Sprache muss mit jedem Mandanten-Theme tragen.

## Regeln der Designsprache

**Flächen.** Arbeitsfläche `canvas`, Inhalt auf `paper` mit Rahmen `border`, kein Schatten außer für
Schwebendes (Menü, Popover, Dialog). Radien: Bedienelement 8, Behälter 12, Chip 6.

**Schrift.** Schrift des Mandanten. Genau ein `h1` je Seite (`PageHeader`). Abschnitt `h2`, Kartentitel `h3`.
Ein Abschnitt wiederholt nie den Seitentitel; trägt eine Seite nur einen Inhalt, entfällt die
Abschnittsüberschrift. Keine Versalien für Beschriftungen: Zwischenzeilen sind `subtitle2` in
`text.secondary`, Satzschreibung. Zeiten, Plätze und Zähler mit `fontVariantNumeric: 'tabular-nums'`.

**Dichte.** „Schreibtisch“ (Verwaltung, öffentliche Seiten): Fließtext 16/14 px, Knopf 36 px, auf dem Handy
44 px. „Touch“ (Schiedsrichter-Dashboard, Leitstand, Posten, Startanzeige, Helfer-App): Fließtext 16–18 px,
Knopf mindestens 48 px, Überschriften eine Stufe größer. Sonst identisch.

**Aktionen.** Je Ansicht eine gefüllte Hauptaktion; Nebenaktionen umrandet, Verweise als Textknopf.
Seltenes und Zerstörendes im ⋮-Menü. Die Aktion heißt überall gleich (Knopf „Meldung absenden“ → Meldung
„Meldung abgesendet“). Symbolknöpfe tragen `aria-label` und Tooltip.

**Zustände.** Leer, Laden, Fehler kommen aus `@components/ui` (`EmptyState`, `LoadingState`, `ErrorState`).
Ein Leerzustand sagt, was hier stehen wird, und bietet den nächsten Schritt an, wenn die Person ihn gehen darf.

**Sprache.** Sie-Form, Satzschreibung, Verben statt Substantivketten. Dauern lesbar: unter 90 Minuten in
Minuten, darunter Stunden, ab zwei Tagen Tage („seit 35 Tagen“), eine Stelle: `utils/humanDuration.ts`.

**Zugeschnitten bleiben:** Regie (`/streamPanel`), Sprecher (`/speaker/…`), Boards und Stream-Szenen
(Anzeigen, keine Bedienoberflächen).

## Umfang dieser Runde

1. Theme: Dichte „Touch“, `WorkplaceThemeScope` für Schiedsrichter-Dashboard und alles unter `/timing`,
   Helfer-App im selben Theme. Tabellenzellen mittig, Chips und Hinweise einheitlich.
2. Meldung aus Vereinssicht: „Meine Meldung“ als Zustand mit nächstem Schritt statt Tabelle; Assistent mit
   sortierter, durchsuchbarer, kompakter Wettkampfliste, Gebühren nur, wenn es welche gibt, Zähler „n von m“.
3. Verwaltung: doppelte Überschriften, Leerzustände, Versalien, Dauern.
4. Öffentlicher Einstieg: ein Kopf für Startseite, Anmeldung, Registrierung und Ergebnisse; Anmeldung ohne
   Seitenleiste; Registrieren-Verweis an der Karte.

## Nicht Teil

Keine neuen Funktionen, keine API-Änderung, keine Migration. Regie, Sprecher, Boards, Stream bleiben. Kein
neuer Schriftsatz, keine neuen Markenfarben.

## Abnahme

Je Rolle im Browser: Besucher (Start, Ergebnisse, Anmeldung), Verein (Meine Meldung, Assistent bis „Prüfen &
absenden“), Leitung (Startseite, Regattabüro, Einstellungen), Schiedsrichter (Dashboard), Zeitnahme
(Leitstand, Posten), Helfer (App-Anmeldung, Dashboard). Hell und dunkel in der Verwaltung, 375 px Breite für
öffentliche Seiten und Helfer-App. `npm test`, `npm run build`, `npm run lint` grün.

## Nachtrag aus der Umsetzung (19.12.2026)

- **Arbeitsplätze zeichnen immer hell.** Der Versuch, Steg und Leitstand dem Dunkelmodus der Verwaltung folgen zu
  lassen, ergab graue Schrift auf dunklem Grund: Die Zustandsfarben und Grautöne der Lauf-Karten sind fest auf helle
  Flächen abgestimmt. `WorkplaceThemeScope` und `TouchThemeScope` rufen `adminTheme(outer, false, 'touch')`.
- **Tabellen:** Text und Symbole einer Zeile stehen auf einer Höhe (Zellen als Spalten-Flex in `EntityTable`).
- **Offen geblieben:** Texte der Helfer-App duzen weiter; die Einzelwettkämpfe im Meldeassistenten haben nur die
  Sortierung bekommen, keine Suche; `/event` (öffentliche Liste) ist für Besucher nur noch per Adresse erreichbar.
- Offene Handtests: `docs/superpowers/specs/2026-12-19-eine-designsprache-testkatalog.md`.
