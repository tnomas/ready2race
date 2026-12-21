import {useState} from 'react'
import {DuplicateEventDialog} from './DuplicateEventDialog.tsx'
import {TestEventChip} from './TestEventChip.tsx'
import {useFeedback} from '@utils/hooks.ts'
import {useUser} from '@contexts/user/UserContext'
import {GridActionsCellItem, GridPaginationModel, GridSortModel} from '@mui/x-data-grid'
import {BaseEntityTableProps} from '@utils/types.ts'
import {useTranslation} from 'react-i18next'
import EntityTable, {ExtendedGridColDef} from '@components/EntityTable.tsx'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import {deleteEvent, getEvents} from '@api/sdk.gen.ts'
import {EventDto} from '@api/types.gen.ts'
import {TextLink} from '@components/ui'
import {Check, ContentCopy} from '@mui/icons-material'
import {readEventGlobal, createEventGlobal} from '@authorization/privileges.ts'
import {formatEventDateRange} from '@components/dashboard/currentEventsLogic.ts'
import {Box, Chip, useMediaQuery, useTheme} from '@mui/material'
import {statusTextColor} from '../../theme/themeColors.ts'
import {deleteBlocked, eventListState, worksAtEvent} from './eventListLogic.ts'

const initialPagination: GridPaginationModel = {
    page: 0,
    pageSize: 10,
}
const pageSizeOptions: (number | {value: number; label: string})[] = [10]
const initialSort: GridSortModel = [{field: 'name', sort: 'asc'}]

const dataRequest = (signal: AbortSignal, paginationParameters: PaginationParameters) => {
    return getEvents({
        signal,
        query: {...paginationParameters},
    })
}

const deleteRequest = (dto: EventDto) => {
    return deleteEvent({path: {eventId: dto.id}})
}

const EventTable = (props: BaseEntityTableProps<EventDto>) => {
    const {t, i18n} = useTranslation()

    const user = useUser()
    const feedback = useFeedback()
    const grants = user.loggedIn ? user.grants : undefined
    const [duplicating, setDuplicating] = useState<EventDto | null>(null)
    // Die Beschreibung weicht zuerst: Neben der Seitenleiste bleiben sonst die Zeilenaktionen
    // (Duplizieren, Löschen) außerhalb des sichtbaren Bereichs.
    const wide = useMediaQuery(useTheme().breakpoints.up('xl'))
    const columns: ExtendedGridColDef<EventDto>[] = [
        {
            field: 'name',
            headerName: t('event.name'),
            minWidth: 190,
            renderCell: ({row}) => (
                <Box sx={{display: 'flex', alignItems: 'center', gap: 1, minWidth: 0}}>
                    <TextLink
                        to="/event/$eventId"
                        params={{eventId: row.id}}
                        onClick={e => e.stopPropagation()}>
                        {row.name}
                    </TextLink>
                    {/* Wer nur an einzelnen Veranstaltungen mitarbeitet, findet seine zwischen
                        allen öffentlichen wieder. */}
                    {worksAtEvent(grants, row.id) && (
                        <Chip
                            size={'small'}
                            variant={'outlined'}
                            color={'primary'}
                            label={t('event.list.yourRole')}
                        />
                    )}
                </Box>
            ),
            flex: 1.4,
        },
        // Datum und Ort kommen mit der Liste (erster und letzter Veranstaltungstag). Der Server
        // sortiert nur nach Name, deshalb sind beide Spalten nicht sortierbar.
        {
            field: 'firstEventDay',
            headerName: t('event.eventDay.date'),
            minWidth: 160,
            sortable: false,
            valueGetter: (_, row) =>
                formatEventDateRange(row.firstEventDay, row.lastEventDay, i18n.language) ??
                t('dashboard.currentEvents.status.undated'),
            renderCell: ({row, value}) => (
                <Box
                    component={'span'}
                    sx={{
                        fontVariantNumeric: 'tabular-nums',
                        color: row.firstEventDay || row.lastEventDay ? undefined : 'text.secondary',
                    }}>
                    {value}
                </Box>
            ),
        },
        {
            field: 'location',
            headerName: t('event.location'),
            minWidth: 120,
            flex: 0.8,
            sortable: false,
            valueGetter: (value?: string) => value ?? '–',
        },
        {
            field: 'description',
            headerName: t('event.description'),
            flex: 2,
            minWidth: 200,
            sortable: false,
            // Höchstens zwei Zeilen: Eine lange Beschreibung macht sonst jede Zeile der Liste hoch.
            renderCell: ({value}) => (
                <Box
                    component={'span'}
                    title={value}
                    sx={{
                        display: '-webkit-box',
                        WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                        color: 'text.secondary',
                    }}>
                    {value}
                </Box>
            ),
        },
        // Stand statt eines nackten Hakens: veröffentlicht, Entwurf oder Testveranstaltung, darunter
        // die Zahl der Meldungen – daran erkennt man die Regatta, an der gerade gearbeitet wird.
        {
            field: 'published',
            headerName: t('event.list.state'),
            minWidth: 170,
            sortable: false,
            requiredPrivilege: readEventGlobal,
            renderCell: ({row}) => {
                const state = eventListState(row)
                return (
                    <Box sx={{display: 'flex', flexDirection: 'column', gap: 0.25, py: 0.5}}>
                        {state === 'test' ? (
                            <TestEventChip sx={{alignSelf: 'flex-start'}} />
                        ) : (
                            <Box
                                component={'span'}
                                sx={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 0.5,
                                    color: theme =>
                                        state === 'published'
                                            ? statusTextColor(theme, 'success')
                                            : 'text.secondary',
                                }}>
                                {state === 'published' && <Check fontSize={'small'} />}
                                {state === 'published'
                                    ? t('event.published.published')
                                    : t('event.published.draft')}
                            </Box>
                        )}
                        {!!row.registrationCount && (
                            <Box
                                component={'span'}
                                sx={{color: 'text.secondary', fontSize: 'caption.fontSize'}}>
                                {t('event.list.entries', {count: row.registrationCount})}
                            </Box>
                        )}
                    </Box>
                )
            },
        },
    ]

    return (
        <>
            {duplicating && (
                <DuplicateEventDialog source={duplicating} onClose={() => setDuplicating(null)} />
            )}
            <EntityTable
                {...props}
                resource={'EVENT'}
                publicRead={true}
                initialPagination={initialPagination}
                pageSizeOptions={pageSizeOptions}
                initialSort={initialSort}
                columns={columns}
                dataRequest={dataRequest}
                linkColumn={entity => ({
                    to: '/event/$eventId',
                    params: {eventId: entity.id},
                })}
                customEntityActions={(event, can) => [
                    user.loggedIn &&
                        !!user.organizerId &&
                        event.organizerId === user.organizerId &&
                        can(createEventGlobal) &&
                        can(readEventGlobal) && (
                            <GridActionsCellItem
                                key="duplicate"
                                icon={<ContentCopy />}
                                label={t('duplicateEvent.action')}
                                onClick={() => setDuplicating(event)}
                            />
                        ),
                ]}
                deleteRequest={deleteRequest}
                deleteBlockedReason={event =>
                    deleteBlocked(event) ? t('testEvent.deleteHasRegistrations') : undefined
                }
                deleteConfirmContent={event =>
                    t(event.test ? 'testEvent.deleteConfirm' : 'testEvent.deleteConfirmReal', {
                        name: event.name,
                    })
                }
                gridProps={{columnVisibilityModel: {description: wide}}}
                // Eine echte Veranstaltung mit Meldungen bleibt (409); gelöscht wird mit Meldungen nur
                // eine Testveranstaltung (ADR-0135).
                onDeleteError={error =>
                    feedback.error(
                        error.status.value === 409
                            ? t('testEvent.deleteHasRegistrations')
                            : t('entity.delete.error', {entity: t('event.event')}),
                    )
                }
            />
        </>
    )
}

export default EventTable
