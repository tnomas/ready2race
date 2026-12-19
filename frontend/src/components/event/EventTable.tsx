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
    const {t} = useTranslation()

    const user = useUser()
    const columns: ExtendedGridColDef<EventDto>[] = [
        {
            field: 'name',
            headerName: t('event.name'),
            minWidth: 150,
            renderCell: ({row}) => (
                <TextLink
                    to="/event/$eventId"
                    params={{eventId: row.id}}
                    onClick={e => e.stopPropagation()}>
                    {row.name}
                </TextLink>
            ),
            flex: 1,
        },
        {
            field: 'description',
            headerName: t('event.description'),
            flex: 2,
            sortable: false,
        },
        {
            field: 'published',
            headerName: t('event.published.published'),
            minWidth: 110,
            sortable: false,
            requiredPrivilege: readEventGlobal,
            renderCell: ({value}) => (value ? <Check /> : <></>),
        },
    ]

    return (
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
                            key="reuse"
                            icon={<ContentCopy />}
                            label={t('reuseEvent.action')}
                            onClick={() => props.openDialog(event)}
                        />
                    ),
            ]}
            deleteRequest={deleteRequest}
        />
    )
}

export default EventTable
