import {GridActionsCellItem, GridColDef, GridPaginationModel, GridSortModel} from '@mui/x-data-grid'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import SmartDisplayOutlinedIcon from '@mui/icons-material/SmartDisplayOutlined'
import QrCode2Icon from '@mui/icons-material/QrCode2'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import {IconButton, Stack, Tooltip} from '@mui/material'
import {useState} from 'react'
import {BaseEntityTableProps, PageResponse} from '@utils/types.ts'
import {ApiError, TimingStationDto} from '@api/types.gen.ts'
import {useTranslation} from 'react-i18next'
import {eventRoute} from '@routes'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import EntityTable from '@components/EntityTable.tsx'
import {deleteTimingStation, getTimingStations} from '@api/sdk.gen.ts'
import {RequestResult} from '@hey-api/client-fetch'
import {useFeedback} from '@utils/hooks.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateTimingGlobal} from '@authorization/privileges.ts'
import TimingStationShareDialog from '@components/event/timing/TimingStationShareDialog.tsx'
import {stationBoardUrl} from '@utils/timing/stationLink.ts'
import StationBoardLink from '@components/timing/StationBoardLink.tsx'

const initialPagination: GridPaginationModel = {
    page: 0,
    pageSize: 10,
}
const pageSizeOptions: (number | {value: number; label: string})[] = [10, 25, 50]
const initialSort: GridSortModel = [{field: 'sorting', sort: 'asc'}]

// The stations endpoint is not paginated - it returns the full list for the event in one go.
// We fetch everything, apply the search filter ourselves, and let the DataGrid paginate/sort
// the already-loaded rows locally (see gridProps below).
const TimingStationTable = (props: BaseEntityTableProps<TimingStationDto>) => {
    const {t} = useTranslation()
    const feedback = useFeedback()

    const {eventId} = eventRoute.useParams()

    const [shareStation, setShareStation] = useState<TimingStationDto | null>(null)
    // Teilen stellt ein Geräte-Token aus; der Server verlangt dafür das Recht der App Zeitnahme
    // (UPDATE TIMING, ADR-0117). Wer nur Posten bedient (APP_TIMING), öffnet und kopiert.
    const mayShare = useUser().checkPrivilege(updateTimingGlobal)

    // Direkte Wege vom Posten zur Arbeit am Renntag: Erfassung und (für START-Posten) der
    // Startbildschirm öffnen in neuem Fenster - am Renntag laufen sie auf eigenen Bildschirmen.
    // „Auf Gerät teilen" erzeugt einen Link mit Geräte-Token für Geräte ohne Anmeldung.
    const stationUrl = (station: TimingStationDto) => stationBoardUrl(eventId, station.id)

    const customEntityActions = (station: TimingStationDto) => [
        // Ein ANZEIGE-Posten erfasst nichts — er hat nur die Anzeige, alle anderen nur bzw.
        // zusätzlich die Erfassung.
        station.type !== 'ANZEIGE' && (
            <GridActionsCellItem
                icon={<OpenInNewIcon />}
                label={t('timing.station.openCapture')}
                onClick={() => window.open(stationUrl(station), '_blank', 'noopener')}
                showInMenu
            />
        ),
        (station.type === 'START' || station.type === 'ANZEIGE') && (
            <GridActionsCellItem
                icon={<SmartDisplayOutlinedIcon />}
                label={t('timing.station.openStartDisplay')}
                onClick={() => window.open(`${stationUrl(station)}/anzeige`, '_blank', 'noopener')}
                showInMenu
            />
        ),
        mayShare && (
            <GridActionsCellItem
                icon={<QrCode2Icon />}
                label={t('timing.station.share.action')}
                onClick={() => setShareStation(station)}
                showInMenu
            />
        ),
    ]

    // getTimingStations has no GetError union in the generated client (it merges to `unknown`
    // since the tsp op has no declared error responses); the runtime shape is still the usual
    // ApiError envelope, so we cast the whole result to line up with EntityTable's generic bound.
    const dataRequest = (signal: AbortSignal, paginationParameters: PaginationParameters) =>
        getTimingStations({signal, path: {eventId}}).then(result => {
            if (result.data === undefined) {
                return result
            }

            const search = paginationParameters.search?.toLowerCase()
            const filtered = search
                ? result.data.filter(station => station.name.toLowerCase().includes(search))
                : result.data
            const sorted = [...filtered].sort((a, b) => a.sorting - b.sorting)

            return {
                ...result,
                data: {
                    data: sorted,
                    pagination: {
                        total: sorted.length,
                        limit: paginationParameters.limit,
                        offset: paginationParameters.offset,
                        sort: [],
                        search: paginationParameters.search ?? '',
                    },
                },
            }
        }) as unknown as RequestResult<PageResponse<TimingStationDto>, ApiError, false>

    const deleteRequest = (dto: TimingStationDto) =>
        deleteTimingStation({
            path: {eventId: dto.event, stationId: dto.id},
        }) as unknown as RequestResult<void, ApiError, false>

    // The backend's own message is untranslated English, so map the one case it actually produces —
    // 409, the station still has time marks referencing it — to a translated key, and fall back to the
    // generic delete error for anything else.
    const onDeleteError = (error: ApiError) => {
        if (error.status.value === 409) {
            feedback.error(t('timing.station.error.hasTimeMarks'))
        } else {
            feedback.error(t('entity.delete.error', {entity: props.entityName}))
        }
    }

    const columns: GridColDef<TimingStationDto>[] = [
        {
            field: 'name',
            headerName: t('timing.station.name'),
            minWidth: 200,
            flex: 1,
            // Der Postenname führt direkt auf sein Board (neues Fenster; ANZEIGE-Posten leitet
            // die Board-Route selbst auf die Anzeige weiter), daneben die Adresse zum Kopieren —
            // die normale Board-URL ohne Token. Der Token-Teilen-Fluss („Auf Gerät teilen")
            // bleibt unverändert daneben bestehen.
            renderCell: ({row}) => (
                <Stack direction="row" spacing={0.5} alignItems="center" sx={{height: 1}}>
                    <StationBoardLink eventId={eventId} stationId={row.id} stopPropagation>
                        {row.name}
                    </StationBoardLink>
                    <Tooltip title={t('timing.station.copyUrl')}>
                        <IconButton
                            size="small"
                            aria-label={t('timing.station.copyUrl')}
                            onClick={event => {
                                event.stopPropagation()
                                void navigator.clipboard.writeText(stationUrl(row))
                                feedback.success(t('timing.station.urlCopied'))
                            }}>
                            <ContentCopyIcon fontSize="inherit" />
                        </IconButton>
                    </Tooltip>
                </Stack>
            ),
        },
        {
            field: 'type',
            headerName: t('timing.station.type'),
            minWidth: 150,
            flex: 1,
            valueGetter: (_, row) => t(`timing.station.types.${row.type}`),
        },
        {
            field: 'sorting',
            headerName: t('timing.station.sorting'),
            minWidth: 120,
            flex: 0,
        },
    ]

    return (
        <>
            <EntityTable
                {...props}
                parentResource={'TIMING'}
                readResource={'EVENT'}
                initialPagination={initialPagination}
                pageSizeOptions={pageSizeOptions}
                initialSort={initialSort}
                columns={columns}
                dataRequest={dataRequest}
                deleteRequest={deleteRequest}
                onDeleteError={onDeleteError}
                customEntityActions={customEntityActions}
                gridProps={{paginationMode: 'client', sortingMode: 'client'}}
            />
            {shareStation !== null && (
                <TimingStationShareDialog
                    open
                    onClose={() => setShareStation(null)}
                    eventId={eventId}
                    station={shareStation}
                />
            )}
        </>
    )
}

export default TimingStationTable
