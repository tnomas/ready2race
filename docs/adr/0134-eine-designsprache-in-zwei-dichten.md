# ADR-0134: Eine Designsprache in zwei Dichten; Regie und Sprecher bleiben zugeschnitten

- Status: angenommen
- Datum: 2026-12-19
- Bereich: frontend

## Kontext

Verwaltung, Einstellungen und öffentliche Ergebnisse folgten dem Verwaltungs-Theme (ADR-0104). Schiedsrichter-Dashboard, Leitstand, Zeitnahme-Posten, Startanzeige und die Helfer-App liefen dagegen im unveränderten Mandanten-Theme: Überschriften in 3 rem und Normalschnitt, Knöpfe mit Schatten, weiße Schrift auf der Primärfarbe. Wer vom Regattabüro an den Steg oder ins Handy wechselte, sah ein anderes Produkt. Der Grund für die Ausnahme war sachlich: Unter dem Verwaltungs-Theme schrumpften Laufnamen und Uhrzeiten am Steg von 20,8 auf 16 px.

Dazu kamen Brüche, die kein Theme behebt: doppelte Überschriften, Leerzustände ohne nächsten Schritt, Versalien-Zwischenzeilen, ein öffentlicher Einstieg mit zwei verschiedenen Rahmen und eine Meldung, die dem Verein eine Verwaltungstabelle zeigte.

## Entscheidung

Es gibt eine Designsprache, `theme/adminTheme.ts`, in zwei Dichten:

- **`desk`** für Verwaltung und öffentliche Seiten (`AdminThemeScope` in `RootLayout` und `ResultsLayout`).
- **`touch`** für Steg, Posten und Handy: Schiedsrichter-Dashboard und alles unter `/event/$eventId/timing` (`WorkplaceThemeScope` in `RootLayout`), die Helfer-App samt ihren Zeitnahme-Seiten (`TouchThemeScope` in `AppLayout`). Gleiche Flächen, Radien, Rahmen, Farbableitungen, Fokusringe und Bausteine; größere Schrift (Laufname und Uhrzeit bleiben bei 20 px) und Klickziele ab 48 px.

Arbeitsplätze in der Dichte `touch` zeichnen immer hell, auch wenn die Verwaltung dunkel zeichnet: Die Geräte stehen in der Sonne, und die Zustandsfarben der Läufe sind auf helle Flächen abgestimmt.

Zugeschnitten bleiben Regie (`/streamPanel`, `LegacyThemeScope`) und Sprecher (`/speaker/…`) sowie Boards, Stream-Szenen und die Demo: Sie sind für eine Person an einem festen Platz bzw. für Zuschauer gebaut.

Die Regeln, die kein Theme erzwingt, stehen in `docs/superpowers/specs/2026-12-19-eine-designsprache-design.md` und in `AGENTS.md`, Abschnitt 5: ein `h1` je Seite und kein Abschnitt, der den Seitentitel wiederholt; keine Versalien-Zwischenzeilen; Leer-, Lade- und Fehlerzustände aus `@components/ui` mit nächstem Schritt; je Ansicht eine gefüllte Hauptaktion; Dauern lesbar über `utils/humanDuration.ts`. Nicht angemeldete Besucher sehen überall denselben öffentlichen Kopf und keine Seitenleiste.

## Verworfene Alternativen

- **Jede Arbeitsfläche einzeln neu gestalten.** Teuer, und die Einheit hinge wieder an der Disziplin jeder Seite statt am Theme.
- **Verwaltungs-Theme unverändert auf die Arbeitsplätze legen.** Schon einmal versucht: Laufnamen und Platzziffern werden am Steg zu klein.
- **Neues Erscheinungsbild mit eigener Schrift und eigenen Farben.** Schrift und Farben gehören dem Ausrichter (ADR-0126); die Sprache muss mit jedem Mandanten-Theme tragen.
- **Dunkelmodus auch am Steg.** Die Grautöne und Zustandsfarben der Lauf-Karten sind fest auf helle Flächen abgestimmt; im Test stand graue Schrift auf dunklem Grund.

## Folgen

- Eine neue Oberfläche wählt eine Dichte, kein eigenes Theme. Ein neuer Arbeitsplatz am Steg oder an einem Posten trägt seine Route in `useContentTheme` (`RootLayout`) ein.
- `palette.canvas`, `palette.border`, `palette.primaryText` und `palette.statusText` stehen jetzt auch in der Helfer-App und an den Arbeitsplätzen bereit; `statusTextColor`/`primaryTextColor` bleiben für Code, der auch in Regie, Sprecher und Boards läuft.
- ADR-0104 gilt weiter für die Verwaltung; die dort genannte Ausnahme für Renntag-Arbeitsplätze schrumpft auf die Regie.
