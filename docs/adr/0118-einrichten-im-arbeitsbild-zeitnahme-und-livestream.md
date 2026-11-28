# ADR-0118: Zeitnahme und Livestream richtet man in ihrem Arbeitsplatz ein, nicht in einer Formularfläche

- Status: angenommen; in einem Punkt ersetzt durch ADR-0132 (das Zahnrad der Kopfleiste als Weg ins „Einrichten“; der Zustand „Einrichten“ selbst gilt weiter)
- Datum: 2026-11-20
- Bereich: frontend

## Kontext

ADR-0116 gab jeder App ein Zahnrad mit einer Seitenfläche. Für Zeitnahme und Livestream blieb das ein Formular
neben dem Bild: die Zeitnahme-Konfiguration als breite Fläche, der Livestream als eigener Bereich „Szenen“ mit
Karten und Dialogen. Der Besitzer verlangte, mutig zu sein und das Einrichten „in die App selbst“ zu ziehen
(Design 7.5): Man stellt am Gegenstand ein und sieht die Wirkung sofort. Zudem schrieben zwei Stellen die
Zeitnahme-Konfiguration aus ihrem eigenen Ladestand und setzten einander still zurück.

## Entscheidung

- Das Zahnrad von Zeitnahme und Livestream ist ein **Zustand des Arbeitsplatzes** („Einrichten“), keine Fläche:
  `AppSettings.kind = 'target'` auf `{kind: 'workplace', setup: true}`; die Adresse trägt ihn
  (`/timing/leitstand?setup=course|flows|profiles|basics`, `/streamPanel?setup=scene`). `?settings=timing|livestream`
  und `?tab=settings#timing` führen dorthin (`settingsWorkplaceTarget`, `legacySettingsTarget`).
- **Leitstand › Einrichten:** Strecke (Posten als Bojen auf der Bahn; anlegen an der Einfügestelle, einstellen am
  Posten), Abläufe (Zeitnahmetyp als Band Countdown → Start → Zwischenzeit → Ziel, Fehlstart als Abzweig, an jeder
  Stelle der aufgelöste Ton zum Anhören), Profile (Zeitnahmeprofil-Baum), Grundlagen (Zeilen nach ADR-0116).
  Meter bleiben Eigenschaft des Wettkampfs; die Strecke zeigt sie nur.
- **Regie › Einrichten:** Szenen anlegen, umbenennen, Hintergrund, löschen; Grafiken wählt man in der Vorschau
  (Platz-Raster über dem Programmbild) oder in der Liste und stellt sie daneben ein; der Probemodus ist derselbe
  Bildschirm. Jede Änderung schreibt sofort genau diese Grafik bzw. Szene.
- Der Bereich „Szenen“ und die Zeitnahme-Fläche entfallen. Die Posten-Liste bleibt als Ort zum Öffnen und Teilen.
- **Eine Schreibstelle je Konfiguration:** `writeTimingConfig` (frisch lesen, Patch, Warteschlange je Veranstaltung)
  neben `writeEventSettings`; beide teilen `keyedQueue`. Kein anderer Aufrufer von `updateEventTimingConfig`.
- **Entwürfe in der Seitenfläche** werden nicht still verworfen: Felder mit „Übernehmen“ melden sich
  (`useSettingsDraft`), Schließen und Reiterwechsel fragen „Verwerfen / Weiter bearbeiten“.
- `SettingSection` löst Fragmente auf (`flattenChildren`) und setzt „Erweitert“ sichtbar ab.

## Verworfene Alternativen

- Seitenfläche über Leitstand bzw. Regie: wieder ein Formular neben dem Bild.
- Meter am Posten auf der Strecke ändern: sie gehören dem Wettkampf; ein zweiter Schreibort bräche ADR-0116.
- Eigener Ton-Editor im Ablauf: der Ton-Satz-Dialog kann es; zwei Editoren wären Dopplung.
- Entwürfe halten statt warnen: sie lebten unsichtbar über das Schließen hinaus, und beim Öffnen stünde ein Wert,
  der nicht gilt. Speichern beim Verlassen: Datumsfelder verlieren den Fokus beim Öffnen des Pickers.
- Speichern je Szene mit Knopf: die Wirkung soll man beim Einstellen sehen.

## Konsequenzen

- Einrichten wirkt sofort, auch auf eine gesendete Szene; die Regie sagt das in einem Band und verweist auf den
  Probemodus.
- Wer nur Livestream bedient, hat keinen Zurück-Pfeil in der Regie (die Startseite leitete gleich zurück).
- Mit B3 ändert sich nur, wer das Einrichten sieht (`visible` der Ziele in `eventApps.ts`) und welche Endpunkte die
  Schreibstellen rufen.

## Quellen

- Commits: Plan `a664d129`, `fabc99a0` (Schreibstelle Zeitnahme), `e85c1b1b` (Entwürfe, Erweitert, Tage),
  `9463da58` (Livestream), `319a8f70` (Leitstand), `5240463c` (Ladefehler)
- Specs: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (7.5),
  `docs/superpowers/plans/2026-11-20-a3b-einrichten-im-arbeitsbild.md`
- Verwandte ADRs: ADR-0112, ADR-0116, ADR-0117
