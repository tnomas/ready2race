import {useMemo, useState} from 'react'
import {
    Alert,
    Box,
    Button,
    Checkbox,
    FormControlLabel,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {
    getCompetition,
    getCompetitionTimingStations,
    getTimingStations,
    setCompetitionTimingStations,
} from '@api/sdk.gen.ts'
import {TimingStationDto} from '@api/types.gen.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {ErrorState, LoadingState} from '@components/ui'
import {runRequest, isRequestNetworkError} from '@utils/request'
import {isValidMeters, splitStationAssignments, StationMeters} from './stationAssignments.ts'

type Props = {
    eventId: string
    competitionId: string
}

/**
 * Wo die Posten der Veranstaltung auf der Strecke DIESES Wettkampfs stehen.
 *
 * Der Posten selbst gehört der Veranstaltung — er ist eine Person mit einem Tablet und wird in
 * deren Einstellungen gepflegt. Nur der Meter gehört dem Wettkampf, weil derselbe Posten für die
 * Langstrecke bei 3000 m und für den Sprint bei 250 m steht. Anzeige-Posten stehen nicht zur Wahl:
 * Sie erfassen nie eine Zeit und haben auf der Strecke deshalb nichts verloren.
 *
 * Ein Speichern-Knopf für die ganze Liste und nicht je Zeile: Der Endpunkt ist ein PUT über die
 * ganze Liste (was fehlt, wird gelöscht), und die Oberfläche denkt genauso.
 */
const CompetitionTimingStations = ({eventId, competitionId}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()

    const [assignmentOffline, setAssignmentOffline] = useState(false)
    const [meters, setMeters] = useState<StationMeters>({})
    const [submitting, setSubmitting] = useState(false)

    const {
        data: stationsData,
        pending: stationsPending,
        reload: reloadStations,
    } = useFetch(signal => getTimingStations({signal, path: {eventId}}), {
        deps: [eventId],
    })

    const {
        data: assignedData,
        pending: assignedPending,
        reload: reloadAssigned,
    } = useFetch(signal => getCompetitionTimingStations({signal, path: {eventId, competitionId}}), {
        onPanic: () => setAssignmentOffline(true),
        onResponse: ({data}) => {
            setAssignmentOffline(false)
            if (data) {
                setMeters(
                    Object.fromEntries(
                        data.map(station => [
                            station.timingStation,
                            String(station.distanceMeters),
                        ]),
                    ),
                )
            }
        },
        deps: [eventId, competitionId],
    })

    // Die Gesamtdistanz trägt der Wettkampf selbst; sie ist optional und dient hier nur der
    // Warnung „Meter über der Gesamtdistanz".
    const {data: competitionData} = useFetch(
        signal => getCompetition({signal, path: {eventId, competitionId}}),
        {
            onResponse: ({error}) => {
                if (error) feedback.error(t('common.error.unexpected'))
            },
            deps: [eventId, competitionId],
        },
    )
    const totalDistance = competitionData?.properties.distanceMeters ?? null

    /**
     * Die Anzeigereihenfolge: erst die gesetzten Posten nach Distanz (so liefert sie der Server),
     * dann die übrigen nach ihrer Leitstand-Sortierung. Bewusst am GELADENEN Stand festgemacht —
     * eine Zeile, die beim Tippen unter den Fingern wegspringt, wäre unbrauchbar; die neue
     * Reihenfolge kommt mit dem nächsten Laden.
     */
    const orderedStations: TimingStationDto[] = useMemo(() => {
        // Anzeige-Posten bleiben draußen: Sie erfassen nie selbst, jede Zeile hier ist aber ein
        // Punkt, an dem eine Zwischenzeit entsteht. Der Dienst lehnt sie ab - angeboten wird also
        // gar nicht erst, was hinterher zurückkäme.
        const stations = (stationsData ?? []).filter(station => station.type !== 'ANZEIGE')
        const assignedOrder = (assignedData ?? []).map(station => station.timingStation)
        const assigned = assignedOrder
            .map(id => stations.find(station => station.id === id))
            .filter((station): station is TimingStationDto => station !== undefined)
        const rest = stations
            .filter(station => !assignedOrder.includes(station.id))
            .sort((a, b) => a.sorting - b.sorting || a.name.localeCompare(b.name))
        return [...assigned, ...rest]
    }, [stationsData, assignedData])

    const toggle = (stationId: string, checked: boolean) => {
        setMeters(prev => {
            const next = {...prev}
            if (checked) {
                next[stationId] = ''
            } else {
                delete next[stationId]
            }
            return next
        })
    }

    // Nur was als Zeile zu sehen ist, zählt für Warnungen und Speichern. Zuordnungen zu
    // Posten, die es nicht mehr gibt oder die inzwischen Anzeige-Posten sind, stehen als
    // Warnzeile mit „Entfernen" darunter, statt unsichtbar bei jedem Speichern mitzugehen.
    const {visible: checkedEntries, orphaned: orphanedEntries} = splitStationAssignments(
        meters,
        orderedStations.map(station => station.id),
    )
    const validValues = checkedEntries
        .filter(([, value]) => isValidMeters(value))
        .map(([, value]) => Number(value))

    const missingDistance = checkedEntries.some(([, value]) => !isValidMeters(value))
    const overTotalDistance =
        totalDistance !== null && validValues.some(value => value > totalDistance)
    const duplicateDistance = new Set(validValues).size !== validValues.length

    const save = async () => {
        // Nichts angehakt und nichts gespeichert: kein Erfolg melden, wo nichts geschah (Notiz
        // Regatta-Durchlauf 21.11.: getippte Meter kamen nicht an, „Speichern“ meldete trotzdem Erfolg).
        if (checkedEntries.length === 0 && (assignedData?.length ?? 0) === 0) {
            feedback.info(t('event.competition.timing.stations.nothingEntered'))
            return
        }
        const {error} = await runRequest(setSubmitting, () =>
            setCompetitionTimingStations({
                path: {eventId, competitionId},
                body: {
                    stations: checkedEntries.map(([timingStation, value]) => ({
                        timingStation,
                        distanceMeters: Number(value),
                    })),
                },
            }),
        )
        if (isRequestNetworkError(error)) feedback.error(t('common.error.network'))
        else if (error !== undefined) {
            feedback.error(t('common.error.unexpected'))
        } else {
            feedback.success(
                t(
                    checkedEntries.length === 0
                        ? 'event.competition.timing.stations.cleared'
                        : 'event.competition.timing.stations.saved',
                ),
            )
            reloadAssigned()
        }
    }

    if (stationsPending || assignedPending) {
        return <LoadingState />
    }
    if (assignmentOffline || !stationsData || !assignedData)
        return (
            <ErrorState
                message={t('appReview.stationError')}
                onRetry={() => {
                    reloadStations()
                    reloadAssigned()
                }}
            />
        )

    return (
        <Box>
            <Typography variant={'h3'} gutterBottom>
                {t('event.competition.timing.stations.title')}
            </Typography>
            <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 2}}>
                {t('event.competition.timing.stations.hint')}
            </Typography>

            {orderedStations.length === 0 && !orphanedEntries.length && !assignedData.length ? (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('event.competition.timing.stations.noStations')}
                </Typography>
            ) : (
                <Stack spacing={2}>
                    <Stack spacing={1}>
                        {orderedStations.map(station => {
                            const value = meters[station.id]
                            const checked = value !== undefined
                            return (
                                <Stack
                                    key={station.id}
                                    direction={{xs: 'column', sm: 'row'}}
                                    spacing={{xs: 1, sm: 2}}
                                    alignItems={{xs: 'stretch', sm: 'center'}}>
                                    <FormControlLabel
                                        className={'cursor-pointer'}
                                        sx={{minWidth: {xs: 0, sm: 260}, overflowWrap: 'anywhere'}}
                                        control={
                                            <Checkbox
                                                className={'cursor-pointer'}
                                                checked={checked}
                                                disabled={submitting}
                                                onChange={event =>
                                                    toggle(station.id, event.target.checked)
                                                }
                                            />
                                        }
                                        label={`${station.name} (${t(`timing.station.types.${station.type}`)})`}
                                    />
                                    <TextField
                                        size={'small'}
                                        type={'number'}
                                        sx={{width: {xs: '100%', sm: 160}}}
                                        disabled={!checked || submitting}
                                        value={value ?? ''}
                                        onChange={event =>
                                            setMeters(prev => ({
                                                ...prev,
                                                [station.id]: event.target.value,
                                            }))
                                        }
                                        label={t('event.competition.timing.stations.distance')}
                                        slotProps={{
                                            htmlInput: {
                                                min: 0,
                                                step: 1,
                                                max: 2147483647,
                                                'aria-label':
                                                    station.name +
                                                    ' – ' +
                                                    t('event.competition.timing.stations.distance'),
                                            },
                                        }}
                                    />
                                </Stack>
                            )
                        })}
                    </Stack>

                    {orphanedEntries.map(([stationId, value]) => (
                        <Alert
                            key={stationId}
                            severity={'warning'}
                            action={
                                <Button
                                    className={'cursor-pointer'}
                                    color={'inherit'}
                                    size={'small'}
                                    disabled={submitting}
                                    onClick={() => toggle(stationId, false)}>
                                    {t('common.remove')}
                                </Button>
                            }>
                            {t('event.competition.timing.stations.warning.orphaned', {
                                distance: value,
                            })}
                        </Alert>
                    ))}
                    {missingDistance && (
                        <Alert severity={'warning'}>
                            {t('event.competition.timing.stations.warning.missingDistance')}
                        </Alert>
                    )}
                    {/* Keine Sperre: Die Gesamtdistanz ist optional, und ein Posten genau am Ziel
                        ist legitim - gewarnt wird nur, was darüber hinausgeht. */}
                    {overTotalDistance && (
                        <Alert severity={'warning'}>
                            {t('event.competition.timing.stations.warning.overDistance', {
                                distance: totalDistance,
                            })}
                        </Alert>
                    )}
                    {duplicateDistance && (
                        <Alert severity={'warning'}>
                            {t('event.competition.timing.stations.warning.duplicateDistance')}
                        </Alert>
                    )}

                    <Box>
                        <Button
                            className={'cursor-pointer'}
                            variant={'contained'}
                            disabled={submitting || missingDistance || orphanedEntries.length > 0}
                            onClick={() => void save()}>
                            {t('common.save')}
                        </Button>
                    </Box>
                </Stack>
            )}
        </Box>
    )
}

export default CompetitionTimingStations
