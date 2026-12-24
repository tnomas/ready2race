import {Alert, Box, Chip, IconButton, Stack, Tooltip} from '@mui/material'
import RefreshIcon from '@mui/icons-material/Refresh'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {eventMaterialRoute} from '@routes'
import {useFetch} from '@utils/hooks.ts'
import {getEvent} from '@api/sdk.gen.ts'
import {useDocumentTitle} from '@utils/useDocumentTitle.ts'
import SailingOutlined from '@mui/icons-material/SailingOutlined'
import {ButtonLink, EmptyState, ErrorState, LoadingState, PageHeader} from '@components/ui'
import MaterialBillingExportButton from '@components/material/MaterialBillingExportButton.tsx'
import MaterialRequestsPanel from '@components/material/MaterialRequestsPanel.tsx'
import MaterialAssignmentPanel from '@components/material/MaterialAssignmentPanel.tsx'
import MaterialDamagesPanel from '@components/material/MaterialDamagesPanel.tsx'
import EventMaterialProviderPicker from '@components/material/EventMaterialProviderPicker.tsx'
import MaterialProviderSwitch from '@components/material/MaterialProviderSwitch.tsx'
import {useEventProvider} from '@components/material/useEventMaterialProviders.ts'
import {useMaterialWrite} from '@components/material/useMaterialWrite.ts'
import MaterialInvitationAnswer from '@components/material/MaterialInvitationAnswer.tsx'
import {
    actedByOrganizer,
    actsAtEventAs,
    invitationSentence,
} from '@components/material/materialPartiesLogic.ts'
import {useFormatDate, useSentence} from '@components/material/useSentence.ts'
import {useMaterialOverview} from '@components/material/useMaterialOverview.ts'
import {useMaterialConflicts} from '@components/material/useMaterialConflicts.ts'
import {assignmentWork, requestFilterCounts} from '@components/material/materialWorkplace.ts'
import {settingsSectionLink} from '../event/eventSettingsPageLogic.ts'
import {MaterialTab, resolveMaterialTab} from './materialDashboardLogic.ts'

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
    const navigate = useNavigate()

    const {eventId} = eventMaterialRoute.useParams()
    const search = eventMaterialRoute.useSearch()
    const activeTab = resolveMaterialTab(search.tab)

    // Der Anbieter der Fläche: der eigene, sonst (Ausrichter, Betreiber) einer der Anbieter der
    // Veranstaltung (ADR-0142). Über Anfragen entscheidet und Stücke teilt zu, wer für den Anbieter
    // schreibt oder die Veranstaltung einrichtet (`actsAtEventAs`); die Schadensakte pflegt nur
    // der Anbieter. Wer keines von beidem darf, liest.
    const eventProvider = useEventProvider(eventId, search.provider)
    const {providerId, provider, switchable} = eventProvider
    // Gearbeitet wird erst nach der Annahme der Einladung; bis dahin steht sie über den Bereichen.
    const actsHere = useMaterialWrite(providerId)
    const invitation = provider?.status
    const actingAs = actsAtEventAs(eventProvider.party, providerId)
    const canWrite = actsHere && invitation === 'ACCEPTED'
    const canDecide = actingAs !== undefined && invitation === 'ACCEPTED'
    const sentence = useSentence()
    const formatDate = useFormatDate()

    const {data: event} = useFetch(signal => getEvent({signal, path: {eventId}}), {
        deps: [eventId],
    })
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
                    actingAs === 'ORGANIZER' && provider?.managedByOrganizer
                        ? t('material.dashboard.subtitleRepresents', {name: provider.name})
                        : actingAs === 'ORGANIZER'
                          ? t('material.dashboard.subtitleOrganizer', {name: provider?.name ?? '…'})
                          : actingAs === undefined && providerId !== undefined
                            ? t('material.dashboard.subtitleReadOnly', {
                                  name: provider?.name ?? '…',
                              })
                            : provider?.name
                              ? t('material.dashboard.subtitleProvider', {name: provider.name})
                              : t('material.dashboard.subtitle')
                }
                meta={
                    (switchable || overview !== undefined) && (
                        <Stack direction={'row'} gap={1} alignItems={'center'} flexWrap={'wrap'}>
                            {switchable && providerId && (
                                <MaterialProviderSwitch
                                    providerId={providerId}
                                    name={provider?.name}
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
                            {/* „Nichts zu tun“ stimmt nicht, solange die Einladung auf Antwort wartet. */}
                            {overview !== undefined &&
                                invitation !== 'INVITED' &&
                                openRequests === 0 &&
                                assignmentOpen === 0 && (
                                    <Chip
                                        size={'small'}
                                        variant={'outlined'}
                                        label={t('material.dashboard.work.none')}
                                    />
                                )}
                            {overview?.requestsClosed && (
                                <Chip
                                    size={'small'}
                                    label={
                                        actedByOrganizer(overview.requestsClosedBy)
                                            ? t('material.dashboard.closedByOrganizer')
                                            : t('material.dashboard.closed')
                                    }
                                />
                            )}
                        </Stack>
                    )
                }
                actions={
                    providerId && (
                        <Stack direction={'row'} spacing={1} alignItems={'center'}>
                            {overview && (
                                <MaterialBillingExportButton
                                    eventId={eventId}
                                    providerId={providerId}
                                />
                            )}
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
            {eventProvider.error && !eventProvider.providers ? (
                <ErrorState
                    message={t('common.load.error.multiple.short', {
                        entity: t('material.provider.providers'),
                    })}
                    onRetry={eventProvider.reload}
                />
            ) : eventProvider.none ? (
                <EmptyState
                    icon={<SailingOutlined />}
                    title={t('material.parties.noProvider.title')}
                    description={t('material.parties.noProvider.description')}
                    action={
                        eventProvider.party.managesEvent && (
                            <ButtonLink
                                {...settingsSectionLink(eventId, 'providers')}
                                variant={'contained'}>
                                {t('event.material.invite')}
                            </ButtonLink>
                        )
                    }
                />
            ) : eventProvider.choosing ? (
                <EventMaterialProviderPicker
                    providers={eventProvider.providers ?? []}
                    onSelect={provider =>
                        void navigate({
                            from: eventMaterialRoute.fullPath,
                            search: prev => ({...prev, provider}),
                        })
                    }
                />
            ) : !providerId ? (
                <LoadingState variant={'section'} />
            ) : error && !overview ? (
                <ErrorState
                    message={t('common.load.error.single', {entity: t('material.material')})}
                    onRetry={reload}
                />
            ) : !overview ? (
                <LoadingState variant={'section'} />
            ) : (
                <Box>
                    {provider && invitation !== 'ACCEPTED' && (
                        <Box sx={{mb: 2, maxWidth: 720}}>
                            {actsHere && invitation === 'INVITED' ? (
                                <MaterialInvitationAnswer
                                    eventId={eventId}
                                    providerId={providerId}
                                    message={provider.message}
                                    onAnswered={() => {
                                        eventProvider.reload()
                                        reload()
                                    }}
                                />
                            ) : (
                                <Alert
                                    severity={invitation === 'DECLINED' ? 'warning' : 'info'}
                                    data-material-invitation-state={invitation}>
                                    {`${provider.name}: ${sentence.one(invitationSentence(provider, formatDate))}`}
                                </Alert>
                            )}
                        </Box>
                    )}
                    {activeTab === 'requests' && (
                        <MaterialRequestsPanel
                            eventId={eventId}
                            providerId={providerId}
                            overview={overview}
                            canWrite={canDecide}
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
                            canWrite={canDecide}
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
