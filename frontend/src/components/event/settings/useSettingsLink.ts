import {settingsCatalogEntry, type SettingId} from './settingsCatalog'
import {useLocation, useRouter} from '@tanstack/react-router'
import type {CrumbLink} from '@utils/navigation/breadcrumbs.ts'
import type {SettingsSectionId} from '../../../pages/event/eventApps.ts'
import {
    fromOf,
    settingsListLink,
    SettingsListId,
    settingsSectionLink,
} from '../../../pages/event/eventSettingsPageLogic.ts'

/**
 * Link aus einer Arbeitsfläche auf einen Abschnitt (oder eine Liste) der Einstellungsseite, mit
 * der aktuellen Adresse als Rückweg (`?from=`). Ob die Person den Abschnitt sieht, entscheidet die
 * Seite; die Aufrufer zeigen den Link nur, wer ihn ändern darf.
 */
export function useSettingsLink(
    eventId: string,
    target: {setting: SettingId} | {section: SettingsSectionId} | {list: SettingsListId},
): CrumbLink {
    const router = useRouter()
    const here = useLocation()
    const from = fromOf(here.href, router.basepath)
    if ('setting' in target) {
        const {section, id} = settingsCatalogEntry(target.setting)
        return {...settingsSectionLink(eventId, section), search: {from, focus: id}}
    }
    const base =
        'list' in target
            ? settingsListLink(eventId, target.list)
            : settingsSectionLink(eventId, target.section)
    return {...base, search: {from}}
}
