import {describe, expect, test, vi} from 'vitest'
import {
    closeDecision,
    handleWorkplaceClick,
    openWorkplace,
    sameWorkplacePlace,
    workplaceWindowName,
    WorkplaceWindowHost,
} from './workplaceWindow.ts'

const ORIGIN = 'http://leitung.localhost:5179'
const LEITSTAND = `${ORIGIN}/event/e1/timing/leitstand`

/** Ein Browser mit höchstens einem benannten Fenster; zählt, wie oft die Adresse gesetzt wird. */
const fakeHost = (existing: {name: string; href: string} | null) => {
    const windows = new Map<string, {href: string; sets: number; focused: number}>()
    if (existing) windows.set(existing.name, {href: existing.href, sets: 0, focused: 0})
    const host: WorkplaceWindowHost = {
        open: (_url, name) => {
            let w = windows.get(name)
            if (!w) {
                w = {href: 'about:blank', sets: 0, focused: 0}
                windows.set(name, w)
            }
            const state = w
            return {
                location: {
                    get href() {
                        return state.href
                    },
                    set href(value: string) {
                        state.href = value
                        state.sets += 1
                    },
                },
                focus: () => {
                    state.focused += 1
                },
            }
        },
    }
    return {host, windows}
}

describe('workplaceWindowName', () => {
    test('stabil je Arbeitsplatz und Veranstaltung', () => {
        expect(workplaceWindowName('leitstand', 'e1')).toBe(workplaceWindowName('leitstand', 'e1'))
        expect(workplaceWindowName('leitstand', 'e1')).not.toBe(
            workplaceWindowName('director', 'e1'),
        )
        expect(workplaceWindowName('leitstand', 'e1')).not.toBe(
            workplaceWindowName('leitstand', 'e2'),
        )
        // Ein Fenstername darf nicht mit „_“ beginnen (reservierte Ziele wie `_blank`).
        expect(workplaceWindowName('speaker', 'e1').startsWith('_')).toBe(false)
    })
})

describe('sameWorkplacePlace', () => {
    test('gleicher Pfad und gleicher Zustand: kein neuer Ort', () => {
        expect(sameWorkplacePlace(LEITSTAND, LEITSTAND)).toBe(true)
        // Innerhalb des Betriebs oder des Einrichtens bewegt man sich frei.
        expect(sameWorkplacePlace(`${LEITSTAND}?setup=flows`, `${LEITSTAND}?setup=course`)).toBe(
            true,
        )
        expect(sameWorkplacePlace(`${LEITSTAND}#x`, LEITSTAND)).toBe(true)
        expect(sameWorkplacePlace(`${LEITSTAND}/`, LEITSTAND)).toBe(true)
    })

    test('Einrichten statt Betrieb, anderer Pfad, leeres Fenster: woanders', () => {
        expect(sameWorkplacePlace(LEITSTAND, `${LEITSTAND}?setup=course`)).toBe(false)
        expect(sameWorkplacePlace(`${LEITSTAND}?setup=course`, LEITSTAND)).toBe(false)
        expect(sameWorkplacePlace(`${ORIGIN}/login`, LEITSTAND)).toBe(false)
        expect(sameWorkplacePlace('about:blank', LEITSTAND)).toBe(false)
        expect(sameWorkplacePlace('kein url', LEITSTAND)).toBe(false)
    })
})

describe('openWorkplace', () => {
    const name = workplaceWindowName('leitstand', 'e1')

    test('neues Fenster bekommt die Adresse', () => {
        const {host, windows} = fakeHost(null)
        expect(openWorkplace({href: LEITSTAND}, name, host)).toBe(true)
        expect(windows.get(name)).toMatchObject({href: LEITSTAND, sets: 1, focused: 1})
        expect(windows.size).toBe(1)
    })

    test('steht das Fenster schon dort, lädt es nicht neu und kommt nach vorn', () => {
        const {host, windows} = fakeHost({name, href: `${LEITSTAND}`})
        expect(openWorkplace({href: LEITSTAND}, name, host)).toBe(true)
        expect(windows.get(name)).toMatchObject({sets: 0, focused: 1})
        expect(windows.size).toBe(1)
    })

    test('steht es woanders (Einrichten statt Betrieb), setzt es die Adresse', () => {
        const {host, windows} = fakeHost({name, href: LEITSTAND})
        openWorkplace({href: `${LEITSTAND}?setup=course`}, name, host)
        expect(windows.get(name)).toMatchObject({href: `${LEITSTAND}?setup=course`, sets: 1})
    })

    test('fremde Herkunft im Fenster: Adresse setzen statt lesen', () => {
        const opened = {focus: vi.fn(), location: {} as {href: string}}
        Object.defineProperty(opened.location, 'href', {
            get: () => {
                throw new Error('cross-origin')
            },
            set: vi.fn(),
            configurable: true,
        })
        expect(openWorkplace({href: LEITSTAND}, name, {open: () => opened})).toBe(true)
        expect(opened.focus).toHaveBeenCalled()
    })

    test('ohne Fenster (Sperre) übernimmt der Link selbst', () => {
        expect(openWorkplace({href: LEITSTAND}, name, {open: () => null})).toBe(false)
    })
})

describe('handleWorkplaceClick', () => {
    const name = workplaceWindowName('director', 'e1')
    const click = (over: Partial<Parameters<typeof handleWorkplaceClick>[0]> = {}) => ({
        button: 0,
        metaKey: false,
        ctrlKey: false,
        shiftKey: false,
        altKey: false,
        defaultPrevented: false,
        currentTarget: {href: `${ORIGIN}/event/e1/streamPanel`},
        preventDefault: vi.fn(),
        ...over,
    })

    test('einfacher Klick: Fensterlogik statt Link', () => {
        const {host, windows} = fakeHost(null)
        const e = click()
        handleWorkplaceClick(e, name, host)
        expect(e.preventDefault).toHaveBeenCalled()
        expect(windows.get(name)?.href).toBe(`${ORIGIN}/event/e1/streamPanel`)
    })

    test('Mittelklick und Modifikatoren bleiben beim Browser', () => {
        for (const e of [
            click({button: 1}),
            click({metaKey: true}),
            click({ctrlKey: true}),
            click({shiftKey: true}),
            click({altKey: true}),
            click({defaultPrevented: true}),
        ]) {
            const open = vi.fn()
            handleWorkplaceClick(e, name, {open})
            expect(open).not.toHaveBeenCalled()
            expect(e.preventDefault).not.toHaveBeenCalled()
        }
    })

    test('Sperre: der Link läuft weiter', () => {
        const e = click()
        handleWorkplaceClick(e, name, {open: () => null})
        expect(e.preventDefault).not.toHaveBeenCalled()
    })
})

describe('closeDecision', () => {
    test('aus der Hauptanwendung geöffnet: Fenster schließen', () => {
        expect(closeDecision({hasOpener: true, named: true, soleWorkplace: false})).toBe('close')
        // Auch nach dem Neuladen: Name und öffnendes Fenster bleiben dem Fenster.
        expect(closeDecision({hasOpener: true, named: true, soleWorkplace: true})).toBe('close')
    })

    test('direkt per Adresse: auf die Startseite', () => {
        expect(closeDecision({hasOpener: false, named: false, soleWorkplace: false})).toBe(
            'startPage',
        )
        // Fremdes öffnendes Fenster ohne unseren Namen (etwa ein Link aus einer Mail-Oberfläche).
        expect(closeDecision({hasOpener: true, named: false, soleWorkplace: false})).toBe(
            'startPage',
        )
        // Öffnendes Fenster geschlossen.
        expect(closeDecision({hasOpener: false, named: true, soleWorkplace: false})).toBe(
            'startPage',
        )
    })

    test('einziger Arbeitsplatz: Konto-Menü statt Schließen', () => {
        expect(closeDecision({hasOpener: false, named: false, soleWorkplace: true})).toBe(
            'account',
        )
    })
})
