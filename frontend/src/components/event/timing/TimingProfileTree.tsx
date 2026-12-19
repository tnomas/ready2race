import {ReactNode, useRef, useState} from 'react'
import {
    Alert,
    Box,
    Button,
    IconButton,
    MenuItem,
    Select,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material'
import {ChevronRight, ExpandMore, RestartAlt} from '@mui/icons-material'
import {Trans, useTranslation} from 'react-i18next'
import {
    getTimingProfileTree,
    resetTimingProfileAssignments,
    upsertTimingProfileAssignment,
} from '@api/sdk.gen.ts'
import {
    TimingProfileAssignmentRequest,
    TimingProfileOptionDto,
    TimingStartGrouping,
} from '@api/types.gen.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import Throbber from '@components/Throbber.tsx'
import InlineLink from '@components/InlineLink.tsx'
import {
    awaitReload,
    deviationCount,
    lockRow,
    optionLabel,
    profileLabel,
    releaseCovered,
    SavingRows,
    toggleExpanded,
    unlockRow,
} from './timingProfileTree.ts'
import WorkplaceWindowIcon from '@components/workplace/WorkplaceWindowIcon.tsx'
import {workplaceLinkProps} from '@components/workplace/workplaceWindow.ts'

type Props = {
    eventId: string
    /**
     * Gesetzt im Zeitnahme-Tab eines Wettkampfs: Der Baum zeigt dann nur diesen einen Ast. Die
     * Wurzelzeile entfällt — was von der Veranstaltung geerbt wird, steht als Hinweis darüber und
     * wird dort gepflegt, nicht hier.
     */
    competitionId?: string
}

/** Ein Select braucht einen Wert; null lässt sich nicht auswählen. Leer heißt „erbt“ bzw. „nicht gesetzt“. */
const INHERIT_VALUE = ''

/**
 * Der eine Ort, an dem Zeitnahmeprofile zugeordnet werden: Veranstaltung → Wettkampf → Runde →
 * Partie, vier Ebenen als aufklappbare Liste. Ein Profil ist das, womit gestoppt wird — bei
 * RaceClocker ein Rennen, bei der internen Zeitnahme ein Zeitnahmetyp; welche Art gilt, entscheidet
 * allein das Zeitnahme-System der Veranstaltung (`tree.kind`).
 *
 * Bewusst KEINE Tabelle: vier Ebenen mit unterschiedlicher Bedeutung passen nicht in eine
 * Tabellenzeile, die Einrückung trägt hier die Aussage.
 *
 * Was tatsächlich gilt (`effectiveProfile`), rechnet der Server. Die Oberfläche baut die Regel
 * nicht nach — sie zeigt nur, was er liefert, und speichert je Zeile sofort. Nach jeder Änderung
 * wird der ganze Baum neu geladen: nur so ziehen die geerbten Beschriftungen aller Ebenen darunter
 * nach, ohne dass hier eine zweite Auflösungslogik entstünde.
 */
const TimingProfileTree = ({eventId, competitionId}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()

    /**
     * Der Stempel der Ladung, die gerade gilt — zugleich der Auslöser fürs Neuladen. 0 ist der
     * erste Abruf, der noch keinen Schreibvorgang einschließt.
     */
    const [reloaded, setReloaded] = useState(0)
    /** Alles zugeklappt: die Wettkampfliste ist die erste Ebene, tiefer geht nur, wer hinschaut. */
    const [expanded, setExpanded] = useState<Set<string>>(new Set())
    /**
     * Zeilen, deren Speichern gerade läuft, je mit dem Stempel des Baums, auf den sie warten —
     * sperrt nur das Select der einen Zeile. Der Lebenszyklus steht als reine Logik in
     * `timingProfileTree.ts`.
     */
    const [saving, setSaving] = useState<SavingRows>(new Map())
    /**
     * Die Quelle der Stempel: streng steigend und in einem Ref, damit zwei Zeilen, die im selben
     * Rendervorgang fertig werden, nie denselben Stempel ziehen. Ein Zeitstempel taugte dafür
     * nicht — zwei Schreibvorgänge in derselben Millisekunde ergäben denselben Wert, und dann
     * bliebe `reloaded` sogar unverändert und der zweite Baum würde nie geholt.
     */
    const stampRef = useRef(0)

    const {data: tree, pending} = useFetch(
        signal => getTimingProfileTree({signal, path: {eventId}}),
        {
            onResponse: ({error}) => {
                if (error) feedback.error(t('common.error.unexpected'))
                // Erst mit dem neuen Baum fallen die Zeilensperren — sonst stünde die Zeile
                // zwischen Erfolgsmeldung und neuem Baum entsperrt mit ihrem ALTEN Wert da.
                //
                // `reloaded` ist hier der Stempel GENAU DIESER Ladung, nicht der neueste:
                // useFetch hält im Effekt die Options des Renders fest, in dem die Ladung
                // gestartet wurde. Deshalb löst eine Antwort nur die Zeilen, die sie auch
                // enthält — eine Zeile, die erst danach geschrieben hat, bleibt gesperrt, bis
                // ihr eigener Baum kommt. Auch eine Fehlerantwort löst, sonst bliebe die Zeile
                // für immer gesperrt.
                setSaving(prev => releaseCovered(prev, reloaded))
            },
            deps: [eventId, reloaded],
        },
    )

    /**
     * Schreibt eine Zeile und lädt danach den ganzen Baum neu. Die Sperre fällt im Fehlerfall
     * sofort, nach Erfolg erst mit dem Baum, der diesen Schreibvorgang enthält.
     */
    const write = (key: string, request: () => Promise<{error?: unknown}>, success: string) => {
        setSaving(prev => lockRow(prev, key))
        void (async () => {
            try {
                const {error} = await request()
                if (error) {
                    feedback.error(t('common.error.unexpected'))
                    setSaving(prev => unlockRow(prev, key))
                } else {
                    feedback.success(success)
                    // Erst den Stempel ziehen, dann anfordern: Die Zeile wartet damit genau auf
                    // die Ladung, die ihr Schreiben enthält, und nicht auf irgendeine.
                    const stamp = ++stampRef.current
                    setSaving(prev => awaitReload(prev, key, stamp))
                    setReloaded(stamp)
                }
            } catch {
                feedback.error(t('common.error.unexpected'))
                setSaving(prev => unlockRow(prev, key))
            }
        })()
    }

    const save = (
        key: string,
        path: Omit<TimingProfileAssignmentRequest, 'profile'>,
        value: string,
    ) =>
        write(
            key,
            () =>
                upsertTimingProfileAssignment({
                    path: {eventId},
                    // Leer heißt: den Eintrag abräumen — die Ebene erbt danach wieder.
                    body: {...path, profile: value === INHERIT_VALUE ? null : value},
                }),
            t('event.timing.profiles.saved'),
        )

    /**
     * Räumt alles UNTERHALB der Ebene ab; die Ebene selbst behält ihren Wert. Ohne `competition`
     * betrifft das die ganze Veranstaltung, mit `competition` nur dessen Runden und Partien —
     * die beiden Bestätigungstexte benennen deshalb ausdrücklich, was verschwindet.
     */
    const reset = (competition?: {competitionId: string; identifier: string; name: string}) =>
        confirmAction(
            () =>
                write(
                    'reset',
                    () =>
                        resetTimingProfileAssignments({
                            path: {eventId},
                            query: competition ? {competition: competition.competitionId} : {},
                        }),
                    t('event.timing.profiles.reset'),
                ),
            {
                content: competition
                    ? t('event.timing.profiles.resetConfirmCompetition', {
                          identifier: competition.identifier,
                          name: competition.name,
                      })
                    : t('event.timing.profiles.resetConfirmEvent'),
            },
        )

    if (pending && !tree) return <Throbber />
    if (!tree) return null

    const heading = (
        <Box>
            <Typography variant={'subtitle2'} gutterBottom>
                <Trans i18nKey={'event.timing.profiles.title'} />
            </Typography>
            {!competitionId && (
                <Typography variant={'body2'} color={'text.secondary'}>
                    <Trans
                        i18nKey={
                            tree.kind === 'RACE' || !tree.kind
                                ? 'event.timing.profiles.hint'
                                : 'event.timing.profiles.hintIntern'
                        }
                    />
                </Typography>
            )}
        </Box>
    )

    // Ohne RaceClocker und ohne interne Zeitnahme gibt es nichts zuzuordnen — dann steht hier der
    // Weg dorthin statt eines Baums aus leeren Zeilen.
    if (!tree.kind) {
        return (
            <Stack spacing={2}>
                {heading}
                <Alert variant={'outlined'} severity={'info'}>
                    <Trans i18nKey={'event.timing.profiles.noSystem'} />
                </Alert>
            </Stack>
        )
    }

    // Das System steht, aber es ist noch kein Rennen bzw. Zeitnahmetyp angelegt: Auswahlfelder
    // ohne Auswahl helfen niemandem, der Hinweis zeigt, wo sie herkommen.
    if (tree.options.length === 0) {
        return (
            <Stack spacing={2}>
                {heading}
                <Alert variant={'outlined'} severity={'info'}>
                    <Trans
                        i18nKey={
                            tree.kind === 'RACE'
                                ? 'event.timing.profiles.noRaces'
                                : 'event.timing.profiles.noOptions'
                        }
                    />
                </Alert>
            </Stack>
        )
    }

    const options: TimingProfileOptionDto[] = tree.options
    const competitions = competitionId
        ? tree.competitions.filter(c => c.competitionId === competitionId)
        : tree.competitions

    const startGroupingLabel = (grouping: TimingStartGrouping) =>
        t(`event.timing.modes.startGrouping.${grouping}`)
    const label = (profile: string | null | undefined) =>
        profileLabel(options, profile, startGroupingLabel)

    /**
     * „Erbt (…)“ mit dem Wert der Ebene DARÜBER — das ist es, was ohne eigenen Wert gilt.
     *
     * Die beiden Texte sind Alternativen, keine Bausteine: `inheritsNothing` ist selbst schon ein
     * vollständiges „Erbt (nichts gesetzt)“. Wer ihn in `inherit` einsetzt, bekommt
     * „Erbt (Erbt (nichts gesetzt))“ — genau das stand am 25.08.2026 in der laufenden Anwendung.
     */
    const inheritLabel = (inherited: string | null | undefined) => {
        const inheritedName = label(inherited)
        return inheritedName !== null
            ? t('event.timing.profiles.inherit', {profile: inheritedName})
            : t('event.timing.profiles.inheritsNothing')
    }

    const toggle = (id: string) => setExpanded(prev => toggleExpanded(prev, id))

    const profileSelect = (
        key: string,
        own: string | null | undefined,
        emptyLabel: string,
        path: Omit<TimingProfileAssignmentRequest, 'profile'>,
        /** Wofür das Feld gilt (Veranstaltung, Wettkampf, Runde, Partie) – sein zugänglicher Name. */
        target: string,
    ) => (
        <Select
            inputProps={{'aria-label': t('event.timing.profiles.selectFor', {name: target})}}
            size={'small'}
            displayEmpty
            fullWidth
            sx={{minWidth: 0}}
            value={own ?? INHERIT_VALUE}
            disabled={saving.has(key)}
            onChange={event => save(key, path, event.target.value)}>
            <MenuItem value={INHERIT_VALUE}>
                <em>{emptyLabel}</em>
            </MenuItem>
            {options.map(option => (
                <MenuItem key={option.id} value={option.id}>
                    {optionLabel(option, startGroupingLabel)}
                </MenuItem>
            ))}
        </Select>
    )

    /**
     * Eine Zeile des Baums: Einrückung, Aufklapp-Pfeil (oder Platzhalter), Beschriftung, Select,
     * Nachspann.
     *
     * Ein Raster mit festen Spalten, keine umbrechende Zeile: Die Auswahlfelder müssen
     * untereinander stehen, sonst liest sich die Liste nicht als Baum, sondern als Haufen — und
     * genau das passierte, solange die Beschriftung `flexGrow` hatte und die Zeile umbrechen
     * durfte. Ein langer Wettkampfname schob das Feld dann in die nächste Zeile.
     *
     * Die Einrückung sitzt INNERHALB der ersten Spalte (Abstand am Pfeil), damit die Spaltenkante
     * über alle vier Ebenen dieselbe bleibt. Zu lange Namen brechen in ihrer Zelle um, statt die
     * Spalte zu verbreitern (`minWidth: 0` — ohne das ignoriert ein Grid-Kind seine Grenze).
     */
    const row = (
        key: string,
        depth: number,
        text: string,
        control: ReactNode,
        expandableId?: string,
        after?: ReactNode,
    ) => (
        <Box
            key={key}
            sx={{
                display: 'grid',
                // Feste Breiten für Spalte 2 und 3, nicht `auto`: Jede Zeile ist ihr eigenes
                // Raster, und `auto` misst je Zeile ihren eigenen Inhalt. Eine Zeile mit dem
                // Zähler "N eigene Profile darunter" bekäme dann eine breitere dritte Spalte und
                // ihr Auswahlfeld stünde weiter links als das der Nachbarzeile. Mit festen
                // Breiten löst `1fr` in jeder Zeile denselben Wert auf — die Felder stehen
                // untereinander, unabhängig von Namenslänge und Nachspann.
                gridTemplateColumns: {
                    xs: 'minmax(0, 1fr) 92px',
                    sm: 'minmax(0, 1fr) 280px 180px',
                },
                columnGap: 1,
                alignItems: 'center',
                minHeight: 40,
            }}>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5,
                    minWidth: 0,
                    pl: depth * 3,
                }}>
                {expandableId ? (
                    <IconButton
                        size={'small'}
                        className={'cursor-pointer'}
                        aria-label={t('event.timing.profiles.toggle')}
                        onClick={() => toggle(expandableId)}>
                        {expanded.has(expandableId) ? (
                            <ExpandMore fontSize={'small'} />
                        ) : (
                            <ChevronRight fontSize={'small'} />
                        )}
                    </IconButton>
                ) : (
                    <Box sx={{width: 30, flexShrink: 0}} />
                )}
                <Typography variant={'body2'} sx={{minWidth: 0}}>
                    {text}
                </Typography>
            </Box>
            <Box sx={{minWidth: 0, gridColumn: {xs: '1 / -1', sm: 'auto'}}}>{control}</Box>
            <Box
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'flex-end',
                    gap: 1,
                    minHeight: 34,
                }}>
                {after}
            </Box>
        </Box>
    )

    // Der Sammelexport der Startlisten gruppiert je Wettkampf und ist blind für Zuordnungen an
    // einzelnen Partien. Ohne diesen Hinweis fällt das erst am Renntag auf.
    const anyMatchLevel = competitions.some(competition =>
        competition.rounds.some(round => round.matches.some(match => match.ownProfile)),
    )

    return (
        <Stack spacing={2}>
            {heading}

            {competitionId && (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('event.timing.profiles.fromEvent', {
                        profile: label(tree.ownProfile) ?? t('event.timing.profiles.unset'),
                    })}{' '}
                    <InlineLink
                        to={'/event/$eventId/timing/leitstand'}
                        params={{eventId}}
                        search={{setup: 'profiles'}}
                        {...workplaceLinkProps(eventId, 'leitstand')}>
                        <Trans i18nKey={'event.timing.profiles.fromEventLink'} />{' '}
                        <WorkplaceWindowIcon />
                    </InlineLink>
                </Typography>
            )}

            {anyMatchLevel && tree.kind === 'RACE' && (
                <Alert variant={'outlined'} severity={'info'}>
                    <Trans i18nKey={'event.timing.profiles.matchLevelExportHint'} />
                </Alert>
            )}

            {/* Der Sammelknopf nur in der Veranstaltungs-Ansicht: im Wettkampf-Tab macht der
                Knopf an der Wettkampfzeile schon genau dasselbe, zwei davon nebeneinander wären
                nur die Frage, welcher der gefährlichere ist. */}
            {!competitionId && (
                <Box>
                    <Button
                        size={'small'}
                        startIcon={<RestartAlt />}
                        className={'cursor-pointer'}
                        disabled={saving.has('reset')}
                        onClick={() => reset()}>
                        <Trans i18nKey={'event.timing.profiles.resetAll'} />
                    </Button>
                </Box>
            )}

            <Stack spacing={0}>
                {!competitionId &&
                    row(
                        'root',
                        0,
                        t('event.timing.profiles.event'),
                        profileSelect(
                            'root',
                            tree.ownProfile,
                            t('event.timing.profiles.unset'),
                            {
                                competition: null,
                                competitionSetupRound: null,
                                competitionSetupMatch: null,
                            },
                            t('event.timing.profiles.event'),
                        ),
                    )}

                {competitions.map(competition => {
                    const depth = competitionId ? 0 : 1
                    const deviations = deviationCount(competition)
                    const key = `competition:${competition.competitionId}`
                    return (
                        <Stack key={key} spacing={0}>
                            {row(
                                key,
                                depth,
                                `${competition.identifier} ${competition.name}`,
                                profileSelect(
                                    key,
                                    competition.ownProfile,
                                    inheritLabel(tree.ownProfile),
                                    {
                                        competition: competition.competitionId,
                                        competitionSetupRound: null,
                                        competitionSetupMatch: null,
                                    },
                                    `${competition.identifier} ${competition.name}`,
                                ),
                                competition.rounds.length > 0
                                    ? competition.competitionId
                                    : undefined,
                                <Stack direction={'row'} spacing={1} alignItems={'center'}>
                                    {deviations > 0 && (
                                        <Typography variant={'caption'} color={'text.secondary'}>
                                            {t('event.timing.profiles.deviations', {
                                                count: deviations,
                                            })}
                                        </Typography>
                                    )}
                                    <Tooltip
                                        title={t('event.timing.profiles.resetCompetition')}
                                        disableInteractive>
                                        <span>
                                            <IconButton
                                                size={'small'}
                                                className={'cursor-pointer'}
                                                aria-label={t(
                                                    'event.timing.profiles.resetCompetition',
                                                )}
                                                disabled={saving.has('reset')}
                                                onClick={() => reset(competition)}>
                                                <RestartAlt fontSize={'small'} />
                                            </IconButton>
                                        </span>
                                    </Tooltip>
                                </Stack>,
                            )}

                            {expanded.has(competition.competitionId) &&
                                competition.rounds.map(round => {
                                    const roundKey = `round:${round.roundId}`
                                    return (
                                        <Stack key={roundKey} spacing={0}>
                                            {row(
                                                roundKey,
                                                depth + 1,
                                                round.name,
                                                profileSelect(
                                                    roundKey,
                                                    round.ownProfile,
                                                    inheritLabel(competition.effectiveProfile),
                                                    {
                                                        competition: competition.competitionId,
                                                        competitionSetupRound: round.roundId,
                                                        competitionSetupMatch: null,
                                                    },
                                                    `${competition.identifier} ${competition.name} · ${round.name}`,
                                                ),
                                                round.matches.length > 0
                                                    ? round.roundId
                                                    : undefined,
                                            )}

                                            {expanded.has(round.roundId) &&
                                                round.matches.map(match => {
                                                    const matchKey = `match:${match.matchId}`
                                                    return row(
                                                        matchKey,
                                                        depth + 2,
                                                        match.name,
                                                        profileSelect(
                                                            matchKey,
                                                            match.ownProfile,
                                                            inheritLabel(round.effectiveProfile),
                                                            {
                                                                competition:
                                                                    competition.competitionId,
                                                                competitionSetupRound:
                                                                    round.roundId,
                                                                competitionSetupMatch:
                                                                    match.matchId,
                                                            },
                                                            `${competition.identifier} ${competition.name} · ${round.name} · ${match.name}`,
                                                        ),
                                                    )
                                                })}
                                        </Stack>
                                    )
                                })}
                        </Stack>
                    )
                })}

                {competitions.length === 0 && !competitionId && (
                    <Typography variant={'body2'} color={'text.secondary'} sx={{pl: 3}}>
                        <Trans i18nKey={'event.timing.profiles.noCompetitions'} />
                    </Typography>
                )}
            </Stack>
        </Stack>
    )
}

export default TimingProfileTree
