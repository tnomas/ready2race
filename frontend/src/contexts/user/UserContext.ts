import {createContext, useContext} from 'react'
import {
    Action,
    EventAppKey,
    GrantDto,
    LoginDto,
    Privilege,
    Resource,
    Scope,
} from '@api/types.gen.ts'
import type {AccessContext} from '@authorization/access.ts'
import type {OrganizerOption} from '@utils/organizerHeader.ts'
import {Language} from '@i18n/config.ts'

export type AuthenticatedUser = {
    language: Language
    changeLanguage: (language: Language) => Promise<void>
    loggedIn: true
    id: string
    clubId?: string
    materialProviderId?: string
    login: (data: LoginDto, headers: Headers, isInApp?: boolean) => void
    logout: (isInApp?: boolean) => void
    getPrivilegeScope: (action: Action, resource: Resource) => Scope | undefined
    checkPrivilege: (privilege: Privilege) => boolean
    /** Die Zuweisungen mit Kontext; fehlt bei einem Backend vor ADR-0115 (dann gilt die Vereinigung). */
    grants?: GrantDto[]
    /** Der Kontext, auf den `checkPrivilege` verengt ist (ADR-0124); ohne Angabe die Vereinigung. */
    accessContext?: AccessContext
    /** In einer Veranstaltung: ihre aktivierten Apps (ADR-0125, `EventUserScope`); fehlt = alle. */
    activeApps?: readonly EventAppKey[]
    challengeEvent?: boolean
    /** Die Ausrichter, für die das Konto in der Verwaltung arbeiten kann (ADR-0127). */
    organizers: OrganizerOption[]
    /** Der Ausrichter der Verwaltung: bei genau einem dieser, bei mehreren die Auswahl, sonst keiner. */
    organizerId?: string
    /** Wählt den Ausrichter der Verwaltung (die eine Stelle, die `organizer.selected` schreibt). */
    selectOrganizer: (organizerId: string) => void
    /** Liest die Sitzung neu (Zuweisungen, erreichbare Ausrichter), etwa nach dem Anlegen eines Ausrichters. */
    refreshSession: () => Promise<void>
}

export type AnonymousUser = {
    language: Language
    changeLanguage: (language: Language) => Promise<void>
    loggedIn: false
    login: (data: LoginDto, headers: Headers, isInApp?: boolean) => void
    getPrivilegeScope: (action: Action, resource: Resource) => undefined
    checkPrivilege: (privilege: Privilege) => false
    /** In einer Veranstaltung: ihre aktivierten Apps (ADR-0125, `EventUserScope`); fehlt = alle. */
    activeApps?: readonly EventAppKey[]
    challengeEvent?: boolean
}

export type User = AuthenticatedUser | AnonymousUser

export const UserContext = createContext<User | null>(null)

export const useUser = (): User => {
    const user = useContext(UserContext)
    if (user === null) {
        throw Error('User context not initialized')
    }
    return user
}

export const useAuthenticatedUser = (): AuthenticatedUser => {
    const user = useUser()
    if (!user.loggedIn) {
        throw Error('User is not authenticated')
    }
    return user
}
