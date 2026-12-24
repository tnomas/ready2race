import {describe, expect, test} from 'vitest'
import {MaterialOfferDto, MaterialProviderEventDto} from '@api/types.gen.ts'
import {
    actedByOrganizer,
    actsAtEventAs,
    actsForProvider,
    claimIsOpen,
    claimSentence,
    eventMaterialStatus,
    eventProviderId,
    eventProviderSwitchable,
    groupProviderEvents,
    invitationActions,
    invitationSentence,
    offerActions,
    offerSentence,
    offerState,
    providerEventNeedsAnswer,
    providerEventWork,
    providerSentence,
    sortOffers,
} from './materialPartiesLogic.ts'

const providers = (...ids: string[]) => ids.map(materialProvider => ({materialProvider}))

describe('eventProviderId', () => {
    const base = {ownProviderId: undefined, readsEvent: true, searchProvider: undefined}

    test('der eigene Anbieter hat immer Vorrang', () => {
        expect(
            eventProviderId({
                ownProviderId: 'own',
                readsEvent: true,
                searchProvider: 'b',
                eventProviders: providers('a', 'b'),
            }),
        ).toBe('own')
    })

    test('bei genau einem Anbieter der Veranstaltung gilt dieser ohne Wahl', () => {
        expect(eventProviderId({...base, eventProviders: providers('a')})).toBe('a')
    })

    test('bei mehreren zählt die Wahl in der Adresse, sonst ist zu wählen', () => {
        const eventProviders = providers('a', 'b')
        expect(eventProviderId({...base, eventProviders})).toBeUndefined()
        expect(eventProviderId({...base, searchProvider: 'b', eventProviders})).toBe('b')
    })

    test('wer abgelehnt hat, zwingt nicht zur Wahl, bleibt aber wählbar', () => {
        const eventProviders = [
            {materialProvider: 'a', status: 'ACCEPTED' as const},
            {materialProvider: 'b', status: 'DECLINED' as const},
        ]
        expect(eventProviderId({...base, eventProviders})).toBe('a')
        expect(eventProviderId({...base, searchProvider: 'b', eventProviders})).toBe('b')
        // Der Kopf bietet den Wechsel weiter an.
        expect(eventProviderSwitchable({...base, eventProviders})).toBe(true)
        expect(
            eventProviderId({
                ...base,
                eventProviders: [...eventProviders, {materialProvider: 'c', status: 'INVITED'}],
            }),
        ).toBeUndefined()
    })

    test('ein Anbieter, der nicht zur Veranstaltung gehört, zählt nicht', () => {
        expect(
            eventProviderId({...base, searchProvider: 'x', eventProviders: providers('a', 'b')}),
        ).toBeUndefined()
        expect(
            eventProviderId({...base, searchProvider: 'x', eventProviders: providers('a')}),
        ).toBe('a')
    })

    test('ohne Leserecht an der Veranstaltung und ohne eigenen Anbieter gilt keiner', () => {
        expect(
            eventProviderId({...base, readsEvent: false, eventProviders: providers('a')}),
        ).toBeUndefined()
    })

    test('solange die Anbieter laden, gilt keiner', () => {
        expect(eventProviderId({...base, eventProviders: undefined})).toBeUndefined()
    })

    test('wechseln kann nur, wer unter mehreren gewählt hat', () => {
        expect(
            eventProviderSwitchable({
                ...base,
                searchProvider: 'a',
                eventProviders: providers('a', 'b'),
            }),
        ).toBe(true)
        expect(eventProviderSwitchable({...base, eventProviders: providers('a')})).toBe(false)
        expect(
            eventProviderSwitchable({
                ...base,
                ownProviderId: 'a',
                eventProviders: providers('a', 'b'),
            }),
        ).toBe(false)
    })
})

describe('actsForProvider', () => {
    const party = {
        managesEvent: false,
        updatesMaterialGlobal: false,
        updatesMaterialOwn: true,
        ownProviderId: 'own',
    }

    test('der Anbieter schreibt nur am eigenen Anbieter', () => {
        expect(actsForProvider(party, 'own')).toBe(true)
        expect(actsForProvider(party, 'other')).toBe(false)
    })

    test('der Ausrichter schreibt nicht für den Anbieter', () => {
        expect(
            actsForProvider(
                {...party, managesEvent: true, updatesMaterialOwn: false, ownProviderId: undefined},
                'own',
            ),
        ).toBe(false)
    })

    test('einen selbst angelegten Anbieter ohne Konto vertritt der Ausrichter', () => {
        const organizer = {
            ...party,
            managesEvent: true,
            updatesMaterialOwn: false,
            ownProviderId: undefined,
        }
        expect(actsForProvider(organizer, 'new', true)).toBe(true)
        expect(actsForProvider({...organizer, managesEvent: false}, 'new', true)).toBe(false)
    })

    test('plattformweit schreibt man für jeden Anbieter', () => {
        expect(actsForProvider({...party, updatesMaterialGlobal: true}, 'other')).toBe(true)
    })
})

describe('Zustandssätze', () => {
    const offer = (over: Partial<MaterialOfferDto>): MaterialOfferDto => ({
        id: 'o',
        event: 'e',
        materialProvider: 'p',
        materialType: 't',
        materialTypeName: 'C4x+',
        category: 'BOAT',
        plannedCount: 8,
        changeoverMinutes: 30,
        status: 'ACTIVE',
        origin: 'PROVIDER',
        ...over,
    })
    const keys = (o: MaterialOfferDto) => offerSentence(o).map(s => s.key)

    test('ein Bedarf wartet auf die Zusage', () => {
        const waiting = offer({status: 'PROPOSED', origin: 'ORGANIZER', requestedCount: 8})
        expect(offerState(waiting)).toBe('waiting')
        expect(offerSentence(waiting)).toEqual([
            {key: 'material.parties.offer.demand', values: {count: 8}},
            {key: 'material.parties.offer.waiting'},
        ])
    })

    test('die Zusage nennt, wie viele von den gewünschten es gibt, und den Preis', () => {
        const accepted = offer({
            origin: 'ORGANIZER',
            plannedCount: 6,
            requestedCount: 8,
            priceText: '55 € pro Tag',
            changeoverMinutes: 20,
        })
        expect(offerState(accepted)).toBe('accepted')
        expect(offerSentence(accepted)).toEqual([
            {key: 'material.parties.offer.acceptedOf', values: {count: 6, requested: 8}},
            {key: 'material.parties.offer.price', values: {price: '55 € pro Tag'}},
            {key: 'material.parties.offer.changeover', values: {minutes: 20}},
        ])
        // Wie gewünscht zugesagt: ohne „von“.
        expect(keys(offer({origin: 'ORGANIZER', requestedCount: 8, priceText: ' '}))).toEqual([
            'material.parties.offer.accepted',
            'material.parties.offer.changeover',
        ])
    })

    test('ein eigenes Angebot des Anbieters heißt so', () => {
        expect(offerState(offer({}))).toBe('own')
        expect(offerSentence(offer({plannedCount: 5, priceText: '45 €'}))).toEqual([
            {key: 'material.parties.offer.own', values: {count: 5}},
            {key: 'material.parties.offer.price', values: {price: '45 €'}},
            {key: 'material.parties.offer.changeover', values: {minutes: 30}},
        ])
    })

    test('eine Ablehnung nennt die Notiz des Anbieters', () => {
        const declined = offer({status: 'DECLINED', origin: 'ORGANIZER', requestedCount: 4})
        expect(offerState(declined)).toBe('declined')
        expect(offerSentence({...declined, providerNote: 'Alle verliehen'})).toEqual([
            {key: 'material.parties.offer.demand', values: {count: 4}},
            {key: 'material.parties.offer.declinedNote', values: {note: 'Alle verliehen'}},
        ])
        expect(keys(declined)).toEqual([
            'material.parties.offer.demand',
            'material.parties.offer.declined',
        ])
    })

    test('der Anbieter beantwortet den Bedarf, der Ausrichter ändert nur seinen', () => {
        const provider = {actsForProvider: true, managesEvent: false}
        const organizer = {actsForProvider: false, managesEvent: true}
        const waiting = offer({status: 'PROPOSED', origin: 'ORGANIZER'})
        const accepted = offer({origin: 'ORGANIZER'})
        const declined = offer({status: 'DECLINED', origin: 'ORGANIZER'})

        expect(offerActions(waiting, provider)).toEqual(['accept', 'decline'])
        expect(offerActions(waiting, organizer)).toEqual(['editDemand', 'deleteDemand'])
        // Ab der Zusage gehört das Angebot dem Anbieter.
        expect(offerActions(accepted, provider)).toEqual(['editOffer', 'deleteOffer'])
        // Den zugesagten Bedarf zieht der Ausrichter zurück (der Server prüft, ob schon angefragt ist).
        expect(offerActions(accepted, organizer)).toEqual(['withdrawAccepted'])
        expect(offerActions(offer({}), organizer)).toEqual([])
        expect(offerActions(accepted, {actsForProvider: true, managesEvent: true})).toEqual([
            'editOffer',
            'deleteOffer',
        ])
        // Abgelehntes stellt der Ausrichter neu oder zieht es zurück; der Anbieter tut nichts mehr.
        expect(offerActions(declined, provider)).toEqual([])
        expect(offerActions(declined, organizer)).toEqual(['askAgain', 'deleteDemand'])
        // Wer nur liest, tut nichts; wer beides ist, bekommt beides.
        expect(offerActions(waiting, {actsForProvider: false, managesEvent: false})).toEqual([])
        expect(offerActions(waiting, {actsForProvider: true, managesEvent: true})).toEqual([
            'accept',
            'decline',
            'editDemand',
            'deleteDemand',
        ])
    })

    test('oben steht, was auf eine Antwort wartet, unten das Abgelehnte', () => {
        const sorted = sortOffers([
            offer({id: '1', materialTypeName: 'Zubehör', status: 'DECLINED', origin: 'ORGANIZER'}),
            offer({id: '2', materialTypeName: 'C2x'}),
            offer({id: '3', materialTypeName: 'C4x+', status: 'PROPOSED', origin: 'ORGANIZER'}),
            offer({id: '4', materialTypeName: 'C1x', origin: 'ORGANIZER'}),
        ])
        expect(sorted.map(o => o.id)).toEqual(['3', '4', '2', '1'])
    })

    const day = (iso: string) => iso.slice(0, 10)
    const at = (status: 'INVITED' | 'ACCEPTED' | 'DECLINED', rest = {}) => ({
        openRequests: 0,
        requestsClosed: false,
        openDemands: 0,
        status,
        invitedAt: '2026-12-22T10:00:00',
        ...rest,
    })

    test('ein Anbieter nennt offene Anfragen und die geschlossene Vergabe', () => {
        expect(
            providerSentence(at('ACCEPTED', {openRequests: 3, requestsClosed: true}), day).map(
                s => s.key,
            ),
        ).toEqual(['material.parties.provider.openRequests', 'material.parties.provider.closed'])
        expect(providerSentence(at('ACCEPTED', {openDemands: 2}), day)).toEqual([
            {key: 'material.parties.openDemands', values: {count: 2}},
            {key: 'material.parties.provider.noOpenRequests'},
        ])
    })

    test('die Einladung steht in Worten: wartet, dabei, abgelehnt mit Grund', () => {
        expect(invitationSentence(at('INVITED'), day)).toEqual({
            key: 'material.parties.invitation.invited',
            values: {date: '2026-12-22'},
        })
        expect(invitationSentence(at('ACCEPTED'), day)).toEqual({
            key: 'material.parties.invitation.accepted',
        })
        expect(invitationSentence(at('DECLINED', {responseNote: ' Ausgebucht '}), day)).toEqual({
            key: 'material.parties.invitation.declinedNote',
            values: {note: 'Ausgebucht'},
        })
        expect(invitationSentence(at('DECLINED'), day)).toEqual({
            key: 'material.parties.invitation.declined',
        })
        // Solange die Antwort fehlt, nennt die Zeile die Einladung und den schon gemeldeten Bedarf.
        expect(providerSentence(at('INVITED', {openDemands: 1}), day).map(s => s.key)).toEqual([
            'material.parties.invitation.invited',
            'material.parties.openDemands',
        ])
        expect(providerSentence(at('DECLINED', {openRequests: 4}), day).map(s => s.key)).toEqual([
            'material.parties.invitation.declined',
        ])
    })

    test('der Anbieter antwortet einmal, der Ausrichter lädt aus und nach der Absage neu ein', () => {
        const provider = {actsForProvider: true, managesEvent: false}
        const organizer = {actsForProvider: false, managesEvent: true}
        expect(invitationActions({status: 'INVITED'}, provider)).toEqual(['accept', 'decline'])
        expect(invitationActions({status: 'ACCEPTED'}, provider)).toEqual([])
        expect(invitationActions({status: 'DECLINED'}, provider)).toEqual([])
        expect(invitationActions({status: 'INVITED'}, organizer)).toEqual(['uninvite'])
        expect(invitationActions({status: 'DECLINED'}, organizer)).toEqual([
            'inviteAgain',
            'uninvite',
        ])
        expect(
            invitationActions({status: 'INVITED'}, {actsForProvider: false, managesEvent: false}),
        ).toEqual([])
    })

    test('vor der Annahme arbeitet der Anbieter nicht, nach der Absage meldet niemand Bedarf', () => {
        const waiting = offer({status: 'PROPOSED', origin: 'ORGANIZER'})
        const declined = offer({status: 'DECLINED', origin: 'ORGANIZER'})
        const provider = (invitation: 'INVITED' | 'DECLINED') => ({
            actsForProvider: true,
            managesEvent: false,
            invitation,
        })
        const organizer = (invitation: 'INVITED' | 'DECLINED') => ({
            actsForProvider: false,
            managesEvent: true,
            invitation,
        })
        expect(offerActions(waiting, provider('INVITED'))).toEqual([])
        expect(offerActions(offer({}), provider('INVITED'))).toEqual([])
        expect(offerActions(waiting, organizer('INVITED'))).toEqual(['editDemand', 'deleteDemand'])
        expect(offerActions(waiting, organizer('DECLINED'))).toEqual(['deleteDemand'])
        expect(offerActions(declined, organizer('DECLINED'))).toEqual(['deleteDemand'])
    })

    test('die Startseite zählt über alle Anbieter und nennt den nächsten Schritt', () => {
        expect(eventMaterialStatus([])).toEqual([{key: 'apps.status.material.noProvider'}])
        expect(
            eventMaterialStatus([
                at('ACCEPTED', {openRequests: 2, requestsClosed: true, openDemands: 2}),
                at('ACCEPTED', {openRequests: 1}),
            ]),
        ).toEqual([
            {key: 'material.parties.openDemands', values: {count: 2}},
            {key: 'apps.status.material.open', values: {count: 3}},
        ])
        expect(eventMaterialStatus([at('ACCEPTED', {requestsClosed: true})])).toEqual([
            {key: 'apps.status.material.none'},
            {key: 'apps.status.material.closed'},
        ])
    })

    test('die Startseite nennt wartende Einladungen und zählt Abgelehnte nicht mit', () => {
        expect(eventMaterialStatus([at('INVITED', {openDemands: 1})])).toEqual([
            {key: 'apps.status.material.invited', values: {count: 1}},
            {key: 'material.parties.openDemands', values: {count: 1}},
        ])
        expect(
            eventMaterialStatus([
                at('INVITED'),
                at('ACCEPTED', {openRequests: 2}),
                at('DECLINED', {openRequests: 5, openDemands: 3, requestsClosed: true}),
            ]),
        ).toEqual([
            {key: 'apps.status.material.invited', values: {count: 1}},
            {key: 'apps.status.material.open', values: {count: 2}},
        ])
        expect(eventMaterialStatus([at('DECLINED')])).toEqual([
            {key: 'apps.status.material.allDeclined'},
        ])
    })
})

describe('Veranstaltungsliste des Anbieters', () => {
    const event = (name: string, dateTo?: string, openRequests = 0): MaterialProviderEventDto => ({
        event: name,
        eventName: name,
        requestsClosed: false,
        dateFrom: dateTo,
        dateTo,
        openRequests,
        openDemands: 0,
        invitationStatus: 'ACCEPTED',
        invitedAt: '2026-12-01T09:00:00',
    })

    test('vergangene Veranstaltungen stehen getrennt, ohne Tage gilt keine als vorbei', () => {
        const groups = groupProviderEvents(
            [event('heute', '2026-12-22'), event('ohne'), event('gestern', '2026-12-21')],
            '2026-12-22',
        )
        expect(groups.current.map(e => e.eventName)).toEqual(['heute', 'ohne'])
        expect(groups.past.map(e => e.eventName)).toEqual(['gestern'])
        expect(groups.needsAnswer).toEqual([])
    })

    test('was eine Antwort braucht, steht in einer eigenen Gruppe oben und nur dort', () => {
        const groups = groupProviderEvents(
            [
                {...event('fragt', '2027-01-10'), openDemands: 1},
                event('ruhig', '2027-01-11'),
                {...event('vorbei', '2026-12-01'), openDemands: 1},
            ],
            '2026-12-22',
        )
        expect(groups.needsAnswer.map(e => e.eventName)).toEqual(['fragt'])
        expect(groups.current.map(e => e.eventName)).toEqual(['ruhig'])
        expect(groups.past.map(e => e.eventName)).toEqual(['vorbei'])
    })

    test('offene Arbeit wird nur genannt, wenn es welche gibt', () => {
        expect(providerEventWork(event('a'))).toEqual([])
        expect(providerEventWork(event('a', undefined, 2))).toEqual([
            {key: 'material.parties.events.openRequests', values: {count: 2}},
        ])
        const asked = {...event('a', undefined, 1), openDemands: 2}
        expect(providerEventWork(asked)).toEqual([
            {key: 'material.parties.openDemands', values: {count: 2}},
            {key: 'material.parties.events.openRequests', values: {count: 1}},
        ])
        expect(providerEventNeedsAnswer(asked)).toBe(true)
        expect(providerEventNeedsAnswer(event('a', undefined, 5))).toBe(false)
    })

    test('eine wartende Einladung braucht eine Antwort und steht als Erstes im Satz', () => {
        const invited = {...event('neu', '2027-03-01'), invitationStatus: 'INVITED' as const}
        expect(providerEventNeedsAnswer(invited)).toBe(true)
        expect(providerEventWork({...invited, openDemands: 1}).map(s => s.key)).toEqual([
            'material.parties.events.invited',
            'material.parties.openDemands',
        ])
        expect(
            groupProviderEvents([invited, event('ruhig', '2027-03-02')], '2026-12-22').needsAnswer,
        ).toEqual([invited])
    })
})

describe('actsAtEventAs', () => {
    const none = {
        managesEvent: false,
        updatesMaterialGlobal: false,
        updatesMaterialOwn: false,
        ownProviderId: undefined,
    }
    test('das Konto des Anbieters handelt als Anbieter, auch wenn es die Veranstaltung einrichtet', () => {
        const own = {...none, updatesMaterialOwn: true, ownProviderId: 'p1'}
        expect(actsAtEventAs(own, 'p1')).toBe('PROVIDER')
        expect(actsAtEventAs({...own, managesEvent: true}, 'p1')).toBe('PROVIDER')
        // Bei einem fremden Anbieter handelt es nur, wenn es die Veranstaltung einrichtet.
        expect(actsAtEventAs(own, 'p2')).toBeUndefined()
        expect(actsAtEventAs({...own, managesEvent: true}, 'p2')).toBe('ORGANIZER')
    })
    test('wer die Veranstaltung einrichtet, handelt als Ausrichter – auch der Betreiber', () => {
        expect(actsAtEventAs({...none, managesEvent: true}, 'p1')).toBe('ORGANIZER')
        expect(
            actsAtEventAs({...none, managesEvent: true, updatesMaterialGlobal: true}, 'p1'),
        ).toBe('ORGANIZER')
        expect(actsAtEventAs({...none, updatesMaterialGlobal: true}, 'p1')).toBe('PROVIDER')
    })
    test('ohne Recht oder ohne Anbieter handelt niemand', () => {
        expect(actsAtEventAs(none, 'p1')).toBeUndefined()
        expect(actsAtEventAs({...none, managesEvent: true}, undefined)).toBeUndefined()
        expect(actedByOrganizer('ORGANIZER')).toBe(true)
        expect(actedByOrganizer('PROVIDER')).toBe(false)
        expect(actedByOrganizer(undefined)).toBe(false)
    })
})

describe('Übernahme eines vertretenen Anbieters', () => {
    const now = new Date('2026-12-24T12:00:00')
    const day = (iso: string) => iso.slice(0, 10)

    test('nennt Adresse und Frist, solange ein Link gilt', () => {
        const provider = {
            managedByOrganizer: true,
            claimEmail: 'kontakt@test.de',
            claimExpiresAt: '2027-01-07T12:00:00',
        }
        expect(claimIsOpen(provider, now)).toBe(true)
        expect(claimSentence(provider, now, day)).toEqual({
            key: 'material.parties.claim.sent',
            values: {email: 'kontakt@test.de', date: '2027-01-07'},
        })
    })

    test('ohne oder mit abgelaufenem Link gilt keiner', () => {
        const none = {key: 'material.parties.claim.noLink'}
        expect(claimSentence({managedByOrganizer: true}, now, day)).toEqual(none)
        expect(
            claimSentence(
                {managedByOrganizer: true, claimExpiresAt: '2026-12-24T11:00:00'},
                now,
                day,
            ),
        ).toEqual(none)
    })

    test('wer übernommen ist, braucht keinen Link', () => {
        expect(claimSentence({managedByOrganizer: false}, now, day)).toBeNull()
    })

    test('der Zustand sagt, dass noch kein Konto verbunden ist', () => {
        expect(
            invitationSentence(
                {status: 'ACCEPTED', invitedAt: '2026-12-24', managedByOrganizer: true},
                day,
            ),
        ).toEqual({key: 'material.parties.claim.managed'})
    })
})
