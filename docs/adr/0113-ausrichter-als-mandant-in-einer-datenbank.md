# ADR-0113: Der Ausrichter ist ein Mandant in einer gemeinsamen Datenbank; Veranstaltung, Kataloge, Vorlagen und Rechnungen tragen ihn

- Status: angenommen
- Datum: 2026-11-14
- Bereich: datenbank | backend | domäne

## Kontext

Bisher war eine Installation ein Ausrichter: `event` hatte keine Besitzerspalte, alle Kataloge, Vorlagen, Standards,
Mailvorlagen und der Rechnungszähler galten installationsweit. Der Besitzer will Ausrichter anlegen können, denen
Konten angehören und die dorthin eingeladen werden; gemeldete Personen bleiben Einträge ihres Vereins und brauchen kein
Konto (Design `2026-11-14-apps-einstellungen-ausrichter-design.md`, Abschnitte 3 und 6). Der Umbau läuft in Stufen:
B1 legt das Schema an, B2 die Geltungsbereiche und die zentrale Prüfung, B3 den Rechte-Schnitt, B4 die Trennung nach
außen (Filter, zweiter Ausrichter, Einstiegsseite, Erscheinungsbild, Absender, Zähler).

## Entscheidung

- Ein Ausrichter ist eine Zeile der Tabelle `organizer` (Name, Kurzname für die spätere Adresse, Audit-Spalten). Alle
  Ausrichter leben in **einer** Datenbank; die Trennung ist eine Spalte `organizer` plus eine zentrale Prüfung (B2).
- Der Bestand jeder Installation wird zum **ersten Ausrichter** mit der festen Kennung
  `00000000-0000-0000-0001-000000000001` (`FIRST_ORGANIZER`), in jeder Datenbank dieselbe. Name „Ausrichter“, Kurzname
  `ausrichter` sind Platzhalter.
- **Dem Ausrichter gehören** (Spalte `organizer`, Pflicht): `event`, `bank_account`, `contact_information`,
  `document_template`, `gap_document_template`, `event_document_type`, `fee`, `competition_category`,
  `rating_category`, `named_participant`, `pace_reference`, `participant_requirement`, `work_type`,
  `startlist_export_config`, `match_result_import_config`, `competition_template`, `competition_setup_template`,
  `invoice`, `document_template_usage`, `gap_document_template_usage`, `email_individual_template`, `sequence`.
  Kindtabellen (Vorlagendaten, Platzhalter, Schriften, `role_has_privilege`, die Aufbau-Zeilen einer Vorlage) gehören
  über ihre Elterntabelle dazu; alles an `event` über die Veranstaltung.
- **Eigene Rollen** tragen den Ausrichter, Job-Rollen nicht (`role.organizer` nullable, Check `static = (organizer is null)`).
- **Standards des Ausrichters:** In `payee_bank_account` und `contact_information_usage` ist die Zeile ohne Veranstaltung
  der Standard; nur sie trägt den Ausrichter (Check `(event is null) = (organizer is not null)`, eindeutig über
  `(event, organizer) nulls not distinct`). Vorlagen-Zuordnungen, Mailvorlagen und Zähler haben den Ausrichter im
  Primärschlüssel. Eindeutige Namen (Bedingungen, Bezugsgrößen Tempo) und Rechnungsnummern gelten je Ausrichter.
- **Plattformweit** bleiben Konten, Vereine, Personen, Vereins-Kurzformen und Kürzungsregeln, Materialanbieter mit
  Flotte und Schäden, Materialarten, Privilegien, Job-Rollen, Mailserver, `global_configurations` und alle technischen
  Tabellen.
- **Eine Stelle:** `OrganizerContext.ofRequest()` liefert den Ausrichter einer Anfrage; jeder Schreibweg für Kataloge,
  Vorlagen, Standards, eigene Rollen und Veranstaltungen ruft sie. Was an einer Veranstaltung hängt (Rechnung,
  Rechnungszähler), leitet ihn aus der Veranstaltung ab. In B1 liefert die Stelle den ersten Ausrichter.
- **Übergangs-Default:** Jede Pflichtspalte hat bis B4 den Default `FIRST_ORGANIZER`. Der jOOQ-Generator macht eine
  Pflichtspalte ohne Default zum Pflichtparameter jedes Record-Konstruktors; ohne Default bräche jeder Schreibweg
  (WebDAV-Import älterer Exporte, Seeds, Tests). B4 legt die Defaults in einer eigenen Migration ab und lässt sich
  vom Compiler jede Stelle zeigen, die noch keinen Ausrichter setzt.

## Verworfene Alternativen

- **Eine Installation je Ausrichter** (der bisherige Zustand): Konten, Vereine und Personen müssten je Installation
  doppelt gepflegt werden, ein Konto könnte nicht mehreren Ausrichtern angehören, und Vereine melden bei mehreren.
- **Ein Schema oder eine Datenbank je Ausrichter:** trennt hart, aber Vereine, Personen, Konten und Materialanbieter
  gehören der Plattform und würden über Schemagrenzen hinweg verbunden; Migrationen liefen je Mandant, und jOOQ müsste
  das Schema zur Laufzeit umschreiben. Für die erwartete Zahl kleiner Ausrichter ist das unverhältnismäßig.
- **Ausrichter an jeder Zeile:** Die 73 Tabellen an `event` erreichen ihn über die Veranstaltung; eine zweite Spalte
  wäre eine zweite Wahrheit, die auseinanderlaufen kann. Deshalb tragen auch Zuordnungen je Veranstaltung
  (Bankkonto, Kontakt) keinen Ausrichter.
- **Ausrichter an jeder Aufbau-Zeile der Vorlagen:** Die Tabellen teilen Wettkampf- und Vorlagenzeilen; der Ausrichter
  steht an `competition_template`/`competition_setup_template`.
- **Pflichtspalte ohne Default ab sofort:** zwingt hunderte Konstruktoraufrufe (vor allem in Tests) zu einem Wert,
  bevor es eine Prüfung gibt, die ihn liefert; das ist Arbeit von B2/B4 und würde jetzt nur Platzhalter streuen.
- **Rollen-Default auf den ersten Ausrichter:** schlüge beim Säen der Job-Rollen gegen den Check; eigene Rollen setzen
  den Ausrichter deshalb ausdrücklich.

## Konsequenzen

- Mit genau einem Ausrichter ändert sich kein Verhalten und kein API-Vertrag; `event_view` und `event_public_view`
  führen den Ausrichter mit, die DTOs noch nicht.
- Lesende Abfragen filtern noch nicht nach dem Ausrichter (Kataloge, Standard-Bankkonto/-Kontakt, Vorlagen-Zuordnungen,
  Mailvorlagen, `existsByName`-Prüfungen). Das ist B4; ein zweiter Ausrichter darf vorher nicht angelegt werden.
- Schreibende Upserts der Standards und Zuordnungen grenzen schon auf den Ausrichter ein, der Rechnungszähler läuft
  je Ausrichter (`SequenceRepo.getAndIncrement(organizer, …)`, `addMissing` legt je Ausrichter an).
- WebDAV-Exporte tragen ab jetzt die Spalte `organizer`. Der Import übernimmt sie **nicht**, sondern setzt jede
  importierte Zeile auf den Zielausrichter (`ImportOrganizer`, Ziel aus `OrganizerContext.ofRequest()`); Job-Rollen
  und Zuordnungen je Veranstaltung bleiben ohne. Das gilt auch für ältere Exporte ohne die Spalte. Eine übernommene
  fremde Kennung schlüge am Fremdschlüssel fehl oder legte Daten bei einem fremden Ausrichter ab, und eine eigene
  Rolle aus einem alten Export verletzte ohne Ausrichter den Check an `role` (Ergänzung aus dem Review von B1).
- Vor dem Ausrollen ein Dump (Betriebshinweise `2026-11-14-apps-ausrichter-betriebshinweise.md`).

## Quellen

- Migrationen: `V202611142100__ausrichter.sql`, `V202611142110__ausrichter_alte_eindeutigkeiten.sql`
- Specs: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md`,
  `docs/superpowers/specs/2026-09-07-rechtekonzept-design.md` (§11)
- Plan: `docs/superpowers/plans/2026-11-14-b1-ausrichter-im-schema.md`
- Verwandte ADRs: ADR-0109, ADR-0110
