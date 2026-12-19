import {useSettingsLink} from '@components/event/settings/useSettingsLink.ts'
import {ReactNode, useState} from 'react'
import {Box, Button, Card, Collapse, Divider, Stack, Typography} from '@mui/material'
import AutoModeOutlined from '@mui/icons-material/AutoModeOutlined'
import ExpandMore from '@mui/icons-material/ExpandMore'
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined'
import TouchAppOutlined from '@mui/icons-material/TouchAppOutlined'
import {useTranslation} from 'react-i18next'
import {format} from 'date-fns'
import {getEventMatches} from '@api/sdk.gen.ts'
import {ChainProgressionMode, EventScheduleDto} from '@api/types.gen.ts'
import {updateExecutionGlobal} from '@authorization/privileges.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useFetch} from '@utils/hooks.ts'
import {TextLink} from '@components/ui'
import StatusChip from '@components/event/match/StatusChip.tsx'
import {matchStatusChip} from '@components/event/match/matchStatusChip.ts'
import MatchCallButton from '@components/event/match/MatchCallButton.tsx'
import {MatchCall} from '@components/event/match/useMatchCall.ts'
import {
    BandGroup,
    BandMatch,
    bandCallOffered,
    bandMatchLabel,
    ManualReason,
    raceDayBand,
} from './raceDayBandLogic.ts'

type Props = {
    eventId: string
    challengeEvent: boolean
    schedule: EventScheduleDto
    /** Zähler der Zeitplan-Abrufe: Push und Sicherheitsnetz laden auch die Lauf-Liste nach. */
    version: number
    matchCall: MatchCall
    now: Date
}

const manualKeys: Record<ManualReason, `event.raceDay.band.manual.${ManualReason}`> = {
    firstOfDay: 'event.raceDay.band.manual.firstOfDay',
    chainOff: 'event.raceDay.band.manual.chainOff',
    idle: 'event.raceDay.band.manual.idle',
}

const automaticKey = (mode: ChainProgressionMode) =>
    mode === 'SCHIEDSRICHTER'
        ? ('event.raceDay.band.automatic.referee' as const)
        : mode === 'REGATTABUERO'
          ? ('event.raceDay.band.automatic.office' as const)
          : ('event.raceDay.band.automatic.off' as const)

/**
 * Das Band „Jetzt" über dem Zeitplan (Design 5.5, ADR-0114): auf einen Blick, was gerade ist
 * (In Vorbereitung, Läuft, Klärung), was die Automatik nach einem beendeten Lauf tut und wo ein
 * Handgriff nötig ist — der erste Start des Tages, eine Startgruppe bei abgeschalteter Automatik,
 * Läufe ohne Slot. Entschieden wird in `raceDayBandLogic.ts`; hier wird nur gemalt.
 *
 * Es liest die Zeitplan-Antwort des umgebenden Zeitplans (derselbe Push-Kanal, dasselbe
 * Sicherheitsnetz). Nur für Läufe ohne Slot holt es die Lauf-Liste nach: Sie sagt, ob es den
 * Lauf schon gibt und er offen ist — und nur, wer aufrufen darf.
 */
const RaceDayBand = ({eventId, challengeEvent, schedule, version, matchCall, now}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const canCall = user.checkPrivilege(updateExecutionGlobal)
    const raceDaySettings = useSettingsLink(eventId, {section: 'raceDay'})
    const [unplannedOpen, setUnplannedOpen] = useState(false)

    const needsMatches = canCall && !challengeEvent && schedule.unplannedSetupMatches.length > 0
    const {data: matches} = useFetch(
        signal => getEventMatches({signal, path: {eventId}, query: {withoutPlaces: true}}),
        {preCondition: () => needsMatches, deps: [eventId, version, needsMatches]},
    )

    const model = raceDayBand({
        challengeEvent,
        mode: schedule.chainProgressionMode,
        slots: schedule.slots,
        unplanned: schedule.unplannedSetupMatches,
        matches: needsMatches ? (matches ?? null) : null,
    })
    if (model.kind === 'none') return null

    const today = format(now, 'yyyy-MM-dd')
    const timeOf = (startTime?: string) =>
        startTime
            ? startTime.slice(0, 10) === today
                ? format(new Date(startTime), t('format.time'))
                : `${format(new Date(startTime), t('format.date'))} ${format(new Date(startTime), t('format.time'))}`
            : '–'

    const links = (m: BandMatch): ReactNode => (
        <Stack
            direction={'row'}
            spacing={1.5}
            sx={{
                minWidth: 0,
                overflowWrap: 'anywhere',
                typography: 'body2',
                '& a': {fontSize: 'inherit'},
            }}>
            {canCall && m.competitionId && (
                <TextLink
                    to={'/event/$eventId/competition/$competitionId'}
                    params={{eventId, competitionId: m.competitionId}}
                    search={{tab: 'execution', match: m.matchId ?? undefined}}>
                    {t('event.raceDay.band.toExecution')}
                </TextLink>
            )}
        </Stack>
    )

    const callButton = (m: BandMatch) =>
        canCall && m.matchId && bandCallOffered(m) ? (
            <MatchCallButton
                matchCall={matchCall}
                called={m.called}
                size={'small'}
                target={{
                    matchId: m.matchId,
                    competitionId: m.competitionId,
                    label: bandMatchLabel(m),
                }}
            />
        ) : null

    const matchRow = (m: BandMatch, opts: {time?: boolean; call?: boolean} = {}) => (
        <Box
            key={m.key}
            sx={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                columnGap: 1.5,
                rowGap: 0.5,
                py: 0.75,
            }}>
            {opts.time !== false && (
                <Typography
                    variant={'body2'}
                    sx={{fontVariantNumeric: 'tabular-nums', minWidth: 44, fontWeight: 600}}>
                    {timeOf(m.startTime)}
                </Typography>
            )}
            <Typography variant={'body2'} sx={{flex: '1 1 12rem', minWidth: 0}}>
                {bandMatchLabel(m)}
            </Typography>
            <StatusChip chip={matchStatusChip(m.status, m.startTime, now)} />
            <Stack direction="row" alignItems="center" gap={1.5} flexWrap="wrap">
                {links(m)}
                {opts.call && callButton(m)}
            </Stack>
        </Box>
    )

    const groupRows = (g: BandGroup, call: boolean) => g.matches.map(m => matchRow(m, {call}))

    const section = (label: ReactNode, children: ReactNode, tone?: 'action') => (
        <Box
            sx={{
                px: 2,
                py: 1,
                ...(tone === 'action'
                    ? {borderLeft: 4, borderColor: 'warning.main', bgcolor: 'action.hover'}
                    : {}),
            }}>
            <Typography
                variant={'subtitle2'}
                component={'h3'}
                color={'text.secondary'}
                sx={{display: 'flex', alignItems: 'center', gap: 0.75, lineHeight: 2}}>
                {label}
            </Typography>
            {children}
        </Box>
    )

    const nothing = model.current.length === 0 && !model.manual && !model.waitingForRound
    const settingsLink = canCall ? (
        // Einstellungen › Renntag (Spec 4.1).
        <TextLink {...raceDaySettings}>{t('event.raceDay.band.automatic.setting')}</TextLink>
    ) : null

    return (
        <Card variant={'outlined'} component={'section'} aria-label={t('event.raceDay.band.title')}>
            <Box
                sx={{
                    px: 2,
                    py: 1.25,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: 2,
                    rowGap: 0.5,
                }}>
                <Typography variant={'h3'} component={'h2'} sx={{fontSize: '1.125rem'}}>
                    {t('event.raceDay.band.title')}
                </Typography>
                <Typography
                    variant={'body2'}
                    color={'text.secondary'}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.75,
                        flex: '1 1 16rem',
                        minWidth: 0,
                        overflowWrap: 'anywhere',
                    }}>
                    <AutoModeOutlined
                        fontSize={'small'}
                        color={model.automatic === 'off' ? 'disabled' : 'success'}
                    />
                    <span>
                        {t(automaticKey(schedule.chainProgressionMode))} {settingsLink}
                    </span>
                </Typography>
            </Box>
            <Divider />
            {model.manual &&
                section(
                    <>
                        <TouchAppOutlined fontSize={'inherit'} />
                        {t(manualKeys[model.manual.reason])}
                    </>,
                    groupRows(model.manual.group, true),
                    'action',
                )}
            {model.waitingForRound &&
                section(
                    <>
                        <HourglassEmptyOutlined fontSize={'inherit'} />
                        {t('event.raceDay.band.waiting')}
                    </>,
                    model.waitingForRound.matches.map(m => matchRow(m)),
                )}
            {model.current.length > 0 &&
                section(
                    t('event.raceDay.band.current'),
                    model.current.map(m => matchRow(m, {call: true})),
                )}
            {nothing && (
                <Box sx={{px: 2, py: 1.5}}>
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {model.next.length > 0
                            ? t('event.raceDay.band.nothingCurrent')
                            : t('event.raceDay.band.allDone')}
                    </Typography>
                </Box>
            )}
            {model.next.length > 0 &&
                section(
                    t('event.raceDay.band.next'),
                    model.next.flatMap(g => groupRows(g, false)),
                )}
            {model.unplannedCallable.length > 0 && (
                <>
                    <Divider />
                    <Box sx={{px: 2, py: 0.5}}>
                        <Button
                            size={'small'}
                            color={'inherit'}
                            onClick={() => setUnplannedOpen(o => !o)}
                            aria-expanded={unplannedOpen}
                            aria-controls={`unplanned-${eventId}`}
                            endIcon={
                                <ExpandMore
                                    sx={{
                                        transform: unplannedOpen ? 'rotate(180deg)' : undefined,
                                        transition: 'transform 150ms',
                                    }}
                                />
                            }
                            sx={{minHeight: 44, cursor: 'pointer', textTransform: 'none'}}>
                            {model.unplannedCallable.length === model.unplannedTotal
                                ? t('event.raceDay.band.unplanned.title', {
                                      count: model.unplannedTotal,
                                  })
                                : t('event.raceDay.band.unplanned.titleOf', {
                                      count: model.unplannedCallable.length,
                                      total: model.unplannedTotal,
                                  })}
                        </Button>
                        <Collapse in={unplannedOpen} id={`unplanned-${eventId}`}>
                            <Typography variant={'body2'} color={'text.secondary'} sx={{pb: 0.5}}>
                                {t('event.raceDay.band.unplanned.hint')}
                                {model.unplannedCallable.length < model.unplannedTotal &&
                                    ` ${t('event.raceDay.band.unplanned.notCallable')}`}
                            </Typography>
                            {model.unplannedCallable.map(m =>
                                matchRow(m, {time: false, call: true}),
                            )}
                        </Collapse>
                    </Box>
                </>
            )}
        </Card>
    )
}

export default RaceDayBand
