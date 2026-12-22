# Ebenen: Plattform, Ausrichter, Veranstaltung – Bestandsaufnahme und Aufräumen

Stand 21.12.2026. Anlass: „Ich verstehe noch nicht, was global über alle Veranstalter gilt und was ein Veranstalter
über seine Veranstaltungen hinweg kann“ und „manchmal ist noch nicht klar, was zu einer Veranstaltung, zu einem
Veranstalter oder zur generellen Software gehört“. Die App sagt „Ausrichter“, wo im Gespräch „Veranstalter“ fällt.
Entscheidungen dazu: ADR-0137.

## 1. Die drei Ebenen in einem Absatz

- **Plattform** – die Software insgesamt. Gibt es einmal, für alle Ausrichter: Konten, Vereine und ihre Personen,
  Materialanbieter mit Arten und Stücken, Mailserver und das Erscheinungsbild, das gilt, wo ein Ausrichter nichts
  Eigenes festlegt. Pflegen die **Betreiber** (Konten mit einer Rolle ohne Kontext, die Plattform-Rechte trägt).
- **Ausrichter** – wer Veranstaltungen ausrichtet (der Mandant). Was hier liegt, gilt für **alle seine**
  Veranstaltungen: Name, Kurzadresse, Absender, Erscheinungsbild, Mailvorlagen, Kataloge und Vorlagen, Vorgaben
  (Bankverbindung, Kontakt, Dokumentvorlagen), eigene Rollen und sein Team, Rechnungen mit Zähler, Export/Import.
- **Veranstaltung** – eine Regatta. Was hier liegt, gilt nur für sie: Stammdaten, Apps, Wettkämpfe, Meldungen,
  Zeitplan, Läufe, Ergebnisse, ihr Team, Zeitnahme, Anzeigen, Livestream, Helfer, Angebote der Materialvermietung.

Eine Rollenzuweisung gilt genau auf einer dieser Ebenen (ADR-0115); der wirksame Bereich ist das Minimum aus dem
Privileg und dem Ort der Zuweisung.

## 2. Belege im Code

- **Ebene eines Rechts:** `Resource.level` in `backend/…/app/auth/entity/AccessScope.kt`.
  PLATFORM: SYSTEM, ADMINISTRATION, WEB_DAV, MATERIAL, USER, CLUB. ORGANIZER: EVENT, REGISTRATION, INVOICE,
  SUBSTITUTION, ROLE, STAFF, TEMPLATE. EVENT: APP_*, RESULT, LIVE_DASHBOARD, BOARD, STREAM, COMPETITION, EXECUTION,
  TIMING, TASK. `isPlatformOnly`: Plattform-Ressourcen wirken nur aus Zuweisungen ohne Kontext, außer Lesen von
  USER/CLUB. `isOrganizerOnly`: CREATE/DELETE EVENT und jedes Schreiben auf TEMPLATE und ROLE wirken nie aus einer
  Zuweisung an einer Veranstaltung.
- **Spalte `organizer`** (gehört dem Ausrichter): `bank_account`, `competition_category`,
  `competition_setup_template`, `competition_template`, `contact_information`, `document_template`,
  `document_template_usage`, `email_individual_template`, `event`, `event_document_type`, `fee`,
  `gap_document_template`, `gap_document_template_usage`, `invoice`, `match_result_import_config`,
  `named_participant`, `organizer_asset`, `pace_reference`, `participant_requirement`, `rating_category`,
  `sequence`, `startlist_export_config`, `webdav_export_process`, `webdav_import_process`, `work_type`; nullable
  (auch ohne Ausrichter möglich) an `role`, `app_user_has_role`, `app_user_invitation_has_role`,
  `contact_information_usage`, `payee_bank_account`.
- **Spalte `event`** (gehört der Veranstaltung): u. a. `competition`, `event_day`, `event_document`,
  `event_registration`, `event_schedule_slot`, `material_offer`, `event_has_material_provider`, `qr_codes`,
  `stream_scene`, `task`, `work_shift`, `timing_station`, `timing_mode`, `timing_tone_set`,
  `timing_start_sequence`, `timing_device_token`, `raceclocker_race`, `participant_tracking`.
- **Weder noch** (Plattform): `app_user*`, `club*`, `participant*`, `material_provider`, `material_type`,
  `material_item`, `global_configurations`, `smtp_config_override`, `privilege`, `organizer`.

## 3. Was gehört wohin

Spalte „Zeigt die Ebene“: vorher → nachher. „–“ heißt: stand nirgends.

### Plattform

| Seite / Menüeintrag | Adresse | Daten | Recht | Zeigt die Ebene |
|---|---|---|---|---|
| Konten (vorher „Benutzer:innen“) | `/user`, `/user/$id` | `app_user`, Einladungen, Registrierungen | READ USER | – → „Gilt für die ganze Plattform. Ein Konto gibt es einmal …“; für die Leitung mit dem Zusatz, dass sie alle Konten sieht, die nicht nur an andere Ausrichter gebunden sind |
| Plattformweite Zuweisungen (Abschnitt auf Konten) | `/user` | `app_user_has_role` ohne Kontext | READ ADMINISTRATION | Text erklärt jetzt, wer Betreiber ist |
| Vereine | `/club`, `/club/$id` | `club`, `participant` | READ CLUB (OWN: eigener Verein) | – → „Gilt für die ganze Plattform. Vereine gehören keinem Ausrichter …“ |
| Anbieter und Materialarten (Menü vorher „Materialvermietung“) | `/material/admin` | `material_provider`, `material_type` | READ MATERIAL | – → Satz der Plattform; Menüname = Überschrift |
| Material (Flotte des eigenen Anbieters) | `/material` | `material_item` | MATERIAL OWN/GLOBAL | unverändert; steht über den Bereichen, weil es dem Anbieter gehört |
| Alle Ausrichter (vorher „Ausrichter“, gleichlautend mit dem Bereich) | `/platform/organizers` | `organizer` | READ ADMINISTRATION | Untertitel → Satz der Plattform |
| Mailserver & Erscheinungsbild (vorher „System“) | `/administration` | `smtp_config_override`, Theme der Installation | READ ADMINISTRATION | – → „Gilt für die ganze Plattform. … gelten überall, wo ein Ausrichter nichts Eigenes festlegt“ |

### Ausrichter

| Seite / Menüeintrag | Adresse | Daten | Recht | Zeigt die Ebene |
|---|---|---|---|---|
| Rechnungen | `/invoices` | `invoice` (`organizer`), Zähler | READ INVOICE | stand **über** beiden Bereichen → im Bereich „Ausrichter“, Satz „alle Veranstaltungen dieses Ausrichters“ |
| Stammdaten & Absender | `/organizer` | `organizer` | READ/UPDATE TEMPLATE | Untertitel = Name → Satz mit Name |
| Erscheinungsbild | `/organizer/appearance` | `organizer_asset`, Theme | UPDATE TEMPLATE | ebenso; „wie die Installation“ → „wie die Plattform“ |
| Mailvorlagen | `/organizer/mails` | `email_individual_template` | UPDATE TEMPLATE | ebenso |
| Mitglieder & Rollen | `/organizer/members` | `app_user_has_role` (organizer), `role` (organizer) | READ STAFF / ROLE | ebenso; Spalte „Ebene“ der Rollen sagt „Plattform“ statt „Gesamt“ |
| Vorlagen: Regattabüro | `/organizer/templates?tab=…` | Kataloge, Vorlagen, Vorgaben, Finanzen & Kontakte | READ TEMPLATE | ebenso; „Konten“ (Bank) → „Bankverbindungen“, damit das Wort nicht zwei Dinge meint |
| Vorlagen: Zeitnahme | `/organizer/templates/timing` | `sequence`, `pace_reference` | READ TEMPLATE | ebenso |
| Vorlagen: Helfer | `/organizer/templates/helpers` | `work_type` | READ TEMPLATE | ebenso |
| Daten | `/organizer/data` | `webdav_*_process` | READ WEB_DAV | ebenso (siehe Auffälligkeit A4) |
| Veranstaltungen (Liste, Anlegen) | `/event` | `event` (`organizer`) | READ/CREATE EVENT | unverändert; das Menü „Veranstaltung wechseln“ gruppiert bei mehreren Ausrichtern nach Ausrichter |

### Veranstaltung

| Seite / Bereich | Adresse | Daten | Recht | Zeigt die Ebene |
|---|---|---|---|---|
| Einstellungen (alle Abschnitte) | `/event/$id/settings/$section` | `event`, je Abschnitt | Recht des Abschnitts | – → „Gilt nur für diese Veranstaltung. Auswahllisten … stammen vom Ausrichter.“ |
| Einstellungen › Dieses Gerät | `…/settings/device` | `localStorage` | – | → „Gilt nur auf diesem Gerät“ |
| Einstellungen › Team | `…/settings/team/team` | `app_user_has_role` (event) | READ STAFF | Satz der Veranstaltung; Block „Arbeitet hier über den Ausrichter“ mit Marke und Weg ins Team des Ausrichters |
| Einstellungen › Kasse: Bankverbindung, Kontakt | `…/settings/cash` | `payee_bank_account`, `contact_information_usage` | UPDATE INVOICE | zeigte schon „Geerbt vom Ausrichter: …“; unverändert |
| Auswahlen aus Katalogen (Wettkampf anlegen, Bedingungen, Wertungskategorien, Schichtplan, Dokumente) | in der Veranstaltung | Kataloge des Ausrichters | READ TEMPLATE bzw. Recht des Bereichs | „pflegt der Ausrichter“ → mit Marke und „Was dort steht, gilt für alle seine Veranstaltungen“; Weg nur mit UPDATE TEMPLATE |
| Apps (Regattabüro, Zeitnahme, …) | `/event/$id/…` | Daten der Veranstaltung | Recht der App | unverändert: der Rahmen (Veranstaltung ▾) trägt den Namen |

## 4. Auffälligkeiten

| Nr. | Befund | Umgang |
|---|---|---|
| A1 | „Rechnungen“ stand über den Bereichen, als gehöre sie niemandem. | In den Bereich „Ausrichter“ verschoben (Adresse bleibt). |
| A2 | „Ausrichter“ hieß zugleich der Bereich und die Plattform-Seite mit der Liste aller Ausrichter. | Seite heißt „Alle Ausrichter“. |
| A3 | „System“ sagte nicht, was dort liegt; „Installation“ und „Plattform“ meinten dasselbe. | „Mailserver & Erscheinungsbild“, überall „Plattform“. Stehen gelassen: „Konfiguration der Installation“ beim WebDAV-Zugang (meint den Server, nicht die Ebene). |
| A4 | „Daten“ (Export/Import) steht beim Ausrichter und prüft WEB_DAV, ein Plattform-Recht: Die Leitung eines Ausrichters sieht den Eintrag nicht, obwohl jeder Auftrag einem Ausrichter gehört. | Nicht geändert (Recht im Backend); in der Übersicht steht die Zeile beim Ausrichter, der Link nur mit Recht. Zur Entscheidung. |
| A5 | „Konten“ steht für die Leitung im Bereich „Ausrichter“, gehört aber der Plattform; mit `?event=` sieht auch eine Wettkampfleitung nur einer Veranstaltung alle Konten. | Seite nennt die Ebene; Befund 2 der Gegenprobe. |
| A6 | „Global zuweisen“ bei Bedingungen meinte „allen Teilnehmenden dieser Veranstaltung“, nicht die Plattform. | „Allen zuweisen“, „Für alle“ (de/en/da). |
| A7 | Bedingungen, Gebühren, Kategorien, Wettkampfvorlagen werden in der Veranstaltung ausgewählt, aber beim Ausrichter gepflegt; das stand nur als „pflegt der Ausrichter“. | Marke und Satz ergänzt. Aus einer Veranstaltung heraus lässt sich kein Katalogeintrag ändern (Server: nur beim Ausrichter, in der Gegenprobe 403) – es gibt also keinen Weg, der unbemerkt alle Veranstaltungen trifft. |
| A8 | Zeitnahme-Abläufe, Ton-Sätze und Profile gehören der Veranstaltung (`event` not null); beim Ausrichter liegen nur Sequenz-Vorlagen und Tempo-Referenzen. | Kein Fehler; die Übersicht führt die Zeitnahme deshalb bei der Veranstaltung und beim Ausrichter nur dessen Vorlagen. |
| A9 | Englisch: „organiser“ und „organizer“ gemischt. | Durchgehend „organizer“ (auch in Hilfetexten). |
| A10 | Hilfetexte (en) sagen „Platform administrators“, die App „operators“. | Gemeldet, nicht geändert (Hilfe gehört einem anderen Arbeitspaket). |
| A11 | Rolle „Admin“ beschrieb sich als „Alles außer Superadmin-Konten“, ohne zu sagen, dass sie Betreiber macht. | „Betreiber der Plattform: alles außer Superadmin-Konten.“ |
| A12 | `GET /invoice?event=<eigene>` liefert einem Konto nur an einer Veranstaltung die Rechnungen aller Veranstaltungen des Ausrichters. | Behoben am 22.12.2026: Die Liste folgt dem Veranstaltungskontext (`InvoiceContextTest`). |

## 5. Was sich in der Oberfläche geändert hat

1. Baustein `ScopeNote` + `LevelMark` am `PageHeader` (`scope`, `scopeDetail`); Logik in
   `components/ui/scopeLogic.ts` mit Tests.
2. Seitenleiste: Bereichsüberschriften mit Marke, einem Satz („Gilt für alle seine Veranstaltungen“ / „Gilt für
   alle Ausrichter“), Name des Ausrichters bzw. Umschalter; „Rechnungen“ im Bereich „Ausrichter“; neuer Eintrag
   „Die drei Ebenen“.
3. Seite „Die drei Ebenen“ (`/structure`) mit Schaubild, Pflegestellen und vier häufigen Fragen.
4. Menü „Veranstaltung wechseln“: „Verwaltung – Was über eine einzelne Veranstaltung hinaus gilt“.
5. Kontoseite: „Wo dieses Konto Rollen hat“ je Ebene.
6. Begriffe wie in Abschnitt 4.

## 6. Zweiter Durchgang: drei Fragen eines neuen Verwalters

- **„Wo stelle ich die Bankverbindung ein?“** – Die drei Ebenen › Häufige Fragen › Link „Zu den
  Bankverbindungen“ (`/organizer/templates?tab=finance`); von der Kasse der Veranstaltung aus sagt die Zeile
  „Geerbt vom Ausrichter“ und der Satz der Seite führt zur Übersicht.
- **„Gilt das für alle meine Regatten?“** – steht als erster Satz unter jeder Überschrift.
- **„Wer darf Konten anlegen?“** – Häufige Fragen mit Weg ins Team des Ausrichters; die Konten-Seite sagt, dass
  ein Konto einmal existiert.

Im ersten Durchgang fehlten die direkten Wege aus den Fragen, die Erklärung von „Betreiber“ an der Stelle, an der
man herabstuft, und ein Ziel für Vereinskonten (eigener Verein); das ist nachgezogen.

## 7. Offen

- A4 (Recht von „Daten“) und die Konten-Liste mit `?event=` (jede Leitung einer Veranstaltung sieht alle Konten der Plattform) brauchen eine Entscheidung im Backend; A12 (Rechnungsliste) ist behoben.
- Umschalter bei mehreren Ausrichtern: nur Logik getestet, nicht im Browser gesehen.
- Dänische Texte ohne Sprachkenntnis gegengelesen.
