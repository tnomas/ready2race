import {describe, expect, it} from 'vitest'
import {groupByOrganizer} from './organizerGrouping.ts'

type Ev = {id: string; organizerId?: string}
const kiel = {id: 'k', name: 'Kieler RC', shortName: 'krc'}
const flensburg = {id: 'f', name: 'Flensburger RC', shortName: 'frc'}

describe('Veranstaltungen nach Ausrichter', () => {
    it('ein Ausrichter: keine Gruppen, alles wie bisher', () => {
        expect(
            groupByOrganizer<Ev>(
                [
                    {id: '1', organizerId: 'k'},
                    {id: '2', organizerId: 'k'},
                ],
                e => e.organizerId,
                [kiel],
            ),
        ).toBeNull()
        expect(groupByOrganizer<Ev>([], e => e.organizerId, [kiel, flensburg])).toBeNull()
    })

    it('mehrere: Gruppen nach Name, Reihenfolge innerhalb bleibt', () => {
        const groups = groupByOrganizer<Ev>(
            [
                {id: '1', organizerId: 'k'},
                {id: '2', organizerId: 'f'},
                {id: '3', organizerId: 'k'},
            ],
            e => e.organizerId,
            [kiel, flensburg],
        )
        expect(groups?.map(g => [g.organizer?.shortName, g.items.map(i => i.id)])).toEqual([
            ['frc', ['2']],
            ['krc', ['1', '3']],
        ])
    })

    it('unbekannte Ausrichter landen in „Weitere“ am Ende', () => {
        const groups = groupByOrganizer<Ev>(
            [
                {id: '1', organizerId: 'x'},
                {id: '2', organizerId: 'k'},
            ],
            e => e.organizerId,
            [kiel],
        )
        expect(groups?.map(g => [g.organizer?.id ?? null, g.items.map(i => i.id)])).toEqual([
            ['k', ['2']],
            [null, ['1']],
        ])
    })
})
