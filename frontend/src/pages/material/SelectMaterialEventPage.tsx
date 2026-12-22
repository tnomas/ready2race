import {Box, Chip, Divider, Paper, Stack, Typography} from '@mui/material'
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined'
import DirectionsBoatOutlined from '@mui/icons-material/DirectionsBoatOutlined'
import ChevronRight from '@mui/icons-material/ChevronRight'
import {useTranslation} from 'react-i18next'
import {useNavigate} from '@tanstack/react-router'
import {materialIndexRoute} from '@routes'
import {useUser} from '@contexts/user/UserContext.ts'
import {readMaterialGlobal} from '@authorization/privileges.ts'
import {useFetch} from '@utils/hooks.ts'
import {getMaterialProviderEvents} from '@api/sdk.gen.ts'
import {MaterialProviderEventDto} from '@api/types.gen.ts'
import {format} from 'date-fns'
import {groupProviderEvents, providerEventWork} from '@components/material/materialPartiesLogic.ts'
import {settingsSectionLink} from '../event/eventSettingsPageLogic.ts'
import {useSentence} from '@components/material/useSentence.ts'
import {
    ButtonLink,
    EmptyState,
    ErrorState,
    ListItemButtonLink,
    LoadingState,
    PageHeader,
} from '@components/ui'
import MaterialProviderPicker from '@components/material/MaterialProviderPicker.tsx'
import MaterialProviderSwitch from '@components/material/MaterialProviderSwitch.tsx'
import MaterialInvitationAnswer from '@components/material/MaterialInvitationAnswer.tsx'
import {useMaterialWrite} from '@components/material/useMaterialWrite.ts'
import {effectiveProviderId, showsProviderSwitch} from './materialDashboardLogic.ts'

/**
 * Einstieg des Materialanbieters außerhalb einer Veranstaltung: zuerst, was eine Antwort braucht
 * (Einladungen beantwortet er gleich hier, Bedarf in der Veranstaltung), dann die Veranstaltungen,
 * zu denen der Anbieter eingeladen ist (je ein Sprung in die App Materialvermietung der
 * Veranstaltung), und der Weg zur Flotte. Konten mit READ MATERIAL GLOBAL ohne eigene Zuordnung wählen zuerst einen
 * Anbieter (`?provider=`).
 */
const SelectMaterialEventPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const search = materialIndexRoute.useSearch()
    const navigate = useNavigate()

    const mayReadGlobal = user.checkPrivilege(readMaterialGlobal)
    const providerId = effectiveProviderId({
        ownProviderId: user.loggedIn ? user.materialProviderId : undefined,
        mayReadGlobal,
        searchProvider: search.provider,
    })
    const providerSearch = search.provider ? {provider: search.provider} : {}
    const switchable = showsProviderSwitch({
        ownProviderId: user.loggedIn ? user.materialProviderId : undefined,
        mayReadGlobal,
        searchProvider: search.provider,
    })

    const {
        data: events,
        pending,
        error,
        reload,
    } = useFetch(
        signal => getMaterialProviderEvents({signal, path: {providerId: providerId ?? ''}}),
        {
            preCondition: () => providerId !== undefined,
            deps: [providerId],
        },
    )

    const sentence = useSentence()
    const mayAnswer = useMaterialWrite(providerId)
    const groups = groupProviderEvents(events ?? [], format(new Date(), 'yyyy-MM-dd'))
    const eventDates = (event: MaterialProviderEventDto): string =>
        event.dateFrom == null || event.dateTo == null
            ? t('material.parties.events.noDays')
            : event.dateFrom === event.dateTo
              ? format(new Date(event.dateFrom), t('format.date'))
              : t('material.parties.events.dateRange', {
                    from: format(new Date(event.dateFrom), t('format.date')),
                    to: format(new Date(event.dateTo), t('format.date')),
                })

    return (
        <Box>
            <PageHeader
                title={t('navigation.titles.material')}
                subtitle={t('material.events.subtitle')}
                meta={
                    switchable &&
                    providerId && (
                        <MaterialProviderSwitch
                            providerId={providerId}
                            onSwitch={() =>
                                void navigate({from: materialIndexRoute.fullPath, search: {}})
                            }
                        />
                    )
                }
                actions={
                    providerId && (
                        <ButtonLink
                            to={'/material/fleet'}
                            search={providerSearch}
                            variant={'outlined'}
                            startIcon={<DirectionsBoatOutlined />}>
                            {t('material.fleet.title')}
                        </ButtonLink>
                    )
                }
            />
            {providerId === undefined ? (
                <MaterialProviderPicker
                    mayReadGlobal={mayReadGlobal}
                    onSelect={provider =>
                        void navigate({from: materialIndexRoute.fullPath, search: {provider}})
                    }
                />
            ) : error && !events ? (
                <ErrorState
                    message={t('common.load.error.multiple.short', {entity: t('event.events')})}
                    onRetry={reload}
                />
            ) : pending && !events ? (
                <LoadingState variant={'section'} />
            ) : (events?.length ?? 0) === 0 ? (
                <EmptyState icon={<EventBusyOutlined />} title={t('material.events.none')} />
            ) : (
                <Stack spacing={3} sx={{maxWidth: 720}}>
                    {(
                        [
                            ['needsAnswer', groups.needsAnswer],
                            ['current', groups.current],
                            ['past', groups.past],
                        ] as const
                    ).map(
                        ([group, list]) =>
                            list.length > 0 && (
                                <Box key={group}>
                                    <Typography
                                        variant={'subtitle2'}
                                        color={'text.secondary'}
                                        sx={{mb: 1}}>
                                        {group === 'needsAnswer'
                                            ? t('material.parties.events.needsAnswer')
                                            : group === 'current'
                                              ? t('material.parties.events.current')
                                              : t('material.parties.events.past')}
                                    </Typography>
                                    <Paper variant={'outlined'}>
                                        <Stack divider={<Divider flexItem />}>
                                            {list.map(event =>
                                                event.invitationStatus === 'INVITED' ? (
                                                    <Stack
                                                        key={event.event}
                                                        spacing={1}
                                                        data-material-invited-event={event.event}
                                                        sx={{px: 2, py: 1.5}}>
                                                        <Box>
                                                            <Typography
                                                                fontWeight={600}
                                                                sx={{overflowWrap: 'anywhere'}}>
                                                                {event.eventName}
                                                            </Typography>
                                                            <Typography
                                                                variant={'body2'}
                                                                color={'text.secondary'}>
                                                                {[
                                                                    eventDates(event),
                                                                    sentence.join(
                                                                        providerEventWork(event),
                                                                    ),
                                                                ]
                                                                    .filter(Boolean)
                                                                    .join(' · ')}
                                                            </Typography>
                                                        </Box>
                                                        {mayAnswer && providerId ? (
                                                            <MaterialInvitationAnswer
                                                                eventId={event.event}
                                                                providerId={providerId}
                                                                eventName={event.eventName}
                                                                organizerName={event.organizerName}
                                                                message={event.message}
                                                                onAnswered={reload}
                                                            />
                                                        ) : (
                                                            event.message && (
                                                                <Typography
                                                                    variant={'body2'}
                                                                    sx={{overflowWrap: 'anywhere'}}>
                                                                    {t(
                                                                        'material.parties.invitation.message',
                                                                        {message: event.message},
                                                                    )}
                                                                </Typography>
                                                            )
                                                        )}
                                                    </Stack>
                                                ) : (
                                                    <ListItemButtonLink
                                                        key={event.event}
                                                        {...(group === 'needsAnswer'
                                                            ? settingsSectionLink(
                                                                  event.event,
                                                                  'offers',
                                                              )
                                                            : {
                                                                  to: '/event/$eventId/material',
                                                                  params: {eventId: event.event},
                                                                  search: providerSearch,
                                                              })}
                                                        sx={{cursor: 'pointer', py: 1.5, gap: 1}}>
                                                        <Stack sx={{flex: 1, minWidth: 0}}>
                                                            <Typography
                                                                fontWeight={600}
                                                                sx={{overflowWrap: 'anywhere'}}>
                                                                {event.eventName}
                                                            </Typography>
                                                            <Typography
                                                                variant={'body2'}
                                                                color={'text.secondary'}>
                                                                {[
                                                                    eventDates(event),
                                                                    sentence.join(
                                                                        providerEventWork(event),
                                                                    ),
                                                                ]
                                                                    .filter(Boolean)
                                                                    .join(' · ')}
                                                            </Typography>
                                                        </Stack>
                                                        <Chip
                                                            size={'small'}
                                                            variant={'outlined'}
                                                            label={
                                                                event.requestsClosed
                                                                    ? t('material.dashboard.closed')
                                                                    : t('material.events.open')
                                                            }
                                                        />
                                                        <ChevronRight color={'action'} />
                                                    </ListItemButtonLink>
                                                ),
                                            )}
                                        </Stack>
                                    </Paper>
                                </Box>
                            ),
                    )}
                </Stack>
            )}
        </Box>
    )
}

export default SelectMaterialEventPage
