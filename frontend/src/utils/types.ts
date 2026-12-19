import {Pagination} from '@api/types.gen.ts'
import {ReactElement, ReactNode} from 'react'
import {UseEntityAdministrationOptions} from './hooks.ts'
import {GridActionsCellItemProps} from '@mui/x-data-grid'

export type PartialRequired<T, K extends keyof T = keyof T> = Omit<T, K> & Required<Pick<T, K>>

export type PageResponse<E> = {
    data: E[]
    pagination: Pagination
}

export type BaseEntityTableProps<E> = {
    entityName: string
    lastRequested: number
    reloadData: () => void
    openDialog: (entity?: E) => void
    options: UseEntityAdministrationOptions
    /**
     * Abschnittsüberschrift über der Tabelle. Weglassen, wenn die Tabelle der einzige Inhalt der
     * Seite ist oder die Überschrift den Seitentitel wiederholte (dann `listName` setzen).
     */
    title?: string
    /** Name der Liste in der Mehrzahl für Fehlertexte, wenn die Tabelle keine Überschrift trägt. */
    listName?: string
    id?: string
    hints?: ReactNode[]
}

export type EntityAction = ReactElement<GridActionsCellItemProps> | false | undefined

export type BaseEntityDialogProps<E> = {
    entityName: string
    dialogIsOpen: boolean
    closeDialog: () => void
    reloadData: () => void
    entity?: E
}

export type AutocompleteOption = {id: string; label: string} | null

/**
 * Darstellung einer Tabellenspalte auf der mobilen Karte (`EntityCard`): `'title'` als
 * Kartentitel, `'show'` immer sichtbar, `'hide'` nie. Ohne Angabe: erste Spalte Titel, die
 * nächsten vier sichtbar, der Rest hinter „Weitere Angaben".
 */
export type MobileColumnMode = 'title' | 'show' | 'hide'
