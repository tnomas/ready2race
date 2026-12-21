import InvoiceTable from '@components/invoice/InvoiceTable.tsx'
import {useEntityAdministration} from '@utils/hooks.ts'
import {InvoiceDto} from '@api/types.gen.ts'
import {useTranslation} from 'react-i18next'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import {getInvoices} from '@api/sdk.gen'
import {PageHeader} from '@components/ui'
import OrganizerGate from '@components/organizer/OrganizerGate.tsx'

const InvoicePage = () => {
    const {t} = useTranslation()

    const invoiceAdministrationProps = useEntityAdministration<InvoiceDto>(t('invoice.invoice'), {
        entityCreate: false,
        entityUpdate: false,
    })

    // Rechnungen gehören dem Ausrichter: bei mehreren ohne Auswahl erst wählen (ADR-0127).
    return (
        <OrganizerGate>
            <PageHeader
                title={t('invoice.invoices')}
                scope={'organizer'}
                scopeDetail={t('scope.detail.invoices')}
            />
            <InvoiceTable
                {...invoiceAdministrationProps.table}
                dataRequest={(signal: AbortSignal, params: PaginationParameters) =>
                    getInvoices({signal, query: {...params}})
                }
            />
        </OrganizerGate>
    )
}

export default InvoicePage
