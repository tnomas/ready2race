import {getEventMaterialProviders} from '@api/sdk.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {
    readEventGlobal,
    readMaterialOwn,
    updateEventGlobal,
    updateMaterialGlobal,
    updateMaterialOwn,
} from '@authorization/privileges.ts'
import {
    eventProviderId,
    EventProviderChoice,
    eventProviderSwitchable,
    MaterialParty,
} from './materialPartiesLogic.ts'

/**
 * Die Anbieter einer Veranstaltung mit ihrem Stand – die eine Quelle für Ausrichter und Anbieter
 * (ADR-0142): Der Ausrichter bekommt alle, ein Anbieter-Konto die eigene Zeile. Wer weder die
 * Veranstaltung noch Material liest, lädt nichts.
 */
export const useEventMaterialProviders = (eventId: string) => {
    const user = useUser()
    const mayLoad = user.checkPrivilege(readEventGlobal) || user.checkPrivilege(readMaterialOwn)
    const {data, pending, error, reload} = useFetch(
        signal => getEventMaterialProviders({signal, path: {eventId}}),
        {preCondition: () => mayLoad, deps: [eventId, mayLoad]},
    )
    return {providers: data ?? undefined, pending, error, reload}
}

/** Was das angemeldete Konto in der Materialvermietung der Veranstaltung ist und darf. */
export const useMaterialParty = (): MaterialParty & {readsEvent: boolean} => {
    const user = useUser()
    return {
        managesEvent: user.checkPrivilege(updateEventGlobal),
        updatesMaterialGlobal: user.checkPrivilege(updateMaterialGlobal),
        updatesMaterialOwn: user.checkPrivilege(updateMaterialOwn),
        ownProviderId: user.loggedIn ? user.materialProviderId : undefined,
        readsEvent: user.checkPrivilege(readEventGlobal),
    }
}

/**
 * Der Anbieter, den eine Fläche der Veranstaltung zeigt (`eventProviderId`), samt Name und ob der
 * Kopf „Anbieter wechseln“ anbietet. `choosing`: Es gibt mehrere, und keiner ist gewählt.
 */
export const useEventProvider = (eventId: string, searchProvider: string | undefined) => {
    const party = useMaterialParty()
    const list = useEventMaterialProviders(eventId)
    const choice: EventProviderChoice = {
        ownProviderId: party.ownProviderId,
        readsEvent: party.readsEvent,
        searchProvider,
        eventProviders: list.providers,
    }
    const providerId = eventProviderId(choice)
    return {
        ...list,
        party,
        providerId,
        provider: list.providers?.find(p => p.materialProvider === providerId),
        switchable: eventProviderSwitchable(choice),
        choosing: providerId === undefined && party.readsEvent && (list.providers?.length ?? 0) > 1,
        none:
            providerId === undefined && list.providers !== undefined && list.providers.length === 0,
    }
}
