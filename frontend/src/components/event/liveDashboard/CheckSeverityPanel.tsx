import {
    Accordion,
    AccordionDetails,
    AccordionSummary,
    Box,
    Button,
    MenuItem,
    Select,
    Stack,
    Typography,
} from '@mui/material'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import {useEffect, useRef, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {getCheckSeverityConfig, updateCheckSeverityConfig} from '@api/sdk.gen.ts'
import {CheckSeverity, CheckSeverityEntryDto, CheckSeverityRowDto} from '@api/types.gen.ts'
import Throbber from '@components/Throbber.tsx'
import type {SettingStatus} from '@components/ui'
import {createKeyedQueue} from '@components/event/settings/keyedQueue.ts'
import {
    applicableCells,
    buildSavePayload,
    isRowApplicable,
    preservedEntries,
    rowSummary,
    severityAt,
} from './checkSeverity.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import CircularProgress from '@mui/material/CircularProgress'
import CheckRounded from '@mui/icons-material/CheckRounded'
import ErrorOutlineRounded from '@mui/icons-material/ErrorOutlineRounded'

const SEVERITIES: CheckSeverity[] = ['OK', 'WARNING', 'CRITICAL']

/** Schreibvorgänge derselben Veranstaltung laufen nacheinander (Spec 4.5). */
const enqueue = createKeyedQueue()

type Props = {
    eventId: string
    /** Ohne Recht: Werte ohne Bedienelemente. */
    editable: boolean
    /** Nach jedem gelungenen Schreiben (die Fläche meldet die Änderung weiter). */
    onSaved?: () => void
}

/**
 * Prüfungsschweregrad je Wettkampf, Abschnitt „Prüfungen“ der Einstellungsseite (ADR-0131; bis
 * A3a der Dialog „Prüfungen verwalten"). Gegliedert nach Prüfung, nicht nach Wettkampf: der
 * Schiedsrichter-Obmann entscheidet über "offene Rechnungen", nicht über "Wettkampf 7".
 * Jede Änderung gilt sofort (Spec 4.5): Der Server ersetzt die ganze Matrix, deshalb schickt jedes
 * Schreiben den jüngsten Stand, und Schreibvorgänge laufen über eine Schlange je Veranstaltung
 * nacheinander. Die Sammelaktion je Zeile ist der Regattatag-Fall in einem Klick. Ein Fehler bleibt
 * an der Prüfung stehen; die Werte bleiben, bis ein Schreiben gelingt.
 */
const CheckSeverityPanel = ({eventId, editable, onSaved}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [entries, setEntries] = useState<CheckSeverityEntryDto[]>([])
    // Gespeicherte Einträge, deren Kombination aus Wettkampf, Prüfungsart und Bedingung die
    // Matrix unten gerade nicht abdeckt - gleich aus welchem Grund die Kombination fehlt. Sie
    // werden nicht angezeigt und nicht bearbeitet, müssen aber beim Speichern unverändert
    // erhalten bleiben - sonst ersetzt replaceForEvent sie durch den Standard und der Wert ist
    // unwiederbringlich weg.
    const [preserved, setPreserved] = useState<CheckSeverityEntryDto[]>([])
    // Erst wenn die Matrix mit echten Werten gefüllt ist, darf sie gezeichnet werden - sonst zeigt
    // jede Zeile für einen Renderdurchlauf lang "gemischt" und jedes Feld den Ersatzwert.
    const [entriesReady, setEntriesReady] = useState(false)
    // Zustand je Prüfung (Zeile der Matrix); der Fehler bleibt bis zum nächsten gelungenen Schreiben.
    const [rowStatus, setRowStatus] = useState<Record<string, SettingStatus>>({})
    // Der jüngste Stand für das Schreiben, das als nächstes an der Reihe ist.
    const latest = useRef({entries, preserved})
    latest.current = {entries, preserved}

    const {data: config, error: configError} = useFetch(
        signal => getCheckSeverityConfig({signal, path: {eventId}}),
        {
            deps: [eventId],
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.single', {
                            entity: t('event.liveDashboard.checkSeverity.title'),
                        }),
                    )
                }
            },
        },
    )

    // Die Matrix wird beim Öffnen vollständig aufgefüllt - auch mit den Standardwerten. Damit ist
    // jedes Feld ein bearbeitbarer Wert; welche davon gespeichert werden, entscheidet der Server.
    // Wettkämpfe, für die eine Zeile nicht anwendbar ist (z.B. "Nicht in der Arena" ohne
    // checkInOutRequired), bekommen dort bewusst gar keinen Eintrag - sie sind nicht einstellbar.
    useEffect(() => {
        if (!config) return
        setEntries(
            applicableCells(config).map(({competition, row}) => ({
                competitionId: competition.competitionId,
                checkType: row.checkType,
                requirementId: row.requirementId,
                severity: severityAt(
                    config,
                    config.entries,
                    competition.competitionId,
                    row.checkType,
                    row.requirementId ?? null,
                ),
            })),
        )
        setPreserved(preservedEntries(config))
        setEntriesReady(true)
    }, [config])

    const rowKey = (row: CheckSeverityRowDto) => `${row.checkType}:${row.requirementId ?? ''}`

    const matches = (entry: CheckSeverityEntryDto, row: CheckSeverityRowDto) =>
        entry.checkType === row.checkType &&
        (entry.requirementId ?? null) === (row.requirementId ?? null)

    const save = (key: string) => {
        setRowStatus(s => ({...s, [key]: 'saving'}))
        void enqueue(eventId, () =>
            runRequest(undefined, () =>
                updateCheckSeverityConfig({
                    path: {eventId},
                    body: {
                        entries: buildSavePayload(latest.current.entries, latest.current.preserved),
                    },
                }),
            ),
        ).then(({error}) => {
            if (error) {
                setRowStatus(s => ({...s, [key]: 'error'}))
                feedback.error(
                    isRequestNetworkError(error)
                        ? t('common.error.network')
                        : t('settings.referee.checks.saveError'),
                )
                return
            }
            // Jedes Schreiben trägt den ganzen Stand: auch frühere Fehler sind damit behoben.
            setRowStatus(s => {
                const next: Record<string, SettingStatus> = {}
                for (const [k, v] of Object.entries(s)) next[k] = v === 'error' ? 'idle' : v
                next[key] = 'saved'
                return next
            })
            onSaved?.()
        })
    }

    const setSeverity = (
        row: CheckSeverityRowDto,
        competitionId: string | null,
        value: CheckSeverity,
    ) => {
        const next = latest.current.entries.map(entry =>
            matches(entry, row) && (competitionId === null || entry.competitionId === competitionId)
                ? {...entry, severity: value}
                : entry,
        )
        latest.current = {...latest.current, entries: next}
        setEntries(next)
        save(rowKey(row))
    }

    const statusMark = (key: string) => {
        const status = rowStatus[key] ?? 'idle'
        return (
            <Box
                aria-live={'polite'}
                sx={{width: 20, height: 20, display: 'grid', placeItems: 'center', flexShrink: 0}}>
                {status === 'saving' && (
                    <CircularProgress size={14} aria-label={t('settings.row.saving')} />
                )}
                {status === 'saved' && (
                    <CheckRounded
                        fontSize={'small'}
                        color={'primary'}
                        titleAccess={t('settings.row.saved')}
                    />
                )}
                {status === 'error' && (
                    <ErrorOutlineRounded
                        fontSize={'small'}
                        color={'error'}
                        titleAccess={t('settings.row.error')}
                    />
                )}
            </Box>
        )
    }

    const rowLabel = (row: CheckSeverityRowDto) =>
        row.checkType === 'REQUIREMENT'
            ? (row.name ?? '')
            : row.checkType === 'REQUIREMENT_TIME_WINDOW'
              ? t('event.liveDashboard.checkSeverity.check.REQUIREMENT_TIME_WINDOW')
              : t(`event.liveDashboard.checkSeverity.check.${row.checkType}`)

    const summaryLabel = (row: CheckSeverityRowDto) => {
        // Nur was tatsächlich einstellbar ist, geht in die Verdichtung ein - bewahrte Einträge
        // nicht (mehr) anwendbarer Kombinationen zählen hier nicht mit.
        const severities = entries.filter(e => matches(e, row)).map(e => e.severity)
        const summary = rowSummary(severities)
        switch (summary.kind) {
            // Keinem Wettkampf anwendbar (z.B. "Nicht in der Arena", wenn das kein Wettkampf
            // verlangt) - dann gibt es nichts zu verdichten und keine Sammelaktion zu beschriften.
            case 'empty':
                return ''
            case 'uniform':
                return t('event.liveDashboard.checkSeverity.uniform', {
                    severity: t(`event.liveDashboard.checkSeverity.severity.${summary.severity}`),
                })
            case 'mixed':
                return t('event.liveDashboard.checkSeverity.mixed')
        }
    }

    return (
        <Box>
            <Box>
                {configError ? (
                    <Typography color="error">
                        {t('common.load.error.single', {
                            entity: t('event.liveDashboard.checkSeverity.title'),
                        })}
                    </Typography>
                ) : !entriesReady || !config ? (
                    <Throbber />
                ) : config.competitions.length === 0 ? (
                    <Typography variant="body2" color="text.secondary">
                        {t('event.liveDashboard.checkSeverity.noCompetitions')}
                    </Typography>
                ) : (
                    config.rows.map(row => (
                        <Accordion
                            key={rowKey(row)}
                            // Zeitfenster gehört sichtbar unter seine Bedingung
                            sx={{ml: row.checkType === 'REQUIREMENT_TIME_WINDOW' ? 3 : 0}}>
                            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                                <Box
                                    sx={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        width: 1,
                                        pr: 1,
                                    }}>
                                    <Typography>{rowLabel(row)}</Typography>
                                    <Stack direction="row" spacing={1} alignItems="center">
                                        <Typography variant="body2" color="text.secondary">
                                            {summaryLabel(row)}
                                        </Typography>
                                        {statusMark(rowKey(row))}
                                    </Stack>
                                </Box>
                            </AccordionSummary>
                            <AccordionDetails>
                                {rowStatus[rowKey(row)] === 'error' && (
                                    <Typography
                                        variant="body2"
                                        color="error"
                                        role="alert"
                                        sx={{mb: 1}}>
                                        {t('settings.referee.checks.saveError')}
                                    </Typography>
                                )}
                                {editable && (
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    alignItems="center"
                                    flexWrap="wrap"
                                    sx={{mb: 1}}>
                                    <Typography variant="body2">
                                        {t('event.liveDashboard.checkSeverity.setAll')}
                                    </Typography>
                                    {SEVERITIES.map(severity => (
                                        <Button
                                            key={severity}
                                            size="small"
                                            onClick={() => setSeverity(row, null, severity)}>
                                            {t(
                                                `event.liveDashboard.checkSeverity.severity.${severity}`,
                                            )}
                                        </Button>
                                    ))}
                                </Stack>
                                )}
                                {config?.competitions.map(competition => {
                                    // Ohne An-/Abmeldung gibt es beim Beachsprint nichts zu bewerten
                                    const notApplicable = !isRowApplicable(row, competition)
                                    const entry = entries.find(
                                        e =>
                                            matches(e, row) &&
                                            e.competitionId === competition.competitionId,
                                    )
                                    return (
                                        <Stack
                                            key={competition.competitionId}
                                            direction="row"
                                            spacing={1}
                                            alignItems="center"
                                            sx={{py: 0.5, opacity: notApplicable ? 0.5 : 1}}>
                                            <Typography sx={{flex: 1}}>
                                                {competition.identifier} | {competition.name}
                                            </Typography>
                                            {notApplicable ? (
                                                <Typography variant="body2" color="text.secondary">
                                                    {t(
                                                        'event.liveDashboard.checkSeverity.noCheckInOut',
                                                    )}
                                                </Typography>
                                            ) : !editable ? (
                                                <Typography variant="body2" sx={{fontWeight: 600}}>
                                                    {t(
                                                        `event.liveDashboard.checkSeverity.severity.${entry?.severity ?? 'CRITICAL'}`,
                                                    )}
                                                </Typography>
                                            ) : (
                                                <Select
                                                    size="small"
                                                    value={entry?.severity ?? 'CRITICAL'}
                                                    onChange={event =>
                                                        setSeverity(
                                                            row,
                                                            competition.competitionId,
                                                            event.target.value as CheckSeverity,
                                                        )
                                                    }>
                                                    {SEVERITIES.map(severity => (
                                                        <MenuItem key={severity} value={severity}>
                                                            {t(
                                                                `event.liveDashboard.checkSeverity.severity.${severity}`,
                                                            )}
                                                        </MenuItem>
                                                    ))}
                                                </Select>
                                            )}
                                        </Stack>
                                    )
                                })}
                            </AccordionDetails>
                        </Accordion>
                    ))
                )}
            </Box>
        </Box>
    )
}

export default CheckSeverityPanel
