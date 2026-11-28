# Rechte in ready2race

Ein Privileg ist ein Tripel aus Aktion (CREATE, READ, UPDATE, DELETE), Ressource und Scope
(OWN oder GLOBAL = „voll“). Rollen bündeln Privilegien. Jobs sind im Code definierte Rollen
(`backend/.../app/role/entity/Job.kt`); sie werden beim Start als statische Rollen gesät und
synchronisiert. Eigene Rollen entstehen als Kopie eines Jobs und bekommen neue Job-Privilegien
nachgetragen, behalten aber ihre Abweichungen.

## Geltungsbereiche (ADR-0115)

Eine **Zuweisung** (`app_user_has_role`) verbindet Konto und Rolle, wahlweise mit einem Ausrichter oder einer
Veranstaltung (höchstens eins). Der Kontext deckelt die Privilegien der Rolle; wirksam ist das Minimum:

| Zuweisung | wirksamer Bereich eines vollen Privilegs | gilt in Anfragen … |
|---|---|---|
| ohne Kontext | GLOBAL (Plattform) | überall |
| beim Ausrichter | ORGANIZER | des Ausrichters und aller seiner Veranstaltungen |
| an einer Veranstaltung | EVENT | nur dieser Veranstaltung |

OWN (eigener Verein, Anbieter, eigenes Konto) bleibt OWN; an einer Veranstaltung gilt es für Vereinsressourcen nur,
wenn sie veröffentlicht ist, für Material nur, wenn sie den Anbieter eingeladen hat. Gegen den Verein bzw. Anbieter
des Objekts prüft `OwnAccess`.

**Ressourcen der Plattform** (SYSTEM, ADMINISTRATION, WEB_DAV, MATERIAL, USER, CLUB) wirken nur aus Zuweisungen ohne
Kontext – außer Lesen von USER und CLUB. Eine Rolle mit einem solchen Privileg (Admin, Superadmin, Kopien davon) wird
deshalb nur plattformweit zugewiesen; das ist der **Betreiber**.

**Kontext einer Anfrage:** die Veranstaltung im Pfad bzw. die Veranstaltung/der Ausrichter eines Objekts im Pfad,
in der Query oder im Rumpf; sonst die Kopfzeile `X-Organizer`; sonst der eine Ausrichter aus den Zuweisungen des Kontos;
sonst der einzige Ausrichter der Installation (ADR-0123). Bleibt er unbestimmt (mehrere Ausrichter, keine Angabe) und
trägt nur ein volles Recht des Ausrichters oder der Veranstaltung die Anfrage, antwortet sie 400 `ORGANIZER_REQUIRED`;
Plattform-Routen und Rechte im eigenen Bereich laufen ohne Ausrichter. Gehören die Objekte einer Anfrage nicht
zusammen, antwortet sie 404.

**Sichtbarkeit in Listen (ADR-0123):** Kataloge, Vorlagen, Standards, Mailvorlagen, Rechnungen und eigene Rollen nur des
Ausrichters der Anfrage; Jobs für alle. Veranstaltungen: mit vollem Lesrecht die des Ausrichters, sonst die
veröffentlichten, dazu immer die mit eigener Zuweisung. Konten und Einladungen: Betreiber alle, sonst alle, die nicht
ausschließlich an andere Ausrichter gebunden sind. Öffentliche Listen zeigen alle Ausrichter, `X-Organizer` grenzt ein. Die Route nennt nur das
Recht; `authenticate…` prüft im Kontext und reicht den darauf verengten Nutzer weiter.

**Team:** `/event/{eventId}/staff` und `/organizer/{organizerId}/staff` (Liste, Zuweisen, Entziehen, Einladen).
STAFF gilt in dem Bereich, in dem man es hält; die Teilmengenregel ebenda. Systemverwaltete Rollen nie, Plattform-
Rollen und Superadmin nur ohne Kontext, eigene Rollen nur bei ihrem Ausrichter. Der Konto-Dialog (`PUT /user/{id}`,
`roles`) verwaltet die Zuweisungen ohne Kontext und beim Ausrichter der Anfrage; neue Rollen landen dort, wo die
Migration sie hingelegt hätte (Plattform-Rolle plattformweit, sonst beim Ausrichter).

**Einladung** an eine Adresse mit Konto: Die Einladung trägt das Konto, es bestätigt sie angemeldet
(`POST /user/invitation/confirm`); `accept` (neues Konto) antwortet dann 409. Annahme und Bestätigung prüfen die
Vergaberegeln noch einmal mit dem heutigen Stand des Einladenden im Kontext jeder Rolle; hat er das Recht verloren,
antworten beide 404 wie bei einer unbekannten Einladung.

**Auskunft:** `GET /login` liefert weiter die flache Liste `privileges` (Vereinigung) und zusätzlich `grants` (je
Privileg und Zuweisung mit `organizerId`/`eventId`); `AppUserDto.assignments`, `EventDto.organizerId`.

**Neue Route:** Jeder Pfadparameter steht in `ContextParams` (sonst rot im `RouteSeparationTest`); Objekt-Kennungen
im Rumpf prüft `requireInContext` (Kontext schon aus dem Pfad) bzw. `authenticateIn` (Kontext nur im Rumpf).

### Umstieg (Migration V202611142300)

Ohne Kontext bleiben Superadmin, Nutzer, Vereinsvertreter, Materialanbieter und jede Rolle mit Plattform-Privileg
(Admin und Kopien). Wettkampfleitung, Meldestelle, Kasse, Schiedsrichter, Zeitnahme, Sprecher, Regie, Helfer-Jobs und
eigene Rollen ohne Plattform-Privileg wandern zum ersten Ausrichter, offene Einladungen ebenso. Beleg:
`AssignmentScopeMigrationTest` („Rechte vorher ⊆ Rechte nachher“ in jedem Kontext einer Ein-Ausrichter-Installation).

## Rechte je App (ADR-0117)

Wer die Rolle einer App hat, **bedient sie und richtet sie ein**; die Trennung liegt in der Ressource:

| Ressource | Bereich | Aktionen |
|---|---|---|
| EVENT | Veranstaltung einrichten (Stammdaten, Veröffentlichung, Dokumente, Anbieter einladen); READ = alle Lesesichten, READ OWN = Vereinssicht; CREATE/DELETE = anlegen/löschen | C, R, U, D |
| COMPETITION | Regattabüro · Planung: Wettkämpfe, Tage, Rundenstruktur, Wertungskategorien der Veranstaltung | U |
| REGISTRATION | Regattabüro · Meldungen, Teilnahmebedingungen der Veranstaltung, Mail an Vereine | wie bisher |
| EXECUTION | Regattabüro · Renntag: Zeitplan, Aufrufen, Läufe, Lauf-Ergebnisse, Folgerunden, Klärung, manuelle Check-ins | U |
| RESULT | Regattabüro · Ergebnisse: Urkunden versenden, Export-Mappe, Challenge-Prüfung | R, U |
| INVOICE | Kasse; Bankverbindung, Kontakt und Rechnungsvorlage der Veranstaltung | C, R, U |
| LIVE_DASHBOARD | Schiedsrichter: Dashboard und Prüfungsschweregrad | R, U |
| TIMING | Zeitnahme: Leitstand, Posten, Typen, Ton-Sätze, Profil, Konfiguration, RaceClocker-Rennen, Geräte-Token, offizielle Zeiten | U |
| APP_TIMING | Zeitnahme bedienen (Helfer-App): Marken, Sequenzen, Scharfschalten | U |
| BOARD, STREAM | Anzeigen bzw. Livestream (ohne Umweg über UPDATE EVENT) | R, U |
| TASK | Helfer: Aufgaben und Schichten | U |
| TEMPLATE | Kataloge und Vorlagen des Ausrichters (Gebühren, Kategorien, Vorlagen, Teilnehmertypen, Bankverbindungen, Kontakte, Startlisten-/Importformate, Arbeitsarten, Dokument- und Urkundenvorlagen samt Vorgabe), seit B4b auch Mailvorlagen und der Auftritt des Ausrichters (Stammdaten, Kurzadresse, Erscheinungsbild, Absender; ADR-0126) | R, U |

Lesen der Veranstaltung bleibt `READ EVENT`. Wer Ergebnisse aus RaceClocker holt, braucht EXECUTION **oder** TIMING;
den Hinweis für alle setzt EXECUTION oder BOARD; Klärung und manuelle Check-ins LIVE_DASHBOARD oder EXECUTION.
Den alten Voll-Schreibweg `PUT /event/{id}` (alle Abschnittsrechte zugleich) gibt es seit B3c nicht mehr; geschrieben wird
über die Abschnitte.

**Nur beim Ausrichter:** `CREATE EVENT`, `DELETE EVENT` und jedes Schreiben auf `TEMPLATE` und `ROLE` wirken nie aus
einer Zuweisung an einer Veranstaltung – auch nicht mit `?event=` in der Query (`isOrganizerOnly`, geprüft in
`Access.applies`). Solche Rollen bleiben an Veranstaltungen zuweisbar; die Privilegien schweigen dort und zählen dort
nicht zur Teilmengenregel.

**Auftritt und Mailvorlagen (B4b, ADR-0126, ADR-0128):** `GET /organizer[/{id}]` mit READ TEMPLATE, `PUT /organizer/{id}`
und `PUT|DELETE /organizer/{id}/theme` mit UPDATE TEMPLATE, jeweils im Kontext des Ausrichters (Leitung B liest und
schreibt A nicht; eine Zuweisung an einer Veranstaltung schreibt nie). **Mailvorlagen nur für den Ausrichter:** Alle
Routen unter `/email/templates` (Liste, Ändern, Löschen) verlangen UPDATE TEMPLATE beim Ausrichter, auch das Lesen;
READ TEMPLATE allein (Meldestelle, Kasse, Schiedsrichter, Zeitnahme, Sprecher, Anzeigen, Regie, Helfer-Koordination)
reicht nicht, und eine Zuweisung an einer Veranstaltung trägt es nie (`isOrganizerOnly`). Die Mailvorlagen verlangten
vor B4b ADMINISTRATION; V202611281200 gab jeder Rolle mit READ bzw. UPDATE ADMINISTRATION das entsprechende Recht auf
Vorlagen – eine eigene Rolle, die dadurch nur READ TEMPLATE hält, liest die Mailvorlagen seit ADR-0128 nicht mehr. Öffentlich: `/organizer/public/{shortName}`, `/organizer/{id}/logo|font`,
`/event/{id}/theme`. Der WebDAV-Export (WEB_DAV, Plattform) gehört dem Ausrichter des Kontexts; Betreiber nennen ihn
per `X-Organizer`, sonst 400 `ORGANIZER_REQUIRED`.

**Kataloge im Veranstaltungskontext:** Die Katalog-Lesungen nehmen die optionale Query `event`. Ein Konto mit Rolle
nur an der Veranstaltung liest so mit `READ TEMPLATE` oder dem Recht seines Bereichs (Tabelle im Plan B3, 2.12) die
Kataloge des Ausrichters dieser Veranstaltung. Ohne `event` gilt der Kontext des Ausrichters.

### Umstieg (Migration V202611202100)

Jede Rolle mit `UPDATE EVENT` bekommt alle Teilrechte (COMPETITION, EXECUTION, TIMING, TASK, READ/UPDATE TEMPLATE,
UPDATE REGISTRATION/INVOICE/RESULT/LIVE_DASHBOARD/BOARD/STREAM), jede Rolle mit `READ EVENT` `READ TEMPLATE`.
`Job.kt` trägt dasselbe (Wettkampfleitung alle Teilrechte, jeder Job mit READ EVENT auch READ TEMPLATE). Beleg:
`AppRightsMigrationTest` (jede Route vorher erreichbar ⇒ nachher erreichbar, genaue Zusatzrechte, wiederholbar),
`AppRightsMatrixTest` (je Job an einer Veranstaltung genau die Routen seiner Rechte).

## Abschnitte der Veranstaltung und Jobs (ADR-0119)

| Abschnitt | Endpunkt | Recht | Felder |
|---|---|---|---|
| Einrichten | `PUT /event/{id}/setup` | UPDATE EVENT | name, description, location, published, challengeResultType (nur Challenge) |
| Planung | `PUT /event/{id}/settings/planning` | UPDATE COMPETITION | mixedTeamTerm |
| Meldungen | `PUT /event/{id}/settings/registration` | UPDATE REGISTRATION | Meldezeiträume, Selbstanmeldung, andere Vereine, Selbsteinreichung, Prüfung, Meldungsnummern-Regel |
| Renntag | `PUT /event/{id}/settings/raceDay` | UPDATE EXECUTION | chainProgressionMode, autoCreateFollowingRounds, executionAutoRefresh(Seconds) |
| Ergebnisse | `PUT /event/{id}/settings/results` | UPDATE RESULT | publicResultsVisibility |
| Kasse | `PUT /event/{id}/settings/cash` | UPDATE INVOICE | invoicePrefix, paymentDueBy, latePaymentDueBy |
| Anzeigen | `PUT /event/{id}/settings/displays` | UPDATE BOARD | showBreaksOnPublicBoards |

Teil-Update: fehlend/`null` = unverändert, Leeren nur über `clear`. `invoicePrefix` und der Rechnungsstand stehen nur
mit READ/UPDATE INVOICE in `GET /event…`. Anbieter einladen wählt aus `GET /event/{id}/materialProvider/candidates`
(UPDATE EVENT).

| Job | Ebene | Rechte |
|---|---|---|
| Leitung des Ausrichters (`…0013`) | Ausrichter | jedes volle Privileg außer Plattform |
| Wettkampfleitung (`…0010`) | Ausrichter | alle Bereiche und Kataloge, Team, READ ROLE |
| Meldestelle (`…0011`) | Ausrichter | READ EVENT/TEMPLATE, READ/UPDATE REGISTRATION, Ummeldungen, READ CLUB |
| Kasse (`…0012`) | Ausrichter | READ EVENT/TEMPLATE, CREATE/READ/UPDATE INVOICE, READ REGISTRATION, READ CLUB |
| Schiedsrichter (`…0020`) | Veranstaltung | READ EVENT/TEMPLATE, READ/UPDATE LIVE_DASHBOARD, READ RESULT |
| Zeitnahme (`…0021`) | Veranstaltung | READ EVENT/TEMPLATE, **UPDATE TIMING**, UPDATE APP_TIMING |
| Sprecher (`…0022`) | Veranstaltung | READ EVENT/TEMPLATE, **READ BOARD**, READ RESULT |
| Anzeigen (`…0024`) | Veranstaltung | READ EVENT/TEMPLATE, READ/UPDATE BOARD, READ RESULT |
| Regie (`…0023`) | Veranstaltung | READ EVENT/TEMPLATE, READ/UPDATE STREAM, READ RESULT |
| Helfer-Koordination (`…0034`) | Veranstaltung | READ EVENT/TEMPLATE, UPDATE TASK, READ USER, READ/UPDATE STAFF, die vier APP_* |
| Helfer (4 Jobs, `…0030–0033`) | Veranstaltung | je ein APP_* |

**Kopien:** Der Start trägt einer Kopie nur nach, was neu im Job ist, seit sie ihn zuletzt gesehen hat (Grundlinie
`role_job_baseline`); was die Leitung ihr nahm, bleibt weg; was der Job verliert, behält sie.

### Umstieg (Migration V202611202210)

Legt die Rollen `…0013`, `…0024`, `…0034` an (Privilegien sät der Start), gibt jeder Zuweisung und Einladung des
Sprechers den Job Anzeigen im selben Kontext dazu und setzt die Grundlinie bestehender Kopien auf ihre statische Rolle
(Stand B3a). Beim ersten Start danach verliert der statische Sprecher UPDATE BOARD, die Zeitnahme und ihre Kopien
bekommen UPDATE TIMING. Beleg: `JobsRebundledMigrationTest`, `JobSeederTest`, `AppRightsMatrixTest` (14 Jobs).

## Vergaberegeln

1. Rollen anlegen, ändern, löschen und zuweisen kann nur, wer jedes ihrer Privilegien selbst hat – im Kontext, in dem zugewiesen wird (an einer Veranstaltung ohne die Privilegien, die nur beim Ausrichter wirken).
2. Niemand ändert die eigenen Rollenzuweisungen.
3. Konten mit Superadmin-Rolle sieht und ändert nur, wer `UPDATE SYSTEM GLOBAL` trägt.

Rollen verwalten: `ROLE`. Rollen zuweisen: `STAFF`. `UPDATE USER GLOBAL` bearbeitet nur Kontodaten.

## Rechte in der Oberfläche und Team (ADR-0124)

- Die Oberfläche prüft dieselben Regeln wie der Server, im Kontext des Orts: unter `/event/<id>` die Rechte an dieser
  Veranstaltung, sonst die des Ausrichters der Verwaltung (gewählter Ausrichter bzw. einzige Bindung) oder der
  Plattform. Eine Stelle: `frontend/src/authorization/access.ts` (Spiegel von `Access.applies`); der verengte Nutzer
  kommt über den Router-Kontext und `EventUserScope` (`useUser()`).
- Ein Konto nur an einer Veranstaltung sieht außerhalb keine Schreibknöpfe und keine Verwaltung, an anderen
  Veranstaltungen „Für diese Veranstaltung hast du keine App“, an seiner genau seine Rolle ohne „nur beim Ausrichter“.
- **Team der Veranstaltung:** „Veranstaltung einrichten“ › Team (READ STAFF zum Sehen, UPDATE STAFF zum Ändern, jeweils
  an der Veranstaltung). **Team des Ausrichters:** Bereich „Ausrichter“ › Mitglieder & Rollen (`/organizer/members`,
  ADR-0127). Angeboten werden
  die Rollen, die der Server als vergebbar meldet und die kein Plattform-Recht tragen (an einer Veranstaltung zählen
  Rechte „nur beim Ausrichter“ dabei nicht mit, wie bei der Vergabe dort); Rolle wechseln = neu zuweisen,
  dann alte entfernen. Der Konto-Dialog verwaltet nur Zuweisungen ohne Kontext und beim Ausrichter.
- Einladung an eine Adresse mit Konto: Die Annahme-Seite bietet „Anmelden und annehmen“; angemeldet bestätigt sie mit
  dem Konto (`POST /user/invitation/confirm`).

## Bereiche „Ausrichter“ und „Plattform“ (ADR-0127)

- **Betreiber** = Konto außer dem Systemkonto mit einer Zuweisung ohne Kontext an eine Rolle mit mindestens einem
  vollen Plattform-Privileg (Admin, Superadmin, Kopien). Nur Betreiber sehen den Bereich „Plattform“.
- **Ausrichter anlegen und pflegen** (`GET|POST /platform/organizer`, `PUT /platform/organizer/{id}`) und
  **plattformweite Zuweisungen** (`GET /platform/assignment`, `POST /platform/assignment/{id}/demote`): READ bzw. UPDATE
  ADMINISTRATION (nur ohne Kontext). Die erste Leitung eines neuen Ausrichters bekommt den Job „Leitung des Ausrichters“
  nach den Regeln des Teams; Herabstufen prüft die drei Vergaberegeln.
- **Herabstufen:** Zuweisung ohne Kontext → beim gewählten Ausrichter; eine Betreiber-Rolle wird dort zur Leitung des
  Ausrichters, jede andere bleibt dieselbe. Herabstufen weitet nie aus: Trägt eine Betreiber-Rolle nicht jedes Recht der
  Leitung (etwa eine eigene Rolle nur für Vereine), antwortet die Anfrage 409 `DEMOTE_WOULD_WIDEN`.
- **Letzter Betreiber:** Bliebe nach Konto-Dialog, Herabstufen oder Rollenänderung kein Betreiber, antwortet die Anfrage
  409 `LAST_OPERATOR` (`PlatformOperators.requireRemaining`, eine Stelle; eine Transaktionssperre reiht gleichzeitige
  Änderungen hintereinander).
- **Erreichbare Ausrichter:** `GET /login` liefert `organizers` (Betreiber alle, sonst die der Zuweisungen); bei mehreren
  wählt die Oberfläche einen aus und sendet ihn als `X-Organizer`, ohne Auswahl zeigt sie die Auswahl statt der Seite.
- **Konto-Dialog und Einladung:** Eine Rolle ohne Plattform-Recht landet beim Ausrichter der Anfrage; ohne
  bestimmbaren 400 `ORGANIZER_REQUIRED` (nie mehr plattformweit).

## Personen und Verbindung Person–Konto (ADR-0129)

- **Personen eines Vereins** (`GET /club/{clubId}/participant`, `…/{participantId}`, READ CLUB): Betreiber
  (READ CLUB voll aus einer Zuweisung ohne Kontext) und der eigene Verein sehen den ganzen Bestand; OWN wie bisher
  nur den eigenen Verein. Ein Konto, dessen READ CLUB aus einer Zuweisung beim Ausrichter kommt, sieht nur Personen
  mit Meldung zu einer Veranstaltung des Ausrichters der Anfrage (`OwnAccess.seesWholeClub`, `PersonReach`).
- **Meldemaske** (`…/participant/event?eventId=`, `…/participant/search?eventId=`): für solche Konten zusätzlich
  UPDATE REGISTRATION an der Veranstaltung (Melden im Namen eines Vereins); die Kasse sieht den Bestand nicht.
- **Verbindung, Seite des Vereins** (`…/participant/{participantId}/accountLink`): Lesen READ CLUB, Einladen und
  Lösen UPDATE CLUB – jeweils nur der Stammverein (OWN) oder Betreiber (`OwnAccess.requireClubAdministration`).
- **Verbindung, Seite des Kontos** (`/participantLink…`, `/event/{eventId}/info/my-event/linked/{participantId}`):
  nur eine Sitzung, kein Recht; jede Route arbeitet ausschließlich mit den eigenen Verbindungen bzw. einem
  Einladungstoken (sonst 404). Die Verbindung gibt keine Rechte an Meldungen, Verein oder anderen Personen.

## Systemverwaltete Rollen

Drei Jobs vergibt nicht die Rollenverwaltung, sondern ein eigener Ablauf (`ROLES_MANAGED_ELSEWHERE`
in `database/static.kt`): USER trägt jedes Konto, CLUB_REPRESENTATIVE vergibt die Vereinsfreigabe,
MATERIAL_PROVIDER (`…0040`) folgt der Anbieter-Zuordnung am Konto (`PUT /user/{id}/materialProvider`).
Das Nutzer-Update übergeht sie (weder Ist- noch Soll-Stand, `deleteManaged` lässt sie stehen), die
Einladung weist MATERIAL_PROVIDER ab. Die Anbieter-Zuordnung prüft dieselben drei Vergaberegeln wie
jede Rollenvergabe (STAFF, Teilmenge der Rolle READ/UPDATE MATERIAL OWN, nicht am eigenen Konto,
Superadmin-Konten nur mit UPDATE SYSTEM); entzogen wird beim Lösen der Zuordnung nur diese Rolle.

## Ein neues Privileg

1. `Privilege.kt`: Ressource und `data object`.
2. `Job.kt`: dem passenden Job hinzufügen. Beim nächsten Start bekommen es die statische Rolle und alle Kopien.
   Ebene in `AccessScope.kt` (`Resource.level`) einordnen; schreibt es organisationsweit, in `isOrganizerOnly`.
3. `documentation.yaml`: `Resource`-Enum ergänzen, `npm run generate`, Konstante in `privileges.ts`.
4. Übersetzung `privilege.resource.<NAME>` in de/en/da.

Keine Migration nötig. Vollständiges Konzept: `docs/superpowers/specs/2026-09-07-rechtekonzept-design.md`.

## Verhaltensänderungen in Schritt 1

- `GET /privileges` verlangt jetzt `READ ROLE GLOBAL` (vorher `READ USER GLOBAL`).
- `DELETE REGISTRATION OWN` wird der Rolle Vereinsvertreter beim nächsten Start entzogen; das Privileg wurde nirgends geprüft (Abmeldung ist ein eigener Ablauf).
- Rollen des Systemnutzers sind per API nicht änderbar; der Systemnutzer trägt die Superadmin-Rolle, eine alte Admin-Zuweisung wird beim Start entfernt.
- Beim Ändern von Rollenzuweisungen gilt die Teilmengenregel für Vergeben **und** Entziehen; das Feld `roles` im Nutzer-Update ist optional, `null` heißt „Rollen bleiben“.
- Einladungen ohne Rollen brauchen kein STAFF-Recht; Einladungen mit Rollen schon. Das frühere `admin`-Flag der Einladung gibt es nicht mehr; die Admin-Rolle wird wie jede Rolle vergeben (nur wer ihre Privilegien deckt).
- Rollen ohne Job (Altbestand) erscheinen als „Ohne Vorlage“.
- Normale Admin-Konten sind jetzt für `READ USER GLOBAL` sichtbar; verborgen bleiben nur Konten mit Superadmin-Rolle (Regel 3).
- Das Feld `roles` am Konto enthält jetzt auch die statischen Rollen (Jobs), nicht mehr nur die selbst angelegten.

## Rollback auf den Stand vor Schritt 1

Beim Start entzieht `initializeDatabase` dem Systemkonto die Admin-Rolle und gibt ihm die
Superadmin-Rolle; die Rechte kommen seitdem ausschließlich über `role_has_privilege`. Die
vorherige Version las die Privilegien noch über einen Platzhalter in der Sicht und legt die
Admin-Zuweisung beim Start **nicht** wieder an.

Wer also das alte Jar zurückspielt, hat ein `admin`-Konto ohne jedes Privileg. Nach dem Rollback
muss die Zuweisung von Hand zurück in die Datenbank:

```sql
insert into app_user_has_role (app_user, role)
values ('00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000000');
```

## Handtests Schritt 1

- H1 Als `admin` (Superadmin) Rollenseite öffnen: alle Jobs sichtbar, als „Vordefiniert“ markiert, nicht editierbar.
- H2 Kopie von „Zeitnahme“ anlegen, ein Recht dazu, eines weg: Chips „Zusätzlich“ und „Fehlt“ erscheinen. Speichern, neu öffnen: Chips bleiben.
- H3 Nutzer mit Job „Admin“ einladen, als dieser anmelden: Rollenseite zeigt Superadmin als nicht vergebbar; Nutzerliste zeigt den Systemnutzer nicht.
- H4 Als Admin versuchen, sich selbst eine Rolle zu geben: Fehlermeldung „Die eigenen Rollen kann niemand selbst ändern.“
- H5 Nutzer mit `UPDATE USER GLOBAL` (Kopie von Admin, nur USER-Rechte): Rollenseite nicht im Menü, `/role` liefert 403, Rollen im Nutzerdialog nur lesbar.
- H6 Backend neu starten mit einer Kopie von „Schiedsrichter“, der ein Job-Privileg fehlt: nach dem Start ist es wieder da.
- H7 Als Konto mit Job „Zeitnahme“ (ohne STAFF) eigenen Namen speichern: geht durch, Rolle bleibt.
- H8 Rollentabelle: Sortieren nach Name geht, Spalten Job/Ebene sind nicht sortierbar; Beschreibung der Jobs erscheint übersetzt.
