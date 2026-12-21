# ADR-0133: Hilfe und Übungsregatta bleiben lokal in der Verwaltung

- Status: angenommen, teilweise ersetzt durch ADR-0135 (die Übungsregatta: geübt wird an einer Testveranstaltung); Leitfaden und Schublade: ersetzt durch ADR-0136
- Datum: 2026-12-16
- Bereich: frontend

## Kontext

Neue Teams müssen sich vor dem ersten Renntag mit Meldungen, Runden und Zeitnahme vertraut machen. Ein Test an einer echten Veranstaltung könnte Startlisten verändern oder Nachrichten auslösen. Bei abendlicher Planung soll die Farbauswahl unabhängig von öffentlichen Anzeigen sein.

## Entscheidung

Der Veranstaltungsleitfaden liest den aktuellen Planungsstand und berücksichtigt die Rechte im Veranstaltungskontext. Die Hilfe unter `/help/$topic`, das Fragezeichen und der Schnellsprung verwenden dieselben Artikel aus den drei Übersetzungsdateien. Ein Absatz je Schritt, getrennt durch Zeilenumbrüche. Das Glossar erklärt auch ältere Begriffe als Suchhilfe.

Unter `/help/practice` liegen fiktive Teams, Zeiten und Fortschritt ausschließlich im Zustand der Übung. Die Übung hat keine Schreibstelle und keine Verbindung zu Zeitnahmegeräten. Rollenwechsel, Neuladen und Zurücksetzen beginnen eine neue Übung. Die lokale Testuhr im Wettkampf misst nur die Zeit zwischen zwei Klicks.

In der Verwaltung wählt der Nutzer Hell, Dunkel oder die Geräteeinstellung. Die Wahl liegt im lokalen Speicher des Browsers. Ohne Wahl gilt Hell. Dies ersetzt die Beschränkung auf den hellen Modus in ADR-0032 für die Verwaltung. Ergebnisse, Vollbild-Arbeitsplätze und Geräte behalten ihren eigenen Geltungsbereich.

## Verworfene Alternativen

Eine echte Testveranstaltung bräuchte eine zuverlässige Trennung von E-Mail, Rechnungsstellung und Geräteanbindung. Eine externe Hilfe würde die Suche und die Übersetzung auf mehrere Orte verteilen. Ein globaler Farbwechsel könnte öffentliche Anzeigen beeinflussen.

## Konsequenzen

Die Übung dient der Einweisung. Sie prüft weder den Server noch die Hardware. Bei geänderten Abläufen müssen die Artikel und die Übungen mitgepflegt werden. Neue Verwaltungsansichten verwenden die Farben des Themes.

## Quellen

- [Entwurf](../superpowers/specs/2026-12-15-einstieg-design.md)
- [Hilfe und Übungen](../../frontend/src/learn/)
- [Farbauswahl](../../frontend/src/theme/AdminThemeScope.tsx)
