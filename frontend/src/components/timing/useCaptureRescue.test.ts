// @vitest-environment jsdom
import {act, renderHook} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import {enqueue} from '@utils/timing/offlineQueue'
import {useCaptureRescue} from './useCaptureRescue'
vi.mock('@utils/timing/offlineQueue', () => ({enqueue: vi.fn()}))
const mark = {
    id: 'a',
    station: 's',
    eventId: 'e',
    attempts: 0,
    timestampMillis: 123456,
    competitionMatchTeam: 'boat',
}
it('grenzt die Sicherung auf Veranstaltung und Posten ein und behält Millisekunden und Boot', () => {
    const {result, unmount} = renderHook(() => useCaptureRescue('e', 's'))
    act(() => {
        result.current.remember(mark, false)
        result.current.remember({...mark, id: 'b', station: 'other'}, true)
        result.current.remember({...mark, id: 'c', eventId: 'other'}, true)
    })
    expect(result.current.items).toEqual([mark])
    expect(result.current.canRetry).toBe(false)
    act(() => result.current.confirmed('a'))
    expect(result.current.items).toEqual([])
    unmount()
})
it('sichert bei Doppelklick jeden gescheiterten Eintrag einmal und erhält offene und neu eingegangene Zeiten', async () => {
    const {result, unmount} = renderHook(() => useCaptureRescue('e', 's'))
    act(() => {
        result.current.remember(mark, true)
        result.current.remember({...mark, id: 'b'}, true)
        result.current.remember({...mark, id: 'c'}, false)
    })
    vi.mocked(enqueue).mockResolvedValueOnce(undefined).mockRejectedValueOnce(Error())
    await act(async () => {
        const saving = result.current.retry()
        result.current.remember({...mark, id: 'd'}, true)
        expect(await result.current.retry()).toBeUndefined()
        expect(await saving).toEqual({saved: 1, failed: 1})
    })
    expect(enqueue).toHaveBeenCalledTimes(2)
    expect(enqueue).toHaveBeenNthCalledWith(1, mark)
    expect(result.current.items.map(x => x.id)).toEqual(['b', 'c', 'd'])
    unmount()
})
it('warnt bis zur Bestätigung genau der betroffenen Zeit vor dem Neuladen', () => {
    const {result, unmount} = renderHook(() => useCaptureRescue('e', 's'))
    act(() => result.current.remember(mark, false))
    const leave = () => window.dispatchEvent(new Event('beforeunload', {cancelable: true}))
    expect(leave()).toBe(false)
    act(() => result.current.confirmed('other'))
    expect(leave()).toBe(false)
    act(() => result.current.confirmed('a'))
    expect(leave()).toBe(true)
    unmount()
})
