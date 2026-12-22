import type {RaceOfficePhase} from './eventAppStatus.ts'
import type {SvgIconComponent} from '@mui/icons-material'
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import CampaignOutlined from '@mui/icons-material/CampaignOutlined'
import ConnectedTvOutlined from '@mui/icons-material/ConnectedTvOutlined'
import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import DeskOutlined from '@mui/icons-material/DeskOutlined'
import DirectionsBoatOutlined from '@mui/icons-material/DirectionsBoatOutlined'
import EmojiEventsOutlined from '@mui/icons-material/EmojiEventsOutlined'
import GroupsOutlined from '@mui/icons-material/GroupsOutlined'
import InboxOutlined from '@mui/icons-material/InboxOutlined'
import LiveTvOutlined from '@mui/icons-material/LiveTvOutlined'
import MonitorHeartOutlined from '@mui/icons-material/MonitorHeartOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import PhoneAndroidOutlined from '@mui/icons-material/PhoneAndroidOutlined'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined'
import SailingOutlined from '@mui/icons-material/SailingOutlined'
import SportsScoreOutlined from '@mui/icons-material/SportsScoreOutlined'
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined'
import TimerOutlined from '@mui/icons-material/TimerOutlined'
import VideocamOutlined from '@mui/icons-material/VideocamOutlined'
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined'
import WorkspacePremiumOutlined from '@mui/icons-material/WorkspacePremiumOutlined'
import WorkspacesOutlined from '@mui/icons-material/WorkspacesOutlined'
import {Action, EventAppKey, Privilege, Resource, Scope} from '@api/types.gen.ts'
import {
    createInvoiceGlobal,
    readBoardGlobal,
    readEventGlobal,
    readInvoiceGlobal,
    readLiveDashboardGlobal,
    readMaterialOwn,
    readRegistrationGlobal,
    readStaffGlobal,
    readStreamGlobal,
    readUserGlobal,
    updateAppTimingGlobal,
    updateBoardGlobal,
    updateCompetitionGlobal,
    updateEventGlobal,
    updateExecutionGlobal,
    updateInvoiceGlobal,
    updateLiveDashboardGlobal,
    updateRegistrationGlobal,
    updateResultGlobal,
    updateStaffGlobal,
    updateStreamGlobal,
    updateTimingGlobal,
} from '@authorization/privileges.ts'
import {scanRightsOf} from '@components/qrApp/appAccess.ts'
import type {CrumbLink} from '@utils/navigation/breadcrumbs.ts'
import {isMaterialTab, MaterialTab} from '../material/materialDashboardLogic.ts'
import {updateEventAnyScope} from './eventPageLogic.ts'

/**
 * Das App-Verzeichnis: die EINE Wahrheit der Navigation innerhalb einer Veranstaltung (ADR-0112).
 *
 * Eine Veranstaltung ist der Ort, an dem man arbeitet; die Arbeit gliedert sich in Apps
 * (Regattabüro, Schiedsrichter, Zeitnahme, …). Jede App hat höchstens fünf Bereiche. Kopfleiste
 * (App-Umschalter, Zahnrad), Seitenleiste, Startseite, Schnellsprung, Breadcrumbs und die Wege
 * in die Vollbild-Arbeitsplätze rechnen nichts selbst, sondern fragen hier.
 *
 * Adressen: Ein Bereich zeigt auf einen `?tab=` der Veranstaltungsseite, eine Unterseite unter
 * `/event/$eventId/…`, einen Vollbild-Arbeitsplatz oder eine fremde Oberfläche (Helfer-App,
 * Flotte). Welche App gerade offen ist, ergibt sich aus der Adresse (`locateInEvent`) — es gibt
 * kein zusätzliches App-Segment, alte Links auf Bereiche bleiben gültig.
 *
 * Sichtbarkeit (ADR-0120): jeder Bereich mit dem Recht seiner App (ADR-0117) — Planung UPDATE
 * COMPETITION, Renntag UPDATE EXECUTION, Ergebnisse UPDATE RESULT, Anzeigen UPDATE BOARD … —, nicht
 * mit dem Leserecht READ EVENT, das jeder Job trägt (sonst sähe jeder jede App), und nicht mehr mit
 * UPDATE EVENT: das richtet die Veranstaltung ein, nicht ihre Apps. Wer lesen darf, sieht einen
 * Bereich lesend (`read`). Geprüft wird der auf die Veranstaltung verengte Nutzer (ADR-0124:
 * Rechte aus den Zuweisungen dort, `EventUserScope`, `eventRoute.beforeLoad`).
 *
 * Aktivierung (ADR-0125): `isAppActive` ist die eine Stelle, an der die Auswahl der Veranstaltung
 * (`EventAppAccess.activeApps`, von `EventUserScope` aus `GET /event/{id}`) dazukommt. Sichtbar ist
 * eine App, wenn sie aktiviert ist **und** die Person einen ihrer Bereiche sieht. Eine abgeschaltete
 * App erscheint nirgends; ein tiefer Link in sie zeigt den Zustand „nicht aktiviert"
 * (`inactiveAppAt`).
 */

// --- Bausteine ----------------------------------------------------------------------------------

/**
 * Die `?tab=`-Werte der Veranstaltungsseite. `general`, `betrieb`, `settings` und `stations` gibt
 * es nicht mehr (`settings` leitet auf die Einstellungsseite um, `legacySettingsRedirect`;
 * `stations` in den Arbeitsplatz der Zeitnahme, `timingStationsLink`).
 */
export const EVENT_TAB_KEYS = [
    'competitions',
    'registrations',
    'participants',
    'invoices',
    'schedule',
    'organization',
    'results',
] as const
export type EventTabKey = (typeof EVENT_TAB_KEYS)[number]

export const isEventTabKey = (value: unknown): value is EventTabKey =>
    typeof value === 'string' && (EVENT_TAB_KEYS as readonly string[]).includes(value)

/** Unterseiten im Rahmen der Veranstaltung (`/event/$eventId/<seite>`). */
export type EventPageSegment = 'liveDashboard' | 'info' | 'material'

/**
 * Vollbild-Arbeitsplätze: öffnen im eigenen, benannten Fenster (Spec 5.1,
 * `components/workplace/workplaceWindow.ts`) und tragen den Kopf `WorkplaceBar` mit „Schließen“.
 * `stations` ist die Posten-Seite der Zeitnahme für alle, die Posten besetzen, aber den Leitstand
 * nicht bedienen (Spec 5.2).
 */
export type EventWorkplace = 'leitstand' | 'stations' | 'director' | 'speaker'

/** Der Name eines Arbeitsplatzes auf jedem Weg dorthin („Leitstand“, „Posten“, „Regie“, „Sprecher“). */
export const WORKPLACE_NAME_KEYS = {
    leitstand: 'workplace.names.leitstand',
    stations: 'workplace.names.stations',
    director: 'workplace.names.director',
    speaker: 'workplace.names.speaker',
} as const satisfies Record<EventWorkplace, string>

/**
 * Fremde Oberflächen: Helfer-App (eigene PWA, neues Fenster), ihre mobile Erfassung der Zeitnahme
 * (Weg aus Leitstand › Geräte und von der Posten-Seite, kein eigener Bereich) und die Flotte des
 * Anbieters.
 */
export type EventExternal = 'helperApp' | 'mobileCapture' | 'fleet'

export type AreaTarget =
    | {kind: 'tab'; tab: EventTabKey}
    | {kind: 'page'; page: EventPageSegment; materialTab?: MaterialTab}
    /** `setup`: der Arbeitsplatz im Zustand „Einrichten" (Zahnrad der App, ADR-0118). */
    | {kind: 'workplace'; workplace: EventWorkplace; setup?: true}
    | {kind: 'external'; external: EventExternal}

/** Wo man sich laut Adresse in einer Veranstaltung befindet. */
export type EventLocation = {
    eventId: string
    /** Erstes Pfadsegment nach `/event/$eventId/`, `null` auf der Veranstaltungsseite selbst. */
    segment: string | null
    /** `?tab=` (roh); auf der Material-Seite deren Reiter. */
    tab: string | null
}

/**
 * Was die Regeln über die Person wissen müssen. `useUser()` erfüllt den Typ direkt.
 */
export type EventAppAccess = {
    loggedIn: boolean
    clubId?: string
    checkPrivilege: (privilege: Privilege) => boolean
    getPrivilegeScope: (action: Action, resource: Resource) => Scope | undefined
    /**
     * Die aktivierten Apps der Veranstaltung (ADR-0125). Fehlt die Angabe (Backend vor C1, Seite ohne
     * Veranstaltung), gelten alle als aktiviert.
     */
    activeApps?: readonly EventAppKey[]
}

/** Wie eine Adresse zu einem Bereich passt: Unterseite und/oder Reiter. */
type AreaMatch = {segment: string | null; tab?: string}

export type EventAreaId =
    | 'planning'
    | 'registrations'
    | 'raceDay'
    | 'results'
    | 'cash'
    | 'dashboard'
    | 'leitstand'
    | 'stations'
    | 'boards'
    | 'speakerBoard'
    | 'director'
    | 'team'
    | 'helperApp'
    | 'requests'
    | 'assignment'
    | 'damages'
    | 'fleet'
    | 'clubRegistration'
    | 'clubParticipants'
    | 'clubCompetitions'
    | 'clubInvoices'
    | 'clubResults'

export type EventArea = {
    id: EventAreaId
    labelKey: `apps.areas.${EventAreaId}`
    icon: SvgIconComponent
    target: AreaTarget
    /**
     * Unteransichten eines Bereichs (mehrere `?tab=`), in Anzeigereihenfolge; der Bereich
     * „Meldungen" des Regattabüros trägt Meldungen und Teilnehmende.
     */
    views?: readonly EventTabKey[]
    /** Weitere Adressen, die zum Bereich gehören (Unterseiten). */
    also?: readonly AreaMatch[]
    /** Wer den Bereich bedient (Schreibknöpfe); Grundlage von Einstieg und Weiterleitung. */
    visible: (access: EventAppAccess) => boolean
    /**
     * Wer den Bereich zusätzlich **lesend** sieht (ADR-0114): ohne Schreibknöpfe, ohne Zahnrad. Die
     * Seiten prüfen ihre Schreibknöpfe selbst, mit demselben Recht des Bereichs.
     */
    read?: (access: EventAppAccess) => boolean
    /**
     * Wer den Bereich schreibend hält, wenn das nicht schon `visible` ist: Die Meldungen sieht die
     * Kasse mit READ REGISTRATION, sie bearbeitet sie aber nicht — ihr Einstieg ist „Kasse" (O2).
     */
    writes?: (access: EventAppAccess) => boolean
}

export type EventAppId =
    | 'raceOffice'
    | 'referee'
    | 'timing'
    | 'boards'
    | 'speaker'
    | 'livestream'
    | 'helpers'
    | 'material'
    | 'club'

/**
 * Ein Abschnitt der Einstellungsseite (Spec 4.2). Die Abschnitte einer App sieht, wer den
 * zugehörigen Bereich bedient (`area`), ändern darf, wer `edit` erfüllt (das Recht des Abschnitts,
 * ADR-0119); alle anderen sehen die Werte ohne Bedienelemente und den Hinweis `readOnlyNoteKey`.
 * Die Gruppe „Veranstaltung“ (`EVENT_SETUP_SECTIONS`) und „Dieses Gerät“ (`device`) gehören keiner
 * App.
 */
export type SettingsSectionId =
    | 'basics'
    | 'publication'
    | 'apps'
    | 'providers'
    | 'team'
    | 'planning'
    | 'registrations'
    | 'raceDay'
    | 'results'
    | 'cash'
    | 'checks'
    | 'displays'
    | 'offers'
    | 'device'

export type SettingsSection = {
    id: SettingsSectionId
    labelKey: `settings.sections.${SettingsSectionId}`
    area: EventAreaId
    edit: (access: EventAppAccess) => boolean
    /** „Nur lesen – ändern darf …": wer den Abschnitt ändert. */
    readOnlyNoteKey: `settings.section.readOnlyBy.${ReadOnlyBy}`
    /** Zusätzliche Bedingung zum Sehen (Anbieter einladen sieht nur, wer einladen darf). */
    see?: (access: EventAppAccess) => boolean
    /**
     * Wer den Abschnitt sieht, ohne den Bereich zu bedienen: In der Materialvermietung arbeiten zwei
     * Seiten am selben Abschnitt, der Anbieter (bedient die Bereiche) und der Ausrichter (liest sie
     * und lädt ein, ADR-0142).
     */
    alsoSeenBy?: (access: EventAppAccess) => boolean
}

/** Wer einen Abschnitt ändert, für den Hinweis an alle, die ihn nur lesen. */
export type ReadOnlyBy =
    | 'competition'
    | 'registration'
    | 'execution'
    | 'result'
    | 'invoice'
    | 'liveDashboard'
    | 'board'
    | 'provider'
    | 'event'
    | 'staff'

/**
 * Die Einstellungen einer App: ihre Abschnitte auf der Einstellungsseite und — wenn `device`
 * gesetzt — ein Teil von „Dieses Gerät“, sichtbar für wen den Bereich `device` bedient. Oder
 * (ADR-0118) der Arbeitsplatz der App im Zustand „Einrichten“: Zeitnahme und Livestream richtet man
 * ein, wo man die Wirkung sieht; die Einstellungsseite führt mit „… einrichten ↗“ dorthin.
 */
export type AppSettings =
    | {
          kind: 'sheet'
          sections: readonly SettingsSection[]
          device?: EventAreaId
      }
    | {kind: 'target'; target: AreaTarget; visible: (access: EventAppAccess) => boolean}

export type EventApp = {
    id: EventAppId
    nameKey: `apps.ids.${EventAppId}.name`
    descriptionKey: `apps.ids.${EventAppId}.description`
    icon: SvgIconComponent
    areas: readonly EventArea[]
    settings?: AppSettings
}

// --- Rechte-Abkürzungen -------------------------------------------------------------------------

type Rule = (a: EventAppAccess) => boolean
const can =
    (privilege: Privilege): Rule =>
    a =>
        a.checkPrivilege(privilege)
const any =
    (...rules: Rule[]): Rule =>
    a =>
        rules.some(rule => rule(a))
const all =
    (...rules: Rule[]): Rule =>
    a =>
        rules.every(rule => rule(a))

/**
 * Vereinsvertretung: ein Konto mit Verein, das Meldungen nur im eigenen Umfang (OWN) liest. Wer
 * GLOBAL liest (Administration mit Verein), arbeitet im Regattabüro.
 */
const clubRep: Rule = a =>
    a.loggedIn && Boolean(a.clubId) && a.getPrivilegeScope('READ', 'REGISTRATION') === 'OWN'

/**
 * Lesesicht des Regattabüros (ADR-0114): wer die Veranstaltung GLOBAL lesen darf, sieht Planung,
 * Renntag und Ergebnisse lesend. Die Vereinsvertretung (READ EVENT OWN) hat ihre eigene App.
 */
const readsEvent = can(readEventGlobal)

/**
 * Der Ausrichter in der Materialvermietung (ADR-0142): wer die Veranstaltung einrichtet, lädt
 * Anbieter ein, meldet Bedarf und entscheidet und teilt an seiner Veranstaltung auch selbst zu
 * (Stufe 4) – Anfragen und Zuteilung bedient er, die Schäden liest er (die Akte gehört dem
 * Anbieter). Der Server lässt jeden lesen, der die Veranstaltung voll liest; die Oberfläche zeigt
 * die App nur dem, der dort auch etwas zu tun hat – Zeitnahme, Sprecher oder Kasse bekommen keine
 * weitere App.
 */
const arrangesMaterial = can(updateEventGlobal)

const area = (
    id: EventAreaId,
    icon: SvgIconComponent,
    target: AreaTarget,
    visible: Rule,
    extra: Pick<EventArea, 'views' | 'also' | 'read' | 'writes'> = {},
): EventArea => ({id, labelKey: `apps.areas.${id}`, icon, target, visible, ...extra})

const tab = (key: EventTabKey): AreaTarget => ({kind: 'tab', tab: key})

const section = (
    id: SettingsSectionId,
    areaId: EventAreaId,
    edit: Rule,
    by: ReadOnlyBy,
    see?: Rule,
    alsoSeenBy?: Rule,
): SettingsSection => ({
    id,
    labelKey: `settings.sections.${id}`,
    area: areaId,
    edit,
    readOnlyNoteKey: `settings.section.readOnlyBy.${by}`,
    see,
    alsoSeenBy,
})

const app = (
    id: EventAppId,
    icon: SvgIconComponent,
    areas: EventArea[],
    settings?: AppSettings,
): EventApp => ({
    id,
    nameKey: `apps.ids.${id}.name`,
    descriptionKey: `apps.ids.${id}.description`,
    icon,
    areas,
    settings,
})

// --- Das Verzeichnis ----------------------------------------------------------------------------

/**
 * Alle Apps in Anzeigereihenfolge (Startseite, Umschalter). Das Regattabüro steht vorn: es ist
 * immer aktiv und bei gemeinsamen Adressen (Wettkämpfe, Rechnungen) die App, die gewinnt.
 */
export const EVENT_APPS: readonly EventApp[] = [
    app(
        'raceOffice',
        DeskOutlined,
        [
            area(
                'planning',
                EmojiEventsOutlined,
                tab('competitions'),
                can(updateCompetitionGlobal),
                {
                    also: [{segment: 'competition'}, {segment: 'eventDay'}],
                    read: readsEvent,
                },
            ),
            area(
                'registrations',
                AssignmentOutlined,
                tab('registrations'),
                can(readRegistrationGlobal),
                {
                    views: ['registrations', 'participants'],
                    also: [{segment: 'registration'}, {segment: 'register'}],
                    writes: can(updateRegistrationGlobal),
                },
            ),
            area('raceDay', CalendarMonthOutlined, tab('schedule'), can(updateExecutionGlobal), {
                read: readsEvent,
            }),
            area('results', WorkspacePremiumOutlined, tab('results'), can(updateResultGlobal), {
                read: readsEvent,
            }),
            area(
                'cash',
                ReceiptLongOutlined,
                tab('invoices'),
                any(can(readInvoiceGlobal), can(createInvoiceGlobal)),
            ),
        ],
        // Je Bereich ein Abschnitt mit dem Recht seines Abschnitts-Endpunkts (ADR-0119).
        {
            kind: 'sheet',
            sections: [
                section('planning', 'planning', can(updateCompetitionGlobal), 'competition'),
                section(
                    'registrations',
                    'registrations',
                    can(updateRegistrationGlobal),
                    'registration',
                ),
                section('raceDay', 'raceDay', can(updateExecutionGlobal), 'execution'),
                section('results', 'results', can(updateResultGlobal), 'result'),
                section('cash', 'cash', can(updateInvoiceGlobal), 'invoice'),
            ],
            device: 'raceDay',
        },
    ),
    app(
        'referee',
        SportsScoreOutlined,
        [
            area(
                'dashboard',
                DashboardOutlined,
                {kind: 'page', page: 'liveDashboard'},
                can(readLiveDashboardGlobal),
            ),
        ],
        // Prüfungsschweregrad je Wettkampf (UPDATE LIVE_DASHBOARD); „Dieses Gerät" bringt das
        // Dashboard selbst mit (Portal, siehe AppSettingsSheet).
        {
            kind: 'sheet',
            sections: [
                section('checks', 'dashboard', can(updateLiveDashboardGlobal), 'liveDashboard'),
            ],
            device: 'dashboard',
        },
    ),
    app(
        'timing',
        TimerOutlined,
        [
            // Keine Bereiche im Rahmen (Spec 5.2): zwei Arbeitsplätze, je nach Recht genau einer.
            // Der Leitstand schreibt in die Ergebnisse — Route und Server verlangen das Recht der
            // App, UPDATE TIMING (ADR-0117). Posten öffnen, teilen und die mobile Erfassung liegen
            // dort unter „Geräte“.
            area(
                'leitstand',
                MonitorHeartOutlined,
                {kind: 'workplace', workplace: 'leitstand'},
                can(updateTimingGlobal),
                {
                    also: [{segment: 'timing'}],
                },
            ),
            // Wer nur Posten besetzt (APP_TIMING ohne UPDATE TIMING): die Posten-Seite mit Erfassung
            // öffnen und dem Weg in die mobile Erfassung. Wer den Leitstand hat, findet dasselbe dort.
            area(
                'stations',
                PlaceOutlined,
                {kind: 'workplace', workplace: 'stations'},
                all(can(updateAppTimingGlobal), a => !a.checkPrivilege(updateTimingGlobal)),
                {
                    also: [{segment: 'timing'}],
                },
            ),
        ],
        // Eingerichtet wird im Leitstand (ADR-0118): Strecke, Abläufe, Profile, Grundlagen. Wer den
        // Leitstand bedient, richtet ein — Route und Server verlangen das Recht der App, UPDATE
        // TIMING (ADR-0117).
        {
            kind: 'target',
            target: {kind: 'workplace', workplace: 'leitstand', setup: true},
            visible: can(updateTimingGlobal),
        },
    ),
    app(
        'boards',
        ConnectedTvOutlined,
        [
            // Der Job Anzeigen bedient sie (UPDATE BOARD); der Sprecher liest sie (READ BOARD).
            area(
                'boards',
                ConnectedTvOutlined,
                {kind: 'page', page: 'info'},
                can(updateBoardGlobal),
                {
                    read: can(readBoardGlobal),
                },
            ),
        ],
        {
            kind: 'sheet',
            sections: [section('displays', 'boards', can(updateBoardGlobal), 'board')],
        },
    ),
    app('speaker', CampaignOutlined, [
        area(
            'speakerBoard',
            CampaignOutlined,
            {kind: 'workplace', workplace: 'speaker'},
            can(readBoardGlobal),
        ),
    ]),
    app(
        'livestream',
        LiveTvOutlined,
        [
            area(
                'director',
                VideocamOutlined,
                {kind: 'workplace', workplace: 'director'},
                can(readStreamGlobal),
                {
                    also: [{segment: 'streamPanel'}],
                },
            ),
        ],
        // Szenen und Grafiken richtet man in der Regie ein, neben der laufenden Vorschau
        // (ADR-0118); die eigene Szenen-Verwaltung gibt es nicht mehr.
        {
            kind: 'target',
            target: {kind: 'workplace', workplace: 'director', setup: true},
            visible: can(updateStreamGlobal),
        },
    ),
    app('helpers', GroupsOutlined, [
        area(
            'team',
            GroupsOutlined,
            tab('organization'),
            all(can(readEventGlobal), can(readUserGlobal)),
        ),
        area(
            'helperApp',
            PhoneAndroidOutlined,
            {kind: 'external', external: 'helperApp'},
            a => scanRightsOf(a.checkPrivilege).length > 0,
        ),
    ]),
    app(
        'material',
        SailingOutlined,
        [
            // READ MATERIAL OWN ist auch mit GLOBAL erfüllt (GLOBAL schließt OWN ein). Anbieter und
            // Ausrichter bedienen Anfragen und Zuteilung (ADR-0142, `arrangesMaterial`); die Schäden
            // liest der Ausrichter nur, und die Flotte gehört allein dem Anbieter.
            area(
                'requests',
                InboxOutlined,
                {kind: 'page', page: 'material', materialTab: 'requests'},
                any(can(readMaterialOwn), arrangesMaterial),
            ),
            area(
                'assignment',
                SwapHorizOutlined,
                {kind: 'page', page: 'material', materialTab: 'assignment'},
                any(can(readMaterialOwn), arrangesMaterial),
            ),
            area(
                'damages',
                WarningAmberOutlined,
                {kind: 'page', page: 'material', materialTab: 'damages'},
                can(readMaterialOwn),
                {read: arrangesMaterial},
            ),
            area(
                'fleet',
                DirectionsBoatOutlined,
                {kind: 'external', external: 'fleet'},
                can(readMaterialOwn),
            ),
        ],
        // Ein Einstieg für beide Seiten (ADR-0142): „Anbieter“ (einladen: UPDATE EVENT; der Anbieter
        // sieht dort seine Einladung und beantwortet sie) und „Bedarf und Angebote“ (der Anbieter
        // pflegt seine Angebote; Bedarf melden und die Vergabe schließen kann auch der Ausrichter).
        {
            kind: 'sheet',
            sections: [
                section(
                    'providers',
                    'requests',
                    can(updateEventGlobal),
                    'event',
                    undefined,
                    arrangesMaterial,
                ),
                section(
                    'offers',
                    'requests',
                    any(can(readMaterialOwn), arrangesMaterial),
                    'provider',
                ),
            ],
        },
    ),
    app('club', WorkspacesOutlined, [
        area('clubRegistration', AssignmentOutlined, tab('registrations'), clubRep, {
            also: [{segment: 'registration'}, {segment: 'register'}],
        }),
        area('clubParticipants', PeopleOutlined, tab('participants'), clubRep),
        area('clubCompetitions', EmojiEventsOutlined, tab('competitions'), clubRep, {
            also: [{segment: 'competition'}, {segment: 'eventDay'}],
        }),
        area(
            'clubInvoices',
            ReceiptLongOutlined,
            tab('invoices'),
            all(clubRep, a => a.getPrivilegeScope('READ', 'INVOICE') !== undefined),
        ),
        area('clubResults', WorkspacePremiumOutlined, tab('results'), clubRep),
    ]),
]

/** Höchstzahl Bereiche je App (Design 5.2). */
export const MAX_AREAS_PER_APP = 5

// --- Regeln -------------------------------------------------------------------------------------

/**
 * Die wählbaren Apps in Anzeigereihenfolge (ADR-0125): jede Kennung des Servers (`EventAppKey`)
 * genau einmal. Der Typ erzwingt die Vollständigkeit, `eventApps.test.ts` die Übereinstimmung mit dem
 * Verzeichnis. Die App „Verein" ist nicht wählbar.
 */
export const ACTIVATABLE_APPS = [
    'raceOffice',
    'referee',
    'timing',
    'boards',
    'speaker',
    'livestream',
    'helpers',
    'material',
] as const satisfies readonly EventAppKey[]

/** Immer aktiv: das Regattabüro (Design 5.4) und die Vereins-App. */
export const ALWAYS_ACTIVE_APPS: readonly EventAppId[] = ['raceOffice', 'club']

const isActivatable = (id: EventAppId): id is EventAppKey =>
    (ACTIVATABLE_APPS as readonly string[]).includes(id)

/**
 * Ob eine App in der Veranstaltung eingeschaltet ist (ADR-0125): Regattabüro und Verein immer, sonst
 * laut Auswahl der Veranstaltung; ohne Angabe (Backend vor C1) jede.
 */
export const isAppActive = (
    app: Pick<EventApp, 'id'>,
    access: Pick<EventAppAccess, 'activeApps'>,
): boolean =>
    ALWAYS_ACTIVE_APPS.includes(app.id) ||
    access.activeApps === undefined ||
    (isActivatable(app.id) && access.activeApps.includes(app.id))

/** Ob die App mit der Kennung `id` in der Veranstaltung eingeschaltet ist (für Spuren in anderen Apps). */
export const isAppIdActive = (
    id: EventAppId,
    access: Pick<EventAppAccess, 'activeApps'>,
): boolean => isAppActive({id}, access)

/**
 * Jobs, die zu genau einer wählbaren App gehören (`Job.kt`). Kopien tragen den Job-Schlüssel mit;
 * Jobs über mehrere Apps (Leitung, Wettkampfleitung, Meldestelle, Kasse) und eigene Rollen ohne Job
 * gehören keiner einzelnen App.
 */
const JOB_APPS: Readonly<Record<string, EventAppKey>> = {
    JUDGE: 'referee',
    TIMEKEEPER: 'timing',
    ANNOUNCER: 'speaker',
    STREAM_DIRECTOR: 'livestream',
    DISPLAYS: 'boards',
    HELPER_COORDINATION: 'helpers',
    HELPER_REQUIREMENTS: 'helpers',
    HELPER_ACCESS_PASS: 'helpers',
    HELPER_CHECK_IN: 'helpers',
    HELPER_CATERING: 'helpers',
    MATERIAL_PROVIDER: 'material',
}

/**
 * Gehört die Rolle zu einer App, die in der Veranstaltung abgeschaltet ist? Das Team bietet sie dann
 * nicht an und kennzeichnet vergebene (ADR-0125); ohne Auswahl (Ausrichter, Backend vor C1) nie.
 */
export const roleOfInactiveApp = (
    role: {job?: string},
    access: Pick<EventAppAccess, 'activeApps'>,
): boolean => {
    const app = role.job ? JOB_APPS[role.job] : undefined
    return app !== undefined && !isAppIdActive(app, access)
}

export type VisibleEventApp = EventApp & {visibleAreas: EventArea[]}

/** Die Apps, die eine Person in der Veranstaltung sieht, mit ihren sichtbaren Bereichen. */
export function visibleEventApps(access: EventAppAccess): VisibleEventApp[] {
    return EVENT_APPS.filter(a => isAppActive(a, access))
        .map(a => ({
            ...a,
            visibleAreas: a.areas.filter(ar => ar.visible(access) || (ar.read?.(access) ?? false)),
        }))
        .filter(a => a.visibleAreas.length > 0)
}

/** Sieht die Person den Bereich nur lesend (ohne Schreibknöpfe)? */
export const areaReadOnly = (ar: EventArea, access: EventAppAccess): boolean =>
    !ar.visible(access) && (ar.read?.(access) ?? false)

/** Hält die Person den Bereich schreibend? Grundlage von Einstieg (O2) und Weiterleitung. */
export const areaWritable = (ar: EventArea, access: EventAppAccess): boolean =>
    ar.visible(access) && (ar.writes?.(access) ?? true)

/** Ist die App für die Person reine Lesesicht? Dann kein Zahnrad, keine Weiterleitung. */
export const appReadOnly = (app: VisibleEventApp, access: EventAppAccess): boolean =>
    app.visibleAreas.every(ar => areaReadOnly(ar, access))

/** Bedient die Person den Bereich `areaId` der App (nicht bloß lesend)? */
const servesArea = (app: EventApp, areaId: EventAreaId, access: EventAppAccess): boolean =>
    app.areas.some(ar => ar.id === areaId && ar.visible(access))

/** Die Abschnitte „Für die Veranstaltung", die die Person sieht: die ihrer Bereiche. */
export const visibleSettingsSections = (
    app: EventApp,
    access: EventAppAccess,
): SettingsSection[] =>
    app.settings?.kind === 'sheet'
        ? app.settings.sections.filter(
              s =>
                  (servesArea(app, s.area, access) || (s.alsoSeenBy?.(access) ?? false)) &&
                  (s.see?.(access) ?? true),
          )
        : []

/** Darf die Person den Abschnitt ändern? Sonst Werte ohne Bedienelemente. */
export const settingsSectionEditable = (s: SettingsSection, access: EventAppAccess): boolean =>
    s.edit(access)

/** Sieht die Person „Dieses Gerät" der App? */
export const deviceSettingsVisible = (app: EventApp, access: EventAppAccess): boolean =>
    app.settings?.kind === 'sheet' &&
    app.settings.device !== undefined &&
    servesArea(app, app.settings.device, access)

/** Ob das Zahnrad der App für die Person erscheint: nie in einer reinen Lesesicht. */
export const appSettingsVisible = (app: EventApp, access: EventAppAccess): boolean => {
    const s = app.settings
    if (s === undefined || !app.areas.some(ar => ar.visible(access))) return false
    if (s.kind === 'target') return s.visible(access)
    return visibleSettingsSections(app, access).length > 0 || deviceSettingsVisible(app, access)
}

// --- Einstellungsseite (Spec 4.1/4.2) ------------------------------------------------------------

/**
 * Die Gruppe „Veranstaltung“: was die Veranstaltung als Ganzes ausmacht (bis E2 die Seite
 * „Veranstaltung einrichten“). Sehen darf sie, wer jene Seite öffnen durfte: wer die Veranstaltung
 * einrichtet (UPDATE EVENT, auch OWN) oder ihr Team sieht (READ STAFF, ADR-0124) – dann lesend.
 * Team nur mit READ STAFF. Die Anbieter stehen seit ADR-0142 in der Gruppe „Materialvermietung“.
 */
export type EventSetupSection = {
    id: 'basics' | 'publication' | 'apps' | 'team'
    labelKey: `settings.sections.${SettingsSectionId}`
    see: (access: EventAppAccess) => boolean
    edit: (access: EventAppAccess) => boolean
    readOnlyNoteKey: `settings.section.readOnlyBy.${ReadOnlyBy}`
}

const editsEvent: Rule = can(updateEventAnyScope)
const seesEventSetup: Rule = any(editsEvent, can(readStaffGlobal))

const setupSection = (
    id: EventSetupSection['id'],
    see: Rule,
    edit: Rule,
    by: ReadOnlyBy = 'event',
): EventSetupSection => ({
    id,
    labelKey: `settings.sections.${id}`,
    see,
    edit,
    readOnlyNoteKey: `settings.section.readOnlyBy.${by}`,
})

export const EVENT_SETUP_SECTIONS: readonly EventSetupSection[] = [
    setupSection('basics', seesEventSetup, editsEvent),
    setupSection('publication', seesEventSetup, editsEvent),
    setupSection('apps', seesEventSetup, editsEvent),
    setupSection('team', can(readStaffGlobal), can(updateStaffGlobal), 'staff'),
]

/** Wohin ein Eintrag „… einrichten ↗“ der Gruppe „Arbeitsplätze“ führt. */
export type SettingsWorkplace = 'leitstand' | 'director'

const isSettingsWorkplace = (w: EventWorkplace): w is SettingsWorkplace =>
    w === 'leitstand' || w === 'director'

export type SettingsNavEntry =
    | {kind: 'section'; id: SettingsSectionId; editable: boolean; readOnlyNoteKey?: string}
    | {kind: 'workplace'; workplace: SettingsWorkplace; labelKey: string}

export type SettingsNavGroup = {
    id: 'event' | EventAppId | 'workplaces' | 'device'
    labelKey: string
    entries: SettingsNavEntry[]
}

const sectionEntry = (
    id: SettingsSectionId,
    editable: boolean,
    readOnlyNoteKey: string,
): SettingsNavEntry =>
    editable ? {kind: 'section', id, editable} : {kind: 'section', id, editable, readOnlyNoteKey}

/**
 * Die Apps, deren „Dieses Gerät“ die Person sieht (heute der Reiter der Seitenfläche): Regattabüro
 * mit dem Renntag, Schiedsrichter mit dem Dashboard – nur aktivierte Apps.
 */
export const deviceSettingsApps = (access: EventAppAccess): EventAppId[] =>
    EVENT_APPS.filter(a => isAppActive(a, access) && deviceSettingsVisible(a, access)).map(
        a => a.id,
    )

/**
 * Die Navigation der Einstellungsseite: nur was die Person sieht, leere Gruppen fehlen. Reihenfolge:
 * Veranstaltung, die Apps mit Abschnitten (Reihenfolge des Verzeichnisses), Arbeitsplätze, Gerät.
 * Abschnitte einer App sieht, wer heute ihr Zahnrad mit diesem Abschnitt sah; „… einrichten ↗“, wer
 * heute das Zahnrad von Zeitnahme bzw. Livestream sah (UPDATE TIMING bzw. UPDATE STREAM).
 */
export function settingsNav(access: EventAppAccess): SettingsNavGroup[] {
    const groups: SettingsNavGroup[] = []
    const event = EVENT_SETUP_SECTIONS.filter(s => s.see(access)).map(s =>
        sectionEntry(s.id, s.edit(access), s.readOnlyNoteKey),
    )
    if (event.length > 0)
        groups.push({id: 'event', labelKey: 'settings.nav.groups.event', entries: event})
    const workplaces: SettingsNavEntry[] = []
    for (const a of EVENT_APPS) {
        if (!isAppActive(a, access)) continue
        if (a.settings?.kind === 'sheet') {
            const entries = visibleSettingsSections(a, access).map(s =>
                sectionEntry(s.id, settingsSectionEditable(s, access), s.readOnlyNoteKey),
            )
            if (entries.length > 0) groups.push({id: a.id, labelKey: a.nameKey, entries})
        } else if (
            a.settings?.kind === 'target' &&
            a.settings.target.kind === 'workplace' &&
            isSettingsWorkplace(a.settings.target.workplace) &&
            appSettingsVisible(a, access)
        ) {
            const workplace = a.settings.target.workplace
            workplaces.push({
                kind: 'workplace',
                workplace,
                labelKey: `settings.nav.workplaces.${workplace}`,
            })
        }
    }
    if (workplaces.length > 0)
        groups.push({
            id: 'workplaces',
            labelKey: 'settings.nav.groups.workplaces',
            entries: workplaces,
        })
    if (deviceSettingsApps(access).length > 0)
        groups.push({
            id: 'device',
            labelKey: 'settings.nav.groups.device',
            entries: [{kind: 'section', id: 'device', editable: true}],
        })
    return groups
}

/** Die Abschnitte der Navigation in Anzeigereihenfolge. */
export const visibleSettingsSectionIds = (access: EventAppAccess): SettingsSectionId[] =>
    settingsNav(access).flatMap(g => g.entries.flatMap(e => (e.kind === 'section' ? [e.id] : [])))

/**
 * Der Abschnitt, den die Seite zeigt: der verlangte, wenn die Person ihn sieht, sonst der erste
 * sichtbare; `null`, wenn sie keinen sieht (dann Übersicht bzw. Startseite).
 */
export function resolveSettingsSection(
    requested: unknown,
    access: EventAppAccess,
): SettingsSectionId | null {
    const sections = visibleSettingsSectionIds(access)
    const match = sections.find(s => s === requested)
    return match ?? sections[0] ?? null
}

/**
 * Das Zahnrad der Kopfleiste (Spec 4.1): in den Abschnitt des Bereichs, in dem man ist
 * (Regattabüro › Kasse → „Kasse“; bei mehreren den, den die Person ändert), sonst in den ersten
 * sichtbaren; sieht die Person nur Einträge
 * „… einrichten ↗“, auf die Übersicht. `null` ⇒ kein Zahnrad.
 */
export function settingsLinkFor(
    eventId: string,
    place: EventPlace | null,
    access: EventAppAccess,
): CrumbLink | null {
    const nav = settingsNav(access)
    if (nav.length === 0) return null
    const sections = visibleSettingsSectionIds(access)
    const settings = place?.app.settings
    // Mehrere Abschnitte am selben Bereich (Materialvermietung): zuerst der, den die Person ändert –
    // der Anbieter landet in „Bedarf und Angebote“, nicht in der Liste, die er nur liest.
    const ofApp =
        settings?.kind === 'sheet' ? settings.sections.filter(s => sections.includes(s.id)) : []
    const ofAreaAll = place?.area ? ofApp.filter(s => s.area === place.area?.id) : []
    const ofArea = (ofAreaAll.find(s => s.edit(access)) ?? ofAreaAll[0])?.id
    // Ein Bereich ohne eigenen Abschnitt (Zuteilung, Schäden): der Abschnitt der App, den die Person
    // ändert, statt des ersten sichtbaren.
    const section = ofArea ?? ofApp.find(s => s.edit(access))?.id ?? sections[0]
    return section === undefined
        ? {to: '/event/$eventId/settings', params: {eventId}}
        : {to: '/event/$eventId/settings/$section', params: {eventId, section}}
}

const areaMatches = (ar: EventArea): AreaMatch[] => {
    const own: AreaMatch[] = []
    const target = ar.target
    if (target.kind === 'tab') {
        for (const view of ar.views ?? [target.tab]) own.push({segment: null, tab: view})
    } else if (target.kind === 'page') {
        own.push({segment: target.page, tab: target.materialTab})
    }
    return [...own, ...(ar.also ?? [])]
}

const matchesLocation = (m: AreaMatch, loc: Pick<EventLocation, 'segment' | 'tab'>): boolean =>
    m.segment === loc.segment && (m.tab === undefined || m.tab === (loc.tab ?? undefined))

const settingsMatches = (app: EventApp, loc: Pick<EventLocation, 'segment' | 'tab'>): boolean => {
    const s = app.settings
    if (s?.kind !== 'target') return false
    const t = s.target
    if (t.kind === 'tab') return loc.segment === null && loc.tab === t.tab
    if (t.kind === 'page') return loc.segment === t.page && loc.tab === (t.materialTab ?? null)
    return false
}

export type EventPlace = {
    app: VisibleEventApp
    /** `null` auf einer Seite der App ohne eigenen Bereich (Einstellungen hinter dem Zahnrad). */
    area: EventArea | null
}

/**
 * Welche App und welcher Bereich an einer Adresse offen ist: die erste sichtbare App, deren
 * sichtbarer Bereich (oder deren Zahnrad-Ziel) die Adresse trägt. `null` auf der Startseite, bei
 * unbekannten oder nicht erlaubten Reitern und auf Seiten ohne App.
 *
 * Auf der Material-Seite fällt ein fehlender oder unbekannter Reiter auf „Anfragen".
 */
export function locateInEvent(
    loc: Pick<EventLocation, 'segment' | 'tab'>,
    access: EventAppAccess,
): EventPlace | null {
    const normalized =
        loc.segment === 'material'
            ? {segment: 'material', tab: isMaterialTab(loc.tab) ? loc.tab : 'requests'}
            : loc
    if (normalized.segment === null && !isEventTabKey(normalized.tab)) return null
    for (const a of visibleEventApps(access)) {
        const ar = a.visibleAreas.find(x =>
            areaMatches(x).some(m => matchesLocation(m, normalized)),
        )
        if (ar) return {app: a, area: ar}
        if (appSettingsVisible(a, access) && settingsMatches(a, normalized)) {
            return {app: a, area: null}
        }
    }
    return null
}

/**
 * Gehört die Adresse zu einer App, die die Person sähe, die aber in der Veranstaltung abgeschaltet ist?
 * Dann diese App (der Rahmen zeigt statt der Seite „nicht aktiviert", ADR-0125), sonst `null`. Eine
 * Adresse, die eine aktive App trägt (gemeinsame Reiter wie Wettkämpfe), gehört nie dazu.
 */
export function inactiveAppAt(
    loc: Pick<EventLocation, 'segment' | 'tab'>,
    access: EventAppAccess,
): EventApp | null {
    if (access.activeApps === undefined || locateInEvent(loc, access) !== null) return null
    const located = locateInEvent(loc, {...access, activeApps: undefined})
    if (located === null || isAppActive(located.app, access)) return null
    return EVENT_APPS.find(a => a.id === located.app.id) ?? null
}

/**
 * Der Reiter, den die Veranstaltungsseite zeigt, oder `null` für die Startseite: ein unbekannter
 * oder nicht erlaubter Reiter (auch die alten `general` und `betrieb`) landet auf der Startseite.
 */
export const resolveEventTab = (requested: unknown, access: EventAppAccess): EventTabKey | null =>
    isEventTabKey(requested) && locateInEvent({segment: null, tab: requested}, access) !== null
        ? requested
        : null

/**
 * Das Einstiegsziel einer App: der erste Bereich, den die Person schreibend hält (O2: die Kasse
 * landet in „Kasse", nicht in „Meldungen"), sonst — in einer reinen Lesesicht — ihre häufigste
 * Handlung (`appPrimaryArea`). Unter den schreibend gehaltenen gewinnt ein Bereich im Rahmen
 * (Reiter oder Unterseite) vor einem Arbeitsplatz vor einer fremden Oberfläche (App-Umschalter; die
 * Startseite leitet nie in eine fremde Oberfläche weiter, siehe `startPageRedirect`).
 */
export function appEntryArea(app: VisibleEventApp, access: EventAppAccess): EventArea {
    const rank = (t: AreaTarget) =>
        t.kind === 'tab' || t.kind === 'page' ? 0 : t.kind === 'workplace' ? 1 : 2
    const writable = app.visibleAreas.filter(ar => areaWritable(ar, access))
    if (writable.length === 0) return appPrimaryArea(app, access)
    return [...writable].sort((x, y) => rank(x.target) - rank(y.target))[0]
}

/**
 * Wohin die Startseite führt: wer genau eine App bedient, landet in ihr (`area`), sonst bleibt die
 * Startseite (`null`). Eine reine Lesesicht zählt nicht mit (ADR-0114): Der Schiedsrichter landet
 * weiter im Dashboard, obwohl er das Regattabüro lesend sieht. Wer nur Lesesichten hat und davon
 * genau eine (nur READ EVENT), landet in ihr.
 *
 * Nicht in eine fremde Oberfläche: Die Helfer-App ist eine eigene PWA mit eigener Sitzung. Eine
 * Weiterleitung dorthin endete für eine reine Helfer-Rolle an deren Anmeldemaske, und jedes `/`
 * warf sie erneut aus der Verwaltung. Die Startseite zeigt die App mit ihrem Knopf (neues Fenster).
 */
export function startPageRedirect(access: EventAppAccess): EventArea | null {
    const apps = visibleEventApps(access)
    const served = apps.filter(a => !appReadOnly(a, access))
    const candidates = served.length > 0 ? served : apps
    if (candidates.length !== 1) return null
    const entry = appEntryArea(candidates[0], access)
    return entry.target.kind === 'external' ? null : entry
}

/**
 * Die häufigste Handlung je App für die Startseite (Design 5.3): der erste sichtbare Bereich in
 * dieser Reihenfolge. Am Renntag zählt der Renntag, in der Zeitnahme der Leitstand, im Livestream
 * die Regie.
 */
const PRIMARY_ORDER: Record<EventAppId, readonly EventAreaId[]> = {
    raceOffice: ['raceDay', 'registrations', 'cash', 'planning', 'results'],
    referee: ['dashboard'],
    timing: ['leitstand', 'stations'],
    boards: ['boards'],
    speaker: ['speakerBoard'],
    livestream: ['director'],
    helpers: ['team', 'helperApp'],
    material: ['requests', 'assignment', 'damages', 'fleet'],
    club: [
        'clubRegistration',
        'clubParticipants',
        'clubCompetitions',
        'clubInvoices',
        'clubResults',
    ],
}

/** Regattabüro in der Vorbereitung: Planung bzw. Meldungen vor dem Renntag (R-2). */
const RACE_OFFICE_ORDER: Record<RaceOfficePhase, readonly EventAreaId[]> = {
    planning: ['planning', 'registrations', 'cash', 'raceDay', 'results'],
    registration: ['registrations', 'planning', 'cash', 'raceDay', 'results'],
    raceDay: PRIMARY_ORDER.raceOffice,
}

export function appPrimaryArea(
    app: VisibleEventApp,
    access: EventAppAccess,
    /** Nur Regattabüro: Abschnitt der Veranstaltung; ohne Angabe gilt der Renntag. */
    phase?: RaceOfficePhase,
): EventArea {
    const order =
        app.id === 'raceOffice' && phase ? RACE_OFFICE_ORDER[phase] : PRIMARY_ORDER[app.id]
    const ordered = order
        .map(id => app.visibleAreas.find(ar => ar.id === id))
        .filter((ar): ar is EventArea => ar !== undefined)
    // Erst was die Person bedient (die Kasse: „Kasse", nicht der lesend sichtbare Renntag).
    return ordered.find(ar => areaWritable(ar, access)) ?? ordered[0] ?? app.visibleAreas[0]
}

/** Die sichtbaren Unteransichten eines Bereichs (mehr als eine ⇒ Reiter im Bereich). */
export const areaViews = (ar: EventArea): readonly EventTabKey[] =>
    ar.target.kind === 'tab' ? (ar.views ?? [ar.target.tab]) : []

/** Öffnet das Ziel ein neues Fenster? Nur die Helfer-App (eigene PWA mit eigener Sitzung). */
export const opensNewWindow = (target: AreaTarget): boolean =>
    target.kind === 'external' && target.external !== 'fleet'

/** Muss die Veranstaltung vor dem Sprung ins Gedächtnis der Helfer-App? */
export const carriesEventToHelperApp = (target: AreaTarget): boolean =>
    target.kind === 'external' &&
    (target.external === 'helperApp' || target.external === 'mobileCapture')

/**
 * Was beim Wechsel zwischen Bereichen aus der aktuellen Adresse mitreist: der gewählte
 * Materialanbieter (`?provider=`) eines Kontos ohne eigene Anbieter-Zuordnung — sonst müsste es
 * bei jedem Bereich der Materialvermietung und in der Flotte neu wählen.
 */
export type AreaCarry = {provider?: string}

/** Liest das Mitreisende aus der Search der aktuellen Adresse. */
export const areaCarryFrom = (search: Record<string, unknown> | undefined): AreaCarry =>
    typeof search?.provider === 'string' && search.provider !== ''
        ? {provider: search.provider}
        : {}

/** Router-Link eines Ziels. */
export function areaLink(eventId: string, target: AreaTarget, carry: AreaCarry = {}): CrumbLink {
    const provider = carry.provider !== undefined ? {provider: carry.provider} : {}
    switch (target.kind) {
        case 'tab':
            return {to: '/event/$eventId', params: {eventId}, search: {tab: target.tab}}
        case 'page':
            switch (target.page) {
                case 'liveDashboard':
                    return {to: '/event/$eventId/liveDashboard', params: {eventId}}
                case 'info':
                    return {to: '/event/$eventId/info', params: {eventId}}
                case 'material':
                    return {
                        to: '/event/$eventId/material',
                        params: {eventId},
                        search: {tab: target.materialTab, ...provider},
                    }
            }
            break
        case 'workplace':
            switch (target.workplace) {
                case 'leitstand':
                    return {
                        to: '/event/$eventId/timing/leitstand',
                        params: {eventId},
                        ...(target.setup ? {search: {setup: 'course'}} : {}),
                    }
                case 'director':
                    return {
                        to: '/event/$eventId/streamPanel',
                        params: {eventId},
                        ...(target.setup ? {search: {setup: 'scene'}} : {}),
                    }
                case 'stations':
                    return {to: '/event/$eventId/timing/stations', params: {eventId}}
                case 'speaker':
                    return {to: '/speaker/event/$eventId', params: {eventId}}
            }
            break
        case 'external':
            switch (target.external) {
                case 'helperApp':
                    return {to: '/app'}
                case 'mobileCapture':
                    return {to: '/app/timing'}
                case 'fleet':
                    return {to: '/material/fleet', search: provider}
            }
    }
}

/** Link auf die Startseite der Veranstaltung. */
export const startPageLink = (eventId: string): CrumbLink => ({
    to: '/event/$eventId',
    params: {eventId},
})

/**
 * Wohin der Wechsel in eine andere Veranstaltung führt: in denselben Bereich derselben App, wenn
 * man in einem war (die Sichtbarkeit hängt an den Rechten, nicht an der Veranstaltung), sonst auf
 * deren Startseite. Die Zahnrad-Seiten führen auf die Startseite.
 */
export const switchEventLink = (eventId: string, place: EventPlace | null): CrumbLink =>
    place?.area ? areaLink(eventId, place.area.target) : startPageLink(eventId)

/**
 * Wo die Posten der Veranstaltung für die Person liegen (Spec 5.2): im Leitstand unter „Geräte“
 * (UPDATE TIMING), sonst auf der Posten-Seite (APP_TIMING); ohne sichtbare Zeitnahme die Startseite.
 * Ziel der alten Adresse `?tab=stations` und von „Zurück“ auf dem Erfassungsboard.
 */
export function timingStationsLink(eventId: string, access: EventAppAccess): CrumbLink {
    const timing = visibleEventApps(access).find(a => a.id === 'timing')
    if (timing === undefined) return startPageLink(eventId)
    const entry = appEntryArea(timing, access)
    const link = areaLink(eventId, entry.target)
    return entry.id === 'leitstand' ? {...link, search: {tab: 'devices'}} : link
}

/** Der Arbeitsplatz eines Ziels, sonst `null`. */
export const workplaceOf = (target: AreaTarget): EventWorkplace | null =>
    target.kind === 'workplace' ? target.workplace : null

/**
 * Wie ein Weg in einen Bereich heißt: ein Arbeitsplatz mit seinem eigenen Namen („Sprecher“ statt
 * „Sprecher-Board“), jeder andere Bereich mit seinem Namen im App-Verzeichnis.
 */
export const areaNameKey = (area: Pick<EventArea, 'labelKey' | 'target'>) => {
    const workplace = workplaceOf(area.target)
    return workplace === null ? area.labelKey : WORKPLACE_NAME_KEYS[workplace]
}

export type AppSwitcherEntries = {
    /** Apps mit Bereichen im Rahmen (oder fremden Oberflächen) und ihr Einstieg dort. */
    apps: {app: VisibleEventApp; entry: EventArea}[]
    /** Die Arbeitsplätze unter der Trennlinie „In eigenem Fenster“, in der Reihenfolge der Apps. */
    workplaces: {app: VisibleEventApp; area: EventArea; workplace: EventWorkplace}[]
}

/**
 * Die Einträge des App-Umschalters (Spec 5.1): oben jede App, die einen Bereich außerhalb der
 * Arbeitsplätze hat, mit ihrem Einstieg unter diesen Bereichen; darunter jeder sichtbare
 * Arbeitsplatz für sich. Eine App, die nur aus einem Arbeitsplatz besteht (Sprecher, Livestream),
 * steht nur unten.
 */
export function appSwitcherEntries(access: EventAppAccess): AppSwitcherEntries {
    const apps: AppSwitcherEntries['apps'] = []
    const workplaces: AppSwitcherEntries['workplaces'] = []
    for (const app of visibleEventApps(access)) {
        const inFrame = app.visibleAreas.filter(ar => workplaceOf(ar.target) === null)
        if (inFrame.length > 0) {
            apps.push({app, entry: appEntryArea({...app, visibleAreas: inFrame}, access)})
        }
        for (const area of app.visibleAreas) {
            const workplace = workplaceOf(area.target)
            if (workplace !== null) workplaces.push({app, area, workplace})
        }
    }
    return {apps, workplaces}
}

/**
 * Der Arbeitsplatz, in den die Startseite die Person schickt (`startPageRedirect`), sonst `null`.
 * Wer nur ihn bedient, öffnet ihn im selben Fenster und sieht dort statt „Schließen“ das
 * Konto-Menü (Spec 5.1, 5.3).
 */
export const soleWorkplace = (access: EventAppAccess): EventWorkplace | null => {
    const entry = startPageRedirect(access)
    return entry === null ? null : workplaceOf(entry.target)
}

// --- Adresse lesen ------------------------------------------------------------------------------

const trimSlashes = (s: string) => s.replace(/^\/+|\/+$/g, '')

const tabFromSearch = (search: string | Record<string, unknown> | undefined): string | null => {
    if (search === undefined) return null
    const raw =
        typeof search === 'string'
            ? new URLSearchParams(search.startsWith('?') ? search.slice(1) : search).get('tab')
            : search.tab
    return typeof raw === 'string' && raw !== '' ? raw : null
}

/**
 * Ob und wo eine Adresse in einer Veranstaltung liegt (`/event/$eventId[/…][?tab=…]`). Außerhalb
 * (`/event`, `/results/event/…`, `/speaker/event/…`) und auf der Stream-Bühne
 * (`/event/$eventId/stream/$sceneId`, eine Geräte-Seite ohne Rahmen) `null`.
 *
 * @param pathname `useLocation().pathname`; der Router führt den `basepath` mit, deshalb übergeben.
 */
export function eventLocation(
    pathname: string,
    search?: string | Record<string, unknown>,
    basepath: string = '/',
): EventLocation | null {
    const base = trimSlashes(basepath)
    let path = trimSlashes(pathname)
    if (base !== '') {
        if (path === base) path = ''
        else if (path.startsWith(base + '/')) path = path.slice(base.length + 1)
        else return null
    }
    const segments = path.split('/').filter(s => s !== '')
    if (segments[0] !== 'event' || segments.length < 2) return null
    const segment = segments[2] ?? null
    if (segment === 'stream') return null
    return {eventId: decodeURIComponent(segments[1]), segment, tab: tabFromSearch(search)}
}
