# Regatta-Durchlauf 21.11.2026 – Protokoll, Befunde und Korrekturen

Eine ganze Regatta („Nachtregatta 21.11.“, Veranstaltung `01f8a169-c04e-43c5-9afe-b3d437ec1725` in der Lauf-DB
`r2r_apps_ausrichter`) wurde in drei Etappen in der Oberfläche durchgespielt: Vorbereitung und Meldungen, Renntag
mit Zeitnahme, danach Anzeigen, Sprecher, Livestream, Kasse, Urkunden, Helfer-App und Materialvermietung – jede
Handlung in der Rolle, die sie im Betrieb ausführt. Dieses Dokument ist das unveränderte Protokoll mit den Befunden
R-1 bis R-45, gefolgt von den beiden Korrekturrunden. Pfade der Form `umbau/…` meinen Arbeitsdateien der Session,
die nicht im Repo liegen (Sitzungs- und Geräte-Tokens stehen bewusst nicht hier).

**Stand der Befunde:** siehe Abschnitte „Korrekturen nach Etappe 1“ und „Korrekturen nach den Etappen 2 und 3“ am
Ende. Offen und nicht angefasst: R-3 (Team-Seite, Stufe C2), R-6, R-8, R-9, R-13, R-14, R-29, R-35, R-36, R-38, R-41,
R-42, R-44, ein Schritt „Ergebnisse freigeben“ (R-32), eine Startsperre bei offener Bedingung (R-31), eine Seite
„Meine Einsätze“ in der Helfer-App (R-43), dazu die kleinen Notizen am Ende der zweiten Korrekturrunde. Die
Korrekturen sind überwiegend nur durch Tests belegt; die offenen Handtests stehen im Testkatalog
`2026-11-14-apps-ausrichter-testkatalog.md`, Block „Regatta-Durchlauf“ (RD-01 bis RD-26).

---

# Regatta-Durchlauf „Nachtregatta 21.11.“ – Protokoll

Format je Schritt: Rolle · Weg in der Oberfläche · was passierte · ok/Befund.
Befunde R-n mit Schwere (blockiert / falsch / hinderlich).

## Etappe 1 – Vorbereitung (Start 21.11.2026)

Ausgangslage (SQL nachgeprüft): ein Ausrichter (`…0001-000000000001`). Alle a1-Testkonten haben ihre Job-Rolle
**beim Ausrichter** (nicht an einer Veranstaltung): leitung = Competition management (hat CREATE EVENT),
meldestelle = Registration office, kasse = Finance, schiri = Judge, zeitnahme = Timekeeper, sprecher = Announcer +
Displays, regie = Stream director, helfer = Helper: check-in, beobachter = nur READ EVENT. Vereinskonten
(r1test-verein, verein@material.test) gehören beide zu „DM-Verein 1“.

### 1. Anlage und Einrichtung (Konto a1-leitung, Origin leitung.localhost)

- a1-leitung · Verwaltung › Veranstaltungen › „Veranstaltung anlegen“ (Name, Beschreibung, Ort) · angelegt,
  Kennung **01f8a169-c04e-43c5-9afe-b3d437ec1725** · ok. Die Wettkampfleitung (Job „Competition management“ beim
  Ausrichter) darf anlegen; kein Admin nötig.
- **R-1 (hinderlich):** Nach „Speichern“ bleibt man in der Liste; der Dialog sagt selbst „Meldezeitraum,
  Veröffentlichung und alles Weitere richten Sie danach ein“, führt aber nicht dorthin. Erwartet: direkt auf die
  Startseite bzw. „Veranstaltung einrichten“ der neuen Veranstaltung.
- Startseite der neuen Veranstaltung: alle Apps mit Kurzzustand. **R-2 (hinderlich):** Regattabüro zeigt bei einer
  leeren Veranstaltung „Kein Lauf aufgerufen“ und den Knopf „Renntag öffnen“; in der Vorbereitung erwartet man
  „Planung öffnen“ bzw. „Noch keine Wettkämpfe“.
- „Veranstaltung einrichten“ (`/setup`): Stammdaten, Challenge-Modus, Veröffentlichung, Dokumente · ok. **Kein
  Team-Abschnitt** (Design: Team in „Veranstaltung einrichten“, Stufe C2 noch nicht gebaut; `/event/{id}/staff` hat
  keine Oberfläche). Siehe R-3.
- Planung › „Tage einrichten“ öffnet das ⚙ Regattabüro, Abschnitt Planung · „Tag anlegen“ 21.11.2026 „Renntag“ ·
  ok (Datum nur über den Kalender wählbar; Tippen ins Feld öffnet den Kalender). Die Tagesliste zeigt das Datum als
  „2026-11-21“ (**R-4, hinderlich**: ISO statt TT.MM.JJJJ in deutscher Oberfläche).
- ⚙ Regattabüro › Meldungen: Meldung ab 01.11.2026 08:00, Meldeschluss 21.11. 23:00, Nachmeldung bis 21.11. 23:30
  (je „Übernehmen“, Haken), „Personen anderer Vereine melden“ ein · ok (Werte per `form_input` in die nativen
  Datums-Felder; Tippen in `datetime-local` über das Pane ging nicht).
- **R-3 (hinderlich, bekannt offen: Stufe C2):** Team der Veranstaltung hat keine Oberfläche. `GET /event/{id}/staff`
  als a1-leitung → 200 `[]`. Die a1-Konten halten ihren Job beim Ausrichter und arbeiten damit in jeder
  Veranstaltung des Ausrichters, also auch hier; Zuweisungen an der Veranstaltung habe ich deshalb **nicht** angelegt
  (wären Doppelungen). Wer nur für diese Regatta kommen soll, lässt sich heute nur per API (`assignEventRole`,
  `inviteEventStaff`) eintragen.

### 2. Kataloge des Ausrichters (a1-leitung, Verwaltung › Vorlagen & Stammdaten)

- Wettkampf-Bausteine: Wertungskategorien „Junioren“ und „Masters“, Gebühr „Meldegebühr“, Teilnehmertyp
  „Ruderin/Ruderer“ angelegt · ok. (Im Katalog stehen zwei Teilnehmertypen „Crew“ aus Seeds – gleichnamig, in
  Auswahllisten nicht zu unterscheiden; Testdaten, kein Befund.)
- Dokumente & Bedingungen: Teilnahmebedingung „Startberechtigung“ (per App prüfbar) · ok.
- Wettkampf-Vorlagen: Ablauf-Vorlage „Nur Finale“ (1 Runde, 1 Partie, 6 Boote, Pflicht) · ok. Beim ersten Öffnen
  stand die Liste der Ablauf-Vorlagen sekundenlang auf „Noch keine Einträge“, obwohl zwei existieren (lädt nur
  langsam).
- ⚙ Regattabüro › Planung: Wertungskategorien Junioren (Jg. 2008–2014) und Masters (1940–1999) zugewiesen · ok.
- ⚙ Regattabüro › Meldungen › Teilnahmebedingungen: „Startberechtigung“ per Zeilenmenü „Event zuweisen (für alle
  Rollen)“ aktiviert · ok. **R-5 (hinderlich):** Menüeinträge „Event zuweisen (für alle Rollen)“ und „Named
  Participants verwalten“ halb englisch. **R-6 (hinderlich):** die Bedingungstabelle ist für die Seitenfläche zu
  breit (Spalten „Aktiv“/„Beschreibung“ abgeschnitten, Text zeilenweise zerhackt).

### 3. Planung (a1-leitung, Regattabüro › Planung)

- „Wettkampf anlegen“ ×4 (je Teilnehmertyp, Pflicht-Meldegebühr mit Nachmeldebetrag, 1000 m):
  1 M1x Männer-Einer (15/25 €, Nachmeldung erlaubt), 2 M4x Männer-Doppelvierer (40/60 €), 3 W1x Frauen-Einer
  (15/25 €), 4 Mix2x Mixed-Doppelzweier (1 M + 1 W, 25/35 €, Wertungskategorie erforderlich) · ok.
  Hinweis: Häkchen „Nachmeldung erlaubt“ per `element.click()` gesetzt (Beschriftung ist kein Label).
- Je Wettkampf „Wettkampftage › Bearbeiten“ → Renntag 21.11. · ok (Auswahl im Menü per Skript-Klick).
- Rundenstruktur W1x von Hand: Runde „Vorlauf“ (Vorlauf 1 Setzungen 1,4,5,8; Vorlauf 2 2,3,6,7; Plätze ab 5
  gleichgestellt) → Runde „Finale“ (4 Boote, Pflicht) · ok. M1x, M4x, Mix2x über „Vorlage auswählen“ → „Nur Finale“
  · ok. **R-7 (hinderlich):** „Vorlage auswählen“ ersetzt den vorhandenen Ablauf ohne Rückfrage (beim ersten Versuch
  landete versehentlich „Beachsprint“ im M1x, erst „Nur Finale“ überschrieb es). **R-8 (hinderlich):** „Turnierbaum
  generieren“ erzeugt nur K.-o.-Duelle; für Vorläufe + Finale (Regatta-Normalfall) gibt es keinen Generator.
  Häkchen „Runde muss durchgeführt werden“ reagiert nicht auf Klick auf die Beschriftung (per `element.click()`).
  Einmal verschwand eine frisch angelegte, ungespeicherte Runde (vermutlich Neuladen durch Vite, kein Befund).
- „Veranstaltung einrichten“ › Veröffentlicht ein · ok (DB: published=t, Meldung 01.11. 08:00 – 21.11. 23:00,
  Nachmeldung bis 23:30).

### 4. Vereine und Meldungen

- Vereine anlegen: in der Verwaltung gibt es kein „Verein anlegen“ (nur „Vereine importieren“ per Datei);
  ein Verein entsteht durch Selbstregistrierung (Passwort + Captcha) oder Import. Die Benutzer-Einladung kennt keinen
  Verein. **R-9 (hinderlich):** Der Betreiber kann einem vorhandenen Verein kein Vertretungskonto zuordnen bzw. einen
  Verein nicht von Hand anlegen. → Umweg: die drei vorhandenen Vereine aus dem 71ed-Seed (Flensburger Ruderclub,
  Kieler Ruderverein, Glücksburger Ruder-Gesellschaft, je 6 Personen) bekommen per SQL je ein Vertretungskonto
  (User + Club representative, kein Passwort, Präfix 4e9a, Datei `umbau/regatta-konten.sql`) und eine Sitzung
  (`umbau/regatta-konten.tsv`).
- Vereinsvertretung Flensburg · Mein Verein › „Mitglied anlegen“ Jonas Hansen (M 2009), Mia Hansen (F 2010) · ok.
  **R-10 (hinderlich):** Kopf „Mein Verein“ zeigt die Rollen englisch („User, Club representative“).
- **Notiz (Umgebung, kein App-Fehler):** „Meldung abschicken“ unter `flensburg.localhost:5179` → Hinweis „Adresse
  … nicht für Anmeldungen freigegeben“ (Rückruf-Allowlist `FRONTEND_ORIGINS`, ADR-0106). Gute, klare Meldung; die
  Eingaben blieben stehen. Vereinsmeldungen deshalb unter `localhost:5179` mit dem Token des Vereins gespielt.
- Meldeassistent (Teilnehmende → Einzelwettkämpfe → Teamwettkämpfe → Prüfen & absenden) je Verein · ok:
  Flensburg 6 Meldungen/125 €, Kiel 5/85 € (inkl. neuer Person Nele Brodersen F 2008 über „Person neu anlegen“
  im Assistenten), Glücksburg 4/70 €. Wertungskategorie je Team wählbar (Junioren/Masters).
  **R-11 (hinderlich):** Beträge mit Punkt („125.00 €“, „15.00€“) statt deutschem Komma, uneinheitlich mit/ohne
  Leerzeichen. **R-12 (hinderlich):** Prüfseite zeigt die gewählte Wertungskategorie nicht. **R-13 (hinderlich):**
  Wertungskategorie-Auswahl bietet Junioren und Masters unabhängig vom Jahrgang der Besetzung an (Jg. 2009/2010 →
  „Masters“ wählbar; ob der Server ablehnt, nicht geprüft).
  Einmal lud die Seite mitten im Assistenten neu (Vite), alle Eingaben weg – im Betrieb selten, aber der Assistent
  hält keinen Entwurf.
- **R-14 (hinderlich):** Der Schalter „Personen anderer Vereine melden“ wirkt nur im Dialog „Anmeldung anlegen“ auf
  der Wettkampfseite, **nicht** im Meldeassistenten („Zur Meldung“), wo Vereine normalerweise melden; dort findet
  die Besetzungsauswahl nur eigene Personen. Gemischtes Boot deshalb als Kiel über Wettkämpfe › M4x › Meldungen ›
  „Anmeldung anlegen“ › „Person eines anderen Vereins suchen“ (Keno Paulsen, Glücksburg) + 3 Kieler · ok, gespeichert.
- **R-15 (falsch, Backend):** In der Meldungsliste des Wettkampfs steht beim Glücksburger Keno Paulsen als Verein
  „Kieler Ruderverein“. DB: `participant.club` = Glücksburg (richtig); die API
  `GET …/competition/{M4x}/competitionRegistration` liefert `clubName: "Kieler Ruderverein"` für ihn. Erwartet: Verein
  des Athleten (Glossar: „Meldender Verein … wird nirgends angezeigt“). Ob Startliste/Ergebnis die Vereinskette
  richtig zeigen, prüft Etappe 2.
- Stand nach Erstmeldung (DB): M1x 3, M4x 2 (eines vereinsgemischt), W1x 8, Mix2x 3 (1× Junioren, 2× Masters).

### 5. Ummeldungen (Vereinskonten, vor Meldeschluss)

- **R-16 (blockiert für den betroffenen Verein, Umweg vorhanden):** Kiel öffnet „Meldung ansehen und ändern“ – im
  Assistenten zeigt der gemischte M4x nur **3** Ruderer (der Glücksburger fehlt in der Anzeige), die Prüfseite warnt
  nicht. „Meldung abschicken“ → **400** `EVENT_REGISTRATION_TEAM_PARTICIPANT_NOT_FOUND` („Participant with id
  71ed0005-…01e was not found. Competition name: Männer-Doppelvierer“), Anzeige „Team-Teilnehmer konnte nicht gefunden
  werden“. Ein Verein mit vereinsgemischtem Boot kann seine Meldung im Assistenten also gar nicht mehr ändern
  (auch nicht die anderen Wettkämpfe). Erwartet: Fremdperson im Assistenten sichtbar und beim Neuspeichern
  angenommen. Umweg: Änderungen je Wettkampf über die Wettkampfseite.
- Besetzung ändern (Kiel, Wettkämpfe › Mix2x › Meldungen › ⋮ Bearbeiten): Hauke Rathjen → Fiete Callsen · ok.
- Abmelden vor Meldeschluss (Glücksburg, Assistent, Maren Clausen im W1x abgehakt, neu abgeschickt): ok. DB:
  übrige Meldungen behalten Kennung und `created_at`; Annikas W1x-Meldung verliert den Namen „#1“ (nur noch ein
  Boot des Vereins – folgerichtig). Meldungsnummern gibt es vor der Fixierung noch nicht (`team_number` leer).

### 6. Meldeschluss, Nachmeldung, Bedingungen (Meldestelle a1-meldestelle, Vereine)

- a1-meldestelle · Veranstaltung öffnet direkt „Regattabüro › Meldungen“ (erster schreibend gehaltener Bereich),
  Seitenleiste Planung/Meldungen/Renntag/Ergebnisse, keine Kasse · ok. ⚙ zeigt nur den Abschnitt Meldungen · ok.
  Meldeschluss auf 21.11. 02:00 vorgezogen (Übernehmen, Haken) · ok.
- Nachmeldung (Flensburg, Assistent): klarer Hinweis „Nachmeldephase …“, bestehende Einträge „Bereits verbindlich
  gemeldet“, W1x „keine Nachmeldung möglich“, M1x nachgemeldet (Ole Petersen, 25 € Nachmeldegeld) · ok
  (DB `is_late = t`; Bendix’ Meldung heißt nun „#1“, Ole „#2“). Hinweis auf der Prüfseite „Verbindlich gemeldete
  Einträge sind bereits abgerechnet“ – es gibt noch keine Rechnung (Wortwahl irreführend, Teil von R-11).
- **R-17 (falsch, behoben d1bbc44c):** Meldungen › Teilnehmende › Bedingungen abgleichen ▾ › „Manuell prüfen …“ →
  leerer Dialog + „Mitglied konnten nicht geladen werden“ (auch grammatisch falsch); `GET /participant-app` → 403,
  weil die Route nur das Helfer-Recht APP_EVENT_REQUIREMENT kennt, Speichern aber UPDATE REGISTRATION nimmt. Dialog
  lädt jetzt über `GET /event/{id}/participant`. Prüfung: `tsc` 0, `npm run lint` 0 Fehler (80 Warnungen),
  `npm test` 201 Dateien/2607 Tests grün. In der App nachgeprüft: 20 Personen im Dialog, 18 abgehakt, gespeichert
  („Teilnahmebedingung aktualisiert“), DB 18 Einträge. Offen gelassen: Mia Hansen, Nele Brodersen (Startberechtigung
  fehlt – für Etappe 2: Anzeige im Schiedsrichter-Dashboard/Helfer-App).
- Im Prüfdialog steht Keno Paulsen als „Kieler Ruderverein“ (gleiche Ursache wie R-15: Teilnehmerliste der
  Veranstaltung liefert den Meldeverein).

### 7. Abmeldung, Fixierung, Ummeldung nach Fixierung, Meldeergebnis (a1-meldestelle)

- Wettkampf M1x › Meldungen › ⋮ „Abmelden“ (Tammo Boysen, Begründung) während der Nachmeldephase → 400
  `DEREGISTRATION_REGISTRATION_STILL_OPEN`. **R-18 (hinderlich):** „Abmelden“ wird angeboten, geht aber erst nach
  Ende der Nachmeldung; in der Praxis melden Vereine genau zwischen Meldeschluss und Regatta ab. Erwartet: Menüpunkt
  erst anbieten, wenn er geht, oder Abmelden auch in der Nachmeldephase. Umweg: ⚙ › „Nachmeldung bis“ 02:10
  (vorbei), dann Abmelden → 204 · ok.
- „Meldungen finalisieren“ (Regel: Startnummer je Lauf nach Setzposition, Meldungsnummern fortlaufend) → sofort
  ausgeführt, **ohne Rückfrage**; Seite zeigt danach „Meldeergebnis herunterladen“ / „Meldungen refinalisieren“, je
  Meldung „Meldungsnr. n“ · ok. DB: alle 16 Meldungen haben `team_number` (je Wettkampf 1..n); die abgemeldete
  M1x-Meldung (Tammo) bekam Nr. 1 (abgemeldet bleibt nummeriert – Notiz, fachlich vertretbar).
- Ummeldung nach Fixierung (W1x › Meldungen › ⋮ Bearbeiten: Annika Boysen → Maren Clausen) unter
  `meldestelle.localhost` → 422 `CALLBACK_URL_NOT_ALLOWED` (Umgebung). **R-19 (hinderlich):** hier nur „Ein Fehler
  ist aufgetreten – Anmeldung nicht aktualisiert“, während der Meldeassistent denselben Grund verständlich erklärt.
  Unter `localhost:5179` mit dem Meldestellen-Token gespeichert · ok: Meldung behält Kennung und **Meldungsnr. 3**.
- Meldeergebnis (PDF, per API abgerufen statt heruntergeladen, `GET …/registrationResult` 200, 8,6 kB, Text
  gelesen). **R-20 (falsch/hinderlich):** (a) keine Meldungsnummern im PDF, obwohl der Hinweis über dem Knopf sagt, sie
  stünden dort; (b) es ist ein Schnappschuss der Fixierung (W1x zeigt noch Annika statt Maren; Code: gespeicherter
  `EventRegistrationReport`), ohne Stand-Angabe; (c) Nachmeldungen fehlen (Filter `isLate == false`), abgemeldete
  Boote stehen ohne Kennzeichen drin; (d) Keno Paulsen als „Kieler Ruderverein“ (R-15); (e) Spalte „Ruderin/Ruder|er“
  bricht mitten im Wort um.
- Ersatzperson: **nicht gespielt.** Ersatzleute gibt es nur im Reiter „Durchführung“ einer Runde
  (`Substitutions.tsx` in `CompetitionExecutionRound`), Runden legt erst Etappe 2 an. **R-21 (falsch, Recht):** die
  Meldestelle hält CREATE/DELETE SUBSTITUTION, sieht den Reiter „Durchführung“ aber nicht (verlangt UPDATE
  EXECUTION) – das Recht ist ohne Oberfläche. Etappe 2 bitte prüfen, wer Ersatzleute tatsächlich eintragen kann.
- Rechte-Stichproben: Meldestelle sieht Planung nur lesend (kein „Wettkampf anlegen“), keine Kasse · ok. Kasse landet
  direkt in Regattabüro › Kasse · ok. Startseite (Leitung) nach allen Meldungen: Regattabüro weiterhin „Kein Lauf
  aufgerufen / Renntag öffnen“ (R-2), Kopf „Veröffentlicht · Meldung geschlossen“ · ok.

## Stand für die nächste Etappe

- **Veranstaltung:** „Nachtregatta 21.11.“, Kennung `01f8a169-c04e-43c5-9afe-b3d437ec1725`, Ausrichter
  `…0001-000000000001`, veröffentlicht, ein Tag 21.11.2026 „Renntag“ (`d4f0edcd-84f4-49e4-b418-beab0b38cdd0`, ohne
  „Betrieb ab“). Meldung 01.11. 08:00 – 21.11. 02:00, Nachmeldung bis 21.11. 02:10 (beides vorbei), Meldungen
  **fixiert** (Regel Setzposition, Schalter „Startnummer = Meldungsnummer“ aus), „Personen anderer Vereine“ an.
- **Wettkämpfe** (alle 1000 m, Tag zugewiesen, Pflicht-Meldegebühr, Teilnahmebedingung „Startberechtigung“ global):
  - 1 M1x Männer-Einer `8e15c356-73b7-4c9f-a72b-8288e64c84dc` – Ablauf „Nur Finale“ (1 Partie, 6 Boote). Meldungsnr.
    1 Tammo Boysen (GRG, **abgemeldet**), 2 Sven Ingwersen (KRV), 3 Bendix Sörensen (FRC), 4 Ole Petersen (FRC,
    **Nachmeldung**).
  - 2 M4x Männer-Doppelvierer `85829007-37dd-4641-847a-e98e7732e09e` – „Nur Finale“. Nr. 1 Kiel **vereinsgemischt**
    (Callsen, Ingwersen, Rathjen + Keno Paulsen/Glücksburg), Nr. 2 Flensburg.
  - 3 W1x Frauen-Einer `fedcdacc-b8a2-49df-8a3e-426377c1ab91` – Vorlauf 1 (Setzungen 1,4,5,8) + Vorlauf 2 (2,3,6,7),
    je 4 Boote, Plätze ab 5 gleich; Finale 4 Boote (Pflicht). 7 Meldungen (Nr. 1–7, Maren Clausen statt Annika
    Boysen ab Nr. 3).
  - 4 Mix2x Mixed-Doppelzweier `241b1a31-d333-4907-8202-b7d2e56a2b8c` – „Nur Finale“, Wertungskategorie Pflicht.
    Nr. 1 FRC Hansen/Hansen (Junioren), Nr. 2 KRV Callsen/Rathjen (Masters), Nr. 3 GRG Clausen/Paulsen (Masters).
- **Personen:** 20 in Meldungen (FRC 8, KRV 7, GRG 5). Startberechtigung abgehakt für 18; **offen: Mia Hansen, Nele
  Brodersen** (bewusst, zum Prüfen der Anzeige am Renntag).
- **Konten:** a1-Testkonten unverändert (Jobs beim Ausrichter, wirken an dieser Veranstaltung; keine
  Zuweisungen an der Veranstaltung). Neu: drei Vereinsvertretungen (`verein-flensburg|kiel|gluecksburg@test.invalid`,
  Präfix `4e9a0001-…`, kein Passwort) – Tokens in `umbau/regatta-konten.tsv`, Anlage in `umbau/regatta-konten.sql`.
- **Fallen:** Alles, was einen Rückruf-Link mitsendet (Meldung abschicken, Meldung bearbeiten), scheitert unter
  `<rolle>.localhost:5179` mit `CALLBACK_URL_NOT_ALLOWED` – dafür `localhost:5179` mit dem Token der Rolle nehmen
  (am Ende wieder das Admin-Token in `session.admin` gesetzt). Kieler Meldung im Assistenten nicht neu
  speichern (R-16). Vite lädt gelegentlich neu (parallele Arbeit im selben Arbeitsbaum).
- **Für Etappe 2 offen:** Runden anlegen (W1x mit 7 Booten: Vorläufe 4+3 → Finale 4), Zeitplan, Ersatzleute (R-21),
  Vereinskette des gemischten M4x in Startliste/Ergebnis (R-15), abgemeldetes Boot Nr. 1 im M1x darf nicht starten,
  Nachmeldung Nr. 4 muss in der Startliste stehen.

## Etappe 2 – Renntag (Start 21.11.2026 02:17)

Rechte nach `Job.kt`: Läufe/Runden, Aufrufen im Büro, Ergebnisse = Wettkampfleitung (UPDATE EXECUTION/RESULT);
Schiedsrichter nur LIVE_DASHBOARD (+ READ RESULT); Zeitnahme UPDATE TIMING + APP_TIMING; Meldestelle
REGISTRATION + SUBSTITUTION. Runden deshalb als a1-leitung (`leitung.localhost`).

### 1. Runden und Läufe (a1-leitung, Wettkampf › Reiter „Durchführung“ › „Erstelle nächste Runde“)

- W1x: Runde „Vorlauf“ mit Vorlauf 1 (Meldungsnr. 1, 4, 5 → Startnr. 1–3; Setzung 8 leer) und Vorlauf 2 (Nr. 2, 3,
  6, 7 → Startnr. 1–4) · ok (DB nachgeprüft; Maren Clausen nach Ummeldung drin).
- M1x Finale: Sven Ingwersen, Bendix Sörensen, Ole Petersen (Startnr. 1–3) · ok – **abgemeldetes Boot Nr. 1 fehlt,
  Nachmeldung Nr. 4 steht drin**.
- M4x Finale: Kiel (gemischt) Startnr. 1, Flensburg Startnr. 2 · ok. Mix2x Finale: 3 Boote · ok.
- Rundenanlage ohne Rückfrage, Rückmeldung „Nächste Runde erstellt“ · ok. Ein Klick in den ersten ~2 s nach dem
  Laden blieb wirkungslos (Knopf schon sichtbar, aber noch nicht bereit) – Notiz.
- **R-22 (falsch):** Die Durchführung zeigt je Boot den **meldenden Verein** als Überschrift plus „gemeldet von
  <Verein> | #n“ – das vereinsgemischte M4x-Boot steht dort nur als „Kieler Ruderverein“, keine Vereinskette
  „Kiel / Glücksburg“. Glossar: der meldende Verein wird nirgends angezeigt, angezeigt werden die Vereine der
  Athleten. (Verwandt mit R-15, anderer Ort.)
- Notiz: Die Durchführung zeigt weder Meldungsnummer noch Wertungskategorie (Mix2x) am Boot.

### 2. Zeitplan (a1-leitung, Regattabüro › Renntag › „Nicht verplante Läufe“ › „Einplanen“)

- Sechs Slots am 21.11.: 03:00 W1x Vorlauf 1, 03:08 Vorlauf 2, 03:16 M1x Finale, 03:24 M4x Finale, 03:40 W1x Finale
  („Lauf noch nicht gesetzt“ – die Finalbesetzung entsteht erst), 03:50 Mix2x Finale, je 6 min · ok. Band „Jetzt“
  sofort: „Automatik aus – nächsten Start von Hand aufrufen: 03:00 W1x Vorlauf 1 [Aufrufen]“, „Als Nächstes“ · ok.
  Kein „Betrieb ab“ nötig.
- Notiz (hinderlich, klein): Der Slot-Dialog schlägt als Startzeit „jetzt“ (02:20) vor statt das Ende des letzten
  Slots; bei sechs Läufen tippt man jede Zeit. Das MUI-Datumsfeld nahm die erste Eingabe direkt nach dem Öffnen oft
  nicht an (Pane, kein Befund). Drei Slots bekamen versehentlich 66 min (doppelt getippt) – über ✎ „Slot bearbeiten“
  korrigiert · ok.
- Gast (`gast.localhost`, ohne Anmeldung) · Startseite „Läuft gerade · Live“ › „Ergebnisse & Live“ › Reiter
  Zeitplan: sechs Läufe mit Zeit und „Anstehend“ · ok; Reiter Live › Lauf M4x öffnet die Startliste:
  **„Kieler Ruderverein / Glücksburger Ruder-Gesellschaft“** (Vereinskette richtig), Besetzung mit Jahrgang · ok.
  Teil von **R-22**: auch die öffentliche Startliste schreibt „gemeldet von Kieler Ruderverein“ unter jedes Boot.
  Notiz: Der Reiter steht nicht in der Adresse (`/results/event/<id>` bleibt gleich), ein geteilter Link landet immer
  auf „Ergebnisse“.

### 3. Ersatzperson (R-21 nachgeprüft)

- a1-meldestelle · `…/competition/<M4x>?tab=execution` → Reiter „Durchführung“ fehlt, die Adresse fällt still auf
  „Allgemein“ zurück. **R-21 bestätigt:** Die Meldestelle hält CREATE/DELETE SUBSTITUTION, findet aber keinen Ort
  dafür. Heute kann es nur, wer UPDATE EXECUTION hat (Wettkampfleitung, Leitung des Ausrichters, Admin).
- a1-leitung · M1x › Durchführung › Runde „Finale“ › Aufklapper „Ummeldungen“ › „Ummeldungen hinzufügen“:
  Sven Ingwersen (KRV) ersetzt durch Hauke Rathjen (Auswahl „Frei verfügbar“ zeigt nur KRV-Personen),
  Begründung · gespeichert, Liste „Sven Ingwersen ersetzt durch Hauke Rathjen (Kieler Ruderverein)“ · ok.
  Begriff „Ummeldungen“ für Ersatzleute (der Auftrag sagt Ersatzperson; Etappe 1 nannte „Ummeldung“ etwas
  anderes) – Notiz.
- Startliste des Laufs als PDF (`…/competitionExecution/<Lauf>/startList?fileType=PDF`, per API gelesen): Startnr. 1
  KRV **Hauke Rathjen** · ok; drei Boote · ok. CSV: 400 `STARTLIST_CONFIG_NOT_CONFIGURED` (kein Export-Preset –
  erwartbar, der Knopf „Startliste der Runde herunterladen (CSV)“ wird trotzdem angeboten; Notiz).
- **R-24 (falsch):** Die Ersatzperson erscheint **nicht** in der Tabelle der Durchführung (Startnr. 1 weiter „Sven
  Ingwersen“, auch nach Neuladen) und **nicht** in der öffentlichen Live-Startliste
  (`/info/live-matches`: Teilnehmer Ingwersen). Nur das PDF wendet die Ummeldung an. Erwartet: jede Startliste aus
  der einen Ableitung (`getActuallyParticipatingParticipants`).
- **R-23 (falsch):** Das vor der Rundenanlage abgemeldete Boot (Tammo Boysen, Meldungsnr. 1; Abmeldung ohne Runde,
  `competition_deregistration.competition_setup_round` leer) wurde beim Anlegen des Finales **in den Lauf gesetzt**
  (DB: `competition_match_team` Startnr. 4). Die Durchführung und das PDF blenden es aus, die öffentliche Live-Sicht
  zeigt es als normalen Starter („Startnr. 4 Glücksburger Ruder-Gesellschaft – Tammo Boysen“, `deregistered:false`,
  `teamsTotal: 4`). Ursache: alle Sichten in `afterMigrate.sql` vergleichen `cd.competition_setup_round =
  csm.competition_setup_round`, eine Abmeldung ohne Runde trifft dort nie. Erwartet: abgemeldete Boote kommen nicht
  in die Rundenanlage bzw. gelten in jeder Sicht als abgemeldet.

### 4. Zeitnahme einrichten (a1-zeitnahme, `zeitnahme.localhost`)

- Einstieg: Veranstaltung öffnet direkt „Zeitnahme › Posten“ (leere Liste, Hinweis „Posten anlegen … im Leitstand
  unter Einrichten › Strecke. Strecke öffnen“) · ok, führt richtig.
- Leitstand › Einrichten › **Strecke**: „+“ auf leerer Bahn → „Start 1“; „+“ am Ende → „Ziel 1“; „+“ in der Mitte →
  „Zwischenzeit 1“ (Typ ergibt sich aus der Einfügestelle) · ok, sehr eingängig. Je Posten Name/Typ, Betriebsart
  Onetouch/Scharfschalten, Früher/Später, „Gerät verbinden“, „Erfassung öffnen“, „Startbildschirm öffnen“.
- **Abläufe**: „Zeitnahmetyp anlegen“ → „Regattastart Welle“ (Welle, Startsequenz durch die App, Countdown 30 s,
  Fehlstart-Rückruf an) → Band Countdown → Start → Zwischenzeit → Ziel, Abzweig Fehlstart · ok. „Ton-Satz anlegen“
  „Laut fürs Wasser“ mit Vorlage „10-5-4-3-2-1-Start“ (wird Vorgabe) · ok. ▶ am Start spielt den Ton – **nicht
  gehört** (Pane ohne Ton), Konsole ohne Fehler dazu (nur 404 theme.json, bekanntes Dev-Artefakt).
  Notiz: Ein Klick neben den Ton-Satz-Dialog (auf die Erfolgsmeldung des vorigen Speicherns, die über „Speichern“
  liegt) schloss den Dialog und verwarf Name und Vorlage ohne Rückfrage.
- **Profile**: zuerst „Für dieses Zeitnahme-System gibt es keine Profile. Wählen Sie **oben** ‚RaceClocker‘ oder
  ‚Interne Zeitnahme‘.“ – oben ist nichts; die Wahl steht im Reiter „Grundlagen“. **R-25 (hinderlich):** Hinweis
  verweist auf einen Ort, den es auf der Seite nicht gibt; erwartet „im Reiter Grundlagen“ oder die Auswahl direkt
  hier. Auswahl der Profile zeigt den Enum-Wert roh: „Regattastart Welle (WELLE)“ (Teil von R-25).
- **Grundlagen**: Zeitnahme-System „Interne Zeitnahme“ (✓ gespeichert), Genauigkeit Zehntel · ok. Danach Profile:
  „Ganze Veranstaltung“ = Regattastart Welle, alle vier Wettkämpfe „Erbt (…)“ · ok.
- „Gerät verbinden“ am Start und am Ziel: Dialog mit QR, Link mit `#token=…`, Hinweis auf Widerruf unter „Geräte“
  · ok. Geräte-Tokens in `regatta-konten.tsv` (`geraet:posten-start-1`, `geraet:posten-ziel-1`).
- „Fertig“ → Leitstand Übersicht (Reiter Übersicht/Zeiten/Ergebnisse/Geräte, drei Posten-Kacheln, „Automatische
  Übernahme“ an) · ok.

### 5. Renntag fahren – W1x Vorlauf 1 (ab 02:32)

Hinweis zur Umgebung: Der Browser-Pane war ab hier verdeckt (`tabs_context`: hidden). Klicks liefen über
Element-Referenzen bzw. Koordinaten weiter, Zustände per `get_page_text`/DOM gelesen; Screenshots hinkten nach.
Getippter Text ging in Zahlenfelder teils nicht an (dann `form_input`). Verdeckte Tabs wenden Pushes nicht an –
vor jedem Befund neu geladen.

- a1-leitung · Renntag › Band „Jetzt“ › „Aufrufen“ (W1x V1) → „In Vorbereitung“; „Aufruf zurücknehmen“ → Rückfrage
  („… ein schon erfasster Ist-Start wird gelöscht …“) → wieder „Anstehend“ · ok.
- a1-schiri · Veranstaltung öffnet direkt das Schiedsrichter-Dashboard · ok. „Als Nächstes“ › „Aufrufen“ →
  Meldung „… aufgerufen – In Vorbereitung“ · ok.
- Check-in von Hand (Schiri): Boot antippen → Boot-Dialog („Startnummer 1 · Boot 3“, Chips „Keine Rechnung“,
  „Nicht in der Arena“, Startberechtigung „Erfüllt am …“) → ✎ bei Merle Petersen → „Eintrag von Hand ergänzen“ →
  Drin, Begründung (Pflicht) → Speichern: Verlauf „Drin 02:32 · manuell · A1 Schiedsrichter“, Änderungsverlauf mit
  Begründung · ok. **R-28 (hinderlich):** Der Boot-Dialog zeigt danach weiter „Nicht in der Arena“; erst nach
  Neuladen steht am Boot „in die Arena 02:32“. „Boot 3“ im Titel ist der Meldungsname „#3“, nicht eine Bootsnummer.
- a1-zeitnahme · Start-Posten (angemeldet, `zeitnahme.localhost/…/timing/<Start 1>`): großer Knopf „Start: 03:00 ·
  3 Frauen-Einer · Vorlauf Vorlauf 1“ → Sequenz läuft (00:29) → „Sequenz anhalten“ → „Sequenz angehalten“; das
  Dashboard des Schiri zeigt gleichzeitig „Startsequenz pausiert · 0/3 gestartet · 00:22“ · ok → „Sequenz
  abbrechen“ → Rückfrage → „Sequenz abgebrochen · Ok“ · ok. Neu gestartet, nach 30 s „Sequenz abgeschlossen“, drei
  Boote mit Start 02:35:11.4 (Start erfasst durch die Sequenz) · ok. Töne: **nicht gehört**.
- **R-26 (falsch/hinderlich):** Der per „Gerät verbinden“ geteilte Start-Posten (Geräte-Token, ohne Anmeldung)
  kann **nichts**: „Die Startsequenz lässt sich nur angemeldet steuern … der manuelle Stempel ist ausgeblendet –
  hier lässt sich gerade keine Startzeit erfassen. … unter ‚Manueller Stempel am Startposten‘ einschalten.“ Der
  Schalter heißt in Grundlagen aber „Manuellen Stempel im Start-Board einblenden“. Der Teilen-Dialog verspricht ein
  Gerät „ohne Anmeldung“ – für den Start stimmt das nicht. Erwartet: Teilen-Dialog am Start sagt das, oder das
  Geräte-Token darf die Sequenz des eigenen Postens steuern.
- **R-27 (hinderlich):** Posten-Seiten (Start, Ziel, Zwischenzeit) zeigen die Boote als „#1 #3 · #2 #1 · #3 #1“ bzw.
  Kacheln „#1 / #3“: Startnummer und Meldungsname tragen beide ein „#“, Verein/Name fehlen (beim Einer der Name
  der Athletin). Die geteilte Ziel-Seite zeigt unten „Anmelden / Sie haben noch kein Konto? Hier registrieren“.
- **Zwischenzeit:** Der Posten „Zwischenzeit 1“ blieb leer („steht bei keinem Wettkampf auf der Strecke … im
  Zeitnahme-Tab des Wettkampfs mit seinem Meter eintragen“). Als Zeitnahme: W1x › Reiter „Zeitnahme“ › Posten auf
  der Strecke 0/500/1000 m · Speichern → 204. Beim ersten Versuch waren die Felder leer (Tippen kam nicht an) und
  „Speichern“ meldete trotzdem Erfolg (PUT mit leerer Liste, 204) – Notiz. **R-29 (hinderlich):** Posten muss man je
  Wettkampf ein zweites Mal mit Meter eintragen, sonst bleibt die Zwischenzeit-Seite leer; die Strecke im Leitstand
  sagt davon nichts. Der Text im Wettkampf sagt außerdem „Die Posten selbst legt man in der App Zeitnahme unter
  ‚Posten‘ an“ – angelegt werden sie im Leitstand › Einrichten › Strecke (Teil von R-25).
- Zwischenzeit-Posten (angemeldet) Tasten 1, 2, 3 → Zwischenzeiten 1:53.7 / 1:58.5 / 1:59.5 im Dashboard · ok.
  **R-30 (hinderlich):** der Zwischenzeit-Posten zählt „1/3 im Ziel“.
- Ziel-Posten (Geräte-Link, `posten.localhost`, ohne Anmeldung): Taste 2, Taste 1, Leertaste („Zeit 02:37:20.2
  wartet — Boot antippen“), dann Taste 3 ordnet sie zu · ok. Dashboard nach Neuladen: 1. Ida Sörensen 2:04.7,
  2. Merle Petersen 2:06.7, 3. Svea Ingwersen 2:08.8, „Ergebnisse vollständig — wartet auf Beenden“ · ok.
- Schiri · ⋮ „In Klärung“ → Grund „Protest Kieler RV: Bahnberührung durch Boot 1“ → Lauf in „Klärung (1)“, der
  nächste Lauf rückt in „Als Nächstes“ · ok.
- Bedingung **Startberechtigung offen (Nele Brodersen, W1x V2)**: nur im Boot-Dialog „Startberechtigung · Nicht
  erfüllt“; in der Bootsliste des Dashboards kein Kennzeichen (gleiche Symbole wie bei allen), Aufrufen und Start
  gehen ohne Hinweis. **R-31 (falsch):** Eine offene Pflicht-Bedingung ist am Renntag praktisch unsichtbar und
  hindert nicht am Start.

### 6. W1x Vorlauf 2, Korrekturen, Folgerunde

- Schiri ruft V2 im Dashboard auf; Zeitnahme startet die Sequenz am Start-Posten (Start 02:39:43.0, vier Boote).
  Der Start-Posten zeigt als nächsten Lauf das M1x-Finale mit **„#4 Glücksburger Ruder-Gesellschaft“** – das
  abgemeldete Boot (R-23) steht auch an der Startanlage.
- Ziel-Gerät (nach Neuladen): Tasten 4, 1, 2 → Nele Brodersen 1., Thea Callsen 2., Maren Clausen 3.; Boot 3 (Lena
  Matthiesen) ohne Zeit · ok. Nele (Startberechtigung offen) startete und gewann ohne jeden Hinweis (R-31).
- a1-leitung · W1x › Durchführung › V2 „Ergebnis eintragen“: Dialog mit Platz/Zeit/Strafe/Grund und
  „Ausgeschieden“ je Boot (Hinweis: Strafen werden nur vermerkt, nicht verrechnet) · Maren Clausen Strafe 5 s
  „Fehlstart“, Lena Matthiesen „Ausgeschieden“ → DNS · Speichern · ok (Tabelle zeigt „DNS“).
  Notiz: Die Durchführung zeigt die Strafe danach nirgends in der Tabelle.
- V1 nachträglich korrigiert („Ergebnis eintragen“, Lauf war in Klärung): Merle Petersen Zeit 2:06.7 → 2:16.2
  (inkl. 10 s Strafe „Bahnberührung (Protest Kiel)“), Plätze 3/2 getauscht · gespeichert · ok. „Klärung aufheben“
  → wieder „Läuft“ · ok. Beide Vorläufe „Lauf beenden“ (Rückfrage „… werden dabei die nächsten Läufe aufgerufen“)
  → „2 beendet“ · ok.
- „Erstelle nächste Runde“ → **Finale W1x**: Ida Sörensen, Nele Brodersen, Thea Callsen, Svea Ingwersen (je die
  zwei Ersten der Vorläufe; Merle fällt durch die Strafe heraus, Lena DNS) · **richtig**. Der Zeitplan-Slot 03:40 hat
  den Lauf jetzt („Startzeit 21.11.2026, 03:40“) · ok.

Nachtrag zu R-31 (nach Mix2x-Prüfung): Vor dem Aufrufen zeigt das Dashboard je Boot ein Symbol für die
Bedingungen (✓ grün / ✗ rot – Mix2x Boot 1 mit Mia Hansen rot, die anderen grün); nach dem Aufrufen steht an
derselben Stelle dasselbe Symbol für „in der Arena“. Ohne Beschriftung/Tooltip, und nichts hindert am Start.
Schwere deshalb **hinderlich** statt falsch: Kennzeichen da, aber zweideutig und ohne Folge.

### 7. Finals M1x, M4x, W1x (02:42–02:48)

- M1x: a1-leitung ruft in der Durchführung auf („Aufrufen“ → „In Vorbereitung“, Knöpfe „Start erfassen“, „Aufruf
  zurücknehmen“) · ok. Sequenz am Start-Posten: **vier** Startzeiten (02:43:38.5), auch für das abgemeldete Boot #4
  Tammo Boysen (R-23). Ziel 3/1/2 → „3/4 im Ziel“ (das abgemeldete Boot fehlt dauerhaft). „Lauf beenden“
  (Rückfrage) · ok. Durchführung und öffentliches Ergebnis zeigen „Sven Ingwersen“ auf Platz 2, obwohl Hauke
  Rathjen per Ummeldung ruderte – **R-24 reicht bis ins Ergebnis.**
- M4x: a1-leitung · Renntag › Band „Jetzt“ › „2 M4x · Finale · Finale aufrufen“ · ok. Posten zeigen das gemischte
  Boot als „#1 Kieler Ruderverein“ (Vereinskette fehlt dort, R-27), Dashboard „Kieler Ruderverein +1“ · ok. Ziel 1/2,
  Schiri beendet im Dashboard („Lauf beenden“ ohne Rückfrage, „Wird beendet …“) · ok.
- W1x Finale: Schiri ruft auf, Sequenz, Ziel 2/1/4/3 → 1. Nele Brodersen 16.1, 2. Ida Sörensen 18.1, 3. Svea
  Ingwersen 20.2, 4. Thea Callsen 22.2; Schiri beendet · ok.
- **Mix2x Finale: aufgerufen (Schiri, 02:48), „In Vorbereitung“, NICHT gestartet** – für Etappe 3.

### 8. Ergebnisse

- Regattabüro › Ergebnisse (a1-leitung): nur „Zur Ergebnisübersicht“ und Downloads (Ergebnisliste,
  Siegerehrungsbogen, Urkunden). **Kein Schritt „bestätigen/veröffentlichen“**: die Ergebnisse stehen öffentlich,
  sobald der Lauf beendet ist (vorher live). `result_verified_by` ist für alle 20 Lauf-Boote leer; eine Oberfläche
  zum Bestätigen fand ich nicht. **R-32 (hinderlich):** Es gibt keinen sichtbaren Freigabeschritt; ein in Klärung
  korrigiertes Ergebnis ist ohne weiteres Zutun öffentlich. (Ob das gewollt ist, entscheidet der Besitzer.)
- Leitstand › Ergebnisse (Zeitnahme): Liste „15 Zeilen übertragbar“ zeigt für Merle Petersen weiter die Rohzeit
  2:06.7, Platz 3, Strafzeit „–“ – die Korrektur 2:16.2 inkl. 10 s aus dem Büro fehlt dort (Teil von R-32).
  „In Ergebnisse übernehmen“ → Rückfrage „Alle 15 übertragbaren Ergebnisse übernehmen?“ → Ok: die Büro-Korrektur
  blieb erhalten (DB `timecode` 136200 ms, Strafe 10) · ok, kein Datenverlust.
- Gast · `/results/event/<id>` › „Nach Wettkampf“: M1x, M4x, W1x mit Plätzen („1.“), Zeiten; W1x-Vorläufe zeigen
  „Zeitstrafe inkl. 10 s · Bahnberührung (Protest Kiel)“, „Zeitstrafe inkl. 5 s · Fehlstart“ und „DNS“ · ok. Jedes
  Boot trägt „gemeldet von …“ (R-22). Ergebnisliste-PDF/Siegerehrungsbogen **nicht** abgerufen (Download).
- Wertungskategorien Mix2x (Junioren/Masters getrennt gereiht): **nicht gespielt**, das Mix2x-Finale bleibt für
  Etappe 3 offen. Dashboard zeigt die Kategorie je Boot (Junioren / Masters / Masters) · ok.
- Rückwege: Leitstand ← führt zur Zeitnahme-App, Start-Posten „Zurück“ · ok. Backend-Log: keine 500, nur
  Mail-Versand (kein SMTP auf 1025 – Umgebung).

## Stand für die nächste Etappe (nach Etappe 2)

- **Veranstaltung** `01f8a169-c04e-43c5-9afe-b3d437ec1725`, Tag 21.11. Zeitplan: 03:00 W1x V1, 03:08 W1x V2, 03:16
  M1x Finale, 03:24 M4x Finale, 03:40 W1x Finale, 03:50 Mix2x Finale (je 6 min). Gefahren wurde ab 02:35 (vor
  Plan), Automatik aus.
- **Beendet mit Ergebnis:** W1x V1 (1. Ida Sörensen 2:04.7, 2. Svea Ingwersen 2:08.8, 3. Merle Petersen 2:16.2 inkl.
  10 s), W1x V2 (1. Nele Brodersen, 2. Thea Callsen, 3. Maren Clausen inkl. 5 s, Lena Matthiesen DNS), W1x Finale
  (Brodersen, Sörensen, Ingwersen, Callsen), M1x Finale (1. Ole Petersen, 2. KRV-Boot – gerudert von Hauke Rathjen
  per Ummeldung, angezeigt als Sven Ingwersen, 3. Bendix Sörensen; Tammo Boysen abgemeldet, aber als Startnr. 4 im
  Lauf), M4x Finale (1. Kiel/Glücksburg 15.0, 2. Flensburg 17.1).
- **Offen für Etappe 3: Mix2x Finale „In Vorbereitung“ (aufgerufen 02:48, nicht gestartet)**, drei Boote: 1 FRC
  Hansen/Hansen (Junioren, Mia Hansen ohne Startberechtigung), 2 KRV Callsen/Rathjen (Masters), 3 GRG
  Clausen/Paulsen (Masters). Zum Fahren: Start-Posten **angemeldet** als a1-zeitnahme
  (`zeitnahme.localhost:5179/event/<id>/timing/a3be0990-1915-46e5-8de5-b67b81208780`), großer Startknopf, 30-s-Sequenz;
  Ziel per Geräte-Link (`geraet:posten-ziel-1` in `regatta-konten.tsv`), Tasten 1–3. Danach Wertung nach
  Kategorien prüfen (Junioren/Masters getrennt).
- **Zeitnahme:** System „Interne Zeitnahme“, Typ „Regattastart Welle“ (Welle, Countdown 30 s, Fehlstart erlaubt),
  Ton-Satz „Laut fürs Wasser“ (Vorgabe), Profil auf Veranstaltungsebene. Posten Start 1 / Zwischenzeit 1 / Ziel 1;
  Meter nur im W1x eingetragen (0/500/1000). Geräte-Tokens Start und Ziel in `regatta-konten.tsv`.
- **Ummeldung:** M1x Sven Ingwersen → Hauke Rathjen. **Check-in:** Merle Petersen „Drin 02:32“ (Hand, Schiri).
- Bekannte Fallen: Posten-Geräte-Link am Start kann nichts (R-26); das abgemeldete M1x-Boot taucht auf Posten,
  Live-Sicht und als Startzeit auf (R-23); Ersatzleute nur im PDF (R-24). Verdeckte Tabs: vor Beobachtungen neu laden.

## Etappe 3 – Drumherum (Start 21.11.2026 02:50)

Umgebung: Browser-Pane verdeckt (`tabs_context`: hidden), Screenshots hinken nach; Zustände per DOM/`get_page_text`
gelesen, Klicks über Referenzen. Wo ein Klick nicht ankam (Seitenflächen frieren im verdeckten Pane in der
Einblend-Animation ein), per `element.click()` – am Schritt vermerkt.

### 1. Anzeigen (a1-sprecher = Job Announcer + Displays, `sprecher.localhost`)

- Startseite der Veranstaltung als Anzeigen: Kacheln Regattabüro (nur lesen), Anzeigen („Noch keine Boards“, „Boards
  öffnen“), Sprecher · ok. **R-33 (hinderlich):** Kachel Regattabüro sagt um 02:54 „1 Lauf in Vorbereitung oder
  laufend · nächster geplanter Start 03:08“ – der Slot 03:08 (W1x V2) ist längst beendet; gemeint sein müsste der
  nächste *nicht beendete* Slot (03:50 Mix2x).
- Anzeigen › Boards › „Board anlegen“: Name „Steg-Anzeige“, 3 Spalten, Kachel 1 Lauf „Aktueller Lauf“, Kachel 2
  „Laufliste · Nächste Läufe“, Kachel 3 Lauf „1 davor“ → „Board gespeichert“ · ok. Elementtypen: Lauf, Laufliste, Uhr,
  Verspätung, Hinweistext, Siegerehrung (die Begriffe „Athleten-Board“/„Tagesprogramm“ aus dem Auftrag gibt es als
  Vorlage nicht mehr; man baut sie aus Kacheln).
- Zeile ⋮ „Link teilen“: Dialog mit Geräte-Link `#token=…`, klarer Text („braucht keine Anmeldung … bis er hier
  zurückgezogen wird“) · ok. Token nach `regatta-konten.tsv` (`geraet:board-steg-anzeige`).
- Board per Geräte-Link in eigenem Tab (`board.localhost`, ohne Anmeldung): Kopf Name + Uhr + „Stand“, Kachel „Im
  Rennen“ Mix2x Finale „in Vorbereitung“ mit drei Booten, „Letztes Ergebnis“ W1x-Finale mit 1st–4th, Zeiten · ok.
  Notiz: hinter jedem Namen „(Ruderin/Ruderer)“ (Teilnehmertyp als Rolle, auf einer Anzeige nur Rauschen); Mix2x-Boote
  heißen „Team 1/2/3“, W1x-Boote „#1/#3“ (uneinheitliche Meldungsnamen aus den Meldewegen).
- „Hinweis für alle schalten“ (Boards-Seite, führt in den Renntag `?tab=schedule&notice=true`; Klick per Skript):
  Dialog mit Text und Stufe, „Böenwarnung: Mixed-Finale startet mit kurzer Verzögerung“, Gelb → „Hinweis
  gespeichert“, Banner im Renntag · ok. Board nach Neuladen: Banner oben · ok (API `notice.severity WARNING`).
- ⚙ Anzeigen (Seitenfläche): „Pausen auf Anzeigen zeigen“ eingeschaltet (Schalter per `element.click()`, die Fläche
  hing im verdeckten Pane in der Animation) → API `showBreaksOnPublicBoards: true` · ok. Notiz: Die Adresse
  `?settings=displays` öffnete nichts (der Schlüssel heißt offenbar anders); über das Zahnrad ging es.
- Pause anlegen kann die Rolle Anzeigen **nicht** (Slots verlangen UPDATE EXECUTION) – richtig nach Job; als a1-leitung
  Renntag › „Slot hinzufügen“ › „Freier Slot“: „Pause – Böen abwarten“ 02:58, 12 min und „Siegerehrung am Steg“ 04:00
  → „Slot angelegt“ · ok (Speichern per Skript-Klick; ein Tippen ins Namensfeld ging an ein anderes Feld).
  Board-API: „Siegerehrung am Steg“ steht in „Nächste Läufe“ · ok. Notiz: Die gerade laufende Pause (02:58–03:10)
  erscheint auf keinem Board-Element – „Nächste Läufe“ nimmt nur künftige Slots, „Aktueller Lauf“ zeigt den
  aufgerufenen Mix2x.

### 2. Sprecher (a1-sprecher, Startseite › „Sprecher-Board öffnen“ → `/speaker/event/<id>`)

- Drei Spalten: Programm/Ergebnisse, Lauf im Detail, Zeitnahme (Startsequenzen, Zieleinlauf) · ok. „Als Nächstes ·
  04:00 Siegerehrung am Steg“ (der Programmpunkt erscheint) · ok. Mix2x „In Vorbereitung“ mit drei Booten, Namen mit
  Jahrgang, Medaillen-Hinweise aus früheren Läufen · ok. Reiter Ergebnisse: fünf beendete Läufe mit Sieger · ok.
  Rückweg: Pfeil „Zurück“ (nur Symbol) → Startseite der Veranstaltung · ok.
- **R-34 (falsch):** Sprecher-Board zeigt beim vereinsgemischten M4x nur „Kieler Ruderverein“ (keine Vereinskette
  Kiel / Glücksburg), Keno Paulsen ohne eigenen Verein; Zieleinlauf-Liste „#1 Kieler Ruderverein · M4x“. Gleiche
  Ursache wie R-22 (meldender Verein statt Vereine der Athleten), hier am Ort, an dem der Sprecher es vorliest.
  Ebenso R-24: Sven Ingwersen trägt die M1x-Silbermedaille, die Hauke Rathjen (Ersatz) errudert hat.
- **R-35 (hinderlich):** Das Sprecher-Board nennt im Mix2x vor dem Lauf die Wertungskategorie der Boote (Junioren/Masters) nicht,
  weder in der Startliste noch im Ergebnis – genau das, was die Moderation bei einem Lauf mit Kategorie-Wertung ansagen
  muss.

### 3. Livestream (a1-regie, `regie.localhost`)

- Veranstaltung öffnet direkt „Regie“ (`/streamPanel`), „Noch keine Szenen angelegt · Erste Szene anlegen“ · ok.
  „Erste Szene anlegen“ → Zustand Einrichten (`?setup=scene`) mit Hinweis „Jede Änderung gilt sofort … Probemodus“ ·
  ok, gut verständlich.
- Platz-Raster: Startliste „Unten Mitte“ (Klick auf Platz-Knopf), Uhr „Oben Rechts“, Ergebnis „Vollbild Mitte“,
  Einlauf-Ticker „Seitlich Rechts“, Als Nächstes „Unten Links“; Name „Hauptkamera Steg“ · ok, alles ohne Speichern-Knopf
  sofort gespeichert. Grafiken anwählen ging nur per `element.click()` (Kacheln ohne zugänglichen Namen;
  `read_page` listet ~20 namenlose Knöpfe – Notiz Barrierefreiheit). Eine „Bauchbinde“ gibt es als Grafik nicht;
  Startliste „Kompakt“ bzw. „Als Nächstes“ übernehmen diese Rolle.
- „Link für Wirecast“: Dialog mit Geräte-Link (Text wie beim Board) · ok, Token in `regatta-konten.tsv`
  (`geraet:szene-hauptkamera-steg`). Szene in eigenem Tab (`stream.localhost`, ohne Anmeldung): „Als Nächstes Mix2x
  Finale 03:50“ · ok; nach Neuladen ohne `#token` weiter gültig · ok.
- „Fertig“ → Regie-Board: je Grafik Vorschau, Zustand (BEREIT/ON AIR/KEIN INHALT), Auto/An/Aus, Lauf, Dauer · ok.
  Startliste „An“ (Koordinaten-Klick kam im verdeckten Pane nicht an, per `element.click()`) → Bühne nach Neuladen:
  Startliste Mix2x mit drei Booten + Als Nächstes · ok.
- Probemodus: Schalter „Testmodus“ → Rückfrage „… Demo-Lauf statt echter Daten – auch im laufenden Stream“ · ok;
  Phasen „Im Rennen“ (Rennzeit-Uhr) und „Ergebnis“ (Demo „VORLÄUFIG · IN KLÄRUNG“, Strafe „+10 s · Boje berührt“) auf
  der Bühne sichtbar · ok; ausgeschaltet ohne Rückfrage · ok.
- **R-36 (hinderlich):** Ergebnisgrafik (Regie-Vorschau und Bühne, echt und im Probemodus) schreibt Zeiten mit Punkt
  und Zehnteln („18.1“, „6:08.1“), Abstände aber mit Komma und Hundertsteln („+2,00“, „+5,70“). Erwartet: ein Format.
- Nachtrag R-35: Nach dem Lauf nennt das Sprecher-Board die Kategorie je Boot („Masters“, „Junioren“) und reiht
  getrennt (🥇 Kiel, 🥈 Glücksburg, 🥇 Flensburg) · ok. R-35 gilt also nur für die Startliste vor dem Lauf.

### 4. Mix2x-Finale live (03:03–03:07)

Zuschauer: Board (`board.localhost`, Geräte-Link), Szene (`stream.localhost`, Geräte-Link), öffentliche Live-Sicht
(API `/info/live-matches`), Sprecher-Board. Verdeckte Tabs vor jedem Blick neu geladen.

- a1-zeitnahme · Start-Posten (angemeldet) · großer Knopf „Start: 03:50 · 4 Mixed-Doppelzweier“ (Referenz-Klick) →
  Sequenz läuft. Währenddessen Board „Start in −0:20“, Szene „START IN Mix2x −0:20“ + Startliste · ok. Nach 30 s
  „Sequenz abgeschlossen“, drei Startzeiten 03:03:39.3 · ok. Töne **nicht gehört**.
- Nach dem Start: Szene „RENNZEIT Mix2x 0:15.3“ (laufende Uhr) · ok; Board „gestartet 03:03“ (die Kachel zeigt
  keine laufende Rennzeit, nur die Startzeit – Notiz); öffentliche Live-Sicht `state RUNNING, startedAt 03:03:39.303`,
  Hinweis für alle mitgeliefert · ok.
- Ziel-Posten per Geräte-Link (`posten.localhost`; zeigt erst kurz „Anmelden / … registrieren“, dann den Posten –
  wie R-27): Tasten 2, 3, 1 → Kiel 45.7, Glücksburg 51.5, Flensburg 58.1, „Gerade ist keine Partie auf dem Wasser“ ·
  ok. Szene: Einlauf-Ticker füllt sich je Boot, Uhr friert bei 0:58.1 ein · ok. Board: „Zieleinlauf komplett —
  wartet auf Schiedsrichter-Entscheidung“, 1st 45.7 / 2nd 51.5 / 3rd 58.1 · ok.
- a1-zeitnahme · Leitstand › Ergebnisse › „In Ergebnisse übernehmen“ → „Alle 18 übertragbaren Ergebnisse
  übernehmen?“ → Ok (per Skript) · ok; danach steht weiter „18 Zeilen übertragbar“ (der Zähler sagt nicht, was schon
  übernommen ist – Notiz). Kopf zeigte einmal „Beeinträchtigt“ statt „Synchron“ (verdeckter Tab, kein Befund).
- a1-leitung · Mix2x › Durchführung › „Lauf beenden“ → Rückfrage → „Lauf beendet“ · ok.
- Sprecher-Board nach Neuladen: „Beendet (6)“, Zieleinlauf mit den drei Mix2x-Zeiten, Lauf im Detail mit Kategorien
  · ok. Szene nach dem Lauf leer (Ergebnis-Automatik 20 s vorbei, „Als Nächstes“ ohne Lauf); als a1-regie Ergebnis
  „An“ (per Skript) → Bühne „ERGEBNIS Mix2x Finale“ · ok, Startliste zurück auf „Auto“. Die Ergebnisgrafik reiht
  gesamt (Flensburg „3“), nicht nach Kategorie – Notiz zu R-35.
- **Wertung nach Kategorien:** öffentliche Seite (`gast.localhost`, Ergebnisse › Nach Wettkampf › Mix2x › Finale):
  „Junioren: 1. Flensburger Ruderclub 58.1“, „Masters: 1. Kieler Ruderverein 45.7, 2. Glücksburger
  Ruder-Gesellschaft 51.5“ · **richtig**. Banner „Böenwarnung …“ auch dort · ok.
- **R-37 (falsch):** Wettkampf › Reiter „Platzierungen“ (a1-leitung) zeigt im Mix2x Masters **beide** Boote auf Platz
  1; API `…/competitionExecution/places`: in **allen vier** Wettkämpfen haben alle Finalisten `place: 1` (M4x Kiel 1,
  Flensburg 1; M1x alle 1; W1x Finale alle 1, Vorlauf-Ausgeschiedene 5). Ursache: Die Runden haben die Option
  „Gleichgestellt (Platz = 1)“ – Vorgabe beim Anlegen einer Runde (`AddRoundButton.tsx`, `placesOption: 'EQUAL'`) und in
  der Ablauf-Vorlage „Nur Finale“. Die richtige Wahl heißt „Aufsteigend (Platz = Setzung)“, was nach Setzliste klingt,
  nicht nach Zieleinlauf. Folge: Gesamtplatzierung, Urkunden und Siegerehrungsbogen hängen an dieser Liste (siehe
  Schritt 6). Erwartet: ein Finale reiht nach dem Zieleinlauf, sofern niemand ausdrücklich gleichstellt; Text der
  Option verständlich.

### 5. Kasse (a1-kasse, `kasse.localhost`)

- Veranstaltung öffnet direkt Regattabüro › Kasse · ok. ⚙ Regattabüro zeigt Meldungen („Nur lesen – ändern darf die
  Meldestelle“) und Kasse · ok. Bankverbindung und Kontakt: Auswahl enthält nur „Vorgabe des Ausrichters (keine)“ –
  es gab beim Ausrichter weder Konto noch Kontakt.
- **R-38 (hinderlich):** Die Kasse kann keine Bankverbindung und keinen Kontakt anlegen (Verwaltung › Vorlagen &
  Stammdaten verlangt UPDATE EVENT, die Routen UPDATE TEMPLATE), der Kopf der Kasse sagt aber „Konten für
  Zahlungsempfänger und Absenderdaten können hier definiert werden“ und gleich danach „legen Sie im ⚙ Kasse fest“.
  Erwartet: Text, der sagt, wer sie wo anlegt (Leitung › Vorlagen & Stammdaten › Organisation), oder Anlegen im
  ⚙ Kasse. Dazu heißen die Vorgaben dort „Global zugewiesene Bankverbindung/Kontaktinformation“, gemeint ist der
  Ausrichter.
- Umweg in der richtigen Rolle: a1-leitung · Vorlagen & Stammdaten › Organisation › „Bankverbindung anlegen“
  (Kontoinhaber „Nachtregatta-Kasse (Test)“, IBAN = Beispielwert aus `BankAccountRequest.example`, Test-BIC) und
  „Kontaktinformation anlegen“ („Regattabüro Nachtregatta“, Hafenspitze 1, 24937 Flensburg) · ok; Globale
  Einstellungen › Kontaktinformation = „Regattabüro Nachtregatta“ (Vorgabe des Ausrichters; keine Rückmeldung nach dem
  Wählen, API bestätigt `inherited`).
- ⚙ Kasse danach: Kontakt „Vorgabe des Ausrichters (Regattabüro …)“ + „Geerbt vom Ausrichter: Regattabüro
  Nachtregatta, buero@…“ · **neue Anzeige ok** (steht doppelt: im Feld und darunter – Notiz). Bankverbindung für die
  Veranstaltung gewählt, Rechnungspräfix „NR26-“ → „Übernehmen“ · ok (API `invoicePrefix: NR26-`).
- **R-39 (falsch, behoben 30304d84):** In derselben Seitenfläche bot die Tabelle Teilnahmebedingungen der Kasse
  „Von der Veranstaltung entfernen“ an (Abschnitt ausdrücklich „Nur lesen“; die Route verlangt UPDATE REGISTRATION →
  403). Die eigenen Zeilenaktionen der Tabelle hängen jetzt an UPDATE REGISTRATION. `tsc` 0, `npm run lint` 0 Fehler
  (80 Warnungen), `npm test` 203 Dateien / 2619 Tests grün; in der App nachgeprüft: Kasse sieht keine Aktion mehr.
- „Rechnungen erstellen“ ist ein Menü („für Meldungen“ / „für Nachmeldungen“; Öffnen nur per Skript-Klick im
  verdeckten Pane), Rückfrage zum Zahlungsziel → „Rechnungen werden erstellt und per E-Mail verschickt …“ · ok. Danach
  ist „für Meldungen“ gesperrt · ok. Nach ~3 min vier Rechnungen: NR26-1 Kiel 125,00 €, NR26-2 Glücksburg 55,00 €,
  NR26-3 Flensburg 125,00 €, NR26-4 Flensburg (Nachmeldung) 25,00 € · Beträge stimmen mit den Meldungen. Beträge mit
  Komma in der Liste (**R-11 bestätigt** für die Oberfläche).
- NR26-1 ⋮ „Zahlungseingang feststellen“ → Häkchen in „Bezahlt“, Aktion wird „Zahlungseingang zurücknehmen“ · ok.
- Rechnungs-PDF (`GET /invoice/{id}`, als Kasse): Absender/Kontakt, Empfänger, Konto, Verwendungszweck, Zahlungsziel
  05.12.2026, Positionen je Wettkampf · ok. **R-40 (hinderlich):** Spaltenkopf „Item“ englisch; Einzelpreise mit
  Punkt („15.00“) und „55,00€“ ohne Leerzeichen (**R-11 besteht im PDF weiter**); keine Zeilensumme bei Anzahl 3 und
  keine Summenzeile; „zu Nachtregatta 21.11..“ (doppelter Punkt); „Aufschlüsselung der einzelnen Position“. Das nach
  der Fixierung abgemeldete M1x-Boot (Tammo Boysen) steht ohne Hinweis als Meldegebühr drin (fachlich vertretbar,
  aber unerklärt). Nachmeldung als eigene Rechnung mit 25,00 € Nachmeldegebühr · ok.
- Mails (`/api/dev/emails`): vier „Rechnung zur Meldung …“ in der Warteschlange, Versand scheitert (kein SMTP –
  Umgebung). Text „vielen Dank **fur** eure Meldung“ (fehlendes ü, `backend/…/email/templates/DE.json` Z. 59 und 80;
  Backend, nur belegt – Teil von R-40).
- Verein Kiel (`kiel.localhost`): Meine Meldung › Zeile anklicken → Meldungsseite mit Abschnitt „Rechnungen“: NR26-1,
  125,00 €, Häkchen bezahlt, Herunterladen · ok (`GET /invoice/{id}` als Verein 200; Liste `/invoice` 403, richtig).
  Notiz: dass die Rechnung hinter einem Klick auf die Meldungszeile liegt, sagt die Seite nicht.

### 6. Urkunden und Siegerehrung (a1-leitung)

- Siegerehrungsbogen (`POST /awardCeremony/pdf`) und Ergebnisliste (`GET /resultList/pdf`) per API gelesen: je
  Wettkampf ein Blatt, Mix2x getrennt „Wertung: Junioren“ / „Wertung: Masters“ · ok; Vereinskette „Kieler
  Ruderverein / Glücksburger Ruder-Gesellschaft“ mit Verein je Person und „Meldender Verein“ · ok; Strafen
  („Zeitstrafe +10 s (Bahnberührung …)“) · ok. **Aber:** jedes Boot „geteilter 1. Platz“ (R-37). **R-24 besteht
  weiter:** M1x nennt Sven Ingwersen, nicht den Ersatz Hauke Rathjen.
- Urkunden: `409 AWARD_CERTIFICATE_MISSING_TEMPLATE` – es gibt keine Urkundenvorlage. Anlegen braucht ein
  Hintergrund-PDF (Datei-Upload, im Pane nicht bedienbar): ein leeres A4-PDF erzeugt und als a1-leitung per API
  (`POST /gapDocumentTemplate`, Typ Siegerurkunde, Platzhalter Veranstaltung, Freitext, Platz, Wettkampf, Name,
  Verein, Ergebnis, Datum) angelegt; Zuordnung in der Oberfläche: Globale Einstellungen › Siegerurkunde ·
  ok. Der Platzhalter „Wertungskategorie“ wird beim Typ Siegerurkunde mit 400
  `DOCUMENT_TEMPLATE_PLACEHOLDER_TYPE_NOT_SUPPORTED` abgelehnt (`/gapDocumentTemplateType` erlaubt ihn nicht) – eine
  Junioren-Siegerurkunde kann ihre Wertung nicht nennen (**R-41, hinderlich**).
- Urkunden je Wettkampf (`GET …/competition/{id}/awardCertificates`, PDF gelesen und gerendert): Mix2x sechs
  Urkunden, M4x acht (Vereinskette als Vereinszeile auch beim Glücksburger) · ok in Namen/Vereinen/Zeiten; **jede
  Urkunde „1. Platz“** (R-37) und M1x-Urkunde für Sven Ingwersen statt Hauke Rathjen (R-24).
- R-37 lässt sich nachträglich nicht heilen: Rundenstruktur des Mix2x „Diese Runde wurde bereits gestartet und kann
  nicht mehr bearbeitet werden“ – die Option „Gesamtplatzierungen: Gleichgestellt (Platz = 1)“ steht fest.

### 7. Helfer-App und Helfer-Koordination

- a1-helfer (Job „Helper: check-in“) · `helfer.localhost/app/`, Sitzung `session.app`: Start direkt auf „Scannen“
  (Kamera im Pane gesperrt → „Kamera konnte nicht geöffnet werden“), Veranstaltung war „DM Coastal Rowing 2026“
  (letzte Wahl) → Einstellungen › „Veranstaltung wechseln“ › „Im Betrieb: Nachtregatta 21.11.“ · ok.
- **R-44 (hinderlich):** Ohne lesbaren QR-Code bietet die Helfer-App dem Check-in keinen Ausweg – nur Kamera und den
  Entwicklerknopf „Skip (development-mode)“; keine Suche nach Name/Startnummer, keine Codeeingabe. Gespielt über
  „Skip“ (liefert einen festen Test-Code) – im Betrieb gäbe es diesen Knopf nicht. Das Konto der Leitung sieht in
  der App „Schiedsrichter › Boote an- und abmelden“ (ohne QR), der Helfer-Job nicht.
- Band ausgeben (Helfer-Koordination; kein Testkonto dafür, gespielt als a1-leitung, die alle Helfer-App-Rechte
  hält): `leitung.localhost/app/` → Startseite „Was möchtest du tun?“ (Scannen, Schiedsrichter-Dashboard, Posten,
  Leitstand, Boote an- und abmelden) → Scannen › Skip → „Unbekanntes Band“ mit Personenliste (Ersatz Hauke Rathjen
  steht beim Männer-Einer, Sven Ingwersen nur noch beim M4x · ok) → Fiete Callsen → Rückfrage → „QR-Code erfolgreich
  dem Teilnehmer zugewiesen“ · ok. Als Helfer vorher: „Unbekanntes Band … Bänder zuweisen darf nur die
  Bandausgabe“ · ok (klar).
- Check-in/-out (a1-helfer): Scan → „Teilnehmer:in Fiete Callsen, Kieler Ruderverein, Teams M4x/Mix2x“ →
  „Einchecken“ → zurück auf Scannen ohne sichtbare Bestätigung (Notiz); erneuter Scan zeigt „Drin“ an beiden Booten,
  „Auschecken“ → „Teilnehmer erfolgreich ausgecheckt“ · ok. Das M4x-Boot heißt dort nur „Kieler Ruderverein“ (R-22).
- Aufgabe (a1-leitung in Rolle Helfer-Koordination, Veranstaltung › Helfer › Team & Schichten): „Aufgabe anlegen“
  „Steg nach dem Mixed-Finale räumen“, verantwortlich A1 Helfer Check-in → „Aufgabe angelegt“ · ok.
- Schicht: „Schicht anlegen“ verlangt eine Arbeitsart, es gab keine; „Verwalten“ führt nach Vorlagen & Stammdaten ›
  Organisation. **R-42 (hinderlich):** Der Job Helfer-Koordination hält dort kein Recht (Seite verlangt UPDATE EVENT,
  Arbeitsarten UPDATE TEMPLATE) – ohne vorhandene Arbeitsart kann die Helfer-Koordination keine einzige Schicht
  anlegen. Als a1-leitung Arbeitsart „Stegdienst“ angelegt, dann Schicht 03:30–05:00 Stegdienst, eingeteilt A1 Helfer
  → „Schicht aktualisiert“ (Dialog heißt beim Anlegen „Schicht bearbeiten“, Meldung „aktualisiert“ – Notiz) · ok.
- **R-43 (falsch):** Der eingeteilte Helfer sieht seine Aufgabe und Schicht nirgends: die Helfer-App hat keine Seite
  dafür, und die Übersicht der Verwaltung (`/dashboard`) zeigt die Widgets „Meine Aufgaben/Meine Schichten“ nur mit
  READ EVENT, das der Helfer-Job nicht hat (Seite bleibt leer bis auf „Übersicht“). Die API liefert sie ihm
  (`GET /user/{id}/task` 200 mit der Aufgabe).
- Korrektur zu Schritt 5: Vereine haben in der Veranstaltung zusätzlich den Bereich „Rechnungen“ (`?tab=invoices`,
  Seitenleiste); die Rechnung liegt also nicht nur hinter der Meldungszeile.

### 8. Materialvermietung

- **R-45 (blockiert für die Leitung, Umweg Admin):** Die Wettkampfleitung (UPDATE EVENT, aber kein Recht auf der
  Plattform-Ressource MATERIAL) sieht die App Materialvermietung nicht – weder auf der Startseite noch im App-Umschalter;
  `/event/<id>/material` leitet auf die Übersicht um, `?settings=material` öffnet nichts. Damit ist der Abschnitt
  „Anbieter der Veranstaltung“ (im App-Verzeichnis ausdrücklich an UPDATE EVENT gebunden) für sie unerreichbar. Ebenso
  im Wettkampf-Dialog „Bedarf › Materialart hinzufügen“: Auswahl „Keine Optionen“, `GET /materialType` → 403. Erwartet:
  Einladen und Bedarf pflegen kann, wer die Veranstaltung einrichtet (ADR-0117/0120).
- Umweg als Admin (`admin.localhost`): Startseite › Materialvermietung „Anfragen öffnen“ › ⚙ › „Anbieter der
  Veranstaltung“ › Anbieter „Bootshaus Nord“ (Konto material@test.de) › „Anbieter einladen“ → „Anbieter eingeladen“ ·
  ok (Auswahl und Knopf per Skript; die Seitenfläche schloss sich einmal beim Auswählen). Mix2x › Bearbeiten › Bedarf
  „C2x ×1“ → „Wettkampf aktualisiert“ (Gebühren danach unverändert, API geprüft).
- Anbieter (`material.localhost`): Veranstaltung öffnet direkt Materialvermietung › Anfragen · ok. ⚙ › „Angebot
  anlegen“: Materialart C2x (Arten C1x, C2x, C4x+, Skull-Paar, Gig-Vierer aus dem Seed), „35 € pro Renntag“, geplante
  Anzahl 2, Wechselzeit 30 → „Angebot angelegt“ · ok. Stücke gab es schon (Boot 3–5).
- Verein Kiel: Nach Meldeschluss bietet die App **keinen** Weg zur Anfrage – der Meldeassistent ist zu, die
  Meldungsliste im Wettkampf hat für den Verein keine Zeilenaktion, die Meldungsseite keinen Materialteil. Notiz:
  Das Backend nimmt die Anfrage trotzdem an (`PUT …/competitionRegistration/{id}/materialRequests` als Kiel → 204;
  vorher 409 `MATERIAL_TYPE_NOT_DEMANDED`, solange der Wettkampf keinen Bedarf hatte). Als Umweg so gestellt.
- Anbieter › Anfragen: „Kieler Ruderverein · Meldungsnr. 2 · 4 Mixed-Doppelzweier · C2x · angefragt“ › „Bestätigen“ →
  „Entscheidung gespeichert“, Auslastung „1 von 2 bestätigt“ · ok. Zuteilung: „1 ohne Stück“, Auswahl „Boot 3 #3“ →
  sofort „Zuteilung gespeichert“ (kein zweiter Klick nötig) mit Hinweisen „ohne Nummerngleichheit“, „Startnummer
  weicht in 1 Lauf ab“ · ok.
- Wo das Boot erscheint: API von Board, öffentlicher Live-Sicht, letzten Ergebnissen und Durchführung tragen
  `material {label "Boot 3", deviatesFromStartNumber true}` · ok. Das Board (Kachel „Letztes Ergebnis“) zeigt es nicht
  an (Notiz; ob gewollt, offen). Dafür zeigt die Kachel jetzt die Wertung nach Kategorien (Junioren 1st Flensburg;
  Masters 1st Kiel, 2nd Glücksburg) · ok.

### 9. Öffentliche Seiten als Gast (`gast.localhost`, ohne Anmeldung)

- Startseite: „Läuft gerade · Live · Nachtregatta 21.11.“ mit „Ergebnisse & Live“ und „Details“ · ok („Details“ führt
  für Gäste auf die Ergebnisseite – Notiz). Ergebnisse: „Zuletzt beendet“ (alle sechs Läufe), „Nach Wettkampf“,
  Hinweisbanner · ok. Live: „Siegerehrung am Steg 04:00“ · ok. Zeitplan: „02:58 Pause – Böen abwarten“, alle Läufe
  „Beendet“, „04:00 Siegerehrung am Steg“ · ok. Notiz: Das Hinweisbanner erscheint auf Ergebnisse und Live, nicht auf
  Zeitplan und „Mein Event“ ohne Band (der Hinweisdialog verspricht „Ergebnisseite, Mein Event, Boards“).
- „Mein Event“ ohne Band: Hinweis „Scanne den QR-Code auf deinem Teilnehmerband …“ · ok. Mit dem Band-Link
  (`/results/<qr>` von Fiete Callsen, 375 px): Name, Verein, „Meine Ergebnisse“ (Mix2x 1st 45.7, M4x 1st 15.0),
  „Leihmaterial C2x · Bootshaus Nord · bestätigt“ (ohne Stücknummer „Boot 3“ – Notiz), Banner · ok.
- 375 px (`resize_window` mobile): Startseite, Ergebnisse, Mein Event, M4x- und M1x-Ergebnis ohne waagrechtes
  Scrollen (`scrollWidth` 375) · ok; M4x mit Vereinskette „Kieler Ruderverein / Glücksburger Ruder-Gesellschaft“, auf
  dem Telefon ohne „gemeldet von“ · ok. M1x Platz 2 „Sven Ingwersen“ (R-24). Danach zurück auf desktop.
  Screenshots im verdeckten Pane unbrauchbar – das Layout ist nur über DOM-Maße belegt, nicht gesehen.

### Nachgeprüfte Korrekturen aus Etappe 1 (Stand Backend 02:52)

- **R-15 teilweise:** Meldungsliste M4x liefert für Keno Paulsen `clubName` „Glücksburger Ruder-Gesellschaft“
  (bestätigt), aber `clubId` ist weiter die des Kieler RV (`…0002`, DB: Keno gehört zu `…0003`) – Name und Kennung
  widersprechen sich.
- **R-20 bestätigt:** Meldeergebnis-PDF mit „Meldungsnr. n“, „Stand … · fixiert …“, Nachmeldung als
  „Nachmeldung / late entry“, Abmeldung „ABGEMELDET / WITHDRAWN“, Maren Clausen nach Ummeldung, Keno mit Glücksburg.
- **R-21 bestätigt:** Meldestelle sieht im M1x den Reiter „Durchführung“ mit „Ummeldungen 1“.
- **R-11 bestätigt** in der Oberfläche (Kasse, Meldungen „125,00 €“), **besteht weiter** im Rechnungs-PDF (R-40).
- R-22 teilweise: Durchführung zeigt „Meldungsnr. n“ statt „gemeldet von“; öffentliche Ergebnisseite (Desktop)
  schreibt weiter „gemeldet von …“, Sprecher-Board und Helfer-App nennen beim M4x nur Kiel (R-34).
- R-24 besteht weiter (Durchführung, Ergebnisse, Sprecher-Board, Siegerehrungsbogen, Urkunde); im Arbeitsbaum liegen
  dazu uncommittete Backend-Änderungen aus paralleler Arbeit (`SubstitutionLineupTest`), im laufenden Backend nicht
  wirksam.
- Nicht nachgeprüft: R-1, R-2 (Startseite zeigt in der Vorbereitung nichts mehr – R-33 betrifft den Renntag), R-4
  (Wettkampf-Ansicht zeigt „Wettkampftage 2026-11-21“ weiter ISO), R-5, R-7, R-10, R-16, R-18, R-19.

## Endstand der Regatta (21.11.2026, 03:37)

Alle sechs Läufe beendet mit Ergebnis (Mix2x-Finale 03:03: Kiel 45.7, Glücksburg 51.5, Flensburg 58.1; Wertung
Junioren/Masters), Programmpunkte „Pause – Böen abwarten“ (02:58) und „Siegerehrung am Steg“ (04:00), Hinweis für alle
grün „Alle Läufe gefahren – Siegerehrung um 04:00 am Steg“. Vier Rechnungen NR26-1…4 (NR26-1 bezahlt), Siegerurkunden-
Vorlage beim Ausrichter, Anbieter „Bootshaus Nord“ mit Angebot C2x, Kieler Mix2x-Boot hat „Boot 3“. Fiete Callsen hat
ein Band (ausgecheckt). Aufgabe und Schicht für A1 Helfer.

Adressen (Sitzung je Rolle wie im Auftrag; Geräte-Links ohne Anmeldung, Tokens in `regatta-konten.tsv`):
- Startseite: `http://leitung.localhost:5179/event/01f8a169-c04e-43c5-9afe-b3d437ec1725`
- Renntag: `…/event/01f8a169-c04e-43c5-9afe-b3d437ec1725?tab=schedule`
- Leitstand: `http://zeitnahme.localhost:5179/event/01f8a169-c04e-43c5-9afe-b3d437ec1725/timing/leitstand`
- Regie: `http://regie.localhost:5179/event/01f8a169-c04e-43c5-9afe-b3d437ec1725/streamPanel` (Ergebnis Mix2x „An“)
- Board „Steg-Anzeige“: `http://localhost:5179/board/01f8a169-c04e-43c5-9afe-b3d437ec1725/eb6c51f8-69c7-497e-b453-3b21cb861027#token=…`
  (`geraet:board-steg-anzeige`)
- Szene „Hauptkamera Steg“: `http://localhost:5179/event/01f8a169-c04e-43c5-9afe-b3d437ec1725/stream/f969da83-c74f-46c3-9085-739507d0cfb6#token=…`
  (`geraet:szene-hauptkamera-steg`)
- Sprecher: `http://sprecher.localhost:5179/speaker/event/01f8a169-c04e-43c5-9afe-b3d437ec1725`
- Öffentliche Ergebnisse: `http://localhost:5179/results/event/01f8a169-c04e-43c5-9afe-b3d437ec1725`
  (Mix2x direkt: `?competition=241b1a31-d333-4907-8202-b7d2e56a2b8c`; Mein Event Fiete: `/results/b294a2e0-039d-4ede-bd84-c61a47dd9c04`)
- Kasse: `http://kasse.localhost:5179/event/01f8a169-c04e-43c5-9afe-b3d437ec1725?tab=invoices`
- Materialvermietung (Anbieter): `http://material.localhost:5179/event/01f8a169-c04e-43c5-9afe-b3d437ec1725/material?tab=assignment`


---

# Korrekturen nach Etappe 1


Zweig `claude/apps-ausrichter-05a36e`, Commits `1130bb3a` … `d9fa1f6c`. Keine Migration. Jar mit allen Backend-Korrekturen:
`scratchpad/run/api-regatta-fix1.jar` (Stand `d69a42da`, volle Suite 2111 grün). 8139 läuft noch mit dem alten Jar.

| Befund | Ursache | Korrektur | Commit | Beleg |
|---|---|---|---|---|
| R-16 | Template-Personenliste nur Vereinsbestand; Boot trägt fremde Kennung → Speichern sucht sie in der Personenliste | Template enthält gemeldete Fremdpersonen mit `foreignClubName` (nur Antwort); Speichern hält bisher Gemeldete meldbar (auch ohne Personenliste, auch bei Schalter aus) | `1130bb3a` | nur Test (`EventRegistrationMixedClubResaveTest`, 4 Fälle, Frontend-Payload) |
| R-15 | View `participant_for_event.club_name` = meldender Verein; PDF `externalClubName ?: team.clubName` | `club_name` = Verein der Person (`club_id` bleibt meldender Verein für OWN/Mails); PDF `ClubComposition.clubWorn`/`printedLine` | `f83bfe85` | nur Test (`ClubOfAthleteTest`). Offen: `substitution_view.club_name` |
| R-21 | Reiter „Durchführung“ verlangte UPDATE EXECUTION; Server und rechte.md geben der Meldestelle Ummeldungen | Reiter auch mit CREATE SUBSTITUTION, dann ohne Renntag-Aktionen (`canExecute`) | `6a303de1`, `c1753e90` | Vitest; in der App gesehen (Meldestelle: Reiter, „Ummeldungen hinzufügen“, nur Startlisten) |
| R-20 | Nummer nie gedruckt; Download = Schnappschuss der Fixierung; `isLate == false`; Abmeldungen unbekannt | PDF bei jedem Abruf neu: Meldungsnr., Stand + Fixierzeitpunkt, Nachmeldungen markiert, „ABGEMELDET“, Rollenspalte breiter; abgelegte Fassung bleibt | `6ac362ff` | nur Test (`RegistrationResultDocumentTest`, PDF-Text) |
| R-18 | Oberfläche: „nach regulärer Meldung“ + Zustand des Wettkampfs; Server: Meldung der Veranstaltung ganz zu | `deregistrationOffered`: nur bei Veranstaltung CLOSED | `b04af021` | nur Vitest |
| R-19 | `CompetitionRegistrationError` ohne Fehlercode, Dialog ohne Handler | 6 neue ErrorCodes (Kotlin, yaml, tsp, Client), `registrationEditErrorKey` + Texte de/en/da | `b04af021` | Vitest + `CompetitionRegistrationErrorCodeTest` |
| B1 | READ EVENT ohne Kontext | eigenes Konto (`OwnAccess.isSelf`) nur Anmeldung; fremde wie bisher | `d69a42da` | nur Test (`OwnShiftsAndTasksTest`, HTTP) |
| R-1 | Dialog ohne Weiterleitung | nach Anlage `/event/$id/setup` | `eadac212` | nur tsc |
| R-2 | Startseite zeigte immer Renntag-Zustand | `raceOfficePhase` (Planung/Meldephase/Renntag), Zeile + Knopf je Abschnitt | `77850f61` | Vitest; Renntag-Zeile in der App gesehen |
| R-4 | Rohwert der API | `valueFormatter` `format.date` | `45f72ff7` | in der App gesehen |
| R-5 | halb englische Texte | Teilnehmertyp/Veranstaltung (de, en, da) | `7c645b58` | nur Text |
| R-10 | `r.name` statt `roleLabel` | `roleLabel` | `867b47b5` | nur tsc |
| R-7 | keine Rückfrage | Rückfrage bei vorhandenen Runden | `a545e904` | nur tsc |
| R-11 | `toFixed(2)` + „€“ je Stelle | `utils/money.ts` (`Intl.NumberFormat`), 10 Stellen, Texte ohne „€“ | `4e1e3070`, `bbe8cb06` | Vitest; Wettkampfseite in der App gesehen |
| R-12 | Zusammenfassung ohne Kategorie | `ratingCategoryId` + Chip | `978aab2d` | Vitest |
| Fixieren | keine Rückfrage beim ersten Fixieren | `confirmAction` | `83f9ca52` | nur tsc |
| N2 | keine Rechteprüfung | Knöpfe nur mit UPDATE COMPETITION | `a6f2103a` | nur tsc |


---

# Korrekturen nach den Etappen 2 und 3


Zweig `claude/apps-ausrichter-05a36e`, Commits `f76265ca` … `0623c2a1`. Keine Migration. Neues ADR-0121.

## Etappe 2

| Befund | Ursache | Korrektur | Commit | Beleg |
|---|---|---|---|---|
| R-23 | Abmeldung ohne Runde traf `cd.competition_setup_round = csm.…` nie; Live-Sicht und Zeitnahme filterten `out` nicht | `CompetitionDeregistrationRepo.appliesToRound` (Kotlin, 3 Views gleichlautend); `out` raus aus Live/Posten/Sequenzzielen | `f76265ca` | Test `DeregistrationBeforeRoundsTest` (vorher rot) |
| R-24 | Runden-Sicht und öffentliche Abfragen lasen die gemeldete Crew; `substitution_view.club_name` = meldender Verein | `actualLineup` (rein) in der Runden-Konvertierung und in EventInfoService (`MatchLineup`); `club_name` = Verein der Person | `b79fef42` | Test `SubstitutionLineupTest` (vorher rot) |
| R-22 | `actualClubName` nur Gastverein-Freitext, Rückfall meldender Verein; 5× „gemeldet von“ | `actualClubName` = Vereinskette; Zeile „Meldungsnr. n | Name“ | `313dcc6c` | Test (getProgress) + Vitest |
| R-26 | Sequenz-Routen verlangten Sitzung; keine ADR-Begründung, ADR-0088 „Schreiben postengebunden“ | Token des eigenen START-Postens darf Sequenz anlegen/steuern; Hinweis weg, Schaltername korrigiert; ADR-0121 | `46891bb0` | Test `TimingSequenceDeviceTokenAuthTest` |
| R-32 (Teil) | Leitstand-Zeile trug vom Lauf nur den Platz | `OfficialTimeDto.teamResult` (gleiche Lesart wie Übernahme), „Am Lauf: …“ bei Abweichung | `620b6a02` | Test + Vitest |
| R-25 | Texte zeigten auf falsche Orte; Enum roh | Texte, Startart übersetzt | `49d83a7c` | Vitest |
| R-27 | `/timing/teams` meldender Verein, Crew ohne Ummeldung; Labels bevorzugten Meldungsnamen; Anmelde-Hinweis überall | `MatchLineup` in TimingService, Vereinskette; `boatName/teamLabel`; kein Hinweis unter Vollbild-Arbeitsplätzen | `881cade0` | Test + Vitest |
| R-30 | Wort „im Ziel“ auch am Zwischenzeit-Posten | „n/m durch“ | `37d325c0` | nur tsc |
| R-28 | Tracking-Dialog lud Dashboard nicht neu; „Boot 3“ = Meldungsname | Dashboard-Reload; Zähler „#n“ entfällt im Titel | `df770b9e`, `77189d11` (JSON-Komma repariert) | nur tsc |
| R-31 | Zeile zeigte nur verdichtete Schwere | `requirementSeverity` im DTO, eigenes Zeichen + Tooltip; Start nicht gesperrt | `78286a25` | Vitest + LiveDashboard*Test |

Offen aus Etappe 2 (nicht geschafft): Ton-Satz-Dialog schließt ohne Rückfrage; „Speichern“ der Posten-Meter bei leerer
Liste; Strafen in der Tabelle der Durchführung; Reiter der öffentlichen Ergebnisseite in der Adresse; Meldungsnummer im
Titel des Boot-Dialogs (Feld fehlt im DTO); „Intervall n s“ als deutscher Servertext. Nicht angefasst: R-29,
Ergebnis-Freigabe (R-32), Startsperre bei offener Bedingung.

## Etappe 3

| Befund | Ursache | Korrektur | Commit | Beleg |
|---|---|---|---|---|
| R-37 | Zwei Sichten reihen verschieden: Anzeigen nach Lauf-Platz (`groupAndRank`), Wettkampf-Platzierung nach Platz-Option; Vorgabe EQUAL = alle Platz 1 im Finale | Vorgabe/Rückfälle ASCENDING, Texte nennen die Folge | `c18297d0` | nur tsc. Heilung Nachtregatta: Skript `umbau/nachtregatta-plaetze.sql` (Option der 4 Finale auf ASCENDING) – **nicht ausgeführt**, Ausführung vom Werkzeug-Schutz abgelehnt |
| R-45 | ⚙-Abschnitt nur für Bediener eines Material-Bereichs; `/materialType` nur READ MATERIAL | Anbieter einladen auf „Veranstaltung einrichten“; Arten mit UPDATE COMPETITION + `?event=` | `698e8f23` | Matrix-/Material-Tests grün |
| R-43 | Widgets nur mit READ EVENT | für jedes Konto | `94962f1e` | nur tsc |
| R-34 | Sprecher bevorzugte `clubName` | `speakerClubLine` | `6f373646` | Vitest |
| R-4 | `eventDayName` roh | `t('format.date')` | `9b5ac4aa` | nur tsc |
| R-22 (Desktop) | nach `313dcc6c` keine „gemeldet von“-Stelle mehr gefunden | – | – | nicht in der App nachgesehen |
| R-33 | beendeter Lauf mit DNS galt als offen | `finishedAt` im DTO | `4dfc7a8e` | Vitest |
| R-40 (billig) | Tippfehler, „Item“, `toString`, Doppelpunkt | korrigiert, Gesamtzeile | `da1240ea` | Invoice/Email-Tests; PDF nicht angesehen |

Nicht angefasst: R-35, R-36, R-38, R-41, R-42, R-44; `clubId` der fremden Person bleibt meldender Verein.


---

# Anhang: Richtigstellung der Plätze der Nachtregatta (R-37, nicht ausgeführt)

```sql
-- Heilung Befund R-37 der Nachtregatta (Veranstaltung 01f8a169-c04e-43c5-9afe-b3d437ec1725):
-- Die Final-Runden aller vier Wettkämpfe stehen auf „Gleichgestellt“ (EQUAL); in einer Runde ohne
-- Folgerunde heißt das Platz 1 für alle. Die Plätze werden zur Laufzeit aus der Option abgeleitet
-- (CompetitionExecutionService.computeCompetitionPlaces) – geheilt wird deshalb die Option:
-- ASCENDING = Platz im Lauf (je ein Setup-Lauf je Finale, vorher geprüft).
-- Nur letzte Runden dieser Veranstaltung; der W1x-Vorlauf (mit Folgerunde) bleibt unverändert.
--
-- Ausführen (NICHT ausgeführt – die Ausführung wurde vom Werkzeug-Schutz abgelehnt):
--   docker exec -i backend-db-1 psql -U developer -d r2r_apps_ausrichter --single-transaction \
--     -v ON_ERROR_STOP=1 < nachtregatta-plaetze.sql
-- Prüfen vorher/nachher: nachtregatta-plaetze-pruefung.sql (erwartet nachher: vier Finale ASCENDING,
-- W1x Vorlauf EQUAL).
set search_path to ready2race;
update competition_setup_round csr
set places_option = 'ASCENDING'
from competition_properties cp
join competition c on c.id = cp.competition
where csr.competition_setup = cp.id
  and c.event = '01f8a169-c04e-43c5-9afe-b3d437ec1725'
  and csr.next_round is null
  and csr.places_option = 'EQUAL';
```

Prüfabfrage:

```sql
set search_path to ready2race;
select cp.identifier, cp.short_name, csr.name as runde, csr.next_round is null as letzte_runde, csr.places_option,
       (select count(*) from competition_setup_match sm where sm.competition_setup_round = csr.id) as setup_laeufe
from competition c
join competition_properties cp on cp.competition = c.id
join competition_setup_round csr on csr.competition_setup = cp.id
where c.event = '01f8a169-c04e-43c5-9afe-b3d437ec1725'
order by cp.identifier, csr.name;
```


---

# Review der Korrekturrunden (21.11.2026, 06:35–06:55)


Gegenstand: Commits `d1bbc44c` … `0623c2a1` auf `claude/apps-ausrichter-05a36e`. Schwerpunkte 1–5 gelesen,
6 und 7 nur kurz. Keine Migration.

## Befunde

| Schwere | Befund | Commit (Ursache) | Korrektur |
|---|---|---|---|
| mittel (Datenleck) | `GET /user/{id}/workshift` und `/task` für **fremde** Konten mit `?event=X`: READ EVENT der Veranstaltung genügte, die Liste umfasst aber Einsätze aller Veranstaltungen. In der App belegt: Konto nur an der DM-Veranstaltung liest mit `?event=<DM>` die Schichten/Aufgaben des Helfers (200), ohne `?event=` 403. Vorbestehend, aber von B1 nicht geschlossen und vom Test nicht gefragt. | `d69a42da` | `e9dcff87`: fremde Konten nur mit READ EVENT außerhalb eines Veranstaltungskontexts; RouteRights-Merkmal `notAtEvent`, Matrixtest erwartet 403 |
| – (Lücke im Beleg) | R-26: Test deckte weder fremde Veranstaltung noch Widerruf noch ANZEIGE-Token noch Überspringen/Zurücksetzen ab | `46891bb0` | `d66536a5`: Fälle ergänzt, alle grün – Bindung trägt (validate: Hash, lebend, Veranstaltung, Posten; Sequenz über `getSequenceOfEvent`, Eintrag über seine Sequenz) |
| gering (Altdaten) | Start-Posten der Nachtregatta zeigt die Startmarke des vor der Rundenanlage abgemeldeten Boots jetzt als „Ohne Partie · 256a8563“ (Team ist als `out` aus den Zeitnahme-Teams gefiltert) | `f76265ca` | nicht behoben (Daten; Entscheidung: Marke zurücknehmen) – RD-29 |
| Hinweis | Abgemeldetes Boot (ohne Runde) erscheint in Durchführung und öffentlichem Ergebnis gar nicht, nur im Reiter Meldungen als „Abgemeldet (Grund)“ und im Meldeergebnis-PDF. `out`-Zeilen waren dort schon vorher ausgeblendet. | – | keine; ob „abgemeldet“ in Durchführung/Ergebnis stehen soll, ist eine Produktentscheidung |
| Hinweis | R-26 vor der Token-Prüfung: unbekannte Sequenz → 404/400, bekannte → 401 (Existenzorakel für Kennungen, nur mit erratener UUID) | `46891bb0` | keine |

Geprüft ohne Befund: R-26 Sitzung schlägt Token (mit Sitzung gilt nur das Recht); ANZEIGE/Board/Stream-Tokens
scheitern an `record.station == stationId`; Sequenzen nur an START-Posten (`createSequence`); Teams im Rumpf an die
Veranstaltung gebunden; `retractTimeMark`/Neuberechnung tragen `userId = null` schon für Token-Marken; RouteRights
unverändert richtig (Sitzungsweg). R-45: `/materialType` mit UPDATE COMPETITION nur im eigenen Kontext (a1-leitung
200, Helfer/Meldestelle 403, nur-DM-Konto nur mit `?event=<DM>`), alter ⚙-Abschnitt samt Import entfernt, i18n auf
der Einrichten-Seite weiterverwendet. R-23: `null`-Runde entsteht nur, solange es keine Läufe gibt
(`getCurrentAndNextRound`), Löschen danach gesperrt (`IsLocked`); alle Kotlin-Stellen rufen `appliesToRound`, die drei
Views schreiben dieselbe Bedingung; `MatchByeRepo` joint ohne Runde (wie vorher). R-24: Ummeldungen sind je Runde
(`getViewByRound`, Folgerunden erben über `inherited_from`), frühere Läufe zeigen also nicht die spätere Ersatzperson.
R-16: wieder meldbar ist nur, wer schon in **dieser** Vereinsmeldung steht (aus der DB gelesen) – keine Einschleusung.
R-40: Gesamtzeile = `totalAmount` des Rechnungsbetrags, Formatierer lokal.

## In der App gesehen (8139, altes Jar)

Bestätigt: M1x Hauke Rathjen statt Sven Ingwersen (Durchführung, öffentlich, Start-Posten); M4x Vereinskette
(Durchführung als Meldestelle, öffentlich `clubsShort`, Start-Posten); Start-Link mit „Startsequenz starten“, keine
Fehlermeldung, keine 4xx/5xx; a1-leitung „Veranstaltung einrichten“ mit „Anbieter einladen“ (200); Helfer-Übersicht mit
eigener Aufgabe (Schichten 0: einzige Schicht liegt vor `timeFrom = jetzt`). Nicht angesehen: Sprecher-Board.

## Nicht geprüft

Schwerpunkt 6 (R-15: Leser von `participant_for_event.club_name` gegen `club_id`) nur bis R-16; Schwerpunkt 7 nur R-37
(Frontend-Vorgabe; Backend-Vorgaben in Import/Vorlagen nicht) und R-40; R-18/19-Fehlercodes nicht gegengelesen;
R-24 Sonderfälle (mehrere Ummeldungen, Rücktausch, Reihenfolge) nur über den Code, kein Test ergänzt;
`getScansByCompetition` liest die gemeldete Crew (Ersatzperson-Scans zählen dort ggf. nicht) – nicht verfolgt.


---

# Entscheidungen des Besitzers vom 21.11.2026 und ihre Umsetzung

Auf fünf Fragen aus dem Durchlauf: Abmelden in der Nachmeldephase – ja. Startsperre bei offener Startberechtigung –
nein. Schritt „Ergebnisse freigeben“ – optional (ADR-0122). Abgemeldetes Boot – bekommt keine Platzzahl, taucht
aber mit auf. Verwaiste Startmarke – kann weg, wenn sie keinen Nutzen hat.


Zweig `claude/apps-ausrichter-05a36e`, ab `acd0e1d1`. Migration `V202611210752__ergebnis_freigabe.sql` (nur E).
Jar: `scratchpad/run/api-entscheidungen.jar` (nicht auf 8139 gestartet).

## A. Abgemeldetes Boot steht mit, ohne Platzzahl (`f1fc83f0`)

- Eine Regel: `CompetitionDeregistrationRepo.appliesToRow` (Abmeldung in ihrer Runde, ohne Runde, oder `out`-Zeile
  einer abgemeldeten Meldung = „ab dieser Runde“), View `competition_match_team_with_registration` gleichlautend.
  Gelistet: `listedInMatch` (SQL + Eigenschaft am Lauf-Team) = fahrend oder abgemeldet.
- `when`/Filter über `out` aufgelistet (44 Stellen): Listen (Durchführung `getProgress`, `getTeamsForMatchResult`,
  `getTeamsForUpcomingMatch`, `getTeamForRunningMatch`) auf `listedInMatch`; Starter-Abfragen (Posten
  `TimingTeamRepo`/`TimingMatchRepo`, Dashboard, Zeitplan, Mein Event, Folgerunden-/Freilos-/Platzrechnung) unverändert.
- Platzierung: DTO `place` null für Abgemeldete (Vertrag nullable), Anzeige „Abgemeldet“, CSV „abgemeldet“, Reihung
  ans Ende (`TeamPlacement.ordering`); Ergebnisliste-PDF „abgemeldet“ unter dem Strich.
- Öffentlich ohne Grund (EventInfoService anstehend/laufend/Ergebnis, Mein Event).
- Startnummern bearbeiten: Server übergeht `out`-Zeilen der Anfrage (Oberfläche schickt die gelistete Zeile mit).
- **Abweichung:** Siegerehrungsbogen unverändert (nur gewertete Ränge; eine „abgemeldet“-Zeile läse sich als Ehrung).
- Nicht: Boards/Stream sortieren selbst nach Startnummer (Reihenfolge dort aus der Abfrage, die Abgemeldete ans Ende
  stellt; eigene Sortierungen der Grafiken nicht geprüft). Startlisten-Export (`startlist_team`) unverändert.
- Beleg: Test `DeregisteredBoatListedTest` (vorher rot), Vitest `compareStartNumberDeregisteredLast`.

## B. Abmelden in der Nachmeldephase (`f41deb29`)

- Regel `CompetitionDeregistrationLogic.stillChangeable` (= Frontend `deregistrationOffered`): REGULAR → löschen;
  LATE → reguläre Meldung abmelden, Nachmeldung löschen; CLOSED → abmelden. Gleiche Grenze wie `writable` im Frontend.
- Gebühren: Abmeldung ändert keine (Rechnungen lesen keine Abmeldungen), Boot bleibt „abgemeldet“; Löschen nimmt die
  Gebühr mit. Keine Meldung verschwindet → `releaseRequestsOfRemovedRegistrations` nicht berührt.
- Rechte: UPDATE REGISTRATION jeden Scopes, OWN nur eigener Verein (`OwnAccess.requireClub`), auch Rücknahme.
  RouteRights „nach“ = UpdateRegistrationOwn. Fehlertext STILL_OPEN neu (de/en/da).
- Verworfen: Nachmeldung in der Nachmeldephase abmelden (Neu-Speichern löscht Meldungen, Abmeldung hängt ohne Kaskade
  per FK → 500er).
- Beleg: Test `CompetitionDeregistrationPhaseTest`, Vitest.

## C. Verwaiste Startmarke (`88104b2d`)

- Kein Nutzen: `out`-Zeilen gehen in keine Zeit ein, sind kein Zuordnungsziel, werden nie wieder Starter
  (Rücknahme gesperrt). `TimingService.getState` führt Marken an `out`-Zeilen nicht mehr; nichts gelöscht.
- Beleg: Test `OrphanStartMarkTest` (vorher rot).

## D. Startsperre: nein

- Kein Code. Texte de geprüft (`rowCheck.requirement` „Teilnahmebedingung offen – Details im Boot-Dialog“,
  Schweregrade „Warnung/Kritisch“ ohne Sperr-Aussage); keine Stelle behauptet eine Sperre. en/da nur stichprobenartig.

## E. Ergebnis-Freigabe optional (`c3f66bb5`, ADR-0122)

- Siehe ADR-0122 (Wirkung je Sicht, verworfene Alternativen). Kern: Schalter, Freigabe/Rücknahme (UPDATE RESULT),
  `ResultRelease` als eine Ableitung für Ergebnisseite/Boards/Stream, Vermerk und Aktion in der Durchführung,
  Korrektur nimmt Freigabe zurück, Folgerunden warten nicht.
- **Offen:** Anzeige „beendet, Ergebnis folgt“ (Lauf fehlt bis zur Freigabe einfach), Mein Event, Ergebnis-PDF für
  Vereine, Sprecher, RaceClocker-Abruf.
- Beleg: Test `ResultReleaseTest`, Vitest `resultRelease`, `matchCardActions`, `eventSettingsSections`.

## Doku `5c02b75f`, Prüfungen, Dienste

- Backend `clean package`: „Tests run: 2126, Failures: 0, Errors: 0, Skipped: 0“, BUILD SUCCESS. Erster Lauf hatte
  1 Error (`AssignmentScopeMigrationTest`: afterMigrate liest die neuen Spalten auf B2-Stand) – Test zieht die
  Spalten-Migration vor (in `c3f66bb5`). Keine `*HttpIT` berührt.
- Frontend: tsc ohne Ausgabe, lint „0 errors, 80 warnings“, vitest „207 passed / 2635 passed“, build „✓ built“,
  `npm run generate` ohne Fremd-Diff, drei translations.json gültig.
- Jar `run/api-entscheidungen.jar` (nicht gestartet). 8141 läuft mit Kopie `run/api-entscheidungen-8141.jar` auf
  `r2r_apps_b2`, Migration V202611210752 angewandt, `GET /api/event` mit Inhalt. 8139 unberührt.
- In der App gesehen (5179 + altes 8139-Jar, leitung): Nachtregatta M1x › Platzierungen zeigt das abgemeldete Boot
  (Tammo Boysen) am Ende mit „Abgemeldet“ statt Platzzahl; Renntag lädt ohne Fehler. Nicht gesehen: alles, was das
  neue Backend braucht (Durchführung mit abgemeldetem Boot, Freigabe, Abmelden in der Nachmeldephase).

## F (B3c) nicht begonnen

Liegt vollständig offen: `PUT /event/{id}`, `UpdateEventRequest`, `alignMaterialNumbers` (Backend, yaml, tsp),
Sperrklinken `event.kt` 2 / `material.kt` 3, RouteRights/Matrix. Fundstellen: 10 Testklassen nutzen
`UpdateEventRequest`/`alignMaterialNumbers` (u. a. FinalizeAlignmentTest, MaterialChangeMarkerTest,
EventSettingsSectionsTest, UpdateEventBumpsMarkerTest, StartNumbersFromTeamNumbersTest); **Frontend
`FinalizeRegistrations.tsx` sendet `alignMaterialNumbers` noch** – vor dem Entfernen dort umstellen.


---

# Review der Umsetzung der Entscheidungen (21.11.2026)


Zweig `claude/apps-ausrichter-05a36e`, geprüft `f1fc83f0`, `f41deb29`, `88104b2d`, `c3f66bb5`, `5c02b75f`.
Neue Commits: `2f564f9a` (Backend+Vertrag), `56f12dcc` (Frontend+i18n), `583a67f5` (ADR-0122 Konsequenzen,
Testkatalog RD-41–47). Keine Migration. Jar: `scratchpad/run/api-entscheidungen-review.jar`.

## Befunde (nach Schwere)

1. **Hoch – öffentliche Platzierungen umgingen die Freigabe.** `GET …/competition/{id}/competitionExecution/places`
   (anonym, Vereinskonto) rechnete Plätze aus nicht freigegebenen Läufen. Jetzt ohne READ RESULT GLOBAL leer, solange
   ein Lauf des Wettkampfs ein nicht freigegebenes Ergebnis trägt (`ResultRelease.competitionHasUnreleasedResults`).
2. **Hoch – Ergebnis-PDF** (`/results/event/{id}`, anonym und Vereinskonto, das nur READ EVENT OWN hat): dito; der
   Wettkampf fehlt. WebDAV-Ablage bekommt weiter alles.
3. **Mittel – RaceClocker-Abruf** nahm eine Freigabe bei neuer/entfernter Zeit nicht zurück. Fix vergleicht den
   Ergebnisstand vor/nach dem Abruf (der Takt schreibt Unverändertes neu; eine pauschale Rücknahme hätte jede
   Freigabe im nächsten Takt kassiert).
4. **Mittel – Leitstand „Zeiten übernehmen“** (`pushMatch`) nahm sie nicht zurück. Behoben.
5. **Mittel – Schalter nachträglich einschalten** ließ alle bereits veröffentlichten Ergebnisse verschwinden. Neue
   Regel: beim Einschalten gelten schon beendete Läufe als freigegeben (Text des Schalters sagt es). Ausschalten:
   alles sichtbar, keine Schreibarbeit.
6. **Mittel – Mein Event** folgte der Freigabe nicht. Jetzt dieselbe SQL-Ableitung, „Ergebnis folgt“.
7. Gebaut (Teil 2): „Beendet – Ergebnis folgt“ in der öffentlichen Liste (`resultPending`, Teams ohne Platz, Zeit,
   Strafe, Ausscheidung, Zwischenzeiten), Wettkampfauswahl führt den Wettkampf; Sprecher sieht alles über
   `includeUnreleased=true` + READ RESULT GLOBAL; wer angemeldet die öffentliche Seite ansieht, sieht die
   Öffentlichkeitssicht.
8. **Niedrig/offen – laufender, vollständig gewerteter Lauf** zeigt öffentlich weiter seinen Zwischenstand (Live-
   Tab, „laufende Läufe“, Boards). Die Freigabe betrifft das Ergebnis eines beendeten Laufs; nicht geändert, im ADR
   benannt.

Ohne Befund: Rechte der Release-Routen (UPDATE RESULT GLOBAL, Kontext aus Pfad, Lauf über
`requireInEvent`+Wettkampf geprüft, RouteRights-Zeile), Migration (not null default false, nullable Stempel, FK
on delete set null, keine View), Rücknahme bei Hand/Datei/eigener Zeitnahme/Beenden zurücknehmen/Zurücksetzen;
Klärung schreibt kein Ergebnis. Websocket-Info-Kanal trägt nur Marker. Boards/Stream lesen `getMatchResults`
(nur freigegeben).

A: Durchführung, öffentliche Ergebnisseite und Platzierungen in der App/API korrekt (am Ende, „–“, öffentlich ohne
Grund). Urkunden/Siegerehrung schließen Abgemeldete aus; Wertungskategorie-Reihung setzt sie auf null. Kein Befund.
B: `stillChangeable` und `deregistrationOffered` deckungsgleich (beide am Zustand der Veranstaltung); OWN über
`OwnAccess.requireClub` am meldenden Verein, auch bei der Rücknahme; der Verein einer Person in einem fremden Boot
darf nicht abmelden (gewollt). Kein Befund.
C: Nur `out`-Zeilen (abgemeldet/Platzhalter) werden ausgeblendet; DNS/ausgeschieden sind `failed`, deren Marken
bleiben. Eine `out`-Zeile ist kein Zuordnungsziel, die Marke war also nicht mehr umzuhängen. Kein Befund.

Teil 3: (a) `participant_for_event` – Leser: CompetitionRegistrationRepo (DTO clubId+clubName, Frontend nutzt clubId
nicht), ParticipantForEventRepo (OWN-Filter über CLUB_ID = meldender Verein, richtig; Suche/Sortierung über den
angezeigten Personenverein), ClubShortNameRepo (eigener CLUB-Join). Kein Befund. (b) `placesOption` ist im Request
Pflicht, das Backend setzt nichts vor; neue Runde im Frontend ASCENDING; Vorlagen/Import übernehmen den gespeicherten
Wert. Kein Handlungsbedarf. (c) alle sechs `COMPETITION_REGISTRATION_*`-Codes in Kotlin, yaml, common.tsp,
types.gen.ts und Frontend vorhanden.

Teil 4 (B3c): nicht begonnen (Umfang: ~10 Testklassen umstellen; Restbudget).

## Prüfausgaben

- Backend `clean package`: „Tests run: 2132, Failures: 0, Errors: 0, Skipped: 0“, „BUILD SUCCESS“.
- Frontend: tsc ohne Ausgabe; lint „✖ 80 problems (0 errors, 80 warnings)“; vitest „Test Files 207 passed (207)“,
  „Tests 2635 passed (2635)“; build „✓ built in 8.71s“; `npm run generate` ohne Diff; drei translations.json gültig.

## In der App / API gesehen

- 5179/8139 (nur gelesen): öffentliche Ergebnisseite Nachtregatta M1x Finale – abgemeldetes Boot am Ende „–“,
  „Abgemeldet“, ohne Grund; Durchführung (Leitung) letzte Zeile „Abgemeldet (Krankheit, …)“; Leitstand › Zeiten ohne
  „Ohne Partie“; ⚙ Regattabüro mit Schalter „Ergebnisse freigeben“ (aus).
- 8141 neu gestartet mit `run/api-entscheidungen-review-8141.jar` (r2r_apps_b2, Health 204, `/api/event` mit
  Inhalt). Freigabe per API an der Seed-Veranstaltung 71ed (keine Wegwerf-Veranstaltung – deren Aufbau per API war
  zu teuer; Zustand danach zurückgesetzt: Schalter aus, 0 Stempel). Gesehen: Einschalten lässt Bestand öffentlich;
  nach Rücknahme anonym `resultPending=true` ohne Werte, Admin ohne Flag ebenso, Sprecher mit Flag voll, anonym mit
  Flag pending; PDF anonym 1321 vs. Admin 2086 Bytes; nach Freigabe wieder voll; nach Ausschalten voll.

## Nicht geprüft

Karte „Ergebnis folgt“ und Mein Event in der Oberfläche (5179 hängt an 8139 mit altem Stand); Inhalt des PDFs;
Platzierungen mit Freigabe in einer echten Endrunde (71ed hat keine); RaceClocker/Leitstand-Rücknahme nur per Test;
Posten-Ansicht (Start-Posten) nicht geöffnet; Board/Stream mit Schalter nicht angesehen.

## Restposten vom 22.11.

Behandelt auf `claude/apps-ausrichter-05a36e` (Handtests RD-48 bis RD-65 im Testkatalog):
R-44 Code von Hand eingeben (`24459436`); R-43 „Meine Einsätze“ in der Helfer-App (`0b64b2f2`); R-38/R-42 Kataloge des
Ausrichters sagen, wer sie pflegt, Rechte unverändert (`76f2a489`); R-36 Rückstand im Format der Zeiten (`65851fa6`);
R-35 Wertungskategorie in der Startliste, Backend (`44d0239c`); R-6 Bedingungstabelle passt in die Seitenfläche
(`9e58627b`). Notizen: Ton-Satz-Dialog (`ed3d5364`), Posten-Meter ohne Eintrag (`5262fb92`), Strafen in der
Durchführung (`7c654775`), Reiter der öffentlichen Ergebnisse in der Adresse (`3ef43643`). Dazu C1-Reste (Spuren
abgeschalteter Apps `65bfbd64`, offener Arbeitsplatz merkt das Abschalten `9ca4cb5f`) und Team-Einladungen im Kontext
(`72e2a28b`, `61e30dff`). Weiter offen: R-8, R-9, R-13, R-14, R-29, R-41; Meldungsnummer im Boot-Dialog, „Intervall n s“.


# Kurzregatta auf dem Endstand (22.11.2026)

Eine kleine Regatta (ein Wettkampf, drei Vereine, vier Boote) von der Anlage bis zur Freigabe, 10:45–11:07, gegen
Backend 8139 und Vorschau 5179 (Stand `df09d1a2` plus die beiden Korrekturen unten). Jede Handlung in der Rolle, die sie
im Betrieb ausführt, je Rolle eigene Origin `http://<rolle>.localhost:5179`, Sitzung per `localStorage`. Der Pane war
sichtbar (`document.visibilityState` = `visible`). Befunde K-1 bis K-7.

### 1. Anlage (a1-leitung, `leitung.localhost`)

- Veranstaltungen › „Veranstaltung anlegen“: Name „Kurzregatta 22.11.“, Apps Schiedsrichter, Zeitnahme, Anzeigen
  angehakt (Beschriftung angeklickt), Speichern → Sprung auf „Veranstaltung einrichten“ · gesehen.
- „Veröffentlicht“ eingeschaltet · gesehen. Abschnitt Apps: Regattabüro „an“ (fest), Schiedsrichter/Zeitnahme/Anzeigen
  an, Sprecher/Livestream/Helfer/Materialvermietung aus · gesehen.
- ⚙ Regattabüro › Planung › „Tag anlegen“ 22.11.2026 „Renntag“ · gesehen. Notiz: Ziffern ins Datumsfeld getippt kamen
  nicht an, der Klick öffnet den Kalender; Tag dort gewählt.
- ⚙ Regattabüro › Meldungen: Meldung ab 08:00, Meldeschluss 11:02, Nachmeldung bis 11:40, je „Übernehmen“ · gesehen
  (per API gegengelesen).
- Startseite zeigt Regattabüro, Schiedsrichter, Zeitnahme, Anzeigen; App-Umschalter dieselben vier plus „Startseite der
  Veranstaltung“ · gesehen. Tiefer Link `…/streamPanel`: „Livestream ist für diese Veranstaltung nicht aktiviert …
  Apps einrichten“ · gesehen.

### 2. Team (a1-leitung, „Veranstaltung einrichten › Team“; a1-beobachter)

- „Vorhandenes Konto“ → A1 Beobachter, Rolle Zeitnahme, „Zuweisen“ → Zeile „A1 Beobachter · Zeitnahme · 22.11.2026“ ·
  gesehen. Angebotene Rollen: A1-Test: Beobachter, Anzeigen, Meldestelle, Schiedsrichter, Wettkampfleitung, Zeitnahme
  (Rollen abgeschalteter Apps fehlen). Offen, nicht geprüft: warum „Kasse“ nicht angeboten wird.
- „Per E-Mail einladen“ `kurzregatta@test.invalid`, Kira Kurz, Meldestelle → **K-1**, behoben; danach „Ausstehende
  Einladungen: Kira Kurz · Meldestelle · Läuft ab am 29.11.2026“ · gesehen. „Einladung erneut verschicken“ → Rückfrage
  („… neuer Link mit sieben Tagen Frist …“) → `PUT …/resend` 204 · gesehen. „Einladung zurückziehen“ → Rückfrage →
  `DELETE` 204, Liste leer · gesehen. Dev-Postfach: zwei Mails an die Adresse (10:53:02 Einladung, 10:53:18 erneut),
  Status „error“ (kein SMTP in dieser Umgebung).
- **K-1 (blockiert, behoben `b2e90a19`):** `POST /event/{id}/staff/invitation` → 400 „Failed to convert request body to
  class InviteRequest“. Der Rumpf trug neben `roles` das Formularfeld `roleId`; der Server lehnt unbekannte Felder ab.
  Erwartet: Einladung kommt an. Gilt ebenso für das Team des Ausrichters (gleiche Stelle in `TeamPanel`). Nach der
  Korrektur in der App nachgeprüft (204, Zeile in der Liste).
- a1-beobachter (`beobachter.localhost`): Kurzregatta öffnet direkt Zeitnahme › Posten · gesehen. DM öffnet den Renntag
  ohne einen einzigen Knopf in `main` (nur lesend) · gesehen. Verwaltung: Seitenleiste nur Übersicht und
  Veranstaltungen, kein „anlegen“ · gesehen.

### 3. Planung (a1-leitung)

- Planung › „Wettkampf anlegen“: Kennung 1, „Männer-Einer“, M1x, Teilnehmertyp Ruderin/Ruderer 1 Mann, Gebühr
  Meldegebühr 15 € verpflichtend, „Nachmeldung erlaubt“ · gesehen. Getippter Text kam in Kennung/Name/Kurzname nicht an
  (Felder blieben leer), per `form_input` gesetzt. „Vorlage auswählen“ öffnete nichts Sichtbares (nicht weiter verfolgt).
- Wettkampftage › Bearbeiten › Renntag; Speichern per `element.click()` (die offene Liste lag über dem Knopf) · gesehen.
- Rundenstruktur › „Runde anlegen“: Vorgabe „Gesamtplatzierungen: **Nach Zieleinlauf** (Platz = Platz im Lauf, über
  alle Läufe der Runde)“ · gesehen. Runde „Finale“, Partie „Finale A“, Teamanzahl 6, Speichern 204.
- Hinweis zu Katalogen: Leitung (mit Recht) sieht auf der Planung die Links „Vorlagen“ und „hier“ zu den Stammdaten; im
  Wettkampf-Dialog selbst kein Hinweis. Die Fassung ohne Recht ist auf der Kasse gesehen (Schritt 11).

### 4. Vereine (verein-flensburg/kiel/gluecksburg, je eigene Origin)

- Je „Zur Meldung“ → Teilnehmende → Einzelwettkämpfe → Männer-Einer anhaken → „Meldung abschicken“ → „Meldung
  gespeichert … 15,00 €“, `POST …/register` 201: Bendix Sörensen (FRC), Sven Ingwersen (KRV), Jasper Clausen (GRG) ·
  gesehen. Der Rückruf-Link scheitert unter Rollen-Origins nicht mehr (früher `CALLBACK_URL_NOT_ALLOWED`).
- Meldeschluss von der Meldestelle über ⚙ Meldungen auf 10:58 vorgezogen (Zeit sparen).
- Glücksburg, in der Nachmeldephase: Wettkampf › Meldungen › Zeilenmenü „Abmelden“ (vor Meldeschluss war es nicht
  angeboten) → Begründung „Krankheit“ → `POST …/deregistration` 204, Zeile „Abgemeldet (Krankheit)“ bleibt stehen ·
  gesehen.
- Flensburg, Nachmeldung: Assistent zeigt „Nachmeldephase: …“, Bendix „Bereits verbindlich gemeldet“, Broder Matthiesen
  angehakt → Prüfen: „Broder Matthiesen · Nachmeldung · 15,00 €“, „Nachmeldegeld 15,00 €“ → abgeschickt · gesehen.
- **K-6 (hinderlich):** Bestätigung nach der Nachmeldung „2 Meldungen sind eingegangen. Meldegeld dieser Übertragung:
  15,00 €“, obwohl nur eine neu ist. Im Prüfschritt steht „Programm 2026-11-22 Renntag“ (Datum roh). Erwartet: „1
  Meldung“ bzw. „22.11.2026“.

### 5. Meldestelle (a1-meldestelle)

- Wettkampf › Meldungen: vier Zeilen, Glücksburg „Abgemeldet (Krankheit)“ · gesehen. Meldungen-Übersicht: Flensburg
  „30,00 € – 15,00 € regulär + 15,00 € nachgemeldet“ · gesehen.
- „Meldungen finalisieren“ → Rückfrage → **K-2**, behoben; danach Rückfrage mit „Regel: Startnummer je Lauf nach
  Setzposition. Meldungsnummern werden fortlaufend vergeben.“ → „Finalisieren“ → „Vergeben wurden Meldungsnummern …“ ·
  gesehen.
- **K-2 (hinderlich, behoben `518ddd4e`):** Die Rückfrage nannte die Regel nicht; sie stand nur über dem Knopf.
- Meldeergebnis per API (`GET /event/{id}/registrationResult`, 200 PDF), Text: „Stand 22.11.2026 11:00 · fixiert
  22.11.2026 11:00“; Nr. 1 Broder Matthiesen „Nachmeldung / late entry“, Nr. 2 Jasper Clausen „ABGEMELDET / WITHDRAWN“,
  Nr. 3 Sven Ingwersen, Nr. 4 Bendix Sörensen · gesehen. Notiz: Die Nachmeldung bekam Nr. 1 vor den regulären Meldungen.

### 6. Runde, Zeitplan, abgemeldetes Boot (a1-leitung; Gast)

- Wettkampf › Durchführung › „Erstelle nächste Runde“ → Finale A mit „1 abgemeldet“: Startnr. 1 Broder (Meldungsnr. 1),
  2 Sven, 3 Bendix, 4 Jasper Clausen „Abgemeldet (Krankheit)“ am Ende, ohne Platz · gesehen. Die drei Starter haben 1–3,
  das abgemeldete Boot verschiebt nichts.
- **K-5 (hinderlich):** Intern zeigt die Durchführung beim abgemeldeten Boot die Startnummer „4“; öffentlich steht dort
  „–“. Erwartet: intern ebenfalls keine Startnummer (oder „–“).
- Renntag › „Nicht verplante Läufe“ › „Einplanen“ → Slot 11:01 · gesehen.
- Gast (`gast.localhost/results/event/<id>?tab=live`): Finale A „Anstehend · 1 abgemeldet“; Startliste Startnr. 1–3,
  dann „– Glücksburger Ruder-Gesellschaft · Abgemeldet“ **ohne** Grund · gesehen.

### 7. Ergebnisse freigeben (a1-leitung, ⚙ Regattabüro › Ergebnisse)

- Schalter „Ergebnisse freigeben“ mit Satz „Das Ergebnis eines beendeten Laufs wird erst öffentlich, wenn jemand aus dem
  Bereich Ergebnisse es in der Durchführung freigibt.“ eingeschaltet; API `resultsRequireRelease: true` · gesehen.

### 8. Zeitnahme (a1-beobachter mit Rolle Zeitnahme an der Veranstaltung; Gerät ohne Anmeldung)

- Leitstand › Einrichten › Strecke: „Start hier einsetzen“, „Ziel hier einsetzen“ → Start 1, Ziel 1 · gesehen. Start 1 ›
  „Gerät verbinden“: Dialog mit Link `#token=…` („braucht keine Anmeldung“) · gesehen. Grundlagen: Interne Zeitnahme;
  Abläufe: Zeitnahmetyp „Regattastart Welle“ (Welle, Startsequenz durch die App, Countdown 10 s); Profile: ganze
  Veranstaltung = Regattastart Welle, M1x „Erbt“ · gesehen.
- Regattabüro (Leitung) › Renntag › „… aufrufen“ → „In Vorbereitung“ · gesehen.
- Start-Posten per Geräte-Link in eigener Origin `posten.localhost` **ohne Sitzung** (`localStorage` nur
  `timing.deviceSession`): Boote „#1 · Broder Matthiesen · Flensburger Ruderclub · #2 · Sven Ingwersen · Kieler
  Ruderverein · #3 · Bendix Sörensen · Flensburger Ruderclub“, das abgemeldete Boot fehlt, kein „Ohne Partie“ · gesehen.
  Großer Knopf „Start: 11:01 · 1 Männer-Einer · Finale Finale A“ → `POST …/timing/sequences` 201, `…/start` 204,
  Countdown → „Sequenz abgeschlossen“, drei Boote mit Start 11:02:47.5 · gesehen. **Das Geräte-Token bedient seine
  Sequenz** (R-26 erledigt).
- **K-4 (hinderlich):** Während die Sequenz läuft („Sequenz läuft · 00:09 · 0/3 gestartet“) steht darüber „Alle
  Partien sind gestartet — nichts mehr offen.“ Erwartet: der Satz erst, wenn wirklich nichts mehr offen ist.
- Ziel 1 (Beobachter, angemeldet): Tasten 2, 3, 1 → Zeiten 11:03:15.7 / 17.7 / 19.7 sofort zugeordnet; Leitstand
  „Automatische Übernahme“: Effektiv 0:28.1 / 0:30.2 / 0:32.2, Plätze 1/2/3 · gesehen.
- a1-schiri › Dashboard: „Ergebnisse vollständig — wartet auf Beenden“ → „Lauf beenden“ (Rückgängig-Frist) → `PUT
  …/finish` 204, „Beendet“ · gesehen.

### 9. Freigabe (Gast; a1-leitung)

- Gast, Reiter Ergebnisse: „Zuletzt beendet · Männer-Einer · Finale A · **Ergebnis folgt**“, kein Platz, keine Zeit,
  Karte öffnet keine Details · gesehen. Reiter Live → Adresse `?tab=live` · gesehen (der Vorgabe-Reiter steht ohne `?tab`).
- Leitung › Durchführung: „Beendet · 1 abgemeldet · **Ergebnis nicht freigegeben**“ → „Weitere Aktionen“ › „Ergebnis
  freigeben“ → „Ergebnis freigegeben“ · gesehen.
- Gast: 1. Kieler RV 28.1 · 2. Flensburger RC #1 30.2 · 3. Flensburger RC #2 32.2 · „– Glücksburger Ruder-Gesellschaft
  Abgemeldet“ ohne Platz · gesehen.
- „Ergebnis eintragen“: Zeit von Broder 32.2 → 33.0, Speichern → „Ergebnis nicht freigegeben“; Gast wieder „Ergebnis
  folgt“ → erneut freigegeben → Gast zeigt 33.0 · gesehen.
- **K-7 (hinderlich):** Der Ergebnis-Dialog sagt nicht, dass Speichern die Freigabe zurücknimmt. Erwartet: ein Satz im
  Dialog, wenn das Ergebnis freigegeben ist. Notiz: Das Laufmenü bietet bei interner Zeitnahme „Ergebnis von RaceClocker
  holen“ an.

### 10. Apps abschalten (a1-leitung, „Veranstaltung einrichten › Apps“)

- Zeitnahme-Schalter, während der Start-Posten im zweiten Tab offen war → Rückfrage „Zeitnahme abschalten? **Ob gerade
  Geräte an Zeitnahme hängen, ließ sich nicht prüfen.** …“ → Abbrechen, Apps unverändert · gesehen. Zahlen laut API
  `GET /event/{id}/appUsage` (200): timing 1 Link, 1 verbunden; boards 0/0; livestream 0/0.
- Anzeigen (kein Board) → dieselbe „ließ sich nicht prüfen“-Rückfrage → Abschalten → wieder eingeschaltet, Apps wieder
  `raceOffice, referee, timing, boards` · gesehen.
- **K-3 (falsch):** Die Rückfrage nennt nie die Zahlen und fragt auch ohne Geräte. Ursache: Der Server liefert
  `ApiResponse.ListDto` als nacktes Array, `documentation.yaml` beschreibt die Antwort als `{data: [...]}`; der generierte
  Typ und `EventAppsSection` lesen `data?.data` → `undefined` → `switchOffWarning` meldet „unbekannt“. Erwartet: Zahlen
  aus der Antwort, keine Rückfrage bei 0/0. Behebung: Schema der Route in `documentation.yaml` (und `api/src`) auf ein
  Array, Client neu erzeugen – nicht im Durchspiel gemacht (Backend-Ressource).

### 11. Kasse und Helfer

- a1-kasse › ⚙ Regattabüro (Reiter Meldungen „Nur lesen – ändern darf die Meldestelle.“, Kasse): Bankverbindung
  „Vorgabe des Ausrichters (keine)“ / „Geerbt vom Ausrichter: keine“, Kontakt „Geerbt vom Ausrichter: Regattabüro
  Nachtregatta, buero@nachtregatta.test“ · gesehen. Kasse-Seite: „Bankverbindungen und Kontaktinformationen für
  Rechnungen legt die Leitung des Ausrichters unter Vorlagen & Stammdaten › Organisation an.“ ohne Link (Kasse hat das
  Recht nicht), Link nur auf „⚙ Kasse“ · gesehen.
- a1-helfer (`helfer.localhost/app/`, `session.app`): Scannen mit „Code von Hand eingeben“ und „Meine Einsätze“ ·
  gesehen (Kamera im Pane gesperrt, Scannen selbst nicht geprüft).

### Netzwerk

Nach jedem Rollenwechsel geprüft: keine 403/500. Einziger Fehlerstatus war K-1 (400). Der Leitstand feuert beim Laden
einen Schwall `POST /timing/serverTime` (Uhrabgleich), danach rund einer je 5 s.

## Endstand

- Veranstaltung „Kurzregatta 22.11.“, Kennung `867697e9-7e3e-4ab7-ac76-686dcb85fe87`, veröffentlicht, Apps
  Regattabüro, Schiedsrichter, Zeitnahme, Anzeigen. Tag 22.11.2026 „Renntag“; Meldung bis 10:58, Nachmeldung bis 11:40;
  Meldungen fixiert, Ergebnisse brauchen Freigabe.
- Wettkampf 1 M1x Männer-Einer `d663822f-b4e6-439e-831f-7ea3a26e81fb`, Finale A beendet und freigegeben: 1. Sven
  Ingwersen (KRV) 28.1, 2. Bendix Sörensen (FRC) 30.2, 3. Broder Matthiesen (FRC, Nachmeldung) 33.0, Jasper Clausen
  (GRG) abgemeldet.
- Team: A1 Beobachter mit Rolle Zeitnahme an der Veranstaltung; keine offene Einladung. Posten Start 1
  (`b77de6a8-…`, ein Geräte-Link) und Ziel 1 (`0f8ecfb1-…`), Zeitnahmetyp „Regattastart Welle“.
- Adressen: Verwaltung `http://localhost:5179/event/867697e9-7e3e-4ab7-ac76-686dcb85fe87`, öffentlich
  `http://localhost:5179/results/event/867697e9-7e3e-4ab7-ac76-686dcb85fe87?tab=results`.
- Korrekturen: `b2e90a19` (K-1), `518ddd4e` (K-2); je `tsc` ohne Fehler, Lint 0 Fehler, Vitest 2703 grün.
- Nicht gespielt bzw. nicht belegt: Einladung annehmen (Mail nicht zustellbar), warum „Kasse“ im Team fehlt, Töne,
  Startbildschirm, Boards/Sprecher/Stream (Apps aus bzw. ohne Board), Rechnungen erzeugen, Scannen in der Helfer-App.

# Abschluss-Durchlauf 28.11.2026 und Korrekturrunde

Eine ganze Regatta im Browser (Oberfläche 5179 → Backend 8139, Lauf-DB mit einem Ausrichter), angemeldet nur über
Sitzungen im `localStorage`, ohne Passwort und Captcha: Veranstaltung „Abschlussregatta 28.11.“
(`7d276f2c-32f6-4390-b4f9-2a8a978d0c6e`, alle Apps außer Materialvermietung) mit zwei Wettkämpfen, Meldungen zweier
Vereine, Nachmeldung, Abmeldung, Fixierung, Runden, Ummeldung, Zeitplan, Zeitnahme mit Geräte-Links (Start mit
Sequenz, Ziel), Beenden, Ergebnis-Freigabe mit Blick auf öffentliche Liste, Board, Sprecher und Stream, Ergebnisliste,
Siegerehrungsbogen, Urkunden, Rechnungen, Helfer-App, Erscheinungsbild und Absender, Mitglieder & Rollen, Vorlagen,
Konto nur an der Veranstaltung, Daten-Dialog, Plattform › Ausrichter, Person–Konto verbinden und lösen, App abschalten
und wieder einschalten. Zwanzig Befunde, keiner blockierend; die Korrekturrunde hat jeden am Code geprüft.

| Nr. | Befund | Ausgang |
|---|---|---|
| S-1 | Board zeigt „1st/2nd“ | zurückgezogen (gewollt, `utils/placeOrdinal.ts`) |
| S-2 | `?settings=` geht bei der Weiterleitung der Startseite verloren | behoben `b473f2d3`: Fläche wartet auf die Landung, die Weiterleitung nimmt `?settings=`/`?pane=` mit (`appSettingsLogic.test.ts`); im Browser belegt (Meldestelle, Fläche „Meldungen“ offen) |
| S-3 | Abschnitt aus `?settings=raceOffice.cash` nicht angesprungen | behoben `bac0ae49`: Scroll-Behälter erst im Takt gegriffen, Fenster ab Erscheinen des Abschnitts; im Browser belegt (Kasse) |
| S-4 | „Vorlage auswählen“ öffnet leeres Menü | behoben `f6bab3c0`: leerer Zustand über `OrganizerCatalogNotice` (neuer Katalog `competitionTemplate`) |
| S-5 | Teilnehmertyp „Crew“ doppelt | nur berichtet: zwei Katalogeinträge „Crew“ des Ausrichters mit verschiedener Beschreibung („Ruderin/Ruderer“ bzw. „… oder Steuerperson“); die Auswahl zeigt die Beschreibung nicht. Daten, kein Code |
| S-6 | React-Warnung im Meldeassistenten | behoben `de26bdc8`: `disabled` nur `true` oder nichts (react-hook-form registrierte sonst bei jedem Rendern neu und meldete Zustände synchron an die Meldeseite) |
| S-7 | Zähler „n nicht verplante Läufe“ ≠ Tabelle | behoben `f56cce08`: Band zählt aus derselben Menge wie die Tabelle („3 von 4 … aufrufbar“) (`raceDayBandLogic.test.ts`) |
| S-8 | Profile: Hinweis zeigt „oben“, Auswahlfelder ohne Namen | behoben `6fee7111`: Hinweis nennt Einrichten › Abläufe bzw. Grundlagen; Felder heißen „Profil für …“ (im Browser belegt) |
| S-9 | Sprecher sieht nicht freigegebene Ergebnisse ohne Kennzeichnung | behoben `8f3d66ad`: `awaitingRelease` im Ergebnis (nur Sicht ALL), Sprecher zeigt „⏳ noch nicht freigegeben“ (`ResultReleaseGapsTest`, `speakerData.test.ts`) |
| S-10 | Stream-Grafik „Ergebnis“ kommt nach später Freigabe nicht | behoben `f4d6ef68`: Die Freigabe stempelt `updated_at`, das Fenster der Grafik beginnt damit (`ResultReleaseGapsTest.releaseStampsTheMatchAsLatestChange`) |
| S-11 | Texte nennen „Vorlagen & Stammdaten › Organisation“ | behoben `945e26ce`: heutige Menünamen (de, en, da) |
| S-12 | Board nutzt die Primärfarbe des Ausrichters nicht | nur berichtet: Boards rendern mit ihren eigenen Farben aus der Board-Konfiguration, das Mandanten-Theme greift dort nicht; ob das so bleiben soll, entscheidet der Besitzer |
| S-13 | „Veranstalter“ in der Rollenliste | behoben `369c53a4` (Ebene „Ausrichter“, dänisch „Arrangør“). Die Plattform-Rolle „Admin“ steht in der Liste, weil Rollen ohne Ausrichter allen gezeigt werden (`RoleRepo.visibleTo`) – nur berichtet |
| S-14 | Daten importieren: leerer Dialog, 500 mit Stapel | behoben `c44dc147`: unerreichbarer WebDAV-Server → 502 `WEBDAV_UNREACHABLE`, Dialog zeigt den Grund. Der Stapel steht nur in `MODE=DEV`/`TEST` im Rumpf (`exposesDefectDetails`) |
| S-15 | Plattform › Ausrichter: „Noch keine Leitung – nur Betreiber arbeiten hier“ | behoben `b7fd0cbd`: Bedingung stimmt (keine Zuweisung der Leitung), der Satz nennt jetzt nur die Rolle |
| S-16 | Duzen auf den Seiten Person–Konto | behoben `82a058d4`: Konto- und Bestätigungsseite siezen wie die übrige Verwaltung; Hinweise auf der Seite „Mein Event“ bleiben beim Du |
| S-17 | Geleerte E-Mail einer Person als `''` | behoben `4c1c5044`: Telefon, E-Mail, Fremdverein getrimmt, leer als NULL (`ParticipantContactFieldsTest`); keine Datenmigration |
| S-18 | „Meine Personen“ ohne Veranstaltungen aus Ummeldungen | behoben `2f7e0b44`: dieselbe Auswahl wie „Mein Event“ (Meldung oder Einwechslung) (`ParticipantLinkServiceTest`) |
| S-19 | Sprecher zeigt die Zeitnahme bei abgeschalteter App | behoben `6a88dcac`: Zeitnahme-Zweig nur mit eingeschalteter App, sonst keine Abrufe und kein Feld |
| S-20 | Geräte-Link bei abgeschalteter App: „Sitzung abgelaufen“ | behoben `71f422cd`: 403 `EVENT_APP_INACTIVE` nach voller Prüfung des Tokens, Posten zeigt „Zeitnahme abgeschaltet“ und lädt nach dem Wiedereinschalten selbst nach (`EventAppsTest`, `deviceAppInactive.test.ts`) |
| S-21 | Vereinskonto erreicht `/club` mit „Vereine importieren“ | nur berichtet (vorbestehend; `GET /club` ohne Anmeldung, Branch ändert die Route nicht) |

Kleinigkeiten ohne Nummer, nur berichtet: Das Team-Panel lädt jedes Mitglied einzeln (`GET /user/{id}` je Zeile, in
`TeamPanel.tsx` gesammelt per `Promise.all`); der Mail-Betreff kommt aus der Mailvorlage und nennt den Absendernamen
des Ausrichters nicht.

Weitere Lücke gleicher Art wie S-19, laut Code und nicht gebaut: Leihmaterial erscheint auf Boards, in Stream-Grafiken und in
„Mein Event“ auch bei abgeschalteter Materialvermietung – die Sichten liefern das Material serverseitig ohne Blick auf
die Apps der Veranstaltung. Boards und Stream-Szenen zeigen bei ruhender App weiter ihren allgemeinen Zustand „nicht
berechtigt“ (der Takt des Boards hält dann an).
