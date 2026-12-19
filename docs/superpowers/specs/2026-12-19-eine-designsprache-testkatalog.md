# Testkatalog: Eine Designsprache (ADR-0134)

Stand 19.12.2026, Zweig `claude/ready2race-ui-ux-redesign-2117bc`. Belegt ist, was in der laufenden App am
Wegwerf-Stack gesehen wurde (Chromium-Pane, 1211 px und 375 px). Alles unter „Offen“ ist **nicht verifiziert**.

## Im Browser belegt

| Nr. | Fall | Ergebnis |
|---|---|---|
| V1 | Schiedsrichter-Dashboard, Leitstand, Posten-Seite, Posten „Ziel“, Startanzeige im Touch-Theme | Karten, Rahmen, 600er Überschriften; Laufname und Uhrzeit groß |
| V2 | Verwaltung dunkel, Dashboard und Leitstand geöffnet | Arbeitsplatz hell und lesbar, Rahmen dunkel |
| V3 | „Lauf beenden“ am Steg mit offenen Ergebnissen, Auswahl DNF | Dialog mit großen Knöpfen, Rückgängig-Zähler, Lauf beendet |
| V4 | Verein: „Meine Meldung“ ohne Meldung, Meldezeitraum offen | Karte mit Meldeschluss, Resttagen, „Meldung starten“ |
| V5 | Verein: Assistent, Team melden, zwei Personen wählen, „Meldung absenden“ | „Meldung abgesendet“, danach Karte „Ihr Verein ist gemeldet“ mit 1 Meldung, 2 Teilnehmenden |
| V6 | Assistent bei 375 px und im Dunkelmodus | kein waagerechtes Scrollen, lesbar |
| V7 | Verein: gemeldet, Meldezeitraum nicht festgelegt | Karte ohne Hauptaktion, „Details ansehen“ |
| V8 | Öffentlich: Start, Anmeldung, Ergebnisse (1211 px), Start bei 375 px | ein Kopf, keine Seitenleiste, zwei Reiter auf dem Handy |
| V9 | Helfer-App bei 375 px: Anmeldung, Veranstaltung wählen, Scannen, Einstellungen | Karten-Zeilen, ein Seitenkopf |
| V10 | Veranstaltungsliste mit Datum, Ort, zweizeiliger Beschreibung; Meldungen, Kasse | Text und Symbole auf einer Höhe |
| V11 | Renntag: Chips „Läuft · 36 Tage“, „Überfällig · 36 Tage“ | lesbare Dauer statt Minuten |

## Offen

| Nr. | Fall | Erwartung |
|---|---|---|
| O1 | Verein: Meldung über ⋮ › „Meldung löschen“ | gleiche Rückfrage wie in der Tabelle, danach Karte „noch nicht gemeldet“ |
| O2 | Verein: Phasen Nachmeldung und geschlossen | Satz mit Datum, in der Nachmeldung Hinweis auf Nachmeldegeld, geschlossen ohne Hauptaktion |
| O3 | Assistent mit 23 Wettkämpfen (DM, Verein mit passenden Personen): Suche, „Nur gemeldete“, Filter zurücksetzen | Werte ausgeblendeter Wettkämpfe bleiben, Absenden enthält alle |
| O4 | Assistent: Wettkampf mit Gebühren und optionalen Gebühren, Nachmeldung | Gebührenzeilen und Summen wie vor dem Umbau |
| O5 | Regattabüro bearbeitet eine Meldung (`adminEdit`) | gleicher Ablauf wie zuvor, neue Wettkampfliste |
| O6 | Einzelwettkämpfe im Assistenten | Sortierung nach Kennung, Haken je Person wie zuvor |
| O7 | Helfer-App am echten Handy: Scannen mit Kamera, Band zuordnen, Check-in/-out, Bedingungen, Kasse | Abläufe unverändert, Knöpfe ab 48 px |
| O8 | Helfer-App: Zeitnahme-Posten aus der App | Vollbild-Flächen unverändert |
| O9 | Öffentlich: Registrierung bis zum Absenden, Passwort vergessen, Einladung annehmen, Person verbinden | Abläufe unverändert, Verweis unter der Karte |
| O10 | Öffentlich: `/o/<kurzadresse>` mit eigenem Logo bei 375 px; `/challenge/<token>`; Einbettung mit `data-lng` | Kopf passt in eine Zeile; Sprachwahl bei Einbettung ausgeblendet |
| O11 | Startseite mit laufender Veranstaltung und mit mehreren Ausrichtern | „Läuft gerade“ trägt die gefüllte Aktion; Titel ist der der Installation |
| O12 | Leere Tabellen mit und ohne Anlegen-Recht (Wettkämpfe, Vereine, Boards, Zeitplan, Wertungskategorien) | mit Recht ein Knopf zum Anlegen, ohne nur der Satz |
| O13 | Tabellen mit rechtsbündigen Zahlen, Chips und mehrzeiligen Zellen in allen Dichten (kompakt, Standard, komfortabel) | Ausrichtung stimmt, nichts abgeschnitten |
| O14 | Englisch und Dänisch: Dauern („2 days“, „1 dag“), neue Texte | grammatisch richtig; Dänisch nie gegengelesen |
| O15 | Arbeitsplätze im eigenen Fenster (Leitstand, Posten) am Tablet in der Sonne | Kontrast reicht, Klickziele treffen |
| O16 | Mandanten-Theme mit eigener Schrift und kräftiger Primärfarbe | Touch-Flächen und öffentlicher Kopf bleiben lesbar |
