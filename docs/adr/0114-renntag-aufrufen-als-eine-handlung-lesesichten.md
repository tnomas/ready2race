# ADR-0114: Renntag – Aufrufen ist eine Handlung, der Zeitplan das Arbeitsbild; Lesesichten im Regattabüro

- Status: angenommen
- Datum: 2026-11-14
- Bereich: frontend
- Ergänzt: ADR-0112 (App-Verzeichnis), ADR-0086 (Hinweisbanner), ADR-0104 (eine Primäraktion je Lauf)

## Kontext

Das Regattabüro hatte für das Rufen eines Laufs einen eigenen Dialog („Laufende Läufe verwalten", zwei
Drag-and-drop-Listen), daneben dieselbe Aktion im Zeitplan, in der Durchführung und im
Schiedsrichter-Dashboard – mit eigener Fehler- und Rückfragebehandlung je Ort und fünf Wörtern für einen
Vorgang („aktivieren", „Am Start", „In Vorbereitung", „Laufende Läufe", „Läuft"). Was die Kette nach einem
beendeten Lauf tut (`chain_progression_mode`), stand nirgends im Arbeitsbild. Mit ADR-0112 verloren außerdem
alle Jobs ohne UPDATE EVENT den lesenden Zeitplan, Wettkämpfe und Ergebnisse.

## Entscheidung

1. **Der Zeitplan ist das Arbeitsbild des Renntags.** Über ihm steht das Band „Jetzt"
   (`components/event/schedule/RaceDayBand.tsx`, Entscheidung in `raceDayBandLogic.ts`): In Vorbereitung,
   Läuft, Klärung (verplant und ohne Slot), die nächsten Startgruppen, ein Satz zur Automatik je Modus mit
   Sprung zur Einstellung, und eigene Zeilen mit Knopf, wo ein Handgriff nötig ist (erster Start des Tages,
   Automatik aus, Leerlauf nach zurückgenommenem Aufruf; Läufe ohne Slot eingeklappt). Das Band liest die
   Zeitplan-Antwort; Laufzustände kommen aus der vorhandenen Ableitung (`slotMatchStatus`,
   `unplannedMatchStatus`), die Kette entscheidet weiter der Server. Der Dialog entfällt.
2. **Aufrufen ist eine Handlung.** Wort: „Aufrufen" / „Aufruf zurücknehmen"; Zustände „In Vorbereitung",
   „Läuft", „Klärung", „Beendet"; der Ist-Start-Knopf heißt „Start erfassen". Umsetzung einmal:
   `useMatchCall` + `MatchCallButton` (`components/event/match/`), Weg je Recht (Büro: UPDATE EVENT,
   Dashboard: UPDATE LIVE_DASHBOARD), Aufrufen ohne Rückfrage, Zurücknehmen mit Rückfrage, ein Fehlertext.
   Zeitplan, Band, Durchführung und Dashboard rufen nur diesen Hook.
3. **Der Hinweis für alle ist eine Handlung im Renntag** („Hinweis schalten", Dialog); Anzeigen und Sprecher
   verlinken mit `?tab=schedule&notice=true` dorthin, nur mit UPDATE EVENT.
4. **Lesesichten:** Ein Bereich im App-Verzeichnis trägt neben `visible` (bedient) optional `read` (lesend
   sichtbar) und `writes` (schreibend gehalten). Wer READ EVENT GLOBAL hat, sieht im Regattabüro Planung,
   Renntag und Ergebnisse lesend; die Startseite und der Umschalter zeigen „nur lesen". Das Zahnrad und die
   Weiterleitung „genau eine App" zählen nur bediente Bereiche; Einstieg und häufigste Handlung einer App
   ist der erste schreibend gehaltene Bereich (die Kasse landet in „Kasse"). Die Seiten prüfen ihre
   Schreibknöpfe weiter selbst (UPDATE EVENT).

## Verworfene Alternativen

- Den Dialog behalten und nur umbenennen: der Zustand bliebe hinter einem Klick, ohne Push und ohne Aussage
  zur Automatik.
- Ein eigener Abruf für das Band: zweiter Weg neben Push-Kanal und Sicherheitsnetz des Zeitplans.
- Die Kettenentscheidung im Frontend nachbauen, um „was ruft die Automatik als Nächstes" exakt zu zeigen:
  zweite Ableitung derselben Regel; das Band sagt nur, ob jemand etwas tun muss.
- Drei Knopf-Komponenten mit gemeinsamen Texten: Fehler- und Rückfragebehandlung liefen wieder auseinander.
- Aufrufen nur über den Büro-Endpunkt: der Schiedsrichter hat kein UPDATE EVENT.
- Lesesichten als eigene Bereiche neben denen des Regattabüros: doppelte Adressen, zweimal dieselbe Seite im
  Menü.
- Das Zahnrad auch für Lesende: Einstellungen sind Sache derer, die den Bereich bedienen (Design 7.1).

## Konsequenzen

- Läufe ohne Slot kennt die Zeitplan-Antwort mit Setup-Kennung; sie ist zugleich die Lauf-Kennung
  (`competition_match` hat `competition_setup_match` als Primärschlüssel). Ob der Lauf schon angelegt und offen
  ist, sagt `GET /event/{id}/matches?withoutPlaces=true`; sonst fehlt der Knopf. (Die erste Fassung ordnete
  über Wettkampf, Runde und Laufname zu und konnte einen gleichnamigen fremden Lauf rufen; im Review der
  Stufe am 14.11.2026 korrigiert.)
- Die Modus-Warnung beim Aufrufen aus dem Zeitplan entfällt (der Satz im Band trägt sie); beim Beenden
  bleibt sie. Das Dashboard fragt beim Zurücknehmen jetzt nach.
- „Lauf beendet" verspricht keinen aufgerufenen Folgelauf mehr.
- Jeder Job mit READ EVENT sieht das Regattabüro (lesend) im App-Umschalter; B3 schneidet die Rechte neu
  und muss `read`/`writes` mitziehen.
- „Wieder aktivieren" einer verworfenen Zeit im Leitstand bleibt: anderer Gegenstand.

## Quellen

- Commits: `473b2544` (Lesesichten, O2), `c4598469` (useMatchCall, Wörter), `5ac9220e` (Band, Dialog weg,
  Hinweis), `d447536b` (Sprünge zum Hinweis), `f786497b` (aria)
- Specs: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (5.5, 7.3),
  Plan `docs/superpowers/plans/2026-11-14-a2-renntag.md`
- Verwandte ADRs: ADR-0112, ADR-0086, ADR-0104, ADR-0064 (Zeitstrahl-Kette), ADR-0065
