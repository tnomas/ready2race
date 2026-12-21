import {useEffect, useRef, useState} from 'react'
import {useLocation, useNavigate, useRouter} from '@tanstack/react-router'
import {
    Alert,
    Badge,
    BottomNavigation,
    BottomNavigationAction,
    Box,
    Button,
    Chip,
    IconButton,
    Paper,
    Stack,
    Typography,
    useMediaQuery,
    useTheme,
} from '@mui/material'
import LiveTvIcon from '@mui/icons-material/LiveTv'
import FormatListNumberedIcon from '@mui/icons-material/FormatListNumbered'
import {ArrowBack} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {format} from 'date-fns'
import {
    addLiveDashboardTeamNote,
    clearMatchClarification,
    deleteLiveDashboardTeamNote,
    finishLiveDashboardMatch,
    reopenLiveDashboardMatch,
    getEventTimingConfig,
    getLiveDashboard,
    resumeRaceClockerAutoPull,
    setMatchClarification,
    skipScheduleSlot,
    startLiveDashboardMatch,
} from '@api/sdk.gen.ts'
import {LiveDashboardDto} from '@api/types.gen.ts'
import {useFetch, useFeedback} from '@utils/hooks.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {updateLiveDashboardGlobal} from '@authorization/privileges.ts'
import LiveDashboardTeamDialog from '@components/event/liveDashboard/LiveDashboardTeamDialog.tsx'
import ClarificationDialog from '@components/event/liveDashboard/ClarificationDialog.tsx'
import EventNoticeBanner from '@components/eventNotice/EventNoticeBanner.tsx'
import RefreshCountdown from '@components/event/liveDashboard/RefreshCountdown.tsx'
import {fromOf, settingsSectionLink} from './eventSettingsPageLogic.ts'
import {useShortLabels} from '@components/event/shortLabels.ts'
import {
    DASHBOARD_COMPACT_KEY,
    DASHBOARD_SHOW_CHECKS_KEY,
    DASHBOARD_FOLLOW_CURRENT_KEY,
    DASHBOARD_FONT_SCALE_KEY,
    DASHBOARD_HIDE_FINISHED_KEY,
    DASHBOARD_NOTE_PREVIEW_KEY,
    DASHBOARD_ONLY_TODAY_KEY,
    DASHBOARD_SHOW_CREW_KEY,
    DASHBOARD_SHOW_MATERIAL_KEY,
    dashboardCompetitionFilterKey,
    useDeviceChoice,
    useDeviceFlag,
    useDeviceList,
} from '@components/event/deviceSettings.ts'
import {
    LiveColumn,
    LiveDashboardActions,
    MatchListColumn,
} from '@components/event/liveDashboard/LiveDashboardColumns.tsx'
import {
    buildLiveDashboardTimeline,
    centeredScrollTop,
    clarificationMatches,
    DASHBOARD_FONT_SCALES,
    dashboardCrew,
    dashboardEntryDomId,
    dashboardEntryDomIdCandidates,
    dashboardScope,
    dashboardTypographySizes,
    filterMatchesByCompetitions,
    filterPendingSlotsByCompetitions,
    filterTimelineEntriesForDay,
    FOLLOW_MANUAL_IDLE_MS,
    followTargetMatchId,
    hideFinishedTimelineEntries,
    LiveDashboardTab,
    liveMatches,
    nextUpEntry,
    scrollContainerOf,
    storedPollInterval,
} from '@components/event/liveDashboard/common.ts'
import ScheduleTimelineIndicator from '@components/event/schedule/ScheduleTimelineIndicator.tsx'
import {
    dashboardEntriesForDay,
    resolveDashboardDay,
} from '@components/event/schedule/timelineIndicator.ts'
import {MatchResultStatus} from '@utils/matchResultStatus.ts'
import {
    LiveDashboardApiError,
    liveDashboardErrorKey,
} from '@components/event/liveDashboard/liveDashboardError.ts'
import {readCachedRead, writeCachedRead} from '@pwa/readCache.ts'
import {describeStale} from '@components/event/liveDashboard/staleState.ts'
import {
    blockedReason,
    current as currentFinished,
    FinishedEntry,
    readFinished,
    withBlocked,
    withFinished,
    withoutFinished,
    writeFinished,
} from '@components/event/liveDashboard/lastFinished.ts'
import {useDocumentTitle} from '@utils/useDocumentTitle.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {roundMatchLabel} from '@utils/roundMatchLabel.ts'
import {useEventName} from './useEventName.ts'
import {useMatchCall} from '@components/event/match/useMatchCall.ts'
import {ErrorState, LoadingState} from '@components/ui'
import {stretchedPollMs} from '@utils/eventChange/eventChangePush.ts'
import {useEventChangeSocket} from '@utils/eventChange/useEventChangeSocket.ts'

/** The dashboard payload carries no server clock of its own (unlike the athlete board), so the
 * now-marker ticks off the local clock every 30s - plenty for a position on a day-long axis. */
const isLiveDashboardApiError = (error: unknown): error is LiveDashboardApiError =>
    typeof error === 'object' && error !== null && 'message' in error

const useLocalClock = (intervalMs: number): Date => {
    const [now, setNow] = useState(() => new Date())
    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), intervalMs)
        return () => window.clearInterval(id)
    }, [intervalMs])
    return now
}

/**
 * Ob der Abruf die Crew je Boot mitbestellen soll. Beobachtet wird die Fensterbreite, entschieden
 * wird in `dashboardCrew` — die Schwelle steht als reine Funktion in `common.ts` und ist dort ohne
 * Rendering geprüft. Gehalten wird nur der Schalter, nicht die Breite: ein Zustandswechsel je
 * gezogenem Pixel würde die Seite grundlos neu bauen.
 */
const useCrewRequested = (): boolean => {
    const [requested, setRequested] = useState(() => dashboardCrew(window.innerWidth))
    useEffect(() => {
        const onResize = () => setRequested(dashboardCrew(window.innerWidth))
        window.addEventListener('resize', onResize)
        return () => window.removeEventListener('resize', onResize)
    }, [])
    return requested
}

/**
 * Fährt eine Karte sanft in die Mitte ihrer Spalte — geteilt zwischen dem Klick auf den
 * Zeitstrahl und „Folge dem aktuellen Lauf". Breit scrollt gezielt nur die Spalte (siehe
 * scrollContainerOf in common.ts und den Scroll-Sprung-Fix dort), schmal ist das Fenster der
 * einzige Scroller und scrollIntoView tut genau das Gewollte.
 */
const centerCardInColumn = (el: HTMLElement): void => {
    const container = scrollContainerOf(el)
    if (container) {
        // Nur die Spalte scrollen: scrollIntoView nähme alle scrollbaren Vorfahren mit, also
        // auch das Fenster — Kopfzeile und Zeitstrahl rutschten dabei aus dem Bild (der
        // gemeldete Sprung des Zeitplans nach dem Klick). Deshalb die Mitte selbst rechnen
        // und gezielt einen einzigen Container fahren.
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
}
export type LiveDashboardPageProps = {
    eventId: string
    /**
     * Legt den zuletzt geladenen Stand auf dem Gerät ab und zeigt ihn ohne Verbindung weiter.
     *
     * Nur die Helfer-App schaltet das ein. Am Arbeitsplatzrechner der Verwaltung hätte es keinen
     * Nutzen, würde aber dauerhaft Teilnehmerdaten mit Klarnamen dort ablegen - die Abwägung in
     * der Spezifikation stützt sich ausdrücklich auf den Betrieb am Steg.
     */
    cacheReads?: boolean
    /**
     * Zeigt links in der Kopfzeile einen Zurück-Pfeil zum fachlichen Elternteil. Die Helfer-App
     * braucht ihn, weil in der installierten PWA (standalone, ohne Browser-Leiste) der
     * Browser-Zurück-Knopf fehlt und man sonst im Dashboard festsäße (beobachtet am 10.08.2026);
     * die Verwaltung führt damit zurück in den Betrieb der Veranstaltung (`?tab=betrieb`).
     * Ohne `onBack` bleibt die Kopfzeile ohne Pfeil.
     */
    onBack?: () => void
}

const LiveDashboardPage = ({eventId, cacheReads = false, onBack}: LiveDashboardPageProps) => {
    const {t} = useTranslation()
    useDocumentTitle(t('event.liveDashboard.title'))
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const user = useUser()
    const theme = useTheme()
    const mayControl = user.checkPrivilege(updateLiveDashboardGlobal)
    const now = useLocalClock(30_000)
    // Ab hier ist Platz für beide Ansichten nebeneinander, der Umschalter entfällt. Derselbe Bruch,
    // an dem RootLayout von Drawer auf feste Seitenleiste wechselt.
    const wide = useMediaQuery(theme.breakpoints.up('md'))

    const [tab, setTab] = useState<LiveDashboardTab>('live')
    const [pollIntervalMs] = useState(storedPollInterval)
    // Geteilt mit dem Zeitplan-Tab (siehe shortLabels.ts); hier startet es in der Kurzform.
    const [shortLabels] = useShortLabels(true)
    // Geräte-lokal (siehe deviceSettings.ts): dichtere Karten und kleinere Schrift — eine dezente
    // CSS-Stufe für kleine Bildschirme am Steg, umgeschaltet unter Einstellungen › Dieses Gerät.
    const [compact] = useDeviceFlag(DASHBOARD_COMPACT_KEY)
    // Die Fokus-Einstellungen (12.08.2026): dieselben Schlüssel schreibt „Dieses Gerät“, das
    // Fenster-Ereignis der deviceSettings hält beide Seiten synchron. Voreinstellungen wie dort.
    const [competitionFilter] = useDeviceList(dashboardCompetitionFilterKey(eventId))
    const [onlyToday] = useDeviceFlag(DASHBOARD_ONLY_TODAY_KEY, true)
    const [hideFinished] = useDeviceFlag(DASHBOARD_HIDE_FINISHED_KEY, false)
    const [followCurrent] = useDeviceFlag(DASHBOARD_FOLLOW_CURRENT_KEY, false)
    // Der Detailgrad der Bootszeilen — als Bündel an die Karten durchgereicht.
    const [notePreview] = useDeviceFlag(DASHBOARD_NOTE_PREVIEW_KEY, true)
    const [showCrewDetails] = useDeviceFlag(DASHBOARD_SHOW_CREW_KEY, true)
    const [showChecks] = useDeviceFlag(DASHBOARD_SHOW_CHECKS_KEY, true)
    const [showMaterial] = useDeviceFlag(DASHBOARD_SHOW_MATERIAL_KEY, false)
    const detail = {notePreview, showCrew: showCrewDetails, showChecks, showMaterial}
    // Lesbarkeit: dreistufige Schriftgröße NEBEN dem Kompaktmodus — beide landen im selben
    // Karten-Wrapper und verrechnen sich dort (siehe dashboardTypographySizes).
    const [fontScale] = useDeviceChoice(DASHBOARD_FONT_SCALE_KEY, 'normal', DASHBOARD_FONT_SCALES)
    // „Dieses Gerät" des Schiedsrichters steht auf der Einstellungsseite (Spec 4.2); die Werte
    // liegen im Browser und werden beim Öffnen des Dashboards gelesen.
    const navigate = useNavigate()
    const router = useRouter()
    const here = useLocation()
    const openDeviceSettings = () =>
        void navigate({
            ...settingsSectionLink(eventId, 'device'),
            search: {from: fromOf(here.href, router.basepath)},
        })
    const cacheUserId = user.loggedIn ? user.id : ''
    // Einmal lesen, dreifach verwenden: Der Startwert aller drei Zustände kommt aus demselben
    // Eintrag, und der useState-Initialisierer läuft nur beim ersten Rendern.
    const [cachedStart] = useState(() =>
        cacheReads ? readCachedRead<LiveDashboardDto>('dashboard', cacheUserId, eventId) : null,
    )
    const [dashboard, setDashboard] = useState<LiveDashboardDto | null>(
        cachedStart?.payload ?? null,
    )
    // In REGATTABUERO läuft "Lauf beenden" ausschließlich über den Zeitplan-Tab (siehe
    // EventSchedule.tsx) - der Button verschwindet hier dafür, das Notfall-Override
    // (onSetActivated) bleibt unabhängig vom Modus verfügbar.
    const mayFinish = mayControl && dashboard?.chainProgressionMode !== 'REGATTABUERO'
    const [lastUpdated, setLastUpdated] = useState<Date | null>(
        cachedStart ? new Date(cachedStart.fetchedAt) : null,
    )
    // Ein Stand aus dem Cache gilt bis zum ersten erfolgreichen Abruf als veraltet - sonst
    // stünden die Aktionen auf Daten von vorhin offen.
    const [stale, setStale] = useState(cachedStart !== null)
    const [liveChanged, setLiveChanged] = useState(false)
    const [selectedTeamRef, setSelectedTeamRef] = useState<{
        matchId: string
        teamId: string
    } | null>(null)
    // Der Dialog selbst sitzt auf Seitenebene (wie die Team-Details oben) — die Karte reicht nur
    // die matchId nach oben, der Grund wird erst hier abgefragt.
    const [clarifyMatchId, setClarifyMatchId] = useState<string | null>(null)
    // Läufe, für die gerade eine Handlung unterwegs ist: deren Karte sperrt ihre Knöpfe, bis die
    // Antwort da ist (Schutz gegen den doppelten Tipper am Steg).
    const [busyMatchIds, setBusyMatchIds] = useState<ReadonlySet<string>>(() => new Set())
    const busySetter = (matchId: string) => (busy: boolean) =>
        setBusyMatchIds(previous => {
            const next = new Set(previous)
            if (busy) next.add(matchId)
            else next.delete(matchId)
            return next
        })
    const eventName = useEventName(eventId)
    const runningIdsRef = useRef<string | null>(null)
    const tabRef = useRef<LiveDashboardTab>('live')
    const wideRef = useRef(wide)
    /** Stand der letzten Antwort; spart den Rumpf, solange sich nichts geändert hat. */
    const etagRef = useRef<string | null>(null)

    const scope = dashboardScope(wide, tab)
    // Anders als `scope` räumt ein Wechsel hier nichts auf: der ETag ist der Fingerabdruck des
    // serialisierten Datensatzes (siehe respondETagged), und mit der Crew darin ist er ein anderer —
    // der nächste Abruf bringt den Rumpf von selbst. Bis er da ist, zeigen die Karten weiter
    // Stufe 2 (siehe teamShowsCrew), statt für eine bloße Ergänzung leer zu werden.
    const crew = useCrewRequested()

    // Der andere Umfang hat einen anderen Stand: ETag und Daten des bisherigen gelten für ihn
    // nicht, sonst stünde kurz die Live-Auswahl als Gesamtliste da. Am Umschalter hing das früher
    // allein — beim Überschreiten der Breite (Fenster gezogen, Tablet gedreht) gibt es den Klick
    // aber nicht.
    // Beim ersten Rendern darf das nicht greifen: Dort steht der Startwert aus dem Lese-Cache,
    // und ein useEffect läuft auch beim Montieren. Ohne diese Sperre wäre der zwischengespeicherte
    // Stand eine Renderphase später wieder weg - offline dauerhaft, online als roter Fehlerblitz
    // bei jedem Öffnen.
    const scopeRef = useRef(scope)
    useEffect(() => {
        if (scopeRef.current === scope) {
            return
        }
        scopeRef.current = scope
        setDashboard(null)
        etagRef.current = null
    }, [scope])

    // Breit ist "Live" immer sichtbar, der Hinweispunkt am Umschalter hätte nichts zu melden.
    useEffect(() => {
        wideRef.current = wide
        if (wide) {
            setLiveChanged(false)
        }
    }, [wide])

    // Push-Kanal der Veranstaltung: gemeldete Änderungen laden das Dashboard sofort (der Hook
    // entprellt Schübe). Der Reload hängt an einer Ref, weil dashboardData erst unterhalb
    // entsteht — der Hook ruft ohnehin stets die neueste Fassung.
    const reloadDashboardRef = useRef<() => void>(() => {})
    const {connected: pushConnected} = useEventChangeSocket(eventId, () =>
        reloadDashboardRef.current(),
    )
    // Solange der Kanal steht, wird der eingestellte Takt zum trägen Sicherheitsnetz gestreckt;
    // reißt er ab, gilt unverändert der eingestellte Takt. Der Wert steht auch in den deps: ein
    // Verbindungswechsel lädt einmal neu und stellt dabei den Wecker um.
    const effectivePollMs = stretchedPollMs(pollIntervalMs, pushConnected)

    const dashboardData = useFetch(
        signal =>
            getLiveDashboard({
                signal,
                path: {eventId},
                query: {scope, crew},
                // Unverändert? Dann antwortet der Server mit 304 und ohne Rumpf. 'no-store' hält
                // den Browser-Cache aus der Bedingung heraus, sonst beantwortet er sie selbst.
                headers: etagRef.current ? {'If-None-Match': etagRef.current} : undefined,
                cache: 'no-store',
            }),
        {
            autoReloadInterval: effectivePollMs,
            deps: [eventId, effectivePollMs, scope, crew],
            onResponse: ({data, response}) => {
                if (response.status === 304) {
                    setLastUpdated(new Date())
                    setStale(false)
                    return
                }
                if (data !== undefined) {
                    etagRef.current = response.headers.get('ETag')
                    setDashboard(data)
                    if (cacheReads) {
                        writeCachedRead('dashboard', cacheUserId, eventId, data)
                    }
                    setLastUpdated(new Date())
                    setStale(false)
                    // Auch ein Lauf, der neu auf sein Beenden wartet, ist eine Änderung im
                    // Live-Tab und soll den Hinweispunkt setzen.
                    const ids = liveMatches(data.matches)
                        .map(m => m.matchId)
                        .join(',')
                    if (
                        runningIdsRef.current !== null &&
                        ids !== runningIdsRef.current &&
                        !wideRef.current &&
                        tabRef.current !== 'live'
                    ) {
                        setLiveChanged(true)
                    }
                    runningIdsRef.current = ids
                } else {
                    setStale(true)
                }
            },
            onPanic: () => {
                setStale(true)
            },
        },
    )
    reloadDashboardRef.current = dashboardData.reload

    /**
     * Ob RaceClocker den Start dieser Veranstaltung ohnehin selbst meldet — daran hängt allein der
     * Hinweis am „Läuft"-Knopf, nicht der Knopf selbst. Einmal geladen, nicht im Abruftakt: die
     * Einstellung ändert sich am Renntag nicht.
     *
     * Scheitert der Abruf (die Zeitnahme-Voreinstellung verlangt `ReadEventGlobal`, und das hat
     * nicht jede Schiedsrichter-Rolle), bleibt der Hinweis weg. Das ist die richtige Richtung: ein
     * fehlender Hinweis kostet einen überflüssigen Klick, ein falscher ließe jemanden auf eine
     * Automatik warten, die es nicht gibt.
     */
    const timingConfigData = useFetch(signal => getEventTimingConfig({signal, path: {eventId}}), {
        deps: [eventId],
    })
    const raceClockerAutoPull =
        timingConfigData.data?.autoPull === true &&
        timingConfigData.data.timingSystem === 'RACECLOCKER'

    // Der Wettkampf-Filter (leer = alle) wirkt auf BEIDE Spalten und auf den Zeitstrahl — was er
    // versteckt, soll nirgends anklickbar bleiben. Die Auswahl unter „Dieses Gerät“ kommt aus den
    // UNgefilterten Läufen, sonst ließe sich eine getroffene Wahl nie wieder erweitern.
    const allMatches = dashboard?.matches ?? []
    const allPendingSlots = dashboard?.pendingSlots ?? []
    const filteredMatches = filterMatchesByCompetitions(allMatches, competitionFilter)
    const pendingSlots = filterPendingSlotsByCompetitions(
        allPendingSlots,
        allMatches,
        competitionFilter,
    )

    // Der Live-Tab zeigt, was jetzt eine Handlung verlangt: die laufenden Läufe UND die, die
    // vollständig gewertet auf ihr Beenden warten (siehe liveMatches / selectForScope im Backend).
    const currentMatches = liveMatches(filteredMatches)
    // Läufe mit laufendem Einspruch — eigener, eingeklappter Abschnitt unter der Live-Spalte
    // (siehe ClarificationSection); isLiveMatch schließt sie bewusst aus currentMatches aus.
    const matchesInClarification = clarificationMatches(filteredMatches)
    const nextUpcoming = filteredMatches.find(m => m.state === 'UPCOMING')
    const scheduledMatches = filteredMatches.filter(m => m.state !== 'UNSCHEDULED')
    const unscheduledMatches = filteredMatches.filter(m => m.state === 'UNSCHEDULED')
    // "Als Nächstes" ist das chronologisch nächste Ding überhaupt — das kann auch ein noch nicht
    // gesetzter Slot vor dem nächsten echten Lauf sein, solange dessen Startzeit nicht längst
    // vorbei ist (siehe nextUpEntry).
    const nextEntry = nextUpEntry(nextUpcoming, pendingSlots, now)

    // Kompakter "wo stehen wir gerade"-Balken über den Listen: ein Tag, ausgewählt über den
    // ersten laufenden bzw. nächsten anstehenden Eintrag (Fallback: heute).
    const indicatorDay = resolveDashboardDay(filteredMatches, pendingSlots, now)
    const indicatorEntries = dashboardEntriesForDay(filteredMatches, pendingSlots, indicatorDay)

    // Zeitplan-Ansicht: geplante/laufende/beendete Läufe und wartende Slots gemeinsam nach
    // Startzeit, damit ein Platzhalter genau zwischen seinen Nachbarn auftaucht. Darüber die
    // beiden Fokus-Filter der Läufe-Spalte: „Nur heute" beschneidet auf den Tag des
    // Zeitstrahl-Indikators (nicht wörtlich auf heute — am Vorabend einer Regatta wäre die
    // Spalte sonst leer, obwohl der Indikator schon den Renntag zeigt), „Beendete ausblenden"
    // behält die zwei jüngsten als Kontext.
    const fullTimeline = buildLiveDashboardTimeline(scheduledMatches, pendingSlots)
    const dayTimeline = onlyToday
        ? filterTimelineEntriesForDay(fullTimeline, indicatorDay)
        : fullTimeline
    const scheduledTimeline = hideFinished ? hideFinishedTimelineEntries(dayTimeline) : dayTimeline

    const scrollToTimelineEntry = (id: string) => {
        const el = dashboardEntryDomIdCandidates(id)
            .map(domId => document.getElementById(domId))
            .find(found => found !== null)
        if (!el) {
            return
        }
        centerCardInColumn(el)
        el.animate(
            [{backgroundColor: theme.palette.action.selected}, {backgroundColor: 'transparent'}],
            {duration: 1200, easing: 'ease-out'},
        )
    }

    // --- „Folge dem aktuellen Lauf" (12.08.2026) -----------------------------------------------
    // Exakt das Muster der Tagesprogramm-Kachel (BoardMatchListElement): sanft nachführen, aber
    // 30 Sekunden Ruhe nach jeder Hand-Interaktion — wer gerade selbst liest, soll nicht vom
    // nächsten Datenupdate weggezogen werden. Interaktion wird über Eingabe-Events erkannt, nicht
    // über das scroll-Event, das auch unser eigenes programmatisches Scrollen feuern würde.
    const lastManualScrollRef = useRef(0)
    const markManualScroll = () => {
        lastManualScrollRef.current = Date.now()
    }
    // Gefolgt wird dem, was in der Läufe-Spalte tatsächlich steht (nach allen Filtern):
    // der laufende Lauf, sonst der nächste anstehende.
    const followTargetId = followCurrent
        ? followTargetMatchId(scheduledTimeline.flatMap(e => (e.kind === 'match' ? [e.match] : [])))
        : null
    useEffect(() => {
        if (followTargetId == null) {
            return
        }
        if (Date.now() - lastManualScrollRef.current < FOLLOW_MANUAL_IDLE_MS) {
            return
        }
        // Nur die Läufe-Spalte: breit ist die Live-Spalte ohnehin dauerhaft im Blick, schmal
        // existiert die Karte nur im Läufe-Tab — fehlt sie (Live-Tab), passiert schlicht nichts.
        const el = document.getElementById(dashboardEntryDomId(followTargetId, 'list'))
        if (el) {
            centerCardInColumn(el)
        }
        // lastUpdated gehört bewusst in die Abhängigkeiten: „bei Datenupdates" nachführen heißt,
        // auch nach einem Update ohne Zielwechsel wieder zu zentrieren (etwa wenn oberhalb Karten
        // gewachsen sind) — die 30-Sekunden-Pause schützt die lesende Hand.
    }, [followTargetId, lastUpdated])

    const selectedTeam = selectedTeamRef
        ? (dashboard?.matches
              .find(m => m.matchId === selectedTeamRef.matchId)
              ?.teams.find(team => team.teamId === selectedTeamRef.teamId) ?? null)
        : null

    useEffect(() => {
        if (selectedTeam === null && dashboard !== null && selectedTeamRef !== null) {
            setSelectedTeamRef(null)
        }
    }, [selectedTeam, dashboard, selectedTeamRef])

    const handleTeamClick = (matchId: string, teamId: string) =>
        setSelectedTeamRef({matchId, teamId})

    /**
     * Fehlerton der Schreibaktionen: Funkloch und Fachfehler getrennt — am Steg ist „keine
     * Verbindung" die häufigere Ursache und verlangt etwas anderes (warten, nicht neu tippen).
     */
    const reportControlError = (error: unknown) => {
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
            return
        }
        const reasonKey = isLiveDashboardApiError(error) ? liveDashboardErrorKey(error) : undefined
        feedback.error(t(reasonKey ?? 'event.liveDashboard.control.error'))
    }

    const matchLabel = (matchId: string) => {
        const match = allMatches.find(m => m.matchId === matchId)
        return match
            ? [
                  match.competitionIdentifier,
                  match.competitionShortName ?? match.competitionName,
                  // „Finale“, nicht „Finale · Finale“: Die Rundenanlage nennt Läufe oft nach der Runde.
                  roundMatchLabel(match.roundName, match.matchName),
              ]
                  .filter(Boolean)
                  .join(' · ')
            : ''
    }

    // Die zuletzt hier beendeten Läufe: Ein beendeter Lauf verlässt die Ansicht, „Wieder öffnen“
    // (ADR-0138) braucht deshalb einen Ort. Im Sitzungsspeicher, damit ein Neuladen sie behält.
    const [lastFinished, setLastFinished] = useState<FinishedEntry[]>(() =>
        readFinished(eventId, Date.now()),
    )
    const updateLastFinished = (change: (entries: FinishedEntry[]) => FinishedEntry[]) =>
        setLastFinished(prev => {
            const next = change(prev)
            writeFinished(eventId, next)
            return next
        })

    const handleFinish = async (matchId: string, openResults: MatchResultStatus | null) => {
        const label = matchLabel(matchId)
        const {error} = await runRequest(busySetter(matchId), () =>
            finishLiveDashboardMatch({
                path: {eventId, matchId},
                query: openResults ? {openResults} : undefined,
            }),
        )
        if (error) {
            // Der haeufigste Fall am Steg ist gar keine Stoerung: die Veranstaltung laeuft im
            // Modus REGATTABUERO, dort beendet das Buero ueber den Zeitplan.
            reportControlError(error)
        } else {
            feedback.success(t('event.liveDashboard.control.finished'))
            const finishedAtMillis = Date.now()
            updateLastFinished(entries =>
                withFinished(entries, {matchId, label, finishedAtMillis}, finishedAtMillis),
            )
        }
        dashboardData.reload()
    }

    /**
     * „Wieder öffnen“: nimmt das Beenden mit demselben Recht zurück (ADR-0138). Lehnt der Server
     * dauerhaft ab (die nächste Runde steht schon, oder hier beendet nur das Regattabüro), bleibt
     * der Eintrag stehen und sagt, wer jetzt helfen kann - ein zweiter Versuch ändert daran nichts.
     */
    const [reopening, setReopening] = useState<string | null>(null)
    const handleReopen = async (matchId: string) => {
        const {error} = await runRequest(
            busy => setReopening(busy ? matchId : null),
            () => reopenLiveDashboardMatch({path: {eventId, matchId}}),
        )
        if (error) {
            const blocked = isLiveDashboardApiError(error)
                ? blockedReason(error.errorCode)
                : undefined
            if (blocked) updateLastFinished(entries => withBlocked(entries, matchId, blocked))
            else reportControlError(error)
        } else {
            feedback.success(t('event.liveDashboard.control.reopen.done'))
            updateLastFinished(entries => withoutFinished(entries, matchId))
        }
        dashboardData.reload()
    }

    // Aufrufen und Zurücknehmen: dieselbe Handlung wie im Renntag des Regattabüros und in der
    // Durchführung (useMatchCall, ADR-0114), hier über den Weg des Dashboards (UPDATE
    // LIVE_DASHBOARD).
    const matchCall = useMatchCall(eventId, 'referee', () => dashboardData.reload(), busySetter)
    const handleSetActivated = async (matchId: string, activated: boolean) => {
        const match = allMatches.find(m => m.matchId === matchId)
        const target = {
            matchId,
            competitionId: match?.competitionId,
            label: matchLabel(matchId),
        }
        if (activated) await matchCall.call(target)
        else matchCall.uncall(target)
    }

    /**
     * „Läuft": stellt fest, dass das Rennen unterwegs ist. Der Endpunkt ist idempotent und setzt
     * nur den Ist-Start — eine Zeitnahme löst er nicht aus.
     */
    const handleMarkStarted = async (matchId: string) => {
        const {error} = await runRequest(busySetter(matchId), () =>
            startLiveDashboardMatch({path: {eventId, matchId}}),
        )
        if (error) {
            reportControlError(error)
        }
        dashboardData.reload()
    }

    /**
     * Setzt den Lauf in Klärung. Der Grund kommt aus dem Dialog und ist Pflicht — der Knopf dort
     * ist ohne Text deaktiviert, der Server lehnt ihn zusätzlich ab. Liefert, ob der Server
     * angenommen hat; der Dialog bleibt sonst mit dem Text offen.
     */
    const handleClarify = async (matchId: string, reason: string): Promise<boolean> => {
        const {error} = await runRequest(busySetter(matchId), () =>
            setMatchClarification({path: {eventId, matchId}, body: {reason}}),
        )
        if (error) {
            reportControlError(error)
        }
        dashboardData.reload()
        return !error
    }

    /** Hebt die Klärung auf; der Lauf ist danach wieder das, was er vorher war. */
    const handleResolveClarification = async (matchId: string) => {
        const {error} = await runRequest(busySetter(matchId), () =>
            clearMatchClarification({path: {eventId, matchId}}),
        )
        if (error) {
            reportControlError(error)
        }
        dashboardData.reload()
    }

    /**
     * Gibt den automatischen RaceClocker-Abruf wieder frei. Der Knopf gehört hierher, weil das
     * Deaktivieren eines Laufs die Automatik pausiert und im Dashboard deaktiviert wird — im
     * Durchführungs-Tab käme der Schiedsrichter am Steg nicht vorbei.
     */
    const handleResumeAutoPull = async (matchId: string, competitionId: string) => {
        const {error} = await runRequest(busySetter(matchId), () =>
            resumeRaceClockerAutoPull({
                path: {eventId, competitionId, competitionMatchId: matchId},
            }),
        )
        if (error) {
            reportControlError(error)
        } else {
            feedback.success(t('event.competition.execution.results.raceclocker.poll.resumed'))
        }
        dashboardData.reload()
    }

    /**
     * Notiz an ein Boot hängen - Kommunikation zwischen Schiedsrichtern, keine Wertung. Der
     * Dialog wartet auf das Promise, bevor er sein Eingabefeld leert; der anschließende Reload
     * bringt die neue Notiz über den Poll in team.notes.
     */
    const handleAddNote = async (matchId: string, teamId: string, note: string) => {
        const {error} = await runRequest(undefined, () =>
            addLiveDashboardTeamNote({
                path: {eventId, matchId, teamId},
                body: {note},
            }),
        )
        if (error) {
            feedback.error(
                t(
                    isRequestNetworkError(error)
                        ? 'common.error.network'
                        : 'event.liveDashboard.notes.error',
                ),
            )
        }
        dashboardData.reload()
    }

    const handleDeleteNote = async (matchId: string, teamId: string, noteId: string) => {
        const {error} = await runRequest(undefined, () =>
            deleteLiveDashboardTeamNote({
                path: {eventId, matchId, teamId, noteId},
            }),
        )
        if (error) {
            feedback.error(
                t(
                    isRequestNetworkError(error)
                        ? 'common.error.network'
                        : 'event.liveDashboard.notes.deleteError',
                ),
            )
        }
        dashboardData.reload()
    }

    const handleSkipSlot = (slotId: string, label: string, time: string) => {
        confirmAction(
            async () => {
                const {error} = await runRequest(undefined, () =>
                    skipScheduleSlot({path: {eventId, slotId}}),
                )
                if (error) {
                    feedback.error(
                        t(
                            isRequestNetworkError(error)
                                ? 'common.error.network'
                                : 'common.error.unexpected',
                        ),
                    )
                }
                dashboardData.reload()
            },
            {
                content: t('event.schedule.skipConfirm', {label, time}),
                okText: t('event.schedule.skip'),
            },
        )
    }

    const staleState = describeStale(lastUpdated?.getTime() ?? null, stale, now.getTime())
    const connectionState: 'live' | 'polling' | 'offline' = stale
        ? 'offline'
        : pushConnected
          ? 'live'
          : 'polling'
    // Null im Normalzustand — der Wrapper unten spannt dann gar keine CSS-Regeln auf.
    const typographySizes = dashboardTypographySizes(compact, fontScale)

    const actions: LiveDashboardActions = {
        onTeamClick: handleTeamClick,
        // Bei veraltetem Stand entfallen alle fünf schreibenden Handlungen: Die Karten blenden
        // ihre Knöpfe aus, sobald der Handler `undefined` ist. Niemand soll einen Lauf auf
        // Grundlage von Daten starten oder beenden, die aus dem Gerätespeicher stammen.
        onFinish: mayFinish && !staleState.actionsLocked ? handleFinish : undefined,
        onSetActivated: mayControl && !staleState.actionsLocked ? handleSetActivated : undefined,
        onMarkStarted: mayControl && !staleState.actionsLocked ? handleMarkStarted : undefined,
        onResumeAutoPull:
            mayControl && !staleState.actionsLocked ? handleResumeAutoPull : undefined,
        onSkipSlot: mayControl && !staleState.actionsLocked ? handleSkipSlot : undefined,
        // Kein Handler, sondern ein Kennzeichen der Veranstaltung - bleibt unabhängig vom Stand.
        raceClockerAutoPull,
        onResolveClarification:
            mayControl && !staleState.actionsLocked ? handleResolveClarification : undefined,
        // Öffnet nur den Dialog (wie onTeamClick für die Team-Details) — den Grund erfragt der
        // Dialog auf dieser Seite und schickt ihn selbst über handleClarify ab.
        onClarifyClick: mayControl && !staleState.actionsLocked ? setClarifyMatchId : undefined,
        busyMatchIds,
    }

    const liveColumn = (
        <LiveColumn
            currentMatches={currentMatches}
            nextEntry={nextEntry}
            loaded={dashboard !== null}
            actions={actions}
            shortLabels={shortLabels}
            detail={detail}
            clarificationMatches={matchesInClarification}
        />
    )
    const matchListColumn = (
        <MatchListColumn
            scheduledTimeline={scheduledTimeline}
            unscheduledMatches={unscheduledMatches}
            // Bewusst gegen die UNgefilterten Daten: „Keine Läufe vorhanden" ist eine Aussage
            // über die Veranstaltung — eine leere Ansicht wegen Filtern erklärt der Chip oben.
            empty={
                dashboard !== null && dashboard.matches.length === 0 && allPendingSlots.length === 0
            }
            actions={actions}
            shortLabels={shortLabels}
            detail={detail}
        />
    )

    return (
        <Box
            sx={{
                // Platz für die fixierte Leiste — die gibt es nur schmal.
                pb: {xs: 9, md: 0},
                // width + maxWidth statt nur maxWidth: das Layout setzt die Seite als
                // Flex-Kind ein, das sonst mit seinem Inhalt über den Viewport wächst
                width: '100%',
                maxWidth: {xs: 700, md: 1400},
                mx: 'auto',
                minWidth: 0,
                // Schmal fängt das ausreißende Inhalte ab. Breit muss es weg: overflow macht diese
                // Box zum Scroll-Container und die klebende Live-Spalte darin wirkungslos.
                overflowX: {xs: 'hidden', md: 'visible'},
            }}>
            <Stack spacing={2} sx={{px: 1, py: 2, minWidth: 0}}>
                {/*
                    Kopfzeile des Arbeitsplatzes (13.11.2026): wo bin ich (Titel + Veranstaltung),
                    wie frisch ist der Stand (Verbindungs-Chip in Worten, Uhrzeit, Ring) und die
                    Einstellungen. Zurück-Pfeil und Zahnrad in Steg-Größe (48 px).
                */}
                <Stack direction="row" alignItems="center" spacing={1} sx={{minWidth: 0}}>
                    {/* Ohne onBack bleibt die Kopfzeile ohne Pfeil (siehe Prop). */}
                    {onBack && (
                        <IconButton
                            onClick={onBack}
                            aria-label={t('common.back')}
                            sx={{flexShrink: 0, width: 48, height: 48, cursor: 'pointer'}}>
                            <ArrowBack />
                        </IconButton>
                    )}
                    <Box sx={{minWidth: 0, flex: 1}}>
                        <Typography
                            component="h1"
                            variant="subtitle1"
                            fontWeight={700}
                            noWrap
                            sx={{lineHeight: 1.2, mb: 0.25}}>
                            {t('event.liveDashboard.title')}
                        </Typography>
                        {/* Zweite Zeile: Verbindung und Veranstaltung — so behält der Titel
                            auch am Telefon seine volle Breite. */}
                        <Stack direction="row" spacing={1} alignItems="center" sx={{minWidth: 0}}>
                            {/* Verbindung in Worten statt nur als Ring: am Steg muss man ohne
                                Nachdenken sehen, ob die Anzeige lebt. Abgeleitet aus genau den
                                Werten, die auch Takt und Sperre steuern (stale, Push-Kanal). */}
                            <Chip
                                size="small"
                                variant={connectionState === 'offline' ? 'filled' : 'outlined'}
                                color={connectionState === 'offline' ? 'error' : 'default'}
                                label={
                                    connectionState === 'live'
                                        ? t('event.liveDashboard.connection.live')
                                        : connectionState === 'offline'
                                          ? t('event.liveDashboard.connection.offline')
                                          : t('event.liveDashboard.connection.polling', {
                                                seconds: Math.round(effectivePollMs / 1000),
                                            })
                                }
                                sx={{
                                    fontWeight: 700,
                                    ...(connectionState === 'live'
                                        ? {color: 'success.dark', borderColor: 'success.dark'}
                                        : {}),
                                }}
                            />
                            {eventName && (
                                <Typography
                                    variant="caption"
                                    noWrap
                                    sx={{minWidth: 0, color: 'grey.700'}}>
                                    {eventName}
                                </Typography>
                            )}
                        </Stack>
                    </Box>
                    <Stack
                        direction="row"
                        spacing={0.5}
                        alignItems="center"
                        flexShrink={0}
                        sx={{
                            '& .MuiIconButton-root': {width: 48, height: 48},
                        }}>
                        {/* Die gefilterte Ansicht muss erkennbar sein, damit am Renntag niemand
                            Läufe „verliert": Solange der Wettkampf-Filter greift, steht das hier
                            als Chip in der Kopfzeile — der Klick führt nach Einstellungen › Dieses Gerät. */}
                        {competitionFilter.length > 0 && (
                            <Chip
                                size="small"
                                color="info"
                                variant="outlined"
                                label={t('event.liveDashboard.settings.competitionFilter.chip', {
                                    count: competitionFilter.length,
                                })}
                                onClick={openDeviceSettings}
                                sx={{cursor: 'pointer'}}
                            />
                        )}
                        {lastUpdated && (
                            <Typography
                                variant="caption"
                                noWrap
                                sx={{color: 'grey.700', display: {xs: 'none', sm: 'block'}}}>
                                {format(lastUpdated, t('format.timeWithSeconds'))}
                            </Typography>
                        )}
                        {/* Nur noch Anzeige — den Takt wählt man unter Einstellungen › Dieses Gerät.
                            Der Ring zeigt den WIRKSAMEN Takt: mit stehendem Push-Kanal den
                            gestreckten Sicherheitstakt (Aktualisierungen kommen dann gepusht,
                            meist lange bevor der Ring leerläuft). */}
                        <RefreshCountdown intervalMs={effectivePollMs} lastUpdated={lastUpdated} />
                    </Stack>
                </Stack>
                {/* Der veranstaltungsweite Hinweis (z.B. Wetterwarnung) — er hängt am selben
                    Poll wie das Dashboard und erscheint damit ohne Neuladen. */}
                <EventNoticeBanner notice={dashboard?.notice} />
                {mayFinish &&
                    currentFinished(lastFinished, now.getTime()).map(entry => (
                        <Alert
                            key={entry.matchId}
                            severity={entry.blocked ? 'warning' : 'info'}
                            onClose={() =>
                                updateLastFinished(entries =>
                                    withoutFinished(entries, entry.matchId),
                                )
                            }
                            action={
                                entry.blocked ? undefined : (
                                    <Button
                                        color="inherit"
                                        disabled={
                                            reopening === entry.matchId || staleState.actionsLocked
                                        }
                                        onClick={() => void handleReopen(entry.matchId)}
                                        sx={{minHeight: 48, fontWeight: 700, whiteSpace: 'nowrap'}}>
                                        {t('event.liveDashboard.control.reopen.action')}
                                    </Button>
                                )
                            }>
                            {entry.blocked === 'NEXT_ROUND'
                                ? t('event.liveDashboard.control.reopen.blockedNextRound', {
                                      match: entry.label,
                                  })
                                : entry.blocked === 'OFFICE'
                                  ? t('event.liveDashboard.control.reopen.blockedOffice', {
                                        match: entry.label,
                                    })
                                  : t('event.liveDashboard.control.reopen.offer', {
                                        match: entry.label,
                                        time: format(
                                            new Date(entry.finishedAtMillis),
                                            t('format.time'),
                                        ),
                                    })}
                        </Alert>
                    ))}
                {staleState.show && dashboard && (
                    <Alert severity="warning">
                        {staleState.fromCache && lastUpdated
                            ? t('event.liveDashboard.staleSince', {
                                  time: format(lastUpdated, t('format.datetime')),
                              })
                            : t('event.liveDashboard.staleWarning')}
                    </Alert>
                )}
                {stale && !dashboard && (
                    <ErrorState
                        message={t('event.liveDashboard.loadError')}
                        onRetry={dashboardData.reload}
                    />
                )}
                {!dashboard && !stale && <LoadingState variant="section" />}
                {dashboard && indicatorEntries.length > 0 && (
                    <ScheduleTimelineIndicator
                        entries={indicatorEntries}
                        now={now}
                        onEntryClick={scrollToTimelineEntry}
                        // Kompakt: über den Karten ist der Zeitstrahl Orientierung, nicht
                        // Hauptfläche — flachere Spuren, keine Block-Kürzel (siehe Props).
                        density={'compact'}
                    />
                )}
                {/* Kompakt und Schriftgröße sind eine reine CSS-Stufe über den Karten: Kompakt
                    verdichtet das Karten-Padding, und die Schriftgrößen der drei Typography-
                    Varianten kommen fertig verrechnet aus dashboardTypographySizes — Kompakt
                    liefert die kleineren Basen, die Schriftstufe den Faktor darauf, „kompakt +
                    groß" funktioniert also zusammen statt sich auszuschließen. Die Karten selbst
                    wissen davon nichts — ihre Zeilenlogik (Container-Queries, Spalten) bleibt
                    unangetastet.
                    Die drei Eingabe-Events pausieren das automatische Nachführen („Folge dem
                    aktuellen Lauf") — jedes Wischen, Scrollen oder Antippen in den Listen zählt
                    als „hier liest gerade jemand selbst". */}
                <Box
                    onWheel={markManualScroll}
                    onTouchStart={markManualScroll}
                    onPointerDown={markManualScroll}
                    sx={{
                        ...(compact
                            ? {'& .MuiCardContent-root': {p: 0.75, '&:last-child': {pb: 0.5}}}
                            : undefined),
                        ...(typographySizes
                            ? {
                                  '& .MuiTypography-subtitle1': {
                                      fontSize: typographySizes.subtitle1,
                                  },
                                  '& .MuiTypography-body2': {fontSize: typographySizes.body2},
                                  '& .MuiTypography-caption': {fontSize: typographySizes.caption},
                              }
                            : undefined),
                    }}>
                    {wide ? (
                        <Box
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
                                gap: 2,
                                alignItems: 'start',
                            }}>
                            {/* Der laufende Lauf bleibt im Blick, während nebenan durch die
                            Gesamtliste gescrollt wird. */}
                            <Stack
                                spacing={2}
                                sx={{
                                    minWidth: 0,
                                    position: 'sticky',
                                    top: 16,
                                    maxHeight: 'calc(100vh - 32px)',
                                    overflowY: 'auto',
                                }}>
                                <Typography variant="subtitle1" fontWeight={700}>
                                    {t('event.liveDashboard.tabs.live')}
                                </Typography>
                                {liveColumn}
                            </Stack>
                            {/* „Läufe" scrollt in sich selbst, statt die ganze Seite in die Länge zu
                            ziehen (Rückmeldung vom 10.08.2026) - der Überlauf greift erst, wenn die
                            Liste höher ist als das Fenster, kurze Listen stehen also ruhig. Die
                            Kopfzeile bleibt beim Scrollen oben. */}
                            <Stack
                                spacing={2}
                                sx={{
                                    minWidth: 0,
                                    position: 'sticky',
                                    top: 16,
                                    maxHeight: 'calc(100vh - 32px)',
                                    overflowY: 'auto',
                                }}>
                                <Typography
                                    variant="subtitle1"
                                    fontWeight={700}
                                    sx={{
                                        position: 'sticky',
                                        top: 0,
                                        bgcolor: 'background.default',
                                        zIndex: 1,
                                    }}>
                                    {t('event.liveDashboard.tabs.matches')}
                                </Typography>
                                {matchListColumn}
                            </Stack>
                        </Box>
                    ) : tab === 'live' ? (
                        liveColumn
                    ) : (
                        matchListColumn
                    )}
                </Box>
            </Stack>
            <LiveDashboardTeamDialog
                team={selectedTeam}
                matchId={selectedTeamRef?.matchId ?? null}
                eventId={eventId}
                onClose={() => setSelectedTeamRef(null)}
                onTrackingChanged={dashboardData.reload}
                // Dasselbe Muster wie die fünf Schreibaktionen oben: bei veraltetem Stand
                // entfallen die Handler, und der Dialog zeigt die Notizen nur noch an.
                onAddNote={mayControl && !staleState.actionsLocked ? handleAddNote : undefined}
                onDeleteNote={
                    mayControl && !staleState.actionsLocked ? handleDeleteNote : undefined
                }
            />
            <ClarificationDialog
                open={clarifyMatchId !== null}
                onClose={() => setClarifyMatchId(null)}
                onSubmit={async reason =>
                    clarifyMatchId !== null ? handleClarify(clarifyMatchId, reason) : false
                }
            />
            {/* Nur schmal: breit stehen beide Ansichten nebeneinander, eine über die ganze
                Fensterbreite geklebte Telefonleiste hätte dort nichts zu schalten. */}
            {!wide && (
                <Paper
                    sx={{position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 10}}
                    elevation={3}>
                    <BottomNavigation
                        showLabels
                        value={tab}
                        onChange={(_, newTab: LiveDashboardTab) => {
                            tabRef.current = newTab
                            setTab(newTab)
                            if (newTab === 'live') {
                                setLiveChanged(false)
                            }
                        }}>
                        <BottomNavigationAction
                            value="live"
                            label={t('event.liveDashboard.tabs.live')}
                            icon={
                                <Badge color="error" variant="dot" invisible={!liveChanged}>
                                    <LiveTvIcon />
                                </Badge>
                            }
                        />
                        <BottomNavigationAction
                            value="matches"
                            label={t('event.liveDashboard.tabs.matches')}
                            icon={<FormatListNumberedIcon />}
                        />
                    </BottomNavigation>
                </Paper>
            )}
        </Box>
    )
}

export default LiveDashboardPage
