# ADR-0128: Konto-Mails gehen im Namen des Ausrichters der Anfrage, Mailvorlagen sind nur für den Ausrichter, jeder WebDAV-Export-Auftrag gehört einem Ausrichter

- Status: angenommen (ersetzt in ADR-0126 den Punkt „Konto-Mails der Plattform gehen mit dem Absender der Installation“)
- Datum: 2026-11-28
- Bereich: backend | datenbank | api | domäne

## Kontext

Das Review von B4b (ADR-0126) hat vier Fragen offen gelassen, die der Besitzer am 28.11.2026 entschieden hat:
Registrierung, Passwort zurücksetzen und Vereinsfreigabe nahmen die Mailvorlage des Ausrichters der Anfrage, aber fest
den Absender der Installation; die Einladung eines Betreibers ohne Ausrichter-Kontext ging bei genau einem Ausrichter
in dessen Namen; die Mailvorlagen ließen sich über die API mit READ TEMPLATE lesen, das jeder Job trägt (Sprecher,
Schiedsrichter …); WebDAV-Export-Aufträge von vor B4b hatten keinen Ausrichter, exportierten alles und erschienen in
der Statusliste jedes Kontexts.

## Entscheidung

1. **Der Ausrichter schickt die Mail.** Konto-Mails (Registrierung, Passwort zurücksetzen, Vereinsfreigabe – alle
   bisherigen Aufrufer von `MailSender.Platform`) nehmen Vorlage **und** Absender aus einer Auflösung
   (`EmailService.accountMail`): Bestimmt die Anfrage einen Ausrichter (`OrganizerContext.ofRequestOrNull` – geprüfter
   Kontext, sonst der einzige der Installation), gehen Absendername und Antwortadresse auf ihn, sonst beide (Vorlage
   und Absender) auf die Installation (`MailSender.Platform`, nur noch dieser Rückfall). Die Kopfzeile `X-Organizer`
   zählt bei diesen unangemeldeten Routen nicht. Ergänzt im Review vom 28.11.: Eine Registrierung mit Wettkämpfen
   nimmt den Ausrichter ihrer Veranstaltung (vom Server aus den geprüften Wettkämpfen abgeleitet, nicht vom
   Anfragenden gewählt). Es bleibt bei der einen Stelle `EmailService.senderOf`; die
   technische Absenderadresse ist weiter die des SMTP-Kontos, ein Ausrichter ohne eigenen Absendernamen heißt wie die
   Installation.
2. **Einladung eines Betreibers ohne Kontext bei genau einem Ausrichter geht in dessen Namen** (Absender und Ort der
   Rollen): gewollt, keine Änderung. Bei mehreren Ausrichtern ohne Auswahl bleibt es bei 400 `ORGANIZER_REQUIRED`
   (ADR-0127).
3. **Mailvorlagen nur für den Ausrichter.** Jede Route unter `/email/templates` verlangt UPDATE TEMPLATE im Kontext
   des Ausrichters, auch das Lesen (`GET`). UPDATE TEMPLATE wirkt nie aus einer Zuweisung an einer Veranstaltung
   (ADR-0117, `isOrganizerOnly`). READ TEMPLATE allein reicht nicht mehr; `GET /organizer` (Auftritt) bleibt mit
   READ TEMPLATE lesbar.
4. **Alte WebDAV-Aufträge gehören dem ersten Ausrichter.** V202611281300 setzt `webdav_export_process.organizer` für
   `null` auf `00000000-0000-0000-0001-000000000001`, V202611281310 macht die Spalte zur Pflicht. Die Statusliste zeigt
   nur Aufträge des Ausrichters der Anfrage; den Export „ohne Ausrichter = alles“ gibt es nicht mehr.

## Verworfene Alternativen

- **Plattform-Absender mit Ausrichter-Vorlage** (Stand B4b): Text des Ausrichters unter dem Namen der Installation –
  Absender und Vorlage fielen auseinander; der Besitzer will, dass der Ausrichter schickt.
- **`MailSender.Platform` einfach durch `OfRequest` ersetzen:** Vorlage und Absender würden getrennt aufgelöst und
  könnten bei späteren Änderungen wieder auseinanderfallen; deshalb eine Auflösung für beides.
- **`X-Organizer` bei Registrierung und Passwort beachten:** Jeder könnte unangemeldet Passwort-Mails an beliebige
  Konten mit Vorlage und Antwortadresse eines fremden Ausrichters auslösen; Vorlagen pflegt der Ausrichter selbst.
- **Lesen der Mailvorlagen weiter mit READ TEMPLATE:** Jobs an Veranstaltungen sähen Texte, die nur die Leitung pflegt
  und die sie für ihre Arbeit nicht brauchen.
- **Alte WebDAV-Aufträge löschen statt zuordnen:** verlöre die Statushistorie; bei einer Ein-Ausrichter-Installation
  ist der erste Ausrichter ohnehin der richtige Eigentümer.

## Konsequenzen

- In einer Ein-Ausrichter-Installation tragen Konto-Mails ab jetzt dessen Absendernamen und Antwortadresse (wenn
  gesetzt). Mit mehreren Ausrichtern kommen Passwort, Vereinsfreigabe und eine Registrierung ohne Wettkämpfe ohne
  Kontext an und gehen daher im Namen der Installation; eine Registrierung mit Wettkämpfen geht im Namen des Ausrichters
  ihrer Veranstaltung.
- Rollen, die nur READ TEMPLATE halten, lesen keine Mailvorlagen mehr: die Jobs Meldestelle, Kasse, Schiedsrichter,
  Zeitnahme, Sprecher, Anzeigen, Regie, Helfer-Koordination und eigene Rollen, die über V202611281200 nur READ TEMPLATE
  (aus READ ADMINISTRATION) bekamen. Wettkampfleitung und Leitung des Ausrichters (UPDATE TEMPLATE) lesen und schreiben.
  Die Oberfläche lädt den Abschnitt ohnehin nur mit UPDATE TEMPLATE.
- `webdav_export_process.organizer` ist Pflicht; die Export-Abfragen (`allAsJson`) nehmen keinen `null`-Ausrichter
  mehr.

## Quellen

- Commits: `d197eba5` (Konto-Mails), `ff878668` (Einladungstest), `8effebe9` (Mailvorlagen-Recht), `fbf36e7e` (WebDAV)
- Entscheidungen des Besitzers vom 28.11.2026 zum B4b-Review; Testkatalog `docs/superpowers/specs/2026-11-14-apps-ausrichter-testkatalog.md`, Block „Entscheidungen 28.11.“
- Migrationen: V202611281300, V202611281310
- Verwandte ADRs: ADR-0117, ADR-0123, ADR-0126, ADR-0127
