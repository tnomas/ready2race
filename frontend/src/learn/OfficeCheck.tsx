import {useDisclosureState} from '@components/ui/useDisclosureState'
import {type ReactNode} from 'react'
import {Box, Stack, Button, Typography, Alert, LinearProgress} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext'
import {updateInvoiceGlobal, updateRegistrationGlobal} from '@authorization/privileges'
import {
    getEvent,
    getRegistrationsWithoutTeamNumber,
    getOpenRequirementSummary,
    getAssignedBankAccount,
    getAssignedContact,
    getDocumentTemplateTypes,
    getGapDocumentTemplateTypes,
} from '@api/sdk.gen'
import type {EventDto} from '@api/types.gen'
import {TextLink, DisclosurePanel} from '@components/ui'
import {useSettingsLink} from '@components/event/settings/useSettingsLink'
import {catalogQuery} from '@utils/catalogQuery'
import {useGuideSource} from './useGuideSource'
import {officeRefresh, officeAccess, cashChecks, deadlineAction} from './officeReview'

type Access = ReturnType<typeof officeAccess>
export function OfficeCheck({event, areas}: {event: EventDto; areas: string[]}) {
    const user = useUser()
    const {t} = useTranslation()
    const [open, setOpen] = useDisclosureState()
    const access = officeAccess(areas, !!event.challengeEvent, user.checkPrivilege)
    if (!access.cash && !access.entries && !access.results) return null
    return (
        <DisclosurePanel title={t('officeCheck.title')} open={open} onChange={setOpen}>
            <OfficeDetails key={event.id} event={event} access={access} />
        </DisclosurePanel>
    )
}

type Source = {error: boolean; stale: boolean; data: unknown; reload: () => void}
function Row({
    title,
    sources,
    children,
    action,
}: {
    title: string
    sources: Source[]
    children: ReactNode
    action: ReactNode
}) {
    const {t} = useTranslation()
    const failed = sources.filter(s => s.error || s.stale)
    return (
        <Box
            sx={{
                minWidth: 0,
                borderTop: 1,
                borderColor: 'divider',
                py: 1.5,
                overflowWrap: 'anywhere',
            }}>
            <Typography variant="subtitle2" component="h3">
                {title}
            </Typography>
            <Box sx={{typography: 'body2', color: 'text.secondary', my: 0.75}}>
                {failed.length ? (
                    <Alert severity="warning">{t('officeCheck.unknown')}</Alert>
                ) : sources.some(s => s.data == null) ? (
                    <LinearProgress aria-label={title} />
                ) : (
                    children
                )}
            </Box>
            <Box
                sx={{
                    '& a': {
                        display: 'inline-flex',
                        alignItems: 'center',
                        minHeight: 44,
                        maxWidth: '100%',
                        overflowWrap: 'anywhere',
                    },
                }}>
                {action}
            </Box>
        </Box>
    )
}

function OfficeDetails({event, access}: {event: EventDto; access: Access}) {
    const {t, i18n} = useTranslation()
    const user = useUser()
    const id = event.id
    const path = {eventId: id}
    const query = catalogQuery(id)
    const latest = useGuideSource(id, access.entries || access.cash, signal =>
        getEvent({path, signal}),
    )
    const numbers = useGuideSource(id, access.entries, signal =>
        getRegistrationsWithoutTeamNumber({path, signal}),
    )
    const requirements = useGuideSource(id, access.entries, signal =>
        getOpenRequirementSummary({path, signal}),
    )
    const bank = useGuideSource(id, access.cash, signal => getAssignedBankAccount({query, signal}))
    const contact = useGuideSource(id, access.cash, signal => getAssignedContact({query, signal}))
    const docs = useGuideSource(id, access.results || access.cash, signal =>
        getDocumentTemplateTypes({query, signal}),
    )
    const awards = useGuideSource(id, access.results, signal =>
        getGapDocumentTemplateTypes({query, signal}),
    )
    const registration = useSettingsLink(id, {setting: 'registrations.registrationPeriod'})
    const cash = useSettingsLink(id, {section: 'cash'})
    const results = useSettingsLink(id, {setting: 'results.templates'})
    const bankLink = useSettingsLink(id, {setting: 'cash.bankAccount'})
    const contactLink = useSettingsLink(id, {setting: 'cash.contact'})
    const invoiceTemplate = useSettingsLink(id, {setting: 'cash.invoiceTemplate'})
    const rules = useSettingsLink(id, {list: 'requirements'})
    const billing =
        latest.data && bank.data && contact.data
            ? cashChecks(latest.data, bank.data, contact.data)
            : null
    const deadline = billing && deadlineAction(billing, access.entries, user.checkPrivilege)
    const templates = [
        ...(docs.data ?? []).filter(d => (d.type === 'INVOICE' ? access.cash : access.results)),
        ...(awards.data ?? []),
    ]
    const entriesSources = access.entries ? [numbers, latest] : []
    const requirementSources = access.entries ? [requirements] : []
    const cashSources = access.cash ? [bank, contact, latest] : []
    const templateSources = access.results ? [docs, awards] : access.cash ? [docs] : []
    const status = officeRefresh([entriesSources, requirementSources, cashSources, templateSources])
    const total = numbers.data?.length ?? 0
    return (
        <Box
            sx={{
                px: {xs: 1.5, sm: 2},
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 290px),1fr))',
                columnGap: 3,
            }}>
            <Stack
                direction="row"
                flexWrap="wrap"
                alignItems="center"
                justifyContent="space-between"
                gap={1}
                sx={{gridColumn: '1 / -1', pb: 1}}>
                <Typography
                    variant="body2"
                    color="text.secondary"
                    role="status"
                    sx={{overflowWrap: 'anywhere'}}>
                    {status.pending
                        ? t('officeCheck.checking')
                        : status.incomplete
                          ? t('officeCheck.unknown')
                          : status.oldest !== undefined
                            ? t('officeCheck.oldest', {
                                  date: new Date(status.oldest).toLocaleString(i18n.language),
                              })
                            : t('officeCheck.checking')}
                </Typography>
                <Button
                    type="button"
                    variant="outlined"
                    disabled={status.disabled}
                    onClick={status.refresh}
                    sx={{minHeight: 44, width: {xs: '100%', sm: 'auto'}}}>
                    {t(status.incomplete ? 'officeCheck.retryFailed' : 'officeCheck.refresh')}
                </Button>
            </Stack>
            {access.entries && (
                <>
                    <Row
                        title={t('officeCheck.entries')}
                        sources={entriesSources}
                        action={
                            <TextLink
                                to="/event/$eventId"
                                params={path}
                                search={{tab: 'registrations'}}>
                                {t('officeCheck.openEntries')}
                            </TextLink>
                        }>
                        {total > 0 ? (
                            <Alert
                                severity={latest.data?.registrationsFinalized ? 'warning' : 'info'}>
                                {t('officeCheck.missingNumbers', {
                                    total,
                                    races: new Set(numbers.data?.map(n => n.competitionId)).size,
                                })}
                            </Alert>
                        ) : (
                            t('officeCheck.noMissingNumbers')
                        )}
                        <Box sx={{mt: 0.5}}>
                            {t(
                                latest.data?.registrationsFinalized
                                    ? 'officeCheck.fixed'
                                    : 'officeCheck.notFixed',
                            )}
                        </Box>
                    </Row>
                    <Row
                        title={t('officeCheck.requirements')}
                        sources={requirementSources}
                        action={
                            <Stack alignItems="flex-start" gap={0}>
                                <TextLink
                                    to="/event/$eventId"
                                    params={path}
                                    search={{tab: 'participants'}}>
                                    {t('officeCheck.openPeople')}
                                </TextLink>
                                {user.checkPrivilege(updateRegistrationGlobal) && (
                                    <TextLink {...rules}>{t('officeCheck.editRules')}</TextLink>
                                )}
                            </Stack>
                        }>
                        {requirements.data && requirements.data.active > 0 && (
                            <Alert
                                role="status"
                                severity={requirements.data.outstanding ? 'warning' : 'success'}
                                sx={{mb: 1}}>
                                {requirements.data.outstanding
                                    ? t('officeCheck.outstanding', {
                                          people: requirements.data.people,
                                          total: requirements.data.outstanding,
                                      })
                                    : t('officeCheck.fulfilled')}
                            </Alert>
                        )}
                        {t('officeCheck.activeRules', {
                            total: requirements.data?.active ?? 0,
                        })}
                        {user.checkPrivilege(updateRegistrationGlobal) &&
                            !!requirements.data?.outstanding && (
                                <Box sx={{mt: 0.5}}>
                                    {t('officeCheck.exportHint', {
                                        action: t('event.participantRequirement.openExportAction'),
                                    })}
                                </Box>
                            )}
                    </Row>
                </>
            )}
            {access.cash && (
                <Row
                    title={t('officeCheck.cash')}
                    sources={cashSources}
                    action={
                        <Stack alignItems="flex-start" gap={0}>
                            {user.checkPrivilege(updateInvoiceGlobal) && (
                                <TextLink {...cash}>{t('officeCheck.editCash')}</TextLink>
                            )}
                            <TextLink to="/event/$eventId" params={path} search={{tab: 'invoices'}}>
                                {t('officeCheck.openCash')}
                            </TextLink>
                        </Stack>
                    }>
                    {billing && (
                        <>
                            {billing.missing.length ? (
                                <Alert severity="warning">
                                    {billing.missing.map(issue => (
                                        <div key={issue}>
                                            {t(`officeCheck.${issue}`)}{' '}
                                            {user.checkPrivilege(updateInvoiceGlobal) &&
                                                (issue === 'noBank' ? (
                                                    <TextLink {...bankLink}>
                                                        {t('settings.raceOffice.bankAccount.label')}
                                                    </TextLink>
                                                ) : (
                                                    <TextLink {...contactLink}>
                                                        {t('settings.raceOffice.contact.label')}
                                                    </TextLink>
                                                ))}
                                        </div>
                                    ))}
                                </Alert>
                            ) : (
                                t('officeCheck.payee')
                            )}
                            {billing.deadlines.map(d => (
                                <Box key={d.type} sx={{mt: 0.5}}>
                                    {t(
                                        d.type === 'REGULAR'
                                            ? 'officeCheck.regular'
                                            : 'officeCheck.late',
                                    )}{' '}
                                    · {t(`officeCheck.${d.state}`)}
                                </Box>
                            ))}
                            {deadline && (
                                <Box sx={{mt: 1}}>
                                    {deadline === 'setDeadline' ? (
                                        <TextLink {...registration}>
                                            {t('officeCheck.setDeadline')}
                                        </TextLink>
                                    ) : (
                                        t('officeCheck.askRegistration')
                                    )}
                                </Box>
                            )}
                        </>
                    )}
                </Row>
            )}
            {(access.cash || access.results) && (
                <Row
                    title={t('officeCheck.templates')}
                    sources={templateSources}
                    action={
                        <Stack alignItems="flex-start" gap={0}>
                            {access.results && (
                                <TextLink {...results}>{t('officeCheck.editResults')}</TextLink>
                            )}
                            {access.cash && user.checkPrivilege(updateInvoiceGlobal) && (
                                <TextLink {...invoiceTemplate}>
                                    {t('settings.raceOffice.invoiceTemplate.label')}
                                </TextLink>
                            )}
                        </Stack>
                    }>
                    {templates.length
                        ? templates.map(d => (
                              <Box key={d.type}>
                                  {t(`settings.raceOffice.templates.kinds.${d.type}`)} ·{' '}
                                  {t(
                                      d.assignedTemplate?.value
                                          ? 'settings.raceOffice.templates.custom'
                                          : 'settings.raceOffice.templates.builtIn',
                                  )}
                              </Box>
                          ))
                        : t('officeCheck.unknown')}
                </Row>
            )}
        </Box>
    )
}
