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
2. **Dauer:** Die Spalten kommen mit konstantem Default (Postgres schreibt die Tabellen dabei nicht um); die
   Fremdschlüssel prüfen jede Zeile einmal. Gemessen an der Kopie der Materialvermietungs-Datenbank (vier
   Veranstaltungen, 29 Wettkämpfe, 103 Meldungen): beide Migrationen zusammen 0,2–0,5 s (Flyway-Log). Bei Produktionsgrößen (eine Regatta, einige tausend Zeilen je Katalog und
   Rechnung) liegt das im Sekundenbereich; die Sperren auf `event` und `invoice` halten so lange.
3. **Erster Ausrichter:** Kennung `00000000-0000-0000-0001-000000000001`, Name „Ausrichter“, Kurzname `ausrichter`.
   Beides sind Platzhalter, bis die Oberfläche sie ändern kann (Stufe C3). Bis dahin per SQL umbenennen, falls nötig:
   `update ready2race.organizer set name = '…', short_name = '…' where id = '00000000-0000-0000-0001-000000000001';`
   Der Kurzname ist klein geschrieben, Ziffern und Bindestriche erlaubt, und wird später Teil der Adresse.
4. **Prüfen nach dem Start:** `select count(*) from ready2race.organizer;` ergibt 1; keine Zeile einer
   Ausrichter-Tabelle hat `organizer is null` (Pflichtspalte); eigene Rollen tragen den Ausrichter, Job-Rollen nicht.
5. **Verhalten:** unverändert, API unverändert. Kein zweiter Ausrichter vor Stufe B4 – das Lesen filtert noch nicht.
6. **WebDAV-Austausch zwischen Installationen** bleibt möglich: Exporte tragen die Kennung des ersten Ausrichters, die
   überall gleich ist; ältere Exporte ohne die Spalte landen über den Übergangs-Default beim ersten Ausrichter.
