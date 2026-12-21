import {Trans, useTranslation} from 'react-i18next'
import {GridActionsCellItem, GridColDef, GridPaginationModel, GridSortModel} from '@mui/x-data-grid'
import {clubIndexRoute} from '@routes'
import {deleteClubParticipant, getClubParticipants, ParticipantDto} from '../../api'
import {BaseEntityTableProps} from '@utils/types.ts'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import EntityTable from '../EntityTable.tsx'
import {Groups, Link as LinkIcon, Upload} from '@mui/icons-material'
import {Button, useMediaQuery, useTheme} from '@mui/material'
import ParticipantImportDialog from '@components/participant/ParticipantImportDialog.tsx'
import ParticipantClubsDialog from '@components/participant/ParticipantClubsDialog.tsx'
import {useState} from 'react'
import ParticipantAccountLinkDialog from '@components/personLink/ParticipantAccountLinkDialog.tsx'
import {canManageAccountLink} from '@components/personLink/personLinkLogic.ts'

const initialPagination: GridPaginationModel = {
    page: 0,
    pageSize: 10,
}
const pageSizeOptions: (number | {value: number; label: string})[] = [10]
const initialSort: GridSortModel = [{field: 'firstname', sort: 'asc'}]

const ParticipantTable = (props: BaseEntityTableProps<ParticipantDto>) => {
    const {t} = useTranslation()
    const theme = useTheme()
    const [showImportDialog, setShowImportDialog] = useState(false)
    const [clubsDialogFor, setClubsDialogFor] = useState<ParticipantDto | null>(null)
    const [linkDialogFor, setLinkDialogFor] = useState<ParticipantDto | null>(null)

    const {clubId} = clubIndexRoute.useParams()

    /**
     * Gehört die Person diesem Verein selbst — oder ist sie nur Gast?
     *
     * Seit der Mehrfach-Zugehörigkeit (Migration V202608142000) stehen in dieser Liste auch
     * Personen, deren Stammverein ein anderer ist. Melden darf man sie, ändern nicht. Das
     * Backend weist entsprechende Versuche ohnehin ab; hier werden die Schaltflächen erst gar
     * nicht angeboten, damit niemand gegen eine unsichtbare Wand läuft.
     */
    const isHomeClub = (p: ParticipantDto) => p.clubId === clubId

    const dataRequest = (signal: AbortSignal, paginationParameters: PaginationParameters) => {
        return getClubParticipants({
            signal,
            path: {clubId},
            query: {...paginationParameters},
        })
    }

    const deleteRequest = (dto: ParticipantDto) => {
        return deleteClubParticipant({path: {clubId, participantId: dto.id}})
    }

    // Auf dem Telefon ist jede Spalte eine Zeile der Karte: Vor- und Nachname getrennt machten aus
    // acht Personen sechzig Zeilen. Dort steht der Name als eine Zeile, am Schreibtisch bleiben
    // beide Spalten einzeln sortierbar.
    const narrow = useMediaQuery(theme.breakpoints.down('md'))
    const nameColumns: GridColDef<ParticipantDto>[] = narrow
        ? [
              {
                  field: 'firstname',
                  headerName: t('entity.name'),
                  minWidth: 150,
                  flex: 1,
                  valueGetter: (_, row) => `${row.firstname} ${row.lastname}`,
              },
          ]
        : [
              {
                  field: 'firstname',
                  headerName: t('entity.firstname'),
                  minWidth: 150,
                  flex: 1,
              },
              {
                  field: 'lastname',
                  headerName: t('entity.lastname'),
                  minWidth: 150,
                  flex: 1,
              },
          ]

    const columns: GridColDef<ParticipantDto>[] = [
        ...nameColumns,
        {
            field: 'gender',
            headerName: t('entity.gender'),
            minWidth: 100,
            flex: 1,
            valueFormatter: (value: ParticipantDto['gender']) => t(`entity.genderValue.${value}`),
        },
        {
            field: 'year',
            headerName: t('club.participant.year'),
            minWidth: 100,
            flex: 1,
        },
        {
            field: 'externalClubName',
            headerName: t('club.participant.externalClub'),
            minWidth: 150,
            flex: 1,
            valueFormatter: (value?: string) => value || '–',
        },
        {
            // Stammverein zuerst, dann die weiteren Vereine. In der eigenen Liste steht damit
            // ohne weiteres Klicken, wer die Person sonst noch melden darf; in der Liste eines
            // Zweitvereins steht vorne, wem sie gehört.
            field: 'clubs',
            headerName: t('club.participant.clubs'),
            minWidth: 200,
            flex: 1,
            sortable: false,
            valueGetter: (_, row) =>
                [row.clubName, ...row.additionalClubs.map(c => c.name)].join(', '),
        },
        {
            field: 'usedInRegistration',
            headerName: t('club.participant.usedInRegistration'),
            minWidth: 110,
            valueFormatter: (value?: boolean) =>
                value ? t('club.participant.usedInRegistrationYes') : '–',
        },
    ]

    return (
        <>
            <EntityTable
                {...props}
                deletableIf={p => !p.usedInRegistration && isHomeClub(p)}
                editableIf={isHomeClub}
                customEntityActions={(entity, checkPrivilege) =>
                    isHomeClub(entity)
                        ? [
                              <GridActionsCellItem
                                  icon={<Groups />}
                                  label={t('club.participant.additionalClubs.manage')}
                                  onClick={() => setClubsDialogFor(entity)}
                                  showInMenu={true}
                              />,
                              // Verbindung mit einem Konto (ADR-0129): nur wer die Person pflegt.
                              ...(canManageAccountLink(checkPrivilege)
                                  ? [
                                        <GridActionsCellItem
                                            icon={<LinkIcon />}
                                            label={t('personLink.club.menu')}
                                            onClick={() => setLinkDialogFor(entity)}
                                            showInMenu={true}
                                        />,
                                    ]
                                  : []),
                          ]
                        : []
                }
                parentResource={'CLUB'}
                initialPagination={initialPagination}
                pageSizeOptions={pageSizeOptions}
                initialSort={initialSort}
                columns={columns}
                dataRequest={dataRequest}
                entityName={t('club.participant.title')}
                deleteRequest={deleteRequest}
                customTableActions={
                    <Button
                        variant={'outlined'}
                        startIcon={<Upload />}
                        onClick={() => setShowImportDialog(true)}>
                        <Trans i18nKey={'club.participant.import'} />
                    </Button>
                }
            />
            <ParticipantImportDialog
                open={showImportDialog}
                onClose={() => setShowImportDialog(false)}
                reloadParticipants={props.reloadData}
            />
            <ParticipantAccountLinkDialog
                open={linkDialogFor !== null}
                onClose={() => setLinkDialogFor(null)}
                clubId={clubId}
                participant={linkDialogFor}
                onEditPerson={() => {
                    const person = linkDialogFor
                    setLinkDialogFor(null)
                    if (person) props.openDialog(person)
                }}
            />
            <ParticipantClubsDialog
                open={clubsDialogFor !== null}
                onClose={() => setClubsDialogFor(null)}
                clubId={clubId}
                participant={clubsDialogFor}
                reload={() => {
                    setClubsDialogFor(null)
                    props.reloadData()
                }}
            />
        </>
    )
}

export default ParticipantTable
