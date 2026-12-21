# Regatta-Durchlauf 21./22.12.2026 – Protokoll „Generalprobe 22.12.“

Eine neue, vollständige Regatta („Generalprobe 22.12.“, Veranstaltung `fee2f05b-e501-4d5d-bbd2-99536b6818ed`,
Lauf-DB `r2r_ready2race_improvements_ux_4ba43e`, Frontend 5180, Backend 8140) wurde in sechs Etappen durchgespielt:
Vorbereitung, Meldung, Planung, Renntag, Störfälle, Danach. Jede Handlung in der Rolle, die sie im Betrieb ausführt.

Format je Schritt: Rolle · Weg · was passierte · ok/Befund. Befunde **N-n** mit Schwere (blockiert / falsch /
hinderlich). „per API“ heißt: derselbe Aufruf, den die Oberfläche macht, wurde direkt gesendet (Grund steht dabei);
alles andere lief in der Oberfläche im Browser-Pane. Sitzungs- und Geräte-Tokens stehen bewusst nicht hier.

**Zur Umgebung:** Im selben Worktree arbeiteten in dieser Nacht mehrere Agenten am Quelltext; der Dev-Server lud die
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
