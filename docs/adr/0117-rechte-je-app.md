# ADR-0117: Jede App hat ihr Recht; organisationsweite Schreibrechte wirken nur beim Ausrichter

- Status: angenommen
- Datum: 2026-11-20
- Bereich: backend | api | datenbank | domäne

## Kontext

Bis B2 war `UPDATE EVENT` der Universalschlüssel: Wer eine Veranstaltung ändern durfte, durfte auch planen, den
Renntag durchführen, die Zeitnahme einrichten, Helfer einteilen und die Kataloge des Ausrichters (Gebühren,
Vorlagen, Bankverbindungen …) ändern. Eine Rolle je App (Design 5.4, 7.4) war so nicht abbildbar. Dazu kam ein
Sicherheitsbefund aus dem B3-Plan: Weil der Kontext einer Anfrage aus jedem Objekt in Pfad oder Query kommt (ADR-0115),
erreichte ein Konto mit Rolle nur an Veranstaltung X mit `?event=X` die Schreibrouten des Ausrichters
(`POST /fee?event=X`, `POST /role?event=X`, `POST /event?event=X`), und `DELETE /event/X` löschte X. Gegen das
B2-Backend belegt (Testkatalog B3a, `curl`).

## Entscheidung

1. **Bedienen und Einrichten trennt die Ressource, keine neue Aktion.** Neue Ressourcen `COMPETITION` (Planung),
   `EXECUTION` (Renntag), `TIMING` (Zeitnahme), `TASK` (Helfer) – je nur `UPDATE` – und `TEMPLATE` (Kataloge und
   Vorlagen des Ausrichters, `READ`/`UPDATE`). Wiederverwendet: `REGISTRATION`, `INVOICE`, `RESULT`,
   `LIVE_DASHBOARD`, `BOARD`, `STREAM`. Wer `UPDATE` auf der Ressource einer App hält, bedient sie und richtet sie
   ein; Helfer bedienen über die `APP_*`-Ressourcen, Geräte über ihr Token. Lesen der Veranstaltung bleibt
   `READ EVENT` (alle Lesesichten, ADR-0114). `UPDATE EVENT` heißt danach „Veranstaltung einrichten“ (Stammdaten,
   Veröffentlichung, Dokumente, Anbieter einladen); bis B3c verlangt das alte `PUT /event/{id}` alle Abschnittsrechte
   zugleich.
2. **Nur beim Ausrichter** (`isOrganizerOnly`, `AccessScope.kt`): `CREATE EVENT`, `DELETE EVENT` und jedes
   Nicht-Lesen auf `TEMPLATE` und `ROLE` wirken nie aus einer Zuweisung an einer Veranstaltung – geprüft an der einen
   Stelle `Access.applies`, also auch dann nicht, wenn die Anfrage mit `?event=` im Kontext der Veranstaltung läuft.
   Rollen mit solchen Privilegien bleiben an Veranstaltungen zuweisbar; die Privilegien schweigen dort und zählen dort
   nicht zur Teilmengenregel der Vergabe.
3. **Kataloge im Veranstaltungskontext:** Die Katalog-Lesungen nehmen die optionale Query `event` (ohnehin
   Kontextparameter). Gelesen wird mit `READ TEMPLATE` oder dem Recht des Bereichs, der den Katalog braucht (z. B.
   Gebühren: Planung, Meldungen, Kasse); ein Konto mit Rolle nur an der Veranstaltung liest so die Kataloge ihres
   Ausrichters, nie die eines anderen. Zuordnungen je Veranstaltung (Bankverbindung, Kontakt, Dokumentvorlage)
   schreibt der Bereich, dem sie gehören (Kasse; bei Vorlagen nach Dokumenttyp Kasse/Meldungen/Renntag), die Vorgabe
   des Ausrichters `UPDATE TEMPLATE`.
4. **Niemand verliert ein Recht** (Migration `V202611202100__rechte_je_app.sql`): Die Migration legt die neuen
   Privilegien selbst an und gibt jeder Rolle mit `UPDATE EVENT` alle zwölf Teilrechte, jeder Rolle mit `READ EVENT`
   `READ TEMPLATE`. `Job.kt` trägt dasselbe (sonst nähme `JobSeeder.syncExact` es den statischen Rollen wieder).

## Verworfene Alternativen

- **Eigene Aktion „einrichten“:** vervielfacht jede Ressource; die Helfer-Trennung leisten schon die `APP_*`.
- **READ-Varianten der neuen Ressourcen:** doppelten die Lesesichten von ADR-0114.
- **SPEAKER, RENTAL, JUDGING & Co. als Ressourcen:** ohne eigene Prüfstelle bzw. Umbenennung ohne neue Trennung.
- **Abbildung „Zuweisung an Veranstaltung ⇒ Lesen beim Ausrichter“ in `Access.applies`:** gälte für jede Route im
  Ausrichter-Kontext (`GET /event`, `/invoice`) und öffnete Daten anderer Veranstaltungen.
- **Bestandsrechte im Startcode statt in Flyway zuordnen:** bräuchte eine Marker-Tabelle für „schon gelaufen“, sonst
  bekäme eine Rolle, der man ein Teilrecht bewusst genommen hat, es bei jedem Start zurück.
- **Befund nur an den drei Routen schließen:** Jede künftige Schreibroute des Ausrichters wäre wieder offen; die Regel
  gehört an die eine Prüfstelle.

## Konsequenzen

- Bewusste Weitung: Eine Bestandsrolle mit `UPDATE EVENT`, der `UPDATE` auf REGISTRATION/INVOICE/RESULT/
  LIVE_DASHBOARD/BOARD/STREAM fehlte, darf danach auch Meldungen bearbeiten, Rechnungen als bezahlt markieren,
  Challenge-Ergebnisse prüfen, Dashboard-, Board- und Stream-Aktionen ausführen. Jede Rolle mit `READ EVENT` liest
  danach auch die Dokument-Vorlagen (bisher nur mit `UPDATE EVENT`). Messabfrage in den Betriebshinweisen.
- Bewusste Verengung (der Befund): Zuweisungen an einer Veranstaltung legen keine Veranstaltung mehr an, löschen keine,
  schreiben keine Kataloge und keine Rollen. Wer das an einer Veranstaltung brauchte, braucht eine Zuweisung beim
  Ausrichter.
- Eine neue Route nennt das Recht ihres Bereichs, nicht `UPDATE EVENT`; die Sperrklinke im `AppRightsMatrixTest`
  zählt die verbliebenen Stellen. Neue Routen mit diesen Rechten gehören in `testing/RouteRights.kt`.
- Die Oberfläche prüft bis zur Umstellung (Spur A nach B3b) weiter `updateEventGlobal`; das trägt, weil Admin und
  Wettkampfleitung alle Teilrechte haben.
- Offen für B3b: Abschnitte von `PUT /event`, Jobs neu bündeln (Zeitnahme bekommt `UPDATE TIMING`), Kandidatenliste
  der Anbieter, `invoicePrefix` nur für die Kasse, die restlichen OWN-Stellen.

## Quellen

- Plan: `docs/superpowers/plans/2026-11-16-b3-rechte-je-app.md` (B3a)
- Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (5.4, 6, 7, 10, 11)
- Tests: `AccessTest`, `AppRightsMigrationTest`, `AppRightsMatrixTest`, `RouteSeparationTest`
- Verwandte ADRs: ADR-0114, ADR-0115, ADR-0116
