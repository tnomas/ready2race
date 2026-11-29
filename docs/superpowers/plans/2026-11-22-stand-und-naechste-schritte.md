# Umbau „Apps, Einstellungen, Ausrichter“ – Stand am 22.11.2026 und nächste Schritte

Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md`. Zweig
`claude/apps-ausrichter-05a36e` (aus `claude/materialvermietung-uebernahme-9cf945` @ `05a36e46`), seit dem 28.11.2026
per Fast-Forward im lokalen `main`, nicht gepusht.
Dieses Dokument hält fest, was fertig ist und was offen bleibt, damit die nächste Runde nicht auf Arbeitsdateien
einer Session angewiesen ist.

## Fertig (gebaut und je unabhängig reviewt)

| Stufe | Inhalt | ADR | Migration |
|---|---|---|---|
| A1, A2, A3a, A3b, A4 | Rahmen und App-Verzeichnis, Renntag mit Band „Jetzt“, Einstellungen an einem Ort, Einrichten im Arbeitsplatz, Oberfläche prüft das Recht des Bereichs | 0112, 0114, 0116, 0118, 0120 | – |
| B1, B2 | Ausrichter im Schema, Geltungsbereiche und zentrale Prüfung im Kontext | 0113, 0115 | V202611142100, …2110, …2300, …2310 |
| B3a, B3b, B3c | Rechte je App, Abschnitte der Veranstaltung, Jobs neu gebündelt, alter Voll-Schreibweg entfernt | 0117, 0119 | V202611202100, V202611202210 |
| Regatta-Durchlauf | ganze Regatta im Browser, 45 Befunde, zwei Korrekturrunden, fünf Entscheidungen des Besitzers | 0121, 0122 | V202611210752 |
| B4a | Listen nach Ausrichter gefiltert, Kontext ohne Übergang, `X-Organizer` | 0123 | – |
| C2 | Rechte der Oberfläche aus den Zuweisungen, Team-Flächen, Einladungen | 0124 | V202611220900, V202611221000 |
| C1 | Apps je Veranstaltung aktivieren, Außenwirkung ruht, Rückfrage beim Abschalten | 0125 | V202611221100 |
| B4a-Rest | Spalten-Vorgaben auf `FIRST_ORGANIZER` abgebaut (23 Spalten) | 0113, 0123 | V202611281000 |
| B4b (reviewt) | Auftritt je Ausrichter: Stammdaten und Kurzadresse, Einstiegsseite `/o/{Kurzadresse}`, Erscheinungsbild im Kontext, Absendername/Antwortadresse; Lücken aus B4a (Meldungsliste, WebDAV-Export, Mailvorlagen) | 0126 | V202611281100, V202611281200 |
| C3 | Bereiche „Ausrichter“ und „Plattform“: Ausrichter anlegen (leer oder als Kopie der Vorlagen), auswählen, plattformweite Zuweisungen herabstufen, letzter Betreiber bleibt; Wurzel und Veranstaltungsmenü nach Ausrichter gruppiert | 0127 | – |
| Entscheidungen 28.11. | Konto-Mails mit Vorlage und Absender des Ausrichters der Anfrage, Einladung eines Betreibers bei einem Ausrichter in dessen Namen (gewollt), Mailvorlagen nur mit UPDATE TEMPLATE, alte WebDAV-Aufträge dem ersten Ausrichter | 0128 | V202611281300, V202611281310 |
| C4 | Verbindung Person–Konto: Einladung des Stammvereins, Bestätigung nur durch das Konto, Lösen von beiden Seiten, „Mein Event“ ohne Code; Selbstregistrierung verbindet; ein Ausrichter sieht Personen eines Vereins nur über Meldungen zu seinen Veranstaltungen | 0129 | V202611281400 |
| Restposten 22.11. | Helfer-App (Handeingabe, „Meine Einsätze“), Hinweise zu Katalogen des Ausrichters, Spuren abgeschalteter Apps, Team-Einladungen im Kontext | – | – |

Protokoll des Durchlaufs mit allen Befunden, Korrekturen und Reviews:
`docs/superpowers/specs/2026-11-21-regatta-durchlauf-protokoll.md`. Offene Handtests:
`docs/superpowers/specs/2026-11-14-apps-ausrichter-testkatalog.md` (Blöcke A1 bis C2, „Regatta-Durchlauf“ RD-01 bis
RD-65, B4b, C3, „Entscheidungen 28.11.“, C4, S). Nächste ADR-Nummer: 0131.

## Offen – Stufen

2. ~~B4b: Auftritt je Ausrichter~~ – erledigt 28.11.2026 (ADR-0126, Plan `2026-11-28-b4b-auftritt-je-ausrichter.md`).
3. ~~C3: Bereiche „Ausrichter“ und „Plattform“~~ – erledigt 28.11.2026 (ADR-0127, Plan
   `2026-11-28-c3-bereiche-ausrichter-plattform.md`). Offen daraus: Wettkampf- und Ablauf-Vorlagen beim Anlegen als
   Kopie mitnehmen (heute nicht kopiert: Wettkampf- und Ablauf-Vorlagen, eigene Rollen, Auftritt, Veranstaltungen,
   Rechnungen, Team); Ausrichter löschen (auch leere) gibt es nicht; eigene Domains je Ausrichter (Festlegung 4).
4. ~~C4: Person und Konto verbinden~~ – erledigt 28.11.2026 (ADR-0129, Plan `2026-11-28-c4-person-und-konto.md`).
   Offen daraus: Ersatzleute zählen für die Sicht des Ausrichters nicht als Meldung; WebDAV überträgt Verbindungen
   nicht; nach einer Neuregistrierung über den Einladungslink muss die Person den Link erneut öffnen.
5. ~~Schlussreview über den ganzen Zweig~~ – erledigt 28.11.2026. Teil 1 (Code): kein Fehler zwischen den Stufen im
   Produktivcode; Seeds, TypeSpec, ein veralteter `*HttpIT`-Test und Doku korrigiert; keine Migration. Teil 2: eine
   ganze Regatta im Browser („Abschlussregatta 28.11.“, Befunde S-1 bis S-21 im Protokoll
   `docs/superpowers/specs/2026-11-21-regatta-durchlauf-protokoll.md`), danach Korrekturrunde (ADR-0130). `fork/main`
   (Docker-Betrieb, README) ist hereingemergt, der Zweig steht per Fast-Forward im lokalen `main`. Offen bleiben der
   Push nach `fork` (nur auf Zuruf; `main` folgt `origin/main`, deshalb nie ein Push ohne Ziel) und die Handtests in
   Block S des Testkatalogs, die nach der Korrekturrunde noch niemand in der App gesehen hat.

## Nachtrag 28.11.2026 abends – Einstellungen auf einer Seite, Arbeitsplätze im eigenen Fenster

Auf den Umbau folgte am selben Tag eine zweite Runde nach dem Urteil des Besitzers („Einstellungen irre komplex“,
der Wechsel in Regie und Zeitnahme „fühlt sich falsch an“). Spec
`docs/superpowers/specs/2026-11-28-einstellungen-und-arbeitsplaetze-design.md`, Plan
`docs/superpowers/plans/2026-11-28-einstellungen-und-arbeitsplaetze.md` mit Stufenplänen E1–E3, W1, W2; ADR-0131 und
ADR-0132. Zweig `claude/einstellungen-arbeitsplaetze-845799` (ab `845799f1`), seit dem 29.11.2026 per Fast-Forward im
lokalen `main`, nicht gepusht; nur Frontend, keine Migration, kein neuer Endpunkt. Nächste ADR-Nummer: 0133.

- **Einstellungsseite** `/event/$eventId/settings/$section` ersetzt Seitenfläche und „Veranstaltung einrichten“;
  kompakte Zeilen in Gruppen, Listen als Unterseiten, ein Speicherverhalten, Katalog mit Suche, Regeln für die Sätze
  per Test. Die Ausrichter-Seite ist in drei geteilt.
- **Arbeitsplätze** (Leitstand, Regie, Sprecher, Posten-Seite) öffnen im eigenen, benannten Fenster, tragen einen
  gemeinsamen Kopf mit dem Zahnrad; die Zeitnahme hat keine Seiten mehr im Rahmen.
- **Schlussreview:** drei Fehler behoben (Stammdaten des Ausrichters überschrieben sich bei zwei Feldern kurz
  nacheinander; die Suche fand unter „Dieses Gerät“ fremde Zeilen; sechs Hinweise führten an entfernte Orte), dazu
  ein alter: Unter einem Arbeitsplatz lag der Rahmen der Hauptanwendung unsichtbar im Zugänglichkeitsbaum.
- **Offen:** Handtests in Block T des Testkatalogs (Safari/Firefox, Popup-Sperre, Rolle nur mit APP_TIMING,
  Englisch/Dänisch). Fragen an den Besitzer: Soll die Suche den Veranstaltungstyp kennen (T-14)? Der Editor des
  Erscheinungsbilds und die Mailvorlagen behalten ihren Knopf „Speichern“ (Grund in ADR-0131) – recht so? Bekannte
  Kleinigkeiten: Die Auswahlfelder der Prüfungen haben keinen zugänglichen Namen; `app.stations.emptyHint` der Helfer-App nennt
  noch die „Verwaltung der Veranstaltung“.

## Nachtrag 29.11.2026 – Absicherungs-Paket

Nach der Übernahme in `main` geprüft und korrigiert (Testkatalog Block U): voller Backend-Build und alle
`*HttpIT`-Klassen, Docker-Verbund des Endstands auf leerer Datenbank (166 Migrationen) samt Update mit erhaltenem
Bestand, dritter Regatta-Durchlauf im Browser, Durchlauf mit zwei Ausrichtern, Englisch und Dänisch gegengelesen.
Behoben: Posten-Link bei abgeschalteter Zeitnahme, Sprecher-Programm ohne überfällige Läufe, Band-Code als Freitext,
Zahlungstermine der Startseite, drei Hinweise und Dialoge der Kasse und des Schichtplans, RaceClocker-Abruf bei
eigener Zeitnahme, ERROR-Zeile ohne WebDAV, die Oberfläche an der Veranstaltung eines fremden Ausrichters; 209
Übersetzungen. Kein Leck zwischen Ausrichtern gefunden.

Fragen an den Besitzer aus dem Paket: Soll die Folgerunde erst nach der Freigabe der Vorläufe entstehen? Soll der
Kopf der Start-Posten-Seite während des Countdowns beim laufenden Lauf bleiben? Soll „Gleichgestellt“ in der letzten
Runde warnen (alle auf Platz 1)? Soll `GET /ratingCategory` ohne Anmeldung nur die Kategorien des Ausrichters der
Veranstaltung liefern? Offen ohne Korrektur: die Startanzeige bei abgeschalteter Zeitnahme (U-4), der Ladezustand
der Veranstaltungsliste (U-10), neun Übersetzungen für einen Muttersprachler.

## Offen – Entscheidungen des Besitzers

- Sollen RaceClocker-Abruf und Startsequenzen ruhen, solange die Zeitnahme abgeschaltet ist? (heute: laufen weiter)
- Soll ein geteiltes Board mit Sprecher-Kacheln ruhen, wenn „Anzeigen“ aus und „Sprecher“ an ist? (heute: ruht)
- Siegerehrungsbogen ohne abgemeldete Boote (Abweichung von „taucht mit auf“) – so lassen?
- Bekommt ein Boot, das im Vorlauf nicht antritt (DNS), einen Platz? (heute: teilt sich den Platz der Ausgeschiedenen)
- R-13: Wertungskategorie unabhängig vom Jahrgang wählbar – prüfen oder sperren?
- R-14: Personen anderer Vereine auch im Meldeassistenten melden, nicht nur auf der Wettkampfseite?
- ~~B4b: Absender der Konto-Mails, Einladung eines Betreibers, Lesen der Mailvorlagen, alte WebDAV-Aufträge~~ –
  entschieden und umgesetzt 28.11.2026 (ADR-0128).
- Eigener Mailserver je Ausrichter (Design 6.6): Zugangsdaten lägen in der Datenbank; bisher nicht gebaut.
- C3: Soll ein leerer Ausrichter (ohne Veranstaltungen) löschbar sein? Sollen Wettkampf- und Ablauf-Vorlagen und eigene
  Rollen mitkopiert werden? Soll das Systemkonto als Betreiber zählen (heute nicht: die Sperre „letzter Betreiber“ gilt
  für persönliche Konten)? Plattform-Seiten „Benutzer:innen“ und „Materialvermietung“ im Menü in „Konten“ bzw.
  „Material“ umbenennen?
- Review C3 (28.11.): Soll ein Passwort-Reset für ein Konto, das nur einem Ausrichter angehört, in dessen Namen gehen
  (heute: bei mehreren Ausrichtern Installation)? Soll die Vereinsfreigabe nach einer Registrierung mit Wettkämpfen im
  Namen des Ausrichters der Veranstaltung gehen? Soll „Betreiber“ auf Konten mit UPDATE ADMINISTRATION eingeengt
  werden (heute hält jede Rolle mit einem vollen Plattform-Recht die Sperre „letzter Betreiber“ offen)?

- Review C4 (28.11.): Soll es eine Obergrenze für Einladungen zur Verbindung je Verein geben (heute drei je Person
  in zehn Minuten, je Verein keine)? Die Einladung geht vom Verein aus, trägt bei genau einem Ausrichter aber dessen
  Absender und Vorlage – so lassen? Soll das Menü „Weitere Vereine verwalten“ an der Person wie „Verbindung mit
  Konto“ nur mit dem Recht erscheinen (heute sehen es auch Konten des Ausrichters und laufen in 403)?
- Schlussreview (28.11.): Soll `GET /event/{id}/theme` bei unveröffentlichten Veranstaltungen 404 liefern (heute
  nennt es Ausrichter-Kennung und Erscheinungsbild, wenn man die UUID kennt)? Brauchen Einstiegsseite, Logo und
  Schrift ein Rate-Limit? Soll Leihmaterial auf Boards, Stream-Grafiken und „Mein Event“ verschwinden, solange die
  Materialvermietung aus ist (serverseitige Prüfung in mehreren Sichten)? Sollen Boards das Erscheinungsbild des
  Ausrichters übernehmen (heute eigene Farben aus ihrer Konfiguration)? Sollen Boards und Stream-Szenen bei
  ruhender App einen eigenen Zustand zeigen wie der Posten (heute „nicht berechtigt“)? Soll die Plattform-Rolle
  „Admin“ in der Rollenliste eines Ausrichters stehen? Soll der Betreff der Einladungsmail den Absendernamen des
  Ausrichters tragen (heute fest aus der Mailvorlage)? Sollen die schon vor dem Umbau verwaisten Texte `event.tabs.*`
  weg; sollen die ADRs 0010, 0032, 0045, 0048 einen Hinweis auf ihre Erweiterung durch 0119, 0126, 0122, 0128
  bekommen?

## Offen – bekannte Lücken ohne Korrektur

- R-8 Generator für Vorläufe plus Finale; R-9 Verein von Hand anlegen und Vertretung zuordnen; R-29 Posten-Meter je
  Wettkampf doppelt; R-41 Platzhalter Wertungskategorie in Siegerurkunden.
- Ergebnis-Freigabe: Ein laufender, schon vollständig gewerteter Lauf zeigt öffentlich seinen Zwischenstand;
  Challenge-Ranglisten sind nicht angebunden.
- Apps: Öffentliche Boards, Stream-Szenen und „Mein Event“ zeigen Material weiter, auch wenn die Materialvermietung aus ist; die
  Helfer-App kennt die Aktivierung nicht und prüft die Vereinigung der Rechte; „Kasse“ ist nicht abschaltbar.
- Team: Ein Einladungs-Link, mit einem anderen angemeldeten Konto geöffnet, zeigt nur „abgelaufen/benutzt“.
- Zeitnahme: Meldungsnummer im Titel des Boot-Dialogs fehlt (Feld nicht im DTO); „Intervall n s“ ist ein deutscher
  Servertext.
- Rechnungs-PDF ohne Zeilensumme je Position.
- Vorbestehend: `GET /event/{id}/invoicingInfo` antwortet 404, solange es keine Rechnungen gibt; `LocalDateTime`
  nimmt `…Z` an und verwirft die Zone; das Kontakt-Modell fehlt in der TypeSpec; der Redirect nach der Anmeldung
  ist nicht auf interne Ziele geprüft worden.
- Aus der Kurzregatta vom 22.11. (Befunde K-1 bis K-7 im Protokoll; K-1, K-2, K-3 behoben): K-4 der Start-Posten
  meldet „Alle Partien sind gestartet“, während die Sequenz noch läuft; K-5 die Durchführung zeigt beim
  abgemeldeten Boot weiter eine Startnummer; K-6 nach einer Nachmeldung nennt der Hinweis alle Meldungen statt der
  neuen, und der Meldeassistent zeigt das Datum des Tages roh; K-7 der Ergebnis-Dialog sagt nicht, dass Speichern
  die Freigabe zurücknimmt. Dazu: Das Laufmenü bietet bei interner Zeitnahme „Ergebnis von RaceClocker holen“ an;
  eine Nachmeldung bekam Meldungsnummer 1; warum „Kasse“ im Team nicht als Rolle angeboten wird, ist ungeklärt.
- B4b (Review vom 28.11.): eine unbekannte Kurzadresse lädt einige Sekunden, bevor „gibt es nicht“ erscheint.
  (Kurzadresse im Wettlauf und Dialogtext „Installation“ mit C3 behoben, WebDAV-Statusliste mit ADR-0128.)
- Konto-Mails bei mehreren Ausrichtern: Passwort, Vereinsfreigabe und Registrierung ohne Wettkämpfe kommen ohne Kontext
  an und gehen im Namen der Installation (ADR-0128); eine Registrierung mit Wettkämpfen geht seit dem C3-Review im Namen
  des Ausrichters ihrer Veranstaltung. Offen (Besitzer): Passwort eines Kontos, das nur einem Ausrichter angehört.
- Aus dem Abschluss-Durchlauf vom 28.11. ohne Korrektur: zwei gleichnamige Teilnehmertypen „Crew“ in den Daten der
  Testinstallation (die Auswahl zeigt die Beschreibung nicht); ein Vereinskonto erreicht `/club` direkt und sieht
  „Vereine importieren“ (vorbestehend, `GET /club` ist offen); das Team-Panel holt jedes Mitglied einzeln;
  `user.invitation.existingAccount.*` duzt auf der sonst siezenden Einladungsseite. Verfallene Seeds (nur gelistet):
  Block-L, Auflagen, Challenge.
- Dänisch ist nirgends gegengelesen.

## Für den Betrieb vor einem Update der Produktion

- Dump ziehen; die Migrationen seit `V202611142100` laufen beim Start. `V202611202210` (Jobs neu gebündelt) ist in
  Schritt 3 nicht wiederholungsfest.
- Messabfragen und Migrationen wurden nie an einem Produktionsabzug gefahren. Geprobt am 28.11.2026: eine Kopie
  der Entwicklungs-Datenbank auf dem Stand `V202609081000` (2 Veranstaltungen, 5 Konten, 19 Rollen, davon 4 eigene) lief beim
  Start des Endstands durch 24 Migrationen bis `V202611281400`; danach ein Ausrichter, beide Veranstaltungen mit
  Ausrichter und acht Apps, alle Zuweisungen beim Ausrichter, der Superadmin plattformweit, keine Spalte `organizer`
  mit Vorgabe. Das belegt den Weg, nicht die Datenlage der Produktion.
  Rechte-Vergleich derselben Kopie gegen den Vorher-Stand (28.11.): keine eigene Rolle verliert ein Privileg; der
  statische Sprecher verliert UPDATE BOARD wie in ADR-0119 vorgesehen (keine Sprecher-Zuweisung im Bestand). Der Bestand
  enthält weder eine eigene Rolle mit UPDATE EVENT noch eine Sprecher-Zuweisung: die Umbuchungen aus `V202611202100`
  und `V202611202210` sind dort nur durch die Migrationstests belegt, nicht an Daten.
- Das Docker-Setup aus `fork/main` ist seit dem 28.11. im Zweig (Merge `fce1f613`, konfliktfrei; `Application.kt`
  liest die Konfiguration ohne Env-Datei aus der Umgebung). Der nginx-Rückfall
  `location / { try_files $uri /index.html; }` trägt die neuen Adressen `/o/…`, `/personLink/…`, `/platform/…`,
  `/organizer/…` ohne Änderung; neue Betriebsschlüssel bringt der Zweig nicht. Ein Docker-Build des Endstands wurde
  nicht gefahren.
- Nach dem Update: Jede bestehende Veranstaltung hat alle acht Apps; neue Veranstaltungen starten nur mit dem
  Regattabüro und den im Dialog gewählten Apps.
- `FRONTEND_ORIGINS` setzen (Rückruf-Adressen der Mails).
