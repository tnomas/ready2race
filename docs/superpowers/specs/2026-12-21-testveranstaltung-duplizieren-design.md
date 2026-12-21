# Veranstaltung duplizieren, Testveranstaltung, Testsystem – Design

Stand 21.12.2026. Entscheidung und verworfene Wege: [ADR-0135](../../adr/0135-veranstaltung-duplizieren-und-testveranstaltung.md).

## Ziel

Wer eine Regatta vorbereitet, kann sie proben, ohne dass etwas nach außen dringt, und kann sie im Folgejahr mit ihrem Aufbau wieder aufsetzen. Ein Testsystem ist auf jeder Seite als solches zu erkennen.

## Wege in der Oberfläche

| Weg | Ort | Elemente |
|---|---|---|
| Duplizieren | Verwaltung › Veranstaltungen, Zeilenaktion „Duplizieren“ | Dialog „Veranstaltung duplizieren“: „Name der Kopie“, „Neuer erster Veranstaltungstag“, Schalter „Als Testveranstaltung“, nur dann Haken „Meldungen mitkopieren“, Knopf „Duplizieren“ |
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
- `duplicateEventLogic.test.ts`: Request des Dialogs, Namensvorschlag.
- `RouteRights`, `RouteSeparationTest`, `OrganizerListSeparationTest`, `EventViewEquivalenceTest` um die neuen Routen und die Spalte ergänzt.

## Offen

- `.env.example` um `INSTANCE_LABEL` ergänzen (Datei war gesperrt).
- `ReuseDialog`/`eventDraft` entfernen.
- Handtests: Duplizieren einer Regatta mit Zeitnahmeprofilen je Runde und Gruppenphasen; Probe an Posten mit neuen Geräte-Links; dänische Texte gegenlesen.
