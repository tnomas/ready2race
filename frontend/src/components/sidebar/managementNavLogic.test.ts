import {describe, expect, it} from 'vitest'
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
import {ENTRY_LEVEL, managementSections} from './managementNavLogic.ts'

const holding =
    (...held: Privilege[]) =>
    (p: Privilege) =>
        held.some(h => h.action === p.action && h.resource === p.resource)

const operatorRights = holding(
    readInvoiceGlobal,
    readTemplateGlobal,
    updateTemplateGlobal,
    readStaffGlobal,
    readRoleGlobal,
    readWebDavGlobal,
    readUserGlobal,
    readClubGlobal,
    readMaterialGlobal,
    readAdministrationConfigGlobal,
)

describe('Bereiche der Verwaltung (Design 7.3)', () => {
    it('Betreiber: Ausrichter mit Vorlagen und Daten, Plattform mit Konten und Vereinen', () => {
        expect(managementSections(operatorRights, true)).toEqual({
            clubsOnTop: false,
            organizer: [
                'invoices',
                'organizerMaster',
                'organizerAppearance',
                'organizerMails',
                'organizerMembers',
                'templatesOffice',
                'templatesTiming',
                'templatesHelpers',
                'organizerData',
            ],
            platform: ['platformOrganizers', 'accounts', 'clubs', 'materialAdmin', 'system'],
            structure: true,
        })
    })

    it('Leitung eines Ausrichters: kein Bereich Plattform, Konten bei ihm, Vereine oben', () => {
        const lead = holding(
            readTemplateGlobal,
            updateTemplateGlobal,
            readStaffGlobal,
            readRoleGlobal,
            readUserGlobal,
            readClubGlobal,
        )
        expect(managementSections(lead, false)).toEqual({
            clubsOnTop: true,
            organizer: [
                'organizerMaster',
                'organizerAppearance',
                'organizerMails',
                'organizerMembers',
                'templatesOffice',
                'templatesTiming',
                'templatesHelpers',
                'accounts',
            ],
            platform: [],
            structure: true,
        })
    })

    it('nur lesend beim Ausrichter (Sprecher): Stammdaten und Erscheinungsbild, keine Mailvorlagen', () => {
        expect(managementSections(holding(readTemplateGlobal), false)).toEqual({
            clubsOnTop: false,
            organizer: ['organizerMaster', 'organizerAppearance'],
            platform: [],
            structure: true,
        })
    })

    it('nur an einer Veranstaltung: außerhalb keiner der beiden Bereiche', () => {
        expect(managementSections(holding(), false)).toEqual({
            clubsOnTop: false,
            organizer: [],
            platform: [],
            structure: false,
        })
    })

    it('Kasse: Rechnungen stehen im Bereich Ausrichter, dem sie gehören', () => {
        expect(managementSections(holding(readInvoiceGlobal, readTemplateGlobal), false)).toEqual({
            clubsOnTop: false,
            organizer: ['invoices', 'organizerMaster', 'organizerAppearance'],
            platform: [],
            structure: true,
        })
    })

    it('Konten gehören der Plattform, auch wenn sie im Bereich Ausrichter stehen', () => {
        const sections = managementSections(holding(readUserGlobal, readTemplateGlobal), false)
        expect(sections.organizer).toContain('accounts')
        expect(ENTRY_LEVEL.accounts).toBe('platform')
        expect(ENTRY_LEVEL.invoices).toBe('organizer')
    })

    it('je Sache ein Eintrag', () => {
        const sections = managementSections(operatorRights, true)
        const all = [...sections.organizer, ...sections.platform]
        expect(new Set(all).size).toBe(all.length)
    })
})
