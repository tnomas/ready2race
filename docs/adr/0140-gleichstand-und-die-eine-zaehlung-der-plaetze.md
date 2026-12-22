# ADR-0140: Ein Gleichstand ist ein gültiges Ergebnis und hält nur an der Rundengrenze auf; Plätze werden an einer Stelle gezählt

- Status: angenommen
- Datum: 2026-12-22
- Bereich: backend | frontend | api | domäne
- Rekonstruiert: teils – die Abschnitte „Regeln des Renntags, die schon galten“ aus Commit-Historie und Code, der Rest vor der Umsetzung entschieden

## Kontext

Die beiden Durchläufe einer ganzen Regatta am 21. und 22.12.2026 haben am Renntag Regeln hervorgebracht, die in Commits und in `AGENTS.md` standen, aber in keinem ADR. Zwei Stellen widersprachen sich dabei noch:

- Die Zeitnahme leitet bei gleicher Messung einen geteilten Platz ab (1., 2., 2., danach 4.), und der Server nimmt ihn beim Speichern an. Die Rundenanlage verlangte aber in jedem Lauf die Plätze 1..n und meldete „fehlende Platzierungen“ – auch dann, wenn der Gleichstand für die nächste Runde ohne Bedeutung war (Befunde L-4 und N-33).
- Die Platzierung eines Wettkampfs wurde an zwei Stellen gezählt. Die Rundenlogik rechnete mit allen Booten einer Runde, also auch mit ausgeschiedenen und mit Platzhaltern; Ergebnisliste und Platzierungsansicht zählten nur gewertete Boote. Dasselbe Boot war deshalb an einer Stelle „5.“ und an der anderen „4.“ (Befund N-35); Siegerurkunde und CSV trugen die Zahl der Rundenlogik. Ein in der Vorrunde disqualifiziertes Boot stand ohne Grund in der Liste, weil sein Platzhalter in der Folgerunde ihn nicht kennt (N-36).

## Entscheidung

### Gleichstand an der Rundengrenze

1. Ein geteilter Platz ist ein gültiges Ergebnis eines Laufs. Die Plätze eines Laufs sind vollständig, wenn jedes gewertete Boot einen Platz hat und die Folge der Wettkampfwertung entspricht (Platz = Zahl der Boote davor + 1; nach zwei Zweiten folgt der Vierte). Das entscheidet `RoundPlacesLogic.placesAreSet`, für die Rundenanlage von Hand und für die Automatik (`AutoRoundProgressionLogic`) gleich.
2. Die nächste Runde hält ein Gleichstand nur auf, wenn von ihm abhängt, wer dort startet: wenn eines der Boote auf dem geteilten Platz mit seinem Rang einen Setzplatz der nächsten Runde träfe (`RoundPlacesLogic.tiesTouchingNextRound`, gerechnet mit derselben Zuordnung wie die Rundenanlage selbst, `teamsWithRoundOutcome`). Ein Gleichstand hinter dem letzten Setzplatz, im Finale oder in der letzten Runde hält nichts auf.
3. Trifft er die Grenze, nennt der Server es beim Namen: Grund `TIED_PLACES` in `canNotCreateRoundReasons`, dazu `tiedPlaces` mit Lauf und Platz im Fortschritt; `POST …/createNextRound` antwortet 409 `EXECUTION_TIED_PLACES` mit denselben Angaben. Die Automatik legt in diesem Fall nichts an.
4. Die App entscheidet einen Gleichstand nie selbst – weder nach Startnummer noch nach Los. Das Regattabüro entscheidet (Zielfoto, Los) und setzt die Plätze im Ergebnis von Hand; gleiche Zeiten mit verschiedenen Plätzen sind erlaubt und bleiben stehen (`placesCalculated = false`, die Zeitnahme überschreibt von Hand gesetzte Plätze nicht). Der Hinweis in der Durchführung nennt Lauf, Platz und diesen Weg.
5. Der Ergebnisdialog prüft geteilte Plätze nach derselben Regel wie der Server: Ein Platz darf mehrfach stehen, wenn alle Boote darauf dieselbe Zeit tragen oder keines eine; verschiedene Zeiten auf demselben Platz sind ein Tippfehler (`resultPlaces.ts`, Server: `DuplicatePlaces`).

### Die eine Zählung der Plätze

6. Ein Boot ohne Wertung – abgemeldet, ausgeschieden (DNF, DSQ, DNS), Platzhalter – hat keinen Platz und zählt für die Plätze der anderen nicht mit. Gezählt wird an einer Stelle, `RatingCategoryRanking.groupAndRank`; `CompetitionExecutionService.computeCompetitionPlaces` ruft sie über das ganze Feld (`closePlaceGaps`), die Listen je Wertungskategorie. Der wettkampfweite Platz (`place`) und der Platz in der Wertung (`categoryPlace`) sind in einem Wettkampf ohne Wertungskategorien dieselbe Zahl.
7. Siegerurkunde, Platzierungs-CSV und das Feld `place` der API tragen damit den lückenlos gezählten wettkampfweiten Platz. Listen, Ergebnis-PDF und Siegerehrung zeigen wie bisher den Platz in der Wertung.
8. Den Grund des Ausscheidens trägt die Zeile der Runde, in der das Boot ausschied. Steht es danach nur noch als `out`-Platzhalter in einer Folgerunde, holt die Platzierung den Grund von dort (`withReasonOfElimination`).
9. Die Ergebnisliste zum Aushang (`resultList/pdf`) führt Boote ohne Wertung am Ende ihres Abschnitts, ohne Platz, mit Grund und ohne Zeit; abgemeldete zuletzt. Mit Podiumsschnitt, auf dem Siegerehrungsbogen und auf Boards stehen sie nicht. Verlangt die Veranstaltung die Freigabe (ADR-0122) und wartet ein Lauf des Wettkampfs noch darauf, steht das mit dem Namen des Laufs im Kopf jedes Blatts.

### Regeln des Renntags, die schon galten (rekonstruiert)

10. **Start nachtragen:** Fehlt einem Lauf die Startzeit, trägt der Leitstand sie als Uhrzeit nach (`POST …/timing/matches/{matchId}/manualStart`). Es entsteht je Boot ohne aktive Startmarke eine gewöhnliche Startmarke der Herkunft MANUAL; ein gemessener Start wird nie überschrieben; wer, wann, welche Uhrzeit und warum steht in `timing_manual_start`.
11. **Versionsprüfung der Ergebnisse:** `CompetitionMatchDto.resultVersion` ist aus dem Stand am Lauf abgeleitet; das Speichern sendet ihn als `basedOnVersion` zurück, bei Abweichung 409 `EXECUTION_MATCH_RESULT_CHANGED`. `updateMatchResult` sperrt zuerst die Zeile des Laufs (`CompetitionMatchRepo.lock`) und liest erst danach; die Kennung rechnet nur über gelistete Boote (`MatchResultVersion.of` filtert selbst auf `listedInMatch`).
12. **Rang nach voller Messauflösung:** Der Rang folgt der Messung, nicht der angezeigten Stufe. Fallen Zeiten auf der eingestellten Stufe zusammen, obwohl die Messung verschieden ist, zeigt der Lauf die gröbste feinere Stufe, die den Unterschied zeigt (`TimingPrecisionLogic.refineCloseFinishes`); ein echter Gleichstand bleibt einer.
13. **DNF/DSQ/DNS ohne Platz:** Ein Boot ohne Wertung trägt keine Platzzahl, steht am Ende und nennt seinen Grund – in der Platzierung, der CSV und im Ergebnis-PDF.

## Verworfene Alternativen

- **Jeden Gleichstand vor der nächsten Runde auflösen lassen** (der Stand bis zum 22.12.): hält das Regattabüro auch dort auf, wo nichts davon abhängt, und der Satz „fehlende Platzierungen“ führt in die Irre.
- **Den Gleichstand an der Grenze selbst entscheiden** (Startnummer, Los, beide weiter): Wer weiterkommt, entscheidet die Wettfahrtleitung; die Rundenanlage ordnet innerhalb eines Laufs nach Platz und dann nach Startnummer – ohne die Sperre entschiede die Startnummer stumm.
- **`NOT_ALL_PLACES_SET` mit einem Zusatzhinweis weiterverwenden:** Der Grund ist ein anderer und verlangt eine andere Handlung; ein eigener Wert lässt Oberfläche und Automatik ihn unterscheiden.
- **Die Lücke im wettkampfweiten Platz lassen und nur die Anzeige angleichen:** Dann trüge die Urkunde weiter eine andere Zahl als die Ergebnisliste. Zwei Zählungen nebeneinander waren die Ursache des Befunds.
- **„Start erfassen“ am Steg als Zeitnahme-Start werten** (aus 2de80e34b): Die Handzeit ist zu ungenau und überschriebe eine Sequenz.
- **Ein Zähler am Lauf statt der abgeleiteten Kennung** (aus 2de80e34b, 5cadd00c1): hätte eine Migration gebraucht und jeden Schreibweg verpflichtet, ihn zu erhöhen; den Filter auf gelistete Boote bei den Aufrufern nachzuziehen, vergäße die nächste Stelle wieder.

## Konsequenzen

- Ein neuer Wert `TIED_PLACES` in `CompetitionExecutionCanNotCreateRoundReason` und ein neuer Fehlercode `EXECUTION_TIED_PLACES`; `CompetitionExecutionProgressDto` trägt `tiedPlaces`. Keine Migration.
- Ändert sich, wie die Rundenanlage Boote auf Setzplätze verteilt, ändert sich `teamsWithRoundOutcome` – die Prüfung des Gleichstands rechnet damit und darf keine eigene Kopie bekommen.
- Eine schon gedruckte Siegerurkunde eines Wettkampfs, in dessen letzter Runde ein Boot ohne Wertung blieb, kann für die Boote dahinter eine um eins höhere Platzzahl tragen als ein Neudruck. Podiumsplätze sind davon nur betroffen, wenn vor ihnen ein Boot ohne Wertung gezählt wurde.
- Die Ergebnisliste wird je Abschnitt länger (Boote ohne Wertung, eine Kopfzeile mehr bei offenen Freigaben). Die Aufteilung auf Blätter misst beides mit; ein Abschnitt nur aus Booten ohne Wertung ergibt weiterhin kein Blatt.
- Der Dialog vergleicht Zeiten als Text; zwei Schreibweisen derselben Zeit auf demselben Platz lehnt er ab, obwohl der Server sie annähme.

## Quellen

- Commits: `2de80e34b` (Start nachtragen, enge Zieleinläufe, Standprüfung, DNF/DSQ/DNS ohne Platz), `6361d9ae9` (Oberfläche dazu), `5cadd00c1` (Sperre und gelistete Boote in der Kennung)
- Tests: `TiedPlacesTest`, `PlacesCountTest`, `AwardCeremonyPdfTest`, `AwardCeremonyServiceTest`, `resultPlaces.test.ts`, `tiedMatches.test.ts`
- Specs: `docs/superpowers/specs/2026-12-21-regatta-durchlauf-protokoll.md` (Befunde N-8, N-9, N-18, N-25, N-33, N-35 bis N-38)
- Verwandte ADRs: ADR-0122 (Ergebnis-Freigabe), ADR-0138 (Beenden zurücknehmen)
