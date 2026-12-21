# ADR-0136: Die Hilfe ist ein Hilfe-Zentrum aus typisiertem Inhalt, öffentlich und nach Rollen geordnet

- Status: angenommen
- Datum: 2026-12-21
- Bereich: frontend

## Kontext

Die Hilfe bestand aus einem Leitfaden mit wenigen Themen, einer Schublade hinter dem Fragezeichen und einer lokalen Übungsregatta (ADR-0133). Wer nicht täglich mit der Anwendung arbeitet – Vereine, Helfer, Schiedsrichter, Sprecher –, fand dort weder seinen Einstieg noch eine Antwort für den Regattatag, und ohne Anmeldung gab es gar keine Hilfe. Zugleich ändert sich die Oberfläche schnell: Hilfetexte, die Knöpfe mit eigenen Worten nennen, veralten still.

## Entscheidung

- **Ein Ort, flache Adressen.** Das Hilfe-Zentrum liegt unter `/help` (Übersicht) und `/help/$topic` (ein Eintrag). Es gibt fünf Arten von Einträgen: Rolle (`role-<id>`), Anleitung (Kennung der Anleitung), Thema zum Verstehen (`levels`, `rights`, `lifecycle`, `match-states`, `numbers`, `shortcuts`), Checkliste (`checklist-<id>`) und Sammelseite (`trouble`, `emergency-card`, `checklists`, `glossary`, `faq`). Störfälle, Glossar-Begriffe und häufige Fragen sind Anker auf ihren Sammelseiten. Frühere Adressen leiten um (`entryOf`).
- **Struktur und Text getrennt.** `learn/help/catalog.ts` ist sprachneutral: welche Rollen, Anleitungen, Störfälle und Checklisten es gibt, welche Anleitung zu welcher Rolle gehört und wohin „Dorthin“ führt. Die Texte stehen je Sprache als typisierte Dateien unter `learn/help/content/` (`de`, `en`, `da`; je Sprache Anleitungen, Rollen, Nachschlagen) und werden erst beim Öffnen der Hilfe nachgeladen. Der Typ `HelpContent` erzwingt, dass jede Sprache jeden Eintrag hat; ein Test prüft Schrittzahl und Bezeichnungs-Marken je Sprache gegen Deutsch.
- **Bezeichnungen der Oberfläche kommen aus der Oberfläche.** Hilfetexte nennen Knöpfe, Reiter und Menüpunkte als Marke `[[i18n.schlüssel]]`; die Anzeige setzt den Text der Oberfläche in der gewählten Sprache ein. Ein Test prüft, dass jede Marke einen vorhandenen Schlüssel trifft. Wird eine Bezeichnung umbenannt, stimmt die Hilfe weiter; wird ein Schlüssel gelöscht, wird der Test rot.
- **„Dorthin“ ist ein typisiertes Ziel, keine Adresse im Text.** Ein Ziel ist ein Bereich einer App, ein Abschnitt der Einstellungen, ein Arbeitsplatz, eine feste Route, das eigene Konto oder der eigene Verein (`HelpTarget`). `learn/help/links.ts` löst es über das App-Verzeichnis (`areaLinkProps`, `settingsSectionLink`) in der Veranstaltung auf, in der man ist, sonst in der zuletzt geöffneten. Ohne Veranstaltung oder ohne Anmeldung sagt die Hilfe, was fehlt, statt ins Leere zu verlinken. Arbeitsplätze öffnen wie überall im eigenen Fenster (ADR-0132).
- **Einstieg nach Rolle.** Die Übersicht fragt „Ich bin …“. Ohne Anmeldung stehen die Rollen ohne Konto vorn (Zuschauer, Athlet), danach alle anderen. Angemeldet stehen die Rollen vorn, die das Konto wirklich hält (`learn/help/roles.ts` aus Rechten und Zuweisungen; wer leitet, bekommt nicht jeden einzelnen Arbeitsplatz davor gestellt), der Rest ist eingeklappt.
- **Öffentlich.** Die Hilfe ist ohne Anmeldung erreichbar und steht im öffentlichen Kopf. Sie enthält deshalb nichts, was nicht jeder lesen darf, und lädt keine Daten.
- **Die Schublade bleibt kontextbezogen.** Das Fragezeichen zeigt den Eintrag zur aktuellen Seite (`learn/help/context.ts`: Pfad, Reiter und Einrichten-Zustand → Eintrag), sucht über alles und führt ins Hilfe-Zentrum. Der Schnellsprung findet dieselben Einträge über dieselbe Suche.
- **Suche ohne Dienst.** `learn/help/search.ts` sucht im geladenen Inhalt: Normalisierung (Umlaute, ß, dänische Zeichen), Synonymgruppen je Sprache (etwa Veranstalter ↔ Ausrichter, Bahn ↔ Startnummer), ein Tippfehler je Wort. Alte Begriffe stehen im Glossar unter „auch“ und werden gefunden.
- **Drucken.** Notfallkarte und Checklisten drucken nur ihren Bogen (`data-help-print`), ohne Rahmen und Knöpfe.
- **Geübt wird nicht mehr in der Hilfe.** Die lokale Übungsregatta entfällt; an ihre Stelle tritt die Testveranstaltung (ADR-0135). Die Generalprobe des Zeitplans bleibt.

## Verworfene Alternativen

- **Hilfetexte in `translations.json`.** Rund 2000 Zeilen Fließtext je Sprache hätten die geteilte Sprachdatei aufgebläht, wären mit jedem Seitenaufruf geladen worden und hätten keine Struktur (Schritte, Tabellen, Verweise) getragen. Nur die Beschriftungen des Hilfe-Zentrums selbst stehen dort.
- **Markdown-Dateien mit Laufzeit-Parser.** Kein Typ prüft Vollständigkeit je Sprache, und Bezeichnungen der Oberfläche wären wieder abgeschrieben.
- **Verschachtelte Adressen (`/help/guide/…`, `/help/role/…`).** Verweise aus der Anwendung müssten die Art des Eintrags kennen; die flache Adresse hält sie stabil, wenn ein Thema die Art wechselt.
- **Hilfe nur für Angemeldete.** Gerade die Gruppen ohne Konto (Zuschauer, Athleten, Vereine vor der Registrierung) hätten keine.
- **Externes Handbuch oder Wiki.** Es kennt weder die Sprache noch die Veranstaltung noch die Rolle des Lesers und kann nicht an die richtige Stelle führen.

## Konsequenzen

- Ein neuer Eintrag braucht die Kennung in `catalog.ts` und den Text in allen drei Sprachen, sonst übersetzt TypeScript nicht. Dänisch wurde nie mit Sprachkenntnis gegengelesen.
- Eine neue Seite der Anwendung trägt ihren Pfad in `context.ts` ein, sonst zeigt die Schublade nur die Übersicht.
- Wer eine Bezeichnung der Oberfläche löscht oder einen Schlüssel umzieht, sieht einen roten Hilfe-Test und zieht die Marke nach.
- Stimmt ein Ablauf nicht mehr, ist der Hilfetext falsch, ohne dass ein Test es merkt: Geprüft werden Bezeichnungen und Ziele, nicht die Reihenfolge der Schritte. Änderungen an Abläufen ziehen die Anleitung nach.
- Die Druckregeln arbeiten mit `:has()`; Browser ohne diese Unterstützung drucken die ganze Seite.
- Der Teil von ADR-0133 zu Leitfaden und Übungsregatta gilt nicht mehr; die Farbauswahl der Verwaltung bleibt.

## Quellen

- Commits: `bb5020fe4` (Übungsregatta entfernt), `7f575f976` (Hilfe-Zentrum), `7f166c944`, `daf950bc8` (Nachzug)
- Verwandte ADRs: ADR-0133 (in diesem Teil ersetzt), ADR-0135 (Testveranstaltung), ADR-0137 (Ebenen, Verweis auf `/help/levels`), ADR-0112 (App-Verzeichnis), ADR-0132 (Arbeitsplätze)
