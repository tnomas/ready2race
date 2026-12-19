import {Box, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {format, isSameDay} from 'date-fns'
import {CheckPanel} from '@components/ui'
import {RunLink} from './RunLink'
import {runLabel} from './operations'
import type {programWindows} from './programWindows'

type Review = ReturnType<typeof programWindows>
export function ProgramReview({
    report,
    eventId,
    preview = false,
    close,
}: {
    report: Review
    eventId?: string
    preview?: boolean
    close?: () => void
}) {
    const {t} = useTranslation()
    if (!report.current.length && !report.previous) return null
    const entry = ({slot, start, end}: Review['current'][number]['run']) => (
        <Box>
            <RunLink eventId={eventId} target={'slot:' + slot.id} close={close}>
                {format(start, t('format.date') + ' ' + t('format.timeWithSeconds'))}
                {end > start
                    ? ' – ' +
                      format(
                          end,
                          (isSameDay(start, end) ? '' : t('format.date') + ' ') +
                              t('format.timeWithSeconds'),
                      )
                    : ''}{' '}
                · {runLabel(slot)}
            </RunLink>
        </Box>
    )
    const line = ({run, program, isNew}: Review['current'][number]) => (
        <Box key={run.slot.id + ':' + program.slot.id} sx={{mt: 1}}>
            {isNew && (
                <Typography variant="body2" color="text.primary" fontWeight={600}>
                    {t('operations.newOverlap')}
                </Typography>
            )}
            {!report.recorded && run.slot.matchStartedAt && (
                <Typography variant="body2" fontWeight={600}>
                    {t(run.end > run.start ? 'operations.estimatedEnd' : 'operations.startOnly')}
                </Typography>
            )}
            {entry(run)}
            {entry(program)}
        </Box>
    )
    const [first, ...rest] = [...report.current].sort((a, b) => Number(b.isNew) - Number(a.isNew))
    return (
        <CheckPanel
            items={[
                {
                    id: report.recorded ? 'recordedProgram' : 'program',
                    severity: report.added ? 'warning' : 'info',
                    title: report.recorded
                        ? t('operations.recordedProgram')
                        : first
                          ? t('operations.programTitle')
                          : t('operations.programClear'),
                    detail: (
                        <>
                            {report.recorded && (
                                <Typography variant="body2">
                                    {t('operations.recordedHint')}
                                </Typography>
                            )}
                            {preview && (
                                <Typography variant="body2">
                                    {t('operations.programComparison', {
                                        before: report.previous,
                                        after: report.current.length,
                                        added: report.added,
                                    })}
                                </Typography>
                            )}
                            {preview && report.resolved.length > 0 && (
                                <Box
                                    component="details"
                                    sx={{mt: 1, '& summary': {cursor: 'pointer'}}}>
                                    <summary>
                                        {t('operations.resolvedProgram', {
                                            total: report.resolved.length,
                                        })}
                                    </summary>
                                    {report.resolved.map(pair => line({...pair, isNew: false}))}
                                </Box>
                            )}
                            {first && line(first)}
                            {rest.length > 0 && (
                                <Box
                                    component="details"
                                    sx={{
                                        '& summary': {
                                            cursor: 'pointer',
                                            color: 'text.primary',
                                            mt: 1,
                                        },
                                    }}>
                                    <summary>{t('operations.more', {count: rest.length})}</summary>
                                    {rest.map(line)}
                                </Box>
                            )}
                        </>
                    ),
                },
            ]}
        />
    )
}
