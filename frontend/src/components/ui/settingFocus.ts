import {createContext, useContext, useEffect, useRef} from 'react'

/**
 * Hervorhebung eines Suchtreffers (Spec 4.6): Die Einstellungsseite setzt die Kennung aus
 * `?focus=`; die Zeile (bzw. der Anker) mit dieser Kennung trägt einen Rahmen, solange die Adresse
 * sie nennt – sichtbar ohne Bewegung –, scrollt beim Einhängen ins Bild und klappt „Erweitert“ auf,
 * wenn sie dort steht.
 */
export const SettingFocusContext = createContext<string | undefined>(undefined)

/** Von `SettingSection` um „Erweitert“ gelegt: Ein Treffer darin klappt den Bereich auf. */
export const SettingRevealContext = createContext<(() => void) | null>(null)

/** Wartezeit, bis „Erweitert“ aufgeklappt ist, bevor gescrollt wird. */
const REVEAL_DELAY_MS = 350

export const settingFocusSx = {
    outline: '2px solid',
    outlineColor: 'primary.main',
    outlineOffset: -2,
    bgcolor: 'action.selected',
    borderRadius: 1,
} as const

export const useSettingFocus = <E extends HTMLElement>(settingId: string | undefined) => {
    const focus = useContext(SettingFocusContext)
    const reveal = useContext(SettingRevealContext)
    const ref = useRef<E | null>(null)
    const focused = settingId !== undefined && focus === settingId
    useEffect(() => {
        if (!focused) return
        reveal?.()
        const timer = window.setTimeout(
            () => ref.current?.scrollIntoView({block: 'center'}),
            reveal ? REVEAL_DELAY_MS : 0,
        )
        return () => window.clearTimeout(timer)
        // nur beim Wechsel des Ziels
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focused])
    return {ref, focused}
}
