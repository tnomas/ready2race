import {describe, expect, it} from 'vitest'
import {TimingStationDto, TimingStationRequest} from '@api/types.gen.ts'
import {STATION_GONE, StationApi, stationRequest, writeStation} from './stationWrite.ts'

const split: TimingStationDto = {
    id: 'p1',
    event: 'e1',
    name: 'Zwischenzeit 1',
    type: 'SPLIT',
    sorting: 15,
    linkedStation: null,
    captureMode: 'ONETOUCH',
} as TimingStationDto

const fakeServer = (initial: TimingStationDto[]) => {
    let current = initial.map(s => ({...s}))
    const writes: TimingStationRequest[] = []
    const api: StationApi = {
        read: async () => ({data: current.map(s => ({...s}))}),
        write: async (_e, id, body) => {
            await new Promise(r => setTimeout(r, 5))
            writes.push(body)
            current = current.map(s => (s.id === id ? {...s, ...body} : s))
            return {}
        },
    }
    return {api, writes, current: () => current}
}

describe('writeStation', () => {
    it('Name und gleich danach Betriebsart: beide bleiben', async () => {
        const server = fakeServer([split])
        await Promise.all([
            writeStation('e1', 'p1', {name: '1000 m'}, server.api),
            writeStation('e1', 'p1', {captureMode: 'ARMED'}, server.api),
        ])
        expect(server.current()[0]).toMatchObject({name: '1000 m', captureMode: 'ARMED'})
    })

    it('meldet einen inzwischen gelöschten Posten, statt zu schreiben', async () => {
        const server = fakeServer([split])
        const result = await writeStation('e1', 'weg', {name: 'x'}, server.api)
        expect(result).toEqual({ok: false, error: STATION_GONE})
        expect(server.writes).toHaveLength(0)
    })
})

describe('stationRequest', () => {
    it('verwirft die Verknüpfung außer bei einer Anzeige', () => {
        expect(stationRequest({...split, linkedStation: 's'}, {}).linkedStation).toBeNull()
        expect(
            stationRequest({...split, type: 'ANZEIGE', linkedStation: 's'}, {}).linkedStation,
        ).toBe('s')
    })
})
