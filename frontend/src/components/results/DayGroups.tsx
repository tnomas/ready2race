import {ReactNode, useId} from 'react'
import {Button, Stack, Typography} from '@mui/material'
import {format} from 'date-fns'
import {useTranslation} from 'react-i18next'
import {groupByDay} from './myEvent/myEventDays'

/** Sprünge bleiben in der jeweiligen Liste. Überfällige Läufe können denselben Tag
 * erneut eröffnen, deshalb führt jeder Knopf zum ersten Block dieses Tages. */
export function DayGroups<T extends {startTime?: string | null}>({
    items,
    showDays,
    program = false,
    children,
}: {
    items: T[]
    showDays?: boolean
    program?: boolean
    children: (entries: T[]) => ReactNode
}) {
    const prefix = useId()
    const {t, i18n} = useTranslation()
    const groups = groupByDay(items)
    const targets = new Map<string, number>()
    if (showDays)
        groups.forEach(({day}, index) => {
            if (day && !targets.has(day)) targets.set(day, index)
        })
    const id = (index: number) => prefix + '-day-' + index
    return (
        <>
            {targets.size > 1 && (
                <Stack
                    role="group"
                    aria-label={t('myEvent.jumpDay')}
                    direction="row"
                    gap={1}
                    sx={{overflowX: 'auto', maxWidth: '100%', py: 0.5}}>
                    {[...targets].map(([day, index]) => (
                        <Button
                            key={day}
                            variant="outlined"
                            aria-controls={id(index)}
                            sx={{
                                minHeight: 44,
                                flexShrink: 0,
                                whiteSpace: 'nowrap',
                                textTransform: 'none',
                            }}
                            onClick={() => {
                                const heading = document.getElementById(id(index))
                                heading?.focus({preventScroll: true})
                                heading?.scrollIntoView({block: 'start'})
                            }}>
                            {new Date(groups[index].items[0].startTime!).toLocaleDateString(
                                i18n.language,
                                {weekday: 'short', day: '2-digit', month: 'short', year: 'numeric'},
                            )}
                        </Button>
                    ))}
                </Stack>
            )}
            {groups.map((group, index) => (
                <section key={(group.day ?? 'undated') + '-' + index}>
                    {showDays && group.day && (
                        <Typography
                            id={id(index)}
                            tabIndex={-1}
                            component={program ? 'h2' : 'h4'}
                            variant={program ? 'h2' : 'body2'}
                            sx={{
                                scrollMarginTop: '8rem',
                                ...(program
                                    ? {mb: 1}
                                    : {fontWeight: 700, pt: 1, pb: 0.25, color: 'text.secondary'}),
                            }}>
                            {format(new Date(group.items[0].startTime!), t('format.date'))}
                        </Typography>
                    )}
                    {children(group.items)}
                </section>
            ))}
        </>
    )
}
