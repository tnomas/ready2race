# ADR-0132: Arbeitsplätze öffnen im eigenen Fenster und tragen einen gemeinsamen Kopf mit dem Zahnrad

- Status: angenommen
- Datum: 2026-11-28
- Bereich: frontend
- Rekonstruiert: nein

## Kontext

Leitstand (Zeitnahme), Regie (Livestream) und Sprecher-Board sind eigene Vollbild-Anwendungen (ADR-0112, ADR-0118).
Das ist gewollt. Der Weg dorthin fühlte sich falsch an: Der App-Umschalter und die Seitenleiste wechselten im selben
Fenster in das Vollbild, der Rahmen der Hauptanwendung verschwand ohne Ankündigung. Die Zeitnahme hatte dazu im
Rahmen eine Zwischenebene (Seitenleiste „Leitstand · Posten · Mobile Erfassung“, Zwischenseite `?tab=stations`), und
das Zahnrad der Kopfleiste sprang für Zeitnahme und Livestream in den Arbeitsplatz. Jeder Arbeitsplatz hatte einen
eigenen Kopf mit Rückpfeil und teils einem Knopf „Einrichten“, teils einem Zahnrad.

## Entscheidung

1. **Eigenes Fenster:** Ein Arbeitsplatz öffnet aus jedem Weg (App-Umschalter, Startseite der Veranstaltung,
   Schnellsprung, Einstellungsseite, Knöpfe auf Seiten im Rahmen) in einem eigenen, benannten Fenster
   (`r2r-<arbeitsplatz>-<veranstaltung>`, `components/workplace/workplaceWindow.ts`). Jeder Weg ist ein echter Link
   mit Ziel-Fenster, trägt dasselbe Symbol „öffnet in eigenem Fenster“ und den Namen des Arbeitsplatzes, nicht der
   App. Im App-Umschalter stehen die Arbeitsplätze unter einer Trennlinie „In eigenem Fenster“.
2. **Kein Fensterstapel:** Ein zweiter Klick öffnet kein weiteres Fenster. Er holt das offene nach vorn und setzt
   dessen Adresse nur, wenn es neu ist oder woanders steht (anderer Pfad, Betrieb statt „Einrichten“); ein laufender
   Arbeitsplatz wird nicht neu geladen. Reiter innerhalb des Arbeitsplatzes schreiben die Adresse deshalb nicht.
3. **Ein Kopf für alle Arbeitsplätze** (`components/workplace/WorkplaceBar.tsx`): links Name und Veranstaltung,
   rechts in fester Reihenfolge Zustandsmarken, Zahnrad, Vollbild (wo es das gibt), Schließen. Das Kleid bleibt je
   Arbeitsplatz. **Das Zahnrad ist der einzige Weg zu den Einstellungen des Arbeitsplatzes:** In Leitstand und Regie
   schaltet es den Zustand „Einrichten“ (dort steht dann „Fertig“), beim Sprecher öffnet es dessen Einstellungen.
4. **Schließen statt Rückpfeil** (`closeDecision`): Ein aus der Hauptanwendung geöffnetes Fenster schließt sich;
   ein direkt aufgerufener Arbeitsplatz führt auf die Startseite der Veranstaltung; wer nur diesen einen Arbeitsplatz
   bedient, sieht an der Stelle das Konto-Menü mit „Abmelden“. `workplaceBackLink` gibt es nicht mehr.
5. **Wer nur einen Arbeitsplatz bedient,** landet wie bisher direkt in ihm, im selben Fenster
   (`startPageRedirect`): Es gibt für ihn keine Hauptanwendung, die er verlassen würde.
6. **Zeitnahme ohne Zwischenseite:** Die App hat im Rahmen keine Bereiche mehr. Wer den Leitstand bedient (UPDATE
   TIMING), steigt dort ein; Erfassung eines Postens öffnen, per Link teilen und der Weg in die mobile Erfassung
   liegen im Leitstand unter „Geräte“. Wer nur Posten besetzt (APP_TIMING ohne UPDATE TIMING), bekommt die
   **Posten-Seite** (`/event/$eventId/timing/stations`) als vierten Arbeitsplatz im selben Kleid. `?tab=stations`
   leitet weiter.
7. **In der Hauptanwendung führt kein Zahnrad in einen Arbeitsplatz.** Die Einstellungsseite (ADR-0131) nennt
   „Zeitnahme einrichten“ und „Livestream einrichten“ als Wege in den Arbeitsplatz im Zustand „Einrichten“, für
   alle, die dort einrichten dürfen.

Was ein Arbeitsplatz ist und wer ihn sieht, sagt weiter nur das App-Verzeichnis (Ziele mit `kind: 'workplace'`).
Das ersetzt in ADR-0112 die Rückwege der Arbeitsplätze und den Wechsel im selben Fenster, in ADR-0118 das Zahnrad
der Kopfleiste als Weg ins „Einrichten“. Der Inhalt der Zustände „Einrichten“ (ADR-0118) bleibt.

## Verworfene Alternativen

- **Im selben Fenster bleiben und den Wechsel nur ankündigen:** Der Rahmen verschwindet weiter; wer zurückwill,
  braucht einen Rückweg, den jeder Arbeitsplatz anders löste.
- **Immer ein neues Fenster je Klick:** stapelt Fenster; ein zweiter Leitstand neben einem laufenden ist am
  Renntag eine Fehlerquelle.
- **Das benannte Fenster bei jedem Klick neu laden** (reiner Link mit Ziel-Fenster): Ein Leitstand im Rennen verliert
  seinen Zustand. Der Klick fragt deshalb zuerst nach dem Fenster; der Link bleibt für Mittelklick, Tastatur und
  Popup-Sperren.
- **Die Posten-Liste als Seite im Rahmen behalten:** Sie war die Zwischenebene, die wegfallen sollte; mit dem
  Leitstand sind dieselben Wege dort.
- **Das Schiedsrichter-Dashboard ebenso behandeln:** Es bleibt eine Seite im Rahmen; als eigene Vollbild-Anwendungen
  sind nur Regie, Sprecher und Zeitnahme gewollt.

## Konsequenzen

- Das Fenster des Arbeitsplatzes behält die Verbindung zum öffnenden Fenster (`rel="opener"`, gleiche Herkunft);
  „Schließen“ braucht sie. Gibt der Browser kein Fenster her (Popup-Sperre), läuft der Link mit Ziel-Fenster.
- Belegt im echten Chrome (28.11.2026): zweiter Tab; zweiter Klick ohne dritten Tab und ohne Neuladen; das benannte
  Fenster wird nach einem Neuladen der Hauptanwendung wiedergefunden; Wechsel „Einrichten“ → Betrieb im selben
  Fenster; „Schließen“ schließt den Tab. Safari und Firefox sind nicht geprüft.
- Alte Adressen `?settings=timing|livestream` führen weiter im selben Fenster in den Arbeitsplatz.
- Ein neuer Arbeitsplatz braucht einen Wert in `EventWorkplace`, einen Namen in `WORKPLACE_NAME_KEYS`, sein Ziel in
  `areaLink` und den Kopf `WorkplaceBar`.
- Der Leitstand liest `?tab=` nur als Anfangsreiter (Sprungziel der Weiterleitung von `?tab=stations`).
- Geräte-Seiten ohne Konto (Erfassung eines Postens per Geräte-Link, Boards, Stream-Szenen) und die Helfer-App
  bleiben unverändert.

## Quellen

- Spec: `docs/superpowers/specs/2026-11-28-einstellungen-und-arbeitsplaetze-design.md` (Abschnitt 5)
- Pläne: Stufenpläne W1 und W2 unter `docs/superpowers/plans/`
- Commits: `ed916f0d`, `7eb61605` (Fensterlogik, Wege, Kopf), `7247758a` (Zeitnahme ohne Zwischenseite),
  `982ae4f1` (Kopfleiste „Apps“)
- Verwandte ADRs: ADR-0112 und ADR-0118 (in Teilen ersetzt), ADR-0131, ADR-0125
