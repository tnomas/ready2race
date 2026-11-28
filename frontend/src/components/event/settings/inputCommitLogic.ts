/**
 * Ein Speicherverhalten für Text-, Zahl- und Datumsfelder der Einstellungen (Spec 4.5): Verlassen
 * des Felds oder Enter speichert einen geänderten Wert, Esc verwirft die Eingabe. Leerraum am Rand
 * zählt nicht als Änderung (gespeichert wird ohnehin getrimmt).
 */
export type CommitKey = 'blur' | 'enter' | 'escape'
export type CommitDecision = 'save' | 'reset' | 'none'

export const commitDecision = (draft: string, stored: string, key: CommitKey): CommitDecision => {
    if (key === 'escape') return 'reset'
    return draft.trim() === stored.trim() ? 'none' : 'save'
}
