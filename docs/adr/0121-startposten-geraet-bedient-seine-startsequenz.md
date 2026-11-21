# ADR-0121: Das geteilte Gerät eines Startpostens bedient die Startsequenz seines Postens

- Status: angenommen
- Datum: 2026-11-21
- Bereich: backend, api, frontend

## Kontext

„Gerät verbinden“ gibt einen Posten per Link mit Geräte-Token frei, ausdrücklich „ohne Anmeldung“
([ADR-0088](0088-timing-websocket-und-geraete-token.md)). Die Sequenz-Routen verlangten aber eine
Sitzung mit Zeitnahme-Recht. Am geteilten Startposten stand deshalb statt des Startknopfs der Hinweis
„nur angemeldet“; der Weg über den manuellen Stempel ist nach [ADR-0089](0089-startsequenzen-serverseitig-fehlstart.md)
standardmäßig aus. In der Regatta-Probe vom 21.11.2026 (Befund R-26) konnte der geteilte Start damit
gar nichts, und der Hinweis nannte einen Schalter, den es unter diesem Namen nicht gibt.

## Entscheidung

- Ohne Sitzung darf ein Geräte-Token **genau des START-Postens**, an dem die Sequenz läuft, sie
  anlegen, starten, anhalten, fortsetzen, zurücksetzen, abbrechen und Einträge überspringen. Geprüft
  wird wie bei Zeitmarken und Scharfschaltung über `TimingDeviceTokenService.validate` (Veranstaltung,
  Posten, lebendes Token); ein fremder Posten, ein ANZEIGE-Token oder eine fremde Veranstaltung
  bekommen 401. Mit Sitzung gilt unverändert UPDATE TIMING oder UPDATE APP_TIMING.
- Die Stelle dafür ist `sequenceOperator` in `timing/boundary/timing.kt`; Sequenzen und das
  Zurücksetzen tragen dann keinen Bearbeiter (`created_by`/`updated_by` null), wie Marken per Token.
- Das Start-Board zeigt den Startknopf auch auf dem geteilten Gerät; den Hinweis „nur angemeldet“
  gibt es nicht mehr.

## Verworfene Alternativen

- **Sperre lassen und nur den Hinweis korrigieren:** Der Teilen-Dialog verspricht ein Gerät ohne
  Anmeldung; am Start wäre das weiter falsch gewesen, und mit abgeschaltetem Stempel bliebe der
  geteilte Start ein leeres Brett.
- **Steuern erst nach Scharfschalten des Postens:** Die Scharfschaltung schützt die Erfassung vor
  Fehltasten; die Sequenz hat ihre eigene Bestätigung (Anlegen, dann Starten). Eine zweite Sperre
  ohne Gegenstück bei angemeldeten Konten hätte zwei Regeln für dieselbe Handlung bedeutet.
- **Veranstaltungsweite Token-Rechte für Sequenzen:** widerspricht „Schreiben bleibt postengebunden“;
  ein Ziel-Gerät könnte den Start auslösen.

## Konsequenzen

- Ein geteilter Start-Link kann Starts auslösen und eine gestartete Marke zurücksetzen. Wer den Link
  weitergibt, gibt diesen Start weiter; Widerruf unter „Geräte“ bleibt der Rückweg.
- Ergebnis-Rücknahmen (Marke zurücknehmen, wiederherstellen) bleiben Sitzungssache; das Zurücksetzen
  der Sequenz ist die einzige Rücknahme, die ein Token auslöst, und nur am eigenen Start.

## Quellen

- Befund R-26, Regatta-Probe 21.11.2026
- Test: `TimingSequenceDeviceTokenAuthTest`
- Verwandte ADRs: ADR-0088, ADR-0089
