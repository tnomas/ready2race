# ADR-0129: Eine Person verbindet sich freiwillig mit einem Konto, und ein Ausrichter sieht Personen nur über Meldungen

- Status: angenommen
- Datum: 2026-11-28
- Bereich: domäne

## Kontext

Eine gemeldete Person ist ein Eintrag ihres Vereins (`participant`) und braucht kein Konto (Design 6.4,
Festlegung 9). Vor C4 gab es **keine** Verbindung Konto → Person, auch keine stille: Die Selbstregistrierung legte
nur eine Person mit der E-Mail des Kontos an (`created_by` = das Konto), danach wusste keine Stelle mehr, dass beide
zusammengehören; kein Code verglich `participant.email` mit `app_user.email`. „Mein Event“ hing allein am QR-Code
am Band. Gemessen wurde außerdem: READ CLUB wirkt auch aus Zuweisungen beim Ausrichter (`isPlatformOnly` nimmt
Lesen von CLUB aus), und Leitung, Meldestelle und Kasse eines Ausrichters lasen über `GET /club/{c}/participant`
den ganzen Personenbestand jedes Vereins – entgegen Festlegung 2.

## Entscheidung

**Verbindung.** `participant_account_link` verbindet eine Person mit einem Konto (Herkunft `INVITATION`,
`SELF_REGISTRATION` oder `MIGRATION`, wann, von wem; gelöst wann, von wem). Teil-Unique-Indizes über die aktiven
Zeilen erzwingen: **eine Person höchstens ein Konto, ein Konto höchstens eine Person je Verein**; ein Wettlauf endet
als 409 (`PARTICIPANT_ALREADY_LINKED`, `ACCOUNT_ALREADY_LINKED_IN_CLUB`), nicht als 500. Gelöste Zeilen bleiben
stehen.

**Wer verbindet.** Nur das Konto selbst, angemeldet: Der Stammverein lädt die Person an die E-Mail-Adresse ein,
die er an ihr eingetragen hat (UPDATE CLUB, OWN nur der eigene Verein; Mail `PARTICIPANT_ACCOUNT_LINK` über
`EmailService.accountMail`, Rückruf über `checkCallbackUrl`). Der Link (7 Tage, „Erneut senden“ ersetzt ihn) führt
auf `/personLink/{token}`; dort sieht das angemeldete Konto Person und Verein und bestätigt ausdrücklich
(`POST /participantLink/invitation/{token}/confirm`). Der Link allein verbindet nichts; wer kein Konto hat, legt
eines an und öffnet den Link danach erneut. Die Selbstregistrierung verbindet beim Bestätigen ausdrücklich
(`SELF_REGISTRATION`), weil Konto und Person dort im selben Schritt durch die Person selbst entstehen.

**Was die Verbindung bewirkt.** Das Konto öffnet „Mein Event“ der verbundenen Person ohne Zugangscode
(`GET /event/{eventId}/info/my-event/linked/{participantId}`, angemeldet; dieselbe Antwort wie über den Code).
Die Verbindung wird je Abruf gelesen; Lösen beendet den Zugang sofort. Sonst nichts: keine Rechte an Meldungen,
am Verein oder an anderen Personen. Code am Band und Challenge-Zugang bleiben unverändert.

**Was der Verein sieht.** Nur den Zustand `NONE`, `INVITED` (mit der eigenen Adresse und dem Ablauf), `LINKED`,
`RELEASED` mit Zeitpunkt – nie Daten des Kontos. Der Einladungsweg fragt nie nach Konten; Antwort und Laufzeit
sind dieselben, ob es zur Adresse ein Konto gibt oder nicht. Unbekannte, abgelaufene und eingelöste Tokens
antworten gleich (404). Ein Ausrichter-Konto mit READ CLUB sieht den Zustand nicht (403).

**Lösen.** Das Konto löst eigene Verbindungen („Meine Personen“, `DELETE /participantLink/{participantId}`), der
Stammverein jede Verbindung seiner Person und zieht dabei eine offene Einladung zurück.

**Bestand.** Verbunden (`MIGRATION`) wird, was die Selbstregistrierung hinterlassen hat: Person mit der E-Mail des
Kontos (ohne Groß/klein), vom Konto selbst angelegt, und das Konto hat im Verein genau eine solche Person.
Mehrdeutiges bleibt unverbunden. Niemand verliert einen Zugang, weil vorher keiner an der E-Mail hing.

**Sicht des Ausrichters.** Liest ein Konto Vereine nicht plattformweit und ist es nicht der eigene Verein, zeigen
`GET /club/{c}/participant` und `GET /club/{c}/participant/{id}` nur Personen mit benannter Meldung zu einer
Veranstaltung des Ausrichters der Anfrage (`PersonReach`). Vereinsliste und vereinsübergreifende Suche der
Meldemaske (`…/participant/event`, `…/participant/search`, beide mit der Veranstaltung als Kontext) verlangen für
solche Konten zusätzlich UPDATE REGISTRATION an der Veranstaltung. Betreiber und der eigene Verein sehen weiter
alles Eigene.

## Verworfene Alternativen

- Verbinden über die gleiche E-Mail (still oder als Vorschlag beim Anmelden): Ein Verein trägt Adressen ein, die
  fremden Konten gehören können; eine Verbindung ohne Zutun des Kontos widerspricht der Freiwilligkeit.
- Den Link allein verbinden lassen (wie ein Bestätigungslink): Wer eine weitergeleitete Mail öffnet, verbände
  sein Konto, ohne zu sehen, mit wem.
- Dem Verein anzeigen, ob es zur Adresse ein Konto gibt: macht die Einladung zum Auskunftsdienst über Konten.
- READ CLUB nur plattformweit wirken lassen: Die Meldestelle eines Ausrichters könnte nicht mehr im Namen eines
  Vereins melden (sie braucht dessen Bestand in der Meldemaske).
- Verbundene Personen automatisch in den Code-Umschalter von „Mein Event“ mischen: vermengt Gerätespeicher und
  Konto; der Weg führt über „Meine Personen“ und `?person=`.

## Konsequenzen

- Neue Tabellen `participant_account_link`, `participant_account_invitation`, Unique-Constraint
  `participant(id, club)` (Migration V202611281400). Abgelaufene Einladungen räumt ein stündlicher Job ab.
- Kein neues Privileg; Kontoseite nur mit Sitzung, Vereinsseite mit READ/UPDATE CLUB.
- Ein Ausrichter-Konto ohne UPDATE REGISTRATION (z. B. Kasse) sieht den Bestand eines Vereins in der Meldemaske
  nicht mehr; in der Personenliste eines Vereins sieht es nur dort Gemeldete.
- Ersatzleute (Ummeldung) zählen für die Sicht des Ausrichters nicht als Meldung; wer nur als Ersatz in einem
  Boot eines Ausrichters saß, erscheint dort nicht in der Vereinsliste (die Veranstaltungslisten bleiben).
- Die Einladung ist je Person begrenzt (drei in zehn Minuten, danach 429; Rate-Limit `participantLinkInvite`
  nach dem Muster des Passwort-Resets), damit „Erneut senden“ keine Adresse flutet. Eine Obergrenze je Verein
  gibt es nicht.
- WebDAV-Export/-Import übertragen Verbindungen nicht.
- Neuregistrierung über den Link verliert den Rückweg: Nach Anlegen und Bestätigen des Kontos öffnet die Person
  den Link erneut.

## Quellen

- Plan: `docs/superpowers/plans/2026-11-28-c4-person-und-konto.md`
- Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (6.4, Festlegungen 2 und 9)
- Commits: `dce89673` (Schema, Bestand), `2670394c` (Domäne, Sicht des Ausrichters), `49b75ddd` (Vertrag),
  `17a80e66` (Oberfläche)
- Verwandte ADRs: ADR-0113, ADR-0115, ADR-0123, ADR-0128
