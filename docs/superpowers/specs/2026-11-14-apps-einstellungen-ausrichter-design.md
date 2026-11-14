# Design: Apps rund um die Veranstaltung, Einstellungen am richtigen Ort, Ausrichter als Mandant

Stand: 14.11.2026 · **freigegeben**; der Umsetzungsstand je Stufe steht in den Plänen unter `docs/superpowers/plans/`.
Grundlage: Bestandsaufnahme vom 14.11.2026 (Frontend-Inventar mit 55 Einstell-Oberflächen, Backend-Inventar mit
448 Routen, Begehung der laufenden App als Admin, Materialanbieter und Vereinsvertreter, Katalog der Arbeitsplätze,
Einordnung aller 143 Tabellen) und die Entscheidungen des Besitzers vom selben Tag (Abschnitt 3).

Das ist kein einzelner Umbau, sondern ein Programm aus elf Stufen in zwei Spuren (Abschnitt 10). Dieses Dokument
legt das gemeinsame Zielbild fest; jede Stufe bekommt einen eigenen Plan und, wo sie eine Architekturentscheidung
trifft, ein ADR.

## 1. Anlass

1. Das Seitenmenü passt nicht: „Typischerweise ist man in einer Veranstaltung drin und muss dann dort gar nicht
   mehr rein."
2. „Veranstaltung bearbeiten" und „Einstellungen" doppeln sich. Einstellungen sind textlastig, ihre Wirkung ist kaum
   zu erkennen, „gefühlt kann man überall alles einstellen". Jede Rolle soll ihre Dinge einstellen können, sonst
   liegt jede Einstellung dort, wo man sie erwartet.
3. „Betrieb" ist unklar geschnitten. Es soll sofort klar sein, welchen Teil der Regatta man begleitet, und man soll
   sich in diesem Teil aufhalten können – wie in einer App, sauber mit den anderen verdrahtet. Apps sollen sich
   aktivieren lassen, damit die Oberfläche niemanden erschlägt.
4. Mandantenfähigkeit: Man legt Ausrichter an; ein Konto ist Teil eines Ausrichters und wird dorthin eingeladen.
   Gemeldete Personen müssen kein Konto haben, können aber eines haben.

## 2. Befund

### 2.1 Navigation

- Innerhalb der Veranstaltung zeigt das Seitenmenü 20 Einträge: die 10 globalen bleiben oben, der Block der
  Veranstaltung hängt darunter, teils unter dem Bildschirmrand. „Rechnungen" steht zweimal.
- Die Verwaltung merkt sich keine Veranstaltung. Nach Anmeldung und nach jedem Neuladen von `/` landet man auf der
  Übersicht ohne Veranstaltung. Nur die Helfer-App merkt sich ihre Veranstaltung.
- Der Materialanbieter landet auf einer leeren Übersicht; sein Dashboard liegt außerhalb der Veranstaltung.

### 2.2 Einstellungen

- 55 Einstell-Oberflächen plus 7 Zahnräder ohne Menüeintrag. „Einstellungen" bezeichnet vier verschiedene Dinge;
  dazu „Vorlagen & Stammdaten" (Seitentitel „Konfiguration"), „Globale Einstellungen" und „System".
- „Veranstaltung bearbeiten" (19 Felder ungruppiert) und „Einstellungen" (eine Seite von 3849 px, sechs Blöcke)
  teilen sich kein Feld, aber dasselbe Datenobjekt: `PUT /event` schreibt immer alles, beide Formulare tragen die
  Werte des anderen unsichtbar mit. Beim Anlegen fehlen die sechs Blöcke.
- Veranstaltungs-Einstellungen liegen an acht weiteren Orten (Hinweis auf der Übersicht, Meldungsnummern-Regel im
  Fixieren-Dialog, Posten und Prüfungsschweregrad im Betrieb, Tage, vier Zahnräder).
- Einstellungen › Zeitnahme trägt rund 7.900 Zeichen Erklärung über 32 Felder; „Rolle anlegen" zeigt 61 Häkchen
  ohne Erklärung.

### 2.3 Betrieb

- Sieben Kacheln ohne Zustand, darunter die Tabelle „Posten". Meldestelle, Kasse, Urkunden, Material fehlen.
- „Regattabüro" ist ein Dialog mit zwei Listen. Einen Lauf rufen kann man an vier Stellen; die Zeitstrahl-Kette
  ruft den nächsten Lauf aber selbst, von Hand nötig sind nur der erste Lauf und Läufe ohne Slot. Für den Vorgang
  gibt es fünf Wörter („aktivieren", „Am Start", „In Vorbereitung", „Laufende Läufe", „Läuft").
- Die Zeitnahme ist über vier Orte verteilt; der Leitstand verlinkt nicht dorthin, wo man Posten anlegt.
- „Helfer-App" und „Mobile Erfassung" öffnen die App ohne Veranstaltung und mit eigener Anmeldung.

### 2.4 Rechte und Daten

- **Kein Mandant.** Eine Installation ist ein Ausrichter. `event` hat keine Besitzerspalte; einzige Spur ist der
  reservierte Wert `ORGANIZER` an `role.level`, der bei der Zugriffsprüfung nicht gelesen wird.
- Rollen gelten installationsweit (`app_user_has_role(app_user, role)`); Rechte je Veranstaltung gibt es nicht.
- `UPDATE EVENT GLOBAL` ist der Universalschlüssel (189 Verwendungen in 38 Modulen). Der Job Zeitnahme darf nur
  bedienen; die Kasse kann Bankverbindung und Zahlungsziele nicht ändern.
- Der eigene Geltungsbereich (OWN) wird nie zentral aufgelöst: 72 Stellen in 33 Dateien. Keine Route prüft, ob ein
  Objekt zur Veranstaltung oder zum Ausrichter des Nutzers gehört.
- 143 Tabellen: 73 hängen an `event`, 32 sind Kataloge, Vorlagen, Konfiguration oder Rechte ohne
  Veranstaltungsbezug, 16 sind Personen, Vereine, Konten und Anbieter, 21 sind technisch.
- **Person und Konto sind heute schon getrennt.** `participant` gehört zu einem Verein, nicht zu einer
  Veranstaltung, und hat keine Verbindung zu `app_user`. Es gibt nur lose Berührungen (gleiche E-Mail bei der
  Selbstregistrierung, QR-Band entweder für Konto oder für Person).
- Ein Konto hat höchstens einen Verein und einen Materialanbieter; die E-Mail ist installationsweit eindeutig.
  Eine Einladung scheitert, wenn die E-Mail schon ein Konto hat.
- Installationsweit einmalig: Erscheinungsbild (Dateien, vor jeder Route geladen), Mailversand und ein Absender,
  ein Rechnungszähler, alle Kataloge und Vorlagen, WebDAV, alle Hintergrundjobs. Die öffentliche Startseite und
  die Ergebnisliste zeigen alle veröffentlichten Veranstaltungen.

## 3. Entscheidungen des Besitzers (14.11.2026)

1. **Ausrichter als echter Mandant.** Man legt Ausrichter an; ein Konto ist Teil eines Ausrichters und wird dort
   eingeladen. Gemeldete Personen sind nicht unbedingt Konten, können es aber sein. Der Umbau darf großräumig
   aufräumen.
2. **App-Schnitt.** Planung, Meldestelle, Regattabüro und Kasse sind eine App. Anzeigen und Sprecher sind zwei
   Apps. Der Rest wie vorgeschlagen.
3. **Jede Rolle richtet ihre App selbst ein.**
4. **Apps werden je Veranstaltung neu gewählt.** Ein Teil wird oft gar nicht gebraucht.
5. **Kein Rückweg zum Upstream.** Das Projekt wird vom Upstream entkoppelt; Rücksicht auf spätere Merge-Requests
   dorthin entfällt.
6. **Mutig bei den Einstellungen.** Die Einstellungen von Livestream und Zeitnahme liegen an einer abgesetzten
   Stelle und sind als Formular wenig eigenständig; sie gehören in die App selbst (Abschnitt 7.5).

Freigegeben am 14.11.2026, mit dem Auftrag, das Programm vollständig umzusetzen.

## 4. Leitgedanken

1. **Die Veranstaltung ist der Ort, kein Menüpunkt.** Man ist in einer Veranstaltung, bis man sie wechselt.
2. **Eine App je Aufgabe.** App, Rolle, Rechtebündel und Einstellungsort sind derselbe Schnitt.
3. **Jede Einstellung hat genau einen Ort**, und der folgt aus der Frage „Wer verantwortet sie?".
4. **Zustand ist keine Einstellung.** Was sich am Renntag laufend ändert, steht im Arbeitsbild.
5. **Weniger zeigen.** Was eine Veranstaltung nicht nutzt oder eine Rolle nicht verantwortet, erscheint nicht.
6. **Zugehörigkeit wird an einer Stelle geprüft.** Ob ein Konto an einer Veranstaltung oder bei einem Ausrichter
   etwas darf, entscheidet eine zentrale Prüfung, nicht jede Route für sich.

Nicht-Ziele: keine neue Fachfunktion; keine Neugestaltung der Arbeitsbilder selbst (Dashboard, Regie, Leitstand,
Boards bleiben); keine Abrechnung zwischen Plattform und Ausrichter.
Anti-Ziele: eine weitere Ebene, die zusätzlich zu den bestehenden Orten entsteht (jeder Umzug entfernt den alten
Ort); eine Trennung der Ausrichter, die nur die Oberfläche filtert, während die API fremde Daten ausliefert.

## 5. Zielbild der Oberfläche

### 5.1 Vier Ebenen

| Ebene | Was sie ist | Wer sie sieht |
|---|---|---|
| **Plattform** | die Installation: Ausrichter anlegen, Vereine pflegen, Betrieb | Betreiber |
| **Ausrichter** | der Mandant: Erscheinungsbild, Mitglieder, Vorlagen, Veranstaltungen | Leitung des Ausrichters |
| **Veranstaltung** | der Ort, an dem man arbeitet | wer dort eine Rolle hat |
| **App** | ein Arbeitsplatz mit eigener Navigation und eigenen Einstellungen | wer die Rolle hat |

### 5.2 Rahmen

```
┌───────────────────────────────────────────────────────────────────────────┐
│ DM Coastal 2026 ▾     Regattabüro ▾                        ⚙   Thomas ▾   │
├──────────────┬────────────────────────────────────────────────────────────┤
│ Planung      │                                                            │
│ Meldungen    │   Arbeitsbild der App                                      │
│ Renntag      │                                                            │
│ Ergebnisse   │                                                            │
│ Kasse        │                                                            │
└──────────────┴────────────────────────────────────────────────────────────┘
```

- **Veranstaltung ▾**: zeigt die Veranstaltung, in der man ist. Das Menü wechselt sie und führt zum Ausrichter;
  wer mehreren Ausrichtern angehört, sieht die Veranstaltungen nach Ausrichter gruppiert. Die zuletzt geöffnete
  Veranstaltung wird je Gerät gemerkt; nach der Anmeldung landet man in ihr.
- **App ▾**: wechselt zwischen den Apps, die für die Veranstaltung aktiv sind und für die man eine Rolle hat. Wer
  nur eine App hat, landet in ihr und sieht keinen Umschalter.
- **Seitenleiste**: nur die Bereiche der geöffneten App, höchstens fünf.
- **⚙**: die Einstellungen der geöffneten App. Es gibt keinen zweiten Weg dorthin.
- Vollbild-Arbeitsbilder (Regie, Leitstand, Sprecher) und Anzeigen bleiben Vollbild; sie bekommen einen schmalen
  Kopf mit Rückweg in ihre App. Seiten mit reinem Geräte-Token bleiben ohne Kopf.

### 5.3 Startseite der Veranstaltung

Ersetzt „Übersicht" und „Betrieb". Sie zeigt die eigenen Apps mit Zustand und der häufigsten Handlung:

```
DM Coastal 2026 · Tag 2 von 3

Regattabüro      3 Läufe in Vorbereitung · nächster Start 10:40        [Renntag öffnen]
Zeitnahme        4 von 5 Posten verbunden · Automatik an               [Leitstand öffnen]
Schiedsrichter   2 Läufe in Klärung                                    [Dashboard öffnen]
Livestream       Szene „Ziel" auf Sendung                              [Regie öffnen]
Materialvermietung   7 Anfragen offen
```

Die Zustandszeile kommt aus den bestehenden Ableitungen (Laufzustand, Sequenzen, „on air", Übersicht der
Vermietung); es entsteht keine zweite Rechnung.

### 5.4 Die Apps

| App | Jobs heute | Bereiche | Aktivierbar |
|---|---|---|---|
| **Regattabüro** | Wettkampfleitung, Meldestelle, Kasse | Planung · Meldungen · Renntag · Ergebnisse · Kasse | immer aktiv |
| **Schiedsrichter** | Schiedsrichter | Dashboard | ja |
| **Zeitnahme** | Zeitnahme | Leitstand · Posten · Zeiten · Geräte | ja |
| **Anzeigen** | Sprecher (heute gemeinsam) | Boards | ja |
| **Sprecher** | Sprecher | Sprecher-Board | ja |
| **Livestream** | Regie | Regie · Szenen · Grafiken | ja |
| **Helfer** | Helfer-Jobs, Koordination | Team · Schichten · Aufgaben · Check-in | ja |
| **Materialvermietung** | Materialanbieter, Wettkampfleitung | Anfragen · Zuteilung · Schäden · Flotte | ja |
| Verein | Vereinsvertreter | Meine Meldung · Mein Event · Rechnungen | immer |

- Im **Regattabüro** sieht jede Rolle ihre Bereiche: die Meldestelle „Meldungen", die Kasse „Kasse", die
  Wettkampfleitung alle. Bereiche des Regattabüros:
  - Planung: Wettkämpfe, Tage, Rundenstruktur, Wertung
  - Meldungen: Meldungen, Teilnehmende, Bedingungen
  - Renntag: Zeitplan, Läufe (Abschnitt 5.5)
  - Ergebnisse: Ergebnisse, Urkunden, Siegerehrung
  - Kasse: Rechnungen, Zahlungen, Verpflegung
- **Materialvermietung** rückt in die Veranstaltung: der Anbieter landet in seiner App; die Flotte bleibt sein
  veranstaltungsübergreifender Bereich. Die Wettkampfleitung sieht in derselben App die eingeladenen Anbieter.
- Die **Helfer-App** auf dem Telefon bleibt eine eigene PWA und ist das Handgerät der Apps Helfer, Zeitnahme und
  Schiedsrichter. Jeder Sprung aus der Verwaltung dorthin trägt die Veranstaltung mit.
- **Verdrahtung statt Dopplung:** Ein Vorgang hat einen Ort; andere Apps zeigen ihn an und springen dorthin
  (Leitstand → Posten anlegen; Renntag → Lauf im Schiedsrichter-Dashboard; Meldung → ihre Materialanfrage).

### 5.5 Renntag: Zeitplan statt Dialog

- Der **Zeitplan** ist das Arbeitsbild des Bereichs „Renntag". Oben ein Band „Jetzt": Läufe in Vorbereitung,
  laufende Läufe, die nächsten Starts. Der Dialog „Laufende Läufe verwalten" entfällt.
- Die **Automatik** steht als Zustand im Band („Automatik an: nach jedem beendeten Lauf wird der nächste gerufen",
  mit Sprung zur Einstellung). Von Hand ruft man nur den ersten Lauf des Tages und Läufe ohne Slot; beide Fälle
  stehen als eigene Zeilen im Band, mit Knopf.
- **Ein Wort:** der Knopf heißt „Aufrufen", der Zustand „In Vorbereitung", dann „Läuft", „Klärung", „Beendet".
  „Aktivieren", „Am Start" und „Laufende Läufe" verschwinden aus der Oberfläche.
- Aufrufen bleibt an Zeitplan, Durchführung des Wettkampfs und Schiedsrichter-Dashboard möglich, mit demselben
  Knopf und derselben Wirkung: drei Sichten desselben Laufs, kein vierter Ort.
- **Posten** ziehen in die App Zeitnahme, „Prüfungen verwalten" in die Einstellungen der App Schiedsrichter.

## 6. Ausrichter

### 6.1 Modell

```
Plattform
 ├─ Vereine ── Personen (gemeldete Athleten)          gehören keinem Ausrichter
 ├─ Materialanbieter ── Flotte                        gehören keinem Ausrichter
 ├─ Konten                                            E-Mail plattformweit eindeutig
 └─ Ausrichter
     ├─ Mitglieder (Konto + Rolle beim Ausrichter oder an einer Veranstaltung)
     ├─ Erscheinungsbild, Absender, Rechnungsnummern
     ├─ Vorlagen und Kataloge
     └─ Veranstaltungen ── aktive Apps ── alles Weitere
```

- Neue Tabelle für den Ausrichter mit Name, Kurzname (für die Adresse), Erscheinungsbild und Absender.
- `event` bekommt den Ausrichter als Pflichtspalte. Die 73 Tabellen, die an `event` hängen, sind damit zugeordnet.
- Die bestehende Installation wird bei der Migration zu genau einem Ausrichter; alle Veranstaltungen, Kataloge
  und Vorlagen gehören ihm. Solange es nur einen Ausrichter gibt, verhält sich die App wie heute.

### 6.2 Was wohin gehört

| Gehört | Tabellen bzw. Dinge |
|---|---|
| **dem Ausrichter** | Bankverbindungen, Kontakte, Dokument- und Urkundenvorlagen samt Zuweisung, Dokumenttypen, Gebührenarten, Kategorien, Wertungskategorien, Teilnehmertypen, Bezugsgrößen Tempo, Wettkampf- und Ablauf-Vorlagen, Teilnahmebedingungen, Arbeitsarten, Startlisten- und Importformate, eigene Rollen, Mailvorlagen (mit Rückfall auf die der Plattform), Rechnungszähler, Erscheinungsbild, Absender |
| **der Plattform** | Konten, Vereine, Personen, Vereins-Kurzformen und Kürzungsregeln, Materialanbieter mit Flotte und Schadensakte, Materialarten, Rechte und die Job-Rollen als Vorlage, Mailserver (ein Ausrichter kann einen eigenen hinterlegen), der Schalter „Vereinserstellung bei Anmeldung" |
| **der Veranstaltung** | alles, was heute an `event` hängt, dazu die aktiven Apps und das Team |

Wettkampf- und Ablauf-Vorlagen teilen ihre Tabellen mit echten Wettkämpfen; der Ausrichter steht an der Vorlage,
nicht an jeder Zeile. Ein Wettkampf, der aus einer Vorlage entsteht, ist eine Kopie an der Veranstaltung und gehört
über sie zum Ausrichter. Rechnungen bekommen den Ausrichter direkt, weil sie keinen eigenen Weg zur Veranstaltung
haben. Die Spalte ist an allen diesen Tabellen ab Stufe B1 Pflicht und mit dem ersten Ausrichter gefüllt; gefiltert
wird nach ihr erst ab B4.

**Bestand beim Umstieg:** Bestehende Rollenzuweisungen gelten danach beim ersten Ausrichter (ORGANIZER); der
Superadmin bleibt plattformweit; „Nutzer", Vereinsvertreter und Materialanbieter bleiben ohne Ausrichter. Eigene
Rollen gehören dem ersten Ausrichter. Wird `UPDATE EVENT` nach Apps geschnitten, bekommt jede Rolle, die es heute
hat, alle Teilrechte: niemand verliert durch die Migration ein Recht; die Jobs werden erst danach neu gebündelt.

### 6.3 Konten, Mitglieder, Rollen

- **Ein Konto, mehrere Zugehörigkeiten.** Ein Konto kann Mitglied mehrerer Ausrichter sein, einen Verein vertreten
  und einem Materialanbieter angehören. Die Anmeldung bleibt eine.
- **Einladen** heißt: der Ausrichter lädt eine E-Mail-Adresse in eine Rolle ein – beim Ausrichter (gilt für alle
  seine Veranstaltungen) oder an einer Veranstaltung. Hat die Adresse schon ein Konto, bekommt dieses die Rolle
  nach Bestätigung dazu; die Einladung scheitert nicht mehr an einer belegten Adresse.
- **Zuweisung mit Geltungsbereich:** Konto, Rolle, dazu wahlweise Ausrichter oder Veranstaltung. Das ist die
  Leiter aus dem Rechtekonzept: eigener Verein oder Anbieter · Veranstaltung · Ausrichter · Plattform.
- **Team je Veranstaltung:** In „Veranstaltung einrichten" steht, wer welche App bedient. Ein Zeitnehmer ist
  Zeitnehmer dieser Veranstaltung, nicht aller.
- **Rechte bleiben, was sie sind:** Aktion × Ressource × Geltungsbereich. Der Geltungsbereich wächst von zwei
  auf vier Stufen – eigener Bereich (OWN), Veranstaltung (EVENT), Ausrichter (ORGANIZER), Plattform (GLOBAL) – wie
  im Rechtekonzept vorgezeichnet. GLOBAL heißt danach plattformweit. Eine Zuweisung mit Veranstaltung trägt
  höchstens EVENT, eine mit Ausrichter höchstens ORGANIZER.
- **Rollen** der Plattform sind die Jobs. Je App gibt es einen Job; das Regattabüro behält seine drei
  (Wettkampfleitung, Meldestelle, Kasse), die je ihre Bereiche tragen. Dazu kommen Leitung des Ausrichters und
  Betreiber. Ein Ausrichter kann eigene Rollen als Kopie eines Jobs anlegen. Das Team bietet Jobs und eigene
  Rollen zur Zuweisung an.
- **Rollen vergeben** (STAFF) darf man in dem Bereich, in dem man das Recht selbst hält: an der Veranstaltung für
  diese Veranstaltung, beim Ausrichter für alle seine. Die Teilmengenregel gilt innerhalb des Bereichs. Damit löst
  sich der Widerspruch im Rechtekonzept, wohin STAFF gehört.
- **Betreiber** ist eine Rolle mit Plattform-Geltung, wie heute der Systemadmin. Er darf in jeder Veranstaltung
  arbeiten; der Abnahmetest aus 6.5 prüft deshalb mit einem Konto eines fremden Ausrichters, nicht mit ihm.
- Vereinsvertreter und Materialanbieter sind keine Mitglieder eines Ausrichters. Ihre Rechte gelten für den eigenen
  Bereich (OWN) und werden gegen den Verein bzw. Anbieter des Objekts geprüft, nicht gegen eine Mitgliedschaft.
  Voraussetzung ist nur, dass die Veranstaltung veröffentlicht ist (Verein) bzw. den Anbieter eingeladen hat. Mails
  und Rechnungen zu einer Meldung kommen vom Ausrichter der Veranstaltung.

### 6.4 Personen

- Eine gemeldete Person bleibt ein Eintrag ihres Vereins und braucht kein Konto. Daran ändert sich nichts.
- Neu ist eine **freiwillige Verbindung** von der Person zu einem Konto. Sie ersetzt die heutige stille Kopplung
  über die gleiche E-Mail bei der Selbstregistrierung. Ein Konto kann mit mehreren Personen-Einträgen verbunden
  sein (einer je Verein), eine Person mit höchstens einem Konto.
- Ein Ausrichter sieht Personen nur über Meldungen zu seinen Veranstaltungen, nicht den Bestand aller Vereine.

### 6.5 Prüfung

- Jede Anfrage unter einer Veranstaltung löst die Veranstaltung einmal auf und prüft dort zentral: Hat das Konto
  das Recht an dieser Veranstaltung, bei ihrem Ausrichter oder plattformweit? Die Route nennt weiter nur das Recht.
- Anfragen ohne Veranstaltung (Kataloge, Vorlagen, Mitglieder) tragen den Ausrichter als Kontext; die zentrale
  Prüfung bestätigt die Mitgliedschaft, und jede Abfrage filtert nach ihm.
- Der eigene Geltungsbereich (Verein, Anbieter) wird an derselben Stelle aufgelöst statt an 72.
- **Abnahme:** Ein Test fährt jede Route mit einem Konto eines fremden Ausrichters und erwartet eine Ablehnung.
  Ohne diesen Test gilt die Trennung nicht als gebaut.

### 6.6 Nach außen

- **Adresse:** Jeder Ausrichter hat eine eigene Einstiegsseite unter seinem Kurznamen mit seinen veröffentlichten
  Veranstaltungen. Die Seite einer Veranstaltung trägt das Erscheinungsbild ihres Ausrichters. Die Wurzel der
  Plattform zeigt bei genau einem Ausrichter dessen Seite (wie heute), sonst eine neutrale Liste.
- **Erscheinungsbild:** zieht aus dem Dateiverzeichnis an den Ausrichter und wird geladen, sobald Ausrichter oder
  Veranstaltung feststehen, nicht mehr vor jeder Route. Die Verwaltung behält ihr eigenes Aussehen.
- **Mail:** Absendername und Antwortadresse je Ausrichter; der Versand läuft über den Server der Plattform, wenn
  der Ausrichter keinen eigenen hinterlegt. Konto-Mails (Passwort) kommen von der Plattform.
- **Rechnungen:** Zähler und Präfix je Ausrichter; die Nummer ist je Ausrichter eindeutig.
- **Hintergrundjobs** laufen weiter installationsweit; sie nehmen den Ausrichter aus dem Auftrag.

## 7. Einstellungen

### 7.1 Die Regel

| Ort | Enthält | Darf ändern |
|---|---|---|
| **Ausrichter** | was für alle seine Veranstaltungen gilt: Erscheinungsbild, Absender, Mitglieder und Rollen, Vorlagen und Kataloge | Leitung des Ausrichters |
| **Veranstaltung einrichten** | was die Veranstaltung als Ganzes ausmacht: Stammdaten, Veröffentlichung, aktive Apps, Team | Leitung der Veranstaltung |
| **Einstellungen der App** (⚙) | alles, was die Arbeit dieser App bestimmt | wer die Rolle der App hat |

Dazu die Plattform für den Betreiber (Ausrichter, Vereine, Mailserver, Materialarten) und zwei Nebenregeln:

- **Abweichung am Objekt.** Wo eine Vorgabe je Wettkampf, Runde oder Lauf übersteuert werden kann
  (Zeitnahmeprofil, Folgerunden, Prüfungsschweregrad), steht am Objekt nur „Vorgabe: … · abweichen".
- **Dieses Gerät.** Jede App-Einstellungsseite hat zwei Reiter: „Für die Veranstaltung" und „Dieses Gerät".

„Veranstaltung bearbeiten" und der Bereich „Einstellungen" entfallen beide.

### 7.2 So sieht eine Einstellung aus

```
Lauf beenden und nächsten aufrufen                         [ Schiedsrichter ▾ ]
Wer einen Lauf beendet, ruft damit den nächsten Lauf im Zeitplan auf.
Wirkt auf: Zeitplan · Schiedsrichter-Dashboard                          Mehr dazu ›
```

- Bezeichnung und Wert in einer Zeile, darunter ein Satz zur Wirkung (höchstens 120 Zeichen).
- „Wirkt auf" nennt die Stellen, an denen man die Wirkung sieht.
- Längere Erklärung nur hinter „Mehr dazu". Höchstens sieben Einstellungen je Abschnitt, Selteneres eingeklappt.
- Geerbte Werte zeigen den wirksamen Wert („Vorgabe der Veranstaltung: an").
- Schalter, die ganze Blöcke ein- oder ausschalten, stehen oben und blenden den Rest aus.

### 7.3 Wo was liegt

**Veranstaltung einrichten**

| Abschnitt | Einstellungen | heute |
|---|---|---|
| Stammdaten | Name, Beschreibung, Ort; Challenge-Modus (nur beim Anlegen) | Dialog |
| Veröffentlichung | Veröffentlicht; Dokumente der Veranstaltung | Dialog; Einstellungen › Dokumente |
| Apps | aktive Apps | gibt es nicht |
| Team | wer welche App bedient | „Team & Helfer", Benutzerverwaltung |

**Einstellungen je App**

| App · Bereich | Für die Veranstaltung | heute |
|---|---|---|
| Regattabüro · Planung | Veranstaltungstage mit „Betrieb ab"; Wertungskategorien; Bezeichnung vereins-gemischter Teams | Wettkämpfe & Tage; Einstellungen; Dialog |
| Regattabüro · Meldungen | Meldezeitraum, Nachmeldung bis; Selbstanmeldung; Personen anderer Vereine; Teilnahmebedingungen; Meldungsnummern nach Bootsnummern (die Fixierung bestätigt sie nur noch); Challenge: selbst einreichen, verifizieren | Dialog; Einstellungen; Fixieren-Dialog |
| Regattabüro · Renntag | Lauf beenden und nächsten aufrufen; Folgerunden automatisch erzeugen | Einstellungen › Durchführung |
| Regattabüro · Ergebnisse | Ergebnisse öffentlich ab; Urkunden- und Listenvorlage; Export-Mappe | Dialog; Einstellungen › Dokumente |
| Regattabüro · Kasse | Rechnungspräfix; Zahlungsziele (mit „ohne Wert 14 Tage" am Feld); Bankverbindung, Kontakt und Rechnungsvorlage der Veranstaltung | Dialog; „Globale Einstellungen" |
| Schiedsrichter | Prüfungsschweregrad je Wettkampf | Kachel im Betrieb |
| Zeitnahme | System; Genauigkeit; Zeitnahmetypen; Ton-Sätze; Zeitnahmeprofil; Posten und Posten auf der Strecke; RaceClocker; Dateiformate; Startbildschirm; automatische Übernahme | Einstellungen › Zeitnahme; Betrieb; Wettkampf-Reiter; Leitstand; Zahnrad am Bildschirm |
| Anzeigen | Boards; Pausen auf Anzeigen zeigen | Boards-Seite; Dialog |
| Sprecher | (nur „Dieses Gerät") | Zahnräder am Board |
| Livestream | Szenen, Grafiken, Probemodus | Szenen-Seite und Regie |
| Helfer | Aufgaben, Schichten, Helfer-Zugänge | Team & Helfer |
| Materialvermietung | Anbieter: Angebote, „Vergabe geschlossen"; Wettkampfleitung: Anbieter einladen | Material-Dashboard; Einstellungen › Material |

Der Hinweis für alle (Banner) ist keine Einstellung, sondern eine Handlung im Bereich Renntag, erreichbar auch aus
Anzeigen und Sprecher. Am Wettkampf bleiben seine Eigenschaften und die Rundenstruktur.

**Ausrichter** (ersetzt „Vorlagen & Stammdaten", „Benutzer:innen", „Rollen" und Teile von „System")

| Abschnitt | Inhalt |
|---|---|
| Erscheinungsbild & Absender | Farben, Schrift, Logo; Absendername, Antwortadresse; Mailvorlagen |
| Mitglieder & Rollen | Mitglieder, Einladungen, eigene Rollen |
| Vorlagen: Regattabüro | Wettkampf- und Ablauf-Vorlagen, Kategorien, Wertungskategorien, Teilnehmertypen; Teilnahmebedingungen; Dokumenttypen, Dokument- und Urkundenvorlagen; Gebührenarten, Bankverbindungen, Kontakte; jeweils mit Standardzuweisung |
| Vorlagen: Zeitnahme | Startlisten- und Importformate, Bezugsgrößen Tempo |
| Vorlagen: Helfer | Arbeitsarten |
| Daten | Export und Import |

**Plattform**: Ausrichter, Vereine mit Kurzformen und Kürzungsregeln, Materialanbieter und -arten, Mailserver.

### 7.4 Rechte

- Wer die Rolle einer App hat, bedient sie und richtet sie ein. Nur bedienen dürfen Geräte mit Token und Helfer
  über die Helfer-App.
- Dafür wird `UPDATE EVENT` nach Apps geschnitten: eigene Rechte für Zeitnahme, die Bereiche des Regattabüros
  (Planung, Meldungen, Renntag, Ergebnisse, Kasse), Anzeigen, Sprecher und Helfer; Livestream, Schiedsrichter und
  Material haben sie schon.
- `PUT /event` wird in Abschnitte geteilt, die je ein Recht verlangen. Das unsichtbare Mittragen entfällt.

### 7.5 Einrichten im Arbeitsbild

Wo eine App etwas Sichtbares oder Hörbares einrichtet, ist das Zahnrad kein Formular auf einer eigenen Seite,
sondern ein Einrichten-Zustand des Arbeitsbilds: Man stellt am Gegenstand ein und sieht die Wirkung sofort.

- **Livestream:** Szenen und Grafiken werden in der Regie eingerichtet, neben der laufenden Vorschau der Szene.
  Eine Grafik wählt man in der Vorschau an und stellt sie dort ein; der Probemodus ist derselbe Bildschirm. Die
  abgesetzte Szenen-Verwaltung entfällt.
- **Zeitnahme:** Der Leitstand zeigt die Strecke mit ihren Posten; Posten legt man auf der Strecke an und stellt
  sie dort ein (Art, Meter, Betriebsart, Gerät). Ein Zeitnahmetyp ist als Ablauf dargestellt (Countdown, Start,
  Zwischenzeiten, Ziel), Töne lassen sich an ihrer Stelle im Ablauf anhören. Das Zeitnahmeprofil zeigt je
  Wettkampf, was wirksam ist, und lässt dort abweichen.
- **Anzeigen:** Das Board wird am Board eingerichtet (bleibt, wie der Editor es heute tut).
- **Schiedsrichter, Regattabüro, Helfer, Materialvermietung:** Einstellungen ohne sichtbaren Gegenstand bleiben
  eine knappe Liste nach 7.2, geöffnet als Seitenfläche über dem Arbeitsbild statt als eigene Seite.

Die Regel aus 7.1 gilt weiter: ein Ort je Einstellung. Der Ort ist nur näher am Gegenstand.

## 8. Apps aktivieren

- Beim Anlegen einer Veranstaltung wählt man ihre Apps. Vorbelegt ist nichts außer dem Regattabüro; die Auswahl
  lässt sich jederzeit in „Veranstaltung einrichten" ändern.
- Eine inaktive App erscheint nirgends: nicht im Umschalter, nicht auf der Startseite, nicht im Team. Ihre Spuren
  in anderen Apps verschwinden mit (Materialabschnitt der Meldung, Zeitnahme-Abweichung am Wettkampf, Spalte
  „Material" im Dashboard, Livestream-Elemente im Board-Editor).
- Abschalten löscht nichts. Die Routen einer inaktiven App und ihre Geräte-Token werden abgewiesen.
- Die heutigen Nebenwirkungen gehen darin auf: Zeitnahme-System „nicht gesetzt" ist die inaktive Zeitnahme; ein
  Anbieter lässt sich nur einladen, wenn die Materialvermietung aktiv ist.
- Im Regattabüro lässt sich der Bereich „Kasse" abschalten, wenn die Veranstaltung keine Gebühren erhebt.
- **Bestehende Veranstaltungen** haben nach der Migration alle Apps aktiv. So verliert keine laufende Veranstaltung
  eine Route oder ein Gerät; abschalten kann man danach von Hand.

## 9. Ansätze

**Oberfläche**

| Ansatz | Bewertung |
|---|---|
| A · Umsortieren im Bestand (Seitenmenü bleibt, Felder umhängen) | löst die Dopplung, nicht „in der Veranstaltung sein" und nicht „sich in seinem Teil aufhalten" |
| **B · Apps in einem Rahmen** (eine Anwendung, eine Anmeldung, Veranstaltung als Kontext) | **gewählt**: trifft alle Anliegen, in Stufen lieferbar, die Arbeitsbilder bleiben |
| C · Getrennte Anwendungen je App mit eigener Sitzung | mehrere Anmeldungen, teure Verdrahtung – die Schwäche, die die Helfer-App heute zeigt |

**Mandant**

| Ansatz | Bewertung |
|---|---|
| A · Eine Installation je Ausrichter | heute so; kein gemeinsamer Bestand an Vereinen und Konten, jeder Ausrichter ein eigener Betrieb |
| **B · Ausrichter als Spalte, zentrale Prüfung** (eine Datenbank, ein Schema) | **gewählt** (Entscheidung 1): Vereine und Konten bleiben gemeinsam, eine Migration macht den Bestand zum ersten Ausrichter |
| C · Ein Schema oder eine Datenbank je Ausrichter | harte Trennung, aber Vereine, Personen und Konten müssten doppelt geführt oder abgeglichen werden; Migrationen je Mandant |

## 10. Stufen

Zwei Spuren laufen nebeneinander, danach vier Stufen, die beide brauchen. Jede Stufe ist für sich nutzbar und
entfernt, was sie ersetzt.

**Spur A – Oberfläche** (Frontend, ohne Schemaänderung)

- A1 **Rahmen:** Veranstaltung als gemerkter Kontext, App-Umschalter, Startseite mit Zustand, App-Navigation statt
  Seitenmenü-Block. „Betrieb" und „Übersicht" entfallen.
- A2 **Renntag:** Band „Jetzt", ein Wort für das Aufrufen, Dialog entfällt; Posten in die Zeitnahme.
- A3 **Einstellungen:** Zahnrad je App, „Veranstaltung einrichten", Texte nach 7.2. Backend: `PUT /event` in
  Abschnitte. A3 liefert mit den heutigen Rechten: das Zahnrad sieht, wer die Einstellung heute ändern darf. Erst
  B3 öffnet es für die Rolle der App.

**Spur B – Fundament** (Backend)

- B1 **Ausrichter im Schema:** Tabelle, Spalte an `event`, an Katalogen, Vorlagen und Rechnungen; der Bestand wird
  zum ersten Ausrichter. Verhalten unverändert.
- B2 **Geltungsbereiche:** Zuweisung mit Ausrichter oder Veranstaltung, zentrale Prüfung, Auflösung des eigenen
  Bereichs an einer Stelle, Routen-Test gegen fremde Konten.
- B3 **Rechte je App:** Schnitt von `UPDATE EVENT`, Jobs neu gebündelt.
- B4 **Trennung nach außen:** zweiter Ausrichter anlegbar; Kataloge gefiltert, Einstiegsseite und Erscheinungsbild
  je Ausrichter, Absender, Rechnungszähler.

**Zusammenführung**

- C1 **Apps aktivieren** (braucht A1; eine Migration).
- C2 **Team und Einladungen** (braucht A1 und B2).
- C3 **Bereiche „Ausrichter" und „Plattform"** (braucht A3 und B4).
- C4 **Person und Konto verbinden** (braucht B2; klein, kann warten).

B2 und B4 sind die großen Stufen: B2 fasst rund 450 Routen und 72 Stellen mit eigenem Geltungsbereich an.
Vorgesehene ADRs: Ausrichter als Mandant (B1), Geltungsbereiche und zentrale Prüfung (B2), Rechte je App (B3),
Apps und ihre Aktivierung (A1/C1), Orte der Einstellungen (A3).

## 11. Festlegungen in diesem Entwurf

Vom Besitzer entschieden ist Abschnitt 3. Die folgenden Punkte sind Festlegungen des Entwurfs und stehen zur
Korrektur:

1. Ein Konto kann mehreren Ausrichtern angehören; Einladung an eine bestehende Adresse fügt die Rolle hinzu.
2. Vereine, Personen und Materialanbieter gehören der Plattform, nicht einem Ausrichter. Ein Ausrichter sieht
   Personen nur über Meldungen zu seinen Veranstaltungen.
3. Ausrichter legt der Betreiber der Plattform an, nicht jeder selbst.
4. Öffentliche Adresse über den Kurznamen des Ausrichters; eine eigene Domain je Ausrichter ist nicht Teil des
   Entwurfs.
5. Ein neuer Ausrichter startet leer oder als Kopie der Vorlagen eines bestehenden.
6. Die zusammengelegte App heißt „Regattabüro", ihr Renntag-Bereich „Renntag".
7. Vereins-Kurzformen, Kürzungsregeln und Materialarten bleiben plattformweit.
8. Beim Anlegen einer Veranstaltung ist keine App vorbelegt außer dem Regattabüro.
9. Die Verbindung Person–Konto ist freiwillig und kommt als letzte Stufe.
10. Der Betreiber der Plattform darf in jeder Veranstaltung jedes Ausrichters arbeiten.
11. Beim Umstieg verliert niemand ein Recht: Zuweisungen wandern zum ersten Ausrichter, geschnittene Rechte werden
    vollständig vererbt, bestehende Veranstaltungen haben alle Apps aktiv.
12. Rollen vergeben darf man in dem Bereich, in dem man das Recht selbst hält (Veranstaltung oder Ausrichter).

## 12. Dem Bau überlassen

- Wie der Ausrichter-Kontext bei Anfragen ohne Veranstaltung übertragen wird (Kopfzeile oder Pfad).
- Ob die aktiven Apps als Tabelle oder als Spalte an der Veranstaltung liegen.
- Wie die Sitzung die Zuweisungen mitführt und wann sie neu geladen werden.
- Schnitt der Abschnitte von `PUT /event` und Namen der neuen Rechte.
- Ablage des Erscheinungsbilds (Datenbank oder Verzeichnis je Ausrichter).
- Die Route-für-Route-Zuordnung der 189 Verwendungen von `UPDATE EVENT` zu den Apps.

## 13. Risiken und nicht Geprüftes

- **Produktionsdaten:** B1 und B2 migrieren Rollen, Kataloge und Rechnungen. Vor jeder dieser Migrationen ein Dump;
  die Zuordnung wird vorher an einem Produktionsabzug gemessen.
- **Abstand zum Upstream:** Der Umbau fasst fast jedes Modul an. Das ist gewollt (Entscheidung 5); ein späteres
  Zusammenführen mit dem Upstream ist danach praktisch ausgeschlossen.
- **Tests und Seeds** setzen einen Ausrichter stillschweigend voraus (302 Testdateien, 42 mit dem Systemkonto,
  fünf Seeds).
- Nicht geprüft: schmale Breiten (Telefon, 768 px); die Helfer-App in der Begehung (eigene Sitzung); die Rechte je
  Endpunkt stammen aus einer maschinellen Routenliste, nur stichprobenartig gegengelesen; die Frontend-Guards
  wurden für das Datenmodell nicht gelesen; wie viele der 189 Verwendungen sich sauber einer App zuordnen lassen.
- Das Rechtekonzept führt STAFF einmal unter „Installation, Veranstaltung", einmal unter den Rechten, die zum
  Ausrichter wandern. Abschnitt 6.3 legt es fest; das ADR zu B2 hält die Abweichung vom Rechtekonzept fest.
