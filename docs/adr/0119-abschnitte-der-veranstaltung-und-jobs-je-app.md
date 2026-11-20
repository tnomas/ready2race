# ADR-0119: Die Veranstaltung schreibt man in Abschnitten mit dem Recht ihres Bereichs, und der Job einer App richtet sie ein

- Status: angenommen
- Datum: 2026-11-20
- Bereich: backend | api | datenbank | domäne

## Kontext

Nach ADR-0117 hat jede App ihr Recht, aber die Einstellungen der Veranstaltung lagen noch in einem einzigen
`PUT /event/{id}`, das alle Felder auf einmal schreibt und deshalb alle Abschnittsrechte zugleich verlangt: Die Kasse
konnte ihren Rechnungspräfix nicht ändern, die Meldestelle ihren Meldezeitraum nicht. Die Jobs waren noch die
Übergangs-Jobs aus B3a: Die Zeitnahme bediente, richtete aber nicht ein; der Sprecher schaltete über UPDATE BOARD den
„Hinweis für alle“ (Review-Befund M2). Kopien eines Jobs bekamen beim Start jedes fehlende Job-Privileg zurück, auch
eines, das die Leitung ihnen bewusst genommen hatte (Review-Befund N4).

## Entscheidung

**Abschnitte statt Gesamtobjekt.** Die Veranstaltung wird über Abschnitte geschrieben, je mit dem Recht ihres
Bereichs: `PUT /event/{id}/setup` (UPDATE EVENT: Name, Beschreibung, Ort, Veröffentlichung, Ergebnisart der
Challenge), `PUT /event/{id}/settings/planning` (UPDATE COMPETITION), `…/registration` (UPDATE REGISTRATION, mit der
Meldungsnummern-Regel), `…/raceDay` (UPDATE EXECUTION), `…/results` (UPDATE RESULT), `…/cash` (UPDATE INVOICE),
`…/displays` (UPDATE BOARD). Zeitnahme (`timing-config`, `timing/autoApply`) und Hinweis (`notice`) behalten ihre
Endpunkte. Jeder Abschnitt ist ein Teil-Update: Fehlt ein Feld oder ist es `null`, bleibt es unverändert; nullbare
Felder leert nur `clear: [Feld]`; gesetzt und zugleich in `clear` ist ein Validierungsfehler. Ein Abschnitt schreibt
nur seine Spalten und bumpt den Änderungsmarker.

**Meldungsnummern-Regel.** `teamNumbersAsStartNumbers` schreibt der Abschnitt Meldungen. Er ändert nur die
Veranstaltung; bestehende Läufe tragen ihren Stempel (ADR-0111). Die Fixierung ohne `alignMaterialNumbers` nutzt die
Regel und schreibt sie nicht.

**Kasse sieht die Kasse.** `invoicePrefix`, `invoicesProduced` und `lateInvoicesProduced` stehen nur mit READ oder
UPDATE INVOICE in der Antwort der Veranstaltung. Anlegen verlangt nur `name` und `challengeEvent`; alle Schalter haben
Vorgaben.

**Der Job einer App richtet sie ein.** Die Zeitnahme trägt UPDATE TIMING. Der Sprecher liest nur (READ BOARD); neu
sind die Jobs **Anzeigen** (Boards einrichten, Pausen, Hinweis), **Helfer-Koordination** (Aufgaben, Schichten, Team,
Helfer-Apps) und **Leitung des Ausrichters** (jedes volle Privileg außer Plattform). Beim Umstieg bekommt jede
Zuweisung und Einladung des Sprechers den Job Anzeigen im selben Kontext dazu – niemand verliert, was er tut.

**Kopien behalten ihre Abweichungen.** Der Start trägt einer Kopie nur nach, was **neu im Job** ist, seit sie ihn
zuletzt gesehen hat (Grundlinie je Kopie, `role_job_baseline`); was die Leitung ihr nahm, bleibt weg, und was der Job
verliert, behält die Kopie.

## Verworfene Alternativen

- **Ein PUT mit Feldrechten** (jedes Feld prüft sein Recht): Der Rumpf trüge Felder fremder Bereiche ungeprüft mit
  und setzte sie still zurück, sobald zwei Fenster schreiben; Abschnitte machen Recht und Schreibmenge deckungsgleich.
- **`null` heißt leeren**: Jeder Client, der ein Feld nicht kennt, löschte es (Regel aus AGENTS.md §4).
- **Kopien gar nichts mehr nachtragen**: Kopien der Zeitnahme hätten das Einrichten nie bekommen.
- **Abweichungen als Negativliste speichern**: eine zweite Wahrheit neben `role_has_privilege`.
- **SPEAKER als eigene Ressource**: Der Sprecher stellt nur „Dieses Gerät“ ein; getrennt wird über Jobs (ADR-0117).
- **READ TEMPLATE den Bereichs-Jobs entziehen** (Plan B3): ohne Oberflächenprüfung nicht belegbar, dass keine ihrer
  Seiten einen Katalog außerhalb ihres Bereichsrechts liest; Lesen der Kataloge ist harmlos und war vor B3a mit READ
  EVENT erlaubt.

## Konsequenzen

- Das Frontend schreibt Einstellungen künftig je Abschnitt (`writeEventSettings`); bis dahin läuft das alte
  `PUT /event/{id}` mit allen Abschnittsrechten weiter (B3c entfernt es samt `alignMaterialNumbers`).
- Eigene Rollen mit nur einem Bereichsrecht können ihren Abschnitt schon jetzt über die API schreiben; die Oberfläche
  zeigt die Knöpfe erst nach ihrer Umstellung.
- Wer eine Kopie eines Jobs anlegt, legt ihre Grundlinie fest; eine Kopie ohne Grundlinie (etwa aus einem Import)
  bekommt beim nächsten Start einmal alle Job-Privilegien.
- `testing/RouteRights.kt` ist vollständig für alle Routen mit einem Recht der Veranstaltung oder einer App; ein Test
  meldet jede neue Route ohne Eintrag (Routen, die den Rumpf vor der Prüfung lesen, ausgenommen).
- Der Vereinsfilter des eigenen Geltungsbereichs steht an einer Stelle (`ClubFilter`): OWN ohne Verein sieht nichts.

## Quellen

- Plan: `docs/superpowers/plans/2026-11-16-b3-rechte-je-app.md` (Abschnitte 3, 5, 7; „B3b – Festlegungen“)
- Migration: `V202611202210__jobs_neu_gebuendelt.sql`
- Verwandte ADRs: ADR-0111, ADR-0115, ADR-0116, ADR-0117
