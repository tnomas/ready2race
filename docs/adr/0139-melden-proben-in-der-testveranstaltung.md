# ADR-0139: In einer Testveranstaltung meldet das Regattabüro, und fixiert wird in der Kopie

- Status: angenommen
- Datum: 2026-12-22
- Bereich: backend, api

## Kontext

Eine Testveranstaltung ist zum Proben da und nie veröffentlicht (ADR-0135). Zwei Stellen haben das Proben der
Meldung verhindert, beide gefunden im zweiten Regatta-Durchlauf vom 22.12.2026:

- Ob gemeldet werden kann, hing an `published` (`EventRepo.isOpenForRegistration`). In einer Testveranstaltung war
  die Meldung deshalb immer geschlossen, auch für das Regattabüro, das mit „Für einen Verein melden“ (`?clubId=`)
  denselben Assistenten nutzt wie die Vereine. Die Startseite zeigte gleichzeitig „Meldung offen“.
- Eine Kopie mit Meldungen trug die Meldungsnummern der Quelle, aber nicht deren Fixierung (der Bericht
  `event_registration_report` reist nicht mit). Die Kopie galt als „nicht fixiert“ und ließ sich nicht fixieren, weil
  es nichts mehr zu vergeben gab.

## Entscheidung

1. **Für das Regattabüro gilt der Meldezeitraum auch in einer Testveranstaltung.** `EventService.getOpenForRegistrationType`
   nimmt `rehearsal`; nur die beiden Wege des Meldeassistenten (`GET …/registrationTemplate`, `POST …/register`)
   setzen es, und nur, wenn das Konto UPDATE REGISTRATION im Kontext der Veranstaltung hält. Für alle anderen
   Aufrufer und Konten bleibt eine unveröffentlichte Veranstaltung geschlossen – auch eine echte unveröffentlichte
   für das Büro.
2. **Meldungsnummern reisen nicht mit.** `EventCopyRepo` kopiert Meldungen ohne `team_number` und setzt
   `team_numbers_as_start_numbers` immer zurück. In der Kopie wird regulär fixiert; das gehört zur Probe.
3. **Wer für wen meldet, entscheidet eine Stelle:** `RegisterForClubLogic.actingClub`. Das Büro darf jeden Verein
   nennen, auch den eigenen des Kontos, ohne zusätzlich CREATE REGISTRATION zu halten.
4. Was Stand ist und kein Aufbau, reist ebenfalls nicht: scharf geschaltete Posten und der Probemodus einer
   Stream-Szene kommen in der Kopie zurückgesetzt an.

## Verworfene Alternativen

- **`published` für Testveranstaltungen überall überspringen** (in `EventRepo` ohne Parameter). Dann könnte jedes
  angemeldete Vereinskonto, das die Kennung kennt, die Vorlage einer Testveranstaltung lesen und in ihr melden.
  „Nie öffentlich“ soll ohne Wissen um Kennungen gelten.
- **Vereinskonten in der Testveranstaltung zulassen.** Sie sehen eine unveröffentlichte Veranstaltung an keiner
  anderen Stelle (Liste, Startseite, „Meine Meldung“); eine halbe Vereinssicht wäre keine Probe.
- **Die Fixierung mitkopieren** (Bericht der Quelle). Der Bericht nennt Stand und Zeitpunkt der Quelle; die Kopie
  hätte einen Bericht, den in ihr niemand erzeugt hat.
- **Nur die Oberfläche den wahren Grund nennen lassen** („Testveranstaltung: Meldungen nur als Kopie“). Löst den
  Widerspruch der Texte, aber nicht, dass sich das Melden nicht proben lässt.

## Konsequenzen

- Die Vereinssicht der Meldung lässt sich an einer Testveranstaltung weiter nicht proben (ADR-0135); das
  Regattabüro meldet für die Vereine.
- Neue Aufrufer von `getOpenForRegistrationType` bleiben ohne `rehearsal` beim strengen Verhalten.
- Die Einzelmeldung des Büros am Wettkampf (`POST …/competitionRegistration` mit Art der Meldung) ging in einer
  Testveranstaltung schon vorher und bleibt unverändert.
- Tests: `EventDuplicateTest` (`copiedRegistrationsArriveUnfinalized`, `theOfficeRegistersInATestEventNobodyElse`),
  `RegisterForClubLogicTest`.

## Quellen

- Verwandte ADRs: ADR-0135, ADR-0111 (Meldungsnummer und Startnummer), ADR-0117 (Rechte je App)
