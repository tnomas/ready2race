-- Folge von V202611281300 (ADR-0128): Jeder WebDAV-Export-Auftrag gehört einem Ausrichter. Der einzige Schreibweg
-- (WebDAVExportRequest.toRecord) setzt ihn aus dem geprüften Kontext.

set search_path to ready2race, pg_catalog, public;

alter table webdav_export_process
    alter column organizer set not null;
