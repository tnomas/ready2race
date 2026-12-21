import {PropsWithChildren, ReactNode, useMemo} from 'react'
import {Autocomplete, Box, IconButton, Stack, TextField, createFilterOptions} from '@mui/material'
import {NavigateBefore, NavigateNext} from '@mui/icons-material'
import {useNavigate} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {getCompetitions} from '@api/sdk.gen.ts'
import {competitionLabelName, CompetitionTab} from '@components/event/competition/common.ts'
import {useUser} from '@contexts/user/UserContext.ts'

import {IconButtonLink} from '@components/ui'
import {
    adjacentCompetitions,
    competitionTabSearch,
} from '../../../pages/event/competitionPageLogic.ts'

type Props = PropsWithChildren<{
    eventId: string
    competitionId: string
    /** Wird beim Sprung ins nächste Rennen mitgenommen, damit man im Arbeitstab bleibt. */
    activeTab: CompetitionTab
    header: ReactNode
    /** Ändert sich der Wert (z. B. nach dem Bearbeiten), lädt die Liste neu. */
    listVersion?: number
}>

const CompetitionNavigation = ({
    eventId,
    competitionId,
    activeTab,
    header,
    listVersion,
    children,
}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const feedback = useFeedback()
    const navigate = useNavigate()
    const {data, pending} = useFetch(
        signal =>
            getCompetitions({
                signal,
                path: {eventId},
                query: {sort: JSON.stringify([{field: 'IDENTIFIER', direction: 'ASC'}])},
            }),
        {
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.multiple.short', {
                            entity: t('event.competition.competitions'),
                        }),
                    )
                }
            },
            deps: [eventId, listVersion],
        },
    )

    const competitions = useMemo(() => data?.data ?? [], [data])
    const current = competitions.find(c => c.id === competitionId)
    const {previous, next} = adjacentCompetitions(competitions, competitionId)

    const stepButton = (
        target: (typeof competitions)[number] | undefined,
        label: string,
        icon: ReactNode,
    ) =>
        target ? (
            <IconButtonLink
                to={'/event/$eventId/competition/$competitionId'}
                params={{eventId, competitionId: target.id}}
                search={competitionTabSearch(activeTab)}
                aria-label={`${label}: ${competitionLabelName(target.properties.identifier, target.properties.name)}`}
                title={`${label}: ${competitionLabelName(target.properties.identifier, target.properties.name)}`}
                sx={{cursor: 'pointer'}}>
                {icon}
            </IconButtonLink>
        ) : (
            // Am Rand bleibt der Knopf stehen (deaktiviert), damit die Gruppe nicht springt.
            <IconButton disabled aria-label={label}>
                {icon}
            </IconButton>
        )

    return (
        <>
            {user.loggedIn && (pending || competitions.length > 1) && (
                <Stack
                    component="nav"
                    direction="row"
                    alignItems="center"
                    gap={0.5}
                    mb={2}
                    aria-label={t('event.competition.page.navigationLabel')}>
                    {stepButton(previous, t('event.competition.page.previous'), <NavigateBefore />)}
                    <Autocomplete
                        sx={{width: 440, maxWidth: '100%', minWidth: 0}}
                        size="small"
                        loading={pending}
                        selectOnFocus
                        openOnFocus
                        autoHighlight
                        clearOnBlur
                        options={competitions}
                        value={current ?? null}
                        isOptionEqualToValue={(a, b) => a.id === b.id}
                        getOptionKey={c => c.id}
                        getOptionLabel={({properties: p}) =>
                            competitionLabelName(p.identifier, p.name)
                        }
                        filterOptions={createFilterOptions<(typeof competitions)[number]>({
                            stringify: ({properties: p}) =>
                                [p.identifier, p.shortName, p.name].join(' '),
                        })}
                        onChange={(_, c) => {
                            if (c)
                                void navigate({
                                    to: '/event/$eventId/competition/$competitionId',
                                    params: {eventId, competitionId: c.id},
                                    search: competitionTabSearch(activeTab),
                                })
                        }}
                        renderInput={params => (
                            <TextField
                                {...params}
                                // Ohne schwebende Beschriftung: Sie lag über dem gewählten Wert.
                                placeholder={t('event.competition.navigation.filter')}
                                inputProps={{
                                    ...params.inputProps,
                                    'aria-label': t('event.competition.competitions'),
                                }}
                            />
                        )}
                    />
                    {stepButton(next, t('event.competition.page.next'), <NavigateNext />)}
                </Stack>
            )}
            {header}
            <Box sx={{minWidth: 0}}>{children}</Box>
        </>
    )
}
export default CompetitionNavigation
