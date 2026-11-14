-- Ausrichter als Mandant, Stufe B1 (ADR-0113): Tabelle, Spalte an der Veranstaltung, an Katalogen,
-- Vorlagen, Standards und Rechnungen. Der Bestand wird zum ersten Ausrichter; das Verhalten bleibt
-- unverändert, gefiltert wird erst ab B4.
--
-- Der erste Ausrichter hat in jeder Datenbank dieselbe Kennung (FIRST_ORGANIZER in static.kt), damit
-- Seeds, Tests und WebDAV-Exporte zwischen Installationen auf ihn zeigen können.
--
-- Übergang: Jede Pflichtspalte bekommt einen Default auf den ersten Ausrichter. Ohne Default machte
-- der jOOQ-Generator die Spalte zum Pflichtparameter jedes Record-Konstruktors, und jeder
-- Schreibweg (WebDAV-Import, Seeds, Tests) bräche. Die Schreibwege der App setzen den Ausrichter
-- trotzdem ausdrücklich (OrganizerContext.ofRequest bzw. aus der Veranstaltung). B4 legt die
-- Defaults in einer eigenen Migration ab.
--
-- Die alten installationsweiten Eindeutigkeiten fallen erst in V202611142110 (Umbau und Abbau getrennt).

set search_path to ready2race, pg_catalog, public;

create table organizer
(
    id         uuid primary key,
    name       text      not null,
    short_name text      not null check (short_name ~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?$'),
    created_at timestamp not null,
    created_by uuid      references app_user on delete set null,
    updated_at timestamp not null,
    updated_by uuid      references app_user on delete set null
);
create unique index organizer_short_name_key on organizer (short_name);

-- Neutraler Platzhalter; Name und Kurzname lassen sich später in der Oberfläche ändern (Stufe C3).
insert into organizer (id, name, short_name, created_at, updated_at)
values ('00000000-0000-0000-0001-000000000001', 'Ausrichter', 'ausrichter',
        now() at time zone 'Europe/Berlin', now() at time zone 'Europe/Berlin');

-- Pflichtspalte mit Übergangs-Default an allen Tabellen, die dem Ausrichter direkt gehören.
-- add column ... default füllt den Bestand in einem Schritt (Postgres schreibt den Default nur in den
-- Katalog, die Tabelle wird nicht umgeschrieben).
do
$$
    declare
        t text;
    begin
        foreach t in array array [
            'event', 'bank_account', 'contact_information', 'document_template', 'gap_document_template',
            'event_document_type', 'fee', 'competition_category', 'rating_category', 'named_participant',
            'pace_reference', 'participant_requirement', 'work_type', 'startlist_export_config',
            'match_result_import_config', 'competition_template', 'competition_setup_template', 'invoice',
            'document_template_usage', 'gap_document_template_usage', 'email_individual_template', 'sequence'
            ]
            loop
                execute format(
                        'alter table %I add column organizer uuid not null '
                            || 'default ''00000000-0000-0000-0001-000000000001'' references organizer',
                        t);
            end loop;
    end
$$;

-- Fremdschlüssel-Indizes, wo kein Schlüssel mit organizer beginnt (die übrigen bekommen ihn in 2110).
create index event_organizer_idx on event (organizer);
create index bank_account_organizer_idx on bank_account (organizer);
create index contact_information_organizer_idx on contact_information (organizer);
create index document_template_organizer_idx on document_template (organizer);
create index gap_document_template_organizer_idx on gap_document_template (organizer);
create index event_document_type_organizer_idx on event_document_type (organizer);
create index fee_organizer_idx on fee (organizer);
create index competition_category_organizer_idx on competition_category (organizer);
create index rating_category_organizer_idx on rating_category (organizer);
create index named_participant_organizer_idx on named_participant (organizer);
create index work_type_organizer_idx on work_type (organizer);
create index startlist_export_config_organizer_idx on startlist_export_config (organizer);
create index match_result_import_config_organizer_idx on match_result_import_config (organizer);
create index competition_template_organizer_idx on competition_template (organizer);
create index competition_setup_template_organizer_idx on competition_setup_template (organizer);

-- Eigene Rollen gehören einem Ausrichter, Job-Rollen (static) der Plattform. Kein Default: JobSeeder
-- legt Job-Rollen ohne Ausrichter an, ein Default schlüge dort gegen den Check.
alter table role
    add column organizer uuid references organizer;
update role
set organizer = '00000000-0000-0000-0001-000000000001'
where not static;
alter table role
    add constraint role_organizer_only_for_custom check (static = (organizer is null));
create index role_organizer_idx on role (organizer);

-- Standards: Die Zeile ohne Veranstaltung ist der Standard des Ausrichters und trägt ihn; Zeilen je
-- Veranstaltung gehören über die Veranstaltung dazu und tragen ihn nicht (keine zweite Wahrheit).
alter table payee_bank_account
    add column organizer uuid references organizer;
update payee_bank_account
set organizer = '00000000-0000-0000-0001-000000000001'
where event is null;
alter table payee_bank_account
    add constraint payee_bank_account_standard_has_organizer check ((event is null) = (organizer is not null));
-- je Veranstaltung eine Zeile, je Ausrichter ein Standard
create unique index payee_bank_account_event_organizer_key on payee_bank_account (event, organizer) nulls not distinct;

alter table contact_information_usage
    add column organizer uuid references organizer;
update contact_information_usage
set organizer = '00000000-0000-0000-0001-000000000001'
where event is null;
alter table contact_information_usage
    add constraint contact_information_usage_standard_has_organizer check ((event is null) = (organizer is not null));
create unique index contact_information_usage_event_organizer_key on contact_information_usage (event, organizer) nulls not distinct;

-- Eindeutigkeiten je Ausrichter (die installationsweiten fallen in 2110).
create unique index participant_requirement_organizer_name_key on participant_requirement (organizer, name);
create unique index pace_reference_organizer_name_key on pace_reference (organizer, name);
create unique index invoice_organizer_invoice_number_key on invoice (organizer, invoice_number);
