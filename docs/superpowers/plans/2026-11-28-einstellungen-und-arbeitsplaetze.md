# Einstellungen auf einer Seite, Arbeitsplätze im eigenen Fenster – Umsetzungsplan

> **Für ausführende Agenten:** Jede Stufe unten ist ein Auftrag. Die Stufe schreibt zuerst ihren eigenen knappen
> Stufenplan (`docs/superpowers/plans/2026-11-28-<stufe>-<thema>.md`, Aufgaben mit Tests als Checkboxen), setzt
> test-getrieben um und wird danach unabhängig geprüft. Dieser Plan legt fest, was zwischen den Stufen gilt.

**Ziel:** Die Einstellungen einer Veranstaltung liegen auf einer Seite mit Navigation, kompakten Zeilen, Listen als
Unterseiten, Suche und einem Speicherverhalten; Leitstand, Regie und Sprecher öffnen im eigenen Fenster und tragen
denselben Kopf mit dem Zahnrad oben rechts.

**Architektur:** Nur Frontend. Welche Abschnitte es gibt, wer sie sieht und ändert, bleibt im App-Verzeichnis
(`pages/event/eventApps.ts`); die Seite, die Navigation, die Suche und die Wege in die Arbeitsplätze fragen dessen
Funktionen. Geschrieben wird weiter über `writeEventSettings` und die bestehenden Schreibstellen. Entscheidungen
stehen als reine Logik in `*Logic.ts` mit Vitest.

**Technik:** React 18, TypeScript strikt, MUI 6, TanStack Router (code-basiert, `routes.tsx`), i18next (de/en/da),
Vitest.

**Spec:** `docs/superpowers/specs/2026-11-28-einstellungen-und-arbeitsplaetze-design.md` – jede Stufe liest sie ganz.

## Für alle Stufen

- Kein neues Recht, kein neuer Endpunkt, keine Migration, keine Änderung an `documentation.yaml` oder Backend.
- Ein Schalter ist höchstens 72 px hoch; ein Abschnitt bei 1440 × 900 höchstens anderthalb Bildschirme; keine
  Tabelle in einer Zeile.
- Der Satz einer Einstellung hat höchstens 90 Zeichen (Deutsch) und nennt weder „Server“ noch Feldnamen.
- Ein Speicherverhalten: sofort; Text-, Zahl- und Datumsfelder beim Verlassen oder mit Enter, Esc verwirft. Kein
  Knopf „Übernehmen“, kein eigener Speichern-Knopf in Einstellungen.
- Jede Einstellung hat genau einen Ort. Jeder Umzug entfernt den alten Ort samt totem Code, i18n-Schlüsseln, Tests.
- Alte Adressen leiten weiter: `/event/$eventId/setup`, `?settings=<app>[.<abschnitt>][&pane=device]`,
  `?tab=stations`.
- Keine Rolle verliert einen Weg zu einer Einstellung, die sie heute erreicht.
- i18n in de, en und da; `npm run lint` bleibt bei 0 Fehlern; kein `any`.
- Sichtbarkeit einer App nur über `isAppActive`/`isAppIdActive`; Rechte nur über das App-Verzeichnis.

## Worauf die Prüfung besonders achtet

1. **Rolle erreicht ihre Einstellung nicht mehr:** Kasse (nur „Kasse“), Beobachter (nur lesend), ein Konto nur an
   einer Veranstaltung, Materialanbieter (OWN), Sprecher ohne jeden Abschnitt – erwartet: dieselben Abschnitte und
   dieselbe Lesesicht wie vor dem Umbau, ohne 403 beim Öffnen.
2. **Speichern beim Verlassen:** Feld unverändert verlassen (kein Schreiben), mit Esc verlassen (kein Schreiben),
   Wert vom Server abgelehnt (Eingabe bleibt, Fehler mit Grund), Abschnitt gewechselt, während ein Feld den Fokus
   hat (genau ein Schreiben, kein Verlust), zwei Felder schnell nacheinander (Reihenfolge je Feld).
3. **Tiefe Links:** Abschnitt, den die Person nicht sieht; Abschnitt einer abgeschalteten App; unbekannte Kennung;
   alte `?settings=`-Links aus Lesezeichen und aus Mails – erwartet: erster sichtbarer Abschnitt bzw. Startseite,
   nie eine leere Seite.
4. **Arbeitsplatz ohne öffnendes Fenster:** direkt per Adresse geöffnet, nach Neuladen, als einziger Arbeitsplatz
   einer Person, zweiter Klick aus der Hauptanwendung bei laufendem Leitstand – erwartet: „Schließen“ führt
   irgendwohin Sinnvolles, kein drittes Fenster, kein Neuladen eines laufenden Arbeitsplatzes.
5. **Schmale Breite (375 px):** Navigation als erste Ebene, Abschnitt als zweite, Gruppen mit drei Feldern brechen
   um, lange Bezeichnungen schieben das Bedienelement nicht aus dem Bild.

---

## Stufe E1 – Kompakte Zeilen, ein Speicherverhalten

Wirkt sofort in der bestehenden Seitenfläche und auf „Veranstaltung einrichten“; der Ort ändert sich noch nicht.

**Dateien:** `components/ui/SettingRow.tsx`, `components/ui/SettingSection.tsx`, neu `components/ui/SettingGroup.tsx`
und `components/ui/SettingInfo.tsx` (Export über `@components/ui`), `components/event/settings/EventSettingFields.tsx`,
`RaceOfficeSettings.tsx`, `components/event/liveDashboard/CheckSeverityPanel.tsx`, neu
`components/event/settings/inputCommitLogic.ts`, `registrationPeriodLogic.ts`, je mit Test; `i18n/*/translations.json`.

**Erzeugt für die Folgestufen:**
- `SettingRow` (Props wie heute; `affects` und `more` erscheinen im Info-Popover `SettingInfo`, nicht mehr als
  Markenreihe; `stacked` bleibt für breite Bedienelemente).
- `SettingGroup({title?: string, children})`: umrandete Fläche, Zeilen durch Linien getrennt.
  `SettingSection` nimmt Gruppen und einzelne Zeilen als Kinder; `advanced` bleibt.
- `commitDecision(draft: string, stored: string, key: 'blur' | 'enter' | 'escape'): 'save' | 'reset' | 'none'`.
- `registrationPeriodSummary(input: {from?: string; to?: string; lateTo?: string}, now: Date): {key: string;
  params: Record<string, string>}` für den abgeleiteten Satz der Gruppe „Meldezeitraum“.
- Gruppen im Regattabüro: Meldezeitraum (drei Felder nebeneinander, Satz darunter), Zahlungsziele (zwei Felder),
  Aktualisierung (Schalter und Takt in einer Zeile).

**Tests:** `inputCommitLogic.test.ts` (unverändert → `none`; geändert + blur/enter → `save`; escape → `reset`),
`registrationPeriodLogic.test.ts` (vor Beginn, offen, Nachmeldung, geschlossen, ohne Werte, Schluss vor Beginn).
Die Schlüssel `settings.row.apply` und der Knopf „Prüfungen speichern“ sind entfernt; `useSettingsDraft` hat keinen
Aufrufer mehr und entfällt samt Rückfrage.

**Abnahme im Browser:** Zeile eines Schalters ≤ 72 px (messen), Abschnitt „Meldungen“ ohne die Liste ≤ ein
Bildschirm; Feld verlassen speichert einmal, Esc keinmal (Netzwerk-Liste); abgelehnter Wert bleibt stehen.

## Stufe E2 – Einstellungsseite, Umzug, Listen-Unterseiten

**Dateien:** `pages/event/eventApps.ts` (+ Test), `routes.tsx`, neu `pages/event/EventSettingsPage.tsx`,
`pages/event/eventSettingsPageLogic.ts` (+ Test), neu `components/event/settings/SettingsNav.tsx`,
`SettingsListPage.tsx`, bestehende Abschnitte (`RaceOfficeSettings.tsx`, `AppSettingsContent.tsx`,
`EventAppsSection.tsx`, Inhalte der `EventSetupPage.tsx`), `components/appbar/AppSettingsButton.tsx`; entfernt:
`components/appbar/AppSettingsSheet.tsx`, `appSettingsContext.ts`, `pages/event/EventSetupPage.tsx`, der
Seitenflächen-Teil von `appSettingsLogic.ts` (die Übersetzung alter `?settings=`-Werte bleibt als Weiterleitung).

**Erzeugt:**
- `SettingsSectionId` erweitert um `'basics' | 'publication' | 'apps' | 'providers' | 'team' | 'device'`.
- `settingsNav(access: EventAppAccess): SettingsNavGroup[]` mit
  `SettingsNavGroup = {id: 'event' | EventAppId | 'workplaces' | 'device'; labelKey: string; entries:
  SettingsNavEntry[]}` und `SettingsNavEntry = {kind: 'section'; id: SettingsSectionId; editable: boolean;
  readOnlyNoteKey?: string} | {kind: 'workplace'; workplace: 'leitstand' | 'director'; labelKey: string}`.
  Enthält nur, was die Person sieht; leere Gruppen fehlen.
- `resolveSettingsSection(requested: unknown, access): SettingsSectionId | null` (`null` ⇒ Startseite),
  `settingsLinkFor(eventId: string, place: EventPlace | null, access): CrumbLink | null` (`null` ⇒ kein Zahnrad),
  `legacySettingsRedirect(search): CrumbLink | null`.
- Routen `/event/$eventId/settings`, `/settings/$section`, `/settings/$section/$list`; Rückweg über `?from=`.
- Listen-Unterseiten für Tage, Wertungskategorien, Bedingungen, Export-Mappe, Dokumente, Team, Anbieter; im
  Abschnitt je eine Zeile mit Zustand in Worten (reine Logik `settingsListSummary…` mit Test) und „Bearbeiten“.
- Was `useAppSettings().notifyChanged`/`close` heute leisten, übernimmt ein Kontext der Seite.

**Tests:** `eventApps.test.ts` (Navigation je Rolle: Leitung alles; Kasse nur Kasse; Beobachter lesend; Konto nur
an der Veranstaltung; abgeschaltete App fehlt; Einträge „einrichten ↗“ nur mit UPDATE TIMING/STREAM),
`eventSettingsPageLogic.test.ts` (Auflösen, Weiterleitungen aller alten Adressen, unbekannte und verbotene
Abschnitte).

**Abnahme im Browser:** mit den Rollen-Konten Leitung, Kasse, Beobachter, nur-DM: Navigation, ein Schreiben je
Abschnitt, alte Adressen; Abschnittslängen gemessen; 375 px.

## Stufe E3 – Katalog, Suche, Texte

**Dateien:** neu `components/event/settings/settingsCatalog.ts`, `settingsSearchLogic.ts` (+ Tests),
`components/appbar/QuickJump.tsx`, `EventSettingsPage.tsx`, `i18n/*/translations.json`, neu
`i18n/settingsTexts.test.ts`.

**Erzeugt:** `SETTINGS_CATALOG: readonly {id: string; section: SettingsSectionId; labelKey: string; effectKey:
string; keywords?: readonly string[]}[]` (jede Einstellung einmal; die Zeilen beziehen Bezeichnung und Satz von
dort), `searchSettings(query: string, visible: readonly SettingsSectionId[], t): SettingsHit[]`
(Groß/Klein und Umlaute egal, Treffer in Bezeichnung vor Satz vor Stichwort), Suchfeld im Kopf der Seite, Treffer
öffnet `…/settings/$section?focus=<id>` und hebt die Zeile hervor; der Schnellsprung bietet dieselben Treffer.

**Tests:** Suche (Treffer, Rangfolge, nur sichtbare Abschnitte, leere Eingabe); `settingsTexts.test.ts`: kein Satz
unter `settings.*` enthält „Server“, kein deutscher Satz ist länger als 90 Zeichen, jeder Katalogeintrag hat seine
Schlüssel in de, en, da.

## Stufe E4 – Ausrichter in drei Seiten

**Dateien:** `pages/organizer/OrganizerSettingsPage.tsx` (geteilt), neu `OrganizerAppearancePage.tsx`,
`OrganizerMailsPage.tsx`, `routes.tsx`, `components/sidebar/managementNavLogic.ts` (+ Test),
`pages/organizer/organizerSettingsLogic.ts`, Vorlagen-Seite (Reitername), `i18n/*`.

**Erzeugt:** `/organizer` „Stammdaten & Absender“, `/organizer/appearance` „Erscheinungsbild“, `/organizer/mails`
„Mailvorlagen“ (nur mit UPDATE TEMPLATE); Menüname gleich Überschrift; Zeilen und Speicherverhalten aus E1;
Feldbeschriftung und Adresse je einmal; Reiter „Vorgaben für alle Veranstaltungen“.

## Stufe W1 – Arbeitsplätze im eigenen Fenster

**Dateien:** neu `components/workplace/WorkplaceBar.tsx`, `components/workplace/workplaceWindow.ts` (+ Test),
`pages/event/eventApps.ts` (+ Test), `components/appbar/AppSwitcher.tsx`, `pages/event/EventStartPage.tsx`,
`components/appbar/QuickJump.tsx`, Kopf von Leitstand, Regie (`components/event/stream/director/…`) und
`pages/speaker/SpeakerBoardPage.tsx`, `components/appbar/AppSettingsButton.tsx`.

**Erzeugt:**
- `workplaceWindowName(workplace: EventWorkplace, eventId: string): string`,
  `openWorkplace(link: {href: string}, name: string, win?: Pick<Window, 'open'>): void` (fragt erst nach dem
  benannten Fenster, setzt die Adresse nur, wenn es neu ist oder woanders steht, holt es nach vorn),
  `closeDecision(input: {hasOpener: boolean; named: boolean; soleWorkplace: boolean}): 'close' | 'startPage' |
  'account'`.
- `WorkplaceBar({title, eventName, status?, settings: {active: boolean; onToggle: () => void; label: string},
  fullscreen?, close})`: links Name und Veranstaltung, rechts Zustand, Zahnrad, Vollbild, Schließen.
- App-Umschalter mit Trennlinie „In eigenem Fenster“; Arbeitsplätze als Links mit ↗ und Namen des Arbeitsplatzes;
  dasselbe auf der Startseite und im Schnellsprung. `workplaceBackLink` und der Rückpfeil entfallen. In der
  Kopfleiste der Hauptanwendung führt kein Zahnrad mehr in einen Arbeitsplatz.

**Tests:** `workplaceWindow.test.ts` (Name stabil je Arbeitsplatz und Veranstaltung; `closeDecision` für geöffnet
aus der Hauptanwendung, direkt aufgerufen, einziger Arbeitsplatz; `openWorkplace` setzt die Adresse nicht, wenn das
Fenster schon dort steht), `eventApps.test.ts` (welche Einträge im Umschalter als Arbeitsplatz gelten).

## Stufe W2 – Zeitnahme ohne Zwischenseite

**Dateien:** `pages/event/eventApps.ts` (+ Test), `routes.tsx`, Seitenleiste der Veranstaltung, die heutige
Posten-Fläche (`?tab=stations`), `components/timing/leitstand/LeitstandDevicesTab.tsx`, neu
`pages/timing/TimingStationsPage.tsx` (Posten-Seite im Kleid der Arbeitsplätze), `i18n/*`.

**Erzeugt:** Die App „Zeitnahme“ hat keine Bereiche im Rahmen; Einstieg ist der Leitstand (UPDATE TIMING) bzw. die
Posten-Seite (nur APP_TIMING), beide als Arbeitsplatz im eigenen Fenster. Erfassung öffnen, Teilen und „Mobile
Erfassung“ liegen im Leitstand unter „Geräte“. `?tab=stations` leitet weiter. Einträge „Zeitnahme einrichten ↗“ und
„Livestream einrichten ↗“ auf der Einstellungsseite öffnen den Arbeitsplatz im Zustand „Einrichten“.

**Tests:** `eventApps.test.ts` (Einstieg je Recht, Weiterleitung, kein Bereich der Zeitnahme im Rahmen,
Startseiten-Weiterleitung für Konten mit nur einem Arbeitsplatz).

## Abschluss

ADR-0131 (Einstellungen der Veranstaltung auf einer Seite; ersetzt in ADR-0116 Seitenfläche und „Übernehmen“) und
ADR-0132 (Arbeitsplätze im eigenen Fenster; ersetzt in ADR-0112/0118 Rückwege und Zahnrad der Kopfleiste), Index,
`AGENTS.md` Abschnitte 2, 5, 12, Block im Testkatalog, Stand-Dokument. Danach Prüfung über den ganzen Zweig und ein
Durchlauf im Browser mit den Rollen-Konten gegen die Abnahme der Spec (Abschnitt 8).
