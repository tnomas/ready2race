# Stufe E3 – Katalog, Suche, Texte (Stufenplan)

Teil von `2026-11-28-einstellungen-und-arbeitsplaetze.md`, Spec `…/specs/2026-11-28-einstellungen-und-arbeitsplaetze-design.md`
4.3, 4.6, 4.7. Nur Frontend.

**Ziel:** Jede Einstellung der Einstellungsseite steht einmal im Katalog; die Zeilen holen Bezeichnung und Satz von
dort. Ein Suchfeld im Kopf der Seite und der Schnellsprung finden sie (Bezeichnung vor Satz vor Stichwort, Groß/Klein
und Umlaute egal) und springen mit `?focus=<id>` an die hervorgehobene Zeile. Alle Sätze unter `settings.*` sagen in
höchstens 90 Zeichen, was an der Regatta geschieht, ohne „Server“ und ohne Duzen.

## Entscheidungen

- **Katalog liefert Texte, erzeugt keine Zeilen.** Die Zeilen bleiben, wie E1/E2 sie gebaut haben (Bedienelemente
  sind zu verschieden); sie holen `label`, `effect` und die Kennung über `useSettingText()(id)` aus dem Katalog.
  `settingsListTextKeys` entfällt zugunsten des Katalogs (eine Quelle).
- **Kennungen** sind sprechend und typisiert (`SettingId`, z. B. `registrations.registrationPeriod`).
- **Arbeitsplätze** („Zeitnahme einrichten ↗“, „Livestream einrichten ↗“) stehen in einem zweiten Katalogteil mit
  `workplace` statt `section`; `searchSettings` bekommt die sichtbaren Arbeitsplätze als optionales viertes Argument
  (Abweichung von der Signatur im Plan, weil sie keine Abschnitte sind). Sichtbar ist, was `settingsNav` liefert.
- **Stichwörter** als feste Zeichenketten im Katalog (überwiegend Deutsch, dazu gängige englische Wörter), nicht
  übersetzt: Sie sind Suchhilfe, nie Anzeige.
- **Suche:** Faltung = Kleinschreibung, Akzente weg (NFD), danach `ae→a`, `oe→o`, `ue→u`, `ß→ss` auf beiden Seiten.
  Rang = Feld (Bezeichnung 0, Satz 1, Stichwort 2) × 10 + Güte aus `quickJumpMatchRank`. Leere Eingabe ⇒ keine Treffer.
- **Hervorhebung:** statischer Rahmen und Hintergrund an der Zeile, solange `?focus=` steht (keine Animation nötig);
  die Zeile scrollt beim Einhängen ins Bild; steht sie unter „Erweitert“, klappt der Abschnitt auf. Nicht-Zeilen
  (Prüfungen, Angebote, Dashboard dieses Geräts) bekommen einen `SettingAnchor`. `focus` reist nicht mit der
  Navigation in andere Abschnitte.
- **Schnellsprung:** neue Gruppe „Einstellungen“ (nur in einer Veranstaltung, nur mit Eingabe), dieselbe Funktion
  `searchSettings`, dieselben sichtbaren Abschnitte (`visibleSettingsSectionIds` am verengten Nutzer).
- **Texte:** Längeres wandert nach `more`; Apps-Schalter bekommen dafür `settings.setup.apps.more.<id>`.
  `team.effect` zieht nach `settings.team.effect`.

## Aufgaben

- [x] `settingsSearchLogic.test.ts` rot: Rangfolge, Umlaute/Groß-Klein, nur sichtbare Abschnitte, leere Eingabe,
      Arbeitsplätze; Katalogtest (Schlüssel in de/en/da, bekannter Abschnitt, eindeutige Kennungen).
- [x] `settingsCatalog.ts`, `settingsSearchLogic.ts` grün.
- [x] `i18n/settingsTexts.test.ts` rot: kein „Server“ unter `settings.*` (de/en/da), kein deutscher Satz > 90 Zeichen
      (Katalog-Sätze, Abschnittsbeschreibungen, Meldezeitraum mit eingesetzten Daten), kein Duzen in `settings.*` (de).
- [x] Textrunde de/en/da, Test grün; jede inhaltliche Änderung gegen den Code geprüft.
- [x] Zeilen auf den Katalog umstellen (`useSettingText`, `settingId`), Fokus/Hervorhebung (`SettingFocusContext`,
      `SettingAnchor`, Aufklappen von „Erweitert“), `?focus=` in der Suche der Route.
- [x] Suchfeld im Kopf der Seite (`SettingsSearch`), Schnellsprung-Gruppe.
- [x] Prüfbefehle, Belege im Browser (Leitung: fünf Suchen; Kasse: kein Treffer; Schnellsprung; Zeilenhöhen; 375 px).

## Stand nach der Umsetzung (28.11.2026)

Commits: `ae8860033` (Plan), `b1b2881cf` (Katalog, Suche, Texte, Hervorhebung), `38c3f37a7` (Schnellsprung).
Prüfung: tsc 0, Lint 0 Fehler / 80 Warnungen, 228 Dateien / 2799 Tests, Build grün.

Abweichungen vom Plan: `searchSettings` hat zwei zusätzliche optionale Argumente (sichtbare Arbeitsplätze; Katalog
für Tests). Treffer mitten im Wort stehen hinter allen Treffern am Wortanfang (im Browser schlug „Kontakt“ sonst
„Takt“). Die Material-Zeile „Vergabe geschlossen“ behält ihre Schlüssel unter `material.settings.*`.

Belege (Vorschau 5179, Abschlussregatta): Leitung – „Deadline“ → Meldezeitraum (Stichwort), „veroeffentlicht“ →
Veröffentlicht (Umlaut-Ersatz), „takt“ → Durchführung aktualisiert sich selbst („Erweitert“ klappt auf),
„IBAN“ → Bankverbindung, „pruefungen“ → Schweregrad der Prüfungen (Anker); jeweils Adresse mit `?focus=`, Zeile mit
2-px-Rahmen im Bild. Kasse – „Folgerunde“ ohne Treffer, im Schnellsprung ebenso; „IBAN“ und „rechnungspraefix“ im
Schnellsprung → Kasse mit Rückweg. Höchste Schalter-Zeile je Abschnitt bei 1440 × 900: Apps 69, Anzeigen 71,
Meldungen 71, Veröffentlichung 54, Renntag 54, Ergebnisse 54, Dieses Gerät 54 px. 375 px: Feld 16–359 px, Trefferliste
16–359 px, `scrollWidth` 375.
