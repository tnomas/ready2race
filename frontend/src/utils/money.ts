import {useCallback} from 'react'
import {useTranslation} from 'react-i18next'

/** Sprache der Oberfläche → Gebietsschema für Beträge (Komma, Tausenderpunkt, Stellung des €). */
const LOCALES: Record<string, string> = {de: 'de-DE', en: 'en-GB', da: 'da-DK'}

/**
 * Ein Geldbetrag in der Sprache der Oberfläche, immer mit zwei Nachkommastellen und Euro-Zeichen
 * (R-11): de „125,00 €“, en „€125.00“, da „125,00 €“. Die API liefert Beträge teils als Zahl, teils
 * als Dezimal-Zeichenkette; beides geht hier hinein.
 */
export const formatMoney = (amount: number | string, language: string): string => {
    const value = typeof amount === 'number' ? amount : Number(amount)
    const locale = LOCALES[language.split('-')[0]] ?? language
    return new Intl.NumberFormat(locale, {style: 'currency', currency: 'EUR'}).format(value)
}

/** [formatMoney] mit der aktuellen Sprache der Oberfläche. */
export const useFormatMoney = (): ((amount: number | string) => string) => {
    const {i18n} = useTranslation()
    return useCallback(
        (amount: number | string) => formatMoney(amount, i18n.language),
        [i18n.language],
    )
}
