# Stufe W2 – Zeitnahme ohne Zwischenseite – Stufenplan

Stand 28.11.2026. Spec `2026-11-28-einstellungen-und-arbeitsplaetze-design.md` 5.1–5.3, 6, 8; Gesamtplan
`2026-11-28-einstellungen-und-arbeitsplaetze.md`, Stufe W2.

**Ziel:** Die App „Zeitnahme“ hat im Rahmen keine Bereiche mehr. Wer den Leitstand bedient (UPDATE TIMING), steigt
im Leitstand ein; dort liegen unter „Geräte“ Erfassung öffnen, Teilen und „Mobile Erfassung“. Wer nur Posten
besetzt (APP_TIMING ohne UPDATE TIMING), steigt auf der Posten-Seite ein – einem Arbeitsplatz im eigenen Fenster
mit dem Kopf `WorkplaceBar`. `?tab=stations` leitet weiter.

**Architektur:** Wer welchen Einstieg hat, steht nur im App-Verzeichnis (`pages/event/eventApps.ts`). Die
Zeitnahme bekommt zwei Bereiche, beide Arbeitsplätze: `leitstand` (UPDATE TIMING) und `stations` (APP_TIMING ohne
UPDATE TIMING). Damit fällt sie im Umschalter von selbst unter „In eigenem Fenster“, die Seitenleiste entfällt (kein
Bereich im Rahmen), Startseite und `soleWorkplace` rechnen ohne Sonderfall.

## Entscheidungen

1. `EventWorkplace` um `'stations'` erweitert (Name „Posten“, `workplace.names.stations`). Adresse
   `/event/$eventId/timing/stations` (statisches Segment vor `$stationId`, wie `leitstand`; Kennungen sind UUIDs).
   Der Bereich trägt `also: [{segment: 'timing'}]` wie der Leitstand, damit „nicht aktiviert“ greift.
2. Sichtbar ist der Bereich `stations` nur **ohne** UPDATE TIMING: Wer den Leitstand hat, findet dieselben Wege
   dort unter „Geräte“ – zwei Einträge für dasselbe wären die Zwischenebene, die wegfallen soll. Die Route selbst
   lässt beide Rechte zu (direkter Aufruf, alte Lesezeichen).
3. Der Bereich `mobileCapture` entfällt (er war die letzte Spur der Zeitnahme im Rahmen). Das Ziel
   `{kind: 'external', external: 'mobileCapture'}` bleibt und ist der Weg auf der Posten-Seite und im Leitstand ›
   Geräte, nur mit APP_TIMING (wie bisher der Bereich).
4. Ein Baustein `components/timing/StationCaptureList.tsx` für beide Orte: je Posten Erfassung öffnen,
   Startbildschirm (START/ANZEIGE), Board-Adresse kopieren, Teilen (nur UPDATE TIMING, `TimingStationShareDialog`).
   `TimingStationPanel` und `TimingStationTable` (nur von der Zwischenseite benutzt) entfallen.
5. Weiterleitung `?tab=stations` über `timingStationsLink(eventId, access)` im App-Verzeichnis: Einstieg der
   sichtbaren Zeitnahme (Leitstand mit `?tab=devices`, sonst Posten-Seite), ohne Zeitnahme die Startseite. Dieselbe
   Funktion ist das Ziel von „Zurück“ auf dem Erfassungsboard (bisher `?tab=stations`).
6. Der Leitstand liest `?tab=` (`overview|times|results|devices`, unbekannt ⇒ Übersicht) als Anfangsreiter;
   Reiterwechsel schreiben die Adresse nicht (Reiter sind Bewegung im Arbeitsplatz, `sameWorkplacePlace`).
7. „Deine Apps“ → „Apps“ (de/en/da, `apps.start.appsLabel`).

## Stellen, an denen ein neuer `EventWorkplace` ankommt

`areaLink` (switch), `WORKPLACE_NAME_KEYS` (Record, Typ erzwingt), `settingsNav` (nimmt nur `leitstand`/`director`
als „… einrichten ↗“ – Typwächter statt `!== 'speaker'`), `workplaceWindowName`, `useWorkplaceClose`,
`useOpenWorkplace`, `areaLinkProps`, `quickJumpWorkplace`, `AppSwitcher`, `AppAreaNav` (generisch).

## Aufgaben

- [ ] Stufenplan committen.
- [ ] `eventApps.test.ts` rot: Einstieg je Recht (Leitung/Job Zeitnahme → Leitstand, nur APP_TIMING → Posten), kein
      Bereich der Zeitnahme im Rahmen (`appSwitcherEntries.apps` ohne `timing`, `locateInEvent` mit `?tab=stations`
      ⇒ `null`), Weiterleitung `timingStationsLink` (Leitstand › Geräte, Posten, Startseite für Kasse/Beobachter),
      `startPageRedirect`/`soleWorkplace` für ein Konto mit nur der Zeitnahme, Umschalter-Gruppen; `EventTabKey` ohne
      `stations`. `leitstandTabs.test.ts`: `parseLeitstandTab`.
- [ ] Verzeichnis umbauen, Routen (`/timing/stations`, `?tab=` am Leitstand, Weiterleitung `?tab=stations`).
- [ ] `StationCaptureList`, Posten-Seite `pages/timing/TimingStationsPage.tsx`, Leitstand › Geräte ergänzt;
      Zwischenseite, `TimingStationPanel`, `TimingStationTable`, `apps.stations.*`, `apps.areas.mobileCapture` weg;
      Erfassungsboard „Zurück“ → `timingStationsLink`.
- [ ] Texte: Hinweise, die auf „Zeitnahme › Posten“ oder die Seitenleiste zeigen; „Deine Apps“.
- [ ] Prüfbefehle; Belege im Browser; Übergabe.
