# Einstellungen auf einer Seite, Arbeitsplätze im eigenen Fenster – Design

Stand 28.11.2026. Baut auf dem Umbau „Apps, Einstellungen, Ausrichter“ auf
(`2026-11-14-apps-einstellungen-ausrichter-design.md`, ADR-0112 bis 0130) und ändert zwei seiner Entscheidungen:
die Seitenfläche der Einstellungen (ADR-0116) und den Weg in die Vollbild-Arbeitsplätze (ADR-0112, ADR-0118).

## 1. Anlass

Urteil des Besitzers nach dem Abschluss-Durchlauf: Die Einstellungen sind „irre komplex“, und der Wechsel in
Regie, Zeitnahme und Sprecher fühlt sich falsch an – die Arbeitsplätze öffnen unerwartet im Vollbild, man merkt
nicht, dass man die Hauptanwendung verlässt. Dass es eigene Vollbild-Anwendungen sind, ist gewollt.

Gemessen an der laufenden App (1440 × 900, Veranstaltung mit allen Apps):

| Fläche | Befund |
|---|---|
| ⚙ Regattabüro (Seitenfläche, 640 px) | 24 Einstellungen, 4763 px Inhalt bei 782 px sichtbar; ganze Tabellen mit Suche und Blättern in der Spalte |
| Eine Zeile | Schalter 124–180 px hoch: Bezeichnung, Satz, „Wirkt auf“-Marken, „Mehr dazu“ |
| Veranstaltung einrichten | 3455 px, eine Spalte, auf 820 px begrenzt |
| Ausrichter (`/organizer`) | 3151 px: Stammdaten, Erscheinungsbild und elf Mailvorlagen untereinander; Menüpunkt und Überschrift heißen verschieden |
| Speichern | vier Arten: Schalter sofort, Textfelder mit „Übernehmen“, Prüfungen mit eigenem Knopf, Arbeitsplätze sofort |
| Orte | rund 14: ⚙ von vier Apps, „Einrichten“ von zwei, „Veranstaltung einrichten“, fünf Ausrichter-Seiten, System, „Dieses Gerät“, drei Geräte-Dialoge |
| Zeitnahme im Rahmen | Seitenleiste mit „Leitstand“ (verlässt den Rahmen im selben Fenster), „Posten“ (Zwischenseite, `?tab=stations`), „Mobile Erfassung“ (neues Fenster); das ⚙ der Kopfleiste springt in den Leitstand |

Leitstand und Regie im Zustand „Einrichten“ funktionieren: volle Breite, Wirkung neben dem Regler. Sie bleiben.

## 2. Ziele

- Wer eine Einstellung sucht, findet sie an **einem** Ort je Veranstaltung, mit Übersicht und Suche.
- Ein Abschnitt passt bei 1440 × 900 auf höchstens anderthalb Bildschirme; ein Schalter braucht höchstens 72 px Höhe.
- Listen (Tage, Wertungskategorien, Bedingungen, Export-Mappe, Dokumente, Team) haben volle Breite.
- Es gibt **ein** Speicherverhalten.
- In einen Arbeitsplatz wechselt man bewusst: eigenes Fenster, überall gleich gekennzeichnet, ohne Zwischenseite.
- Alles, was ein Arbeitsplatz an Einstellungen hat, liegt hinter **einem** Zahnrad oben rechts im Arbeitsplatz.

Nicht-Ziele: kein neues Recht, kein neuer Endpunkt, keine Migration; die Abschnitts-Endpunkte (ADR-0119) und die
Schreibstellen (`writeEventSettings`, `writeTimingConfig`, `writeStation`, `writeSceneGraphic`) bleiben. Inhalt der
Zustände „Einrichten“ in Leitstand und Regie bleibt. Plattform › System, die Kataloge unter „Vorlagen“ und die
Einstellungen der Helfer-App bleiben, wie sie sind. Kein geführter Assistent.

Was den Umbau scheitern ließe, auch wenn er technisch läuft: eine Einstellung, die man nach dem Umbau an zwei Orten
ändern kann; eine Seite, die ohne Scrollen weniger zeigt als heute; ein Arbeitsplatz, der sich bei jedem Klick in
einem weiteren Fenster öffnet; eine Rolle, die eine Einstellung nicht mehr erreicht, die sie heute erreicht.

## 3. Wege, die erwogen wurden

- **A – nur verdichten:** Seitenfläche bleibt, Zeilen schrumpfen. Kleinster Umbau; die Tabellen bleiben in 640 px,
  die vielen Orte bleiben.
- **B – Einstellungen als ganze Seite (gewählt, Entscheidung des Besitzers 28.11.2026):** ein Ort je Veranstaltung
  mit Navigation, kompakten Zeilen aus A, Listen als Unterseiten, Suche.
- **C – geführtes Einrichten in Schritten:** gut für die erste Regatta, langsam für die zehnte Änderung am Renntag;
  ersetzt B nicht. Nicht Teil dieses Umbaus.

Für die Arbeitsplätze: im selben Fenster bleiben und nur deutlicher ankündigen (verworfen: der Rahmen der
Hauptanwendung verschwindet weiter ohne Vorwarnung) gegen **eigenes Fenster mit Kennzeichnung** (gewählt, Vorschlag
des Besitzers).

## 4. Teil 1 – Die Einstellungsseite

### 4.1 Ort und Adressen

Eine Seite im Rahmen der Veranstaltung: `/event/$eventId/settings/$section`, Listen darunter
`/event/$eventId/settings/$section/$list`. `/event/$eventId/settings` leitet auf den ersten Abschnitt, den die
Person sieht. Die Seite ersetzt die Seitenfläche `AppSettingsSheet` und die Seite „Veranstaltung einrichten“.

Weiterleitungen (alte Links und Lesezeichen laufen weiter): `/event/$eventId/setup` → `…/settings/basics`;
`?settings=<app>[.<abschnitt>]` → der passende Abschnitt; `?settings=timing|livestream` wie heute in den
Arbeitsplatz (Abschnitt 5). `&pane=device` → `…/settings/device`.

Der Weg dorthin: **ein** Zahnrad oben rechts in der Kopfleiste der Hauptanwendung, immer an derselben Stelle. Es
öffnet den Abschnitt des Bereichs, in dem man gerade ist (Regattabüro › Kasse → „Kasse“), sonst den ersten
sichtbaren. Die Seite hat einen Rückweg an die Stelle, von der man kam. Das Zahnrad verlässt die Hauptanwendung nie.

Das Zahnrad erscheint, sobald die Person mindestens einen Abschnitt oder Eintrag der Seite sieht (4.2), sonst
nicht. Wer die Adresse ohne sichtbaren Abschnitt aufruft, landet auf der Startseite der Veranstaltung; wer einen
Abschnitt aufruft, den er nicht sieht, im ersten, den er sieht.

### 4.2 Aufbau

Links eine feste Navigation (240 px), rechts genau ein Abschnitt. Gruppen und Abschnitte:

| Gruppe | Abschnitte (`$section`) | Herkunft heute |
|---|---|---|
| Veranstaltung | Stammdaten (`basics`), Veröffentlichung (`publication`, mit Dokumenten als Liste), Apps (`apps`), Anbieter (`providers`, nur mit aktiver Materialvermietung), Team (`team`) | Seite „Veranstaltung einrichten“ |
| Regattabüro | Planung (`planning`), Meldungen (`registrations`), Renntag (`raceDay`), Ergebnisse (`results`), Kasse (`cash`) | ⚙ Regattabüro |
| Schiedsrichter | Prüfungen (`checks`) | ⚙ Schiedsrichter |
| Anzeigen | Anzeigen (`displays`) | ⚙ Anzeigen |
| Materialvermietung | Angebote (`offers`) | ⚙ Materialvermietung |
| Arbeitsplätze | „Zeitnahme einrichten ↗“, „Livestream einrichten ↗“ – keine Abschnitte, sondern Wege in den Arbeitsplatz im Zustand „Einrichten“ (eigenes Fenster) | ⚙ Zeitnahme, ⚙ Livestream |
| Dieses Gerät | Dieses Gerät (`device`): Darstellung des Zeitplans, Dashboard des Schiedsrichters | Reiter „Dieses Gerät“ |

Sichtbarkeit und Schreibrecht je Abschnitt bleiben die des App-Verzeichnisses (`settingsSectionEditable`, `see`,
Lesesicht mit Hinweis, wer ändert) bzw. UPDATE EVENT für die Gruppe „Veranstaltung“. Abschnitte abgeschalteter Apps
erscheinen nicht. Eine Gruppe ohne sichtbaren Abschnitt erscheint nicht. Welche Abschnitte es gibt und zu welcher
Gruppe sie gehören, steht weiter nur im App-Verzeichnis (`pages/event/eventApps.ts`); auch die Suche (4.6) filtert
nur darüber. Die Einträge „Zeitnahme einrichten ↗“ und „Livestream einrichten ↗“ sieht genau, wer heute das ⚙ der
App sieht (`settings.visible`: UPDATE TIMING bzw. UPDATE STREAM). „Dieses Gerät“ sieht, wer heute den Reiter sieht
(wer den Bereich Renntag bzw. das Dashboard bedient). Die Einstellungen des Sprecher-Boards gehören nicht hierher:
Sie liegen im Arbeitsplatz hinter dessen Zahnrad (5.3).

Breiten: Die Seite nutzt die Breite des Rahmens. Zeilen stehen in einer Spalte bis 880 px; Listen-Unterseiten
dürfen die ganze Breite nehmen. Am Telefon wird die Navigation zur ersten Ebene (Liste der Abschnitte), der
Abschnitt zur zweiten.

### 4.3 Die Zeile

`SettingRow` wird kompakt: links Bezeichnung und **ein** Satz (höchstens 90 Zeichen), rechts das Bedienelement.
„Wirkt auf“ und „Mehr dazu“ wandern hinter ein Info-Symbol an der Bezeichnung (Popover; mit Tastatur erreichbar).
Zeilen stehen in Gruppen mit einer kleinen Überschrift (`SettingGroup`, eine umrandete Fläche, Zeilen durch Linien
getrennt). Selten Gebrauchtes bleibt eingeklappt unter „Erweitert“ (gibt es schon, `advanced`).

Zusammengehöriges ist **eine** Gruppe mit Feldern nebeneinander und einem abgeleiteten Satz darunter:

- Meldezeitraum: Meldung ab · Meldeschluss · Nachmeldung bis, darunter in Worten, was daraus folgt („Regulär bis
  28.11. 17:00, danach Nachmeldung mit Nachmeldegebühr bis 29.11. 12:00“ bzw. „Meldung geschlossen“).
- Zahlungsziele: Meldegebühren · Nachmeldegebühren.
- Durchführung aktualisiert sich selbst: Schalter und Takt in einer Zeile.

Die Lesesicht bleibt: Wer nicht ändern darf, sieht den Wert als Text und einmal je Abschnitt, wer ihn ändert.

### 4.4 Listen

Eine Einstellung, die eine Liste ist, zeigt im Abschnitt nur eine Zeile: Bezeichnung, Zustand in Worten
(„3 Tage: 14.–16.08.“, „Keine Wertungskategorien“), rechts „Bearbeiten“. Sie öffnet die Unterseite mit der Liste in
voller Breite und einem Rückweg in den Abschnitt. Das gilt für Veranstaltungstage, Wertungskategorien,
Teilnahmebedingungen, Export-Mappe, Dokumente der Veranstaltung, Team und Anbieter. Die Listen selbst (Tabellen,
Dialoge) werden wiederverwendet, nicht neu gebaut.

### 4.5 Speichern

Ein Verhalten für alles: Jede Änderung gilt sofort. Schalter und Auswahlen beim Bedienen; Text-, Zahl- und
Datumsfelder beim Verlassen des Felds oder mit Enter, Esc verwirft die Eingabe. Es gibt keinen Knopf „Übernehmen“
und keinen Knopf „Prüfungen speichern“ mehr. Die Zeile zeigt „speichert“, kurz „gespeichert“ und einen Fehler, der
stehen bleibt, bis der nächste Versuch gelingt (wie heute). Damit entfällt die Rückfrage bei ungespeicherten
Entwürfen (`useSettingsDraft`).

Geschrieben wird wie heute je Feld als Teil-Update über den Endpunkt seines Abschnitts; `eventSettingsSections.ts`
und die Endpunkte bleiben, wie sie sind. Weist der Server einen Wert ab (etwa ein Meldeschluss vor „Meldung ab“),
bleibt die Eingabe im Feld stehen, die Zeile zeigt den Fehler mit dem Grund und nennt den zuletzt gespeicherten
Wert; nichts wird still zurückgesetzt. Die Prüfungen schreiben jede Änderung sofort über ihren bestehenden Endpunkt
(mit dem ganzen Stand, wenn er das verlangt), nacheinander je Gegenstand (`keyedQueue`).

### 4.6 Suche

Ein Suchfeld im Kopf der Einstellungsseite durchsucht Bezeichnungen, Sätze und Stichwörter aller Abschnitte, die
die Person sieht; ein Treffer öffnet den Abschnitt und hebt die Zeile hervor. Dafür steht jede Einstellung einmal
als Datensatz in einem Katalog (Kennung, Abschnitt, Text-Schlüssel, Stichwörter); die Zeilen beziehen ihre Texte von
dort. Der Schnellsprung der Kopfleiste („Springen zu …“) bietet dieselben Treffer an.

### 4.7 Texte

Jeder Satz einer Einstellung sagt, was für die Menschen an der Regatta geschieht, nicht was die Technik tut: kein
„Der Server …“, keine Feldnamen, höchstens 90 Zeichen. Alle bestehenden Sätze unter `settings.*` und auf den
Ausrichter-Seiten werden daraufhin durchgesehen (de, en, da). Feldbeschriftungen stehen einmal (nicht als
Überschrift und noch einmal im Feld); eine Adresse steht einmal.

### 4.8 Ausrichter

`/organizer` wird in drei Seiten geteilt, jede mit demselben Namen im Menü und als Überschrift: „Stammdaten &
Absender“ (`/organizer`), „Erscheinungsbild“ (`/organizer/appearance`), „Mailvorlagen“ (`/organizer/mails`). Sie
nutzen dieselben Zeilen und dasselbe Speicherverhalten. Auf „Vorlagen: Regattabüro“ heißt der Reiter „Globale
Einstellungen“ künftig „Vorgaben für alle Veranstaltungen“. Rechte unverändert (READ/UPDATE TEMPLATE beim
Ausrichter, Mailvorlagen nur mit UPDATE TEMPLATE).

## 5. Teil 2 – Arbeitsplätze

Arbeitsplatz heißt hier: Leitstand (Zeitnahme), Regie (Livestream), Sprecher-Board – die drei, die der Besitzer als
eigene Vollbild-Anwendungen genannt hat. Das Schiedsrichter-Dashboard bleibt eine Seite im Rahmen der
Hauptanwendung und bekommt den Kopf aus 5.3 nicht.

### 5.1 Öffnen

Ein Arbeitsplatz öffnet **immer in einem eigenen Fenster** (Browser-Tab), aus jedem Weg: App-Umschalter, Startseite
der Veranstaltung, Schnellsprung, Einstellungsseite. Jeder dieser Wege trägt dasselbe kleine Symbol „öffnet in
eigenem Fenster“ (↗) und den Namen des Arbeitsplatzes, nicht der App („Leitstand“, „Regie“, „Sprecher“). Im
App-Umschalter stehen die Arbeitsplätze unter einer Trennlinie „In eigenem Fenster“.

Das Fenster hat einen festen Namen je Arbeitsplatz und Veranstaltung. Ein zweiter Klick öffnet nie ein weiteres
Fenster: Er holt das offene nach vorn und lädt einen laufenden Arbeitsplatz dabei nicht neu (ein Leitstand im
Rennen verliert sonst seinen Zustand). Die Wege sind echte Links mit Adresse und Ziel-Fenster (Mittelklick,
Tastatur, Popup-Blocker); der Klick selbst fragt zuerst nach dem benannten Fenster und setzt die Adresse nur, wenn
es neu ist oder woanders steht (etwa „Einrichten“ statt Betrieb). Findet der Browser das Fenster nicht mehr, darf
es neu laden. Arbeitsplatz und Hauptanwendung liegen auf derselben Herkunft; die Verbindung zum öffnenden Fenster
bleibt bestehen und wird für „Schließen“ gebraucht (5.3).

Ausnahme: Wer in der Veranstaltung nur einen Arbeitsplatz bedient (etwa nur die Regie; das sagt wie heute
`startPageRedirect` aus dem App-Verzeichnis), landet direkt in ihm, im selben Fenster – es gibt für ihn keine
Hauptanwendung, die er verlassen würde.

### 5.2 Zeitnahme ohne Zwischenseite

Die App „Zeitnahme“ hat im Rahmen keine Seiten mehr; die Seitenleiste „Leitstand · Posten · Mobile Erfassung“ und
`?tab=stations` entfallen (`?tab=stations` leitet weiter).

- Wer den Leitstand bedient (UPDATE TIMING), öffnet aus dem Umschalter den Leitstand. Erfassung eines Postens öffnen
  und per Link teilen liegt dort im Reiter „Geräte“ (heute zusätzlich auf der Zwischenseite); der Weg „Mobile
  Erfassung“ ebenso.
- Wer nur Posten besetzt (APP_TIMING, Job Zeitnahme), öffnet aus dem Umschalter „Posten“: eine schlanke Seite im
  Kleid der Arbeitsplätze mit der Liste der Posten (Erfassung öffnen) und dem Weg in die mobile Erfassung. Teilen
  verlangt weiter UPDATE TIMING.

### 5.3 Der Kopf des Arbeitsplatzes

Leitstand, Regie und Sprecher (und die Posten-Seite) bekommen denselben Kopf aus einem Baustein:

- links: Name des Arbeitsplatzes, darunter die Veranstaltung;
- rechts, in fester Reihenfolge: Zustandsmarken des Arbeitsplatzes (Verbunden, Live …), **Zahnrad**, Vollbild (wo
  es das gibt), **Schließen**.

Das Zahnrad ist der einzige Weg zu allem, was der Arbeitsplatz an Einstellungen hat: im Leitstand und in der Regie
schaltet es in den Zustand „Einrichten“ (heute der Knopf „Einrichten“; im Zustand „Einrichten“ steht dort „Fertig“),
beim Sprecher öffnet es dessen Einstellungen (den bestehenden Dialog; sie gelten für dieses Gerät). „Schließen“
schließt das Fenster, wenn es aus der Hauptanwendung geöffnet wurde (es trägt den festen Namen und kennt das
öffnende Fenster); sonst führt es auf die Startseite der Veranstaltung. Wer nur diesen einen Arbeitsplatz bedient
und von der Startseite wieder hierher geleitet würde, sieht an der Stelle von „Schließen“ das Konto-Menü mit
„Abmelden“. Den Rückpfeil in den Rahmen gibt es nicht mehr.

In der Hauptanwendung gibt es kein Zahnrad, das in einen Arbeitsplatz springt. Auf der Einstellungsseite stehen
„Zeitnahme einrichten ↗“ und „Livestream einrichten ↗“ (Abschnitt 4.2) für alle, die dort einrichten dürfen.

## 6. Was der Umbau ersetzt

| Heute | Danach |
|---|---|
| `AppSettingsSheet`, `?settings=`, Reiter „Für die Veranstaltung“/„Dieses Gerät“ | Einstellungsseite; `?settings=` leitet weiter |
| Seite „Veranstaltung einrichten“ (`/event/$eventId/setup`) | Gruppe „Veranstaltung“ der Einstellungsseite; die Adresse leitet weiter |
| „Übernehmen“, „Prüfungen speichern“, `useSettingsDraft` | sofortiges Speichern |
| ⚙ von Zeitnahme und Livestream in der Kopfleiste | Einträge auf der Einstellungsseite und das Zahnrad im Arbeitsplatz |
| Zeitnahme › Posten (`?tab=stations`), Seitenleiste der Zeitnahme | Leitstand › Geräte bzw. Posten-Seite im eigenen Fenster |
| `workplaceBackLink`, Rückpfeil im Arbeitsplatz | „Schließen“ |
| `/organizer` als eine Seite | drei Seiten |

ADR: ein neues für die Einstellungsseite (ersetzt in ADR-0116 die Seitenfläche und „Übernehmen“; „ein Ort je
Einstellung“ und die Schreibstelle bleiben), ein neues für die Arbeitsplätze im eigenen Fenster (ersetzt in ADR-0112
und ADR-0118 die Rückwege und das Zahnrad der Kopfleiste). `AGENTS.md` Abschnitte 5 und 12 werden nachgezogen.

## 7. Dem Bau überlassen

- Schnitt der Routen und Bausteine, solange Adressen und Weiterleitungen aus 4.1 gelten; die Kennungen der
  Listen-Unterseiten (`$list`) und ihre Rückwege.
- Ob der Katalog der Einstellungen (4.6) die Zeilen erzeugt oder nur ihre Texte liefert.
- Form des Info-Popovers, der Hervorhebung eines Suchtreffers und des Symbols „eigenes Fenster“.
- Wie „Dieses Gerät“ des Schiedsrichters ohne geöffnetes Dashboard gezeigt wird (die Werte liegen im Browser).
- Reihenfolge der Stufen. Vorschlag: Bausteine und Speicherverhalten → Einstellungsseite mit Umzug und
  Weiterleitungen → Listen-Unterseiten → Texte → Suche → Ausrichter-Seiten → Kopf der Arbeitsplätze und eigenes
  Fenster → Zeitnahme ohne Zwischenseite.

## 8. Abnahme

- Jede Einstellung, die es heute gibt, ist auf der neuen Seite oder im Zahnrad ihres Arbeitsplatzes erreichbar,
  für jede Rolle, die sie heute erreicht (Gegenprobe mit den Rollen-Konten der Vorschau).
- Kein Abschnitt länger als anderthalb Bildschirme bei 1440 × 900; kein Schalter höher als 72 px; keine Tabelle in
  einer Zeile.
- Kein „Übernehmen“ und kein eigener Speichern-Knopf mehr in Einstellungen; kein „Der Server“ in ihren Texten.
- Alte Adressen (`/setup`, `?settings=…`, `?tab=stations`) führen an die richtige Stelle.
- Leitstand, Regie und Sprecher öffnen aus jedem Weg im eigenen Fenster, ein zweiter Klick öffnet kein weiteres;
  alle drei tragen denselben Kopf mit dem Zahnrad an derselben Stelle.
- Belegt wird im Browser an der laufenden Vorschau; was dort nicht gesehen wurde, steht als offener Handtest im
  Testkatalog.
