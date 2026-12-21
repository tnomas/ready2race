import {ErrorState} from '@components/ui'
import {isRequestNetworkError, runRequest} from '@utils/request'
import {useEffect, useState} from 'react'
import {useSettingsLink} from '@components/event/settings/useSettingsLink.ts'
import InvoiceTable from '@components/invoice/InvoiceTable.tsx'
import {useEntityAdministration, useFeedback, useFetch} from '@utils/hooks.ts'
import {
    EventDto,
    InvoiceDto,
    RegistrationInvoiceType,
    CatererTransactionViewDto,
} from '@api/types.gen.ts'
import {Trans, useTranslation} from 'react-i18next'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import {
    getEventCatererTransactions,
    getEventInvoices,
    getEventInvoicingInfo,
    produceInvoicesForEventRegistrations,
} from '@api/sdk.gen.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {
    createInvoiceGlobal,
    readInvoiceGlobal,
    updateTemplateGlobal,
} from '@authorization/privileges.ts'
import CatererTransactionTable from '@components/caterertransaction/CatererTransactionTable.tsx'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {arrayOfNotNull} from '@utils/helpers.ts'
import InlineLink from '@components/InlineLink.tsx'
import {formatDueDate} from '../eventDetailsLogic.ts'
import {dueDateForInvoiceType, invoiceDeadlineProblem} from './invoicesTabLogic.ts'
import SelectionMenu from '@components/SelectionMenu.tsx'
import {Alert, Box, Card, CardContent, Stack, Typography} from '@mui/material'
import {useFormatMoney} from '@utils/money.ts'

type Props = {
    event: EventDto
    reloadEvent: () => void
}

const invoiceTypes: RegistrationInvoiceType[] = ['REGULAR', 'LATE']
type InvoiceType = (typeof invoiceTypes)[number]

const InvoicesTab = ({event, reloadEvent}: Props) => {
    const {t} = useTranslation()
    const cashSettings = useSettingsLink(event.id, {section: 'cash'})
    const formatMoney = useFormatMoney()
    const feedback = useFeedback()
    const user = useUser()
    const {checkPrivilege} = useUser()
    const {confirmAction} = useConfirmation()

    const {reloadData, ...invoiceAdministrationTableProps} = useEntityAdministration<InvoiceDto>(
        t('invoice.invoice'),
        {
            entityCreate: false,
            entityUpdate: false,
        },
    ).table

    const catererTransactionAdministrationProps =
        useEntityAdministration<CatererTransactionViewDto>(
            t('catererTransaction.catererTransaction'),
            {
                entityCreate: false,
                entityUpdate: false,
            },
        )

    const [producing, setProducing] = useState(false)
    const handleProduceInvoices = (type: RegistrationInvoiceType) => {
        const dueDate = dueDateForInvoiceType(type, event)
        confirmAction(
            async () => {
                const {error} = await runRequest(setProducing, () =>
                    produceInvoicesForEventRegistrations({
                        path: {eventId: event.id},
                        body: {type},
                    }),
                )
                if (isRequestNetworkError(error)) feedback.error(t('common.error.network'))
                else if (error !== undefined) {
                    let reason = t('common.error.unexpected')
                    if (error.status.value === 409) {
                        switch (error.errorCode) {
                            case 'NO_ASSIGNED_PAYEE_INFORMATION':
                            case 'NO_ASSIGNED_CONTACT_INFORMATION':
                            case 'INVOICES_ALREADY_PRODUCED':
                            case 'EVENT_REGISTRATION_ONGOING':
                                reason = t(`invoice.produce.error.${error.errorCode}`)
                        }
                    }
                    feedback.error(reason)
                } else {
                    feedback.success(t('invoice.produce.success'))
                    reloadEvent()
                    reloadInvoicingInfo()
                    reloadData()
                }
            },
            {
                title: t('invoice.produce.info.paymentDueBy.title'),
                content: dueDate
                    ? t('invoice.produce.info.paymentDueBy.contentSet', {
                          date: formatDueDate(dueDate, t('format.date')),
                      })
                    : t('invoice.produce.info.paymentDueBy.content'),
                okText: t('event.action.produceInvoices'),
            },
        )
    }

    const problems: Record<
        InvoiceType,
        (
            | 'INVOICES_ALREADY_PRODUCED'
            | 'EVENT_REGISTRATION_ONGOING'
            | 'MISSING_DEADLINE'
            | 'NO_LATE_REGISTRATIONS'
        )[]
    > = {
        REGULAR: arrayOfNotNull(
            event.invoicesProduced ? 'INVOICES_ALREADY_PRODUCED' : null,
            invoiceDeadlineProblem('REGULAR', event),
        ),
        LATE: arrayOfNotNull(
            event.lateInvoicesProduced ? 'INVOICES_ALREADY_PRODUCED' : null,
            invoiceDeadlineProblem('LATE', event),
            event.hasLateRegistrations ? null : 'NO_LATE_REGISTRATIONS',
        ),
    }

    // Summen der Veranstaltung nur mit READ INVOICE GLOBAL; die Vereinsvertretung (OWN) sieht
    // ihre eigenen Rechnungen in der Tabelle.
    const mayReadTotals = checkPrivilege(readInvoiceGlobal)
    const {
        data,
        error: totalsError,
        pending: totalsPending,
        reload: reloadInvoicingInfo,
    } = useFetch(signal => getEventInvoicingInfo({signal, path: {eventId: event.id}}), {
        preCondition: () => mayReadTotals,
        onResponse: ({data: latest}) => {
            if (data?.producing && latest && !latest.producing) {
                reloadData()
                reloadEvent()
            }
        },
        deps: [event.id, mayReadTotals],
    })

    useEffect(() => {
        if (!data?.producing || totalsPending) return
        const timer = setTimeout(reloadInvoicingInfo, 5000)
        return () => clearTimeout(timer)
    }, [data?.producing, totalsPending, reloadInvoicingInfo])
    return (
        <Stack spacing={{xs: 2, sm: 3}}>
            {event.test && <Alert severity={'warning'}>{t('testEvent.noInvoices')}</Alert>}
            {totalsError && totalsError.status !== 404 && (
                <ErrorState dense onRetry={reloadInvoicingInfo} />
            )}
            {data && (
                <Card>
                    <CardContent>
                        <Typography>
                            <Trans
                                i18nKey={'event.invoices.infoCard.totalAmount'}
                                values={{amount: formatMoney(data.totalAmount)}}
                            />
                        </Typography>
                        <Typography>
                            <Trans
                                i18nKey={'event.invoices.infoCard.paidAmount'}
                                values={{amount: formatMoney(data.paidAmount)}}
                            />
                        </Typography>
                        {data?.producing && (
                            <Alert severity={'warning'}>
                                <Trans i18nKey={'event.invoices.infoCard.alert'} />
                            </Alert>
                        )}
                    </CardContent>
                </Card>
            )}
            <InvoiceTable
                {...invoiceAdministrationTableProps}
                reloadData={() => {
                    reloadInvoicingInfo()
                    reloadData()
                }}
                // Überschrift nur, wo darunter ein zweiter Abschnitt folgt (Kasse im Regattabüro).
                // In der Vereinssicht heißt die Seite schon „Rechnungen“.
                title={user.checkPrivilege(readInvoiceGlobal) ? t('invoice.invoices') : undefined}
                listName={t('invoice.invoices')}
                // Der Verein soll wissen, wann eine Rechnung kommt, statt „keine Einträge“ zu lesen.
                emptyState={
                    user.checkPrivilege(readInvoiceGlobal)
                        ? undefined
                        : {
                              title: t('invoice.club.empty.title'),
                              description: t('invoice.club.empty.description'),
                          }
                }
                hints={
                    checkPrivilege(createInvoiceGlobal)
                        ? [
                              t('invoice.tableHint.1'),
                              // Wer die Kataloge pflegt, sagt der Hinweis allen; den Weg dorthin
                              // bekommt nur, wer beim Ausrichter Vorlagen schreibt (R-38).
                              <>
                                  {t('invoice.tableHint.2')}
                                  {checkPrivilege(updateTemplateGlobal) && (
                                      <>
                                          {' '}
                                          <InlineLink
                                              to={'/organizer/templates'}
                                              search={{tab: 'finance'}}>
                                              {t('invoice.tableHint.3')}
                                          </InlineLink>
                                      </>
                                  )}
                              </>,
                              <>
                                  {t('invoice.tableHint.5')}
                                  <InlineLink {...cashSettings}>
                                      {t('invoice.tableHint.6')}
                                  </InlineLink>
                                  {t('invoice.tableHint.7')}
                              </>,
                          ]
                        : undefined
                }
                dataRequest={(signal: AbortSignal, params: PaginationParameters) =>
                    getEventInvoices({
                        signal,
                        path: {eventId: event.id},
                        query: {...params},
                    })
                }
                customTableActions={
                    checkPrivilege(createInvoiceGlobal) ? (
                        <SelectionMenu
                            disabled={event.test || producing || data?.producing}
                            anchor={{
                                button: {
                                    vertical: 'bottom',
                                    horizontal: 'right',
                                },
                                menu: {
                                    vertical: 'top',
                                    horizontal: 'right',
                                },
                            }}
                            buttonContent={t('event.action.produceInvoices')}
                            keyLabel={'event-action-produceInvoices'}
                            onSelectItem={async (type: string) => {
                                const invoiceType = type as RegistrationInvoiceType
                                handleProduceInvoices(invoiceType)
                            }}
                            items={
                                invoiceTypes.map(id => ({
                                    id,
                                    label: t('invoice.produce.for', {
                                        type: `$t(invoice.produce.type.${id})`,
                                    }),
                                    problems: problems[id].map(p =>
                                        t(`invoice.produce.error.${p}`),
                                    ),
                                })) satisfies {
                                    id: InvoiceType
                                    label: string
                                    problems: string[]
                                }[]
                            }
                        />
                    ) : undefined
                }
            />
            {user.checkPrivilege(readInvoiceGlobal) && (
                <Box sx={{mt: 4}}>
                    <CatererTransactionTable
                        {...catererTransactionAdministrationProps.table}
                        title={t('catererTransaction.catererTransactions')}
                        dataRequest={(signal: AbortSignal, params: PaginationParameters) =>
                            getEventCatererTransactions({
                                signal,
                                path: {eventId: event.id},
                                query: {...params},
                            })
                        }
                    />
                </Box>
            )}
        </Stack>
    )
}

export default InvoicesTab
