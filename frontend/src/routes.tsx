import {canRegisterClub} from '@contexts/user/scopeUser.ts'
import {ComponentType, lazy, useEffect} from 'react'
import {parsePersonSearch} from '@components/personLink/personLinkLogic.ts'
import {scopeUserOutside, scopeUserToEvent} from '@contexts/user/scopeUser.ts'
import {
    createRootRouteWithContext,
    createRoute,
    createRouter,
    lazyRouteComponent,
    ParsedLocation,
    redirect,
    SearchSchemaInput,
    useNavigate,
} from '@tanstack/react-router'
import {AuthenticatedUser, User, useUser} from './contexts/user/UserContext.ts'
import {Action, Privilege, Resource, Scope} from './api'
import {
    readInvoiceGlobal,
    readAdministrationConfigGlobal,
    readBoardGlobal,
    readEventGlobal,
    readMaterialGlobal,
    readMaterialOwn,
    readRoleGlobal,
    readUserGlobal,
    updateAppTimingGlobal,
    updateTemplateGlobal,
    readTemplateGlobal,
    updateTimingGlobal,
    readLiveDashboardGlobal,
    readStreamGlobal,
    readStaffGlobal,
    readWebDavGlobal,
    updateRegistrationGlobal,
} from './authorization/privileges.ts'
import {
    deviceSessionForEvent,
    deviceSessionForStation,
    readTokenFromLocation,
    writeDeviceSession,
} from './utils/timing/deviceSession.ts'
import {writeBoardDeviceToken} from './utils/board/deviceToken.ts'
import {writeStreamSceneDeviceToken} from './utils/stream/sceneToken.ts'
import {
    validateAdministrationSearch,
    validateEventIndexSearch,
    validateEventSettingsSearch,
} from './utils/navigation/searchParams.ts'
import {validateCompetitionSearch} from './pages/event/competitionPageLogic.ts'
import type {ClubTab} from './pages/club/ClubsPage.tsx'
import {
    validateMaterialEventSearch,
    validateMaterialProviderSearch,
} from './pages/material/materialDashboardLogic.ts'
import {
    legacyConfigTarget,
    validateOfficeTemplatesSearch,
} from './pages/organizer/organizerTemplatesLogic.ts'
import {readRememberedEvent} from './components/qrApp/appMemory.ts'
import {browserStore, readLastEvent} from './utils/navigation/lastEvent.ts'
import {startPageRedirect, timingStationsLink} from './pages/event/eventApps.ts'
import {useWorkplaceClose} from '@components/workplace/useWorkplaceClose.ts'
import {legacySettingsRedirect, settingsSectionLink} from './pages/event/eventSettingsPageLogic.ts'
import {parseLeitstandSetup} from './components/timing/leitstand/setup/leitstandSetup.ts'
import {parseLeitstandTab} from './components/timing/leitstand/leitstandTabs.ts'
import {scanRightsOf} from './components/qrApp/appAccess.ts'
import {parseResultsTabSearch} from './pages/results/resultsTab.ts'
import {Outlet} from '@tanstack/react-router'
import {i18nReady} from './i18n/config.ts'
import i18next from 'i18next'
import {enqueueSnackbar} from 'notistack'
import {loadChunk} from './utils/chunkReload.ts'
import NotFoundPage from './pages/NotFoundPage.tsx'
import {startTarget} from '@components/dashboard/accountStartLogic.ts'
import RouteErrorPage, {
    DisplayRouteError,
    RoutePending,
    SilentRouteError,
} from './pages/RouteErrorPage.tsx'

// --- Code-Splitting ---------------------------------------------------------------------------
//
// Jede Seite und jedes Layout ist ein eigenes Stück, das erst geladen wird, wenn seine Route
// gebraucht wird: Eine OBS-Quelle oder ein Board lädt so nicht die Verwaltung mit, und pdf.js,
// Kalender und QR-Scanner landen nur in den Stücken der Seiten, die sie verwenden. Der
// Router lädt die Stücke aller getroffenen Routen parallel zu `beforeLoad`/`loader`; bis dahin
// zeigt er `RoutePending`. Nach einem Deployment fehlende alte Stücke fängt `loadChunk` ab
// (einmaliges Neuladen mit Schleifenschutz, siehe utils/chunkReload.ts).

const lazyPage = <T extends {default: unknown}>(importer: () => Promise<T>) =>
    lazyRouteComponent(() => loadChunk(importer))

// Seiten, die eine Routen-Hülle mit Props versorgt (Parameter, Rückwege): React.lazy plus
// `preload`. `withPreload` reicht das an die Hülle weiter, damit der Router das Stück trotzdem
// schon während `beforeLoad` holt statt erst beim Rendern.
type Preloadable = {preload: () => Promise<unknown>}

const lazyWithPreload = <P extends object>(
    importer: () => Promise<{default: ComponentType<P>}>,
) => {
    const load = () => loadChunk(importer)
    return Object.assign(lazy(load), {preload: load})
}

const withPreload = <C extends object>(page: Preloadable, component: C) =>
    Object.assign(component, {preload: () => page.preload().then(() => undefined)})

// Die Konstanten unten sind Komponenten in einer Datei, die auch Routen exportiert. Fast Refresh
// lädt routes.tsx deshalb ohnehin komplett neu; die Seiten selbst bleiben HMR-fähig.
/* eslint-disable react-refresh/only-export-components */
import ThemeScopeRoot from './contexts/theme/ThemeScopeRoot.tsx'
const RootLayout = lazyPage(() => import('./layouts/RootLayout.tsx'))
const LoginPage = lazyPage(() => import('./pages/user/LoginPage.tsx'))
const UsersPage = lazyPage(() => import('./pages/user/UsersPage.tsx'))
const UserPage = lazyPage(() => import('./pages/user/UserPage.tsx'))
const EventsPage = lazyPage(() => import('./pages/event/EventsPage.tsx'))
const EventPage = lazyPage(() => import('./pages/event/EventPage.tsx'))
const EventSettingsPage = lazyPage(() => import('./pages/event/EventSettingsPage.tsx'))
const CompetitionPage = lazyPage(() => import('./pages/event/CompetitionPage.tsx'))
const EventDayPage = lazyPage(() => import('./pages/event/EventDayPage.tsx'))
const EventInfoPage = lazyPage(() => import('./pages/event/EventInfoPage.tsx'))
const AthleteBoardPage = lazyPage(() => import('./pages/event/AthleteBoardPage.tsx'))
const BoardDisplayPage = lazyPage(() => import('./pages/event/BoardDisplayPage.tsx'))
const StreamScenePage = lazyPage(() => import('./pages/event/StreamScenePage.tsx'))
const StreamDirectorPage = lazyWithPreload(() => import('./pages/event/StreamDirectorPage.tsx'))
const LiveDashboardPage = lazyWithPreload(() => import('./pages/event/LiveDashboardPage.tsx'))
const RegistrationPage = lazyPage(() => import('./pages/user/RegistrationPage.tsx'))
const ResetPasswordPage = lazyPage(() => import('./pages/user/resetPassword/ResetPasswordPage.tsx'))
const InitResetPasswordPage = lazyPage(
    () => import('./pages/user/resetPassword/InitResetPasswordPage.tsx'),
)
const VerifyRegistrationPage = lazyPage(() => import('./pages/user/VerifyRegistrationPage.tsx'))
const ClubsPage = lazyPage(() => import('./pages/club/ClubsPage.tsx'))
const ClubPage = lazyPage(() => import('./pages/club/ClubPage.tsx'))
const EventRegistrationCreatePage = lazyPage(
    () => import('./pages/eventRegistration/EventRegistrationCreatePage.tsx'),
)
const AcceptInvitationPage = lazyPage(() => import('./pages/user/AcceptInvitationPage.tsx'))
const ConfirmPersonLinkPage = lazyPage(() => import('./pages/user/ConfirmPersonLinkPage.tsx'))
const ClaimMaterialProviderPage = lazyPage(
    () => import('./pages/material/ClaimMaterialProviderPage.tsx'),
)
const Dashboard = lazyPage(() => import('./pages/Dashboard.tsx'))
const OrganizerLandingPage = lazyPage(() => import('./pages/organizer/OrganizerLandingPage.tsx'))
const OrganizerSettingsPage = lazyPage(() => import('./pages/organizer/OrganizerSettingsPage.tsx'))
const OrganizerAppearancePage = lazyPage(
    () => import('./pages/organizer/OrganizerAppearancePage.tsx'),
)
const OrganizerMailsPage = lazyPage(() => import('./pages/organizer/OrganizerMailsPage.tsx'))
const OrganizerAreaLayout = lazyPage(() => import('./pages/organizer/OrganizerAreaLayout.tsx'))
const OrganizerMembersPage = lazyPage(() => import('./pages/organizer/OrganizerMembersPage.tsx'))
const OrganizerTemplatesPage = lazyPage(
    () => import('./pages/organizer/OrganizerTemplatesPage.tsx'),
)
const OrganizerTimingTemplatesPage = lazyPage(
    () => import('./pages/organizer/OrganizerTimingTemplatesPage.tsx'),
)
const OrganizerHelperTemplatesPage = lazyPage(
    () => import('./pages/organizer/OrganizerHelperTemplatesPage.tsx'),
)
const OrganizerDataPage = lazyPage(() => import('./pages/organizer/OrganizerDataPage.tsx'))
const PlatformOrganizersPage = lazyPage(() => import('./pages/platform/PlatformOrganizersPage.tsx'))
const StructurePage = lazyPage(() => import('./pages/structure/StructurePage.tsx'))
const LandingPage = lazyPage(() => import('./pages/LandingPage.tsx'))
const AppLayout = lazyPage(() => import('./layouts/AppLayout.tsx'))
const AppLoginPage = lazyPage(() => import('./pages/app/AppLoginPage.tsx'))
const AppEntryPage = lazyPage(() => import('./pages/app/AppEntryPage.tsx'))
const EventChoicePage = lazyPage(() => import('./pages/app/EventChoicePage.tsx'))
const WorldsPage = lazyPage(() => import('./pages/app/WorldsPage.tsx'))
const ScanPage = lazyPage(() => import('./pages/app/ScanPage.tsx'))
const MyAssignmentsPage = lazyPage(() => import('./pages/app/MyAssignmentsPage.tsx'))
const ScanResultPage = lazyPage(() => import('./pages/app/ScanResultPage.tsx'))
const SettingsPage = lazyPage(() => import('./pages/app/SettingsPage.tsx'))
const ForbiddenPage = lazyPage(() => import('./pages/app/ForbiddenPage.tsx'))
const AppHelpPage = lazyPage(() => import('./pages/app/AppHelpPage.tsx'))
const AppDashboardPage = lazyPage(() => import('./pages/app/AppDashboardPage.tsx'))
const EventRegistrationPage = lazyPage(
    () => import('./pages/eventRegistration/EventRegistrationPage.tsx'),
)
const InvoicesPage = lazyPage(() => import('./pages/InvoicePage.tsx'))
const ResultsPage = lazyPage(() => import('./pages/results/ResultsPage.tsx'))
const SelectResultsEventPage = lazyPage(() => import('./pages/results/SelectResultsEventPage.tsx'))
const ResultsQrCodePage = lazyPage(() => import('./pages/results/ResultsQrCodePage.tsx'))
const ResultsLayout = lazyPage(() => import('./layouts/ResultsLayout.tsx'))
const AdministrationPage = lazyPage(() => import('./pages/AdministrationPage.tsx'))
const ChallengePage = lazyPage(() => import('./pages/challenge/ChallengePage.tsx'))
const TimingStationSelectPage = lazyPage(() => import('./pages/app/TimingStationSelectPage.tsx'))
const TimingBoardPage = lazyWithPreload(() => import('./pages/app/TimingBoardPage.tsx'))
const TimingLeitstandPage = lazyWithPreload(() => import('./pages/app/TimingLeitstandPage.tsx'))
const TimingStationsPage = lazyWithPreload(() => import('./pages/timing/TimingStationsPage.tsx'))
const TimingStartDisplayPage = lazyWithPreload(
    () => import('./pages/app/TimingStartDisplayPage.tsx'),
)
const SpeakerBoardPage = lazyPage(() => import('./pages/speaker/SpeakerBoardPage.tsx'))
const SelectSpeakerEventPage = lazyPage(() => import('./pages/speaker/SelectSpeakerEventPage.tsx'))
const SelectMaterialEventPage = lazyPage(
    () => import('./pages/material/SelectMaterialEventPage.tsx'),
)
const MaterialDashboardPage = lazyPage(() => import('./pages/material/MaterialDashboardPage.tsx'))
const MaterialFleetPage = lazyPage(() => import('./pages/material/MaterialFleetPage.tsx'))
const MaterialAdminPage = lazyPage(() => import('./pages/material/MaterialAdminPage.tsx'))
/* eslint-enable react-refresh/only-export-components */

/**
 * Eine Seite, für die dem Konto das Recht fehlt (Befund N-19 vom 21.12.2026): Die Wächter leiteten
 * ohne ein Wort zur Übersicht um, und wer einem Link aus einer Mail oder vom Kollegen folgte, hielt
 * das für einen Fehler der Seite. Die Umleitung bleibt, dazu kommt ein Satz. Wächter laufen nur bei
 * echter Navigation (kein Vorladen), der Satz erscheint also nie beim bloßen Überfahren eines Links.
 */
const missingRight = () => {
    enqueueSnackbar(i18next.t('common.error.missingRight'), {
        variant: 'warning',
        preventDuplicate: true,
        autoHideDuration: 12_000,
    })
    return redirect({to: '/dashboard'})
}

const checkAuth = (context: User, location: ParsedLocation, privilege?: Privilege) => {
    if (!context.loggedIn) {
        throw redirect({to: '/login', search: {redirect: location.href}})
    }
    if (privilege && !context.checkPrivilege(privilege)) {
        throw missingRight()
    }
}

const checkAuthWith = (
    context: User,
    location: ParsedLocation,
    action: Action,
    resource: Resource,
    f: (authenticated: AuthenticatedUser, scope: Scope) => boolean,
) => {
    if (!context.loggedIn) {
        throw redirect({to: '/login', search: {redirect: location.href}})
    }
    const scope = context.getPrivilegeScope(action, resource)
    if (!scope || !f(context, scope)) {
        throw missingRight()
    }
}

const checkAuthApp = (context: User) => {
    if (!context.loggedIn) {
        throw redirect({to: '/app/login'})
    }
}

// Vollbild-Anzeigen ohne Bedienung (Boards, Stream-Bühne, Zeitnahme-Bildschirme):
// `RoutePending` zeigt dort keinen Kreisel, Fehler laufen über `DisplayRouteError` bzw. auf der
// Bühne über `SilentRouteError` - nie eine Fehlerbox im Bild, stattdessen ein stiller Neuversuch.
const displayRoute = {
    staticData: {quietDisplay: true},
    errorComponent: DisplayRouteError,
} as const

// Der Router mischt beim erneuten Betreten einer Route deren letztes beforeLoad-Ergebnis
// in den Kontext. Die Sitzung deshalb separat führen. Keine Verengung überschreibt sie,
// auch wenn die vorige Ansicht noch anonym oder bei einem anderen Ausrichter war.
export const rootRoute = createRootRouteWithContext<{sessionUser: User}>()({
    beforeLoad: ({context}) => context.sessionUser,
    // Meldet dem ThemeProvider den Kontext der Seite (Erscheinungsbild des Ausrichters, ADR-0126).
    component: ThemeScopeRoot,
    // Die Startsprache kommt als eigenes Stück (siehe i18n/config.ts). Bis sie da ist, rendert
    // keine Seite - sonst blitzte jede deutsche Sitzung kurz englisch auf. Die Seiten-Stücke lädt
    // der Router währenddessen parallel.
    loader: () => i18nReady.then(() => undefined),
    staleTime: Infinity,
})

export const mainLayoutRoute = createRoute({
    getParentRoute: () => rootRoute,
    id: 'main-layout',
    component: RootLayout,
    // Rechte aus den Zuweisungen (ADR-0124): Im Rahmen prüfen alle Guards im Kontext des Ausrichters
    // (Verwaltung); `eventRoute` verengt darunter auf die Veranstaltung.
    beforeLoad: ({context}) => scopeUserOutside(context.sessionUser),
})

// Hilfe-Zentrum (ADR-0136): ohne Anmeldung erreichbar, dann im öffentlichen Rahmen.
const HelpCenterPage = lazyPage(() => import('./learn/help/HelpCenter.tsx'))

const helpHomeRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'help',
    component: HelpCenterPage,
})

const helpRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'help/$topic',
    component: HelpCenterPage,
})

export const mobileRoute = createRoute({
    getParentRoute: () => rootRoute,
    id: 'mobile',
    component: ResultsLayout,
})

export const indexRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: '/',
    component: LandingPage,
    // Angemeldet geht es in die zuletzt geöffnete Veranstaltung (je Gerät gemerkt), sonst in die
    // Liste. Ob die gemerkte Veranstaltung noch sichtbar ist, prüft die Veranstaltungsseite beim
    // Laden: Bei 403/404 vergisst sie sie und leitet in die Liste (ADR-0112).
    // Ein Konto ohne Verwaltungsaufgabe (Athletin, Elternteil, frisch registriert) landet auf der
    // Übersicht statt in der Veranstaltungsliste der Verwaltung (`startTarget`).
    beforeLoad: ({context}) => {
        if (context.loggedIn) {
            const target = startTarget(
                {
                    readsEvents: context.getPrivilegeScope('READ', 'EVENT') !== undefined,
                    hasClub: context.clubId !== undefined,
                    hasMaterialProvider: context.materialProviderId !== undefined,
                    readsAllEvents: context.getPrivilegeScope('READ', 'EVENT') === 'GLOBAL',
                },
                readLastEvent(browserStore()),
            )
            throw target.to === 'dashboard'
                ? redirect({to: '/dashboard', replace: true})
                : target.to === 'event'
                  ? redirect({
                        to: '/event/$eventId',
                        params: {eventId: target.eventId},
                        replace: true,
                    })
                  : redirect({to: '/event', replace: true})
        }
    },
})

type LoginSearch = {
    redirect?: string
}

// TODO: @Type-Safety: page-specific instead of typed like this? because in Links it just builds a union containing all different TabTypes this way (which is still better than just 'string')
type TabSearch<TabType extends string> = {
    tab?: TabType
}

const validateTabSearch = <TabType extends string>(
    search: TabSearch<TabType>,
): TabSearch<TabType> => {
    return {
        tab: search.tab,
    }
}

export const loginRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'login',
    component: LoginPage,
    validateSearch: ({redirect}: {redirect?: string} & SearchSchemaInput): LoginSearch => ({
        redirect,
    }),
})

export const invitationTokenRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'invitation/$invitationToken',
    component: AcceptInvitationPage,
})

/** Einladung des Vereins, eine Person mit dem eigenen Konto zu verbinden (ADR-0129). */
export const personLinkTokenRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'personLink/$linkToken',
    component: ConfirmPersonLinkPage,
})

export const materialProviderClaimRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'materialProviderClaim/$claimToken',
    component: ClaimMaterialProviderPage,
})

export const registrationRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'registration',
})

export const registrationIndexRoute = createRoute({
    getParentRoute: () => registrationRoute,
    path: '/',
    component: RegistrationPage,
})

export const registrationTokenRoute = createRoute({
    getParentRoute: () => registrationRoute,
    path: '$registrationToken',
    component: VerifyRegistrationPage,
})

export const resetPasswordRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'resetPassword',
})

export const resetPasswordIndexRoute = createRoute({
    getParentRoute: () => resetPasswordRoute,
    path: '/',
    component: InitResetPasswordPage,
})

export const resetPasswordTokenRoute = createRoute({
    getParentRoute: () => resetPasswordRoute,
    path: '$passwordResetToken',
    component: ResetPasswordPage,
})

export const dashboardRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'dashboard',
    component: Dashboard,
    beforeLoad: ({context, location}) => {
        checkAuth(context, location)
    },
})

export const usersRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'user',
})

export const usersIndexRoute = createRoute({
    getParentRoute: () => usersRoute,
    path: '/',
    component: UsersPage,
    beforeLoad: ({context, location}) => {
        checkAuth(context, location, readUserGlobal)
    },
})

export const userRoute = createRoute({
    getParentRoute: () => usersRoute,
    path: '$userId',
})

export const userIndexRoute = createRoute({
    getParentRoute: () => userRoute,
    path: '/',
    component: UserPage,
    beforeLoad: ({context, location, params}) => {
        checkAuthWith(
            context,
            location,
            'READ',
            'USER',
            (user, scope) => scope === 'GLOBAL' || params.userId === user.id,
        )
    },
})

/**
 * Alte Adresse der Rollen: Rollen stehen seit C3 unter „Mitglieder & Rollen“ des Ausrichters (ADR-0127).
 */
export const rolesRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'role',
    beforeLoad: () => {
        throw redirect({to: '/organizer/members', replace: true})
    },
})

/** Einstiegsseite eines Ausrichters unter seiner Kurzadresse (ADR-0126); öffentlich. */
export const organizerLandingRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'o/$slug',
    component: OrganizerLandingPage,
})

// --- Bereich „Ausrichter“ (ADR-0127) -----------------------------------------------------------
//
// Der gewählte Ausrichter der Verwaltung: Auftritt, Mitglieder & Rollen, Vorlagen, Daten. Wer mehrere
// Ausrichter erreicht und keinen gewählt hat, sieht im Rahmen die Auswahl statt der Seite.

const checkAuthAny = (context: User, location: ParsedLocation, privileges: Privilege[]) => {
    checkAuth(context, location)
    if (!privileges.some(privilege => context.checkPrivilege(privilege))) {
        throw missingRight()
    }
}

export const organizerRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'organizer',
    component: OrganizerAreaLayout,
    beforeLoad: ({context, location}) => checkAuth(context, location),
})

/** Stammdaten & Absender (ADR-0126, ADR-0131): Name, Einstiegsadresse, Absender der Mails. */
export const organizerSettingsRoute = createRoute({
    getParentRoute: () => organizerRoute,
    path: '/',
    component: OrganizerSettingsPage,
    beforeLoad: ({context, location}) => checkAuth(context, location, readTemplateGlobal),
})

/** Erscheinungsbild des Ausrichters (ADR-0126). */
export const organizerAppearanceRoute = createRoute({
    getParentRoute: () => organizerRoute,
    path: 'appearance',
    component: OrganizerAppearancePage,
    beforeLoad: ({context, location}) => checkAuth(context, location, readTemplateGlobal),
})

/** Mailvorlagen des Ausrichters: nur mit UPDATE TEMPLATE (ADR-0128). */
export const organizerMailsRoute = createRoute({
    getParentRoute: () => organizerRoute,
    path: 'mails',
    component: OrganizerMailsPage,
    beforeLoad: ({context, location}) => checkAuth(context, location, updateTemplateGlobal),
})

export const organizerMembersRoute = createRoute({
    getParentRoute: () => organizerRoute,
    path: 'members',
    component: OrganizerMembersPage,
    beforeLoad: ({context, location}) =>
        checkAuthAny(context, location, [readStaffGlobal, readRoleGlobal]),
})

export const organizerTemplatesRoute = createRoute({
    getParentRoute: () => organizerRoute,
    path: 'templates',
    component: OrganizerTemplatesPage,
    beforeLoad: ({context, location}) => checkAuth(context, location, updateTemplateGlobal),
    validateSearch: validateOfficeTemplatesSearch,
})

export const organizerTimingTemplatesRoute = createRoute({
    getParentRoute: () => organizerRoute,
    path: 'templates/timing',
    component: OrganizerTimingTemplatesPage,
    beforeLoad: ({context, location}) => checkAuth(context, location, updateTemplateGlobal),
})

export const organizerHelperTemplatesRoute = createRoute({
    getParentRoute: () => organizerRoute,
    path: 'templates/helpers',
    component: OrganizerHelperTemplatesPage,
    beforeLoad: ({context, location}) => checkAuth(context, location, updateTemplateGlobal),
})

export const organizerDataRoute = createRoute({
    getParentRoute: () => organizerRoute,
    path: 'data',
    component: OrganizerDataPage,
    beforeLoad: ({context, location}) => checkAuth(context, location, readWebDavGlobal),
})

/** Alte Adresse „Vorlagen & Stammdaten“: Reiter und Anker führen an den neuen Ort (ADR-0127). */
export const configurationRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'config',
    validateSearch: (search: Record<string, unknown>): {tab?: string} => ({
        tab: typeof search.tab === 'string' ? search.tab : undefined,
    }),
    beforeLoad: ({search, location}) => {
        throw redirect({...legacyConfigTarget(search.tab, location.hash), replace: true})
    },
})

// --- Bereich „Plattform“ (ADR-0127): nur Betreiber ---------------------------------------------

export const platformOrganizersRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'platform/organizers',
    component: PlatformOrganizersPage,
    beforeLoad: ({context, location}) =>
        checkAuth(context, location, readAdministrationConfigGlobal),
})

/** „Die drei Ebenen“ (ADR-0137): Schaubild Plattform · Ausrichter · Veranstaltung mit den Pflegestellen. */
export const structureRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'structure',
    component: StructurePage,
    beforeLoad: ({context, location}) => checkAuth(context, location),
})

export const eventsRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'event',
})

export const eventsIndexRoute = createRoute({
    getParentRoute: () => eventsRoute,
    path: '/',
    component: EventsPage,
})

export const eventRoute = createRoute({
    getParentRoute: () => eventsRoute,
    path: '$eventId',
    // Alle Guards unter der Veranstaltung prüfen die Rechte, die dort gelten (ADR-0124).
    beforeLoad: ({context, params}) => scopeUserToEvent(context.sessionUser, params.eventId),
})

export const eventIndexRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: '/',
    component: EventPage,
    // Reiter (`tab`) und Zeitplan-Tag (`day`); unbekannte Werte fallen weg (auch die alten
    // `general` und `betrieb`: dann zeigt die Seite die Startseite). Ob ein Reiter sichtbar ist,
    // entscheidet das App-Verzeichnis (`resolveEventTab`).
    validateSearch: validateEventIndexSearch,
    // Die Veranstaltungsseite ist der Arbeitsort angemeldeter Personen; wer nicht angemeldet ist,
    // bekommt die öffentliche Seite der Veranstaltung (Zeitplan, Live, Ergebnisse).
    beforeLoad: ({context, params, location}) => {
        // Alte Bereiche „Übersicht" und „Betrieb": sauber auf die Startseite (ADR-0112).
        const rawTab = (location.search as Record<string, unknown>).tab
        if (rawTab !== undefined) checkAuth(context, location)
        if (rawTab === 'general' || rawTab === 'betrieb') {
            throw redirect({
                to: '/event/$eventId',
                params: {eventId: params.eventId},
                search: {},
                replace: true,
            })
        }
        // Die Zwischenseite „Posten" der Zeitnahme gibt es nicht mehr (Spec 5.2): in den Leitstand,
        // Reiter „Geräte" (UPDATE TIMING), sonst auf die Posten-Seite (APP_TIMING), ohne Zeitnahme
        // auf die Startseite. Im selben Fenster: eine alte Adresse, kein Weg aus der Hauptanwendung.
        if (rawTab === 'stations') {
            throw redirect({...timingStationsLink(params.eventId, context), replace: true})
        }
        // Alte Adressen der Einstellungen (Lesezeichen, Mails): `?tab=settings#…` (bis 14.11.2026)
        // und `?settings=<app>[.<abschnitt>][&pane=device]` (Seitenfläche bis E2) führen auf die
        // Einstellungsseite bzw. wie bisher in den Arbeitsplatz von Zeitnahme und Livestream.
        const raw = location.search as Record<string, unknown>
        const legacy = legacySettingsRedirect(
            params.eventId,
            {settings: raw.settings, pane: raw.pane, tab: rawTab, hash: location.hash},
            context,
        )
        if (legacy !== null) throw redirect({...legacy, hash: '', replace: true})
        if (!context.loggedIn) {
            throw redirect({
                to: '/results/event/$eventId',
                params: {eventId: params.eventId},
                search: {tab: undefined, competition: undefined},
                replace: true,
            })
        }
    },
})

/**
 * Die Einstellungen der Veranstaltung auf einer Seite (Spec 4.1): links die Navigation, rechts ein
 * Abschnitt (`$section`), Listen als Unterseiten (`$section/$list`). Welche Abschnitte die Person
 * sieht, entscheidet die Seite aus dem App-Verzeichnis (sie kennt die Apps der Veranstaltung);
 * `?from=` ist der Rückweg an die Stelle, von der man kam.
 */
export const eventSettingsRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'settings',
    component: EventSettingsPage,
    validateSearch: validateEventSettingsSearch,
    beforeLoad: ({context, location}) => checkAuth(context, location),
})

export const eventSettingsIndexRoute = createRoute({
    getParentRoute: () => eventSettingsRoute,
    path: '/',
})

export const eventSettingsSectionRoute = createRoute({
    getParentRoute: () => eventSettingsRoute,
    path: '$section',
})

export const eventSettingsListRoute = createRoute({
    getParentRoute: () => eventSettingsRoute,
    path: '$section/$list',
})

/** „Veranstaltung einrichten" gibt es nicht mehr: Stammdaten der Einstellungsseite. */
export const eventSetupRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: '/setup',
    beforeLoad: ({params}) => {
        throw redirect({...settingsSectionLink(params.eventId, 'basics'), replace: true})
    },
})

export const eventRegisterRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: '/register',
})

export const eventRegisterIndexRoute = createRoute({
    getParentRoute: () => eventRegisterRoute,
    path: '/',
    component: EventRegistrationCreatePage,
    // `?club=`: Das Regattabüro öffnet das Meldeformular für einen Verein.
    // `tab` reichen ältere Links mit (Challenge-Veranstaltungen) und bleibt deshalb erlaubt.
    validateSearch: ({
        club,
        tab,
    }: {club?: string; tab?: string} & SearchSchemaInput): {club?: string; tab?: string} => ({
        club: typeof club === 'string' && club !== '' ? club : undefined,
        tab: typeof tab === 'string' ? tab : undefined,
    }),
    beforeLoad: ({context, location, search}) => {
        checkAuth(context, location)
        const forClub =
            search.club !== undefined && context.checkPrivilege(updateRegistrationGlobal)
        if (!forClub && !canRegisterClub(context)) {
            throw redirect({to: '..'})
        }
    },
})

export const eventRegistrationRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'registration/$eventRegistrationId',
    component: EventRegistrationPage,
    // Die Meldung und ihre Rechnungen verlangen serverseitig eine Anmeldung. Ohne Wächter zeigte
    // die Seite Abgemeldeten nur eine Fehlermeldung über einer leeren Fläche.
    beforeLoad: ({context, location}) => {
        checkAuth(context, location)
    },
})

export const eventInfoRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'info',
    beforeLoad: ({context, location}) =>
        checkAuthAny(context, location, [readBoardGlobal, readEventGlobal]),
    component: EventInfoPage,
})

// Die frühere Szenen-Verwaltung (`streamScenes`) gibt es nicht mehr: Szenen und Grafiken richtet
// man in der Regie ein (ADR-0118). Alte Links führen dorthin, gleich in den Einrichten-Zustand.
export const eventStreamScenesRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'streamScenes',
    beforeLoad: ({params}) => {
        throw redirect({
            to: '/event/$eventId/streamPanel',
            params: {eventId: params.eventId},
            search: {setup: 'scene'},
            replace: true,
        })
    },
})

export const eventLiveDashboardRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'liveDashboard',
    component: withPreload(LiveDashboardPage, function EventLiveDashboard() {
        const {eventId} = eventLiveDashboardRoute.useParams()
        const navigate = useNavigate()
        const user = useUser()
        // Das Dashboard ist der Bereich der App Schiedsrichter im Rahmen. Zurück führt auf die
        // Startseite der Veranstaltung — außer für Personen mit nur dieser App: Die Startseite
        // schickte sie gleich wieder her, der Pfeil entfällt.
        return (
            <LiveDashboardPage
                eventId={eventId}
                onBack={
                    startPageRedirect(user) === null
                        ? () => void navigate({to: '/event/$eventId', params: {eventId}})
                        : undefined
                }
            />
        )
    }),
    beforeLoad: ({context, location}) => {
        checkAuth(context, location, readLiveDashboardGlobal)
    },
})

// Das Regie-Board des Livestreams (seit 02.09.2026 ein Vollbild-Arbeitsplatz statt des alten
// Kontroll-Panels, Adresse unverändert). Es braucht
// eines der beiden Leserechte, READ STREAM ODER READ EVENT — `checkAuth` kennt nur ein einzelnes
// Privileg, deshalb hier von Hand wie bei `eventTimingStartDisplayRoute`. Diese Route liegt
// bewusst unter `eventRoute` (angemeldete Veranstaltungsverwaltung) und trägt NUR das Segment
// `streamPanel` — sie kollidiert nicht mit der öffentlichen Bühnen-Route `streamSceneRoute`
// weiter unten (`event/$eventId/stream/$sceneId`, ein eigener Zweig direkt unter `rootRoute`
// mit einem ZUSÄTZLICHEN `$sceneId`-Segment): „streamPanel" ist kein Präfix von „stream" und
// umgekehrt, beide Pfade bleiben in jeder Reihenfolge eindeutig unterscheidbar.
export const eventStreamPanelRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'streamPanel',
    // Regie-Arbeitsplatz im Vollbild: dezenter Hinweis statt Fehlerbox, Kreisel beim Laden bleibt.
    errorComponent: DisplayRouteError,
    // `?setup=scene`: die Regie im Einrichten-Zustand (Zahnrad der App, ADR-0118).
    validateSearch: ({setup}: {setup?: string} & SearchSchemaInput): {setup?: 'scene'} => ({
        setup: setup === 'scene' ? 'scene' : undefined,
    }),
    component: withPreload(StreamDirectorPage, function EventStreamPanel() {
        const {eventId} = eventRoute.useParams()
        const {setup} = eventStreamPanelRoute.useSearch()
        const navigate = useNavigate()
        return (
            <StreamDirectorPage
                eventId={eventId}
                setup={setup === 'scene'}
                onSetupChange={on =>
                    void navigate({
                        to: '/event/$eventId/streamPanel',
                        params: {eventId},
                        search: {setup: on ? 'scene' : undefined},
                        replace: true,
                    })
                }
            />
        )
    }),
    beforeLoad: ({context, location}) => {
        checkAuth(context, location)
        if (!context.checkPrivilege(readStreamGlobal) && !context.checkPrivilege(readEventGlobal)) {
            throw missingRight()
        }
    },
})

// --- Zeitnahme unter der Veranstaltung -------------------------------------------------------
//
// Die Zeitnahme ist Teil einer Veranstaltung, also sind das hier die kanonischen Adressen
// (Betrieb-Reiter, geteilte Posten-Links, QR-Codes):
//
//   /event/$eventId/timing/leitstand            Leitstand (Laptop der Zeitnahme-Leitung)
//   /event/$eventId/timing/$stationId           Erfassungsboard eines Postens
//   /event/$eventId/timing/$stationId/anzeige   Startbildschirm (Zeitnahme) eines START-Postens
//
// Die /app/timing-Welt bleibt daneben bestehen (Geräte-Wahlseiten, PWA); ihre Überarbeitung
// kommt separat, neue Links zeigen aber nur noch hierher. Die Board-/Leitstand-Seiten selbst
// sind route-unabhängig und werden von beiden Welten mit Props gemountet.
//
// Erfassung und Startbildschirm akzeptieren zusätzlich zur Nutzersitzung ein Geräte-Token aus
// der URL (ausgestellt und widerrufbar über den Leitstand-Geräte-Reiter): geteilte Handys und
// Anzeige-Bildschirme am Posten haben keine Anmeldung. Das Token reist im Fragment (`#token=…`),
// das der Browser nie mitschickt — es landet weder in Server- und Proxy-Protokollen noch im
// Referer; ältere Links tragen es noch als `?token=` und bleiben gültig (`readTokenFromLocation`).
// Beim ersten Aufruf wird es clientseitig abgelegt und per replace-Redirect aus der Adresszeile
// entfernt, damit es nicht in Screenshots hängen bleibt. Aus dem Browserverlauf verschwindet es
// dadurch nicht zuverlässig — deshalb sind Tokens widerrufbar und befristet.

type TimingTokenSearch = {
    token?: string
}

const validateTimingTokenSearch = ({
    token,
}: {token?: string} & SearchSchemaInput): TimingTokenSearch => ({
    token: typeof token === 'string' && token !== '' ? token : undefined,
})

export const eventTimingRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'timing',
})

export const eventTimingLeitstandRoute = createRoute({
    getParentRoute: () => eventTimingRoute,
    path: 'leitstand',
    // `?setup=course|flows|profiles|basics`: der Leitstand im Einrichten-Zustand (Zahnrad im Kopf,
    // ADR-0118). `?tab=` der Reiter, mit dem er öffnet (`devices` aus der alten Adresse
    // `?tab=stations`); Reiterwechsel schreiben die Adresse nicht.
    validateSearch: ({setup, tab}: {setup?: string; tab?: string} & SearchSchemaInput) => ({
        setup: parseLeitstandSetup(setup),
        tab: parseLeitstandTab(tab),
    }),
    component: withPreload(TimingLeitstandPage, function EventTimingLeitstand() {
        const {eventId} = eventRoute.useParams()
        const {setup, tab} = eventTimingLeitstandRoute.useSearch()
        const navigate = useNavigate()
        const user = useUser()
        // „Schließen“ des Arbeitsplatzes (Spec 5.3): Fenster schließen, Startseite, Konto-Menü.
        const close = useWorkplaceClose('leitstand', eventId, user)
        return (
            <TimingLeitstandPage
                eventId={eventId}
                close={close}
                initialTab={tab}
                setup={{
                    part: setup,
                    onChange: part =>
                        void navigate({
                            to: '/event/$eventId/timing/leitstand',
                            params: {eventId},
                            search: {setup: part},
                            replace: true,
                        }),
                }}
            />
        )
    }),
    beforeLoad: ({context, location}) => {
        // Wie die Seite selbst: das Recht der App Zeitnahme (UPDATE TIMING, ADR-0117).
        checkAuth(context, location, updateTimingGlobal)
    },
})

// Die Posten-Seite (Spec 5.2): Arbeitsplatz für alle, die Posten besetzen, aber den Leitstand nicht
// bedienen. Statisches Segment wie `leitstand` (gewinnt gegen `$stationId`). Zugelassen mit APP_TIMING
// oder UPDATE TIMING (direkter Aufruf, Lesezeichen); im App-Verzeichnis führt sie nur, wer keinen
// Leitstand hat.
export const eventTimingStationsRoute = createRoute({
    getParentRoute: () => eventTimingRoute,
    path: 'stations',
    component: withPreload(TimingStationsPage, function EventTimingStations() {
        const {eventId} = eventRoute.useParams()
        const user = useUser()
        const close = useWorkplaceClose('stations', eventId, user)
        return <TimingStationsPage eventId={eventId} close={close} />
    }),
    beforeLoad: ({context, location}) => {
        checkAuth(context, location)
        if (
            !context.checkPrivilege(updateAppTimingGlobal) &&
            !context.checkPrivilege(updateTimingGlobal)
        ) {
            throw missingRight()
        }
    },
})

// Vor `eventTimingStationRoute` deklariert: das statische Suffix `anzeige` muss gegen die reine
// `$stationId`-Route gewinnen.
export const eventTimingStartDisplayRoute = createRoute({
    getParentRoute: () => eventTimingRoute,
    path: '$stationId/anzeige',
    ...displayRoute,
    validateSearch: validateTimingTokenSearch,
    component: withPreload(TimingStartDisplayPage, function EventTimingStartDisplay() {
        const {eventId} = eventRoute.useParams()
        const {stationId} = eventTimingStartDisplayRoute.useParams()
        return <TimingStartDisplayPage eventId={eventId} stationId={stationId} />
    }),
    beforeLoad: ({context, location, params, search}) => {
        const token = readTokenFromLocation(location.hash, search.token)
        if (token !== null) {
            writeDeviceSession({
                token,
                event: params.eventId,
                station: params.stationId,
            })
            throw redirect({
                to: '/event/$eventId/timing/$stationId/anzeige',
                params,
                search: {},
                hash: '',
                replace: true,
            })
        }
        // Anzeige ist rein lesend, deshalb reicht die Veranstaltungs-Bindung des Tokens.
        if (deviceSessionForEvent(params.eventId) !== null) return
        checkAuth(context, location)
        if (
            !context.checkPrivilege(updateAppTimingGlobal) &&
            !context.checkPrivilege(updateTimingGlobal) &&
            !context.checkPrivilege(readEventGlobal)
        ) {
            throw missingRight()
        }
    },
})

export const eventTimingStationRoute = createRoute({
    getParentRoute: () => eventTimingRoute,
    path: '$stationId',
    ...displayRoute,
    validateSearch: validateTimingTokenSearch,
    component: withPreload(TimingBoardPage, function EventTimingStation() {
        const {eventId} = eventRoute.useParams()
        const {stationId} = eventTimingStationRoute.useParams()
        return <TimingBoardPage eventId={eventId} stationId={stationId} />
    }),
    beforeLoad: ({context, location, params, search}) => {
        const token = readTokenFromLocation(location.hash, search.token)
        if (token !== null) {
            writeDeviceSession({
                token,
                event: params.eventId,
                station: params.stationId,
            })
            throw redirect({
                to: '/event/$eventId/timing/$stationId',
                params,
                search: {},
                hash: '',
                replace: true,
            })
        }
        // Erfassung verlangt die Posten-Bindung: der Zeitmarken-POST geht serverseitig ohnehin
        // nur für den Posten des Tokens durch, ein Board am falschen Posten erfasste ins Leere.
        if (deviceSessionForStation(params.eventId, params.stationId) !== null) return
        checkAuth(context, location)
        if (
            !context.checkPrivilege(updateAppTimingGlobal) &&
            !context.checkPrivilege(updateTimingGlobal)
        ) {
            throw missingRight()
        }
    },
})

// Die App Materialvermietung in der Veranstaltung (bis 14.11.2026 `/material/event/$eventId`).
// `?tab=` mit Rückfall auf „Anfragen" (ADR-0103); `?provider=` zählt nur für Konten ohne eigene
// Anbieter-Zuordnung mit READ MATERIAL GLOBAL (siehe materialDashboardLogic.ts).
export const eventMaterialRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'material',
    component: MaterialDashboardPage,
    validateSearch: validateMaterialEventSearch,
    beforeLoad: ({context, location, params}) => {
        // Der Anbieter (READ MATERIAL) bedient die App, der Ausrichter (READ EVENT voll) liest sie
        // (ADR-0142).
        checkAuth(context, location)
        if (!context.checkPrivilege(readMaterialOwn) && !context.checkPrivilege(readEventGlobal)) {
            throw missingRight()
        }
        // Alter Reiter „Einstellungen": Angebote auf der Einstellungsseite (Spec 4.1).
        const raw = location.search as Record<string, unknown>
        if (raw.tab === 'settings') {
            throw redirect({
                ...settingsSectionLink(params.eventId, 'offers'),
                search: typeof raw.provider === 'string' ? {provider: raw.provider} : {},
                replace: true,
            })
        }
    },
})

export const eventDayRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'eventDay/$eventDayId',
})

export const eventDayIndexRoute = createRoute({
    getParentRoute: () => eventDayRoute,
    path: '/',
    beforeLoad: ({context, location}) => checkAuth(context, location),
    component: EventDayPage,
})

export const competitionRoute = createRoute({
    getParentRoute: () => eventRoute,
    path: 'competition/$competitionId',
})

export const competitionIndexRoute = createRoute({
    getParentRoute: () => competitionRoute,
    path: '/',
    beforeLoad: ({context, location}) => checkAuth(context, location),
    component: CompetitionPage,
    validateSearch: validateCompetitionSearch,
})

export const clubRoute = createRoute({
    getParentRoute: () => clubsRoute,
    path: '$clubId',
})

export const clubIndexRoute = createRoute({
    getParentRoute: () => clubRoute,
    path: '/',
    component: ClubPage,
    beforeLoad: ({context, location, params}) => {
        checkAuthWith(
            context,
            location,
            'READ',
            'CLUB',
            (user, scope) => scope === 'GLOBAL' || params.clubId === user.clubId,
        )
    },
})

export const clubsRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'club',
})

export const clubsIndexRoute = createRoute({
    getParentRoute: () => clubsRoute,
    path: '/',
    component: ClubsPage,
    beforeLoad: ({context, location}) => {
        checkAuth(context, location)
    },
    validateSearch: validateTabSearch<ClubTab>,
})

export const administrationRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'administration',
})

export const administrationIndexRoute = createRoute({
    getParentRoute: () => administrationRoute,
    path: '/',
    component: AdministrationPage,
    beforeLoad: ({context, location}) => {
        checkAuth(context, location, readAdministrationConfigGlobal)
    },
    validateSearch: validateAdministrationSearch,
})

// --- Helfer-App -------------------------------------------------------------------------------
//
// Der Ablauf beginnt mit dem Scanner; die Weiche `/app` entscheidet aus Rechten und Bestand, wohin
// es geht. Die Veranstaltung steht nicht in der Adresse, sondern im Gedächtnis der App
// (localStorage), deshalb prüfen die Wächter sie dort. Fehlt eine Voraussetzung, geht es zurück
// zur Weiche — sie ist die einzige Stelle, die Umleitungen kennt.

const requireAppEvent = () => {
    if (readRememberedEvent(localStorage) === null) {
        throw redirect({to: '/app'})
    }
}

const requireAppRight = (context: User, allowed: (user: AuthenticatedUser) => boolean) => {
    checkAuthApp(context)
    if (!context.loggedIn || !allowed(context)) {
        throw redirect({to: '/app'})
    }
}

export const appRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'app',
    component: AppLayout,
})

export const appIndexRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '/',
    component: AppEntryPage,
    beforeLoad: ({context}) => checkAuthApp(context),
})

export const appLoginRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'login',
    component: AppLoginPage,
})

export const appForbiddenRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'forbidden',
    component: ForbiddenPage,
})

// Die Hilfe der Helfer-App braucht weder Anmeldung noch Veranstaltung: Sie muss gerade dann
// erreichbar sein, wenn jemand nicht weiterkommt.
export const appHelpRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'hilfe',
    component: AppHelpPage,
})

export const appEventChoiceRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'veranstaltung',
    component: EventChoicePage,
    beforeLoad: ({context}) => checkAuthApp(context),
})

export const appStartRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'start',
    component: WorldsPage,
    beforeLoad: ({context}) => {
        checkAuthApp(context)
        requireAppEvent()
    },
})

export const appScanRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'scan',
    component: ScanPage,
    beforeLoad: ({context}) => {
        requireAppRight(context, user => scanRightsOf(user.checkPrivilege).length > 0)
        requireAppEvent()
    },
})

export const appScanResultRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'scan/$qrCodeId',
    component: ScanResultPage,
    beforeLoad: ({context}) => {
        requireAppRight(context, user => scanRightsOf(user.checkPrivilege).length > 0)
        requireAppEvent()
    },
})

export const appSettingsRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'einstellungen',
    component: SettingsPage,
    beforeLoad: ({context}) => {
        checkAuthApp(context)
        requireAppEvent()
    },
})

export const appAssignmentsRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'einsaetze',
    component: MyAssignmentsPage,
    beforeLoad: ({context}) => {
        checkAuthApp(context)
        requireAppEvent()
    },
})

export const appDashboardRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'dashboard',
    component: AppDashboardPage,
    beforeLoad: ({context}) => {
        requireAppRight(context, user => user.checkPrivilege(readLiveDashboardGlobal))
        requireAppEvent()
    },
})

export const appTimingRoute = createRoute({
    getParentRoute: () => appRoute,
    path: 'timing',
})

export const appTimingIndexRoute = createRoute({
    getParentRoute: () => appTimingRoute,
    path: '/',
    component: TimingStationSelectPage,
    beforeLoad: ({context}) => {
        requireAppRight(context, user => user.checkPrivilege(updateAppTimingGlobal))
        requireAppEvent()
    },
})

// Vor `appTimingStationRoute` deklariert: das statische `leitstand` muss gegen `$stationId`
// gewinnen.
export const appTimingLeitstandRoute = createRoute({
    getParentRoute: () => appTimingRoute,
    path: 'leitstand',
    component: withPreload(TimingLeitstandPage, function AppTimingLeitstand() {
        const navigate = useNavigate()
        const eventId = readRememberedEvent(localStorage)
        // `requireAppEvent` im `beforeLoad` sichert die gemerkte Veranstaltung beim Betreten der
        // Route zu; verschwindet sie danach (siehe `AppSessionProvider`, gegengeprüfte
        // Veranstaltung), bliebe ohne diesen Effekt ein leerer Bildschirm stehen statt zurück zur
        // Weiche zu gehen.
        useEffect(() => {
            if (eventId === null) {
                void navigate({to: '/app', replace: true})
            }
        }, [eventId, navigate])
        if (eventId === null) return null
        return (
            <TimingLeitstandPage
                eventId={eventId}
                // In der Helfer-App schließt der Leitstand zurück zur Postenwahl.
                close={{kind: 'button', onClick: () => void navigate({to: '/app/timing'})}}
            />
        )
    }),
    beforeLoad: ({context}) => {
        // Der Leitstand schreibt in die Ergebnisse der Veranstaltung — strenger als die Posten:
        // das Recht der App Zeitnahme (UPDATE TIMING, ADR-0117), wie der Server.
        requireAppRight(context, user => user.checkPrivilege(updateTimingGlobal))
        requireAppEvent()
    },
})

export const appTimingStationRoute = createRoute({
    getParentRoute: () => appTimingRoute,
    path: '$stationId',
    component: withPreload(TimingBoardPage, function AppTimingStation() {
        const {stationId} = appTimingStationRoute.useParams()
        const navigate = useNavigate()
        const eventId = readRememberedEvent(localStorage)
        // Wie beim Leitstand: `beforeLoad` sichert die gemerkte Veranstaltung beim Betreten zu,
        // verschwindet sie danach, geht es zurück zur Weiche statt auf einen leeren Bildschirm.
        useEffect(() => {
            if (eventId === null) {
                void navigate({to: '/app', replace: true})
            }
        }, [eventId, navigate])
        if (eventId === null) return null
        return (
            <TimingBoardPage
                eventId={eventId}
                stationId={stationId}
                // Nur hier, in der `/app`-Welt: eine unbekannte Postenkennung kann eine alte Adresse
                // sein (siehe `beforeLoad` unten), also zurück zur Postenwahl statt auf einem toten
                // Board zu bleiben. Unter `/event/$eventId/timing/$stationId` gibt es diesen Rückruf
                // bewusst nicht — dort ist eine unbekannte Kennung ein Programmierfehler.
                onUnknownStation={() => void navigate({to: '/app/timing', replace: true})}
            />
        )
    }),
    beforeLoad: ({context, location, params}) => {
        // Alte Adressen aus Verläufen installierter Apps (z. B. „…/timing/<eventId>/leitstand")
        // tragen nach der vermeintlichen Postenkennung noch weitere Segmente. TanStack Router
        // matcht so eine Adresse trotzdem gegen diese Route (die überzähligen Segmente landen im
        // internen Rest-Pfad `**`, der Wert davor wird zur „Postenkennung") — ohne diese Prüfung
        // entstünde ein Board mit einer geratenen, nie existierenden Postenkennung. Zurück zur
        // Weiche, statt das zu versuchen.
        if (!location.pathname.endsWith(`/app/timing/${params.stationId}`)) {
            throw redirect({to: '/app/timing', replace: true})
        }
        requireAppRight(context, user => user.checkPrivilege(updateAppTimingGlobal))
        requireAppEvent()
    },
})

// Alte Adressen aus Verläufen installierter Apps (`/app/scanner`, `/app/function`, ...) landen
// auf der Weiche statt auf einer leeren Seite.
export const appCatchAllRoute = createRoute({
    getParentRoute: () => appRoute,
    path: '$',
    beforeLoad: () => {
        throw redirect({to: '/app', replace: true})
    },
})

export const invoicesRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'invoices',
    component: InvoicesPage,
    beforeLoad: ({context, location}) => {
        checkAuth(context, location, readInvoiceGlobal)
    },
})

// Materialvermietung: eine READ MATERIAL in irgendeinem Scope (OWN oder GLOBAL) reicht zum
// Betreten, wie bei `eventStreamPanelRoute` von Hand geprüft, da `checkAuth` nur ein einzelnes
// Privileg kennt. Unter `mainLayoutRoute` (nicht `rootRoute`), damit Kopfleiste und Seitenleiste
// erhalten bleiben.
export const materialRoute = createRoute({
    getParentRoute: () => mainLayoutRoute,
    path: 'material',
    component: () => <Outlet />,
    beforeLoad: ({context, location}) => {
        checkAuth(context, location)
        if (
            !context.checkPrivilege(readMaterialOwn) &&
            !context.checkPrivilege(readMaterialGlobal)
        ) {
            throw missingRight()
        }
    },
})

export const materialIndexRoute = createRoute({
    getParentRoute: () => materialRoute,
    path: '/',
    component: SelectMaterialEventPage,
    validateSearch: validateMaterialProviderSearch,
})

// Alte Adresse des Anbieter-Dashboards: Gespeicherte Links führen in die App Materialvermietung
// der Veranstaltung, Reiter und Anbieter reisen mit.
export const materialEventRoute = createRoute({
    getParentRoute: () => materialRoute,
    path: 'event/$eventId',
    validateSearch: validateMaterialEventSearch,
    beforeLoad: ({params, search}) => {
        throw redirect({
            to: '/event/$eventId/material',
            params: {eventId: params.eventId},
            search,
            replace: true,
        })
    },
})

export const materialFleetRoute = createRoute({
    getParentRoute: () => materialRoute,
    path: 'fleet',
    component: MaterialFleetPage,
    validateSearch: validateMaterialProviderSearch,
})

export const materialAdminRoute = createRoute({
    getParentRoute: () => materialRoute,
    path: 'admin',
    component: MaterialAdminPage,
    beforeLoad: ({context, location}) => {
        checkAuth(context, location, readMaterialGlobal)
    },
})

export const resultsRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'results',
    component: ResultsLayout,
})

export const resultsIndexRoute = createRoute({
    getParentRoute: () => resultsRoute,
    path: '/',
    component: SelectResultsEventPage,
})

export const resultsEventRoute = createRoute({
    getParentRoute: () => resultsRoute,
    path: '/event/$eventId',
    component: ResultsPage,
    // Direkteinstieg für QR-Aushänge: ?tab=live öffnet den Live-Reiter, ?tab=my-event wie
    // bisher „Mein Event", ?tab=results ist das ausgeschriebene Default-Ziel — alles andere
    // fällt auf den Default (siehe resultsTab.ts). ?competition=<id> springt auf dem
    // Ergebnisse-Reiter direkt in einen Wettkampf — für teilbare Links; eine unbekannte Id
    // läuft ins Leere und die Seite startet normal.
    // ?person=<Kennung> öffnet „Mein Event“ einer mit dem Konto verbundenen Person ohne Code (ADR-0129).
    validateSearch: (
        search: {tab?: string; competition?: string; person?: string} & SearchSchemaInput,
    ) => ({
        tab: parseResultsTabSearch(search.tab),
        competition:
            typeof search.competition === 'string' && search.competition !== ''
                ? search.competition
                : undefined,
        person: parsePersonSearch(search.person),
    }),
})

export const resultsQRCodeRoute = createRoute({
    getParentRoute: () => resultsRoute,
    path: '$qrCode',
    component: ResultsQrCodePage,
})

export const speakerRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'speaker',
    beforeLoad: ({context, location}) => checkAuth(context, location, readBoardGlobal),
    component: () => <Outlet />,
})

export const speakerIndexRoute = createRoute({
    getParentRoute: () => speakerRoute,
    path: '/',
    component: SelectSpeakerEventPage,
})

export const speakerEventRoute = createRoute({
    getParentRoute: () => speakerRoute,
    path: 'event/$eventId',
    beforeLoad: ({context, location, params}) =>
        checkAuth(scopeUserToEvent(context.sessionUser, params.eventId), location, readBoardGlobal),
    component: SpeakerBoardPage,
})

export const challengeRoute = createRoute({
    getParentRoute: () => mobileRoute,
    path: 'challenge/$accessToken',
    component: ChallengePage,
})

// Route ohne App-Layout: fest montierte Athletenbildschirme und Athleten-Handys brauchen weder
// Kopfleiste noch Seitenleiste. Die Inhalte selbst sind nicht mehr frei zugänglich — beide
// Board-Endpunkte verlangen entweder eine Sitzung (READ BOARD/READ EVENT) oder ein Board-Token.
// Bestands-URL der alten Athleten-Anzeige — leitet auf das erste Board um.
export const athleteBoardRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'board/$eventId',
    ...displayRoute,
    component: AthleteBoardPage,
})

// Die Anzeige eines konkreten Boards, ebenfalls ohne App-Layout.
//
// Wie Erfassung und Startbildschirm der Zeitnahme nimmt sie zusätzlich zur Nutzersitzung ein
// Geräte-Token aus der Adresse an (Fragment `#token=…`, ältere Links `?token=…`; erzeugt vom
// „Link teilen" der Board-Verwaltung): ein montierter Bildschirm und eine OBS-Browserquelle
// können sich nicht anmelden. Das Token wird beim ersten Aufruf abgelegt und per replace-Redirect
// sofort aus der Adresszeile entfernt (Schutzwirkung und Grenzen: siehe den Kommentar über
// `TimingTokenSearch`). Anders als dort liegt es je Board (siehe `utils/board/deviceToken.ts`):
// ein Anzeigegerät zeigt der Reihe nach mehrere Boards.
//
// Es bleibt bei `validateTimingTokenSearch` — das Board-Token stammt aus derselben Tabelle und
// reist im selben Fragment bzw. Query-Parameter; eine zweite, identische Prüffunktion wäre nur ein
// zweiter Ort, an dem der leere Token-String vergessen werden kann.
export const boardDisplayRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'board/$eventId/$boardId',
    ...displayRoute,
    validateSearch: validateTimingTokenSearch,
    component: BoardDisplayPage,
    beforeLoad: ({location, params, search}) => {
        const token = readTokenFromLocation(location.hash, search.token)
        if (token !== null) {
            writeBoardDeviceToken(params.eventId, params.boardId, token)
            throw redirect({
                to: '/board/$eventId/$boardId',
                params,
                search: {},
                hash: '',
                replace: true,
            })
        }
        // Bewusst KEIN checkAuth: Die Seite darf auch ohne Sitzung und ohne Token geöffnet werden.
        // Ob es reicht, entscheidet der Server — und die Seite zeigt den 401 als Klartext an, statt
        // den Bildschirm auf die Anmeldung zu werfen, vor der am Regattatag niemand steht.
    },
})

// Die Stream-Bühne einer Szene, ebenfalls ohne App-Layout — wortgetreue Kopie des Musters von
// `boardDisplayRoute` (Geräte-Token aus der Adresse, replace-Redirect ohne Token in der
// Adressleiste), aber unter dem vom Backend vorgegebenen Pfad: `StreamSceneShareLinkDto.path`
// erzeugt genau diesen Link (`/event/{eventId}/stream/{sceneId}#token=…`), die Route MUSS also
// hier liegen, auch wenn `event/$eventId` sonst der angemeldeten Veranstaltungsverwaltung gehört
// (`eventRoute`). Beide Zweige bleiben eindeutig unterscheidbar: Diese Route trägt selbst die
// weiteren Segmente `stream/$sceneId`, die es unter `eventRoute` nicht gibt.
//
// Anders als bei Boards braucht eine Bühne KEIN `checkAuth` und KEINE Fehlermeldung im Klartext
// — sie läuft ungesehen als OBS-/Wirecast-Quelle, jeder sichtbare Text tauchte im Bild auf. Ohne
// Sitzung und ohne (gültiges) Token bleibt die Bühne schlicht leer (siehe `StreamScenePage`).
export const streamSceneRoute = createRoute({
    getParentRoute: () => rootRoute,
    path: 'event/$eventId/stream/$sceneId',
    staticData: {quietDisplay: true},
    errorComponent: SilentRouteError,
    validateSearch: validateTimingTokenSearch,
    component: StreamScenePage,
    beforeLoad: ({location, params, search}) => {
        const token = readTokenFromLocation(location.hash, search.token)
        if (token !== null) {
            writeStreamSceneDeviceToken(params.eventId, params.sceneId, token)
            throw redirect({
                to: '/event/$eventId/stream/$sceneId',
                params,
                search: {},
                hash: '',
                replace: true,
            })
        }
    },
})

const routeTree = rootRoute.addChildren([
    mainLayoutRoute.addChildren([
        helpHomeRoute,
        helpRoute,
        indexRoute,
        loginRoute,
        dashboardRoute,
        organizerLandingRoute,
        organizerRoute.addChildren([
            organizerSettingsRoute,
            organizerAppearanceRoute,
            organizerMailsRoute,
            organizerMembersRoute,
            organizerTemplatesRoute,
            organizerTimingTemplatesRoute,
            organizerHelperTemplatesRoute,
            organizerDataRoute,
        ]),
        configurationRoute,
        platformOrganizersRoute,
        structureRoute,
        administrationRoute.addChildren([administrationIndexRoute]),
        eventsRoute.addChildren([
            eventsIndexRoute,
            eventRoute.addChildren([
                eventIndexRoute,
                eventSetupRoute,
                eventSettingsRoute.addChildren([
                    eventSettingsIndexRoute,
                    eventSettingsSectionRoute,
                    eventSettingsListRoute,
                ]),
                eventRegistrationRoute,
                eventInfoRoute,
                eventStreamScenesRoute,
                eventLiveDashboardRoute,
                eventStreamPanelRoute,
                eventMaterialRoute,
                eventTimingRoute.addChildren([
                    eventTimingLeitstandRoute,
                    eventTimingStationsRoute,
                    eventTimingStartDisplayRoute,
                    eventTimingStationRoute,
                ]),
                eventDayRoute.addChildren([eventDayIndexRoute]),
                competitionRoute.addChildren([competitionIndexRoute]),
                eventRegisterRoute.addChildren([eventRegisterIndexRoute]),
            ]),
        ]),
        usersRoute.addChildren([usersIndexRoute, userRoute.addChildren([userIndexRoute])]),
        rolesRoute,
        invitationTokenRoute,
        personLinkTokenRoute,
        materialProviderClaimRoute,
        registrationRoute.addChildren([registrationIndexRoute, registrationTokenRoute]),
        resetPasswordRoute.addChildren([resetPasswordIndexRoute, resetPasswordTokenRoute]),
        clubsRoute.addChildren([clubsIndexRoute, clubRoute.addChildren([clubIndexRoute])]),
        invoicesRoute,
        materialRoute.addChildren([
            materialIndexRoute,
            materialEventRoute,
            materialFleetRoute,
            materialAdminRoute,
        ]),
    ]),
    appRoute.addChildren([
        appIndexRoute,
        appLoginRoute,
        appForbiddenRoute,
        appHelpRoute,
        appEventChoiceRoute,
        appStartRoute,
        appScanRoute,
        appScanResultRoute,
        appSettingsRoute,
        appAssignmentsRoute,
        appDashboardRoute,
        appTimingRoute.addChildren([
            appTimingIndexRoute,
            appTimingLeitstandRoute,
            appTimingStationRoute,
        ]),
        appCatchAllRoute,
    ]),
    resultsRoute.addChildren([resultsIndexRoute, resultsQRCodeRoute, resultsEventRoute]),
    speakerRoute.addChildren([speakerIndexRoute, speakerEventRoute]),
    mobileRoute.addChildren([challengeRoute]),
    athleteBoardRoute,
    boardDisplayRoute,
    streamSceneRoute,
])

const basepath = document.getElementById('ready2race-root')!.dataset.basepath

export const router = createRouter({
    routeTree,
    context: undefined!,
    basepath,
    defaultPendingComponent: RoutePending,
    defaultErrorComponent: RouteErrorPage,
    defaultNotFoundComponent: NotFoundPage,
})

declare module '@tanstack/react-router' {
    interface Register {
        router: typeof router
    }
    interface StaticDataRouteOption {
        /** Vollbild-Anzeige ohne Bedienung: kein Lade-Kreisel (siehe `RoutePending`). */
        quietDisplay?: boolean
    }
}
