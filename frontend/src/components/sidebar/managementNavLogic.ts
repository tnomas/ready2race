import type {Privilege} from '@api/types.gen.ts'
import type {DataLevel} from '@components/ui/scopeLogic.ts'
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

/**
 * Die zwei Bereiche der Verwaltung außerhalb einer Veranstaltung (Design 7.3, ADR-0127): **Ausrichter** (der
 * gewählte Mandant) und **Plattform** (nur Betreiber). Je Sache ein Eintrag: Konten und Vereine stehen beim
 * Betreiber unter Plattform, sonst – wer sie lesen darf – Konten im Bereich Ausrichter und Vereine oben.
 * Rechnungen gehören dem Ausrichter (`invoice.organizer`, fortlaufender Zähler je Ausrichter) und stehen
 * deshalb in seinem Bereich, nicht in der oberen Liste (ADR-0137).
 */
export type ManagementEntry =
    | 'invoices'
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
    invoices: [readInvoiceGlobal],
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

/**
 * Wem die Daten hinter einem Eintrag gehören (`Resource.level` bzw. die Spalte `organizer`, ADR-0113) – nicht,
 * in welchem Bereich der Eintrag steht: Konten gehören der Plattform, auch wenn die Leitung eines Ausrichters
 * sie in seinem Bereich findet. Die Seite sagt es mit `PageHeader scope={ENTRY_LEVEL[…]}`.
 */
export const ENTRY_LEVEL: Record<ManagementEntry, DataLevel> = {
    invoices: 'organizer',
    organizerMaster: 'organizer',
    organizerAppearance: 'organizer',
    organizerMails: 'organizer',
    organizerMembers: 'organizer',
    templatesOffice: 'organizer',
    templatesTiming: 'organizer',
    templatesHelpers: 'organizer',
    organizerData: 'organizer',
    accounts: 'platform',
    platformOrganizers: 'platform',
    clubs: 'platform',
    materialAdmin: 'platform',
    system: 'platform',
}

const ORGANIZER_AREA: readonly ManagementEntry[] = [
    'invoices',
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
    /** „Die drei Ebenen“: für alle, die einen der beiden Bereiche sehen. */
    structure: boolean
}

export const managementSections = (
    check: (privilege: Privilege) => boolean,
    operator: boolean,
): ManagementSections => {
    const visible = (entry: ManagementEntry) => ENTRY_RIGHTS[entry].some(check)
    const organizer = ORGANIZER_AREA.filter(visible)
    if (!operator && visible('accounts')) organizer.push('accounts')
    const platform = operator ? PLATFORM_AREA.filter(visible) : []
    return {
        clubsOnTop: !operator && visible('clubs'),
        organizer,
        platform,
        structure: organizer.length > 0 || platform.length > 0,
    }
}
