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

/** Was eine Zeile unter „Bedarf und Angebote“ ist. */
export type OfferState =
    /** Bedarf des Ausrichters, der Anbieter hat noch nicht geantwortet. */
    | 'waiting'
    /** Bedarf des Ausrichters, vom Anbieter zugesagt: Vereine können anfragen. */
    | 'accepted'
    /** Angebot, das der Anbieter von sich aus angelegt hat. */
    | 'own'
    /** Bedarf des Ausrichters, vom Anbieter abgelehnt. */
    | 'declined'

type OfferFacts = Pick<
    MaterialOfferDto,
    | 'status'
    | 'origin'
    | 'plannedCount'
    | 'requestedCount'
    | 'priceText'
    | 'changeoverMinutes'
    | 'providerNote'
>

export const offerState = (offer: Pick<MaterialOfferDto, 'status' | 'origin'>): OfferState =>
    offer.status === 'PROPOSED'
        ? 'waiting'
        : offer.status === 'DECLINED'
          ? 'declined'
          : offer.origin === 'ORGANIZER'
            ? 'accepted'
            : 'own'

/**
 * Der Zustand einer Zeile in Worten, gereiht mit „ · “: „Bedarf: 8 Stück · wartet auf Zusage“,
 * „zugesagt: 6 von 8 gewünschten · 55 € pro Tag · Wechselzeit 20 min“, „eigenes Angebot des
 * Anbieters: 5 Stück · …“, „abgelehnt: …“. Preis und Wechselzeit nennt nur, was Vereine anfragen
 * können.
 */
export const offerSentence = (offer: OfferFacts): Sentence[] => {
    const state = offerState(offer)
    const wished = offer.requestedCount ?? offer.plannedCount
    if (state === 'waiting') {
        return [
            {key: 'material.parties.offer.demand', values: {count: wished}},
            {key: 'material.parties.offer.waiting'},
        ]
    }
    if (state === 'declined') {
        const note = offer.providerNote?.trim()
        return [
            {key: 'material.parties.offer.demand', values: {count: wished}},
            note
                ? {key: 'material.parties.offer.declinedNote', values: {note}}
                : {key: 'material.parties.offer.declined'},
        ]
    }
    const price = offer.priceText?.trim()
    const head: Sentence =
        state === 'own'
            ? {key: 'material.parties.offer.own', values: {count: offer.plannedCount}}
            : offer.requestedCount != null && offer.requestedCount !== offer.plannedCount
              ? {
                    key: 'material.parties.offer.acceptedOf',
                    values: {count: offer.plannedCount, requested: offer.requestedCount},
                }
              : {key: 'material.parties.offer.accepted', values: {count: offer.plannedCount}}
    return [
        head,
        ...(price ? [{key: 'material.parties.offer.price', values: {price}} as Sentence] : []),
        {key: 'material.parties.offer.changeover', values: {minutes: offer.changeoverMinutes}},
    ]
}

/** Was jemand an einer Zeile tun kann. */
export type OfferAction =
    /** Anbieter: wartenden Bedarf zusagen (mit eigenen Zahlen). */
    | 'accept'
    /** Anbieter: wartenden Bedarf ablehnen. */
    | 'decline'
    /** Anbieter: zugesagtes oder eigenes Angebot ändern. */
    | 'editOffer'
    /** Anbieter: zugesagtes oder eigenes Angebot löschen. */
    | 'deleteOffer'
    /** Ausrichter: wartenden Bedarf ändern. */
    | 'editDemand'
    /** Ausrichter: abgelehnten Bedarf neu stellen. */
    | 'askAgain'
    /** Ausrichter: wartenden oder abgelehnten Bedarf zurückziehen. */
    | 'deleteDemand'

export type OfferActor = {
    /** Schreibt das Konto für den Anbieter dieser Zeile? */
    actsForProvider: boolean
    /** Richtet das Konto die Veranstaltung ein (Bedarf melden)? */
    managesEvent: boolean
}

/**
 * Die Handgriffe an einer Zeile, je Partei: Der Anbieter beantwortet einen wartenden Bedarf und
 * pflegt, was Vereine anfragen können; der Ausrichter ändert und löscht nur seinen Bedarf, solange
 * er nicht zugesagt ist. Wer beides ist (Betreiber), bekommt beides.
 */
export const offerActions = (
    offer: Pick<MaterialOfferDto, 'status' | 'origin'>,
    actor: OfferActor,
): OfferAction[] => {
    const state = offerState(offer)
    const actions: OfferAction[] = []
    if (actor.actsForProvider) {
        if (state === 'waiting') actions.push('accept', 'decline')
        if (state === 'accepted' || state === 'own') actions.push('editOffer', 'deleteOffer')
    }
    if (actor.managesEvent) {
        if (state === 'waiting') actions.push('editDemand', 'deleteDemand')
        if (state === 'declined') actions.push('askAgain', 'deleteDemand')
    }
    return actions
}

const STATE_ORDER: Record<OfferState, number> = {waiting: 0, accepted: 1, own: 1, declined: 2}

/** Zuerst, was auf eine Antwort wartet, dann, was Vereine anfragen können, zuletzt Abgelehntes. */
export const sortOffers = <
    T extends Pick<MaterialOfferDto, 'status' | 'origin' | 'materialTypeName'>,
>(
    offers: readonly T[],
): T[] =>
    [...offers].sort(
        (a, b) =>
            STATE_ORDER[offerState(a)] - STATE_ORDER[offerState(b)] ||
            a.materialTypeName.localeCompare(b.materialTypeName),
    )

const demandsPart = (count: number): Sentence[] =>
    count > 0 ? [{key: 'material.parties.openDemands', values: {count}}] : []

/** Der Zustand eines Anbieters an der Veranstaltung in Worten. */
export const providerSentence = (
    provider: Pick<EventMaterialProviderDto, 'openRequests' | 'requestsClosed' | 'openDemands'>,
): Sentence[] => {
    const parts: Sentence[] = [
        ...demandsPart(provider.openDemands),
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
    providers: readonly Pick<
        EventMaterialProviderDto,
        'openRequests' | 'requestsClosed' | 'openDemands'
    >[],
): Sentence[] => {
    if (providers.length === 0) return [{key: 'apps.status.material.noProvider'}]
    const open = providers.reduce((sum, p) => sum + p.openRequests, 0)
    const demands = providers.reduce((sum, p) => sum + p.openDemands, 0)
    const parts: Sentence[] = [
        ...demandsPart(demands),
        open > 0
            ? {key: 'apps.status.material.open', values: {count: open}}
            : {key: 'apps.status.material.none'},
    ]
    if (providers.every(p => p.requestsClosed)) parts.push({key: 'apps.status.material.closed'})
    return parts
}

// --- Veranstaltungsliste des Anbieters -----------------------------------------------------------

export type ProviderEventGroups = {
    /** Nicht vergangene Veranstaltungen, an denen etwas auf die Antwort des Anbieters wartet. */
    needsAnswer: MaterialProviderEventDto[]
    /** Die übrigen kommenden und laufenden Veranstaltungen (und solche ohne Tage). */
    current: MaterialProviderEventDto[]
    /** Vergangene Veranstaltungen. */
    past: MaterialProviderEventDto[]
}

/** Ist die Veranstaltung vorbei? `today` als `yyyy-MM-dd`. Ohne Tage gilt sie nicht als vorbei. */
export const providerEventIsPast = (
    event: Pick<MaterialProviderEventDto, 'dateTo'>,
    today: string,
): boolean => event.dateTo != null && event.dateTo < today

/** Wartet an der Veranstaltung etwas auf eine Antwort des Anbieters? Steht in der Liste oben. */
export const providerEventNeedsAnswer = (
    event: Pick<MaterialProviderEventDto, 'openDemands'>,
): boolean => event.openDemands > 0

/**
 * Teilt die (vom Server sortierte) Liste: zuerst, was eine Antwort braucht, dann laufende und
 * kommende, zuletzt vergangene. Jede Veranstaltung steht in genau einer Gruppe.
 */
export const groupProviderEvents = (
    events: readonly MaterialProviderEventDto[],
    today: string,
): ProviderEventGroups => {
    const upcoming = events.filter(e => !providerEventIsPast(e, today))
    return {
        needsAnswer: upcoming.filter(providerEventNeedsAnswer),
        current: upcoming.filter(e => !providerEventNeedsAnswer(e)),
        past: events.filter(e => providerEventIsPast(e, today)),
    }
}

/** Die offene Arbeit an einer Veranstaltung in Worten; leer, wenn nichts offen ist. */
export const providerEventWork = (
    event: Pick<MaterialProviderEventDto, 'openRequests' | 'openDemands'>,
): Sentence[] => [
    ...demandsPart(event.openDemands),
    ...(event.openRequests > 0
        ? [
              {
                  key: 'material.parties.events.openRequests',
                  values: {count: event.openRequests},
              } as Sentence,
          ]
        : []),
]
