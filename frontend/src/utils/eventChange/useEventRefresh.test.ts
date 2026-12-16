// @vitest-environment jsdom
import {act, renderHook} from '@testing-library/react'
import {it, expect, vi, afterEach} from 'vitest'
import {useEventRefresh} from './useEventRefresh'
const socket = vi.hoisted(() => ({connected: false, change: () => {}}))
vi.mock('./useEventChangeSocket', () => ({
    useEventChangeSocket: (_: unknown, change: () => void) => {
        socket.change = change
        return socket
    },
}))
afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    socket.connected = false
})
it('wartet auch bei Kanalwechsel und Netzrückkehr auf die laufende Antwort', () => {
    vi.useFakeTimers()
    const reload = vi.fn()
    const {rerender, unmount} = renderHook(
        (pending: boolean) => useEventRefresh('event', 1000, pending, reload),
        {initialProps: true},
    )
    socket.connected = true
    act(() => {
        socket.change()
        window.dispatchEvent(new Event('online'))
        vi.advanceTimersByTime(60000)
    })
    expect(reload).not.toHaveBeenCalled()
    rerender(false)
    expect(reload).toHaveBeenCalledOnce()
    rerender(true)
    socket.connected = false
    rerender(false)
    act(() => {
        vi.advanceTimersByTime(999)
    })
    expect(reload).toHaveBeenCalledOnce()
    act(() => {
        vi.advanceTimersByTime(1)
    })
    expect(reload).toHaveBeenCalledTimes(2)
    unmount()
})
it('respektiert Dialogpause und Hintergrund und entfernt den Listener beim Verlassen', () => {
    const reload = vi.fn()
    const {rerender, unmount} = renderHook(
        (paused: boolean) => useEventRefresh('event', paused ? undefined : 1000, false, reload),
        {initialProps: true},
    )
    const online = () => {
        window.dispatchEvent(new Event('online'))
    }
    act(online)
    rerender(false)
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
        online()
    })
    expect(reload).not.toHaveBeenCalled()
    hidden.mockReturnValue(false)
    act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
    })
    expect(reload).toHaveBeenCalledOnce()
    unmount()
    act(online)
    expect(reload).toHaveBeenCalledOnce()
})
