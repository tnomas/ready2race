# ADR-0120: Die Oberfläche prüft je Bereich das Recht seiner App und schreibt die Veranstaltung in Abschnitten

- Status: angenommen
- Datum: 2026-11-20
- Bereich: frontend

## Kontext

Seit B3a/B3b (ADR-0117, ADR-0119) prüft der Server je App ein eigenes Recht und nimmt die Einstellungen der
Veranstaltung in sieben Abschnitten an (`PUT /event/{id}/setup|settings/<abschnitt>`). Die Oberfläche fragte an
rund 40 Stellen noch „Veranstaltung ändern“ (UPDATE EVENT), schrieb über das alte `PUT /event/{id}` (das alle sieben
Abschnittsrechte zugleich verlangt) und las Kataloge ohne `?event=`. Folge: Eine Meldestelle sah ihr Zahnrad nur
lesend, die Kasse bekam Fixieren-Knöpfe, die in 403 endeten, und Konten mit Rolle nur an einer Veranstaltung
bekamen auf jeden Katalog 403.

## Entscheidung

1. **Ein Bereich, ein Recht.** Wer einen Bereich bedient (`visible`, `writes`, Schreibknöpfe, Abschnitt im Zahnrad),
   hält das Recht der App dieses Bereichs; gelesen wird mit READ EVENT bzw. dem Leserecht der App:
   Planung UPDATE COMPETITION, Meldungen UPDATE REGISTRATION, Renntag UPDATE EXECUTION, Ergebnisse UPDATE RESULT,
   Kasse UPDATE INVOICE, Schiedsrichter UPDATE LIVE_DASHBOARD, Zeitnahme UPDATE TIMING, Anzeigen UPDATE BOARD
   (Sprecher liest mit READ BOARD), Livestream UPDATE STREAM, Aufgaben/Schichten UPDATE TASK, Kataloge
   UPDATE/READ TEMPLATE. UPDATE EVENT bleibt „Veranstaltung einrichten“ (Stammdaten, Veröffentlichung, Dokumente,
   Anbieter einladen) und bedient **keinen** App-Bereich mehr. Zusammengesetzte Regeln folgen dem Server: Hinweis
   für alle EXECUTION oder BOARD, Check-in/-out von Hand LIVE_DASHBOARD oder EXECUTION.
2. **Zuordnung an einer Stelle.** Das App-Verzeichnis (`eventApps.ts`) trägt je Bereich und je Abschnitt das Recht
   und je Abschnitt, wer ihn ändert (`readOnlyNoteKey`). Die Abschnitte der Veranstaltung mit Feldern, leerbaren
   Feldern und Recht stehen in `components/event/settings/eventSettingsSections.ts`.
3. **Eine Schreibstelle, Teil-Update.** `writeEventSettings` teilt einen Patch nach dieser Tabelle und schickt je
   Abschnitt nur die geänderten Felder; geleert wird über `clear`. Frisch lesen entfällt. „Veranstaltung
   einrichten“ und die Zahnräder schreiben beide über diese Stelle. Niemand ruft `updateEvent` (`PUT /event/{id}`).
4. **`EntityTable`** schreibt mit `parentResource` und liest mit `readResource` (Bereichsrechte kennen nur UPDATE).
5. **Kataloge aus einer Veranstaltung** tragen `?event=<id>` über `utils/catalogQuery.ts`; gemeinsame Bausteine
   (Wettkampf-Formular, Rundenstruktur) bekommen die Veranstaltung als Eigenschaft.
6. **Meldungsnummern-Regel** ist ein Schalter in ⚙ Meldungen; die Fixierung zeigt sie und verweist dorthin.
7. Geprüft wird weiter die **flache Privilegienliste** des Kontos; die Verengung auf die Zuweisungen einer
   Veranstaltung (`grants`) folgt in C2 und ändert keine dieser Zuordnungen.

## Verworfene Alternativen

- UPDATE EVENT als Oder-Recht neben dem App-Recht lassen („wer U EVENT hat, bedient alles“): Der Server verlangt das
  App-Recht; eine Rolle mit nur U EVENT hätte Knöpfe gesehen, die in 403 enden.
- Eine eigene Rechte-Funktion je Seite statt Konstanten: verteilt die Zuordnung wieder; die Konstanten aus
  `privileges.ts` sind die Sprache des Servers.
- Frisch lesen vor jedem Abschnitts-Schreiben beibehalten: Das Teil-Update schickt keine fremden Felder mehr mit;
  ein Lesen kostet nur eine Anfrage und liefert Konten ohne Kasse-Recht kein `invoicePrefix`.
- Die Fixierung weiter mit Haken: Der Server liest die Regel jetzt an der Veranstaltung; zwei Orte für eine
  Einstellung widersprächen ADR-0116.

## Konsequenzen

- Eine eigene Rolle mit nur einem App-Recht bedient genau diesen Bereich und sein Zahnrad.
- Wer nur UPDATE EVENT hat, sieht das Regattabüro lesend; das ist gewollt.
- Neue Felder der Veranstaltung gehören in genau einen Abschnitt in `eventSettingsSections.ts` (der Typ zwingt dazu,
  sobald der generierte Abschnitts-Request das Feld trägt). Neue Katalog-Abrufe aus einer Veranstaltung nutzen
  `catalogQuery`.
- B3c kann `PUT /event/{id}`, `UpdateEventRequest` und `alignMaterialNumbers` entfernen.
- Die Vorgabe des Ausrichters (`/assignedBankAccount`, `/assignedContact` ohne `event`) bleibt für Konten nur an
  einer Veranstaltung unlesbar (403); die Zeile zeigt dann nur die eigene Zuweisung.

## Quellen

- Commits: `22c1992e` (Plan), `303a0c56` (Schreibstelle), `8ccfe063` (App-Verzeichnis, Zahnräder, Fixieren),
  `ad134fc2` (Seiten, Tabellen, Kataloge), `cf1346f0` (Fläche beim Ortswechsel, 403-Erkennung)
- Plan: `docs/superpowers/plans/2026-11-20-a4-oberflaeche-rechte-je-app.md`
- Verwandte ADRs: ADR-0112, ADR-0114, ADR-0116, ADR-0117, ADR-0118, ADR-0119
