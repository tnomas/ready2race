import React, {useMemo} from 'react'
import {
    Box,
    Divider,
    List,
    ListItem,
    ListItemText,
    ListSubheader,
    Stack,
    Typography,
} from '@mui/material'
import {CalendarIcon, ClockIcon} from '@mui/x-date-pickers'
import {useTranslation} from 'react-i18next'
import {EmptyState} from '@components/ui'
import {DashboardWidget} from '@components/dashboard/DashboardWidget.tsx'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {getWorkShiftsForUser} from '@api/sdk.gen.ts'
import {format, formatISO, parseISO} from 'date-fns'
import {WorkShiftWithAssignedUsersDto} from '@api/types.gen.ts'
import {InfoOutlined, WorkOutline} from '@mui/icons-material'
import {ButtonLink} from '@components/ui'
import {showsOwnWorkWidget} from '@components/dashboard/accountStartLogic.ts'

type GroupedShiftWithFormatedTime = WorkShiftWithAssignedUsersDto & {
    timeFromFormated: string
    timeToFormated: string
}

type DateGroup = {
    /** Tagesschlüssel `yyyy-MM-dd`; angezeigt wird er im Datumsformat der Sprache. */
    date: string
    items: GroupedShiftWithFormatedTime[]
}

const DAY_KEY = 'yyyy-MM-dd'

export function ShiftWidget({userId, showEmpty = true}: {userId: string; showEmpty?: boolean}) {
    const feedback = useFeedback()
    const {t} = useTranslation()

    const {data: shifts} = useFetch(
        signal =>
            getWorkShiftsForUser({
                signal,
                path: {userId},
                query: {
                    sort: JSON.stringify([{field: 'TIME_FROM', direction: 'ASC'}]),
                    timeFrom: formatISO(Date.now()).slice(0, 19),
                },
            }),
        {
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.single', {
                            entity: t('task.task'),
                        }),
                    )
                }
            },
        },
    )

    const getDateRange = (from: Date, to: Date): string[] => {
        const dates: string[] = []
        const current = new Date(from)

        while (current <= to) {
            dates.push(format(current, DAY_KEY))
            current.setUTCDate(current.getUTCDate() + 1)
        }

        return dates
    }

    const formatTime = (date: Date): string => {
        return date.toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
        })
    }

    const groupedShifts = useMemo(() => {
        // Temporary object to group by date
        const tempGrouped: Record<string, GroupedShiftWithFormatedTime[]> = {}

        for (const item of shifts?.data || []) {
            const fromDate = new Date(item.timeFrom)
            const toDate = new Date(item.timeTo)
            const dateRange = getDateRange(fromDate, toDate)

            for (const date of dateRange) {
                const isFirstDay = date === format(fromDate, DAY_KEY)
                const isLastDay = date === format(toDate, DAY_KEY)

                const timeFromFormated = isFirstDay ? formatTime(fromDate) : '00:00'
                const timeToFormated = isLastDay ? formatTime(toDate) : '23:59'

                const groupedItem: GroupedShiftWithFormatedTime = {
                    ...item,
                    timeFromFormated,
                    timeToFormated,
                }

                if (!tempGrouped[date]) {
                    tempGrouped[date] = []
                }
                tempGrouped[date].push(groupedItem)
            }
        }

        const groupedByDate: DateGroup[] = Object.entries(tempGrouped).map(([date, items]) => ({
            date,
            items,
        }))

        return groupedByDate
    }, [shifts?.data])

    if (!showsOwnWorkWidget(showEmpty, shifts?.pagination.total)) return null

    return (
        <React.Fragment>
            <DashboardWidget
                size={{xs: 12, lg: 6}}
                header={`${t('work.shift.myShifts')} (${shifts?.pagination.total ?? 0})`}
                content={
                    <React.Fragment>
                        {groupedShifts.length === 0 ? (
                            <EmptyState
                                dense
                                icon={<WorkOutline />}
                                title={t('dashboard.shifts.empty')}
                            />
                        ) : (
                            <List
                                subheader={<li />}
                                sx={{
                                    width: '100%',
                                    position: 'relative',
                                    overflow: 'auto',
                                    '& ul': {padding: 0},
                                }}>
                                {groupedShifts.map(group => (
                                    <>
                                        <ListSubheader
                                            key={group.date}
                                            sx={{
                                                // Deckend, weil die Zeile beim Scrollen haftet.
                                                bgcolor: 'background.paper',
                                                color: 'text.secondary',
                                                borderBottom: 1,
                                                borderColor: 'divider',
                                            }}>
                                            <Stack
                                                direction="row"
                                                spacing={2}
                                                alignItems={'center'}>
                                                <CalendarIcon />
                                                <Typography variant={'subtitle2'}>
                                                    {format(parseISO(group.date), t('format.date'))}
                                                </Typography>
                                            </Stack>
                                        </ListSubheader>
                                        {group.items.map((shift, index) => (
                                            <>
                                                {index !== 0 && (
                                                    <Divider
                                                        key={'div-' + shift.id}
                                                        variant={'middle'}
                                                    />
                                                )}
                                                <ListItem key={shift.id}>
                                                    <ListItemText
                                                        primary={
                                                            <Box
                                                                sx={{
                                                                    display: 'flex',
                                                                    flexWrap: 'wrap',
                                                                    gap: 1,
                                                                    alignItems: 'center',
                                                                }}>
                                                                <Typography
                                                                    variant={'subtitle2'}
                                                                    sx={{
                                                                        fontVariantNumeric:
                                                                            'tabular-nums',
                                                                    }}>
                                                                    {shift.timeFromFormated} –{' '}
                                                                    {shift.timeToFormated}
                                                                </Typography>
                                                                <Typography
                                                                    sx={{flexGrow: {xs: 1, md: 0}}}>
                                                                    {shift.workTypeName}
                                                                </Typography>
                                                                <Box
                                                                    sx={{
                                                                        display: {
                                                                            xs: 'none',
                                                                            md: 'block',
                                                                        },
                                                                    }}>
                                                                    <Typography>|</Typography>
                                                                </Box>
                                                                <ButtonLink
                                                                    to={'/event/$eventId'}
                                                                    search={{
                                                                        tab: 'organization',
                                                                    }}
                                                                    params={{eventId: shift.event}}
                                                                    size={'small'}>
                                                                    <Typography color={'primary'}>
                                                                        {shift.eventName}
                                                                    </Typography>
                                                                </ButtonLink>
                                                                <Stack
                                                                    direction={'row'}
                                                                    alignItems={'center'}
                                                                    spacing={1}
                                                                    sx={{
                                                                        marginLeft: {
                                                                            xs: 0,
                                                                            md: 'auto',
                                                                        },
                                                                        width: {
                                                                            xs: '100%',
                                                                            md: 'auto',
                                                                        },
                                                                        justifyContent: {
                                                                            xs: 'flex-start',
                                                                            md: 'flex-end',
                                                                        },
                                                                    }}>
                                                                    <ClockIcon fontSize={'small'} />
                                                                    <Typography
                                                                        fontSize={'small'}
                                                                        color={'textSecondary'}>
                                                                        {format(
                                                                            new Date(
                                                                                shift.createdAt,
                                                                            ),
                                                                            t('format.datetime'),
                                                                        )}
                                                                    </Typography>
                                                                </Stack>
                                                            </Box>
                                                        }
                                                        secondary={
                                                            shift.remark && (
                                                                <Stack
                                                                    spacing={1}
                                                                    direction={'row'}
                                                                    alignItems={'center'}>
                                                                    <InfoOutlined
                                                                        fontSize={'small'}
                                                                    />
                                                                    <Typography fontSize={'small'}>
                                                                        {shift.remark}
                                                                    </Typography>
                                                                </Stack>
                                                            )
                                                        }
                                                    />
                                                </ListItem>
                                            </>
                                        ))}
                                    </>
                                ))}
                            </List>
                        )}
                    </React.Fragment>
                }
            />
        </React.Fragment>
    )
}
