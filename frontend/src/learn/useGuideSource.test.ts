// @vitest-environment jsdom
import {act, renderHook, waitFor} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import type {RequestResult} from '@hey-api/client-fetch'
import {useGuideSource} from './useGuideSource'

function reply(status: number, value = 'Plan'): RequestResult<string, string, false> {
    const meta = {request: new Request('http://test/'), response: new Response(null, {status})}
    return Promise.resolve(
        status === 200
            ? {...meta, data: value, error: undefined}
            : {...meta, error: 'Fehler', data: undefined},
    )
}
it('bewahrt den letzten bestätigten Stand bei Netzfehler und 503 bis zum erfolgreichen Neuabruf', async () => {
    const fetch = vi
        .fn()
        .mockImplementationOnce(() => reply(200))
        .mockRejectedValueOnce(Error())
        .mockImplementationOnce(() => reply(503))
        .mockImplementationOnce(() => reply(200, 'Neu'))
    const {result, unmount} = renderHook(() => useGuideSource('a', true, fetch))
    await waitFor(() => expect(result.current.data).toBe('Plan'))
    const asOf = result.current.asOf
    for (let i = 0; i < 2; i++) {
        await act(async () => result.current.reload())
        expect(result.current).toMatchObject({stale: true, data: 'Plan', asOf, error: false})
    }
    await act(async () => result.current.reload())
    expect(result.current).toMatchObject({data: 'Neu', stale: false, error: false})
    unmount()
})
it.each([401, 403, 404])(
    'entfernt Daten bei HTTP %i und zeigt sie nach einem Folgefehler nicht wieder',
    async status => {
        const fetch = vi
            .fn()
            .mockImplementationOnce(() => reply(200))
            .mockImplementationOnce(() => reply(status))
            .mockRejectedValueOnce(Error())
        const {result, unmount} = renderHook(() => useGuideSource('a', true, fetch))
        await waitFor(() => expect(result.current.data).toBe('Plan'))
        for (let i = 0; i < 2; i++) {
            await act(async () => result.current.reload())
            expect(result.current).toMatchObject({stale: false, data: null, error: true})
        }
        unmount()
    },
)
it('verwendet nach Ausblenden oder Veranstaltungswechsel keine alte Antwort', async () => {
    const fetch = vi
        .fn()
        .mockImplementationOnce(() => reply(200))
        .mockRejectedValue(Error())
    const {result, rerender, unmount} = renderHook(
        ({id, enabled}) => useGuideSource(id, enabled, fetch),
        {initialProps: {id: 'a', enabled: true}},
    )
    await waitFor(() => expect(result.current.data).toBe('Plan'))
    rerender({id: 'b', enabled: true})
    expect(result.current.data).toBeNull()
    rerender({id: 'a', enabled: false})
    rerender({id: 'a', enabled: true})
    await waitFor(() => expect(result.current.error).toBe(true))
    expect(result.current.data).toBeNull()
    unmount()
})
it('holt eine fehlgeschlagene Quelle nach Netzrückkehr bis zum Ausblenden nach', async () => {
    const fetch = vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockImplementation(() => reply(200))
    const {result, rerender, unmount} = renderHook(
        (enabled: boolean) => useGuideSource('a', enabled, fetch),
        {initialProps: true},
    )
    await waitFor(() => expect(result.current.error).toBe(true))
    await act(async () => {
        window.dispatchEvent(new Event('online'))
    })
    expect(result.current.data).toBe('Plan')
    rerender(false)
    await act(async () => {
        window.dispatchEvent(new Event('online'))
    })
    expect(fetch).toHaveBeenCalledTimes(2)
    unmount()
})

it('kennzeichnet den letzten Stand bei Zeitüberschreitung und aktualisiert nach Netzrückkehr', async () => {
    vi.useFakeTimers()
    const request = vi
        .fn()
        .mockImplementationOnce(() => reply(200))
        .mockImplementationOnce(() => new Promise(() => {}))
        .mockImplementationOnce(() => reply(200, 'Neuer Plan'))
    const {result, unmount} = renderHook(() => useGuideSource('a', true, request))
    try {
        await act(async () => {
            await Promise.resolve()
        })
        expect(result.current.data).toBe('Plan')
        const asOf = result.current.asOf
        await act(async () => result.current.reload())
        await act(async () => {
            await vi.advanceTimersByTimeAsync(30000)
        })
        expect(result.current).toMatchObject({pending: false, stale: true, data: 'Plan', asOf})
        await act(async () => {
            window.dispatchEvent(new Event('online'))
        })
        expect(result.current).toMatchObject({pending: false, stale: false, data: 'Neuer Plan'})
    } finally {
        unmount()
        vi.useRealTimers()
    }
})
