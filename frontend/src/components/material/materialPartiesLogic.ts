import type {ParseKeys} from 'i18next'
import {
    EventMaterialProviderDto,
    MaterialOfferDto,
    MaterialProviderEventDto,
} from '@api/types.gen.ts'

/**
 * Reine Regeln der Materialvermietung zwischen Ausrichter und Anbieter (ADR-0142): welcher Anbieter
 * einer Veranstaltung gezeigt wird, wer was darf, und die Zustandssätze für Anbieter, Angebote und
 * die Veranstaltungsliste des Anbieters. Die Flächen rechnen nichts davon selbst.
 */

/** Ein Satz der Oberfläche: Schlüssel und Werte für `t`. */
export type Sentence = {key: ParseKeys; values?: Record<string, string | number>}

// --- Welcher Anbieter gilt in der Veranstaltung --------------------------------------------------

export type EventProviderChoice = {
    /** Anbieter-Zuordnung des Kontos; hat immer Vorrang. */
    ownProviderId: string | undefined
    /** Liest das Konto die Veranstaltung voll (Ausrichter, Betreiber)? */
    readsEvent: boolean
    /** `?provider=` der Adresse. */
    searchProvider: string | undefined
    /** Die Anbieter der Veranstaltung; `undefined`, solange sie laden. */
    eventProviders: readonly Pick<EventMaterialProviderDto, 'materialProvider'>[] | undefined
}

/**
 * Der Anbieter, dessen Daten die Veranstaltung zeigt: der eigene; sonst für alle, die die
 * Veranstaltung lesen, der über `?provider=` gewählte, wenn er dazugehört, und bei genau einem
 * Anbieter dieser. `undefined` heißt: es ist zu wählen (oder es gibt keinen).
 */
export const eventProviderId = (c: EventProviderChoice): string | undefined => {
    if (c.ownProviderId !== undefined) return c.ownProviderId
    if (!c.readsEvent || c.eventProviders === undefined) return undefined
    const ids = c.eventProviders.map(p => p.materialProvider)
    if (c.searchProvider !== undefined && ids.includes(c.searchProvider)) return c.searchProvider
    return ids.length === 1 ? ids[0] : undefined
}

/** Zeigt der Kopf „Anbieter wechseln“? Nur, wer unter mehreren Anbietern gewählt hat. */
export const eventProviderSwitchable = (c: EventProviderChoice): boolean =>
    c.ownProviderId === undefined &&
    c.readsEvent &&
    (c.eventProviders?.length ?? 0) > 1 &&
    eventProviderId(c) !== undefined

// --- Wer darf was ------------------------------------------------------------------------------

export type MaterialParty = {
    /** UPDATE EVENT voll an der Veranstaltung: einladen, ausladen. */
    managesEvent: boolean
    /** UPDATE MATERIAL plattformweit. */
    updatesMaterialGlobal: boolean
    /** UPDATE MATERIAL am eigenen Anbieter. */
    updatesMaterialOwn: boolean
    ownProviderId: string | undefined
}

/** Schreibt das Konto für den Anbieter (Angebote, Vergabe, Entscheidung, Zuteilung, Schäden)? */
export const actsForProvider = (party: MaterialParty, providerId: string): boolean =>
    party.updatesMaterialGlobal || (party.updatesMaterialOwn && party.ownProviderId === providerId)

// --- Zustandssätze -------------------------------------------------------------------------------

/**
 * Der Zustand eines Angebots in Worten: Anzahl, Preis (wenn genannt) und Wechselzeit. Das Angebot
 * hat der Anbieter selbst angelegt.
 */
export const offerSentence = (
    offer: Pick<MaterialOfferDto, 'plannedCount' | 'priceText' | 'changeoverMinutes'>,
): Sentence => {
    const price = offer.priceText?.trim()
    return price
        ? {
              key: 'material.parties.offer.ownPriced',
              values: {count: offer.plannedCount, price, minutes: offer.changeoverMinutes},
          }
        : {
              key: 'material.parties.offer.own',
              values: {count: offer.plannedCount, minutes: offer.changeoverMinutes},
          }
}

/** Der Zustand eines Anbieters an der Veranstaltung in Worten. */
export const providerSentence = (
    provider: Pick<EventMaterialProviderDto, 'openRequests' | 'requestsClosed'>,
): Sentence[] => {
    const parts: Sentence[] = [
        provider.openRequests > 0
            ? {
                  key: 'material.parties.provider.openRequests',
                  values: {count: provider.openRequests},
              }
            : {key: 'material.parties.provider.noOpenRequests'},
    ]
    if (provider.requestsClosed) parts.push({key: 'material.parties.provider.closed'})
    return parts
}

/**
 * Der Zustand der App auf der Startseite der Veranstaltung, für alle, die die Anbieterliste lesen:
 * offene Arbeit über alle Anbieter, oder der nächste Schritt, wenn noch keiner eingeladen ist.
 */
export const eventMaterialStatus = (
    providers: readonly Pick<EventMaterialProviderDto, 'openRequests' | 'requestsClosed'>[],
): Sentence[] => {
    if (providers.length === 0) return [{key: 'apps.status.material.noProvider'}]
    const open = providers.reduce((sum, p) => sum + p.openRequests, 0)
    const parts: Sentence[] = [
        open > 0
            ? {key: 'apps.status.material.open', values: {count: open}}
            : {key: 'apps.status.material.none'},
    ]
    if (providers.every(p => p.requestsClosed)) parts.push({key: 'apps.status.material.closed'})
    return parts
}

// --- Veranstaltungsliste des Anbieters -----------------------------------------------------------

export type ProviderEventGroups = {
    /** Kommende und laufende Veranstaltungen (und solche ohne Tage). */
    current: MaterialProviderEventDto[]
    /** Vergangene Veranstaltungen. */
    past: MaterialProviderEventDto[]
}

/** Ist die Veranstaltung vorbei? `today` als `yyyy-MM-dd`. Ohne Tage gilt sie nicht als vorbei. */
export const providerEventIsPast = (
    event: Pick<MaterialProviderEventDto, 'dateTo'>,
    today: string,
): boolean => event.dateTo != null && event.dateTo < today

/** Teilt die (vom Server sortierte) Liste in laufende/kommende und vergangene. */
export const groupProviderEvents = (
    events: readonly MaterialProviderEventDto[],
    today: string,
): ProviderEventGroups => ({
    current: events.filter(e => !providerEventIsPast(e, today)),
    past: events.filter(e => providerEventIsPast(e, today)),
})

/** Die offene Arbeit an einer Veranstaltung in Worten; leer, wenn nichts offen ist. */
export const providerEventWork = (
    event: Pick<MaterialProviderEventDto, 'openRequests'>,
): Sentence[] =>
    event.openRequests > 0
        ? [{key: 'material.parties.events.openRequests', values: {count: event.openRequests}}]
        : []
