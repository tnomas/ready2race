import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {PollerState, createPoller} from './polling'

const INTERVAL = 15_000

/** Ein Versprechen, das der Test von Hand einlöst - so ist jeder Abruf einzeln steuerbar. */
const deferred = <T,>() => {
    let resolve!: (value: T) => void
    let reject!: (reason: unknown) => void
    const promise = new Promise<T>((res, rej) => {
        resolve = res
        reject = rej
    })
    return {promise, resolve, reject}
}

/** Sammelt die Zustände und den Abruf-Verlauf eines Takters. */
const harness = (timeoutMs?: number) => {
    const pending: {resolve: (value: string | null) => void; reject: (reason: unknown) => void; signal: AbortSignal}[] = []
    const states: PollerState<string>[] = []
    const poller = createPoller<string>({
        intervalMs: INTERVAL,
        timeoutMs,
        onState: state => states.push(state),
        load: signal => {
            const d = deferred<string | null>()
            pending.push({resolve: d.resolve, reject: d.reject, signal})
            return d.promise
        },
    })
    const last = () => states[states.length - 1]
    return {poller, pending, states, last}
}

/** Lässt die Microtask-Warteschlange leerlaufen, ohne die Uhr zu bewegen. */
const flush = async () => {
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
}

describe('createPoller', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })
    afterEach(() => {
        vi.useRealTimers()
    })

    it('behält nach Zeitüberschreitung den Stand und ignoriert verspätete Antworten', async () => {
        const {poller, pending, last} = harness(30000)
        poller.start()
        pending[0].resolve('vorher')
        await flush()
        const stamp = last().lastUpdated
        await vi.advanceTimersByTimeAsync(INTERVAL + 30000)
        expect(pending[1].signal.aborted).toBe(true)
        expect(last()).toMatchObject({failed: true, data: 'vorher', lastUpdated: stamp})
        await vi.advanceTimersByTimeAsync(INTERVAL)
        pending[2].resolve('aktuell')
        await flush()
        pending[1].resolve('verspätet')
        await flush()
        expect(last()).toMatchObject({failed: false, data: 'aktuell'})
        expect(vi.getTimerCount()).toBe(1)
        poller.stop()
    })

    it('räumt Fristen bei Ersetzung und Stop auf und pausiert nach einem Funkloch', async () => {
        const {poller, pending, last} = harness(30000)
        poller.start()
        poller.refreshNow()
        expect(vi.getTimerCount()).toBe(1)
        poller.suspend()
        await vi.advanceTimersByTimeAsync(60000)
        expect(last()).toMatchObject({initialLoad: false, failed: true})
        expect(pending).toHaveLength(2)
        poller.resume()
        expect(pending).toHaveLength(3)
        poller.stop()
        expect(vi.getTimerCount()).toBe(0)
    })

    it('lädt sofort beim Start und meldet die Daten', async () => {
        const {poller, pending, last} = harness()
        poller.start()
        expect(pending).toHaveLength(1)

        pending[0].resolve('erster Stand')
        await flush()

        expect(last().data).toBe('erster Stand')
        expect(last().initialLoad).toBe(false)
        expect(last().failed).toBe(false)
        expect(last().lastUpdated).not.toBeNull()
        poller.stop()
    })

    it('taktet nach dem Intervall weiter', async () => {
        const {poller, pending} = harness()
        poller.start()
        pending[0].resolve('a')
        await flush()

        await vi.advanceTimersByTimeAsync(INTERVAL)

        expect(pending).toHaveLength(2)
        poller.stop()
    })

    /** Der eigentliche Grund gegen setInterval: ein hängender Abruf darf keine Schlange bilden. */
    it('startet keinen zweiten Abruf, solange der erste läuft', async () => {
        const {poller, pending} = harness()
        poller.start()

        await vi.advanceTimersByTimeAsync(INTERVAL * 5)

        expect(pending).toHaveLength(1)
        poller.stop()
    })

    it('behält bei einem Fehler den letzten guten Stand', async () => {
        const {poller, pending, last} = harness()
        poller.start()
        pending[0].resolve('guter Stand')
        await flush()

        await vi.advanceTimersByTimeAsync(INTERVAL)
        pending[1].reject(new Error('kein Netz'))
        await flush()

        expect(last().data).toBe('guter Stand')
        expect(last().failed).toBe(true)
        poller.stop()
    })

    it('wertet eine Antwort ohne Nutzdaten als Fehlversuch', async () => {
        const {poller, pending, last} = harness()
        poller.start()
        pending[0].resolve(null)
        await flush()

        expect(last().data).toBeNull()
        expect(last().initialLoad).toBe(false)
        expect(last().failed).toBe(true)
        poller.stop()
    })

    it('taktet nach einem Fehler weiter und erholt sich', async () => {
        const {poller, pending, last} = harness()
        poller.start()
        pending[0].reject(new Error('kein Netz'))
        await flush()

        await vi.advanceTimersByTimeAsync(INTERVAL)
        expect(pending).toHaveLength(2)
        pending[1].resolve('wieder da')
        await flush()

        expect(last().data).toBe('wieder da')
        expect(last().failed).toBe(false)
        poller.stop()
    })

    it('bricht bei refreshNow den laufenden Abruf ab, ohne ihn als Fehler zu werten', async () => {
        const {poller, pending, last} = harness()
        poller.start()

        poller.refreshNow()
        expect(pending).toHaveLength(2)
        expect(pending[0].signal.aborted).toBe(true)

        // Der abgebrochene Abruf meldet sich verspätet mit einem AbortError.
        pending[0].reject(Object.assign(new Error('aborted'), {name: 'AbortError'}))
        await flush()
        expect(last().failed).toBe(false)

        pending[1].resolve('frisch')
        await flush()
        expect(last().data).toBe('frisch')
        poller.stop()
    })

    it('taktet im Hintergrund nicht und lädt beim Zurückkehren sofort', async () => {
        const {poller, pending} = harness()
        poller.start()
        pending[0].resolve('a')
        await flush()

        poller.suspend()
        await vi.advanceTimersByTimeAsync(INTERVAL * 3)
        expect(pending).toHaveLength(1)

        poller.resume()
        expect(pending).toHaveLength(2)
        poller.stop()
    })

    it('taktet nach stop nicht mehr', async () => {
        const {poller, pending} = harness()
        poller.start()
        pending[0].resolve('a')
        await flush()

        poller.stop()
        await vi.advanceTimersByTimeAsync(INTERVAL * 3)

        expect(pending).toHaveLength(1)
    })

    it('setIntervalMs streckt einen bereits gestellten Wecker, ohne sofort zu laden', async () => {
        const {poller, pending} = harness()
        poller.start()
        pending[0].resolve('a')
        await flush()

        // Der Wecker steht auf INTERVAL — die Streckung stellt ihn um, löst aber nichts aus.
        poller.setIntervalMs(INTERVAL * 8)
        expect(pending).toHaveLength(1)

        // Zum alten Takt passiert nichts mehr ...
        await vi.advanceTimersByTimeAsync(INTERVAL)
        expect(pending).toHaveLength(1)

        // ... erst der gestreckte Takt lädt wieder.
        await vi.advanceTimersByTimeAsync(INTERVAL * 7)
        expect(pending).toHaveLength(2)
        poller.stop()
    })

    it('setIntervalMs zurück auf den Grundtakt wirkt ab dem nächsten Wecker', async () => {
        const {poller, pending} = harness()
        poller.start()
        pending[0].resolve('a')
        await flush()

        poller.setIntervalMs(INTERVAL * 8)
        poller.setIntervalMs(INTERVAL)
        await vi.advanceTimersByTimeAsync(INTERVAL)
        expect(pending).toHaveLength(2)
        poller.stop()
    })

    it('setIntervalMs während eines laufenden Abrufs stellt keinen konkurrierenden Wecker', async () => {
        const {poller, pending} = harness()
        poller.start()
        // Der erste Abruf hängt noch — kein Timer gestellt.
        poller.setIntervalMs(INTERVAL * 8)
        pending[0].resolve('a')
        await flush()

        // Der Abschluss des Abrufs stellt den Wecker, bereits im gestreckten Takt.
        await vi.advanceTimersByTimeAsync(INTERVAL * 7)
        expect(pending).toHaveLength(1)
        await vi.advanceTimersByTimeAsync(INTERVAL)
        expect(pending).toHaveLength(2)
        poller.stop()
    })
})
