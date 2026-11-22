import {
    Checkbox,
    Stack,
    FormControlLabel,
    ListItemText,
    MenuItem,
    Switch,
    TextField,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {SettingSection} from '@components/ui'
import {
    dashboardCompetitionFilterKey,
    DASHBOARD_SHOW_CHECKS_KEY,
    DASHBOARD_FOLLOW_CURRENT_KEY,
    DASHBOARD_FONT_SCALE_KEY,
    DASHBOARD_HIDE_FINISHED_KEY,
    DASHBOARD_NOTE_PREVIEW_KEY,
    DASHBOARD_ONLY_TODAY_KEY,
    DASHBOARD_SHOW_CREW_KEY,
    DASHBOARD_SHOW_MATERIAL_KEY,
    useDeviceChoice,
    useDeviceFlag,
    useDeviceList,
} from '@components/event/deviceSettings.ts'
import {
    DASHBOARD_FONT_SCALES,
    DashboardCompetitionOption,
    KEEP_FINISHED_CONTEXT,
    POLL_INTERVAL_OPTIONS_MS,
    POLL_INTERVAL_STORAGE_KEY,
} from './common.ts'
import {useAppActive} from '../../../pages/event/useAppActive.ts'

type Props = {
    /** Für den je Veranstaltung eigenen Speicher-Schlüssel des Wettkampf-Filters. */
    eventId: string
    /** Die wählbaren Wettkämpfe, abgeleitet aus den im Dashboard vorhandenen Läufen. */
    competitionOptions: DashboardCompetitionOption[]
    shortLabels: boolean
    toggleShortLabels: () => void
    pollIntervalMs: number
    onPollIntervalChange: (intervalMs: number) => void
    compact: boolean
    setCompact: (value: boolean) => void
}

/**
 * „Dieses Gerät" der App Schiedsrichter (ADR-0116): die Schalter des Dashboards, bis A3a ein
 * Popover am Zahnrad des Boards. Die Seite rendert sie per Portal in die Seitenfläche, weil
 * Wettkampfliste, Takt und Kurznamen an ihr hängen; alles bleibt geräte-lokal (deviceSettings).
 * Gruppen: Fokus, Anzeige, Lesbarkeit (Kompakt neben Schriftgröße, beide verrechnen sich),
 * Aktualisierung.
 */
const DashboardDeviceSettings = ({
    eventId,
    competitionOptions,
    shortLabels,
    toggleShortLabels,
    pollIntervalMs,
    onPollIntervalChange,
    compact,
    setCompact,
}: Props) => {
    const {t} = useTranslation()
    const materialActive = useAppActive('material')

    // --- Fokus: dieselben Schlüssel, die LiveDashboardPage auf die Daten anwendet -------------
    const [competitionFilter, setCompetitionFilter] = useDeviceList(
        dashboardCompetitionFilterKey(eventId),
    )
    // Standard „nur heute": Bis zum 12.08.2026 zeigte die Läufe-Spalte immer alle Tage — an
    // einer Mehrtagesregatta scrollte man damit ständig durch fremde Tage, und der
    // Zeitstrahl-Indikator darüber zeigt ohnehin nur einen. Wer alles sehen will, schaltet um.
    const [onlyToday, setOnlyToday] = useDeviceFlag(DASHBOARD_ONLY_TODAY_KEY, true)
    const [hideFinished, setHideFinished] = useDeviceFlag(DASHBOARD_HIDE_FINISHED_KEY, false)
    const [followCurrent, setFollowCurrent] = useDeviceFlag(DASHBOARD_FOLLOW_CURRENT_KEY, false)

    // --- Anzeige: der Detailgrad der Bootszeilen, alles standardmäßig an -----------------------
    const [notePreview, setNotePreview] = useDeviceFlag(DASHBOARD_NOTE_PREVIEW_KEY, true)
    const [showCrew, setShowCrew] = useDeviceFlag(DASHBOARD_SHOW_CREW_KEY, true)
    const [showChecks, setShowChecks] = useDeviceFlag(DASHBOARD_SHOW_CHECKS_KEY, true)
    // Voreinstellung aus: die Materialzeile soll nur an Regatten mit Vermietung auffallen, dort
    // per Klick dazuschaltbar. Ohne Vermietung liefert materialLabel ohnehin überall null.
    const [showMaterial, setShowMaterial] = useDeviceFlag(DASHBOARD_SHOW_MATERIAL_KEY, false)

    // --- Lesbarkeit: die Schriftstufe -----------------------------------------------------------
    const [fontScale, setFontScale] = useDeviceChoice(
        DASHBOARD_FONT_SCALE_KEY,
        'normal',
        DASHBOARD_FONT_SCALES,
    )

    const optionLabelById = new Map(
        competitionOptions.map(option => [option.competitionId, option.label]),
    )

    const handleIntervalChange = (intervalMs: number) => {
        // Die Wahl gilt je Gerät und überlebt den Reload — dieselbe Ablage, aus der
        // `storedPollInterval` den Startwert liest.
        localStorage.setItem(POLL_INTERVAL_STORAGE_KEY, String(intervalMs))
        onPollIntervalChange(intervalMs)
    }

    return (
        <Stack spacing={4}>
            <SettingSection title={t('event.liveDashboard.settings.focus')}>
                {/* Mehrfachauswahl; leer heißt „alle". Die Optionen kommen aus den gerade
                    vorhandenen Läufen — eine gespeicherte Wahl, deren Wettkampf hier fehlt,
                    bleibt gespeichert und filtert einfach nichts Zusätzliches weg. */}
                <TextField
                    select
                    size={'small'}
                    label={t('event.liveDashboard.settings.competitionFilter.label')}
                    value={competitionFilter}
                    onChange={e =>
                        // Bei multiple liefert MUI das Array direkt — der generierte
                        // Event-Typ weiß davon nichts, daher die Zusicherung.
                        setCompetitionFilter(e.target.value as unknown as string[])
                    }
                    slotProps={{
                        select: {
                            multiple: true,
                            displayEmpty: true,
                            renderValue: selected => {
                                const ids = selected as string[]
                                return ids.length === 0
                                    ? t('event.liveDashboard.settings.competitionFilter.all')
                                    : ids
                                          .map(id => optionLabelById.get(id) ?? '…')
                                          .join(', ')
                            },
                        },
                        inputLabel: {shrink: true},
                    }}>
                    {competitionOptions.map(option => (
                        <MenuItem key={option.competitionId} value={option.competitionId}>
                            <Checkbox
                                size="small"
                                checked={competitionFilter.includes(option.competitionId)}
                            />
                            <ListItemText primary={option.label} />
                        </MenuItem>
                    ))}
                    {competitionOptions.length === 0 && (
                        <MenuItem disabled>
                            {t('event.liveDashboard.settings.competitionFilter.empty')}
                        </MenuItem>
                    )}
                </TextField>
                <FormControlLabel
                    control={
                        <Switch
                            checked={onlyToday}
                            onChange={(_, checked) => setOnlyToday(checked)}
                        />
                    }
                    label={t('event.liveDashboard.settings.onlyToday')}
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={hideFinished}
                            onChange={(_, checked) => setHideFinished(checked)}
                        />
                    }
                    label={t('event.liveDashboard.settings.hideFinished', {
                        count: KEEP_FINISHED_CONTEXT,
                    })}
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={followCurrent}
                            onChange={(_, checked) => setFollowCurrent(checked)}
                        />
                    }
                    label={t('event.liveDashboard.settings.followCurrent')}
                />
            </SettingSection>
            <SettingSection title={t('event.liveDashboard.settings.display')}>
                <FormControlLabel
                    control={<Switch checked={shortLabels} onChange={toggleShortLabels} />}
                    label={t('event.settings.shortLabels')}
                />
                <FormControlLabel
                    control={
                        <Switch
                            checked={notePreview}
                            onChange={(_, checked) => setNotePreview(checked)}
                        />
                    }
                    label={t('event.liveDashboard.settings.notePreview')}
                />
                {/* Radikaler als der Kompaktmodus: aus heißt, die Crew-Zeilen fehlen ganz. */}
                <FormControlLabel
                    control={
                        <Switch
                            checked={showCrew}
                            onChange={(_, checked) => setShowCrew(checked)}
                        />
                    }
                    label={t('event.liveDashboard.settings.showCrew')}
                />
                {/* Aus räumt die Icon-Spalte komplett aus den Bootszeilen — Platz fürs Telefon. */}
                <FormControlLabel
                    control={
                        <Switch
                            checked={showChecks}
                            onChange={(_, checked) => setShowChecks(checked)}
                        />
                    }
                    label={t('event.liveDashboard.settings.showChecks')}
                />
                {/* Aus zeigt nur echte Abweichungen von der Startnummer — der Regelfall
                    ("eigenes Boot") bleibt dann unsichtbar, weil er nichts Neues sagt. */}
                {materialActive && (
                    <FormControlLabel
                        control={
                            <Switch
                                checked={showMaterial}
                                onChange={(_, checked) => setShowMaterial(checked)}
                            />
                        }
                        label={t('event.liveDashboard.settings.showMaterial')}
                    />
                )}
            </SettingSection>
            <SettingSection title={t('event.liveDashboard.settings.readability')}>
                <FormControlLabel
                    control={
                        <Switch checked={compact} onChange={(_, checked) => setCompact(checked)} />
                    }
                    label={t('event.settings.compact')}
                />
                {/* Neben dem Kompaktmodus, nicht statt seiner: Kompakt verdichtet, die Stufe
                    skaliert — „kompakt + groß" ist am Steg die übliche Kombination. */}
                <TextField
                    select
                    size={'small'}
                    label={t('event.liveDashboard.settings.fontSize.label')}
                    value={fontScale}
                    onChange={e =>
                        setFontScale(e.target.value as (typeof DASHBOARD_FONT_SCALES)[number])
                    }
                    sx={{mt: 1}}>
                    {DASHBOARD_FONT_SCALES.map(scale => (
                        <MenuItem key={scale} value={scale}>
                            {t(`event.liveDashboard.settings.fontSize.${scale}`)}
                        </MenuItem>
                    ))}
                </TextField>
            </SettingSection>
            <SettingSection title={t('event.liveDashboard.settings.refresh')}>
                <TextField
                    select
                    size={'small'}
                    label={t('event.liveDashboard.refresh.label')}
                    value={pollIntervalMs}
                    onChange={e => handleIntervalChange(Number(e.target.value))}
                    sx={{mt: 1}}>
                    {POLL_INTERVAL_OPTIONS_MS.map(option => (
                        <MenuItem key={option} value={option}>
                            {t('event.liveDashboard.refresh.everySeconds', {
                                seconds: option / 1000,
                            })}
                        </MenuItem>
                    ))}
                </TextField>
            </SettingSection>
        </Stack>
    )
}

export default DashboardDeviceSettings
