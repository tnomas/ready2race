import {Box, Chip, IconButton, Stack, Tooltip} from '@mui/material'
import RefreshIcon from '@mui/icons-material/Refresh'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {eventMaterialRoute} from '@routes'
import {useFetch} from '@utils/hooks.ts'
import {getEvent, getMaterialProvider} from '@api/sdk.gen.ts'
import {useDocumentTitle} from '@utils/useDocumentTitle.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {readMaterialGlobal} from '@authorization/privileges.ts'
import {ErrorState, LoadingState, PageHeader} from '@components/ui'
import MaterialRequestsPanel from '@components/material/MaterialRequestsPanel.tsx'
import MaterialAssignmentPanel from '@components/material/MaterialAssignmentPanel.tsx'
import MaterialDamagesPanel from '@components/material/MaterialDamagesPanel.tsx'
import MaterialProviderPicker from '@components/material/MaterialProviderPicker.tsx'
import MaterialProviderSwitch from '@components/material/MaterialProviderSwitch.tsx'
import {useMaterialWrite} from '@components/material/useMaterialWrite.ts'
import {useMaterialOverview} from '@components/material/useMaterialOverview.ts'
import {useMaterialConflicts} from '@components/material/useMaterialConflicts.ts'
import {assignmentWork, requestFilterCounts} from '@components/material/materialWorkplace.ts'
import {
    effectiveProviderId,
    MaterialTab,
    resolveMaterialTab,
    showsProviderSwitch,
} from './materialDashboardLogic.ts'

/**
 * Die App Materialvermietung in der Veranstaltung (`/event/$eventId/material`, ADR-0112). Die
 * Übersicht wird hier EINMAL geladen und an den gezeigten Bereich gereicht. Die Bereiche
 * (Anfragen, Zuteilung, Schäden) stehen in der Seitenleiste, die Einstellungen hinter dem Zahnrad
 * der Kopfleiste, die Flotte ist der veranstaltungsübergreifende Bereich des Anbieters. Der Reiter
 * steht als `?tab=` in der Adresse (ADR-0103); der Kopf zählt die offene Arbeit.
 */
const TAB_TITLE_KEYS = {
    requests: 'apps.areas.requests',
    assignment: 'apps.areas.assignment',
    damages: 'apps.areas.damages',
} as const satisfies Record<MaterialTab, string>

const MaterialDashboardPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const navigate = useNavigate()

    const {eventId} = eventMaterialRoute.useParams()
    const search = eventMaterialRoute.useSearch()
    const activeTab = resolveMaterialTab(search.tab)

    const mayReadGlobal = user.checkPrivilege(readMaterialGlobal)
    const providerId = effectiveProviderId({
        ownProviderId: user.loggedIn ? user.materialProviderId : undefined,
        mayReadGlobal,
        searchProvider: search.provider,
    })
    const switchable = showsProviderSwitch({
        ownProviderId: user.loggedIn ? user.materialProviderId : undefined,
        mayReadGlobal,
        searchProvider: search.provider,
    })
    const canWrite = useMaterialWrite(providerId)

    const {data: event} = useFetch(signal => getEvent({signal, path: {eventId}}), {
        deps: [eventId],
    })
    // Für das eigene Konto des Anbieters: wessen Daten das sind, steht sonst nirgends. Scheitert
    // der Abruf, bleibt es beim allgemeinen Untertitel.
    const {data: provider} = useFetch(
        signal => getMaterialProvider({signal, path: {providerId: providerId ?? ''}}),
        {
            preCondition: () => providerId !== undefined && !switchable,
            deps: [providerId, switchable],
        },
    )
    const goToTab = (tab: 'requests' | 'assignment') =>
        void navigate({from: eventMaterialRoute.fullPath, search: prev => ({...prev, tab})})
    const title = t(TAB_TITLE_KEYS[activeTab])
    useDocumentTitle(event?.name, title)

    const overviewState = useMaterialOverview({eventId, providerId})
    const {overview, pending, error, reload} = overviewState
    const conflicts = useMaterialConflicts(overview)

    const openRequests = requestFilterCounts(overview?.requests ?? []).OPEN
    const work = assignmentWork(overview?.requests ?? [], conflicts)
    const assignmentOpen = work.unassigned + work.withConflicts

    return (
        <Box>
            <PageHeader
                title={title}
                subtitle={
                    provider?.name
                        ? t('material.dashboard.subtitleProvider', {name: provider.name})
                        : t('material.dashboard.subtitle')
                }
                meta={
                    (switchable || overview !== undefined) && (
                        <Stack direction={'row'} gap={1} alignItems={'center'} flexWrap={'wrap'}>
                            {switchable && providerId && (
                                <MaterialProviderSwitch
                                    providerId={providerId}
                                    onSwitch={() =>
                                        void navigate({
                                            from: eventMaterialRoute.fullPath,
                                            search: prev => ({...prev, provider: undefined}),
                                        })
                                    }
                                />
                            )}
                            {/* Offene Arbeit (früher als Zähler an den Reitern). */}
                            {openRequests > 0 && (
                                <Chip
                                    size={'small'}
                                    color={'primary'}
                                    variant={'outlined'}
                                    label={t('material.dashboard.work.requests', {
                                        count: openRequests,
                                    })}
                                    onClick={() => goToTab('requests')}
                                    sx={{cursor: 'pointer'}}
                                />
                            )}
                            {assignmentOpen > 0 && (
                                <Chip
                                    size={'small'}
                                    color={'primary'}
                                    variant={'outlined'}
                                    label={t('material.dashboard.work.assignment', {
                                        count: assignmentOpen,
                                    })}
                                    onClick={() => goToTab('assignment')}
                                    sx={{cursor: 'pointer'}}
                                />
                            )}
                            {overview !== undefined &&
                                openRequests === 0 &&
                                assignmentOpen === 0 && (
                                    <Chip
                                        size={'small'}
                                        variant={'outlined'}
                                        label={t('material.dashboard.work.none')}
                                    />
                                )}
                            {overview?.requestsClosed && (
                                <Chip size={'small'} label={t('material.dashboard.closed')} />
                            )}
                        </Stack>
                    )
                }
                actions={
                    providerId && (
                        <Stack direction={'row'} spacing={1} alignItems={'center'}>
                            <Tooltip title={t('material.requests.reload')}>
                                <span>
                                    <IconButton
                                        aria-label={t('material.requests.reload')}
                                        onClick={reload}
                                        disabled={pending}
                                        sx={{cursor: 'pointer'}}>
                                        <RefreshIcon />
                                    </IconButton>
                                </span>
                            </Tooltip>
                        </Stack>
                    )
                }
            />
            {!providerId ? (
                <MaterialProviderPicker
                    mayReadGlobal={mayReadGlobal}
                    onSelect={provider =>
                        void navigate({
                            from: eventMaterialRoute.fullPath,
                            search: prev => ({...prev, provider}),
                        })
                    }
                />
            ) : error && !overview ? (
                <ErrorState
                    message={t('common.load.error.single', {entity: t('material.material')})}
                    onRetry={reload}
                />
            ) : !overview ? (
                <LoadingState variant={'section'} />
            ) : (
                <Box>
                    {activeTab === 'requests' && (
                        <MaterialRequestsPanel
                            eventId={eventId}
                            providerId={providerId}
                            overview={overview}
                            canWrite={canWrite}
                            reload={reload}
                        />
                    )}
                    {activeTab === 'assignment' && (
                        <MaterialAssignmentPanel
                            eventId={eventId}
                            providerId={providerId}
                            overview={overview}
                            conflicts={conflicts}
                            pending={pending}
                            canWrite={canWrite}
                            reload={reload}
                        />
                    )}
                    {activeTab === 'damages' && (
                        <MaterialDamagesPanel
                            eventId={eventId}
                            providerId={providerId}
                            overview={overview}
                            pending={pending}
                            canWrite={canWrite}
                            reloadOverview={reload}
                        />
                    )}
                </Box>
            )}
        </Box>
    )
}

export default MaterialDashboardPage
