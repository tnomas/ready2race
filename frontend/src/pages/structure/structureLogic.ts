import type {Privilege} from '@api/types.gen.ts'
import type {DataLevel} from '@components/ui/scopeLogic.ts'
import {ENTRY_LEVEL, ENTRY_RIGHTS, ManagementEntry} from '@components/sidebar/managementNavLogic.ts'
import type {OfficeTab} from '../organizer/organizerTemplatesLogic.ts'

/**
 * „Die drei Ebenen“ (ADR-0137): was auf welcher Ebene liegt und wo man es pflegt. Jede Zeile hängt an einem
 * Eintrag der Verwaltung (`managementNavLogic`), damit Ebene und Recht nicht zweimal gepflegt werden; die
 * Zeilen der Veranstaltung haben keine Pflegestelle außerhalb der Veranstaltung und deshalb kein Ziel.
 */
export type StructureTarget =
    | {to: '/user'}
    | {to: '/club'}
    | {to: '/material/admin'}
    | {to: '/platform/organizers'}
    | {to: '/administration'}
    | {to: '/organizer'}
    | {to: '/organizer/appearance'}
    | {to: '/organizer/mails'}
    | {to: '/organizer/members'}
    | {to: '/organizer/templates'; search?: {tab: OfficeTab}}
    | {to: '/organizer/templates/timing'}
    | {to: '/organizer/templates/helpers'}
    | {to: '/organizer/data'}
    | {to: '/invoices'}

export type StructureRowId =
    | 'platform.accounts'
    | 'platform.operators'
    | 'platform.clubs'
    | 'platform.material'
    | 'platform.organizers'
    | 'platform.system'
    | 'organizer.master'
    | 'organizer.appearance'
    | 'organizer.mails'
    | 'organizer.members'
    | 'organizer.catalogs'
    | 'organizer.defaults'
    | 'organizer.timing'
    | 'organizer.helpers'
    | 'organizer.invoices'
    | 'organizer.data'
    | 'event.basics'
    | 'event.racing'
    | 'event.team'
    | 'event.own'
    | 'event.apps'

type RowSpec = {
    id: StructureRowId
    /** Eintrag der Verwaltung, an dem Recht und Ebene hängen; ohne ihn eine Zeile der Veranstaltung. */
    entry?: ManagementEntry
    target?: StructureTarget
    /** Nur Betreiber haben hier eine Pflegestelle (plattformweite Zuweisungen auf der Kontenseite). */
    operatorOnly?: boolean
}

const ROWS: readonly RowSpec[] = [
    {id: 'platform.accounts', entry: 'accounts', target: {to: '/user'}},
    {id: 'platform.operators', entry: 'accounts', target: {to: '/user'}, operatorOnly: true},
    {id: 'platform.clubs', entry: 'clubs', target: {to: '/club'}},
    {id: 'platform.material', entry: 'materialAdmin', target: {to: '/material/admin'}},
    {id: 'platform.organizers', entry: 'platformOrganizers', target: {to: '/platform/organizers'}},
    {id: 'platform.system', entry: 'system', target: {to: '/administration'}},
    {id: 'organizer.master', entry: 'organizerMaster', target: {to: '/organizer'}},
    {
        id: 'organizer.appearance',
        entry: 'organizerAppearance',
        target: {to: '/organizer/appearance'},
    },
    {id: 'organizer.mails', entry: 'organizerMails', target: {to: '/organizer/mails'}},
    {id: 'organizer.members', entry: 'organizerMembers', target: {to: '/organizer/members'}},
    {id: 'organizer.catalogs', entry: 'templatesOffice', target: {to: '/organizer/templates'}},
    {
        id: 'organizer.defaults',
        entry: 'templatesOffice',
        target: {to: '/organizer/templates', search: {tab: 'defaults'}},
    },
    {id: 'organizer.timing', entry: 'templatesTiming', target: {to: '/organizer/templates/timing'}},
    {
        id: 'organizer.helpers',
        entry: 'templatesHelpers',
        target: {to: '/organizer/templates/helpers'},
    },
    {id: 'organizer.invoices', entry: 'invoices', target: {to: '/invoices'}},
    {id: 'organizer.data', entry: 'organizerData', target: {to: '/organizer/data'}},
    {id: 'event.basics'},
    {id: 'event.racing'},
    {id: 'event.team'},
    {id: 'event.own'},
    {id: 'event.apps'},
]

export type StructureRow = {
    id: StructureRowId
    /** Ziel der Pflegestelle – nur, wenn das Konto sie öffnen darf. */
    target?: StructureTarget
}

const levelOf = (row: RowSpec): DataLevel => (row.entry ? ENTRY_LEVEL[row.entry] : 'event')

/**
 * Die Zeilen einer Ebene. Jede Zeile erscheint immer (die Seite erklärt den Aufbau auch dem, der nicht alles
 * pflegen darf); einen Link bekommt sie nur mit dem Recht des Eintrags, Betreiber-Stellen nur für Betreiber.
 */
export const structureRows = (
    level: DataLevel,
    check: (privilege: Privilege) => boolean,
    operator: boolean,
): StructureRow[] =>
    ROWS.filter(row => levelOf(row) === level).map(row => {
        // Stellen der Plattform öffnet nur der Betreiber – außer Konten und Vereinen, die auch die Leitung
        // eines Ausrichters liest (dieselbe Regel wie in der Seitenleiste).
        const open =
            operator ||
            (!row.operatorOnly &&
                (levelOf(row) !== 'platform' || row.entry === 'accounts' || row.entry === 'clubs'))
        const allowed = row.entry !== undefined && open && ENTRY_RIGHTS[row.entry].some(check)
        return {id: row.id, target: allowed ? row.target : undefined}
    })
