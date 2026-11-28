import {useEffect, useState} from 'react'
import {Button, Card, Stack, TextField, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {
    getCurrentOrganizer,
    resetOrganizerTheme,
    updateOrganizer,
    updateOrganizerTheme,
} from '@api/sdk.gen.ts'
import type {OrganizerDto} from '@api/types.gen.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {runRequest} from '@utils/request.ts'
import {
    ErrorState,
    LoadingState,
    PageHeader,
    SectionHeader,
    SettingRow,
    SettingSection,
    TextLink,
} from '@components/ui'
import {useUser} from '@contexts/user/UserContext.ts'
import {useThemeConfig} from '@contexts/theme/ThemeContext.ts'
import {updateTemplateGlobal} from '@authorization/privileges.ts'
import {ThemeEditor} from '@components/administration/ThemeConfigForm.tsx'
import {EmailTemplates} from '@components/administration/emailTemplates/EmailTemplates.tsx'
import {
    isShortNameValid,
    organizerEntryPath,
    organizerFormOf,
    organizerRequestOf,
} from './organizerSettingsLogic.ts'

/**
 * Auftritt des Ausrichters (ADR-0126): Stammdaten und Kurzadresse der Einstiegsseite, Erscheinungsbild,
 * Absender der Mails. Lesen mit READ TEMPLATE, Ändern mit UPDATE TEMPLATE beim Ausrichter – wie der
 * Server. Eine eigene Seite ohne Verflechtung, damit C3 sie in den Bereich „Ausrichter“ umhängen kann.
 */
const OrganizerSettingsPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const canWrite = user.loggedIn && user.checkPrivilege(updateTemplateGlobal)
    const {data, pending, error, reload} = useFetch(signal => getCurrentOrganizer({signal}))

    if (pending && !data) return <LoadingState variant={'section'} />
    if (!data) {
        return (
            <Card>
                <ErrorState onRetry={reload} />
            </Card>
        )
    }
    return (
        <Stack spacing={3}>
            <PageHeader title={t('organizer.settings.title')} subtitle={data.name} />
            <MasterDataSection organizer={data} canWrite={canWrite} onSaved={reload} />
            <AppearanceSection organizer={data} canWrite={canWrite} onSaved={reload} />
            {/* Mailvorlagen nur für den Ausrichter: Lesen und Ändern mit UPDATE TEMPLATE (ADR-0128). */}
            {canWrite && (
                <Card sx={{p: {xs: 2, sm: 3}}}>
                    <SectionHeader title={t('administration.tabs.emailTemplates')} />
                    <EmailTemplates />
                </Card>
            )}
            {error && (
                <Typography color={'error'}>
                    {t('common.load.error.single', {entity: t('organizer.settings.title')})}
                </Typography>
            )}
        </Stack>
    )
}

type SectionProps = {organizer: OrganizerDto; canWrite: boolean; onSaved: () => void}

const MasterDataSection = ({organizer, canWrite, onSaved}: SectionProps) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [form, setForm] = useState(() => organizerFormOf(organizer))
    const [saving, setSaving] = useState(false)
    useEffect(() => setForm(organizerFormOf(organizer)), [organizer])

    const entry = `${window.location.origin}${organizerEntryPath(form.shortName)}`
    const shortNameValid = isShortNameValid(form.shortName)
    const dirty = JSON.stringify(form) !== JSON.stringify(organizerFormOf(organizer))

    const save = async () => {
        const {error} = await runRequest(setSaving, () =>
            updateOrganizer({path: {organizerId: organizer.id}, body: organizerRequestOf(form)}),
        )
        if (error) {
            const taken =
                typeof error === 'object' &&
                error !== null &&
                (error as {errorCode?: unknown}).errorCode === 'ORGANIZER_SHORT_NAME_TAKEN'
            feedback.error(
                t(taken ? 'organizer.settings.shortNameTaken' : 'organizer.settings.saveFailed'),
            )
        } else {
            feedback.success(t('organizer.settings.saved'))
            onSaved()
        }
    }

    const field = (
        key: keyof typeof form,
        label: string,
        extra?: {error?: boolean; helperText?: string},
    ) => (
        <TextField
            size={'small'}
            fullWidth
            label={label}
            value={form[key]}
            onChange={e => setForm(f => ({...f, [key]: e.target.value}))}
            {...extra}
        />
    )

    return (
        <Card sx={{p: {xs: 2, sm: 3}}}>
            <SettingSection
                title={t('organizer.settings.master.title')}
                description={t('organizer.settings.master.description')}
                readOnly={!canWrite}>
                <SettingRow
                    label={t('organizer.settings.name.label')}
                    effect={t('organizer.settings.name.effect')}
                    affects={[t('organizer.settings.affects.entryPage')]}
                    stacked
                    value={organizer.name}
                    control={
                        canWrite ? field('name', t('organizer.settings.name.label')) : undefined
                    }
                />
                <SettingRow
                    label={t('organizer.settings.shortName.label')}
                    effect={t('organizer.settings.shortName.effect')}
                    affects={[t('organizer.settings.affects.entryPage')]}
                    stacked
                    value={organizer.shortName}
                    control={
                        canWrite
                            ? field('shortName', t('organizer.settings.shortName.label'), {
                                  error: !shortNameValid,
                                  helperText: shortNameValid
                                      ? t('organizer.settings.shortName.preview', {url: entry})
                                      : t('organizer.settings.shortName.invalid'),
                              })
                            : undefined
                    }>
                    <TextLink to={'/o/$slug'} params={{slug: organizer.shortName}}>
                        {`${window.location.origin}${organizerEntryPath(organizer.shortName)}`}
                    </TextLink>
                </SettingRow>
                <SettingRow
                    label={t('organizer.settings.senderName.label')}
                    effect={t('organizer.settings.senderName.effect')}
                    affects={[t('organizer.settings.affects.mails')]}
                    stacked
                    value={organizer.mailSenderName ?? t('organizer.settings.installationDefault')}
                    inherited={
                        organizer.mailSenderName
                            ? undefined
                            : t('organizer.settings.installationDefault')
                    }
                    control={
                        canWrite
                            ? field('mailSenderName', t('organizer.settings.senderName.label'))
                            : undefined
                    }
                />
                <SettingRow
                    label={t('organizer.settings.replyTo.label')}
                    effect={t('organizer.settings.replyTo.effect')}
                    affects={[t('organizer.settings.affects.mails')]}
                    stacked
                    value={organizer.mailReplyTo ?? t('organizer.settings.installationDefault')}
                    inherited={
                        organizer.mailReplyTo
                            ? undefined
                            : t('organizer.settings.installationDefault')
                    }
                    control={
                        canWrite
                            ? field('mailReplyTo', t('organizer.settings.replyTo.label'))
                            : undefined
                    }
                />
            </SettingSection>
            {canWrite && (
                <Stack direction={'row'} sx={{mt: 2}}>
                    <Button
                        variant={'contained'}
                        onClick={() => void save()}
                        disabled={saving || !dirty || !shortNameValid || form.name.trim() === ''}>
                        {t('common.save')}
                    </Button>
                </Stack>
            )}
        </Card>
    )
}

const AppearanceSection = ({organizer, canWrite, onSaved}: SectionProps) => {
    const {t} = useTranslation()
    const {installationThemeConfig, reloadTheme} = useThemeConfig()
    const own = organizer.theme ?? null

    return (
        <Card sx={{p: {xs: 2, sm: 3}}}>
            <SettingSection
                title={t('organizer.settings.appearance.title')}
                description={t('organizer.settings.appearance.description')}
                readOnly={!canWrite}>
                <SettingRow
                    label={t('organizer.settings.appearance.label')}
                    effect={t('organizer.settings.appearance.effect')}
                    affects={[
                        t('organizer.settings.affects.entryPage'),
                        t('organizer.settings.affects.eventPages'),
                        t('organizer.settings.affects.helperApp'),
                    ]}
                    value={t(
                        own
                            ? 'organizer.settings.appearance.own'
                            : 'organizer.settings.appearance.inherited',
                    )}
                />
            </SettingSection>
            {canWrite && (
                <Stack sx={{mt: 2}}>
                    <ThemeEditor
                        themeConfig={own ?? installationThemeConfig}
                        title={t('organizer.settings.appearance.editorTitle')}
                        info={t('organizer.settings.appearance.editorInfo')}
                        resetLabel={t('organizer.settings.appearance.reset')}
                        resetConfirmMessage={t('organizer.settings.appearance.resetConfirm')}
                        save={body =>
                            updateOrganizerTheme({path: {organizerId: organizer.id}, body})
                        }
                        reset={() => resetOrganizerTheme({path: {organizerId: organizer.id}})}
                        onChanged={async () => {
                            onSaved()
                            await reloadTheme()
                        }}
                    />
                </Stack>
            )}
        </Card>
    )
}

export default OrganizerSettingsPage
