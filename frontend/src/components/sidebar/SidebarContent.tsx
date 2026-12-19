import Sidebar from '@components/sidebar/Sidebar.tsx'
import SidebarItem from '@components/sidebar/SidebarItem.tsx'
import {
    AdminPanelSettings,
    Assessment,
    Badge,
    ChevronLeft,
    ChevronRight,
    CloudSync,
    Dashboard,
    Domain,
    Event,
    Groups,
    Home,
    People,
    PhoneAndroid,
    Receipt,
    Sailing,
    Settings,
    Timer,
    Work,
    Workspaces,
    MailOutline,
    PaletteOutlined,
    Storefront,
} from '@mui/icons-material'
import {Box, Divider, IconButton, ListSubheader, Tooltip, Typography} from '@mui/material'
import AppAreaNav from '@components/sidebar/AppAreaNav.tsx'
import type {EventPlace} from '../../pages/event/eventApps.ts'
import {useLocation, useRouter} from '@tanstack/react-router'
import {isMaterialWorkplacePath} from '../../pages/material/materialDashboardLogic.ts'
import {readClubOwn, readInvoiceGlobal, readMaterialOwn} from '@authorization/privileges.ts'
import {isPlatformOperator} from '@authorization/access.ts'
import {ManagementEntry, managementSections} from './managementNavLogic.ts'
import OrganizerSwitcher from './OrganizerSwitcher.tsx'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {useThemeConfig} from '@contexts/theme/ThemeContext.ts'

type Props = {
    drawerExpanded: boolean
    setDrawerExpanded: (expanded: boolean) => void
    isSmallScreen: boolean
    /**
     * Innerhalb einer Veranstaltung mit offener App: die Leiste zeigt nur deren Bereiche
     * (ADR-0112). Ohne Angabe die Verwaltung mit den globalen Einträgen.
     */
    inEvent?: {eventId: string; place: EventPlace}
}

const SidebarContent = ({...props}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const {logoUrl} = useThemeConfig()
    const location = useLocation()
    const router = useRouter()
    // „Material" ist der Arbeitsplatz des Anbieters (Wahl, Dashboard, Flotte); die Stammdaten
    // unter /material/admin haben ihren eigenen Eintrag im Verwaltungsblock.
    const materialActive = isMaterialWorkplacePath(location.pathname, router.basepath)

    // Bereiche „Ausrichter“ und „Plattform“ (ADR-0127): sichtbar ist nur, was der Nutzer hier bedienen kann.
    const sections = user.loggedIn
        ? managementSections(user.checkPrivilege, isPlatformOperator(user.grants))
        : {clubsOnTop: false, organizer: [], platform: []}
    const organizerHeading =
        (user.loggedIn && user.organizers.length === 1 && user.organizers[0].name) ||
        t('organizer.area.title')

    const showCustomLogo = logoUrl !== null

    return (
        <Sidebar
            isOpen={props.drawerExpanded}
            open={() => props.setDrawerExpanded(true)}
            close={() => props.setDrawerExpanded(false)}
            isSmallScreen={props.isSmallScreen}>
            {!props.isSmallScreen && (
                <>
                    <Tooltip
                        title={t(
                            props.drawerExpanded
                                ? 'navigation.sidebar.collapse'
                                : 'navigation.sidebar.expand',
                        )}
                        placement="right"
                        arrow>
                        <IconButton
                            aria-label={t(
                                props.drawerExpanded
                                    ? 'navigation.sidebar.collapse'
                                    : 'navigation.sidebar.expand',
                            )}
                            aria-expanded={props.drawerExpanded}
                            onClick={() => props.setDrawerExpanded(!props.drawerExpanded)}
                            sx={{
                                width: '100%',
                                borderRadius: 0,
                                py: 1.5,
                                justifyContent: 'flex-end',
                                px: 2,
                            }}>
                            {props.drawerExpanded ? <ChevronLeft /> : <ChevronRight />}
                        </IconButton>
                    </Tooltip>
                    <Divider sx={{my: 1}} />
                </>
            )}
            {props.inEvent && (
                <AppAreaNav eventId={props.inEvent.eventId} place={props.inEvent.place} />
            )}
            {!props.inEvent && props.isSmallScreen && (
                <>
                    <SidebarItem
                        text={t('landing.smallScreen.to.results')}
                        icon={<Assessment />}
                        to={'/results'}
                    />
                    <SidebarItem
                        text={t('landing.smallScreen.to.app')}
                        icon={<PhoneAndroid />}
                        to={'/app'}
                    />
                    <Divider sx={{my: 1}} />
                </>
            )}
            {/* Verwaltung außerhalb einer Veranstaltung: oben die Arbeitslisten, darunter die Bereiche
                „Ausrichter“ und „Plattform“ (Design 7.3, ADR-0127, Logik in managementNavLogic). */}
            {!props.inEvent && !user.loggedIn && (
                <SidebarItem text={t('navigation.titles.landing')} icon={<Home />} to={'/'} exact />
            )}
            {!props.inEvent && (
                <>
                    <SidebarItem
                        text={t('navigation.titles.dashboard')}
                        icon={<Dashboard />}
                        authenticatedOnly
                        to={'/dashboard'}
                    />
                    {/* `exact`: die Liste, nicht die Seiten einzelner Veranstaltungen. */}
                    <SidebarItem
                        text={t('navigation.titles.events')}
                        icon={<Event />}
                        to={'/event'}
                        exact
                    />
                    {user.loggedIn && user.clubId && (
                        <SidebarItem
                            text={t('navigation.titles.myClub')}
                            icon={<Workspaces />}
                            privilege={readClubOwn}
                            to={'/club/$clubId'}
                            params={{clubId: user.clubId}}
                        />
                    )}
                    {sections.clubsOnTop && (
                        <SidebarItem
                            text={t('navigation.titles.clubs')}
                            icon={<Groups />}
                            authenticatedOnly
                            to={'/club'}
                            exact
                        />
                    )}
                    {/* Arbeitsplatz der Materialvermietung: READ MATERIAL OWN (der eigene Anbieter); wer
                GLOBAL trägt, wählt dort einen Anbieter. Die Stammdaten stehen unter Plattform. */}
                    <SidebarItem
                        text={t('navigation.titles.material')}
                        icon={<Sailing />}
                        privilege={readMaterialOwn}
                        to={'/material'}
                        active={materialActive}
                    />
                    <SidebarItem
                        text={t('navigation.titles.invoices')}
                        icon={<Receipt />}
                        privilege={readInvoiceGlobal}
                        to={'/invoices'}
                    />
                    {sections.organizer.length > 0 && (
                        <>
                            <AreaHeading expanded={props.drawerExpanded} label={organizerHeading} />
                            {props.drawerExpanded && <OrganizerSwitcher />}
                            {sections.organizer.map(entry => (
                                <ManagementItem key={entry} entry={entry} />
                            ))}
                        </>
                    )}
                    {sections.platform.length > 0 && (
                        <>
                            <AreaHeading
                                expanded={props.drawerExpanded}
                                label={t('platform.area')}
                            />
                            {sections.platform.map(entry => (
                                <ManagementItem key={entry} entry={entry} />
                            ))}
                        </>
                    )}
                </>
            )}
            {props.isSmallScreen && (
                <Box
                    sx={{
                        marginTop: 'auto',
                        px: 3,
                        py: 3,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                    }}>
                    <Typography variant="subtitle1" fontWeight={'bold'}>
                        Ready2Race
                    </Typography>
                    {showCustomLogo && (
                        <>
                            <Divider
                                sx={{
                                    width: '80%',
                                    my: 1.5,
                                }}
                            />
                            <Box
                                sx={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 2,
                                }}>
                                <Typography
                                    variant="subtitle2"
                                    sx={{
                                        color: 'text.secondary',
                                    }}>
                                    {t('common.for')}
                                </Typography>
                                <Box
                                    component={'img'}
                                    src={logoUrl ?? undefined}
                                    alt={'Custom Logo'}
                                    sx={{
                                        height: {xs: 36, sm: 44},
                                        width: 'auto',
                                        maxWidth: '140px',
                                    }}
                                />
                            </Box>
                        </>
                    )}
                </Box>
            )}
        </Sidebar>
    )
}

export default SidebarContent

/** Überschrift eines Bereichs; eingeklappt nur eine Trennlinie. */
const AreaHeading = ({expanded, label}: {expanded: boolean; label: string}) =>
    expanded ? (
        <ListSubheader
            disableSticky
            sx={{
                // Zwischenzeile in Satzschreibung (Designsprache: keine Versalien).
                typography: 'subtitle2',
                lineHeight: '32px',
                mt: 1,
                bgcolor: 'transparent',
                color: 'text.secondary',
            }}>
            {label}
        </ListSubheader>
    ) : (
        <Divider component={'li'} sx={{my: 0.5, mx: 1}} />
    )

/** Ein Eintrag der Bereiche; die Sichtbarkeit hat `managementSections` schon entschieden. */
const ManagementItem = ({entry}: {entry: ManagementEntry}) => {
    const {t} = useTranslation()
    switch (entry) {
        case 'organizerMaster':
            return (
                <SidebarItem
                    text={t('organizer.area.master')}
                    icon={<Storefront />}
                    authenticatedOnly
                    to={'/organizer'}
                    exact
                />
            )
        case 'organizerAppearance':
            return (
                <SidebarItem
                    text={t('organizer.area.appearance')}
                    icon={<PaletteOutlined />}
                    authenticatedOnly
                    to={'/organizer/appearance'}
                />
            )
        case 'organizerMails':
            return (
                <SidebarItem
                    text={t('organizer.area.mails')}
                    icon={<MailOutline />}
                    authenticatedOnly
                    to={'/organizer/mails'}
                />
            )
        case 'organizerMembers':
            return (
                <SidebarItem
                    text={t('organizer.area.members')}
                    icon={<Badge />}
                    authenticatedOnly
                    to={'/organizer/members'}
                />
            )
        case 'templatesOffice':
            return (
                <SidebarItem
                    text={t('organizer.area.templatesOffice')}
                    icon={<Settings />}
                    authenticatedOnly
                    to={'/organizer/templates'}
                    exact
                />
            )
        case 'templatesTiming':
            return (
                <SidebarItem
                    text={t('organizer.area.templatesTiming')}
                    icon={<Timer />}
                    authenticatedOnly
                    to={'/organizer/templates/timing'}
                />
            )
        case 'templatesHelpers':
            return (
                <SidebarItem
                    text={t('organizer.area.templatesHelpers')}
                    icon={<Work />}
                    authenticatedOnly
                    to={'/organizer/templates/helpers'}
                />
            )
        case 'organizerData':
            return (
                <SidebarItem
                    text={t('organizer.area.data')}
                    icon={<CloudSync />}
                    authenticatedOnly
                    to={'/organizer/data'}
                />
            )
        case 'accounts':
            return (
                <SidebarItem
                    text={t('navigation.titles.users')}
                    icon={<People />}
                    authenticatedOnly
                    to={'/user'}
                />
            )
        case 'platformOrganizers':
            return (
                <SidebarItem
                    text={t('platform.organizers.title')}
                    icon={<Domain />}
                    authenticatedOnly
                    to={'/platform/organizers'}
                />
            )
        case 'clubs':
            return (
                <SidebarItem
                    text={t('navigation.titles.clubs')}
                    icon={<Groups />}
                    authenticatedOnly
                    to={'/club'}
                    exact
                />
            )
        case 'materialAdmin':
            return (
                <SidebarItem
                    text={t('navigation.titles.materialAdmin')}
                    icon={<Sailing />}
                    authenticatedOnly
                    to={'/material/admin'}
                />
            )
        case 'system':
            return (
                <SidebarItem
                    text={t('navigation.titles.administration')}
                    icon={<AdminPanelSettings />}
                    authenticatedOnly
                    to={'/administration'}
                />
            )
    }
}
