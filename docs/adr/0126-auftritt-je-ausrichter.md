# ADR-0126: Ein Ausrichter hat einen eigenen Auftritt – Kurzadresse, Erscheinungsbild im Kontext, Absendername; ohne Einstellung bleibt alles wie die Installation

- Status: angenommen; in einem Punkt ersetzt durch [ADR-0128](0128-konto-mails-mailvorlagen-webdav-im-namen-des-ausrichters.md) (Konto-Mails gehen im Namen des Ausrichters der Anfrage, nicht der Installation)
- Datum: 2026-11-28
- Bereich: backend | frontend | datenbank | api

## Kontext

Seit B4a sind Listen und Einzelabrufe nach Ausrichter getrennt (ADR-0123). Nach außen war die Installation aber
noch ein einziger Auftritt: ein Theme aus `static/theme.json`, ein Absender für alle Mails, eine Startseite mit den
Veranstaltungen aller Ausrichter. Das Design (6.6, Stufe B4) verlangt Einstiegsseite, Erscheinungsbild und Absender
je Ausrichter. Nebenbedingung: Die heutige Ein-Ausrichter-Installation darf sich nicht ändern, solange niemand etwas
einstellt; ein zweiter Ausrichter wird erst in C3 anlegbar.

## Entscheidung

**Zum Auftritt eines Ausrichters gehören** Name, Kurzadresse (`organizer.short_name`, eindeutig, `[a-z0-9-]`, nicht am
Rand), eigenes Erscheinungsbild (`organizer.theme`, gleiche Form wie `theme.json`; Logo und Schrift als Zeilen in
`organizer_asset`), Absendername und Antwortadresse (`mail_sender_name`, `mail_reply_to`) und als Kontakt seine
Kontakt-Vorgabe (vorhandene Zuordnung ohne Veranstaltung). Jedes Feld außer Name und Kurzadresse ist nullbar:
**`null` heißt „wie die Installation“.**

**Rechte:** Lesen mit READ TEMPLATE, Schreiben mit UPDATE TEMPLATE, jeweils im Kontext des Ausrichters
(`GET /organizer` = Ausrichter des Kontexts, `GET|PUT /organizer/{id}`, `PUT|DELETE /organizer/{id}/theme`). Schreiben
auf TEMPLATE wirkt nie aus einer Zuweisung an einer Veranstaltung (ADR-0117). Dasselbe Recht gilt seit B4b für die
Mailvorlagen (vorher ADMINISTRATION; Bestandsrollen per V202611281200). Kein neues Privileg.

**Adresse der Einstiegsseite:** `/o/{Kurzadresse}` (öffentlich, `GET /organizer/public/{shortName}`: Name, Logo,
Kontakt, veröffentlichte Veranstaltungen, Theme – kein Absender). Die Wurzel `/` bleibt die Startseite der Plattform
(alle Ausrichter); bei einem Ausrichter sieht sie aus wie bisher.

**Theme im Kontext:** Bestimmt die Adresse einen Ausrichter, gilt sein Erscheinungsbild als Mandanten-Theme, sonst das
der Installation; ein Ausrichter ohne eigenes erbt das der Installation. Kontext: eine Veranstaltung im Pfad
(`…/event/{id}`, `/board/{id}` – Verwaltung, Arbeitsplätze, Ergebnisse, Sprecher, Boards) → ihr Ausrichter
(`GET /event/{id}/theme`, öffentlich); `/o/{slug}` → dieser Ausrichter; die Helfer-App meldet ihre gemerkte
Veranstaltung. Backend: eine Stelle liest das Theme (`OrganizerService.themeOf`); Frontend: eine Stelle bestimmt den
Kontext (`themeScopeOf`) und eine wendet an (`ThemeProvider`, `effectiveTheme`). Ein neuer Kontext wird erst
angewendet, wenn sein Theme geladen ist; beim ersten Laden wartet der erste Paint höchstens 400 ms. `AdminThemeScope`
und `LegacyThemeScope` liegen unverändert darüber (Dichte, Radien, Alarmfarben bleiben fest).

**Absender:** Eine Stelle (`EmailService.senderOf`, `MailSender`) bestimmt Absendername und Antwortadresse beim
Einreihen: der Ausrichter der Anfrage bzw. des Jobs (Vorgabe, gleiche Regel wie die Mailvorlage), ausdrücklich der
Ausrichter der Veranstaltung in Jobs ohne Kontext (Rechnung, Teilnahmeurkunde), immer die Installation für
Konto-Mails der Plattform (Registrierung, Passwort, Vereinsfreigabe). Festgehalten an der Mail (`email.sender_name`,
`reply_to`). **Die technische Absenderadresse ist immer die des SMTP-Kontos der Installation** (`Config.kt` bzw.
SMTP-Override); der Ausrichter setzt nur den Anzeigenamen und `Reply-To`.

## Verworfene Alternativen

- **Subdomain je Ausrichter** (`rc-kiel.ready2race.info`): braucht DNS, Zertifikate und `FRONTEND_ORIGINS` je
  Ausrichter und trennt Sitzungen je Origin; eine Kurzadresse im Pfad trägt dasselbe ohne Betrieb. Eigene Domains
  bleiben eine Option für später (C3 offen).
- **Eigenes SMTP je Ausrichter:** Zugangsdaten je Mandant und Zustellbarkeit fremder Domains (SPF/DKIM) wären neue
  Betriebsrisiken; Absendername und Antwortadresse genügen für den Auftritt.
- **Theme und Logo im Dateiverzeichnis je Ausrichter:** Pfade, Dateirechte und Aufräumen beim Löschen; die Datenbank
  ist eine Wahrheit je Ausrichter, die mit der Sicherung reist.
- **Neues Privileg „Ausrichter bearbeiten“:** wäre nur eine weitere Zeile in jeder Rolle der Leitung; UPDATE TEMPLATE
  ist schon „beim Ausrichter, nie an der Veranstaltung“ und deckt Vorlagen und Mailvorlagen, zu denen der Auftritt
  gehört.
- **Absender erst beim Versand auflösen:** Die Mail zeigte dann je nach Zeitpunkt einen anderen Absender als beim
  Einreihen.
- **Die Wurzel bei einem Ausrichter auf seine Einstiegsseite umleiten** (Design 6.6): änderte die heutige Startseite;
  bis C3 bleibt sie, wie sie ist.

## Konsequenzen

- Wer UPDATE TEMPLATE beim Ausrichter hält (Leitung, Wettkampfleitung), kann Name, Kurzadresse, Theme und Absender
  ändern. Eine geänderte Kurzadresse bricht alte Links auf `/o/…`.
- Die Verwaltung und die Renntag-Arbeitsplätze einer Veranstaltung tragen die Farben ihres Ausrichters (die Schichten
  bleiben); außerhalb einer Veranstaltung gilt das Theme der Installation.
- Ein Backend ohne die neuen Routen liefert 404 auf `/event/{id}/theme`: die Oberfläche bleibt beim Theme der
  Installation.
- Mailvorlagen stehen nicht mehr in der Systemseite, sondern auf der Seite „Ausrichter“ (`/organizer`).
- Der WebDAV-Export gehört dem Ausrichter des Kontexts (Auftrag hält ihn fest); alte Aufträge ohne Angabe
  exportieren wie damals alles.
- Offen für C3: Ausrichter anlegen und auswählen, Bereich „Plattform“, Seite „Ausrichter“ in den Bereich
  „Ausrichter“ hängen, eigene Domains.

## Quellen

- Commits: `0e8f168f` (Plan), `19ce71af` (Backend), `564299f5` (Oberfläche), `ab038cfe` (Absender), `d8299831` (Lücken aus B4a), `76ae46ec` (Listen-Trennungstest), `81b8a92e` (Einstiegsseite 404), `b003e48f` (Rechte-Matrix in zwei Hälften)
- Plan: `docs/superpowers/plans/2026-11-28-b4b-auftritt-je-ausrichter.md`
- Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (6.1, 6.6, Stufe B4)
- Migrationen: V202611281100, V202611281200
- Verwandte ADRs: ADR-0104, ADR-0113, ADR-0115, ADR-0117, ADR-0123
