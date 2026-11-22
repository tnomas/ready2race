-- Apps je Veranstaltung (Stufe C1, ADR-0125). Kennungen wie im App-Verzeichnis des Frontends
-- (EventAppKey). Bestehende Veranstaltungen behalten alle Apps (Design 8): die Spaltenvorgabe gilt
-- beim Hinzufügen für jede vorhandene Zeile. Sie gilt auch für Direkt-Inserts (Seeds, Tests); eine
-- über die API angelegte Veranstaltung setzt ihre Auswahl selbst (Vorgabe: nur das Regattabüro).
-- Eine künftige App fehlt in den gespeicherten Listen und ist damit aus, bis jemand sie einschaltet.
alter table event
    add column apps text[] not null
        default '{raceOffice,referee,timing,boards,speaker,livestream,helpers,material}';
