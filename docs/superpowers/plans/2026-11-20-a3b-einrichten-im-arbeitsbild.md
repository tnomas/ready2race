# Plan A3b – Einrichten im Arbeitsbild

Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (7.5, 7.3, 7.2). ADR-0118.
Spur A: nur `frontend/` und Doku. Kein Backend, kein `api/`, keine `*.gen.ts`, keine `privileges.ts`.

## Ziel

Zeitnahme und Livestream richtet man dort ein, wo man die Wirkung sieht. Das Zahnrad dieser beiden Apps öffnet
keine Formularseite mehr, sondern schaltet ihren Vollbild-Arbeitsplatz in den Zustand **„Einrichten“**:
den Leitstand (Zeitnahme) bzw. die Regie (Livestream). Der Bereich „Szenen“ und die Zeitnahme-Fläche im ⚙
entfallen samt totem Code; alte Adressen leiten um.

## Architektur

1. **Adresse des Einrichtens.** `AreaTarget` `workplace` bekommt `setup?: true`; `areaLink` hängt dann
   `?setup=…` an (Leitstand `course`, Regie `scene`). Beide Routen lesen `setup` per `validateSearch`.
   Zeitnahme und Livestream haben `settings: {kind: 'target', …}` auf ihren Arbeitsplatz mit `setup`.
   `?settings=timing|livestream` und `?tab=settings#timing` leiten dorthin um (`settingsTargetOf`, Vitest).
2. **Leitstand › Einrichten** (`components/timing/leitstand/setup/`): eine Umschaltung in der Reiterleiste
   („Einrichten“ / „Fertig“), vier Teile in einer Unterleiste, sichtbar abgesetzt (Bauplan-Raster):
   - **Strecke:** die Posten als Bojen auf einer Bahn (Start links, Ziel rechts, Zwischenzeiten dazwischen nach
     Reihenfolge, Anzeigen unter ihrem Start). Wahl eines Wettkampfs legt die Bojen auf dessen Meter (nur
     Anzeige; Meter bleiben Eigenschaft des Wettkampfs, Sprung dorthin). Posten anlegen an der Einfügestelle
     („+“), einstellen am Posten (Name, Art, Betriebsart, gespiegelter Start, Reihenfolge ←/→, Gerät = Link
     teilen, Board öffnen, löschen); jede Änderung speichert sofort. Reine Logik `courseLayout.ts` (Vitest).
   - **Abläufe:** je Zeitnahmetyp ein Ablaufband Countdown → Start → Zwischenzeit → Ziel (+ Fehlstart), die vier
     wirksamen Töne an ihrer Stelle mit ▶ (`resolvedToneSet`, `playToneSequence`). Bearbeiten über die
     vorhandenen Dialoge (Typ, Ton-Satz); Ton-Sätze als Leiste darüber. Logik `timingFlow.ts` (Vitest).
   - **Profile:** der vorhandene Zeitnahmeprofil-Baum (je Wettkampf wirksam, abweichen).
   - **Grundlagen:** System, Genauigkeit, manueller Stempel, RaceClocker-Rennen + Abruf, Dateiformate als
     `SettingRow`s, sofort gespeichert.
3. **Zweite Schreibstelle** `components/event/timing/timingConfigWrite.ts`: `writeTimingConfig(eventId, patch)`
   liest frisch (`getEventTimingConfig`), ersetzt nur den Patch, normalisiert (System-Regeln des alten Formulars)
   und schreibt; Warteschlange je Veranstaltung. Einziger Aufrufer von `updateEventTimingConfig`
   (Grundlagen und Startbildschirm-Dialog). `EventTimingConfig.tsx` und `eventTimingConfigForm.ts` entfallen.
4. **Regie › Einrichten:** Umschalter im Kopf. Szenen anlegen („+“ an den Szenen-Reitern), Name/Hintergrund/
   Chroma/Sicherheitsabstand an der Szene, löschen; Grafiken wählt man **in der Vorschau** (Platz-Raster über
   dem Programmbild) oder in der Liste und stellt sie in einer Karte daneben ein (an/aus, Platz, Größe,
   typspezifisch) – jede Änderung speichert sofort nur diese Grafik (`updateStreamSceneGraphics` nimmt Teilmengen).
   Probemodus bleibt derselbe Bildschirm. `StreamScenesPanel`, `EventStreamScenesPage`, `StreamSceneDialog`,
   `StreamGraphicConfigDialog`, Route `streamScenes` (→ Umleitung `streamPanel?setup=scene`) entfallen.
   Livestream hat dann nur den Bereich „Regie“: Rückweg aus der Regie wie beim Dashboard (ohne Pfeil, wenn die
   Startseite ohnehin wieder hinleitet).
5. **Einstellungsfläche:** Entwürfe → beim Schließen und beim Reiterwechsel **warnen** (Rückfrage „Verwerfen /
   Weiter bearbeiten“), Register `useSettingsDraft` im Kontext. `SettingSection` flacht Fragmente ab
   (`flattenChildren`, Vitest) und setzt „Erweitert“ sichtbar ab (Linie links, Tönung).
6. **Planung:** Hinweis „Tage einrichten ⚙“ über der Wettkampfliste für wen das ⚙ Planung ändern darf.

## Aufgaben

1. Plan (dieses Dokument).
2. `timingConfigWrite.ts` + Test; Startbildschirm-Dialog umstellen.
3. `flattenChildren` + Test, `SettingSection.advanced`; Entwurfs-Warnung in der Fläche; Planungs-Hinweis.
4. Adressen: `setup` an Arbeitsplätzen, `settingsTargetOf`, Umleitungen, Tests in `eventApps.test.ts`/
   `appSettingsLogic.test.ts`.
5. Livestream-Einrichten in der Regie; alter Ort weg.
6. Leitstand-Einrichten (Strecke, Abläufe, Profile, Grundlagen); Posten-Reiter ohne Anlegen/Ändern; alter Ort weg.
7. ADR-0118, Testkatalog Block A3b, Übergabe.

Prüfen: `npx tsc -p tsconfig.app.json --noEmit`, `npm run lint`, `npm test`, `npm run build`; Ansicht in der App
(Admin, Wettkampfleitung, Zeitnahme, Regie; 375 px).
