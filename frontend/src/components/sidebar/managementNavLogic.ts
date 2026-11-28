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

/**
 * Die zwei Bereiche der Verwaltung außerhalb einer Veranstaltung (Design 7.3, ADR-0127): **Ausrichter** (der
 * gewählte Mandant) und **Plattform** (nur Betreiber). Je Sache ein Eintrag: Konten und Vereine stehen beim
 * Betreiber unter Plattform, sonst – wer sie lesen darf – Konten im Bereich Ausrichter und Vereine oben.
 */
export type ManagementEntry =
    | 'organizerMaster'
    | 'organizerAppearance'
    | 'organizerMails'
    | 'organizerMembers'
    | 'templatesOffice'
    | 'templatesTiming'
    | 'templatesHelpers'
    | 'organizerData'
    | 'accounts'
    | 'platformOrganizers'
    | 'clubs'
    | 'materialAdmin'
    | 'system'

/** Welches Recht einen Eintrag zeigt (eines genügt) – dasselbe wie der Wächter seiner Route. */
export const ENTRY_RIGHTS: Record<ManagementEntry, readonly Privilege[]> = {
    organizerMaster: [readTemplateGlobal],
    organizerAppearance: [readTemplateGlobal],
    // Mailvorlagen lesen und ändern nur mit UPDATE TEMPLATE (ADR-0128).
    organizerMails: [updateTemplateGlobal],
    organizerMembers: [readStaffGlobal, readRoleGlobal],
    templatesOffice: [updateTemplateGlobal],
    templatesTiming: [updateTemplateGlobal],
    templatesHelpers: [updateTemplateGlobal],
    organizerData: [readWebDavGlobal],
    accounts: [readUserGlobal],
    platformOrganizers: [readAdministrationConfigGlobal],
    clubs: [readClubGlobal],
    materialAdmin: [readMaterialGlobal],
    system: [readAdministrationConfigGlobal],
}

const ORGANIZER_AREA: readonly ManagementEntry[] = [
    'organizerMaster',
    'organizerAppearance',
    'organizerMails',
    'organizerMembers',
    'templatesOffice',
    'templatesTiming',
    'templatesHelpers',
    'organizerData',
]

const PLATFORM_AREA: readonly ManagementEntry[] = [
    'platformOrganizers',
    'accounts',
    'clubs',
    'materialAdmin',
    'system',
]

export type ManagementSections = {
    /** „Vereine“ in der oberen Liste (wer Vereine liest, aber kein Betreiber ist). */
    clubsOnTop: boolean
    organizer: ManagementEntry[]
    platform: ManagementEntry[]
}

export const managementSections = (
    check: (privilege: Privilege) => boolean,
    operator: boolean,
): ManagementSections => {
    const visible = (entry: ManagementEntry) => ENTRY_RIGHTS[entry].some(check)
    const organizer = ORGANIZER_AREA.filter(visible)
    if (!operator && visible('accounts')) organizer.push('accounts')
    return {
        clubsOnTop: !operator && visible('clubs'),
        organizer,
        platform: operator ? PLATFORM_AREA.filter(visible) : [],
    }
}
