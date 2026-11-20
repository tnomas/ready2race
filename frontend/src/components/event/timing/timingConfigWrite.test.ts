import {describe, expect, it} from 'vitest'
import {EventTimingConfigDto, EventTimingConfigRequest} from '@api/types.gen.ts'
import {DEFAULT_START_DISPLAY} from '@utils/timing/startDisplay.ts'
import {applyTimingConfigPatch, TimingConfigApi, writeTimingConfig} from './timingConfigWrite.ts'

const base: EventTimingConfigDto = {
    timingSystem: 'RACECLOCKER',
    startlistConfig: 'sl',
    resultImportConfig: 'ri',
    autoPull: true,
    intervalActiveSeconds: 5,
    intervalUpcomingSeconds: 60,
    watchBeforeMinutes: 15,
    watchAfterMinutes: 120,
    timingPrecision: 'ZEHNTEL',
    showManualCapture: false,
    startDisplay: null,
}

const fakeServer = (initial: EventTimingConfigDto) => {
    let current = {...initial}
    const writes: EventTimingConfigRequest[] = []
    const api: TimingConfigApi = {
        read: async () => ({data: {...current}}),
        write: async (_id, body) => {
            writes.push(body)
            current = {...current, ...body}
            return {}
        },
    }
    return {api, writes, current: () => current}
}

describe('applyTimingConfigPatch', () => {
    it('ändert nur die Felder des Patch', () => {
        const body = applyTimingConfigPatch(base, {timingPrecision: 'HUNDERTSTEL'})
        expect(body.timingPrecision).toBe('HUNDERTSTEL')
        expect(body.startlistConfig).toBe('sl')
        expect(body.autoPull).toBe(true)
        expect(body.watchAfterMinutes).toBe(120)
    })

    it('verwirft Dateiformate und Abruf, sobald das System sie nicht kennt', () => {
        const body = applyTimingConfigPatch(base, {timingSystem: 'INTERN'})
        expect(body.startlistConfig).toBeNull()
        expect(body.resultImportConfig).toBeNull()
        expect(body.autoPull).toBe(false)
        // Takte bleiben: ein Systemwechsel soll sie nicht verlieren.
        expect(body.intervalActiveSeconds).toBe(5)
    })

    it('behält die Dateiformate bei Webscorer, schaltet aber den Abruf ab', () => {
        const body = applyTimingConfigPatch(base, {timingSystem: 'WEBSCORER'})
        expect(body.startlistConfig).toBe('sl')
        expect(body.autoPull).toBe(false)
    })

    it('macht aus einem Startbildschirm wie die Vorgaben wieder null', () => {
        expect(
            applyTimingConfigPatch(base, {startDisplay: {...DEFAULT_START_DISPLAY}}).startDisplay,
        ).toBeNull()
        const own = {...DEFAULT_START_DISPLAY, showClubName: !DEFAULT_START_DISPLAY.showClubName}
        expect(applyTimingConfigPatch(base, {startDisplay: own}).startDisplay).toEqual(own)
    })

    it('„kein System" wird null', () => {
        expect(applyTimingConfigPatch(base, {timingSystem: null}).timingSystem).toBeNull()
    })
})

describe('writeTimingConfig', () => {
    it('liest vor jedem Schreiben frisch: eine fremde Änderung bleibt erhalten', async () => {
        const server = fakeServer(base)
        // Jemand anderes stellt am Startbildschirm etwas um …
        await writeTimingConfig(
            'e1',
            {startDisplay: {...DEFAULT_START_DISPLAY, listScale: 2}},
            server.api,
        )
        // … und hier wird nur die Genauigkeit geändert.
        const result = await writeTimingConfig('e1', {timingPrecision: 'SEKUNDE'}, server.api)
        expect(result.ok).toBe(true)
        expect(server.current().startDisplay?.listScale).toBe(2)
        expect(server.current().timingPrecision).toBe('SEKUNDE')
    })

    it('zwei schnelle Änderungen überholen sich nicht', async () => {
        const server = fakeServer(base)
        await Promise.all([
            writeTimingConfig('e1', {showManualCapture: true}, server.api),
            writeTimingConfig('e1', {timingPrecision: 'MILLISEKUNDE'}, server.api),
        ])
        expect(server.current().showManualCapture).toBe(true)
        expect(server.current().timingPrecision).toBe('MILLISEKUNDE')
    })

    it('meldet einen Lesefehler und schreibt nichts', async () => {
        const writes: EventTimingConfigRequest[] = []
        const result = await writeTimingConfig(
            'e1',
            {showManualCapture: true},
            {
                read: async () => ({error: 'boom'}),
                write: async (_id, body) => {
                    writes.push(body)
                    return {}
                },
            },
        )
        expect(result).toEqual({ok: false, stage: 'read', error: 'boom'})
        expect(writes).toHaveLength(0)
    })
})
