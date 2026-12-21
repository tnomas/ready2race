# ADR-0138: Wer einen Lauf am Steg beendet, nimmt das Beenden dort auch zurück

- Status: angenommen
- Datum: 2026-12-22
- Bereich: backend, frontend

## Kontext

Im Regatta-Durchlauf vom 21.12.2026 (Befund N-14, Backend B-4) hat ein versehentlicher Klick auf „Lauf beenden“ im
Schiedsrichter-Dashboard den Renntag festgefahren: Das Beenden nimmt den Aufruf zurück, stößt die Kette an und legt
mit der Folgerunden-Automatik die nächste Runde an – und zurück kam nur, wer das Recht der Durchführung
(`UPDATE EXECUTION`) trägt. Die Rolle Schiedsrichter trägt `UPDATE LIVE_DASHBOARD`, nicht die Durchführung. Am Steg
steht aber niemand aus dem Regattabüro.

Den Rückweg gab es schon: `CompetitionExecutionService.reopenMatch` (`PUT …/competitionExecution/{id}/reopen`) nimmt
`finished_at` und die Freigabe zurück, bumpt den Marker und sperrt mit `EXECUTION_MATCH_RESULTS_LOCKED`, sobald der
Lauf nicht mehr in der jüngsten Runde liegt.

## Entscheidung

1. **Das Recht zu beenden trägt auch die Rücknahme.** Neue Route `DELETE /event/{eventId}/liveDashboard/match/{matchId}/finish`
   mit `UPDATE LIVE_DASHBOARD` – das Gegenstück zu `PUT …/finish`. Kein neues Privileg, keine Änderung an `Job.kt`:
   Jede Rolle, die am Steg beendet, hat den Rückweg von selbst.
2. **Ein Rückweg, eine Sperre.** `LiveDashboardService.reopenMatch` prüft Veranstaltung und Lauf wie das Beenden und
   ruft `CompetitionExecutionService.reopenMatch`. Die Grenze „solange nichts Unumkehrbares entstanden ist“ ist
   dessen Sperre: Ist aus dem Beenden die nächste Runde entstanden, antwortet die Route 400
   `EXECUTION_MATCH_RESULTS_LOCKED`. Die Folgerunde löscht weiter nur, wer die Durchführung verantwortet; das
   Dashboard sagt dann, an wen man sich wendet.
3. **Wo nur das Regattabüro beendet, nimmt auch nur das Regattabüro zurück.** Mit `chainProgressionMode = REGATTABUERO`
   antwortet die Rücknahme wie das Beenden 409 `LIVE_DASHBOARD_FINISH_RESERVED_FOR_OFFICE`.
4. **Vor dem Beenden steht eine Rückfrage in Klartext.** Das Dashboard nennt, was das Beenden auslöst (Ergebnis
   steht, der Lauf verlässt die Ansicht, die nächsten Läufe werden aufgerufen, mit Automatik entsteht die nächste
   Runde), und bietet nach dem Beenden „Wieder öffnen“ am zuletzt beendeten Lauf an.
   Die frühere Bedenkzeit von fünf Sekunden mit „Rückgängig“ entfällt damit: Sie hielt das Beenden nur zurück, war
   nach Ablauf kein Rückweg mehr und wurde am Steg übersehen. Rückfrage vorher und „Wieder öffnen“ nachher (30
   Minuten lang für die letzten drei Läufe dieses Geräts angeboten) ersetzen sie.

Die Kette rollt die Rücknahme nicht zurück: Läufe, die durch das Beenden aufgerufen wurden, bleiben aufgerufen
(„Aufruf zurücknehmen“ gibt es je Lauf). Das ist dieselbe Regel wie beim Rückweg der Durchführung.

## Verworfen

- **`UPDATE EXECUTION` in die Rolle Schiedsrichter.** Öffnet die ganze Durchführung (Runden anlegen und löschen,
  Ergebnisse schreiben) für eine Rolle, die am Steg nur Läufe führt (ADR-0117: Rechte je App).
- **Eigenes Privileg „Beenden zurücknehmen“.** Ein Recht mehr in Matrix, Migration und Rollenpflege für eine
  Handlung, die fachlich zum Beenden gehört.
- **Rücknahme auch nach angelegter Folgerunde (Runde mitlöschen).** Die Folgerunde kann schon aufgerufene Läufe,
  Zeiten und gedruckte Startlisten tragen; sie zu löschen ist eine Entscheidung der Durchführung.
- **Nur die Rückfrage, kein Rückweg.** Eine Rückfrage senkt die Zahl der Fehlklicks, hilft aber nach einem nicht.

## Folgen

- `RouteRights.kt` trägt die neue Route; der Matrixtest prüft sie je Job. Test: `DashboardReopenMatchTest`.
- Die Hilfe (Störfall „Lauf versehentlich beendet“) beschreibt beide Wege: am Steg, solange die nächste Runde nicht
  steht; danach über die Durchführung.
