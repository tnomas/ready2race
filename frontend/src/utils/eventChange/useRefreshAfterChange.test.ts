// @vitest-environment jsdom
import {renderHook} from '@testing-library/react'
import {it, expect, vi} from 'vitest'
import {useRefreshAfterChange} from './useRefreshAfterChange'

it('holt mehrere Änderungen nach einer langsamen Antwort nur einmal nach', () => {
    const reload = vi.fn()
    const {rerender} = renderHook(
        ({version, pending}) => useRefreshAfterChange(version, true, pending, reload),
        {initialProps: {version: 0, pending: false}},
    )
    rerender({version: 1, pending: true})
    rerender({version: 2, pending: true})
    expect(reload).not.toHaveBeenCalled()
    rerender({version: 2, pending: false})
    rerender({version: 2, pending: false})
    expect(reload).toHaveBeenCalledTimes(1)
    rerender({version: 3, pending: false})
    expect(reload).toHaveBeenCalledTimes(2)
})
it('verwirft Hinweise bei verborgenem Bereich und lädt bei neuer Änderung', () => {
    const reload = vi.fn()
    const {rerender} = renderHook(
        ({version, enabled}) => useRefreshAfterChange(version, enabled, false, reload),
        {initialProps: {version: 0, enabled: true}},
    )
    rerender({version: 1, enabled: false})
    rerender({version: 1, enabled: true})
    expect(reload).not.toHaveBeenCalled()
    rerender({version: 2, enabled: true})
    expect(reload).toHaveBeenCalledOnce()
})
