import {useCallback} from 'react'
import {useTranslation} from 'react-i18next'
import {SettingId, settingsCatalogEntry} from './settingsCatalog.ts'
import type {Translate} from './settingsSearchLogic.ts'

/** Ein Katalogschlüssel als übersetzter Text (die Schlüssel prüft der Katalogtest in de/en/da). */
export const useTranslate = (): Translate => {
    const {t} = useTranslation()
    return useCallback((key: string) => t(key as 'settings.page.title'), [t])
}

/**
 * Bezeichnung, Satz und Sprungziel einer Einstellung aus dem Katalog – die einzige Quelle für diese
 * Texte. Zum Ausbreiten in eine Zeile: `<EventSwitchSetting {...text('cash.invoicePrefix')} />`.
 */
export const useSettingText = () => {
    const tr = useTranslate()
    return useCallback(
        (id: SettingId) => {
            const entry = settingsCatalogEntry(id)
            return {label: tr(entry.labelKey), effect: tr(entry.effectKey), settingId: id}
        },
        [tr],
    )
}
