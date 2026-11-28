-- Auftritt je Ausrichter, Stufe B4b (ADR-0126): Absender, Erscheinungsbild, Logo und Schrift.
--
-- Alles nullbar: null heißt "wie die Installation" (Absender aus der SMTP-Konfiguration, Theme aus
-- static/theme.json). Der Bestand bekommt deshalb nichts gesetzt und verhält sich wie vorher.

set search_path to ready2race, pg_catalog, public;

alter table organizer
    add column mail_sender_name text,
    add column mail_reply_to    text,
    -- Gleiche Form wie static/theme.json (ThemeConfigDto); null = Theme der Installation.
    add column theme            jsonb;

-- Logo und Schrift eines Ausrichters. In der Datenbank statt im Dateiverzeichnis: je Ausrichter eine
-- Wahrheit, die mit jeder Sicherung reist; static/ bleibt das Erscheinungsbild der Installation.
create table organizer_asset
(
    organizer    uuid      not null references organizer on delete cascade,
    kind         text      not null check (kind in ('LOGO', 'FONT')),
    filename     text      not null,
    content_type text      not null,
    data         bytea     not null,
    updated_at   timestamp not null,
    updated_by   uuid      references app_user on delete set null,
    primary key (organizer, kind)
);

-- Absender der Mail als Schnappschuss beim Einreihen; null = Absender der Installation.
alter table email
    add column sender_name text,
    add column reply_to    text;
