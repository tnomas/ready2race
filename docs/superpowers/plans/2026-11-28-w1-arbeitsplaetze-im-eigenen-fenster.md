# Stufe W1 – Arbeitsplätze im eigenen Fenster (Stufenplan)

Spec `2026-11-28-einstellungen-und-arbeitsplaetze-design.md` 5.1 und 5.3, Plan
`2026-11-28-einstellungen-und-arbeitsplaetze.md` Stufe W1. Nur Frontend.

**Ziel:** Leitstand, Regie und Sprecher öffnen aus jedem Weg in einem eigenen, benannten Fenster (ein zweiter Klick
holt es nach vorn, ohne einen laufenden Arbeitsplatz neu zu laden) und tragen denselben Kopf: links Name und
Veranstaltung, rechts Zustand · Zahnrad · Vollbild · Schließen. Rückpfeile und `workplaceBackLink` entfallen.

## Architektur

- **Fensterlogik** (`components/workplace/workplaceWindow.ts`, rein, mit Tests): `workplaceWindowName`,
  `sameWorkplacePlace` (gleicher Pfad und gleicher Zustand „Einrichten“ ja/nein – Unterschiede innerhalb des
  Einrichtens laden nicht neu), `openWorkplace` (fragt `win.open('', name)`, setzt die Adresse nur bei neuem Fenster
  oder anderem Ort, holt nach vorn; liefert `false`, wenn der Browser kein Fenster gibt – dann läuft der Link selbst),
  `closeDecision`, `workplaceLinkProps` (Ziel-Fenster, `rel="opener"`, Klick-Handler über dem echten Link; Mittelklick
  und Tasten mit Modifikator bleiben beim Browser).
- **App-Verzeichnis** (`pages/event/eventApps.ts`): `workplaceOf(target)`, `WORKPLACE_NAME_KEYS`,
  `appSwitcherEntries(access)` (Apps mit Bereichen im Rahmen oben, Arbeitsplätze unten), `soleWorkplace(access)`
  (aus `startPageRedirect`). `workplaceBackLink` entfällt.
- **Wege:** `areaLinkProps` hängt die Fensterlogik an jedes Arbeitsplatz-Ziel (Seitenleiste, Startseite, Knöpfe im
  Rahmen). App-Umschalter mit Trennlinie „In eigenem Fenster“; Schnellsprung und Suche der Einstellungen öffnen über
  `useOpenWorkplace`; Einstellungsseite „… einrichten ↗“ als Fenster-Link; die Textlinks im Rahmen, die in den
  Leitstand springen (Wettkampf › Zeitnahme, Durchführung, Profile), ebenso. Überall dasselbe Symbol
  (`WorkplaceWindowIcon`) und der Name des Arbeitsplatzes.
- **Kopf:** `components/workplace/WorkplaceBar.tsx` mit Mittelteil für Eigenes (Szenen-Reiter, Uhr, „Als Nächstes“);
  `useWorkplaceClose` entscheidet über `closeDecision` (schließen, Startseite, Konto-Menü `UserWidget`).
  Leitstand: Uhr und Zustandsmarken aus `BoardHeader` als eigene Bausteine (Posten-Boards unverändert).

## Aufgaben

- [x] Stufenplan committen
- [x] `workplaceWindow.test.ts` rot: Name stabil je Arbeitsplatz und Veranstaltung, `sameWorkplacePlace`,
      `openWorkplace` (neues Fenster, schon dort, woanders, blockiert), `closeDecision` (aus der Hauptanwendung,
      direkt, einziger Arbeitsplatz, Neuladen), Klick-Handler (Modifikator, Mittelklick); dann grün
- [x] `eventApps.test.ts` rot: `appSwitcherEntries` (Leitung: Zeitnahme oben über Posten, unten Leitstand, Regie,
      Sprecher; Regie-Konto nur unten), `workplaceOf`, `soleWorkplace`; `workplaceBackLink`-Test weg; dann grün
- [x] Wege umstellen: `areaLinkProps`/`AreaButton`/Seitenleiste, App-Umschalter, Startseite, Schnellsprung (Bereiche
      und Einstellungs-Treffer), Einstellungsseite (Navigation, Suche), Textlinks in den Leitstand
- [x] `WorkplaceBar` + `useWorkplaceClose`; Leitstand, Regie, Sprecher umbauen; Rückpfeile weg
- [x] Tote Schlüssel und Code entfernen (`workplaceBackLink`, `event.stream.director.back`, `settings.nav.opensWindow`,
      Knöpfe „Einrichten“), i18n de/en/da
- [x] Prüfbefehle, Belege im Browser, Übergabe

## Entscheidungen

- `openWorkplace` liefert `boolean` statt `void` (Abweichung vom Plan): ohne Fenster (Popup-Sperre) darf der Klick
  nicht verschluckt werden, der echte Link übernimmt.
- Zustand „Einrichten“ als Ort: Betrieb ≠ Einrichten lädt neu (gewollt, Spec 5.1); innerhalb des Einrichtens oder
  innerhalb des Betriebs (Reiter, andere Szene) nicht.
- `WorkplaceBar` bekommt zusätzlich `children` (Mitte) und `sx`; `settings`/`fullscreen` optional, `close` ist eine
  Aktion (`button` oder `account`), weil der Leitstand der Helfer-App (`/app/timing/leitstand`) dieselbe Seite nutzt
  und dort zur Postenwahl schließt.

## Stand (28.11.2026)

Commits `483fc4191` (Plan), `ed916f0d4` (Fensterlogik), `7eb616053` (Wege, Kopf, Aufräumen). Prüfung: tsc 0,
Lint 0 Fehler/80 Warnungen, 229 Dateien/2816 Tests, Build grün.

Im Browser (Vorschau 5179, Abschlussregatta) belegt: Startseite, App-Umschalter, Einstellungsseite und Schnellsprung
tragen die Arbeitsplätze als Links mit Ziel-Fenster `r2r-<arbeitsplatz>-<veranstaltung>`, `rel="opener"`, Symbol und
Namen (Leitung); Köpfe von Leitstand, Regie, Sprecher mit derselben Reihenfolge rechts, Zahnrad schaltet
„Einrichten“/„Fertig“ bzw. öffnet den Dialog, kein Rückpfeil; „Schließen“ im direkt geöffneten Leitstand führt auf die
Startseite; Regie-Konto landet direkt in der Regie, dort Konto-Menü mit „Abmelden“; 375 px ohne Überlauf.

Nicht belegbar im Browser-Pane: echtes zweites Fenster. Der Pane gibt `window.open` nicht her (`null`) und folgt
Links mit Ziel-Fenster im selben Tab – zweiter Klick, „nach vorn holen“, kein Neuladen und „Schließen“ im aus der
Hauptanwendung geöffneten Fenster sind Handtests.
