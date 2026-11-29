# Testkatalog: Apps, Einstellungen, Ausrichter (Umbau ab 14.11.2026)

Handtests je Stufe. Ein Fall gilt nur als belegt, wenn er in der laufenden App zu sehen war; „nicht gelaufen" ist offen.
Lokaler Stand: Frontend `http://localhost:5179`, Backend `http://localhost:8139`, Testveranstaltung
`5eed0001-0000-0000-0000-000000000001` (DM Coastal Rowing 2026). Rollen über eigene Origins (System-Admin
`localhost`, Materialanbieter `anbieter.localhost`, Vereinsvertretung `verein.localhost`; ab dem Review je Job
`leitung`, `meldestelle`, `kasse`, `schiri`, `zeitnahme`, `sprecher`, `regie`, `helfer`, `beobachter` `.localhost`,
Konten aus dem Testkonten-Skript des Scratchpads, UUID-Präfix `a1e0`).

## Block A1 – Rahmen (Veranstaltung als Ort, Apps)

| Fall | Schritte | Erwartung | Ergebnis 14.11.2026 |
|---|---|---|---|
| A1-01 | Admin, `admin.lastEvent` leer, `/` laden | Landung in `/event` (Liste) | belegt (Desktop) |
| A1-02 | Admin öffnet die Testveranstaltung, lädt dann `/` neu | Landung auf ihrer Startseite | belegt |
| A1-03 | `admin.lastEvent` auf eine gelöschte oder fremde Veranstaltung setzen, `/` laden | Eintrag wird vergessen, Landung in `/event` | bestanden (Review 14.11.2026, Konto Kasse, gemerkt `00000000-dead-…`: `/` → `/event`, Eintrag gelöscht) |
| A1-04 | Anmeldung über das Formular | Landung wie A1-01/A1-02 | nicht gelaufen (Sitzungen nur per Token) |
| A1-05 | Admin, Startseite der Testveranstaltung | acht Apps (ohne Verein) mit Zustand: Regattabüro „1 Lauf in Vorbereitung oder laufend · nächster geplanter Start 14:56", Zeitnahme „Noch keine Posten", Anzeigen „1 Board", Livestream „1 Szene · 1 im Probemodus"; Schiedsrichter, Sprecher, Helfer, Materialvermietung (Admin ohne Anbieter) mit Beschreibung; Knöpfe Renntag/Dashboard/Leitstand/Boards/Sprecher-Board/Regie/Team & Schichten/Anfragen öffnen | belegt |
| A1-06 | Kopfleiste in der Veranstaltung | links „DM Coastal Rowing 2026 ▾", daneben „Regattabüro ▾" bzw. „Deine Apps ▾" auf der Startseite; Zahnrad nur in Apps mit Einstellungen | belegt |
| A1-07 | Menü „Veranstaltung ▾" öffnen | Veranstaltungen (laufende/kommende zuerst), „Alle Veranstaltungen", „Verwaltung" | belegt (Admin) |
| A1-08 | Regattabüro › Renntag | Seitenleiste nur Planung · Meldungen · Renntag · Ergebnisse · Kasse; Seite „Renntag" mit Hinweis für alle und Zeitplan, Knopf „Laufende Läufe verwalten" | belegt |
| A1-09 | Regattabüro › Meldungen | Reiter Meldungen / Teilnehmende im Bereich; `?tab=participants` hebt „Meldungen" hervor | belegt |
| A1-10 | Zahnrad im Regattabüro | `?tab=settings`, Titel „Einstellungen", Seitenleiste bleibt beim Regattabüro | belegt |
| A1-11 | Zeitnahme › Posten | Postentabelle, Hinweis, Knopf „Leitstand öffnen"; Seitenleiste Leitstand · Posten · Mobile Erfassung | belegt (Tabelle leer) |
| A1-12 | Leitstand öffnen, Pfeil zurück | zurück zu Zeitnahme › Posten | belegt |
| A1-13 | Regie öffnen, Pfeil zurück | zurück zu Livestream › Szenen | belegt |
| A1-14 | Sprecher-Board als Admin | Pfeil führt auf die Startseite der Veranstaltung | belegt (Link-Ziel gelesen) |
| A1-15 | Helfer › Helfer-App (Seitenleiste) | öffnet `/app` in neuem Fenster, Gerätegedächtnis `eventId` = diese Veranstaltung | belegt (Gedächtnis geschrieben; die Helfer-App selbst nicht geöffnet, eigene Sitzung) |
| A1-16 | Zeitnahme › Mobile Erfassung | wie A1-15 mit `/app/timing` | nicht gelaufen |
| A1-17 | Schiedsrichter › Dashboard, Zahnrad | Dialog „Prüfungen verwalten" | nicht gelaufen (Dashboard im Rahmen belegt, Zahnrad nicht geklickt) |
| A1-18 | Alte Adressen: `?tab=betrieb`, `?tab=general` | Startseite ohne Suchparameter | belegt |
| A1-19 | Alte Adresse `/material/event/<id>?tab=damages` | `/event/<id>/material?tab=damages`, Bereich Schäden | belegt |
| A1-20 | Außerhalb der Veranstaltung (`/user`) | Kopfleiste „Verwaltung ▾", Seitenleiste mit den globalen Einträgen, kein App-Umschalter | belegt |
| A1-21 | Materialanbieter, gemerkte Testveranstaltung, `/` | Landung direkt in Materialvermietung › Anfragen, kein App-Umschalter, Seitenleiste Anfragen · Zuteilung · Schäden · Flotte, Zahnrad = Einstellungen, Zähler im Kopf | belegt |
| A1-22 | Materialanbieter › Flotte | `/material/fleet` in der Verwaltung, „Veranstaltung ▾" führt zurück | nicht gelaufen |
| A1-23 | Vereinsvertretung, nichts gemerkt, `/` | Landung in `/event` | belegt |
| A1-24 | Vereinsvertretung öffnet die Testveranstaltung | direkt in Verein › Meine Meldung: Stammdaten, Meldungsliste, Knopf „Meldung ansehen und ändern"; Seitenleiste Meine Meldung · Teilnehmende · Wettkämpfe · Rechnungen · Ergebnisse | belegt |
| A1-25 | Unangemeldet `/event/<id>` | Weiterleitung auf `/results/event/<id>` | bestanden (Review 14.11.2026: `/event/<id>?tab=schedule` ohne Sitzung → `/results/event/<id>`) |
| A1-26 | Schmal 768 px (Admin, Meldungen) | Kopfleiste: Menü, „DM Coastal Rowing 2026 ▾", „Regattabüro ▾", Zahnrad, Lupe; kein waagerechtes Scrollen | belegt; Review A2 (15.11.2026): bestanden, Wettkampfleitung bei 768 px: Renntag, Planung, Meldungen, Ergebnisse, Kasse, Dashboard, Wettkampfseite (Durchführung), Startseite ohne waagerechtes Scrollen, Kopf „DM Coastal Rowing 2026 | Regattabüro“ |
| A1-27 | Telefon 375 px (Admin) | Startseite ohne Menü-Knopf, Name gekürzt, App-Umschalter als Symbol, Zeilen mit Knopf darunter; Bereiche über den Menü-Knopf; kein waagerechtes Scrollen auf Startseite, Renntag, Posten, Material, Dashboard | belegt; Review A2 (15.11.2026): bestanden (Wettkampfleitung, 375 px, dieselben Seiten plus Materialvermietung; breite Tabellen und Reiter scrollen in ihrem Behälter, die Seite nicht) |
| A1-28 | Jobs Zeitnahme, Schiedsrichter, Sprecher, Meldestelle, Kasse, Helfer mit eigenem Konto | je nur ihre App(s); Zeitnahme sieht Posten und Mobile Erfassung, Schiedsrichter landet im Dashboard | bestanden mit Einschränkung (Review 14.11.2026, Einzelfälle A1-31 bis A1-39); Kasse landet in „Meldungen", nicht in „Kasse"; A2 (14.11.): Kasse landet in „Kasse" (A2-12); alle Jobs mit READ EVENT sehen zusätzlich das Regattabüro lesend |
| A1-29 | Schnellsprung „Renntag" tippen | Treffer „Regattabüro › Renntag" | nicht gelaufen; Review A2 (15.11.2026): bestanden: Schnellsprung „Renntag“ → einziger Treffer „Regattabüro › Renntag“, Auswahl öffnet `?tab=schedule` |
| A1-30 | Konsole während A1-05 bis A1-27 | keine neuen Fehler | belegt mit Einschränkung: nur die bekannten 404 auf `/static/theme.json` und zwei MUI-X-Hinweise (DataGrid `rowCount`, Höhe 0) – nicht auf ihre Herkunft geprüft |
| A1-31 | Wettkampfleitung, gemerkte Testveranstaltung, `/` | Startseite mit sieben Apps (ohne Materialvermietung, ohne Verein), App-Umschalter, Zustandszeilen wie A1-05; Renntag, Planung, Meldungen, Ergebnisse, Kasse, Dashboard öffnen ohne Fehlermeldung | bestanden mit Einschränkung (Review 14.11.2026): Kasse meldet `404 …/invoicingInfo` (keine Rechnungsdaten hinterlegt, nicht A1); Materialvermietung fehlt, obwohl Design 5.4 sie der Wettkampfleitung gibt (B3) |
| A1-32 | Meldestelle, `/` | direkt in Regattabüro › Meldungen, Seitenleiste nur „Meldungen", Zahnrad „Einstellungen: Regattabüro", kein Umschalter | bestanden (Review 14.11.2026) |
| A1-33 | Kasse, `/` | Regattabüro mit Meldungen · Kasse | bestanden mit Einschränkung (Review 14.11.2026): Landung in „Meldungen" (erster Bereich), Design 5.4 nennt für die Kasse „Kasse"; A2 (14.11.): behoben, Landung in `?tab=invoices`, Zahnrad „Einstellungen: Regattabüro" da (A2-12) |
| A1-34 | Schiedsrichter, `/`; dann `?tab=schedule` | direkt im Dashboard, Seitenleiste „Dashboard", kein Zurück-Pfeil, kein Zahnrad; `?tab=schedule` führt ebenfalls ins Dashboard | bestanden (Review 14.11.2026); der frühere lesende Zeitplan ist für diese Rolle weg (ADR-0112, Konsequenzen); A2 (14.11.): Landung weiter im Dashboard; `?tab=schedule` zeigt jetzt den lesenden Renntag (A2-10) |
| A1-35 | Zeitnahme, `/` | direkt in Zeitnahme › Posten (Tabelle lädt), Seitenleiste Posten · Mobile Erfassung, kein Leitstand | bestanden (Review 14.11.2026) |
| A1-36 | Sprecher, `/` | Startseite mit Anzeigen („1 Board") und Sprecher, Umschalter „Deine Apps" | bestanden (Review 14.11.2026); A2 (14.11.): Startseite zeigt zusätzlich „Regattabüro · nur lesen" (A2-13) |
| A1-37 | Regie, `/` | direkt in Livestream › Szenen, Seitenleiste Regie · Szenen | bestanden (Review 14.11.2026) |
| A1-38 | Helfer (Check-in), `/` | Startseite mit der App Helfer und „Helfer-App öffnen" (neues Fenster), keine Weiterleitung | bestanden nach Korrektur (Review 14.11.2026; vorher Weiterleitung `/app/scan` → `/app/login`) |
| A1-39 | Eigene Rolle nur READ EVENT GLOBAL, `/`; dann `?tab=competitions` | Startseite „Für diese Veranstaltung hast du keine App" mit Verweis auf die öffentliche Seite; der Reiter fällt auf die Startseite | bestanden (Review 14.11.2026); vorher sah die Rolle fast alles lesend (ADR-0112, Konsequenzen); A2 (14.11.): ersetzt durch A2-11 – Landung im lesenden Renntag |
| A1-40 | Admin öffnet `/event/<unbekannte id>` direkt | Fehlermeldung „gibt es nicht …", gemerkte Veranstaltung bleibt | bestanden nach Korrektur (Review 14.11.2026; vorher stille Umleitung in die Liste) |
| A1-41 | Admin, Materialvermietung mit `?provider=`, Bereich wechseln, Zahnrad, Flotte | Anbieter bleibt gewählt, Links tragen `provider` | bestanden nach Korrektur (Review 14.11.2026; vorher „Bitte zuerst einen Anbieter auswählen") |
| A1-42 | Admin in Regattabüro › Renntag, „Veranstaltung ▾" → andere Veranstaltung | Renntag der anderen Veranstaltung, gemerkte Veranstaltung wechselt | bestanden nach Korrektur (Review 14.11.2026; vorher Startseite) |
| A1-43 | Schiedsrichter-Zahnrad in einer Challenge-Veranstaltung | „Prüfungen verwalten" sollte fehlen (der Betrieb blendete es aus) | nicht gelaufen; im Code fehlt die Ausnahme (offen für C1) |
| A1-44 | Zurück-Knopf des Browsers nach einer Weiterleitung (`/` → Veranstaltung → App) | führt vor `/` zurück, keine Schleife | nicht gelaufen (Weiterleitungen nutzen `replace`, nur im Code geprüft); Review A2 (15.11.2026): bestanden: Materialanbieter `/` → `…/material?tab=requests`, Zurück führt auf die Seite vor `/`, keine Schleife |

## Block A2 – Renntag (Band „Jetzt", Aufrufen, Lesesichten)

| Fall | Schritte | Erwartung | Ergebnis 14.11.2026 |
|---|---|---|---|
| A2-01 | Admin, Regattabüro › Renntag (800 px) | Kopf „Renntag" mit „Hinweis schalten", darunter Band „Jetzt": Satz „Automatik an: Beendet das Schiedsrichter-Dashboard …" mit Link „Einstellung", Abschnitt „In Vorbereitung · Läuft · Klärung" (14:34 Vorlauf 1, „Läuft"), „Als Nächstes" (14:56, 16:06, „Überfällig"), je Lauf „Dashboard" und „Durchführung"; kein Knopf „Laufende Läufe verwalten" | belegt |
| A2-02 | Admin, Zeitplan-Tabelle ▶ bei 14:56 Vorlauf 2 | Rückmeldung „… aufgerufen", Zeile „In Vorbereitung", im Band unter „In Vorbereitung · Läuft · Klärung" mit „Aufruf zurücknehmen" | belegt (danach zurückgenommen, A2-03) |
| A2-03 | Band: „Aufruf zurücknehmen" bei Vorlauf 2 | Rückfrage „Aufruf von „… Vorlauf 2" zurücknehmen? …", nach Bestätigen wieder „Als Nächstes · Überfällig" | belegt; Ausgangszustand wiederhergestellt (`activated_at` leer) |
| A2-04 | Handgriff-Zeile „Erster Start des Tages – von Hand aufrufen" mit Knopf „Aufrufen" | erscheint, wenn am Tag der nächsten Gruppe nichts aufgerufen, gestartet oder beendet ist und nichts läuft | bestanden (Review 15.11.2026): nach „Aufruf zurücknehmen“ von Vorlauf 1 Zeile „Erster Start des Tages – von Hand aufrufen“ mit 14:34 Vorlauf 1 und Knopf „Aufrufen“; Ausgangszustand danach wiederhergestellt |
| A2-05 | Automatik aus (Einstellung „Lauf beenden & nächsten aufrufen" = von Hand), nichts aufgerufen | Satz „Automatik aus …", Zeile „Automatik aus – nächsten Start von Hand aufrufen" | bestanden (Review 15.11.2026): Einstellung auf „… von Hand aufgerufen“, Satz „Automatik aus: …“, Zeile „Automatik aus – nächsten Start von Hand aufrufen“; Einstellung zurückgestellt |
| A2-06 | Lauf ohne Slot mit angelegtem Lauf | eingeklappte Zeile „n nicht verplante Läufe" mit Hinweis, je Lauf „Aufrufen" | bestanden nach Korrektur (Review 15.11.2026, `66d284dc`): Slot 14:56 vorübergehend frei gemacht, Zeile „Ein nicht verplanter Lauf“, Hinweis, Vorlauf 2 „Aufrufen“ → unter „In Vorbereitung · Läuft · Klärung“ mit „Aufruf zurücknehmen“ → zurück; Slot wieder verknüpft. Die erste Fassung ordnete über den Namen zu und konnte einen gleichnamigen fremden Lauf rufen (Vitest) |
| A2-07 | Durchführung eines Wettkampfs, Lauf-Karte | Knopf/Menüpunkt „Aufrufen" bzw. „Aufruf zurücknehmen", Ist-Start „Start erfassen" | bestanden (Review 15.11.2026, Admin, M1 Vorlauf 2): Karte „Aufrufen“ → „In Vorbereitung“ mit „Aufruf zurücknehmen“ und „Start erfassen“; Zurücknehmen fragt nach (Text nennt Ist-Start und Abruf-Pause); Band der Wettkampfleitung in zweiter Sitzung zog ohne Neuladen nach |
| A2-08 | Schiedsrichter-Dashboard, Karte eines anstehenden Laufs | „Aufrufen" (Menü/Primär), Zurücknehmen fragt nach | bestanden (Review 15.11.2026, Konto Schiedsrichter): Primärknopf „Aufrufen“, Rückmeldung „… aufgerufen – In Vorbereitung“, Band der Wettkampfleitung zeigt den Lauf; ⋮ → „Aufruf zurücknehmen“ fragt nach |
| A2-09 | `?tab=schedule&notice=true` als Admin; „Abbrechen" | Dialog „Hinweis für alle" öffnet sofort; nach Abbrechen Adresse `?tab=schedule` | belegt (375 px) |
| A2-10 | Schiedsrichter, `?tab=schedule` | Band ohne Knöpfe und ohne „Durchführung"-Link, „Dashboard"-Link da; kein „Hinweis schalten", keine Schreibknöpfe im Zeitplan, kein Zahnrad; Umschalter „Regattabüro" | belegt; Planung (nur Blättern) und Ergebnisse (nur Downloads mit READ EVENT) ohne Schreibknöpfe – belegt; Wettkampfseite ohne Reiter „Durchführung" – belegt |
| A2-11 | Rolle nur READ EVENT (`beobachter`), `/` | Landung `?tab=schedule`, kein Zahnrad, kein Umschalter; Ergebnisse ohne Schreibknöpfe | belegt |
| A2-12 | Kasse, `/` | Landung `?tab=invoices` (O2), Zahnrad da | belegt |
| A2-13 | Sprecher, Startseite | Regattabüro mit „nur lesen" und Zustandszeile, Anzeigen, Sprecher; keine Weiterleitung | belegt |
| A2-14 | Zeitnahme, `/` · Meldestelle, `/` · Schiedsrichter, `/` | Posten · Meldungen · Dashboard | belegt |
| A2-15 | Admin, Anzeigen › Boards | Knopf „Hinweis für alle schalten" → `?tab=schedule&notice=true` | belegt; im Sprecher-Board (Symbol) nicht angesehen; Review A2 (15.11.2026): Sprecher-Board als Wettkampfleitung: Symbol „Hinweis für alle schalten“ → `?tab=schedule&notice=true`, Dialog offen – bestanden; das Konto Sprecher (ohne UPDATE EVENT) sieht keinen Sprung (Code) |
| A2-16 | Renntag bei 375 px | Band ohne waagerechtes Scrollen, Knöpfe ≥ 44 px | belegt (Admin) |
| A2-17 | Tastatur an „Veranstaltung ▾" und „App ▾" (Tab, Enter, Pfeile, Escape), `aria-controls` | Menü öffnet, Pfeile wandern, Escape schließt, Fokus zurück | mit Einschränkung (Review 15.11.2026): beide Umschalter `aria-haspopup=menu`, `aria-expanded`, `aria-controls` nur bei offenem Menü; Pfeil runter wandert durch die Einträge, Escape schließt – mit synthetischen Tastaturereignissen, da das Pane keinen Fokus hat. Rückkehr des Fokus auf den Knopf, Tab und Enter nicht belegt |
| A2-18 | Konsole während A2-01 bis A2-16 | keine neuen Fehler | belegt mit Einschränkung (Review 15.11.2026, frisch geladen, Wettkampfleitung über Renntag, Planung, Ergebnisse, Dashboard, Durchführung, Anzeigen, Hinweis-Dialog): nur 404 `/static/theme.json`, „WebSocket is closed before the connection is established“ beim Seitenwechsel, React-DevTools-Hinweis |
| A2-19 | 768 px, Zurück-Knopf nach Weiterleitung, Schnellsprung, Breadcrumbs, Materialanbieter/Verein nach den Review-Korrekturen, Materialvermietung ohne eingeladenen Anbieter | wie A1 | Review 15.11.2026: 768 px, 375 px, Zurück-Knopf, Schnellsprung siehe A1-26/27/44/29 (bestanden); Breadcrumbs Wettkampfseite und Wettkampftag „DM Coastal Rowing 2026 / Planung / …“ bestanden, Meldungs-Unterseite nicht angesehen; Materialanbieter `/` → Anfragen, Vereinsvertretung `/` → Meine Meldung bestanden; Materialvermietung ohne eingeladenen Anbieter (Zeitstrahl Testregatta, Admin): mit Einschränkung – Auswahl bietet alle Anbieter der Plattform, kein Hinweis, dass keiner eingeladen ist |
| A2-20 | Hinweis schalten (Wettkampfleitung): Text, Stufe Gelb, Speichern; Ergebnisseite und Dashboard ansehen; aus dem Sprecher-Board „Hinweis entfernen“ | Vorschau im Dialog, Banner im Renntag, auf `/results/event/<id>` und im Dashboard; nach Entfernen weg, Adresse ohne `notice` | bestanden (Review 15.11.2026) |
| A2-21 | Lesesichten der Wettkampfseite und von Planung/Ergebnissen je Konto (Beobachter, Schiedsrichter, Meldestelle, Kasse, Zeitnahme) | keine Schreibknöpfe außer denen, die das eigene Recht trägt; kein Ziehen; keine 403 in Ergebnis-, Siegerehrungs- und Urkunden-Dialog | bestanden (Review 15.11.2026): Beobachter/Zeitnahme Reiter Allgemein · Meldungen, Schiedsrichter zusätzlich Platzierungen, alle ohne Schreibknopf; Meldestelle „Anmeldung anlegen“/„Aktionen“ (UPDATE REGISTRATION, Server verlangt dasselbe), Kasse ohne; Ergebnis-Dialoge als Beobachter ohne 403. Sprecher und Regie nicht einzeln angesehen. Der Zeitplan-Sprung „Zur Durchführung“ führt Lesende auf „Allgemein“ (kein Fehler, aber irreführend) |
| A2-22 | Zwei Sitzungen: Aufrufen in Durchführung bzw. Dashboard, Band im Regattabüro offen | Band zieht über den Push-Kanal nach, ohne Neuladen | bestanden (Review 15.11.2026) |
| A2-23 | Challenge-Veranstaltung, Renntag | kein Band | nicht gelaufen (keine Challenge-Veranstaltung in den Testdaten; nur Vitest) |


## Block B2 – Geltungsbereiche (Team, Einladung, Trennung)

Vorbereitung (Wegwerf-Datenbank, nie Produktion): zweiter Ausrichter „Review-Ausrichter B“ mit unveröffentlichter
Veranstaltung B1, Konto „Leitung nur A1“ (Wettkampfleitung nur an DM Coastal Rowing 2026 = A1), Konto „Leitung B“
(Wettkampfleitung beim Ausrichter B), Konto „Eingeladen“ ohne Rolle; Wertungskategorie und Arbeitsart des ersten
Ausrichters. Skript `…/scratchpad/umbau/r-b2review-seed.sql` (Präfix `b2fe`), Angriffe `r-curl.sh`, `r-curl-inv.sh`.
Kopf `X-Api-Session: {"token":"…"}`; A2 = Zeitstrahl Testregatta. Erwartung „404“ heißt Meldung „Object not found in
this context“, sofern nicht anders genannt.

| Fall | Schritte | Erwartung | Ergebnis 15.11.2026 (8141) |
|---|---|---|---|
| B2-01 | Leitung B: `PUT /app/appuser` mit `eventId` = A1 | 403/404, kein Band | 403 |
| B2-02 | Leitung nur A1: `PUT /app/appuser` mit `eventId` = A1 (bestehendes Konto) | 204, Band zugeordnet | 204 |
| B2-03 | Leitung nur A1: `PUT /app/appuser` mit `eventId` = A2 | 403 | 403 |
| B2-04 | Leitung nur A1: `PUT /event/A1/competition/{Wettkampf A1}/days` mit einem Tag von A2 | 404, Tage unverändert | 404 |
| B2-05 | Leitung B: `POST /event/B1/ratingCategories` mit Wertungskategorie des ersten Ausrichters | 404 | 404 |
| B2-06 | Leitung B: `POST /event/B1/workshift` mit Arbeitsart des ersten Ausrichters | 404 | 404 |
| B2-07 | Leitung nur A1: `POST /event/A2/staff` (Schiedsrichter) | 403 | 403 |
| B2-08 | Leitung nur A1: `POST /event/A1/staff` mit Rolle Admin | 409 „Role cannot be assigned in this context“ | 409 |
| B2-09 | Leitung nur A1: `POST /organizer/{erster Ausrichter}/staff` | 403 | 403 |
| B2-10 | Leitung nur A1: `DELETE /event/A1/staff/{Zuweisung beim Ausrichter}` | 404, Zuweisung bleibt | 404 „Role assignment not found“ |
| B2-11 | Leitung nur A1: Rolle an sich selbst an A1 | 403 | 403 „Nobody changes their own role…“ |
| B2-12 | Leitung nur A1: `POST /role` | 403 | 403 |
| B2-13 | Leitung B: `GET /event/A1/liveDashboard` | 403 | 403 |
| B2-14 | Leitung B mit `X-Organizer: B`: `GET /event/A1/competition/{Wettkampf A1}` | 404 (Kopfzeile widerspricht Objekt) | 404 |
| B2-15 | Leitung B mit `X-Organizer: {erster Ausrichter}`: `GET /fee` | 403 | 403 |
| B2-16 | Leitung B ohne Kopfzeile: `GET /fee`, `GET /event` | **B4:** nur Einträge von B | offen: 200 mit Gebühren und Veranstaltungen des ersten Ausrichters (kein Filter bis B4) |
| B2-17 | Leitung nur A1 lädt „Eingeladen“ an A1 als Schiedsrichter ein | 204, Mail mit Link | 204 (Mail nicht angesehen) |
| B2-18 | Leitung B bestätigt mit dem Token aus B2-17 | 404, Einladung bleibt bestehen | 404, Einladung noch da |
| B2-19 | Ohne Anmeldung `POST /user/invitation/accept` mit dem Token | 409 „…confirm it while logged in“, kein zweites Konto | 409, Einladung bleibt, ein Konto |
| B2-20 | Zuweisung der Leitung nur A1 entziehen, dann „Eingeladen“ bestätigt | 404, keine Rolle | 404, keine Rolle |
| B2-21 | Recht wieder geben, neu einladen, „Eingeladen“ bestätigt; danach Dashboard A1 und A2 | 204, Zuweisung an A1; Dashboard A1 200, A2 403 | 204, A1 200, A2 403 |
| B2-22 | Oberfläche: Team einer Veranstaltung, Annahme-Seite mit 409 → „anmelden und bestätigen“ | wie B2-07 bis B2-21 | nicht gelaufen (Oberfläche folgt in C2) |
| B2-23 | Websocket eines Boards offen lassen, Zuweisung entziehen | Verbindung bleibt bis zum nächsten Aufbau (bekannt) | nicht gelaufen |

Aufgeräumt: Band `b2r-qr-2`, Einladungen und die Schiedsrichter-Zuweisung des Kontos „Eingeladen“. Bestehen bleiben
die `b2fe`-Konten, Ausrichter B mit B1, Wertungskategorie und Arbeitsart (Seed löscht sie beim nächsten Lauf).

## Block A3a – Einstellungen am richtigen Ort (Zahnrad der App, „Veranstaltung einrichten“)

| Fall | Schritte | Erwartung | Ergebnis 15.11.2026 |
|---|---|---|---|
| A3a-01 | Admin, Renntag, ⚙ „Einstellungen: Regattabüro“ | Seitenfläche rechts mit Reitern „Für die Veranstaltung“ / „Dieses Gerät“, Sprungmarken Planung · Meldungen · Renntag · Ergebnisse · Kasse, springt zu „Renntag“ | belegt (800 px) |
| A3a-02 | Renntag: „Folgerunden automatisch erzeugen“ an; neu laden; aus | Haken an der Zeile, API `autoCreateFollowingRounds: true`, `chainProgressionMode`, `published`, `registrationAvailableTo` unverändert; danach zurück auf aus | belegt (curl gegen 8139) |
| A3a-03 | Kasse: Rechnungspräfix „DMT“ + Enter, dann leeren + Enter | gespeichert, Nachbarwerte (Folgerunden an) stehen; danach leer | belegt |
| A3a-04 | „Veranstaltung einrichten“ (Startseite, Knopf): Ort ändern, neu laden, zurück | Stammdaten und Veröffentlichung, Challenge-Modus nur angezeigt; Ort gespeichert und nach Neuladen da; zurückgestellt | belegt |
| A3a-05 | Schiedsrichter ⚙ (Dashboard): „Rechnung offen“ alle auf Warnung, „Prüfungen speichern“, neu laden; zurück auf Kritisch | Zusammenfassung „alle: Warnung“ nach Neuladen; zurückgestellt | belegt |
| A3a-06 | Schiedsrichter ⚙ › „Dieses Gerät“ | Fokus, Anzeige, Lesbarkeit, Aktualisierung (die Schalter des früheren Popovers) | belegt |
| A3a-07 | Anzeigen ⚙: „Pausen auf Anzeigen zeigen“ an und wieder aus | API folgt, Nachbarwerte unverändert | belegt |
| A3a-08 | Zeitnahme ⚙ über Posten | bisherige Zeitnahme-Konfiguration unverändert in breiter Fläche, Hinweis mit Link „Zu den Posten“ | belegt (angesehen, nichts geändert) |
| A3a-09 | `?tab=settings#execution`, `#documents`, `material?tab=settings` | Renntag mit offener Fläche „Regattabüro“ · Einrichten-Seite · Startseite mit Fläche „Materialvermietung“ | belegt |
| A3a-10 | Band „Jetzt“: Link „Einstellung“ | öffnet Fläche Regattabüro › Renntag | Review 15.11.: bestanden (Admin, Link geklickt: Fläche „Regattabüro“, Marke „Renntag“ hervorgehoben, Adresse wieder `?tab=schedule`) |
| A3a-11 | Wettkampf › Durchführung: Zeile „Folgerunden automatisch: … Vorgabe der Veranstaltung · abweichen“ | Menü „für diesen Wettkampf an/aus“, „Vorgabe folgen“; „Vorgabe“ öffnet die Fläche | Review 15.11.: bestanden (Admin, Wettkampf 1 – nur sichtbar, solange Runden fehlen): „abweichen“ → „für diesen Wettkampf an“ → „an · abweichend, Vorgabe: aus“, API `autoCreateFollowingRounds: true`; „ändern“ → „Vorgabe folgen (aus)“ → API ohne Wert; „Vorgabe“ öffnet ⚙ Regattabüro › Renntag |
| A3a-12 | Wettkampfleitung | ⚙ im Regattabüro mit allen fünf Abschnitten bedienbar, Schiedsrichter bedienbar, keine Materialvermietung | belegt |
| A3a-13 | Meldestelle | nur Abschnitt „Meldungen“, „Nur lesen“, keine Bedienelemente | belegt |
| A3a-14 | Kasse | Abschnitte „Meldungen“ und „Kasse“, beide „Nur lesen“ | belegt |
| A3a-15 | Schiedsrichter | ⚙ im Dashboard: Prüfungen „Nur lesen“ ohne Speichern-Knopf, „Dieses Gerät“ bedienbar; im Regattabüro (Lesesicht) kein ⚙ | belegt |
| A3a-16 | Sprecher | ⚙ in Anzeigen: „Pausen auf Anzeigen“ lesend („aus“) | belegt |
| A3a-17 | Nur READ EVENT | kein ⚙, `?settings=raceOffice` öffnet nichts | belegt |
| A3a-18 | 375 px / 768 px | Fläche von unten (92 % Höhe) bzw. rechts; kein waagerechtes Scrollen (Kasse 375, Einrichten 768) | belegt |
| A3a-19 | Konsole frisch geladen (Dashboard, Regattabüro-Fläche, Einrichten, Zeitnahme) | nur 404 `/static/theme.json` | belegt nach Korrektur `36662d01` (PropTypes-Warnung am Portal) |
| A3a-20 | Materialanbieter ⚙: „Vergabe geschlossen“, Angebote; Admin mit `?provider=` | Abschnitt „Angebote und Vergabe“ mit Schalter und Tabelle; Admin ohne Anbieter: Hinweis | Review 15.11.: bestanden nach Korrektur `99c544e7` (vorher alte Karte „Einstellungen“ in der Fläche): Anbieterkonto schaltet „Vergabe geschlossen“ an und wieder aus, Rückmeldung an der Zeile, vier Angebote; Admin mit `?provider=` nicht angesehen |
| A3a-21 | Bankverbindung/Kontakt je Veranstaltung wählen und auf Vorgabe zurück | Zeile zeigt „Vorgabe des Ausrichters: …“; Rechnung nutzt die Wahl | Review 15.11.: Auswahl bestanden (Admin, Testkonto und -kontakt angelegt, gewählt → `GET /assignedBankAccount?event=` liefert sie; „Vorgabe des Ausrichters (keine)“ → `{}`; danach gelöscht). Rechnung mit der Wahl nicht erzeugt |
| A3a-22 | Veranstaltung anlegen (Liste „Veranstaltungen“) | knapper Dialog: Name, Beschreibung, Ort, Challenge; Zeilen der Liste ohne „Bearbeiten“ | Review 15.11.: **scheiterte** (400, drei Pflichtfelder des Servers fehlten); bestanden nach `180c0c7f`: „Veranstaltung angelegt“, unveröffentlicht, Startseite mit allen Apps, Einrichten zeigt Stammdaten/Veröffentlichung, ⚙ Meldungen „Ohne Wert: Meldung geschlossen“; über ⋮ › Löschen wieder gelöscht |
| A3a-23 | Helfer-App: Dashboard (PWA) | eigenes Zahnrad im Kopf öffnet „Dieses Gerät“ | Review 15.11.: bestanden (Schiedsrichter mit `session.app`, `/app/dashboard`: Knopf „Dieses Gerät“ öffnet Fokus/Anzeige/Lesbarkeit/Aktualisierung) |
| A3a-24 | Kasse ⚙ (Abschnitte Meldungen, Kasse) frisch geladen, Netzwerk | keine 403 | Review 15.11.: vorher 403 auf `/documentTemplate`, `/gapDocumentTemplate`; bestanden nach `f9dfcf7a` (768 px) |
| A3a-25 | Rechnungen: Hinweis „… legen Sie im ⚙ Kasse fest“ | Link öffnet ⚙ Regattabüro › Kasse | Review 15.11.: bestanden (Admin) |
| A3a-26 | Fläche scrollen | Sprungmarke folgt dem Abschnitt oben | Review 15.11.: bestanden mit Einschränkung (Scroll-Ereignis im verdeckten Pane von Hand ausgelöst, echtes Rad nicht) |
| A3a-27 | 375 px: ⚙ Regattabüro › Renntag | kein Querscrollen, Überschrift unter der zweizeiligen Sprungleiste sichtbar | Review 15.11.: vorher Fläche 482 px breit; bestanden nach `36ddfa22` |
| A3a-28 | Wettkampf › Zeitnahme bzw. Warnung „Zeitnahme noch nicht einsatzbereit“: Link | öffnet ⚙ Zeitnahme über den Posten | Review 15.11.: bestanden (Hinweis im Zeitnahme-Reiter geklickt); vorher Umleitung auf ⚙ Renntag |
| A3a-29 | Lauf in Klärung: Zeitplan-Tabelle, Lauf-Karte der Durchführung | weder „Aufrufen“ noch „Aufruf zurücknehmen“ | nur Vitest (`c4256a43`); kein Lauf in Klärung in den Testdaten, nicht in der App gesehen |

Veränderte Testdaten: alle zurückgestellt (Folgerunden aus, Präfix leer, Ort „Flensburg“, Pausen aus); der
Prüfungsschweregrad „Rechnung offen“ wurde einmal auf Warnung und zurück auf Kritisch gespeichert (die Werte liegen
damit ausdrücklich gespeichert vor statt als Vorgabe; gleichwertig). Review 15.11.: Bankverbindung und Kontakt
angelegt, zugewiesen, zurückgesetzt, gelöscht; Folgerunden an Wettkampf 1 abweichend und zurück; „Vergabe geschlossen“
an und aus; Wegwerf-Veranstaltungen angelegt und gelöscht; Vorlauf 2 (M1) aufgerufen und zurückgenommen (Leitung,
Schiedsrichter per API); Präfix per API gesetzt und geleert.

## Block Zusammenspiel A/B – Oberfläche gegen das Rechte-Backend B2 (15.11.2026)

Vorschau 5179 gegen 8139 mit B2-Stand. Je Konto Landung nach `/`, alle Bereiche und das ⚙ per Adresse, Netzwerk
(Status ≥ 400) und sichtbare Fehlermeldungen. Typische Handlung je Rolle per API mit dem Rumpf der Oberfläche.

| Konto | Landung | Auffälligkeiten | Ergebnis |
|---|---|---|---|
| Admin | Startseite | `invoicingInfo` 404 (ohne Rechnungen, vorbestehend) | bestanden; Verwaltung (`/event`, `/user`, `/role`, `/administration`, `/config`) ohne Fehler |
| Wettkampfleitung | Startseite | wie Admin; Lauf aufrufen/zurücknehmen (Büro-Weg) 204 | bestanden |
| Meldestelle | Meldungen | keine; Meldung öffnen 200 | bestanden |
| Kasse | Kasse | ⚙: 403 `/documentTemplate`, `/gapDocumentTemplate` (A3a, kein B2) → behoben; Rechnungsliste leer (keine Rechnungen in den Testdaten) | bestanden nach Korrektur |
| Schiedsrichter | Dashboard | keine; Aufrufen/Zurücknehmen über das Dashboard 204, Prüfungen lesen 200 | bestanden |
| Zeitnahme | Posten | keine; Leitstand leitet weg (kein UPDATE EVENT) | bestanden |
| Sprecher | Startseite | keine; Sprecher-Board, Boards | bestanden |
| Regie | Szenen | keine; Regie öffnet | bestanden |
| Helfer | Startseite (Helfer) | keine | bestanden |
| nur READ EVENT | Renntag | keine; `?settings=raceOffice` öffnet nichts | bestanden |
| Materialanbieter | Materialvermietung › Anfragen | keine; ⚙ (A3a-20) | bestanden |
| Vereinsvertretung | Meine Meldung | 403 `GET /namedParticipant/event/{id}` (Teilnehmende) und `GET /event/{id}/invoicingInfo` (Rechnungen): beide Routen verlangen GLOBAL, die Oberfläche ruft sie trotzdem – vorbestehend, nicht B2 | offen (Frontend, C2) |
| Leitung **nur an der Testveranstaltung** (`a3-nur-dm@test.invalid`, per `POST /event/{id}/staff`) | gemerkte fremde Veranstaltung | an der eigenen Veranstaltung 403 auf Kataloge ohne Objekt: `/competitionTemplate`, `/eventDocumentType`, `/namedParticipant`, `/documentTemplate(Type)`, `/gapDocumentTemplate(Type)`, `/assignedBankAccount` (ohne `event`), `/assignedContact`, `/contact`, `/bankAccount`, `/worktype` (Spur B); an fremden Veranstaltungen alle Apps und ⚙ sichtbar, jede Seite 403 mit Fehlermeldung (erwartet bis C2) | offen (B, C2) |


## Block B3a – Rechte je App (ADR-0117)

Vorbereitung (Wegwerf-Datenbank `r2r_apps_b2`, nie Produktion): zwei Wegwerf-Veranstaltungen des ersten Ausrichters
(Präfix `b3a0`, „B3a Wegwerf vorher“ = W1, „B3a Wegwerf nachher“ = W2), Konto „Leitung nur Wegwerf“ (Wettkampfleitung
an W1 und W2), Konto „Admin nur Wegwerf“ (Admin-Rolle an W2, per SQL – über die API an einer Veranstaltung nicht
zuweisbar). „vorher“ = B2-Jar auf 8141, „nachher“ = B3a-Jar auf 8141 (Migration V202611202100 beim Start). Rumpf `{}`:
400 heißt „Prüfung bestanden, Rumpf ungültig“.

| Fall | Schritte | Erwartung nach B3a | vorher (B2, 20.11.) | nachher (B3a, 20.11.) |
|---|---|---|---|---|
| B3a-01 | Leitung nur Wegwerf: `POST /fee?event=W` | 403 | 400 (durch) | 403 |
| B3a-02 | Admin nur W2: `POST /role?event=W2` | 403 | 400 (durch) | 403 |
| B3a-03 | Leitung bzw. Admin nur Wegwerf: `POST /event?event=W` | 403 | 400 (durch) | 403 |
| B3a-04 | Leitung nur Wegwerf: `DELETE /event/W` | 403, Veranstaltung bleibt | **204, W1 gelöscht** | 403, W2 besteht |
| B3a-05 | Leitung nur W2: `GET /fee` ohne `event` | 403 | – | 403 |
| B3a-06 | Leitung nur W2: `GET /fee?event=W2`, `GET /bankAccount?event=W2` | 200 | – | 200, 200 |
| B3a-07 | Leitung nur W2: `GET /fee?event=A1` (fremde Veranstaltung) | 403 | – | 403 |
| B3a-08 | Leitung nur W2: `GET /event/W2/timing/deviceTokens`, `GET /event/W2/schedule` | 200 | – | 200, 200 |
| B3a-09 | Statische Rollen nach dem Start: Zahl der Privilegien auf COMPETITION/EXECUTION/TIMING/TASK/TEMPLATE | Admin/Superadmin/Wettkampfleitung 6, Jobs mit READ EVENT 1, Helfer/Verein/Nutzer/Anbieter 0 | – | wie erwartet |
| B3a-10 | Oberfläche: Admin und Wettkampfleitung (beim Ausrichter) arbeiten wie vorher in Planung, Renntag, Zeitnahme, Kataloge | unverändert | – | nicht gelaufen (Browser gehörte Spur A) |
| B3a-11 | Oberfläche: Konto nur an einer Veranstaltung öffnet ⚙ Kasse/Planung | Kataloge laden erst, wenn das Frontend `?event=` sendet (nach B3b, Spur A) | – | nicht gelaufen |
| B3a-12 | Produktionsabzug: Messabfragen aus den Betriebshinweisen (Weitungen, Zuweisungen an Veranstaltungen mit organisationsweiten Rechten) | gezählt und dem Ausrichter genannt | – | nicht gelaufen |

**Review B3a (20.11.2026)**, Konten `b3r-<job>@test.invalid` (Präfix `b3f0`, je Job nur an der DM 5eed0001 und an W2;
`b3r-kasseb`/`b3r-leitungb` nur an „Review B1“ des Ausrichters B), Rechnung `b3f0…01a1` (Meldung der Zeitstrahl-
Regatta), Bankverbindungen `b3f0…02a1` (A) und `b3f0…02b1` (B). Vorher/nachher-Messung: alle 273 Routen aus
`RouteRights` je Job an W2 mit B2- und B3a-Jar (2457 Aufrufe je Lauf).

| Fall | Schritte | Erwartung | Stand |
|---|---|---|---|
| B3a-13 | Kasse nur an DM: `PUT /invoice/<Rechnung der Zeitstrahl-Regatta>?event=DM` `{"paid":true}` | 404 (Kontext) | vorher **204, als bezahlt markiert**; nach `0a20fb9d` 404 (gegen 8141 belegt) |
| B3a-14 | Kasse nur an „Review B1“ (Ausrichter B): `GET /bankAccount?event=<B1>` | nur Bankverbindungen von B | **liefert auch die von A** (Listen filtern erst ab B4) – offen, B4 |
| B3a-15 | Vorher/nachher je Job an W2 | Verluste nur „nur beim Ausrichter“ der Wettkampfleitung; Weitungen nur die beschlossenen | 53 Verluste (alle Katalog-Schreiben der Leitung an W2), 27 Weitungen (Meldestelle richtet Meldungen ein, Schiedsrichter Prüfungsschweregrad, **Sprecher „Hinweis für alle“**, alle READ-EVENT-Jobs lesen Dokumentvorlagen-Listen) |
| B3a-16 | Unabhängige Stichprobe: 57 Routen aus dem Plan (2.1–2.12, von Hand) × 9 Jobs an DM | wie Plan | 513 Aufrufe, 0 Abweichungen |
| B3a-17 | Oberfläche Sprecher: Renntag › „Hinweis schalten“ | Knopf erst nach Umstellung der Oberfläche; Server lässt es zu (U BOARD), bis B3b dem Sprecher U BOARD nimmt | nicht gelaufen |
| B3a-18 | Websocket `timing` mit einer Rolle nur U TIMING (eigene Rolle) | Handshake angenommen | nicht gelaufen |

Automatisch belegt: `AppRightsMatrixTest` (11 Jobs nur an einer Veranstaltung × 256 Routen, 2816 Aufrufe, 0
Abweichungen), `AppRightsMigrationTest`, `AccessTest`, `RouteSeparationTest` (461 Routen, 53 Ausnahmen). Bestehen
bleiben die `b3a0`-Konten, W2 und ihre Sitzungen in `r2r_apps_b2`; W1 wurde im Fall B3a-04 „vorher“ gelöscht.

## Block A3b – Einrichten im Arbeitsbild (ADR-0118)

Stand 20.11.2026 nach dem Review: Vorschau 5179 gegen 8139 (B3a-Stand, `r2r_apps_ausrichter`), Konten Admin, Regie,
Wettkampfleitung, Zeitnahme; jede Schreibaktion per API bzw. Neuladen gegengeprüft. Testdaten (Szene „Review
Wegwerf“, vier Posten, Zeitnahmetyp, Ton-Satz) wieder entfernt; Konfiguration und Startliste zurückgestellt (die
Grafik „Uhr“ der Szene „Materialtest“ steht jetzt als Zeile „aus“). Töne nicht gehört (▶ angeklickt, kein Ton prüfbar).

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| A3b-1 | Regie (Konto Regie) mit `?setup=scene` | Kopf ohne Zurück-Pfeil (nur Livestream), „+“ für neue Szene, Knopf „Fertig“ (orange) | belegt 20.11. (Regie, 1024 px) |
| A3b-2 | Regie: „Einrichten“ → Band „jede Änderung gilt sofort“; Platz-Raster über dem Programmbild; Grafik in der Vorschau anwählen, leuchtenden Platz anklicken | Grafik steht am neuen Platz, ist an; Bühne zeigt es sofort | belegt 20.11. (Admin: Uhr oben rechts, ein `PUT …/graphics` nur mit CLOCK) |
| A3b-3 | Regie: Grafik in der Liste aufklappen, Größe/Platz/Sekunden/Material/Bild ändern | je Änderung ein `PUT …/graphics` mit genau dieser Grafik; andere Grafiken unverändert | belegt 20.11. nach Korrektur `f95ce393` (Dauer und gleich danach „Kompakt“: vorher ging der zweite Klick verloren); alle acht Karten geöffnet; Bild-Auswahl nicht (keine Dokumente) |
| A3b-4 | Regie: Szene „+“, umbenennen (Enter), Chroma + Farbe, Sicherheitsabstand, Link teilen, löschen | sofort gespeichert; Löschen fragt; danach nächste Szene gewählt | belegt 20.11. bis auf „Link teilen“ und Farbwähler (nur Chroma-Vorgabe) |
| A3b-5 | Regie ohne Szenen (Schreibrecht) | „Erste Szene anlegen“ legt „Szene 1“ an und öffnet Einrichten | offen (die Testveranstaltung hat eine Szene, die nicht gelöscht werden sollte) |
| A3b-6 | `/event/…/streamScenes` (alter Link), `?settings=livestream` | landen in `/streamPanel?setup=scene` | belegt 20.11. (Regie); `?settings=livestream` erst nach Korrektur `bb2715d6` (die Weiterleitung der Startseite überholte den Sprung); Konten ohne Zahnrad bleiben auf der Startseite (`fa0eea51`) |
| A3b-7 | Leitstand (Wettkampfleitung) „Einrichten“ | Leiste orange, Reiter Strecke · Abläufe · Profile · Grundlagen, Raster im Hintergrund, „Fertig“ | belegt 20.11. (Admin, Leitung) |
| A3b-8 | Strecke: Bojen Start/Zwischenzeit/Ziel, Anzeigen darunter; „+“ zwischen zwei Bojen | neuer Posten „Zwischenzeit n“ an der Stelle, gewählt; ohne freie Zahl Bahn in Zehnern neu nummeriert | belegt 20.11. (leere Strecke → Start, Ziel, Zwischenzeit dazwischen mit Reihenfolge 15, Anzeige 21); Neu-Nummerieren nicht ausgelöst |
| A3b-9 | Strecke: Posten umbenennen, Art, Betriebsart, gespiegelter Start, früher/später, Gerät verbinden, löschen (mit Zeiten: Hinweis) | sofort gespeichert; Boards folgen | Umbenennen und Betriebsart belegt 20.11. nach Korrektur `020a8f94` (Name, gleich danach Betriebsart: vorher verschluckt, Enter schrieb doppelt); Art, Spiegel, Verschieben, Gerät, Löschen mit Zeiten offen |
| A3b-10 | Strecke: Wettkampf wählen | Bojen auf dessen Metern, ohne Meter blass „nicht auf dieser Strecke“, Link „Meter am Wettkampf ändern“ | belegt 20.11. (ohne Meter; Link auf `…/competition/…?tab=timing`) |
| A3b-11 | Strecke, wenn Posten nicht laden | Hinweis statt leerer Bahn mit „+“ | offen (Fehlerfall nicht herstellbar ohne Backend-Eingriff) |
| A3b-12 | Abläufe: Typ mit Startsequenz und Fehlstart | Band Countdown → Start → Zwischenzeit → Ziel + Fehlstart; ▶ spielt die Töne der Stelle; „Ton je Boot“ spielt die Leiter | Band belegt 20.11.; Töne nicht gehört |
| A3b-13 | Abläufe: Ton-Satz ändern | Bänder zeigen die neuen Töne ohne Neuladen | belegt 20.11. (neuer Vorgabesatz mit „Ton je Boot“: Zwischenzeit/Ziel zeigen sofort die Leiter) |
| A3b-14 | Grundlagen: System wechseln, Genauigkeit, Stempel, Rennen, Abruf (Takte unter „Erweitert“), Dateiformate | je Zeile sofort; Wechsel auf INTERN leert Dateiformate und Abruf | belegt 20.11. (Stempel und Genauigkeit direkt nacheinander: beide auf dem Server; RaceClocker + Abruf an → „Erweitert“ erscheint; zurück auf INTERN → `autoPull` false) |
| A3b-15 | Startbildschirm ⚙ speichern, dann im Leitstand Genauigkeit ändern (zwei Fenster) | keine Änderung geht verloren (frisch lesen) | zwei schnelle Änderungen in einem Fenster belegt (A3b-14); zwei Fenster nur per Vitest |
| A3b-16 | Profile-Link aus Wettkampf › Zeitnahme und „Zeitnahme nicht einsatzbereit“ in der Durchführung | Leitstand › Einrichten › Profile bzw. Grundlagen | Wettkampf belegt 20.11.; Hinweis „System und Dateiformate“ zeigte auf Profile, korrigiert auf Grundlagen (`db0b3acc`); Durchführung nur im Code |
| A3b-17 | Bereich „Posten“ (Konto Zeitnahme) | nur öffnen/kopieren; Teilen nur mit UPDATE TIMING; kein Anlegen/Ändern/Löschen | belegt 20.11. nach `fa0eea51` (vorher „Teilen“ sichtbar, Server 403) |
| A3b-18 | ⚙ Regattabüro: Datumsfeld ändern, ohne „Übernehmen“ schließen (Kreuz, Escape, Hintergrund) und Reiter „Dieses Gerät“ | Rückfrage „Verwerfen / Weiter bearbeiten“; Weiter bearbeiten lässt den Entwurf stehen | belegt 20.11. (Kreuz, Reiterwechsel, Verwerfen schließt); Escape/Hintergrund nur im Code (gleicher `onClose`) |
| A3b-19 | ⚙ Renntag „Erweitert“ aufklappen | Linie über „Erweitert“, aufgeklappt getönte Fläche mit Linie links, Trennlinien zwischen den Zeilen | belegt 20.11. |
| A3b-20 | Planung (Wettkampfleitung) | Hinweis „Tage einrichten“ über der Wettkampfliste öffnet ⚙ Planung | belegt 20.11. (Admin) |
| A3b-21 | 375 px: Regie-Kopf (Reiter in eigener Zeile), Strecke (seitlich scrollbar), Abläufe (Band scrollbar) | kein Querscrollen der Seite | belegt 20.11. (`scrollWidth` 375 in Regie und allen vier Reitern); Regie überlagerte Grafikliste und Probemodus, korrigiert `dc088fd4` |
| A3b-22 | Einrichten-Zugang je Recht | Zahnrad/Leitstand nur mit UPDATE TIMING, Regie-Einrichten nur mit UPDATE STREAM; `?settings=timing` ohne Recht bleibt auf der Startseite | belegt 20.11. (Zeitnahme: kein Leitstand, `?settings=timing|livestream` → Posten; Regie: Einrichten; Leitung, Admin: beides) |
| A3b-23 | Tastatur | Reiter, Plätze, Karten per Tab und Enter bedienbar | offen (im Pane nicht prüfbar) |

## Block Zusammenspiel A/B – Oberfläche gegen das Rechte-Backend B3a (20.11.2026)

Vorschau 5179 gegen 8139 (B3a, Migration `V202611202100` angewandt). Je Konto eigene Origin, 29 Adressen (Startseite,
alle Reiter, Arbeitsplätze, Leitstand mit allen vier Einrichten-Reitern, Regie mit `?setup`, „Veranstaltung
einrichten“, `?settings=` jeder App), Statuscodes ≥ 400 und sichtbare Fehlermeldungen. Schreibrechte per API mit
unverändertem Rumpf der Oberfläche (Zeitnahme-Konfiguration, Posten, Grafik, Szene).

| Konto | Neue 403/404 gegen A3a | Schreiben Zeitnahme / Regie | Ergebnis |
|---|---|---|---|
| Admin | keine (`invoicingInfo` 404 vorbestehend) | 204 / 200 | bestanden |
| Wettkampfleitung | keine (`invoicingInfo` 404 vorbestehend) | 204 / 200 | bestanden |
| Meldestelle | keine | 403 / 403 | bestanden |
| Kasse | keine (`invoicingInfo` 404 vorbestehend) | 403 / 403 | bestanden |
| Schiedsrichter | keine | 403 / 403 | bestanden |
| Zeitnahme | keine; „Teilen“ der Posten führte in 403 → ausgeblendet (`fa0eea51`) | 403 / 403 (U TIMING erst mit B3b) | bestanden |
| Sprecher | keine | 403 / 403 | bestanden |
| Regie | keine | 403 / 200 | bestanden |
| nur an der Testveranstaltung (`a3-nur-dm`) | keine neuen; weiter 403 auf Kataloge ohne `?event=` (12 Routen, mit `?event=` alle 200) | 204 / 200 | offen (Frontend: `?event=` an Katalog-Abrufen) |
| Helfer, nur READ EVENT, Vereinsvertretung | nicht erneut gegangen (Crawl abgebrochen bzw. Sitzung im Browser nicht angenommen) | 403 / 403 (Helfer, READ EVENT) | offen |

## Block B3b – Abschnitte der Veranstaltung und Jobs je App (ADR-0119)

Wegwerf-Datenbank `r2r_apps_b2`, Backend 8141 mit dem B3b-Jar (Migration V202611202210 beim Start), Veranstaltung
W2 (`b3a0…00e2`). Konten `b3r-<job>@test.invalid` (Review B3a, je Job an DM und W2) und neu `b3b-nur-sprecher`,
`b3b-nur-anzeigen` (Präfix `b3b0`, nur an W2, per SQL nach der Migration angelegt).

| Fall | Schritte | Erwartung | Ergebnis (20.11.2026) |
|---|---|---|---|
| B3b-01 | Sprecher-Zuweisungen vor/nach der Migration zählen | jede Sprecher-Zuweisung hat Anzeigen im selben Kontext | 3 Zuweisungen (1 beim Ausrichter, 2 an Veranstaltungen) → je + Anzeigen, 0 Einladungen, 0 Kopien |
| B3b-02 | `PUT /event/W2/notice`: Sprecher vor B3b / nur Sprecher / nur Anzeigen / migrierter Sprecher | 204 / 403 / 204 / 204 | 204 / 403 / 204 / 204 |
| B3b-03 | Kasse bzw. Meldestelle: `PUT …/settings/cash` | 204 / 403 | 204 / 403 |
| B3b-04 | Meldestelle bzw. Kasse: `PUT …/settings/registration` | 204 / 403 | 204 / 403 |
| B3b-05 | Wettkampfleitung bzw. Zeitnahme: `PUT …/setup` | 204 / 403 | 204 / 403 |
| B3b-06 | Anzeigen bzw. Sprecher: `PUT …/settings/displays` | 204 / 403 | 204 / 403 |
| B3b-07 | Kasse: `invoicePrefix` setzen und zugleich leeren | 422 | 422 |
| B3b-08 | `GET /event/W2` als Beobachter bzw. Kasse | ohne bzw. mit `invoicePrefix` | wie erwartet |
| B3b-09 | `GET …/materialProvider/candidates` als Wettkampfleitung bzw. Kasse | 200 (Kennung, Name, eingeladen) / 403 | 200 / 403 |
| B3b-10 | Zeitnahme: `PUT …/timing-profile/assignment` | 204 (vorher 403) | 204 |
| B3b-11 | Oberfläche: ⚙ der Bereiche schreiben je Abschnitt (nach der Umstellung in Spur A) | nur das eigene Feld ändert sich, Rechte je Bereich | offen (Frontend nicht umgestellt) |
| B3b-12 | Oberfläche: Fixieren ohne Schalter, Regel aus ⚙ Meldungen | bestehende Läufe unverändert, neue Runde nach Regel | offen |
| B3b-13 | Rollenseite: Kopie eines Jobs, Leitung nimmt ein Privileg, Backend neu starten | Privileg bleibt weg | nur per `JobSeederTest` belegt |
| B3b-14 | Produktionsabzug: Messabfrage aus den Betriebshinweisen B3b | gezählt, Sprecher-Konten benannt | offen |
| B3b-15 | Review: zweiter Ausrichter mit eigener Vorgabe-Bankverbindung; Rechnungen einer Veranstaltung des ersten Ausrichters ohne eigene Zuordnung erzeugen | Rechnung trägt die Vorgabe des ersten Ausrichters, kein 500 | nur `OrganizerDefaultsTest` (Lesen/Löschen/Rückfall), Erzeugung nicht geklickt |
| B3b-16 | Review: Konto nur an der Veranstaltung (Kasse) öffnet ⚙ Kasse ohne eigene Zuordnung | zeigt die geerbte Vorgabe aus `inherited`, kein 403 | offen (Oberfläche nutzt `inherited` noch nicht) |
| B3b-17 | Review: Vorgabe beim Ausrichter entfernen (`PUT /assignedBankAccount` mit `bankAccount: null`, ohne `event`) | nur die Vorgabe des eigenen Ausrichters weg | `OrganizerDefaultsTest` |
| B3b-18 | Review: WebDAV-Import einer Kopie, der die Leitung ein Privileg genommen hatte; Backend neu starten | Privileg bleibt weg, Grundlinie gesetzt | nur `JobSeederTest` (Kopie ohne Grundlinie) |
| B3b-19 | Review: `GET /event` als Kasse des zweiten Ausrichters | `invoicePrefix` nur an dessen Veranstaltungen | nur `EventInvoiceVisibilityTest` |

## Block A4 – Oberfläche auf Rechte je App und Abschnitte (ADR-0120)

Vorschau 5179 → Backend 8139 (Jar Stand B3b, `r2r_apps_ausrichter`), Veranstaltung DM (`5eed0001-…-0001`). Je Konto
eigene Origin `http://<name>.localhost:5179`, Sitzung per `localStorage`; Gang über Startseite, alle Reiter,
Unterseiten, Arbeitsplätze und Zahnräder per `history.pushState` + `popstate`, ein `fetch`-Wrapper sammelt jede Antwort
≥ 400 von 8139. Schreibhandlungen über die Oberfläche bzw. das Modul `eventSettingsWrite.ts` der laufenden App.

| Fall | Schritte | Erwartung | Ergebnis (20.11.2026) |
|---|---|---|---|
| A4-01 | Admin: Gang über alle Orte | keine 403 | nur `404 invoicingInfo` (vorbestehend, Sicht ohne Rechnungen) |
| A4-02 | Wettkampfleitung: Gang; Planung, Renntag, Ergebnisse, Anzeigen, Stammdaten schreiben | 204 je Abschnitt | keine 403; `mixedTeamTerm` setzen/leeren, `chainProgressionMode`, `publicResultsVisibility`, `showBreaksOnPublicBoards`, `published` je ok (Werte zurückgestellt) |
| A4-03 | Meldestelle: Landung, ⚙ Meldungen, Meldeschluss ändern, Kasse/Stammdaten schreiben | Landung Meldungen; ⚙ bedienbar; 204 / 403 / 403 | belegt; registration 204, cash 403, setup 403 |
| A4-04 | Meldestelle 375 px: Fixieren-Block, „Regel ändern“, Schalter „Startnummer = Meldungsnummer“ aus/an | Regel als Hinweis, Link öffnet ⚙ Meldungen, zwei `PUT …/settings/registration` 204 | belegt (Screenshot), Regel wieder an |
| A4-05 | Kasse: Landung, ⚙, Präfix setzen/leeren, Meldungen schreiben | Landung Kasse; ⚙ Meldungen lesend („ändern darf die Meldestelle“), Kasse bedienbar; 204/204/403 | belegt |
| A4-06 | Kasse: Meldungen-Reiter | Meldeergebnis ja, kein Fixieren/Refinalisieren/Rundmail | Review 21.11.: kein Fixieren/Refinalisieren/Rundmail im Bild (Knöpfe der Seite gelesen); Meldeergebnis nicht gesucht |
| A4-07 | Schiedsrichter: Landung, ⚙ Prüfungen speichern | Landung Dashboard; „Prüfungen speichern“ sichtbar, `PUT checkSeverity` 204 | belegt |
| A4-08 | Zeitnahme: Landung, Leitstand und alle vier Einrichten-Teile | Landung Posten; keine 403 | belegt |
| A4-09 | Sprecher (mit Anzeigen aus der Migration): Gang | keine 403; „Hinweis schalten“, „Board anlegen“ (U BOARD) | belegt |
| A4-10 | Regie, Helfer, nur READ EVENT, Vereinsvertretung, Materialanbieter: Gang | keine 403 | belegt; Vereinsvertretung ohne die früheren 403 (`namedParticipant/event`, `invoicingInfo`) |
| A4-11 | Konto nur an der DM (Wettkampfleitung): Gang inkl. ⚙ Meldungen/Kasse/Ergebnisse | Kataloge mit `?event=` 200 | belegt; die 403 auf `/assignedBankAccount`, `/assignedContact` ohne `event` sind seit `16d0adf2` weg (Review 21.11.). Verbleibend außerhalb der Veranstaltung: `/dashboard` lädt `GET /user/{id}/workshift` und `/task` → 403 (Backend/C2) |
| A4-12 | Admin: ⚙ Materialvermietung › Anbieter der Veranstaltung | `GET …/materialProvider/candidates` 200, Auswahl ohne eingeladene | belegt (200; Einladen nicht geklickt) |
| A4-13 | Wettkampfleitung: ⚙ Regattabüro öffnen, Browser-Zurück | Fläche zu | belegt (`MuiModal-hidden`) |
| A4-14 | Leitstand › Grundlagen 1440 px / „Fertig“ 375 px | zwei Spalten / nur Symbol | belegt (Screenshots) |
| A4-15 | Regie › Einrichten: Karte einer Grafik | kein doppelter Titel | belegt; Platz-Chip schaltet ein: nur im Code |
| A4-16 | Fixieren/Refinalisieren klicken (ohne `alignMaterialNumbers`) | Regel der Veranstaltung angewandt | offen (verändert Meldungsnummern der Testdaten) |
| A4-17 | Eigene Rolle mit nur UPDATE EXECUTION / nur UPDATE COMPETITION | Renntag bzw. Planung bedienbar, Rest lesend | nur Vitest (`eventApps.test.ts`), kein Konto |
| A4-18 | Rollenseite: neue Jobs | „Anzeigen“ mit Namen | belegt (Review 21.11.: Seite 2 zeigt „Helfer-Koordination“, „Leitung des Ausrichters“) |
| A4-19 | Schiedsrichter (bzw. jedes Konto ohne READ REGISTRATION): Wettkampfseite | kein Reiter „Meldungen“, keine 403 | Review 21.11.: vorher Reiter sichtbar und `403 …/competitionRegistration`; seit `66198feb` nur mit READ REGISTRATION (Vitest; Zeitnahme-Gang danach ohne 403) |
| A4-20 | Konto nur an der DM: ⚙ Kasse mit Vorgabe des Ausrichters (Test-Bankverbindung, danach gelöscht) | „Geerbt vom Ausrichter: …“, eigene Zuordnung setzen/zurück, keine 403 | belegt (Review 21.11.): zwei `PUT /assignedBankAccount` 204; mit eigener Zuordnung heißt der Rückweg „Vorgabe des Ausrichters verwenden“ |
| A4-21 | Je Rolle eine Einstellung speichern und zurückstellen | 204 | belegt (Review 21.11.): Meldestelle `settings/registration`, Kasse `settings/cash`, Schiedsrichter `checkSeverity`, Zeitnahme `timing-config`, Regie `stream/…/graphics`, Sprecher (+Anzeigen) `settings/displays`, nur DM `settings/planning`; Helfer und Beobachter haben kein ⚙ |
| A4-22 | Rundgang Meldestelle, Kasse, Schiedsrichter, Zeitnahme, Regie, Sprecher, Helfer, Beobachter, nur DM (Startseite, Reiter, Unterseiten, Arbeitsplätze, Zahnräder, Wettkampfseite) | keine 403/500 | Review 21.11.: nur vorbestehend `404 invoicingInfo` (Kasse, nur DM) und, nur per Adresse erreichbar, Sprecher-Board für Helfer (`timing/state`, `timing/matches` 403) |
| A4-23 | Teilfehler beim Speichern über zwei Abschnitte | gespeicherte Abschnitte erscheinen, Fehler nennt den Rest | nur Vitest (`5662e18c`); keine Oberfläche speichert heute zwei Abschnitte zugleich |

## Block „Regatta-Durchlauf“ – Korrekturen nach Etappe 1 (21.11.2026)

Gebaut auf `claude/apps-ausrichter-05a36e` (`1130bb3a` … `bbe8cb06`). Backend-Korrekturen brauchen das Jar
`api-regatta-fix1.jar` (Stand `d69a42da`); bis zum Neustart der Vorschau läuft 8139 noch ohne sie.

| Fall | Schritte | Erwartung | Ergebnis (21.11.2026) |
|---|---|---|---|
| RD-01 (R-16) | Kiel: „Meldung ansehen und ändern“ mit vereinsgemischtem M4x, ändern, abschicken | Keno Paulsen sichtbar mit „Glücksburger Ruder-Gesellschaft“, ohne Bearbeiten-Knopf; Abschicken 201, Besetzung und Meldungsnr. bleiben | nur Test (`EventRegistrationMixedClubResaveTest`) |
| RD-02 (R-15) | M4x › Meldungen; ⚙ Meldungen › Bedingungen › Manuell prüfen | Keno Paulsen mit Glücksburg | nur Test (`ClubOfAthleteTest`) |
| RD-03 (R-20) | Meldeergebnis herunterladen nach Ummeldung, Nachmeldung, Abmeldung | „Meldungsnr. n“, „Stand / As of …“, „fixiert / finalized …“, „Nachmeldung / late entry“, „ABGEMELDET / WITHDRAWN“, aktueller Stand (Maren statt Annika) | nur Test (`RegistrationResultDocumentTest`, PDF-Text) |
| RD-04 (R-21) | Meldestelle: W1x › Durchführung › Ummeldungen | Reiter sichtbar, „Ummeldungen hinzufügen“, keine Renntag-Aktionen | in der App gesehen (5179, a1-meldestelle): Reiter „Durchführung“, nur Startlisten-Knöpfe und „Ummeldungen hinzufügen“; Ummeldung selbst nicht angelegt |
| RD-05 (R-18) | Meldestelle in der Nachmeldephase: Meldungen › ⋮ | kein „Abmelden“; nach Ende der Nachmeldung da | nur Vitest (`registrationEditError.test.ts`) |
| RD-06 (R-19) | Meldung auf der Wettkampfseite bearbeiten, unter `<rolle>.localhost` (Rückruf nicht erlaubt) bzw. mit Person außerhalb der Jahrgänge | verständlicher Grund statt „Anmeldung nicht aktualisiert“ | nur Vitest/Test (`CompetitionRegistrationErrorCodeTest`) |
| RD-07 (B1) | Konto nur an einer Veranstaltung: `/dashboard` | keine 403 auf `/user/{id}/workshift`, `/task` | nur Test (`OwnShiftsAndTasksTest`) |
| RD-08 (R-1) | Veranstaltung anlegen | nach „Speichern“ „Veranstaltung einrichten“ der neuen Veranstaltung | offen |
| RD-09 (R-2) | Startseite einer Veranstaltung ohne Läufe (mit/ohne Meldungen) | „Vorbereitung · n Meldungen · …“, Knopf Planung bzw. Meldungen | Nachtregatta hat inzwischen Läufe: Renntag-Zeile korrekt gesehen; Vorbereitung nur Vitest |
| RD-10 (R-4) | ⚙ Regattabüro › Planung › Tage | Datum „21.11.2026“ | in der App gesehen |
| RD-11 (R-11) | Beträge im Assistenten, auf der Wettkampfseite, in der Kasse | „15,00 €“ (de), „€15.00“ (en) | Wettkampfseite gesehen („bei Meldung: 15,00 €“); Rest offen |
| RD-12 (R-12) | Assistent › Prüfen & absenden mit Wertungskategorie | Chip „Masters“/„Junioren“ je Eintrag | offen (nur Vitest) |
| RD-13 (R-7) | Rundenstruktur mit Runden › Vorlage auswählen | Rückfrage „Rundenstruktur ersetzen?“ | offen |
| RD-14 | „Meldungen finalisieren“ | Rückfrage vor dem Fixieren | offen |
| RD-15 (R-5, R-10) | ⚙ Meldungen › Teilnahmebedingungen ⋮; Mein Verein | „Der Veranstaltung zuweisen (alle Teilnehmertypen)“; Rollen „Nutzer, Vereinsvertreter“ | offen |
| RD-16 (N2) | Konto mit Planung nur lesend: ⚙ Planung › Wertungskategorien | Liste ohne Knöpfe | offen |
| RD-17 (R-23) | Boot vor der Rundenanlage abmelden, Runde anlegen; Live-Sicht, Start-/Ziel-Posten, Sequenz | Boot nirgends als Starter, „n/n im Ziel“ wird voll, keine Startzeit | offen (nur Test) |
| RD-18 (R-24) | Ummeldung in einer Runde; Durchführung, Live, Ergebnis, Posten, Sprecher, Urkunde | überall die Ersatzperson, Verein der Person | offen (nur Test) |
| RD-19 (R-22, R-34) | Gemischtes Boot in Durchführung, öffentlicher Lauf-Dialog, Sprecher-Board | Vereinskette, kein „gemeldet von“; zweite Zeile „Meldungsnr. n“ | offen |
| RD-20 (R-26) | Geteilter Start-Link ohne Anmeldung: Startknopf, Anhalten, Fortsetzen, Abbrechen | Sequenz läuft; Ziel-Link kann den Start nicht steuern | offen (nur Test, braucht neues Jar) |
| RD-21 (R-32) | Büro korrigiert Zeit/Strafe in Klärung; Leitstand › Ergebnisse | „Am Lauf: … inkl. n s · Grund“ unter der Zeit | offen (nur Test) |
| RD-22 (R-25, R-27, R-30) | Leitstand › Profile ohne System; Auswahl der Profile; Posten-Kacheln; Zwischenzeit-Posten; geteilte Ziel-Seite | Hinweis „Reiter Grundlagen“; „(Welle)“; „#1 · Name · Verein“; „n/m durch“; kein Anmelden-Hinweis | offen |
| RD-23 (R-28, R-31) | Schiri: Check-in von Hand; Boot mit offener Bedingung | Dialog zeigt „in die Arena“ sofort; Klemmbrett-Zeichen mit Tooltip | offen |
| RD-24 (R-37) | Neue Runde anlegen; Platz-Option | Vorgabe „Nach Zieleinlauf“; Platzierungen 1..n | offen |
| RD-25 (R-45) | Wettkampfleitung: Veranstaltung einrichten › Materialanbieter; Wettkampf › Bedarf | Anbieter einladen möglich; Materialarten auswählbar | offen |
| RD-26 (R-43, R-33, R-4, R-40) | Helfer-Übersicht; Startseite nach beendetem Lauf; Wettkampftage; Rechnungs-PDF | eigene Aufgaben/Schichten; kein beendeter Lauf als „nächster Start“; „21.11.2026“; „Leistung“, Komma, Gesamtzeile | offen |

**Review der Korrekturrunden (21.11.2026).** In der laufenden App (Backend 8139, Stand vor dem Review-Jar) gesehen:
M1x Durchführung und öffentliches Ergebnis zeigen Hauke Rathjen statt Sven Ingwersen (RD-18 teilweise); Tammo Boysen
steht nirgends als Starter, als „Abgemeldet (Grund)“ nur im Reiter Meldungen; M4x zeigt die Vereinskette in
Durchführung (Meldestelle, ohne Fehler), öffentlich (`clubsShort`) und am Start-Posten (RD-19 ohne Sprecher-Board);
der geteilte Start-Link zeigt „Startsequenz starten“ ohne Fehlerhinweis (nichts ausgelöst); a1-leitung sieht auf
„Veranstaltung einrichten“ den Abschnitt Materialanbieter mit „Anbieter einladen“, Kandidaten laden mit 200 (RD-25
erster Teil); die Helfer-Übersicht zeigt die eigene Aufgabe (RD-26 erster Teil).

| Nr. | Schritte | Erwartung | Stand |
|---|---|---|---|
| RD-27 (B1-Review) | Konto nur an Veranstaltung X: `GET /api/user/<fremde Kennung>/workshift?event=X` und `/task?event=X` | 403; eigenes Konto mit `?event=X` 200 | nur Test (`OwnShiftsAndTasksTest`), braucht `api-regatta-fix3.jar` |
| RD-28 (R-26) | Geteilter Start-Link: Eintrag überspringen; Anhalten, dann Zurücksetzen; Link unter „Geräte“ widerrufen, dann Startknopf | Überspringen und Zurücksetzen wirken; nach Widerruf 401, Sequenz unverändert | nur Test (`TimingSequenceDeviceTokenAuthTest`) |
| RD-29 (R-23) | Start-Posten der Nachtregatta | Marke des vor der Rundenanlage abgemeldeten Boots erscheint als „Ohne Partie“ mit Kennungsrest – Altdaten; entscheiden, ob die Marke zurückgenommen wird | gesehen, offen |
| RD-30 (R-34) | Sprecher-Board der Nachtregatta, M4x | Zeile „Kieler Ruderverein / Glücksburger Ruder-Gesellschaft“ | offen (nur Vitest) |

Entscheidungen des Besitzers vom 21.11.2026 (Abmeldung, Startmarke, Startsperre, Ergebnis-Freigabe; ADR-0122). Alle
Fälle brauchen das Jar `api-entscheidungen.jar` (Migration `V202611210752`), nicht das alte 8139-Jar.

| Nr. | Schritte | Erwartet | Stand |
|---|---|---|---|
| RD-31 (A) | Nachtregatta M1x: Durchführung, öffentliche Ergebnisseite, Wettkampf › Platzierungen, Ergebnisliste-PDF, Platzierungs-CSV | abgemeldetes Boot steht überall mit, „Abgemeldet“, ohne Platzzahl, am Ende; Grund nur in der Durchführung, nicht öffentlich | teils gesehen 21.11. (Review): Durchführung (Leitung, 5179/8139) letzte Zeile „Abgemeldet (Krankheit, …)“; öffentliche Ergebnisseite M1x Finale „–“ + „Abgemeldet“ ohne Grund; öffentliche Platzierungen per API Platz null am Ende. PDF, CSV offen |
| RD-32 (A) | Durchführung: „Partie bearbeiten“ an einem Lauf mit abgemeldetem Boot, speichern | speichert ohne „Teams passen nicht“; abgemeldetes Boot behält eine Startnummer hinter den Startern | offen (nur Test) |
| RD-33 (A) | Start-Posten und Ziel des Laufs mit abgemeldetem Boot | Boot steht nicht als Starter, „x/n im Ziel“ ohne es | offen (nur Test) |
| RD-34 (B) | Nachmeldephase: Vereinskonto meldet eine eigene reguläre Meldung ab; dieselbe Meldung eines fremden Vereins; eine eigene Nachmeldung | „Abmelden“ angeboten und angenommen; fremd nicht angeboten (403); Nachmeldung: nur Löschen | offen (Test `CompetitionDeregistrationPhaseTest`, Vitest) |
| RD-35 (B) | Meldestelle in der Nachmeldephase: reguläre Meldung abmelden; Rechnung danach | Abmeldung mit Grund; Melde- bzw. Nachmeldegebühr bleibt in der Rechnung | offen |
| RD-36 (C) | Start-Posten der Nachtregatta (Zeitnahme-Ansicht) | keine Gruppe „Ohne Partie · 256a8563“ mehr; Marke in der Datenbank vorhanden | teils gesehen 21.11.: Leitstand › Zeiten ohne „Ohne Partie“ und ohne Marke des abgemeldeten Boots; Posten-Ansicht selbst nicht geöffnet |
| RD-37 (D) | Schiedsrichter-Dashboard mit offener Startberechtigung | Zeichen und Tooltip „Teilnahmebedingung offen“, Aufrufen/Start nicht gesperrt, kein Text behauptet eine Sperre | offen (Texte geprüft) |
| RD-38 (E) | ⚙ Ergebnisse: „Ergebnisse freigeben“ einschalten; Lauf beenden; öffentliche Ergebnisseite, Board, Stream-Ergebnis | Lauf erscheint nicht als Ergebnis; Durchführung zeigt Ergebnis mit „Ergebnis nicht freigegeben“ | offen (Test `ResultReleaseTest`) |
| RD-39 (E) | ⋮ „Ergebnis freigeben“ (Konto mit UPDATE RESULT, ohne UPDATE EXECUTION); danach Zeit korrigieren | Ergebnis öffentlich, Anzeigen laden nach; nach Korrektur wieder „nicht freigegeben“ und nicht öffentlich | offen (Test) |
| RD-40 (E) | Schalter aus | alles wie vor ADR-0122, kein Vermerk, keine Aktion | teils gesehen 21.11.: ⚙ Regattabüro zeigt „Ergebnisse freigeben“ (aus); Durchführung M1x ohne Vermerk. Per API (8141, 71ed): nach Ausschalten Ergebnis wieder voll öffentlich |
| RD-41 (E) | Schalter nachträglich einschalten, während schon Läufe beendet sind | beendete Läufe bleiben öffentlich (gelten als freigegeben); erst danach beendete warten | per API gesehen 21.11. (8141, Veranstaltung 71ed, danach zurückgesetzt); Oberfläche offen |
| RD-42 (E) | Schalter an, Lauf beendet, nicht freigegeben: öffentliche Ergebnisseite (Zuletzt beendet, Wettkampf) | Karte mit „Ergebnis folgt“, nicht anklickbar; keine Plätze/Zeiten im Abruf | per API gesehen (resultPending, alle Plätze/Zeiten null); Karte in der Oberfläche offen |
| RD-43 (E) | dasselbe in Mein Event (QR-Code eines Athleten des Laufs) | Ergebniszeile „Ergebnis folgt“ statt Zeit, Platz „–“ | offen (Test `MyEventLogicTest`) |
| RD-44 (E) | Sprecher-Board mit nicht freigegebenem Lauf | Sprecher sieht Plätze und Zeiten; angemeldetes Konto ohne READ RESULT GLOBAL bzw. anonym mit `includeUnreleased=true` nicht | per API gesehen (Sprecher voll, Admin ohne Flag und anonym mit Flag „pending“); Board-Oberfläche offen |
| RD-45 (E) | Ergebnis-PDF und Wettkampf › Platzierungen anonym bzw. als Vereinskonto bei nicht freigegebenem Lauf | Wettkampf fehlt im PDF, Platzierungen leer; nach Freigabe da | PDF per API: anonym kleiner als Admin (Wettkampf fehlt); Platzierungen nur Test (`ResultReleaseGapsTest`), Inhalt des PDFs nicht angesehen |
| RD-46 (E) | RaceClocker-Abruf nach Freigabe: unveränderter Feed, dann neue Zeit | Freigabe bleibt beim unveränderten Feed, geht bei neuer Zeit zurück | offen (Test `RaceClockerResultReleaseTest`) |
| RD-47 (E) | Leitstand „Zeiten übernehmen“ (ohne Echtzeit-Übernahme) an einem freigegebenen Lauf | Freigabe geht zurück | offen (Test `TimingPushResultReleaseTest`) |
| RD-48 (Restposten) | Helfer-App › Scannen › „Code von Hand eingeben“ mit Unsinn, dann mit einer Band-Kennung ohne Bindestriche | Unsinn: „Ungültiges QR-Code Format“; Kennung: dieselbe Ergebnisseite wie nach einem Scan | ✓ 22.11. (Dev-Server, a1-helfer, Nachtregatta); gebaute PWA auf dem Telefon offen |
| RD-49 (Restposten) | Helfer-App › „Meine Einsätze“ (von Scannen, Startseite, Einstellungen) | Jetzt / Als Nächstes / offene Aufgaben / Vorbei (12 h); leer: „Keine Einsätze“ | ✓ 22.11. Aufgabe gesehen, Schicht nur mit 48-h-Fenster (vorübergehend) als „Vorbei“; „Jetzt“/„Als Nächstes“ nur Vitest |
| RD-50 (Restposten) | ⚙ Kasse ohne Bankverbindung/Kontakt beim Ausrichter, als Kasse und als Leitung | leerer Zustand „Noch keine Bankverbindung angelegt“ + wer es anlegt; Knopf „Zu Vorlagen & Stammdaten“ nur bei der Leitung | ✓ 22.11. mit erzwungen leerem Katalog (vorübergehende Änderung); echter leerer Katalog offen |
| RD-51 (Restposten) | Helfer-Koordination ohne Arbeitsart: Schichtplan und „Schicht anlegen“ | leerer Zustand mit Satz statt leerer Auswahl, kein „Verwalten“ ohne UPDATE TEMPLATE | offen (kein Konto, kein leerer Katalog) |
| RD-52 (Restposten) | Leer: Gebühren (Wettkampf-Formular), Wertungskategorien der Veranstaltung, Teilnahmebedingungen | jeweils leerer Zustand mit Satz | offen |
| RD-53 (Restposten) | Team einer Veranstaltung mit abgeschalteten Apps (Wegwerf: nur Regattabüro, Zeitnahme, Anzeigen) | Rollenauswahl ohne Schiedsrichter/Sprecher/Regie/Helfer; vergebene mit „· App nicht aktiviert“ | ✓ 22.11. |
| RD-54 (Restposten) | Board-Editor bei abgeschaltetem Livestream, eine Kachel | kein „Stream-Overlay“ im Elementtyp | ✓ 22.11. (Wegwerf, nicht gespeichert) |
| RD-55 (Restposten) | Materialvermietung aus: Schiedsrichter-Dashboard, Durchführung, Wettkampf „Bedarf“, Board-Option „Material zeigen“ | keine Materialzeile/-option | offen (nur Code) |
| RD-56 (Restposten) | Zeitnahme aus: Wettkampf öffnen | kein Reiter „Zeitnahme“ | offen (Vitest) |
| RD-57 (Restposten) | Leitstand offen, Zeitnahme in einem zweiten Tab abschalten | Leitstand zeigt ohne Neuladen „Zeitnahme ist … nicht aktiviert“ | ✓ 22.11. (Wegwerf, Abschalten per API, danach wieder an) |
| RD-58 (Restposten) | Team › offene Einladungen: einladen, erneut senden, zurückziehen (Veranstaltung und Ausrichter) | Liste mit Ablauf; neuer Link per Mail; zurückgezogen verschwindet; fremder Kontext 404 | offen in der App (8139 kennt die Routen nicht; Jar `api-reste.jar`), Backend-Test grün |
| RD-59 (Restposten) | Ton-Satz-Dialog, Klick daneben | Dialog bleibt offen | offen |
| RD-60 (Restposten) | Wettkampf › Zeitnahme › Speichern ohne angehakte Posten | „Nichts eingetragen …“, kein Aufruf | offen |
| RD-61 (Restposten) | Durchführung, Lauf mit Strafe | „inkl. 10 s Strafe · Grund“ unter der Zeit | ✓ 22.11. (Nachtregatta W1x, lesend) |
| RD-62 (Restposten) | Öffentliche Ergebnisse: Reiter wechseln, neu laden; `?tab=bogus` | Reiter steht in der Adresse und bleibt; Unsinn → Ergebnisse | ✓ 22.11. |
| RD-63 (Restposten) | Regie › Ergebnisgrafik (Probemodus) | Rückstand im Format der Zeiten („+2.0“ neben „6:08.1“) | offen (Vitest) |
| RD-64 (Restposten) | Sprecher-Board, anstehender Lauf mit Wertungskategorien | Chip „Masters“/„Junioren“ schon in der Startliste | offen (Backend-Test; 8139 liefert das Feld noch nicht) |
| RD-65 (Restposten) | ⚙ Regattabüro › Meldungen › Teilnahmebedingungen bei 1280 px | kein waagrechtes Scrollen, Beschreibung unter dem Namen | ✓ 22.11. gemessen (563 px Spalten auf 563 px) |

## Block B4a – Trennung nach außen: Listen nach Ausrichter, Kontext ohne Übergang (ADR-0123, 22.11.2026)

Testdaten: Lauf-DB `r2r_apps_b2` (zweiter Ausrichter „Review-Ausrichter B“, Präfix `b2fe`), Belegkonten Präfix `b4a0`
(Leitung A und Leitung B mit Admin-Rolle beim Ausrichter, Gebühr, Bankverbindung und eigene Rolle von B).

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| B4a-1 | Leitung B: Gebühren, Bankverbindungen, Kontakte, Vorlagen, Arbeitsarten öffnen | nur Einträge von B | per API (`/fee`, `/bankAccount`) gegen 8141 gesehen; Oberfläche offen |
| B4a-2 | Leitung B: Veranstaltungsliste der Verwaltung | nur Veranstaltungen von B (auch unveröffentlichte) | per API gesehen; Oberfläche offen |
| B4a-3 | Leitung B: Rechnungen, Rollen | nur Rechnungen von B; Jobs plus eigene Rollen von B | per API gesehen; Oberfläche offen |
| B4a-4 | Leitung B: Konten und Einladungen | Mitglieder von B und Konten ohne Ausrichter-Bindung; keine Mitglieder nur von A | per API gesehen; Oberfläche offen |
| B4a-5 | Installation mit einem Ausrichter (8139/Produktion): jede Liste als Admin, Leitung, Vereinskonto | wie vor B4a, keine Kopfzeile im Netzwerk-Tab | Review 22.11.: 16 Konten × 22 Routen per API gegen 8139 ohne 400/500; im Browser Admin, nur-DM, Vereinskonto, Anbieter, Kasse, anonym durch Startseite, Liste, DM/Nachtregatta, Vorlagen, Rollen, Konten, Rechnungen: keine 400/500, 403 nur auf Seiten außerhalb des Rechts (nur-DM per direkter Adresse), 404 `invoicingInfo` der DM für Kasse und Admin (vorbestehend, Sicht ohne Zeile) |
| B4a-6 | Betreiber bei zwei Ausrichtern ohne Kopfzeile: `/fee` bzw. Katalogseite, Mailvorlagen | 400 `ORGANIZER_REQUIRED` (auch Mailvorlagen, vorher 500); `/club` und `/user` gehen; Oberfläche zeigt einmal „Für diese Ansicht ist kein Ausrichter gewählt …“ | per Test (`OrganizerListSeparationTest`); Hinweis der Oberfläche offen (nur mit zwei Ausrichtern im Frontend sichtbar) |
| B4a-7 | Konto mit Zuweisungen bei A und B: Anfragen im Netzwerk-Tab | `X-Organizer` = gemerkte Auswahl (`localStorage['organizer.selected']`), sonst der erste | offen (Vitest `organizerHeader.test.ts`) |
| B4a-8 | Startseite anonym; dieselbe Liste mit `X-Organizer: <B>` | alle veröffentlichten Veranstaltungen beider Ausrichter; mit Kopfzeile nur B | per Test; Oberfläche offen |
| B4a-9 | Konto nur an einer unveröffentlichten Veranstaltung: Veranstaltungsliste | die eigene Veranstaltung erscheint | Review: vor der Behebung fehlte sie (8141, Konto Kasse B); behoben, per Test; Oberfläche offen |
| B4a-10 | Rechnung, Startliste, Urkunde einer Veranstaltung von B erzeugen | Vorlage bzw. Vorgabe von B, nicht von A | offen |
| B4a-11 | Leitung A: `GET /user/<Konto nur bei B>` | 404 | Review: vorher 200 mit E-Mail und Rollen (8141); behoben, per Test |
| B4a-12 | Leitung A: Konto bei A und B in Kontenliste und Einzelansicht | Rollen und Zuweisungen nur bei A bzw. ohne Kontext | per Test; Oberfläche offen |
| B4a-13 | Leitung A mit `X-Organizer: <B>` auf `/fee`, `/bankAccount`, `/role`, `/user`, `/invoice`, `POST /fee` | 403 (kein Recht bei B); `/event`, `/ratingCategory` 200 mit öffentlicher Sicht von B | Review per API gegen 8141 gesehen |
| B4a-14 | `X-Organizer` unbekannt bzw. kein UUID | unbekannt 404, unlesbar wie ohne Kopfzeile | Review per API gegen 8141 gesehen |
| B4a-15 | Konto bei A und B öffnet eine Veranstaltung des nicht gewählten Ausrichters | C2: das Objekt bestimmt den Kontext, die Veranstaltung öffnet mit den Rechten dort (Leitung A auf B: 403) | per Test (`OrganizerContextResolutionTest`); Oberfläche offen |

## Block C2 – Team, Einladungen und Rechte der Oberfläche aus den Zuweisungen (ADR-0124, 22.11.2026)

Vorschau 5179 gegen 8139 (Lauf-DB `r2r_apps_ausrichter`, ein Ausrichter); Konten aus `testkonten.tsv`.

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| C2-1 | `a3-nur-dm` (Wettkampfleitung nur an der DM): Verwaltung, Veranstaltungsliste | Seitenleiste nur „Übersicht“, „Veranstaltungen“; kein „Veranstaltung anlegen“, keine Vorlagen/Rollen | 22.11. in der App gesehen (`nurdm.localhost`) |
| C2-2 | `a3-nur-dm`: `/config`, `/role`, `/event/<fremd>/setup` per Adresse | Weiterleitung auf die Übersicht | 22.11. gesehen |
| C2-3 | `a3-nur-dm`: fremde Veranstaltung (Zeitnahme- und Streamtest) | „Für diese Veranstaltung hast du keine App“, nur öffentliche Seite | 22.11. gesehen |
| C2-4 | `a3-nur-dm`: DM-Veranstaltung | Apps seiner Rolle, Veranstaltung einrichten; keine 403 im Netzwerk | 22.11. gesehen (Startseite, Renntag, Einrichten) |
| C2-5 | Job-Konten Leitung, Kasse, Meldestelle, Schiedsrichter | dieselben Rechte wie vor C2 in Verwaltung und an der DM | 22.11. per Rechenprobe im Browser (Vereinigung = Verwaltung = DM je Konto); Seiten nur als Leitung angesehen |
| C2-6 | Leitung: DM › Veranstaltung einrichten › Team | Zuweisungen der DM, darunter lesend „Arbeitet hier über den Ausrichter“ | 22.11. gesehen |
| C2-7 | Leitung: Konto wählen + Rolle, zuweisen; Rolle wechseln; entfernen mit Rückfrage | Liste folgt, Meldungen „Rolle zugewiesen/geändert“, Zuweisung weg | 22.11. gesehen (A1 Beobachter: Zeitnahme → Regie → entfernt; Stand danach wie vorher) |
| C2-8 | Leitung: per E-Mail einladen (neue Adresse, vorhandene Adresse) | Einladung verschickt; vorhandene Adresse: Mail führt auf „Anmelden und annehmen“ | offen |
| C2-9 | Fehlerfälle: Rolle mit fremden Rechten, eigene Zuweisung, 409 im Kontext | verständliche Meldung (`team.error.*`) | offen (Vitest `teamLogic.test.ts`) |
| C2-10 | Leitung: Konten › Team des Ausrichters | Zuweisungen beim Ausrichter, Rollen wechselbar | 22.11. gesehen (Anzeige); Ändern offen |
| C2-11 | Admin: Konto-Dialog eines Kontos mit Rolle nur an der DM | Rolle an der DM nicht im Formular, Hinweis „Dazu 1 Rolle an einer Veranstaltung …“; Speichern hebt sie nicht auf den Ausrichter | offen (Vitest `dialogRoleIds`) |
| C2-12 | Einladungs-Link angemeldet / abgemeldet | angemeldet „Einladung annehmen“ (ungültig: „keine offene Einladung“); abgemeldet Formular und „Anmelden und annehmen“ mit Rückkehr | 22.11. mit ungültigem Token gesehen; echte Einladung an ein vorhandenes Konto offen |
| C2-13 | „Seit“ in der Team-Liste | Datum für neue Zuweisungen, „–“ für den Bestand | 22.11. (Review) gesehen: neue Zuweisung „22.11.2026“, Bestand „–“; nach Rollenwechsel trägt die Zeile das Datum der neuen Zuweisung |
| C2-14 | Helfer-Koordination nur mit STAFF an einer Veranstaltung | „Veranstaltung einrichten“ öffnet, nur Team schreibbar | offen |
| C2-15 | Review: je Rolle Startseite der DM, App, tiefer Link (Admin, Meldestelle, Kasse, Schiedsrichter, Zeitnahme `?setup=course`, Regie `?setup=scene`, Sprecher, Helfer, Beobachter, Verein Flensburg, Materialanbieter, a3-nur-dm) | Einstieg wie vor C2, keine 403/400 im Netzwerk (Ausnahme: `invoicingInfo` 404 der Kasse, Datenstand) | 22.11. (Review) gesehen, Netzwerk-Liste je Seite |
| C2-16 | `a3-nur-dm`: Einrichten › Team, Konto wählen | Kontoliste lädt (`GET /user?event=…` 200), kein Abruf des Teams des Ausrichters | 22.11. (Review) nach Fix `54fafc0e`/`dee7be59` gesehen; vorher 403 auf `GET /user` |
| C2-17 | `a3-nur-dm` (Wettkampfleitung nur an der DM): Rollen zur Vergabe | „Wettkampfleitung“ wird angeboten (wie die Vergabe an der DM erlaubt) | offen in der App (braucht Backend ab `8dcf770c`; per Test `StaffAssignmentTest`) |
| C2-18 | Einladungs-Link eines neuen Kontos, angemeldet mit einem anderen Konto geöffnet | Hinweis statt „keine offene Einladung“ (heute: Bestätigen endet in 404-Text „abgelaufen/benutzt“) | offen, Befund Review C2 (Abmelden nötig) |

## Block C1 – Apps je Veranstaltung aktivieren (ADR-0125, 22.11.2026)

Voraussetzung: Backend ab `a6041a20` (Migration `V202611221100`); gegen ein älteres Backend gelten alle Apps als
aktiviert und der Abschnitt zeigt alle an, Speichern ist dort wirkungslos (das Feld kennt der Server nicht).

| Nr. | Fall | Erwartung | Stand |
|---|---|---|---|
| C1-1 | Leitung: DM › Veranstaltung einrichten › Apps | acht Zeilen mit Satz, Regattabüro ohne Schalter („An“), übrige mit Schalter; Bestand: alle an | ✓ Review 22.11. an 5179/8139 (Stand C1): sieben Schalter an; Zeitnahme und Livestream abgeschaltet und gespeichert (`GET /event` danach ohne beide), per API wieder alle acht |
| C1-2 | Leitung: Materialvermietung aus | Zeile „gespeichert“; „Anbieter einladen“ verschwindet; App-Umschalter und Startseite ohne Materialvermietung, ohne Neuladen | Darstellung 22.11. mit simulierter Antwort (`apps: [raceOffice, referee]`) gesehen: Schalter folgen, „Anbieter der Veranstaltung“ fehlt, Startseite nur Regattabüro und Schiedsrichter; Speichern offen |
| C1-3 | Tiefer Link `/event/<DM>/material` bei abgeschalteter Materialvermietung (Admin bzw. Materialanbieter; die Leitung leitet der Routen-Guard wie vor C1 auf `/dashboard`, sie hält MATERIAL nicht) | „Materialvermietung ist für diese Veranstaltung nicht aktiviert“; Admin mit „Apps einrichten“, Materialanbieter ohne Knopf | offen |
| C1-3a | Tiefer Link `/event/<DM>/timing/leitstand` als Leitung bei abgeschalteter Zeitnahme | Zustand „Zeitnahme ist für diese Veranstaltung nicht aktiviert“ mit „Apps einrichten“ → `/setup#apps` | 22.11. mit simulierter Antwort gesehen |
| C1-4 | Zeitnahme aus: geteilter Posten-Link im zweiten Browser | Gerät zeigt „Link ungültig“; nach Einschalten derselbe Link wieder gültig | API 22.11. an 8141 belegt (`timing/state` mit Posten-Token 200 → aus 401 → an 200; mit Konto 200); Gerät selbst offen |
| C1-5 | Anzeigen aus: geöffnetes Board per Geräte-Link | Board verliert die Verbindung bzw. zeigt beim nächsten Abruf „ungültig“; nach Einschalten wieder da | offen |
| C1-6 | Livestream aus: Szene in Wirecast/OBS | Szene leer/ungültig; nach Einschalten ohne neuen Link wieder da | offen |
| C1-7 | Materialvermietung aus: Verein öffnet den Meldeassistenten | keine Leihmaterial-Auswahl; vorhandene Anfragen bleiben (nach Einschalten wieder sichtbar) | API 22.11. an 8141 belegt (`registrationTemplate` der DM: 4 → 0 → 4 Materialbedarfe); Formular offen |
| C1-8 | Sprecher aus: `/speaker/event/<DM>` als Sprecher | Zustand „nicht aktiviert“ ohne Knopf | offen |
| C1-9 | Neue Veranstaltung anlegen | Dialog fragt „Apps dieser Veranstaltung“ ab (nichts vorgewählt, Regattabüro immer); danach Einrichten mit genau der Auswahl | ✓ Review 22.11.: „C1-Review Wegwerf“ (`09fad97e-…`) mit Zeitnahme + Anzeigen angelegt, Sprung auf Einrichten, `apps = [raceOffice, timing, boards]` |
| C1-10 | Zwei Schalter schnell nacheinander | beide Änderungen gespeichert (kein Zurückspringen des ersten) | offen |
| C1-11 | Ohne UPDATE EVENT (etwa Helfer-Koordination mit READ STAFF) auf Einrichten | Abschnitt Apps ohne Schalter | offen |
| C1-12 | Leitung schaltet Zeitnahme, Anzeigen oder Livestream ab | Rückfrage „<App> abschalten?“ nennt gültige Geräte-Links und offene Verbindungen (`GET /event/{id}/appUsage`); ohne Links keine Rückfrage; Abbrechen lässt die App an | Dialog 22.11. gegen 8139 gesehen – dort ohne die neue Route, also in der Fassung „ließ sich nicht prüfen“; Zählung nur im Backend-Test belegt, mit Zahlen offen (Jar `api-c1-review.jar`) |
| C1-13 | Zeitnahme-Konto bzw. Regie öffnet die Startseite der DM bei abgeschalteter Zeitnahme/Livestream | Weiterleitung nicht in die abgeschaltete App, sondern auf den Renntag | ✓ Review 22.11.: vor dem Fix landete die Zeitnahme auf `?tab=stations` mit „nicht aktiviert“ (Weiterleitung vor dem Laden der Apps), danach beide auf `?tab=schedule`; App-Umschalter ohne Zeitnahme; tiefer Link `?tab=stations` bzw. `/streamPanel` zeigt „… nicht aktiviert“ ohne Knopf |
| C1-14 | Sprecher aus: Auswahlseite `/speaker` | die Veranstaltung fehlt in der Liste | offen (nur Code) |


## Block B4b – Auftritt je Ausrichter (ADR-0126, 28.11.2026)

Testdaten: Lauf-DB `r2r_apps_b2` (Ausrichter A `ausrichter`, B „Review-Ausrichter B“ `review-b`), Belegkonten Präfix
`b4b0` (Leitung A bzw. B mit Job „Leitung des Ausrichters“ beim Ausrichter), veröffentlichte Veranstaltung von B
„B4b Schaufenster B“ (`b4b00000-…-e1`), Theme von B Primärfarbe `#c03060` mit Logo, Absender von B „Regattabüro B
(Oberfläche)“ / `buero-b@test.invalid`. Zweite Vorschau `b2-vorschau` (5180 → 8141).

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| B4b-1 | Installation mit einem Ausrichter (5179 → 8139): Startseite anonym, Ergebnisse der DM anonym, DM als Leitung und Admin | Farben, Logo und Startseite wie vor B4b; `GET /event/{id}/theme` des alten Backends 404 ⇒ Theme der Installation | 28.11. im Browser gesehen (Gast, Leitung, Admin; Primärfarbe `#4d9f85`, h1 und Inhalte wie vorher); Review 28.11. gegen 8139 mit B4b-Jar: Startseite, DM, Ergebnisse der DM (Gast), Board der DM, Helfer-App (Nachtregatta) ohne Fehler, `GET /event/{id}/theme` 200 ohne eigenes Theme |
| B4b-2 | Leitung B: `GET /organizer`, `GET/PUT /organizer/<A>` | eigener Ausrichter; A lesen/schreiben 403 | per API gegen 8141 gesehen; per Test |
| B4b-3 | Leitung B setzt Kurzadresse `ausrichter` | 409 `ORGANIZER_SHORT_NAME_TAKEN`, Meldung „schon vergeben“ | API gegen 8141 gesehen; Review 28.11.: Meldung „Diese Kurzadresse ist schon vergeben.“ in der Oberfläche (5180) gesehen, Formular blieb ungespeichert |
| B4b-4 | `/o/review-b` anonym, 375 px | Name, Logo, Farben von B, nur Veranstaltungen von B, kein waagrechtes Scrollen | gegen 8141 (Vorschau 5180) gesehen: h1 „Review-Ausrichter B“, Logo, Primärfarbe `#c03060`, Breite 375 = Seitenbreite |
| B4b-5 | `/o/ausrichter` anonym | Farben der Installation, laufende/kommende und vergangene Veranstaltungen getrennt | gegen 8141 gesehen |
| B4b-6 | `/o/gibtsnicht` | „Diesen Ausrichter gibt es nicht.“ | gegen 8141 gesehen (nach Korrektur) |
| B4b-7 | Leitung B öffnet ihre Veranstaltung in der Verwaltung | Rahmen und Inhalte in den Farben von B (Verwaltungs-Schicht darüber), Logo von B im Kopf | gegen 8141 gesehen (Primärfarbe `#c03060`) |
| B4b-8 | Leitung B: Seite „Ausrichter“, Absendername ändern, speichern | gespeichert, `GET /organizer` liefert den neuen Namen | gegen 8141 gesehen |
| B4b-9 | Leitung B: Erscheinungsbild mit Logo hochladen, danach „Auf die Installation zurücksetzen“ | Einstiegsseite und Veranstaltungen von B wechseln die Farben ohne Neuladen (Seite neu öffnen genügt); nach Zurücksetzen wieder Installation | Hochladen per API gesehen; Review 28.11.: „Auf die Installation zurücksetzen“ und „Theme speichern“ (Primärfarbe) im Formular gesehen (Bestätigungsdialoge, „eigenes“/„wie die Installation“), Logo danach wieder per API (8×8-PNG); Logo-Upload über die Dateiauswahl offen |
| B4b-10 | Mailvorlagen auf der Seite „Ausrichter“ (Leitung), Systemseite ohne Reiter „Mailvorlagen“ | Vorlagen von B bearbeitbar; alter Link `?tab=email-templates` fällt auf SMTP | Review 28.11. (5179, Leitung): Liste der Vorlagen auf `/organizer`, Vorschau „Anmeldebestätigung für Veranstaltung“ aufgeklappt; Bearbeiten/Speichern einer Vorlage und Systemseite offen |
| B4b-11 | Einladung ins Team von A bzw. B | Mail von B mit Absendername/Reply-To von B, von A wie die Installation | gegen 8141 in der Datenbank und `/api/dev/emails` gesehen; per Test |
| B4b-12 | Meldebestätigung, Rechnung, Urkunde einer Veranstaltung von B | Absender von B | per Test der einen Stelle (Kontext, Job mit Ausrichter); je Mailart in der App offen |
| B4b-13 | Passwort vergessen, Registrierung | immer Absender der Installation | per Test (Passwort im Kontext von B) |
| B4b-14 | Helfer-App mit gewählter Veranstaltung von B | Farben von B | Review 28.11. gegen 8141 gesehen (Start der Helfer-App, „Scannen“ in `#c03060`) |
| B4b-15 | Betreiber: WebDAV-Export mit Veranstaltung von B unter `X-Organizer: A` | 404; Kataloge im Export nur von A | per Test |
| B4b-16 | Kontextwechsel ohne Neuladen: Leitung B `/organizer` → Veranstaltung von B → `/organizer`; anonym `/o/review-b` → „Start“ | Logo/Farben von B nur in der Veranstaltung bzw. auf der Einstiegsseite, zurück sofort Installation | Review 28.11. gegen 8141 gesehen (Logo von B erscheint und verschwindet; Wechsel per Router, kein Neuladen) |
| B4b-17 | Absendername mit Zeilenumbruch bzw. Tab, Antwortadresse leer | 422; leer = wie die Installation (204) | Review 28.11. vor der Korrektur gegen 8141: CRLF wurde gespeichert; mit Review-Jar 422 bzw. 204 gesehen; per Test (`OrganizerAppearanceTest`) |
| B4b-18 | `GET /organizer/{id}/logo` eines SVG | `X-Content-Type-Options: nosniff`, CSP mit `sandbox`, `attachment` | per Test; Review 28.11. gegen 8141 mit Review-Jar: Kopfzeilen gesehen, Logo auf `/o/review-b` lädt weiter (8×8) |

## Block C3 – Bereiche „Ausrichter“ und „Plattform“ (ADR-0127, 28.11.2026)

Testdaten: Lauf-DB `r2r_apps_b2` (Ausrichter A `ausrichter`, B `review-b`), Betreiber-Konten `c3-betreiber@test.invalid`
(Admin, plattformweit) und `c3-betreiber-2@test.invalid` (im Nachtest auf B herabgestuft), neuer Ausrichter „Kieler
Testclub C3“ (`kieler-testclub-c3`, Leitung eingeladen: `c3-leitung-kiel@test.invalid`). Vorschau `b2-vorschau` (5180 →
8141). Ein Ausrichter: 5179 → 8139 (altes Backend, nur Oberfläche).

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| C3-1 | Ein Ausrichter (5179 → 8139): Admin und Wettkampfleitung öffnen die Verwaltung | kein Umschalter, keine Auswahl, Seite „Erscheinungsbild & Absender“ wie bisher; Wettkampfleitung: Vereine oben, Bereich „Ausrichter“ mit Konten, kein Bereich „Plattform“ | 28.11. im Browser gesehen (Admin `/organizer`, Leitung Dashboard); „Plattform › Ausrichter“ braucht das neue Backend (8139 kennt die Route nicht) |
| C3-2 | Betreiber, zwei Ausrichter, ohne Auswahl: `/organizer` | Auswahl „Für welchen Ausrichter arbeiten Sie?“ mit beiden Ausrichtern statt Fehlerseite | 28.11. gegen 8141 gesehen |
| C3-3 | Auswahl B, dann im Umschalter A | Seite zeigt B, danach A (Name, Kurzadresse), `organizer.selected` gesetzt | 28.11. gegen 8141 gesehen (Wahl im Umschalter per `element.click()`, Klick per Maus schloss das Menü im Pane) |
| C3-4 | Plattform › Ausrichter | je Ausrichter Kurzadresse mit Link, Zahl der Veranstaltungen (veröffentlicht), Leitung bzw. „eingeladen“ bzw. „keine Leitung“; „Gewählt“/„Wählen“ | 28.11. gegen 8141 gesehen, auch bei 375 px ohne waagrechtes Scrollen |
| C3-5 | Ausrichter anlegen mit Einladung der Leitung | Kurzadresse aus dem Namen vorgeschlagen; Karte „Leitung eingeladen“, erscheint im Umschalter ohne Neuanmeldung | 28.11. gegen 8141 gesehen (Formular per Skript gefüllt); Mail der Einladung nicht angesehen |
| C3-6 | Ausrichter anlegen mit „Vorlagen kopieren von A“ | Kataloge, Dokument-/Urkundenvorlagen, Mailvorlagen, Vorgaben bei neuem Ausrichter; Original unverändert | per Test (`OrganizerTemplateCopyTest`, `PlatformOrganizerTest`); C3-Review 28.11. gegen 8141 im Dialog angelegt („C3-Review Kopie“, Leitung `b3r-beobachter`) und per SQL geprüft: Kataloge, Dokument-/Urkundenvorlage mit Daten, Schrift und Platzhalter, Mailvorlage, Vorgaben Bankverbindung/Kontakt kopiert, jeder Fremdschlüssel zeigt auf die Kopie, neue Kennungen, Original unverändert |
| C3-7 | Kurzadresse eines anderen Ausrichters, zwei gleichzeitige Speichervorgänge | 409 „schon vergeben“, kein 500 | per Test (zwei echte Transaktionen); in der App offen |
| C3-8 | Konten › plattformweite Zuweisungen: zweiten Betreiber auf B herabstufen | Satz „wird dort zur Leitung des Ausrichters“; danach nur noch Leitung bei B; eigene Zeile ohne Knopf | 28.11. gegen 8141 gesehen (Dialog per Skript bedient), Datenbank geprüft |
| C3-9 | Systemkonto stuft den letzten persönlichen Betreiber herab | 409 `LAST_OPERATOR`, Zuweisung bleibt | 28.11. per API gegen 8141 gesehen; per Test (auch Konto-Dialog) |
| C3-10 | Konto-Dialog als Betreiber ohne Auswahl (zwei Ausrichter) | keine Rollenauswahl, Hinweis „erst Ausrichter wählen“; Server 400 statt Hochheben | Server per Test (`PlatformAssignmentTest`); Hinweis statt Rollenauswahl 28.11. gegen 8141 gesehen |
| C3-11 | Alte Adressen `/config?tab=organisation#worktypes`, `/role` | „Vorlagen: Helfer“ bzw. „Mitglieder & Rollen“ | 28.11. gegen 8141 gesehen |
| C3-12 | Menü „Veranstaltung ▾“ eines Betreibers bei zwei Ausrichtern | Veranstaltungen beider, nach Ausrichter gruppiert | 28.11. gegen 8141 gesehen |
| C3-13 | Wurzel `/` anonym, zwei Ausrichter mit Veröffentlichungen | Gruppen „Ausrichter“ und „Review-Ausrichter B“, je „Zur Seite des Ausrichters“ | 28.11. gegen 8141 gesehen; mit einem Ausrichter (8139) Startseite wie bisher, Gruppierung greift ohne `organizerId` nicht |
| C3-14 | Leitung eines Ausrichters: `/platform/organizers`, `GET /platform/assignment` | Weiterleitung bzw. 403 | per Test; C3-Review 28.11. per API gegen 8141: Wettkampfleitung B 403 auf alle fünf Plattform-Routen (auch mit `X-Organizer` B), 403 auf Ausrichter A mit `X-Organizer` A; Admin-Rolle nur an einer Veranstaltung 403 auch mit `?event=` |
| C3-15 | Rechnungen als Betreiber ohne Auswahl | Auswahl statt Fehler | 28.11. gegen 8141 gesehen |
| C3-16 | Daten (WebDAV) mit gewähltem Ausrichter | Satz nennt den Ausrichter; Export mit `X-Organizer` | Satz gegen 8141 gesehen (C3-Review 28.11. auch für B, Abrufe 200); Export selbst offen |
| C3-17 | Erscheinungsbild eines Ausrichters zurücksetzen | Rückfrage „… sehen danach aus wie die Installation“ | C3-Review 28.11. gegen 8141 gesehen (B, abgebrochen); Knopf der Rückfrage heißt noch „Auf Standard zurücksetzen“ |
| C3-18 | Plattformweite eigene Rolle nur mit Vereinsrechten (Kopie des Admin-Jobs) herabstufen | 409 `DEMOTE_WOULD_WIDEN`, Hinweis „… bekäme sie mehr, als sie hat“, Zuweisung bleibt plattformweit | per Test (`PlatformAssignmentTest`); C3-Review 28.11. gegen 8141 gesehen (Konto `c3r-demote-club`, Dialog per `element.click()`); vor der Korrektur hätte der Dialog „wird dort zur Leitung“ angekündigt |
| C3-19 | Zwei gleichzeitige Herabstufungen der letzten beiden Betreiber | die zweite 409 `LAST_OPERATOR`, ein Betreiber bleibt | per Test (zwei echte Transaktionen); in der App nicht nachstellbar |
| C3-20 | Betreiber, zwei Ausrichter ohne Auswahl: „Einladung anlegen“ | Hinweis „Rollen vergeben Sie, sobald …“ statt leerer Rollenauswahl, kein Abruf `GET /role` | C3-Review 28.11. gegen 8141 gesehen (Netzwerkliste ohne `/role`) |
| C3-21 | Ein Ausrichter (8139): Admin, Wettkampfleitung, Meldestelle, Sprecher, nur DM, Vereinsvertreter öffnen die Verwaltung | Seitenleiste je Rolle wie vor C3 (nur neu geordnet); alte Adressen `/config?tab=…`, `#worktypes`, `/role` leiten um; Konto-Dialog ohne Änderung ändert keine Zuweisung | C3-Review 28.11. gegen 8139 gesehen; Speichern ohne Änderung ist im Dialog gesperrt, per API mit demselben Rumpf geprüft (Zuweisungen vorher/nachher gleich) |

## Block „Entscheidungen 28.11.“ – Konto-Mails, Mailvorlagen, WebDAV (ADR-0128, 28.11.2026)

Testdaten: Lauf-DB `r2r_apps_b2` (drei Ausrichter: A `ausrichter`, B `review-b` mit Absender, `kieler-testclub-c3`),
Konto `e28-sprecher-b@test.invalid` (nur Job Sprecher bei B, Sitzung per SQL). Vorschau `b2-vorschau` (5180 → 8141).

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| E28-1 | Ein Ausrichter mit Absender: Registrierung, Passwort zurücksetzen, Vereinsfreigabe | Absendername, Antwortadresse und Vorlage des Ausrichters | per Test (`AccountMailSenderTest`); in der App offen (Registrierung und Passwort verlangen das Captcha) |
| E28-2 | Zwei Ausrichter, kein Kontext: dieselben drei Mails | Absender und Vorlage der Installation | per Test; in der App offen (Captcha) |
| E28-3 | Passwort zurücksetzen im Kontext von B | Absender und Vorlage von B | per Test; unangemeldet ohne Kontext nicht auslösbar (`X-Organizer` zählt dort bewusst nicht) |
| E28-4 | Betreiber ohne Kontext lädt bei genau einem Ausrichter ein | Absender des Ausrichters, Rolle bei ihm; bei zwei Ausrichtern 400 `ORGANIZER_REQUIRED` | per Test (`OrganizerMailSenderTest`) |
| E28-5 | Sprecher (nur READ TEMPLATE) bei B: `GET`, `PUT`, `DELETE /email/templates`; `GET /organizer` | 403, 403, 403; 200 | per Test; 28.11. per API gegen 8141 gesehen |
| E28-6 | Derselbe Sprecher öffnet „Erscheinungsbild & Absender“ (`/organizer`) | Seite nur lesend, kein Abschnitt Mailvorlagen, kein Abruf von `/email/templates`, kein 403 | 28.11. gegen 8141 gesehen (Netzwerkliste: nur `/login`, `/organizer`, öffentliche Listen; Konsole nur die bekannten 404 auf `theme.json`) |
| E28-7 | Migration V202611281300/1310 auf einer DB mit altem Auftrag ohne Ausrichter | Auftrag gehört dem ersten Ausrichter, Spalte not null | per Test (`WebDAVExportOrganizerMigrationTest`); auf `r2r_apps_b2` eingespielt (dort gab es keinen alten Auftrag) |
| E28-8 | WebDAV-Statusliste als Betreiber mit `X-Organizer` A bzw. B | nur Aufträge des gewählten Ausrichters | per Test (`OrganizerB4aGapsTest`); C3-Review 28.11. per API gegen 8141: ohne Kopfzeile 400 `ORGANIZER_REQUIRED`, mit A bzw. B je 200 (keine Aufträge vorhanden) |
| E28-9 | Zwei Ausrichter: Registrierung mit Wettkämpfen einer Veranstaltung von B | Absender, Antwortadresse und Vorlage von B | per Test (`AccountMailSenderTest`, C3-Review); in der App offen (Captcha) |

## Block C4 – Person und Konto verbinden (ADR-0129, 28.11.2026)

Testdaten: Lauf-DB `r2r_apps_b2`, Verein „DM-Verein 1“ (Vertretung `verein@material.test`), Person Annika Brodersen
(`5eed0001-0030-…-a5`, E-Mail auf `c4-annika@test.invalid` gesetzt, gemeldet zu „r1test Meldeprobe“), Konten
`c4-athlet@test.invalid` und `c4-fremd@test.invalid` (nur USER, Sitzungen per SQL, Tokens nur im Arbeitsordner).
Vorschau `b2-vorschau` (5180 → 8141).

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| C4-1 | Verein: Person › Menü „Verbindung mit Konto“ › „Einladen“ | Zustand „Eingeladen am … an <Adresse>; gilt bis …“; Mail unter `/api/dev/emails` an die Adresse der Person mit Link `/personLink/<token>` | 28.11. gegen 8141 gesehen (Dialog „Nicht verbunden“ → „Eingeladen am 28.11.2026 an c4-annika@test.invalid; der Link gilt bis 05.12.2026“; Mail in der Dev-Ansicht) |
| C4-2 | Einladung an eine Adresse mit und ohne Konto | gleiche Antwort, gleiche Mail; der Verein erfährt nichts über Konten | per Test (`ParticipantLinkServiceTest`) |
| C4-3 | Link ohne Anmeldung öffnen | Anmelden (zurück auf den Link) oder Konto anlegen; nichts verbunden | 28.11. gesehen (Anmelden-Link mit `redirect=/personLink/…`) |
| C4-4 | Link angemeldet öffnen › „Verbinden“ | Vorschau Person + Verein, Satz zur Wirkung; danach „Verbunden“, Verein sieht „Verbunden seit …“ | 28.11. gesehen (Sitzung per SQL, kein Passwort) |
| C4-5 | Konto › „Meine Personen“ › „Mein Event: <Veranstaltung>“ | Mein Event der Person ohne Code (`?tab=my-event&person=…`) | 28.11. gesehen (r1test Meldeprobe, zwei Meldungen ohne Lauf); 375 px ohne Querscrollen |
| C4-6 | Fremdes Konto ruft `…/my-event/linked/<Person>` | 404 wie ein unbekannter Code | per Test; 28.11. per API: fremd 404, eigenes 200, anonym 401 |
| C4-7 | Konto löst in „Meine Personen“ | Mein Event mit `?person=` zeigt „nicht (mehr) verbunden“, Verein sieht „gelöst am …“ | 28.11. gesehen (Rückfrage, Hinweis in Mein Event; Zustand RELEASED per API) |
| C4-8 | Verein löst bzw. zieht Einladung zurück | Zugang endet sofort; alter Link 404 | per Test; 28.11. Lösen durch den Verein gesehen („Verbunden seit“ → „gelöst am“), danach Mein Event 404 und alter Link 404 per API; Zurückziehen nur per Test |
| C4-9 | Zweite Person desselben Vereins mit demselben Konto bestätigen | 409, Hinweis „schon mit einer anderen Person verbunden“ | per Test |
| C4-10 | Neuregistrierung über den Link (Captcha) | Konto anlegen, bestätigen, Link erneut öffnen, verbinden | per Test belegt nur die Bestätigung mit einem neuen Konto; in der App nicht gesehen (Captcha, Passwort) |
| C4-11 | Selbstregistrierung mit Jahrgang und Geschlecht | Person entsteht verbunden (`SELF_REGISTRATION`) und steht in „Meine Personen“ | per Test; in der App nicht gesehen (Captcha) |
| C4-12 | Leitung eines Ausrichters öffnet die Personenliste eines Vereins | nur Personen mit Meldung zu Veranstaltungen ihres Ausrichters | per Test (`OrganizerListSeparationTest`) |
| C4-13 | Kasse eines Ausrichters: Meldemaske eines Vereins (`…/participant/event`, `/search`) | 403; Leitung/Meldestelle 200 | per Test |
| C4-14 | Bestand: Migration V202611281400 | eindeutige Selbstregistrierungs-Spuren verbunden, Mehrdeutiges nicht | per Test (`ParticipantLinkMigrationTest`); Lauf-DBs: 0 Personen mit E-Mail, nichts zu verbinden |
| C4-15 | Review (8139, ein Ausrichter): Meldestelle legt in der DM eine Meldung für DM-Verein 1 an | Personenauswahl zeigt den ganzen Vereinsbestand (68), nicht nur Gemeldete | 28.11. gesehen (Dialog „Anmeldung anlegen“, M1, 68 Optionen; nicht gespeichert); per API Leitung/Meldestelle 68, Kasse 403, `a3-nur-dm` 68 |
| C4-16 | Review: Vereinsseite DM-Verein 1 aus Sicht Leitung/Meldestelle/Kasse | 9 Personen (nur Gemeldete), kein Menüeintrag „Verbindung mit Konto“; Admin und eigener Verein sehen 68 | 28.11. gesehen (Leitung: 9 Zeilen, Menü nur „Weitere Vereine verwalten“); Zahlen per API |
| C4-17 | Review: Ablauf mit Vereinskonto Flensburg (Einladen) und Vereinskonto Kiel (Bestätigen) auf 8139 | Einladen → Link → Verbinden → Meine Personen → Mein Event → Lösen; danach „nicht (mehr) verbunden“ | 28.11. gesehen bei 375 px (Merle Petersen, Nachtregatta); E-Mail an der Person danach wieder entfernt, Verbindungszeilen gelöscht |
| C4-18 | Review: vierte Einladung derselben Person binnen zehn Minuten | 429; andere Person desselben Vereins unberührt | per Test (`ParticipantLinkInviteRateLimitTest`); in der App nicht gesehen (Jar mit dem Fix läuft nicht auf 8139) |

## Block S – Abschluss-Durchlauf 28.11.

Eine ganze Regatta auf 8139 (Ablauf und Befunde im Protokoll `2026-11-21-regatta-durchlauf-protokoll.md`, Abschnitt
„Abschluss-Durchlauf 28.11.2026“). Im Browser belegt: Anlage mit App-Auswahl, Team, Planung, Veröffentlichen, Meldungen
zweier Vereine, Meldeschluss, Nachmeldung, Abmeldung, Fixierung, Runden, Ummeldung, Zeitplan, Zeitnahme mit Geräte-Links
(Start mit Sequenz, Ziel), Beenden, Ergebnis-Freigabe (öffentliche Liste, Board, Sprecher, Stream), Ergebnis-PDFs
(Status 200, Inhalt nicht angesehen), Rechnungen, Erscheinungsbild und Absender, Mitglieder & Rollen, Vorlagen, Konto
nur an der Veranstaltung, alte Adressen, Person–Konto verbinden und lösen, App abschalten und einschalten. Nicht
gesehen: Folgerunde, Siegerurkunde M1x, Mein Event vor der Freigabe, Check-in in der Helfer-App, Rechnung für
Nachmeldungen.

Nach den Korrekturen offen nachzuklicken (Backend erst nach dem Tausch auf `api-final.jar`):

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| S-2 | Meldestelle öffnet `/event/<id>?settings=raceOffice.registrations` | Weiterleitung auf Meldungen, Fläche „Meldungen“ offen | 28.11. im Browser gesehen (Vite, Arbeitsbaum) |
| S-3 | Kasse öffnet `/event/<id>?settings=raceOffice.cash` | Fläche offen, Abschnitt „Kasse“ oben | 28.11. im Browser gesehen |
| S-4 | Planung › Wettkampf anlegen bei leerem Katalog der Wettkampf-Vorlagen | leerer Zustand „Noch keine Wettkampf-Vorlage angelegt“, Weg nur mit Recht beim Ausrichter | 29.11. im Browser gesehen (Durchlauf 3) |
| S-6 | Vereinskonto: Meldeassistent › Einzelwettkämpfe › Wettkampf mit Zusatzgebühr ankreuzen | keine Warnung „Cannot update a component …“ in der Konsole | 29.11.: Warnung trat beim Melden nicht auf; mit optionaler Zusatzgebühr weiter offen |
| S-7 | Renntag mit einem Lauf ohne Slot und einer noch nicht angelegten Runde | Band „1 von 2 nicht verplanten Läufen aufrufbar“, Tabelle 2 Zeilen | 29.11. im Browser gesehen (Durchlauf 3) |
| S-8 | Leitstand › Einrichten › Profile | Hinweis nennt Abläufe/Grundlagen; Felder „Profil für …“ | 29.11. im Browser gesehen (Durchlauf 3) |
| S-9 | Sprecher vor der Freigabe eines beendeten Laufs | „⏳ Beendet · noch nicht freigegeben“, im Programm „⏳ nicht freigegeben“; nach Freigabe „✓ Beendet“ | 29.11. im Browser gesehen (Durchlauf 3) |
| S-10 | Szene mit Grafik „Ergebnis“ (AUTO), Freigabe Minuten nach dem Beenden | Ergebnis kommt mit der Freigabe für die eingestellte Dauer auf Sendung | 29.11. im Browser gesehen: Freigabe 3½ Minuten nach dem Beenden, Grafik rund 30 s auf Sendung |
| S-14 | Admin › Daten › Daten importieren ohne erreichbaren WebDAV-Server | Dialog zeigt „Der WebDAV-Server antwortet nicht …“, Server 502 `WEBDAV_UNREACHABLE` | per Test (`WebDAVImportOptionsHttpIT`); am Endstand per Abruf 28.11.: 502 mit Meldung statt 500 mit Stapel (dort „Ordner nicht lesbar“, der Server war erreichbar); Dialog in der App offen |
| S-15 | Plattform › Ausrichter ohne Leitung | „Noch niemand mit der Rolle ‚Leitung des Ausrichters‘“ | 29.11. im Browser gesehen (Durchlauf 3) |
| S-16 | Mein Konto › Meine Personen, Bestätigungsseite `/personLink/<token>` | Anrede „Sie“ | 29.11.: „Meine Personen“ gesehen; Bestätigungsseite `/personLink/<token>` offen |
| S-17 | Verein › Person bearbeiten, E-Mail leeren | `participant.email` ist NULL | 29.11. im Browser gesehen: `participant.email` ist NULL |
| S-18 | Person nur per Ummeldung im Boot, verbunden | „Meine Personen“ bietet „Mein Event“ dieser Veranstaltung an | per Test; in der App offen |
| S-19 | Zeitnahme aus, Sprecher öffnen | kein Feld „Zeitnahme“, keine Abrufe `timing/*` | 28.11. im Browser gesehen (Endstand): mit Zeitnahme Feld „Zeitnahme“ mit Startsequenzen und Zieleinlauf, nach dem Abschalten ohne; die Abrufe `timing/*` nicht einzeln gezählt |
| S-20 | Posten-Link offen, Zeitnahme ab- und wieder einschalten | „Die Zeitnahme ist … abgeschaltet“ statt „Sitzung abgelaufen“; nach dem Einschalten binnen etwa 30 s wieder bereit ohne Neuladen | 29.11.: im Durchlauf 3 zeigte der Posten weiter „Sitzung abgelaufen“ (D-3); nach der Korrektur `27e209c7` im Browser gesehen: Hinweis „Die Zeitnahme ist … abgeschaltet“, Chip „Abgeschaltet“, nach dem Einschalten nach 27 s ohne Neuladen „Verbunden“ |

## Block T – Einstellungen auf einer Seite, Arbeitsplätze im eigenen Fenster (ADR-0131, ADR-0132, 28.11.2026)

Gebaut in den Stufen E1–E4, W1, W2 mit Schlussreview. Die Zeilen S-2 und S-3 aus Block S gelten in neuer Form: Die
alten Adressen `?settings=…` öffnen keine Seitenfläche mehr, sondern leiten auf die Einstellungsseite.

Im Browser belegt (Vorschau auf 5179 gegen 8139, Veranstaltung „Abschlussregatta 28.11.“, für Material die DM):

- **Einstellungsseite je Rolle:** Leitung, Kasse, Beobachter, Konto nur an der DM (Stufe E2); Meldestelle,
  Schiedsrichter, Sprecher, Helfer, Materialanbieter (Schlussreview): Zahnrad ja/nein, sichtbare Gruppen und
  Abschnitte, kein 4xx, je ein Schreiben mit Rückstellung, ein nicht sichtbarer Abschnitt per Adresse.
- **Alte Adressen:** `/setup`, `?settings=raceOffice.cash`, `?settings=referee&pane=device`, `?settings=timing`,
  `?tab=settings`, `?tab=stations`, unbekannte Kennungen (Leitung, Kasse, Meldestelle, Beobachter, Helfer).
- **Speichern:** Feld unverändert verlassen (kein Schreiben), Esc (keines), geändert verlassen (eines), Abschnitt
  gewechselt mit Fokus im geänderten Feld (eines, Wert nach Neuladen da), Prüfung ändern ohne Knopf (eines).
- **Maße bei 1440 × 900:** längster Abschnitt „Dieses Gerät“ rund 1300 px, „Meldungen“ 380 px, „Kasse“ 621 px;
  höchste Schalter-Zeile je Abschnitt 54–71 px. Bei 375 px kein seitlicher Überlauf (Seite, Listen, Suche,
  Ausrichter-Seiten, Köpfe der Arbeitsplätze).
- **Suche:** Stichwort („Deadline“), Umlaut-Ersatz („veroeffentlicht“), Sprung mit Hervorhebung, dieselben Treffer
  im Schnellsprung; Kasse, Meldestelle und Schiedsrichter finden nur Eigenes.
- **Ausrichter:** drei Seiten; Speichern je Feld (zwei PUT 204 für Setzen und Leeren), ungültige Kurzadresse wird
  nicht geschickt und nennt den Grund, Esc verwirft; zwei Felder direkt nacheinander behalten beide Werte; Sprecher
  (nur READ TEMPLATE) liest zwei Seiten, kein Menüpunkt „Mailvorlagen“, `/organizer/mails` leitet weg.
- **Arbeitsplätze im echten Chrome (Leitung):** „Leitstand öffnen“ öffnet einen zweiten Tab mit festem Namen; ein
  zweiter Klick öffnet keinen dritten, lädt nicht neu (Marke im Fenster überlebt) und holt den Tab nach vorn; nach
  einem Neuladen der Hauptanwendung wird das Fenster wiedergefunden; „Zeitnahme einrichten“ öffnet „Einrichten“,
  „Leitstand öffnen“ danach schaltet dasselbe Fenster in den Betrieb; „Schließen“ schließt den Tab.
- **Köpfe:** Leitstand, Regie, Sprecher, Posten-Seite mit derselben Reihenfolge rechts, kein Rückpfeil; Zahnrad
  schaltet „Einrichten“/„Fertig“ bzw. öffnet den Sprecher-Dialog; direkt aufgerufen führt „Schließen“ auf die
  Startseite; Regie- und Zeitnahme-Konto landen im selben Fenster im Arbeitsplatz und sehen das Konto-Menü.
- **Kein Rahmen unter dem Arbeitsplatz:** Leitstand, Regie, Posten-Seite ohne Kopf- und Seitenleiste der
  Hauptanwendung im Zugänglichkeitsbaum.

Offen nachzuklicken:

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| T-1 | Safari und Firefox: Arbeitsplatz aus dem Umschalter öffnen, zweiter Klick, „Schließen“ | wie in Chrome: ein Fenster je Arbeitsplatz, kein Neuladen, Fenster schließt | offen |
| T-2 | Mittelklick bzw. Strg-Klick auf einen Arbeitsplatz-Link, dort „Schließen“ | neuer Hintergrund-Tab; „Schließen“ führt auf die Startseite | offen |
| T-3 | Browser mit Popup-Sperre | der Link mit Ziel-Fenster öffnet trotzdem | offen |
| T-4 | Eigene Rolle nur mit APP_TIMING (ohne UPDATE TIMING) an einer Veranstaltung | Startseite führt auf die Posten-Seite im selben Fenster, Konto-Menü statt „Schließen“, kein „Auf Gerät teilen“ | nur per Test (`eventApps.test.ts`); keine Rolle der Vorschau ist so geschnitten |
| T-5 | Leitstand › Geräte: „Erfassung öffnen“, „Startbildschirm“, „Mobile Erfassung“ | je ein neues Fenster | Ziele geprüft, Fenster nicht gesehen |
| T-6 | Zeitnahme abschalten, Leitstand per Adresse öffnen | Rahmen mit Hinweis „App nicht aktiviert“ | nur per Test (`frameLogic`) |
| T-7 | Ausrichter: Kurzadresse eines anderen Ausrichters eintragen | Zeile zeigt „schon vergeben“ und die gespeicherte Adresse | offen (ein Ausrichter in der Vorschau) |
| T-8 | Meldeschluss vor „Meldung ab“ setzen | der Satz unter dem Meldezeitraum nennt den Widerspruch (der Server weist ihn nicht ab) | Logik per Test; Ablehnung nur simuliert |
| T-9 | Info-Symbol einer Zeile per Tastatur öffnen und schließen | Popover mit „Wirkt auf“ und „Mehr dazu“, Fokus kehrt zurück | offen |
| T-10 | Englisch und Dänisch: Einstellungsseite, Ausrichter-Seiten, Köpfe der Arbeitsplätze | Texte passen, nichts abgeschnitten | offen; Dänisch nicht gegengelesen |
| T-11 | Material an einer Veranstaltung mit aktiver Materialvermietung als Leitung: Apps-Zeile, Abschnitt „Anbieter“ | Texte und Liste wie beschrieben | Anbieter als Konto nur an der DM gesehen, Apps-Zeile nicht |
| T-12 | Sprecher-Board ohne Anmeldung öffnen, „Schließen“ | führt auf `/speaker` | offen |
| T-13 | Leitstand der Helfer-App (`/app/timing/leitstand`) | neuer Kopf, „Schließen“ führt zur Postenwahl | offen |
| T-14 | Suche „Veranstaltungstage“ an einer Challenge bzw. „Selbst einreichen“ an einer Regatta | Treffer öffnet den Abschnitt, die Zeile fehlt dort (Katalog kennt den Typ nicht) | bekannt, offen ob gewünscht |

## Block U – Absicherungs-Paket 29.11.2026

Stand `main` nach der Einstellungsseite, geprüft und korrigiert (Befunde und Ursachen: Korrekturliste und
Durchlauf-Protokoll der Session; Commits `f2f15f67`, `27e209c7` bis `3b6c1dc2`).

Belegt:

- **Backend:** `clean package` „Tests run: 2220, Failures: 0, Errors: 0, Skipped: 0“ (nach der Korrekturrunde), alle
  17 `*HttpIT`-Klassen „Tests run: 56“ (vor der Korrekturrunde; sie berührte keine davon).
- **Docker-Verbund des Endstands** (eigener Probelauf, getrennt vom laufenden Verbund): Bau beider Images, 166
  Migrationen auf leerer Datenbank, Healthcheck, Anmeldung des gesäten Admins über die API, Rückfall der Oberfläche
  für `/o/…`, `/event/…/settings/…`, `/organizer/…`, `/platform/…`, `/personLink/…`, `/app/…`; im Produktions-Build im
  echten Chrome: Einstellungsseite, ein Schalter gespeichert, Leitstand im eigenen Fenster mit stehender Verbindung.
- **Regatta-Durchlauf 3** („Regatta 29.11.“): Anlage, alle Einstellungen über die Einstellungsseite, Team, Planung,
  Meldungen zweier Vereine, Nachmeldung, Abmeldung, Ummeldung, Fixierung, Runden, Zeitnahme über Geräte-Links,
  **Folgerunde**, Freigabe (Sprecher, öffentliche Liste, Mein Event, Board, Stream-Grafik), Regie im „Einrichten“,
  Zeitnahme ab- und einschalten, Rechnungen samt **Rechnung für die Nachmeldung** (PDF inhaltlich gelesen),
  Siegerurkunden, Ergebnis- und Startlisten als PDF, Helfer-App mit **Check-in per Handeingabe**; Rollen Meldestelle,
  Kasse, Schiedsrichter, Sprecher, Beobachter ohne 4xx.
- **Nach der Korrekturrunde am neu gestarteten Backend:** Sprecher-Feed liefert überfällige, nicht aufgerufene Läufe;
  ein Freitext als Band-Code wird abgewiesen (422).
- **Englisch und Dänisch:** 824 geänderte oder neue Schlüssel gegen Deutsch gelesen, 82 bzw. 127 korrigiert.

Offen nachzuklicken:

| Nr. | Schritt | Erwartung | Stand |
|---|---|---|---|
| U-1 | Kasse › „Rechnungen erstellen“ mit gesetztem Zahlungsziel | Dialog nennt das Datum statt des 14-Tage-Standards | nur per Test; in der App waren beide Einträge gesperrt |
| U-2 | Schichtplan › Schicht anlegen und speichern | Titel „Schicht anlegen“, Meldung „angelegt“; Bearbeiten einer bestehenden Schicht unverändert | Titel gesehen, Speichern nicht |
| U-3 | Durchführung bei interner Zeitnahme, Menü eines Laufs | kein „Ergebnis von RaceClocker holen“ | nur per Test |
| U-4 | Startanzeige eines Postens (Geräte-Link ohne Sitzung) bei abgeschalteter Zeitnahme | Chip „Abgeschaltet“ und der Hinweis der Erfassung; nach dem Einschalten ohne Neuladen wieder „Verbunden“ | 29.11. im echten Chrome gesehen: nach 5 s „Abgeschaltet“, nach dem Einschalten nach 20 s „Verbunden“ |
| U-5 | Wettkampf aus einer Vorlage mit Platzvergabe „Gleichgestellt“ in der letzten Runde | alle Boote Platz 1 (so gewählt); die Vorlage „Nur Finale“ der Vorschau stand so und ist richtiggestellt | Daten, kein Codefehler; Frage, ob die Auswahl warnen soll |
| U-6 | Englisch und Dänisch in der Oberfläche; neun Stellen „bitte von einem Muttersprachler prüfen“ | Texte passen, nichts abgeschnitten | offen |
| U-7 | Zwei Ausrichter nebeneinander (zweites Test-Backend mit vier Ausrichtern) | getrennt je Ausrichter, kein Zugriff auf Fremdes | 29.11. im Browser gesehen: Betreiber wechselt A ↔ B (Stammdaten, Erscheinungsbild, Mailvorlagen je Ausrichter); eigene Primärfarbe bei B wirkt auf `/o/review-b` und seine Veranstaltungsseite, nicht auf A und nicht auf die Verwaltung; Listen und Kataloge zeigen nur Eigenes; Server weist jeden Zugriff auf Fremdes mit 403 ab. Gefunden und behoben (`bb2e133d`): Die Oberfläche zeigte der Leitung von A an der Veranstaltung von B alle Bedienelemente – jetzt nur die öffentliche Sicht, Leitstand „Nicht berechtigt“ |
| U-8 | Board-Link einer Veranstaltung von B ohne Sitzung | Board im Erscheinungsbild von B | lädt; ob die Farbe von B ankommt, war nicht zu erkennen |
| U-9 | `GET /api/ratingCategory?event=<fremde Veranstaltung>` | liefert die Wertungskategorien aller Ausrichter (die Route ist öffentlich); die übrigen Kataloge antworten 403 | bekannt, Frage an den Besitzer |
| U-10 | Veranstaltungsliste beim Laden | Ladezustand statt „Noch keine Einträge vorhanden.“ | 29.11. behoben (Abruf gilt von Anfang an als laufend) und im echten Chrome gemessen: Leertext erscheint nie, Zeilen nach rund 1 s |
