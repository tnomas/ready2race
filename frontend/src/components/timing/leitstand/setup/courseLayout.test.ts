import {describe, expect, it} from 'vitest'
import {TimingStationDto} from '@api/types.gen.ts'
import {courseLayout, laneTypeAt, planInsert, planSwap} from './courseLayout.ts'

const station = (
    id: string,
    type: TimingStationDto['type'],
    sorting: number,
    extra: Partial<TimingStationDto> = {},
): TimingStationDto =>
    ({
        id,
        event: 'e1',
        name: id,
        type,
        sorting,
        captureMode: 'ONETOUCH',
        ...extra,
    }) as TimingStationDto

const start = station('start', 'START', 1)
const split = station('split', 'SPLIT', 2)
const finish = station('finish', 'FINISH', 3)
const display = station('screen', 'ANZEIGE', 0, {linkedStation: 'start'})

describe('courseLayout', () => {
    it('legt Start, Zwischenzeit und Ziel gleichmäßig nach Reihenfolge, Anzeigen daneben', () => {
        const layout = courseLayout([finish, display, split, start])
        expect(layout.lane.map(m => [m.station.id, m.position])).toEqual([
            ['start', 0],
            ['split', 0.5],
            ['finish', 1],
        ])
        expect(layout.displays).toEqual([{station: display, mirrors: 'start'}])
    })

    it('legt die Bojen mit Metern des Wettkampfs auf echte Abstände', () => {
        const meters = new Map([
            ['start', 0],
            ['split', 250],
            ['finish', 1000],
        ])
        const layout = courseLayout([start, split, finish], meters)
        expect(layout.lane.map(m => m.position)).toEqual([0, 0.25, 1])
        expect(layout.lane[1].meters).toBe(250)
    })

    it('markiert Posten ohne Meter dieses Wettkampfs', () => {
        const layout = courseLayout(
            [start, split, finish],
            new Map([
                ['start', 0],
                ['finish', 500],
            ]),
        )
        expect(layout.lane.find(m => m.station.id === 'split')?.onCourse).toBe(false)
    })
})

describe('Einsetzen und Tauschen', () => {
    it('Art an der Einfügestelle', () => {
        expect(laneTypeAt(0, 0)).toBe('START')
        expect(laneTypeAt(0, 2)).toBe('START')
        expect(laneTypeAt(1, 2)).toBe('SPLIT')
        expect(laneTypeAt(2, 2)).toBe('FINISH')
    })

    it('nimmt die Mitte, wenn eine Lücke frei ist', () => {
        const lane = [station('a', 'START', 10), station('b', 'FINISH', 20)]
        expect(planInsert(lane, 1)).toEqual({sorting: 15, renumber: []})
        expect(planInsert(lane, 0).sorting).toBe(0)
        expect(planInsert(lane, 2).sorting).toBe(30)
        expect(planInsert([], 0).sorting).toBe(10)
    })

    it('nummeriert in Zehnern neu, wenn keine Zahl frei ist', () => {
        const lane = [station('a', 'START', 1), station('b', 'SPLIT', 2), station('c', 'FINISH', 3)]
        const plan = planInsert(lane, 1)
        expect(plan.sorting).toBe(20)
        expect(plan.renumber.map(r => [r.station.id, r.sorting])).toEqual([
            ['a', 10],
            ['b', 30],
            ['c', 40],
        ])
    })

    it('tauscht zwei Posten', () => {
        expect(planSwap(start, split).map(r => [r.station.id, r.sorting])).toEqual([
            ['start', 2],
            ['split', 1],
        ])
        const same = station('x', 'SPLIT', 2)
        expect(planSwap(split, same).map(r => [r.station.id, r.sorting])).toEqual([['split', 3]])
    })
})
