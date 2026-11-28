-- C4 (ADR-0129): freiwillige Verbindung einer Person (Eintrag ihres Vereins) mit einem Konto.
--
-- Eine Person hat höchstens ein Konto, ein Konto höchstens eine Person je Verein. Beides erzwingen
-- Teil-Unique-Indizes über die aktiven Zeilen; eine gelöste Verbindung bleibt als Zeile stehen, damit der
-- Verein „gelöst“ sieht. Der Verein steht mit in der Zeile und folgt der Person über den Fremdschlüssel.

set search_path to ready2race, pg_catalog, public;

alter table participant
    add constraint participant_id_club_key unique (id, club);

create table participant_account_link
(
    id          uuid primary key,
    participant uuid      not null,
    club        uuid      not null,
    app_user    uuid      not null references app_user on delete cascade,
    origin      text      not null check (origin in ('INVITATION', 'SELF_REGISTRATION', 'MIGRATION')),
    created_at  timestamp not null,
    created_by  uuid references app_user on delete set null,
    released_at timestamp,
    released_by uuid references app_user on delete set null,
    foreign key (participant, club) references participant (id, club) on delete cascade on update cascade
);

create unique index participant_account_link_active_participant
    on participant_account_link (participant) where released_at is null;
create unique index participant_account_link_active_user_club
    on participant_account_link (app_user, club) where released_at is null;
create index on participant_account_link (app_user);

-- Höchstens eine offene Einladung je Person; „Erneut senden“ ersetzt Token und Ablauf.
create table participant_account_invitation
(
    participant uuid primary key references participant on delete cascade,
    token       text      not null unique,
    email       text      not null,
    expires_at  timestamp not null,
    created_at  timestamp not null,
    created_by  uuid references app_user on delete set null
);

-- Bestand: Die Selbstregistrierung legte eine Person mit der E-Mail des Kontos an, von diesem Konto selbst.
-- Das wird zur ausdrücklichen Verbindung, wenn das Konto im Verein genau eine solche Person hat; Mehrdeutiges
-- bleibt unverbunden. Personen mit gleicher E-Mail, die ein anderes Konto angelegt hat, bleiben unverbunden.
with candidate as (
    select p.id as participant, p.club, u.id as app_user, p.created_at,
           count(*) over (partition by u.id, p.club) as per_user_club
    from participant p
             join app_user u on u.id = p.created_by and lower(p.email) = lower(u.email)
)
insert
into participant_account_link (id, participant, club, app_user, origin, created_at, created_by)
select gen_random_uuid(), participant, club, app_user, 'MIGRATION', created_at, app_user
from candidate
where per_user_club = 1;
