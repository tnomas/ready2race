import {createTheme, getContrastRatio} from '@mui/material/styles'
import {expect, it, vi, afterEach} from 'vitest'
import {adminTheme} from './adminTheme'
import {initialMode} from './displayMode'
afterEach(() => {
    vi.unstubAllGlobals()
})
it('behält ohne gespeicherte Wahl das helle Erscheinungsbild', () => {
    vi.stubGlobal('localStorage', {getItem: () => 'unknown'})
    expect(initialMode()).toBe('light')
    vi.stubGlobal('localStorage', {
        getItem: () => {
            throw Error()
        },
    })
    expect(initialMode()).toBe('light')
})
it('liest die Gerätewahl', () => {
    vi.stubGlobal('localStorage', {getItem: () => 'system'})
    expect(initialMode()).toBe('system')
})
it.each(['#000011', '#66ad98', '#ffffff'])('hält die Akzentfarbe %s im Dunkeln lesbar', main => {
    const base = createTheme({palette: {primary: {main}}})
    const p = adminTheme(base, true).palette
    expect(p.mode).toBe('dark')
    expect(getContrastRatio(p.primaryText!, p.background.paper)).toBeGreaterThanOrEqual(4.5)
    expect(getContrastRatio(p.primary.main, p.primary.contrastText)).toBeGreaterThanOrEqual(4.5)
    expect(getContrastRatio(p.primary.dark, p.primary.contrastText)).toBeGreaterThanOrEqual(4.5)
    expect(adminTheme(base, true).components?.MuiPaper?.styleOverrides?.elevation).toMatchObject({
        backgroundImage: 'none',
    })
    for (const color of Object.values(p.statusText!))
        expect(getContrastRatio(color, p.background.paper)).toBeGreaterThanOrEqual(4.5)
    expect(base.palette.mode).toBe('light')
    expect(adminTheme(base).palette.primary.main).toBe(main)
})
