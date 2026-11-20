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

## B2: Geltungsbereiche (ADR-0115)

**Migrationen:** `V202611142300__geltungsbereiche.sql` (Spalten `organizer`/`event`/`id` an `app_user_has_role` und
`app_user_invitation_has_role`, `app_user` an `app_user_invitation`, `organizer` an `webdav_import_process`, Bestand),
`V202611142310__geltungsbereiche_schluessel.sql` (Schlüssel auf `id`, eindeutig `(Konto, Rolle, Ausrichter,
Veranstaltung)` nulls not distinct). **Vorher einen Dump ziehen** (`pg_dump`, mindestens `app_user_has_role`,
`app_user_invitation*`, `email_address`).

**Was die Migration mit bestehenden Rollen tut:**
- bleiben **plattformweit**: Superadmin, Nutzer, Vereinsvertreter, Materialanbieter und jede Rolle mit einem
  Plattform-Privileg (alles auf SYSTEM, ADMINISTRATION, WEB_DAV, MATERIAL; auf USER/CLUB alles außer Lesen) – also
  Admin und Kopien von Admin. Diese Konten sind danach die Betreiber.
- wandern **zum ersten Ausrichter**: Wettkampfleitung, Meldestelle, Kasse, Schiedsrichter, Zeitnahme, Sprecher, Regie,
  Helfer-Jobs und eigene Rollen ohne Plattform-Privileg; offene Einladungen mit diesen Rollen ebenso.
- Vorher messen (Produktionsabzug): welche Zuweisung wohin wandert –
  `select r.name, count(*) filter (where not exists(select 1 from role_has_privilege rhp join privilege p on p.id=rhp.privilege where rhp.role=r.id and (p.resource in ('SYSTEM','ADMINISTRATION','WEB_DAV','MATERIAL') or (p.resource in ('USER','CLUB') and p.action<>'READ')))) as zum_ausrichter, count(*) from app_user_has_role a join role r on r.id=a.role group by r.name;`
- Mit genau einem Ausrichter ändert sich für kein Konto etwas (Beleg `AssignmentScopeMigrationTest`). Sichtbar neu:
  `GET /login` trägt `grants`, Konten `assignments`, Veranstaltungen `organizerId`.

**Verhalten im Betrieb:**
- Jede Anfrage wird im Kontext geprüft; Objekte einer Anfrage, die nicht zusammengehören (Wettkampf einer anderen
  Veranstaltung unter `/event/{id}`), ergeben **404** statt der Bearbeitung.
- OWN an einer **unveröffentlichten** Veranstaltung gilt für Vereinsvertreter nicht mehr (403 statt bisher meist 404).
- `GET /app/{qrCode}` liefert die Einzelheiten eines Bands nur noch an Konten mit vollem Recht in dessen Veranstaltung;
  alle anderen angemeldeten Konten sehen den öffentlichen Zuschnitt.
- Bankverbindung, Kontakt und Vorlagen zuordnen, Kassenbuchung: Rumpf wird vor der Rechteprüfung gelesen (leerer
  Rumpf → 400).
- Kopfzeile `X-Organizer` (CORS freigegeben) nennt den Ausrichter einer Anfrage ohne Veranstaltung. Solange es einen
  Ausrichter gibt, ist sie entbehrlich. **Mit einem zweiten Ausrichter (B4)** braucht ein Betreiber sie zum Anlegen von
  Katalogzeilen, sonst bricht `OrganizerContext.ofRequest()` mit 500 ab.
- WebDAV-Import: Der Zielausrichter wird beim Anstoßen gespeichert (`webdav_import_process.organizer`).

**Rollback:** Die alte Version ignoriert `organizer`/`event` und liest jede Zuweisung wieder installationsweit (keine
Rechte gehen verloren, aber Zuweisungen an einer Veranstaltung gelten dann überall). Doppelte (Konto, Rolle)-Zeilen aus
mehreren Kontexten stören sie nicht. Einladungen an bestehende Konten (`app_user` gesetzt) kann die alte Version nicht
annehmen; vor einem Rollback löschen: `delete from app_user_invitation where app_user is not null;`.

### Nachtrag Review B2 (15.11.2026)

**Wer bekommt mit einem zweiten Ausrichter mehr (Gegenrichtung zur Migration)?** Die Migration hält jede Rolle mit
einem Plattform-Privileg plattformweit – auch dann, wenn sie daneben Veranstaltungsrechte trägt. Solange es einen
Ausrichter gibt, ist das gleichwertig. **Sobald ein zweiter Ausrichter existiert (B4), arbeiten diese Konten in jeder
seiner Veranstaltungen** (Betreiber nach Design 6.3). Betroffen sind die Rolle „Admin“, Kopien von Admin und jede
eigene Rolle, die auch nur *lesend* ein Plattform-Recht trägt (z. B. READ MATERIAL, READ ADMINISTRATION, READ WEB_DAV)
oder schreibend auf USER/CLUB. Das weicht von Design 6.2 („bestehende Zuweisungen gelten beim ersten Ausrichter“) ab
und ist vor dem Anlegen des zweiten Ausrichters zu entscheiden: entweder diese Konten bewusst als Betreiber führen oder
ihre Rolle teilen (Plattform-Teil ohne Kontext, Veranstaltungsrechte beim ersten Ausrichter). Messen:

```sql
select u.email, r.name
from app_user_has_role a join app_user u on u.id = a.app_user join role r on r.id = a.role
where a.organizer is null and a.event is null
  and a.role not in ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002',
                     '00000000-0000-0000-0000-000000000040')
  and exists(select 1 from role_has_privilege rhp join privilege p on p.id = rhp.privilege
             where rhp.role = a.role and p.resource not in ('SYSTEM','ADMINISTRATION','WEB_DAV','MATERIAL','USER','CLUB'));
```

In `r2r_apps_b2` liefert sie nur das Superadmin-Konto; in Produktion sind die Admin-Konten zu erwarten.

**Geändertes Verhalten durch die Korrekturen:**
- `PUT /app/appuser` und `PUT /app/participant` (Band zuordnen) prüfen in der Veranstaltung aus dem Rumpf (`eventId`):
  Helfer mit Rolle nur an der Veranstaltung kommen jetzt durch (vorher 403), Konten anderer Ausrichter nicht mehr
  (vorher schrieben sie). Leerer Rumpf → 400 vor der Anmeldeprüfung.
- Objekt-Kennungen im Rumpf, die nicht zum Kontext gehören, ergeben 404 „Object not found in this context“: Tage am
  Wettkampf, Katalog-Objekte an Wettkampf und Wettkampf-Vorlage (Kategorie, Bezugsgröße, Ablauf-Vorlage,
  Teilnehmertyp, Gebühr), Wertungskategorien an der Veranstaltung, Startlisten-/Importformat der Zeitnahme,
  Arbeitsart einer Schicht, Dokumenttyp eines Dokuments, Bedingung/Wettkampf/Teilnehmertyp bei Bestätigungen,
  Wertungskategorie und Gebühren einer Meldung.
- Offene Einladungen gelten nur noch, solange der Einladende das Team-Recht im Kontext der Einladung hält; sonst
  antworten Annahme und Bestätigung 404 wie bei einer unbekannten Einladung (neu einladen).
- Offene Websocket-Verbindungen (Boards, Szenen, Zeitnahme) werden nur beim Aufbau geprüft; ein Entzug wirkt erst
  beim nächsten Verbindungsaufbau (wie vorher). Anfragen wirken sofort (Zuweisungen kommen je Anfrage aus der Sicht).

## B3a: Rechte je App (ADR-0117)

**Migration** `V202611202100__rechte_je_app.sql` (nur Daten, kein Schema): legt sechs neue Privilegien an
(`UPDATE COMPETITION/EXECUTION/TIMING/TASK`, `READ/UPDATE TEMPLATE`) und gibt jeder Rolle mit `UPDATE EVENT`
(voll) alle Teilrechte, jeder Rolle mit `READ EVENT` (voll) `READ TEMPLATE`. Wiederholbar (`on conflict do nothing`),
kein Abbau-Schritt, `UPDATE EVENT` bleibt bestehen. Rollback: Die zusätzlichen `role_has_privilege`-Zeilen schaden dem
alten Jar nicht (es kennt die Ressourcen nicht und prüft sie nie); der Start des alten Jars entfernt sie bei den
statischen Rollen über `JobSeeder.syncExact`, eigene Rollen behalten sie.

**Vor dem Einspielen an einem Produktionsabzug zählen – bewusste Weitungen.** Eigene Rollen mit `UPDATE EVENT`, denen
eines der Teilrechte mit bestehender Ressource fehlt, dürfen danach mehr (Meldungen bearbeiten, Rechnungen als bezahlt
markieren, Challenge-Ergebnisse prüfen, Dashboard-, Board- und Stream-Aktionen):

```sql
set search_path to ready2race, pg_catalog, public;
select r.name, r.static,
       array(select x from unnest(array['REGISTRATION','INVOICE','RESULT','LIVE_DASHBOARD','BOARD','STREAM']) x
             where not exists (select 1 from role_has_privilege q join privilege pq on pq.id = q.privilege
                               where q.role = r.id and pq.action = 'UPDATE' and pq.resource = x and pq.scope = 'GLOBAL')) as bekommt_dazu,
       (select count(*) from app_user_has_role h where h.role = r.id) as zuweisungen
from role r
join role_has_privilege rhp on rhp.role = r.id
join privilege p on p.id = rhp.privilege and p.action = 'UPDATE' and p.resource = 'EVENT' and p.scope = 'GLOBAL'
order by r.static, r.name;
```

Erwartung im Bestand: Admin/Superadmin und Wettkampfleitung bekommen nichts Fühlbares dazu (Admin hat alles,
Wettkampfleitung bekommt nur `UPDATE INVOICE`: Rechnungen als bezahlt markieren). Jede Zeile mit nicht leerem
`bekommt_dazu` und `static = false` dem Ausrichter nennen. Daneben lesen alle Rollen mit `READ EVENT` die
Dokument-Vorlagen (`GET /documentTemplate`, `/gapDocumentTemplate`, bisher `UPDATE EVENT`).

**Bewusste Verengung (Sicherheitsbefund):** Zuweisungen **an einer Veranstaltung** legen keine Veranstaltung mehr an
(`POST /event`), löschen keine (`DELETE /event/{id}`), schreiben keine Kataloge (Gebühren, Kategorien, Vorlagen,
Bankverbindungen, Kontakte …) und keine Rollen – auch nicht mit `?event=` in der Query (vorher ging das, belegt gegen
das B2-Backend). Wer das in Produktion an einer Veranstaltung tat, braucht eine Zuweisung beim Ausrichter:

```sql
select u.email, r.name, h.event
from app_user_has_role h join app_user u on u.id = h.app_user join role r on r.id = h.role
where h.event is not null and exists (
  select 1 from role_has_privilege q join privilege p on p.id = q.privilege
  where q.role = r.id and ((p.resource = 'EVENT' and p.action in ('CREATE','DELETE'))
                           or (p.resource in ('TEMPLATE','ROLE') and p.action <> 'READ')));
```

**Geändertes Verhalten sonst:**
- Anbieter einladen (`PUT /event/{id}/materialProvider/{providerId}`) verlangt nur noch `UPDATE EVENT` (vorher
  zusätzlich `READ MATERIAL`, ein Plattform-Recht – beim Ausrichter oder an einer Veranstaltung also nie möglich).
- Boards und Szenen ändern verlangen `UPDATE BOARD` bzw. `UPDATE STREAM` (der Umweg über `UPDATE EVENT` entfällt; die
  Migration gibt `UPDATE EVENT`-Rollen beides).
- Bankverbindung/Kontakt/Dokumentvorlage **einer Veranstaltung** zuordnen: `UPDATE INVOICE` (Vorlagen nach Typ:
  Rechnung = Kasse, Meldebericht = `UPDATE REGISTRATION`, Startliste = `UPDATE EXECUTION`); die **Vorgabe des
  Ausrichters** (ohne `event`) `UPDATE TEMPLATE`.
- Rundenstruktur einer **Wettkampf-Vorlage** (`/competitionTemplate/{id}/competitionSetup`) ist Katalog
  (`UPDATE TEMPLATE`), die eines Wettkampfs Planung (`UPDATE COMPETITION`).
- Die Oberfläche fragt weiter `updateEventGlobal` ab (Umstellung nach B3b, Spur A); für Admin und Wettkampfleitung
  ändert sich nichts. Eigene Rollen mit nur einem der neuen Rechte sehen Knöpfe erst nach der Umstellung.
- **Weitungen der statischen Jobs (Review B3a, vorher/nachher gemessen):** Meldestelle richtet Meldungen ein
  (Mail an Vereine samt Empfängerliste, Teilnahmebedingungen der Veranstaltung anlegen/löschen/QR-Pflicht,
  Bedingungen bestätigen, Meldebericht-Vorlage der Veranstaltung); Kasse ordnet Bankverbindung, Kontakt und
  Rechnungsvorlage der Veranstaltung zu; Schiedsrichter ändern den Prüfungsschweregrad; **Sprecher schalten den
  „Hinweis für alle“** (`PUT /event/{id}/notice`, weil der Sprecher bis B3b noch `UPDATE BOARD` trägt).
- **Rechnungen** löst die Kontextprüfung seit dem Review B3a auf die Veranstaltung ihrer Meldung auf. Vorher
  markierte eine Kasse nur an Veranstaltung A1 mit `?event=A1` jede Rechnung einer anderen Veranstaltung desselben
  Ausrichters als bezahlt. Den Rechnungs-Download eines Vereins (OWN) gibt es damit nur, solange die Veranstaltung
  veröffentlicht ist.
- **Offen bis B4:** Katalog-Listen filtern nicht nach Ausrichter. Wer an irgendeiner Veranstaltung READ TEMPLATE
  oder Kasse hat, liest mit `?event=<seine>` die Bankverbindungen (IBAN), Kontakte und Vorlagen **aller** Ausrichter;
  ebenso `GET /invoice` alle Rechnungen. Solange es nur einen Ausrichter gibt, ist das ohne Wirkung; vor dem
  zweiten Ausrichter in Produktion muss B4 stehen.
- Die zweite Messabfrage oben listet jede Wettkampfleitung an einer Veranstaltung (der Job trägt CREATE/DELETE
  EVENT); ein Treffer heißt nur, dass das Konto Kataloge an der Veranstaltung nicht mehr schreibt, nicht, dass es
  das je tat.

## B3b: Abschnitte der Veranstaltung und Jobs je App (ADR-0119)

**Migration** `V202611202210__jobs_neu_gebuendelt.sql` (neue Tabelle `role_job_baseline`, Daten): legt die Rollen
Leitung des Ausrichters (`…0013`), Anzeigen (`…0024`), Helfer-Koordination (`…0034`) an, gibt jeder Zuweisung und
Einladung des Sprechers (`…0022`) den Job Anzeigen im selben Kontext dazu und setzt die Grundlinie bestehender
Kopien von Jobs auf die Privilegien ihrer statischen Rolle. Wiederholbar (`on conflict do nothing`). Beim ersten
Start danach: Der statische Sprecher verliert `UPDATE BOARD` (Boards einrichten und den „Hinweis für alle“ schalten
jetzt Anzeigen, Renntag bzw. Wettkampfleitung), die Zeitnahme **und alle ihre Kopien** bekommen `UPDATE TIMING`
(richten Leitstand, Posten, Typen, Profil ein). Kopien des Sprechers behalten `UPDATE BOARD`.

**Vor dem Einspielen zählen – was die Migration anfasst:**

```sql
set search_path to ready2race, pg_catalog, public;
select 'Zuweisungen Sprecher → +Anzeigen' as was, count(*) from app_user_has_role where role = '00000000-0000-0000-0000-000000000022'
union all
select 'Einladungen Sprecher → +Anzeigen', count(*) from app_user_invitation_has_role where role = '00000000-0000-0000-0000-000000000022'
union all
select 'Kopien von Jobs (Grundlinie)', count(*) from role where not static and job is not null
union all
select 'Kopien der Zeitnahme (+UPDATE TIMING)', count(*) from role where not static and job = 'TIMEKEEPER';
```

Gemessen gegen `r2r_apps_b2` vor der Migration (20.11.2026): 3 Sprecher-Zuweisungen (1 beim Ausrichter, 2 an
Veranstaltungen), 0 Einladungen, 0 Kopien von Jobs. Rollback: Das alte Jar kennt
`role_job_baseline` nicht (stört nicht), gibt dem statischen Sprecher `UPDATE BOARD` zurück und nimmt der statischen
Zeitnahme `UPDATE TIMING` (Kopien behalten es); die zusätzlichen Anzeigen-Zuweisungen bleiben stehen (Rolle `…0024`
ohne Privilegien unter dem alten Jar – wirkungslos, aber in der Teamliste sichtbar).

**Geändertes Verhalten:**
- `GET /event`, `GET /event/{id}`: `invoicePrefix`, `invoicesProduced`, `lateInvoicesProduced` nur noch mit READ oder
  UPDATE INVOICE (vorher mit jedem vollen READ EVENT). Das alte `PUT /event/{id}` verlangt UPDATE INVOICE ohnehin,
  ein Schreiber sieht den Präfix also immer.
- `POST /event`: nur `name` und `challengeEvent` Pflicht, Schalter mit Vorgaben.
- `POST /event/{id}/finalizeRegistrations` **ohne** `alignMaterialNumbers` nutzt die Regel der Veranstaltung und
  schreibt sie nicht (vorher: fehlend = `false`, die Fixierung setzte die Regel zurück). Der heutige Fixieren-Dialog
  sendet den Parameter; bis Spur A ihn entfernt, ändert sich in der Oberfläche nichts.
- `DELETE /event/{id}/workshift/{id}` löscht jetzt (vorher 500, falscher Pfadparameter).
- Kopien von Jobs: Der Start gibt einer Kopie nichts mehr zurück, was die Leitung ihr genommen hat. Eine Kopie ohne
  Grundlinie (z. B. aus einem WebDAV-Import) bekommt beim nächsten Start einmal alle Job-Privilegien wie bisher.
- Vereinsfilter (OWN) an einer Stelle (`ClubFilter`): Ein Konto mit OWN-Recht ohne Verein sieht in Listen nichts und
  lädt keine Team-Ergebnisdokumente ohne Verein (vorher verglich jede Stelle selbst, teils gegen `club = null`).
