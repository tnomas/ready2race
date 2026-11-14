# B1: Ausrichter im Schema

**Ziel:** Es gibt eine Tabelle `organizer` mit genau einem Ausrichter; die Veranstaltung, alle Kataloge, Vorlagen,
Rechnungen und die Standards „des Ausrichters“ tragen ihn. Die App verhält sich für jeden Nutzer wie vorher.
Geltungsbereiche und Prüfung (B2), Rechte-Schnitt (B3), Filter und zweiter Ausrichter (B4) kommen später.

**Spec:** `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (2.4, 3, 6, 10, 11, 12, 13);
Bestandsaufnahme der 143 Tabellen im Scratchpad (`konzept/50-datenmodell-ausrichter.md`); Rechtekonzept §3, §11.

**Migrationen:** `V202611142100__ausrichter.sql` (Aufbau: Tabelle, Spalten, Backfill, neue Schlüssel),
`V202611142110__ausrichter_alte_eindeutigkeiten.sql` (Abbau: alte installationsweite Schlüssel). Sichten nur in
`afterMigrate.sql`.

## Architektur

- **Tabelle `organizer`:** `id`, `name`, `short_name` (eindeutig, Muster `^[a-z0-9]([a-z0-9-]*[a-z0-9])?$`, für die
  spätere Einstiegsseite), Audit-Spalten nach Projektmuster. Erscheinungsbild und Absender erst in B4.
- **Erster Ausrichter:** feste Kennung `00000000-0000-0000-0001-000000000001` in jeder Datenbank (Migration legt ihn an,
  Kotlin-Konstante `FIRST_ORGANIZER` in `database/static.kt`). Name „Ausrichter“, Kurzname `ausrichter`
  (neutraler Platzhalter, umbenennbar in C3).
- **Die eine Stelle:** `OrganizerContext.ofRequest(): App<Nothing, UUID>` in `app/organizer/boundary/`. In B1 liefert
  sie den ersten Ausrichter; ab B2 kommt er aus dem geprüften Kontext der Anfrage. Alle Schreibwege der Kataloge,
  Vorlagen, Standards und das Anlegen einer Veranstaltung rufen sie. Veranstaltungsgebundenes (Rechnung) leitet den
  Ausrichter aus der Veranstaltung ab (`EventRepo.getOrganizer`).
- **Übergangs-Default:** Jede neue Pflichtspalte bekommt `default '<erster Ausrichter>'`. Grund: Der jOOQ-Generator
  macht eine Pflichtspalte ohne Default zum Pflichtparameter jedes `XyzRecord(...)`-Konstruktors; ohne Default
  bräche jeder Schreibweg (WebDAV-Import, Seeds, rund 2000 Tests), mit Default bleibt alles lauffähig. B4 legt die
  Defaults in einer eigenen Migration ab; dann zeigt der Compiler jede Stelle, die noch keinen Ausrichter setzt.

## Entscheidung je Tabelle

| Tabelle | Entscheidung |
|---|---|
| `event` | Spalte `organizer` Pflicht, FK, Index, Default (Übergang) |
| `bank_account`, `contact_information`, `document_template`, `gap_document_template`, `event_document_type`, `fee`, `competition_category`, `rating_category`, `named_participant`, `pace_reference`, `participant_requirement`, `work_type`, `startlist_export_config`, `match_result_import_config`, `competition_template`, `competition_setup_template`, `invoice` | Spalte `organizer` Pflicht, FK, Index, Default (Übergang) |
| `document_template_data`, `gap_document_template_data`, `gap_document_template_font`, `gap_document_placeholder` | über die Vorlage, keine Spalte |
| `role` | Spalte `organizer` **nullable, ohne Default**; Check: Job-Rollen (`static`) ohne, eigene Rollen mit Ausrichter. `role_has_privilege` über die Rolle |
| `competition_properties`, `competition_setup_round` und die übrigen Aufbau-Tabellen | über `competition_template`/`competition_setup_template` bzw. über den Wettkampf; keine Spalte |
| `payee_bank_account`, `contact_information_usage` | Spalte `organizer` nullable, ohne Default; Check: genau die Standardzeile (`event is null`) trägt den Ausrichter. Eindeutig: je Veranstaltung eine Zeile, je Ausrichter ein Standard |
| `document_template_usage`, `gap_document_template_usage` | Spalte `organizer` Pflicht; Primärschlüssel `(organizer, document_type)` bzw. `(organizer, type)` |
| `email_individual_template` | Spalte `organizer` Pflicht; Primärschlüssel `(organizer, key, language)`; Rückfall auf die Ressourcen-Vorlagen bleibt |
| `sequence` | Spalte `organizer` Pflicht; Primärschlüssel `(organizer, consumer)`; Rechnungszähler je Ausrichter |
| `event_document_template_usage`, alle übrigen 73 Tabellen an `event` | über die Veranstaltung |
| Konten, Vereine, Personen, `club_short_name`, `club_name_rule`, Materialanbieter/Flotte/Schäden, `material_type`, `privilege`, `global_configurations`, `smtp_config_override`, technische Tabellen | plattformweit, keine Spalte |

**Eindeutigkeiten jetzt je Ausrichter:** `participant_requirement.name`, `pace_reference.name`,
`invoice.invoice_number`, die drei Primärschlüssel und die beiden Standard-Indizes oben. Übergabe an B4 bleibt, was
an Abfragen hängt (Filter beim Lesen), nicht am Schema.

## Aufgaben

1. Migrationstest `OrganizerMigrationTest` (eigener Container, Halt vor `V202611142100`, Bestand mit Veranstaltung,
   Katalogzeilen, Standards, eigener Rolle, Mailvorlage, Rechnung; danach: alles am ersten Ausrichter, nichts NULL,
   Job-Rollen ohne Ausrichter, alte Eindeutigkeiten weg). Rot, dann Migrationen, dann grün.
2. `clean` bauen; `OrganizerContext`, `FIRST_ORGANIZER`, `EventRepo.getOrganizer`.
3. Schreibwege: Veranstaltung, alle Kataloge, eigene Rolle, Standards (Bankkonto, Kontakt, Dokument- und
   Urkundenvorlage), Mailvorlage, Rechnung (aus der Veranstaltung), Rechnungszähler (`SequenceRepo` je Ausrichter).
   Test `OrganizerOnWriteTest`: neu angelegte Veranstaltung, Gebühr, Kategorie, eigene Rolle und Standard-Bankkonto
   tragen den Ausrichter.
4. Sichten `event_view`, `event_public_view`: Spalte `organizer` mitführen (API unverändert).
5. Tests mit eigenen Rollen ohne Ausrichter nachziehen; volle Suite `clean test`, HttpIT einzeln.
6. Seeds prüfen und gegen eine frische DB einspielen; Lauf-DB `r2r_apps_ausrichter`, Backend auf 8141, Belege per curl.
7. ADR-0113, Betriebshinweise, `AGENTS.md` (Upstream-Entkopplung, Ausrichter, Glossar), Übergabe B1.
