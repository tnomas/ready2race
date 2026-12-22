# Regatta-Durchlauf 21./22.12.2026 – Protokoll „Generalprobe 22.12.“

Eine neue, vollständige Regatta („Generalprobe 22.12.“, Veranstaltung `fee2f05b-e501-4d5d-bbd2-99536b6818ed`,
Lauf-DB `r2r_ready2race_improvements_ux_4ba43e`, Frontend 5180, Backend 8140) wurde in sechs Etappen durchgespielt:
Vorbereitung, Meldung, Planung, Renntag, Störfälle, Danach. Jede Handlung in der Rolle, die sie im Betrieb ausführt.

Format je Schritt: Rolle · Weg · was passierte · ok/Befund. Befunde **N-n** mit Schwere (blockiert / falsch /
hinderlich). „per API“ heißt: derselbe Aufruf, den die Oberfläche macht, wurde direkt gesendet (Grund steht dabei);
alles andere lief in der Oberfläche im Browser-Pane. Sitzungs- und Geräte-Tokens stehen bewusst nicht hier.

**Zur Umgebung:** Am Quelltext wurde während des Durchlaufs parallel gearbeitet; der Dev-Server lud die
Seite deshalb immer wieder mitten in einer Handlung neu (Formulareingaben weg, Dialoge zu). Das ist kein App-Fehler
und steht nur dort im Protokoll, wo es eine Beobachtung erklärt. Das Pane war zeitweise verdeckt: Dialog-Übergänge
frieren dann ein, Bildschirmfotos von Dialogen taugen nichts; geprüft wurde in dem Fall der Text der Seite.

---

## Etappe 1 – Vorbereitung

### 1. Anlage (a1-leitung, `leitung.localhost`)

- a1-leitung · Verwaltung › Veranstaltungen › „Veranstaltung anlegen“ · Dialog mit Name, Beschreibung, Ort,
  „Apps dieser Veranstaltung“ (nichts vorgewählt, alle sieben angehakt), Challenge-Modus · „Speichern“ führt direkt
  auf **Einstellungen › Stammdaten** der neuen Veranstaltung · ok. (R-1 des alten Protokolls ist damit erledigt.)
- Startseite der Veranstaltung: „Meine Checkliste · 0 von 12 erledigt“, „Veranstaltungscheck“, Regattabüro
  „Vorbereitung · noch keine Meldungen · Meldung geschlossen“ mit „Wettkämpfe öffnen“ · ok (R-2 erledigt).
- Einstellungen › Planung › Veranstaltungstage › „Tag anlegen“: Dialog öffnet. Ein Klick ins Datumsfeld öffnet den
  Kalender, danach nimmt das Feld keine Tastatureingabe an (wie am 21.11. notiert). Im Pane ließ sich der Kalender
  nicht bedienen (Übergang eingefroren) → beide Tage **per API** (`POST /event/{id}/eventDay`): 21.12. „Samstag –
  Vorläufe“ (Betrieb ab 07:00), 22.12. „Sonntag – Finals“ · 201.
- Einstellungen › Meldungen › Meldezeitraum: Meldung ab 01.12. 08:00, Meldeschluss 21.12. 23:50, Nachmeldung bis
  22.12. 06:00, jedes Feld speichert beim Verlassen; Satz darunter „Regulär bis 21.12.2026, 23:50, danach mit
  Nachmeldegebühr bis 22.12.2026, 06:00.“ · „Personen anderer Vereine melden“ ein · ok.
- Einstellungen › Meldungen › Teilnahmebedingungen (eigene Unterseite, Tabelle passt jetzt in die Fläche – **R-6
  erledigt**): „Startberechtigung“ über das Symbol „Der Veranstaltung zuweisen (alle Teilnehmertypen)“ aktiviert ·
  ok. **N-1 (hinderlich):** In der Spalte „Zuordnungen“ steht danach das Wort „Global“ – gemeint ist „alle
  Teilnehmertypen“ (so heißt auch der Knopf). Die beiden Symbolknöpfe der Zeile haben keinen sichtbaren Text.
- Einstellungen › Veröffentlichung › „Veröffentlicht“ ein · ok.
- Einstellungen › Team › „Bearbeiten“ (**R-3 erledigt**: die Fläche gibt es): „Vorhandenes Konto“ A3 Leitung nur DM,
  Rolle „Schiedsrichter“, „Zuweisen“ · Zeile erscheint, Meldung „Rolle zugewiesen“ · ok. Darunter die Liste
  „Arbeitet hier über den Ausrichter“ mit allen a1-Konten. Beobachtung: In der Rollenauswahl fehlt „Kasse“
  (Wettkampfleitung hält die Kassenrechte nicht, Teilmengenregel) – folgerichtig, aber die Auswahl sagt nicht, warum
  eine Rolle fehlt.

### 2. Wettkämpfe (a1-leitung, Regattabüro › Wettkämpfe)

- „Wettkampf anlegen“ öffnet einen Assistenten in fünf Schritten (Rennen · Besetzung · Meldung · Runden · Prüfen).
  1 „Männer-Einer“ (M1x, 1000 m), Rolle „Ruderin/Ruderer“ 1 Mann, Nachmeldung erlaubt, Pflicht-Gebühr „Meldegebühr“
  15 / 25 €, Ablauf „Qualifikation und Finale“ mit 4 Startplätzen im Finale · „Wettkampf anlegen“ führt in die
  Rundenplanung des neuen Wettkampfs · ok.
- **N-2 (hinderlich):** Der Schritt „Runden“ kennt „Qualifikation und Finale“ nur mit **einem** Vorlauf („Alle
  starten in einem Vorlauf“). Der Regatta-Normalfall – mehrere Vorläufe, die Besten ins Finale – braucht weiter den
  Runden-Editor von Hand (R-8 nur zum Teil erledigt). Vorschlag: im Assistenten „Anzahl Vorläufe“ fragen und die
  Setzplätze schlangenförmig verteilen.
- **N-3 (hinderlich):** Die Prüfseite des Assistenten schreibt die Gebühr als „Meldegebühr · 15“ – ohne Währung und
  ohne den Nachmeldebetrag.
- Beobachtung: „Teams müssen sich vor dem Start an- und danach abmelden“ ist im Assistenten vorgewählt. Wer das nicht
  bemerkt, bekommt am Renntag bei jedem Boot die Prüfung „nicht in der Arena“.
- Wettkämpfe 2–7 **per API** (`POST /event/{id}/competition`, gleiche Felder wie der Assistent; Grund: Zeit und die
  Neuladungen des Dev-Servers): 2 W1x Frauen-Einer, 3 M2x Männer-Doppelzweier, 4 W2x Frauen-Doppelzweier, 5 Mix2x
  Mixed-Doppelzweier (Wertungskategorie erforderlich, keine Nachmeldung), 6 M4x Männer-Doppelvierer, 7 W4x
  Frauen-Doppelvierer; Gebühren 15/25, 25/35, 40/60 €. Tage je Wettkampf per `PUT …/days` (1–3 beide Tage, 4–5
  Samstag, 6–7 Sonntag). Wertungskategorien Junioren (2008–2014) und Masters (1940–1999) per
  `POST …/ratingCategories`.
- Rundenstruktur **per API** (`PUT …/competitionSetup`), danach in der Rundenplanung angesehen:
  W1x: Vorlauf (Vorlauf 1 Setzplätze 1,4,5,8 · Vorlauf 2 2,3,6,7) → Finale (4);
  M2x: Vorlauf (1,4,5 · 2,3,6) → Hoffnungslauf („Direkt 1“ #1 und „Direkt 2“ #2 als Läufe mit einem Boot,
  „Hoffnungslauf“ #3–#6, die ersten zwei weiter) → Finale (4); 4–7 direktes Finale.
  Die Rundenplanung liest das richtig („Hoffnungslauf · 3 Läufe · 6 Startplätze“, Weg „1. · 2. → Finale, 3./4.
  ausgeschieden“) · ok.

### 3. Zeitnahme einrichten (a1-zeitnahme, `zeitnahme.localhost`)

- a1-zeitnahme öffnet die Veranstaltung und landet direkt im Leitstand · „Es gibt noch keine Posten“ · Zahnrad
  „Einrichten“ → Grundlagen: „Interne Zeitnahme“ gewählt, darunter erscheint „In drei Schritten startklar“ (Strecke,
  Abläufe, Profile) · ok. „Manuellen Stempel im Start-Board einblenden“ ein.
- Strecke: „Start hier einsetzen“ → Posten „Start 1“, umbenannt in „Start“; „Ziel hier einsetzen“ → „Ziel“;
  „Zwischenzeit hier einsetzen“ → „Wendeboje 500 m“ · jede Änderung sofort gespeichert · ok.
- Abläufe: „Ablauf anlegen“ → „Massenstart 1000 m“, Welle, Startsequenz durch die App, 15 s Vorlauf, Fehlstart-Rückruf
  · gespeichert. **N-4 (hinderlich):** Die Erfolgsmeldung heißt „Zeitnahmetyp gespeichert“, die Oberfläche nennt das
  Ding überall „Ablauf“. Die Karte des Ablaufs schreibt „Welle · Start von Hand“, obwohl „Startsequenz durch die
  App“ an ist (gemeint: kein festes Intervall) – liest sich wie „ohne Countdown“.
- Profile: „Ganze Veranstaltung“ stand nach dem Anlegen des ersten Ablaufs auf „nicht gesetzt“; von Hand auf
  „Massenstart 1000 m“ gestellt · ok. **N-5 (hinderlich):** Der einzige vorhandene Ablauf wird nicht von selbst
  Vorgabe der Veranstaltung; wer Schritt 3 übersieht, hat am Renntag Läufe ohne Ablauf.

## Etappe 2 – Meldung

### 4. Vereine melden (verein-flensburg, verein-kiel, verein-gluecksburg)

- Verein öffnet die Veranstaltung · Zustandskarte „Meldung offen bis …“ mit „Jetzt melden“, Beträge mit Komma und
  Währung · ok (R-11 behoben).
- Meldeassistent Schritte 1–3 in der Oberfläche durchlaufen (Personen wählen, Boote je Wettkampf besetzen, Prüfseite)
  · ok. **Beobachtung (hinderlich):** Der Assistent hält keinen Entwurf: Ein Neuladen der Seite verwirft alle Eingaben
  ohne Rückfrage. Bei 15 Booten ist das am Meldeschlussabend ärgerlich. Vorschlag: Entwurf im `sessionStorage`.
- Prüfseite: **N-3 (hinderlich)**, siehe oben. Außerdem fehlt im Wettkampfkopf ein Leerzeichen:
  „25,00 €(bei Nachmeldung …“.
- Abschicken **per API** (`POST /event/{id}/register`, Rumpf wie der Assistent): Mein Tab läuft auf
  `*.localhost:5180`, und die Rückruf-Adresse von dort lehnt der Server richtig ab (422 `CALLBACK_URL_NOT_ALLOWED`);
  die Oberfläche zeigt dafür „Adresse nicht freigegeben“ und behält die Eingaben · ok.
  Gemeldet: Flensburg 11 Boote (255,00 €), Kiel 8 Boote (175,00 €), Glücksburg 5 Boote (120,00 €); Beträge von Hand
  nachgerechnet · ok.
- Änderung: Kiel speichert die Meldung erneut mit einem zusätzlichen Boot · die bestehenden Boote behalten Kennung
  und Anlagedatum · ok.
- Mehrvereins-Boot: Kiel meldet im M2x Fiete Callsen (Kiel) mit Keno Paulsen (Glücksburg) über „Anmeldung anlegen“ im
  Wettkampf (**per API**, gleicher Aufruf wie der Dialog) · 201, erneutes Speichern der Vereinsmeldung danach 201 ·
  ok (R-16 behoben). **R-14 bleibt offen (hinderlich):** Die Suche nach Personen anderer Vereine gibt es nur im
  Dialog am Wettkampf, nicht im Assistenten; ein Verein findet den Weg nicht von selbst.
  **Backend-Befund B-1:** In der Meldungsliste des Wettkampfs steht die fremde Person doppelt (in Glücksburgs
  Mixed-Zweier „Keno Paulsen, Keno Paulsen, Ronja Paulsen“).
- Falsche Wertungskategorie (Jahrgang passt nicht): Server 400 `EVENT_REGISTRATION_AGE_REQUIREMENT_NOT_MET` · ok
  (R-13 serverseitig erledigt; ob der Assistent die Kategorie gar nicht erst anbietet, nicht erneut geprüft).
- Nachmeldung: Meldeschluss per Einstellung (API, Abschnitt Meldungen) in die Vergangenheit gelegt · Kiel meldet im
  W2x Frieda Rathjen/Nele Jensen nach · 201, als Nachmeldung geführt, 35,00 € · ok.
- **Backend-Befund B-2 (falsch):** Eine Nachmeldung im Mix2x (Nachmeldung dort nicht erlaubt) nimmt der Server an
  (201), die Oberfläche sperrt den Wettkampf. Die Meldung danach als Meldestelle in der Oberfläche gelöscht
  („Anmeldung gelöscht“) · ok.

### 5. Regattabüro (a1-meldestelle, a1-kasse)

- Meldungen › „Für einen Verein melden“ → Verein wählen → Formular: „Die Vereinsmeldung konnte nicht geladen werden.
  Prüfe deine Verbindung …“. Ursache: Das laufende Backend antwortete 403 (der Stand im Zweig kann es, das laufende
  Jar war älter). **Nicht verifiziert**; der Text duzt und nennt bei einem 403 die Verbindung als Grund.
- Meldungen: Hinweis „Meldungen ohne Nummer: 26, betroffene Wettkämpfe: 7“ → „Meldungen prüfen und fixieren“ ·
  Schritt 1 Übersicht je Wettkampf, Schritt 2 Rückfrage mit der Nummernregel · „Fixieren“ · „Meldungen fixiert: Jedes
  Team hat eine Meldungsnummer.“ · in jedem Wettkampf 1..n · ok.
- Abmeldung vor der Rundenanlage (verein-flensburg, Wettkampf › Meldungen): „Abmelden“ bei Ida Sörensen (W1x), Grund
  „krank“ · „Abmeldung erfolgreich“, Zeile „Abgemeldet (krank)“, Knopf „Abmeldung zurücknehmen“ · ok. Nach der
  Rundenanlage steht sie im Vorlauf 2 am Ende mit „Abgemeldet (krank)“, ohne Platz, die Gebühr bleibt in der
  Rechnung · ok.
- Nachweis „Startberechtigung“ **per API** für 20 von 21 Personen bestätigt (`…/participantRequirement/approve`);
  Jasper Thomsen bleibt offen (`open/summary`: 1 Person offen) – bewusst, für die Prüfung am Renntag.
- Kasse (a1-kasse): „Rechnungen erstellen › für Meldungen“ · Rückfrage zum Zahlungsziel · **„Bitte fügen Sie einen
  Zahlungsempfänger hinzu.“** – richtig, die Veranstaltung hatte keine Bankverbindung; der Kopf der Seite nennt den
  Weg „Einstellungen › Kasse“. Dort „Nachtregatta-Kasse (Test)“ gewählt (speichert sofort) · zurück · erneut
  erstellen · „Rechnungen werden erstellt und per E-Mail verschickt. Dies kann einige Minuten dauern.“ · die drei
  Rechnungen (255,00 / 175,00 / 120,00 €) standen nach rund 2½ Minuten in der Liste · ok (R-38 erledigt: die Kasse
  kann die Bankverbindung selbst wählen).
  **N-6 (hinderlich):** In den 2½ Minuten zeigt die Liste „Noch keine Einträge vorhanden.“ – kein Hinweis, dass der
  Auftrag läuft. Wer nach einer Minute nachsieht, klickt noch einmal. Vorschlag: Zeile „3 Rechnungen werden erstellt“
  solange die Warteschlange nicht leer ist.
- „für Nachmeldungen“ ist während der Nachmeldefrist gesperrt, mit Begründung im Menü · ok.

## Etappe 3 – Planung

### 6. Runden anlegen (a1-leitung)

- W1x › Durchführung › „Erste Runde anlegen“ · Vorlauf 1 (Merle, Frieda, Thea) und Vorlauf 2 (Annika, Lena, Svea,
  Ida abgemeldet) nach Setzplätzen 1,4,5 / 2,3,6,7 · ok. Die übrigen ersten Runden **per API**
  (`…/competitionExecution/createNextRound`).
- **N-7 (falsch, behoben in 8e01008b9):** Die Nachmeldung im W2x hatte noch keine Meldungsnummer. „Erste Runde
  anlegen“ legte das Finale ohne dieses Boot an – ohne Rückfrage, ohne Hinweis; das Boot stand in keinem Lauf.
  Jetzt fragt die Durchführung vor der ersten Runde: „Eine Meldung dieses Wettkampfs hat noch keine Meldungsnummer
  und käme in keinen Lauf: Kieler Ruderverein #2. Fixieren Sie die Meldungen im Regattabüro erneut …“ (Abbrechen /
  Trotzdem anlegen). In der Oberfläche gesehen; danach Runde gelöscht, als Meldestelle „Meldungen erneut fixieren“
  (Nummern behalten), Runde neu: vier Boote · ok. Die Seite Meldungen warnt schon vorher („Es gibt neue Meldungen …“).
- „Runde löschen“ (⋮ an der Runde) fragt nach und löscht · ok.

### 7. Zeitplan (a1-leitung, Renntag)

- „Einplanen“ am Lauf → Dialog mit vorbelegtem Wettkampf/Runde/Lauf, Startzeit und Dauer · „Programmpunkt angelegt“
  · ok. Die übrigen 14 Läufe und ein freier Programmpunkt „Pause und Siegerehrung“ **per API**
  (`POST …/schedule/slot`); M2x Vorlauf 1 und 2 zur selben Zeit (Welle), Hoffnungslauf-Runde mit drei Läufen zur
  selben Zeit.
- „Startabstände prüfen“ · findet die Überschneidung Lauf/Programmpunkt und 15 auffällige Startpaare (etwa Annika
  Boysen 2 Minuten zwischen W1x Vorlauf 2 und W2x Finale), „Nicht prüfbar: 6“ für Läufe ohne Besetzung · ok.
- „Zeitplan anpassen“ ab dem ersten Lauf, −20 Minuten · „Vorschau“ listet alt/neu für 8 Punkte · „Anwenden“ · Zeiten
  stimmen · ok. Beobachtungen: keine Erfolgsmeldung nach dem Anwenden; der Startpunkt heißt „23:30 – Vorlauf 1“ ohne
  Wettkampf (bei mehreren „Vorlauf 1“ nicht zu unterscheiden); verschoben wird nur der gewählte Tag.
- „Zeitplan proben“ · Aufruf üben → Start simulieren → Zieleinlauf simulieren → „1 von 15 Läufen geübt“, es gibt
  „Fehlstart simulieren“, „Funkloch simulieren“, Verzögerung für den Rest des Tages · „Schließen“ fragt „Übung
  beenden?“ · der echte Zeitplan blieb unverändert · ok.

## Etappe 4 – Renntag

### 8. Schiedsrichter-Dashboard (a1-schiri)

- „Aufrufen“ · Meldung „… aufgerufen – In Vorbereitung“, Karte wechselt · ok. Doppelklick sendet zwei Anfragen,
  beide 204, ein Zustand · ok.
- „Aufruf zurücknehmen“ fragt nach, Lauf wieder „Anstehend“ · ok.
- Boot-Dialog (Rechnung offen, Nachweise, „Notiz hinzufügen“) · ok. Der M1x verlangt Check-in, Jasper Clausen hat
  keinen Nachweis: Aufrufen warnt nicht, die Karte zeigt die Zeichen „Teilnahmebedingung offen“ und „Rechnung oder
  Arena kritisch“ · ok (so gewollt: Hinweis, keine Sperre).
- „In Klärung“ mit Grund, „Klärung aufheben“ · ok. Beobachtung: keine Erfolgsmeldung, der Grund steht nicht auf
  der Karte.
- „Start erfassen“ · setzt den Ist-Start des Laufs · ok, siehe aber N-9.
- **N-14 (falsch, offen, Backend B-4):** „Lauf beenden“ im Dashboard beendet ohne Rückfrage (in der Durchführung
  fragt derselbe Handgriff nach). Der Schiedsrichter kann das nicht zurücknehmen: „Beenden zurücknehmen“ gibt es nur
  im Regattabüro und verlangt UPDATE EXECUTION (403 für den Job Schiedsrichter). Vorschlag: Rückfrage auch im
  Dashboard, und Zurücknehmen mit dem Recht, das beenden darf.
- **N-13 (hinderlich, offen):** Der Zeitstrahl nennt verknüpfte Läufe „Verknüpft“ und lässt den Wettkampf weg
  („Finale, 23:34, Verknüpft“); die Karten zeigen Verein und „#3“, aber keine Namen. Vorschlag: „Anstehend“ wie
  überall, Wettkampf-Kürzel in die Beschriftung.
- Hinweis für alle erscheint als Banner · ok.

### 9. Leitstand und Posten (a1-zeitnahme; Posten über Geräte-Link in zweitem Tab)

- Leitstand › Geräte: Link je Posten teilen · ok. Posten-Seite öffnet ohne Anmeldung, das Gerät bleibt nach
  Neuladen angemeldet · ok.
- Start-Posten: große Taste „Start: 23:10 · …“ startet die Sequenz (201/204), Lauf „läuft“, Startmarken da · ok.
- Ziel-Posten: Boot antippen nimmt Zeit und ordnet zu · ok. „Zuordnung bearbeiten“ › „Zuordnung lösen“ · ok;
  anderes Boot wählen: die Liste nennt alle Boote aller Läufe (der laufende zuerst), ein Klick ordnet sofort um,
  ohne Rückfrage · ok, aber leicht daneben getippt.
- **N-15 (falsch, behoben in ff3b11736):** „Rückgängig machen“ stand auch am Geräte-Link, der Server lehnt es dort
  ab (401) – der Knopf tat nichts. Er steht jetzt nur noch mit Anmeldung da. Am Geräte-Link gesehen.
- **N-11 (hinderlich, behoben in f02d7c20e):** Lauftitel „Vorlauf Vorlauf 1“, „Finale Finale“ am Posten,
  „Finale · Finale“ im Sprecher. Jetzt „Vorlauf 1“, „Finale“. An Ziel-Posten und Sprecher gesehen.
- **N-16 (falsch, behoben in 76d970119):** Eine unzugeordnete Zeit aus dem W1x-Vorlauf (23:12) „wartete“ noch im
  Finale (Start 23:30): Der erste Boots-Druck hätte ihr dieses Boot gegeben statt den Zieleinlauf zu nehmen. Als
  wartend gilt jetzt nur eine Zeit ab dem Start der laufenden Läufe. Am Ziel-Posten gesehen.
- **N-12 (hinderlich, offen):** Die Zeitenliste schreibt „#12“ für die laufende Nummer der Zeit und „#3“ für die
  Startnummer des Boots nebeneinander; die laufenden Nummern ändern sich nach dem Neuladen. Vorschlag: Startnummer
  als „Nr. 3“, laufende Nummer weglassen oder fest machen.
- Leitstand › Zeiten: Marken vom Geräte-Link tragen die Quelle „Hardware“ · Beobachtung (gemeint ist „Gerät“).
- Leitstand › Ergebnisse › „Zeit bearbeiten“: DNF mit Grund; Zeitstrafe 5 s „Bojenberührung“ → „4:10.3 inkl. 5 s“,
  Platz bleibt nach Zeit · ok.
- **N-10 (hinderlich, offen):** Die Ergebnistabelle des Leitstands sortiert nach Startnummer über alle Läufe und
  gruppiert nicht nach Lauf; bei 15 Läufen sucht man. Vorschlag: nach Lauf gruppieren, laufender Lauf oben.
- **Per API mit Geräte-Token:** dieselbe Marke zweimal gesendet → eine Marke (idempotent) · ok. Ziel-Token schreibt
  am Start-Posten → 401 · ok. Fehlstart mit Geräte-Token → 401 · ok; mit Anmeldung → Startmarken zurückgezogen,
  Lauf wieder offen, Neustart · ok. Zwei Zielzeiten für ein Boot → die erste nach dem Start zählt, kein Hinweis.
  Zielzeit für ein Boot eines nicht gestarteten Laufs wird angenommen (Boot gilt als „im Ziel“).
- **N-8 (hinderlich, offen, Backend B-5):** Zwei Boote 50 ms auseinander (4:05.350 / 4:05.300) stehen bei
  Genauigkeit Zehntel beide mit 4:05.3 auf Platz 1, obwohl die Reihenfolge gemessen ist. Vorschlag: bei gleicher
  angezeigter Zeit nach der gemessenen ordnen oder den Lauf als „zeitgleich, bitte prüfen“ kennzeichnen.
- **N-9 (hinderlich, offen, Backend B-6):** Start vergessen (W2x Finale): Zielzeiten ohne Start ergeben keine Zeit,
  der Leitstand zeigt „kein Start“. „Start erfassen“ im Dashboard setzt nur den Ist-Start des Laufs, keinen Start
  der Zeitnahme. Einziger gefundener Ausweg: je Boot die Zeit von Hand überschreiben. Vorschlag: im Leitstand
  „Startzeit nachtragen“ (Uhrzeit), die Zeiten rechnen sich daraus.

### 10. Ergebnisse, Freigabe, Folgerunden (a1-leitung)

- Folgerunden automatisch (Einstellungen › Renntag): Nach M2x Vorlauf 1 und 2 entstand die Hoffnungslauf-Runde von
  selbst (zwei Läufe „Direkt“ mit je einem Boot, ein Hoffnungslauf mit drei) · ok. Nach der M1x-Qualifikation
  entstand das Finale mit den ersten vier · ok.
- **N-21 (hinderlich, offen):** Die beiden „Direkt“-Läufe (ein Boot, Freilos) brauchen ein Ergebnis von Hand, sonst
  entsteht das Finale nicht. Die Durchführung sagt nur „Tragen Sie die fehlenden Platzierungen ein“ – nicht, dass
  es die Ein-Boot-Läufe sind. Vorschlag: Läufe nennen, oder Ein-Boot-Läufe ohne Pflicht zum Rennen von selbst
  werten.
- „Ergebnis eintragen“ (Dialog) › „Speichern“ › „Lauf beenden“ fragt nach · ok.
- Ergebnis freigeben (⋮ am Lauf) · „Ergebnis freigegeben – es ist jetzt öffentlich“ · ok. Korrektur danach nimmt
  die Freigabe zurück (per API geprüft: `resultReleasedAt` fehlt wieder) · ok. Öffentlich stehen nicht freigegebene
  Läufe als „Ergebnis folgt“ ohne Zeiten · ok.
- **N-22 (hinderlich, offen):** Freigeben geht nur je Lauf im ⋮-Menü der Durchführung des einzelnen Wettkampfs.
  Neun Läufe = neun Wettkampfseiten. Vorschlag: im Renntag am beendeten Lauf „Ergebnis freigeben“ als Handgriff
  und eine Liste „wartet auf Freigabe“.
- Die übrigen Läufe (M2x, M1x, Mix2x, W1x-Finale): Aufruf, Sequenz, Zeiten, Beenden **per API**.

### 11. Hinweis für alle, Sprecher, öffentliche Seite

- Renntag › „Hinweis schalten“ (Gelb) · Banner im Renntag, auf der öffentlichen Seite, im Dashboard · ok.
- **N-17 (hinderlich, behoben in e39353249):** Im Sprecher-Arbeitsplatz fehlte der Hinweis, obwohl man ihn dort
  schalten kann. Er steht jetzt unter dem Kopf. Im Browser gesehen.
- Sprecher (a1-sprecher): Programm mit Ausstehend/Live/Beendet, Lauf mit Namen und Jahrgang, Zieleinlauf-Ticker,
  „Als Nächstes“ · ok. Sieht Ergebnisse vor der Freigabe · ok (so gewollt).
- Öffentliche Seite (ohne Anmeldung): Ergebnisse, Live, Zeitplan, Mein Event; „Als Nächstes“ mit Vereinsketten
  · ok.

## Etappe 5 – Störfälle am Renntag

| Störfall | Was passiert | Was die Person sieht | Kommt sie allein weiter? |
|---|---|---|---|
| Doppelklick „Aufrufen“ | zwei Anfragen, ein Zustand | eine Meldung | ja |
| Lauf zweimal beenden | 204, 204 | – | ja |
| Zwei Fenster am selben Ergebnis | das spätere Speichern überschreibt das frühere | „Ergebnis gespeichert“, kein Hinweis | **nein**, N-18 |
| Netz weg am Posten, Zeit genommen | Zeit bleibt am Gerät | „1 Zeit noch nicht übertragen“, an der Zeit „fehlgeschlagen“ | ja: nach 5 s Netz von selbst gesendet |
| Gerät sendet Zeiten später | rückdatierte Marken werden angenommen | – | ja |
| Zeit am falschen Lauf/Boot | wird angenommen | Boot „im Ziel“ | ja: „Zuordnung bearbeiten“ |
| Liegengebliebene Zeit | hing am nächsten Boot | Banner „Zeit … wartet“ | behoben, N-16 |
| Lauf versehentlich beendet | Schiedsrichter kann nicht zurück | – | **nein** ohne Regattabüro, N-14 |
| Beenden zurücknehmen (Leitung) | einmal 500, Wiederholung 204 | Fehlermeldung | ja, Backend B-3 |
| Start vergessen | keine Zeiten | „kein Start“ | nur mit Handzeiten, N-9 |
| Fehlstart | Marken zurückgezogen, Lauf offen | – | ja (nur mit Anmeldung) |
| Sitzung läuft ab | nächste Handlung führt zur Anmeldung, die Handlung geht verloren | Anmeldeseite, Rückweg zur Seite steht in der Adresse | ja, N-20 |
| Konto ohne Recht öffnet tiefe Adresse | Umleitung zur Übersicht | keine Erklärung | ja, N-19 |
| App Zeitnahme abgeschaltet | Rückfrage „3 gültige Geräte-Links, davon 1 jetzt verbunden“; Geräte 403 | am Posten „Abgeschaltet – verbindet sich von selbst wieder“, Zeit bleibt am Gerät | ja: nach dem Einschalten in 18 s verbunden, Zeit nachgesendet |

- **N-18 (hinderlich, offen, Backend B-7):** Ergebnisdialog offen, ein zweites Fenster speichert 3:30.0, das erste
  speichert danach 3:45.0: gespeichert ist 3:45.0, niemand erfährt es. Vorschlag: Stand des Laufs beim Speichern
  mitsenden, bei Abweichung 409 und im Dialog „Inzwischen geändert – neu laden“.
- **N-19 (hinderlich, offen):** verein-kiel auf `/timing/leitstand`, `/liveDashboard`, `/streamPanel`,
  `/speaker/…`, `/platform/organizers`, `/organizer/members` landet ohne Wort auf der Übersicht;
  `/settings/setup` auf „Meine Meldung“. Vorschlag: eine Zeile „Für diese Seite fehlt Ihrem Konto das Recht“.
- **N-20 (hinderlich, offen):** Nach abgelaufener Sitzung zeigte das Dashboard noch über eine Minute alte Daten und
  „Live verbunden“ (im Browser-Pane, Timer dort womöglich gedrosselt – nicht belegt); der nächste Klick führte zur
  Anmeldung, einen Satz „Sitzung abgelaufen“ habe ich dort nicht gesehen.

### 12. Anzeigen und Livestream (a1-leitung, a1-regie)

- Boards › „Board anlegen“ · großer Dialog (je Kachel 15 Felder), mit Namen gespeichert · „Board gespeichert“ ·
  Adresse des Boards zeigt den laufenden Lauf mit Namen, Uhr und den Hinweis für alle · ok.
- **N-23 (hinderlich, offen):** Ein neues Board bringt drei gleiche Kacheln „Aktueller Lauf“ mit; wer nicht täglich
  damit arbeitet, sieht dreimal dasselbe. Vorschlag: Vorlagen zur Wahl („Steg: aktuell · als Nächstes · letztes
  Ergebnis“, „Tagesprogramm“).
- Regie: „Erste Szene anlegen“ (ein Klick) → Einrichten; Grafiken „Startliste“ und „Uhr“ eingeschaltet → Programm
  zeigt „RENNZEIT · M1x · 0:51.4“ · „Link für Wirecast“ nennt den Geräte-Link · Szene über den Link ohne Anmeldung
  geöffnet: „RENNZEIT · M1x“, durchsichtiger Hintergrund · ok. Probemodus und Ergebnisgrafik nicht gespielt.
- Zwischenzeit: vier Marken am Posten „Wendeboje 500 m“ **per API mit Geräte-Token** angenommen (201/204); wo sie
  angezeigt werden, nicht geprüft.
- Verzögerung des Tages: nur in „Zeitplan proben“ gesehen, im echten Zeitplan nicht gespielt.

## Etappe 6 – Danach

- Öffentliche Ergebnisse (ohne Anmeldung): Liste je Wettkampf, Karte nennt den Sieger, Klick öffnet die Tabelle
  mit Platz (als Ordnungszahl), Besatzung, Jahrgang, Zeit · ok.
- Helfer-App (a1-helfer, `session.app`): landet auf „Scannen“ mit der Veranstaltung. Kamera im Browser-Pane
  gesperrt; „Code von Hand eingeben“ ist da (alt R-44 erledigt). Unbekanntes Band: „Dieses Band ist niemandem
  zugeordnet. Bänder zuweisen darf nur die Bandausgabe.“ · ok.
- **N-24 (hinderlich, offen):** Die Handeingabe nimmt nur die 32-stellige Kennung des QR-Codes; alles andere
  ergibt „Ungültiges QR-Code Format“ ohne zu sagen, was erwartet wird. Der Hilfetext verspricht „die Kennung, die
  auf dem Band steht“. Vorschlag: kurze, gedruckte Bandnummer zulassen oder den Fehlertext konkret machen.
- Band zuweisen (a1-leitung in der Helfer-App): unbekanntes Band → Personenliste → Annika Boysen → Bestätigung →
  „QR-Code erfolgreich dem Teilnehmer zugewiesen“ · ok. Zweites Band an Tammo Boysen · ok.
- Check-in (a1-helfer): Band scannen (Adresse mit Code) → Person, Teams; M1x verlangt An-/Abmeldung →
  „Einchecken“ → „Teilnehmer erfolgreich eingecheckt“ · ok. Für Wettkämpfe ohne Pflicht: „keine An-/Abmeldung
  nötig“ · ok. Posten-Seiten der Helfer-App: Einstieg gesehen (Start, Wendeboje, Ziel), nicht bedient.
- Mein Event mit Band-Code (`/results/<code>`, ohne Anmeldung): „Annika Boysen · Glücksburger
  Ruder-Gesellschaft“, „Meine Ergebnisse“ mit drei Läufen, Platz und Zeit, Hinweis für alle · ok. Mit Verbindung
  Person–Konto nicht gespielt.
- Platzierungen W1x **per API**: 1–4 aus dem Finale, **N-25 (falsch, offen, Backend B-10):** Thea Callsen (DNF im
  Vorlauf) und Svea Ingwersen (DSQ im Vorlauf) stehen beide auf „Platz 5“, ohne Kennzeichen; im Ergebnis-PDF
  fehlen sie ganz. Ida Sörensen steht als „abgemeldet“ am Ende · ok.
- Ergebnis-PDF **per API** (`GET …/resultList/pdf`): 8 Seiten, je Wettkampf Platz, Verein bzw. Vereinskette, Lauf,
  Zeit, Besatzung · ok. Beobachtung: bei gemischten Booten steht „Meldender Verein: …“.
- Siegerehrungsbogen **per API** (`POST …/awardCeremony/pdf`): 8 Seiten, je Wettkampf Finale mit Platz 1–3 · ok.
- Startliste als PDF **per API** · ok. Platzierungen als CSV · ok.
- Urkunden: `GET …/certificatesOfParticipation` → 400 `CERTIFICATE_NO_RESULTS`; nicht weiter gespielt.
- Kasse (a1-kasse): Summe 550,00 €, drei Rechnungen; „Zahlungseingang feststellen“ · „Davon bereits bezahlt:
  255,00 €“, Knopf wird „Zahlungseingang zurücknehmen“ · ok (keine Meldung, keine Rückfrage). Rechnungs-PDF **per
  API**: eine Seite, Positionen je Wettkampf, Bankverbindung, Zahlungsziel · ok. Beobachtung: Der Text sagt
  „Rechnungen können hier einmalig … erstellt werden“ – was mit Nachmeldungen nach dem Erstellen geschieht, steht
  nirgends; nicht gespielt.
- Materialvermietung **per API**: Anbieter „Bootshaus Nord“ eingeladen (a1-leitung, 204), Angebot C1x als
  Anbieter-Konto (201). Anfrage des Vereins → 409 `MATERIAL_TYPE_NOT_DEMANDED` (der Wettkampf verlangt die Art
  nicht) – richtig abgewiesen; Anfrage → Zuteilung deshalb nicht gespielt.
- Export (WebDAV, Daten des Ausrichters): nicht gespielt.

## Alte offene Punkte (Protokoll vom 21.11.)

| Punkt | Stand |
|---|---|
| R-3, R-6, R-38 | erledigt (Etappe 1–3) |
| R-8 | teilweise, siehe N-2 |
| R-13 | serverseitig in Ordnung, Oberfläche nicht nachgeprüft |
| R-14 | offen |
| R-31 | erledigt: Dashboard zeigt „Teilnahmebedingung offen“ am Boot |
| R-32 | erledigt: „Ergebnis freigeben“ und Kennzeichen „Ergebnis nicht freigegeben“; Bedienung siehe N-22 |
| R-43 | Einstieg „Meine Einsätze“ ist da; Inhalt nicht geprüft |
| R-44 | erledigt: „Code von Hand eingeben“; siehe N-24 |
| R-9, R-29, R-35, R-36, R-41, R-42 | nicht nachgeprüft |

## Zweiter Durchlauf (22.12.)

Gespielt an einer Kopie der Generalprobe („L Zweiter Durchlauf (Test)“, Testveranstaltung, Tage 22./23.12., mit
Meldungen dupliziert) im Browser, wo nicht anders vermerkt. Öffentliche Sicht, Kasse und Vereinssicht an der echten
„Generalprobe 22.12.“, weil eine Testveranstaltung nie öffentlich ist und keinen Rechnungslauf hat. „Gesehen“ heißt:
in der laufenden App am Bildschirm gelesen (`document.visibilityState` war `visible`); „per API“ heißt: nur die
Antwort des Servers gelesen. Befunde laufen ab N-26 weiter. Die Backend-Befunde L-1 bis L-7 stehen mit Route, Rumpf
und Antwort im Bericht der Nachtschicht und sind hier nur genannt.

### Regression der Renntag-Korrekturen (ADR-0138)

| Teil | Gesehen | Befund |
|---|---|---|
| Start nachtragen (Leitstand › Ergebnisse) | Dialog; leer, „abc“, „4:45“, Uhrzeit nach der ersten Zielzeit, Uhrzeit in der Zukunft je mit eigenem Satz abgelehnt; gültige Uhrzeit mit Grund rechnet die drei Zielzeiten sofort | N-31 |
| Beenden und „Wieder öffnen“ (Dashboard) | Rückfrage im Klartext, Hinweis „Versehentlich?“, Lauf steht wieder unter „Läuft“ | – |
| „Beenden zurücknehmen“ bei bestehender Folgerunde | Die ältere Runde bietet es nicht mehr an, ebenso „Ergebnis eintragen“ | N-40 |
| Zwei Fenster am selben Lauf | Dialog offen, zweites Speichern per API; der Dialog meldet „Inzwischen geändert“, nennt den Stand am Lauf, behält die Eingabe; zweites Speichern schreibt | – |
| Enger Zieleinlauf, Gleichstand | Plätze 1/2/2 bei gleicher Zeit; nächste Runde gesperrt | N-33 |
| DNS, DNF, DSQ | im Dialog je ohne Platz; Folgerunde ohne diese Boote | N-34, N-36 |
| Freigabe | je Lauf und „Alle 7 freigeben“ mit Rückfrage; Board und öffentliche Liste vorher „Noch kein Ergebnis“ bzw. „Ergebnis folgt“, Sprecher „nicht freigegeben“; danach Plätze, DNF „–“, abgemeldetes Boot am Ende | – |
| Ergebnis-PDF | heruntergeladen, neun Seiten gelesen, eine als Bild angesehen | N-35, N-37, N-38 |

### Bisher nicht gespielte Teile

| Teil | Gesehen | Nicht gesehen | Befund |
|---|---|---|---|
| Duplizieren | Dialog, Kopie mit Meldungen, Landung auf der Startseite der Kopie | – | N-26, N-27 |
| Ummeldung | nach der Rundenanlage: Dialog, Lauf und Posten zeigen die neue Person | **vor** der Rundenanlage (in der Kopie hatte am Ende jeder Wettkampf Runden) | – |
| Abmeldung nach Rundenanlage | Zeile „Abgemeldet (Grund)“, Lauf „1 abgemeldet“, Boot am Ende ohne Platz | Zurücknehmen | N-29, N-30 |
| Wertungskategorien | Reiter Platzierungen mit eigenen Abschnitten, PDF getrennt | – | – |
| Materialvermietung | Anfrage (per API), Entscheidung, Warteliste, Zuteilung, Stück am Lauf („abweichend“) in Durchführung und Dashboard | Konfliktanzeige nach der Rundenanlage, Schaden, Nachrücken der abgemeldeten Meldung | N-28 |
| Nachmeldung, Rechnungen | Vereinskarte „175,00 € regulär + 35,00 € nachgemeldet“; Kasse mit Zustandssatz, drei Rechnungen, Menü „Rechnungen erstellen“ mit beiden Arten und ihrem Sperrgrund | Nachmelde-Rechnungslauf (Nachmeldeschluss lief noch), Rechnungs-PDF, Mail | – |
| Büroprüfung | „Manuell prüfen …“: zwei Personen abgehakt, Haken an der Person danach grün | Abgleich per Datei, Protokoll, Export | N-41 |
| Check-in | Eintrag von Hand mit Pflichtbegründung, Verlauf und Änderungsverlauf | Scan mit Band in der Helfer-App | N-42 |
| Zeitplan, Generalprobe | Band „Jetzt“, Zeitplan; „Zeitplan proben“: Aufruf üben, Start simulieren, Übungsuhr | Verschieben von Läufen | N-32 |
| Urkunden | Siegerurkunden: Dialog, PDF gelesen | Teilnahmeurkunden (gibt es nur bei einer Challenge, das ist die Ursache von `CERTIFICATE_NO_RESULTS`, Backend L-7) | – |
| Siegerehrungsbogen | Dialog, PDF sieben Seiten gelesen | Ausdruck | – |
| Daten (Export/Import) | Seite beim Ausrichter, Dialog „Daten exportieren“ bis Schritt 1 | Export und Import selbst (brauchen ein WebDAV-Ziel) | – |
| Regie | Probemodus ein (Rückfrage), Phase „Einlauf“: Programm und Uhr „ON AIR“; Szene über „Link für Wirecast“ geöffnet: Uhr läuft; Probemodus wieder aus | übrige Phasen, echte Daten auf der Bühne, Wirecast | – |
| Posten in der Helfer-App | Veranstaltung, Posten Ziel, zwei Zeiten durch Antippen der Boote, „2/2 im Ziel“ | ohne Netz, Zeit ohne Zuordnung | N-39 |
| Mein Event per Konto | Übersicht der eigenen Person, Ergebnisse ohne Code | – | – |

### Rahmen

- **N-19 (behoben, 4b7b16e08):** Eine Seite ohne Recht führt weiter auf die Übersicht, sagt das aber in einer
  Einblendung. Gesehen mit einem Vereinskonto am Leitstand und an der Plattform, und mit der Leitung an „Daten“.
- **N-20 (behoben bis auf einen Rest, 4b7b16e08):** Nach abgelaufener Sitzung steht auf der Anmeldeseite, was
  geschehen ist und dass es danach auf derselben Seite weitergeht; die Adresse trägt den Rückweg. Offen: Die
  Einblendung in der alten Seite verschwindet beim Seitenwechsel sofort wieder; begonnene Eingaben gehen weiter
  verloren (die Hilfe sagt das). Die Anmeldung selbst wurde nicht gespielt.

### Hilfe als Neuling

Wörtlich befolgt: „Meldungen und Nachweise prüfen“, „Nachmelden, ummelden, abmelden“, „Als Verein melden“ (nur
gelesen und mit der Karte verglichen), „Einen Lauf durch den Regattatag führen“, „Ergebnisse eintragen“,
„Ergebnisse freigeben“, „Folgerunden anlegen“, „Das Schiedsrichter-Dashboard“, „Einen Zeitnahme-Posten besetzen“
(ohne Scharfschalten), „Das Sprecher-Board“, „Livestream: Szenen und Regie“, „Rechnungen erstellen“, „Ergebnisse,
Urkunden und Listen“, „Mein Event“, dazu die Störfälle „Start nicht erfasst“, „versehentlich beendet“, „nächste
Runde lässt sich nicht anlegen“, „Kein Zugriff“, „Anmeldung abgelaufen“. Vier Stellen stimmten nicht und sind in
de, en und da berichtigt (66f1c6bf9): Nachweise abhaken (es gibt keinen Haken je Person, der Weg ist „Manuell
prüfen …“), Teilnahmeurkunden (nur Challenge), Gleichstand als Sperrgrund, Verhalten ohne Recht. Nicht geprüft:
Helfer-App mit Band, Geräte verbinden, Boards einrichten, alle Anleitungen für Ausrichter und Plattform.

### Befunde

| Nr. | Schwere | Befund | Stand |
|---|---|---|---|
| N-26 | hinderlich | Eine Kopie mit Meldungen trägt Meldungsnummern, gilt aber als „nicht fixiert“; zwei Seiten widersprechen sich | Backend (L-2), dort bearbeitet; nicht nachgeprüft |
| N-27 | hinderlich | Testveranstaltung: Startseite sagt „Meldung offen“, das Meldeformular ist geschlossen; Vereine sehen sie nicht | Backend (L-1), dort bearbeitet; nicht nachgeprüft |
| N-28 | hinderlich | Zuteilung bietet ein schon vergebenes Stück ohne Kennzeichen an; zwei Boote eines Wettkampfs bekamen dasselbe Stück, die Seite sagt „keine Konflikte“ | behoben, 7fcc9319a: Auswahl in „Frei“ und „Schon vergeben“ mit „vergeben an …“; zwei Boote an einem Stück ohne prüfbare Zeiten gelten als „nicht prüfbar“ statt konfliktfrei; nur durch Tests belegt, in der laufenden App noch nicht gesehen |
| N-29 | hinderlich | Wettkampf › Meldungen verweist nach der Rundenanlage auf „Abmelden in der Zeile“; solange der Meldezeitraum läuft, gibt es dort weder Löschen noch Abmelden | behoben, 4d37681f1: mit Runden lässt sich ein Boot in jeder Meldephase abmelden; nur durch Tests belegt, in der laufenden App noch nicht gesehen |
| N-30 | klein | Leitstand › Ergebnisse führt ein abgemeldetes Boot ohne Kennzeichen | offen |
| N-31 | klein | Leitstand-Spalte „Effektiv“ zeigt drei verschiedene Zeiten als 4:00.0 | offen |
| N-32 | klein | Lauftitel doppelt („Finale · Finale“) im Zeitplan, Band, Dashboard, Ergebnissen | behoben, 34c12487e |
| N-33 | falsch, Renntag | Gleichstand sperrt die nächste Runde, die Automatik legt still nichts an, die Meldung spricht von fehlenden Platzierungen | behoben, 0f2735631 (ADR-0140): eigener Grund „Gleichstand“, gesperrt wird nur an der Rundengrenze, Ausweg Plätze von Hand; nur durch Tests belegt, in der laufenden App noch nicht gesehen |
| N-34 | falsch, Renntag hoch | Lauf mit einem Platzhalter eines ausgeschiedenen Boots: jedes Speichern im Ergebnisdialog endet mit „Inzwischen geändert“ | Notbremse im Dialog (zweites Speichern schreibt), 4e81a4823; Ursache im Backend offen (L-5) |
| N-35 | falsch | Platzierungen: Reiter zeigt Platz 5, das Ergebnis-PDF für dasselbe Boot „4.“ | behoben, 0f2735631: eine Zählung ohne Lücken für Reiter, PDF, Urkunden; nur durch Tests belegt, in der laufenden App noch nicht gesehen |
| N-36 | klein | Disqualifiziertes Boot steht in den Platzierungen ohne Grund, DNF und DNS mit | behoben, 0f2735631: der Grund reist auf den Platzhalter der Folgerunde mit; nur durch Tests belegt, in der laufenden App noch nicht gesehen |
| N-37 | Frage | Ergebnis-PDF lässt Boote ohne Wertung ganz weg | behoben, 9441244b5: Boote ohne Wertung stehen am Ende mit „Ohne Platz: Grund“; nur durch Tests belegt, in der laufenden App noch nicht gesehen |
| N-38 | Frage | Das interne Ergebnis-PDF enthält nicht freigegebene Läufe ohne Kennzeichen | behoben, 9441244b5: Kopfzeile „NOCH NICHT FREIGEGEBEN: Läufe“, wenn die Veranstaltung Freigaben verlangt; nur durch Tests belegt, in der laufenden App noch nicht gesehen |
| N-39 | klein | Helfer-App: „Im Betrieb“ listet eine Veranstaltung nicht, deren erster Tag heute ist | offen, nicht untersucht |
| N-40 | hinderlich | Ältere Runde: „Ergebnis eintragen“ und „Beenden zurücknehmen“ fehlen ohne ein Wort | Satz unter dem Rundentitel, e72b90b79 |
| N-41 | hinderlich | Die Hilfe versprach einen Haken je Person in „Teilnehmende“; den gibt es nicht | Hilfe berichtigt, 66f1c6bf9 |
| N-42 | klein | Eintrag von Hand: Das Zeitfeld hieß „Letzter Scan am“ | heißt „Zeitpunkt“, 66f1c6bf9 |
| N-43 | klein | Wettkampf › Meldungen: Das Kennzeichen „Meldungsnr. 4“ ist bei 1200 px Breite zu „Meldung…“ gekürzt, die Zahl fehlt | behoben, 85df30e26: Spalte mit Mindestbreite, Kennzeichen schrumpft nicht; nicht in der App nachgemessen |
| N-44 | klein | Zeiten uneinheitlich: von Hand eingetragene stehen als „0:03:31.0“ neben „3:34.0“ | behoben, ef52748ef: beim Speichern von Hand fällt die leere Stunde weg; schon gespeicherte Zeiten erst beim nächsten Speichern; nur durch Tests belegt, in der laufenden App noch nicht gesehen |
| N-45 | klein | Start nachgetragen, ohne den Lauf je aufzurufen: Sprecher führt ihn als „Anstehend“, das Band „Jetzt“ gar nicht | offen, Randfall |

### Offene Handtests aus diesem Durchlauf

- Anmeldung nach abgelaufener Sitzung: Führt sie wirklich auf die Seite zurück?
- Ummeldung vor der Rundenanlage; Abmeldung zurücknehmen.
- Nachmelde-Rechnungslauf nach dem Nachmeldeschluss, Rechnungs-PDF, Mail.
- Regie: die übrigen Phasen des Probemodus und die Bühne mit echten Daten in Wirecast.
- Der Satz der älteren Runde (N-40) am Tablet des Stegs.
