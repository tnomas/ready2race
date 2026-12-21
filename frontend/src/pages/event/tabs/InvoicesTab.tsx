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
    getAssignedBankAccount,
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
import {
    cashStatus,
    cashStatusTone,
    dueDateForInvoiceType,
    invoiceDeadlineProblem,
} from './invoicesTabLogic.ts'
import {payeeState} from '@components/event/settings/payeeLogic.ts'
import {ButtonLink} from '@components/ui'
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
    const registrationSettings = useSettingsLink(event.id, {section: 'registrations'})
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
                // Die Rückfrage sagt, was der Lauf auslöst: Rechnungen und Mails an die Vereine.
                title: t('invoice.produce.confirm.title', {
                    type: t(`invoice.produce.type.${type}`),
                }),
                content:
                    t('invoice.produce.confirm.effect') +
                    ' ' +
                    (dueDate
                        ? t('invoice.produce.info.paymentDueBy.contentSet', {
                              date: formatDueDate(dueDate, t('format.date')),
                          })
                        : t('invoice.produce.info.paymentDueBy.content')),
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

    // Stand der Kasse (nur wer Rechnungen erstellt): Die Bankverbindung entscheidet, ob der Lauf geht.
    const mayProduce = checkPrivilege(createInvoiceGlobal)
    const {data: assignedBank} = useFetch(
        signal => getAssignedBankAccount({signal, query: {event: event.id}}),
        {preCondition: () => mayProduce && !event.test, deps: [event.id, mayProduce, event.test]},
    )
    const status = mayProduce
        ? cashStatus({
              test: event.test ?? false,
              producing: producing || Boolean(data?.producing),
              registrationCount: event.registrationCount ?? 0,
              bankAccount: assignedBank ? payeeState(assignedBank).effective !== null : null,
              registrationAvailableTo: event.registrationAvailableTo,
              lateRegistrationAvailableTo: event.lateRegistrationAvailableTo,
              invoicesProduced: event.invoicesProduced,
              lateInvoicesProduced: event.lateInvoicesProduced,
              hasLateRegistrations: event.hasLateRegistrations,
          })
        : null
    const tone = status ? cashStatusTone(status) : 'info'

    useEffect(() => {
        if (!data?.producing || totalsPending) return
        const timer = setTimeout(reloadInvoicingInfo, 5000)
        return () => clearTimeout(timer)
    }, [data?.producing, totalsPending, reloadInvoicingInfo])
    return (
        <Stack spacing={{xs: 2, sm: 3}}>
            {event.test && !status && (
                <Alert severity={'warning'}>{t('testEvent.noInvoices')}</Alert>
            )}
            {status && (
                <Alert
                    severity={tone === 'warning' ? 'warning' : 'info'}
                    action={
                        status === 'noBank' || status === 'noDeadline' ? (
                            <ButtonLink
                                {...(status === 'noBank' ? cashSettings : registrationSettings)}
                                variant={'outlined'}
                                color={'inherit'}
                                size={'small'}
                                sx={{whiteSpace: 'nowrap', cursor: 'pointer'}}>
                                {t(`invoice.statusAction.${status}`)}
                            </ButtonLink>
                        ) : undefined
                    }>
                    {status === 'test'
                        ? t('testEvent.noInvoices')
                        : t(`invoice.status.${status}`, {
                              count: event.registrationCount ?? 0,
                              date: event.registrationAvailableTo
                                  ? formatDueDate(event.registrationAvailableTo, t('format.date'))
                                  : '',
                              lateDate: event.lateRegistrationAvailableTo
                                  ? formatDueDate(
                                        event.lateRegistrationAvailableTo,
                                        t('format.date'),
                                    )
                                  : '',
                          })}
                </Alert>
            )}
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
                    event.test
                        ? // In einer Testveranstaltung entstehen nie Rechnungen (Hinweis oben).
                          {title: t('invoice.office.empty.title')}
                        : user.checkPrivilege(readInvoiceGlobal)
                          ? {
                                title: t('invoice.office.empty.title'),
                                // Wer den Lauf nicht selbst starten darf, liest, wer es tut.
                                description: mayProduce
                                    ? t('invoice.office.empty.description')
                                    : t('invoice.office.empty.descriptionReadOnly'),
                            }
                          : {
                                title: t('invoice.club.empty.title'),
                                description: t('invoice.club.empty.description'),
                            }
                }
                hints={
                    mayProduce
                        ? [
                              // Der Stand oben nennt den nächsten Schritt; hier nur, wo die
                              // Angaben der Rechnung herkommen.
                              <>
                                  {t('invoice.tableHint.5')}
                                  <InlineLink {...cashSettings}>
                                      {t('invoice.tableHint.6')}
                                  </InlineLink>
                                  {t('invoice.tableHint.7')}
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
                    mayProduce ? (
                        <SelectionMenu
                            disabled={event.test || producing || data?.producing}
                            variant={tone === 'action' ? 'contained' : 'outlined'}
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
