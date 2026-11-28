import {Stack} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {resetOrganizerTheme, updateOrganizerTheme} from '@api/sdk.gen.ts'
import {PageHeader, SettingGroup, SettingRow} from '@components/ui'
import {useUser} from '@contexts/user/UserContext.ts'
import {useThemeConfig} from '@contexts/theme/ThemeContext.ts'
import {updateTemplateGlobal} from '@authorization/privileges.ts'
import {ThemeEditor} from '@components/administration/ThemeConfigForm.tsx'
import {CurrentOrganizer, ReadOnlyNote} from './CurrentOrganizer.tsx'

/**
 * Erscheinungsbild des Ausrichters (ADR-0126): eigenes Theme oder das der Installation. Lesen mit
 * READ TEMPLATE, Ändern mit UPDATE TEMPLATE beim Ausrichter.
 *
 * Der Editor behält seinen Knopf „Speichern“ (ADR-0131): Farben, Schrift und Logo gehören zusammen,
 * ein halb geändertes Theme soll nicht auf den öffentlichen Seiten erscheinen.
 */
const OrganizerAppearancePage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const canWrite = user.loggedIn && user.checkPrivilege(updateTemplateGlobal)
    const {installationThemeConfig, reloadTheme} = useThemeConfig()

    return (
        <CurrentOrganizer>
            {(organizer, reload) => {
                const own = organizer.theme ?? null
                return (
                    <Stack spacing={3}>
                        <PageHeader
                            title={t('organizer.area.appearance')}
                            subtitle={organizer.name}
                        />
                        {!canWrite && <ReadOnlyNote />}
                        <Stack sx={{maxWidth: 880}}>
                            <SettingGroup>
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
                            </SettingGroup>
                        </Stack>
                        {canWrite && (
                            <ThemeEditor
                                themeConfig={own ?? installationThemeConfig}
                                title={t('organizer.settings.appearance.editorTitle')}
                                info={t('organizer.settings.appearance.editorInfo')}
                                resetLabel={t('organizer.settings.appearance.reset')}
                                resetConfirmMessage={t(
                                    'organizer.settings.appearance.resetConfirm',
                                )}
                                save={body =>
                                    updateOrganizerTheme({
                                        path: {organizerId: organizer.id},
                                        body,
                                    })
                                }
                                reset={() =>
                                    resetOrganizerTheme({path: {organizerId: organizer.id}})
                                }
                                onChanged={async () => {
                                    reload()
                                    await reloadTheme()
                                }}
                            />
                        )}
                    </Stack>
                )
            }}
        </CurrentOrganizer>
    )
}

export default OrganizerAppearancePage
