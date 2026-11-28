import {useState} from 'react'
import {Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {getLiveDashboard} from '@api/sdk.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import DashboardDeviceSettings from '@components/event/liveDashboard/DashboardDeviceSettings.tsx'
import {
    dashboardCompetitionOptions,
    storedPollInterval,
} from '@components/event/liveDashboard/common.ts'
import {
    DASHBOARD_COMPACT_KEY,
    EXECUTION_NEW_TAB_KEY,
    useDeviceFlag,
} from '@components/event/deviceSettings.ts'
import {useShortLabels} from '@components/event/shortLabels.ts'
import type {EventAppId} from '../../../pages/event/eventApps.ts'
import {SettingAnchor} from '@components/ui'
import {RaceOfficeDeviceSettings} from './RaceOfficeSettings.tsx'
import {useSettingText} from './useSettingText.ts'

/**
 * „Dieses Gerät“ (Spec 4.2): was nur in diesem Browser gilt – die Darstellung des Zeitplans
 * (Regattabüro, wer den Renntag bedient) und das Schiedsrichter-Dashboard (wer es bedient). Alle
 * Werte liegen im Browser (`deviceSettings`); das Dashboard muss dafür nicht offen sein.
 */
const DeviceSettingsSection = ({eventId, apps}: {eventId: string; apps: readonly EventAppId[]}) => {
    const {t} = useTranslation()
    return (
        <Stack spacing={4}>
            <Stack spacing={0.5}>
                <Typography variant={'h2'} sx={{fontSize: '1.25rem', fontWeight: 700}}>
                    {t('settings.sections.device')}
                </Typography>
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('settings.device.hint')}
                </Typography>
            </Stack>
            {apps.includes('raceOffice') && <ScheduleDevice />}
            {apps.includes('referee') && <RefereeDevice eventId={eventId} />}
        </Stack>
    )
}

const ScheduleDevice = () => {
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

/**
 * Die Schalter des Dashboards ohne das Dashboard: Takt, Kurznamen und Kompaktmodus liest es beim
 * Öffnen aus dem Browser; die Wettkämpfe für den Filter kommen aus einem einmaligen Abruf des
 * Dashboards (dasselbe Recht wie der Bereich, READ LIVE_DASHBOARD).
 */
const RefereeDevice = ({eventId}: {eventId: string}) => {
    const dashboard = useSettingText()('device.refereeDashboard')
    const [shortLabels, toggleShortLabels] = useShortLabels(true)
    const [pollIntervalMs, setPollIntervalMs] = useState(storedPollInterval)
    const [compact, setCompact] = useDeviceFlag(DASHBOARD_COMPACT_KEY)
    const {data} = useFetch(signal => getLiveDashboard({signal, path: {eventId}}), {
        deps: [eventId],
    })
    const options = dashboardCompetitionOptions(data?.matches ?? [], shortLabels ? 'short' : 'full')
    return (
        <SettingAnchor settingId={dashboard.settingId}>
            <Stack spacing={1.5}>
                <Stack spacing={0.25}>
                    <Typography variant={'h3'} sx={{fontSize: '1.05rem', fontWeight: 700}}>
                        {dashboard.label}
                    </Typography>
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {dashboard.effect}
                    </Typography>
                </Stack>
                <DashboardDeviceSettings
                    eventId={eventId}
                    competitionOptions={options}
                    shortLabels={shortLabels}
                    toggleShortLabels={toggleShortLabels}
                    pollIntervalMs={pollIntervalMs}
                    onPollIntervalChange={setPollIntervalMs}
                    compact={compact}
                    setCompact={setCompact}
                />
            </Stack>
        </SettingAnchor>
    )
}

export default DeviceSettingsSection
