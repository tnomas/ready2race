import {Box, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useLocation} from '@tanstack/react-router'
import {readMaterialGlobal} from '@authorization/privileges.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {SettingSection, TextLink} from '@components/ui'
import {useAppSettings} from '@components/appbar/appSettingsContext.ts'
import CheckSeverityPanel from '@components/event/liveDashboard/CheckSeverityPanel.tsx'
import EventTimingConfig from '@components/event/timing/EventTimingConfig.tsx'
import EventMaterialProvidersCard from '@components/event/material/EventMaterialProvidersCard.tsx'
import MaterialSettingsPanel from '@components/material/MaterialSettingsPanel.tsx'
import {useMaterialOverview} from '@components/material/useMaterialOverview.ts'
import {useMaterialWrite} from '@components/material/useMaterialWrite.ts'
import {EXECUTION_NEW_TAB_KEY, useDeviceFlag} from '@components/event/deviceSettings.ts'
import {useShortLabels} from '@components/event/shortLabels.ts'
import {effectiveProviderId} from '../../../pages/material/materialDashboardLogic.ts'
import type {EventAppId, SettingsSectionId} from '../../../pages/event/eventApps.ts'
import {EventSettingsProvider, EventSwitchSetting, SettingsEditable} from './EventSettingFields.tsx'
import {RaceOfficeDeviceSettings, RaceOfficeSection} from './RaceOfficeSettings.tsx'

type SectionView = {id: SettingsSectionId; editable: boolean; anchor: string}

type Props = {
    eventId: string
    appId: EventAppId
    sections?: SectionView[]
    /** „Dieses Gerät" statt „Für die Veranstaltung". */
    device?: boolean
}

/**
 * Der Inhalt der Seitenfläche je App (ADR-0116). Welche Abschnitte jemand sieht und ob er sie
 * ändern darf, entscheidet das App-Verzeichnis; hier steht nur, was in einem Abschnitt liegt.
 */
const AppSettingsContent = ({eventId, appId, sections = [], device = false}: Props) => {
    if (device) return appId === 'raceOffice' ? <RaceOfficeDevice /> : null
    const usesEvent = appId === 'raceOffice' || appId === 'boards'
    const body = sections.map(s => (
        <Box key={s.id} id={s.anchor} sx={{scrollMarginTop: 72}}>
            <SettingsEditable editable={s.editable}>
                <SectionBody appId={appId} section={s} eventId={eventId} />
            </SettingsEditable>
        </Box>
    ))
    return usesEvent ? (
        <EventSettingsProvider eventId={eventId}>{body}</EventSettingsProvider>
    ) : (
        body
    )
}

const SectionBody = ({
    appId,
    section,
    eventId,
}: {
    appId: EventAppId
    section: SectionView
    eventId: string
}) => {
    switch (section.id) {
        case 'planning':
        case 'registrations':
        case 'raceDay':
        case 'results':
        case 'cash':
            return <RaceOfficeSection section={section.id} editable={section.editable} />
        case 'checks':
            return <ChecksSection eventId={eventId} editable={section.editable} />
        case 'displays':
            return <DisplaysSection readOnly={!section.editable} />
        case 'timing':
            return <TimingSection eventId={eventId} />
        case 'offers':
            return <OffersSection eventId={eventId} />
        case 'providers':
            return <ProvidersSection eventId={eventId} />
    }
    void appId
    return null
}

const RaceOfficeDevice = () => {
    const [shortLabels, toggleShortLabels] = useShortLabels(true)
    const [openExecutionInNewTab, setOpenExecutionInNewTab] = useDeviceFlag(EXECUTION_NEW_TAB_KEY)
    return (
        <RaceOfficeDeviceSettings
            shortLabels={shortLabels}
            toggleShortLabels={toggleShortLabels}
            openExecutionInNewTab={openExecutionInNewTab}
            setOpenExecutionInNewTab={setOpenExecutionInNewTab}
        />
    )
}

const ChecksSection = ({eventId, editable}: {eventId: string; editable: boolean}) => {
    const {t} = useTranslation()
    const {notifyChanged} = useAppSettings()
    return (
        <SettingSection
            title={t('settings.sections.checks')}
            description={t('settings.referee.checks.effect')}
            readOnly={!editable}>
            <CheckSeverityPanel eventId={eventId} editable={editable} onSaved={notifyChanged} />
        </SettingSection>
    )
}

const DisplaysSection = ({readOnly}: {readOnly: boolean}) => {
    const {t} = useTranslation()
    return (
        <SettingSection title={t('settings.sections.displays')} readOnly={readOnly}>
            <EventSwitchSetting
                field={'showBreaksOnPublicBoards'}
                label={t('settings.boards.showBreaks.label')}
                effect={t('settings.boards.showBreaks.effect')}
                affects={[t('settings.affects.athleteBoard'), t('settings.affects.boards')]}
            />
        </SettingSection>
    )
}

/** Bis A3b unverändert die bisherige Zeitnahme-Konfiguration (Design 7.5). */
const TimingSection = ({eventId}: {eventId: string}) => {
    const {t} = useTranslation()
    const {close} = useAppSettings()
    return (
        <Box>
            <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 2}}>
                {t('settings.timing.stationsHint')}{' '}
                <TextLink
                    to={'/event/$eventId'}
                    params={{eventId}}
                    search={{tab: 'stations'}}
                    onClick={close}>
                    {t('settings.timing.stationsLink')}
                </TextLink>
            </Typography>
            <EventTimingConfig />
        </Box>
    )
}

const OffersSection = ({eventId}: {eventId: string}) => {
    const {t} = useTranslation()
    const user = useUser()
    const location = useLocation()
    const {notifyChanged} = useAppSettings()
    const searchProvider = (location.search as {provider?: unknown}).provider
    const providerId = effectiveProviderId({
        ownProviderId: user.loggedIn ? user.materialProviderId : undefined,
        mayReadGlobal: user.checkPrivilege(readMaterialGlobal),
        searchProvider: typeof searchProvider === 'string' ? searchProvider : undefined,
    })
    const canWrite = useMaterialWrite(providerId)
    const {overview, reload} = useMaterialOverview({eventId, providerId})
    return (
        <SettingSection
            title={t('settings.sections.offers')}
            description={t('settings.material.offers.effect')}
            readOnly={providerId !== undefined && !canWrite}
            readOnlyNote={t('settings.section.readOnlyProvider')}>
            {providerId === undefined ? (
                <Typography variant={'body2'} color={'text.secondary'} sx={{py: 2}}>
                    {t('settings.material.offers.noProvider')}
                </Typography>
            ) : overview ? (
                <Box sx={{py: 2}}>
                    <MaterialSettingsPanel
                        eventId={eventId}
                        providerId={providerId}
                        requestsClosed={overview.requestsClosed}
                        canWrite={canWrite}
                        reload={() => {
                            reload()
                            notifyChanged()
                        }}
                    />
                </Box>
            ) : null}
        </SettingSection>
    )
}

const ProvidersSection = ({eventId}: {eventId: string}) => {
    const {t} = useTranslation()
    return (
        <SettingSection
            title={t('settings.sections.providers')}
            description={t('settings.material.providers.effect')}>
            <Box sx={{py: 2}}>
                <EventMaterialProvidersCard eventId={eventId} />
            </Box>
        </SettingSection>
    )
}

export default AppSettingsContent
