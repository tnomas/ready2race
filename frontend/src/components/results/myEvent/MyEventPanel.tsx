import {
    simultaneousStarts,
    startInterval,
    personalStarts,
    compareStarts,
    shiftDirection,
} from './personalStarts'
import {formatClockTimeWithSeconds} from '@components/event/info/athleteBoard/common'
import {Fragment, useCallback, useEffect, useState} from 'react'
import {Alert, Box, Button, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {getMyEvent, getMyEventLinked} from '@api/sdk.gen.ts'
import {MyEventDto} from '@api/types.gen.ts'
import Throbber from '@components/Throbber.tsx'
import {
    activeCodeForEvent,
    codesForEvent,
    forgetMyEventCode,
    MyEventCode,
    rememberMyEventDisplayName,
} from '@utils/myEventStorage.ts'
import {usePolledEndpoint} from '@utils/usePolledEndpoint.ts'
import {blockOrder, MyEventBlock, nothingToShow} from './myEventOrder.ts'
import {showDayHeadings} from './myEventDays.ts'
import {MyEventMatchList, MyEventResultList, MyEventUnscheduledList} from './MyEventMatchList.tsx'
import {MyEventPersonSwitcher} from './MyEventPersonSwitcher.tsx'
import {MyEventRequirements} from './MyEventRequirements.tsx'
import EventNoticeBanner from '@components/eventNotice/EventNoticeBanner.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {useLocation} from '@tanstack/react-router'
import {ButtonLink} from '@components/ui'
import {MyEventEmpty} from './MyEventEmpty.tsx'

function useStartInterval() {
    const {t} = useTranslation()
    return (seconds: number) =>
        startInterval(seconds, {
            hours: t('event.info.athleteBoard.hoursUnit'),
            minutes: t('event.info.athleteBoard.minutesUnit'),
            seconds: t('event.info.athleteBoard.secondsUnit'),
        })
}

function StartChanges({upcoming, stale}: {upcoming: MyEventDto['upcoming']; stale: boolean}) {
    const {t, i18n} = useTranslation()
    const interval = useStartInterval()
    const [baseline, setBaseline] = useState(() => new Map<string, string>())
    useEffect(() => {
        if (!stale) setBaseline(previous => compareStarts(previous, upcoming).baseline)
    }, [upcoming, stale])
    if (stale) return null
    const {changes} = compareStarts(baseline, upcoming)
    if (!changes.length) return null
    const format = new Intl.DateTimeFormat(i18n.language, {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
    })
    return (
        <Alert severity="warning" role="status" sx={{overflowWrap: 'anywhere'}}>
            {changes.map(c => (
                <div key={c.id}>
                    <strong>
                        {t(`myEvent.${shiftDirection(c.before, c.after)}`)}{' '}
                        {interval((Date.parse(c.after) - Date.parse(c.before)) / 1000)}
                    </strong>
                    {' · '}
                    {t('myEvent.changedStart', {
                        name: c.name,
                        before: format.format(new Date(c.before)),
                        after: format.format(new Date(c.after)),
                    })}
                </div>
            ))}
            <Button
                color="inherit"
                sx={{minHeight: 44}}
                onClick={() => setBaseline(compareStarts(new Map(), upcoming).baseline)}>
                {t('myEvent.dismissChanges')}
            </Button>
        </Alert>
    )
}

const FALLBACK_INTERVAL_SECONDS = 15

const BlockHeading = ({title}: {title: string}) => (
    <Typography variant="subtitle2" component="h3" color="text.secondary" sx={{mb: 0.75}}>
        {title}
    </Typography>
)

/**
 * Wer die Person ausweist: der Code am Band (ohne Anmeldung, im Gerätespeicher gemerkt) oder die
 * Verbindung Person–Konto des angemeldeten Kontos (ADR-0129, `?person=`).
 */
type MyEventSource = {kind: 'code'; qrCode: string} | {kind: 'person'; participantId: string}

type MyEventContentProps = {
    eventId: string
    source: MyEventSource
    onDisplayName?: (qrCode: string, displayName: string) => void
    onForget?: (qrCode: string) => void
}

/**
 * Der Abruf hängt an einer eigenen Komponente, damit der Takt bei einem Personenwechsel
 * vollständig neu beginnt (der Aufrufer setzt `key`) und damit der Haken gar nicht erst
 * läuft, solange kein Code hinterlegt ist.
 */
const MyEventContent = ({eventId, source, onDisplayName, onForget}: MyEventContentProps) => {
    const interval = useStartInterval()
    const {t, i18n} = useTranslation()
    const sourceKey = source.kind === 'code' ? source.qrCode : source.participantId

    const {data, lastUpdated, notFound, initialLoad, loadFailed, stale} =
        usePolledEndpoint<MyEventDto>(
            signal =>
                source.kind === 'code'
                    ? getMyEvent({signal, path: {eventId, qrCode: source.qrCode}})
                    : getMyEventLinked({
                          signal,
                          path: {eventId, participantId: source.participantId},
                      }),
            d =>
                d.refreshIntervalSeconds > 0 ? d.refreshIntervalSeconds : FALLBACK_INTERVAL_SECONDS,
            [eventId, source.kind, sourceKey],
            // Push statt Takt, wo der Kanal steht: neue Ergebnisse erscheinen sofort, das
            // Polling wird zum Sicherheitsnetz gestreckt.
            {pushEventId: eventId},
        )

    const displayName = data?.displayName
    useEffect(() => {
        // Der Name kommt erst mit der Antwort. Zurückgeschrieben steht im Umschalter beim
        // nächsten Öffnen "Ilka Heller" statt eines Codefragments.
        if (displayName && source.kind === 'code') {
            onDisplayName?.(source.qrCode, displayName)
        }
    }, [displayName, source, onDisplayName])

    if (notFound) {
        if (source.kind === 'person') {
            // Nicht (mehr) verbunden oder nicht angemeldet: dieselbe Antwort wie ein unbekannter Code.
            return <Alert severity="warning">{t('personLink.myEvent.notLinked')}</Alert>
        }
        return (
            <Alert
                severity="warning"
                action={
                    <Button color="inherit" size="small" onClick={() => onForget?.(source.qrCode)}>
                        {t('myEvent.remove')}
                    </Button>
                }>
                {t('myEvent.notFound')}
            </Alert>
        )
    }

    if (!data) {
        // Vor dem ersten guten Stand ist "nichts gewusst" von "geladen, aber leer" zu
        // unterscheiden — sonst behauptet die Seite bei totem Backend, es stehe kein Lauf an.
        if (loadFailed && !initialLoad) {
            return <Alert severity="error">{t('event.info.athleteBoard.loadError')}</Alert>
        }
        return <Throbber />
    }

    const scheduled = [...data.running, ...data.upcoming]
    // Läuft der eigene Lauf bereits, ist er das, was oben stehen muss — sonst der nächste.
    const {highlight, live, follow} = personalStarts(data.running, data.upcoming, stale)
    const collisions = simultaneousStarts(data.upcoming, stale)
    const highlightTitle = highlight?.deregistered
        ? t('myEvent.deregistered')
        : live
          ? t('myEvent.running')
          : t('myEvent.next')
    // Einmal für die ganze Seite entschieden: Berühren die eigenen Einträge mehrere Tage,
    // bekommen Läufe wie Ergebnisse Datums-Zwischenüberschriften; an einer eintägigen
    // Veranstaltung bleibt alles unverändert schlank.
    const showDays = showDayHeadings(data)

    const renderBlock = (block: MyEventBlock) => {
        switch (block) {
            case 'requirementBanner':
                return <MyEventRequirements requirements={data.requirements} variant="banner" />
            case 'next':
                return highlight ? (
                    <Box>
                        <BlockHeading title={highlightTitle} />
                        <MyEventMatchList
                            matches={[highlight]}
                            serverTime={data.serverTime}
                            variant="next"
                        />
                        {follow && (follow.gapSeconds !== 0 || !collisions.length) && (
                            <Alert
                                sx={{mt: 1}}
                                role="note"
                                severity={follow.gapSeconds === 0 ? 'warning' : 'info'}>
                                {follow.gapSeconds === 0
                                    ? t('myEvent.simultaneous', {name: follow.name})
                                    : t('myEvent.follow', {
                                          name: follow.name,
                                          time: formatClockTimeWithSeconds(follow.time),
                                          gap: interval(follow.gapSeconds),
                                      })}
                            </Alert>
                        )}
                    </Box>
                ) : null
            case 'matches':
                // Ob dieser Block überhaupt erscheint, entscheidet blockOrder: erst ab zwei
                // anstehenden Läufen trägt der Tagesplan mehr als die Karte darüber.
                return (
                    <Box>
                        <BlockHeading title={t('myEvent.matches')} />
                        <MyEventMatchList
                            matches={scheduled}
                            serverTime={data.serverTime}
                            variant="list"
                            highlightedMatchId={highlight?.matchId}
                            showDays={showDays}
                        />
                    </Box>
                )
            case 'results':
                return data.results.length > 0 ? (
                    <Box>
                        <BlockHeading title={t('myEvent.results')} />
                        <MyEventResultList
                            results={data.results}
                            eventId={eventId}
                            showDays={showDays}
                        />
                    </Box>
                ) : null
            case 'unscheduled':
                return data.unscheduled.length > 0 ? (
                    <Box>
                        <BlockHeading title={t('myEvent.unscheduled')} />
                        <MyEventUnscheduledList registrations={data.unscheduled} />
                    </Box>
                ) : null
            case 'material':
                return data.materialRegistrations.length > 0 ? (
                    <Box>
                        <BlockHeading title={t('myEvent.material.title')} />
                        <MyEventUnscheduledList registrations={data.materialRegistrations} />
                    </Box>
                ) : null
            case 'requirements':
                return data.requirements.length > 0 ? (
                    <Box>
                        <BlockHeading title={t('myEvent.requirements')} />
                        <MyEventRequirements requirements={data.requirements} variant="list" />
                    </Box>
                ) : null
        }
    }

    return (
        <Stack gap={{xs: 1.5, sm: 2}} sx={{minWidth: 0, overflowWrap: 'anywhere'}}>
            {/* Der veranstaltungsweite Hinweis (z.B. Wetterwarnung) kommt eingebettet mit dem
                ohnehin laufenden Poll — ganz oben, noch vor dem eigenen Namen. */}
            <EventNoticeBanner notice={data.notice} />
            <Stack
                direction="row"
                justifyContent="space-between"
                alignItems="baseline"
                columnGap={1}
                rowGap={0.5}
                flexWrap="wrap">
                <Box sx={{minWidth: 0}}>
                    <Typography variant="h6" sx={{fontWeight: 700}}>
                        {data.displayName}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                        {[data.clubName, data.eventName].filter(Boolean).join(' | ')}
                    </Typography>
                </Box>
                {lastUpdated && (
                    <Typography variant="caption" color={stale ? 'warning.main' : 'text.secondary'}>
                        {t('event.info.athleteBoard.asOf', {
                            time: new Date(data.serverTime).toLocaleTimeString(undefined, {
                                hour: '2-digit',
                                minute: '2-digit',
                            }),
                        })}
                        {stale ? ` — ${t('event.info.athleteBoard.stale')}` : ''}
                    </Typography>
                )}
            </Stack>

            {collisions.length > 0 && (
                <Alert severity="warning" role="status" sx={{overflowWrap: 'anywhere'}}>
                    <strong>{t('myEvent.parallelStarts')}</strong>
                    {collisions.map(([time, runs]) => (
                        <Box key={time} sx={{mt: 1}}>
                            <Typography variant="subtitle2">
                                {new Date(time).toLocaleString(i18n.language)}
                            </Typography>
                            <Box component="ul" sx={{m: 0, pl: 2.5}}>
                                {runs.map(run => (
                                    <li key={run.matchId}>
                                        {[run.competitionName, run.roundName, run.matchName]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </li>
                                ))}
                            </Box>
                        </Box>
                    ))}
                </Alert>
            )}
            <StartChanges upcoming={data.upcoming} stale={stale} />
            {/* Steht überhaupt nichts an und ist auch nichts gelaufen, trägt eine ruhige
                Leermeldung die ganze Ansicht — der Satz gehört nicht unter eine Überschrift,
                die das Gegenteil behauptet. Etwaige Bedingungen stehen darunter weiter. */}
            {nothingToShow(data) && (
                <Typography color="text.secondary">{t('myEvent.noMatches')}</Typography>
            )}

            {/* Leere Blöcke fallen ganz weg, damit der Abstand zwischen den sichtbaren
                Blöcken gleich bleibt. */}
            {blockOrder(data).map(block => {
                const content = renderBlock(block)
                return content ? <Fragment key={block}>{content}</Fragment> : null
            })}
        </Stack>
    )
}

/**
 * Das persönliche Dashboard „Mein Event": über den QR-Code am Band ohne Anmeldung geöffnet.
 * Der Code steht nur im Gerätespeicher, nie in der Adresszeile.
 */
export const MyEventPanel = ({eventId, personId}: {eventId: string; personId?: string}) => {
    const {t} = useTranslation()
    const user = useUser()
    const routerLocation = useLocation()

    const [codes, setCodes] = useState<MyEventCode[]>(() => codesForEvent(eventId))
    // Der Umschalter zeigt die Codes in ihrer stabilen Speicherreihenfolge; welche Person
    // beim Öffnen erscheint, entscheidet dagegen der Zeitpunkt des letzten Scans. Wer gerade
    // das Band des zweiten Kindes gescannt hat, landet damit auch bei diesem Kind.
    const [activeQrCode, setActiveQrCode] = useState<string | null>(
        () => activeCodeForEvent(eventId)?.qrCode ?? null,
    )

    useEffect(() => {
        setCodes(codesForEvent(eventId))
        setActiveQrCode(activeCodeForEvent(eventId)?.qrCode ?? null)
    }, [eventId])

    const handleDisplayName = useCallback(
        (qrCode: string, displayName: string) => {
            const known = codesForEvent(eventId).find(c => c.qrCode === qrCode)
            if (known?.displayName === displayName) {
                // Ohne diesen Abbruch schriebe jeder Abruf denselben Namen erneut in den
                // Speicher und stieße eine neue Darstellung an.
                return
            }
            // Nur der Name wird ergänzt: Position und Zeitstempel bleiben, sonst sortierte
            // sich der Umschalter eine Sekunde nach dem Öffnen unter dem Finger um.
            rememberMyEventDisplayName(qrCode, displayName)
            setCodes(codesForEvent(eventId))
        },
        [eventId],
    )

    const handleRemove = useCallback(
        (qrCode: string) => {
            forgetMyEventCode(qrCode)
            setCodes(codesForEvent(eventId))
            setActiveQrCode(current =>
                current === qrCode ? (activeCodeForEvent(eventId)?.qrCode ?? null) : current,
            )
        },
        [eventId],
    )

    if (personId !== undefined) {
        // „Mein Event“ über die Verbindung Person–Konto: nur angemeldet; ohne Sitzung führt der Weg zur
        // Anmeldung und zurück.
        return (
            <Box sx={{p: 1}}>
                {user.loggedIn ? (
                    <MyEventContent
                        key={JSON.stringify([eventId, 'person', personId])}
                        eventId={eventId}
                        source={{kind: 'person', participantId: personId}}
                    />
                ) : (
                    <Alert
                        severity="info"
                        action={
                            <ButtonLink
                                to="/login"
                                search={{redirect: routerLocation.href}}
                                color="inherit"
                                size="small">
                                {t('personLink.myEvent.login')}
                            </ButtonLink>
                        }>
                        {t('personLink.myEvent.loginHint')}
                    </Alert>
                )}
            </Box>
        )
    }

    if (activeQrCode === null) {
        // Der Reiter erscheint auch ohne hinterlegten Code — sonst erfährt niemand von der
        // Funktion, und die Bänder erklären sich nicht von selbst. Statt einer knappen
        // Warnleiste steht hier ein freundlicher Leerzustand, der den einzigen echten Weg
        // beschreibt: den QR-Code auf dem Teilnehmerband scannen. Eine manuelle Code-Eingabe
        // gibt es bewusst nicht, also verspricht der Text auch keine. Darunter der Weg über das
        // verbundene Konto (siehe MyEventEmpty).
        return <MyEventEmpty eventId={eventId} />
    }

    return (
        <Box sx={{p: 1}}>
            <MyEventPersonSwitcher
                codes={codes}
                activeQrCode={activeQrCode}
                onSelect={setActiveQrCode}
                onRemove={handleRemove}
            />
            <MyEventContent
                key={JSON.stringify([eventId, 'code', activeQrCode])}
                eventId={eventId}
                source={{kind: 'code', qrCode: activeQrCode}}
                onDisplayName={handleDisplayName}
                onForget={handleRemove}
            />
        </Box>
    )
}
