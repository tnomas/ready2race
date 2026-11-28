-- B4a: Die Übergangs-Vorgaben der Pflichtspalte organizer (erster Ausrichter) entfallen.
-- Jeder Schreibweg setzt den Ausrichter ausdrücklich; vergisst einer ihn, scheitert das Schreiben laut statt still beim ersten Ausrichter zu landen.
alter table ready2race.bank_account alter column organizer drop default;
alter table ready2race.competition_category alter column organizer drop default;
alter table ready2race.competition_setup_template alter column organizer drop default;
alter table ready2race.competition_template alter column organizer drop default;
alter table ready2race.contact_information alter column organizer drop default;
alter table ready2race.document_template alter column organizer drop default;
alter table ready2race.document_template_usage alter column organizer drop default;
alter table ready2race.email_individual_template alter column organizer drop default;
alter table ready2race.event alter column organizer drop default;
alter table ready2race.event_document_type alter column organizer drop default;
alter table ready2race.fee alter column organizer drop default;
alter table ready2race.gap_document_template alter column organizer drop default;
alter table ready2race.gap_document_template_usage alter column organizer drop default;
alter table ready2race.invoice alter column organizer drop default;
alter table ready2race.match_result_import_config alter column organizer drop default;
alter table ready2race.named_participant alter column organizer drop default;
alter table ready2race.pace_reference alter column organizer drop default;
alter table ready2race.participant_requirement alter column organizer drop default;
alter table ready2race.rating_category alter column organizer drop default;
alter table ready2race.sequence alter column organizer drop default;
alter table ready2race.startlist_export_config alter column organizer drop default;
alter table ready2race.webdav_import_process alter column organizer drop default;
alter table ready2race.work_type alter column organizer drop default;
