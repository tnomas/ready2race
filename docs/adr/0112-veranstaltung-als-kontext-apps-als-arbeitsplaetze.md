# ADR-0112: Veranstaltung als Kontext, Apps als Arbeitsplätze

- Status: angenommen (ersetzt in ADR-0103 das Bereichsmodell, den Veranstaltungsblock der Seitenleiste und die Rückwege nach „Betrieb"; Suchparameter, Seitenkopf und Schnellsprung aus ADR-0103 gelten weiter; ersetzt ADR-0093, den Reiter „Betrieb“; die Rückwege der Arbeitsplätze und ihr Öffnen im selben Fenster ersetzt ADR-0132)
- Datum: 2026-11-14
- Bereich: frontend

## Kontext

In der Veranstaltung zeigte die Seitenleiste 20 Einträge: zehn globale oben, darunter zehn Bereiche nach Lebenszyklus;
„Rechnungen" stand doppelt. Die Verwaltung merkte sich keine Veranstaltung, nach jedem Laden von `/` landete man auf
einer Übersicht ohne Veranstaltung. „Betrieb" war eine Kachelseite ohne Zustand, deren Kacheln am Universal-Leserecht
READ EVENT hingen (jeder Job sah fast jede Kachel, der Job Zeitnahme aber nicht seine eigene). Der Materialanbieter
arbeitete außerhalb der Veranstaltung. Der Besitzer wollte, dass man in einer Veranstaltung „drin" ist und dort in
„Apps" arbeitet, die sauber miteinander verdrahtet sind (Design `2026-11-14-apps-einstellungen-ausrichter-design.md`,
Abschnitte 4 und 5).

## Entscheidung

- **Die Veranstaltung ist der Ort.** Die Kopfleiste zeigt links „Veranstaltung ▾" (wechseln, alle Veranstaltungen,
  Verwaltung) und ab zwei Apps „App ▾"; rechts das Zahnrad der geöffneten App. Die zuletzt geöffnete Veranstaltung merkt
  sich das Gerät (`utils/navigation/lastEvent.ts`, Schlüssel `admin.lastEvent`, Speicherfehler werden geschluckt), und
  zwar erst, wenn der Server sie geliefert hat; `/` und die Anmeldung führen dorthin, bei 403/404 vergisst die Seite sie
  und führt in die Liste. Der Wechsel in eine andere Veranstaltung bleibt im Bereich der offenen App
  (`switchEventLink`).
- **Das App-Verzeichnis ist die eine Wahrheit** (`frontend/src/pages/event/eventApps.ts`): neun Apps (Regattabüro,
  Schiedsrichter, Zeitnahme, Anzeigen, Sprecher, Livestream, Helfer, Materialvermietung, Verein) mit höchstens fünf
  Bereichen, je Bereich Ziel und Sichtbarkeit, je App das Zahnrad-Ziel. Seitenleiste, Umschalter, Startseite,
  Schnellsprung, Breadcrumbs (`useEventAreaCrumb`) und die Rückwege der Vollbild-Arbeitsplätze (`workplaceBackLink`)
  fragen dort. `isAppActive` ist die Stelle für die Aktivierung je Veranstaltung (Stufe C1).
- **Adressen bleiben flach.** Ein Bereich zeigt auf einen `?tab=` der Veranstaltungsseite, eine Unterseite
  (`liveDashboard`, `info`, `streamScenes`, `material`), einen Vollbild-Arbeitsplatz (Leitstand, Regie, Sprecher-Board)
  oder eine fremde Oberfläche (Helfer-App, Flotte). Welche App offen ist, leitet `locateInEvent` aus der Adresse ab:
  die erste sichtbare App in Verzeichnis-Reihenfolge, deren Bereich die Adresse trägt.
- **Startseite statt Übersicht und Betrieb:** `/event/$eventId` ohne Reiter zeigt je eigener App Zustand
  (`eventAppStatus.ts`, nur aus bestehenden Endpunkten) und die häufigste Handlung (`appPrimaryArea`). Wer genau eine
  App hat, landet in ihr (`startPageRedirect`) – außer deren Einstieg ist eine fremde Oberfläche (Helfer-App mit eigener
  Sitzung): dann bleibt die Startseite mit dem Knopf. Die Seitenleiste zeigt in der Veranstaltung nur die Bereiche der
  geöffneten App, auf der Startseite keine; die globalen Einträge stehen nur außerhalb („Verwaltung").
- **Sichtbarkeit in A1:** heutige Privilegien, aber mit dem Recht, das den Job kennzeichnet (BOARD, STREAM,
  LIVE_DASHBOARD, APP_TIMING, REGISTRATION, INVOICE, MATERIAL) bzw. UPDATE EVENT für die Wettkampfleitung — nicht mit
  READ EVENT. Die Routen-Wächter bleiben unverändert: Unterseiten mit eigener Route (Wettkampf, Tag, Boards, Szenen, …)
  bleiben per Adresse erreichbar. Die Reiter der Veranstaltungsseite (`?tab=`) zeigt dagegen nur, wer den Bereich sieht;
  reine Lesesichten ohne eigenen Bereich entfallen damit (siehe Konsequenzen).
- **Alte Adressen leiten um:** `?tab=general|betrieb` → Startseite, `/material/event/$id` → `/event/$id/material`;
  Unangemeldete bekommen auf `/event/$id` die öffentliche Seite `/results/event/$id`.
- **Verdrahtung:** Sprünge in die Helfer-App schreiben die Veranstaltung in deren Gerätegedächtnis (`eventId`,
  `appMemory.ts`), Leitstand, Regie und Posten-Erfassung führen zurück in ihre App, das Sprecher-Board auf die Startseite.

## Verworfene Alternativen

- **Ein Pfadsegment je App** (`/event/$id/app/zeitnahme/…`): bräche jeden gespeicherten Link auf einen Bereich und
  verdoppelte die Routen der Unterseiten; die App lässt sich aus der Adresse eindeutig ableiten.
- **Umsortieren der Seitenleiste** (Ansatz A im Design): löst die Dopplung, nicht „in der Veranstaltung sein".
- **Eine Seitenleiste mit allen Apps auf der Startseite:** wäre die alte Liste unter neuem Namen; die Startseite ist
  der Ort, an dem man die Apps sieht, der Umschalter der Weg zwischen ihnen.
- **READ EVENT als Sichtbarkeitsrecht der Apps:** jeder Job sähe Regattabüro, Anzeigen, Livestream und Helfer; der
  Umschalter wäre für niemanden verzichtbar.
- **Gemeinsamer Speicherschlüssel mit der Helfer-App:** Ein Blick in eine andere Veranstaltung am Verwaltungsrechner
  hätte die Helfer-App auf demselben Gerät umgestellt; die Veranstaltung reist nur beim Sprung mit.

## Konsequenzen

- Neue Bereiche, Apps oder Sichtbarkeitsregeln entstehen nur in `eventApps.ts` (Test `eventApps.test.ts` prüft die
  Rollen und die Übersetzungen). Die Veranstaltungsseite rendert je `?tab=` ein Panel; ein Reiter ohne Bereich ist
  nur als Zahnrad-Ziel erlaubt (heute `settings`).
- Der Bereich „Meldungen" des Regattabüros trägt zwei Unteransichten (Meldungen, Teilnehmende) als Reiter im Bereich.
- Schiedsrichter, Meldestelle, Kasse sehen das Regattabüro nur mit ihren Bereichen bzw. gar nicht. Per Adresse
  erreichbar bleiben die Unterseiten, die die Wächter erlauben, nicht aber die Reiter: Zeitplan, Wettkämpfe und
  Ergebnisse als Lesesicht entfallen für Schiedsrichter, Sprecher, Regie, Zeitnahme, Meldestelle und Kasse (die
  öffentliche Seite zeigt sie weiter); eine eigene Rolle mit nur READ EVENT sieht keine App und bekommt die Startseite mit
  dem Verweis auf die öffentliche Seite. Ob Lesesichten als eigene Bereiche zurückkommen, entscheidet B3.
- Das Dashboard `/dashboard` bleibt als Landeseite der Verwaltung; seine Direktlinks in Bereiche sind entfallen.
- Der Materialanbieter sieht die App auch in Veranstaltungen, zu denen er nicht eingeladen ist (was die Seite dann
  zeigt, ist nicht geprüft); erst C1/B2 machen die Einladung zur Bedingung.

## Quellen

- Plan: `docs/superpowers/plans/2026-11-14-a1-rahmen.md`
- Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md`
- Testkatalog: `docs/superpowers/specs/2026-11-14-apps-ausrichter-testkatalog.md`, Block A1
- Verwandte ADRs: ADR-0103 (teilweise ersetzt), ADR-0104 (Theme-Geltungsbereiche), ADR-0109 (Materialvermietung)
