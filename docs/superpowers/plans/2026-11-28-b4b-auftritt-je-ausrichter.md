# B4b: Auftritt je Ausrichter (Plan, 28.11.2026)

**Ziel:** Ein Ausrichter hat einen eigenen Auftritt – Stammdaten, Einstiegsseite, Erscheinungsbild, Absender –,
ohne dass sich für die heutige Ein-Ausrichter-Installation etwas ändert, solange niemand etwas einstellt.
Design: `2026-11-14-apps-einstellungen-ausrichter-design.md` 6.1, 6.6, Stufe B4 in Abschnitt 10. ADR-0126.

## Architektur und Entscheidungen

- **Stammdaten** an `organizer`: vorhanden `name`, `short_name` (Kurzadresse, schon eindeutig und URL-tauglich per
  Check). Neu (alle nullbar, `null` = wie die Installation): `mail_sender_name`, `mail_reply_to`, `theme` (jsonb,
  gleiche Form wie `theme.json`). Logo und Schrift als Zeilen in `organizer_asset` (bytea, je Art eine), nicht im
  Dateiverzeichnis: Die DB ist die eine Wahrheit je Ausrichter und reist mit Sicherungen; das Verzeichnis
  `static/` bleibt das Erscheinungsbild der Installation. Kontakt der Einstiegsseite = die Kontakt-Vorgabe des
  Ausrichters (vorhandene Tabelle, keine Kopie). Bestand: nichts zu übertragen (Absender und Theme der
  Installation stehen in Env bzw. `static/theme.json` und bleiben Rückfall).
- **Routen:** `GET /organizer` (Ausrichter des Kontexts), `GET|PUT /organizer/{organizerId}`,
  `PUT|DELETE /organizer/{organizerId}/theme` (Multipart wie das Theme der Installation),
  öffentlich `GET /organizer/{organizerId}/logo|font`, `GET /organizer/public/{shortName}` (Name, Logo, Kontakt,
  veröffentlichte Veranstaltungen, Theme) und `GET /event/{eventId}/theme` (Theme des Ausrichters der
  Veranstaltung). Lesen READ TEMPLATE, Schreiben UPDATE TEMPLATE – beides im Kontext des Ausrichters; Schreiben
  auf TEMPLATE wirkt nie aus einer Zuweisung an einer Veranstaltung (ADR-0117). Kein neues Privileg.
- **Theme im Kontext:** Backend eine Stelle `OrganizerAppearance.themeOf(organizer)` → eigenes Theme oder `null`.
  Frontend eine Stelle: `themeScopeOf(pfad)` bestimmt den Kontext (`/event/$eventId/**` → Veranstaltung,
  `/o/$slug` → Ausrichter, sonst keiner), der `ThemeProvider` lädt das Theme dazu und wendet es erst an, wenn es
  da ist (bis dahin bleibt das bisherige stehen); `null` erbt das Theme der Installation. Verwaltungs- und
  Renntag-Schichten (`AdminThemeScope`, `LegacyThemeScope`) liegen unverändert darüber.
- **Einstiegsseite** `/o/$slug` unter dem Rahmen wie die Startseite; die Wurzel bleibt die Plattform-Startseite.
- **Absender:** `email` bekommt `sender_name`, `reply_to` (Schnappschuss beim Einreihen). Eine Stelle
  `EmailService.enqueue(…, sender)` mit `MailSender.OfRequest` (Vorgabe: Ausrichter des Kontexts bzw. des Jobs)
  und `MailSender.Platform` (Registrierung, Passwort, Vereinsfreigabe). Versand: Name des Ausrichters, sonst der
  Installation; technische Adresse immer die der Installation; Antwortadresse des Ausrichters, sonst der
  Installation.
- **Lücken aus B4a:** `/event/registration` grenzt per `X-Organizer` ein; WebDAV-Export nur der Ausrichter des
  Kontexts; Mailvorlagen-Routen READ/UPDATE TEMPLATE statt ADMINISTRATION (Bestandsrollen per Migration).

## Aufgaben (Reihenfolge, je mit Tests)

1. Migration Stammdaten/Asset/Absender; `OrganizerService` + Routen; Trennungstests (Leitung B liest/schreibt A
   nicht), öffentliche Abfrage; `RouteRights`, `documentation.yaml`, `api/src/organizer.tsp`.
2. Einstiegsseite `/o/$slug` (lazy, `PageHeader`, leerer Zustand, 375 px).
3. Theme im Kontext (Backend-Route, `themeScopeLogic.ts` mit Vitest, `ThemeProvider`).
4. Seite „Ausrichter“ `/organizer` (eigene Route, `SettingSection`/`SettingRow`, Theme-Formular als Baustein).
5. Absender je Ausrichter (Test je Mailart bei zwei Ausrichtern).
6. Lücken aus B4a.
7. Doku: ADR-0126, AGENTS.md, `docs/rechte.md`, Testkatalog Block B4b, Stand-Plan; Belege gegen 8141.
