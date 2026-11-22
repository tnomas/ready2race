# B4a – Trennung nach außen: Lesen filtern, Rückfall und Spalten-Vorgaben abbauen

Stand 22.11.2026 · Zweig `claude/apps-ausrichter-05a36e` · Design Abschnitte 6 und 10 · ADR-0113, 0115, 0117 → ADR-0123

## Ziel

Kein Konto sieht in einer Liste oder einem Einzelabruf Daten eines Ausrichters, in dessen Kontext seine Anfrage nicht
geprüft wurde. Ein zweiter Ausrichter wäre technisch möglich, wird aber **nicht freigelegt** (kein Anlegen, keine
Auswahl-Oberfläche; C3). Mit genau einem Ausrichter verhält sich die Installation für jeden Nutzer wie heute.

## Architektur (Entscheidungen)

1. **Filter an einer Stelle je Liste:** Dienste holen den Ausrichter über `OrganizerContext.ofRequest()` (geprüfter
   Kontext) und reichen ihn an die Repo-Funktionen (`page`/`count`/`all`/Eindeutigkeit). Keine Row-Level-Security,
   kein Schema je Ausrichter (ADR-0123, verworfen).
2. **Kontextauflösung ohne Übergang:** Objekt in Pfad/Query → Kopfzeile `X-Organizer` → genau ein Ausrichter aus den
   Zuweisungen des Kontos → genau ein Ausrichter der Installation → sonst „nicht bestimmbar“ (Plattform). Ist der
   Kontext nicht bestimmbar und trägt die Anfrage nur ein volles Recht auf einer Ressource des Ausrichters bzw. der
   Veranstaltung, antwortet sie 400 `ORGANIZER_REQUIRED`. Konten mit nur eigenem Bereich (Verein, Anbieter) und
   Plattform-Routen bleiben ohne Kopfzeile nutzbar.
3. **Konten:** Betreiber (Plattform-Zuweisung mit Plattform-Recht auf Konten) sehen alle; sonst sieht ein Ausrichter
   die Konten mit Zuweisung bei ihm oder an seinen Veranstaltungen und die, die er eingeladen hat bzw. deren Einladung
   eine Rolle bei ihm trägt. Jobs bleiben in `GET /role` für alle sichtbar, eigene Rollen nur beim eigenen Ausrichter.
4. **Öffentliche Listen** (`GET /event/public`, `/event/registration`, öffentliches `GET /event`, `/ratingCategory`
   anonym): alle Ausrichter der Installation; `X-Organizer` grenzt ein.
5. **Frontend:** sendet `X-Organizer` an einer Stelle im API-Client, sobald `grants` mehr als einen Ausrichter
   nennen (Auswahl in `localStorage`, Vorgabe: der erste); mit einem Ausrichter sendet es nichts.
6. **Spalten-Vorgaben:** tote Batch-Schreiber ohne Ausrichter weg; Migration nimmt die Defaults auf `FIRST_ORGANIZER`
   von allen `organizer`-Spalten (nur wenn sauber fertig; sonst als Rest benannt).

## Aufgaben

1. Abnahmetest `OrganizerListSeparationTest`: zwei Ausrichter mit je einem Satz Katalog-/Vorlagen-/Standard-Objekten,
   Veranstaltungen, Rechnung, eigener Rolle, Konto, Einladung; jede GET-Route ohne Pfadparameter mit Leitung A und
   Leitung B; im Rumpf darf keine Kennung des anderen Ausrichters stehen. Tabelle aller GET-Listen mit Einordnung,
   Vollständigkeits- und Veraltet-Prüfung.
2. Filter in Repos/Diensten bis der Test grün ist; Eindeutigkeit (Name vergeben) je Ausrichter; Repo-Funktionen aus der
   Übergabe (`getByEvent(null)`, `deleteByEvent(null)`, Vorlagen-Zuordnungen, Mailvorlagen, Pace-Referenzen).
3. Kontextauflösung: Tests (ein Ausrichter aus Zuweisungen; Betreiber bei einem bzw. zwei Ausrichtern; 400), dann
   Umbau `RequestContextResolver`/`OrganizerContext`, `AuthError.OrganizerRequired`, `ErrorCode`, Vertrag, i18n.
4. Frontend: Kopfzeile im Client, Logik in `utils/` mit Vitest.
5. Spalten-Vorgaben: Batch-Schreiber, Migration, `clean test`, Seeds.
6. Doku: ADR-0123, AGENTS.md §1/§4, `docs/rechte.md`, Testkatalog Block B4a, Übergabe.

## Nicht in B4a

Einstiegsseite und Erscheinungsbild je Ausrichter, Absender je Ausrichter, Ausrichter anlegen/verwalten, Herabstufen
plattformweiter Zuweisungen, Auswahl-Oberfläche über das Nötigste hinaus (B4b/C3).
