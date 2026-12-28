import {shortScreen} from '../../theme/compactViewport'
import ExpandMore from '@mui/icons-material/ExpandMore'
import {useEffect, useId, useState} from 'react'
import {Box, Button, Card, LinearProgress, Stack, Typography} from '@mui/material'
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded'
import {format} from 'date-fns'
import {useTranslation} from 'react-i18next'
import {getCompetitions, getEventSchedule, getEventTimingConfig} from '@api/sdk.gen'
import type {EventDto} from '@api/types.gen'
import {readEventGlobal} from '@authorization/privileges'
import {ButtonLink, TextLink, visuallyHiddenSx} from '@components/ui'
import {useUser} from '@contexts/user/UserContext'
import {nextPreparationStep, planStatus, preparationSteps} from '../../learn/guide'
import {operatingPhase} from '../../learn/operations'
import {useGuideSource} from '../../learn/useGuideSource'
import {usePreparationPresentation, usePreparationRights} from '../../learn/usePreparationSteps'
import {statusTextColor} from '../../theme/themeColors'

/**
 * Der Weg bis zum Regattatag auf der Startseite der Veranstaltung: was erledigt ist, was als
 * Nächstes ansteht, und der direkte Weg dorthin – ohne dass man erst den Veranstaltungscheck
 * aufklappen muss. Zu sehen nur in der Vorbereitung und nur mit Schritten, die das Konto selbst
 * erledigen kann; die Schritte kommen aus `preparationSteps`, dieselbe Liste wie im
 * Veranstaltungscheck. Gibt `null` zurück, solange nichts zu zeigen ist.
 */
export function PreparationPath({
    event,
    days,
    onNext,
}: {
    event: EventDto
    days: string[]
    /** Meldet, ob der Weg gerade einen nächsten Schritt als Hauptaktion zeigt. */
    onNext?: (shown: boolean) => void
}) {
    const {t} = useTranslation()
    const user = useUser()
    const rights = usePreparationRights()
    const id = event.id
    const listId = useId()
    const [expandedEvent, setExpandedEvent] = useState<string | null>(null)
    const expanded = expandedEvent === id
    const reads = user.checkPrivilege(readEventGlobal) && !event.challengeEvent
    const loadPlan = reads && (rights.planning || rights.execution)
    const loadTiming = reads && rights.timing
    const list = useGuideSource(id, loadPlan, signal =>
        getCompetitions({signal, path: {eventId: id}, query: {limit: 1}}),
    )
    const schedule = useGuideSource(id, loadPlan, signal =>
        getEventSchedule({signal, path: {eventId: id}}),
    )
    const system = useGuideSource(id, loadTiming, signal =>
        getEventTimingConfig({signal, path: {eventId: id}}),
    )
    const {present} = usePreparationPresentation(id)

    const total = list.data?.pagination.total
    const plan = total !== undefined && schedule.data ? planStatus(total, schedule.data) : null
    const loaded = (!loadPlan || plan !== null) && (!loadTiming || system.data !== null)
    const phase =
        loadPlan && schedule.data
            ? operatingPhase(schedule.data, days, format(new Date(), 'yyyy-MM-dd'))
            : 'prepare'
    const steps = preparationSteps(
        {
            days: days.length,
            competitions: total,
            plan,
            registrationAvailableFrom: event.registrationAvailableFrom,
            registrationAvailableTo: event.registrationAvailableTo,
            published: event.published,
            registrationsFinalized: event.registrationsFinalized,
            test: event.test,
            timingSystem: system.data?.timingSystem,
        },
        rights,
    )
    const next = nextPreparationStep(steps)
    const visible = reads && loaded && phase === 'prepare' && steps.length > 0
    const showsNext = visible && next !== null
    useEffect(() => onNext?.(showsNext), [onNext, showsNext])
    if (!visible) return null

    const done = steps.filter(step => step.done).length
    const progress = t('learning.guide.progress', {done, total: steps.length})
    const nextShown = next ? present(next) : null
    return (
        <Card
            component="section"
            aria-label={t('prepPath.title')}
            sx={{p: {xs: 1.5, sm: 2}, backgroundImage: 'none', [shortScreen]: {py: 1}}}>
            <Stack
                direction="row"
                flexWrap="wrap"
                useFlexGap
                columnGap={{xs: 2, md: 3}}
                rowGap={1.5}
                alignItems="center">
                <Box sx={{flex: '1 1 21rem', minWidth: 0, containerType: 'inline-size'}}>
                    <Stack
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        flexWrap="wrap"
                        columnGap={1}>
                        <Typography variant="subtitle1" component="h2" sx={{fontWeight: 600}}>
                            {t('prepPath.title')}
                        </Typography>
                        <Button
                            type="button"
                            aria-label={progress}
                            aria-controls={listId}
                            aria-expanded={expanded}
                            onClick={() => setExpandedEvent(expanded ? null : id)}
                            endIcon={
                                <ExpandMore
                                    sx={{transform: expanded ? 'rotate(180deg)' : 'none'}}
                                />
                            }
                            sx={{
                                minHeight: 44,
                                px: 0.5,
                                textAlign: 'left',
                                overflowWrap: 'anywhere',
                            }}>
                            <Box
                                component="span"
                                sx={{'@container (max-width: 26rem)': {display: 'none'}}}>
                                {progress}
                            </Box>
                            <Box
                                component="span"
                                sx={{
                                    display: 'none',
                                    '@container (max-width: 26rem)': {display: 'inline'},
                                }}>
                                {done}/{steps.length}
                            </Box>
                        </Button>
                    </Stack>
                    <LinearProgress
                        variant="determinate"
                        value={(100 * done) / steps.length}
                        aria-label={t('prepPath.title')}
                        sx={{mb: 1, height: 6, borderRadius: 3}}
                    />
                    {nextShown ? (
                        <Typography sx={{overflowWrap: 'anywhere'}}>
                            <Box component="span" sx={{color: 'text.secondary'}}>
                                {t('prepPath.next')}{' '}
                            </Box>
                            <Box component="span" sx={{fontWeight: 600}}>
                                {nextShown.name}
                            </Box>
                        </Typography>
                    ) : (
                        <Typography>{t('prepPath.ready')}</Typography>
                    )}
                </Box>
                {nextShown && (
                    <ButtonLink
                        {...nextShown.link}
                        variant="contained"
                        sx={{
                            minHeight: 44,
                            maxWidth: '100%',
                            overflowWrap: 'anywhere',
                            flex: {xs: '1 1 100%', sm: '0 1 auto'},
                        }}>
                        {t(`prepPath.go.${next!.id}`)}
                    </ButtonLink>
                )}
            </Stack>
            <Box
                component="ol"
                id={listId}
                hidden={!expanded}
                sx={{
                    listStyle: 'none',
                    p: 0,
                    m: 0,
                    mt: 1.5,
                    pt: 1.5,
                    borderTop: 1,
                    borderColor: 'divider',
                    display: expanded ? 'grid' : 'none',
                    gridTemplateColumns: {
                        xs: '1fr',
                        sm: 'repeat(2, minmax(0, 1fr))',
                        lg: 'repeat(4, minmax(0, 1fr))',
                    },
                    columnGap: 3,
                    rowGap: 0.5,
                }}>
                {steps.map((step, index) => {
                    const {name, link} = present(step)
                    const current = step.id === next?.id
                    return (
                        <Box
                            component="li"
                            key={step.id}
                            aria-current={current ? 'step' : undefined}
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,

                                minWidth: 0,
                            }}>
                            {step.done ? (
                                <CheckCircleRounded
                                    fontSize="small"
                                    titleAccess={t('learning.guide.done')}
                                    sx={{
                                        color: theme => statusTextColor(theme, 'success'),
                                        flexShrink: 0,
                                        mt: '2px',
                                    }}
                                />
                            ) : (
                                <Box
                                    aria-hidden
                                    sx={{
                                        width: 20,
                                        height: 20,
                                        flexShrink: 0,
                                        mt: '2px',
                                        borderRadius: '50%',
                                        border: 2,
                                        borderColor: current ? 'primary.main' : 'divider',
                                        color: current ? 'primaryText' : 'text.secondary',
                                        display: 'grid',
                                        placeItems: 'center',
                                        fontSize: 11,
                                        fontWeight: 700,
                                        lineHeight: 1,
                                        fontVariantNumeric: 'tabular-nums',
                                    }}>
                                    {index + 1}
                                </Box>
                            )}
                            <TextLink
                                {...link}
                                sx={{
                                    minWidth: 0,
                                    overflowWrap: 'anywhere',
                                    fontSize: 'body2.fontSize',
                                    display: 'flex',
                                    alignItems: 'center',
                                    flex: 1,
                                    minHeight: 44,
                                    lineHeight: 1.4,
                                    fontWeight: current ? 600 : 400,
                                    color: step.done ? 'text.secondary' : undefined,
                                }}>
                                {name}
                                {!step.done && (
                                    <Box component="span" sx={visuallyHiddenSx}>
                                        {' – '}
                                        {t('learning.guide.open')}
                                    </Box>
                                )}
                            </TextLink>
                        </Box>
                    )
                })}
            </Box>
        </Card>
    )
}
