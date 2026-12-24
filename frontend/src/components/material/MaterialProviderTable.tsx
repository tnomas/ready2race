import {useCallback, useMemo} from 'react'
import {Chip, Stack} from '@mui/material'
import MergeIcon from '@mui/icons-material/CallMerge'
import {GridActionsCellItem, GridColDef, GridPaginationModel, GridSortModel} from '@mui/x-data-grid'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import {deleteMaterialProvider, getMaterialProviders} from '@api/sdk.gen.ts'
import {MaterialProviderDto} from '@api/types.gen.ts'
import {BaseEntityTableProps} from '@utils/types.ts'
import {useTranslation} from 'react-i18next'
import EntityTable from '@components/EntityTable.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateMaterialGlobal} from '@authorization/privileges.ts'
import {useMaterialDeleteError} from './useMaterialDeleteError.ts'

const initialPagination: GridPaginationModel = {
    page: 0,
    pageSize: 10,
}
const pageSizeOptions: (number | {value: number; label: string})[] = [10]
const initialSort: GridSortModel = [{field: 'name', sort: 'asc'}]

const dataRequest = (signal: AbortSignal, paginationParameters: PaginationParameters) =>
    getMaterialProviders({signal, query: {...paginationParameters}})

const deleteRequest = (dto: MaterialProviderDto) =>
    deleteMaterialProvider({path: {providerId: dto.id}})

type Props = BaseEntityTableProps<MaterialProviderDto> & {
    /** Öffnet das Zusammenführen für diesen Anbieter (er geht im anderen auf). */
    onMerge: (provider: MaterialProviderDto) => void
}

const MaterialProviderTable = ({onMerge, ...props}: Props) => {
    const {t} = useTranslation()
    // Stammdaten verlangt das Backend mit UPDATE MATERIAL GLOBAL; EntityTable prüft nur OWN.
    const mayEdit = useUser().checkPrivilege(updateMaterialGlobal)

    // Ein Anbieter mit zugeordneten Konten, Stücken oder Einladungen lässt sich nicht löschen
    // (409): sagen, was zu tun ist.
    const onDeleteError = useMaterialDeleteError(t('material.provider.provider'))

    const columns: GridColDef<MaterialProviderDto>[] = useMemo(
        () => [
            {
                field: 'name',
                headerName: t('material.provider.name'),
                minWidth: 220,
                flex: 1,
                renderCell: ({row}) => (
                    <Stack direction={'row'} gap={1} alignItems={'center'} sx={{height: '100%'}}>
                        {row.name}
                        {row.unconfirmed && (
                            <Chip
                                size={'small'}
                                variant={'outlined'}
                                label={t('material.provider.unconfirmed')}
                            />
                        )}
                    </Stack>
                ),
            },
            {
                field: 'contactName',
                headerName: t('material.provider.contactName'),
                minWidth: 150,
                flex: 1,
            },
            {
                field: 'contactEmail',
                headerName: t('material.provider.contactEmail'),
                minWidth: 150,
                flex: 1,
            },
        ],
        [t],
    )

    const entityActions = useCallback(
        (entity: MaterialProviderDto) => [
            mayEdit && (
                <GridActionsCellItem
                    key={'merge'}
                    icon={<MergeIcon />}
                    label={t('material.merge.action')}
                    onClick={() => onMerge(entity)}
                    showInMenu
                />
            ),
        ],
        [t, mayEdit, onMerge],
    )

    return (
        <EntityTable
            {...props}
            // MATERIAL kennt nur READ/UPDATE (keine eigenen CREATE/DELETE-Rechte, siehe
            // Privilege.kt) — wie bei Rollen (RoleTable, parentResource 'USER') hängt Anlegen/
            // Bearbeiten/Löschen deshalb am UPDATE-Recht der Ressource selbst.
            parentResource={'MATERIAL'}
            initialPagination={initialPagination}
            pageSizeOptions={pageSizeOptions}
            initialSort={initialSort}
            columns={columns}
            dataRequest={dataRequest}
            entityName={t('material.provider.provider')}
            deleteRequest={deleteRequest}
            onDeleteError={onDeleteError}
            customEntityActions={entityActions}
            creatable={mayEdit}
            hideEntityActions={!mayEdit}
        />
    )
}

export default MaterialProviderTable
