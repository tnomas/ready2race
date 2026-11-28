# ADR-0127: Die Verwaltung hat zwei Bereiche – „Ausrichter“ (gewählter Mandant) und „Plattform“ (Betreiber); Betreiber legen Ausrichter an, wählen einen aus und stufen plattformweite Zuweisungen herab

- Status: angenommen
- Datum: 2026-11-28
- Bereich: backend | frontend | api | domäne

## Kontext

Seit B4 (ADR-0123, ADR-0126) sind Ausrichter getrennt, aber nur einer war anlegbar (per Migration), und die
Verwaltung außerhalb einer Veranstaltung war eine flache Liste („Benutzer:innen“, „Rollen“, „Vorlagen &
Stammdaten“, „Ausrichter“, „Material“, „System“). Betreiber (heutige Admins, plattformweit) hatten keine Bindung an
einen Ausrichter: Die Oberfläche kannte keinen, den sie hätte wählen können, und bei mehreren Ausrichtern antworteten
Routen des Ausrichters 400 `ORGANIZER_REQUIRED`. Der Konto-Dialog hob in dieser Lage Rollen ohne Plattform-Recht auf
die Plattform (C2-Review, Befund 6). Nebenbedingung: Mit genau einem Ausrichter darf nichts umständlicher werden, und
niemand verliert durch eine Migration ein Recht.

## Entscheidung

**Zwei Bereiche** (Design 7.3), außerhalb einer Veranstaltung in der Seitenleiste:

- **Ausrichter** – der gewählte Mandant: Erscheinungsbild & Absender (`/organizer`), Mitglieder & Rollen
  (`/organizer/members`: Team des Ausrichters samt Einladungen, Jobs und eigene Rollen), Vorlagen: Regattabüro
  (`/organizer/templates`, Reiter Wettkampf-Vorlagen, Wettkampf-Bausteine, Dokumente & Bedingungen, Finanzen &
  Kontakte, Vorgaben), Vorlagen: Zeitnahme (`/organizer/templates/timing`), Vorlagen: Helfer
  (`/organizer/templates/helpers`), Daten (`/organizer/data`, WebDAV).
- **Plattform** – nur für Betreiber: Ausrichter (`/platform/organizers`), Konten (`/user`, mit den plattformweiten
  Zuweisungen), Vereine (`/club`), Material (`/material/admin`), System (`/administration`).
- Je Sache ein Eintrag: Wer Konten bzw. Vereine liest, aber kein Betreiber ist, findet Konten im Bereich Ausrichter
  und Vereine in der oberen Liste (eine Regel in `managementNavLogic.ts`). Wer nur an einer Veranstaltung arbeitet,
  sieht keinen der beiden Bereiche.
- Alte Adressen leiten um: `/config?tab=…#anker` an den neuen Ort (`legacyConfigTarget`, der Anker entscheidet vor
  dem Reiter), `/role` an „Mitglieder & Rollen“. Die Seiten „Vorlagen & Stammdaten“ und „Rollen“ gibt es nicht mehr.

**Recht:** Ausrichter anlegen, Name und Kurzadresse ändern, die Liste mit Zustand sehen und plattformweite Zuweisungen
lesen bzw. herabstufen verlangen **READ/UPDATE ADMINISTRATION** – eine Plattform-Ressource, die nur aus Zuweisungen ohne
Kontext wirkt. Kein neues Privileg, keine Migration. Das Herabstufen prüft zusätzlich die drei Vergaberegeln
(STAFF, Teilmenge, nicht sich selbst, Superadmin-Konten nur mit UPDATE SYSTEM).

**Betreiber** ist ein Konto **außer dem Systemkonto** mit einer Zuweisung ohne Kontext an eine Rolle, die mindestens
ein volles (GLOBAL) Privileg trägt, das nur plattformweit wirkt (Admin, Superadmin, Kopien). Das Systemkonto steht zwar
in den Zuweisungen (Superadmin, beim Start neu gesät), zählt aber nicht: Es ist per API unveränderlich und in keiner
Liste sichtbar; mitgezählt griffe die Sperre nie.

**Der letzte Betreiber bleibt:** Eine Stelle, `PlatformOperators.requireRemaining(vorher)`, nach jeder Änderung in
derselben Transaktion: Gab es vorher einen Betreiber und danach keinen, antwortet die Anfrage 409 `LAST_OPERATOR` und
rollt zurück. Aufgerufen von Konto-Dialog (`PUT /user/{id}`), Herabstufen und Rolle ändern/löschen. Sich selbst stuft
ohnehin niemand herab (Vergaberegel 2); die Sperre greift damit vor allem, wenn das Systemkonto handelt.

**Herabstufen** (`POST /platform/assignment/{id}/demote`, `{organizerId}`): Die Zuweisung ohne Kontext wird zu einer
beim gewählten Ausrichter. Eine Betreiber-Rolle wird dort zur **Leitung des Ausrichters** (dieselben Rechte beim
Ausrichter, keine auf der Plattform), jede andere Rolle bleibt dieselbe. Systemverwaltete Rollen und das Systemkonto
erscheinen nicht in der Liste. Ergänzt im Review vom 28.11.: Herabstufen weitet nie aus – eine Betreiber-Rolle, die nicht
jedes Recht der Leitung trägt (etwa eine Kopie des Admin-Jobs nur für Vereine), wird abgewiesen (409
`DEMOTE_WOULD_WIDEN`); `requireRemaining` nimmt vor dem Lesen eine Transaktionssperre, damit zwei gleichzeitige
Herabstufungen nicht beide den jeweils anderen als verbleibenden Betreiber zählen.

**Ausrichter anlegen** (`POST /platform/organizer`): Name, Kurzadresse, wahlweise erste Leitung als bestehendes Konto
**oder** Einladung (Job „Leitung des Ausrichters“ beim neuen Ausrichter, nach den Regeln des Teams) und wahlweise
**Kopie der Vorlagen** eines bestehenden – alles in einer Transaktion. Gelöscht wird kein Ausrichter.

**Kopie der Vorlagen** (`OrganizerTemplateCopy`): flache Kataloge (Kategorien, Teilnehmertypen, Gebühren,
Dokumenttypen, Teilnahmebedingungen, Wertungskategorien, Arbeitsarten, Bezugsgrößen Tempo, Bankverbindungen,
Kontakte, Startlisten- und Importformate), Dokument- und Urkundenvorlagen samt Dateien, Schriften und Platzhaltern,
Mailvorlagen, Vorgaben (Bankverbindung, Kontakt, Vorlagen-Zuordnung ohne Veranstaltung). Jede Zeile bekommt eine neue
Kennung; eine Zuordnungstabelle nur dieser Transaktion lenkt jeden Fremdschlüssel innerhalb der Kopie auf die Kopie.
**Nicht kopiert:** Wettkampf- und Ablauf-Vorlagen, eigene Rollen, Erscheinungsbild und Absender, Veranstaltungen,
Rechnungen und Zähler, Team und Einladungen.

**Erreichbare Ausrichter und Auswahl:** `GET /login` nennt `organizers` (Betreiber – eine Zuweisung ohne Kontext mit
vollem Recht auf einer Ressource des Ausrichters oder der Veranstaltung – alle, sonst die der Zuweisungen). Bei mehr als
einem gilt die gemerkte Auswahl (`organizer.selected`), **ohne stillen Rückfall auf den ersten**; ohne Auswahl zeigen
der Bereich „Ausrichter“ und „Rechnungen“ die Auswahl statt der Seite (`OrganizerGate`), die Seitenleiste den
Umschalter. `selectOrganizer` im `UserProvider` ist die eine Stelle, die die Auswahl schreibt; danach laufen die Wächter
neu, und der Rahmen baut den Inhalt mit dem Ausrichter als Schlüssel neu auf. Mit genau einem Ausrichter: kein
Umschalter, keine Kopfzeile, alles wie bisher. Das Menü „Veranstaltung ▾“ fragt bei mehreren je Ausrichter (mit dessen
Kopfzeile) und gruppiert; die Wurzel `/` gruppiert die öffentlichen Veranstaltungen nach Ausrichter mit Weg zu
`/o/<kurzadresse>`, sobald mehr als einer veröffentlicht hat (`GET /organizer/public`, `EventPublicDto.organizerId`).

**Konto-Dialog:** `RoleService.defaultContexts` hebt eine Rolle ohne Plattform-Recht nie mehr auf die Plattform; ohne
bestimmbaren Ausrichter antworten Konto-Dialog und `POST /user/invitation` 400 `ORGANIZER_REQUIRED`. Die Oberfläche
bietet die Rollenauswahl erst mit gewähltem Ausrichter an.

**Kurzadresse im Wettlauf:** Eine Unique-Verletzung beim Speichern oder Anlegen ist 409 `ORGANIZER_SHORT_NAME_TAKEN`,
kein 500.

## Verworfene Alternativen

- **Neues Privileg „Ausrichter verwalten“:** hätte nur die Admin-Rollen um eine Zeile vergrößert und eine Migration für
  Bestandsrollen verlangt; ADMINISTRATION ist schon „Plattform, nur ohne Kontext“ und trägt Mailserver und Systemseite.
- **Die Admin-Rolle beim Herabstufen an den Ausrichter hängen:** Ihre Plattform-Rechte schwiegen dort zwar, aber das
  Team zeigte eine Rolle, die die Vergaberegeln sonst nie an einen Kontext binden.
- **Das Systemkonto als Betreiber mitzählen:** Es ist bei jedem Start gesät und unveränderlich – die Sperre liefe ins
  Leere.
- **Vorauswahl des ersten Ausrichters bei mehreren** (bis C2 so): Betreiber hätten unbemerkt beim falschen Ausrichter
  geschrieben; eine sichtbare Auswahl kostet einen Klick.
- **Umschalter in der Kopfleiste:** Dort steht „Veranstaltung ▾“; bei 375 px fehlt der Platz, und der Wechsel gehört
  zum Bereich „Ausrichter“.
- **Wettkampf- und Ablauf-Vorlagen gleich mitkopieren:** ein Baum über acht Tabellen mit Verweisen in Kataloge; als
  eigener Schritt sauberer als halb.
- **Neue Pfade auch für Konten, Vereine, Material, System** (`/platform/…`): hätte Umleitungen ohne Gewinn verlangt;
  nur der Ort im Menü ändert sich.

## Konsequenzen

- Ein zweiter Ausrichter ist jetzt anlegbar. Bestehende Admins bleiben Betreiber (plattformweit), bis jemand sie unter
  „Plattform › Konten“ herabstuft.
- Mit mehreren Ausrichtern wählt ein Betreiber vor jeder Arbeit im Bereich „Ausrichter“ einen aus; die Wahl gilt je
  Browser.
- Ein Backend ohne die neuen Felder (`organizers`, `organizerId`) lässt die Oberfläche wie bisher arbeiten (Auswahl aus
  den Zuweisungen); „Plattform › Ausrichter“ braucht das neue Backend.
- Offen: Ausrichter löschen (auch leere), Wettkampf- und Ablauf-Vorlagen kopieren, eigene Domains und eigener
  Mailserver je Ausrichter, Plattform-Mails mit Vorlagen des Ausrichters (B4b-Review).

## Quellen

- Commits: `647fee2f` (Plan), `2d83e8a7` (Plattform-Ausrichter, Auskunft), `f2efbb6b`/`855347dd` (Zuweisungen,
  Betreiber, Vertrag), `003ffc99` (Oberfläche), `5ff06659` (Nachtest), `3ef6d24e` (Kopie der Vorlagen), `028723cb`
  (Rechnungen)
- Plan: `docs/superpowers/plans/2026-11-28-c3-bereiche-ausrichter-plattform.md`
- Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (5.1, 5.2, 6.1–6.3, 6.6, 7.3, 11)
- Verwandte ADRs: ADR-0113, ADR-0115, ADR-0117, ADR-0123, ADR-0124, ADR-0126
