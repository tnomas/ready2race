# C4 – Person und Konto verbinden (Plan, 28.11.2026)

Grundlage: Design Abschnitt 6.4, Festlegungen 2 und 9; Auftrag `.claude/umbau/30-c4-auftrag.md`. ADR-0129.

## Befund vor dem Bau (was heute wirklich gilt)

- **Es gibt keine Verbindung Konto → Person, auch keine stille.** Kein Code vergleicht `participant.email` mit
  `app_user.email`, um Zugang oder Sicht abzuleiten. Die Selbstregistrierung (`AppUserService.verifyRegistration`)
  legt beim Bestätigen eine Person im Verein an, mit Name, Jahrgang, Geschlecht und **der E-Mail des Kontos** und
  `created_by` = das neue Konto – danach weiß keine Stelle mehr, dass beide zusammengehören.
- `participant.email` dient nur dem Versand an die Person: Challenge-Zugang (`CompetitionRegistrationService
  .createParticipantAccess`, Zeile 549; `event_participant.access_token` je Veranstaltung, nur Challenge mit
  Selbsteintrag), Teilnahmeurkunde, erneutes Senden des Challenge-Zugangs.
- **„Mein Event“** (`GET /event/{eventId}/info/my-event/{qrCode}`, `MyEventService`) ist öffentlich; der einzige
  Ausweis ist der QR-Code am Band (`qr_codes`: Veranstaltung + Person oder Konto). Die Oberfläche merkt die Codes
  im Gerätespeicher (`utils/myEventStorage.ts`). Ein Konto spielt dort heute keine Rolle.
- **Sicht auf Personen:** Personen hängen unter `/club/{clubId}/participant…` (READ CLUB). READ CLUB wirkt auch aus
  einer Zuweisung beim Ausrichter (`isPlatformOnly`: Lesen von CLUB/USER ausgenommen); Leitung, Meldestelle und
  Kasse tragen READ CLUB GLOBAL. Gemessen: Ein Konto nur beim Ausrichter A liest über `GET /club/{X}/participant`
  und `GET /club/{X}/participant/{id}` **den ganzen Bestand jedes Vereins** – auch Personen, die nie zu einer
  Veranstaltung von A gemeldet waren. `…/participant/event?eventId=` und `…/participant/search?eventId=` tragen
  die Veranstaltung als Kontext (fremde Veranstaltung ⇒ abgelehnt), liefern aber den Vereinsbestand bzw. eine
  vereinsübergreifende Suche – das ist das Werkzeug der Meldestelle, im Namen eines Vereins zu melden.
  `eventParticipant` (Challenge-Zugang), `participantForEvent` (`/event/{id}/participant…`) und `qrCodeApp` sind an
  die Veranstaltung gebunden; `namedParticipant` ist der Katalog der Bootsrollen, keine Personen.
- **Bestand gemessen** (Lauf-DBs, nur gelesen): `r2r_apps_ausrichter` 304 Personen, 0 mit E-Mail;
  `r2r_apps_b2` 301 Personen, 0 mit E-Mail. Kandidaten nach der Regel unten: 0 eindeutig, 0 mehrdeutig.

Folge für den Zuschnitt: „Stille Kopplung migrieren“ heißt hier, die Spur der Selbstregistrierung (Person mit der
E-Mail des Kontos, von ihm selbst angelegt) zur ausdrücklichen Verbindung zu machen. Ein Zugang, den jemand
verlieren könnte, existiert nicht; QR-Code und Challenge-Zugang bleiben unberührt.

## Entscheidungen

1. **Schema** (`V202611281400`): `participant_account_link` (id, participant, club, app_user, origin
   `INVITATION|SELF_REGISTRATION|MIGRATION`, created_at/by, released_at/by). Gelöste Verbindungen bleiben als
   Zeile stehen (Zustand „gelöst“ für den Verein). Teil-Unique-Indizes über aktive Zeilen: `(participant)` und
   `(app_user, club)`; `club` folgt der Person über den Fremdschlüssel `(participant, club) → participant(id, club)`.
   `participant_account_invitation` (participant als Schlüssel ⇒ höchstens eine offene Einladung, „Erneut senden“
   ersetzt den Token), Ablauf 7 Tage. Wettlauf am Unique-Index ⇒ 409.
2. **Bestand:** Verbindung `MIGRATION`, wenn `participant.created_by = app_user.id` und die E-Mails gleich sind
   (ohne Groß/klein) und das Konto im Verein genau eine solche Person hat; sonst unverbunden.
3. **Verbinden:** nur durch das angemeldete Konto: Einladungslink öffnen ⇒ Vorschau (Person, Verein) ⇒ „Verbinden“.
   Der Link allein verbindet nichts. Die Selbstregistrierung verbindet beim Bestätigen ausdrücklich
   (`SELF_REGISTRATION`): Konto und Person entstehen im selben Schritt durch die Person selbst.
4. **Einladen:** Stammverein der Person (UPDATE CLUB, OWN über `OwnAccess.requireClub`; Betreiber). Empfänger ist
   `participant.email`; fehlt sie ⇒ 422. Der Weg schaut nie nach einem Konto (keine Abfrage, keine
   unterschiedliche Antwort/Laufzeit). Mail über `EmailService.accountMail` (neue Vorlage
   `PARTICIPANT_ACCOUNT_LINK`, Platzhalter recipient, club, link), Rückruf über `checkCallbackUrl`.
5. **Sicht des Vereins:** `GET …/participant/{id}/accountLink` ⇒ Zustand `NONE|INVITED|LINKED|RELEASED`, Zeitpunkt,
   bei INVITED Adresse und Ablauf. Nie Kontodaten. Nur eigener Verein oder Betreiber.
6. **Lösen:** Konto (`DELETE /participantLink/{participantId}`) und Verein (`DELETE …/accountLink`, löscht auch die
   offene Einladung). Wirkung sofort: jede Abfrage prüft die aktive Verbindung neu.
7. **Wirkung:** `GET /event/{eventId}/info/my-event/linked/{participantId}` (angemeldet, aktive Verbindung, sonst
   404 wie ein unbekannter Code) liefert dieselbe Antwort wie der QR-Weg. Keine neuen Rechte sonst.
   „Meine Personen“: `GET /participantLink` (Person, Verein, seit, veröffentlichte Veranstaltungen mit Meldung).
8. **Kein neues Privileg.** Kontoseite braucht nur eine Sitzung (`authenticate()`).
9. **Sicht des Ausrichters (Punkt 4):** Wer Vereine nicht plattformweit liest und nicht der eigene Verein ist, sieht
   in `GET /club/{c}/participant` und `GET /club/{c}/participant/{id}` nur Personen mit Meldung (benannte
   Teilnahme) zu einer Veranstaltung des Ausrichters der Anfrage. `…/event` und `…/search` (Melden im Namen eines
   Vereins) verlangen für solche Konten zusätzlich UPDATE REGISTRATION an der Veranstaltung (die Kasse liest den
   Bestand nicht mehr; die Meldestelle meldet weiter).

## Aufgaben (je ein Commit, test-getrieben)

1. Plan (dieses Dokument).
2. Backend Schema + Bestand: Migration, Migrationstest (eindeutig/mehrdeutig/fremde E-Mail).
3. Backend Domäne `participantLink`: Repo, Service (einladen, Vorschau, bestätigen, lösen beidseitig, Zustand,
   eigene Liste), Fehler + `ErrorCode`, Mailvorlage de/en/da, Routen, ContextParams (`linkToken`), Selbstregistrierung
   verbindet; Mein Event über Verbindung. Tests `ParticipantLinkServiceTest`, Mein-Event-Fall, Selbstregistrierung.
4. Backend Sicht des Ausrichters: Repo-Bedingung + Routen; Fälle im `OrganizerListSeparationTest`.
5. Vertrag: `documentation.yaml`, `api/src/participantLink.tsp` (+ common/email), `npm run generate`.
6. Oberfläche: Dialog „Konto-Verbindung“ an der Person (Verein), Abschnitt „Meine Personen“ im eigenen Konto,
   Bestätigungsseite `/personLink/$linkToken`, Mein Event mit `?person=`; Logik `participantLinkLogic.ts` + Vitest;
   i18n de/en/da.
7. Doku: ADR-0129, AGENTS.md, `docs/rechte.md`, Testkatalog Block C4, Stand-Dokument; Nachtest auf 8141/5180.
