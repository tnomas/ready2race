import {it, expect, vi} from 'vitest'
import {verifiedShift} from './verifiedShift'
const entries = [{slotId: 'a', oldStartTime: '10:00', newStartTime: '10:20'}]
const preview = {data: {entries, applied: false}}
it('holt vor dem einmaligen Schreiben eine neue Vorschau ein', async () => {
    const request = vi.fn(async (dryRun: boolean) => ({data: {entries, applied: !dryRun}}))
    expect((await verifiedShift(entries, request)).kind).toBe('applied')
    expect(request.mock.calls).toEqual([[true], [false]])
})
it('verwirft eine veränderte Vorschau, auch bei gleicher Anzahl', async () => {
    const request = vi.fn(async () => preview)
    expect((await verifiedShift([{...entries[0], oldStartTime: '10:04'}], request)).kind).toBe(
        'stale',
    )
    expect(request).toHaveBeenCalledTimes(1)
})
it('schreibt bei fehlender Verbindung vor dem Anwenden nichts', async () => {
    const request = vi.fn(async () => {
        throw new TypeError()
    })
    expect((await verifiedShift(entries, request)).kind).toBe('offline')
    expect(request).toHaveBeenCalledTimes(1)
})
it('wiederholt keine unbestätigte Änderung', async () => {
    const request = vi.fn(async (dryRun: boolean) => {
        if (dryRun) return preview
        throw new TypeError()
    })
    expect((await verifiedShift(entries, request)).kind).toBe('uncertain')
    expect(request.mock.calls).toEqual([[true], [false]])
})
it('unterscheidet fachliche Ablehnung und fehlende Bestätigung', async () => {
    const error = {message: '', status: {value: 422, description: ''}}
    expect((await verifiedShift(entries, async dry => (dry ? preview : {error}))).kind).toBe(
        'rejected',
    )
    expect((await verifiedShift(entries, async () => preview)).kind).toBe('uncertain')
})
