# B3: Rechte je App

**Ziel:** `UPDATE EVENT` ist nicht mehr der Universalschlüssel. Jede App (und jeder Bereich des Regattabüros) hat ihr
Recht; wer die Rolle einer App hat, bedient sie **und richtet sie ein**. Helfer (Helfer-App) und Geräte (Token)
bedienen nur. `PUT /event` zerfällt in Abschnitte mit je einem Recht. Konten mit Rolle an einer Veranstaltung lesen
die Kataloge des Ausrichters, die ihr Bereich braucht, ohne sie ändern zu können. Beim Umstieg verliert niemand ein
Recht; erst danach werden die Jobs neu gebündelt.

**Spec:** Design `2026-11-14-apps-einstellungen-ausrichter-design.md` 2.4, 3.3, 5.4, 6.2, 6.3, 7.3, 7.4, 10–12;
Rechtekonzept `2026-09-07-rechtekonzept-design.md` §4, §6, Anhang A; ADR-0111, ADR-0114, ADR-0115, ADR-0116;
`docs/rechte.md`. **ADR:** 0117 „Rechte je App“ (mit B3a). **Migrationen:** `V202611202100__rechte_je_app.sql`
(B3a; ursprünglich als `V202611161000` geplant), `V202611202210__jobs_neu_gebuendelt.sql` (B3b; ursprünglich `V202611161100`). Vor dem Anlegen `ls backend/src/main/resources/db/migration |
tail` prüfen; ist eine Nummer belegt, die nächste freie nehmen und im Bericht nennen. Kein Abbau-Schritt: keine Spalte
fällt weg, `UPDATE EVENT` bleibt als Recht bestehen.

**Schnitt:** zwei Agentenläufe und ein Nachtrag.
- **B3a – Rechte und Routen:** Ressourcen, Ebenen, Regel „nur beim Ausrichter“, Migration „alle Teilrechte“,
  Übergangs-Jobs, alle 270 Routenprüfungen umgestellt, Kataloge lesbar im Veranstaltungskontext, Abnahmetests.
  Verhalten für alle bestehenden Konten gleich oder weiter; Frontend unverändert lauffähig.
- **B3b – Abschnitte und Jobs:** `PUT /event` in Abschnitte, Schreibweg Meldungsnummern-Regel, Anlegen-Vertrag,
  `invoicePrefix`, Rechnungsvorlage je Veranstaltung lesbar, Anbieter-Auswahl, Jobs neu gebündelt (+ Migration),
  die 30 OWN-Stellen.
- **B3c – Aufräumen nach Spur A** (erledigt am 22.11.2026): alter Voll-Schreibweg `PUT /event/{id}` und
  Schalter `alignMaterialNumbers` der Fixierung entfallen.

## Global Constraints

- Nur `backend/`, `api/`, `docs/`; Frontend nur `npm run generate` und die dadurch nötigen Anpassungen (neue
  `Resource`-Werte → `privilege.resource.<NAME>` in de/en/da, sonst bricht `tsc` an `strictKeyChecks`). Alles andere
  im Frontend ist Spur A (Abschnitt „Frontend-Folgen“).
- Maven nur über `…/scratchpad/umbau/mvn.sh`, ein Lauf zugleich; nach den Migrationen `clean test`; HttpIT einzeln
  (`*HttpIT` laufen nicht in `test`).
- Jede geänderte Route behält ihre `requireInContext`/`authenticateIn`-Zeilen (sie hängen an der Route, nicht am
  Recht, B2-Review). Kein `KIO.fail` ohne `!`.
- API-Vertrag: `documentation.yaml` und `api/src/*.tsp` gleichzeitig; `npm run generate` ohne Fremd-Diff.
- Commits deutsch, exakte Pfade, keine KI-Nennung.

## Review Focus

1. Die Zuordnungstabelle stimmt mit dem Code überein (der Matrixtest prüft die neue Spalte gegen die laufende App).
2. Keine Bestandsrolle erreicht nach der Migration eine Route weniger (Migrationstest), und die Weitungen sind genau
   die in „Migration“ genannten.
3. Organisationsweite Schreibrechte (Kataloge, Rollen, Veranstaltung anlegen/löschen) wirken nie aus einer Zuweisung
   an einer Veranstaltung – auch nicht mit `?event=` in der Query.
4. Abschnitte von `PUT /event` schreiben nur ihre Felder; `null`/fehlend heißt unverändert.

---

## 1. Rechte-Modell

**Aktionen bleiben vier, Scopes zwei, keine neue Aktion „einrichten“.** Die Trennung „bedienen“ ↔ „einrichten“ liegt
in der **Ressource**, nicht in der Aktion:

| Wer | Recht | darf |
|---|---|---|
| Rolle der App | `UPDATE <App-Ressource>` voll | bedienen **und** einrichten |
| Lesende (jede Rolle der Veranstaltung) | `READ EVENT` | alle Lesesichten der Veranstaltung (ADR-0114) |
| Helfer über die Helfer-App | `UPDATE APP_*` | nur bedienen (Marken, Sequenzen, Scannen, Check-in, Verpflegung) |
| Gerät | Geräte-Token (`X-Timing-Device-Token`) | nur das eine Objekt bedienen bzw. anzeigen |

Damit gibt es für die neuen Ressourcen **nur `UPDATE`** (bzw. bei TEMPLATE `READ` + `UPDATE`): Lesen der
Veranstaltung bleibt `READ EVENT`, Anlegen/Löschen von Unterobjekten war und bleibt Teil von UPDATE („nur
Privilegien, die auch geprüft werden“, Rechtekonzept §4).

### Ressourcen danach

| Ressource | neu? | Ebene (`Resource.level`) | Bedeutung | Aktionen |
|---|---|---|---|---|
| EVENT | – | ORGANIZER | **Veranstaltung einrichten**: Stammdaten, Veröffentlichung, Dokumente der Veranstaltung, Materialanbieter einladen (C1: aktive Apps). READ = Veranstaltung und alle Lesesichten (Planung, Renntag, Ergebnisse, Zeitnahme-Stand, Boards, Szenen). CREATE/DELETE = Veranstaltung anlegen/löschen. READ OWN = Vereinssicht (veröffentlicht) | C, R (OWN/voll), U, D |
| COMPETITION | **neu** | EVENT | Regattabüro · **Planung**: Wettkämpfe, Tage, Rundenstruktur, Wertungskategorien der Veranstaltung, Begriff gemischter Teams | U |
| REGISTRATION | – | ORGANIZER | Regattabüro · **Meldungen**: Meldungen bearbeiten **und** Meldezeitraum, Selbstanmeldung, andere Vereine, Teilnahmebedingungen der Veranstaltung, Meldungsnummern-Regel, Challenge-Einreichung, Mail an Vereine | wie bisher |
| SUBSTITUTION | – | ORGANIZER | Ummeldungen (unverändert) | C, D |
| EXECUTION | **neu** | EVENT | Regattabüro · **Renntag**: Zeitplan, Aufrufen, Läufe durchführen, Lauf-Ergebnisse eintragen, Folgerunden, Kette, Selbstaktualisierung, Hinweis für alle | U |
| RESULT | – | EVENT | Regattabüro · **Ergebnisse**: Ergebnisse öffentlich ab, Urkunden versenden, Export-Mappe, Challenge-Ergebnisse prüfen (OWN = Verein reicht ein, wie bisher) | R, U (OWN/voll) |
| INVOICE | – | ORGANIZER | Regattabüro · **Kasse**: Rechnungen **und** Präfix, Zahlungsziele, Bankverbindung, Kontakt, Rechnungsvorlage der Veranstaltung | C, R (OWN/voll), U |
| LIVE_DASHBOARD | – | EVENT | **Schiedsrichter**: Dashboard bedienen **und** Prüfungsschweregrad | R, U |
| TIMING | **neu** | EVENT | **Zeitnahme**: Leitstand, Posten, Typen, Ton-Sätze, Profil, Konfiguration, RaceClocker-Rennen, Geräte-Token, offizielle Zeiten, automatische Übernahme | U |
| APP_TIMING | – | EVENT | Zeitnahme bedienen (Helfer-App/mobile Erfassung): Marken, Sequenzen, Scharfschalten | U |
| BOARD | – | EVENT | **Anzeigen**: Boards einrichten, Pausen auf Anzeigen; READ = Boards/Sprecher-Board ansehen (**Sprecher**) | R, U |
| STREAM | – | EVENT | **Livestream** (unverändert) | R, U |
| TASK | **neu** | EVENT | **Helfer**: Aufgaben und Schichten der Veranstaltung | U |
| APP_EVENT_REQUIREMENT, APP_QR_MANAGEMENT, APP_COMPETITION_CHECK, APP_CATERER | – | EVENT | Helfer bedienen (unverändert) | U |
| TEMPLATE | **neu** | ORGANIZER, **Schreiben nur beim Ausrichter** | **Kataloge und Vorlagen des Ausrichters**: Wettkampf-/Ablauf-Vorlagen, Kategorien, Wertungskategorien, Teilnehmertypen, Teilnahmebedingungen, Gebühren, Bezugsgrößen Tempo, Dokumenttypen, Dokument- und Urkundenvorlagen samt Standardzuweisung, Bankverbindungen, Kontakte, Startlisten-/Importformate, Arbeitsarten | R, U |
| STAFF, ROLE, USER, CLUB, MATERIAL, ADMINISTRATION, WEB_DAV, SYSTEM | – | wie B2 | unverändert | – |

**Begründung der neuen Ressourcen:** COMPETITION, EXECUTION, TIMING, TASK sind die Bereiche, die heute nur an
`UPDATE EVENT` hingen und eine eigene Rolle haben (Design 7.4). TEMPLATE trennt organisationsweite Kataloge von der
Veranstaltung – sonst könnte, wer eine Veranstaltung einrichtet, die Gebühren aller Veranstaltungen ändern.

**Bewusst nicht eingeführt:**
- **SPEAKER:** Der Sprecher stellt nur „Dieses Gerät“ ein (gerätelokal) und liest; `READ BOARD` ist sein Recht.
  Getrennt wird über die Jobs (Anzeigen: `UPDATE BOARD`, Sprecher: `READ BOARD`), nicht über eine Ressource ohne
  Prüfstelle.
- **RENTAL:** Die Veranstalterseite der Vermietung ist „Anbieter einladen“ – eine Entscheidung über die Veranstaltung
  wie das Team, also `UPDATE EVENT`; lesen geht mit `READ EVENT`. Die Anbieterseite bleibt `MATERIAL` OWN.
- **JUDGING, ACCESS_PASS, CATERING, PARTICIPANT_TRACKING, PARTICIPANT_REQUIREMENT** (Rechtekonzept): Umbenennen ohne
  neue Trennung kostet Migration und Frontend; Bedingungen einrichten gehört zu Meldungen (Design 7.3), Scannen bleibt
  `APP_EVENT_REQUIREMENT`.
- **READ-Varianten der neuen Ressourcen:** Lesen ist `READ EVENT`; eine zweite Leseschiene würde ADR-0114 doppeln.
- **Eigene Aktion für „einrichten“:** vervielfacht jede Ressource; die Helfer-Trennung leisten die APP_*-Ressourcen.

### Regel „nur beim Ausrichter“ (neu, in `AccessScope.kt`)

`isOrganizerOnly(action, resource)`: `CREATE EVENT`, `DELETE EVENT`, jedes Nicht-Lesen auf `TEMPLATE` und `ROLE`.
Ein solches Privileg wirkt nur aus Zuweisungen mit Deckel ≥ ORGANIZER (`Access.applies`: `if (grant.organizerOnly &&
grant.cap == AccessScope.EVENT) return false`; `Grant.organizerOnly` analog `platformOnly`). Grund: Der Kontext lässt
sich mit `?event=X` an jede Route hängen (B2: `event` ist Query-Kontext); ohne die Regel könnte eine Leitung nur an
Veranstaltung X mit `POST /fee?event=X`, `POST /role?event=X` oder `POST /event?event=X` beim Ausrichter schreiben,
und mit `DELETE /event/X` ihre Veranstaltung löschen. Rollen mit solchen Privilegien bleiben an Veranstaltungen
zuweisbar; die Privilegien schweigen dort.

### Was von EVENT übrig bleibt

READ (Lesesicht, OWN für Vereine), CREATE/DELETE (nur beim Ausrichter), UPDATE = „Veranstaltung einrichten“:
`PUT /event/{id}/setup` (Stammdaten, Veröffentlichung), Dokumente der Veranstaltung, Anbieter einladen/ausladen,
Anbieter-Auswahlliste. Danach verlangen nur noch 7 Routen `UPDATE EVENT` (3 Dokumente, 2 Anbieter, Kandidaten,
Einrichten), eine Katalog-Lesung lässt es zu (Dokumenttypen), dazu der Übergangsweg `PUT E` bis B3c.

### Lesesichten bleiben

Jede `GET`-Route unter der Veranstaltung, die heute `READ EVENT` prüft, prüft es weiter (Tabelle: „unv.“). Geändert
werden nur (a) Katalog-Lesungen (keine Veranstaltungsdaten, sondern Kataloge des Ausrichters, Abschnitt 6) und
(b) fünf Lesungen, die heute schon `UPDATE EVENT` verlangen (Geräte-Token, Mail-Empfänger, Import-Vorlage,
Bedingung zum Bearbeiten, Vorlagenlisten): sie gehen an das Recht des Bereichs. `READ EVENT` an der Veranstaltung
(B2-Zuweisung) reicht damit für Planung, Renntag und Ergebnisse wie bisher; im Frontend bleibt `readsEvent`.

---

## 2. Zuordnung aller Routen mit EVENT-Recht

Abkürzungen: `E` = `/event/{eventId}`, `C` = `E/competition/{competitionId}`, `X` = `C/competitionExecution`.
`R:EVENT°` = `authenticate(READ, EVENT)` mit Scope (OWN oder voll), sonst immer voll. `Any(…)` = eines davon,
`All(…)` = alle. `unv.` = unverändert. Ressourcen kurz: COMP, EXEC, TIMING, TASK, TPL (TEMPLATE), REG, INV, RES
(RESULT), LD (LIVE_DASHBOARD), BOARD, STREAM, APP_T (APP_TIMING), APP_REQ (APP_EVENT_REQUIREMENT), MAT. Pfade in
den Dateien relativ zu `app/`. ⚑ = Zweifelsfall (entschieden in Abschnitt 2.13).

Zählung (Routen bzw. Prüfstellen): Veranstaltung 16 · Planung 17 · Meldungen 16 · Renntag 46 · Ergebnisse 15 ·
Kasse 5 · Schiedsrichter 2 · Zeitnahme 50 · Anzeigen 7 · Livestream 11 · Helfer 10 · Kataloge 75 = **270**;
dazu 3 Websockets und 9 nachgelagerte Prüfstellen (2.12).

### 2.1 Veranstaltung (EVENT)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| event/boundary/event.kt:49 | POST /event | C:EVENT | C:EVENT (nur beim Ausrichter) |
| event/boundary/event.kt:58 | GET /event | opt R:EVENT° | unv. |
| event/boundary/event.kt:86 | GET /event/export | R:EVENT | unv. |
| event/boundary/event.kt:156 | GET E | opt R:EVENT° | unv.; `invoicePrefix`, `invoicesProduced`, `lateInvoicesProduced` nur mit Any(R:INV, U:INV) voll (B3b) |
| event/boundary/event.kt:164 | PUT E | U:EVENT | B3a: All(U:EVENT, U:COMP, U:REG, U:EXEC, U:RES, U:INV, U:BOARD) (Übergang, alter Client); B3c: entfällt |
| event/boundary/event.kt:174 | DELETE E | D:EVENT | D:EVENT (nur beim Ausrichter) |
| eventDocument/boundary/eventDocument.kt:36, 71, 83 | POST E/eventDocument, PUT/DELETE …/{eventDocumentId} | U:EVENT | U:EVENT (Veröffentlichung) |
| eventDocument/boundary/eventDocument.kt:50 | GET E/eventDocument | R:EVENT | unv. |
| eventDocument/boundary/eventDocument.kt:61 | GET E/eventDocument/{eventDocumentId} | R:EVENT° | unv. |
| material/boundary/material.kt:298 | GET E/materialProvider | R:EVENT | unv. |
| material/boundary/material.kt:310 | PUT E/materialProvider/{providerId} | All(U:EVENT, R:MAT) | U:EVENT ⚑ |
| material/boundary/material.kt:319 | DELETE E/materialProvider/{providerId} | U:EVENT | unv. |
| material/boundary/material.kt:344 (+347) | GET E/materialProvider/{providerId}/offer | Any(R:MAT_OWN, R:EVENT) | unv. |
| neu (B3b) | GET E/materialProvider/candidates | – | U:EVENT (alle Anbieter: Kennung, Name) |
| namedParticipant/boundary/namedParticipant.kt:57 | GET /namedParticipant/event/{eventId} | R:EVENT | R:EVENT° ⚑ (Vereinsvertretung: 403 aus dem Zusammenspiel weg) |
| neu (B3b) | PUT E/setup | – | U:EVENT (Abschnitt 5) |

### 2.2 Regattabüro · Planung (COMPETITION)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| eventDay/boundary/eventDay.kt:17, 49, 59 | POST E/eventDay, PUT/DELETE …/{eventDayId} | U:EVENT | U:COMP |
| eventDay/boundary/eventDay.kt:69 | PUT E/eventDay/{eventDayId}/competitions | U:EVENT | U:COMP |
| eventDay/boundary/eventDay.kt:27, 40 | GET E/eventDay, GET …/{eventDayId} | opt R:EVENT° | unv. |
| competition/boundary/competition.kt:28, 94, 107 | POST E/competition, PUT/DELETE C | U:EVENT | U:COMP |
| competition/boundary/competition.kt:115 | PUT C/days | U:EVENT | U:COMP |
| competition/boundary/competition.kt:40, 82 | GET E/competition, GET C | opt R:EVENT° | unv. |
| competitionSetup/boundary/competitionSetup.kt:17 | PUT C/competitionSetup | U:EVENT | U:COMP ⚑ |
| competitionSetup/boundary/competitionSetup.kt:28 | GET C/competitionSetup | R:EVENT | unv. |
| event/boundary/event.kt:192, 210, 220 | POST E/ratingCategories, PUT …/order, DELETE …/{ratingCategoryId} | U:EVENT | U:COMP ⚑ |

### 2.3 Regattabüro · Meldungen (REGISTRATION)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| eventRegistration/boundary/eventRegistration.kt:67 | GET E/eventRegistration/mailRecipients | U:EVENT | U:REG |
| eventRegistration/boundary/eventRegistration.kt:75 | POST E/eventRegistration/mail | U:EVENT | U:REG |
| participantRequirement/boundary/participantRequirementForEvent.kt:38 | POST E/participantRequirement | U:EVENT | U:REG |
| …ForEvent.kt:177, 190 | GET/DELETE E/participantRequirement/{participantRequirementId} | U:EVENT | U:REG |
| …ForEvent.kt:201, 219 | POST/DELETE E/participantRequirement/namedParticipant/{namedParticipantId} | U:EVENT | U:REG |
| …ForEvent.kt:235 | PUT E/participantRequirement/qrCode | U:EVENT | U:REG |
| …ForEvent.kt:150, 163 | POST E/participantRequirement/approve, …/approve/participant | Any(U:EVENT, APP_REQ) | Any(U:REG, APP_REQ) |
| …ForEvent.kt:29, 122, 137, 251, 265 | GET E/participantRequirement, …/log, …/scanScope, …/participant/{participantId}, …/scanScope | Any(R:EVENT, APP_REQ) | unv. |
| …ForEvent.kt:107 | GET E/participantRequirement/open/export | R:EVENT | unv. |
| neu (B3b) | PUT E/settings/registration | – | U:REG (Abschnitt 5) |

### 2.4 Regattabüro · Renntag (EXECUTION)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| eventSchedule/boundary/eventSchedule.kt:38, 48, 90 | GET E/schedule, …/startlists, …/startlists/preview | R:EVENT | unv. |
| eventSchedule.kt:106, 115, 125 | POST E/schedule/slot, PUT/DELETE …/slot/{slotId} | U:EVENT | U:EXEC |
| eventSchedule.kt:134 (+142), 148 (+154) | PUT …/slot/{slotId}/skip, …/unskip; `maySkipFreeSlots = hasPrivilege(U:EVENT)` | Any(U:EVENT, U:LD) | Any(U:EXEC, U:LD); `maySkipFreeSlots = hasPrivilege(U:EXEC)` |
| eventSchedule.kt:163, 173 | PUT …/slot/{slotId}/finish, …/activate | U:EVENT | U:EXEC |
| eventSchedule.kt:182 | PUT E/schedule/round/{setupRoundId}/skip | Any(U:EVENT, U:LD) | Any(U:EXEC, U:LD) |
| eventSchedule.kt:194, 204 | POST …/slot/{slotId}/advance, POST E/schedule/shift | U:EVENT | U:EXEC |
| eventSchedule.kt:213, 221 | GET E/schedule/import/template, POST E/schedule/import | U:EVENT | U:EXEC |
| competitionExecution/boundary/competitionExecution.kt:30, 61, 351, 382 | GET X, X/round/{setupRoundId}/startList, X/{competitionMatchId}/startList, X/places/csv | R:EVENT | unv. |
| competitionExecution.kt:369 | GET X/places | opt R:EVENT° | unv. |
| competitionExecution.kt:39, 49 | DELETE X, POST X/createNextRound | U:EVENT | U:EXEC |
| competitionExecution.kt:77, 94, 114, 129, 150, 167, 184 | PUT X/{competitionMatchId}/data, /activation, /mark-started, /bye-must-race, /finish, /reopen, /reset | U:EVENT | U:EXEC |
| competitionExecution.kt:200, 219 | PUT X/{competitionMatchId}/results, /results-file | U:EVENT | U:EXEC ⚑ |
| competitionExecution.kt:271, 319, 335 | PUT …/results-file/raceclocker, POST …/results/from-raceclocker, POST …/results/raceclocker/resume | U:EVENT | Any(U:EXEC, U:TIMING) ⚑ |
| competitionExecution/boundary/roundProgression.kt:20 | GET C/roundProgression | R:EVENT | unv. |
| roundProgression.kt:29 | PUT C/roundProgression | U:EVENT | U:EXEC ⚑ |
| event/boundary/eventNotice.kt:22 | PUT E/notice | U:EVENT | Any(U:EXEC, U:BOARD) ⚑ |
| event/boundary/event.kt:117 | GET E/matches | R:EVENT | unv. |
| liveDashboard/boundary/liveDashboard.kt:137, 151 | PUT/DELETE E/liveDashboard/match/{matchId}/clarification | Any(U:LD, U:EVENT) | Any(U:LD, U:EXEC) |
| participant/boundary/participantForEvent.kt:74, 87, 106 | GET/POST E/participant/{participantId}/tracking, PUT …/{trackingId} | Any(U:LD, U:EVENT) | Any(U:LD, U:EXEC) ⚑ |
| participantTracking/boundary/participantTracking.kt:20 | GET E/participantTracking | R:EVENT° | unv. |
| neu (B3b) | PUT E/settings/raceDay | – | U:EXEC |

### 2.5 Regattabüro · Ergebnisse (RESULT)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| results/boundary/results.kt:24, 32, 42, 59 | GET /results/event/{eventId}, …/competition, …/challenge/clubs, …/challenge/individual | opt R:EVENT | unv. |
| awardCeremony/boundary/awardCeremony.kt:26, 40, 59 | GET E/awardCeremony, POST …/pdf, GET E/resultList/pdf | R:EVENT | unv. |
| certificate/boundary/awardCertificate.kt:25, 38, 50 | GET E/awardCertificates, C/awardCertificates, …/{registrationId} | R:EVENT | unv. |
| certificate/boundary/certificate.kt:21 | POST E/certificatesOfParticipation/sendToParticipants | U:EVENT | U:RES |
| eventExportBundle/boundary/eventExportBundle.kt:22 | GET E/exportBundle | R:EVENT | unv. |
| eventExportBundle.kt:30, 41, 52 | POST E/exportBundle, PUT …/order, DELETE …/{itemId} | U:EVENT | U:RES ⚑ |
| neu (B3b) | PUT E/settings/results | – | U:RES |

### 2.6 Regattabüro · Kasse (INVOICE)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| bankAccount/boundary/bankAccount.kt:27 | GET /assignedBankAccount | R:EVENT | Any(R:TPL, U:INV, R:INV) – mit `?event=` Zuordnung der Veranstaltung |
| bankAccount.kt:36 | PUT /assignedBankAccount (Rumpf `event` optional) | In(U:EVENT, event, bankAccount) | mit `event`: In(U:INV); ohne `event` (Vorgabe des Ausrichters): U:TPL |
| contactInformation/boundary/contactInformation.kt:28 | GET /assignedContact | R:EVENT | wie GET /assignedBankAccount |
| contactInformation.kt:38 | PUT /assignedContact | In(U:EVENT, event, contact) | wie PUT /assignedBankAccount |
| documentTemplate/boundary/documentTemplate.kt:302 | PUT /documentTemplateType/{documentType}/assignTemplate | In(U:EVENT, event, template) | mit `event`: nach Typ `INVOICE` → U:INV, `REGISTRATION_REPORT` → U:REG, `START_LIST` → U:EXEC; ohne: U:TPL ⚑ |
| neu (B3b) | PUT E/settings/cash | – | U:INV |

### 2.7 Schiedsrichter (LIVE_DASHBOARD)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| liveDashboard/boundary/liveDashboard.kt:167 | GET E/checkSeverity | R:EVENT | unv. |
| liveDashboard.kt:176 | PUT E/checkSeverity | U:EVENT | U:LD |

### 2.8 Zeitnahme (TIMING)

`T` = `E/timing`. „Lesen3“ = Any(APP_T, U:EVENT, R:EVENT) → **Any(APP_T, U:TIMING, R:EVENT)**; „Bedienen“ =
Any(APP_T, U:EVENT) → **Any(APP_T, U:TIMING)**.

| Datei:Zeile (timing/boundary/timing.kt) | Route | heute | künftig |
|---|---|---|---|
| :50, :68, :112 | GET T/state, T/matches, T/teams | Lesen3 | Any(APP_T, U:TIMING, R:EVENT) |
| :83, :97 | POST T/matches/{matchId}/retractAttempt, …/falseStart | Bedienen | Any(APP_T, U:TIMING) |
| :126, :145, :155 | POST T/modes, PUT/DELETE T/modes/{modeId} | U:EVENT | U:TIMING |
| :135 | GET T/modes | Lesen3 | neu Lesen3 |
| :173, :192, :202 | POST T/tone-sets, PUT/DELETE …/{toneSetId} | U:EVENT | U:TIMING |
| :182 | GET T/tone-sets | Lesen3 | neu Lesen3 |
| :215, :252, :262 | POST T/stations, PUT/DELETE T/stations/{stationId} | U:EVENT | U:TIMING |
| :229 | GET T/stations | Lesen3 | neu Lesen3 |
| :243 | POST T/stations/{stationId}/share-link | U:EVENT | U:TIMING |
| :298 | PUT T/stations/{stationId}/armed | Bedienen | Any(APP_T, U:TIMING) |
| :314 | DELETE T/timeMarks/retracted | U:EVENT | U:TIMING |
| :338, :351, :364, :388 | POST T/timeMarks, PUT …/{timeMarkId}/retract, /reactivate, /assignment | Bedienen | Any(APP_T, U:TIMING) |
| :401, :432, :441, :453, :462, :471, :480 | POST T/sequences, …/{sequenceId}/start, /abort, /pause, /resume, /rewind, …/entries/{entryId}/skip | Bedienen | Any(APP_T, U:TIMING) |
| :419–420 | GET T/sequences/active (oder Geräte-Token) | Lesen3 | neu Lesen3 (Token unv.) |
| :503, :538 | GET T/settings, T/officialTimes | Lesen3 | neu Lesen3 |
| :517 | PUT T/autoApply | U:EVENT | U:TIMING |
| :546, :555, :565 | POST T/officialTimes/compute, PUT …/{competitionMatchTeamId}, POST …/push | U:EVENT | U:TIMING |
| :577, :585 | GET/POST T/deviceTokens | U:EVENT | U:TIMING |
| :602 (+611) | DELETE T/deviceTokens/{tokenId}; `hasEventPrivilege = hasPrivilege(U:EVENT)` | Any(U:EVENT, U:STREAM, U:BOARD) | Any(U:TIMING, U:STREAM, U:BOARD); Parameter `hasTimingPrivilege = hasPrivilege(U:TIMING)` |
| :631 | GET C/timing-stations | R:EVENT | unv. |
| :643 | PUT C/timing-stations | U:EVENT | U:TIMING |
| timingConfig/boundary/timingConfig.kt:18 | GET E/timing-config | R:EVENT | unv. |
| timingConfig.kt:26 | PUT E/timing-config | U:EVENT | U:TIMING |
| timingProfile/boundary/timingProfile.kt:19 | GET E/timing-profile/tree | R:EVENT | unv. |
| timingProfile.kt:27, 40 | PUT E/timing-profile/assignment, DELETE …/assignments | U:EVENT | U:TIMING |
| raceclocker/boundary/raceClockerRace.kt:17 | GET E/raceclocker-race | R:EVENT | unv. |
| raceClockerRace.kt:25, 35, 45 | POST E/raceclocker-race, PUT/DELETE …/{raceId} | U:EVENT | U:TIMING |
| plugins/Sockets.kt:397–400 | WS `/api/ws/event/{id}/timing` | Any(APP_T, U:EVENT, R:EVENT) | Any(APP_T, U:TIMING, R:EVENT) |

### 2.9 Anzeigen und Sprecher (BOARD)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| eventInfo/boundary/eventInfo.kt:163, 180, 197 | GET E/info/boards, E/info/board/{boardId}, E/boards | Any(R:BOARD, R:EVENT) | unv. |
| eventInfo.kt:206, 216, 226, 241 | POST E/boards, PUT/DELETE …/{boardId}, POST …/{boardId}/share-link | Any(U:BOARD, U:EVENT) | U:BOARD |
| plugins/Sockets.kt:205–207 | WS board | Any(R:BOARD, R:EVENT) | unv. |
| neu (B3b) | PUT E/settings/displays | – | U:BOARD |

### 2.10 Livestream (STREAM)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| stream/boundary/stream.kt:46, 69 | GET E/stream, E/stream/matches | Any(R:STREAM, R:EVENT) | unv. |
| stream.kt:55, 78, 89, 99, 112, 122, 136, 147, 158 | POST E/stream, PUT/DELETE …/{sceneId}, PUT …/graphics, POST …/shareLink, PUT/DELETE …/override/{graphicType}, PUT …/trialMode, …/trialPhase | Any(U:STREAM, U:EVENT) | U:STREAM |
| plugins/Sockets.kt:311–313 | WS stream | Any(R:STREAM, R:EVENT) | unv. |

### 2.11 Helfer (TASK)

| Datei:Zeile | Route | heute | künftig |
|---|---|---|---|
| task/boundary/task.kt:19 | GET E/task | R:EVENT | unv. |
| task.kt:28, 38, 48 | POST E/task, PUT/DELETE …/{taskId} | U:EVENT | U:TASK |
| workShift/boundary/workShift.kt:17 | GET E/workshift | R:EVENT | unv. |
| workShift.kt:28, 41, 54 | POST E/workshift, PUT/DELETE …/{workshiftId} | U:EVENT | U:TASK |
| appuser/boundary/user.kt:83, 102 | GET /user/{userId}/task, …/workshift | R:EVENT° + `deniesSelf` | unv. ⚑ |

### 2.12 Kataloge des Ausrichters (TEMPLATE)

Alle Schreibrouten: `U:EVENT` → **`U:TPL`** (nur beim Ausrichter). Lesen: `R:EVENT` (bzw. `U:EVENT`) → **Any(R:TPL,
Bereichsrechte)**; jede Lese-Route nimmt die optionale Query `event` an (schon Kontextparameter), damit ein Konto mit
Rolle nur an der Veranstaltung im Kontext seiner Veranstaltung liest (Abschnitt 6).

| Datei:Zeile | Route | Lesen künftig |
|---|---|---|
| fee/boundary/fee.kt:27 · Schreiben :18, :36, :46 | GET/POST /fee, PUT/DELETE /fee/{feeId} | Any(R:TPL, U:COMP, U:REG, U:INV) |
| namedParticipant/boundary/namedParticipant.kt:27 · :18, :36, :46 | /namedParticipant[/{id}] | Any(R:TPL, U:COMP, U:REG) |
| competitionCategory/boundary/competitionCategory.kt:27 · :18, :36, :46 | /competitionCategory[/{id}] | Any(R:TPL, U:COMP) |
| paceReference/boundary/paceReference.kt:33 · :24, :43, :53 | /pace-reference[/{id}] | Any(R:TPL, U:COMP, U:TIMING) |
| ratingcategory/boundary/ratingCategory.kt · :32, :42, :51 | POST /ratingCategory, PUT/DELETE /ratingCategory/{id} | (GET öffentlich, B2-Ausnahme, unv.) |
| competitionTemplate/boundary/competitionTemplate.kt:31, :41 · :21, :48, :59 | /competitionTemplate[/{id}] | Any(R:TPL, U:COMP) |
| competitionSetupTemplate/boundary/competitionSetupTemplate.kt:24, :33, :61 · :15, :41, :51 | /competitionSetupTemplate[/{id}], …/overview | Any(R:TPL, U:COMP) |
| participantRequirement/boundary/participantRequirement.kt:27 · :18, :36, :50 | /participantRequirement[/{id}] (Katalog) | Any(R:TPL, U:REG) |
| eventDocumentType/boundary/eventDocumentType.kt:28 · :19, :38, :48 | /eventDocumentType[/{id}] | Any(R:TPL, U:EVENT) |
| startListConfig/boundary/startListConfig.kt:33 · :24, :43, :53 | /startListConfig[/{id}] | Any(R:TPL, U:TIMING, U:EXEC) |
| matchResultImportConfig/boundary/matchResultImportConfig.kt:35 · :26, :45, :55 | /matchResultImportConfig[/{id}] | Any(R:TPL, U:TIMING, U:EXEC) |
| workType/boundary/workType.kt:19 · :27, :36, :45 | /worktype[/{id}] | Any(R:TPL, U:TASK) |
| bankAccount/boundary/bankAccount.kt:54 · :46, :64, :73 | /bankAccount[/{id}] | Any(R:TPL, U:INV, R:INV) |
| contactInformation/boundary/contactInformation.kt:57 · :49, :67, :76 | /contact[/{id}] | Any(R:TPL, U:INV, R:INV) |
| documentTemplate/boundary/documentTemplate.kt:128 (heute U:EVENT), :188, :196, :204, :212 · :136, :150, :166, :180 | GET/POST /gapDocumentTemplate, POST …/import, GET/PUT/DELETE …/{id}, GET …/preview, /export, /font | Any(R:TPL, U:RES) |
| documentTemplate.kt:223 · :232 | GET /gapDocumentTemplateType · PUT …/{documentType}/assignTemplate (In(U:EVENT, template)) | Any(R:TPL, R:EVENT) · U:TPL |
| documentTemplate.kt:241 (heute U:EVENT), :281 · :250, :264, :273 | GET/POST /documentTemplate, PUT/DELETE …/{id}, GET …/preview | Any(R:TPL, U:INV, U:REG, U:EXEC) |
| documentTemplate.kt:293 | GET /documentTemplateType | Any(R:TPL, R:EVENT); mit `?event=` die Zuordnung der Veranstaltung (B3b) |

### 2.13 Nachgelagerte Prüfstellen und Zweifelsfälle

Nachgelagert (Service/Hilfsfunktion): `eventSchedule.kt:142, 154` (`maySkipFreeSlots`), `timing.kt:611` +
`timing/boundary/TimingDeviceTokenService.kt:307` (`revoke(hasEventPrivilege)` → `hasTimingPrivilege`),
`material.kt:347` (`hasPrivilege(R:EVENT)`, unv.), `eventInfo.kt:42` (`mayIncludeClarification`, unv.),
`stream.kt:214` (`authenticateSceneReader`, unv.), `event/control/Conversions.kt:71–73` (Felder der Kasse, B3b),
`participantRequirement/boundary/ParticipantRequirementService.kt:485` (Kommentar, unv.), `auth/boundary/Access.kt:27`
(EVENT unter den Vereinsressourcen für OWN, unv.), `auth/entity/AccessScope.kt:34` (Ebene, ergänzen). Keine weiteren
`hasPrivilege`/`covers`/Scope-Vergleiche auf EVENT (grep über `EventGlobal|EventOwn|Resource.EVENT` vollständig
gelesen, 292 Treffer).

Zweifelsfälle (⚑), je ein Satz:
1. **Lauf-Ergebnisse eintragen** (`/results`, `/results-file`) → EXEC: Eintragen ist Durchführung am Renntag;
   RESULT bleibt Veröffentlichung, Urkunden und Challenge-Prüfung.
2. **RaceClocker-Ergebnisse holen/fortsetzen** → Any(EXEC, TIMING): die Anbindung bedient die Zeitnahme, das
   Regattabüro muss es weiter können.
3. **Hinweis für alle** → Any(EXEC, BOARD): Handlung im Renntag (ADR-0114), wirkt auf die Anzeigen; der Sprecher
   verlinkt nur dorthin.
4. **Manuelle Check-in/-out-Einträge** → Any(LD, EXEC): die Änderungsspur trägt Begründungen, die nicht in die
   Helfer-App gehören (Kommentar `participantForEvent.kt:58`); APP_COMPETITION_CHECK bleibt beim Scannen.
5. **Klärung** → Any(LD, EXEC): heute zweiter Schlüssel für das Regattabüro, bleibt so.
6. **Export-Mappe** → RES (Design 7.3 Ergebnisse).
7. **Rundenstruktur** → COMP (Planung), **Folgerunden je Wettkampf** → EXEC (Abweichung der Renntag-Vorgabe).
8. **Wertungskategorien der Veranstaltung** → COMP (Design 7.3 Planung).
9. **Anbieter einladen** → U:EVENT ohne R:MAT (Plattform-Recht, an einer Veranstaltung nie wirksam); die Auswahl
   kommt aus `GET E/materialProvider/candidates`.
10. **Vorlage je Veranstaltung zuordnen** → Recht nach Dokumenttyp (Rechnung = Kasse, Meldebericht = Meldungen,
    Startliste = Renntag).
11. **Teilnehmertypen der Veranstaltung** (`/namedParticipant/event/{id}`) → R:EVENT°: harmlos, die Meldemaske des
    Vereins braucht sie.
12. **Eigene Aufgaben/Schichten** (`/user/{id}/task|workshift`) bleiben R:EVENT°: Helfer ohne READ EVENT sehen ihre
    Aufgaben dort nicht (vorbestehend) – Übergabe an C2 (Helfer-App liest über ihre Sicht).

---

## 3. Jobs

Vorher → nachher (B3b). `G` = voll. Übergang B3a: Job.kt bekommt nur, was die Migration Bestandsrollen gibt (sonst
nimmt `JobSeeder.syncExact` es den statischen Rollen beim Start wieder weg): Wettkampfleitung alle Teilrechte, jeder
Job mit R:EVENT zusätzlich R:TPL.

| Job | Ebene | vorher | nachher (B3b) |
|---|---|---|---|
| Superadmin, Admin | GLOBAL | alle (Admin ohne SYSTEM) | unv. (bekommen neue Privilegien automatisch) |
| Nutzer, Vereinsvertretung, Materialanbieter | SELF/CLUB | – | unv. |
| **Leitung des Ausrichters** `ORGANIZER_MANAGEMENT`, Rolle `…0013` | ORGANIZER | – (neu) | jedes volle Privileg, das nicht `isPlatformOnly` ist: C/R/U/D EVENT, alle App- und Bereichsrechte, R/U TPL, C/R/U/D ROLE, R/U STAFF, R USER, R CLUB, APP_*; kopierbar |
| Wettkampfleitung `COMPETITION_MANAGEMENT` | ORGANIZER | C/R/U/D EVENT, R/U REG, C/D SUBST, R INV, R CLUB, R/U RES, R/U LD, R/U BOARD, R/U STREAM, 5×APP_*, R USER, R/U STAFF, R ROLE | dasselbe **plus** U COMP, U EXEC, U TIMING, U TASK, U INV, R/U TPL (= alle Teilrechte; Design 5.4 „alle Bereiche“, Materialvermietung über U EVENT) |
| Meldestelle `REGISTRATION_OFFICE` | ORGANIZER | R EVENT, R/U REG, C/D SUBST, R CLUB | unv. (richtet Meldungen über U REG ein; liest Kataloge über U REG) |
| Kasse `FINANCE` | ORGANIZER | R EVENT, C/R/U INV, R REG, R CLUB | unv. (Präfix, Zahlungsziele, Bank, Kontakt, Rechnungsvorlage über U INV) |
| Schiedsrichter `JUDGE` | EVENT | R EVENT, R/U LD, R RES | unv. (Prüfungsschweregrad über U LD) |
| Zeitnahme `TIMEKEEPER` | EVENT | R EVENT, U APP_T | R EVENT, **U TIMING**, U APP_T |
| Sprecher `ANNOUNCER` | EVENT | R EVENT, R/U BOARD, R RES | R EVENT, R BOARD, R RES |
| **Anzeigen** `DISPLAYS`, Rolle `…0024` | EVENT | – (neu) | R EVENT, R/U BOARD, R RES |
| Regie `STREAM_DIRECTOR` | EVENT | R EVENT, R/U STREAM, R RES | unv. |
| **Helfer-Koordination** `HELPER_COORDINATION`, Rolle `…0034` | EVENT | – (neu) | R EVENT, U TASK, R USER, R/U STAFF, U APP_REQ, U APP_QR_MANAGEMENT, U APP_COMPETITION_CHECK, U APP_CATERER (vergibt die vier Helfer-Jobs nach der Teilmengenregel) |
| Helfer (4 Jobs) | EVENT | je ein APP_* | unv. |

Alle neuen Jobs kopierbar, keiner systemverwaltet. R:TPL verlieren in B3b die statischen Jobs Meldestelle, Kasse,
Schiedsrichter, Zeitnahme, Sprecher, Regie (sie lesen ihre Kataloge über ihr Bereichsrecht); Kopien behalten es
(JobSeeder entfernt bei Kopien nichts).

**Sprecher → Anzeigen ohne Verlust:** Die Migration B3b legt die Rolle `DISPLAYS` (feste ID, `static`, Job-Schlüssel;
Rechte füllt der JobSeeder) an und gibt **jeder Zuweisung und offenen Einladung des Sprechers** zusätzlich `DISPLAYS`
im selben Kontext (`insert … select … on conflict do nothing` gegen den Schlüssel `(Konto, Rolle, Ausrichter,
Veranstaltung) nulls not distinct`). Kopien des Sprechers behalten U BOARD (Abweichung, Rollenseite zeigt sie).

**Gegen die Schieflagen (Design 5.4):** Zeitnahme richtet ein (U TIMING); Kasse ändert Präfix, Zahlungsziele, Bank
(Routen auf U INV); Wettkampfleitung sieht die Materialvermietung (Frontend-Regel U EVENT, Routen ohne R:MAT);
Prüfungsschweregrad hängt an U LD; Regel „der Job der App richtet die App ein“ gilt für jede Zeile.

**Folge für Kopien (JobSeeder `addMissing`):** Kopien der Zeitnahme bekommen U TIMING beim nächsten Start (gewollt:
Regel oben). In den Betriebshinweisen nennen.

---

## 4. Migration (B3a) – „niemand verliert ein Recht“

**Reihenfolge-Problem:** `initializeDatabase` sät Privilegien erst nach Flyway. **Entscheidung: die Migration legt
die nötigen Privilegien-Zeilen selbst an** (`insert … on conflict (action, resource, scope) do nothing`, eindeutiger
Index seit `V202412161700`); der Start findet sie dann vor und legt sie nicht doppelt an. Verworfen: Zuordnung im
Startcode nach dem Säen – sie müsste sich merken, dass sie schon lief (sonst bekäme eine Rolle, der die Leitung
bewusst U COMP genommen hat, es bei jedem Start zurück), bräuchte also eine Marker-Tabelle; Flyway leistet „genau
einmal“ und macht den Schritt im Verlauf sichtbar und mit Flyway testbar (Muster `AssignmentScopeMigrationTest`).

```sql
set search_path to ready2race, pg_catalog, public;

-- 1. Privilegien, die beim Migrieren noch fehlen können (frische DB: noch gar keine).
insert into privilege (id, action, resource, scope)
select gen_random_uuid(), v.action, v.resource, 'GLOBAL'
from (values ('UPDATE','COMPETITION'), ('UPDATE','EXECUTION'), ('UPDATE','TIMING'), ('UPDATE','TASK'),
             ('READ','TEMPLATE'), ('UPDATE','TEMPLATE'),
             ('UPDATE','REGISTRATION'), ('UPDATE','INVOICE'), ('UPDATE','RESULT'),
             ('UPDATE','LIVE_DASHBOARD'), ('UPDATE','BOARD'), ('UPDATE','STREAM')) v(action, resource)
on conflict (action, resource, scope) do nothing;

-- 2. UPDATE EVENT (voll) ⇒ alle Teilrechte.
insert into role_has_privilege (role, privilege)
select rhp.role, n.id
from role_has_privilege rhp
join privilege o on o.id = rhp.privilege and o.action = 'UPDATE' and o.resource = 'EVENT' and o.scope = 'GLOBAL'
join privilege n on n.scope = 'GLOBAL' and (n.action, n.resource) in (
    ('UPDATE','COMPETITION'), ('UPDATE','EXECUTION'), ('UPDATE','TIMING'), ('UPDATE','TASK'),
    ('READ','TEMPLATE'), ('UPDATE','TEMPLATE'), ('UPDATE','REGISTRATION'), ('UPDATE','INVOICE'),
    ('UPDATE','RESULT'), ('UPDATE','LIVE_DASHBOARD'), ('UPDATE','BOARD'), ('UPDATE','STREAM'))
on conflict do nothing;

-- 3. READ EVENT (voll) ⇒ Kataloge lesen (bisher mit READ EVENT).
insert into role_has_privilege (role, privilege)
select rhp.role, n.id
from role_has_privilege rhp
join privilege o on o.id = rhp.privilege and o.action = 'READ' and o.resource = 'EVENT' and o.scope = 'GLOBAL'
join privilege n on (n.action, n.resource, n.scope) = ('READ','TEMPLATE','GLOBAL')
on conflict do nothing;
```

CREATE/DELETE EVENT und READ EVENT OWN brauchen nichts (Routen unverändert bzw. weiter). Zuweisungen und Einladungen
bleiben, wie sie sind (sie zeigen auf Rollen).

**Bewusste Weitungen** (UPDATE EVENT war der Universalschlüssel; seine Teile liegen jetzt teils an bestehenden
Ressourcen): Eine Bestandsrolle mit U EVENT, der U REG / U INV / U RES / U LD / U BOARD / U STREAM fehlte, darf danach
auch Meldungen bearbeiten, Rechnungen als bezahlt markieren (`PUT /invoice/{id}`), Challenge-Ergebnisse prüfen,
Dashboard-Aktionen und Board/Stream ohne UE-Umweg. Betriebshinweise bekommen die Messabfrage (Rollen mit U EVENT, denen
eines davon fehlt) – vor dem Einspielen an einem Produktionsabzug zählen.

**Feld statt Route:** `invoicePrefix`/`invoicesProduced` lesen danach nur Kasse-Rechte (B3b); wer nur R:EVENT hat,
sieht das Feld nicht mehr (keine Route geht verloren; eine Lesesicht braucht den Präfix nicht).

---

## 5. `PUT /event` in Abschnitte (B3b)

**Semantik je Abschnitt (Teil-Update):** Alle Felder optional; **fehlend oder `null` = unverändert** (Regel aus
AGENTS.md §4). Leeren eines nullbaren Felds nur ausdrücklich über `clear: [<Feld>]` (Enum je Abschnitt, nur nullbare
Felder); ein Feld in `clear` und zugleich gesetzt → 400. Antwort 204. Jeder Abschnitt bumpt `EventChangeMarker` wie
heute `updateEvent` (Felder speisen Anzeigen). Schreibt **nur** seine Spalten (`EventRepo.update(id) { … }` mit
Feldliste des Abschnitts) – Test je Abschnitt.

| Abschnitt | Endpunkt | Recht | Felder (Spalte) | `clear` erlaubt |
|---|---|---|---|---|
| Einrichten (Stammdaten, Veröffentlichung) | `PUT E/setup` | U EVENT | name, description, location, published, challengeResultType (nur Challenge) | description, location |
| Planung | `PUT E/settings/planning` | U COMP | mixedTeamTerm | mixedTeamTerm |
| Meldungen | `PUT E/settings/registration` | U REG | registrationAvailableFrom/To, lateRegistrationAvailableTo, allowParticipantSelfRegistration, allowCrossClubRegistration, allowSelfSubmission, submissionNeedsVerification, **teamNumbersAsStartNumbers** | die drei Daten |
| Renntag | `PUT E/settings/raceDay` | U EXEC | chainProgressionMode, autoCreateFollowingRounds, executionAutoRefresh, executionAutoRefreshSeconds | – |
| Ergebnisse | `PUT E/settings/results` | U RES | publicResultsVisibility | – |
| Kasse | `PUT E/settings/cash` | U INV | invoicePrefix, paymentDueBy, latePaymentDueBy | alle drei |
| Anzeigen | `PUT E/settings/displays` | U BOARD | showBreaksOnPublicBoards | – |
| Zeitnahme | `PUT E/timing-config` (bleibt), `PUT E/timing/autoApply` (bleibt) | U TIMING | timing_*, raceclocker_*, startlist/result_import_config bzw. timing_auto_apply | wie heute (ganzes Objekt; A3b stellt die Schreibstelle um) |
| Hinweis | `PUT E/notice` (bleibt) | Any(U EXEC, U BOARD) | notice_text, notice_severity | wie heute |

Validierung je Abschnitt wie im heutigen `UpdateEventRequest` (notBlank, `ExecutionAutoRefresh.validateSeconds`);
Datumsregeln, die über Abschnitte greifen, gibt es nicht. Neue Request-DTOs je Abschnitt in `app/event/entity/`
(`EventSetupRequest`, `EventPlanningSettingsRequest`, …) mit `example`; ein Service `EventSettingsService`.

**Altes `PUT E`:** bleibt in B3a/B3b als Übergang (ganzes Objekt, `All(…)` der Abschnittsrechte, `deprecated` im
Vertrag), damit der heutige Client weiterläuft; **B3c** entfernt es samt `UpdateEventRequest`, sobald
`writeEventSettings` umgestellt ist.

**Meldungsnummern-Regel** (`event.team_numbers_as_start_numbers`): Schreibweg ist der Abschnitt Meldungen (U REG).
Er ändert nur die Veranstaltung: bestehende Läufe tragen ihren Stempel `competition_match.team_numbers_as_start_numbers`
und bleiben unverändert (ADR-0111); wirksam wird die Regel bei der nächsten Rundenanlage, die Nummern selbst setzt die
nächste Fixierung. Fixierung: `alignMaterialNumbers` wird optional; **fehlt** er, gilt der Wert der Veranstaltung und
die Fixierung schreibt nichts an die Veranstaltung („bestätigt nur noch“, Design 7.3); **gesetzt** verhält sie sich
wie heute (schreibt den Schalter) – Übergang für den alten Fixieren-Dialog, entfällt in B3c.

**Anlegen-Vertrag:** `CreateEventRequest` bekommt Kotlin-Vorgaben statt Pflicht: `showBreaksOnPublicBoards = false`,
`publicResultsVisibility = FINISHED_ONLY`, `allowCrossClubRegistration = false`, dazu `published`,
`allowSelfSubmission`, `submissionNeedsVerification`, `allowParticipantSelfRegistration` = `false`. Vertrag: nur
`name` und `challengeEvent` Pflicht (`challengeResultType` bei Challenge, wie validiert). Test mit dem Rumpf des
knappen Dialogs (`eventCreateRequest.ts`: name, description, location, challengeEvent[, challengeResultType]).

**`invoicePrefix`:** `EventViewRecord.eventDto(scope, userClubId, invoiceAccess: Boolean)`; `invoiceAccess =
user?.hasPrivilege(ReadInvoiceGlobal) || hasPrivilege(UpdateInvoiceGlobal)` in `GET E` und `GET /event`; gilt für
`invoicePrefix`, `invoicesProduced`, `lateInvoicesProduced`.

**Rechnungsvorlage je Veranstaltung lesbar:** `GET /documentTemplateType?event=<id>` reicht `event` an
`DocumentTemplateService.getTypes(eventId)` durch (Service kann es schon). Recht Any(R:TPL, R:EVENT). Antwort wie
heute (Zuordnung der Veranstaltung); die Vorgabe des Ausrichters liest der Client ohne `event`.

**Urkunden- und Listenvorlage je Veranstaltung:** **nicht in B3** – es fehlt das Datenmodell (`gap_document_template`
-Zuordnung je Veranstaltung samt Rückfall in der PDF-Erzeugung); das ist eine neue Fachfunktion, kein Rechteschnitt.
Liefert **C3** mit den Ausrichter-Vorlagen. Bis dahin zeigt ⚙ Ergebnisse die Vorgabe des Ausrichters lesend.

---

## 6. Kataloge des Ausrichters lesen

**Regel:** Wer in einer Veranstaltung einen Bereich einrichtet, liest die Kataloge des Ausrichters, die dieser
Bereich braucht (Spalte „Lesen künftig“ in 2.12). **Abbildung ohne neue Prüflogik:** Die Lese-Routen nehmen die
optionale Query `event` an; `event` ist schon Kontextparameter (`ContextParams.kt:72, 176`), die Anfrage läuft dann im
Kontext der Veranstaltung, die Zuweisung an ihr greift, und die Antwort sind die Kataloge **ihres** Ausrichters (ab B4
gefiltert nach `requestContext().organizerId`). Ohne `event` bleibt der Kontext der Ausrichter (Konten mit Zuweisung
beim Ausrichter brauchen nichts zu ändern).

**Dicht bleibt:** Schreiben auf TEMPLATE wirkt nie aus einer Zuweisung an einer Veranstaltung (Regel „nur beim
Ausrichter“), auch nicht mit `?event=`. Daten anderer Veranstaltungen sind keine Kataloge; ein `event` einer fremden
Veranstaltung ergibt 404/403 aus der zentralen Prüfung. Verworfen: eine Abbildung „Zuweisung an Veranstaltung ⇒ Lesen
beim Ausrichter“ in `Access.applies` – sie gälte für jede Route im Ausrichter-Kontext (z. B. `GET /event`, `/invoice`)
und öffnete Daten anderer Veranstaltungen.

`GET /assignedBankAccount` und `/assignedContact` mit `?event=` gehen schon (B2); ohne `event` (Vorgabe des
Ausrichters) brauchen sie R:TPL oder das Kasse-Recht im Ausrichter-Kontext – ein Konto nur an der Veranstaltung liest
die Vorgabe mit `?event=` über die Sicht der Veranstaltung (Antwort enthält den Rückfall, B4 prüft das).

---

## 7. Die 30 OWN-Stellen (B3b)

Neu in `auth/boundary/OwnAccess.kt`: `clubFilter(user, scope): ClubFilter` (`All` | `Only(club)` | `Nothing` bei OWN
ohne Verein) – die eine Stelle, die aus Scope und Konto den Vereinsfilter macht. Repos nehmen `ClubFilter` statt
`(scope, clubId)`.

| Stelle | Weg |
|---|---|
| competitionRegistration/control/CompetitionRegistrationRepo.kt:483, …/CompetitionRegistrationTeamRepo.kt:93, participant/control/ParticipantRepo.kt:233, :246, participant/control/ParticipantForEventRepo.kt:66, substitution/control/SubstitutionRepo.kt:45, participantTracking/control/ParticipantTrackingRepo.kt:157, invoice/control/InvoiceRepo.kt:122 | Repo-Bedingung aus `ClubFilter` (Aufrufer über `OwnAccess.clubFilter`) |
| competition/boundary/CompetitionService.kt:129, competition/boundary/competition.kt:41 | `ClubFilter` statt Scope-Verzweigung |
| eventRegistration/boundary/EventRegistrationService.kt:94 | `OwnAccess.clubOf` / `requireClub` |
| competitionExecution/boundary/CompetitionExecutionService.kt:3822, material/boundary/MaterialService.kt:514 | `OwnAccess.deniesClub(user, scope, objekt.club)` |
| participant/boundary/ParticipantService.kt:126 | `OwnAccess.clubOf(user, scope)` gegen den Heimatverein |
| competitionRegistration/boundary/competitionRegistration.kt:45, :70 | `clubOf` für die Meldungs-Eigenschaften |
| qrCodeApp/boundary/ParticipantQrAssignmentService.kt:24 | baut aus `clubId` einen `ClubFilter` statt eines Schein-Scopes |
| **bleiben** (kein Vereinsvergleich, sondern Selbstbedienungs-Regeln „handelt als Verein“): competitionRegistration/boundary/CompetitionRegistrationService.kt:475, :612, :626 (Meldefenster, Nachmeldung, Sperre der Materialfreigabe), eventDocument/boundary/EventDocumentService.kt:87 (Meldefenster), competitionExecution/boundary/CompetitionExecutionChallengeService.kt:109, :116, :343, :347, :393, :397 (Selbsteinreichung, Zeitfenster) | unverändert; die drei Kopien der Challenge-Prüfung zu einer privaten Funktion zusammenziehen |
| **bleiben** (Anzeige/schon zentral): event/control/Conversions.kt:78 (`registrationCount` je Scope), material/boundary/material.kt:348 (nutzt `OwnAccess.requireProvider`) | unverändert |

---

## 8. Frontend-Folgen (Spur A, nur beschrieben)

- **`authorization/privileges.ts`:** `updateCompetitionGlobal`, `updateExecutionGlobal`, `updateTimingGlobal`,
  `updateTaskGlobal`, `readTemplateGlobal`, `updateTemplateGlobal`; i18n `privilege.resource.{COMPETITION,EXECUTION,
  TIMING,TASK,TEMPLATE}` legt B3a an (generate-bedingt), Jobs `job.{ORGANIZER_MANAGEMENT,DISPLAYS,
  HELPER_COORDINATION}.{name,description}` Spur A nach B3b.
- **`pages/event/eventApps.ts`:** `manage` entfällt als Sammelregel. Planung `visible = U COMP`, Renntag `U EXEC`,
  Ergebnisse `U RES`, Meldungen unverändert (`writes = U REG`), Kasse unverändert; `read: readsEvent` bleibt (C2:
  `eventAccess`). Zeitnahme: Leitstand `U TIMING`, Posten `Any(U TIMING, APP_T)`. Anzeigen `visible = U BOARD`, `read
  = R BOARD`; Sprecher `R BOARD`. Livestream `Any(R STREAM, U STREAM)`. Helfer: Team `Any(U TASK, U STAFF)`.
  Material: Anfragen/Zuteilung `Any(R MAT_OWN, U EVENT)`, Schäden/Flotte nur Anbieter.
- **Abschnitte (`edit`/`see`):** planning U COMP · registrations U REG · raceDay U EXEC · results U RES · cash U INV ·
  checks U LD · timing U TIMING · displays U BOARD · providers U EVENT (`see` U EVENT) · offers unverändert.
  `readOnlyNote` je Abschnitt: „Ändern darf die Wettkampfleitung“ (Planung, Renntag, Ergebnisse, Anbieter), „…die
  Meldestelle“, „…die Kasse“, „…der Schiedsrichter“, „…die Zeitnahme“, „…die Anzeigen“.
- **`eventSettingsWrite.ts`:** Tabelle Feld → Abschnitt; ein Patch wird je Abschnitt geteilt und an dessen Endpunkt
  geschickt (gesetzte Felder als Wert, geleerte in `clear`); frisch lesen nur noch für die Anzeige. Warteschlange je
  Veranstaltung bleibt. `EventSetupPage` schreibt über `PUT E/setup`.
- **Kataloge im Veranstaltungskontext:** jeder Katalog-Abruf aus einer Veranstaltung trägt `?event=<id>` (⚙ Kasse,
  Planung, Meldungen, Ergebnisse, Helfer › Team, Einrichten › Dokumente).
- **Fixieren-Dialog:** kein Schalter mehr, zeigt die Regel aus ⚙ Meldungen; ruft ohne `alignMaterialNumbers`.
- **Anbieter einladen:** Auswahl aus `GET E/materialProvider/candidates` statt `/materialProvider`.
- **Seiten mit eigenen Knöpfen:** 64 Stellen `updateEventGlobal` in 27 Dateien je auf das Bereichsrecht der Tabelle.
- **Reihenfolge, damit die Vorschau nie bricht:** B3a ändert keine Antwort und lässt alle bisherigen Schlüssel wirken
  (Admin/Wettkampfleitung haben alle Teilrechte, R:EVENT-Jobs R:TPL; altes `PUT E` mit allen Abschnittsrechten). B3b
  fügt nur hinzu (Abschnitte, Kandidaten, `?event=` bei `documentTemplateType`) und bündelt Jobs ohne Verlust
  (Sprecher bekommt Anzeigen dazu; Katalog-Lesen der Bereichs-Jobs im Ausrichter-Kontext über ihr Bereichsrecht).
  Danach stellt Spur A um; erst dann B3c. Kein Schritt verlangt gleichzeitiges Landen.

---

## 9. Tests

- **`AccessTest`** (Einheit): `isOrganizerOnly`; U TPL/C EVENT/D EVENT/C ROLE aus Zuweisung an Veranstaltung wirken
  im Veranstaltungskontext nicht, aus Zuweisung beim Ausrichter in beiden.
- **`AppRightsMigrationTest`** (Muster `AssignmentScopeMigrationTest`): Flyway bis `202611142310`, Bestand säen
  (Privilegien-Zeilen alt; Rollen: nur U EVENT, nur R EVENT, Kopie Wettkampfleitung ohne U BOARD, nur R EVENT OWN,
  statische Jobs), dann bis `202611202100`. Für jede Rolle: **Routen vorher ⊆ Routen nachher**, gemessen an der
  Tabelle `RouteRights` (Testquelle `testing/RouteRights.kt`: je Route `before`/`after` als Any-Liste aus Abschnitt 2);
  genaue Zusatzrechte je Rolle; keine doppelten Privilegien-Zeilen; zweimaliges Ausführen des SQL ändert nichts.
- **`AssignmentScopeMigrationTest`** anpassen: zweites `migrate` auf `target("202611142310")` begrenzen (sonst wächst
  die flache Liste durch B3 und `assertEquals(before, after)` wird rot).
- **`AppRightsMatrixTest`** (testApplication, Seed wie `RouteSeparationTest`): je Job ein Konto, Zuweisung **nur an
  Veranstaltung E**; jede Route aus `RouteRights` (GET-Kataloge mit `?event=E`, Rumpf `{}`) → erwartet „durch“ (kein
  401/403) genau dann, wenn `job.privileges ∩ after ≠ ∅` (Scope voll deckt OWN), sonst 403. Jobs: die 14 Jobs
  außer Superadmin, Admin, Nutzer, Vereinsvertretung, Materialanbieter (in B3a die heutigen 11). Zusätzlich: `RouteRights` ⊆ `getAllRoutes()` (keine Leiche) und Sperrklinke
  `UpdateEventUsageTest`: Quelltext-Scan zählt `Privilege.UpdateEventGlobal` in `src/main` und erlaubt nur die Liste
  aus 2.1 (+ Übergang bis B3c).
- **`RouteSeparationTest`:** Rumpf-/Query-Fälle ergänzen: Konto nur an A1 `GET /fee?event=A1` → 200,
  `POST /fee?event=A1` → 403, `POST /event?event=A1` → 403, `DELETE /event/A1` → 403; `?event=A2` → abgelehnt.
- **`EventSettingsSectionsTest`** (testComprehension + ein HTTP-Fall je Abschnitt): Veranstaltung mit Werten A, Abschnitt
  mit Werten B → nur seine Spalten B, alle anderen Spalten unverändert (Record-Vergleich ohne `updated_*`); fehlend =
  unverändert; `clear`; Setzen+Leeren → 400; Recht des Abschnitts → 204, Recht eines anderen Abschnitts → 403.
  Meldungsnummern: Schalter an, bestehender Lauf behält seinen Stempel; Fixierung ohne Parameter nutzt den Schalter.
- **`EventCreateContractTest`:** Rumpf des knappen Dialogs → 201, Vorgaben gesetzt.
- **`CatalogReadInEventTest`:** Kasse nur an E: `/bankAccount` → 403, `?event=E` → 200, `?event=F` → abgelehnt,
  `POST …?event=E` → 403; Meldestelle beim Ausrichter `GET /fee` → 200; Schiedsrichter (B3b) `GET /fee` → 403.
- **Jobs:** `JobSeederTest` (neue Jobs, statische Rollen), Migrationstest B3b (Sprecher-Zuweisung bekommt Anzeigen im
  selben Kontext, Einladungen ebenso, wiederholbar).
- **Umzustellen** (nehmen U EVENT als Universalschlüssel; 13 Dateien, 20 Zeilen): `AccessTest` (5),
  `RolePrivilegeHttpIT` (2), `RoleAssignmentRulesTest` (2), `MaterialHttpIT` (2), `TimingDeviceTokenServiceTest`,
  `TimingDeviceTokenRevokePrivilegeHttpIT`, `TimingArmedPrivilegeHttpIT`, `StreamSceneShareLinkTest`,
  `ManualTrackingHttpIT`, `BoardPrivilegeHttpIT`, `AwardCeremonyHttpIT`, `RouteSeparationTest`,
  `AssignmentScopeMigrationTest` (je 1); dazu prüfen: `ScheduleAdvancePrivilegeHttpIT`, `LiveDashboardTeamNoteHttpIT`,
  `OpenRequirementExportTest`, `JobSeederTest`, `StaffAssignmentTest` (Job-Rollen). Alle übrigen Tests laufen mit dem
  Systemkonto (Superadmin, bekommt jedes neue Privileg).

---

## 10. Aufgaben

### B3a – Rechte und Routen

**A1. Ressourcen und Regel** — `auth/entity/Privilege.kt` (5 Ressourcen, 6 `data object`s: `UpdateCompetitionGlobal`,
`UpdateExecutionGlobal`, `UpdateTimingGlobal`, `UpdateTaskGlobal`, `ReadTemplateGlobal`, `UpdateTemplateGlobal`),
`auth/entity/AccessScope.kt` (Ebenen, `isOrganizerOnly`), `auth/entity/Grant.kt` (`organizerOnly`),
`auth/boundary/Access.kt`. Test `AccessTest`. Neue Enum-Werte: alle `when` über `Privilege.Resource` auflisten
(`AccessScope.level` ist erschöpfend – Compiler zeigt sie).

**A2. Migration + Übergangs-Jobs** — `V202611202100__rechte_je_app.sql` (Abschnitt 4), `role/entity/Job.kt`
(Wettkampfleitung alle Teilrechte; jeder Job mit `ReadEventGlobal` + `ReadTemplateGlobal`). Tests
`AppRightsMigrationTest`, `AssignmentScopeMigrationTest` anpassen, `JobSeederTest`.

**A3. Routen gruppenweise** (je Gruppe ein Commit, nach jedem `compile`): Planung (2.2), Meldungen (2.3), Renntag
(2.4 inkl. `maySkipFreeSlots`), Ergebnisse (2.5), Kasse + Schiedsrichter (2.6, 2.7), Zeitnahme (2.8 inkl. Socket und
`TimingDeviceTokenService.revoke`), Anzeigen/Livestream (2.9, 2.10), Helfer (2.11), Veranstaltung (2.1: organizer-only
greift über A1; altes `PUT E` auf `authenticateAll`; Material ohne R:MAT; `namedParticipant/event`). Bestehende Tests
der Gruppe umstellen.

**A4. Kataloge** (2.12, Abschnitt 6): Lese-Rechte, Schreiben U TPL, Query `event` im Vertrag aller Katalog-GETs.
Test `CatalogReadInEventTest`, `RouteSeparationTest`-Fälle.

**A5. Abnahme** — `testing/RouteRights.kt`, `AppRightsMatrixTest`, `UpdateEventUsageTest`.

**A6. Vertrag und Doku** — `documentation.yaml` (Resource-Enum, Query `event`, `deprecated` an `PUT E` erst in B3b),
`api/src/*.tsp`, `npm run generate` + i18n `privilege.resource.*` (de/en/da), ADR-0117 (Ressourcen, bedienen/
einrichten über Ressource, „nur beim Ausrichter“, Kataloge über `?event=`, verworfene Alternativen aus Abschnitt 1/4/6),
`docs/rechte.md` (Ressourcen-Tabelle, Regel), Betriebshinweise (Migration B3, Messabfrage Weitungen), Testkatalog
Block B3a. `clean test` + HttpIT.

### B3a – Abweichungen bei der Umsetzung (20.11.2026)

- **Migrationsnummer** `V202611202100` statt `V202611161000` (Erstellzeit).
- **Rundenstruktur der Wettkampf-Vorlage** (`/competitionTemplate/{id}/competitionSetup`) fehlte in 2.12: Dieselbe
  Routen-Funktion hängt unter Wettkampf und Vorlage. Unter der Vorlage schreibt jetzt `U:TPL` und liest
  `Any(R:TPL, U:COMP)`, unter dem Wettkampf `U:COMP` bzw. `R:EVENT`.
- **Teilmengenregel der Vergabe:** Privilegien „nur beim Ausrichter“ zählen bei einer Zuweisung an einer Veranstaltung
  nicht mit (`RoleService.checkRules(atEvent)`), sonst könnte eine Wettkampfleitung an der Veranstaltung ihren eigenen
  Job dort nicht mehr vergeben (CREATE/DELETE EVENT wären im verengten Nutzer nicht mehr enthalten).
- **Tests:** Die Befund-Fälle (`POST /fee|/role|/event?event=E`, `DELETE /event/E`) und `CatalogReadInEventTest` stehen
  als eigene Fälle in `AppRightsMatrixTest` statt im `RouteSeparationTest` (dessen Konten tragen die Admin-Rolle; die
  Fälle brauchen eigene Konten je Job). `testing/RouteRights.kt` ist aus dem Quelltext vor/nach erzeugt (275 Zeilen,
  davon 10 „Rumpf zuerst“ und 13 öffentlich – beide nicht in der Matrix).
- **`api/src/auth.tsp`:** Die `.tsp`-Katalogrouten sind Stubs ohne Operationen; die Query `event` und die Regeln stehen
  dort als Kommentar am `Resource`-Enum (dem auch ROLE, STAFF, SYSTEM fehlten).

### B3b – Abschnitte, Jobs, OWN

**B1. Abschnitte** (Abschnitt 5): DTOs, `EventSettingsService`, Routen, `PUT E` `deprecated`, Change-Marker. Test
`EventSettingsSectionsTest`.
**B2. Meldungsnummern-Regel + Fixierung** (`EventRegistrationService.finalizeRegistrations`, Route optionaler
Parameter). Tests mit Stempel am Lauf.
**B3. Anlegen-Vertrag, `invoicePrefix`, `documentTemplateType?event=`, `materialProvider/candidates`.** Tests.
**B4. Jobs neu gebündelt** (Abschnitt 3): `Job.kt`, `database/static.kt` (`ORGANIZER_MANAGEMENT_ROLE …0013`,
`DISPLAYS_ROLE …0024`, `HELPER_COORDINATION_ROLE …0034`), `V202611202210__jobs_neu_gebuendelt.sql` (Rollenzeilen +
Sprecher→Anzeigen-Zuweisungen und -Einladungen). `AppRightsMatrixTest` auf 14 Jobs, Migrationstest B3b.
**B5. OWN** (Abschnitt 7): `OwnAccess.clubFilter`, die 22 umgestellten Stellen; bestehende OWN-Tests grün.
**B6. Vertrag und Doku** — yaml/tsp/generate, `docs/rechte.md` (Jobs), ADR-0117 Nachtrag „Konsequenzen“ (kein neues ADR:
gleiche Entscheidung), Testkatalog Block B3b, Übergabe an Spur A (Abschnitt 8). `clean test` + HttpIT.

### B3b – Festlegungen vor dem Bau (20.11.2026)

- **Migrationsnummer** `V202611202210__jobs_neu_gebuendelt.sql` statt `V202611161100` (läge vor B3a
  `V202611202100`; Erstellzeit nach B3a).
- **Kopien von Jobs (Review-Befund N4):** Der Start trägt einer Kopie nur noch Privilegien nach, die **neu im Job**
  sind, seit die Kopie ihn zuletzt gesehen hat – nie etwas, das die Leitung ihr genommen hat. Gemerkt wird das je
  Kopie in einer Tabelle `role_job_baseline (role, privilege)` („diese Job-Privilegien kennt die Kopie schon“).
  Anlegen einer Kopie schreibt die Grundlinie = Job zu diesem Zeitpunkt; der Start ergänzt `job − Grundlinie` und
  setzt die Grundlinie auf den Job. Was der Job verliert (Sprecher: U BOARD), behält die Kopie (Abweichung, die
  Rollenseite zeigt sie). Die Migration setzt die Grundlinie bestehender Kopien auf die Privilegien ihrer statischen
  Rolle (Stand B3a) – so bekommen Kopien beim ersten Start genau das in B3b Neue (Zeitnahme: U TIMING). Verworfen:
  Kopien gar nichts mehr nachtragen (Kopie der Zeitnahme richtete nie ein), Abweichungen als Negativliste speichern
  (zweite Wahrheit neben `role_has_privilege`).
- **READ TEMPLATE bleibt** an allen Jobs mit READ EVENT (Abweichung von Abschnitt 3): Ohne Oberflächenprüfung ist
  nicht belegt, dass keine Seite der Bereichs-Jobs einen Katalog außerhalb ihres Bereichsrechts liest (z. B.
  Meldestelle › Wettkampfklassen); Lesen der Kataloge hatten sie vor B3a mit READ EVENT. Die neuen Jobs Anzeigen und
  Helfer-Koordination tragen es ebenso (Regel aus B3a: wer READ EVENT trägt, liest Kataloge).
- **Vollständigkeit von `RouteRights` (Review-Befund N3):** Ein Test vergleicht je Route außerhalb der Tabelle ein
  Konto ohne Rechte mit einem Konto mit allen Rechten der Veranstaltungs- und App-Ressourcen (beim Ausrichter); kommt
  das zweite durch und das erste nicht, fehlt die Route in der Tabelle (Ausgabe: fertige `Entry`-Zeile mit den
  einzeln ermittelten Rechten).

### B3b – Abweichungen bei der Umsetzung (20.11.2026)

- **Validierung:** Ein ungültiger Abschnitts-Rumpf (Feld gesetzt und in `clear`, leerer Präfix, Takt außerhalb der
  Grenzen) antwortet wie jede Validierung **422**, nicht 400; 400 bleibt `challengeResultType` an einer
  Veranstaltung ohne Challenge (`EventError`).
- **`ClubFilter` statt geänderter Repo-Signaturen (Abschnitt 7):** Die Repos behalten `(scope, clubId)`; ihre
  Bedingung baut `ClubFilter.of(scope, clubId).on(Spalte)` (eine Stelle, OWN ohne Verein = nichts). Nur
  `SubstitutionRepo.getByEvent` nimmt den Filter direkt (die Ausgabe-App baute dort einen Schein-Scope).
  `deniesClub`-artige Vergleiche in `CompetitionExecutionService` und `MaterialService` über `ClubFilter.admits`.
  **Nicht umgestellt** (kein Vereinsvergleich, sondern Wahl der Abfrage bzw. des DTO-Zuschnitts nach Scope):
  `CompetitionService`/`competition.kt` (Liste je Scope), `competitionRegistration.kt` (Meldungs-Eigenschaften),
  `ParticipantService.hidesContactData` (Kontaktdaten des Zweitvereins), `EventRegistrationService.pageForEvent`
  (verlangt den Verein schon). Die drei Kopien der Challenge-Prüfung bleiben (Folgestufe).
- **`RouteRights`** bekam neben den 8 neuen Routen 46 bestehende Routen, die der Erzeuger in B3a nicht erfasst hatte
  (Meldungen, Kasse, Schiedsrichter-Dashboard, Ausgabe-App; Rechte unverändert) – gefunden vom Vollständigkeitstest.
- **Anbieter-Kandidaten** als `ListDto` ohne Seiten (Auswahlliste, Anbieter sind Plattform-Stammdaten in kleiner Zahl).
- **AppRightsMatrixTest** prüft 14 Jobs; Rumpf-zuerst-Routen und Websockets weiterhin nicht.

### B3c – nach der Umstellung in Spur A

**Erledigt (22.11.2026):** `PUT E`, `UpdateEventRequest`, `EventService.updateEvent` und `alignMaterialNumbers` der
Fixierung sind entfernt; die Sperrklinke zählt in `event.kt` nur noch das `PUT …/setup` (1), `material.kt` bleibt bei 3
(Anbieter einladen/auswählen); Vertrag und `npm run generate` nachgezogen; die Tests nutzen die Abschnitte
(`teamNumberRule`, `EventSettingsService`).

**Vertragsänderungen:** B3a (Resource-Enum, Query `event` an Katalog-GETs), B3b (Abschnitts-Routen, Kandidaten,
`event` an `documentTemplateType`, optionale Felder `CreateEventRequest`, optionaler Fixierungs-Parameter,
`deprecated`), B3c (Entfernen). Jede dieser Aufgaben endet mit `npm run generate` ohne Fremd-Diff und `tsc`.

## Nicht in B3

Listen ohne Objekt filtern (B4), Urkunden-/Listenvorlage je Veranstaltung (C3), aktive Apps (C1), Guards je
Veranstaltung im Frontend (`eventAccess`, C2), Helfer-Sicht auf eigene Aufgaben ohne READ EVENT (C2),
`invoicingInfo` der Vereinsvertretung (C2, Frontend-Bedingung).
