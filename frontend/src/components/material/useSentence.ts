import {useCallback} from 'react'
import {useTranslation} from 'react-i18next'
import {Sentence} from './materialPartiesLogic.ts'

/** Setzt Zustandssätze aus der Logik (`Sentence`) in Text um; mehrere werden mit „ · “ gereiht. */
export const useSentence = () => {
    const {t} = useTranslation()
    const one = useCallback((s: Sentence): string => String(t(s.key, {...s.values})), [t])
    const join = useCallback(
        (sentences: readonly Sentence[]): string => sentences.map(one).join(' · '),
        [one],
    )
    return {one, join}
}
