# ADR-0115: Rollenzuweisungen haben einen Kontext; jede Anfrage wird an einer Stelle in ihrem Kontext geprüft

- Status: angenommen
- Datum: 2026-11-14
- Bereich: backend | datenbank | api | domäne

## Kontext

Mit dem Ausrichter als Mandant (ADR-0113) galten Rollen weiter installationsweit: Eine Schiedsrichterin mit Recht
auf das Dashboard hatte es für jede Veranstaltung jedes Ausrichters, und keine Route prüfte, ob ein Objekt zur
Veranstaltung oder zum Ausrichter des Kontos gehört. Das Design (`2026-11-14-apps-einstellungen-ausrichter-design.md`,
6.3, 6.5, Festlegungen 10–12) verlangt: Zuweisung mit Ausrichter oder Veranstaltung, vier Geltungsbereiche, eine
zentrale Prüfung, die die Route nicht kennen muss, und einen Abnahmetest über alle Routen. Beim Umstieg darf niemand
ein Recht verlieren.

## Entscheidung

- **Zuweisung mit Kontext.** `app_user_has_role` und `app_user_invitation_has_role` tragen `organizer` oder `event`
  (höchstens eins, Kennung `id` als Schlüssel, eindeutig `(Konto, Rolle, Ausrichter, Veranstaltung)` nulls not
  distinct). Ohne beides gilt die Zuweisung plattformweit.
- **Vier Stufen ohne neue Privilegien.** Eine Rolle beschreibt, was man höchstens darf (`OWN` oder `GLOBAL` = voll);
  die Zuweisung deckelt: an der Veranstaltung `EVENT`, beim Ausrichter `ORGANIZER`, ohne Kontext `GLOBAL`
  (plattformweit). Wirksam ist das Minimum (`AccessScope`). `role.level` bleibt Beschriftung und Prüfung der
  erlaubten Privileg-Scopes; die Jobs Wettkampfleitung, Meldestelle, Kasse tragen jetzt die Ebene `ORGANIZER`.
- **Ebene der Ressource.** Plattform: SYSTEM, ADMINISTRATION, WEB_DAV, MATERIAL, USER, CLUB. Privilegien darauf wirken
  nur aus einer Zuweisung ohne Kontext – außer *Lesen* von USER und CLUB (wer im Kontext arbeitet, sieht Vereine und
  Konten der Plattform). Alle übrigen Ressourcen leben beim Ausrichter bzw. an der Veranstaltung; welche, entscheidet
  allein der Kontext der Anfrage.
- **Kontext einer Anfrage, an einer Stelle aufgelöst** (`RequestContextResolver`): aus den Objekten in Pfad, Query
  und – wo eine Route sie dort trägt – Rumpf (Registry `ContextParams`: Parametername → Objekt → Veranstaltung bzw.
  Ausrichter), sonst aus der Kopfzeile `X-Organizer`, sonst **Übergang bis B4**: genau ein Ausrichter-Bezug des Kontos,
  sonst genau ein Ausrichter in der Datenbank, sonst Plattform. Gehören Objekte einer Anfrage zu verschiedenen
  Veranstaltungen bzw. Ausrichtern (oder widerspricht die Kopfzeile), antwortet die Prüfung 404.
- **Prüfung durch Verengen.** Jedes `authenticate…` liefert den Nutzer auf die im Kontext geltenden Privilegien
  verengt (`Access.narrow`); `GLOBAL` heißt in diesem Datensatz „voll im geprüften Kontext“. Damit werden alle
  nachgelagerten `hasPrivilege`/`covers`/Scope-Vergleiche kontextbewusst, ohne dass eine Route den Kontext nennt.
  Die Sitzung bringt die Zuweisungen mit (Spalte `grants` an `app_user_with_privileges`, weiter eine Abfrage je
  Anfrage); eine geänderte Zuweisung wirkt mit der nächsten Anfrage.
- **OWN** (Verein, Anbieter, Selbst) gilt aus Zuweisungen ohne Kontext überall; an einer Veranstaltung nur, wenn sie
  veröffentlicht ist (Vereinsressourcen) bzw. den Anbieter eingeladen hat (MATERIAL). Gegen Verein bzw. Anbieter des
  Objekts prüft weiter die Route (`OwnAccess`).
- **STAFF gehört dem Bereich, in dem man es hält** (Abweichung vom Rechtekonzept, das STAFF einmal der Installation,
  einmal dem Ausrichter zuschlug): Wer an einer Veranstaltung STAFF hat, vergibt dort; beim Ausrichter für alle seine
  Veranstaltungen; die Teilmengenregel gilt im Bereich (der Vergebende ist auf den Ziel-Kontext verengt). Rollen mit
  Plattform-Privileg und der Superadmin sind nur plattformweit zuweisbar, systemverwaltete Rollen gar nicht über das
  Team, eigene Rollen nur bei ihrem Ausrichter. Routen: `/event/{eventId}/staff`, `/organizer/{organizerId}/staff`
  (Liste, Zuweisen, Entziehen, Einladen); der bisherige Konto-Dialog `PUT /user/{id}` verwaltet Zuweisungen ohne
  Kontext und beim Ausrichter der Anfrage.
- **Einladung** trägt den Kontext je Rolle; an eine Adresse mit Konto entsteht eine Einladung mit `app_user`, die das
  Konto angemeldet bestätigt (`POST /user/invitation/confirm`). Sie belegt die Adresse nicht in `email_address`.
- **Migrationsregel (V202611142300):** Ohne Kontext bleiben Superadmin, die systemverwalteten Rollen und jede Rolle mit
  einem Plattform-Privileg (s. o.; heutige Admins sind die Betreiber). Alle übrigen Zuweisungen und offenen
  Einladungen wandern zum ersten Ausrichter.
- **Hintergrundjobs** bringen ihren Ausrichter mit (`RequestScope.forOrganizer`); der WebDAV-Import hält ihn beim
  Anstoßen fest (`webdav_import_process.organizer`).
- **Abnahme:** `RouteSeparationTest` fährt jede Route der laufenden Anwendung (aus `RoutingRoot.getAllRoutes()`) mit
  einem Admin-Konto eines fremden Ausrichters und einem Admin-Konto nur an einer anderen Veranstaltung und verlangt
  401/403/404 aus der Kontextprüfung; jeder Pfadparameter muss in `ContextParams` eingeordnet sein; Ausnahmen stehen
  begründet im Test, überflüssige Ausnahmen fallen auf.

## Verworfene Alternativen

- **Neue Privilegien-Zeilen je Stufe** (`UPDATE EVENT EVENT`, `… ORGANIZER`): vervierfacht Jobs, Kopien und die
  Teilmengenregel, ohne dass eine Rolle dadurch etwas anderes ausdrückt als „voll im Kontext“.
- **Kontext je Route übergeben** (`authenticate(privilege, eventId)` wie im Rechtekonzept 5.2): 460 Routen ändern,
  jede vergessene ein Loch; Routen mit Objekt-Kennungen ohne Veranstaltung im Pfad hätten je eine eigene Auflösung
  gebraucht. Die Registry der Parameter ist eine Stelle, und der Abnahmetest erzwingt ihre Vollständigkeit.
- **Alle Bestandszuweisungen plattformweit lassen:** trivial verlustfrei, aber der erste Ausrichter hätte keine
  Mitglieder, und B4 müsste die Migration nachholen.
- **Alles zum ersten Ausrichter migrieren** (Satz in Design 6.2): Admin-Konten verlören Konten-, Vereins-, Mail- und
  Systemverwaltung – Widerspruch zu Festlegung 11, die Vorrang hat.
- **Rollen-Ebene (`role.level`) als Pflicht-Kontext** (EVENT-Rollen nur an Veranstaltungen): Design 6.3 erlaubt dieselbe
  Rolle beim Ausrichter (alle Veranstaltungen) oder an einer Veranstaltung.

## Konsequenzen

- Listen ohne Objekt (Kataloge, Veranstaltungen, Rollen, Konten) laufen im eigenen Kontext, filtern aber noch nicht nach
  ihm – das ist B4. Mit einem zweiten Ausrichter ohne `X-Organizer` greift der Rückfall nur bei genau einem Bezug;
  ein Betreiber braucht dann die Kopfzeile, sonst bricht `OrganizerContext.ofRequest()` beim Anlegen ab.
- Routen mit Kontext im Rumpf lesen den Rumpf vor der Prüfung (`authenticateIn`, `requireInContext`); ein leerer Rumpf
  ergibt dort 400 statt 401.
- Neue Routen: Pfadparameter in `ContextParams` einordnen (sonst rot im Abnahmetest); Objekt-Kennungen im Rumpf über
  `requireInContext` bzw. `authenticateIn` prüfen.
- Rollback: Die alte Version kennt die Spalten nicht und liest Zuweisungen ohne Kontext wieder installationsweit; der
  Schlüsselwechsel (2310) lässt doppelte (Konto, Rolle)-Zeilen zu, die die alte Sicht doppelt zählt (harmlos). Vor der
  Migration einen Dump ziehen (Betriebshinweise).

## Quellen

- Plan: `docs/superpowers/plans/2026-11-14-b2-geltungsbereiche.md`
- Design: `docs/superpowers/specs/2026-11-14-apps-einstellungen-ausrichter-design.md` (6.3, 6.5, 11, 12);
  Rechtekonzept `docs/superpowers/specs/2026-09-07-rechtekonzept-design.md` (5, 6.4, 7, 11)
- Verwandte ADRs: ADR-0113
