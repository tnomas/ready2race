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
    eventProviders:
        | readonly (Pick<EventMaterialProviderDto, 'materialProvider'> &
              Partial<Pick<EventMaterialProviderDto, 'status'>>)[]
        | undefined
}

/**
 * Der Anbieter, dessen Daten die Veranstaltung zeigt: der eigene; sonst für alle, die die
 * Veranstaltung lesen, der über `?provider=` gewählte, wenn er dazugehört, und bei genau einem
 * Anbieter (oder genau einem, der nicht abgelehnt hat) dieser. `undefined` heißt: es ist zu wählen
 * (oder es gibt keinen).
 */
export const eventProviderId = (c: EventProviderChoice): string | undefined => {
    if (c.ownProviderId !== undefined) return c.ownProviderId
    if (!c.readsEvent || c.eventProviders === undefined) return undefined
    const ids = c.eventProviders.map(p => p.materialProvider)
    if (c.searchProvider !== undefined && ids.includes(c.searchProvider)) return c.searchProvider
    if (ids.length === 1) return ids[0]
    // Wer abgelehnt hat, zwingt niemanden zur Wahl: Bleibt genau einer übrig, gilt dieser.
    const open = c.eventProviders.filter(p => p.status !== 'DECLINED')
    return open.length === 1 ? open[0].materialProvider : undefined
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

/**
 * Schreibt das Konto für den Anbieter (Angebote, Stücke)? Der Anbieter selbst und der Betreiber – und
 * der Ausrichter, solange er ihn vertritt (`managedByOrganizer`): von ihm angelegt, noch von keinem
 * Konto übernommen.
 */
export const actsForProvider = (
    party: MaterialParty,
    providerId: string,
    managedByOrganizer = false,
): boolean =>
    party.updatesMaterialGlobal ||
    (party.updatesMaterialOwn && party.ownProviderId === providerId) ||
    (managedByOrganizer && party.managesEvent)

/**
 * Als wer das Konto an der Veranstaltung über Anfragen entscheidet, Stücke zuteilt und die Vergabe
 * schließt (Spiegel von `authenticateActing` im Server): das Konto des Anbieters als Anbieter; wer
 * die Veranstaltung einrichtet, als Ausrichter – auch ein Betreiber, der beides dürfte; ein
 * plattformweites UPDATE MATERIAL ohne Recht an der Veranstaltung zählt zur Seite des Anbieters.
 * `undefined`: Das Konto handelt hier nicht. Flotte, Angebote und Schadensakte bleiben bei
 * `actsForProvider`.
 */
export const actsAtEventAs = (
    party: MaterialParty,
    providerId: string | undefined,
): 'PROVIDER' | 'ORGANIZER' | undefined => {
    if (providerId === undefined) return undefined
    if (party.updatesMaterialOwn && party.ownProviderId === providerId) return 'PROVIDER'
    if (party.managesEvent) return 'ORGANIZER'
    if (party.updatesMaterialGlobal) return 'PROVIDER'
    return undefined
}

/**
 * Der Hinweis, wer gehandelt hat – nur, wenn es der Ausrichter war: Dass der Anbieter über seine
 * Anfragen entscheidet, ist der Normalfall und braucht kein Wort.
 */
export const actedByOrganizer = (by: 'PROVIDER' | 'ORGANIZER' | undefined): boolean =>
    by === 'ORGANIZER'

// --- Einladung -----------------------------------------------------------------------------------

type InvitationFacts = Pick<EventMaterialProviderDto, 'status' | 'invitedAt' | 'responseNote'> &
    Partial<Pick<EventMaterialProviderDto, 'managedByOrganizer'>>

/**
 * Der Zustand der Einladung in Worten: „eingeladen am 22.12.2026, noch keine Antwort“, „dabei“,
 * „abgelehnt: …“. Das Datum formatiert die Fläche (`formatDate`), die Logik kennt kein Format.
 */
export const invitationSentence = (
    provider: InvitationFacts,
    formatDate: (iso: string) => string,
): Sentence => {
    if (provider.managedByOrganizer && provider.status === 'ACCEPTED') {
        return {key: 'material.parties.claim.managed'}
    }
    if (provider.status === 'INVITED') {
        return {
            key: 'material.parties.invitation.invited',
            values: {date: formatDate(provider.invitedAt)},
        }
    }
    if (provider.status === 'DECLINED') {
        const note = provider.responseNote?.trim()
        return note
            ? {key: 'material.parties.invitation.declinedNote', values: {note}}
            : {key: 'material.parties.invitation.declined'}
    }
    return {key: 'material.parties.invitation.accepted'}
}

/**
 * Der Übernahme-Link eines vertretenen Anbieters in Worten: wohin er ging und bis wann er gilt, oder
 * dass keiner gilt. `null`: Es gibt nichts zu übernehmen, oder das Konto richtet hier nichts ein
 * (der Server nennt ihm die Adresse nicht).
 */
export const claimSentence = (
    provider: Pick<
        EventMaterialProviderDto,
        'managedByOrganizer' | 'claimEmail' | 'claimExpiresAt'
    >,
    now: Date,
    formatDate: (iso: string) => string,
): Sentence | null => {
    if (!provider.managedByOrganizer) return null
    if (claimIsOpen(provider, now)) {
        return {
            key: 'material.parties.claim.sent',
            values: {
                email: provider.claimEmail ?? '',
                date: formatDate(provider.claimExpiresAt ?? ''),
            },
        }
    }
    return {key: 'material.parties.claim.noLink'}
}

/** Gilt gerade ein verschickter Übernahme-Link? */
export const claimIsOpen = (
    provider: Pick<EventMaterialProviderDto, 'claimExpiresAt'>,
    now: Date,
): boolean => provider.claimExpiresAt != null && new Date(provider.claimExpiresAt) > now

/** Was jemand an einer Einladung tun kann. */
export type InvitationAction =
    /** Anbieter: Einladung annehmen. */
    | 'accept'
    /** Anbieter: Einladung ablehnen. */
    | 'decline'
    /** Ausrichter: nach einer Ablehnung erneut einladen. */
    | 'inviteAgain'
    /** Ausrichter: ausladen. */
    | 'uninvite'

/**
 * Die Handgriffe an einer Einladung, je Partei: Der Anbieter antwortet genau einmal, solange sie
 * wartet; der Ausrichter lädt aus und nach einer Ablehnung erneut ein.
 */
export const invitationActions = (
    provider: Pick<EventMaterialProviderDto, 'status'>,
    actor: OfferActor,
): InvitationAction[] => {
    const actions: InvitationAction[] = []
    if (actor.actsForProvider && provider.status === 'INVITED') actions.push('accept', 'decline')
    if (actor.managesEvent) {
        if (provider.status === 'DECLINED') actions.push('inviteAgain')
        actions.push('uninvite')
    }
    return actions
}

/**
 * Was die Einladung an „Bedarf und Angebote“ zulässt: Bedarf melden kann der Ausrichter, solange der
 * Anbieter nicht abgelehnt hat; der Anbieter arbeitet erst nach der Annahme.
 */
export const invitationAllows = (
    status: EventMaterialProviderDto['status'],
): {demand: boolean; providerWork: boolean} => ({
    demand: status !== 'DECLINED',
    providerWork: status === 'ACCEPTED',
})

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
    /**
     * Ausrichter: zugesagten Bedarf zurückziehen. Geht nur, solange kein Verein angefragt hat; das
     * prüft der Server (409), die Zeile bietet es an.
     */
    | 'withdrawAccepted'

export type OfferActor = {
    /** Schreibt das Konto für den Anbieter dieser Zeile? */
    actsForProvider: boolean
    /** Richtet das Konto die Veranstaltung ein (Bedarf melden)? */
    managesEvent: boolean
    /** Zustand der Einladung des Anbieters; unbekannt ⇒ angenommen. */
    invitation?: EventMaterialProviderDto['status']
}

/**
 * Die Handgriffe an einer Zeile, je Partei: Der Anbieter beantwortet einen wartenden Bedarf und
 * pflegt, was Vereine anfragen können – erst, wenn er die Einladung angenommen hat. Der Ausrichter
 * ändert seinen Bedarf, solange er nicht zugesagt ist, und zieht ihn zurück (einen zugesagten nur,
 * solange kein Verein angefragt hat). Nach einer abgelehnten Einladung bleibt ihm nur das
 * Zurückziehen. Wer beides ist (Betreiber), bekommt beides.
 */
export const offerActions = (
    offer: Pick<MaterialOfferDto, 'status' | 'origin'>,
    actor: OfferActor,
): OfferAction[] => {
    const state = offerState(offer)
    const actions: OfferAction[] = []
    const allows = invitationAllows(actor.invitation ?? 'ACCEPTED')
    if (actor.actsForProvider && allows.providerWork) {
        if (state === 'waiting') actions.push('accept', 'decline')
        if (state === 'accepted' || state === 'own') actions.push('editOffer', 'deleteOffer')
    }
    if (actor.managesEvent) {
        if (state === 'waiting')
            actions.push(...(allows.demand ? ['editDemand' as const] : []), 'deleteDemand')
        if (state === 'declined')
            actions.push(...(allows.demand ? ['askAgain' as const] : []), 'deleteDemand')
        // Wer das Angebot ohnehin als Anbieter löschen kann, braucht keinen zweiten Papierkorb.
        if (state === 'accepted' && !actions.includes('deleteOffer'))
            actions.push('withdrawAccepted')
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

type ProviderFacts = Pick<
    EventMaterialProviderDto,
    'openRequests' | 'requestsClosed' | 'openDemands' | 'status' | 'invitedAt' | 'responseNote'
>

/**
 * Der Zustand eines Anbieters an der Veranstaltung in Worten: zuerst die Einladung, solange sie
 * nicht angenommen ist; danach die offene Arbeit. Ein Anbieter, der abgelehnt hat, hat keine.
 */
export const providerSentence = (
    provider: ProviderFacts,
    formatDate: (iso: string) => string,
): Sentence[] => {
    if (provider.status === 'DECLINED') return [invitationSentence(provider, formatDate)]
    if (provider.status === 'INVITED') {
        return [invitationSentence(provider, formatDate), ...demandsPart(provider.openDemands)]
    }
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
 * wartende Einladungen und offene Arbeit über alle Anbieter, die dabei sind, oder der nächste
 * Schritt, wenn noch keiner eingeladen ist bzw. alle abgelehnt haben.
 */
export const eventMaterialStatus = (
    providers: readonly Pick<
        EventMaterialProviderDto,
        'openRequests' | 'requestsClosed' | 'openDemands' | 'status'
    >[],
): Sentence[] => {
    if (providers.length === 0) return [{key: 'apps.status.material.noProvider'}]
    const invited = providers.filter(p => p.status === 'INVITED').length
    const accepted = providers.filter(p => p.status === 'ACCEPTED')
    const invitedPart: Sentence[] =
        invited > 0 ? [{key: 'apps.status.material.invited', values: {count: invited}}] : []
    const demands = providers
        .filter(p => p.status !== 'DECLINED')
        .reduce((sum, p) => sum + p.openDemands, 0)
    if (accepted.length === 0) {
        return invited > 0
            ? [...invitedPart, ...demandsPart(demands)]
            : [{key: 'apps.status.material.allDeclined'}]
    }
    const open = accepted.reduce((sum, p) => sum + p.openRequests, 0)
    const parts: Sentence[] = [
        ...invitedPart,
        ...demandsPart(demands),
        open > 0
            ? {key: 'apps.status.material.open', values: {count: open}}
            : {key: 'apps.status.material.none'},
    ]
    if (accepted.every(p => p.requestsClosed)) parts.push({key: 'apps.status.material.closed'})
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

/**
 * Wartet an der Veranstaltung etwas auf eine Antwort des Anbieters (die Einladung selbst oder ein
 * Bedarf)? Steht in der Liste oben.
 */
export const providerEventNeedsAnswer = (
    event: Pick<MaterialProviderEventDto, 'openDemands' | 'invitationStatus'>,
): boolean => event.invitationStatus === 'INVITED' || event.openDemands > 0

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
    event: Pick<MaterialProviderEventDto, 'openRequests' | 'openDemands' | 'invitationStatus'>,
): Sentence[] => [
    ...(event.invitationStatus === 'INVITED'
        ? [{key: 'material.parties.events.invited'} as Sentence]
        : []),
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
