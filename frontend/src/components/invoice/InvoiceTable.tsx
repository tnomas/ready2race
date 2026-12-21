import EntityTable, {ExtendedGridColDef} from '@components/EntityTable.tsx'
import {GridActionsCellItem, GridPaginationModel, GridSortModel} from '@mui/x-data-grid'
import {BaseEntityTableProps, EntityAction, PageResponse} from '@utils/types.ts'
import {type GetRegistrationInvoicesError, InvoiceDto, Privilege} from '@api/types.gen.ts'
import {useTranslation} from 'react-i18next'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import {RequestResult} from '@hey-api/client-fetch'
import {CreditCardOff, Download, Payment} from '@mui/icons-material'
import {downloadInvoice, setInvoicePaid} from '@api/sdk.gen.ts'
import {ReactNode} from 'react'
import {Box, Link, Stack, Typography} from '@mui/material'
import {useFeedback} from '@utils/hooks.ts'
import {format} from 'date-fns'
import {updateInvoiceGlobal} from '@authorization/privileges.ts'
import {runDownload} from '@utils/download.ts'
import {isRequestNetworkError} from '@utils/request.ts'
import {useFormatMoney} from '@utils/money.ts'

const initialPagination: GridPaginationModel = {
    page: 0,
    pageSize: 10,
}
const pageSizeOptions: (number | {value: number; label: string})[] = [10]
const initialSort: GridSortModel = [{field: 'invoiceNumber', sort: 'asc'}]

type Props = BaseEntityTableProps<InvoiceDto> & {
    dataRequest: (
        signal: AbortSignal,
        paginationParameters: PaginationParameters,
    ) => RequestResult<PageResponse<InvoiceDto>, GetRegistrationInvoicesError, false>
    customTableActions?: ReactNode
    emptyState?: {title: string; description?: string}
}

const InvoiceTable = (props: Props) => {
    const {t} = useTranslation()
    const formatMoney = useFormatMoney()
    const feedback = useFeedback()

    const handleDownload = async (invoiceId: string) => {
        const {downloaded, error} = await runDownload(
            undefined,
            () => downloadInvoice({path: {invoiceId}}),
            'invoice.pdf',
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error || !downloaded) {
            feedback.error(t('invoice.downloadError'))
        }
    }

    const columns: ExtendedGridColDef<InvoiceDto>[] = [
        {
            field: 'invoiceNumber',
            headerName: t('invoice.invoiceNumber'),
            minWidth: 220,
            flex: 1,
            // Das PDF hängt sichtbar an der Nummer: Im Menü der Zeile hat es ein Verein, der einmal
            // im Jahr hier ist, nicht gefunden.
            renderCell: ({row}) => (
                <Stack sx={{py: 0.5}} alignItems={'flex-start'}>
                    <Typography>{row.invoiceNumber}</Typography>
                    <Link
                        component={'button'}
                        type={'button'}
                        variant={'body2'}
                        onClick={() => handleDownload(row.id)}
                        sx={{cursor: 'pointer', textAlign: 'left'}}>
                        {t('invoice.download')}
                    </Link>
                </Stack>
            ),
        },
        {
            field: 'billedToOrganization',
            headerName: t('invoice.billedTo'),
            minWidth: 200,
            flex: 1,
            renderCell: ({row}) => {
                // Bei nur einem Vereinsverwalter steht dessen Name in billedToName - haeufig ist das
                // der Vereinsname selbst, dann waere die zweite Zeile eine Dopplung.
                const organization = row.billedToOrganization ?? row.billedToName
                const name = row.billedToName !== organization ? row.billedToName : undefined
                return (
                    <Stack sx={{py: 0.5}}>
                        <Typography>{organization ?? '–'}</Typography>
                        {row.billedToContacts.length > 0 ? (
                            // Die Empfaenger sind der aktuelle Stand des Vereins, nicht der zur
                            // Rechnungserstellung - hierhin geht die Rechnung heute raus.
                            row.billedToContacts.map(contact => (
                                <Typography
                                    key={contact.email}
                                    variant={'caption'}
                                    color={'text.secondary'}>
                                    {contact.name !== organization && `${contact.name} · `}
                                    <Link
                                        href={`mailto:${contact.email}`}
                                        color={'inherit'}
                                        onClick={e => e.stopPropagation()}>
                                        {contact.email}
                                    </Link>
                                </Typography>
                            ))
                        ) : name ? (
                            // Rueckfallebene: der Verein hat keine Nutzer mehr, dann bleibt nur
                            // der zur Rechnungserstellung festgehaltene Name.
                            <Typography variant={'caption'} color={'text.secondary'}>
                                {name}
                            </Typography>
                        ) : null}
                    </Stack>
                )
            },
        },
        {
            field: 'totalAmount',
            headerName: t('invoice.amount'),
            minWidth: 150,
            flex: 0,
            sortable: false,
            valueFormatter: (v: number | string) => formatMoney(v),
        },
        {
            field: 'createdAt',
            headerName: t('entity.createdAt'),
            minWidth: 150,
            flex: 0,
            valueGetter: (v: string) => (v ? format(new Date(v), t('format.datetime')) : null),
        },
        {
            field: 'paidAt',
            headerName: t('invoice.payment.header'),
            minWidth: 170,
            flex: 0,
            // In Worten statt Haken und Kreuz: Ein Verein liest hier, ob er noch überweisen muss.
            renderCell: ({row}) => (
                <Stack sx={{py: 0.5}}>
                    <Typography sx={{fontWeight: row.paidAt ? 400 : 600}}>
                        {row.paidAt ? t('invoice.payment.paid') : t('invoice.payment.open')}
                    </Typography>
                    {row.paidAt && (
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {format(new Date(row.paidAt), t('format.datetime'))}
                        </Typography>
                    )}
                </Stack>
            ),
        },
    ]

    const handlePaid = async (invoiceId: string, paid: boolean) => {
        const {error} = await setInvoicePaid({path: {invoiceId}, body: {paid}})

        if (error) {
            feedback.error(t('common.error.unexpected'))
        }
        props.reloadData()
    }

    const customEntityActions = (
        entity: InvoiceDto,
        checkPrivilege: (privilege: Privilege) => boolean,
    ): EntityAction[] => [
        <GridActionsCellItem
            icon={<Download />}
            label={t('invoice.download')}
            onClick={() => handleDownload(entity.id)}
            showInMenu
        />,
        checkPrivilege(updateInvoiceGlobal) &&
            (!entity.paidAt ? (
                <GridActionsCellItem
                    icon={<Payment />}
                    label={t('invoice.action.setPaid')}
                    onClick={() => handlePaid(entity.id, true)}
                    showInMenu
                />
            ) : (
                <GridActionsCellItem
                    icon={<CreditCardOff />}
                    label={t('invoice.action.setNotPaid')}
                    onClick={() => handlePaid(entity.id, false)}
                    showInMenu
                />
            )),
    ]

    return (
        <Box>
            <EntityTable
                {...props}
                resource={'INVOICE'}
                initialPagination={initialPagination}
                pageSizeOptions={pageSizeOptions}
                initialSort={initialSort}
                columns={columns}
                customEntityActions={customEntityActions}
            />
        </Box>
    )
}

export default InvoiceTable
