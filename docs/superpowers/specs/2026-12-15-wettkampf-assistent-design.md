# Wettkampf anlegen und Runden planen

Neue Wettkämpfe werden in fünf Schritten geplant. Das Formular prüft vor jedem Wechsel die Angaben des aktuellen Schritts. Die Übersicht am Ende erlaubt die Rückkehr zu früheren Schritten. Challenge-Veranstaltungen haben einen eigenen Ablauf und behalten ihr Formular. Für Änderungen an bestehenden Wettkämpfen bleibt die direkte Bearbeitung erhalten.

## Ablauf

- Das direkte Finale besteht aus einem Lauf mit offener Teamzahl.
- Die Qualifikation besteht aus einem offenen Vorlauf. Die ersten Teams erreichen das Finale entsprechend der gewählten Zahl von Startplätzen.
- Für K.-o.-Runden nutzen Assistent und Rundenplanung dieselbe Berechnung. Die Vorschau zeigt die vorgesehenen Läufe einschließlich Freilosen. Ein zusätzlicher Lauf um Platz 3 ist wählbar.
- Eine Rundenvorlage wird beim Anlegen auf dem Server übernommen. Wer später planen möchte, beginnt mit einem leeren Rundenplan.

Die Rundenübersicht springt zur gewählten Runde. Jeder Lauf zeigt die Zuordnung vom Einlauf über den Setzplatz zum nächsten Lauf. Die Vorschau verwendet die im Formular vergebenen Setzplätze und geht bei festen Teamzahlen von voller Besetzung aus. Der tatsächliche Rennverlauf hängt von den Meldungen, Abmeldungen und Ergebnissen ab.

## Speichern

Erst die abschließende Bestätigung legt den Wettkampf an. Ein neu berechneter Plan wird anschließend mit der zurückgegebenen Wettkampfkennung gespeichert. Scheitert der zweite Schritt, bleibt die Kennung im geöffneten Assistenten erhalten. Ein erneuter Versuch schreibt nur den Plan. Beim Schließen bleibt der Wettkampf bestehen. Die Zeitplanung erfolgt separat.

## Handprüfung

| Fall | Erwartung | Stand |
| --- | --- | --- |
| Leere Pflichtfelder, fehlende Besetzung | Der Assistent bleibt beim Eingabeschritt. | Im Browser geprüft |
| Qualifikation, vier Finalplätze, zurück zur Auswahl | Die Zahl bleibt erhalten. Null wird abgewiesen. | Bei 375 Pixel Breite geprüft |
| Sechs Teams im K.-o.-System | Drei Runden und zwei Freilose, Halbfinale mit den Paarungen 1/4 und 2/3 | Im Browser geprüft |
| Fehler beim Speichern der Runden und erneuter Versuch | Eine Anlage, zwei Schreibversuche für den Plan | Mit simulierten API-Antworten geprüft |
| Plan vollständig entfernen und abbrechen | Die Runden bleiben erhalten. | Im Browser geprüft |
| Anlage mit bestehender Rundenvorlage, Neuladen und Durchführung | Die übernommenen Läufe bleiben erhalten. | Offen |
