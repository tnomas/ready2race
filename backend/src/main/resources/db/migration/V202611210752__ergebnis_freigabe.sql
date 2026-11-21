-- Schritt „Ergebnisse freigeben“ (ADR-0122, Entscheidung vom 21.11.2026: optional).
-- Mit dem Schalter der Veranstaltung gilt das Ergebnis eines beendeten Laufs erst als
-- veröffentlicht, wenn jemand mit UPDATE RESULT es freigibt. Ohne Schalter bleibt alles wie bisher.
alter table event
    add column results_require_release boolean not null default false;

alter table competition_match
    add column result_released_at timestamp,
    add column result_released_by uuid references app_user on delete set null;
