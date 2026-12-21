import {PaginationParameters} from '@utils/ApiUtils.ts'
import {useTranslation} from 'react-i18next'
import {GridPaginationModel, GridSortModel} from '@mui/x-data-grid'
import EntityTable, {ExtendedGridColDef} from '@components/EntityTable.tsx'
import {BaseEntityTableProps} from '@utils/types.ts'
import {eventIndexRoute} from '@routes'
import {CompetitionDto} from '@api/types.gen.ts'
import {deleteCompetition, getCompetitions} from '@api/sdk.gen.ts'
import {Chip, Typography} from '@mui/material'
import {readRegistrationGlobal, readRegistrationOwn} from '@authorization/privileges.ts'

const initialPagination: GridPaginationModel = {
    page: 0,
    pageSize: 25,
}
// Eine Ausschreibung hat schnell zwanzig Rennen: auf einer Seite statt in Zehnerschritten blättern.
const pageSizeOptions: (number | {value: number; label: string})[] = [10, 25, 50]
const initialSort: GridSortModel = [{field: 'identifier', sort: 'asc'}]

const CompetitionTable = (props: BaseEntityTableProps<CompetitionDto>) => {
    const {t} = useTranslation()
    const {eventId} = eventIndexRoute.useParams()

    const dataRequest = (signal: AbortSignal, paginationParameters: PaginationParameters) => {
        return getCompetitions({
            signal,
            path: {eventId: eventId},
            query: {...paginationParameters},
        })
    }

    const deleteRequest = (dto: CompetitionDto) => {
        return deleteCompetition({path: {eventId: dto.event, competitionId: dto.id}})
    }

    const columns: ExtendedGridColDef<CompetitionDto>[] = [
        {
            field: 'identifier',
            headerName: t('event.competition.identifier'),
            width: 100,
            valueGetter: (_, e) => e.properties.identifier,
        },
        {
            field: 'shortName',
            headerName: t('event.competition.shortName'),
            width: 110,
            valueGetter: (_, e) => e.properties.shortName,
        },
        {
            field: 'name',
            headerName: t('event.competition.name'),
            minWidth: 200,
            flex: 1,
            valueGetter: (_, e) => e.properties.name,
        },
        {
            field: 'competitionCategory',
            headerName: t('event.competition.category.category'),
            width: 120,
            valueGetter: (_, row) => row.properties.competitionCategory?.name ?? '–',
        },
        {
            field: 'registrationCount',
            headerName: t('event.competition.registrationCount'),
            type: 'number',
            sortable: false,
            requiredPrivilege: readRegistrationOwn,
            renderCell: ({formattedValue}) => <Chip label={formattedValue} />,
        },
        // Der Stand der Planung je Wettkampf: Wo fehlen noch Runden? (nur für das Regattabüro)
        {
            field: 'roundsExisting',
            headerName: t('event.competition.rounds.column'),
            width: 110,
            sortable: false,
            requiredPrivilege: readRegistrationGlobal,
            renderCell: ({row}) => (
                <Typography
                    variant={'body2'}
                    color={row.roundsExisting ? 'text.primary' : 'text.secondary'}>
                    {row.roundsExisting
                        ? t('event.competition.rounds.existing')
                        : t('event.competition.rounds.none')}
                </Typography>
            ),
        },
    ]

    return (
        <EntityTable
            {...props}
            parentResource={'COMPETITION'}
            readResource={'EVENT'}
            publicRead={true}
            initialPagination={initialPagination}
            pageSizeOptions={pageSizeOptions}
            initialSort={initialSort}
            columns={columns}
            dataRequest={dataRequest}
            linkColumn={entity => ({
                to: '/event/$eventId/competition/$competitionId',
                params: {eventId: entity.event, competitionId: entity.id},
            })}
            entityName={t('event.competition.competition')}
            deleteRequest={deleteRequest}
        />
    )
}

export default CompetitionTable
