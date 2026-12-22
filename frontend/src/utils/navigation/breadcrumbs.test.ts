import {describe, expect, it} from 'vitest'
import {
    buildClubTrail,
    buildEventTrail,
    buildUserTrail,
    crumbLabel,
    finalizeTrail,
    PENDING_LABEL,
} from './breadcrumbs.ts'

const eventId = 'e1'

describe('crumbLabel', () => {
    it('zeigt den Namen getrimmt', () => {
        expect(crumbLabel('  DM Coastal  ')).toBe('DM Coastal')
    })

    it('setzt für fehlende oder leere Namen den Platzhalter', () => {
        expect(crumbLabel(undefined)).toBe(PENDING_LABEL)
        expect(crumbLabel(null)).toBe(PENDING_LABEL)
        expect(crumbLabel('   ')).toBe(PENDING_LABEL)
    })
})

describe('buildEventTrail', () => {
    it('baut Veranstaltung › Bereich › Wettkampf', () => {
        const trail = buildEventTrail({
            eventId,
            eventName: 'DM Coastal Rowing 2026',
            area: {
                label: 'Planung',
                link: {to: '/event/$eventId', params: {eventId}, search: {tab: 'competitions'}},
            },
            trail: [{label: '12 JM4x'}],
        })
        expect(trail.map(c => c.label)).toEqual(['DM Coastal Rowing 2026', 'Planung', '12 JM4x'])
        // Die Veranstaltung führt auf ihre Startseite
        expect(trail[0].link).toEqual({to: '/event/$eventId', params: {eventId}})
        expect(trail[2].link).toBeUndefined()
    })

    it('kommt ohne Bereich und Unterglieder aus', () => {
        const trail = buildEventTrail({eventId, eventName: 'X'})
        expect(trail.map(c => c.label)).toEqual(['X'])
    })

    it('zeigt den Platzhalter, solange der Veranstaltungsname lädt', () => {
        const trail = buildEventTrail({eventId, eventName: undefined})
        expect(trail[0].label).toBe(PENDING_LABEL)
    })
})

describe('buildClubTrail / buildUserTrail', () => {
    it('verlinkt Liste und Detailseite', () => {
        const clubs = buildClubTrail({clubsLabel: 'Vereine', clubId: 'c1', clubName: 'Kieler RV'})
        expect(clubs).toEqual([
            {label: 'Vereine', link: {to: '/club'}},
            {label: 'Kieler RV', link: {to: '/club/$clubId', params: {clubId: 'c1'}}},
        ])
        const users = buildUserTrail({usersLabel: 'Benutzer:innen', userId: 'u1', userName: 'Ilka'})
        expect(users[1].link).toEqual({to: '/user/$userId', params: {userId: 'u1'}})
    })

    it('lässt „Vereine“ weg, wenn die Liste nicht erreichbar ist', () => {
        const own = buildClubTrail({
            clubsLabel: 'Vereine',
            clubId: 'c1',
            clubName: 'Kieler RV',
            listVisible: false,
        })
        expect(own).toEqual([
            {label: 'Kieler RV', link: {to: '/club/$clubId', params: {clubId: 'c1'}}},
        ])
    })
})

describe('finalizeTrail', () => {
    it('markiert das letzte Glied als aktuelle Seite ohne Link', () => {
        const rendered = finalizeTrail(
            buildClubTrail({clubsLabel: 'Vereine', clubId: 'c1', clubName: 'Kieler RV'}),
        )
        expect(rendered[0]).toEqual({label: 'Vereine', link: {to: '/club'}, current: false})
        expect(rendered[1]).toEqual({label: 'Kieler RV', current: true})
    })

    it('lässt leere Glieder weg', () => {
        const rendered = finalizeTrail([
            {label: 'A', link: {to: '/event'}},
            {label: '  '},
            {label: 'B'},
        ])
        expect(rendered.map(c => c.label)).toEqual(['A', 'B'])
    })

    it('legt direkt aufeinanderfolgende Doppel zusammen und behält das genauere Glied', () => {
        const rendered = finalizeTrail([
            {label: 'Renntag', link: {to: '/event'}},
            {
                label: 'Renntag',
                link: {to: '/event/$eventId', params: {eventId}, search: {tab: 'schedule'}},
            },
            {label: 'Lauf'},
        ])
        expect(rendered).toHaveLength(2)
        expect(rendered[0].link?.search).toEqual({tab: 'schedule'})
    })

    it('legt zwei noch ladende Namen nicht zusammen', () => {
        const rendered = finalizeTrail([{label: PENDING_LABEL}, {label: PENDING_LABEL}])
        expect(rendered).toHaveLength(2)
    })

    it('liefert für einen leeren Pfad nichts', () => {
        expect(finalizeTrail([])).toEqual([])
    })
})
