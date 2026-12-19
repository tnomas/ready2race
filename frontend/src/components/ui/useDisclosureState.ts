import {createContext, useContext, useId, useState} from 'react'
export const Group = createContext<{
    active: string | null
    select: (id: string | null) => void
} | null>(null)

/** Nur das gewählte Werkzeug lädt Daten. Außerhalb der Gruppe bleibt es eigenständig. */
export function useDisclosureState() {
    const group = useContext(Group)
    const id = useId()
    const [open, setOpen] = useState(false)
    if (!group) return [open, setOpen] as const
    return [group.active === id, (next: boolean) => group.select(next ? id : null)] as const
}
