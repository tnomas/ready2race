-- Lücken aus B4a, geschlossen in B4b (ADR-0126).
--
-- 1. Der WebDAV-Export gehört einem Ausrichter: Der Auftrag hält ihn fest (wie der Import),
--    der Hintergrundjob liest Kataloge und Vorlagen nur dieses Ausrichters. Alte Aufträge ohne Angabe
--    exportieren wie bisher alles.
-- 2. Mailvorlagen gehören dem Ausrichter; ihre Routen verlangen statt ADMINISTRATION (Plattform)
--    READ/UPDATE TEMPLATE. Niemand verliert ein Recht: Jede Rolle mit READ bzw. UPDATE ADMINISTRATION
--    bekommt READ bzw. UPDATE TEMPLATE. Kein Job trägt ADMINISTRATION (Job.kt), die Admin-Rolle bekommt
--    ohnehin alle Privilegien; betroffen sind nur eigene Rollen. Wiederholt ausgeführt ändert das nichts.

set search_path to ready2race, pg_catalog, public;

alter table webdav_export_process
    add column if not exists organizer uuid references organizer;

insert into privilege (id, action, resource, scope)
select gen_random_uuid(), v.action, 'TEMPLATE', 'GLOBAL'
from (values ('READ'), ('UPDATE')) v(action)
on conflict (action, resource, scope) do nothing;

insert into role_has_privilege (role, privilege)
select rhp.role, n.id
from role_has_privilege rhp
         join privilege o on o.id = rhp.privilege and o.resource = 'ADMINISTRATION' and o.scope = 'GLOBAL'
         join privilege n on n.resource = 'TEMPLATE' and n.scope = 'GLOBAL' and n.action = o.action
where o.action in ('READ', 'UPDATE')
on conflict do nothing;
