set search_path to ready2race, pg_catalog, public;

-- Stufe B3b (ADR-0119): Jobs neu gebündelt. Neu sind Leitung des Ausrichters (…0013), Anzeigen (…0024)
-- und Helfer-Koordination (…0034); die Zeitnahme bekommt UPDATE TIMING, der Sprecher trägt nur noch
-- READ BOARD. Die Privilegien der statischen Rollen setzt wie immer der Start (`JobSeeder`); diese
-- Migration legt nur an, was vorher feststehen muss. Wiederholt ausgeführt ändert sie nichts.

-- 1. Grundlinie der Kopien: welche Job-Privilegien eine Kopie schon kennt. Der Start trägt einer Kopie
--    nur nach, was neu im Job ist - nie, was die Leitung ihr bewusst genommen hat (Review-Befund N4).
create table if not exists role_job_baseline
(
    role      uuid not null references role on delete cascade,
    privilege uuid not null references privilege on delete cascade,
    primary key (role, privilege)
);

-- Bestehende Kopien kennen den Job im Stand vor B3b: die Privilegien ihrer statischen Rolle. Beim ersten
-- Start nach dieser Migration bekommen sie genau das in B3b Neue (Zeitnahme: UPDATE TIMING).
insert into role_job_baseline (role, privilege)
select c.id, rhp.privilege
from role c
         join role s on s.static and s.job = c.job
         join role_has_privilege rhp on rhp.role = s.id
where not c.static
  and c.job is not null
on conflict do nothing;

-- 2. Die neuen statischen Rollen (Privilegien sät der Start). Anzeigen muss vor Schritt 3 bestehen.
insert into role (id, name, description, static, job, level, created_at, created_by, updated_at, updated_by)
select v.id::uuid, v.name, null, true, v.job, v.level, now(), su.id, now(), su.id
from (values ('00000000-0000-0000-0000-000000000013', 'Organizer management', 'ORGANIZER_MANAGEMENT', 'ORGANIZER'),
             ('00000000-0000-0000-0000-000000000024', 'Displays', 'DISPLAYS', 'EVENT'),
             ('00000000-0000-0000-0000-000000000034', 'Helper coordination', 'HELPER_COORDINATION', 'EVENT')) v(id, name, job, level)
         left join app_user su on su.id = '00000000-0000-0000-0000-000000000000'
on conflict (id) do nothing;

-- 3. Niemand verliert, was er heute tut: Jede Zuweisung und jede Einladung des Sprechers (statische
--    Rolle …0022) bekommt den Job Anzeigen im selben Kontext dazu. Kopien des Sprechers behalten UPDATE
--    BOARD ohnehin (der Start nimmt Kopien nichts).
insert into app_user_has_role (app_user, role, organizer, event)
select a.app_user, '00000000-0000-0000-0000-000000000024', a.organizer, a.event
from app_user_has_role a
where a.role = '00000000-0000-0000-0000-000000000022'
on conflict do nothing;

insert into app_user_invitation_has_role (app_user_invitation, role, organizer, event)
select i.app_user_invitation, '00000000-0000-0000-0000-000000000024', i.organizer, i.event
from app_user_invitation_has_role i
where i.role = '00000000-0000-0000-0000-000000000022'
on conflict do nothing;
