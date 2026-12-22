set search_path to ready2race, pg_catalog, public;

-- Materialvermietung (ADR-0142, Stufe 4): An der Veranstaltung darf auch der Ausrichter Anfragen
-- entscheiden, Stücke zuteilen und die Vergabe schließen. Wer gehandelt hat, steht an der Handlung:
-- PROVIDER oder ORGANIZER. Bewusst eine eigene Spalte statt einer Ableitung aus `*_by`: Ein Konto kann
-- später einem Anbieter zugeordnet werden, die Aussage "durch den Ausrichter" soll dann stehen bleiben.
-- Nur Umbau: Bisher konnte nur der Anbieter handeln, der Bestand gilt als von ihm entschieden.
alter table material_request
    add column decided_by  uuid references app_user on delete set null,
    add column decided_as  text,
    add column assigned_as text,
    add column assigned_at timestamp;

alter table material_request
    add constraint material_request_decided_as_check check (decided_as is null or decided_as in ('PROVIDER', 'ORGANIZER')),
    add constraint material_request_assigned_as_check check (assigned_as is null or assigned_as in ('PROVIDER', 'ORGANIZER'));

update material_request
set decided_as = 'PROVIDER'
where decided_at is not null;

update material_request mr
set assigned_as = 'PROVIDER',
    assigned_at = (select max(ma.updated_at) from material_assignment ma where ma.material_request = mr.id)
where exists (select 1 from material_assignment ma where ma.material_request = mr.id);

alter table event_has_material_provider
    add column requests_closed_as text;

alter table event_has_material_provider
    add constraint event_has_material_provider_requests_closed_as_check
        check (requests_closed_as is null or requests_closed_as in ('PROVIDER', 'ORGANIZER'));

update event_has_material_provider
set requests_closed_as = 'PROVIDER'
where requests_closed;
