import EntityTable, {ExtendedGridColDef} from '@components/EntityTable.tsx'
import {BaseEntityTableProps} from '@utils/types.ts'
import {EventRegistrationViewDto, OpenForRegistrationType} from '@api/types.gen.ts'
import {GridActionsCellItem, GridPaginationModel, GridSortModel} from '@mui/x-data-grid'
import {useNavigate} from '@tanstack/react-router'
import {useFeedback} from '@utils/hooks.ts'
import {registrationEditWay} from '@components/eventRegistration/registrationOfficeLogic.ts'
import {useTranslation} from 'react-i18next'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import {deleteEventRegistration, getRegistrationsForEvent} from '@api/sdk.gen.ts'
import {format} from 'date-fns'
import {MouseEvent, ReactNode, useState} from 'react'
import {IconButton, Stack, Typography} from '@mui/material'
import {Edit, Message} from '@mui/icons-material'
import {HtmlTooltip} from '@components/HtmlTooltip.tsx'
import {EventRegistrationMessageDialog} from '@components/dashboard/EventRegistrationMessageDialog.tsx'
import {useFormatMoney} from '@utils/money.ts'

const initialPagination: GridPaginationModel = {
    page: 0,
    pageSize: 10,
}
const pageSizeOptions: (number | {value: number; label: string})[] = [10]
const initialSort: GridSortModel = [{field: 'clubName', sort: 'asc'}]

const deleteRequest = (dto: EventRegistrationViewDto) =>
    deleteEventRegistration({path: {eventId: dto.eventId, eventRegistrationId: dto.id}})

const EventRegistrationTable = ({
    eventId,
    ...props
}: BaseEntityTableProps<EventRegistrationViewDto> & {
    eventId: string
    customTableActions?: ReactNode
    /** Meldezustand der Veranstaltung: entscheidet, wohin „Meldung bearbeiten“ führt. */
    registrationState?: OpenForRegistrationType
    /** Das Regattabüro (Meldungen bearbeiten im vollen Bereich). */
    canEdit?: boolean
}) => {
    const navigate = useNavigate()
    const feedback = useFeedback()
    const {registrationState, canEdit, ...tableProps} = props
    const editWay =
        canEdit && registrationState
            ? registrationEditWay({scope: 'GLOBAL', ownClub: false, registrationState})
            : null
    const dataRequest = (signal: AbortSignal, paginationParameters: PaginationParameters) =>
        getRegistrationsForEvent({
            signal,
            path: {eventId},
            query: {...paginationParameters},
        })

    const {t} = useTranslation()
    const formatMoney = useFormatMoney()

    const [messageDialogOpen, setMessageDialogOpen] = useState(false)
    const [message, setMessage] = useState<string | undefined>()

    const showMessage = (event: MouseEvent, msg: string) => {
        event.stopPropagation()
        setMessage(msg)
        setMessageDialogOpen(true)
    }

    const columns: ExtendedGridColDef<EventRegistrationViewDto>[] = [
        // Der Verein zuerst: Danach sucht das Regattabüro. Boote und Personen sagen auf einen
        // Blick, wie groß die Meldung ist (der Server sortiert nach ihnen nicht).
        {
            field: 'clubName',
            headerName: t('club.club'),
            minWidth: 180,
            flex: 2,
        },
        {
            field: 'competitionRegistrationCount',
            headerName: t('event.registration.office.boats'),
            width: 90,
            align: 'right',
            headerAlign: 'right',
            sortable: false,
        },
        {
            field: 'participantCount',
            headerName: t('event.registration.office.persons'),
            width: 100,
            align: 'right',
            headerAlign: 'right',
            sortable: false,
        },
        {
            field: 'createdAt',
            headerName: t('event.registration.office.registeredAt'),
            valueGetter: (v: string) => (v ? format(new Date(v), t('format.datetime')) : null),
            minWidth: 160,
            flex: 1,
        },
        {
            field: 'totalFees',
            headerName: t('event.registration.fees.total'),
            minWidth: 150,
            flex: 0,
            align: 'right',
            headerAlign: 'right',
            // Der Betrag entsteht erst aus zwei Rechnungen - eine ueber die regulaeren Meldungen,
            // eine ueber die Nachmeldungen. Die Aufteilung steht deshalb unter der Summe, sobald
            // Nachmeldegebuehren anfallen.
            valueGetter: (_, row) => Number(row.regularFees) + Number(row.lateFees),
            renderCell: ({value, row}) => {
                const late = Number(row.lateFees)
                return (
                    <Stack sx={{py: 0.5}} alignItems={'end'}>
                        {/* Ohne hinterlegte Gebuehren bleibt die Spalte leer statt "0,00 €" zu wiederholen. */}
                        <Typography>{value > 0 ? formatMoney(value) : '–'}</Typography>
                        {late > 0 && (
                            <Typography variant={'caption'} color={'text.secondary'}>
                                {t('event.registration.fees.split', {
                                    regular: formatMoney(Number(row.regularFees)),
                                    late: formatMoney(late),
                                })}
                            </Typography>
                        )}
                    </Stack>
                )
            },
        },
        {
            field: 'message',
            headerName: t('event.registration.message'),
            width: 90,
            align: 'center',
            headerAlign: 'center',
            renderCell: ({value}) =>
                value ? (
                    <HtmlTooltip title={value}>
                        <IconButton
                            size={'small'}
                            aria-label={t('event.registration.message')}
                            onClick={event => showMessage(event, value)}>
                            <Message fontSize={'small'} />
                        </IconButton>
                    </HtmlTooltip>
                ) : null,
        },
    ]

    return (
        <>
            <EntityTable
                {...tableProps}
                resource={'REGISTRATION'}
                onDeleteError={error => {
                    feedback.error(
                        error.status.value === 409
                            ? t('event.competition.registration.delete.error.roundExisting')
                            : t('entity.delete.error', {entity: props.entityName}),
                    )
                }}
                customEntityActions={entity =>
                    editWay === null
                        ? []
                        : [
                              <GridActionsCellItem
                                  icon={<Edit />}
                                  label={t('event.registration.office.edit')}
                                  onClick={() =>
                                      // Offen: das Meldeformular des Vereins. Danach: die Seite der
                                      // Meldung, die den Weg je Boot nennt.
                                      editWay === 'FORM'
                                          ? navigate({
                                                to: '/event/$eventId/register',
                                                params: {eventId: entity.eventId},
                                                search: {club: entity.clubId},
                                            })
                                          : navigate({
                                                to: '/event/$eventId/registration/$eventRegistrationId',
                                                params: {
                                                    eventId: entity.eventId,
                                                    eventRegistrationId: entity.id,
                                                },
                                            })
                                  }
                              />,
                          ]
                }
                initialPagination={initialPagination}
                pageSizeOptions={pageSizeOptions}
                initialSort={initialSort}
                columns={columns}
                dataRequest={dataRequest}
                deleteRequest={deleteRequest}
                linkColumn={entity => ({
                    to: '/event/$eventId/registration/$eventRegistrationId',
                    params: {eventId: entity.eventId, eventRegistrationId: entity.id},
                })}
            />
            <EventRegistrationMessageDialog
                open={messageDialogOpen}
                onClose={() => setMessageDialogOpen(false)}
                content={message}
            />
        </>
    )
}

export default EventRegistrationTable
