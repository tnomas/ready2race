// @vitest-environment jsdom
import {act, renderHook} from '@testing-library/react'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {usePolledEndpoint} from './usePolledEndpoint.ts'
import {APP_INACTIVE_RETRY_MS, REJECTED_RETRY_MS} from './polledRejection.ts'

vi.mock('@utils/eventChange/useEventChangeSocket.ts', () => ({
    useEventChangeSocket: () => ({connected: false}),
}))

type Dto = {id: string}
type Loaded = {data?: Dto; error?: unknown; response: Response}

const deferred = () => {
    let resolve: (value: Loaded) => void = () => {}
    const promise = new Promise<Loaded>(r => {
        resolve = r
    })
    return {promise, resolve}
}

const loaded = (id: string): Loaded => ({data: {id}, response: new Response(null, {status: 200})})
const status = (code: number): Loaded => ({response: new Response(null, {status: code})})

describe('usePolledEndpoint', () => {
    beforeEach(() => {
        vi.useFakeTimers()
    })
    afterEach(() => {
        vi.useRealTimers()
    })

    it('ein Zielwechsel räumt Daten und Meldungen des vorigen Ziels sofort ab', async () => {
        const nextLoad = deferred()
        const load = vi
            .fn<(target: string) => Promise<Loaded>>()
            .mockResolvedValueOnce(status(404))
            .mockReturnValueOnce(nextLoad.promise)
        const {result, rerender} = renderHook(
            ({target}: {target: string}) =>
                usePolledEndpoint<Dto>(
                    () => load(target),
                    () => 15,
                    [target],
                ),
            {initialProps: {target: 'a'}},
        )
        await act(async () => {
            await Promise.resolve()
        })
        expect(result.current.notFound).toBe(true)
        expect(result.current.initialLoad).toBe(false)

        rerender({target: 'b'})
        expect(result.current.notFound).toBe(false)
        expect(result.current.initialLoad).toBe(true)
        expect(result.current.data).toBeNull()

        await act(async () => {
            nextLoad.resolve(loaded('b'))
            await nextLoad.promise
        })
        expect(result.current.data).toEqual({id: 'b'})
    })

    it('ein Zielwechsel zeigt nicht die Daten des vorigen Ziels', async () => {
        const nextLoad = deferred()
        const load = vi
            .fn<(target: string) => Promise<Loaded>>()
            .mockResolvedValueOnce(loaded('a'))
            .mockReturnValueOnce(nextLoad.promise)
        const {result, rerender} = renderHook(
            ({target}: {target: string}) =>
                usePolledEndpoint<Dto>(
                    () => load(target),
                    () => 15,
                    [target],
                ),
            {initialProps: {target: 'a'}},
        )
        await act(async () => {
            await Promise.resolve()
        })
        expect(result.current.data).toEqual({id: 'a'})
        expect(result.current.lastUpdated).not.toBeNull()

        rerender({target: 'b'})
        expect(result.current.data).toBeNull()
        expect(result.current.lastUpdated).toBeNull()
        expect(result.current.loadFailed).toBe(false)
    })

    it('eine verspätete Antwort des vorigen Ziels überschreibt das neue nicht', async () => {
        const oldLoad = deferred()
        const newLoad = deferred()
        const load = vi
            .fn<(target: string) => Promise<Loaded>>()
            .mockReturnValueOnce(oldLoad.promise)
            .mockReturnValueOnce(newLoad.promise)
        const {result, rerender} = renderHook(
            ({target}: {target: string}) =>
                usePolledEndpoint<Dto>(
                    () => load(target),
                    () => 15,
                    [target],
                ),
            {initialProps: {target: 'a'}},
        )
        rerender({target: 'b'})

        await act(async () => {
            newLoad.resolve(loaded('b'))
            await newLoad.promise
        })
        // Die alte Antwort ignoriert den Abbruch und kommt trotzdem noch an.
        await act(async () => {
            oldLoad.resolve(loaded('a'))
            await oldLoad.promise
        })
        expect(result.current.data).toEqual({id: 'b'})
    })

    const appOff: Loaded = {
        error: {errorCode: 'EVENT_APP_INACTIVE'},
        response: new Response(null, {status: 403}),
    }

    const flush = async () => {
        await act(async () => {
            await Promise.resolve()
            await Promise.resolve()
        })
    }

    it('abgeschaltete App: der Abruf probiert langsam weiter und kommt von selbst zurück', async () => {
        const load = vi
            .fn<() => Promise<Loaded>>()
            .mockResolvedValueOnce(loaded('a'))
            .mockResolvedValueOnce(appOff)
            .mockResolvedValueOnce(appOff)
            .mockResolvedValue(loaded('b'))
        const {result} = renderHook(() =>
            usePolledEndpoint<Dto>(
                () => load(),
                () => 15,
                [],
            ),
        )
        await flush()
        expect(result.current.data).toEqual({id: 'a'})

        await act(async () => {
            await vi.advanceTimersByTimeAsync(15_000)
        })
        expect(load).toHaveBeenCalledTimes(2)
        expect(result.current.unauthorized).toBe(true)
        expect(result.current.appInactive).toBe(true)

        // Der Arbeitstakt (15 s) gilt nicht mehr: bis zum Wiederholtakt bleibt es still.
        await act(async () => {
            await vi.advanceTimersByTimeAsync(APP_INACTIVE_RETRY_MS - 1)
        })
        expect(load).toHaveBeenCalledTimes(2)
        await act(async () => {
            await vi.advanceTimersByTimeAsync(1)
        })
        expect(load).toHaveBeenCalledTimes(3)
        expect(result.current.unauthorized).toBe(true)

        await act(async () => {
            await vi.advanceTimersByTimeAsync(APP_INACTIVE_RETRY_MS)
        })
        expect(load).toHaveBeenCalledTimes(4)
        expect(result.current.unauthorized).toBe(false)
        expect(result.current.appInactive).toBe(false)
        expect(result.current.data).toEqual({id: 'b'})

        // Danach wieder im Arbeitstakt.
        await act(async () => {
            await vi.advanceTimersByTimeAsync(15_000)
        })
        expect(load).toHaveBeenCalledTimes(5)
    })

    it('ungültiges Token: nur der sehr langsame Wiederholversuch, kein Hämmern', async () => {
        const load = vi.fn<() => Promise<Loaded>>().mockResolvedValue(status(401))
        const {result} = renderHook(() =>
            usePolledEndpoint<Dto>(
                () => load(),
                () => 15,
                [],
            ),
        )
        await flush()
        expect(result.current.unauthorized).toBe(true)
        expect(result.current.appInactive).toBe(false)

        await act(async () => {
            await vi.advanceTimersByTimeAsync(REJECTED_RETRY_MS - 1)
        })
        expect(load).toHaveBeenCalledTimes(1)
        await act(async () => {
            await vi.advanceTimersByTimeAsync(1)
        })
        expect(load).toHaveBeenCalledTimes(2)
    })

    it('404 hält den Takt weiter ganz an', async () => {
        const load = vi.fn<() => Promise<Loaded>>().mockResolvedValue(status(404))
        const {result} = renderHook(() =>
            usePolledEndpoint<Dto>(
                () => load(),
                () => 15,
                [],
            ),
        )
        await flush()
        expect(result.current.notFound).toBe(true)
        await act(async () => {
            await vi.advanceTimersByTimeAsync(REJECTED_RETRY_MS * 3)
        })
        expect(load).toHaveBeenCalledTimes(1)
    })

    it('behält bei hängendem Abruf den letzten Stand und ignoriert die verspätete Antwort', async () => {
        const slow = deferred()
        const load = vi
            .fn<(signal: AbortSignal) => Promise<Loaded>>()
            .mockResolvedValueOnce(loaded('alt'))
            .mockReturnValueOnce(slow.promise)
            .mockResolvedValue(loaded('neu'))
        const {result, unmount} = renderHook(() => usePolledEndpoint<Dto>(load, () => 5, []))
        try {
            await act(async () => {
                await vi.advanceTimersByTimeAsync(35_000)
            })
            expect(load.mock.calls[1][0].aborted).toBe(true)
            expect(result.current.data?.id).toBe('alt')
            expect(result.current.loadFailed).toBe(true)
            await act(async () => {
                await vi.advanceTimersByTimeAsync(5000)
            })
            expect(result.current.data?.id).toBe('neu')
            expect(result.current.loadFailed).toBe(false)
            await act(async () => {
                slow.resolve(status(404))
                await slow.promise
            })
            expect(result.current.notFound).toBe(false)
            expect(result.current.data?.id).toBe('neu')
        } finally {
            unmount()
        }
    })

    it('holt nach einem Funkloch einmal sofort nach und räumt den Listener auf', async () => {
        const next = deferred()
        const load = vi
            .fn()
            .mockResolvedValueOnce(loaded('alt'))
            .mockRejectedValueOnce(new Error('offline'))
            .mockReturnValue(next.promise)
        const {result, unmount} = renderHook(() => usePolledEndpoint<Dto>(load, () => 15, []))
        await act(async () => {
            await vi.advanceTimersByTimeAsync(15000)
        })
        expect(result.current.loadFailed).toBe(true)
        expect(result.current.data).toEqual({id: 'alt'})
        const online = () => window.dispatchEvent(new Event('online'))
        await act(async () => {
            online()
            online()
            next.resolve(loaded('neu'))
            await next.promise
        })
        expect(load).toHaveBeenCalledTimes(3)
        expect(result.current.data).toEqual({id: 'neu'})
        expect(result.current.loadFailed).toBe(false)
        unmount()
        online()
        expect(load).toHaveBeenCalledTimes(3)
    })

    it.each([401, 403, 404])('wartet nach %i auch bei Netzrückkehr', async code => {
        const load = vi.fn().mockResolvedValue(status(code))
        const {unmount} = renderHook(() => usePolledEndpoint<Dto>(load, () => 15, []))
        await act(async () => {
            await Promise.resolve()
        })
        window.dispatchEvent(new Event('online'))
        expect(load).toHaveBeenCalledTimes(1)
        unmount()
    })
})
