set search_path to ready2race, pg_catalog, public;

-- Materialvermietung zwischen Ausrichter und Anbieter (ADR-0142, Stufe 3): Die Einladung trägt einen
-- Zustand. Der Ausrichter lädt ein (INVITED, mit optionalem Text), der Anbieter nimmt an (ACCEPTED)
-- oder lehnt ab (DECLINED, mit optionaler Notiz). Angebote, Entscheidungen und Zuteilungen setzen
-- ACCEPTED voraus; Vereine sehen nur Angebote angenommener Einladungen.
-- Nur Umbau: Der Bestand gilt als angenommen, nichts wird entfernt. Die Vorgabe der Spalte bleibt
-- ACCEPTED (Bestand, Seeds); der Schreibweg der Einladung setzt INVITED ausdrücklich.
alter table event_has_material_provider
    add column status        text      not null default 'ACCEPTED',
    add column message       text,
    add column responded_at  timestamp,
    add column responded_by  uuid      references app_user on delete set null,
    -- Was der Anbieter zu seiner Antwort schreibt ("abgelehnt: ..."); steht nicht im Entwurf, ohne die
    -- Spalte bliebe eine Ablehnung ohne Grund.
    add column response_note text;

alter table event_has_material_provider
    add constraint event_has_material_provider_status_check check (status in ('INVITED', 'ACCEPTED', 'DECLINED'));
