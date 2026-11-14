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
| A1-26 | Schmal 768 px (Admin, Meldungen) | Kopfleiste: Menü, „DM Coastal Rowing 2026 ▾", „Regattabüro ▾", Zahnrad, Lupe; kein waagerechtes Scrollen | belegt |
| A1-27 | Telefon 375 px (Admin) | Startseite ohne Menü-Knopf, Name gekürzt, App-Umschalter als Symbol, Zeilen mit Knopf darunter; Bereiche über den Menü-Knopf; kein waagerechtes Scrollen auf Startseite, Renntag, Posten, Material, Dashboard | belegt |
| A1-28 | Jobs Zeitnahme, Schiedsrichter, Sprecher, Meldestelle, Kasse, Helfer mit eigenem Konto | je nur ihre App(s); Zeitnahme sieht Posten und Mobile Erfassung, Schiedsrichter landet im Dashboard | bestanden mit Einschränkung (Review 14.11.2026, Einzelfälle A1-31 bis A1-39); Kasse landet in „Meldungen", nicht in „Kasse" |
| A1-29 | Schnellsprung „Renntag" tippen | Treffer „Regattabüro › Renntag" | nicht gelaufen |
| A1-30 | Konsole während A1-05 bis A1-27 | keine neuen Fehler | belegt mit Einschränkung: nur die bekannten 404 auf `/static/theme.json` und zwei MUI-X-Hinweise (DataGrid `rowCount`, Höhe 0) – nicht auf ihre Herkunft geprüft |
| A1-31 | Wettkampfleitung, gemerkte Testveranstaltung, `/` | Startseite mit sieben Apps (ohne Materialvermietung, ohne Verein), App-Umschalter, Zustandszeilen wie A1-05; Renntag, Planung, Meldungen, Ergebnisse, Kasse, Dashboard öffnen ohne Fehlermeldung | bestanden mit Einschränkung (Review 14.11.2026): Kasse meldet `404 …/invoicingInfo` (keine Rechnungsdaten hinterlegt, nicht A1); Materialvermietung fehlt, obwohl Design 5.4 sie der Wettkampfleitung gibt (B3) |
| A1-32 | Meldestelle, `/` | direkt in Regattabüro › Meldungen, Seitenleiste nur „Meldungen", Zahnrad „Einstellungen: Regattabüro", kein Umschalter | bestanden (Review 14.11.2026) |
| A1-33 | Kasse, `/` | Regattabüro mit Meldungen · Kasse | bestanden mit Einschränkung (Review 14.11.2026): Landung in „Meldungen" (erster Bereich), Design 5.4 nennt für die Kasse „Kasse" |
| A1-34 | Schiedsrichter, `/`; dann `?tab=schedule` | direkt im Dashboard, Seitenleiste „Dashboard", kein Zurück-Pfeil, kein Zahnrad; `?tab=schedule` führt ebenfalls ins Dashboard | bestanden (Review 14.11.2026); der frühere lesende Zeitplan ist für diese Rolle weg (ADR-0112, Konsequenzen) |
| A1-35 | Zeitnahme, `/` | direkt in Zeitnahme › Posten (Tabelle lädt), Seitenleiste Posten · Mobile Erfassung, kein Leitstand | bestanden (Review 14.11.2026) |
| A1-36 | Sprecher, `/` | Startseite mit Anzeigen („1 Board") und Sprecher, Umschalter „Deine Apps" | bestanden (Review 14.11.2026) |
| A1-37 | Regie, `/` | direkt in Livestream › Szenen, Seitenleiste Regie · Szenen | bestanden (Review 14.11.2026) |
| A1-38 | Helfer (Check-in), `/` | Startseite mit der App Helfer und „Helfer-App öffnen" (neues Fenster), keine Weiterleitung | bestanden nach Korrektur (Review 14.11.2026; vorher Weiterleitung `/app/scan` → `/app/login`) |
| A1-39 | Eigene Rolle nur READ EVENT GLOBAL, `/`; dann `?tab=competitions` | Startseite „Für diese Veranstaltung hast du keine App" mit Verweis auf die öffentliche Seite; der Reiter fällt auf die Startseite | bestanden (Review 14.11.2026); vorher sah die Rolle fast alles lesend (ADR-0112, Konsequenzen) |
| A1-40 | Admin öffnet `/event/<unbekannte id>` direkt | Fehlermeldung „gibt es nicht …", gemerkte Veranstaltung bleibt | bestanden nach Korrektur (Review 14.11.2026; vorher stille Umleitung in die Liste) |
| A1-41 | Admin, Materialvermietung mit `?provider=`, Bereich wechseln, Zahnrad, Flotte | Anbieter bleibt gewählt, Links tragen `provider` | bestanden nach Korrektur (Review 14.11.2026; vorher „Bitte zuerst einen Anbieter auswählen") |
| A1-42 | Admin in Regattabüro › Renntag, „Veranstaltung ▾" → andere Veranstaltung | Renntag der anderen Veranstaltung, gemerkte Veranstaltung wechselt | bestanden nach Korrektur (Review 14.11.2026; vorher Startseite) |
| A1-43 | Schiedsrichter-Zahnrad in einer Challenge-Veranstaltung | „Prüfungen verwalten" sollte fehlen (der Betrieb blendete es aus) | nicht gelaufen; im Code fehlt die Ausnahme (offen für C1) |
| A1-44 | Zurück-Knopf des Browsers nach einer Weiterleitung (`/` → Veranstaltung → App) | führt vor `/` zurück, keine Schleife | nicht gelaufen (Weiterleitungen nutzen `replace`, nur im Code geprüft) |
