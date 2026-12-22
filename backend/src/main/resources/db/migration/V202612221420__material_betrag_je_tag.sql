set search_path to ready2race, pg_catalog, public;

-- Abrechnungs-Export der Materialvermietung (ADR-0142, Stufe 4): Der Preis eines Angebots bleibt ein
-- Text ("55 € pro Tag, Kaution 100 €"). Ein optionaler Betrag je Tag macht den Export rechenbar; das
-- System schreibt weiter keine Rechnungen.
alter table material_offer
    add column price_per_day numeric(10, 2);

alter table material_offer
    add constraint material_offer_price_per_day_check check (price_per_day is null or price_per_day >= 0);
