set search_path to ready2race, pg_catalog, public;

-- Stufe B3a (ADR-0117): Rechte je App. UPDATE EVENT ist nicht mehr der Universalschlüssel; seine
-- Teile liegen an eigenen Ressourcen (COMPETITION, EXECUTION, TIMING, TASK, TEMPLATE) bzw. an den
-- schon bestehenden (REGISTRATION, INVOICE, RESULT, LIVE_DASHBOARD, BOARD, STREAM). Niemand verliert
-- ein Recht: Jede Rolle mit UPDATE EVENT bekommt alle Teilrechte, jede Rolle mit READ EVENT das Lesen
-- der Kataloge (bisher mit READ EVENT). Zuweisungen und Einladungen bleiben, wie sie sind.
--
-- Die Privilegien-Zeilen legt die Migration selbst an: Der Start sät Privilegien erst nach Flyway
-- (`initializeDatabase`), findet sie dann vor und legt sie nicht doppelt an (eindeutiger Index auf
-- action, resource, scope). Wiederholt ausgeführt ändert das Skript nichts.

-- 1. Privilegien, die beim Migrieren noch fehlen können (frische Datenbank: noch gar keine).
insert into privilege (id, action, resource, scope)
select gen_random_uuid(), v.action, v.resource, 'GLOBAL'
from (values ('UPDATE', 'COMPETITION'), ('UPDATE', 'EXECUTION'), ('UPDATE', 'TIMING'), ('UPDATE', 'TASK'),
             ('READ', 'TEMPLATE'), ('UPDATE', 'TEMPLATE'),
             ('UPDATE', 'REGISTRATION'), ('UPDATE', 'INVOICE'), ('UPDATE', 'RESULT'),
             ('UPDATE', 'LIVE_DASHBOARD'), ('UPDATE', 'BOARD'), ('UPDATE', 'STREAM')) v(action, resource)
on conflict (action, resource, scope) do nothing;

-- 2. UPDATE EVENT (voll) ⇒ alle Teilrechte.
insert into role_has_privilege (role, privilege)
select rhp.role, n.id
from role_has_privilege rhp
         join privilege o on o.id = rhp.privilege and o.action = 'UPDATE' and o.resource = 'EVENT' and o.scope = 'GLOBAL'
         join privilege n on n.scope = 'GLOBAL' and (n.action, n.resource) in (
    ('UPDATE', 'COMPETITION'), ('UPDATE', 'EXECUTION'), ('UPDATE', 'TIMING'), ('UPDATE', 'TASK'),
    ('READ', 'TEMPLATE'), ('UPDATE', 'TEMPLATE'), ('UPDATE', 'REGISTRATION'), ('UPDATE', 'INVOICE'),
    ('UPDATE', 'RESULT'), ('UPDATE', 'LIVE_DASHBOARD'), ('UPDATE', 'BOARD'), ('UPDATE', 'STREAM'))
on conflict do nothing;

-- 3. READ EVENT (voll) ⇒ Kataloge lesen (bisher mit READ EVENT).
insert into role_has_privilege (role, privilege)
select rhp.role, n.id
from role_has_privilege rhp
         join privilege o on o.id = rhp.privilege and o.action = 'READ' and o.resource = 'EVENT' and o.scope = 'GLOBAL'
         join privilege n on n.action = 'READ' and n.resource = 'TEMPLATE' and n.scope = 'GLOBAL'
on conflict do nothing;
