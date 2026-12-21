set search_path to ready2race, pg_catalog, public;

-- Testveranstaltung (ADR-0135): Eine Veranstaltung zum Üben und Proben. Sie ist nie öffentlich, erzeugt
-- keine Rechnungen, verschickt keine Mails und lässt sich samt allen Daten löschen.
-- Nur additiv und mit Default, damit ein älteres Backend gegen dieselbe Datenbank weiterläuft.
alter table event
    add column test boolean not null default false;

-- Die eine Stelle für „nie öffentlich“: Jede öffentliche Sicht fragt `published`, und eine Testveranstaltung
-- kann es nicht tragen.
alter table event
    add constraint event_test_never_published check (not (test and published));
