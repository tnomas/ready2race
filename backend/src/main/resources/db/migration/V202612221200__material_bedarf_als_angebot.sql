set search_path to ready2race, pg_catalog, public;

-- Materialvermietung zwischen Ausrichter und Anbieter (ADR-0142, Stufe 2): Der Ausrichter meldet, was
-- seine Veranstaltung braucht, der Anbieter sagt zu. Ein Bedarf ist kein eigener Gegenstand, sondern
-- ein Angebot im Zustand PROPOSED: Mit der Zusage wird dieselbe Zeile ACTIVE, und alles, was an
-- Angeboten hängt (Anfragen, Auslastung, Wechselzeit), gilt ohne Übersetzung.
-- Nur Umbau: Der Bestand ist ACTIVE und stammt vom Anbieter; nichts wird entfernt.
alter table material_offer
    add column status          text      not null default 'ACTIVE',
    add column origin          text      not null default 'PROVIDER',
    -- Was der Ausrichter gewünscht hat; bleibt nach der Zusage stehen ("6 von 8 gewünschten").
    add column requested_count integer,
    add column organizer_note  text,
    add column provider_note   text,
    add column decided_at      timestamp,
    add column decided_by      uuid      references app_user on delete set null;

alter table material_offer
    add constraint material_offer_status_check check (status in ('PROPOSED', 'ACTIVE', 'DECLINED')),
    add constraint material_offer_origin_check check (origin in ('PROVIDER', 'ORGANIZER')),
    add constraint material_offer_requested_count_check check (requested_count is null or requested_count > 0);
