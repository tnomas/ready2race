# Veranstaltung duplizieren, Testveranstaltung, Testsystem – Design

Stand 21.12.2026. Entscheidung und verworfene Wege: [ADR-0135](../../adr/0135-veranstaltung-duplizieren-und-testveranstaltung.md).

## Ziel

Wer eine Regatta vorbereitet, kann sie proben, ohne dass etwas nach außen dringt, und kann sie im Folgejahr mit ihrem Aufbau wieder aufsetzen. Ein Testsystem ist auf jeder Seite als solches zu erkennen.

## Wege in der Oberfläche

| Weg | Ort | Elemente |
|---|---|---|
| Duplizieren | Verwaltung › Veranstaltungen, Zeilenaktion „Duplizieren“ | Dialog „Veranstaltung duplizieren“: „Wofür ist die Kopie?“ (Für das Folgejahr · Zum Proben · Eigene Auswahl), „Name der Kopie“, „Was geschieht mit den Terminen?“ (verschieben mit „Neuer erster Veranstaltungstag“, Schnellwahl und Vorschau · nicht übernehmen), aufklappbar „Einzeln auswählen, was mitkommt“, Knopf „Duplizieren“ (Abschnitt „Auswahl und Folgejahr“) |
| Testveranstaltung neu anlegen | „Veranstaltung anlegen“ | Haken „Als Testveranstaltung anlegen“ |
| Erkennen | Kopfleiste neben dem Umschalter, Liste des Umschalters, Veranstaltungsliste, Startseite der Veranstaltung | Marke „Testveranstaltung“; auf der Startseite zusätzlich ein Hinweis |
| Veröffentlichen | Einstellungen › Veröffentlichung | Schalter gesperrt, Hinweis mit dem Weg zur echten Kopie |
| Kasse | Regattabüro › Kasse | Hinweis, „Rechnungen erzeugen“ gesperrt |
| Löschen | Verwaltung › Veranstaltungen, „Löschen“ | Bestätigung wie bei jeder Veranstaltung; eine echte Veranstaltung mit Meldungen nennt den Grund |
| Testsystem | über jeder Seite | Band „Testsystem – Daten können jederzeit gelöscht werden“ |

Nach dem Duplizieren öffnen sich Einstellungen › Stammdaten der Kopie.

## Was die Kopie trägt

Kopiert (`EventCopyRepo`, eine Liste): `event` (ohne Veröffentlichung, Rechnungslauf, Hinweis für alle, Abruf beim Zeitnahmedienst), `event_day`, `competition`, `competition_properties` mit Gebühren, Besetzung, Bedarf, Challenge-Zeitraum, `competition_setup` mit Runden, Gruppen, Läufen des Aufbaus, Setzplätzen, Plätzen, Auswertungen, Laufnamen, `event_day_has_competition`, `event_rating_category`, `event_has_participant_requirement`, `competition_check_severity`, `contact_information_usage`, `payee_bank_account`, `event_document_template_usage`, `timing_tone_set`, `timing_mode`, `timing_station`, `competition_timing_station`, `timing_profile_assignment` (ohne Rennen des Zeitnahmedienstes), `board`, `stream_scene`, `stream_scene_graphic`, `event_schedule_slot` (nicht übersprungen), `task` (offen), `work_shift`, `event_has_material_provider` (Vergabe offen), `material_offer`.

Nur in eine Testveranstaltung und nur auf Wunsch: `event_registration`, `competition_registration` (mit Meldungsnummer), `competition_registration_named_participant`, `competition_registration_optional_fee`.

Nie: `competition_match` und alles darunter, `invoice`, `app_user_has_role`, `timing_device_token`, `material_request`/`material_assignment`, `event_document`, `raceclocker_race`, `timing_start_sequence`, `timing_time_mark`, `competition_deregistration`, `substitution`, `participant_tracking`, `qr_codes`, `event_participant`.

Regeln der Kopie: neue Kennung je Zeile; Verweise auf kopierte Zeilen werden umgeschrieben (auch in JSON), Verweise auf Kataloge und Plattform-Daten bleiben; Selbstverweise (Folgerunde, verknüpfter Posten) werden nach dem Einfügen gesetzt; `created_*`/`updated_*` nennen den Kopierenden.

## Auswahl und Folgejahr

Stand 22.12.2026, Entscheidung: [ADR-0141](../../adr/0141-duplizieren-mit-auswahl-fuer-das-folgejahr.md). Die Liste oben ist die Vorgabe ohne `parts`; „Dokumente“ und „Team“ reisen nur auf Wunsch mit.

| Teil (`EventCopyPart`) | Tabellen | Abhängigkeit |
|---|---|---|
| immer | `event`, `event_rating_category`, `event_has_participant_requirement`, `contact_information_usage`, `payee_bank_account`, `event_document_template_usage` | – |
| `DAYS` | `event_day`; `event_day_has_competition` nur mit `COMPETITIONS` | entfällt ohne Termine |
| `COMPETITIONS` | `competition` und alles darunter, `competition_check_severity` | – |
| `SCHEDULE` | `event_schedule_slot` | braucht `DAYS` und `COMPETITIONS`; entfällt ohne Termine |
| `TIMING` | `timing_tone_set`, `timing_mode`, `timing_station`, `timing_profile_assignment` der Veranstaltung; `competition_timing_station` und Profile je Wettkampf nur mit `COMPETITIONS` | – |
| `BOARDS` | `board`; `competitionId` einer Kachel ist ohne `COMPETITIONS` leer | – |
| `STREAM` | `stream_scene`, `stream_scene_graphic`; `imageDocument` ist ohne `DOCUMENTS` leer | – |
| `TASKS` | `task` (offen, ohne `task_has_responsible_user`; ohne Termine ohne Fälligkeit) | – |
| `SHIFTS` | `work_shift` (ohne `work_shift_has_user`) | entfällt ohne Termine |
| `MATERIAL` | `event_has_material_provider` (Vergabe offen), `material_offer` | – |
| `DOCUMENTS` | `event_document`, `event_document_data` | – |
| `TEAM` | `app_user_has_role` der Veranstaltung außer der des Kopierenden | UPDATE STAFF an der Quelle und die Regeln der Vergabe |
| Meldungen (`withRegistrations`) | wie oben, ohne Meldungsnummer | nur Testveranstaltung, braucht `COMPETITIONS` |

Antworten: 422 `EVENT_COPY_PART_DEPENDENCY` (Teil braucht einen fehlenden Teil), 422 `EVENT_COPY_PART_NEEDS_DATES` (`dates: NONE` mit `DAYS`, `SCHEDULE`, `SHIFTS`), 403 (Team ohne Recht).

Termine: `dates: SHIFT` verschiebt alles um den Abstand zu `firstDay`; `dates: NONE` leert Meldezeitraum, Nachmeldeschluss, Zahlungsziele und Fälligkeiten der Aufgaben, der Challenge-Zeitraum bleibt. Schnellwahl im Dialog: „Ein Jahr später, gleicher Wochentag“ (gleicher wievielter Wochentag im Monat, 52 oder 53 Wochen), „Ab heute“, „Wie bisher“; darunter die Vorschau der Termine mit Wochentag, Vergangenes gekennzeichnet.

Vorbelegungen: Folgejahr = Vorgabe-Teile, keine Meldungen, ein Jahr später; Proben = alle Teile (Team nur mit Recht), Testveranstaltung mit Meldungen, Termine wie bisher; Eigene Auswahl = Vorgabe-Teile, Termine wie bisher. Name: Testveranstaltung „… (Test)“, anderes Jahr mit Jahreszahl im Namen → Jahreszahl mitgezählt, sonst „… (Kopie)“; Jahreszahlen der Beschreibung nur als Hinweis.

## Regeln der Testveranstaltung

| Regel | Stelle | Antwort |
|---|---|---|
| nie veröffentlicht | Bedingung `event_test_never_published`, `EventSettingsService.writeSetup`, `CreateEventRequest.validate` | 409 `EVENT_IS_TEST` bzw. 422 |
| keine Rechnungen | `InvoiceService.createRegistrationInvoicesForEventJobs` | 409 `EVENT_IS_TEST` |
| keine Mails | `EmailService.enqueueForEvent` | nicht eingereiht, Zeile im Log |
| löschbar | `EventService.deleteEvent` → `EventPurgeRepo` | 204; echte mit Meldungen 409 `EVENT_HAS_REGISTRATIONS` |
| Meldungen nur in die Probe | `EventService.duplicateEvent` | 400 |

## Tests

- `EventDuplicateTest`: Verschiebung, Kopie mit neuen Kennungen ohne Läufe und Meldungen, Board-JSON und verknüpfter Posten, Meldungen nur in die Probe, Veröffentlichen und Rechnungslauf gesperrt (auch an der Tabelle), Mails nicht eingereiht, Löschen echt/Probe.
- `EventMailGateTest`: nur Konto-Mails rufen `EmailService.enqueue` unmittelbar.
- `duplicateEventLogic.test.ts`: Request des Dialogs, Vorbelegungen, Abhängigkeiten der Teile, Wochentag-treue Verschiebung über Schaltjahre, Vorschau der Termine, Namensvorschlag und Jahreszahlen.
- `EventCopyPartsTest`: je Teil abgewählt/angewählt, Abhängigkeiten (422), geleerte Verweise in Board und Stream-Grafik, Kopie ohne Termine, Verschiebung ins Folgejahr, Team nur mit dem Recht zur Vergabe.
- `RouteRights`, `RouteSeparationTest`, `OrganizerListSeparationTest`, `EventViewEquivalenceTest` um die neuen Routen und die Spalte ergänzt.

## Offen

- `.env.example` um `INSTANCE_LABEL` ergänzen.
- Handtests zur Auswahl: Kopie mit Dokumenten und Streckenbild an der Szene ansehen; Team mitkopieren als Konto ohne Teamrecht (Zeile gesperrt) und mit einer Rolle im Team, die man nicht vergeben darf (Fehlertext); Challenge-Veranstaltung ohne Termine duplizieren.
- Handtests: Duplizieren einer Regatta mit Zeitnahmeprofilen je Runde und Gruppenphasen; Probe an Posten mit neuen Geräte-Links; dänische Texte gegenlesen.
