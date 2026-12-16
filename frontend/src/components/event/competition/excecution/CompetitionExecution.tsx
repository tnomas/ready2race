import {
    createNextCompetitionRound,
    downloadRoundStartList,
    downloadStartList,
    getEventTimingConfig,
    pullMatchResultsFromRaceClocker,
    resumeRaceClockerAutoPull,
    getCompetitionExecutionProgress,
    getEventSchedule,
    updateMatchData,
    updateMatchResults,
    uploadRaceClockerResultFile,
    uploadResultFile,
} from '@api/sdk.gen.ts'
import {
    Alert,
    AlertTitle,
    Box,
    Checkbox,
    Chip,
    FormControlLabel,
    InputAdornment,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {Trans, useTranslation} from 'react-i18next'
import {BaseSyntheticEvent, useEffect, useMemo, useRef, useState} from 'react'
import {format} from 'date-fns'
import LoadingButton from '@components/form/LoadingButton.tsx'
import {Controller, FormContainer, useFieldArray, useForm} from 'react-hook-form-mui'
import {EmptyState, ErrorState, LoadingState} from '@components/ui'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {runDownload} from '@utils/download.ts'
import FormInputNumber from '@components/form/input/FormInputNumber.tsx'
import {groupBy, shuffle, teamDetailLine} from '@utils/helpers.ts'
import {
    formatFailedReason,
    MatchResultStatus,
    matchResultStatus,
    matchResultStatuses,
} from '@utils/matchResultStatus.ts'
import {
    CompetitionExecutionCanNotCreateRoundReason,
    CompetitionExecutionProgressDto,
    CompetitionMatchDto,
    CompetitionMatchTeamDto,
    StartListFileType,
} from '@api/types.gen.ts'
import CompetitionExecutionMatchDialog from '@components/event/competition/excecution/CompetitionExecutionMatchDialog.tsx'
import {takeIfNotEmpty} from '@utils/ApiUtils.ts'
import FormInputDateTime from '@components/form/input/FormInputDateTime.tsx'
import TimerOutlinedIcon from '@mui/icons-material/TimerOutlined'
import MoreTimeOutlinedIcon from '@mui/icons-material/MoreTimeOutlined'
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined'
import SyncProblemIcon from '@mui/icons-material/SyncProblem'
import InlineLink from '@components/InlineLink.tsx'
import CompetitionExecutionRound from '@components/event/competition/excecution/CompetitionExecutionRound.tsx'
import {executionMatchDomId} from '@components/event/competition/excecution/executionMatchDomId.ts'
import RoundProgressionSetting from '@components/event/competition/excecution/RoundProgressionSetting.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {
    updateCompetitionGlobal,
    readRegistrationGlobal,
    updateRegistrationGlobal,
    updateExecutionGlobal,
    updateResultGlobal,
} from '@authorization/privileges.ts'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import BaseDialog from '@components/BaseDialog.tsx'
import MatchResultUploadDialog from '@components/event/competition/excecution/MatchResultUploadDialog.tsx'
import FormInputTimecode from '@components/form/input/FormInputTimecode.tsx'
import {
    EditMatchForm,
    emptyEditMatchForm,
    mapMatchDtoToEditMatchForm,
} from '@components/event/competition/excecution/editMatchForm.ts'
import {
    ExecutionApiError,
    matchErrorText,
    raceClockerErrorText,
} from '@components/event/competition/excecution/executionError.ts'
import {raceableMatches} from '@components/event/competition/excecution/byeMatches.ts'
import {
    AutoRefreshConfig,
    refreshIntervalMs,
    syncStatus,
} from '@components/event/competition/excecution/autoRefresh.ts'
import {stretchedPollMs} from '@utils/eventChange/eventChangePush.ts'
import {useEventChangeSocket} from '@utils/eventChange/useEventChangeSocket.ts'
import {
    CompetitionScopeProps,
    useCompetitionScope,
} from '@components/event/competition/excecution/competitionScope.ts'
import {centeredScrollTop, scrollContainerOf} from '@components/event/liveDashboard/common.ts'
import WorkplaceWindowIcon from '@components/workplace/WorkplaceWindowIcon.tsx'
import {workplaceLinkProps} from '@components/workplace/workplaceWindow.ts'

type EnterResultsTeam = {
    registrationId: string
    place: string
    timeString: string
    failed: boolean
    /** Kürzel und Notiz stehen im Formular getrennt, in der Datenbank zusammen in einem Feld. */
    failedStatus: MatchResultStatus | ''
    failedReason: string
    penaltySeconds: string
    penaltyNote: string
}
type EnterResultsForm = {
    selectedMatchDto: CompetitionMatchDto | null
    teamResults: EnterResultsTeam[]
}

const statusLabelKeys = {
    DNS: 'event.competition.execution.results.status.DNS',
    DNF: 'event.competition.execution.results.status.DNF',
    DSQ: 'event.competition.execution.results.status.DSQ',
} as const satisfies Record<MatchResultStatus, string>

type Props = CompetitionScopeProps & {
    /**
     * Der automatische Abgleich, wie ihn die Veranstaltung vorgibt. Als Prop und nicht als eigener
     * Abruf: Die Seite über dieser hier hat die Veranstaltung ohnehin schon geladen, und eine
     * Einstellung, die sich am Renntag nicht ändert, verdient keinen zweiten Request.
     */
    autoRefresh: AutoRefreshConfig
    /**
     * Lauf, zu dessen Karte die Seite nach dem Laden springen soll — gesetzt nur im
     * eingebetteten Einsatz (Veranstaltungs-Modus des Zeitplan-Tabs), wenn dort eine Zeile mit
     * materialisiertem Lauf angeklickt wurde. Auf der Wettkampf-Seite bleibt das Prop leer und
     * alles beim Alten.
     */
    focusMatchId?: string | null
    /**
     * Meldet, dass eine schreibende Aktion die Daten verändert hat (Lauf aktiviert/beendet,
     * Ergebnis eingetragen, Runde erzeugt/gelöscht, …). Der Veranstaltungs-Modus lädt darüber
     * den Zeitplan links sofort nach, statt auf dessen 30-Sekunden-Takt zu warten. Auf der
     * Wettkampf-Seite bleibt das Prop leer — keine Verhaltensänderung.
     */
    onDataChanged?: () => void
    /** Ergebnis-Freigabe der Veranstaltung (ADR-0122); fehlt bei einem älteren Server. */
    resultsRequireRelease?: boolean
}

const CompetitionExecution = ({
    autoRefresh,
    focusMatchId,
    onDataChanged,
    resultsRequireRelease,
    ...scope
}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const theme = useTheme()

    const smallScreenLayout = useMediaQuery(`(max-width:${theme.breakpoints.values.md}px)`)

    const {eventId, competitionId} = useCompetitionScope(scope)

    // Ohne Renntag-Recht (Meldestelle, nur Ersatzleute) zeigt die Durchführung Runden, Läufe und
    // Ummeldungen, aber keine Renntag-Aktionen (R-21).
    const user = useUser()
    const canExecute = user.checkPrivilege(updateExecutionGlobal)

    const [submitting, setSubmitting] = useState(false)

    const [reloadData, setReloadData] = useState(false)

    // Ein Trichter für alle schreibenden Aktionen: Jede von ihnen stößt ihren Neu-Abruf über
    // das Umschalten von [reloadData] an — die eigenen Handler hier ebenso wie die der
    // Runden-Kinder, deren reloadRoundDto genau dieses Umschalten ist. Deshalb meldet dieser
    // eine Effekt die Änderung nach draußen (siehe [onDataChanged]), statt an jeder
    // Aktionsstelle einzeln aufzurufen. Der erste Durchlauf beim Mount ist keine Änderung.
    // Einzige schreibende Stelle ohne diesen Trichter ist das Speichern der Folgerunden-
    // Einstellung (RoundProgressionSetting) — sie ändert am Zeitplan nichts.
    const onDataChangedRef = useRef(onDataChanged)
    onDataChangedRef.current = onDataChanged
    const reloadDataMountRef = useRef(true)
    useEffect(() => {
        if (reloadDataMountRef.current) {
            reloadDataMountRef.current = false
            return
        }
        onDataChangedRef.current?.()
    }, [reloadData])

    // Die drei Dialoge stehen hier oben, weil der automatische Abgleich sie kennen muss: Solange
    // einer offen ist, ruht der Takt (siehe `paused` weiter unten). Ihre Öffnen/Schließen-Helfer
    // bleiben unten bei den Formularen, zu denen sie gehören.
    const [resultImportMatch, setResultImportMatch] = useState<string | null>(null)
    const [resultsDialogOpen, setResultsDialogOpen] = useState(false)
    const [editMatchDialogOpen, setEditMatchDialogOpen] = useState(false)

    // Materialvermietung (Task 6.4): ohne die Einstellung zeigt die Startliste nur echte
    // Abweichungen von der Startnummer, mit ihr auch die Regelfälle ("eigenes Boot" bzw. das
    // Label der bestätigten Anfrage) - gilt für PDF und CSV jedes einzelnen Laufs.
    const [showStartListMaterial, setShowStartListMaterial] = useState(false)

    // Läufe, deren Startzeit über den Zeitplan (Tab Zeitplan) gepflegt wird — für sie bleibt das
    // Startzeit-Feld hier read-only, damit die Kette (Task 10) nicht durch eine hier eingegebene
    // abweichende Zeit ausgehebelt wird. Events ohne Zeitstrahl liefern eine leere Slot-Liste,
    // dann bleibt das Feld wie bisher editierbar.
    // Beim Öffnen erneut prüfen. Eine fehlende Antwort ist keine Freigabe zur manuellen Eingabe.
    const {data: eventSchedule, error: scheduleError, reload: retrySchedule} = useFetch(
        signal => getEventSchedule({signal, path: {eventId}}),
        {preCondition: () => editMatchDialogOpen, deps: [eventId, competitionId, editMatchDialogOpen]},
    )
    const managedStarts = useMemo(
        () => new Map((eventSchedule?.slots ?? []).flatMap(slot =>
            slot.matchId ? [[slot.matchId, slot.startTime] as const] : [],
        )),
        [eventSchedule],
    )

    // Die Zeitnahme gehört zur Veranstaltung: EIN System und EIN Startlisten-Format für alle ihre
    // Wettkämpfe. Womit die einzelne Partie gestoppt wird, steht im Zeitnahmeprofil-Baum und wird
    // hier nicht gebraucht.
    const {data: timingConfig} = useFetch(
        signal => getEventTimingConfig({signal, path: {eventId}}),
        {deps: [eventId]},
    )

    // Nur noch das Startlisten-Format: Ohne es antwortet der Export mit
    // STARTLIST_CONFIG_NOT_CONFIGURED, und das fällt sonst erst am Renntag auf. Die hauseigene
    // Zeitnahme exportiert keine Dateien, sie kann hier nichts vermissen; das fehlende Profil
    // meldet der Baum selbst.
    const timingWarnings: 'startlist'[] =
        (timingConfig?.timingSystem === 'RACECLOCKER' ||
            timingConfig?.timingSystem === 'WEBSCORER') &&
        !timingConfig.startlistConfig
            ? ['startlist']
            : []

    /**
     * Der zuletzt erfolgreich geladene Stand. Er liegt hier und nicht in `useFetch`, weil der
     * dortige Fehlerzweig die Daten auf `null` setzt — bei laufendem Abgleich hieße das: ein
     * WLAN-Aussetzer am Steg räumt die Seite leer. Gehalten wird stattdessen der letzte gute
     * Stand, daneben steht der Verbindungshinweis. Dasselbe Vorgehen wie im
     * Schiedsrichter-Board (LiveDashboardPage).
     */
    const [progressDto, setProgressDto] = useState<CompetitionExecutionProgressDto | null>(null)
    /** Wann sich dieser Stand zuletzt geändert hat — nicht, wann zuletzt gefragt wurde. */
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
    /** Fehlgeschlagene Abrufe seit dem letzten erfolgreichen — 0 heißt: Verbindung steht. */
    const [failures, setFailures] = useState(0)
    /** Stand der letzten Antwort; spart den Rumpf, solange sich nichts geändert hat. */
    const etagRef = useRef<string | null>(null)

    // Solange ein Dialog offen ist, ruht der Takt: Ein Abgleich würde unter der Hand die Liste
    // verschieben, auf der die Eingabe gerade steht. Das Umschalten hängt im Abruf an den `deps`,
    // also holt das Schließen den aktuellen Stand sofort nach — genau dann, wenn der
    // Schiedsrichter wieder auf die Liste schaut. Beim Öffnen kostet es einen Abruf; der bringt
    // die frischesten Daten in den Dialog und ist damit keiner zu viel.
    const anyDialogOpen = resultsDialogOpen || editMatchDialogOpen || resultImportMatch !== null
    const workingIntervalMs = refreshIntervalMs(autoRefresh, anyDialogOpen)

    /**
     * Neueste `reloadProgress`-Fassung für den Push-Kanal. Nötig, weil sich die beiden bedingen:
     * der Takt unten braucht `pushConnected`, der Kanal braucht das Neuladen — und das entsteht
     * erst im `useFetch` darunter. Die Ref bricht den Kreis, ohne die Reihenfolge zu verbiegen.
     */
    const reloadProgressRef = useRef<() => void>(() => {})

    /**
     * Die Durchführungsseite hängt am Veranstaltungs-Kanal, nicht nur am Takt. Am Renntag schreiben
     * Schiedsrichter-Dashboard, Zeitnahme und Kette an denselben Läufen; bis hierher kam das erst
     * mit dem nächsten Takt an — bei 60 Sekunden eine Minute, in der zwei Leute verschiedene Stände
     * sehen. Der Push löst genau dasselbe Neuladen aus wie der Takt (`reloadProgress`), nichts
     * anderes: der ETag-Weg darunter bleibt unangetastet, ein unveränderter Stand kommt weiterhin
     * als 304 und die Seite rührt sich nicht. Genau diese Ruhe hält Scrollposition und aufgeklappte
     * Runden — ein Push, der ins Leere lädt, kostet also nichts.
     *
     * Zwei Fälle liefern bewusst NICHT aus:
     * - Offener Dialog: dieselbe Begründung wie beim Takt (die Liste unter der Eingabe darf sich
     *   nicht verschieben). Nachgeladen wird beim Schließen — dafür braucht es hier nichts
     *   Eigenes: `workingIntervalMs` wechselt dabei von `undefined` auf den Takt, und weil der
     *   Wert in den `deps` des Abrufs steht, holt das Schließen den Stand ohnehin sofort nach.
     * - Abgleich ausgeschaltet: „nicht automatisch nachladen" ist eine Ansage der Veranstaltung
     *   (`event.execution_auto_refresh`) über die Seite, nicht über einen Übertragungsweg. Ein
     *   Push, der die abgeschaltete Automatik hintenherum wieder einschaltet, wäre eine
     *   Überraschung.
     */
    const {connected: pushConnected} = useEventChangeSocket(eventId, () => {
        if (!autoRefresh.enabled || anyDialogOpen) {
            return
        }
        reloadProgressRef.current()
    })

    // Solange der Kanal steht, ist der Takt nur noch das Sicherheitsnetz gegen stumm gestorbene
    // Verbindungen (Proxy hält die Leitung, der Server hat den Abonnenten verloren) — er wird
    // gestreckt statt abgeschaltet. Fällt der Kanal aus, gilt unverändert der eingestellte Takt;
    // ohne Socket wird die Seite also nie schlechter als vorher. `undefined` (aus, oder Dialog
    // offen) bleibt `undefined` — das ist die Aussage „keinen Wecker stellen", kein Zahlenwert.
    const autoReloadInterval =
        workingIntervalMs === undefined
            ? undefined
            : stretchedPollMs(workingIntervalMs, pushConnected)

    const {pending: progressDtoPending, reload: reloadProgress} = useFetch(
        signal =>
            getCompetitionExecutionProgress({
                signal,
                path: {
                    eventId: eventId,
                    competitionId: competitionId,
                },
                // Unverändert? Dann antwortet der Server mit 304 und ohne Rumpf, und die Seite
                // rührt ihren State nicht an. 'no-store' hält den Browser-Cache aus der Bedingung
                // heraus, sonst beantwortet er sie selbst.
                headers: etagRef.current ? {'If-None-Match': etagRef.current} : undefined,
                cache: 'no-store',
            }),
        {
            autoReloadInterval,
            onResponse: ({data, error, response}) => {
                if (response.status === 304) {
                    // Unverändert: Hier wird bewusst nichts gesetzt außer dem Verbindungszustand,
                    // und der nur, wenn er sich unterscheidet — React verwirft ein useState mit
                    // demselben Wert. Im Ruhezustand rendert die Seite also gar nicht neu, und
                    // Scrollposition wie aufgeklappte Runden bleiben, wo sie sind. Auch die
                    // Uhrzeit unten bleibt stehen: Sie sagt, von wann die Daten sind, nicht wann
                    // zuletzt jemand nachgefragt hat.
                    setFailures(0)
                    return
                }
                if (error !== undefined || data === undefined) {
                    // Kein Snackbar im Takt: Bei stehendem Netz stünde alle fünf Sekunden einer
                    // auf dem Schirm. Beim ersten Laden gibt es ihn weiter, da ist er die einzige
                    // Rückmeldung.
                    if (autoReloadInterval === undefined) {
                        feedback.error(t('event.competition.execution.progress.error'))
                    }
                    setFailures(prev => prev + 1)
                    return
                }
                etagRef.current = response.headers.get('ETag')
                setProgressDto(data)
                setLastUpdated(new Date())
                setFailures(0)
                handleAccordionExpandedChange()
            },
            // Ein abgebrochener Request (Seitenwechsel) landet hier nicht — useFetch prüft das
            // Abort-Signal. Was hier ankommt, ist ein echter Netzfehler.
            onPanic: () => {
                setFailures(prev => prev + 1)
            },
            deps: [eventId, competitionId, reloadData, autoReloadInterval],
        },
    )

    // Die Ref des Push-Kanals nachziehen (siehe oben) — depless, damit sie in jedem Render die
    // aktuelle Fassung trägt.
    useEffect(() => {
        reloadProgressRef.current = reloadProgress
    })

    // Zurück im Netz: nicht bis zum nächsten Takt warten. Der Browser meldet das selbst, und beim
    // Abgleich im Minutentakt ist das der Unterschied zwischen "sofort" und "irgendwann". Der
    // Listener geht über dieselbe Ref wie der Push-Kanal, damit er einmal hängt und trotzdem die
    // aktuelle Fassung von reloadProgress ruft.
    useEffect(() => {
        const onOnline = () => reloadProgressRef.current()
        window.addEventListener('online', onOnline)
        return () => window.removeEventListener('online', onOnline)
    }, [])

    /** Nach dem Sprung kurz aufleuchtende Lauf-Karte (siehe [focusMatchId]). */
    const [highlightedMatchId, setHighlightedMatchId] = useState<string | null>(null)
    /** Der zuletzt angefahrene Lauf — verhindert, dass jeder Abgleich den Sprung wiederholt. */
    const focusScrolledRef = useRef<string | null>(null)
    const focusHighlightTimeoutRef = useRef<number | null>(null)

    // Sprung zum angeklickten Lauf: erst wenn die Runden gerendert sind (progressDto), und je
    // matchId genau einmal. Wechselt der Zeitplan-Klick nur den Lauf im schon geladenen
    // Wettkampf, ändert sich [focusMatchId] und der Effekt fährt sofort los. Gescrollt wird nur
    // der eigene Scroll-Container (die rechte Split-Spalte) — scrollIntoView nähme das Fenster
    // mit und zöge den Zeitplan links aus dem Bild; dasselbe Muster wie der Zeitstrahl-Sprung
    // des Schiedsrichter-Boards (LiveDashboardPage).
    useEffect(() => {
        if (focusMatchId == null || progressDto === null) {
            return
        }
        if (focusScrolledRef.current === focusMatchId) {
            return
        }
        // Kurz warten statt sofort messen: Direkt nach dem ersten Datenstand können die
        // Nebenabrufe (Zeitnahme-Warnung über den Runden, Folgerunden-Einstellung) das Layout
        // noch nach unten schieben — die Messung soll den fertigen Stand sehen. Läuft ein neuer
        // Datenstand ein, räumt das Cleanup den alten Versuch ab und der Effekt setzt einen
        // frischen an.
        const timeoutId = window.setTimeout(() => {
            const el = document.getElementById(executionMatchDomId(focusMatchId))
            if (!el) {
                // Lauf (noch) nicht im DOM — der nächste Datenstand versucht es erneut.
                return
            }
            focusScrolledRef.current = focusMatchId
            const container = scrollContainerOf(el)
            if (container) {
                const elementTop =
                    el.getBoundingClientRect().top -
                    container.getBoundingClientRect().top +
                    container.scrollTop
                container.scrollTo({
                    top: centeredScrollTop(
                        elementTop,
                        el.offsetHeight,
                        container.clientHeight,
                        container.scrollHeight,
                    ),
                    behavior: 'smooth',
                })
            } else {
                el.scrollIntoView({behavior: 'smooth', block: 'center'})
            }
            setHighlightedMatchId(focusMatchId)
            if (focusHighlightTimeoutRef.current != null) {
                window.clearTimeout(focusHighlightTimeoutRef.current)
            }
            focusHighlightTimeoutRef.current = window.setTimeout(
                () => setHighlightedMatchId(null),
                1500,
            )
        }, 300)
        return () => window.clearTimeout(timeoutId)
    }, [focusMatchId, progressDto])

    useEffect(
        () => () => {
            if (focusHighlightTimeoutRef.current != null) {
                window.clearTimeout(focusHighlightTimeoutRef.current)
            }
        },
        [],
    )

    const connection = syncStatus({failures, hasData: progressDto !== null})
    /**
     * Warum die Ergebnis- oder Laufdaten-Eingabe abgelehnt wurde. [fallbackKey] ist die bisherige
     * Sammelmeldung der jeweiligen Maske und greift nur noch für Gründe ohne eigenen Code.
     */
    const showMatchError = (
        error: ExecutionApiError,
        fallbackKey:
            | 'event.competition.execution.results.submit.error'
            | 'event.competition.execution.matchData.submit.error',
    ) => {
        const text = matchErrorText(error)
        feedback.error(text === undefined ? t(fallbackKey) : t(text.key, text.values))
    }

    const sortedRounds = progressDto?.rounds
        .map((r, idx) => ({roundIndex: idx, round: r}))
        .sort((a, b) => b.roundIndex - a.roundIndex)
        .map(r => r.round)

    const handleCreateNextRound = async () => {
        const {error} = await runRequest(setSubmitting, () =>
            createNextCompetitionRound({
                path: {
                    eventId: eventId,
                    competitionId: competitionId,
                },
            }),
        )
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            feedback.error(t('event.competition.execution.nextRound.error'))
        } else {
            feedback.success(t('event.competition.execution.nextRound.success'))
        }
        setReloadData(!reloadData)
    }

    const currentRound = progressDto?.rounds[progressDto?.rounds.length - 1]
    const currentRoundMatches = currentRound ? raceableMatches(currentRound) : undefined

    const resultsFormContext = useForm<EnterResultsForm>({
        values: {
            selectedMatchDto: null,
            teamResults: [],
        },
    })

    const selectedResultsMatch = resultsFormContext.watch('selectedMatchDto')

    const selectedMatchIndex = (currentMatch: CompetitionMatchDto) =>
        currentRoundMatches ? currentRoundMatches.findIndex(val => val.id === currentMatch?.id) : -1

    const [teamResultsError, setTeamResultsError] = useState<string | null>(null)

    const {fields: resultFields} = useFieldArray({
        control: resultsFormContext.control,
        name: 'teamResults',
        rules: {
            validate: values => {
                const validValues = values.filter(val => val.failed === false)
                const duplicatePlaces = Array.from(groupBy(validValues, val => val.place))
                    .filter(([val, items]) => items.length > 1 && val !== '')
                    .map(([place]) => place)
                // Teilergebnisse sind erlaubt: Zeilen ohne Platz und ohne Zeit bleiben offen und
                // werden nicht übertragen. Nur eine komplett leere Eingabe ist sinnlos.
                const neitherPlaceNorTimeFilled =
                    validValues.length > 0 &&
                    validValues.every(val => val.place === '' && val.timeString === '')

                if (neitherPlaceNorTimeFilled) {
                    setTeamResultsError(
                        t('event.competition.execution.results.validation.noResultsEntered'),
                    )
                    return 'noResultsEntered'
                } else if (duplicatePlaces.length > 0) {
                    setTeamResultsError(
                        t(
                            duplicatePlaces.length === 1
                                ? 'event.competition.execution.results.validation.duplicates.single'
                                : 'event.competition.execution.results.validation.duplicates.multiple',
                            {places: duplicatePlaces.join(', ')},
                        ) +
                            ' ' +
                            t('event.competition.execution.results.validation.duplicates.message'),
                    )
                    return 'duplicates'
                }

                setTeamResultsError(null)
                return undefined
            },
        },
    })

    const watchResultFields = resultsFormContext.watch('teamResults')

    const controlledResultFields = resultFields.map((field, index) => ({
        ...field,
        ...watchResultFields?.[index],
    }))

    const mapTeamDtoToFormTeamResults = (teams: CompetitionMatchTeamDto[]): EnterResultsTeam[] => {
        return teams
            .filter(t => !t.deregistered)
            .sort((a, b) => a.startNumber - b.startNumber)
            .map(team => {
                const {status, note} = matchResultStatus(team.failedReason)

                return {
                    registrationId: team.registrationId,
                    place: team.place?.toString() ?? '',
                    timeString: team.timeString?.toString() ?? '',
                    failed: team.failed,
                    failedStatus: status ?? '',
                    failedReason: note ?? '',
                    penaltySeconds: team.penaltySeconds?.toString() ?? '',
                    penaltyNote: team.penaltyNote ?? '',
                }
            })
    }

    const showMatchResultImportConfigDialog = resultImportMatch !== null
    const closeMatchResultImportConfigDialog = () => setResultImportMatch(null)

    const handleDownloadStartList = async (
        competitionMatchId: string,
        fileType: StartListFileType,
    ) => {
        const {downloaded, error} = await runDownload(
            undefined,
            () =>
                downloadStartList({
                    path: {
                        eventId,
                        competitionId,
                        competitionMatchId,
                    },
                    query: {
                        fileType,
                        showMaterial: showStartListMaterial,
                    },
                }),
            `startList-${competitionMatchId}.${fileType.toLowerCase()}`,
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            if (error.status.value === 409) {
                feedback.error(t('event.competition.execution.startList.error.missingStartTime'))
            } else if (
                error.status.value === 400 &&
                error.errorCode === 'STARTLIST_CONFIG_NOT_CONFIGURED'
            ) {
                feedback.error(t('event.competition.execution.startList.error.notConfigured'))
            } else {
                feedback.error(t('common.error.unexpected'))
            }
        } else if (!downloaded) {
            feedback.error(t('common.error.unexpected'))
        }
    }

    /** Die ganze Runde als eine CSV - ein Import ins Zeitnahme-System statt Lauf für Lauf. */
    const handleDownloadRoundStartList = async (setupRoundId: string) => {
        const {downloaded, error} = await runDownload(
            undefined,
            () =>
                downloadRoundStartList({
                    path: {
                        eventId,
                        competitionId,
                        setupRoundId,
                    },
                }),
            `startList-round-${setupRoundId}.csv`,
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            if (error.status.value === 409) {
                feedback.error(t('event.competition.execution.startList.error.missingStartTime'))
            } else if (
                error.status.value === 400 &&
                error.errorCode === 'STARTLIST_CONFIG_NOT_CONFIGURED'
            ) {
                feedback.error(t('event.competition.execution.startList.error.notConfigured'))
            } else {
                feedback.error(t('common.error.unexpected'))
            }
        } else if (!downloaded) {
            feedback.error(t('common.error.unexpected'))
        }
    }

    const handlePullRaceClockerResults = async (competitionMatchId: string) => {
        const {error} = await runRequest(setSubmitting, () =>
            pullMatchResultsFromRaceClocker({
                path: {
                    eventId,
                    competitionId,
                    competitionMatchId,
                },
            }),
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            const text = raceClockerErrorText(error)
            feedback.error(
                text === undefined ? t('common.error.unexpected') : t(text.key, text.values),
            )
        } else {
            feedback.success(t('event.competition.execution.results.raceclocker.success'))
            setReloadData(!reloadData)
        }
    }

    const handleResumeRaceClockerAutoPull = async (competitionMatchId: string) => {
        const {error} = await runRequest(setSubmitting, () =>
            resumeRaceClockerAutoPull({
                path: {eventId, competitionId, competitionMatchId},
            }),
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            feedback.error(t('common.error.unexpected'))
        } else {
            feedback.success(t('event.competition.execution.results.raceclocker.poll.resumed'))
            setReloadData(!reloadData)
        }
    }

    /** Notfallweg: RaceClocker-Ergebnis-xlsx auf den Lauf schreiben (eigener Parser fürs Results-Blatt). */
    const handleUploadRaceClockerFile = async (competitionMatchId: string, file: File) => {
        const {error} = await runRequest(setSubmitting, () =>
            uploadRaceClockerResultFile({
                path: {eventId, competitionId, competitionMatchId},
                body: {files: [file]},
            }),
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            if (error.status.value === 400 && error.errorCode === 'RACECLOCKER_MATCH_NOT_IN_FEED') {
                feedback.error(t('event.competition.execution.results.raceclocker.file.notInFile'))
            } else if (error.status.value === 400 && error.errorCode === 'FILE_ERROR') {
                feedback.error(t('common.error.upload.FILE_ERROR'))
            } else {
                feedback.error(t('common.error.unexpected'))
            }
        } else {
            feedback.success(t('event.competition.execution.results.raceclocker.file.imported'))
            setReloadData(!reloadData)
        }
    }

    const handleUploadMatchResults = async (competitionMatchId: string, file: File) => {
        const {error} = await runRequest(undefined, () =>
            uploadResultFile({
                path: {
                    eventId,
                    competitionId,
                    competitionMatchId,
                },
                body: {
                    files: [file],
                },
            }),
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            if (error.status.value === 400) {
                if (error.errorCode === 'FILE_ERROR') {
                    feedback.error(t('common.error.upload.FILE_ERROR'))
                } else if (error.errorCode === 'RESULT_IMPORT_CONFIG_NOT_CONFIGURED') {
                    feedback.error(t('event.competition.execution.results.error.notConfigured'))
                } else if (error.message === 'Unsupported file type') {
                    // TODO: replace with error code!
                    feedback.error(t('common.error.upload.unsupportedType'))
                } else {
                    feedback.error(t('common.error.unexpected'))
                }
            } else if (error.status.value === 422) {
                const details = 'details' in error && error.details
                switch (error.errorCode) {
                    case 'SPREADSHEET_NO_HEADERS':
                        feedback.error(t('common.error.upload.NO_HEADERS'))
                        break
                    case 'SPREADSHEET_COLUMN_UNKNOWN':
                        feedback.error(
                            t('common.error.upload.COLUMN_UNKNOWN', details as {expected: string}),
                        )
                        break
                    case 'SPREADSHEET_CELL_BLANK':
                        feedback.error(
                            t(
                                'common.error.upload.CELL_BLANK',
                                details as {row: number; column: string},
                            ),
                        )
                        break
                    case 'SPREADSHEET_WRONG_CELL_TYPE':
                        feedback.error(
                            t(
                                'common.error.upload.WRONG_CELL_TYPE',
                                details as {
                                    row: number
                                    column: string
                                    actual: string
                                    expected: string
                                },
                            ),
                        )
                        break
                    case 'SPREADSHEET_UNPARSABLE_STRING':
                        feedback.error(
                            t(
                                'common.error.upload.UNPARSABLE_STRING',
                                details as {
                                    row: number
                                    column: string
                                    value: string
                                },
                            ),
                        )
                        break
                    case 'WRONG_TEAM_COUNT':
                        feedback.error(
                            t(
                                'event.competition.execution.results.error.WRONG_TEAM_COUNT',
                                details as {actual: number; expected: number},
                            ),
                        )
                        break
                    case 'DUPLICATE_PLACES':
                        feedback.error(
                            t('event.competition.execution.results.error.DUPLICATE_PLACES'),
                        )
                        break
                    case 'DUPLICATE_START_NUMBERS':
                        feedback.error(
                            t('event.competition.execution.results.error.DUPLICATE_START_NUMBERS'),
                        )
                        break
                    case 'DUPLICATE_TEAMS':
                        feedback.error(
                            t('event.competition.execution.results.error.DUPLICATE_TEAMS'),
                        )
                        break
                    case 'PLACES_UNCONTINUOUS':
                        feedback.error(
                            t(
                                'event.competition.execution.results.error.PLACES_UNCONTINUOUS',
                                details as {actual: number; expected: number},
                            ),
                        )
                        break
                    case 'LIST_DATA_INCOMPLETE':
                        feedback.error(
                            t('event.competition.execution.results.error.LIST_DATA_INCOMPLETE'),
                        )
                        break
                    case 'RESULT_NOT_FAILED_AND_NO_DATA':
                        feedback.error(
                            t(
                                'event.competition.execution.results.error.RESULT_NOT_FAILED_AND_NO_DATA',
                            ),
                        )
                        break
                    default:
                        feedback.error(t('common.error.unexpected'))
                        break
                }
            } else {
                feedback.error(t('common.error.unexpected'))
            }
        } else {
            feedback.success(t('event.competition.execution.results.submit.success'))
        }

        setReloadData(!reloadData)
    }

    const openResultsDialog = (matchIndex: number) => {
        if (currentRoundMatches) {
            setResultsDialogOpen(true)
            resultsFormContext.reset({
                selectedMatchDto: currentRoundMatches[matchIndex],
                teamResults: mapTeamDtoToFormTeamResults(currentRoundMatches[matchIndex].teams),
            })
        }
    }
    const closeResultsDialog = () => {
        setResultsDialogOpen(false)
        setTeamResultsError(null)
    }

    const onSubmitResults = async (
        formData: EnterResultsForm,
        event: BaseSyntheticEvent | undefined,
    ) => {
        if (formData.selectedMatchDto === null || currentRound === undefined) {
            feedback.error(t('common.error.unexpected'))
        } else {
            const selectedMatchId = formData.selectedMatchDto.id
            const {error} = await runRequest(setSubmitting, () =>
                updateMatchResults({
                    path: {
                        eventId: eventId,
                        competitionId: competitionId,
                        competitionMatchId: selectedMatchId,
                    },
                    body: {
                        // Offene Zeilen (kein Platz, keine Zeit, nicht ausgeschieden) bleiben ohne
                        // Ergebnis: das Backend verlangt je übertragenem Team Platz, Zeit oder Grund.
                        teamResults: formData.teamResults
                            .filter(
                                results =>
                                    results.failed ||
                                    takeIfNotEmpty(results.place) !== undefined ||
                                    takeIfNotEmpty(results.timeString) !== undefined,
                            )
                            .map(results => ({
                                registrationId: results.registrationId,
                                place:
                                    results.failed || !results.place
                                        ? undefined
                                        : Number(results.place),
                                timeString: results.failed
                                    ? undefined
                                    : takeIfNotEmpty(results.timeString),
                                failed: results.failed,
                                failedReason: results.failed
                                    ? (formatFailedReason(
                                          results.failedStatus || null,
                                          results.failedReason,
                                      ) ?? undefined)
                                    : undefined,
                                penaltySeconds:
                                    takeIfNotEmpty(results.penaltySeconds) !== undefined
                                        ? Number(results.penaltySeconds)
                                        : undefined,
                                penaltyNote: takeIfNotEmpty(results.penaltyNote),
                            })),
                    },
                }),
            )
            if (isRequestNetworkError(error)) {
                // Funkloch: Dialog samt Eingaben offen lassen, damit nichts neu getippt werden
                // muss — ein zweiter Klick auf Speichern schickt dieselben Werte.
                feedback.error(t('common.error.network'))
                return
            } else if (error) {
                showMatchError(error, 'event.competition.execution.results.submit.error')
            } else {
                feedback.success(t('event.competition.execution.results.submit.success'))
            }
        }
        setReloadData(!reloadData)

        if ((event?.nativeEvent as SubmitEvent)?.submitter?.id === 'saveAndNext') {
            if (
                currentRoundMatches &&
                formData.selectedMatchDto !== null &&
                currentRoundMatches.length > selectedMatchIndex(formData.selectedMatchDto) + 1
            ) {
                const nextMatch =
                    currentRoundMatches[selectedMatchIndex(formData.selectedMatchDto) + 1]
                resultsFormContext.reset({
                    selectedMatchDto: nextMatch,
                    teamResults: mapTeamDtoToFormTeamResults(nextMatch.teams),
                })
            }
        } else {
            closeResultsDialog()
            resultsFormContext.reset()
        }
    }

    // todo: merge following code with code for resultsUpdate
    const editMatchFormContext = useForm<EditMatchForm>({
        defaultValues: emptyEditMatchForm,
    })

    const selectedEditMatch = editMatchFormContext.watch('selectedMatchDto')

    const [teamEditMatchError, setTeamEditMatchError] = useState<string | null>(null)

    const {fields: editMatchFields} = useFieldArray({
        control: editMatchFormContext.control,
        name: 'teams',
        rules: {
            validate: values => {
                const duplicateStartNumbers = Array.from(groupBy(values, val => val.startNumber))
                    .filter(([, items]) => items.length > 1)
                    .map(([startNumber]) => startNumber)

                if (duplicateStartNumbers.length > 0) {
                    setTeamEditMatchError(
                        t(
                            duplicateStartNumbers.length === 1
                                ? 'event.competition.execution.matchData.validation.duplicates.single'
                                : 'event.competition.execution.matchData.validation.duplicates.multiple',
                            {startNumbers: duplicateStartNumbers.join(', ')},
                        ) +
                            ' ' +
                            t(
                                'event.competition.execution.matchData.validation.duplicates.message',
                            ),
                    )
                    return 'duplicates'
                }
                setTeamEditMatchError(null)
                return undefined
            },
        },
    })

    const openEditMatchDialog = (roundIndex: number, matchIndex: number) => {
        const round = sortedRounds?.[roundIndex]
        const selectedMatch = round ? raceableMatches(round)[matchIndex] : null
        if (selectedMatch) {
            setEditMatchDialogOpen(true)
            editMatchFormContext.reset(mapMatchDtoToEditMatchForm(selectedMatch))
        }
    }
    const closeEditMatchDialog = () => {
        setEditMatchDialogOpen(false)
    }

    const onSubmitEditMatch = async (
        formData: EditMatchForm,
        event: BaseSyntheticEvent | undefined,
    ) => {
        if (formData.selectedMatchDto === null || currentRound === undefined) {
            feedback.error(t('common.error.unexpected'))
        } else {
            if (!eventSchedule) return
            const selectedMatchId = formData.selectedMatchDto.id
            const {error} = await runRequest(setSubmitting, () =>
                updateMatchData({
                    path: {
                        eventId: eventId,
                        competitionId: competitionId,
                        competitionMatchId: selectedMatchId,
                    },
                    body: {
                        startTime: managedStarts.get(selectedMatchId) ?? takeIfNotEmpty(formData.startTime),
                        teams: formData.teams.map(team => ({
                            registrationId: team.registrationId,
                            startNumber: Number(team.startNumber),
                        })),
                    },
                }),
            )
            if (isRequestNetworkError(error)) {
                // Wie beim Ergebnis: bei Netzfehler bleiben Dialog und Eingaben stehen.
                feedback.error(t('common.error.network'))
                return
            } else if (error) {
                showMatchError(error, 'event.competition.execution.matchData.submit.error')
            } else {
                feedback.success(t('event.competition.execution.matchData.submit.success'))
            }
        }
        setReloadData(!reloadData)

        if ((event?.nativeEvent as SubmitEvent)?.submitter?.id === 'saveAndNext') {
            if (
                currentRoundMatches &&
                formData.selectedMatchDto !== null &&
                currentRoundMatches.length > selectedMatchIndex(formData.selectedMatchDto) + 1
            ) {
                const nextMatch =
                    currentRoundMatches[selectedMatchIndex(formData.selectedMatchDto) + 1]
                editMatchFormContext.reset(mapMatchDtoToEditMatchForm(nextMatch))
            }
        } else {
            closeEditMatchDialog()
            editMatchFormContext.reset()
        }
    }

    const onRandomizeStartNumbers = () => {
        if (selectedEditMatch) {
            const newStartNumbers = shuffle(selectedEditMatch.teams.map(t => t.startNumber))
            editMatchFormContext.setValue(
                `teams`,
                selectedEditMatch.teams.map((team, idx) => ({
                    registrationId: team.registrationId,
                    startNumber: newStartNumbers[idx].toString(),
                })),
            )
        }
    }

    const allRoundsCreated =
        progressDto?.canNotCreateRoundReasons.find(r => r === 'ALL_ROUNDS_CREATED') !== undefined

    const getReasonText = (reason: CompetitionExecutionCanNotCreateRoundReason) => {
        if (reason === 'REGISTRATIONS_NOT_FINALIZED')
            return user.checkPrivilege(updateRegistrationGlobal) &&
                user.checkPrivilege(readRegistrationGlobal)
                ? t('learning.guide.fix')
                : t('learning.guide.ask')
        return reason === 'NO_ROUNDS_IN_SETUP'
            ? t('event.competition.execution.nextRound.reasons.noRoundsInSetup')
            : reason === 'NO_SETUP_MATCHES'
              ? t('event.competition.execution.nextRound.reasons.noSetupMatches')
              : reason === 'NO_REGISTRATIONS'
                ? t('event.competition.execution.nextRound.reasons.noRegistrations')
                : reason === 'NOT_ENOUGH_TEAM_SPACE'
                  ? t('event.competition.execution.nextRound.reasons.notEnoughTeamSpace')
                  : reason === 'NOT_ALL_PLACES_SET'
                    ? t('event.competition.execution.nextRound.reasons.notAllPlacesSet')
                    : ''
    }

    const [accordionsOpen, setAccordionsOpen] = useState<boolean[][]>([])
    const handleAccordionExpandedChange = (expandedProps?: {
        roundIndex: number
        accordionIndex: number
        isExpanded: boolean
    }) => {
        setAccordionsOpen(
            sortedRounds?.map((_, idx) => [
                expandedProps &&
                expandedProps.accordionIndex === 0 &&
                expandedProps.roundIndex === idx
                    ? expandedProps.isExpanded
                    : (accordionsOpen[idx]?.[0] ?? false),
                expandedProps &&
                expandedProps.accordionIndex === 1 &&
                expandedProps.roundIndex === idx
                    ? expandedProps.isExpanded
                    : (accordionsOpen[idx]?.[1] ?? false),
            ]) ?? [],
        )
    }

    return progressDto && sortedRounds ? (
        <Box>
            {/* Der Abgleich meldet sich nur, wenn er läuft — bei abgeschalteter Automatik hätte
                eine Uhrzeit hier nichts zu sagen. Rechtsbündig und klein: Der Hinweis soll
                auffallen, wenn die Verbindung weg ist, und sonst nicht im Weg stehen. */}
            {autoRefresh.enabled && (lastUpdated !== null || connection === 'stale') && (
                <Stack
                    direction={'row'}
                    spacing={1}
                    alignItems={'center'}
                    justifyContent={'flex-end'}
                    sx={{mt: 1}}>
                    {connection === 'stale' && (
                        <Chip
                            size={'small'}
                            variant={'outlined'}
                            color={'warning'}
                            icon={<SyncProblemIcon />}
                            label={t('event.competition.execution.autoRefresh.disconnected')}
                        />
                    )}
                    {lastUpdated && (
                        <Typography variant={'caption'} color={'text.secondary'} noWrap>
                            {t('event.competition.execution.autoRefresh.lastUpdated', {
                                time: format(lastUpdated, t('format.timeWithSeconds')),
                            })}
                        </Typography>
                    )}
                </Stack>
            )}
            {timingWarnings.length > 0 && (
                <Alert variant={'outlined'} severity={'warning'} sx={{my: 2}}>
                    <AlertTitle>
                        <Trans i18nKey={'event.competition.timing.incomplete.title'} />
                    </AlertTitle>
                    {timingWarnings.map(warning => (
                        <Typography key={warning}>
                            {t(`event.competition.timing.incomplete.${warning}`)}
                        </Typography>
                    ))}
                    {/* Das Startlisten-Format sitzt an der Veranstaltung, nicht am Wettkampf —
                        der Zeitnahme-Tab des Wettkampfs ordnet nur noch Profile zu. Der einzige
                        Zweck dieser Warnung ist der Weg zur Abhilfe, also muss sie dorthin
                        zeigen, wo das Format wirklich steht. Absolut statt relativ: eingebettet
                        im Zeitplan-Tab gibt es kein `from`, das hier passen würde. */}
                    <InlineLink
                        to={'/event/$eventId/timing/leitstand'}
                        params={{eventId}}
                        search={{setup: 'basics'}}
                        {...workplaceLinkProps(eventId, 'leitstand')}>
                        <Trans i18nKey={'event.competition.timing.incomplete.link'} />{' '}
                        <WorkplaceWindowIcon />
                    </InlineLink>
                </Alert>
            )}
            {canExecute && !allRoundsCreated && progressDto.canNotCreateRoundReasons.length > 0 && (
                <Alert severity="info" sx={{mt: 2}}>
                    <Typography fontWeight={600}>{t('learning.guide.blocked')}</Typography>
                    {progressDto.canNotCreateRoundReasons.map(reason => (
                        <Box key={reason} sx={{mt: 0.5}}>
                            {getReasonText(reason)}{' '}
                            {[
                                'NO_ROUNDS_IN_SETUP',
                                'NO_SETUP_MATCHES',
                                'NOT_ENOUGH_TEAM_SPACE',
                            ].includes(reason) &&
                                user.checkPrivilege(updateCompetitionGlobal) && (
                                    <InlineLink
                                        to="/event/$eventId/competition/$competitionId"
                                        params={{eventId, competitionId}}
                                        search={{tab: 'setup'}}>
                                        {t('event.competition.setup.setup')}
                                    </InlineLink>
                                )}
                            {(reason === 'NO_REGISTRATIONS' ||
                                reason === 'REGISTRATIONS_NOT_FINALIZED') &&
                                user.checkPrivilege(readRegistrationGlobal) && (
                                    <InlineLink
                                        to="/event/$eventId"
                                        params={{eventId}}
                                        search={{tab: 'registrations'}}>
                                        {t('event.competition.page.tabs.registrations')}
                                    </InlineLink>
                                )}
                        </Box>
                    ))}
                </Alert>
            )}
            {canExecute && !allRoundsCreated && (
                <Box
                    sx={{
                        my: 2,
                        display: 'flex',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 2,
                    }}>
                    <Box sx={{display: 'flex', alignItems: 'center'}}>
                        <LoadingButton
                            pending={submitting}
                            disabled={progressDto.canNotCreateRoundReasons.length > 0}
                            variant={'contained'}
                            onClick={handleCreateNextRound}>
                            {sortedRounds.length === 0
                                ? t('learning.guide.first')
                                : t('event.competition.execution.nextRound.create')}
                        </LoadingButton>
                    </Box>
                    {/* Abweichung am Objekt (ADR-0116): „Vorgabe: … · abweichen“ neben dem Knopf,
                        den sie betrifft; die Vorgabe liegt im Zahnrad des Regattabüros. */}
                    <RoundProgressionSetting eventId={eventId} competitionId={competitionId} />
                </Box>
            )}
            {/* Materialvermietung (Task 6.4): gilt für jede Startlisten-PDF/CSV, die von hier
                heruntergeladen wird - siehe handleDownloadStartList. */}
            <FormControlLabel
                sx={{mb: 1}}
                control={
                    <Checkbox
                        size="small"
                        checked={showStartListMaterial}
                        onChange={e => setShowStartListMaterial(e.target.checked)}
                    />
                }
                label={t('event.competition.execution.startList.showMaterial')}
            />
            {sortedRounds.length === 0 &&
                (!canExecute || !progressDto.canNotCreateRoundReasons.length) && (
                    <EmptyState
                        dense
                        title={t('event.competition.execution.noRounds.title')}
                        description={
                            allRoundsCreated
                                ? undefined
                                : t('event.competition.execution.noRounds.description')
                        }
                    />
                )}
            <Stack spacing={4}>
                {sortedRounds.map((round, roundIndex) => (
                    <CompetitionExecutionRound
                        key={round.setupRoundId}
                        resultsRequireRelease={resultsRequireRelease}
                        canRelease={user.checkPrivilege(updateResultGlobal)}
                        eventId={eventId}
                        competitionId={competitionId}
                        highlightedMatchId={highlightedMatchId}
                        round={round}
                        roundIndex={roundIndex}
                        canExecute={canExecute}
                        filteredMatches={raceableMatches(round)}
                        reloadRoundDto={() => setReloadData(!reloadData)}
                        setSubmitting={setSubmitting}
                        submitting={submitting}
                        openResultsDialog={openResultsDialog}
                        openEditMatchDialog={openEditMatchDialog}
                        accordionsExpanded={accordionsOpen[roundIndex]}
                        handleAccordionExpandedChange={(accordionIndex, isExpanded) =>
                            handleAccordionExpandedChange({roundIndex, accordionIndex, isExpanded})
                        }
                        smallScreenLayout={smallScreenLayout}
                        setResultImportMatch={setResultImportMatch}
                        handleUploadRaceClockerFile={handleUploadRaceClockerFile}
                        pullRaceClockerResults={handlePullRaceClockerResults}
                        resumeRaceClockerAutoPull={handleResumeRaceClockerAutoPull}
                        handleDownloadStartListPDF={matchId =>
                            handleDownloadStartList(matchId, 'PDF')
                        }
                        handleDownloadStartListCSV={matchId =>
                            handleDownloadStartList(matchId, 'CSV')
                        }
                        handleDownloadRoundStartList={handleDownloadRoundStartList}
                        /* Das System der Veranstaltung — es gilt für alle ihre Wettkämpfe. Daran
                           hängt der Abruf-Status samt „Automatik wieder aufnehmen". */
                        timingSystem={timingConfig?.timingSystem ?? 'NONE'}
                    />
                ))}
            </Stack>
            <BaseDialog
                open={resultsDialogOpen}
                maxWidth={'md'}
                onClose={closeResultsDialog}
                fullScreen={smallScreenLayout}>
                <Box sx={{[theme.breakpoints.up('md')]: {m: 2}}}>
                    <FormContainer
                        FormProps={{style: {display: 'contents'}}}
                        formContext={resultsFormContext}
                        onSuccess={onSubmitResults}>
                        {selectedResultsMatch && currentRoundMatches && (
                            <CompetitionExecutionMatchDialog
                                enterResults={true}
                                title={
                                    selectedResultsMatch.name
                                        ? t('event.competition.execution.results.title.named', {
                                              matchName: selectedResultsMatch.name,
                                          })
                                        : t('event.competition.execution.results.title.unnamed')
                                }
                                fieldArrayError={teamResultsError}
                                submitting={submitting}
                                closeDialog={closeResultsDialog}
                                saveAndNext={
                                    currentRoundMatches.length >
                                    selectedMatchIndex(selectedResultsMatch) + 1
                                }>
                                <TableContainer>
                                    <Table>
                                        <TableHead>
                                            <TableRow>
                                                <TableCell width="10%">
                                                    {smallScreenLayout
                                                        ? t(
                                                              'event.competition.execution.match.startNumber.short',
                                                          )
                                                        : t(
                                                              'event.competition.execution.match.startNumber.startNumber',
                                                          )}
                                                </TableCell>
                                                <TableCell width="34%">
                                                    {t('event.competition.execution.match.team')}
                                                </TableCell>
                                                <TableCell width="46%">
                                                    {t(
                                                        'event.competition.execution.match.placeAndTime',
                                                    )}
                                                </TableCell>
                                                <TableCell width="10%">
                                                    {t(
                                                        'event.competition.execution.results.failed',
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {controlledResultFields.map((value, fieldIndex) => {
                                                const team = selectedResultsMatch.teams.find(
                                                    val =>
                                                        val.registrationId === value.registrationId,
                                                )!

                                                return (
                                                    <Controller
                                                        key={value.id}
                                                        name={`teamResults.${fieldIndex}.failed`}
                                                        render={({
                                                            field: {
                                                                onChange: failedOnChange,
                                                                value: failedValue = false,
                                                            },
                                                        }) => (
                                                            <TableRow key={value.id}>
                                                                <TableCell width="10%">
                                                                    {team.startNumber}
                                                                </TableCell>
                                                                <TableCell width="34%">
                                                                    <Typography>
                                                                        {team.actualClubName ??
                                                                            team.clubName}
                                                                    </Typography>
                                                                    <Typography
                                                                        color={'textSecondary'}
                                                                        variant={'body2'}>
                                                                        {teamDetailLine(
                                                                            t(
                                                                                'event.competition.registration.teamNumber.label',
                                                                                {
                                                                                    number: team.teamNumber,
                                                                                },
                                                                            ),
                                                                            team.name,
                                                                        )}
                                                                    </Typography>
                                                                    <Typography
                                                                        color={'textSecondary'}
                                                                        variant={'body2'}>
                                                                        {team.namedParticipants
                                                                            .map(np =>
                                                                                np.participants
                                                                                    .map(
                                                                                        p =>
                                                                                            `${p.firstName} ${p.lastName}`,
                                                                                    )
                                                                                    .join(', '),
                                                                            )
                                                                            .join(', ')}
                                                                    </Typography>
                                                                </TableCell>
                                                                <TableCell width="46%">
                                                                    {!failedValue ? (
                                                                        <Box
                                                                            sx={{
                                                                                width: 1,
                                                                                display: 'flex',
                                                                                flexDirection:
                                                                                    'column',
                                                                                gap: 2,
                                                                            }}>
                                                                            {controlledResultFields && (
                                                                                <Box
                                                                                    display="flex"
                                                                                    gap={1}
                                                                                    alignItems={
                                                                                        'center'
                                                                                    }>
                                                                                    <EmojiEventsOutlinedIcon
                                                                                        color={
                                                                                            'action'
                                                                                        }
                                                                                    />
                                                                                    <FormInputNumber
                                                                                        name={`teamResults.${fieldIndex}.place`}
                                                                                        min={1}
                                                                                        max={
                                                                                            controlledResultFields.filter(
                                                                                                r =>
                                                                                                    !r.failed,
                                                                                            ).length
                                                                                        }
                                                                                        integer
                                                                                        size="small"
                                                                                        placeholder="#"
                                                                                    />
                                                                                </Box>
                                                                            )}
                                                                            <Box
                                                                                display="flex"
                                                                                gap={1}
                                                                                alignItems={
                                                                                    'center'
                                                                                }>
                                                                                <TimerOutlinedIcon
                                                                                    color={'action'}
                                                                                />
                                                                                <FormInputTimecode
                                                                                    name={`teamResults.${fieldIndex}.timeString`}
                                                                                    size="small"
                                                                                    placeholder="00:00:00.000"
                                                                                />
                                                                            </Box>
                                                                            {/* Wie Platz und Zeit ohne Label: das "– Optional" der
                                                                                Labels sprengt diese enge Spalte. */}
                                                                            <Box
                                                                                display="flex"
                                                                                gap={1}
                                                                                alignItems={
                                                                                    'center'
                                                                                }>
                                                                                <MoreTimeOutlinedIcon
                                                                                    color={'action'}
                                                                                    titleAccess={t(
                                                                                        'event.competition.execution.results.penaltySeconds',
                                                                                    )}
                                                                                />
                                                                                <FormInputNumber
                                                                                    name={`teamResults.${fieldIndex}.penaltySeconds`}
                                                                                    min={1}
                                                                                    integer
                                                                                    size="small"
                                                                                    placeholder={t(
                                                                                        'event.competition.execution.results.penaltyShort',
                                                                                    )}
                                                                                    slotProps={{
                                                                                        input: {
                                                                                            endAdornment:
                                                                                                (
                                                                                                    <InputAdornment
                                                                                                        position={
                                                                                                            'end'
                                                                                                        }>
                                                                                                        {t(
                                                                                                            'common.form.secondsShort',
                                                                                                        )}
                                                                                                    </InputAdornment>
                                                                                                ),
                                                                                        },
                                                                                    }}
                                                                                    sx={{
                                                                                        width: 116,
                                                                                    }}
                                                                                />
                                                                                <FormInputText
                                                                                    name={`teamResults.${fieldIndex}.penaltyNote`}
                                                                                    size="small"
                                                                                    placeholder={t(
                                                                                        'event.competition.execution.results.penaltyNoteShort',
                                                                                    )}
                                                                                    sx={{flex: 1}}
                                                                                />
                                                                            </Box>
                                                                        </Box>
                                                                    ) : (
                                                                        <Box
                                                                            sx={{
                                                                                display: 'flex',
                                                                                flexDirection:
                                                                                    'column',
                                                                                gap: 2,
                                                                            }}>
                                                                            {/* Die Kürzel bleiben in jeder Sprache gleich; was sie
                                                                                bedeuten, steht im Tooltip. */}
                                                                            <Controller
                                                                                name={`teamResults.${fieldIndex}.failedStatus`}
                                                                                render={({
                                                                                    field: {
                                                                                        onChange:
                                                                                            statusOnChange,
                                                                                        value: statusValue,
                                                                                    },
                                                                                }) => (
                                                                                    <ToggleButtonGroup
                                                                                        exclusive
                                                                                        size="small"
                                                                                        value={
                                                                                            statusValue ||
                                                                                            null
                                                                                        }
                                                                                        onChange={(
                                                                                            _,
                                                                                            next,
                                                                                        ) =>
                                                                                            statusOnChange(
                                                                                                next ??
                                                                                                    '',
                                                                                            )
                                                                                        }>
                                                                                        {matchResultStatuses.map(
                                                                                            status => (
                                                                                                <ToggleButton
                                                                                                    key={
                                                                                                        status
                                                                                                    }
                                                                                                    value={
                                                                                                        status
                                                                                                    }
                                                                                                    title={t(
                                                                                                        statusLabelKeys[
                                                                                                            status
                                                                                                        ],
                                                                                                    )}>
                                                                                                    {
                                                                                                        status
                                                                                                    }
                                                                                                </ToggleButton>
                                                                                            ),
                                                                                        )}
                                                                                    </ToggleButtonGroup>
                                                                                )}
                                                                            />
                                                                            <FormInputText
                                                                                name={`teamResults.${fieldIndex}.failedReason`}
                                                                                label={t(
                                                                                    'event.competition.execution.results.failedNote',
                                                                                )}
                                                                                size="small"
                                                                            />
                                                                        </Box>
                                                                    )}
                                                                </TableCell>
                                                                <TableCell width="10%">
                                                                    <Checkbox
                                                                        checked={failedValue}
                                                                        onChange={e => {
                                                                            failedOnChange(e)
                                                                            resultsFormContext.setValue(
                                                                                `teamResults.${fieldIndex}.failed`,
                                                                                Boolean(
                                                                                    e.target
                                                                                        .checked,
                                                                                ),
                                                                            )
                                                                        }}
                                                                    />
                                                                </TableCell>
                                                            </TableRow>
                                                        )}
                                                    />
                                                )
                                            })}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            </CompetitionExecutionMatchDialog>
                        )}
                    </FormContainer>
                </Box>
            </BaseDialog>
            <BaseDialog
                open={editMatchDialogOpen}
                maxWidth={'sm'}
                onClose={closeEditMatchDialog}
                fullScreen={smallScreenLayout}>
                <Box sx={{m: 2}}>
                    <FormContainer formContext={editMatchFormContext} onSuccess={onSubmitEditMatch}>
                        {scheduleError ? (
                            <ErrorState onRetry={retrySchedule} message={t('operations.scheduleOffline')} />
                        ) : !eventSchedule ? (
                            <LoadingState />
                        ) : selectedEditMatch && currentRoundMatches && (
                            <CompetitionExecutionMatchDialog
                                enterResults={false}
                                title={
                                    selectedEditMatch.name
                                        ? t('event.competition.execution.matchData.title.named', {
                                              matchName: selectedEditMatch.name,
                                          })
                                        : t('event.competition.execution.matchData.title.unnamed')
                                }
                                fieldArrayError={teamEditMatchError}
                                submitting={submitting}
                                closeDialog={closeEditMatchDialog}
                                saveAndNext={
                                    currentRoundMatches.length >
                                    selectedMatchIndex(selectedEditMatch) + 1
                                }>
                                {managedStarts.has(selectedEditMatch.id) ? (
                                    <Box sx={{mb: 2}}>
                                        <Typography sx={{fontSize: '1.1rem', mb: 1}}>
                                            {t('event.competition.execution.match.startTime')}
                                        </Typography>
                                        <Typography>
                                            {format(new Date(managedStarts.get(selectedEditMatch.id)!), t('format.datetime'))}
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            color="textSecondary"
                                            sx={{mt: 0.5}}>
                                            {t('event.schedule.managedHint')}
                                        </Typography>
                                    </Box>
                                ) : (
                                    <FormInputDateTime
                                        name={'startTime'}
                                        label={t('event.competition.execution.match.startTime')}
                                        timeSteps={{minutes: 1}}
                                    />
                                )}
                                <Box sx={{mt: 4}}>
                                    <LoadingButton
                                        pending={submitting}
                                        onClick={onRandomizeStartNumbers}
                                        variant={'outlined'}>
                                        {t(
                                            'event.competition.execution.matchData.randomizeStartNumbers',
                                        )}
                                    </LoadingButton>
                                    <TableContainer>
                                        <Table>
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell width="25%">
                                                        {smallScreenLayout
                                                            ? t(
                                                                  'event.competition.execution.match.startNumber.short',
                                                              )
                                                            : t(
                                                                  'event.competition.execution.match.startNumber.startNumber',
                                                              )}
                                                    </TableCell>
                                                    <TableCell width="75%">
                                                        {t(
                                                            'event.competition.execution.match.team',
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {editMatchFields.map((value, fieldIndex) => {
                                                    const team = selectedEditMatch.teams.find(
                                                        val =>
                                                            val.registrationId ===
                                                            value.registrationId,
                                                    )!

                                                    return (
                                                        <TableRow key={value.id}>
                                                            <TableCell width="25%">
                                                                <FormInputNumber
                                                                    name={`teams[${fieldIndex}.startNumber`}
                                                                    required
                                                                    min={1}
                                                                    integer
                                                                />
                                                            </TableCell>
                                                            <TableCell width="75%">
                                                                <Typography>
                                                                    {team.actualClubName ??
                                                                        team.clubName}
                                                                </Typography>
                                                                <Typography
                                                                    color={'textSecondary'}
                                                                    variant={'body2'}>
                                                                    {teamDetailLine(
                                                                        t(
                                                                            'event.competition.registration.teamNumber.label',
                                                                            {
                                                                                number: team.teamNumber,
                                                                            },
                                                                        ),
                                                                        team.name,
                                                                    )}
                                                                </Typography>
                                                                <Typography
                                                                    color={'textSecondary'}
                                                                    variant={'body2'}>
                                                                    {team.namedParticipants
                                                                        .map(np =>
                                                                            np.participants
                                                                                .map(
                                                                                    p =>
                                                                                        `${p.firstName} ${p.lastName}`,
                                                                                )
                                                                                .join(', '),
                                                                        )
                                                                        .join(', ')}
                                                                </Typography>
                                                            </TableCell>
                                                        </TableRow>
                                                    )
                                                })}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                </Box>
                            </CompetitionExecutionMatchDialog>
                        )}
                    </FormContainer>
                </Box>
            </BaseDialog>
            <MatchResultUploadDialog
                open={showMatchResultImportConfigDialog}
                onClose={closeMatchResultImportConfigDialog}
                onSuccess={async file => handleUploadMatchResults(resultImportMatch!, file)}
            />
        </Box>
    ) : connection === 'error' ? (
        // Nie etwas angekommen: Hier gibt es keinen letzten guten Stand zu halten, also sagt es
        // die Seite deutlich statt endlos zu drehen.
        <ErrorState
            message={t('event.competition.execution.progress.error')}
            onRetry={reloadProgress}
        />
    ) : (
        progressDtoPending && <LoadingState />
    )
}
export default CompetitionExecution
