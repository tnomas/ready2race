# ADR-0142: Der Ausrichter meldet Materialbedarf, der Anbieter sagt zu

- Status: angenommen
- Datum: 2026-12-22
- Bereich: backend | frontend | datenbank | api | domäne

## Kontext

Materialanbieter gehören der Plattform und arbeiten für viele Veranstaltungen vieler Ausrichter (ADR-0109, 0110). In der Veranstaltung kann der Ausrichter einen Anbieter bisher nur einladen: Angebote legt allein der Anbieter an, der Ausrichter sieht weder Angebote noch Anfragen oder Zuteilungen, und die Einladung gilt ohne Zusage und ohne Nachricht. Eingestellt wird an fünf Orten auf drei Ebenen. Gewünscht ist, dass der Ausrichter in seiner Veranstaltung benötigtes Material anbieten kann und der Anbieter es bestätigt.

## Entscheidung

- Ein Bedarf des Ausrichters ist ein Angebot im Zustand `PROPOSED` (`material_offer.status`, `origin`); mit der Zusage des Anbieters wird dieselbe Zeile `ACTIVE`. Vereine fragen nur `ACTIVE`-Angebote an. Eigene Angebote des Anbieters sind sofort `ACTIVE`.
- Die Einladung trägt einen Zustand (`INVITED`, `ACCEPTED`, `DECLINED`); der Anbieter beantwortet sie. Angebote, Entscheidungen und Zuteilungen setzen `ACCEPTED` voraus.
- Der Ausrichter handelt mit UPDATE EVENT (einladen, Bedarf) und liest mit READ EVENT im Kontext alles, was seine Veranstaltung betrifft. MATERIAL bleibt eine Ressource der Plattform. Anfragen entscheiden, zuteilen und die Vergabe schließen darf an seiner Veranstaltung auch der Ausrichter (UPDATE EVENT); Flotte und Schadensakte pflegt nur der Anbieter. Schäden sieht der Ausrichter mit Fotos.
- Ein Ausrichter legt einen neuen Anbieter selbst an; bis der Kontakt bestätigt hat, sehen ihn nur dieser Ausrichter und die Betreiber. Materialarten bleiben ein Katalog der Plattform, anlegen dürfen Betreiber, Anbieter und Ausrichter.
- Abgerechnet wird nicht im System; ein Export je Veranstaltung und Anbieter liefert die Grundlage.
- Ein Einstieg je Veranstaltung: Einstellungen › Materialvermietung mit „Anbieter“ und „Bedarf und Angebote“; die App „Materialvermietung“ ist für den Ausrichter lesend sichtbar.
- Beim Duplizieren in eine echte Veranstaltung reisen Einladungen und Angebote als `INVITED` und `PROPOSED`; in eine Testveranstaltung mit ihrem Zustand.

## Verworfene Alternativen

- Eigene Tabelle für den Bedarf neben den Angeboten: zwei Gegenstände für eine Sache, und die Zusage müsste umkopieren.
- MATERIAL als Recht des Ausrichters: Er bekäme damit auch Flotte und Schadensakte fremder Anbieter; was er an seiner Veranstaltung tun darf, trägt UPDATE EVENT.
- Rechnungen der Miete im System schreiben: eigene Nummernkreise und Steuerfragen je Anbieter; ein Export genügt.
- Anbieter je Ausrichter anlegen: Die Ruderwerkstatt wäre mehrfach vorhanden, ihre Flotte ließe sich nicht über Veranstaltungen hinweg führen.
- Alles beim Alten lassen und nur erklären: Der Ausrichter bliebe ohne Sicht auf den Stand seiner eigenen Veranstaltung.

## Konsequenzen

- Zwei Migrationen (Angebotszustand, Einladungszustand), Bestand wird `ACTIVE` bzw. `ACCEPTED`; neue Mailvorlagen; neue Routen mit Zeilen in `RouteRights.kt`.
- Der Meldeassistent, die Auslastung und alle Sichten auf Angebote filtern auf `ACTIVE`; jede Stelle, die Angebote liest, muss den neuen Zustand kennen.
- Umsetzung in vier Stufen; Stufe 1 (lesende Sicht, ein Einstieg) braucht keine Migration.

## Quellen

- Specs: `docs/superpowers/specs/2026-12-22-materialvermietung-ausrichter-und-anbieter-design.md`
- Verwandte ADRs: ADR-0109, ADR-0110, ADR-0111, ADR-0115, ADR-0117, ADR-0131, ADR-0137, ADR-0141
