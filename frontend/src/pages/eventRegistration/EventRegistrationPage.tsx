import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext'
import {readInvoiceGlobal, readInvoiceOwn} from '@authorization/privileges'
import {useFormatMoney} from '@utils/money'
import {Box, Stack, Typography, Paper} from '@mui/material'
import {getEventRegistration, getRegistrationInvoices} from '@api/sdk.gen.ts'
import {eventRegistrationRoute} from '@routes'
import {useEntityAdministration, useFeedback, useFetch} from '@utils/hooks.ts'
import {ErrorState, LoadingState, PageHeader} from '@components/ui'
import {buildEventTrail} from '@utils/navigation/breadcrumbs.ts'
import {useEventAreaCrumb} from '../event/useEventPlace.ts'
import InvoiceTable from '@components/invoice/InvoiceTable.tsx'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import {InvoiceDto} from '@api/types.gen.ts'
import {useEventName} from '../event/useEventName.ts'

const EventRegistrationPage = () => {
    const {t} = useTranslation()
    const areaCrumb = useEventAreaCrumb()
    const user = useUser()
    const money = useFormatMoney()
    const feedback = useFeedback()

    const path = eventRegistrationRoute.useParams()
    const eventName = useEventName(path.eventId)

    const {data, error, reload} = useFetch(signal => getEventRegistration({signal, path}), {
        onResponse: ({error}) => {
            if (error) {
                feedback.error(
                    t('common.load.error.single', {entity: t('event.registration.registration')}),
                )
            }
        },
        deps: [path],
    })

    const invoiceAdministrationProps = useEntityAdministration<InvoiceDto>(t('invoice.invoice'), {
        entityCreate: false,
        entityUpdate: false,
    })

    const canReadInvoices =
        user.checkPrivilege(readInvoiceGlobal) ||
        (user.loggedIn &&
            !!user.clubId &&
            user.clubId === data?.clubId &&
            user.checkPrivilege(readInvoiceOwn))
    const title = data?.clubName ?? t('event.registration.registration')

    return (
        <Box>
            <PageHeader
                title={title}
                subtitle={data && t('event.registration.registration')}
                breadcrumbs={buildEventTrail({
                    eventId: path.eventId,
                    eventName: data?.eventName ?? eventName,
                    area: areaCrumb,
                    trail: [{label: title}],
                })}
            />
            {data ? (
                <Stack spacing={3}>
                    <Paper variant="outlined" sx={{p: 2}}>
                        <Stack direction="row" gap={3} flexWrap="wrap">
                            {[
                                [
                                    t('event.registration.registrations'),
                                    data.competitionRegistrationCount,
                                ],
                                [t('event.participants'), data.participantCount],
                                [
                                    t('event.registration.fees.total'),
                                    money(Number(data.regularFees) + Number(data.lateFees)),
                                ],
                            ].map(([label, value]) => (
                                <Box key={label}>
                                    <Typography variant="body2" color="text.secondary">
                                        {label}
                                    </Typography>
                                    <Typography fontWeight={600}>{value}</Typography>
                                </Box>
                            ))}
                        </Stack>
                        {data.message && (
                            <Typography
                                sx={{mt: 2, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'}}>
                                {data.message}
                            </Typography>
                        )}
                    </Paper>
                    {canReadInvoices && (
                        <InvoiceTable
                            key={data.id}
                            emptyState={{title: t('invoice.noneForEntry')}}
                            {...invoiceAdministrationProps.table}
                            title={t('invoice.invoices')}
                            dataRequest={(signal: AbortSignal, params: PaginationParameters) =>
                                getRegistrationInvoices({
                                    signal,
                                    path,
                                    query: {...params},
                                })
                            }
                        />
                    )}
                </Stack>
            ) : error ? (
                <ErrorState
                    message={t('common.load.error.single', {
                        entity: t('event.registration.registration'),
                    })}
                    onRetry={reload}
                />
            ) : (
                <LoadingState />
            )}
        </Box>
    )
}

export default EventRegistrationPage
