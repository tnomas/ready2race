-- Seit wann gilt eine Rollenzuweisung? Die Team-Fläche zeigt es (ADR-0124). Der Bestand bleibt ohne
-- Datum (unbekannt); jede neue Zuweisung - über welchen Weg auch immer - bekommt den Zeitpunkt der
-- Anlage in der Zeitzone der App.
alter table app_user_has_role
    add column created_at timestamp;

alter table app_user_has_role
    alter column created_at set default (now() at time zone 'Europe/Berlin');
