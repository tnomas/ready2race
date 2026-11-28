# ADR-0123: Listen zeigen nur den Ausrichter der Anfrage; der Kontext ohne Objekt kommt aus Kopfzeile, Zuweisungen oder dem einzigen Ausrichter

- Status: angenommen
- Datum: 2026-11-22
- Bereich: backend | api | frontend | domäne

## Kontext

Seit B1 tragen Veranstaltungen, Kataloge, Vorlagen, Standards, eigene Rollen, Mailvorlagen und Rechnungen die Spalte
`organizer` (ADR-0113), seit B2 wird jede Anfrage in ihrem Kontext geprüft (ADR-0115). Gelesen wurde aber nicht nach
Ausrichter gefiltert: Die Leitung eines zweiten Ausrichters bekam `GET /fee`, `/event`, `/bankAccount` (IBAN),
`/invoice`, `/role`, `/user` des ersten (belegt gegen die Lauf-DB mit zweitem Test-Ausrichter). Dazu fiel die
Kontextauflösung ohne Objekt und ohne Kopfzeile „bis B4“ auf den einen Ausrichter des Kontos bzw. der Installation
zurück. Randbedingung: Produktion hat genau einen Ausrichter und muss sich für jeden Nutzer wie bisher verhalten; ein
zweiter Ausrichter wird erst mit C3 (Bereiche „Ausrichter“ und „Plattform“) freigelegt.

## Entscheidung

**Kontextauflösung** (`RequestContextResolver`), in dieser Reihenfolge:

1. Objekte in Pfad und Query (Veranstaltung → ihr Ausrichter, Katalogobjekt → sein Ausrichter);
2. Kopfzeile `X-Organizer`;
3. die Zuweisungen des Kontos, wenn sie genau einen Ausrichter nennen (beim Ausrichter oder an seinen Veranstaltungen);
4. der einzige Ausrichter der Installation – die Regel der Ein-Ausrichter-Installation, kein Übergang; sie gilt auch
   für Betreiber und Konten ohne Ausrichter-Bezug;
5. sonst ist kein Ausrichter bestimmbar (Plattform-Kontext, „unbestimmt“). Trägt die Anfrage dann nur ein volles Recht
   auf einer Ressource des Ausrichters oder der Veranstaltung, antwortet sie **400 `ORGANIZER_REQUIRED`**. Plattform-Routen
   (Vereine, Konten, Material, System) und Rechte im eigenen Bereich (Vereinsvertreter, Anbieter) laufen ohne Ausrichter.

**Listen:** Jede Liste und jede Zuordnung des Ausrichters liest nur Zeilen des Ausrichters der Anfrage
(`OrganizerContext.ofRequest()`); was an einer Veranstaltung hängt, nimmt deren Ausrichter (Dokument- und
Urkundenvorlagen beim Erzeugen, Bedingungen und Teilnehmertypen je Veranstaltung). Namensprüfungen gelten je Ausrichter.

**Veranstaltungen:** `GET /event` zeigt mit vollem Lesrecht im Kontext die Veranstaltungen des geprüften Ausrichters,
sonst die veröffentlichten; dazu immer die, an denen das Konto selbst eine Zuweisung hat.

**Konten gehören der Plattform:** Betreiber (plattformweite Zuweisung mit vollem Lesen von Konten) sehen alle Konten und
Einladungen. Sonst sieht ein Ausrichter jedes Konto und jede Einladung, die **nicht ausschließlich an andere Ausrichter
gebunden** ist – also seine Mitglieder (Zuweisung bei ihm oder an seinen Veranstaltungen) und alle Konten ohne
Ausrichter-Bindung (Vereinsvertreter, Anbieter, Nutzer). Mit einem Ausrichter ist das jedes Konto, wie bisher.

**Rollen:** Jobs (ohne Ausrichter) sieht jeder, eigene Rollen nur ihr Ausrichter.

**Öffentliche Listen** (`GET /event/public`, `/event/registration`, `GET /event` ohne Recht, `/ratingCategory` ohne
Sitzung): die Plattform ist eine Seite – alle Ausrichter der Installation; `X-Organizer` grenzt ein (bei
`/event/registration` noch nicht, siehe Konsequenzen).

**Oberfläche:** sendet `X-Organizer` an einer Stelle (Request-Interceptor), sobald die `grants` aus `GET /login`
mehr als einen Ausrichter nennen (`organizerId` bzw. `eventOrganizerId`); die Auswahl merkt `localStorage`
(`organizer.selected`), Vorgabe der erste. Mit einem Ausrichter sendet sie nichts.

## Verworfene Alternativen

- **Row-Level-Security in Postgres:** Der Ausrichter müsste je Verbindung aus dem Pool als Sitzungsvariable gesetzt
  werden, auch für Hintergrundjobs und Sichten; Fehler zeigen sich als leere Listen statt als Compilerfehler, und
  Plattform-Daten (Konten, Vereine) bräuchten Ausnahmen.
- **Ein Schema je Ausrichter:** Konten, Vereine, Personen und Materialanbieter gehören der Plattform und müssten geteilt
  werden; jede Migration liefe je Schema, Abfragen über Ausrichter hinweg (Betreiber) würden zu Vereinigungen.
- **400 schon in der Auflösung**, sobald kein Ausrichter bestimmbar ist: hätte Plattform-Routen und Vereinsvertreter
  in einer Installation mit mehreren Ausrichtern ohne Kopfzeile ausgesperrt.
- **Konten nur mit Zuweisung beim Ausrichter zeigen:** hätte mit einem Ausrichter Vereinsvertreter und Nutzer aus der
  Kontenliste genommen – Verhaltensänderung für die heutige Installation.
- **Spalten-Vorgaben in derselben Stufe abbauen:** rund 85 Testdateien und sieben Seeds legen Veranstaltungen und
  Katalogzeilen ohne `organizer` an; als eigener Schritt (B4b) sauberer als halb.

## Konsequenzen

- Neue Listen des Ausrichters filtern über `OrganizerContext.ofRequest()`; der `OrganizerListSeparationTest` fährt jede
  GET-Route ohne Pfadparameter mit der Leitung zweier Ausrichter und verlangt eine Einordnung jeder neuen Route.
- Mit mehreren Ausrichtern brauchen Betreiber für Routen des Ausrichters die Kopfzeile; eine Auswahl-Oberfläche fehlt
  bis C3. Konten mit Zuweisungen bei mehreren Ausrichtern arbeiten bis dahin im ersten (sortiert nach Kennung).
- Offen: WebDAV-Export liest alle Ausrichter (Betreiber-Werkzeug); Mailvorlagen gehören dem Ausrichter, ihre Route
  verlangt ein Plattform-Recht; `/event/registration` grenzt nicht nach Kopfzeile ein; Konten, die an mehrere
  Ausrichter gebunden sind, zeigen in der Kontenliste auch Rollen des anderen; die Spalten-Vorgaben auf
  `FIRST_ORGANIZER` sind seit V202611281000 abgebaut.

- Review B4a (22.11.2026): Der Einzelabruf eines Kontos (`GET /user/{userId}`) folgt der Kontenregel der Liste (404
  sonst), und Liste wie Einzelabruf eines Ausrichters blenden Zuweisungen und Rollen anderer Ausrichter aus – der Punkt
  „zeigen auch Rollen des anderen“ ist damit geschlossen. Routen mit Plattform-Recht, deren Daten dem Ausrichter gehören
  (Mailvorlagen), antworten bei unbestimmtem Ausrichter ebenfalls 400 `ORGANIZER_REQUIRED` (`requireOrganizer()`).
  „Dazu immer die, an denen das Konto eine Zuweisung hat“ gilt jetzt auch ohne READ EVENT im Kontext (aus der Sitzung).
  Offen: Die Oberfläche sendet `X-Organizer` auch bei Anfragen mit Objekt; für ein Konto bei mehreren Ausrichtern
  widerspricht die Kopfzeile dann den Objekten des anderen Ausrichters (404, ADR-0115) – zu entscheiden mit C3.

- C2 (22.11.2026): **Das Objekt bestimmt den Kontext, die Kopfzeile wählt nur ohne Objekt.** Trägt eine Anfrage ein
  Objekt in Pfad oder Query, beachtet `RequestContextResolver.fromObjects` `X-Organizer` nicht mehr (vorher 404
  `ContextMismatch` bei Widerspruch); die Rechte kommen weiter allein aus den Zuweisungen im Kontext des Objekts. Die
  Leitung von B mit Kopfzeile A erreicht so ihre eigene Veranstaltung, die Leitung von A mit Kopfzeile A auf einer
  Veranstaltung von B bekommt wie zuvor keine Rechte (403 statt 404). Widersprechen sich zwei Objekte, bleibt es bei
  404. Test: `OrganizerContextResolutionTest` („das Objekt bestimmt den Kontext …“).

## Quellen

- Commits: `aed39f8a` (Filter und Kontextauflösung), `4295c74b` (Kopfzeile in der Oberfläche), `2394cdc3` (tote Batch-Schreiber)
- Plan: `docs/superpowers/plans/2026-11-22-b4a-trennung-nach-aussen.md`
- Specs: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (6.1–6.6, 10)
- Verwandte ADRs: ADR-0113, ADR-0115, ADR-0117

- Die Übergangs-Vorgaben der 23 Pflichtspalten `organizer` sind mit V202611281000 entfernt (Stufe B4a-Rest): Ein Schreibweg,
  der den Ausrichter vergisst, scheitert jetzt an `not null` statt still beim ersten Ausrichter zu landen; der
  jOOQ-Record verlangt `organizer` im Konstruktor, der Compiler findet jede Stelle.
