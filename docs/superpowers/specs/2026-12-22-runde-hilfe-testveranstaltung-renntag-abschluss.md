# Abschluss der Runde 21./22.12.2026: Testveranstaltung, Hilfe, Ebenen, Renntag

Zweig `claude/ready2race-improvements-ux-4ba43e`, Ausgangspunkt `9cde185b0`. Dieses Dokument sagt, was die Runde
gebaut hat, was davon in der laufenden App gesehen wurde, was offen ist und was entschieden werden muss. Der
Durchlauf der Regatta steht im [Protokoll](2026-12-21-regatta-durchlauf-protokoll.md) (Befunde N-1 bis N-45).

Stand der Prüfung am Endstand: Backend `Tests run: 2290, Failures: 0, Errors: 0, Skipped: 0`; Frontend `tsc -b` ohne
Fehler, Lint `72 problems (0 errors, 72 warnings)`, `Test Files 287 passed (287)`, `Tests 3357 passed (3357)`,
Build erfolgreich, generierter Client ohne Diff.

## 1. Was gebaut wurde

| Thema | Ergebnis | Entscheidung |
|---|---|---|
| Testveranstaltung und Duplizieren | Veranstaltung serverseitig duplizieren (`POST /event/{id}/duplicate`), wahlweise als Testveranstaltung und mit Meldungen; eine Testveranstaltung wird nie öffentlich, erzeugt keine Rechnungen, verschickt keine Mails und ist mit allen Daten löschbar; das Regattabüro kann in ihr melden; Kennzeichnung eines Testsystems über `INSTANCE_LABEL` | ADR-0135, ADR-0139, [Spec](2026-12-21-testveranstaltung-duplizieren-design.md) |
| Übungsregatta | entfernt; die Generalprobe des Zeitplans bleibt | ADR-0136 |
| Meldung | Regattabüro meldet für einen Verein („Für einen Verein melden“, `?clubId=`) und bearbeitet Meldungen; leere Meldung lässt sich nicht mehr anlegen, wo sie nicht mehr löschbar wäre; eine Person nur einmal je Boot; Nachmeldung nur, wo erlaubt; Entwurf des Meldeassistenten gehört dem Konto und verschwindet beim Abmelden | – |
| Hilfe | Hilfe-Zentrum `/help` und Schublade hinter dem Fragezeichen: 15 Rollen, 44 Anleitungen, 16 Störfälle, 11 Checklisten zum Drucken, Glossar, häufige Fragen; in de, en, da; Hilfe in der Helfer-App (`/app/hilfe`) | ADR-0136 |
| Ebenen | Jede Seite der Verwaltung nennt ihre Ebene (Plattform, Ausrichter, Veranstaltung); Seite „Die drei Ebenen“ (`/structure`); Rechnungen im Bereich „Ausrichter“; die Wörter „global“, „System“, „Installation“ sind aus der Oberfläche verschwunden | ADR-0137, [Spec](2026-12-21-ebenen-plattform-ausrichter-veranstaltung.md) |
| Renntag | Start nachtragen; Schiedsrichter nimmt „Beenden“ selbst zurück; Ergebnis speichern prüft den Stand (zweites Fenster bekommt 409 statt still zu überschreiben); Rang nach voller Messauflösung; DNF/DSQ/DNS ohne Platz; Ergebnisse gesammelt freigeben; ein abgewiesener Bildschirm kommt von selbst zurück | ADR-0138, ADR-0140, Regeln in `AGENTS.md` Abschnitt 4 |
| Gleichstand und Platzierungen | Ein Gleichstand hält die nächste Runde nur auf, wenn er die Rundengrenze berührt (Grund `TIED_PLACES`, das Regattabüro setzt die Plätze von Hand); Plätze werden an einer Stelle lückenlos gezählt (Reiter und PDF stimmen überein); die Ergebnisliste führt Boote ohne Wertung am Ende mit Grund und kennzeichnet offene Freigaben; ein Boot in Läufen lässt sich in jeder Meldephase abmelden; die Material-Zuteilung nennt, bei wem ein Stück schon steht | ADR-0140 |
| Oberflächen je Rolle | Verein (Zustandskarte, „Am Renntag“), Regattabüro (Vorbereitungsschritte, Kasse, Stand je Wettkampf), Publikum und Athlet:innen (Einstieg, Mein Event, Einladung), Helfer-App, Anzeigen (Board-Vorlagen), Sprecher, Regie, Materialanbieter | – |
| Rahmen | Fehlendes Recht und abgelaufene Sitzung sagen, was geschehen ist; Lauftitel ohne Dopplung | – |
| Sprachen | Englisch und Dänisch auf ein Wort je Sache gebracht, Richtschnur `docs/glossar-uebersetzung.md` | – |

Migrationen der Runde: `V202612212300__testveranstaltung.sql`, `V202612220100__zeitnahme_start_nachtragen.sql`.

## 2. Was in der laufenden App gesehen wurde

Zwei Durchläufe einer vollständigen Regatta (Vorbereitung, Meldung, Planung, Renntag, Störfälle, Danach), jede
Handlung in der Rolle, die sie im Betrieb ausführt; Einzelheiten im Protokoll. Im zweiten Durchlauf gesehen:
Duplizieren; Start nachtragen mit Fehlerfällen; Beenden zurücknehmen; zwei Fenster am selben Lauf; Gleichstand;
DNS/DNF/DSQ; Freigabe einzeln und gesammelt mit Board, Sprecher und öffentlicher Sicht davor und danach;
Ergebnis-PDF; Ummeldung und Abmeldung nach der Rundenanlage; Wertungskategorien; Material bis zum Stück am Lauf;
Büroprüfung von Hand; Check-in von Hand; Kasse; Zeitplan proben; Siegerurkunden; Siegerehrungsbogen;
Regie-Probemodus mit Szene über Geräte-Link; Posten „Ziel“ in der Helfer-App; Mein Event per Konto; rund 15
Anleitungen und 5 Störfälle der Hilfe.

## 3. Offene Handtests (nicht verifiziert)

Was hier steht, hat niemand in der laufenden App gesehen; es ist höchstens durch Tests belegt.

### P – Renntag und Zeitnahme

| Nr. | Fall | Erwartung |
|---|---|---|
| P1 | Start nachtragen für einen Lauf ganz ohne Zielzeiten | Knopf erscheint, sobald der Steg einen Start erfasst hat |
| P2 | „Wieder öffnen“ im Modus „nur das Regattabüro beendet“ | Schiedsrichter sieht den Knopf nicht |
| P3 | Dialoge des Renntags auf Englisch und Dänisch, an Telefon und Tablet | lesbar, nichts abgeschnitten |
| P4 | Stream-Szene und Posten nach 401/403 | erholen sich ohne Neuladen (bei Boards gesehen) |
| P5 | Start nachgetragen, ohne den Lauf je aufzurufen (N-45) | Sprecher und Band „Jetzt“ führen den Lauf als laufend |
| P6 | Scan mit Band in der Helfer-App, echte Kamera, echtes Telefon | Scan öffnet die Aufgabe |
| P7 | Helfer-App installiert, gegen einen gebauten Stand | Service Worker lädt, App startet ohne Netz |
| P8 | Übrige Phasen der Regie, Wirecast/OBS | Grafik on air wie in der Vorschau |

### P (Fortsetzung) – nach dem zweiten Durchlauf gebaut, nur durch Tests belegt

Am Endstand per Abruf gesehen: Platzierungen lückenlos (Platz 4 statt 5), DSQ mit Grund, Ergebnisliste als PDF mit
„Ohne Platz: DSQ/DNF/DNS“. In der Oberfläche hat diese Punkte niemand gesehen.

| Nr. | Fall | Erwartung |
|---|---|---|
| P9 | Gleichstand an der Rundengrenze | Durchführung nennt Lauf und Platz; nach Plätzen von Hand entsteht die Runde, und das nächste Speichern rechnet sie nicht zurück |
| P10 | Gleichstand abseits der Rundengrenze | nächste Runde entsteht ohne Rückfrage |
| P11 | Reiter „Platzierungen“, Siegerurkunden, Siegerehrungsbogen | dieselben Plätze wie die Ergebnisliste |
| P12 | Ergebnisliste mit offener Freigabe | Kopfzeile „noch nicht freigegeben“, nur wenn die Veranstaltung Freigaben verlangt |
| P13 | Abmelden in der Zeile bei laufendem Meldezeitraum und angelegten Runden | Boot steht abgemeldet am Ende |
| P14 | Material-Zuteilung: schon vergebenes Stück | Auswahl zeigt „Schon vergeben“ mit Boot; Warnung, falls die Läufe sich nicht prüfen lassen |
| P15 | Teilnahmeurkunden mit einem Konto ohne Verein | Seite nennt den Grund |
| P16 | Zeit von Hand, Kennzeichen „Meldungsnr.“ bei 1200 px | „3:31.0“ statt „0:03:31.0“; Zahl sichtbar |

### Q – Meldung, Kasse, Material

| Nr. | Fall | Erwartung |
|---|---|---|
| Q1 | Ummeldung vor der Rundenanlage; Abmeldung zurücknehmen | Boot fährt wieder, Listen stimmen |
| Q2 | Nachmeldung und Rechnungslauf der Nachmeldungen, Rechnungs-PDF, Mails | Rechnung trägt die Nachmeldegebühr |
| Q3 | Kasse in den Zuständen „bereit“ und „fertig“ mit Rückfrage | Rückfrage nennt Anzahl und Empfänger |
| Q4 | Melden in einer Testveranstaltung als Regattabüro (ADR-0139) | geht; ein Vereinskonto bleibt draußen |
| Q5 | Materialanfrage: bestätigt, Warteliste, Konflikt nach der Rundenanlage, Schaden | Verein sieht den Zustand, Anbieter den Konflikt |
| Q6 | Personen-Import, Einladung versenden, Boot mit Personen anderer Vereine | Vereinskette stimmt |
| Q7 | Abgleich der Bedingungen per Datei, Export/Import („Daten“, WebDAV), WebDAV einer Kopie | Auftrag läuft durch |
| Q8 | „Am Renntag“ beim Verein in den Stufen „in Kürze“, „vorbei“, „Ergebnis folgt“ | Satz passt zum Zustand |

### R – Hilfe, Ebenen, Einstieg

| Nr. | Fall | Erwartung |
|---|---|---|
| R1 | Checklisten wirklich drucken | ein Bogen je Liste, ohne Rahmen und Knöpfe |
| R2 | Hilfe für Ausrichter, Plattform, Boards, Geräte Schritt für Schritt folgen | jeder Schritt und jedes „Dorthin“ stimmt |
| R3 | Zwei Ausrichter: Umschalter, Namensanzeige, `OrganizerCatalogNotice`, Marke der Testveranstaltung im Umschalter | richtige Ebene, richtiger Ausrichter |
| R4 | `/platform/organizers`, `/material/admin`, `/invoices`, `/club` nach dem Umbau; mobile Seitenleiste | Ebene am Seitenkopf, nichts leer |
| R5 | Einstellungsseite bei etwa 1200 px (Abschnitt Ergebnisse) | Inhalt neben der Navigation sichtbar |
| R6 | Anmeldefehler, Passwort-Link, Einladung nach dem Absenden, Anmeldung nach abgelaufener Sitzung | verständlicher Satz, Rückweg an den Ort |
| R7 | Öffentliche Seiten im Dunkelmodus | bewusst hell oder dunkel, nicht halb |
| R8 | Englisch und Dänisch von Sprachkundigen lesen lassen | – |

### Block S – Materialvermietung zwischen Ausrichter und Anbieter (ADR-0142)

#### Stufen 1 bis 3

Durchlauf am 22.12.2026 in der laufenden App auf einer echten Kopie der „DM Coastal Rowing 2026“ („DM Coastal Rowing
2027 (Materialprobe)“), Leitung, zwei Anbieter-Konten und ein Vereinskonto je in eigenem Tab.

**Gesehen:**

- S1 Leitung öffnet die App Materialvermietung: Anfragen, Zuteilung und Schäden des Anbieters lesbar, kein
  Schreibknopf; bei mehreren Anbietern die Auswahl, im Kopf „Anbieter wechseln“. (Die Auswahl entfällt jetzt, wenn
  nur einer nicht abgelehnt hat – das ist nur durch Test belegt.)
- S2 Leitung sieht unter Schäden das Foto als Streifen an der Zeile (Bild geladen, 64×64 Testbild); kein
  Schreibknopf. Das Öffnen des Bildes per Klick wurde nicht geprüft.
- S4 „Bedarf melden“ als Leitung im Dialog; Zeile „Bedarf: 3 Stück · wartet auf Zusage“.
- S5 Zusage als Anbieter mit geänderter Anzahl und Preis: „zugesagt: 2 von 3 gewünschten · 55 € pro Tag ·
  Wechselzeit 30 min“.
- S6 Ablehnen mit Notiz: „abgelehnt: Zweier sind alle verliehen.“, Leitung sieht „Neu anfragen“ und den Papierkorb.
- S7 Meldeassistent des Vereins zeigt das zugesagte Material („mieten bei Bootshaus Nord · verfügbar · 55 € pro
  Tag“); Meldung mit Anfrage abgesendet. Der Anbieter bestätigt die Anfrage und teilt ein Stück zu („Vierer 2 #2“).
- S10 Mails in der Dev-Mailansicht und in der Tabelle `email`: Einladung (mit Nachricht), Annahme, Ablehnung der
  Einladung, neuer Bedarf, Zusage, Ablehnung, Rückzug des zugesagten Bedarfs – je an die richtige Seite.
- S12 Kopie in eine echte Veranstaltung: beide Anbieter „eingeladen …, noch keine Antwort“, ihre Angebote als Bedarf;
  keine Mail durch die Kopie.
- S13 Einstellungen › Anbieter als Leitung: Zustand in Worten, Ausladen mit Rückfrage, Einladen mit Nachricht,
  „Erneut einladen“ nach einer Ablehnung; Zeile der Übersicht „0 dabei · 2 Einladungen ohne Antwort“.
- S14 `/material` als Anbieter: Einladung unter „Braucht eine Antwort“ mit Nachricht; Annehmen in der App, Ablehnen
  mit Notiz im Dialog; nach der Ablehnung ist die Veranstaltung aus der Liste verschwunden, nach „Erneut einladen“
  wieder da.
- S15 Leitung zieht einen zugesagten Bedarf zurück (Rückfrage, „Bedarf zurückgezogen“, Mail an den Anbieter); mit
  einer Anfrage eines Vereins erscheint stattdessen der Satz „Zu diesem Material haben Vereine schon angefragt …“.
- S16 Hilfe „Einladung und Bedarf beantworten“ unter `/help/material-answer`; `/structure` nennt die
  Materialvermietung an der Veranstaltung.

**Offen (nur durch Tests belegt oder gar nicht):**

- S3 Ein Konto ohne UPDATE EVENT und ohne Anbieter (Kasse, Zeitnahme) sieht die App Materialvermietung nicht.
- S8 Startseite der Veranstaltung: Zustandssatz der Materialvermietung in allen Lagen (gesehen nur „1 Einladung ohne
  Antwort · Keine offenen Anfragen“).
- S9 `/material`: Veranstaltung mit wartendem Bedarf unter „Braucht eine Antwort“; vergangene getrennt.
- S11 Mailvorlagen des Ausrichters: die neuen Vorlagen (Einladung, Annahme, Ablehnung, Bedarf, Zusage, Ablehnung,
  Rückzug) sind wählbar.
- S17 In einer Testveranstaltung geht keine dieser Mails hinaus; Kopie in eine Testveranstaltung behält die Zustände.
- S18 Nach den vier Korrekturen aus dem Durchlauf nicht erneut gesehen: „Ihre Nachricht: …“ bei der Leitung, kein
  „Nichts zu tun“ bei wartender Einladung. Gesehen ist das Zahnrad des Anbieters nach „Bedarf und Angebote“.
- S19 Englisch und Dänisch der neuen Texte und Mails (Dänisch nie mit Sprachkenntnis gegengelesen).
- Hinweis: Die Meldung eines Vereins lässt sich nur von einer in `FRONTEND_ORIGINS` freigegebenen Adresse absenden
  (`localhost:5180`, nicht von Unteradressen wie `verein.localhost`).

#### Stufe 4: Handeln, Materialarten, Abrechnung, neuer Anbieter

Durchlauf am 24.12.2026 in der laufenden App auf derselben Veranstaltung, nacheinander als Leitung, Verein, Kontakt des
Anbieters und Betreiber in einem Tab.

**Gesehen:**

- S20 Einstellungen › Anbieter als Leitung: „Neuen Anbieter anlegen“ (Ruderwerkstatt); danach „dabei, noch kein Konto
  verbunden“ und „Link zur Übernahme an …, gültig bis …“. Die Mail mit Link steht in der Tabelle `email`. Der Durchlauf
  fand hier einen Absturz der Seite (Zugriff auf einen fehlenden Kontext); behoben und erneut gesehen.
- S21 Link erneut senden mit berichtigter Adresse, Link zurückziehen mit Rückfrage („Zurzeit gilt kein Link zur
  Übernahme“).
- S22 Bedarf und Angebote für den vertretenen Anbieter: „Angebot anlegen“ mit Betrag 42,50, Stück anlegen; die
  Fläche zum Anlegen einer Materialart bietet bei gleichem Namen die vorhandene Art an.
- S23 Verein fragt das Angebot im Meldeassistenten an und sendet ab.
- S24 Leitung bestätigt die Anfrage („vom Ausrichter entschieden“) und teilt ein Stück zu („vom Ausrichter zugeteilt“);
  der Anbieter bekommt die Mail über die Entscheidung.
- S25 Abrechnungs-Export: Semikolon, UTF-8 mit Kennung, 1 Stück × 42,50 × 3 Tage = 127,50, Summe je Verein und gesamt.
  Nicht in einer Tabellenkalkulation geöffnet.
- S26 Übernahme: abgemeldet nur „Anmelden“/„Konto anlegen“ ohne Namen des Anbieters; angemeldet mit Name und Ausrichter;
  nach „Anbieter übernehmen“ steht „Material“ sofort im Menü, `/material` führt die Veranstaltung, das Angebot ist
  bedienbar. Derselbe Link ein zweites Mal: „ungültig, abgelaufen oder schon eingelöst“.
- S27 Betreiber: Chip „Noch nicht übernommen“; Zusammenführen nennt, was wandert, und sperrt bei gemeinsamer
  Veranstaltung mit Begründung; nach dem Ausladen gelingt es, das Stück ist gewandert, der Kontakt steht in der Notiz.
- S28 Hilfe „Material für die Regatta besorgen“, `/structure` und der Störfall „Der Materialanbieter ist nicht
  erreichbar“.

**Offen (nur durch Tests belegt oder gar nicht):**

- S29 Übernahme mit einem neu angelegten Konto; ein Konto, das schon einen Anbieter führt; abgelaufener Link.
- S30 Neue Materialart wirklich anlegen, als Ausrichter und als Anbieter; ändern und löschen nach fremder Nutzung.
- S31 „Vergabe geschlossen“ durch den Ausrichter; Ausnahme je Lauf durch den Ausrichter.
- S32 Ein zweiter Ausrichter sieht den nicht übernommenen Anbieter nicht; Flotte erst ab Annahme; Schäden ohne fremden
  Verursacher.
- S33 In einer Testveranstaltung geht kein Link hinaus, die Oberfläche sagt es.
- S34 Zusammenführen mit Konten, Anfragen, Zuteilungen und Schäden.
- S35 Englisch und Dänisch der neuen Texte und der Mail (Dänisch nie mit Sprachkenntnis gegengelesen).

## 4. Offene Befunde

- Ummelden und Abmelden kann der Verein nach Meldeschluss nicht selbst; einen Weg „Regattabüro anfragen“ gibt es
  nicht, nur den Kontakt des Ausrichters.
- Nach Meldeschluss liefert die Meldevorlage Einträge ohne Namen und ohne Stand der Leihmaterial-Anfrage.
- Sprecher-Arbeitsplatz hat vier Zahnräder (Arbeitsplatz und je Panel).
- Veranstaltungsliste des Materialanbieters ohne Datum und ohne offene Anfragen je Veranstaltung.
- Einladungsseite zeigt das Formular auch bei ungültigem Link; „Mein Event“ sortiert Veranstaltungen alphabetisch
  (das Datum fehlt in der Antwort); der Zeitplan ist nicht nach Verein oder Person durchsuchbar.
- Start nachgetragen, ohne den Lauf je aufzurufen: Sprecher führt ihn als „Anstehend“, das Band „Jetzt“ gar nicht (N-45).
- Einige Hilfe-Stellen sind überholt (`de.guides.ts` um Zeile 131, 514, 590–606 samt en/da); `getClub` aus einer
  Veranstaltung sendet kein `?event=`.
- Ein Hinweis am Posten fehlt, wenn eine Zielmarke vor dem Start erfasst wird (der Leitstand zeigt es).
- Nach abgelaufener Sitzung gehen Formulareingaben weiter verloren; die Einblendung verschwindet beim Seitenwechsel.
- Deutsche Reste „Partie“, „Rennen“, „Anmeldung“; mehrere dänische Rollenbeschreibungen sind englisch.
- Der Body des Commits `82f317193` enthält einen Hinweis auf die Arbeitsweise; die Historie wurde nicht umgeschrieben.
  Beim Zusammenfassen der Commits fällt er weg.

- Materialvermietung (Durchlauf 22.12.): „offene Schäden: 1“ steht in Einstellungen › Anbieter auch an einer frischen
  Kopie (die Zahl zählt Schäden des Anbieters ohne Bezug zur Veranstaltung); die Navigation zeigt der Leitung
  „Bedarf und Angebote – nur lesen“, obwohl sie dort Bedarf meldet; der Abschnitt „Anbieter“ wiederholt mit
  „Materialanbieter“ fast den Seitentitel; in der Angebotsliste des Anbieters stehen mehrere gefüllte Knöpfe.

## 5. Entscheidungen, die anstehen

1. `INSTANCE_LABEL=` in `.env.example` nachtragen (die Datei war in der Runde nicht beschreibbar).
2. Testveranstaltungen sind nie öffentlich, also lassen sich Live-Seite und „Mein Event“ an ihnen nicht proben:
   Vorschau-Link für Konten mit Recht?
3. Gleichstand an der Rundengrenze: Die App entscheidet ihn nie selbst, das Regattabüro setzt die Plätze von Hand
   (ADR-0140). Eine Regel (etwa Zeit der Vorrunde) wäre eine eigene Entscheidung.
4. „Daten“ (Export/Import) gehört dem Ausrichter, prüft aber das Plattform-Recht WEB_DAV; die Leitung eines
   Ausrichters sieht den Eintrag nicht. Empfehlung: in den Bereich „Plattform“ oder eigenes Recht; braucht ein ADR.
5. Löschen einer echten Veranstaltung ohne Meldungen nimmt jetzt auch Caterer-Buchungen und Protokolle mit: gewollt?
6. Wettkampfleitung ohne CREATE INVOICE: gewollt?
7. Anrede: „Mein Event“ und Favoriten duzen, alles andere siezt.
8. Begriffe: „Mitglieder“ → „Personen“, „Externer Verein“ → „Startet für“, „Benutzer:innen“ → „Konten“.
9. Vereinskonten landen immer auf der Übersicht statt in der zuletzt geöffneten Veranstaltung.
10. Der Schiedsrichter öffnet einen selbst beendeten Lauf wieder (ADR-0138); das „Rückgängig“ mit fünf Sekunden ist weg.
11. Plätze sind jetzt überall lückenlos gezählt; ein Nachdruck älterer Urkunden kann hinter einem Boot ohne Wertung
    um eins abweichen.
12. Sobald Runden existieren, ist Abmelden in jeder Meldephase möglich (vorher nur nach Meldeschluss).
