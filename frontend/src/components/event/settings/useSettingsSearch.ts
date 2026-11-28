import {useCallback, useMemo} from 'react'
import {
    deviceSettingsApps,
    EventAppAccess,
    settingsNav,
    visibleSettingsSectionIds,
} from '../../../pages/event/eventApps.ts'
import {
    searchSettings,
    settingsCatalogFor,
    SettingsHit,
    settingsHitPlaceKeys,
    settingsWorkplacesOf,
} from './settingsSearchLogic.ts'
import {useTranslate} from './useSettingText.ts'

export type SettingsSearchHit = SettingsHit & {
    /** Wo der Treffer steht, übersetzt („Regattabüro › Kasse“). */
    place: string
}

/**
 * Die Suche über die Einstellungen der Veranstaltung für die verengte Person: nur sichtbare
 * Abschnitte (`visibleSettingsSectionIds`, in „Dieses Gerät“ nur die Teile der eigenen Apps) und
 * „… einrichten ↗“, wie die Navigation sie zeigt.
 * Einstellungsseite und Schnellsprung rufen dieselbe Funktion.
 */
export const useSettingsSearch = (access: EventAppAccess) => {
    const tr = useTranslate()
    const groups = useMemo(() => settingsNav(access), [access])
    const sections = useMemo(() => visibleSettingsSectionIds(access), [access])
    const catalog = useMemo(() => settingsCatalogFor(deviceSettingsApps(access)), [access])
    return useCallback(
        (query: string): SettingsSearchHit[] =>
            searchSettings(query, sections, tr, settingsWorkplacesOf(groups), catalog).map(hit => ({
                ...hit,
                place: settingsHitPlaceKeys(hit, groups).map(tr).join(' › '),
            })),
        [sections, groups, catalog, tr],
    )
}
