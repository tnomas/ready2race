import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext'
import {readInvoiceGlobal, readInvoiceOwn} from '@authorization/privileges'
import {useFormatMoney} from '@utils/money'
import {Alert, AlertTitle, Box, Stack, Typography, Paper} from '@mui/material'
import {getEvent, getEventRegistration, getRegistrationInvoices} from '@api/sdk.gen.ts'
import {getRegistrationState} from '@utils/helpers.ts'
import {registrationEditWay} from '@components/eventRegistration/registrationOfficeLogic.ts'
import {updateRegistrationGlobal} from '@authorization/privileges'
import {eventRegistrationRoute} from '@routes'
import {useEntityAdministration, useFeedback, useFetch} from '@utils/hooks.ts'
import {ButtonLink, ErrorState, LoadingState, PageHeader} from '@components/ui'
import {buildEventTrail} from '@utils/navigation/breadcrumbs.ts'
import {useEventAreaCrumb} from '../event/useEventPlace.ts'
import InvoiceTable from '@components/invoice/InvoiceTable.tsx'
import ClubRegistrationEntries from '@components/eventRegistration/ClubRegistrationEntries.tsx'
import {PaginationParameters} from '@utils/ApiUtils.ts'
import {InvoiceDto} from '@api/types.gen.ts'

const EventRegistrationPage = () => {
    const {t} = useTranslation()
    const areaCrumb = useEventAreaCrumb()
    const user = useUser()
    const money = useFormatMoney()
    const feedback = useFeedback()

    const path = eventRegistrationRoute.useParams()
    const {data: event} = useFetch(signal => getEvent({signal, path: {eventId: path.eventId}}), {
        deps: [path.eventId],
    })
    const eventName = event?.name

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

    // Der eine Weg „Bearbeiten“: im offenen Meldezeitraum das Meldeformular, danach je Boot im
    // Wettkampf (Regattabüro) bzw. über das Regattabüro (Verein).
    const ownClub = user.loggedIn && !!user.clubId && user.clubId === data?.clubId
    const registrationState = event ? getRegistrationState(event) : undefined
    const scope = user.checkPrivilege(updateRegistrationGlobal)
        ? 'GLOBAL'
        : user.getPrivilegeScope('UPDATE', 'REGISTRATION') !== undefined || ownClub
          ? 'OWN'
          : undefined
    const editWay =
        data && registrationState ? registrationEditWay({scope, ownClub, registrationState}) : null
    const closedHint =
        data && registrationState === 'CLOSED' && (scope === 'GLOBAL' || ownClub)
            ? scope === 'GLOBAL'
                ? 'event.registration.office.editClosedOffice'
                : 'event.registration.office.editClosedClub'
            : null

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
                actions={
                    data && editWay === 'FORM' ? (
                        <ButtonLink
                            to={'/event/$eventId/register'}
                            params={{eventId: path.eventId}}
                            search={{club: ownClub ? undefined : data.clubId}}
                            variant={'contained'}>
                            {t('event.registration.office.edit')}
                        </ButtonLink>
                    ) : undefined
                }
            />
            {data ? (
                <Stack spacing={3}>
                    {closedHint && (
                        <Alert
                            severity={'info'}
                            action={
                                scope === 'GLOBAL' ? (
                                    <ButtonLink
                                        to={'/event/$eventId'}
                                        params={{eventId: path.eventId}}
                                        search={{tab: 'competitions'}}
                                        color={'inherit'}
                                        size={'small'}>
                                        {t('event.registration.office.toCompetitions')}
                                    </ButtonLink>
                                ) : undefined
                            }>
                            <AlertTitle>
                                {t('event.registration.office.editClosedTitle')}
                            </AlertTitle>
                            {t(closedHint)}
                        </Alert>
                    )}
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
                    {(ownClub || scope === 'GLOBAL') && (
                        <Paper variant="outlined" sx={{p: 2}}>
                            <ClubRegistrationEntries
                                eventId={path.eventId}
                                clubId={ownClub ? undefined : data.clubId}
                                version={data.updatedAt}
                            />
                        </Paper>
                    )}
                    {canReadInvoices && (
                        <InvoiceTable
                            key={data.id}
                            emptyState={{
                                title: t('invoice.noneForEntry'),
                                description: ownClub
                                    ? t('invoice.club.empty.description')
                                    : undefined,
                            }}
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
