# Materialvermietung: Ausrichter meldet Bedarf, Anbieter sagt zu – Design

Stand 22.12.2026, Entwurf zur Entscheidung (ADR-0142, Status offen). Nichts davon ist gebaut.

## 1. Anlass

Die Materialvermietung (ADR-0109 bis 0111) kennt Anbieter schon als Sache der Plattform: Ein Anbieter wie die
Ruderwerkstatt gehört keinem Ausrichter und keiner Veranstaltung und kann an beliebig vielen Regatten beteiligt
sein. Was fehlt, ist die Seite des Ausrichters. Die Prüfung am 22.12. im laufenden Stand ergab:

| Was | Wo | Wer |
|---|---|---|
| Anbieter anlegen, Materialarten | Plattform › „Anbieter und Materialarten“ (`/material/admin`) | Betreiber |
| Konto einem Anbieter zuordnen | Konto-Dialog | Betreiber |
| Stücke | „Flotte“ (`/material`) | Anbieter |
| Anbieter einladen | Einstellungen › Anbieter der Veranstaltung | Ausrichter (UPDATE EVENT) |
| Angebote, „Vergabe geschlossen“ | Einstellungen › Materialvermietung › Angebote und Vergabe | Anbieter |
| Anfragen entscheiden, zuteilen, Schäden | App „Materialvermietung“ | Anbieter |

Fünf Orte auf drei Ebenen, keiner zeigt den ganzen Weg. Die Leitung eines Ausrichters

- kann kein Material anbieten: Angebote legt nur der Anbieter an (UPDATE MATERIAL wirkt nur für Anbieter und Betreiber);
- sieht den Stand nicht: Die App öffnet sich für sie nicht (stille Umleitung auf die Übersicht), der Abschnitt
  „Materialvermietung“ der Einstellungen fehlt ihr; sichtbar sind zwei Zahlen je Anbieter;
- lädt einseitig ein: Der Anbieter ist sofort dabei, sagt nicht zu und erfährt es nicht per Mail;
- kann keinen neuen Anbieter und keine neue Materialart ins Spiel bringen.

## 2. Zielbild

Drei Rollen, ein Weg:

1. **Der Ausrichter lädt einen Anbieter in die Veranstaltung ein.** Der Anbieter bekommt eine Mail und nimmt an oder
   lehnt ab.
2. **Der Ausrichter meldet Bedarf:** Materialart, Anzahl, optional Preisvorstellung und eine Notiz, gerichtet an
   einen eingeladenen Anbieter.
3. **Der Anbieter sagt zu:** Er bestätigt den Bedarf, wie er ist oder mit geänderter Anzahl und geändertem Preis,
   oder lehnt ab. Erst mit der Zusage ist es ein Angebot, das Vereine bei der Meldung anfragen können. Eigene
   Angebote legt der Anbieter weiter selbst an; sie gelten sofort.
4. **Vereine fragen an, der Anbieter entscheidet und teilt zu** – unverändert.
5. **Der Ausrichter sieht alles, was seine Veranstaltung betrifft** (Angebote, Anfragen, Zuteilungen, Schäden),
   lesend. Entscheiden und Zuteilen bleibt beim Anbieter: Es ist sein Material.

Der Anbieter bleibt ein Gegenstand der Plattform und ist für viele Veranstaltungen vieler Ausrichter tätig; seine
Flotte gibt es einmal.

## 3. Daten

Eine Migration (Umbau, kein Abbau):

- `event_has_material_provider` bekommt `status` (`INVITED`, `ACCEPTED`, `DECLINED`), `responded_at`,
  `responded_by`, `message` (Text der Einladung). Bestand: `ACCEPTED`.
- `material_offer` bekommt `status` (`PROPOSED`, `ACTIVE`, `DECLINED`), `origin` (`PROVIDER`, `ORGANIZER`),
  `organizer_note`, `provider_note`, `decided_at`, `decided_by`. Bestand: `ACTIVE`, `PROVIDER`.

Ein Bedarf ist also ein Angebot im Zustand `PROPOSED`, kein eigener Gegenstand: Mit der Zusage wird dieselbe Zeile
`ACTIVE`, und alles, was an Angeboten hängt (Anfragen, Auslastung, Wechselzeit), gilt ohne Übersetzung.

Regeln:

- Anfragen von Vereinen nur auf `ACTIVE` und nur bei `ACCEPTED`; der Meldeassistent zeigt nichts anderes.
- Einen Bedarf (`PROPOSED`, `origin = ORGANIZER`) ändert und löscht der Ausrichter; ab `ACTIVE` ändert nur der
  Anbieter. Ein abgelehnter Bedarf bleibt mit der Notiz des Anbieters sichtbar und lässt sich neu stellen.
- Ein `ACTIVE`-Angebot mit Anfragen löscht niemand (wie heute).
- Lehnt der Anbieter die Einladung ab oder wird er ausgeladen, gelten die heutigen Regeln des Ausladens (bestehende
  Anfragen sperren es).
- Jede Mutation, die eine Anzeige ändert, bumpt `EventChangeMarker` (ein Bedarf ändert keine Anzeige, die Zusage schon).

## 4. Rechte

Kein neues Privileg.

| Handlung | Recht |
|---|---|
| Anbieter einladen, ausladen; Bedarf anlegen, ändern, löschen | UPDATE EVENT im Kontext der Veranstaltung (wie heute das Einladen) |
| Angebote, Anfragen, Zuteilungen, Schäden der Veranstaltung lesen | READ EVENT im Kontext (voll, nicht OWN) |
| Einladung beantworten; Bedarf bestätigen, ändern, ablehnen; eigene Angebote; entscheiden, zuteilen, Schäden | UPDATE MATERIAL OWN am eigenen Anbieter (oder plattformweit) |

`Access.applies` lässt MATERIAL OWN heute an Veranstaltungen gelten, die den Anbieter eingeladen haben. Das bleibt
für `INVITED` und `ACCEPTED` so (sonst könnte der Anbieter nicht antworten); die Routen für Angebote, Entscheidung
und Zuteilung verlangen zusätzlich `ACCEPTED`. MATERIAL bleibt eine Ressource der Plattform; der Ausrichter bekommt
kein Material-Recht, er arbeitet über seine Rechte an der Veranstaltung. Jede neue Route steht in `RouteRights.kt`,
Rumpf-Kennungen prüft `requireInContext`.

## 5. API

- `POST /event/{id}/materialProvider/{providerId}` nimmt optional `message`, legt `INVITED` an und verschickt die Mail.
- `PUT /event/{id}/materialProvider/{providerId}/invitation` `{accept, note}` – Anbieter.
- `POST|PUT|DELETE /event/{id}/materialProvider/{providerId}/demand[/{offerId}]` – Ausrichter.
- `PUT /event/{id}/materialProvider/{providerId}/offer/{offerId}/decision` `{accept, plannedCount?, priceText?, changeoverMinutes?, note?}` – Anbieter.
- `GET /event/{id}/materialProvider/{providerId}/overview` und die Angebotsliste zusätzlich mit READ EVENT (lesend);
  `MaterialOfferDto` trägt `status`, `origin`, die Notizen.
- `GET /materialProvider/{providerId}/event` (Liste des Anbieters) trägt Datum, Zustand der Einladung, offene
  Bedarfe und offene Anfragen je Veranstaltung (schließt den offenen Wunsch J-W1).

Mails nur über `EmailService.enqueueForEvent` (in einer Testveranstaltung bleiben sie liegen): Einladung und neuer
Bedarf an die Kontaktadresse und die Konten des Anbieters; Antwort und Entscheidung an die Konten mit UPDATE EVENT an
der Veranstaltung. Neue Vorlagen-Schlüssel mit Texten in de, en, da.

## 6. Oberfläche

**Ein Einstieg je Veranstaltung:** Einstellungen › Gruppe „Materialvermietung“ (sichtbar mit aktiver App) mit zwei
Abschnitten, die Ausrichter und Anbieter beide sehen, jeder mit seinen Handgriffen:

- „Anbieter“ (zieht aus der Gruppe „Veranstaltung“ hierher): je Anbieter der Zustand in Worten – „eingeladen am …,
  noch keine Antwort“, „dabei“, „abgelehnt: …“ – und für den Ausrichter „Anbieter einladen“.
- „Bedarf und Angebote“: je Anbieter eine Liste mit Zustand je Zeile – „Bedarf, wartet auf Zusage“, „zugesagt: 6 von
  8 gewünschten, 55 € pro Tag“, „eigenes Angebot des Anbieters“, „abgelehnt: …“. Hauptaktion für den Ausrichter
  „Bedarf melden“, für den Anbieter „Angebot anlegen“; am wartenden Bedarf für den Anbieter „Zusagen“ (Dialog mit
  Anzahl, Preis, Wechselzeit, Notiz) und „Ablehnen“. „Vergabe geschlossen“ bleibt hier.

Oben steht ein Satz, wer was tut: „Der Ausrichter meldet, was gebraucht wird. Der Anbieter sagt zu und entscheidet
die Anfragen der Vereine.“

**App „Materialvermietung“:** für den Ausrichter lesend sichtbar (`read` im App-Verzeichnis, Reiter Anfragen,
Zuteilung, Schäden ohne Schreibknöpfe; bei mehreren Anbietern der vorhandene Umschalter). Die Startseite der
Veranstaltung zeigt den Zustand der App auch ihm („2 Bedarfe warten auf Zusage · 3 Anfragen offen“).

**Anbieter außerhalb der Veranstaltung:** `/material` zeigt zuerst, was eine Antwort braucht (Einladungen, Bedarfe),
dann die Veranstaltungen mit Datum und offener Arbeit, dann die Flotte.

**Plattform:** „Anbieter und Materialarten“ bleibt beim Betreiber. Die Seite „Die drei Ebenen“ und die Hilfe
bekommen den Weg in drei Sätzen; neue Anleitungen „Material für die Regatta besorgen“ (Ausrichter) und „Einladung
und Bedarf beantworten“ (Anbieter).

## 7. Duplizieren

Der Teil „Materialvermietung“ (ADR-0141) kopiert Einladungen und Angebote. In eine echte Kopie (Folgejahr) reisen
sie als `INVITED` und `PROPOSED` mit `origin = ORGANIZER`: Der Anbieter sagt für das neue Jahr neu zu. In eine
Testveranstaltung reisen sie mit ihrem Zustand, damit sich proben lässt.

## 8. Stufen

| Stufe | Inhalt | Migration |
|---|---|---|
| 1 | Lesende Sicht des Ausrichters (App, Angebote), ein Einstieg in den Einstellungen, Satz zur Rollenteilung, Liste des Anbieters mit Datum und offener Arbeit | nein |
| 2 | Bedarf melden und zusagen (`material_offer.status`/`origin`), Mails dazu | ja |
| 3 | Einladung mit Zusage (`event_has_material_provider.status`), Mail, Duplizieren nach Abschnitt 7 | ja |
| 4 | Neue Anbieter und Materialarten ohne Betreiber (siehe offene Fragen) | offen |

Jede Stufe ist für sich nutzbar. Stufe 1 behebt schon, dass der Ausrichter nichts sieht.

## 9. Offene Fragen

1. **Neuer Anbieter:** Darf ein Ausrichter einen Anbieter, den es auf der Plattform noch nicht gibt, selbst anlegen
   (Name, Kontaktadresse; der Kontakt bekommt einen Link und legt sein Konto an), oder bleibt das beim Betreiber?
   Vorschlag: selbst anlegen, sichtbar zunächst nur für diesen Ausrichter und die Betreiber, bis der Kontakt
   bestätigt hat; Betreiber führen Dubletten zusammen.
2. **Materialarten:** Bleiben sie ein Katalog der Plattform, den nur der Betreiber pflegt? Vorschlag: Anbieter dürfen
   Arten anlegen (es ist ihr Material), Ausrichter wählen aus dem Katalog; der Betreiber räumt auf.
3. **Preis:** Bleibt er ein freier Text ohne Abrechnung (ADR-0109), auch wenn der Ausrichter eine Preisvorstellung
   nennt? Vorschlag: ja.
4. **Sicht des Ausrichters auf Schäden:** lesen ja, mit Fotos? Vorschlag: Liste ohne Fotos.
5. **Darf der Ausrichter im Notfall selbst entscheiden und zuteilen** (Anbieter am Regattatag nicht erreichbar)?
   Vorschlag: nein; der Betreiber kann es mit dem plattformweiten Recht.

## 10. Tests und Abnahme

- Backend: je Regel aus Abschnitt 3 und 4 ein Fall (`testComprehension`), Trennung nach Ausrichter und Anbieter
  (fremder Ausrichter 404, fremder Anbieter 403), Mail-Gate der Testveranstaltung, Migration gegen Bestand.
- Frontend: Zustandssätze und Sichtbarkeit der Aktionen als Logik mit Vitest.
- Handtest als Block im Testkatalog: Ausrichter lädt ein → Anbieter nimmt an → Bedarf → Zusage mit geänderter Anzahl
  → Verein fragt an → Entscheidung → Zuteilung → Ausrichter sieht den Stand; dasselbe mit Ablehnung.
