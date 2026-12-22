set search_path to ready2race, pg_catalog, public;

-- Materialarten (ADR-0142, Stufe 4): Der Katalog bleibt einer für die Plattform, anlegen dürfen aber auch
-- Anbieter und Ausrichter. Ändern und löschen darf, wer die Art angelegt hat, solange niemand sonst sie
-- nutzt, sonst der Betreiber. Dafür steht an der Art, wem sie gehört: einem Anbieter, einem Ausrichter
-- oder (beide leer) der Plattform. Der Bestand gehört der Plattform.
alter table material_type
    add column owner_provider  uuid references material_provider on delete set null,
    add column owner_organizer uuid references organizer on delete set null;

alter table material_type
    add constraint material_type_one_owner_check check (owner_provider is null or owner_organizer is null);
