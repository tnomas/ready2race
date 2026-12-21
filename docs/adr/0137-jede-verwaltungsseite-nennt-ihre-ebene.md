# ADR-0137: Jede Verwaltungsseite nennt ihre Ebene (Plattform, Ausrichter, Veranstaltung)

- Status: angenommen
- Datum: 2026-12-21
- Bereich: frontend

## Kontext

Seit ADR-0113/0115/0127 kennt der Server drei Ebenen: die Plattform (Konten, Vereine, Personen,
Materialanbieter, Mailserver), den Ausrichter (Veranstaltungen, Kataloge, Vorlagen, Vorgaben, eigene Rollen,
Rechnungen) und die Veranstaltung. Die Oberfläche zeigte das nur in zwei Überschriften der Seitenleiste. Auf den
Seiten selbst stand nicht, ob eine Änderung eine Regatta, alle Regatten des Ausrichters oder alle Ausrichter trifft;
Begriffe schwankten („Installation“, „System“, „Gesamt“, „Global“, „Benutzer:innen“ neben „Konten“), und „Rechnungen“
stand über beiden Bereichen, obwohl sie dem Ausrichter gehören. Die Bestandsaufnahme steht in
`docs/superpowers/specs/2026-12-21-ebenen-plattform-ausrichter-veranstaltung.md`.

## Entscheidung

1. **Drei Wörter, eine Marke.** Die Ebenen heißen überall „Plattform“, „Ausrichter“, „Veranstaltung“. Ihr Zeichen
   ist `LevelMark` (drei Balken, breit bis schmal, der gemeinte gefüllt). „Installation“, „System“, „Gesamt“ und
   „global“ benennen keine Ebene mehr; das Wort „Betreiber“ bleibt für Konten mit Plattform-Recht.
2. **Jede Seite der Verwaltung sagt, für wen sie gilt.** `PageHeader` nimmt `scope` (`platform` | `organizer` |
   `event` | `device`) und `scopeDetail`; darunter steht `ScopeNote` mit einem Satz aus `scopeSentence`
   (`components/ui/scopeLogic.ts`, Vitest). Der Satz nennt den Ausrichter beim Namen, wenn er feststeht und nicht
   bloß „Ausrichter“ heißt (`speakableOrganizerName`), und führt zu „Die drei Ebenen“. Eine neue Seite der
   Verwaltung setzt `scope`; ein eigener Hinweistext für die Ebene ist nicht vorgesehen.
3. **Die Ebene eines Menüeintrags steht neben seinem Recht.** `ENTRY_LEVEL` in `managementNavLogic.ts` sagt, wem
   die Daten eines Eintrags gehören. Bereich (wo der Eintrag steht) und Ebene (wem die Daten gehören) dürfen
   auseinanderfallen: „Konten“ steht für die Leitung im Bereich „Ausrichter“, die Seite sagt trotzdem „Plattform“.
4. **Rechnungen stehen im Bereich „Ausrichter“.** Sie tragen `invoice.organizer` und seinen Zähler; der Eintrag
   `invoices` ist der erste des Bereichs. Die Adresse `/invoices` bleibt, es gibt keine Weiterleitung.
5. **Eine Seite erklärt den Aufbau: „Die drei Ebenen“ (`/structure`).** Ineinanderliegende Flächen mit den
   Pflegestellen je Ebene; Zeilen hängen an Einträgen der Verwaltung (`structureLogic.ts`), ein Link entsteht nur
   mit dem Recht der Stelle. Vier häufige Fragen mit direktem Weg. Die ausführliche Erklärung gehört in die Hilfe
   (`/help/levels`); die Seite wiederholt sie nicht. Erreichbar über die Seitenleiste (wer einen der Bereiche
   sieht) und über den Satz jeder Seite.
6. **Was vom Ausrichter stammt, trägt seine Marke.** In einer Veranstaltung sagt `OrganizerCatalogNotice`, dass
   dort Gepflegtes für alle seine Veranstaltungen gilt; das Team der Veranstaltung kennzeichnet Konten, die über
   den Ausrichter arbeiten; die Kontoseite zeigt Zuweisungen je Ebene (`assignmentsByLevel`).
7. **Menüname gleich Überschrift** gilt auch für die Plattform: „Konten“, „Alle Ausrichter“, „Anbieter und
   Materialarten“, „Mailserver & Erscheinungsbild“.

## Verworfene Alternativen

- **Ein Chip je Seite („Plattform“).** Liest sich wie ein Zustand und sagt nicht, was daraus folgt; der Satz tut es.
- **Farbe je Ebene.** Kollidiert mit dem Erscheinungsbild des Ausrichters (ADR-0126) und trägt in Graustufen nicht.
- **Getrennte Übersichtsseiten für Ausrichter und Betreiber.** Zwei Seiten mit demselben Schaubild; stattdessen
  eine Seite, deren Links vom Recht abhängen.
- **„Konten“ für die Leitung ausblenden**, weil sie der Plattform gehören. Die Leitung braucht die Liste für ihr
  Team; ehrlicher ist, die Ebene dort zu nennen.
- **Rechnungen nach `/organizer/invoices` verschieben.** Bringt eine Weiterleitung und geänderte Links in Mails
  und Lesezeichen, ohne dass jemand die Adresse liest; der Platz im Menü genügt.
- **Einen zweiten Ausrichter in der Entwicklungsdatenbank anlegen**, um den Umschalter zu zeigen. Ein Ausrichter
  lässt sich nicht löschen und hätte jede parallele Sitzung in die Auswahl gezwungen.

## Konsequenzen

- Neue Seiten der Verwaltung setzen `scope`; neue Einträge der Verwaltung brauchen eine Zeile in `ENTRY_LEVEL`
  (der Typ erzwingt sie) und, wenn sie eine Pflegestelle sind, eine Zeile in `structureLogic.ts`.
- Ändert sich `Resource.level` im Backend, ändern sich `ENTRY_LEVEL` und die Tabelle der Spec mit.
- Die Hilfe braucht ein Thema `levels`; solange es fehlt, fällt der Link auf die Startseite der Hilfe.
- Englisch heißt der Ausrichter durchgehend „organizer“ (vorher gemischt mit „organiser“).
- Der Umschalter für mehrere Ausrichter in der Bereichsüberschrift ist nur durch Tests der Logik belegt, nicht im
  Browser gesehen.
- Offen bleibt, was die Oberfläche nicht lösen kann: `GET /invoice?event=` zeigt einem Konto an einer Veranstaltung
  die Rechnungen aller Veranstaltungen des Ausrichters (Befund der Gegenprobe, nicht behoben).

## Quellen

- Commits: `593219daf`, `72c022434`, `749498824`
- Specs: `docs/superpowers/specs/2026-12-21-ebenen-plattform-ausrichter-veranstaltung.md`
- Verwandte ADRs: ADR-0113, ADR-0115, ADR-0117, ADR-0124, ADR-0126, ADR-0127, ADR-0131, ADR-0134
