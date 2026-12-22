import {describe, expect, test} from 'vitest'
import type {Privilege} from '@api/types.gen.ts'
import {
    readAdministrationConfigGlobal,
    readClubGlobal,
    readInvoiceGlobal,
    readMaterialGlobal,
    readRoleGlobal,
    readStaffGlobal,
    readTemplateGlobal,
    readUserGlobal,
    readWebDavGlobal,
    updateTemplateGlobal,
} from '@authorization/privileges.ts'
import {DATA_LEVELS} from '@components/ui/scopeLogic.ts'
import {questionTarget, structureRows} from './structureLogic.ts'

const holding =
    (...held: Privilege[]) =>
    (p: Privilege) =>
        held.some(h => h.action === p.action && h.resource === p.resource)

const everything = holding(
    readTemplateGlobal,
    updateTemplateGlobal,
    readStaffGlobal,
    readRoleGlobal,
    readWebDavGlobal,
    readUserGlobal,
    readClubGlobal,
    readMaterialGlobal,
    readAdministrationConfigGlobal,
    readInvoiceGlobal,
)

const linked = (rows: ReturnType<typeof structureRows>) =>
    rows.filter(r => r.target !== undefined).map(r => r.id)

describe('Die drei Ebenen', () => {
    test('Betreiber: jede Pflegestelle von Plattform und Ausrichter ist verlinkt', () => {
        expect(linked(structureRows('platform', everything, true))).toEqual([
            'platform.accounts',
            'platform.operators',
            'platform.clubs',
            'platform.material',
            'platform.organizers',
            'platform.system',
        ])
        expect(structureRows('organizer', everything, true).every(r => r.target)).toBe(true)
    })

    test('Leitung eines Ausrichters: auf der Plattform nur Konten und Vereine, nie Betreiber-Stellen', () => {
        const lead = holding(
            readTemplateGlobal,
            updateTemplateGlobal,
            readStaffGlobal,
            readRoleGlobal,
            readUserGlobal,
            readClubGlobal,
            readInvoiceGlobal,
        )
        expect(linked(structureRows('platform', lead, false))).toEqual([
            'platform.accounts',
            'platform.clubs',
        ])
        expect(linked(structureRows('organizer', lead, false))).not.toContain('organizer.data')
        expect(linked(structureRows('organizer', lead, false))).toContain('organizer.invoices')
    })

    test('ohne Rechte bleiben alle Zeilen stehen, aber ohne Link', () => {
        for (const level of DATA_LEVELS) {
            const rows = structureRows(level, holding(), false)
            expect(rows.length).toBeGreaterThan(0)
            expect(linked(rows)).toEqual([])
        }
    })

    test('die Veranstaltung hat außerhalb keine Pflegestelle', () => {
        expect(linked(structureRows('event', everything, true))).toEqual([])
        expect(structureRows('event', everything, true).map(r => r.id)).toEqual([
            'event.basics',
            'event.racing',
            'event.team',
            'event.own',
            'event.apps',
            'event.material',
        ])
    })

    test('jede Zeile steht auf genau einer Ebene', () => {
        const all = DATA_LEVELS.flatMap(level => structureRows(level, everything, true))
        expect(new Set(all.map(r => r.id)).size).toBe(all.length)
        expect(all.length).toBe(22)
    })
})

describe('questionTarget', () => {
    test('die Bankverbindung führt mit Vorlagen-Recht in Finanzen & Kontakte', () => {
        expect(questionTarget('bank', everything)).toEqual({
            to: '/organizer/templates',
            search: {tab: 'finance'},
        })
        expect(questionTarget('bank', holding())).toBeUndefined()
    })

    test('ein Vereinskonto landet bei der Vereinsfrage im eigenen Verein', () => {
        expect(questionTarget('clubs', holding(), 'c1')).toEqual({
            to: '/club/$clubId',
            params: {clubId: 'c1'},
        })
        expect(questionTarget('clubs', everything, 'c1')).toEqual({to: '/club'})
        expect(questionTarget('clubs', holding())).toBeUndefined()
    })
})
