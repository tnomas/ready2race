-- Ausrichter, Stufe B1, Abbau (ADR-0113): Die installationsweiten Eindeutigkeiten fallen, die je
-- Ausrichter aus V202611142100 tragen. Mit genau einem Ausrichter ändert das kein Verhalten.
--
-- Primärschlüssel der Standard-Zuordnungen, der Mailvorlagen und der Zähler wachsen um den
-- Ausrichter; damit ist auch der Fremdschlüssel-Index auf organizer abgedeckt.

set search_path to ready2race, pg_catalog, public;

alter table participant_requirement
    drop constraint participant_requirement_name_key;
alter table pace_reference
    drop constraint pace_reference_name_key;
drop index invoice_invoice_number_idx;

drop index payee_bank_account_event_idx;
drop index contact_information_usage_event_idx;

alter table document_template_usage
    drop constraint document_template_usage_pkey,
    add primary key (organizer, document_type);
alter table gap_document_template_usage
    drop constraint gap_document_template_usage_pkey,
    add primary key (organizer, type);
alter table email_individual_template
    drop constraint email_individual_template_pkey,
    add primary key (organizer, key, language);
alter table sequence
    drop constraint sequence_pkey,
    add primary key (organizer, consumer);

