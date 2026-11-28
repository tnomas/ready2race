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

- [ ] `settingsSearchLogic.test.ts` rot: Rangfolge, Umlaute/Groß-Klein, nur sichtbare Abschnitte, leere Eingabe,
      Arbeitsplätze; Katalogtest (Schlüssel in de/en/da, bekannter Abschnitt, eindeutige Kennungen).
- [ ] `settingsCatalog.ts`, `settingsSearchLogic.ts` grün.
- [ ] `i18n/settingsTexts.test.ts` rot: kein „Server“ unter `settings.*` (de/en/da), kein deutscher Satz > 90 Zeichen
      (Katalog-Sätze, Abschnittsbeschreibungen, Meldezeitraum mit eingesetzten Daten), kein Duzen in `settings.*` (de).
- [ ] Textrunde de/en/da, Test grün; jede inhaltliche Änderung gegen den Code geprüft.
- [ ] Zeilen auf den Katalog umstellen (`useSettingText`, `settingId`), Fokus/Hervorhebung (`SettingFocusContext`,
      `SettingAnchor`, Aufklappen von „Erweitert“), `?focus=` in der Suche der Route.
- [ ] Suchfeld im Kopf der Seite (`SettingsSearch`), Schnellsprung-Gruppe.
- [ ] Prüfbefehle, Belege im Browser (Leitung: fünf Suchen; Kasse: kein Treffer; Schnellsprung; Zeilenhöhen; 375 px).
