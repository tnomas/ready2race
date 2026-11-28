# Seed-Skripte für den Teststand

SQL-Seeds, mit denen sich einzelne Testkatalog-Fälle in der Dev-Datenbank nachstellen lassen,
ohne die Oberfläche von Hand zu befüllen.

## Konventionen

Jeder Seed folgt denselben Regeln, damit mehrere Seeds nebeneinander in derselben Datenbank
liegen können, ohne sich zu stören:

- **Eigener UUID-Präfix für alle Zeilen.** Jede vom Seed erzeugte Zeile beginnt mit den vier
  Hex-Zeichen des Seeds. Damit ist jederzeit erkennbar, wem eine Zeile gehört.
- **Cleanup-Block ganz vorn.** Der Seed löscht zuerst seine eigenen alten Zeilen — ausschließlich
  den eigenen Präfix, in FK-Reihenfolge (Kinder vor Eltern). Dadurch ist jeder Seed beliebig oft
  wiederholbar, und fremde Daten bleiben unangetastet.
- **`set search_path` und `set time zone 'Europe/Berlin'`** am Anfang: die Spalten sind
  `timestamp without time zone`, der Server läuft auf UTC, die Anwendung rechnet in Berlin.
- **Kopfkommentar**, der den Aufbau und die getesteten Fälle beschreibt.

## Belegte Präfixe

| Präfix | Seed | Wofür |
| --- | --- | --- |
| `5eed` | `seed-zeitstrahl.sql` (nicht im Repo) | Grundstand Zeitstrahl / Live-Dashboard |
| `f0de` | `seed-foerde.sql` (nicht im Repo) | Große Regatta über zwei Renntage, volle Rundenkette |
| `fee1` | `seed-freilos.sql` (nicht im Repo) | Freilos-Fälle |
| `a4f1` | [`2026-08-06-seed-auflagen.sql`](2026-08-06-seed-auflagen.sql) | Auflagen (D6), Ersatzleute (D7), Renngemeinschaften (G6) |
| `c4a1` | [`2026-08-06-seed-challenge.sql`](2026-08-06-seed-challenge.sql) | Challenge-Event für die Teilnahmeurkunden (G15, G16, G18, G22) |
| `7e57` | [`2026-08-07-seed-schiedsrichter-testrennen.sql`](2026-08-07-seed-schiedsrichter-testrennen.sql) | Übungsrennen für die Schiedsrichter: Vorlauf setzen → durchführen → Progression ins Finale |
| `71ed` | [`2026-08-30-seed-zeitnahme-livestream.sql`](2026-08-30-seed-zeitnahme-livestream.sql) | Interne Zeitnahme (Posten, Profile, Ton-Sätze, Startsequenzen, Marken, Zwischenzeiten) und Livestream-Szenen |
| `5eed0009` | [`docs/seeds/seed-material.sql`](../../seeds/seed-material.sql) | Materialvermietung: zwei Anbieter, Flotte, Anfragen in allen Zuständen, Wettkämpfe M1 (mit Läufen), M2 (Meldeformular), M3 (ohne Angebot), Schaden, Board, Stream-Szene, Mein-Event-Code. Unterpräfix von `5eed` (der DM-Seed `docs/seeds/seed-dm-coastal-2026.sql` trägt Zeilen der `5eed000x`-Familien, u. a. `5eed0001`; er muss vorher eingespielt sein); Testkatalog `../specs/2026-11-14-materialvermietung-testkatalog.md` |

Ein neuer Seed nimmt einen bisher unbenutzten Präfix und trägt sich hier ein.

## Voraussetzungen und Stand (geprüft am 28.11.2026 gegen `V202611281400`)

Gegen eine frisch migrierte Datenbank (einmal das Backend gestartet):

| Seed | Stand |
| --- | --- |
| `docs/seeds/seed-club-name-rules-rowing.sql`, `2026-08-07-seed-schiedsrichter-testrennen.sql`, `2026-08-30-seed-zeitnahme-livestream.sql` | laufen eigenständig |
| `docs/seeds/seed-dm-coastal-2026.sql` | läuft eigenständig: legt Veranstaltung `5eed0001-…`, die acht Vereine `5eed0002-…` und ihre Vereinsmeldungen `5eed000a-…` an, falls sie fehlen (bei vorhandenem Zeitstrahl-Grundstand bleiben diese Zeilen unberührt) |
| `docs/seeds/seed-material.sql` | setzt den DM-Seed voraus |
| `docs/seeds/seed-block-l-wertungskategorien.sql` | **verfallen auf frischen Datenbanken:** hängt Wertungskategorien an die Veranstaltung `9d27f0ee-…` einer alten Entwicklungs-Datenbank, die kein Seed anlegt |
| `2026-08-06-seed-auflagen.sql`, `2026-08-06-seed-challenge.sql` | **veraltet:** schreiben `competition_match.currently_running`, die Spalte fiel mit `V202608091400` |

Keiner der Seeds schreibt Rollen, Standard-Bankkonto/-Kontakt, Zähler oder Mailvorlagen. Seit `V202611281000` haben
die Spalten `organizer` keine Vorgabe mehr: Seeds, die Veranstaltungen oder Katalogeinträge anlegen, setzen den ersten
Ausrichter (`00000000-0000-0000-0001-000000000001`) ausdrücklich.
Die Seeds im Repo laufen ohne eigene Transaktion: immer mit `--single-transaction` einspielen, sonst bleibt nach einem
Abbruch der Cleanup halb ausgeführt.

> **Ablage:** Die älteren Seeds lagen in einem gitignorierten Worktree; seit dessen Auflösung am
> 10.08.2026 liegen sie — weiterhin ungetrackt — im Hauptcheckout unter `.superpowers/sdd/`.
> Neue Seeds liegen hier im Repo. Ob die älteren nachziehen, entscheidet Thomas.

## Einspielen

Dev-Datenbank starten (`cd backend && docker compose up -d`), dann:

```sh
docker exec -i backend-db-1 psql -U developer -d ready2race -v ON_ERROR_STOP=1 --single-transaction \
  < docs/superpowers/seeds/2026-08-06-seed-auflagen.sql
```

`--single-transaction` sorgt dafür, dass bei einem Fehler nichts halb Eingespieltes zurückbleibt;
`ON_ERROR_STOP=1` bricht beim ersten Fehler ab statt weiterzulaufen.

Der Seed darf mehrfach hintereinander eingespielt werden — der Cleanup-Block räumt den eigenen
Präfix vorher weg. Das gilt auch, nachdem in der Oberfläche damit gearbeitet wurde: QR-Codes,
Anwesenheits-Scans und Urkunden-Jobs zu den eigenen Personen werden mit entfernt.

## `2026-08-06-seed-auflagen.sql` (Präfix `a4f1`)

Eine kleine Regatta mit einem Renntag, einem Wettkampf (Coastal Mixed Doppelvierer mit
Steuerperson), zwei Runden (Vorlauf → Finale) und vier Booten. Beide Runden sind bereits
materialisiert, der Vorlauf läuft. Deckt ab:

- **D6 Auflagen** — alle vier Zustände nebeneinander an Boot „Nordwind 1“: erfüllte Pflicht,
  fehlende Pflicht, fehlende optionale, sowie eine Auflage mit verletztem Zeitfenster. Eine
  Auflage ist rollenbezogen (nur Steuerperson).
- **D7 Ersatzleute** — eine Auswechslung mit Grund an Boot „Schleiwind 1“, in die Folgerunde
  vererbt.
- **G6 Renngemeinschaften** — Boot „RG Nordwind/Schleiwind“ mit Crew aus zwei Vereinen; das Event
  setzt `mixed_team_term = 'Renngemeinschaft'`.

Alle Zeitstempel stehen fest auf dem 06.08.2026 im Skript; ein `update`-Block am Ende zieht den
Renntag auf `current_date` und verschiebt alle Zeiten um denselben Versatz, sodass der Vorlauf
zwölf Minuten vor dem Einspielen gestartet ist. Die im Kopfkommentar gerechneten
Zeitfenster-Abstände bleiben dabei exakt erhalten. Am besten tagsüber einspielen — mitten in der
Nacht rutschen die frühen Programmpunkte rechnerisch auf den Vortag.

## `2026-08-06-seed-challenge.sql` (Präfix `c4a1`)

Die „Winter-Challenge 2026“ — das erste Challenge-Event in der Dev-Datenbank. Ohne eins lässt
sich die Teilnahmeurkunde nicht erzeugen (`CertificateService` antwortet mit „Event is not a
challenge event“), deshalb waren G15, G16, G18 und G22 bislang ungeprüft. Zwei Wettkämpfe
(Einer und Doppelzweier) mit abgelaufenem Wertungszeitraum, zwei Vereinen und fünf Personen:

- **drei Personen mit bestätigtem Ergebnis** — eine davon (Mette Kjærgaard) mit Ergebnissen aus
  beiden Wettkämpfen, damit die Summenbildung der Urkunde sichtbar wird (38500 + 52400 =
  90900 m).
- **eine Person mit unbestätigtem Ergebnis** (Antje Duschek) — sie fällt heraus, weil das Event
  auf `submission_needs_verification = true` steht. Flag umstellen, und sie kommt dazu: so sind
  beide Zweige der Abfrage in `ChallengeResultParticipantViewRepo` prüfbar.
- **eine Person ohne Ergebnis** (Ruben Ostermann) für den Fehlerfall `NoResults`.
- Namen und Vereine mit `æ`, `ø` und `ś` für den PDF-Sanitizer.

Die Zeitstempel stehen fest in der Vergangenheit, ein Versatz-Block wie im `a4f1`-Seed ist hier
nicht nötig: geprüft wird nur, ob `challenge_end_at` vor „jetzt“ liegt, und es gibt keinen
laufenden Lauf. Der Seed lässt sich also zu jeder Tageszeit einspielen.

Die Vorlage vom Typ `CERTIFICATE_OF_PARTICIPATION` liegt bereits in der Datenbank und wird vom
Seed nicht angefasst.

## `2026-08-07-seed-schiedsrichter-testrennen.sql` (Präfix `7e57`)

Ein Übungsrennen, an dem die Schiedsrichter ihre Ansicht einmal komplett durchspielen können,
ohne die echte Regatta anzufassen: eine eigene Veranstaltung „Schiedsrichter-Testrennen“
(Flensburg, Renntag Do 13.08.2026, `chain_progression_mode = 'SCHIEDSRICHTER'`), vier Vereine mit
je einem Einer, ein Wettkampf „Testrennen Einer“ (T1) mit zwei Runden:

- **Vorlauf** (`is_qualification`, Massenfeld über alle vier Boote) →
- **Finale** (zwei Boote; die Plätze 1 und 2 des Vorlaufs rücken über
  `competition_setup_participant` nach).

**Bewusst ist nichts materialisiert.** Genau das ist die Übung: Der Vorlauf ist ein *nicht
gesetzter* Lauf. Die Schiedsrichter setzen ihn selbst (der Zeitstrahl-Slot wechselt von `WAITING`
auf `LINKED`), aktivieren ihn, tragen Ergebnisse ein und beenden ihn — und sehen beim Setzen des
Finales, dass die ersten beiden Boote dort von selbst stehen. Damit ist die Progression sichtbar,
statt erklärt werden zu müssen.

Der Zeitstrahl des Renntags trägt drei Einträge:

| Zeit | Eintrag | Zustand |
| --- | --- | --- |
| 17:00 (30 min) | Programmpunkt „Einweisung Schiedsrichter“ | `FREE` — ein reiner Programmpunkt ohne Lauf |
| 17:30 (20 min) | Vorlauf | `WAITING` |
| 18:00 (15 min) | Finale | `WAITING` |

Die Zeiten stehen fest auf dem 13.08.2026 (Vorabend der Regatta) — ein Versatz-Block wie im
`a4f1`-Seed ist hier nicht nötig, weil nichts läuft: Der Zustand hängt am Setzen und Aktivieren
durch die Schiedsrichter, nicht an der Uhrzeit.

**Zeitnahme:** Der Seed setzt bewusst kein Zeitnahme-System. Für einen Durchlauf mit RaceClocker
gehören die beiden Ergebnis-Adressen in die Voreinstellung der Veranstaltung
(Veranstaltung → Einstellungen → Zeitnahme) — von dort erbt der Wettkampf sie.

## `2026-08-30-seed-zeitnahme-livestream.sql` (Präfix `71ed`)

Die Veranstaltung „Zeitnahme- und Streamtest": ein Renntag (heute), sechs Vereine, drei
Wettkämpfe (Sprint 500 m als Frauen- und Männer-Doppelzweier, Langstrecke 6 km als
Mixed-Doppelzweier), 16 Boote, 32 Personen. Zweck ist ein Teststand für die **interne** Zeitnahme
und die **Stream-Domäne** — beides zusammen, weil die Szenen nur dann etwas zeigen, wenn darunter
echte Läufe in echten Zuständen liegen.

Alle Zeiten sind relativ zum Einspielzeitpunkt gerechnet (Hilfsfunktionen `pg_temp.t`/`pg_temp.ms`
über einen Anker). Der Seed kann also zu jeder Tages- und Nachtzeit eingespielt werden und ergibt
immer dieselbe Lage — anders als die älteren Seeds braucht er keinen Verschiebe-Block am Ende.

**Sechs Läufe, sechs Zustände** — die ganze Zustandsleiter auf einmal:

| Lauf | Zustand | wofür |
| --- | --- | --- |
| W3 Zeitfahren | beendet **in Klärung** | „Vorläufig" auf der Ergebnisgrafik |
| W1 Vorlauf | **beendet**, voll gewertet | jüngstes Ergebnis, Strafzeit, DNF |
| W2 Vorlauf | **läuft** seit 110 s | Uhr, Zwischenzeiten, Einlauf-Ticker |
| W1 Finale | **in Vorbereitung** | Startliste, scharfe Startsequenz |
| W2 / W3 Finale | **anstehend** | Tagesprogramm, „Nächstes Rennen" |

**Zeitnahme.** Fünf Posten (Start, zwei SPLIT, Ziel im scharfgeschalteten Betrieb, plus eine
ANZEIGE, die den Start spiegelt). Die Mole steht im Sprint bei 250 m und auf der Langstrecke bei
4000 m — derselbe Posten, zwei Distanzen, genau der Fall, für den `competition_timing_station`
existiert. Zwei Ton-Sätze, drei Zeitnahmetypen, und der Profilbaum ist auf **allen vier Ebenen**
belegt (Veranstaltung → Wettkampf → Runde → Partie). Von vier Startsequenzen ist genau eine
**scharf** (das W1-Finale) — der Knopf, auf den alles wartet; die übrigen sind Historie, darunter
ein abgebrochener Fehlstart-Versuch. 49 Marken, davon eine bewusst **unzugeordnet** am Zielposten:
der Übungsfall für die Klick-Zuordnung.

Die offiziellen Zeiten decken Strafzeit (10 s, kostet drei Plätze), DNF und das Abschneiden auf
ZEHNTEL ab. Ihre `applied_fingerprint`-Spalten sind feldgetreu mitgeschrieben — ohne sie hielte
die Übernahme jedes Ergebnis für fremd und fasste es nie wieder an. Belegt: ein
`POST /timing/officialTimes/compute` über den W1-Vorlauf rechnet aus den Marken exakt dieselben
Zeiten und lässt Plätze, Timecodes und Zwischenzeiten unangetastet.

**Livestream.** Drei Szenen mit fertigen Geräte-Token, die der Seed am Ende als Adressen ausgibt
(`raise notice`):

- **Hauptkamera** — transparent, Vollausstattung. Startliste, Nächstes Rennen, Runden und Ergebnis
  teilen sich `BOTTOM_CENTER` und lösen einander über die Platz-Priorität ab. Direkt nach dem
  Einspielen läuft diese Kette einmal von selbst durch: Ergebnis (15 s) → Startliste (5 s) →
  Nächstes Rennen. Tagesprogramm und Streckenbild sind eingerichtet, aber **aus** — beide kennen
  kein Zeitfenster und lägen sonst dauerhaft als Vollbild über der Kamera; sie gehören der Regie.
- **Zielkamera** — schmal: Uhr oben links, Ergebnis als Vollbild, Einlauf-Ticker links.
- **Probe (Chroma)** — `trial_mode`, Chroma `#00b140`. Läuft ohne jeden echten Lauf in einer
  Drei-Minuten-Schleife und legt jede Grafik auf einen **eigenen** Platz: in einem Blick ist zu
  sehen, ob alle Bausteine zeichnen.

Regie-Zeilen (`stream_override`) legt der Seed absichtlich **keine** an. AUTO ist der Normalfall,
und eine vorbelegte Handschaltung wäre beim Testen genau die Verwirrung, die das Kontroll-Panel
(`/event/<id>/streamPanel`) aufklären soll.

Die Klartext-Token sind sprechend statt zufällig (`71edPostenStart…`, `71edStreamHauptkamera…`) —
Teststand, kein Betrieb. Auf einer echten Veranstaltung stellt die Oberfläche sie aus.
