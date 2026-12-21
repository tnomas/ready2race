set search_path to ready2race, pg_catalog, public;

-- Start nachtragen (Befund N-9 des Regatta-Durchlaufs vom 21.12.2026): Wurde der Start eines Laufs
-- nicht gemessen, trägt der Leitstand die Startzeit von Hand nach. Die nachgetragene Zeit ist eine
-- gewöhnliche Startmarke je Boot - mit eigener Herkunft `MANUAL`, damit sie in der Zeitenliste als
-- nachgetragen zu erkennen ist - und die Handlung steht mit Urheber, Zeitpunkt und Begründung im
-- Protokoll `timing_manual_start`.
-- Nur additiv: Die Herkunftsliste wird weiter, kein Bestand ändert sich.
alter table timing_time_mark
    drop constraint if exists timing_time_mark_source_check;
alter table timing_time_mark
    add constraint timing_time_mark_source_check check (source in ('APP_USER', 'HARDWARE', 'MANUAL'));

create table timing_manual_start
(
    id                uuid primary key,
    event             uuid      not null references event on delete cascade,
    -- Der Lauf (Kennung des Setup-Laufs). Ohne Fremdschlüssel auf competition_match: Das Protokoll
    -- überlebt das Löschen und Neuanlegen einer Runde.
    competition_match uuid      not null,
    station           uuid      not null references timing_station on delete cascade,
    timestamp_millis  bigint    not null,
    team_count        int       not null,
    reason            text,
    created_at        timestamp not null,
    created_by        uuid      references app_user on delete set null
);

create index idx_timing_manual_start_event on timing_manual_start (event);
