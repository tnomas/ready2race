# ADR-0130: Ein Geräte-Link erfährt, dass seine App ruht; die Freigabe eines Ergebnisses ist die jüngste Änderung des Laufs

- Status: angenommen
- Datum: 2026-11-28
- Bereich: backend | frontend | api
- Rekonstruiert: nein

## Kontext

Der Abschluss-Durchlauf einer ganzen Regatta im Browser (28.11.2026) hat zwei Entscheidungen früherer Stufen an der
laufenden App widerlegt:

- ADR-0125 wies den Geräte-Link einer abgeschalteten App mit demselben Fehler ab wie ein ungültiges Token
  („ohne etwas zu verraten“). Am Posten stand dadurch „Sitzung abgelaufen, bitte neu anmelden“. Das ist falsch und
  führt in die Irre: Der Link ist gültig, ein neuer Link hilft nicht, und nach dem Einschalten erholte sich die
  offene Seite erst nach dem Neuladen.
- ADR-0122 machte ein Ergebnis mit Freigabepflicht erst mit der Freigabe öffentlich, ließ `updated_at` des Laufs aber
  auf dem Beenden stehen. Die Stream-Grafik „Ergebnis“ zeigt das jüngste Ergebnis für ein Fenster ab `updated_at`
  (Vorgabe 20 s); kam die Freigabe später, war das Fenster vorbei und das Ergebnis ging nie von selbst auf Sendung.
  Der Sprecher sieht nicht freigegebene Ergebnisse (gewollt), sah sie aber ohne jede Kennzeichnung.

## Entscheidung

1. **Ruhende App am Geräte-Link:** `TimingDeviceTokenService.validate*` prüft das Token weiter zuerst und vollständig
   (gültig, nicht widerrufen, für diese Veranstaltung und dieses Ziel). Erst danach, wenn die App der Veranstaltung
   abgeschaltet ist, antwortet der Server **403 `EVENT_APP_INACTIVE`** (`TimingError.DeviceAppInactive`). Ein
   ungültiges Token bekommt unverändert 401 und erfährt nichts über die Apps. Der Posten zeigt dafür „Die Zeitnahme
   ist für diese Veranstaltung abgeschaltet“ und verbindet sich nach dem Einschalten von selbst wieder.
   Das ersetzt in ADR-0125 den Satz „dasselbe `DeviceTokenInvalid` wie ein ungültiges Token“; alles andere dort gilt
   weiter (Token bleibt, kein neuer Link nötig, offene Verbindungen werden beim Abschalten getrennt).
2. **Freigabe als jüngste Änderung:** `ResultReleaseService.release` setzt neben `result_released_at` auch
   `updated_at` des Laufs. „Das jüngste Ergebnis“ (Stream-Grafik, Board-Kachel, öffentliche Liste) ist damit das
   zuletzt öffentlich gewordene, und das Fenster der Stream-Grafik beginnt mit der Freigabe. Ohne Freigabepflicht
   ändert sich nichts.
3. **Kennzeichnung beim Sprecher:** Die Sicht `ALL` (nur mit READ RESULT GLOBAL) trägt je Ergebnis
   `awaitingRelease`; der Sprecher zeigt solche Ergebnisse als „noch nicht freigegeben“. Die Sichten
   `RELEASED_ONLY` und `WITH_PENDING` setzen das Feld nie.

## Verworfene Alternativen

- **Weiter derselbe Fehler wie ein ungültiges Token, nur ein besserer Text am Gerät:** Das Gerät kann die beiden
  Fälle dann nicht unterscheiden und müsste bei jedem 401 „vielleicht abgeschaltet“ sagen.
- **Den Zustand der Apps ohne gültiges Token verraten** (etwa über die öffentliche Veranstaltung): Wer keinen Link
  hat, soll über eine unveröffentlichte Veranstaltung nichts erfahren.
- **Eigene Spalte oder zweiter Zeitpunkt in der „on air“-Entscheidung der Szene:** Die Freigabe ist eine Änderung
  des Laufs; `updated_at` sagt genau das, und jede Stelle, die „das jüngste“ sucht, bekommt es ohne Umbau.
- **Nicht freigegebene Ergebnisse dem Sprecher ganz vorenthalten:** ADR-0122 lässt ihn bewusst alles sehen, damit er
  vorbereitet ist; es fehlte nur der Hinweis, was er noch nicht ansagen darf.

## Konsequenzen

- Neuer Fehlercode `EVENT_APP_INACTIVE` in `ErrorCode`, `documentation.yaml` und `api/src/common.tsp`; neues Feld
  `LatestMatchResultInfo.awaitingRelease`.
- Wer einen gültigen Geräte-Link hat, erfährt, dass die App seiner Veranstaltung abgeschaltet ist. Das ist die
  einzige neue Auskunft.
- Boards und Stream-Szenen behalten bei ruhender App ihren allgemeinen Zustand „nicht berechtigt“; ein eigener
  Zustand dort ist offen.
- Eine Freigabe lange nach dem Rennen schiebt das Ergebnis in Anzeigen, die nach `updated_at` ordnen, wieder nach
  vorn. Das ist gewollt (es wird eben erst öffentlich), aber sichtbar, wenn mehrere alte Läufe nacheinander
  freigegeben werden.
- Die Freigabe zurückzunehmen stempelt nicht; ein zurückgenommenes Ergebnis verschwindet aus den öffentlichen
  Sichten ohnehin.

## Quellen

- Commits: `71f422cd` (eigener Fehler am Geräte-Link, Posten wartet), `f4d6ef68` (Freigabe stempelt `updated_at`),
  `8f3d66ad` (Kennzeichnung beim Sprecher)
- Specs: `docs/superpowers/specs/2026-11-21-regatta-durchlauf-protokoll.md` (Abschluss-Durchlauf 28.11.2026),
  `docs/superpowers/specs/2026-11-14-apps-ausrichter-testkatalog.md` (Block S)
- Verwandte ADRs: ADR-0122, ADR-0125
