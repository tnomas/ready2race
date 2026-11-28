import {ReactNode} from 'react'
import {Box, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {readMaterialGlobal} from '@authorization/privileges.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {eventSettingsRoute} from '@routes'
import {SettingAnchor, SettingSection} from '@components/ui'
import CheckSeverityPanel from '@components/event/liveDashboard/CheckSeverityPanel.tsx'
import MaterialSettingsPanel from '@components/material/MaterialSettingsPanel.tsx'
import {useMaterialOverview} from '@components/material/useMaterialOverview.ts'
import {useMaterialWrite} from '@components/material/useMaterialWrite.ts'
import {effectiveProviderId} from '../../../pages/material/materialDashboardLogic.ts'
import {deviceSettingsApps, SettingsSectionId} from '../../../pages/event/eventApps.ts'
import EventAppsSection from './EventAppsSection.tsx'
import {EventSettingsProvider, EventSwitchSetting, SettingsEditable} from './EventSettingFields.tsx'
import {RaceOfficeSection} from './RaceOfficeSettings.tsx'
import {
    BasicsSection,
    ProvidersSection,
    PublicationSection,
    TeamSection,
} from './EventSetupSections.tsx'
import DeviceSettingsSection from './DeviceSettingsSection.tsx'
import {useSettingText} from './useSettingText.ts'

export type SectionView = {id: SettingsSectionId; editable: boolean; readOnlyNote: string}

/**
 * Der Inhalt eines Abschnitts der Einstellungsseite (Spec 4.2). Welche Abschnitte jemand sieht und
 * ob er sie ändern darf, entscheidet das App-Verzeichnis; hier steht nur, was in einem Abschnitt
 * liegt. Abschnitte, die Felder der Veranstaltung schreiben, laden sie frisch
 * (`EventSettingsProvider`) und schreiben über `writeEventSettings`.
 */
const SettingsSectionContent = ({eventId, section}: {eventId: string; section: SectionView}) => {
    const user = useUser()
    const ro = {readOnly: !section.editable, readOnlyNote: section.readOnlyNote}
    const withEvent = (body: ReactNode) => (
        <EventSettingsProvider eventId={eventId}>
            <SettingsEditable editable={section.editable}>{body}</SettingsEditable>
        </EventSettingsProvider>
    )
    switch (section.id) {
        case 'basics':
            return withEvent(<BasicsSection {...ro} />)
        case 'publication':
            return withEvent(<PublicationSection {...ro} />)
        case 'apps':
            return withEvent(<EventAppsSection {...ro} />)
        case 'providers':
            return <ProvidersSection editable={section.editable} />
        case 'team':
            return <TeamSection editable={section.editable} />
        case 'planning':
        case 'registrations':
        case 'raceDay':
        case 'results':
        case 'cash':
            return withEvent(
                <RaceOfficeSection
                    section={section.id}
                    editable={section.editable}
                    readOnlyNote={section.readOnlyNote}
                />,
            )
        case 'checks':
            return <ChecksSection eventId={eventId} {...ro} />
        case 'displays':
            return withEvent(<DisplaysSection {...ro} />)
        case 'offers':
            return <OffersSection eventId={eventId} readOnlyNote={section.readOnlyNote} />
        case 'device':
            return <DeviceSettingsSection eventId={eventId} apps={deviceSettingsApps(user)} />
    }
}

type ReadOnly = {readOnly: boolean; readOnlyNote: string}

const ChecksSection = ({eventId, readOnly, readOnlyNote}: {eventId: string} & ReadOnly) => {
    const {t} = useTranslation()
    return (
        <SettingSection
            title={t('settings.sections.checks')}
            description={t('settings.referee.checks.effect')}
            readOnly={readOnly}
            readOnlyNote={readOnlyNote}>
            <SettingAnchor settingId={'checks.severity'}>
                <CheckSeverityPanel eventId={eventId} editable={!readOnly} />
            </SettingAnchor>
        </SettingSection>
    )
}

const DisplaysSection = ({readOnly, readOnlyNote}: ReadOnly) => {
    const {t} = useTranslation()
    const text = useSettingText()
    return (
        <SettingSection
            title={t('settings.sections.displays')}
            readOnly={readOnly}
            readOnlyNote={readOnlyNote}>
            <EventSwitchSetting
                field={'showBreaksOnPublicBoards'}
                {...text('displays.showBreaks')}
                affects={[t('settings.affects.athleteBoard'), t('settings.affects.boards')]}
            />
        </SettingSection>
    )
}

const OffersSection = ({eventId, readOnlyNote}: {eventId: string; readOnlyNote: string}) => {
    const {t} = useTranslation()
    const user = useUser()
    const {provider: searchProvider} = eventSettingsRoute.useSearch()
    const providerId = effectiveProviderId({
        ownProviderId: user.loggedIn ? user.materialProviderId : undefined,
        mayReadGlobal: user.checkPrivilege(readMaterialGlobal),
        searchProvider,
    })
    const canWrite = useMaterialWrite(providerId)
    const {overview, reload} = useMaterialOverview({eventId, providerId})
    return (
        <SettingSection
            title={t('settings.sections.offers')}
            description={t('settings.material.offers.effect')}
            readOnly={providerId !== undefined && !canWrite}
            readOnlyNote={readOnlyNote}>
            {providerId === undefined ? (
                <Typography variant={'body2'} color={'text.secondary'} sx={{py: 2}}>
                    {t('settings.material.offers.noProvider')}
                </Typography>
            ) : overview ? (
                <Box sx={{py: 2}}>
                    <SettingAnchor settingId={'offers.offers'}>
                        <MaterialSettingsPanel
                            eventId={eventId}
                            providerId={providerId}
                            requestsClosed={overview.requestsClosed}
                            canWrite={canWrite}
                            reload={reload}
                        />
                    </SettingAnchor>
                </Box>
            ) : null}
        </SettingSection>
    )
}

export default SettingsSectionContent
