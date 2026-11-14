set search_path to ready2race, pg_catalog, public;

-- Stufe B2 (ADR-0115): Eine Rollenzuweisung gilt plattformweit (ohne Kontext), bei einem Ausrichter
-- oder an einer Veranstaltung. Der Kontext deckelt den Geltungsbereich der Rollen-Privilegien:
-- mit Veranstaltung höchstens EVENT, mit Ausrichter höchstens ORGANIZER, ohne GLOBAL (Plattform).

alter table app_user_has_role
    add column id        uuid not null default gen_random_uuid(),
    add column organizer uuid references organizer on delete cascade,
    add column event     uuid references event on delete cascade,
    add constraint app_user_has_role_one_context check (organizer is null or event is null);

create unique index app_user_has_role_id_idx on app_user_has_role (id);
create index on app_user_has_role (organizer);
create index on app_user_has_role (event);

alter table app_user_invitation_has_role
    add column id        uuid not null default gen_random_uuid(),
    add column organizer uuid references organizer on delete cascade,
    add column event     uuid references event on delete cascade,
    add constraint app_user_invitation_has_role_one_context check (organizer is null or event is null);

create unique index app_user_invitation_has_role_id_idx on app_user_invitation_has_role (id);
create index on app_user_invitation_has_role (organizer);
create index on app_user_invitation_has_role (event);

-- Einladung an eine Adresse, die schon ein Konto hat: Die Einladung trägt das Konto, das sie
-- angemeldet bestätigt (Design 6.3). Sie belegt die Adresse nicht in email_address - die gehört
-- dem Konto - und darf neben weiteren Einladungen desselben Kontos stehen.
alter table app_user_invitation
    add column app_user uuid references app_user on delete cascade;

create index on app_user_invitation (app_user);

drop index app_user_invitation_email_idx;
create unique index app_user_invitation_email_idx on app_user_invitation (email) where app_user is null;

drop rule unique_email_app_user_invitation on app_user_invitation;
create rule unique_email_app_user_invitation as on insert
    to app_user_invitation
    where new.app_user is null
    do also
    insert into email_address
    values (new.email);

drop rule delete_email_app_user_invitation on app_user_invitation;
create rule delete_email_app_user_invitation as on delete
    to app_user_invitation
    where old.app_user is null
    do also
    delete
    from email_address
    where email = old.email;

-- Bestand (Festlegung 11: niemand verliert ein Recht). Ohne Kontext bleiben die systemverwalteten
-- Rollen (Nutzer, Vereinsvertreter, Materialanbieter), der Superadmin und jede Rolle, die ein
-- Privileg auf einer Ressource der Plattform trägt, das nur plattformweit wirkt (alles auf SYSTEM,
-- ADMINISTRATION, WEB_DAV, MATERIAL; auf USER und CLUB alles außer Lesen) - eine solche Rolle beim
-- Ausrichter verlöre diese Privilegien. Alle übrigen Zuweisungen und offenen Einladungen wandern
-- zum ersten Ausrichter; solange es nur ihn gibt, gilt dort jedes Recht wie vorher.
update app_user_has_role auhr
set organizer = '00000000-0000-0000-0001-000000000001'
where auhr.role not in ('00000000-0000-0000-0000-000000000001',
                        '00000000-0000-0000-0000-000000000002',
                        '00000000-0000-0000-0000-000000000003',
                        '00000000-0000-0000-0000-000000000040')
  and not exists(select 1
                 from role_has_privilege rhp
                          join privilege p on p.id = rhp.privilege
                 where rhp.role = auhr.role
                   and (p.resource in ('SYSTEM', 'ADMINISTRATION', 'WEB_DAV', 'MATERIAL')
                     or (p.resource in ('USER', 'CLUB') and p.action <> 'READ')));

update app_user_invitation_has_role iahr
set organizer = '00000000-0000-0000-0001-000000000001'
where iahr.role not in ('00000000-0000-0000-0000-000000000001',
                        '00000000-0000-0000-0000-000000000002',
                        '00000000-0000-0000-0000-000000000003',
                        '00000000-0000-0000-0000-000000000040')
  and not exists(select 1
                 from role_has_privilege rhp
                          join privilege p on p.id = rhp.privilege
                 where rhp.role = iahr.role
                   and (p.resource in ('SYSTEM', 'ADMINISTRATION', 'WEB_DAV', 'MATERIAL')
                     or (p.resource in ('USER', 'CLUB') and p.action <> 'READ')));

-- Der Zielausrichter eines WebDAV-Imports wird beim Anstoßen festgehalten; der Job liest ihn hier
-- statt aus einer Anfrage, die es dann nicht mehr gibt.
alter table webdav_import_process
    add column organizer uuid not null default '00000000-0000-0000-0001-000000000001' references organizer on delete cascade;
