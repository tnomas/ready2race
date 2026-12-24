# Materialvermietung: Ausrichter meldet Bedarf, Anbieter sagt zu – Design

Stand 22.12.2026, entschieden (ADR-0142).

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
   und darf im Zweifel selbst entscheiden und zuteilen (Abschnitt 9).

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
| 4 | Neue Anbieter durch den Ausrichter, Materialarten durch Ausrichter und Anbieter, Abrechnungs-Export, Schäden mit Fotos und Entscheiden/Zuteilen für den Ausrichter (Abschnitt 9) | ja |

Jede Stufe ist für sich nutzbar. Stufe 1 behebt schon, dass der Ausrichter nichts sieht.

## 9. Entschieden am 22.12.2026

1. **Neuer Anbieter:** Ein Ausrichter legt einen Anbieter, den es auf der Plattform noch nicht gibt, selbst an (Name,
   Kontaktadresse). Der Kontakt bekommt einen Link und legt sein Konto an bzw. verbindet ein bestehendes. Bis dahin
   ist der Anbieter nur für diesen Ausrichter und die Betreiber sichtbar; Betreiber führen Dubletten zusammen.
2. **Materialarten:** Der Katalog bleibt einer für die ganze Plattform; anlegen dürfen Betreiber, Anbieter und
   Ausrichter (UPDATE EVENT bzw. UPDATE TEMPLATE beim Ausrichter). Ändern und löschen darf, wer die Art angelegt hat,
   solange niemand sonst sie nutzt, sonst der Betreiber.
3. **Abrechnung:** Das System rechnet nicht ab und schreibt keine Rechnungen. Es bietet einen Export (CSV) je
   Veranstaltung und Anbieter: bestätigte Anfragen mit Verein, Meldung, Art, Stück, Preisangabe und Tagen, als
   Grundlage für die Rechnung des Anbieters. Der Preis bleibt dafür ein Text; ein optionaler Betrag je Tag
   (`price_per_day`, Zahl) macht den Export rechenbar.
4. **Schäden:** Der Ausrichter sieht die Schäden seiner Veranstaltung mit Fotos.
5. **Der Ausrichter darf entscheiden und zuteilen:** Anfragen entscheiden, Stücke zuteilen, Ausnahmen je Lauf und
   „Vergabe geschlossen“ stehen an seiner Veranstaltung auch dem Ausrichter offen (UPDATE EVENT im Kontext). Jede
   solche Handlung nennt in der Oberfläche, wer sie vorgenommen hat (Ausrichter oder Anbieter); die Flotte und die
   Schadensakte selbst pflegt weiter nur der Anbieter. Abschnitt 4 gilt mit dieser Erweiterung.

## 10. Tests und Abnahme

- Backend: je Regel aus Abschnitt 3 und 4 ein Fall (`testComprehension`), Trennung nach Ausrichter und Anbieter
  (fremder Ausrichter 404, fremder Anbieter 403), Mail-Gate der Testveranstaltung, Migration gegen Bestand.
- Frontend: Zustandssätze und Sichtbarkeit der Aktionen als Logik mit Vitest.
- Handtest als Block im Testkatalog: Ausrichter lädt ein → Anbieter nimmt an → Bedarf → Zusage mit geänderter Anzahl
  → Verein fragt an → Entscheidung → Zuteilung → Ausrichter sieht den Stand; dasselbe mit Ablehnung.

## 11. Umsetzungsstand am 22.12.2026

Gebaut sind alle vier Stufen samt den Hilfe-Anleitungen (Stufe 4 am 23./24.12.2026).

Regeln, die beim Bauen entschieden wurden:

- Sichtbarkeit: Die Oberfläche zeigt die Materialvermietung dem, der die Veranstaltung einrichtet (UPDATE EVENT), und
  dem Anbieter; der Server lässt das Lesen schon mit READ EVENT zu. Sonst sähe jedes Konto mit Lesezugriff (Kasse,
  Zeitnahme, Sprecher) die App.
- `material_offer.requested_count` hält den Wunsch des Ausrichters fest; `planned_count` ist nach der Zusage die Zahl
  des Anbieters. Nur so bleibt „6 von 8 gewünschten“ sagbar.
- Je Anbieter und Materialart gibt es eine Zeile, Bedarf eingeschlossen. Der Anbieter ändert und löscht nur, was
  `ACTIVE` ist (sonst 409 `MATERIAL_OFFER_NOT_ACTIVE`); einen Bedarf beantwortet er. Der Ausrichter ändert und löscht
  nur seinen Bedarf im Zustand `PROPOSED` oder `DECLINED` (sonst 409 `MATERIAL_DEMAND_NOT_CHANGEABLE`); ein `PUT` auf
  einen abgelehnten Bedarf stellt ihn neu (wieder `PROPOSED`, neue Mail). Entschieden wird nur `PROPOSED`
  (409 `MATERIAL_OFFER_NOT_PROPOSED`). Fehlende Zahlen in der Zusage heißen „wie gewünscht“, Wechselzeit 30 Minuten.
- Das Dashboard des Anbieters rechnet nur mit `ACTIVE`-Angeboten; Bedarf und Abgelehntes stehen allein unter
  „Bedarf und Angebote“.
- Mails tragen keinen Link (keine Rückruf-Adresse im Spiel), aber Anbieter, Veranstaltung und die Einzelheiten.
  Empfänger auf der Seite des Ausrichters: Konten mit UPDATE EVENT aus einer Zuweisung an der Veranstaltung oder bei
  ihrem Ausrichter und das Konto, das den Bedarf gemeldet hat; plattformweite Betreiber nicht. Auf der Seite des
  Anbieters: Kontaktadresse und Konten des Anbieters.
- Materialarten liest auch, wer die Veranstaltung einrichtet (für „Bedarf melden“).
- Die Einladung bleibt bei `PUT /event/{id}/materialProvider/{providerId}` (Abschnitt 5 nennt `POST`); Stufe 3 gibt
  ihr den optionalen Rumpf `message`.
- Die Schäden-Routen des Ausrichters (`GET …/materialProvider/{providerId}/damage`, `…/damagePhoto/{photoId}`)
  verlangen, dass der Anbieter an der Veranstaltung eingeladen ist, und zeigen nur Schäden mit Bezug zu ihr.

### Stufe 3: Einladung mit Zustand (Migration `V202612221300`)

- `event_has_material_provider` trägt `status` (`INVITED`, `ACCEPTED`, `DECLINED`), `message`, `responded_at`,
  `responded_by` und zusätzlich `response_note` (die Notiz des Anbieters; Abschnitt 3 nennt sie nicht). Der Vorgabewert
  der Spalte ist `ACCEPTED`: Der Bestand und Seeds, die die Spalte nicht kennen, bleiben benutzbar; jeder Schreibweg
  der App setzt den Zustand ausdrücklich.
- Der Anbieter antwortet über `PUT /event/{eventId}/materialProvider/{providerId}/invitation` (`accept`, `note`), nur
  im Zustand `INVITED` (sonst 409 `MATERIAL_INVITATION_ANSWERED`). Nach einer Ablehnung lädt der Ausrichter mit
  demselben `PUT …/materialProvider/{providerId}` erneut ein (wieder `INVITED`, neue Mail); bei `INVITED` und
  `ACCEPTED` ändert ein zweites `PUT` nichts.
- OWN des Anbieters gilt bei `INVITED` und `ACCEPTED`. Angebot anlegen/ändern/löschen, Bedarf beantworten, Anfragen
  entscheiden, zuteilen und „Vergabe geschlossen“ verlangen `ACCEPTED` (409 `MATERIAL_INVITATION_NOT_ACCEPTED`).
  Nach der Ablehnung endet der Zugriff, und die Veranstaltung verschwindet aus der Liste des Anbieters.
- Bedarf meldet der Ausrichter bei `INVITED` und `ACCEPTED`, nicht bei `DECLINED`. Lehnt der Anbieter die Einladung
  ab, gilt wartender Bedarf als abgelehnt (mit derselben Notiz).
- Vereine sehen Angebote nur bei `ACTIVE` und Einladung `ACCEPTED`.
- Mails: Einladung an Kontaktadresse und Konten des Anbieters (mit der Nachricht), Annahme und Ablehnung an die Seite
  des Ausrichters, alle über `enqueueForEvent`.
- Duplizieren: In eine echte Veranstaltung reisen Anbieter als `INVITED` (ohne Nachricht und Antwort) und ihre
  Angebote, aktiv oder wartend, als Bedarf (`PROPOSED`, `origin = ORGANIZER`, Wunsch = bisherige Anzahl); abgelehnte Einladungen
  und abgelehnter Bedarf reisen nicht mit. Die Kopie verschickt keine Einladungs-Mails. In eine Testveranstaltung
  reist alles mit seinem Zustand.
- Oberfläche: Einstellungen › Anbieter zeigt je Anbieter den Zustand in Worten, Nachricht und Notiz, „Erneut
  einladen“ und Ausladen; der Anbieter sieht den Abschnitt ebenfalls (lesend, mit seiner Antwort). `/material` führt
  offene Einladungen unter „Braucht eine Antwort“ mit Annehmen und Ablehnen; dieselbe Antwort steht in der App und
  unter „Bedarf und Angebote“. Das Zahnrad führt den Anbieter nach „Bedarf und Angebote“.

### Stufe 4: Handeln, Materialarten, Abrechnung, neuer Anbieter (Migrationen `V202612221400` bis `V202612221430`)

**Entscheiden und Zuteilen durch den Ausrichter (`…1400`).** Anfragen entscheiden, Stücke zuteilen (auch je Lauf) und
„Vergabe geschlossen“ stehen neben dem Anbieter dem offen, der die Veranstaltung einrichtet. An der Zeile steht nur die
Seite, die gehandelt hat, kein Name. Entscheidet der Ausrichter, bekommt der Anbieter eine Mail; Zuteilungen und das
Schließen verschicken nichts. Flotte und Schadensakte bleiben beim Anbieter.

**Was der Ausrichter liest.** Die Flotte sieht er erst, wenn der Anbieter die Einladung angenommen hat. Schäden sieht er
nur mit Bezug zu seiner Veranstaltung und ohne Verursacher aus anderen Veranstaltungen.

**Materialarten (`…1410`).** Ein Katalog für die Plattform. Anlegen dürfen Betreiber, Anbieter und Ausrichter; ändern
und löschen darf der Besitzer, solange niemand sonst die Art nutzt, danach nur der Betreiber.

**Abrechnung (`…1420`).** CSV je Veranstaltung und Anbieter mit einer Zeile je bestätigter Anfrage und Summen je
Verein. Gerechnet wird nur mit dem freiwilligen Betrag je Tag; die Preisangabe für die Vereine bleibt freier Text und
wird nie gedeutet. Freie Texte sind gegen die Ausführung als Formel geschützt (Abrechnung und Schäden; der
Zeitnahme-Export ist davon unberührt).

**Neuer Anbieter (`…1430`).**

- Anlegen mit Name, Ansprechperson und Kontaktadresse; die Einladung an diese Veranstaltung gilt sofort, denn es gibt
  noch niemanden, der sie annehmen könnte. Bis zur Übernahme sehen ihn nur dieser Ausrichter und die Betreiber.
- Der Ausrichter vertritt ihn: Angebote und Stücke anlegen, Stücke löschen. Stücke bearbeiten geht erst nach der
  Übernahme, weil die Übersicht ihre Notiz nicht trägt und ein Speichern sie leeren würde.
- Der Link gilt 14 Tage und einmal, lässt sich erneut senden (höchstens drei in zehn Minuten) und zurückziehen. Nur das
  angemeldete Konto bestätigt; der Weg sagt nie, ob es zu einer Adresse ein Konto gibt. Ein Konto führt höchstens einen
  Anbieter. Ordnet der Betreiber ein Konto zu, gilt der Anbieter ebenfalls als übernommen.
- Aus einer Testveranstaltung geht kein Link hinaus.
- Betreiber führen zwei Anbieter zusammen, in einer Transaktion und mit einer Vorschau, die nennt, was wandert. Was sich
  nicht vereinen lässt, ergibt einen 409. Kontakt und Notiz der Quelle landen in der Notiz des Ziels. Das Ziel gilt
  danach als bestätigt, wenn die Quelle ein Konto hat, von der Plattform stammt oder einem anderen Ausrichter gehörte.

### Entschieden von Thomas am 22.12.2026 (nach Stufe 2)

- (a) Die App ist in der Oberfläche für Konten mit UPDATE EVENT sichtbar: bleibt.
- (b) Die Mail-Empfänger wie gebaut: bleibt.
- (c) Die Zusage hat keine Obergrenze und darf auch null sein: bleibt.
- (d) Der Ausrichter darf einen zugesagten Bedarf (`ACTIVE`, `origin = ORGANIZER`) zurückziehen, solange kein Verein
  ihn angefragt hat: gebaut. `DELETE …/demand/{offerId}` löscht die Zeile, der Anbieter bekommt die Mail
  `MATERIAL_DEMAND_WITHDRAWN`; mit lebenden Anfragen 409 `MATERIAL_DEMAND_HAS_REQUESTS`. Ein eigenes Angebot des
  Anbieters (`origin = PROVIDER`) zieht der Ausrichter nicht zurück.

### Offen für Thomas

- Soll das Duplizieren in eine echte Veranstaltung die Anbieter benachrichtigen? Heute geht keine Mail hinaus; die
  Einladung steht nur unter „Braucht eine Antwort“.
- Die Mails tragen weiter keinen Link.
