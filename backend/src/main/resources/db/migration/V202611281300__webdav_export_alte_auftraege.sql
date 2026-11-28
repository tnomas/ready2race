-- Entscheidung vom 28.11.2026 (ADR-0128): Alte WebDAV-Export-Aufträge von vor B4b (ohne Ausrichter) gehören dem
-- ersten Ausrichter. Der Sonderfall "Auftrag ohne Ausrichter exportiert alles und erscheint in jedem Kontext"
-- entfällt damit; V202611281310 macht die Spalte danach zur Pflicht (Umbau und Abbau getrennt).

set search_path to ready2race, pg_catalog, public;

update webdav_export_process
set organizer = '00000000-0000-0000-0001-000000000001'
where organizer is null;
