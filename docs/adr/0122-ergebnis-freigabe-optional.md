# ADR-0122: Ergebnisse brauchen eine Freigabe nur, wenn die Veranstaltung es einschaltet

- Status: angenommen
- Datum: 2026-11-21
- Bereich: backend | frontend | datenbank | api | domäne

## Kontext

Im Regatta-Durchlauf vom 21.11.2026 (Befund R-32) gab es keinen Schritt zwischen „Lauf beendet“ und „Ergebnis
öffentlich“: Mit dem Beenden (bzw. mit „Lauf vollständig gewertet“) stand das Ergebnis auf Ergebnisseite, Boards und
Stream. Manche Ausrichter wollen ein Ergebnis erst nach einer Kontrolle durch den Bereich Ergebnisse zeigen. Die
vorhandenen Spalten `competition_match_team.result_verified_by/_at` gehören der Challenge-Wertung (Freigabe einer
eingereichten Einzelleistung je Team) und waren für Regatten immer leer. Entscheidung des Besitzers: „optional“.

## Entscheidung

- Schalter der Veranstaltung `results_require_release` (Abschnitt Ergebnisse, `PUT /event/{id}/settings/results`,
  Feld `resultsRequireRelease`, ⚙ Ergebnisse „Ergebnisse freigeben“), Vorgabe **aus**. Aus heißt: alles wie bisher.
- Mit Schalter gilt das Ergebnis eines **beendeten Laufs** erst als veröffentlicht, wenn jemand mit UPDATE RESULT es
  freigibt (`PUT …/competitionExecution/{matchId}/release`, Rücknahme `DELETE …/release`). Gespeichert werden
  `competition_match.result_released_at/_by`. Jede Freigabe und Rücknahme bumpt den `EventChangeMarker`.
- „Öffentlich freigegeben“ wird an **einer** Stelle abgeleitet: `ResultRelease` (Kotlin, SQL-Bedingung) –
  `CompetitionMatchRepo.getMatchResults` (öffentliche Ergebnisseite, letzte Ergebnisse, Boards, Stream-Grafiken)
  und die View `competition_having_results` schreiben dieselbe Bedingung. Neue öffentliche Sichten nutzen sie.
- Arbeitsplätze lesen die Läufe direkt und sehen das Ergebnis immer; die Durchführung vermerkt „Ergebnis nicht
  freigegeben“ bzw. „freigegeben“ und bietet die Aktion im ⋮-Menü der Lauf-Karte an (`resultRelease.ts`).
- Eine Korrektur nach der Freigabe nimmt sie zurück: manuelle Eingabe, Datei-Import, Übernahme aus der eigenen
  Zeitnahme (`applyMatch`, sobald sie ein Team schreibt), „Beenden zurücknehmen“ und „Lauf zurücksetzen“.
- Die Folgerunden-Automatik wartet **nicht** auf die Freigabe (Betrieb geht vor): Sie hängt am Beenden und an den
  Plätzen, nicht an der Veröffentlichung; nichts im Code legt anderes nahe.

## Wirkung je Sicht

| Sicht | ohne Freigabe (Schalter an) |
|---|---|
| Öffentliche Ergebnisseite, letzte Ergebnisse, Wettkampfauswahl | Lauf erscheint nicht als Ergebnis |
| Boards, Stream-Grafiken (über `getMatchResults`) | Lauf erscheint nicht als Ergebnis |
| Durchführung (Regattabüro, Schiedsrichter mit Leserecht) | Ergebnis sichtbar, Vermerk „nicht freigegeben“ |
| Mein Event, Ergebnis-PDF, Sprecher | **noch nicht angebunden** (siehe Konsequenzen) |

## Verworfene Alternativen

- Pflicht-Freigabe für alle Veranstaltungen: bremst kleine Regatten ohne Ergebnisdienst, und der Besitzer hat sie
  ausdrücklich nur optional gewollt.
- Freigabe je Wettkampf statt je Lauf: Ergebnisse kommen am Renntag laufweise; eine Wettkampf-Freigabe hielte frühe
  Läufe bis zum Finale zurück oder verlangte eine zweite Freigabe je Runde.
- `competition_match_team.result_verified_by` wiederverwenden: gehört der Challenge-Wertung (je Team, eingereichte
  Leistung), eine zweite Bedeutung derselben Spalte bräche deren Prüfungen.
- Folgerunde erst nach Freigabe: hielte den Renntag an, ohne dass die Veröffentlichung etwas über die Wertung sagt.

## Konsequenzen

- Ein beendeter, nicht freigegebener Lauf fehlt in den öffentlichen Ergebnislisten; ein eigener Zustand „beendet,
  Ergebnis folgt“ mit Anzeige ist noch nicht gebaut.
- Offen: Mein Event (`MyEventLogic`/`AthleteBoardLogic.isPublicResult`), Ergebnis-PDF für Vereine, Sprecher-Board
  und der RaceClocker-Abruf (nimmt eine Freigabe bei neuen Zeiten noch nicht zurück) folgen der Ableitung noch nicht.
- Die Schreibstellen eines Ergebnisses müssen die Freigabe zurücknehmen (`CompetitionMatchRepo.revokeResultRelease`);
  wer einen neuen Schreibweg baut, ruft sie.

## Quellen

- Protokoll `docs/superpowers/specs/2026-11-21-regatta-durchlauf-protokoll.md` (Befund R-32)
- Migration `V202611210752__ergebnis_freigabe.sql`
- Verwandte ADRs: ADR-0119 (Abschnitte der Veranstaltung), ADR-0117 (Rechte je App)
