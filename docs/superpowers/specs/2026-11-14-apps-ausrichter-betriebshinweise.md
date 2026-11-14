# Betriebshinweise: Apps, Einstellungen, Ausrichter

Hinweise fürs Ausrollen der Stufen des Umbaus (Design `2026-11-14-apps-einstellungen-ausrichter-design.md`). Jede
Stufe ergänzt ihren Abschnitt.

## B1: Ausrichter im Schema (ADR-0113)

**Migrationen:** `V202611142100__ausrichter.sql` (Tabelle `organizer`, erster Ausrichter, Spalte `organizer` an
Veranstaltung, Katalogen, Vorlagen, Standards, Mailvorlagen, Zählern, Rechnungen und eigenen Rollen) und
`V202611142110__ausrichter_alte_eindeutigkeiten.sql` (installationsweite Eindeutigkeiten weg, Primärschlüssel je
Ausrichter). Beide laufen beim Start des Backends (Flyway).

1. **Vorher einen Dump ziehen.** Die Migration ändert Primärschlüssel (`document_template_usage`,
   `gap_document_template_usage`, `email_individual_template`, `sequence`) und Eindeutigkeiten (`invoice.invoice_number`,
   Bedingungs- und Tempo-Namen). Einen Rückweg ohne Dump gibt es nicht; eine entfernte Migration bricht jede Datenbank,
   die sie schon sah (AGENTS.md, Abschnitt 7).
   ```bash
   pg_dump -Fc -d <db> > vor-b1-$(date +%Y%m%d-%H%M).dump
   ```
2. **Dauer und Sperren:** Die Spalten kommen mit konstantem Default (Postgres schreibt die Tabellen dabei nicht um);
   die Fremdschlüssel prüfen jede Zeile einmal. Gemessen an der Kopie der Materialvermietungs-Datenbank (vier
   Veranstaltungen, 29 Wettkämpfe, 103 Meldungen): beide Migrationen zusammen 0,2–0,5 s (Flyway-Log). Bei
   Produktionsgrößen (eine Regatta, einige tausend Zeilen je Katalog und Rechnung) liegt das im Sekundenbereich.
   Jede Migration sperrt die 22 Ausrichter-Tabellen sowie `role`, `payee_bank_account` und
   `contact_information_usage` exklusiv bis zu ihrem Ende; weil Flyway beim Start läuft, bevor das Backend Anfragen
   annimmt, trifft das nur andere Clients derselben Datenbank (etwa ein zweites Backend oder ein `psql` mit offener
   Transaktion – vorher beenden, sonst wartet die Migration auf deren Sperren).
3. **Abbruch mitten in der Migration:** Flyway führt jede der beiden Dateien in einer eigenen Transaktion aus
   (Postgres-DDL ist transaktional). Bricht `…2100` ab, ist nichts geändert. Bricht `…2110` ab, bleibt `…2100`
   angewandt: Spalten und Ausrichter sind da, die alten installationsweiten Eindeutigkeiten stehen zusätzlich noch –
   das ist mit einem Ausrichter ein gültiger Zustand, aber das Backend startet nicht, solange Flyway scheitert.
   Ursache beheben und neu starten; Flyway setzt bei `…2110` fort. Nur wenn ein Eintrag mit `success = false` in
   `flyway_schema_history` stehen bleibt, vorher `flyway repair`. Zurück vor B1 geht es nur über den Dump.
4. **Erster Ausrichter:** Kennung `00000000-0000-0000-0001-000000000001`, Name „Ausrichter“, Kurzname `ausrichter`.
   Beides sind Platzhalter, bis die Oberfläche sie ändern kann (Stufe C3). Bis dahin per SQL umbenennen, falls nötig:
   `update ready2race.organizer set name = '…', short_name = '…' where id = '00000000-0000-0000-0001-000000000001';`
   Der Kurzname ist klein geschrieben, Ziffern und Bindestriche erlaubt, und wird später Teil der Adresse.
5. **Prüfen nach dem Start:** `select count(*) from ready2race.organizer;` ergibt 1; keine Zeile einer
   Ausrichter-Tabelle hat `organizer is null` (Pflichtspalte); eigene Rollen tragen den Ausrichter, Job-Rollen nicht.
6. **Verhalten:** unverändert, API unverändert. Kein zweiter Ausrichter vor Stufe B4 – das Lesen filtert noch nicht.
7. **WebDAV-Austausch zwischen Installationen** bleibt möglich: Der Import setzt jede importierte Zeile auf den
   Ausrichter des Ziels, gleich welche Kennung der Export trägt; Exporte von vor B1 (ohne Spalte) gehen ebenso,
   einschließlich eigener Rollen.
8. **Out-of-order-Migrationen:** Flyway läuft mit `outOfOrder(true)`. Eine später gemergte Migration mit älterer
   Nummer läuft nach B1 und sieht das neue Schema: Legt sie eigene Rollen (`static = false`) oder Standard-Bankkonto
   bzw. -Kontakt (`event is null`) an, muss sie `organizer` setzen, sonst scheitert sie am Check. Katalogzeilen
   bekommen bis B4 den Default.
