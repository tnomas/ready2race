import {useUser} from '@contexts/user/UserContext.ts'
import {EventAppId, isAppIdActive} from './eventApps.ts'

/**
 * Ist die App in der offenen Veranstaltung eingeschaltet? Für Spuren einer App in anderen Apps (Spalte
 * „Material“, Zeitnahme am Wettkampf, Livestream-Elemente): dieselbe Prüfung wie das App-Verzeichnis
 * (`isAppIdActive`, ADR-0125), mit den aktivierten Apps aus `EventUserScope`. Außerhalb einer
 * Veranstaltung (Vorlagen) gilt jede App als eingeschaltet.
 */
export const useAppActive = (id: EventAppId): boolean => isAppIdActive(id, useUser())
