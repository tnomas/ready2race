import {Box, Stack} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {EventDocumentDto} from '@api/types.gen.ts'
import {eventSetupRoute} from '@routes'
import {useUser} from '@contexts/user/UserContext.ts'
import {useEntityAdministration} from '@utils/hooks.ts'
import {useDocumentTitle} from '@utils/useDocumentTitle.ts'
import {PageHeader, SettingRow, SettingSection, TextLink} from '@components/ui'
import InlineLink from '@components/InlineLink.tsx'
import DocumentTable from '@components/event/document/DocumentTable.tsx'
import DocumentDialog from '@components/event/document/DocumentDialog.tsx'
import EventMaterialProvidersCard from '@components/event/material/EventMaterialProvidersCard.tsx'
import {
    EventInputSetting,
    EventSettingsProvider,
    EventSwitchSetting,
    SettingsEditable,
} from '@components/event/settings/EventSettingFields.tsx'
import {useEventSettings} from '@components/event/settings/eventSettingsContext.ts'
import {canEditEvent} from './eventPageLogic.ts'
import {isAppIdActive, startPageLink} from './eventApps.ts'
import EventAppsSection from '@components/event/settings/EventAppsSection.tsx'
import TeamPanel from '@components/team/TeamPanel.tsx'
import {readStaffGlobal} from '@authorization/privileges.ts'

/**
 * „Veranstaltung einrichten" (Design 7.1/7.3, ADR-0116): was die Veranstaltung als Ganzes
 * ausmacht. Ersetzt den Dialog „Veranstaltung bearbeiten"; alles, was die Arbeit einer App
 * bestimmt, liegt im Zahnrad der App.
 *
 * Abschnitte: Stammdaten, Veröffentlichung, Apps (ADR-0125, welche Apps die Veranstaltung
 * benutzt), Anbieter (nur mit aktiver Materialvermietung), Team (ADR-0124, wer an dieser
 * Veranstaltung welche Rolle hat).
 */
const EventSetupPage = () => {
    const {eventId} = eventSetupRoute.useParams()
    const user = useUser()
    return (
        <EventSettingsProvider eventId={eventId}>
            <SettingsEditable editable={canEditEvent(user.checkPrivilege)}>
                <SetupBody />
            </SettingsEditable>
        </EventSettingsProvider>
    )
}

const SetupBody = () => {
    const {t} = useTranslation()
    const user = useUser()
    const {event} = useEventSettings()
    useDocumentTitle(event.name, t('settings.setup.title'))
    const documents = useEntityAdministration<EventDocumentDto>(t('event.document.document'))
    const text = (
        key: 'name' | 'description' | 'location' | 'published' | 'documents' | 'challenge',
    ) => ({
        label: t(`settings.setup.${key}.label`),
        effect: t(`settings.setup.${key}.effect`),
    })
    return (
        <Box>
            <PageHeader
                title={t('settings.setup.title')}
                subtitle={t('settings.setup.subtitle')}
                back={{...startPageLink(event.id), label: event.name}}
            />
            <Stack spacing={6} sx={{maxWidth: 820}}>
                <SettingSection title={t('settings.setup.sections.basics')}>
                    <EventInputSetting
                        field={'name'}
                        required
                        {...text('name')}
                        affects={[
                            t('settings.affects.startPage'),
                            t('settings.affects.publicPage'),
                            t('settings.affects.eventList'),
                        ]}
                    />
                    <EventInputSetting
                        field={'description'}
                        multiline
                        {...text('description')}
                        affects={[
                            t('settings.affects.startPage'),
                            t('settings.affects.publicPage'),
                        ]}
                        emptyLabel={t('settings.value.empty')}
                    />
                    <EventInputSetting
                        field={'location'}
                        {...text('location')}
                        affects={[
                            t('settings.affects.startPage'),
                            t('settings.affects.publicPage'),
                        ]}
                        emptyLabel={t('settings.value.empty')}
                    />
                    <SettingRow
                        {...text('challenge')}
                        value={
                            event.challengeEvent ? t('settings.value.on') : t('settings.value.off')
                        }
                        more={t('settings.setup.challenge.more')}
                    />
                </SettingSection>
                <SettingSection title={t('settings.setup.sections.publication')}>
                    <EventSwitchSetting
                        field={'published'}
                        {...text('published')}
                        affects={[
                            t('settings.affects.publicPage'),
                            t('settings.affects.eventList'),
                        ]}
                        more={
                            <>
                                {t('settings.setup.published.more')}{' '}
                                <TextLink
                                    to={'/results/event/$eventId'}
                                    params={{eventId: event.id}}>
                                    {t('settings.setup.published.link')}
                                </TextLink>
                            </>
                        }
                    />
                    <SettingRow
                        {...text('documents')}
                        affects={[
                            t('settings.affects.registrationForm'),
                            t('settings.affects.exportPdf'),
                        ]}
                        more={
                            <>
                                {t('event.document.tableHint.part1')}
                                <InlineLink
                                    to={'/organizer/templates'}
                                    search={{tab: 'event-elements'}}>
                                    {t('event.document.tableHint.part2Link')}
                                </InlineLink>
                                {t('event.document.tableHint.part3')}
                            </>
                        }
                        stacked>
                        <DocumentTable {...documents.table} />
                        <DocumentDialog {...documents.dialog} />
                    </SettingRow>
                </SettingSection>
                <EventAppsSection />
                {/* Anbieter einladen ist Einrichten der Veranstaltung (UPDATE EVENT); im Zahnrad der
                    Materialvermietung erreichte es nur, wer auch Material-Rechte hält (R-45). Nur mit
                    aktiver Materialvermietung (Design 8, ADR-0125). */}
                {isAppIdActive('material', user) && (
                    <SettingSection
                        title={t('settings.sections.providers')}
                        description={t('settings.material.providers.effect')}>
                        <Box sx={{py: 2}}>
                            <EventMaterialProvidersCard eventId={event.id} />
                        </Box>
                    </SettingSection>
                )}
                {/* Team (ADR-0124): Zuweisungen an dieser Veranstaltung; sichtbar mit READ STAFF hier. */}
                {user.checkPrivilege(readStaffGlobal) && (
                    <SettingSection
                        id={'team'}
                        title={t('settings.setup.sections.team')}
                        description={t('team.effect')}
                        wide>
                        <TeamPanel
                            target={{
                                kind: 'event',
                                eventId: event.id,
                                organizerId: event.organizerId,
                            }}
                        />
                    </SettingSection>
                )}
            </Stack>
        </Box>
    )
}

export default EventSetupPage
