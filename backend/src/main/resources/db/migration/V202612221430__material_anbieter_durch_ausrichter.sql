set search_path to ready2race, pg_catalog, public;

-- Neuer Anbieter durch den Ausrichter (ADR-0142, Stufe 4): Ein Ausrichter legt einen Anbieter an, den es
-- auf der Plattform noch nicht gibt (created_by_organizer). Bis der Kontakt ihn mit seinem Konto übernommen
-- hat (confirmed_at), sehen ihn nur dieser Ausrichter und die Betreiber. Ein Anbieter ohne
-- created_by_organizer stammt vom Betreiber und ist für alle sichtbar: Bestand und Seeds bleiben, wie sie sind.
alter table material_provider
    add column created_by_organizer uuid references organizer on delete set null,
    add column confirmed_at         timestamp;

-- Der Name bleibt eindeutig unter den Anbietern, die alle sehen. Ein noch nicht übernommener Anbieter darf
-- einen Namen tragen, den es schon gibt (ein anderer Ausrichter sieht ihn nicht); die Übernahme prüft den
-- Namen, und Dubletten führt der Betreiber zusammen.
drop index material_provider_name_unique;
create unique index material_provider_name_visible_unique on material_provider (name)
    where created_by_organizer is null or confirmed_at is not null;

-- Der Link, über den der Kontakt den Anbieter übernimmt: höchstens einer je Anbieter, mit Ablauf.
-- Nur das angemeldete Konto bestätigt; der Link allein ändert nichts.
create table material_provider_claim
(
    material_provider uuid primary key references material_provider on delete cascade,
    token             text      not null unique,
    email             text      not null,
    expires_at        timestamp not null,
    created_at        timestamp not null,
    created_by        uuid      references app_user on delete set null
);
