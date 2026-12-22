# ADR-0141: Beim Duplizieren wählt man, was mitkommt und wohin die Termine wandern

- Status: angenommen
- Datum: 2026-12-22
- Bereich: backend | frontend | api | domäne

## Kontext

Das Duplizieren (ADR-0135) kopierte immer den ganzen Aufbau und verschob alle Termine um einen Abstand. Für die Probe passt das; für die Regatta des Folgejahres nicht immer: Wer den Zeitplan neu baut, die Zeitnahme umstellt oder die Termine noch nicht kennt, musste die Kopie danach ausräumen. Der frühere leichte Dialog „Als Vorlage verwenden“ ist entfallen; das Duplizieren soll auch diesen Zweck tragen. Dabei fiel auf, dass eine kopierte Stream-Szene ihr Streckenbild weiter im Dokument der Quelle suchte (und es nicht fand), weil Dokumente nie mitreisten.

## Entscheidung

1. **Stammdaten und Einstellungen reisen immer mit**, dazu was auf Kataloge des Ausrichters zeigt: Wertungskategorien, Bedingungen, Vorgaben (Bank, Kontakt), Vorlagen-Zuordnung. Alles Weitere ist in Teile gegliedert (`EventCopyPart`), die die Anfrage in `parts` nennt:

   | Teil | Inhalt | braucht |
   |---|---|---|
   | `DAYS` | Veranstaltungstage mit „Betrieb ab“; mit `COMPETITIONS` auch Wettkampf je Tag | Termine |
   | `COMPETITIONS` | Wettkämpfe mit Eigenschaften, Gebühren, Besetzung, Bedarf, Rundenaufbau, Prüfungsschweregrad | – |
   | `SCHEDULE` | Zeitplan | `DAYS`, `COMPETITIONS`, Termine |
   | `TIMING` | Ton-Sätze, Zeitnahmetypen, Posten, Profile; Distanzen und Profile je Wettkampf nur mit `COMPETITIONS` | – |
   | `BOARDS` | Boards | – |
   | `STREAM` | Szenen und Grafiken | – |
   | `TASKS` | Aufgaben, offen, ohne Zuständige | – |
   | `SHIFTS` | Schichten ohne Eingeteilte | Termine |
   | `MATERIAL` | eingeladene Anbieter, Angebote, Vergabe offen | – |
   | `DOCUMENTS` | Dokumente samt Dateien | – |
   | `TEAM` | Zuweisungen an der Veranstaltung | Recht, siehe 5 |

   Ohne `parts` gilt `EventCopyPart.DEFAULT`: alles außer `DOCUMENTS` und `TEAM`, also genau, was vor der Auswahl kopiert wurde. Eine leere Liste kopiert nur Stammdaten und Einstellungen. Meldungen bleiben ein eigener Schalter (`withRegistrations`, nur in eine Testveranstaltung) und brauchen `COMPETITIONS`.
2. **Der Server prüft die Abhängigkeiten** an einer Stelle (`EventCopyLogic.check`) und antwortet 422: `EVENT_COPY_PART_DEPENDENCY`, wenn ein Teil einen anderen braucht, der fehlt; `EVENT_COPY_PART_NEEDS_DATES`, wenn ein Teil aus Terminen besteht, die Kopie aber keine tragen soll. Die Oberfläche spiegelt dieselben Regeln (`duplicateEventLogic.ts`): Sie wählt Benötigtes mit an, Abhängiges mit ab und sperrt, was nicht geht, mit einem Satz.
3. **Kein Verweis der Kopie zeigt in die Quelle.** Was zwei Teile verbindet, reist nur mit beiden (Wettkampf je Tag, Distanz je Wettkampf und Posten, Profil je Wettkampf). Nennt eine JSON-Spalte eine Zeile, die nicht mitkommt (der Wettkampf einer Ehrungs-Kachel ohne `COMPETITIONS`, das Streckenbild einer Stream-Grafik ohne `DOCUMENTS`), ist der Wert in der Kopie leer (`EventCopyRepo.Copier.dropped`).
4. **Termine: verschieben oder nicht übernehmen** (`dates`). `SHIFT` (Vorgabe) ist das bisherige Verhalten. `NONE` leert Meldezeitraum, Nachmeldeschluss, Zahlungsziele und die Fälligkeit der Aufgaben; `DAYS`, `SCHEDULE` und `SHIFTS` lassen sich dann nicht wählen, weil ihre Zeilen ohne Termin nicht bestehen (`event_day.date`, `event_schedule_slot.start_time`, `work_shift.time_from/to` sind Pflicht). `firstDay` wird nicht beachtet. Der Challenge-Zeitraum eines Wettkampfs ist ebenfalls Pflicht und bleibt, wie er war.
5. **Das Team reist nur mit, wenn der Kopierende es vergeben dürfte.** Mit `TEAM` verlangt die Route zusätzlich zu CREATE EVENT das Recht UPDATE STAFF im Kontext der Quelle und prüft jede Zuweisung mit denselben Regeln wie die Vergabe im Team (`RoleService.checkAssignableIn`: Teilmengenregel, Rollen des Kontexts, Superadmin). Die eigene Zuweisung des Kopierenden an der Quelle reist nicht mit (niemand weist sich selbst eine Rolle zu). Scheitert die Prüfung, entsteht keine Kopie (403 bzw. der Fehler der Vergabe).
6. **Der Dialog fragt zuerst, wofür die Kopie ist**, und belegt danach vor: „Für das Folgejahr“ (Aufbau ohne Meldungen, Dokumente und Team; erster Tag ein Jahr später am selben Wochentag), „Zum Proben“ (Testveranstaltung mit allem samt Meldungen, Termine wie bisher), „Eigene Auswahl“. Vorgewählt ist das Folgejahr, wenn die Quelle vorbei ist oder keine Tage hat, sonst das Proben. Die Einzelwahl ist aufklappbar; „Wird kopiert“ und „Bleibt bei der Quelle“ folgen ihr.
7. **„Ein Jahr später, gleicher Wochentag“** heißt: derselbe wievielte Wochentag im selben Monat („zweiter Samstag im August“), also 52 oder 53 Wochen; gibt es den fünften im Folgejahr nicht, der letzte (`sameWeekdayNextYear`). Vor dem Anlegen zeigt der Dialog die verschobenen Termine mit Wochentag und kennzeichnet, was in der Vergangenheit läge.
8. **Jahreszahlen werden vorgeschlagen und genannt, nicht ersetzt.** Liegt die Kopie in einem anderen Jahr und steht im Namen der Quelle eine Jahreszahl, schlägt der Dialog den Namen mit mitgezählter Jahreszahl vor, solange niemand den Namen selbst geändert hat. Jahreszahlen der Beschreibung, die nicht zum Jahr der Kopie passen, nennt er als Hinweis; der Text bleibt unverändert.

## Verworfene Alternativen

- **Zweiter Endpunkt oder eigener Dialog „Folgejahr“:** zwei Wege, die dieselbe Liste pflegen müssten. Es bleibt bei einer Stelle, `EventCopyRepo`.
- **Abhängigkeiten still auflösen** (fehlende Teile serverseitig ergänzen oder Abhängiges weglassen): Die Antwort 201 sagte dann nicht, was kopiert wurde. Der Server lehnt ab, die Oberfläche löst sichtbar auf.
- **Boards und Livestream nur zusammen mit den Wettkämpfen erlauben:** zu streng; die meisten Kacheln nennen keinen Wettkampf. Der eine Verweis wird geleert.
- **Zeitplan ohne Wettkämpfe als reine Pausenliste kopieren:** Ein Zeitplan aus Pausen ohne Läufe ist kein Zeitplan; die Regel „braucht Tage und Wettkämpfe“ ist in einem Satz erklärbar.
- **„Termine nicht übernehmen“ mit Platzhalter-Tagen** (etwa heute): erfundene Termine, die jemand für echte hält. Ohne Termine gibt es keine Tage.
- **Schichten ohne Termine still weglassen** (ein Teil „Helfer“): Die Kopie enthielte dann nur die halbe Auswahl. Aufgaben und Schichten sind deshalb zwei Teile.
- **Team immer mitkopieren oder nie:** Immer umginge die Regeln der Vergabe (CREATE EVENT reichte, um Rollen zu vergeben); nie zwingt bei jeder Probe zum Neuaufbau. Mit dem Recht und denselben Regeln ist es eine Sammelvergabe.
- **Jahreszahlen in der Beschreibung ersetzen:** Eine Jahreszahl im Fließtext kann das Gründungsjahr sein.
- **Immer 52 Wochen:** hält den Wochentag, wandert aber jedes Jahr einen Tag nach vorn und verlässt nach wenigen Jahren das gewohnte Wochenende.
- **Eine Migration** war nicht nötig: Auswahl und Termin-Modus sind Eigenschaften der Anfrage, nicht der Veranstaltung.

## Konsequenzen

- Eine neue Tabelle des Aufbaus wird in `EventCopyRepo` einem Teil zugeordnet (oder den Stammdaten); ein neuer Teil braucht Enum, YAML, tsp, `COPY_PARTS`/`PART_REQUIRES` in `duplicateEventLogic.ts` und Texte `duplicateEvent.part.<TEIL>`. Der Test `everyPartTravelsOnlyWhenChosen` verlangt je Teil eine Zählung.
- Eine neue JSON-Spalte, die auf Zeilen eines abwählbaren Teils zeigt, trägt deren Kennungen in `dropped` ein, wenn der Teil fehlt.
- ADR-0135 Punkt 1 gilt weiter für die Vorgabe; „Dokumente“ und „Zuweisungen des Teams“ sind dort als „nie kopiert“ genannt und reisen jetzt auf ausdrücklichen Wunsch mit.
- Dokumente der Quelle sind in der Kopie dieselben Dateien, auch die Ausschreibung des Vorjahres; die Vorbelegung „Folgejahr“ lässt sie deshalb weg, und das Streckenbild der Szene fehlt dann (statt wie bisher auf die Quelle zu zeigen).
- Wer für Aufgaben zuständig oder in Schichten eingeteilt ist, reist weiterhin nie mit, auch nicht mit `TEAM`.
- Bei `dates: NONE` behält ein Challenge-Wettkampf den Zeitraum der Quelle; er muss von Hand neu gesetzt werden.

## Quellen

- Commits: „Veranstaltung duplizieren: Auswahl der Teile, Termine ohne Übernahme, Team und Dokumente (Server)“, „Veranstaltung duplizieren: Dialog fragt nach dem Zweck, zeigt die Termine der Kopie und zählt Jahreszahlen mit“
- Specs: `docs/superpowers/specs/2026-12-21-testveranstaltung-duplizieren-design.md` (Abschnitt „Auswahl und Folgejahr“)
- Tests: `EventCopyPartsTest`, `EventDuplicateTest`, `duplicateEventLogic.test.ts`
- Verwandte ADRs: ADR-0135 (ergänzt), ADR-0139, ADR-0115 und ADR-0124 (Vergabe im Team)
