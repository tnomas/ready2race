# ADR-0135: Geübt wird an einer Testveranstaltung, die aus einer Kopie entsteht

- Status: angenommen
- Datum: 2026-12-21
- Bereich: backend | frontend | datenbank | api | domäne | betrieb

## Kontext

Die lokale Übungsregatta (ADR-0133) lief nur im Browser und kannte weder die eigenen Wettkämpfe noch Zeitnahme, Boards oder Meldungen; sie ist seit dem 21.12.2026 entfernt. Wer vor dem Renntag proben will, braucht die eigene Regatta mit ihrem Aufbau, ohne dass Vereine Mails bekommen, Rechnungen entstehen oder etwas öffentlich wird. Dieselbe Kopie fehlte für das Folgejahr: „Als Vorlage verwenden“ trug nur Ort, Apps und Beschreibung in einen leeren Entwurf. Dazu kommt ein eigenes Testsystem, das als solches erkennbar sein muss.

## Entscheidung

1. **Duplizieren kopiert den Aufbau, nicht den Betrieb.** `POST /event/{id}/duplicate` (CREATE EVENT beim Ausrichter der Quelle) legt in einer Transaktion eine neue, unveröffentlichte Veranstaltung desselben Ausrichters an. Was kopiert wird, steht an genau einer Stelle, `EventCopyRepo`: Stammdaten und Einstellungen aller Abschnitte, Tage, Wettkämpfe mit Eigenschaften, Gebühren, Besetzung, Bedarf und Rundenaufbau, Wertungskategorien, Bedingungen, Vorgaben (Bank, Kontakt, Vorlagen), Zeitnahme (Ton-Sätze, Zeitnahmetypen, Posten, Distanzen, Profile), Boards, Stream-Szenen, Zeitplan, Aufgaben, Schichten, Materialangebote. Jede Zeile bekommt eine neue Kennung; Verweise innerhalb der Kopie, auch in JSON-Spalten, zeigen in die Kopie. Was dort nicht steht, wird nicht kopiert: Läufe und Ergebnisse, Rechnungen, Zuweisungen des Teams, Geräte-Links, Materialanfragen, Dokumente, Rennen des angebundenen Zeitnahmedienstes, laufende Sequenzen und Marken, Abmeldungen und Ummeldungen.
2. **Termine wandern mit.** Der Dialog fragt den neuen ersten Veranstaltungstag; alle Termine (Tage, „Betrieb ab“, Meldezeitraum, Zahlungsziele, Zeitplan, Aufgaben, Schichten, Challenge-Zeitraum) verschieben sich um den Abstand zum bisherigen ersten Tag.
3. **Testveranstaltung ist eine Eigenschaft der Veranstaltung** (`event.test`), wählbar beim Anlegen und beim Duplizieren, danach unveränderlich. Aus einer Testveranstaltung wird nie eine echte; für die echte Regatta dupliziert man ohne den Schalter.
4. **Nie öffentlich:** Jede öffentliche Sicht fragt `published`. Eine Bedingung an der Tabelle verbietet `test and published`; der Abschnitt Einrichten antwortet 409 `EVENT_IS_TEST`. Vereinskonten sehen eine Testveranstaltung deshalb nicht; gemeldet wird dort über „Für einen Verein melden“ oder mit kopierten Meldungen.
5. **Keine Rechnungen, keine Mails:** Der Rechnungslauf antwortet 409 `EVENT_IS_TEST`. Jede Mail, die wegen einer Veranstaltung entsteht, geht durch `EmailService.enqueueForEvent` und bleibt dort liegen, wenn die Veranstaltung eine Testveranstaltung ist. Konto-Mails (Registrierung, Passwort, Einladung, Verbindung Person–Konto) gehören keiner Veranstaltung und laufen weiter.
6. **Meldungen reisen nur in eine Testveranstaltung** (`withRegistrations`, sonst 400): Vereinsmeldungen, Boote, Besetzung und Wahlgebühren. Eine Testveranstaltung darf selbst wieder Quelle sein.
7. **Löschen mit allem:** `DELETE /event/{id}` räumt Meldungen, Läufe, Protokolle und Marken in der Reihenfolge der Fremdschlüssel (`EventPurgeRepo`). Für eine Testveranstaltung immer; eine echte Veranstaltung mit Meldungen antwortet 409 `EVENT_HAS_REGISTRATIONS`.
8. **Eine Kennzeichnung:** `TestEventChip` in Kopfleiste, Umschalter, Veranstaltungsliste und auf der Startseite der Veranstaltung.
9. **Testsystem:** Der optionale Schlüssel `INSTANCE_LABEL` kennzeichnet die Installation; `GET /instance` liefert ihn ohne Anmeldung, die Oberfläche zeigt über jeder Seite ein nicht schließbares Band „<Kennzeichnung> – Daten können jederzeit gelöscht werden“.

## Verworfene Alternativen

- **Lokale Übungsregatta weiterführen:** Sie probt eine erfundene Regatta, nicht die eigene, und keine Zeitnahme, keine Boards, keine Meldungen. Ersetzt.
- **Kopie über den WebDAV-Export und -Import:** läuft als Hintergrundauftrag über Dateien, kennt weder Zeitnahme noch Zeitplan und behält die Kennungen der Quelle; eine zweite Veranstaltung beim selben Ausrichter entsteht so nicht.
- **Kopie im Browser aus vielen Einzelaufrufen:** nicht atomar; ein Abbruch hinterlässt eine halbe Veranstaltung.
- **Mails erst beim Versand verwerfen:** Die eingereihte Mail kennt ihre Veranstaltung nicht mehr; die Sperre läge an einer Stelle, die den Grund nicht sieht.
- **Testveranstaltung über Ausrichter „Test“ oder eine eigene Datenbank:** trennt die Probe von den Katalogen, Vorlagen und Rollen, die sie prüfen soll.
- **Umwandeln einer Testveranstaltung in eine echte:** Sie trüge Probedaten (Läufe, Ergebnisse, Nummern) in den Ernstfall und umginge, dass Meldungen nie in eine echte Kopie reisen.
- **Geräte-Links der Kopie neu erzeugen:** Die Tokens werden nur einmal im Klartext gezeigt; neue Links ohne jemanden, der sie abliest, wären tot. Posten, Boards und Szenen der Kopie bekommen ihre Links wie sonst im Leitstand bzw. an der Anzeige.
- **Echte Veranstaltung mit Meldungen löschen lassen:** Meldungen, Läufe und Ergebnisse einer echten Regatta gehen nicht mit einem Klick verloren.

## Konsequenzen

- Eine neue Tabelle, die zum Aufbau einer Veranstaltung gehört, wird in `EventCopyRepo` eingetragen; sonst fehlt sie in jeder Kopie. Hängt sie ohne `on delete cascade` an der Veranstaltung, gehört sie auch in `EventPurgeRepo`.
- Eine neue Mail einer Veranstaltung ruft `enqueueForEvent`; der `EventMailGateTest` schlägt an, wenn außerhalb der Konto-Mails jemand `EmailService.enqueue` unmittelbar ruft.
- Die öffentliche Live-Seite, „Mein Event“ ohne Konto und die Vereinssicht lassen sich an einer Testveranstaltung nicht proben; Boards und Stream-Szenen über Geräte-Links schon.
- Die Rundmail zählt in einer Testveranstaltung 0 eingereihte Mails.
- `.env.example` trägt `INSTANCE_LABEL` noch nicht; `backend/template.env`, `docker-compose.yml` und `docs/docker.md` nennen den Schlüssel.
- Der Dialog „Als Vorlage verwenden“ (`ReuseDialog`, `eventDraft`) ist entfernt.
- Melden in der Testveranstaltung und der Stand kopierter Meldungen: ADR-0139.
- Auswahl der Teile, Kopie ohne Termine, Dokumente und Team auf Wunsch: ADR-0141 (ergänzt Punkt 1 und 2).
- Migration `V202612212300` ist additiv (Spalte mit Default, Bedingung): Ein älteres Backend läuft gegen dieselbe Datenbank weiter.

## Quellen

- Commits: „Veranstaltung: duplizieren, Testveranstaltung und Kennzeichnung der Installation (Server)“, „Veranstaltung: Duplizieren-Dialog, Kennzeichnung der Testveranstaltung und Band des Testsystems“
- Specs: `docs/superpowers/specs/2026-12-21-testveranstaltung-duplizieren-design.md`
- Verwandte ADRs: ADR-0133 (Übungsregatta, in diesem Punkt ersetzt), ADR-0113, ADR-0115, ADR-0117 (CREATE/DELETE EVENT nur beim Ausrichter), ADR-0119
