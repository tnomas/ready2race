import {describe, expect, it} from 'vitest'
import type {ThemeConfigDto} from '@api/types.gen.ts'
import {
    effectiveTheme,
    initialThemeScope,
    isHelperAppPath,
    themeScopeKey,
    themeScopeOf,
} from './themeScopeLogic.ts'

const ID = '5eed0001-0000-0000-0000-000000000001'

const theme = (
    main: string,
    logo: string | null = null,
    font: string | null = null,
): ThemeConfigDto => ({
    primary: {main, light: '#ffffff'},
    textColor: {primary: '#000000', secondary: '#666666'},
    actionColors: {success: '#00ff00', warning: '#ffff00', error: '#ff0000', info: '#0000ff'},
    backgroundColor: '#ffffff',
    customFont: {enabled: font !== null, filename: font},
    customLogo: {enabled: logo !== null, filename: logo},
})

const urls = {
    apiBaseUrl: 'http://x/api',
    logosUrl: 'http://x/static/logos',
    fontsUrl: 'http://x/static/fonts',
}

describe('themeScopeOf', () => {
    it('Veranstaltung in Verwaltung, Ergebnissen, Sprecher und Boards', () => {
        for (const path of [
            `/event/${ID}`,
            `/event/${ID}/timing/leitstand`,
            `/results/event/${ID}`,
            `/speaker/event/${ID}`,
            `/board/${ID}/abc`,
        ]) {
            expect(themeScopeOf(path)).toEqual({kind: 'event', eventId: ID})
        }
    })

    it('Einstiegsseite des Ausrichters', () => {
        expect(themeScopeOf('/o/rc-kiel')).toEqual({kind: 'organizer', shortName: 'rc-kiel'})
        expect(themeScopeOf('/o/rc-kiel/')).toEqual({kind: 'organizer', shortName: 'rc-kiel'})
    })

    it('sonst kein Ausrichter: Startseite, Listen, Verwaltung, Helfer-App', () => {
        for (const path of [
            '/',
            '/event',
            '/event/registration',
            '/results',
            '/config',
            '/app/start',
            '/o/Gross',
        ]) {
            expect(themeScopeOf(path)).toBeNull()
        }
    })

    it('Schlüssel unterscheidet Kontexte, nicht Unterseiten', () => {
        expect(themeScopeKey(themeScopeOf(`/event/${ID}/setup`))).toBe(
            themeScopeKey(themeScopeOf(`/event/${ID}`)),
        )
        expect(themeScopeKey(null)).toBeNull()
    })
})

describe('Helfer-App', () => {
    it('Kontext aus der gemerkten Veranstaltung, nicht aus der Adresse', () => {
        expect(isHelperAppPath('/app/start')).toBe(true)
        expect(isHelperAppPath('/application')).toBe(false)
        expect(initialThemeScope('/app/scan', ID)).toEqual({kind: 'event', eventId: ID})
        expect(initialThemeScope('/app/scan', null)).toBeNull()
        expect(initialThemeScope(`/event/${ID}`, null)).toEqual({kind: 'event', eventId: ID})
    })
})

describe('effectiveTheme', () => {
    it('ohne Ausrichter: das der Installation mit Dateien aus static/', () => {
        const result = effectiveTheme(theme('#111111', 'l.png', 'f.woff2'), null, urls)
        expect(result.config.primary.main).toBe('#111111')
        expect(result.logoUrl).toBe('http://x/static/logos/l.png')
        expect(result.fontUrl).toBe('http://x/static/fonts/f.woff2')
    })

    it('Ausrichter ohne eigenes Theme erbt das der Installation', () => {
        const result = effectiveTheme(theme('#111111'), {organizerId: 'o1'}, urls)
        expect(result.config.primary.main).toBe('#111111')
        expect(result.logoUrl).toBeNull()
    })

    it('eigenes Theme des Ausrichters mit Logo vom Server', () => {
        const result = effectiveTheme(
            theme('#111111', 'l.png'),
            {organizerId: 'o1', theme: theme('#222222', 'eigen.png')},
            urls,
        )
        expect(result.config.primary.main).toBe('#222222')
        expect(result.logoUrl).toBe('http://x/api/organizer/o1/logo')
        expect(result.fontUrl).toBeNull()
    })
})
