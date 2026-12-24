# AGENTS.md – Arbeitsanleitung für KI-Agenten und neue Entwickler

Diese Datei ist werkzeugneutral. `CLAUDE.md` importiert sie und ergänzt nur Claude-spezifisches.
Sie beschreibt, **wie** in diesem Repo gearbeitet wird. **Warum** etwas so ist, steht in den
Architecture Decision Records unter [`docs/adr/`](docs/adr/README.md).

- Für dieses Projekt keine ClickUp-Aufgaben anfragen oder anlegen (privates Projekt).
- Arbeitssprache ist Deutsch mit echten Umlauten (ä ö ü ß) – in Commits, Kommentaren, Docs, i18n-Texten.

## 1. Was das Projekt ist

Ready2Race ist eine Veranstaltungs-Software für Sportwettkämpfe (Schwerpunkt Regatten im
Coastal Rowing, aber sportartneutral gebaut): Vereine melden Athleten und Boote zu Wettkämpfen,
die Veranstaltung plant Runden und Läufe, führt sie mit eigener Zeitnahme oder angebundenem
Zeitnahmedienst durch, veröffentlicht Ergebnisse, erzeugt Rechnungen, Urkunden und Livestream-Grafiken
und steuert Helfer über eine QR-basierte App.

- Lizenz GPL-3.0-only, Urheber lambda9 GmbH. Öffentliche Seite: ready2race.info.
- **Eigenständiges Projekt:** Entstanden als Fork von github.com/lambda9-gmbh/ready2race, seit dem
  14.11.2026 vom Upstream entkoppelt; es gibt keinen Rückweg und keine Merge-Requests dorthin. Der Remote
  `origin` (Upstream) bleibt zum Nachlesen bestehen, wird aber **nie** beschrieben. Eigene Arbeit landet in
  `fork/main` (github.com/tnomas/ready2race). Archiv-Zweige (`archiv/…`, Tags) enthalten bewusst verworfene
  Arbeit und werden **nie** gemergt.
- **Ausrichter als Mandant (ADR-0113):** Alle Ausrichter leben in einer Datenbank. Veranstaltungen, Kataloge,
  Vorlagen, Standards, eigene Rollen und Rechnungen tragen die Spalte `organizer`; Konten, Vereine, Personen und
  Materialanbieter gehören der Plattform. Der Bestand ist der erste Ausrichter (`FIRST_ORGANIZER`).
- **Geltungsbereiche (ADR-0115):** Eine Rollenzuweisung gilt plattformweit, beim Ausrichter oder an einer
  Veranstaltung; jede Anfrage wird an einer Stelle in ihrem Kontext geprüft (Abschnitt 4, `docs/rechte.md`).
- **Auftritt je Ausrichter (ADR-0126):** Name, Kurzadresse (Einstiegsseite `/o/<kurzadresse>`), eigenes
  Erscheinungsbild, Absendername und Antwortadresse; jedes leere Feld heißt „wie die Installation“. Die Wurzel `/`
  bleibt die Startseite der Plattform.

## 2. Repo-Karte

| Pfad | Inhalt |
|---|---|
| `backend/` | Kotlin 2.1 / Ktor 3.1 REST-API, PostgreSQL 17, Flyway, jOOQ (Kotlin-Generator), KIO-Effektsystem (`tailwind-kio`) |
| `backend/src/main/kotlin/de/lambda9/ready2race/backend/app/<domäne>/` | 61 Domänen nach Entity-Control-Boundary (`entity/`, `control/`, `boundary/`); `material/` ist die Materialvermietung (Anbieter, Arten, Stücke, Angebote, Anfragen, Zuteilungen, Schäden; ADR-0109); `organizer/` trägt die eine Stelle für den Ausrichter einer Anfrage (ADR-0113) |
| `backend/src/main/resources/db/migration/` | Flyway-Migrationen `VyyyyMMddHHmm__beschreibung.sql` und `afterMigrate.sql` (alle Views) |
| `backend/src/main/resources/openapi/documentation.yaml` | **handgepflegte** OpenAPI-3.1-Spezifikation, Quelle des Frontend-Clients |
| `api/src/*.tsp` | TypeSpec-Beschreibung derselben API mit ausführlichen Verhaltenskommentaren; wird parallel gepflegt, aber nichts wird daraus generiert |
| `frontend/` | React 18, Vite 6, TypeScript strikt, MUI 6, TanStack Router (code-basiert), hey-api-Client, i18next (de/en/da), Vitest |
| `frontend/src/api/*.gen.ts` | generierter Client, eingecheckt, nie von Hand ändern |
| `frontend/src/theme/` | MUI-Theme `adminTheme` in zwei Dichten (ADR-0134) und Geltungsbereiche (`AdminThemeScope`, `WorkplaceThemeScope`, `TouchThemeScope`, `LegacyThemeScope`), Kontrasthilfen (`readableColor`) |
| `frontend/src/pages/material/`, `frontend/src/components/material/` | Materialvermietung: Anbieter-Dashboard (Anfragen, Zuteilung, Schäden, Einstellungen), Flotte, Verwaltung; Entscheidungslogik in `*Logic.ts`/`materialNumbers.ts`/`materialWorkplace.ts` mit Tests |
| `frontend/src/pages/event/eventApps.ts` | App-Verzeichnis der Veranstaltung (ADR-0112): Apps, Bereiche, Sichtbarkeit, Arbeitsplätze, Abschnitte der Einstellungsseite (`settingsNav`); die Materialvermietung liegt unter `/event/$eventId/material` |
| `frontend/src/pages/event/EventSettingsPage.tsx`, `frontend/src/components/event/settings/` | Einstellungsseite der Veranstaltung (ADR-0131): Abschnitte, Listen-Unterseiten, Katalog `settingsCatalog.ts` mit Suche, Feld `CommitTextField`, Schreibstelle `eventSettingsWrite.ts` |
| `frontend/src/components/workplace/` | Arbeitsplätze im eigenen Fenster (ADR-0132): Fensterlogik `workplaceWindow.ts`, gemeinsamer Kopf `WorkplaceBar` |
| `frontend/src/components/timing/leitstand/setup/`, `frontend/src/components/event/stream/director/setup/` | Einrichten im Arbeitsplatz (ADR-0118): Leitstand › Strecke, Abläufe, Profile, Grundlagen; Regie › Szene und Grafiken mit Platz-Raster über der Vorschau; Schreibstellen `stationWrite.ts`, `streamSetupWrite.ts` |
| `frontend/src/components/ui/` | gemeinsame Seitenbausteine (`PageHeader`, `EmptyState`, `ErrorState`, `LoadingState`, Link-Varianten), Import über `@components/ui` |
| `frontend/src/pwa/` | Helfer-App als PWA unter `/app/` (eigener Service Worker) |
| `frontend/src/learn/` | Hilfe-Zentrum unter `/help` und Schublade hinter dem Fragezeichen (ADR-0136): `help/catalog.ts` sprachneutral, Texte je Sprache unter `help/content/`, Bezeichnungen der Oberfläche als Marke `[[i18n.schlüssel]]`, Ziele von „Dorthin“ in `help/links.ts`, Seite → Eintrag in `help/context.ts`; dazu die Generalprobe des Zeitplans. Die Hilfe lädt und schreibt keine Daten. |
| `frontend/src/demo/` | Sprecher-Board-Demo und Livestream-Grafik-Galerie ohne Backend |
| `docs/adr/` | Architecture Decision Records (Index in `README.md`, Vorlage `template.md`) |
| `docs/superpowers/specs/`, `plans/` | Design-Specs, Testkataloge, Umsetzungspläne (Datumspräfix) |
| `docs/superpowers/seeds/`, `docs/seeds/` | SQL-Seeds für Teststände; Prod-Abzüge `seed-prod-*.sql` sind gitignored |
| `docker-compose.yml`, `backend/Dockerfile`, `frontend/Dockerfile`, `frontend/docker/nginx.conf.template` | Betrieb als Verbund aus Datenbank, Backend und Web mit einem Port nach außen (`docs/docker.md`, Konfiguration `.env.example` → `/.env`, gitignored); nginx fällt für jede Adresse der Oberfläche auf `index.html` zurück, eine neue Route braucht dort nichts |
| `CLAUDE_v01.md` | alte Upstream-Anleitung, in Teilen veraltet (JWT, kein Frontend-Testrunner, `build.sh`); nur historisch |
| `.claude/` | gitignored: Worktrees, Stack-Skripte, Prod-Abzugswerkzeuge, `launch.json` |

## 3. Schnellstart und Befehle

Voraussetzungen: Docker, JDK 17–21 (Build-Ziel ist Java 17), Node/npm.

```bash
# Java in der Shell bekannt machen (fehlt sonst, ./mvnw meldet "Unable to locate a Java Runtime")
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
export PATH="$JAVA_HOME/bin:$PATH"
```

### Backend

```bash
cd backend
docker compose up -d                 # db (7653, Entwicklungsdaten) und build-db (7652, nur Codegen)
cp template.env .env                 # einmalig, Werte eintragen
./mvnw clean package                 # Flyway auf build-db, jOOQ-Codegen, Kompilieren, Tests, Jar
java -jar target/ready2race-api-0.0.1-jar-with-dependencies.jar .env
```

- Der jOOQ-Codegen läuft in **jedem** Maven-Build (`generate-sources`) gegen `database.url`
  (Standard `jdbc:postgresql://localhost:7652/ready2race-build`). Ohne Schemaänderung spart
  `-DskipCodegen=true` Zeit.
- Eigene Build-DB per `-Ddatabase.url=jdbc:postgresql://localhost:7652/<eigene-db>` unterschieben,
  wenn mehrere Worktrees bauen (siehe Abschnitt 9).
- Tests: `./mvnw test` (Testcontainers startet ein eigenes Postgres, RAM-Daten ohne fsync). Migriert wird
  einmal in die Template-DB `r2r_template`, jeder Reset kopiert sie nach `r2r_work`; die volle Suite
  (rund 2200 Tests) braucht mit `clean package` etwa sieben Minuten. SQL-Log nur mit `R2R_TEST_LOG_SQL=true`. Nach
  Schemaänderungen **immer** `./mvnw clean test`. `flyway:clean` braucht `-Dflyway.cleanDisabled=false`.
- Nur kompilieren: `./mvnw compile` (mit Build-DB) oder `./mvnw compile -DskipCodegen=true`.
- `*HttpIT`-Klassen laufen nicht in `./mvnw test` (Surefire nimmt nur `*Test`); einzeln mit
  `./mvnw test -Dtest=<Klasse> -DfailIfNoSpecifiedTests=false`.
- Start liest die Env-Datei aus `args[0]` (Standard `.env`, Pfad **relativ zum Arbeitsverzeichnis**);
  echte Umgebungsvariablen schlagen die Datei (`HTTP_PORT=8091 java -jar … .env`). Eine Raute im
  Wert schneidet die Zeile ab. Der Start sät den Admin aus `ADMIN_EMAIL`/`ADMIN_PASSWORD` bei **jedem**
  Start neu, deshalb nie mit fremder Env-Datei gegen die geteilte Entwicklungs-DB starten.
- Das Jar nie neu bauen, während der Prozess läuft (lazy geladene Klassen fehlen dann); lieber ein
  zweites Backend auf anderem Port starten.
- Swagger-UI: `http://localhost:8080/api/documentation`. Dev-Mailansicht: `/api/dev/emails` (nur in `MODE=DEV`).
- Optionale Betriebsschlüssel (Vorgaben und Wirkung in `backend/template.env`, geprüft in `Config.kt`):
  `FRONTEND_ORIGINS`, `APP_TIMEZONE`, `SECURITY_ARGON2_MEMORY_KIB`, `DATABASE_POOL_SIZE`,
  `DATABASE_STATEMENT_TIMEOUT_MS`, `TRUSTED_PROXY_HOPS` (hinter nginx `1`). `GET /api/health` (204, ohne
  Anmeldung) ist der Healthcheck; er steht bewusst nicht in `documentation.yaml`.

### Frontend

```bash
cd frontend
npm install
cp template.env .env                 # VITE_API_BASE_URL usw.
npm run dev                          # Vite auf 5123
npm run generate                     # Client aus ../backend/.../documentation.yaml neu erzeugen
npm run build                        # tsc -b && vite build
npm run lint                         # eslint
npm test                             # vitest run (src/**/*.test.ts)
npm run build:demo                   # Sprecher-Board als eine HTML-Datei (dist-demo/)
```

Beleg, dass der Client aktuell ist: `npm run generate` hinterlässt **keinen** Diff. Vitest sieht
keine Typfehler, `tsc -b` schon: vor „fertig" beides laufen lassen. Nach einem Branchwechsel mit neuen
Dev-Abhängigkeiten `npm install`. Die PWA ist nur gegen einen gebauten Stand prüfbar; „Manifest:
Syntax error" und ein 404 auf `/static/theme.json` im Dev-Server sind Artefakte, keine Fehler.

### API-Ordner

`api/` hat keine Scripts. `npx tsp compile .` würde nach `api/tsp-output/` schreiben (gitignored);
die `.tsp`-Dateien sind Dokumentation und Zweitbeschreibung, nicht die Quelle von `documentation.yaml`.

## 4. Backend-Architektur

- **ECB je Domäne:** `entity/` (DTOs, Requests mit `Validatable` und `example`, `XyzError`, Sort-Enums),
  `control/` (`XyzRepo` mit allen `Jooq.query { … }`, `Conversions.kt`), `boundary/` (Routen-Datei
  `xyz.kt` mit `fun Route.xyz()`, `XyzService`, ggf. `XyzLogic`).
- **KIO:** `App<E, A> = KIO<JEnv, E, A>`. Services sind `object`s, Funktionen liefern
  `App<XyzError, ApiResponse>` und laufen in `KIO.comprehension { … }`. Innerhalb der Comprehension
  wird jedes KIO mit `!` ausgeführt. **`KIO.fail(...)` ohne `!` ist ein No-Op** – der Fehler geht verloren.
  Repos werfen nicht, Services entscheiden (`.orDie()`, `onNullFail`, `onTrueFail`).
- **Blockierende Arbeit** (JDBC, Dateien) läuft auf `Dispatchers.IO`, nie auf dem Netty-Event-Loop:
  `respondComprehension` tut das schon; neue eigene Coroutinen ebenso.
- **Rückruf-Adressen:** Jede Route, die eine `callbackUrl` annimmt, ruft `checkCallbackUrl`
  (`calls/requests/CallbackUrls.kt`, Allowlist `FRONTEND_ORIGINS` bzw. Host der Anfrage; ADR-0106).
- **Zeit:** Die App rechnet in `AppZone` (Vorgabe `Europe/Berlin`, per `APP_TIMEZONE`), nicht in der Zone
  des Hosts; neue Zeitrechnung nutzt `AppZone.zone`, nicht `ZoneId.systemDefault()`.
- **Transaktionen und Nachwirkungen:** `.transact()` aus `tailwind-kio-jooq`; Broadcasts und andere
  Effekte nach dem Commit über `calls/responses/AfterCommit.kt`.
- **Routen:** `call.respondComprehension { val user = !authenticate(Privilege.X); val body = !receiveKIO(Req.example); Service.f(body, user.id!!) }`.
  Hilfen in `calls/requests/Extensions.kt`: `authenticate`, `optionalAuthenticate`, `authenticateAny`, `authenticateAll` (mehrere Privilegien zugleich),
  `authenticateIn` (Kontext aus dem Rumpf), `requireInContext` (Objekte im Rumpf gehören zum Kontext), `requestContext()`,
  `pathParam`, `queryParam`, `pagination<S>()`, `checkCaptcha()`.
- **Zentrale Prüfung im Kontext (ADR-0115):** Jedes `authenticate…` löst den Kontext der Anfrage einmal auf
  (`app/auth/boundary/RequestContextResolver.kt`): Veranstaltung bzw. Ausrichter der Objekte in Pfad/Query (Registry
  `ContextParams`, Parametername → Objekt → Veranstaltung/Ausrichter), sonst Kopfzeile `X-Organizer`, sonst der eine
  Ausrichter aus den Zuweisungen des Kontos, sonst der einzige der Installation (ADR-0123); bleibt er unbestimmt und
  trägt nur ein volles Recht des Ausrichters/der Veranstaltung die Anfrage, antwortet sie 400 `ORGANIZER_REQUIRED`
  (Plattform-Routen und OWN laufen weiter; eine Route mit Plattform-Recht, deren Daten dem Ausrichter gehören, ruft nach
  der Prüfung `requireOrganizer()`, sonst stirbt `ofRequest()` mit 500). Objekte, die nicht zusammengehören, ergeben 404. Die Route bekommt den Nutzer **auf den Kontext verengt** (`Access.narrow`): `privileges` enthält nur, was dort
  gilt, `GLOBAL` heißt „voll im geprüften Kontext“. Eine neue Route mit neuem Pfadparameter trägt ihn in
  `ContextParams` ein (sonst rot im `RouteSeparationTest`). **Objekt-Kennungen im Rumpf** (Wettkampf, Tag, Katalog,
  Station …) prüft die Route selbst mit `requireInContext` (Pfad trägt den Kontext) bzw. `authenticateIn` (Kontext
  nur im Rumpf, z. B. `eventId`); der Abnahmetest sendet nur `{}` und sieht solche Lücken nicht – je Route mit
  Rumpf-Kennung einen Fall im Rumpf-Block des Tests ergänzen. OWN-Vergleiche (Verein, Anbieter, Konto) laufen über
  `app/auth/boundary/OwnAccess.kt`; der Vereinsfilter von Listen nur über `ClubFilter` (`auth/control`, OWN ohne Verein
  sieht nichts).
- **Antworten:** `ApiResponse.NoData | Dto<T> | ETagged<T> | ListDto<T> | Page<T,S> | File | Created`.
  `ETagged` für sekündlich gepollte Endpunkte (304 via `If-None-Match`). Listen **immer** paginieren.
- **Fehler:** je Domäne `sealed interface XyzError : ServiceError` mit `respond(): ApiError`;
  Fehlercodes in `ErrorCode` (Backend) und `api/src/common.tsp` spiegeln. Fremde Domänenfehler nicht
  wiederverwenden, sondern übersetzen. Unerwartetes wird `respondDefect` (500).
- **Auth:** DB-gestützte Session-Tokens (6 h gleitend), Header `X-Api-Session` mit JSON `{"token": "…"}`.
  Kein JWT. Zusätzlich Geräte-Tokens für Zeitnahme-Posten, Boards und Stream-Szenen
  (`X-Timing-Device-Token`); schreibend nur am eigenen Posten (Marken, Scharfschaltung, Startsequenz des eigenen
  START-Postens, ADR-0121).
- **Geltungsbereiche:** Zuweisung `app_user_has_role(id, app_user, role, organizer?, event?)`; der Kontext deckelt die
  Rollen-Privilegien (EVENT/ORGANIZER/GLOBAL, `AccessScope`). Plattform-Ressourcen (SYSTEM, ADMINISTRATION, WEB_DAV,
  MATERIAL, USER, CLUB) wirken nur aus Zuweisungen ohne Kontext, außer Lesen von USER/CLUB. Team-Routen
  `/event/{eventId}/staff`, `/organizer/{organizerId}/staff`; STAFF und Teilmengenregel gelten im Bereich, in dem man
  sie hält (`RoleService.checkAssignableIn`). Die Sitzung bringt die Zuweisungen mit (`grants` an
  `app_user_with_privileges`); `GET /login` liefert `privileges` (Vereinigung) und `grants`.
- **Nur beim Ausrichter (ADR-0117):** CREATE/DELETE EVENT und jedes Schreiben auf TEMPLATE und ROLE wirken nie aus
  einer Zuweisung an einer Veranstaltung (`isOrganizerOnly` in `AccessScope.kt`, geprüft in `Access.applies`), auch
  nicht mit `?event=` in der Query. Bei einer Vergabe an einer Veranstaltung zählen diese Privilegien nicht zur
  Teilmengenregel (`checkRules(atEvent)`). Ein Objekt eines Ausrichters, das eigentlich einer Veranstaltung gehört
  (etwa die Rechnung einer Meldung), löst `ContextParams` auf die Veranstaltung auf, sonst öffnet `?event=<eigene>`
  es für Konten nur an einer Veranstaltung.
- **Rechte je App (ADR-0117):** Routen prüfen das Recht ihres Bereichs, nicht UPDATE EVENT: COMPETITION (Planung),
  REGISTRATION, EXECUTION (Renntag), RESULT, INVOICE (Kasse), LIVE_DASHBOARD, TIMING, BOARD, STREAM, TASK (Helfer);
  Kataloge und Vorlagen des Ausrichters TEMPLATE (R/U). Lesen der Veranstaltung bleibt READ EVENT, Helfer bedienen
  über APP_*. UPDATE EVENT heißt nur noch „Veranstaltung einrichten“ (Dokumente, Anbieter einladen; Sperrklinke im
  `AppRightsMatrixTest`). **Kataloge im Veranstaltungskontext:** Ein Konto nur an einer Veranstaltung liest Kataloge
  mit `?event=<id>` (READ TEMPLATE oder das Recht seines Bereichs); Listen zeigen nur den Ausrichter der Anfrage.
  Jede Route mit einem App-Recht steht in `testing/RouteRights.kt` (vorher/nachher); der Matrixtest prüft je Job
  an einer Veranstaltung genau diese Tabelle, ein Vollständigkeitstest meldet neue Routen ohne Zeile. Routen, die den
  Rumpf vor der Prüfung lesen, sieht er nicht: von Hand mit `bodyFirst = true` eintragen.
- **Abschnitte der Veranstaltung (ADR-0119):** Einstellungen der Veranstaltung schreiben `PUT /event/{id}/setup`
  (UPDATE EVENT) bzw. `…/settings/{planning,registration,raceDay,results,cash,displays}` mit dem Recht ihres Bereichs
  (`EventSettingsService`): Teil-Update, fehlend/`null` = unverändert, Leeren nur über `clear`, beides zugleich 422,
  fremde Felder 400. Ein neues Feld der Veranstaltung gehört in genau einen Abschnitt. `invoicePrefix` und der
  Rechnungsstand stehen nur mit READ/UPDATE INVOICE in `GET /event…`. Die Fixierung folgt der
  Meldungsnummern-Regel aus dem Abschnitt Meldungen und schreibt sie nicht (kein Parameter, ADR-0119).
- **Vorgaben des Ausrichters** (Bankverbindung, Kontakt ohne Veranstaltung) liest, löscht und erbt jede Stelle nur für
  den eigenen Ausrichter (`getDefault(organizer)`); `GET /assignedBankAccount|assignedContact?event=` liefert die
  geerbte Vorgabe als `inherited`.
- **Privilegien:** `app/auth/entity/Privilege.kt` (`Action × Resource × Scope OWN/GLOBAL`). Ein neues
  Privileg braucht den Enum-Wert in `documentation.yaml` und `api/src/auth.tsp`, die Konstante in
  `frontend/src/authorization/privileges.ts`, i18n `privilege.resource.*` und, wenn es eine neue Ressource ist, ihre
  Ebene in `Resource.level`. Gesät wird es beim Start (`initializeDatabase`); die Admin-Rolle bekommt es dort
  automatisch, Jobs über `Job.kt`. Kopien eines Jobs trägt der Start nur nach, was neu im Job ist (Grundlinie
  `role_job_baseline`, ADR-0119); eine Kopie ohne Grundlinie (Import) bekommt nichts, nur die Grundlinie.
  **Bestandsrollen** (eigene Rollen) bekommen es nur per Migration: Privileg-Zeile
  selbst anlegen (`on conflict (action, resource, scope) do nothing`), dann `role_has_privilege` – Muster
  `V202611202100`. Was die Migration statischen Rollen gibt, muss auch in `Job.kt` stehen, sonst nimmt
  `JobSeeder.syncExact` es beim nächsten Start wieder (Kopien eines Jobs bekommen fehlende Job-Privilegien bei jedem
  Start nachgetragen).
- **Ausrichter einer Anfrage:** genau eine Stelle, `OrganizerContext.ofRequest()` (`app/organizer/boundary/`).
  Wer einen Katalogeintrag, eine Vorlage, einen Standard (Bankkonto/Kontakt ohne Veranstaltung, Vorlagen-Zuordnung,
  Mailvorlage), eine eigene Rolle oder eine Veranstaltung anlegt, setzt `organizer` von dort; was an einer
  Veranstaltung hängt (Rechnung, Rechnungszähler), nimmt den Ausrichter der Veranstaltung. **Lesen filtert** (ADR-0123):
  jede Liste und Zuordnung des Ausrichters über `OrganizerContext.ofRequest()`, an einer Veranstaltung über deren
  Ausrichter; eine neue GET-Liste ohne Pfadparameter braucht eine Zeile im `OrganizerListSeparationTest`. Konten
  gehören der Plattform: Betreiber sehen alle, ein Ausrichter alle, die nicht nur an andere Ausrichter gebunden sind (Liste
  und Einzelabruf `GET /user/{id}`, Zuweisungen und Rollen anderer Ausrichter ausgeblendet; `userId` ist ein
  Plattform-Parameter, die Kontextprüfung sieht solche Einzelabrufe nicht);
  öffentliche Listen zeigen alle Ausrichter (`X-Organizer` grenzt ein). Die Pflichtspalten haben keinen Default mehr
  (V202611281000); jeder Schreibweg setzt `organizer` ausdrücklich, sonst scheitert er laut (`not null`). Der WebDAV-Import
  übernimmt keine Ausrichter-Kennung aus dem Export, sondern setzt den Zielausrichter (`webDAV/entity/ImportOrganizer.kt`).
  Seit B2 kommt der Ausrichter aus dem geprüften Kontext (`Env.request`, je Anfrage eine Kopie der Umgebung);
  Hintergrundjobs bringen ihn mit (`RequestScope.forOrganizer`, WebDAV-Import: `webdav_import_process.organizer`).
- **Personen und Konten (ADR-0129):** Eine Person (`participant`) verbindet sich nur freiwillig mit einem Konto
  (`participant_account_link`, Domäne `participantLink`): Der Stammverein lädt ein (UPDATE CLUB, OWN), nur das
  angemeldete Konto bestätigt; eine Person höchstens ein Konto, ein Konto höchstens eine Person je Verein
  (Teil-Unique-Indizes, Wettlauf 409). Wirkung nur „Mein Event“ ohne Code (`MyEventService.getMyEventLinked`). Der
  Verein sieht nur den Zustand; der Einladungsweg fragt nie nach Konten. Wie weit ein Konto in den Personenbestand
  eines Vereins sieht, entscheidet `OwnAccess.seesWholeClub` (sonst `PersonReach.RegisteredAt`: nur Personen mit
  Meldung zu Veranstaltungen des Ausrichters der Anfrage); neue Personen-Routen unter `/club/{clubId}` nutzen das.
- **Duplizieren und Testveranstaltung (ADR-0135, ADR-0141):** `POST /event/{id}/duplicate` kopiert den Aufbau einer Veranstaltung
  serverseitig; was kopiert wird, steht nur in `EventCopyRepo` (eine neue Tabelle des Aufbaus dort eintragen, hängt sie
  ohne Kaskade an der Veranstaltung, auch in `EventPurgeRepo`). Stammdaten und Einstellungen reisen immer mit, alles
  Weitere in Teilen (`EventCopyPart`, Anfragefeld `parts`; ohne Angabe wie früher, Dokumente und Team nur auf Wunsch);
  `dates: NONE` kopiert ohne Termine. Abhängigkeiten prüft nur `EventCopyLogic.check` (422), gespiegelt in
  `components/event/duplicateEventLogic.ts`. Kein Verweis der Kopie zeigt in die Quelle: Was zwei Teile verbindet, reist
  nur mit beiden, und eine JSON-Spalte, die auf einen abwählbaren Teil zeigt, meldet dessen Kennungen in `dropped`.
  Das Team reist nur mit UPDATE STAFF an der Quelle und den Regeln der Vergabe (`RoleService.checkAssignableIn`). `event.test` steht nach dem Anlegen fest: nie
  veröffentlicht (Bedingung an der Tabelle, 409 `EVENT_IS_TEST`), kein Rechnungslauf, mit allen Daten löschbar; eine
  echte Veranstaltung mit Meldungen löscht niemand (409 `EVENT_HAS_REGISTRATIONS`). **Mails einer Veranstaltung** reiht
  nur `EmailService.enqueueForEvent` ein (dort bleibt die Mail einer Testveranstaltung liegen); `EmailService.enqueue`
  unmittelbar rufen nur Konto-Mails (`EventMailGateTest`). `INSTANCE_LABEL` kennzeichnet ein Testsystem
  (`GET /instance`, Band `InstanceBand`).
- **Melden (ADR-0139):** Wer für wen meldet, entscheidet `RegisterForClubLogic.actingClub`: Vereine für sich (CREATE
  REGISTRATION, OWN), das Regattabüro mit `?clubId=` für jeden Verein (UPDATE REGISTRATION im Kontext der Veranstaltung).
  Ob gemeldet werden kann, sagt `EventService.getOpenForRegistrationType`; nur die beiden Wege des Meldeassistenten
  setzen `rehearsal` (Büro in einer Testveranstaltung), jeder andere Aufrufer bleibt bei „unveröffentlicht =
  geschlossen“. Kopierte Meldungen kommen ohne Meldungsnummer an; fixiert wird in der Kopie.
- **Hintergrundjobs:** DB-Tabellen als Warteschlangen, Scheduler in `Application.kt`
  (E-Mail, Rechnungen, Urkunden, WebDAV, Startsequenzen, RaceClocker-Poll, Aufräumen).
- **Auftritt und Absender (ADR-0126, ADR-0128):** `app/organizer/boundary/organizer.kt` (READ/UPDATE TEMPLATE beim
  Ausrichter; Einstiegsseite, Logo, Schrift und `GET /event/{id}/theme` öffentlich). Den Absender einer Mail bestimmt
  nur `EmailService.senderOf` beim Einreihen (`MailSender`: Vorgabe Ausrichter des Kontexts, in Jobs ohne Kontext
  `MailSender.Organizer(event.organizer)`); die technische Absenderadresse bleibt die des SMTP-Kontos. Konto-Mails
  (Registrierung, Passwort, Vereinsfreigabe) holen Vorlage und Absender zusammen über `EmailService.accountMail`:
  der Ausrichter der Anfrage (Kontext, sonst der einzige; bei einer Registrierung mit Wettkämpfen der Ausrichter
  ihrer Veranstaltung, nie ein vom Anfragenden frei gewählter), ohne ihn beide der Installation
  (`MailSender.Platform`, nur dieser Rückfall); Vorlage und Absender fallen nie auseinander. Mailvorlagen lesen und schreiben nur mit UPDATE
  TEMPLATE beim Ausrichter (READ TEMPLATE reicht nicht). Jeder WebDAV-Export-Auftrag gehört einem Ausrichter
  (`webdav_export_process.organizer` Pflicht, alte Aufträge dem ersten); die Statusliste zeigt nur die des Kontexts.
- **Plattform (ADR-0127):** `app/organizer/boundary/platform.kt` – Ausrichter anlegen (auch als Kopie der Vorlagen,
  `OrganizerTemplateCopy`) und pflegen, plattformweite Zuweisungen herabstufen; READ/UPDATE ADMINISTRATION. Betreiber =
  Konto außer dem Systemkonto mit plattformweiter Rolle mit vollem Plattform-Recht; jeder Schreibweg, der plattformweite
  Zuweisungen oder Rollenrechte ändert, ruft danach `PlatformOperators.requireRemaining` (409 `LAST_OPERATOR`, unter
  Transaktionssperre). Herabstufen weitet nie aus: zur Leitung des Ausrichters wird eine Rolle nur, wenn sie deren
  Rechte schon trägt, sonst 409 `DEMOTE_WOULD_WIDEN`.
  `GET /login` nennt die erreichbaren Ausrichter (`organizers`).
- **Websockets:** `/api/ws/event/{eventId}/{timing|info|board/{id}|stream/{id}}`; Änderungen werden
  über Change-Marker und Broadcaster (`eventInfo`, `timing`, `stream`) verteilt.
- **Konfiguration:** `backend/template.env` listet alle Schlüssel; `MODE=DEV` schaltet CORS ein,
  `MODE=PROD` schaltet Dev-Routen ab. `Config.kt` ist die Wahrheit über Pflichtfelder.
- **Wiederkehrende Muster, die leicht brechen:**
  - Zustände werden an genau einer Stelle abgeleitet: Laufzustand in `LiveDashboardLogic.deriveMatchState`,
    Ergebnisgruppierung in `RatingCategoryRanking.groupAndRank`, Aufstellung (Crew nach den Ummeldungen der
    Runde) in `CompetitionExecutionService.actualLineup` – flache Crew-Zeilen übersetzt `MatchLineup`, die
    Runden-Sicht wendet sie in `toCompetitionSetupRoundWithMatches` an –, Zeitnahmeprofil in `TimingProfileResolveLogic`, Sequenzrechnung
    in `TimingSequenceService.activeTiming`, wirksames Leihmaterial je Lauf-Team in der Sicht
    `effective_material_for_match_team` (Ausnahme je Lauf vor Grundzuteilung, kleinste Stücknummer, höchstens ein
    Stück; ADR-0111). Aufrufen und Aufruf zurücknehmen eines Laufs nur über `useMatchCall`
    (`frontend/src/components/event/match/`); ob beides angeboten wird, sagt `callActionsOffered` (nicht in
    Klärung). Neue Oberflächen rufen diese Stellen, sie bauen keine Kopie.
  - Ob eine Abmeldung eine Runde trifft, sagt `CompetitionDeregistrationRepo.appliesToRound` (die Views in
    `afterMigrate.sql` schreiben dieselbe Bedingung aus): mit Runde gilt sie dort, **ohne Runde** (vor der
    Rundenanlage) für den ganzen Wettkampf. Die Rundenanlage setzt ein so abgemeldetes Boot als `out` in seinen
    Setzplatz (Freilos-Ursache); eine `out`-Zeile ist nirgends Starter (Live-Sicht, Posten, Sequenz, Zählung).
  - Der meldende Verein wird nicht angezeigt: `participant_for_event.club_name` und `substitution_view.club_name`
    sind der Verein der Person (`club_id` bleibt der meldende Verein für Rechte und Mails); angezeigt wird die
    Vereinskette der Crew (`ClubComposition`, in der Durchführung `actualClubName`, an den Posten
    `TimingTeamDto.clubName`).
  - Die Lauf-Kennung ist die Kennung des Setup-Laufs (`competition_match.competition_setup_match` ist
    Primärschlüssel); Läufe nie über Namen zuordnen.
  - Ein neuer Enum-Wert fällt still in jeden `else`-Zweig; vor dem Einführen alle `when`/`switch` auflisten.
  - Schreibt eine Mutation Daten, die öffentliche Anzeigen speisen, bumpt sie `EventChangeMarker`
    (jede Sequenz-Mutation, Ergebnisse, Aktivierung, Slot-Änderungen, jede Material-Mutation, die eine
    Anzeige ändert: Zuteilung, Entscheidung, Stück/Anbieter/Art/Angebot, Fixierung); reine Konfiguration,
    Dry-Runs und die Schadensakte (keine Anzeige liest sie) nicht.
  - Das erneute Speichern der Meldung (`upsertRegistrationForEvent`) löscht und legt neu an; bestehende Meldungen behalten
    Meldungsnummer, Namen und Anlagedaten über `ResaveCarryOver` (ADR-0109). Neue Spalten an `competition_registration`, die nicht aus
    dem Formular kommen, gehören in den Schnappschuss.
  - Verschwindet eine Meldung, gibt sie ihre Materialanfragen vorher ausdrücklich frei
    (`MaterialService.releaseRequestsOfRemovedRegistrations`: Sperre bei geschlossener Vergabe, Rückzugs-Mail,
    Marker); der Waisen-Trigger auf `material_request` ist nur das Sicherheitsnetz (ADR-0109). Neue Löschwege
    für Meldungen rufen die Freigabe.
  - Abmeldung: Ob sie eine Lauf-Zeile trifft, sagt `CompetitionDeregistrationRepo.appliesToRow` (in ihrer Runde, ohne
    Runde, oder `out`-Platzhalter einer abgemeldeten Meldung; die View `competition_match_team_with_registration`
    gleichlautend). Gelistet wird ein Lauf-Team über `listedInMatch` (fahrend oder abgemeldet): Ein abgemeldetes Boot
    steht in jeder Liste mit, ohne Platz, am Ende, den Grund nur in Verwaltungssichten; Starter (Posten, Sequenz,
    Dashboard) bleiben nur fahrende Zeilen. Abgemeldet wird erst, wenn die Meldung nicht mehr änderbar ist
    (`CompetitionDeregistrationLogic.stillChangeable`), sonst gelöscht; Gebühren bleiben.
  - Gleichstand und Platzzählung (ADR-0140): Ob die Plätze eines Laufs vollständig sind und ob ein geteilter Platz die
    nächste Runde trifft, sagt nur `RoundPlacesLogic` (Grund `TIED_PLACES`, 409 `EXECUTION_TIED_PLACES`); die App
    entscheidet einen Gleichstand nie selbst. Plätze zählt nur `RatingCategoryRanking.groupAndRank`: Ein Boot ohne
    Wertung (`TeamPlacement.unranked`) hat keinen Platz und zählt für die anderen nicht mit; wer Plätze anzeigt oder
    druckt, nimmt `computeCompetitionPlaces` und rechnet nicht selbst.
  - Ergebnis-Freigabe (ADR-0122): „öffentlich freigegeben“ nur über `ResultRelease` (SQL in `getMatchResults`, View
    `competition_having_results`). Neue Schreibwege eines Ergebnisses rufen `CompetitionMatchRepo.revokeResultRelease`,
    im Takt laufende (RaceClocker-Abruf) nur bei echter Änderung. Öffentliche Sichten wählen `ResultReleaseView`:
    Boards und Stream `RELEASED_ONLY`, öffentliche Liste und Mein Event `WITH_PENDING` („Ergebnis folgt“), Sprecher
    `ALL` nur mit READ RESULT GLOBAL; Platzierungen und Ergebnis-PDF über
    `ResultRelease.competitionHasUnreleasedResults`. Was beim Einschalten des Schalters schon beendet ist, gilt als
    freigegeben. Die Freigabe stempelt `updated_at` des Laufs (daran hängen „das jüngste Ergebnis“ und das Fenster
    der Stream-Grafik); die Sicht `ALL` trägt `awaitingRelease`, der Sprecher kennzeichnet damit (ADR-0130).
  - Optionale Request-Felder mit Bedeutung: `null` heißt „unverändert", sonst setzt jedes PUT still zurück.
  - Schreiben zwei Oberflächen dieselbe Spalte, darf keine davon sie „aufräumen".
  - Externe Feeds werden ohne Redirect-Folge geholt (SSRF-Schutz).
  - Wer `competition_match_team.start_number` eines **bestehenden** Laufs neu schreibt, prüft den Stempel
    `competition_match.team_numbers_as_start_numbers` (`CompetitionMatchRepo.teamNumbersAsStartNumbers`), nicht
    den Schalter der Veranstaltung: mit Stempel ist die Startnummer die Bootsnummer, kein Bahnplatz, und Positionen
    1..n dürfen sie nicht überschreiben. `event.team_numbers_as_start_numbers` gilt nur beim Anlegen neuer Runden
    (`StartNumberAssignment`); Meldungen in Läufen behalten beim Fixieren ihre Meldungsnummer (ADR-0111).
  - Ergebnis von Hand speichern: `updateMatchResult` sperrt zuerst die Zeile des Laufs (`CompetitionMatchRepo.lock`),
    liest dann und vergleicht `basedOnVersion` mit `MatchResultVersion.of(...)` (abgeleitet aus Platz, Zeit,
    Ausscheidung, Strafe je Boot; abweichend 409 `EXECUTION_MATCH_RESULT_CHANGED`). Ein neues Ergebnisfeld gehört in
    diese Ableitung; die Sperre steht vor dem Lesen, sonst überschreibt das zweite von zwei gleichzeitigen Fenstern doch.
  - Ohne Wertung (DNF/DSQ/DNS, `failed`) steht ein Boot wie ein abgemeldetes ohne Platzzahl am Ende
    (`TeamPlacement.unranked`/`unrankedLabel`); der rechnerische Platz bleibt intern.
  - Rang folgt der Messung, nicht der Anzeige: Fallen Boote eines Laufs auf der eingestellten Genauigkeit zusammen,
    obwohl sie verschieden gemessen sind, bekommt genau diese Gruppe eine feinere Stufe
    (`TimingPrecisionLogic.refineCloseFinishes`); nur dieselbe Messung ist ein Gleichstand.
  - Start nachtragen: `POST …/timing/matches/{id}/manualStart` (UPDATE TIMING, nur Sitzung) legt gewöhnliche
    Startmarken mit Herkunft `MANUAL` an und protokolliert in `timing_manual_start`; ein gemessener Start wird nie
    überschrieben. `timing_time_mark.source` kennt damit drei Werte (`APP_USER`, `HARDWARE`, `MANUAL`).
  - Beenden zurücknehmen hat eine Stelle und eine Sperre: `CompetitionExecutionService.reopenMatch` (nur in der
    jüngsten Runde, nimmt die Freigabe mit zurück); das Dashboard ruft sie über
    `DELETE …/liveDashboard/match/{id}/finish` mit dem Recht des Beendens (ADR-0138).
  - Freigabe über die ganze Veranstaltung: `GET/PUT /event/{id}/resultRelease` (`ResultReleaseService.pending`/
    `releaseAll`); beide lesen dieselbe Bedingung wie `ResultRelease.releaseFinishedOfEvent`.
  - `page { }` im PDF-Baukasten ist keine harte Seitengrenze; wer „eine Seite je X" zusagt, misst die Seitenzahl.

## 5. Frontend-Architektur

- **Routing:** `src/routes.tsx`, code-basiert mit `createRoute` (keine Dateirouten). Guards prüfen
  Privilegien aus `authorization/privileges.ts`.
- **Rechte der Oberfläche aus den Zuweisungen (ADR-0124):** `useUser()` und der Router-Kontext liefern den Nutzer
  **verengt auf den Ort** – unter `/event/$eventId` auf die Veranstaltung (`eventRoute.beforeLoad`, `EventUserScope` im
  `RootLayout`), sonst auf den Ausrichter der Verwaltung bzw. die Plattform (`mainLayoutRoute.beforeLoad`). Die Regeln
  stehen an einer Stelle, `authorization/access.ts` (Spiegel von `Access.applies`, Tests mit den Fällen aus
  `AccessTest.kt`); ändert sich `AccessScope.kt`/`Access.kt`, ändert sich `access.ts` mit. Prüfstellen brauchen keinen
  eigenen Kontext; eine Seite außerhalb des Rahmens, die Rechte einer Veranstaltung prüft, ruft `scopeUserAtEvent`
  mit der geladenen Veranstaltung: Ihr Ausrichter gehört zur Verengung, sonst sieht die Leitung eines anderen
  Ausrichters dort die volle Oberfläche (der Server weist sie ab).
  Ohne `grants` gilt die Vereinigung; die Helfer-App prüft sie weiter. Abrufe ohne Objekt, die eine Fläche an einer
  Veranstaltung braucht (Konten und Rollen im Team), senden `?event=<id>` – sonst prüft der Server beim Ausrichter, und
  ein Konto nur an der Veranstaltung bekommt 403; `GET /role?event=` rechnet `assignable` wie die Vergabe dort.
- **Kontexte statt Redux:** `contexts/user` (Session-Token in `localStorage` unter `session.admin`
  bzw. `session.app`), `contexts/theme` (Theme vom Server), `contexts/confirmation`, `contexts/app`.
- **Komponenten** nach Domäne unter `components/`, Seiten unter `pages/`, generische Bausteine
  `EntityTable`, `EntityDialog`, `BaseDialog`, `EntityCardList`. Formulare mit `react-hook-form-mui`.
- **i18n ist erzwungen:** `strictKeyChecks` macht fehlende Schlüssel zu TypeScript-Fehlern. Jeder
  neue Text kommt in `de`, `en` **und** `da`; Dänisch wurde nie mit Sprachkenntnis gegengelesen.
  Plätze werden als Ordnungszahlen angezeigt („1.", „1st"), damit sie nicht wie Startnummern lesen.
- **Sitzungen:** Token in `localStorage['session.admin']` bzw. `['session.app']` als
  `{"token":…,"lastUsedAt":…}`; der Header `X-Api-Session` trägt JSON `{"token":"…"}`, nicht den nackten
  Token. Geräte-Token für Posten, Boards und Stream-Szenen reisen in `X-Timing-Device-Token`.
- **Anzeigen aktualisieren sich** über den öffentlichen Kanal `/api/ws/event/{id}/info` plus
  gestrecktes Polling als Sicherheitsnetz (`utils/eventChange`, `utils/polling.ts`); kein `setInterval`,
  Timer starten erst nach der Antwort. Die Verwaltung unterstützt Hell, Dunkel und die Geräteeinstellung (ADR-0133). Öffentliche Anzeigen und Arbeitsplätze behalten ihr eigenes Theme.
- **Erscheinungsbild im Kontext (ADR-0126):** Das Mandanten-Theme ist das des Ausrichters, wenn die Adresse ihn
  bestimmt (Veranstaltung im Pfad, `/o/$slug`, in der Helfer-App die gewählte Veranstaltung), sonst das der
  Installation. Kontext bestimmt nur `themeScopeOf` (`contexts/theme/themeScopeLogic.ts`), angewendet wird nur im
  `ThemeProvider` (erst wenn geladen); Logo und Schrift über `useThemeConfig().logoUrl`, nie selbst aus `Config` bauen.
  Das Theme der Installation bearbeitet `ThemeConfigForm`, das eines Ausrichters derselbe Baustein `ThemeEditor` auf
  der Seite „Erscheinungsbild“ (`/organizer/appearance`); „Stammdaten & Absender“ liegt auf `/organizer`, die
  Mailvorlagen auf `/organizer/mails` (nur mit UPDATE TEMPLATE). Menüname und Überschrift sind gleich (ADR-0131).
  Die Stammdaten nimmt der Server als Ganzes: ein Feld schreibt nur über `writeOrganizerField`
  (`pages/organizer/organizerWrite.ts`: frisch lesen, Feld ersetzen, nacheinander).
- **Bereiche der Verwaltung (ADR-0127):** außerhalb einer Veranstaltung „Ausrichter“ (`/organizer`, `/organizer/members`,
  `/organizer/templates[/timing|/helpers]`, `/organizer/data`) und „Plattform“ nur für Betreiber (`/platform/organizers`,
  `/user`, `/club`, `/material/admin`, `/administration`); welcher Eintrag wo steht, sagt nur
  `components/sidebar/managementNavLogic.ts`. Der Ausrichter der Verwaltung ist `useUser().organizerId` (bei einem
  erreichbaren dieser, bei mehreren die Auswahl, sonst keiner); geschrieben wird die Auswahl nur über `selectOrganizer`
  (`organizer.selected`, Kopfzeile `X-Organizer` nur bei mehreren). Seiten mit Daten des Ausrichters stehen hinter
  `OrganizerGate` (Auswahl statt 400). Alte Adressen `/config` und `/role` leiten um.
- **Ebene an jeder Seite (ADR-0137):** Die drei Ebenen heißen überall „Plattform“, „Ausrichter“, „Veranstaltung“
  (nie „Installation“, „System“, „global“). Jede Seite der Verwaltung setzt am `PageHeader` `scope`
  (`platform` | `organizer` | `event` | `device`), optional `scopeDetail`; den Satz baut nur `scopeSentence`
  (`components/ui/scopeLogic.ts`), das Zeichen ist `LevelMark`. Wem die Daten eines Menüeintrags gehören, steht in
  `ENTRY_LEVEL` neben den Rechten (`managementNavLogic.ts`); Pflegestellen stehen zusätzlich in
  `pages/structure/structureLogic.ts` („Die drei Ebenen“, `/structure`, Links nur mit Recht). Rechnungen stehen im
  Bereich „Ausrichter“ (Adresse `/invoices`).
- **Bausteine:** Seitenköpfe, Leer-, Lade- und Fehlerzustände kommen aus `@components/ui`. `PageHeader` ist
  das **einzige `h1`** einer Seite (Breadcrumbs über `utils/navigation/breadcrumbs.ts`). Apps, ihre Bereiche,
  Sichtbarkeit, Arbeitsplätze und die Abschnitte der Einstellungsseite stehen nur in `pages/event/eventApps.ts`
  (ADR-0112); Kopfleiste (Veranstaltung ▾, App ▾, ⚙), Seitenleiste, Startseite, Schnellsprung, Einstellungsseite und
  Breadcrumbs (`useEventAreaCrumb`) rufen dessen Funktionen.
  Die zuletzt geöffnete Veranstaltung merkt `utils/navigation/lastEvent.ts`, geschrieben erst nach erfolgreichem Laden
  (EventSwitcher). Links auf App-Bereiche über `areaLink` mit `areaCarryFrom(search)`, damit `?provider=` mitreist.
  Reiter sind `?tab=` mit `validateSearch` und reiner Logik in `*Logic.ts`; ungültige Werte fallen auf die
  Startseite zurück (ADR-0103, ADR-0112). Bereiche im App-Verzeichnis: `visible` bedient, `read` lesend sichtbar,
  `writes` schreibend gehalten; Einstieg ist der erste schreibend gehaltene Bereich (ADR-0114).
  Spuren einer App in anderen Apps (Knöpfe, Spalten, Hinweise) fragen `useAppActive(id)` aus dem App-Verzeichnis
  (`pages/event/useAppActive.ts`; außerhalb einer Veranstaltung gilt jede App als aktiv). Auswahlen aus Katalogen des
  Ausrichters zeigen bei leerem Katalog `OrganizerCatalogNotice` (`@components/ui`), das den Weg zur Pflege nur mit
  dem Recht beim Ausrichter anbietet.
- **Apps je Veranstaltung (ADR-0125):** `event.apps` (Kennungen `EventAppKey` = `ACTIVATABLE_APPS`, Regattabüro und
  Verein immer). Ob eine App zu sehen ist, entscheidet nur `isAppActive` im App-Verzeichnis („aktiviert und
  sichtbar“); `EventUserScope` setzt `activeApps` am verengten Nutzer, fehlt das Feld, gilt jede App. Keine eigene
  Prüfung in Komponenten; Spuren einer App in anderen Apps fragen `isAppIdActive`. Tiefer Link in eine abgeschaltete
  App zeigt der Rahmen als `AppNotActivatedState` (`inactiveAppAt`). Gewählt wird beim Anlegen (Dialog, nichts
  vorgewählt außer Regattabüro) und unter Einstellungen › Apps (`EventAppsSection`, Feld `apps` im
  Abschnitt Einrichten); Abschalten von Zeitnahme, Anzeigen, Livestream fragt nach, wenn Geräte-Links daran hängen
  (`GET /event/{id}/appUsage`). Weiterleitungen nach `activeApps` erst, wenn die Apps geladen sind. Der Server weist nur ab, was ohne Konto wirkt
  (Geräte-Links von Posten/Boards/Szenen in `TimingDeviceTokenService.validate*`: nach voller Prüfung des Tokens 403
  `EVENT_APP_INACTIVE`, ein ungültiges Token weiter 401, ADR-0130; Leihmaterial im Meldeassistenten);
  eine neue App braucht Enum, YAML, tsp, `ACTIVATABLE_APPS` und `settings.setup.apps.<id>`.
- **Einstellungen (ADR-0131):** genau ein Ort je Einstellung, und alle Einstellungen einer Veranstaltung auf einer
  Seite: `/event/$eventId/settings/$section` (Listen unter `…/$section/$list`), Navigation in Gruppen aus dem
  App-Verzeichnis (`settingsNav`, `resolveSettingsSection`; Gruppe „Veranstaltung“ mit Stammdaten, Veröffentlichung,
  Apps, Anbieter, Team; je App ihre Abschnitte; „Arbeitsplätze“; „Dieses Gerät“). Das ⚙ der Kopfleiste ist ein Link in
  den Abschnitt des Bereichs, in dem man ist (`settingsLinkFor`), und verlässt die Hauptanwendung nie; `/setup`,
  `?settings=…` und `?tab=settings` leiten nur noch weiter. Jede Einstellung der Veranstaltung schreibt über
  `writeEventSettings` (`components/event/settings/eventSettingsWrite.ts`), nie direkt `updateEvent`: je Abschnitt ein
  `PUT` mit nur den geänderten Feldern und `clear`, ohne frisches Lesen; welches Feld in welchen Abschnitt gehört und
  welches Recht er verlangt, steht in `eventSettingsSections.ts`. **Ein Speicherverhalten:** alles sofort; Text-, Zahl-
  und Datumsfelder beim Verlassen oder mit Enter, Esc verwirft (`CommitTextField`) – kein „Übernehmen“, kein eigener
  Speichern-Knopf; ein abgelehnter Wert bleibt stehen, die Zeile nennt Grund und gespeicherten Wert. Zeilen aus
  `SettingRow` in `SettingGroup`/`SettingSection` (`@components/ui`): Bezeichnung und ein Satz, „Wirkt auf“ und „Mehr
  dazu“ im Info-Popover; Zusammengehöriges ist eine Zeile mit mehreren Feldern (Meldezeitraum, Zahlungsziele). Eine
  Liste ist eine Unterseite (`SETTINGS_LISTS`), im Abschnitt steht nur ihr Zustand in Worten. **Jede Einstellung steht
  einmal im Katalog** (`settingsCatalog.ts`: Abschnitt, Text-Schlüssel, Stichwörter); Zeilen holen Bezeichnung und Satz
  von dort (`useSettingText`), die Suche der Seite und der Schnellsprung durchsuchen ihn. Der Satz hat höchstens 90
  Zeichen, nennt weder „Server“ noch Feldnamen und duzt nicht (`i18n/settingsTexts.test.ts`); er muss stimmen (gegen
  den Code lesen), Längeres gehört in „Mehr dazu“. Ein Abschnitt, den jemand nur liest, lädt nichts, was dessen Recht
  nicht trägt (sonst 403 beim Öffnen). Neue Pflichtfelder im `CreateEventRequest` gehören in
  `components/event/eventCreateRequest.ts` (der generierte Typ nennt sie optional).
- **Einrichten im Arbeitsplatz (ADR-0118):** Zeitnahme und Livestream stellt man im Zustand „Einrichten“ ihres
  Arbeitsplatzes ein (`/timing/leitstand?setup=course|flows|profiles|basics`, `/streamPanel?setup=scene`), erreichbar
  über das Zahnrad im Kopf des Arbeitsplatzes und über „Zeitnahme einrichten“/„Livestream einrichten“ auf der
  Einstellungsseite. Welche Teile der Leitstand je Zeitnahme-System anbietet, sagt nur `setupPartsFor`
  (`leitstandSetup.ts`): Strecke und Abläufe gibt es nur mit der internen Zeitnahme, Uhr und Verbindungsanzeige ebenso. Jede Änderung gilt sofort und schreibt über eine Schreibstelle, die frisch liest, nur das Feld
  ersetzt und je Gegenstand nacheinander schreibt (`keyedQueue`): `writeTimingConfig` (einziger Aufrufer von
  `updateEventTimingConfig`), `writeStation`, `writeSceneGraphic`/`writeSceneSettings`. Bedienelemente sperren während
  des Speicherns nicht (ein gesperrtes Element verschluckt den zweiten Klick).
- **Arbeitsplätze (ADR-0132):** Leitstand, Regie, Sprecher und die Posten-Seite (`/event/$eventId/timing/stations`,
  für Konten mit APP_TIMING ohne UPDATE TIMING) öffnen aus jedem Weg im eigenen, benannten Fenster: Links über
  `areaLinkProps`/`useOpenWorkplace` (`components/workplace/workplaceWindow.ts`), nie `navigate` in einen Arbeitsplatz.
  Ein zweiter Klick lädt das offene Fenster nicht neu; Reiter im Arbeitsplatz schreiben die Adresse deshalb nicht. Alle
  tragen den Kopf `WorkplaceBar` (Zustand, Zahnrad, Vollbild, Schließen); das Zahnrad ist der einzige Weg zu den
  Einstellungen des Arbeitsplatzes, „Schließen“ entscheidet `closeDecision`. Die Zeitnahme hat keine Bereiche im
  Rahmen; Posten öffnen und teilen liegt im Leitstand unter „Geräte“ (`StationCaptureList`). Ein neuer Arbeitsplatz
  braucht `EventWorkplace`, `WORKPLACE_NAME_KEYS`, sein Ziel in `areaLink` und `WorkplaceBar`. Unter einem
  Arbeitsplatz rendert der Rahmen der Hauptanwendung nicht (`workplaceCoversFrame` in `layouts/frameLogic.ts`).
- **Renntag** ist der Zeitplan mit dem Band „Jetzt“ (`components/event/schedule/raceDayBandLogic.ts`); den Hinweis
  für alle schaltet man dort („Hinweis schalten“, `?tab=schedule&notice=true`).
- **Anfragen:** Absende-Handler laufen über `runRequest` (`utils/request.ts`), Netzfehler erkennt
  `isNetworkError` bzw. `isRequestNetworkError`, Downloads gehen über `utils/download.ts`
  (`runDownload`); die Sitzungsentscheidungen stehen in `contexts/user/sessionPolicy.ts` (ADR-0105).
  Katalog-Abrufe aus einer Veranstaltung über `catalogQuery(eventId)` (`?event=<id>`, ADR-0117), sonst 403 für Konten
  nur an ihr. Schreibknöpfe, `visible`/`writes` und Abschnitte prüfen das Recht der App, das auch der Server verlangt
  (ADR-0120), nicht UPDATE EVENT; UPDATE EVENT nur noch für Veranstaltung einrichten, Dokumente, Anbieter einladen.
  `EntityTable`: `parentResource` schreibt, `readResource` liest.
- **Eine Designsprache in zwei Dichten (ADR-0134):** `adminTheme(outer, dark, density)` ist das eine Theme.
  `AdminThemeScope` (Dichte `desk`) für Verwaltung und öffentliche Seiten; `WorkplaceThemeScope` (Dichte `touch`,
  immer hell) für Schiedsrichter-Dashboard und alles unter `/event/$eventId/timing` (`useContentTheme` im
  `RootLayout`; ein neuer Arbeitsplatz am Steg trägt seine Route dort ein); `TouchThemeScope` für die Helfer-App
  (`AppLayout`). Zugeschnitten bleiben nur Regie (`LegacyThemeScope`), Sprecher, Boards, Stream-Szenen und Demo.
  Eine neue Oberfläche wählt eine Dichte, kein eigenes Theme. Je Lauf eine Primäraktion, Seltenes im flachen ⋮-Menü.
- **Regeln, die kein Theme erzwingt:** kein Abschnitt wiederholt den Seitentitel (eine Tabelle als einziger Inhalt
  steht ohne `title`, ihr Name für Fehlertexte ist `listName`); Zwischenzeilen in Satzschreibung (`subtitle2`,
  `text.secondary`), keine Versalien; je Ansicht eine gefüllte Hauptaktion; ein Leerzustand nennt den nächsten
  Schritt (`EmptyState` mit Aktion, `EntityTable` bietet ihn mit Anlegen-Recht selbst an); Dauern über
  `utils/humanDuration.ts` bzw. das i18next-Format `{{minutes, humanDuration}}`, nie rohe Minuten; leere Zellen „–“.
- **Öffentlicher Rahmen:** Wer nicht angemeldet ist, sieht überall `PublicAppBar` (`components/appbar/`) und keine
  Seitenleiste; ob er gilt, sagt `showsPublicFrame` (`layouts/frameLogic.ts`). Die Startseite entscheidet über
  `pages/landingLogic.ts` (Abschnitte, die eine gefüllte Aktion, Titel).
- **Helfer-App:** Seiten bauen auf `AppPageHeader` (das eine `h1`), `AppEntryCard` (Auswahl-Zeile) und
  `AppSectionHeading` (`components/qrApp/`), nicht auf eigene Köpfe oder Knopfstapel.
- **Meldung aus Vereinssicht:** „Meine Meldung“ zeigt Vereinen die Zustandskarte `ClubRegistrationStatus` (Sätze und
  Aktionen aus `clubRegistrationStatusLogic.ts`), dem Regattabüro die Tabelle. Die Wettkampfliste des Assistenten
  sortiert und filtert nur die Anzeige (`competitionListLogic.ts`): Formularfelder hängen am ursprünglichen Index,
  ausgeblendete Wettkämpfe bleiben gemountet.
- **Seiten** werden lazy geladen (`lazyPage` in `routes.tsx`); neue Seiten ebenso. `npm run lint` steht
  bei 0 Fehlern und bleibt dort.
- **Typen:** kein `any`, keine `as any`-Casts; API-Typen aus `@api` (`types.gen.ts`), keine eigenen
  Nachbauten. Pfad-Aliase `@api/*`, `@components/*`, `@contexts/*`, `@utils/*`, `@routes` usw.
- **Stil:** Prettier (`tabWidth 4`, keine Semikolons, `singleQuote`, `printWidth 100`). Klickbare
  Elemente bekommen `cursor-pointer`.
- **Material zwischen Ausrichter und Anbieter (ADR-0142):** Wer die Veranstaltung einrichtet,
  lädt Anbieter ein, entscheidet Anfragen und teilt zu, liest Schäden (Anbieter über `useEventProvider`, bei mehreren die
  Auswahl; wer abgelehnt hat, zwingt nicht zur Wahl) und meldet Bedarf; der Anbieter beantwortet die Einladung, sagt
  Bedarf zu, lehnt ab und pflegt Angebote. Die Einladung trägt einen Zustand (`event_has_material_provider.status`:
  `INVITED`, `ACCEPTED`, `DECLINED`): OWN des Anbieters gilt bei `INVITED` und `ACCEPTED`
  (`RequestContextResolver.loadEvent`), jedes Schreiben des Anbieters an der Veranstaltung (Angebot, Zusage,
  Entscheidung, Zuteilung, Vergabe schließen) ruft `MaterialService.requireAccepted` (409
  `MATERIAL_INVITATION_NOT_ACCEPTED`); eine neue Schreibroute des Anbieters ruft es ebenso. Zustandssätze und
  Handgriffe stehen nur in `materialPartiesLogic.ts` (`offerSentence`, `offerActions`, `invitationSentence`,
  `invitationActions`, `invitationAllows`, `eventMaterialStatus`), die Antwort auf die Einladung ist überall der
  Baustein `MaterialInvitationAnswer`; Schreibwege von Einladung und Bedarf in `MaterialPartiesService`. Jede Stelle,
  die Angebote für Vereine liest, filtert `ACTIVE` **und** Einladung `ACCEPTED`. Tests laden über
  `MaterialFixture.inviteAccepted` ein.
- **Der Ausrichter handelt für den Anbieter (ADR-0142):** Entscheiden, Zuteilen und „Vergabe geschlossen“ prüft
  `authenticateActing` in `material.kt` (Anbieter mit eigenem Anbieter oder UPDATE EVENT); wer gehandelt hat, steht als
  Seite an der Zeile (`decided_as`, `assigned_as`, `requests_closed_as`, `MaterialParty`), nie als Name. Flotte und
  Schadensakte pflegt nur der Anbieter. Was der Ausrichter liest, ist enger als die Sicht des Anbieters: Flotte erst ab
  Annahme, Schäden nur mit Bezug zu seiner Veranstaltung und ohne fremden Verursacher (`readsAsProvider`); eine neue
  Lese-Route entscheidet das ebenso.
- **Neuer Anbieter durch den Ausrichter (ADR-0142):** Ohne bestätigten Kontakt ist ein Anbieter nur für seinen
  Ausrichter und die Betreiber sichtbar und wird vom Ausrichter vertreten (`authenticateRepresenting`: Angebote und
  Stücke). Die Übernahme läuft über einen Link mit Ablauf, einmalig, bestätigt nur vom angemeldeten Konto; der Weg fragt
  nie nach Konten, aus einer Testveranstaltung geht kein Link hinaus. Betreiber führen zwei Anbieter zusammen (eine
  Transaktion, unlösbare Konflikte 409); eine neue Tabelle mit Verweis auf den Anbieter gehört dort hinein.
- **Materialarten und Abrechnung (ADR-0142):** Der Katalog bleibt einer für die Plattform; anlegen dürfen Betreiber,
  Anbieter und Ausrichter, ändern der Besitzer, solange niemand sonst die Art nutzt. Die Abrechnung ist nur ein
  CSV-Export; gerechnet wird nur mit `price_per_day`, die freie Preisangabe wird nie gedeutet. Freie Texte in CSV-Exporten
  laufen durch `forSpreadsheet` (`csv/CSV.kt`), sonst führt eine Tabellenkalkulation sie als Formel aus.
- **Material-Oberflächen:** Das Anbieter-Dashboard lädt die Übersicht einmal und reicht sie an alle Reiter
  (`useMaterialOverview`); Schreibaktionen prüft `useMaterialWrite` (GLOBAL überall, OWN beim eigenen Anbieter),
  nach jeder Mutation lädt die Übersicht neu (`reloadGate` sperrt bis dahin). Zwei Zahlen nie vermischen:
  „Meldungsnr. n“ (`teamNumberOf`, Grundzuteilung) und „Startnr. n“ (`startNumberInMatch`, je Lauf). Angebote,
  „Vergabe geschlossen“ stehen unter Einstellungen › Materialvermietung › Angebote, Anbieter einladen unter
  Einstellungen › Anbieter (UPDATE EVENT); die Anbieter-Sicht ist die App
  Materialvermietung (`/event/$eventId/material`). Lauftitel „Runde · Lauf“ in Material-Dialogen kommen aus `utils/roundMatchLabel.ts`
  (keine Dopplung wie „Finale · Finale“).
- **Sonderseiten:** Boards (`/board/$eventId/$boardId`), Stream-Szenen (`/event/$eventId/stream/$sceneId`,
  Browserquelle für Wirecast/OBS), Regie (`…/streamPanel`), Sprecher (`/speaker/…`), Helfer-App (`/app/…`).
  Regie, Leitstand, Sprecher und die Posten-Seite sind Arbeitsplätze im eigenen Fenster (ADR-0132).

## 6. API-Änderung Schritt für Schritt

1. Endpunkt/DTO in `backend/src/main/resources/openapi/documentation.yaml` beschreiben.
2. Dieselbe Änderung in `api/src/<domäne>.tsp` nachziehen (Verhaltenskommentare dort pflegen).
3. Backend: Request-DTO mit `Validatable` und `example`, Service, Repo, Route.
4. `cd frontend && npm run generate`, dann Frontend-Code gegen die generierten Typen.
5. **Beide Flüsse testen**, wenn ein DTO Create und Update bedient (Lehre aus dem Hotfix vom 13.08.2026).
6. Backend bauen (`./mvnw clean compile` bzw. `test`), Frontend `npm run build && npm run lint`.

## 7. Datenbank und Migrationen

- Name `VyyyyMMddHHmm__beschreibung.sql`, Zeitstempel = Erstellzeit. Versionsnummern sind eine
  **geteilte Ressource** zwischen parallelen Sessions: vor dem Anlegen `ls …/db/migration | tail`
  prüfen und die belegte Nummer im Abschlussbericht nennen.
- **Views nur in `afterMigrate.sql`** (drop if exists, dann create); nie in `V*`-Dateien.
- Flyway läuft beim App-Start mit `outOfOrder(true)`, weil Merges ältere Nummern nachreichen.
- Spalten vom Typ `timestamp` **ohne** Zeitzone; die App rechnet in `Europe/Berlin`, der
  Postgres-Container in UTC. SQL-Testdaten mit `now() at time zone 'Europe/Berlin'` setzen.
- Nach `git mv` einer Migration die alte Kopie unter `backend/target/classes/db/migration/` löschen,
  sonst laufen beide Fassungen.
- **Umbau und Abbau getrennt migrieren** (`V…1100` baut auf, `V…1110` entfernt), weil jOOQ aus dem
  migrierten Schema erzeugt und Kotlin sonst zwischen den Schritten nicht übersetzt. `drop column`
  scheitert an abhängigen Views: vorher droppen, `afterMigrate.sql` legt sie neu an.
- **Ein Revert lässt angewandte Migrationsdateien stehen** und räumt in einer Folge-Migration auf;
  eine entfernte Migration bricht jede DB, die sie schon sah (`flyway repair` nötig). Vor
  Migrationen in Löschrichtung in Produktion einen Dump ziehen; Backfill-Heuristiken vorher an einem
  Produktionsabzug messen.
- Nicht jede Migration setzt `search_path`; wer per `psql` nachspielt, setzt ihn an der Datenbank
  (`alter database … set search_path to ready2race, pg_catalog, public`).
- jOOQ typisiert alles nullable; ob ein `!!` trägt, entscheiden `SQLDataType.nullable(...)` und die
  Join-Form. Schema-Änderung ⇒ `./mvnw clean test`, sonst `NoSuchMethodError` auf `…Record.<init>`.

## 8. Tests

- **Backend:** `testComprehension { … }` (Service/Repo gegen echtes Postgres via Testcontainers,
  Rollback je Test) und `testApplicationComprehension { … }` (Ktor-`testApplication`, markiert DB
  dirty, langsam). Helfer `assertKIOSucceeds/Fails/Dies`. Migrationstests fahren Flyway gegen den
  Container. Testdateien spiegeln die Domänenordner.
- **Frontend:** Vitest, nur `*.test.ts` (reine Logik: `utils/timing`, `pwa`, `i18n`, `sessionToken`).
  Keine Komponententests. Logik, die testbar sein soll, gehört in `utils/`, nicht in Komponenten.
- Bei Änderungen an DTOs oder Formularen **alle Konsumenten** testen: Create und Update, Import und
  Export, Seeds; für Pflichtfelder einen Test mit dem echten Frontend-Payload, nicht nur mit dem
  Kotlin-Konstruktor.
- Sperren, Trigger und Jobs, die einen echten Commit brauchen, testet `testCommittingComprehension`
  (jede `.transact()` committet, die DB gilt danach als schmutzig); zwei gleichzeitig offene
  Transaktionen laufen deterministisch über `ConcurrentTx.runHoldingFirst` (`testing/ConcurrentTx.kt`).
- Vor „fertig": Testzahlen wörtlich berichten, und Vorbestehendes Rot mit und ohne eigene Änderung messen.
  Eine gesunkene Testzahl nach Aufräumarbeiten ist das Erste, was man einzeln nachverfolgt.
- Handtests werden in Testkatalogen unter `docs/superpowers/specs/*testkatalog*.md` geführt; was dort
  offen steht, ist nicht verifiziert.

## 9. Fallen im lokalen Betrieb

- **Ports:** Hauptcheckout Backend 8080 / Vite 5123. Worktrees nehmen 8100–8199 / 5140–5199
  (`.claude/worktree.sh`). Antwortet ein Port, gehört der Prozess womöglich einem anderen Worktree:
  `lsof -p <pid> -a -d cwd` prüfen, fremde Prozesse nicht beenden.
- **Build-DB-Drift:** die geteilte `ready2race-build` (7652) trägt Migrationen fremder Zweige; der
  Codegen übernimmt dann fremde Spalten und die Laufzeit wirft 500er. Je Worktree eigene Build-DB
  anlegen und per `-Ddatabase.url` bauen; die Build-DB darf weggeworfen werden, die Entwicklungs-DB
  `ready2race` (7653) nicht.
- **Parallele Maven-Builds** im selben `target/` zerstören den Kotlin-Inkrementalcache. Vorher
  `pgrep -f classworlds.launcher.Launcher`. Bei `CorruptedException`/`NoClassDefFoundError` erst
  `clean`, dann Fehler suchen.
- **Zweites Backend gegen dieselbe Datenbank:** Jeder Start führt `afterMigrate.sql` aus und baut alle Views neu.
  Hat sich dabei eine View geändert (neue Spalte), scheitert im schon laufenden Backend je Verbindung die nächste
  Abfrage darauf mit `cached plan must not change result type`, die Verbindung gilt als defekt, die Anfrage
  antwortet 500 (`Connection is closed`); die Wiederholung gelingt. Das ist kein zu kleiner Pool. Ein zweites
  Backend mit Schema- oder View-Änderung deshalb gegen eine eigene Datenbank starten oder das erste danach neu
  starten; im Betrieb läuft genau eine Instanz je Datenbank.
- **Nach jedem Merge Backend neu bauen und starten.** Vite serviert Quelltext live, das Jar nicht;
  fehlende DTO-Felder rendern still als Leerstring.
- **`.env` ist für Agenten gesperrt** (Hook blockt sed/grep darauf, `cp` geht). Session für Browser-Tests
  per `POST /api/login` holen oder Token per SQL in `app_user_session` legen (`token` ist `char(30)`,
  `expires_at` großzügig, weil UTC gegen Berlin geprüft wird).
- `GET /api/event` antwortet auch unangemeldet 200; das ist kein Beleg für eine gültige Session.
  Harte Kontrolle über eine Route mit `authenticate(...)`. Ohne Anmeldung liefert die API
  `registrationCount: 0`, auch in Produktion. Der System-Admin steht nicht in `app_user_with_roles`.
- **Seeds** (`docs/superpowers/seeds/`, `docs/seeds/`): eigener UUID-Präfix je Seed, Cleanup-Block vorn,
  Zeiten relativ zu `now()`, `applied_fingerprint` bei geseedeten Ergebnissen (Materialvermietung:
  `docs/seeds/seed-material.sql`, Präfix `5eed0009`, setzt `seed-dm-coastal-2026.sql` und ein einmal
  gestartetes Backend voraus); Einspielen mit
  `docker exec -i backend-db-1 psql -U developer -d ready2race -v ON_ERROR_STOP=1 < seed.sql`.
  Produktionsabzüge (`docs/seeds/seed-prod-*.sql`) enthalten Klarnamen und bleiben gitignored.
- Rund 85 Wegwerf-Datenbanken `r2r_*` liegen auf 7653; ein `drop` ist unumkehrbar und passiert nur
  auf ausdrücklichen Auftrag.

## 10. Git-Arbeitsweise

- Feature-Zweige `claude/<thema>-<hash>` oder `feature/<thema>`; kleine Dinge dürfen auf `main`.
  Eigener Worktree pro Session, keine Branchwechsel im Hauptcheckout, fremde Worktrees nicht anfassen.
- Merge-Richtung: erst den Zielzweig in den eigenen mergen, dort Konflikte lösen und testen, dann
  Fast-Forward zurück. Generierte Dateien (`*.gen.ts`) nie dem Auto-Merge überlassen, sondern neu erzeugen.
- Kein bare `git stash`; nach `git merge --squash` vor dem Commit `git add -A` und `git show --stat`
  gegenlesen (null Löschungen bei einem Merge, der Dateien ändert, ist ein Alarmzeichen).
- **Commits bei paralleler Arbeit** nur mit exakten Dateipfaden (`git add <dateien>`, `git commit -- <dateien>`),
  nie `git commit -- backend` oder `-a`: ein Verzeichnispfad nimmt fremde Änderungen mit.
- **Commits:** deutsche Betreffzeile ohne Präfix im Stil „Bereich: was sich ändert", ausführlicher Body
  mit Begründung und verworfenen Ansätzen. Keine Nennung von KI-Werkzeugen, keine Co-Authored-By-Zeilen.
  Merge-Requests an den Upstream und englische Commit-Nachrichten gibt es nicht mehr (Projekt entkoppelt,
  Abschnitt 1).
- **Pushen nur auf ausdrücklichen Zuruf**, und nie nach `origin`. Vor jedem Push
  `git for-each-ref --format='%(refname:short) -> %(upstream:short)'` prüfen. Vor Aufräumaktionen
  `git push fork --all --tags`; alte Zweige als `archiv/<datum>-<thema>`-Tag sichern, dann löschen.
- Cherry-pick statt Merge, wenn ein Zweig WIP-Commits oder lokale `launch.json`-Änderungen trägt.
  Nach Mehrfach-Merges übersetzen lassen, nicht nur `git status` lesen.
- **Keine Herkunftsangaben:** Fremde Software wird nirgends als Vorbild oder Inspirationsquelle genannt,
  weder im Code noch in Commits, Specs oder Docs. Technische Anbindungen (RaceClocker, WebScorer,
  WebDAV, Wirecast/OBS) dürfen als Integrationen benannt werden.
- Abschlussbericht einer Session: Branch und Commit, Umfang, Testzahlen wörtlich, belegte
  Migrationsnummer und ausdrücklich das **nicht** Verifizierte.

## 11. Dokumentation pflegen

- **Neue oder geänderte Architekturentscheidung ⇒ neues ADR** in `docs/adr/` (Vorlage `template.md`,
  fortlaufende Nummer, Index in `README.md` ergänzen). Eine Entscheidung wird nicht editiert, sondern
  durch ein neues ADR ersetzt („ersetzt durch"). Verworfene Alternativen gehören hinein.
- Design-Specs vor größeren Umbauten nach `docs/superpowers/specs/YYYY-MM-DD-<thema>-design.md`,
  Pläne nach `plans/`. Seeds mit eigenem UUID-Präfix und Cleanup-Block (siehe `docs/superpowers/seeds/README.md`).
- Diese Datei aktualisieren, wenn sich Befehle, Struktur oder Regeln ändern. Sie beschreibt den
  Ist-Zustand, keine Historie.

## 12. Domänenglossar

| Begriff | Bedeutung im Code |
|---|---|
| Ausrichter (`organizer`) | Mandant: richtet Veranstaltungen aus und besitzt Kataloge, Vorlagen, Standards, eigene Rollen, Mailvorlagen, Rechnungen und den Rechnungszähler; Konten, Vereine, Personen und Materialanbieter gehören keinem Ausrichter. Der Bestand ist der erste Ausrichter (`FIRST_ORGANIZER`, ADR-0113) |
| Veranstaltung (`event`) | Regatta/Wettkampftage mit Wettkämpfen, Meldungen, Dokumenten, Boards |
| Testveranstaltung | Veranstaltung mit `event.test`: zum Proben, nie öffentlich, ohne Rechnungen und Mails, mit allem löschbar; entsteht beim Anlegen oder Duplizieren und wird nie zur echten; Kennzeichnung `TestEventChip` (ADR-0135) |
| Duplizieren | Kopie des Aufbaus einer Veranstaltung beim selben Ausrichter, als Probe oder als Grundlage des Folgejahres: wählbare Teile, Termine verschoben („ein Jahr später, gleicher Wochentag“) oder nicht übernommen; Meldungen reisen nur in eine Testveranstaltung (ADR-0135, ADR-0141) |
| App | Arbeitsplatz in der Veranstaltung (Regattabüro, Zeitnahme, Schiedsrichter …); App-Verzeichnis `pages/event/eventApps.ts` (ADR-0112); je Veranstaltung aktiviert (`event.apps`, ADR-0125): eine abgeschaltete App erscheint nirgends, ihre Geräte-Links ruhen, ihre Daten bleiben |
| Startseite der Veranstaltung | Einstieg in eine Veranstaltung mit Zustand je App (`EventStartPage`); „Betrieb“ gibt es nur noch als „Betrieb ab“ je Tag |
| Zuweisung / Geltungsbereich | Konto + Rolle, plattformweit, beim Ausrichter oder an einer Veranstaltung; wirksamer Bereich = Minimum aus Privileg und Kontext: eigener (OWN) · Veranstaltung · Ausrichter · Plattform (ADR-0115) |
| Betreiber | Konto (außer dem Systemkonto) mit plattformweiter Rolle mit vollem Plattform-Recht (Admin, Superadmin); arbeitet in jeder Veranstaltung, erreicht jeden Ausrichter, sieht den Bereich „Plattform“; der letzte lässt sich nicht herabstufen (ADR-0127) |
| Team | die Zuweisungen einer Veranstaltung bzw. eines Ausrichters (`/…/staff`); Fläche `components/team/TeamPanel.tsx` unter Einstellungen › Team bzw. Ausrichter › Mitglieder & Rollen; Rolle wechseln = neu zuweisen, alte entfernen; der Konto-Dialog verwaltet nur Zuweisungen ohne Kontext und beim Ausrichter (ADR-0124) |
| Job / Kopie | Job = statische Rolle aus `Job.kt` (u. a. Leitung des Ausrichters `…0013`: jedes volle Nicht-Plattform-Recht; Anzeigen `…0024`: Boards, Pausen, Hinweis für alle; Helfer-Koordination `…0034`: Aufgaben, Schichten, Team, Helfer-Apps; Sprecher nur lesend); Kopie = eigene Rolle eines Ausrichters mit Job-Schlüssel, Grundlinie in `role_job_baseline` (ADR-0119) |
| Abschnitt der Veranstaltung | Teil der Einstellungen mit eigenem Endpunkt und dem Recht seines Bereichs: Einrichten, Planung, Meldungen, Renntag, Ergebnisse, Kasse, Anzeigen (ADR-0119) |
| Vorgabe des Ausrichters | Bankverbindung bzw. Kontakt ohne Veranstaltung; gilt, solange die Veranstaltung keine eigene Zuordnung hat (`inherited`) |
| Auftritt / Kurzadresse / Einstiegsseite | Name, `short_name`, eigenes Erscheinungsbild und Absender eines Ausrichters; Einstiegsseite `/o/<short_name>` mit seinen veröffentlichten Veranstaltungen und seiner Kontakt-Vorgabe (ADR-0126) |
| Wettkampf (`competition`) | ein Rennen der Ausschreibung (z. B. „12 JM4x"); `identifier` = **Kennung** (Rennnummer), `short_name` = **Kurzname/Kürzel** |
| Setup (`competitionSetup`) | Rundenstruktur eines Wettkampfs (Vorlauf, Hoffnungslauf, Finale), auch als Vorlage |
| Lauf (`competition_match`) | ein Start innerhalb einer Runde; Zustände u. a. „in Vorbereitung" (`activated_at`), „läuft", „Klärung", beendet |
| Aufrufen | setzt `activated_at`, der Lauf ist „In Vorbereitung“; „Aufruf zurücknehmen“ ist das Gegenstück. Die Wörter „aktivieren“, „Am Start“ und „Laufende Läufe“ gibt es nicht mehr |
| Start erfassen | den Ist-Start eines Laufs festhalten |
| Band „Jetzt“ | Kopf des Renntags: In Vorbereitung · Läuft · Klärung, Als Nächstes, Handgriffe (ADR-0114) |
| Einstellungen (⚙) | die eine Seite je Veranstaltung mit allen Einstellungen (`/event/$eventId/settings`, ADR-0131): Gruppen Veranstaltung, je App, Arbeitsplätze, Dieses Gerät; das ⚙ der Kopfleiste führt in den Abschnitt des Bereichs, in dem man ist; Suche über alle Einstellungen |
| Arbeitsplatz | Vollbild-Anwendung im eigenen Fenster: Leitstand, Regie, Sprecher, Posten-Seite; ein Kopf mit Zustand, Zahnrad, Vollbild, Schließen (ADR-0132) |
| Einrichten (Leitstand, Regie) | Zustand des Arbeitsplatzes, in dem man die App am Gegenstand einstellt: Posten auf der Strecke, Abläufe als Band mit Tönen, Profile, Grundlagen bzw. Szene und Grafiken neben der Vorschau; jede Änderung gilt sofort (ADR-0118) |
| Veranstaltung einrichten | heute die Gruppe „Veranstaltung“ der Einstellungsseite: Stammdaten, Veröffentlichung, Apps (ADR-0125), Anbieter (nur mit aktiver Materialvermietung), Team; die alte Adresse `/event/$eventId/setup` leitet weiter; als Recht bleibt UPDATE EVENT „Veranstaltung einrichten“ |
| Dieses Gerät | geräte-lokale Einstellungen (`localStorage`), wirken nur in diesem Browser; ein eigener Abschnitt der Einstellungsseite, beim Sprecher hinter dem Zahnrad seines Arbeitsplatzes |
| Welle/Kette | Startgruppe im Zeitplan; Name `HH:MM \| Kennung Kurzname \| Rundenkürzel` |
| Meldung (`eventRegistration`, `competitionRegistration`) | Verein meldet Athleten/Teams; Ersatzleute über `substitution` |
| Vereinskette | die Vereine der Athleten eines Boots in Bootsreihenfolge (`ClubComposition`); ersetzt den früheren Begriff Renngemeinschaft; Kurzformen aus `club_short_name` (je Namensschlüssel) und `club_name_rule` |
| Wertungskategorie (`ratingcategory`) | eigene Ranglisten innerhalb eines Wettkampfs; Reihenfolge je Veranstaltung; Wertung auch je Partie möglich |
| Freilos | Lauf ohne Gegner; eine **Ableitung** (`MatchStatusDto.bye`), kein eigener Zustand; Name in `bye_name` materialisiert, `bye_must_race` macht ihn operativ zum Rennen |
| Bedingungen (`participantRequirement`) | Nachweise je Athlet, wahlweise je Tag und je Wettkampf; Prüfungsschweregrad je Wettkampf; Freigabe für „Mein Event" je Bedingung |
| Check-in/-out (`participantTracking`) | Ereignisprotokoll (Boot in die Arena / zurück), keine Kopplung an die Rennlogik; Handeinträge mit Pflichtbegründung |
| Posten / Zeitnahmetyp / Zeitnahmeprofil (`timing*`) | Messstellen am Kurs; Profil = Vererbungsbaum Veranstaltung → Wettkampf → Runde → Partie, Art über `event.timing_system`; Scharfschaltung je Posten; Startsequenzen mit Ton-Sätzen |
| Zwischenzeit (SPLIT) | Stempel am Lauf; Distanz gehört dem Wettkampf |
| Zeitstrafe | wird ausgewiesen, nie verrechnet: die gespeicherte Zeit enthält die Strafe schon; `penalty_seconds`/`penalty_note` sind Ausweis |
| Startnummer | die eine Zahl je Boot und Lauf (`start_number`, überall `startNumber`); „Bahn" gibt es als Begriff nicht mehr. Vergibt die Rundenanlage: ohne Schalter Setzposition bzw. Rang, mit `event.team_numbers_as_start_numbers` (gesetzt von der Fixierung „nach Bootsnummern“) die Meldungsnummer; die Regel steht danach als Stempel am Lauf (`competition_match.team_numbers_as_start_numbers`), und in so angelegte Läufe schreibt der RaceClocker-Abgleich keine Listenpositionen (ADR-0111) |
| Rechnung | `invoice.contact_email` ist der Ausrichter, nicht der Empfänger; Empfänger sind die aktuellen Nutzer des Vereins |
| Meldender Verein | reine Verwaltung, wird nirgends angezeigt; angezeigt werden die Vereine der Athleten |
| Verbindung Person–Konto | freiwillige Verbindung eines Personen-Eintrags mit einem Konto (`participant_account_link`); entsteht nur durch Bestätigung des angemeldeten Kontos (Einladung des Stammvereins) oder bei der Selbstregistrierung; öffnet „Mein Event“ ohne Code („Meine Personen“ im Konto, `?person=`), sonst keine Rechte; der Verein sieht nur eingeladen/verbunden/gelöst (ADR-0129) |
| Board | konfigurierbare Kachel-Anzeige (`board`, JSONB-Konfiguration; Athleten-Board, Tagesprogramm, Sprecher) mit eigenem Recht `BOARD`, hinter Auth oder Geräte-Token |
| Schiedsrichter-Dashboard (`liveDashboard`) | die mitlaufende Arbeitsansicht am Steg mit eigenem Recht `LIVE_DASHBOARD`; kein Board |
| Stream-Szene | Livestream-Overlay als Browserquelle (`app/stream`), Server entscheidet „on air", Regie-Board mit Probemodus |
| Helfer-App | PWA unter `/app/` für Scannen, Zeitnahme-Posten, Check-in; Scannen zuerst |
| Materialvermietung | Vereine mieten Boote/Zubehör bei Anbietern (`app/material`); Meldung → Anfrage → Entscheidung → Zuteilung; keine Rechnungen, nur ein Abrechnungs-Export je Anbieter, kein automatisches Nachrücken |
| Anbieter (`material_provider`) | verleihende Organisation; Konten sind per Anbieter-Zuordnung verbunden und tragen die systemverwaltete Rolle „Materialanbieter“ (`…0040`, ADR-0110); OWN meint den eigenen Anbieter. Angelegt vom Betreiber oder von einem Ausrichter (`created_by_organizer`; bis `confirmed_at` nur für ihn und die Betreiber sichtbar) |
| Materialart / Stück / Angebot | Art (Kategorie `BOAT` oder `OTHER`, Zubehör erscheint auf keiner Anzeige) / einzelnes Ding mit Nummer und Status / Art eines Anbieters je Veranstaltung mit Preisangabe (freier Text), Betrag je Tag (nur für den Export), geplanter Anzahl und Wechselzeit |
| Bedarf | Angebot im Zustand `PROPOSED` mit `origin = ORGANIZER`: Der Ausrichter meldet einem eingeladenen Anbieter, was die Veranstaltung braucht (UPDATE EVENT, `…/demand`); der Anbieter sagt zu (`ACTIVE`, mit eigenen Zahlen) oder lehnt ab (`DECLINED`) über `…/offer/{offerId}/decision`. Vereine sehen und fragen nur `ACTIVE` an. Einen zugesagten Bedarf zieht der Ausrichter zurück, solange kein Verein ihn angefragt hat (sonst 409 `MATERIAL_DEMAND_HAS_REQUESTS`) (ADR-0142) |
| Einladung (Material) | Zeile `event_has_material_provider` mit Zustand `INVITED`, `ACCEPTED`, `DECLINED`, Nachricht des Ausrichters und Notiz des Anbieters; nur der Anbieter beantwortet sie (`PUT …/materialProvider/{providerId}/invitation`), erneut einladen geht nach einer Ablehnung; beim Duplizieren in eine echte Veranstaltung wird sie wieder `INVITED`, die Angebote werden Bedarf (ADR-0142) |
| Anfrage (`material_request`) | Wunsch einer Meldung nach einem Angebot (`REQUESTED`, `CONFIRMED`, `WAITLISTED`, `DECLINED`, `WITHDRAWN`); ohne Fremdschlüssel auf die Meldung; Anbieter schließt die Vergabe mit „Vergabe geschlossen“ |
| Zuteilung / Ausnahme je Lauf | Zuteilung ohne Lauf = Grundzuteilung der bestätigten Anfrage; mit Lauf = Ausnahme, die für diesen Lauf Vorrang hat (etwa Ersatz) |
| Ausfall | Schaden mit Ausfallfenster (`material_damage`); wirkt nicht auf die Anzeigen, nur über eine Ausnahme je Lauf |
| Abgemeldet | Boot mit Abmeldung (`competition_deregistration`, mit oder ohne Runde): steht in Listen mit, ohne Platzzahl, am Ende; kein Starter; öffentlich ohne Grund |
| Ergebnis freigeben | optionaler Schritt je Lauf (Schalter `resultsRequireRelease` im Abschnitt Ergebnisse, Recht UPDATE RESULT): erst dann ist das Ergebnis öffentlich; jede Korrektur nimmt die Freigabe zurück (ADR-0122) |
| Meldungsnummer | `competition_registration.team_number`: je Wettkampf eindeutig, fest ab der Fixierung (Schalter „Meldungsnummern nach Bootsnummern vergeben“); mit ihr paart die Grundzuteilung. Eine eigene Zahl neben der Startnummer im Lauf; nur mit dem Schalter übernimmt die Rundenanlage sie als Startnummer, bestehende Läufe ändert eine Fixierung nie, und Meldungen, die schon in Läufen stehen, behalten beim Fixieren ihre Nummer (ADR-0111) |
| RaceClocker | angebundener externer Zeitnahmedienst: Rennen als Zeitnahmeprofile, Ergebnis-Feed per Polling, Lauf-Team-ID in „Extra info", Bahn = Position nach Rank |
