import {describe, expect, it} from 'vitest'
import type {Privilege} from '@api/types.gen.ts'
import {
    readAdministrationConfigGlobal,
    readClubGlobal,
    readMaterialGlobal,
    readRoleGlobal,
    readStaffGlobal,
    readTemplateGlobal,
    readUserGlobal,
    readWebDavGlobal,
    updateTemplateGlobal,
} from '@authorization/privileges.ts'
import {managementSections} from './managementNavLogic.ts'

const holding =
    (...held: Privilege[]) =>
    (p: Privilege) =>
        held.some(h => h.action === p.action && h.resource === p.resource)

const operatorRights = holding(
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
        })
    })

    it('nur lesend beim Ausrichter (Sprecher): Stammdaten und Erscheinungsbild, keine Mailvorlagen', () => {
        expect(managementSections(holding(readTemplateGlobal), false)).toEqual({
            clubsOnTop: false,
            organizer: ['organizerMaster', 'organizerAppearance'],
            platform: [],
        })
    })

    it('nur an einer Veranstaltung: außerhalb keiner der beiden Bereiche', () => {
        expect(managementSections(holding(), false)).toEqual({
            clubsOnTop: false,
            organizer: [],
            platform: [],
        })
    })

    it('je Sache ein Eintrag', () => {
        const sections = managementSections(operatorRights, true)
        const all = [...sections.organizer, ...sections.platform]
        expect(new Set(all).size).toBe(all.length)
    })
})
