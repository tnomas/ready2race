import {useTranslation} from 'react-i18next'
import {Box, Stack, Typography} from '@mui/material'
import {format, parseISO} from 'date-fns'
import type {EventScheduleDto, WorkShiftWithAssignedUsersDto} from '@api/types.gen'
import {CheckPanel, type CheckItem} from '@components/ui'
import {inspectPlan, inspectShifts, runLabel} from './operations'

export function PlanReview({
    schedule,
    days,
    shifts,
}: {
    schedule: EventScheduleDto
    days: readonly string[]
    shifts?: WorkShiftWithAssignedUsersDto[]
}) {
    const {t} = useTranslation()
    const report = inspectPlan(schedule, days)
    const items: CheckItem[] = []
    function add(
        id: string,
        title: string,
        lines: string[],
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
                            sx={{'& summary': {cursor: 'pointer', color: 'text.primary'}}}>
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
    add('clarify', t('operations.clarify'), report.clarify.map(runLabel), 'error')
    add('invalid', t('operations.invalid'), report.invalid.map(runLabel), 'error')
    add(
        'outside',
        t('operations.outside'),
        report.outside.map(
            s => format(parseISO(s.startTime), t('format.datetime')) + ' · ' + runLabel(s),
        ),
        'error',
    )
    add(
        'missing',
        t('operations.missing'),
        report.missing.map(m =>
            [m.competitionName, m.roundName, m.matchName].filter(Boolean).join(' · '),
        ),
    )
    add(
        'parallel',
        t('operations.parallel'),
        report.parallel.map(
            g =>
                format(parseISO(g[0].startTime), t('format.datetime')) +
                ' · ' +
                g.map(runLabel).join(' / '),
        ),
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
        </Stack>
    )
}
