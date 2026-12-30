import {shortScreen} from '../../theme/compactViewport'
import {ReactNode, useId} from 'react'
import {Box, Button, Stack, Typography} from '@mui/material'
import ArrowUpward from '@mui/icons-material/ArrowUpward'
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
    // Die Langform benötigt mit Abstand ungefähr zwölf rem je Tag.
    const compactDays = `@container (max-width: ${targets.size * 12}rem)`
    const multipleYears = new Set([...targets.keys()].map(day => day.slice(0, 4))).size > 1
    const id = (index: number) => prefix + '-day-' + index
    const firstTarget = targets.values().next().value
    const jump = (target: string) => {
        const node = document.getElementById(target)
        node?.focus({preventScroll: true})
        node?.scrollIntoView({block: 'start', inline: 'nearest'})
    }
    const offset = {scrollMarginTop: '8rem', [shortScreen]: {scrollMarginTop: '4rem'}}
    return (
        <>
            {targets.size > 1 && (
                <Stack
                    role="group"
                    aria-label={t('myEvent.jumpDay')}
                    direction="row"
                    gap={{xs: 0.5, sm: 1}}
                    sx={{
                        flexWrap: 'wrap',
                        containerType: 'inline-size',
                        maxWidth: '100%',
                        py: 0.5,
                    }}>
                    {[...targets].map(([day, index]) => {
                        const date = new Date(groups[index].items[0].startTime!)
                        const fullDate = date.toLocaleDateString(i18n.language, {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                        })
                        return (
                            <Button
                                key={day}
                                id={id(index) + '-button'}
                                aria-label={fullDate}
                                variant="outlined"
                                aria-controls={id(index)}
                                sx={{
                                    ...offset,
                                    minHeight: 44,
                                    flex: '0 0 auto',
                                    [compactDays]: {
                                        flex: '1 0 auto',
                                        maxWidth: '100%',
                                        minWidth: 56,
                                        // Die große Touchfläche bleibt auch im öffentlichen Layout erhalten.
                                        '&&': {px: 0.75, py: 0.5, fontSize: '0.9375rem'},
                                        flexDirection: 'column',
                                        lineHeight: 1.2,
                                    },
                                    whiteSpace: 'nowrap',
                                    textTransform: 'none',
                                }}
                                onClick={() => jump(id(index))}>
                                <Box component="span" sx={{[compactDays]: {display: 'none'}}}>
                                    {date.toLocaleDateString(i18n.language, {
                                        weekday: 'short',
                                        day: '2-digit',
                                        month: 'short',
                                        year: 'numeric',
                                    })}
                                </Box>
                                <Box
                                    component="span"
                                    sx={{
                                        display: 'none',
                                        [compactDays]: {display: 'block'},
                                    }}>
                                    {date.toLocaleDateString(i18n.language, {weekday: 'short'})}
                                    <br />
                                    {date.toLocaleDateString(i18n.language, {
                                        day: '2-digit',
                                        month: '2-digit',
                                        year: multipleYears ? 'numeric' : undefined,
                                    })}
                                </Box>
                            </Button>
                        )
                    })}
                </Stack>
            )}
            {groups.map((group, index) => (
                <section key={(group.day ?? 'undated') + '-' + index}>
                    {showDays && group.day && (
                        <Stack
                            direction="row"
                            useFlexGap
                            flexWrap="wrap"
                            alignItems="center"
                            justifyContent="space-between"
                            columnGap={1}
                            sx={{mb: program ? 1 : 0.25}}>
                            <Typography
                                id={id(index)}
                                tabIndex={-1}
                                component={program ? 'h2' : 'h4'}
                                variant={program ? 'h2' : 'body2'}
                                sx={{
                                    ...offset,
                                    overflowWrap: 'anywhere',
                                    ...(program ? {} : {fontWeight: 700, color: 'text.secondary'}),
                                }}>
                                {format(new Date(group.items[0].startTime!), t('format.date'))}
                            </Typography>
                            {targets.size > 1 &&
                                firstTarget !== undefined &&
                                index > firstTarget && (
                                    <Button
                                        type="button"
                                        startIcon={<ArrowUpward />}
                                        sx={{
                                            '&&': {
                                                minHeight: 44,
                                                px: 1,
                                                py: 0.5,
                                                fontSize: '0.875rem',
                                            },
                                            maxWidth: '100%',
                                            overflowWrap: 'anywhere',
                                            textTransform: 'none',
                                        }}
                                        onClick={() =>
                                            jump(id(targets.get(group.day!)!) + '-button')
                                        }>
                                        {t('myEvent.backToDays')}
                                    </Button>
                                )}
                        </Stack>
                    )}
                    {children(group.items)}
                </section>
            ))}
        </>
    )
}
