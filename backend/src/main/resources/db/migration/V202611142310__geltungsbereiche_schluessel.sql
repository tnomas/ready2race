set search_path to ready2race, pg_catalog, public;

-- Stufe B2, Abbau: Eine Rolle darf ein Konto jetzt in mehreren Kontexten tragen (Schiedsrichter an
-- zwei Veranstaltungen). Der alte Schlüssel (Konto, Rolle) fällt; Schlüssel ist die Kennung der
-- Zuweisung, eindeutig bleibt (Konto, Rolle, Ausrichter, Veranstaltung) mit "ohne Kontext" als
-- eigenem Wert.

alter table app_user_has_role
    drop constraint app_user_has_role_pkey;
drop index app_user_has_role_id_idx;
alter table app_user_has_role
    add primary key (id),
    add constraint app_user_has_role_unique unique nulls not distinct (app_user, role, organizer, event);

alter table app_user_invitation_has_role
    drop constraint app_user_invitation_has_role_pkey;
drop index app_user_invitation_has_role_id_idx;
alter table app_user_invitation_has_role
    add primary key (id),
    add constraint app_user_invitation_has_role_unique unique nulls not distinct (app_user_invitation, role, organizer, event);
