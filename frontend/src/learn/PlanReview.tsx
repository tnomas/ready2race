import {ProgramReview} from './ProgramReview'
import {programWindows, recordedProgramWindows, startedRuns} from './programWindows'
import {Fragment, type ReactNode} from 'react'
import {RunLink} from './RunLink'
import {useTranslation} from 'react-i18next'
import {Box, Stack, Typography} from '@mui/material'
import {format, parseISO} from 'date-fns'
import type {EventScheduleDto, WorkShiftWithAssignedUsersDto} from '@api/types.gen'
import {CheckPanel, type CheckItem} from '@components/ui'
import {inspectPlan, inspectShifts, runLabel} from './operations'
import {roundMatchLabel} from '@utils/roundMatchLabel.ts'

export function PlanReview({
    eventId,
    schedule,
    days,
    shifts,
}: {
    eventId?: string
    schedule: EventScheduleDto
    days: readonly string[]
    shifts?: WorkShiftWithAssignedUsersDto[]
}) {
    const {t} = useTranslation()
    const report = inspectPlan(schedule, days)
    const items: CheckItem[] = []
    const recorded = recordedProgramWindows(schedule)
    const link = (s: EventScheduleDto['slots'][number]) => (
        <RunLink eventId={eventId} target={'slot:' + s.id}>
            {runLabel(s)}
        </RunLink>
    )
    function add(
        id: string,
        title: string,
        lines: ReactNode[],
        severity: CheckItem['severity'] = 'warning',
    ) {
        if (!lines.length) return
        items.push({
            id,
            title,
            detail: (
                <>
                    {lines[0]}
                    {lines.length > 1 && (
                        <Box
                            component="details"
                            sx={{
                                overflowWrap: 'anywhere',
                                '& summary': {
                                    cursor: 'pointer',
                                    color: 'text.primary',
                                    minHeight: 44,
                                    py: 1.25,
                                    boxSizing: 'border-box',
                                    fontWeight: 600,
                                },
                                '& > div': {borderTop: 1, borderColor: 'divider', py: 1},
                            }}>
                            <summary>{t('operations.more', {count: lines.length - 1})}</summary>
                            {lines.slice(1).map((text, i) => (
                                <div key={i}>{text}</div>
                            ))}
                        </Box>
                    )}
                </>
            ),
            severity,
        })
    }
    const started = startedRuns(report.runs)
    add(
        'invalidInterval',
        t('operations.invalidInterval'),
        [...started.invalid, ...recorded.invalid].map(link),
    )
    const stamp = t('format.date') + ' ' + t('format.time')
    add(
        'deviations',
        t('operations.startDeviations'),
        started.deviations.map(({slot, actual, planned, kind, minutes}) => (
            <Box sx={{mt: 0.75, fontVariantNumeric: 'tabular-nums'}}>
                <Typography variant="body2" color="text.primary" fontWeight={600}>
                    {link(slot)} ·{' '}
                    {t(kind === 'late' ? 'operations.startLate' : 'operations.startEarly', {
                        minutes,
                    })}
                </Typography>
                <Box>{t('operations.planStamp', {time: format(planned, stamp)})}</Box>
                <Box>{t('operations.actualStamp', {time: format(actual, stamp)})}</Box>
            </Box>
        )),
        'info',
    )
    add('clarify', t('operations.clarify'), report.clarify.map(link), 'error')
    add('invalid', t('operations.invalid'), report.invalid.map(runLabel), 'error')
    add(
        'outside',
        t('operations.outside'),
        report.outside.map(s => (
            <>
                {format(parseISO(s.startTime), t('format.datetime'))} · {link(s)}
            </>
        )),
        'error',
    )
    add(
        'missing',
        t('operations.missing'),
        report.missing.map(m => (
            <RunLink eventId={eventId} target={'match:' + m.setupMatchId}>
                {[m.competitionName, roundMatchLabel(m.roundName, m.matchName)]
                    .filter(Boolean)
                    .join(' · ')}
            </RunLink>
        )),
    )
    add(
        'parallel',
        t('operations.parallel'),
        report.parallel.map(g => (
            <>
                {format(parseISO(g[0].startTime), t('format.datetime'))} ·{' '}
                {g.map((s, i) => (
                    <Fragment key={s.id}>
                        {i > 0 ? ' / ' : ''}
                        {link(s)}
                    </Fragment>
                ))}
            </>
        )),
        'info',
    )
    if (shifts) {
        const check = inspectShifts(shifts)
        const labels = (ids: Set<string>) =>
            shifts
                .filter(s => ids.has(s.id))
                .map(s =>
                    [s.timeFrom.replace('T', ' ').slice(0, 16), s.workTypeName, s.title]
                        .filter(Boolean)
                        .join(' · '),
                )
        add('overlap', t('operations.overlap'), labels(check.overlap), 'error')
        add('short', t('operations.short'), labels(check.short))
    }
    return (
        <Stack spacing={1}>
            <Typography variant="body2" sx={{fontVariantNumeric: 'tabular-nums'}}>
                {t('operations.summary', {
                    total: report.runs.length,
                    finished: report.finished,
                    open: report.missing.length,
                })}
            </Typography>
            <CheckPanel items={items} />
            <ProgramReview report={programWindows(schedule)} eventId={eventId} />
            <ProgramReview report={recorded} eventId={eventId} />
        </Stack>
    )
}
