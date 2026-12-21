import {
    CreateSequenceRequest,
    TimingMatchDto,
    TimingMatchTeamDto,
    TimingModeDto,
    TimingStartGrouping,
} from '@api/types.gen.ts'
import {BoardMark} from '@components/timing/useTimingBoardState.ts'
import {parseServerLocalDateTime, serverZoneOffsetMs} from '@utils/timing/serverTime.ts'
import {roundMatchLabel} from '@utils/roundMatchLabel.ts'

/**
 * Reine Logik der Partie-orientierten Posten-Boards (Start und Ziel), herausgezogen aus den
 * Komponenten, damit sie ohne Netz und DOM testbar bleibt — dasselbe Muster wie
 * `sequenceDisplay.ts` für die Sequenz-Ansichten.
 */

/**
 * Startet die App Läufe dieses Zeitnahmetyps NICHT? Nicht jeder Lauf bekommt eine Sequenz: Wird
 * am Steg von Hand losgeschickt, gibt es kein Countdown-Fenster — und ein Board, das trotzdem
 * eines anbietet, lädt zum falschen Griff ein. Der manuelle Stempel bleibt der Weg.
 *
 * Ohne Zeitnahmetyp (null/undefined) ist die Antwort ausdrücklich `false`, also KEINE Sperre —
 * dieselbe Randentscheidung wie serverseitig in `TimingSequenceService.ensureStartSequenceAllowed`:
 * Die Vorgabe der Spalte ist „Startsequenz an", eine Partie ohne Typ hat also nie jemand gesperrt.
 * Eine Sperre, die im Zweifel sperrt, hielte am Renntag Läufe an, die niemand gesperrt hat.
 */
export function startSequenceOffByMode(mode: TimingModeDto | null | undefined): boolean {
    return mode != null && !mode.startSequenceEnabled
}

/**
 * Die Startsequenz-Anfrage aus dem aufgelösten Zeitnahmetyp einer Partie ableiten:
 * `intervalSeconds != null` heißt Zeitfahren → INTERVAL-Sequenz mit dem Intervall in
 * Millisekunden, sonst MASS (ein Start von Hand für alle). Der Countdown-Vorlauf des Typs wird
 * unverändert als `leadInMillis` übernommen; die Teams starten in Startnummern-Reihenfolge.
 *
 * Bereits gestartete Boote (Nachzügler-Fall: die erste Sequenz wurde abgebrochen, ein Teil der
 * Partie ist schon auf dem Wasser) werden weggelassen — sie erneut in den Countdown zu stellen,
 * erzeugte eine zweite Startmarke für ein Boot, das längst unterwegs ist.
 *
 * Ein Typ mit abgeschalteter Startsequenz ([startSequenceOffByMode]) liefert `undefined`: Diese
 * Funktion ist der einzige Weg, aus einem Zeitnahmetyp eine Sequenz-Anfrage zu machen, also trägt
 * sie die Regel selbst und baut nicht darauf, dass der Aufrufer seinen Knopf richtig gesperrt hat.
 * Die Zusicherung steht trotzdem auf dem Server (409) — ein Board ist ein Geräte-Token-Klient und
 * läuft womöglich mit einer Startliste weiter, die den umgestellten Typ noch nicht kennt.
 */
export function sequenceRequestFromMode(
    stationId: string,
    mode: TimingModeDto,
    teams: TimingMatchTeamDto[],
): CreateSequenceRequest | undefined {
    if (startSequenceOffByMode(mode)) return undefined
    const interval = mode.intervalSeconds ?? null
    return {
        station: stationId,
        mode: interval !== null ? 'INTERVAL' : 'MASS',
        intervalMillis: interval !== null ? interval * 1000 : undefined,
        leadInMillis: mode.leadInSeconds * 1000,
        teams: [...teams]
            .filter(team => !team.started)
            .sort((a, b) => a.startNumber - b.startNumber)
            .map(team => team.competitionMatchTeam),
    }
}

/**
 * Handwahl des Startpostens samt der Absicht, mit der geklickt wurde: Ein Klick auf eine OFFENE
 * Partie heißt „diese als Nächstes starten" — die Wahl verfällt, sobald die Partie nicht mehr
 * offen ist, damit der Fokus nach dem Start weiter von selbst vorrückt. Ein Klick auf eine
 * BEREITS GESTARTETE (oder fertige) Partie heißt dagegen „diese ansehen" ([pinned]) — sie
 * bleibt fokussiert, bis der Posten woanders hinklickt. Ohne die Unterscheidung war eine
 * gestartete Partie gar nicht mehr anklickbar: die Auswahl ließ nur OPEN durch, und der Klick
 * verpuffte wortlos (der Zielposten erlaubt die Handwahl längst, siehe `resolveFinishFocus`).
 */
export type StartSelection = {
    matchId: string
    /** Absicht „ansehen": die Partie war beim Klick schon nicht mehr offen. */
    pinned: boolean
}

/** Baut die Handwahl aus dem Klick — die Absicht ergibt sich aus dem Zustand der Partie. */
export function startSelectionFor(
    matches: TimingMatchDto[],
    matchId: string,
): StartSelection | undefined {
    const match = matches.find(entry => entry.competitionSetupMatch === matchId)
    if (match === undefined) return undefined
    return {matchId, pinned: match.progress !== 'OPEN'}
}

/**
 * Vorauswahl des Startpostens: die von Hand gewählte Partie bleibt gewählt, solange sie offen
 * ist (bzw. dauerhaft, wenn sie „angesehen" wird — [StartSelection.pinned]); sonst (oder ohne
 * Wahl) die erste offene Partie in gelieferter Reihenfolge — das ist das „Vorrücken" nach einem
 * Start, weil die gestartete Partie auf STARTING/STARTED springt und damit aus der Auswahl
 * fällt. Ohne offene Partie gibt es nichts mehr zu starten (undefined).
 */
export function resolveStartSelection(
    matches: TimingMatchDto[],
    selection: StartSelection | undefined,
): string | undefined {
    const selected = matches.find(
        match =>
            match.competitionSetupMatch === selection?.matchId &&
            (selection.pinned || match.progress === 'OPEN'),
    )
    if (selected !== undefined) return selected.competitionSetupMatch
    return matches.find(match => match.progress === 'OPEN')?.competitionSetupMatch
}

export type ExpectedFinishMatches = {
    /** Partien, deren Boote gerade erwartet werden: gestartet oder mitten im Startvorgang. */
    current: TimingMatchDto[]
    /**
     * Die nächste offene Partie als Vorschau — nur solange nichts auf dem Wasser ist, damit der
     * Zielposten zwischen zwei Läufen sieht, was als Nächstes kommt, ohne dass die Vorschau
     * neben einer laufenden Partie um Aufmerksamkeit konkurriert.
     */
    upcoming: TimingMatchDto | undefined
}

/**
 * Welche Partien der Zielposten anzeigen soll — siehe {@link ExpectedFinishMatches}. Die per
 * Klick fokussierte Partie [focusedId] kommt zusätzlich in die Arbeitsfläche, auch wenn sie noch
 * nicht auf dem Wasser ist (Zielzeiten ohne Start): ihre Boots-Knöpfe und Tasten müssen bedienbar
 * sein, bevor eine Startmarke existiert. Ist sie dabei, entfällt die Vorschau — die fokussierte
 * Partie IST dann die Fläche.
 */
export function expectedFinishMatches(
    matches: TimingMatchDto[],
    focusedId?: string,
): ExpectedFinishMatches {
    const current = matches.filter(
        match =>
            match.progress === 'STARTED' ||
            match.progress === 'STARTING' ||
            match.competitionSetupMatch === focusedId,
    )
    return {
        current,
        upcoming:
            current.length === 0 ? matches.find(match => match.progress === 'OPEN') : undefined,
    }
}

/**
 * Die Zeit, die am Zielposten als Nächstes zugeordnet werden will: die älteste unzugeordnete,
 * aktive, bereits gespeicherte Marke — Boote laufen in der Reihenfolge ein, in der gestempelt
 * wurde, also wird auch in dieser Reihenfolge zugeordnet. `skipped` sind bewusst vertagte
 * Marken (unbekanntes Boot): sie bleiben in der Liste, drängen sich aber nicht mehr auf.
 *
 * Noch nicht gespeicherte (`pending`) oder fehlgeschlagene (`failed`) Marken zählen nicht:
 * eine Zuordnung auf eine Marke, die der Server nicht kennt, kann nur fehlschlagen.
 *
 * `notBefore` (siehe `earliestRunningStart`): Eine Zeit von vor dem Start der laufenden Läufe kann
 * keinem ihrer Boote gehören. Sie bleibt in der Liste, wartet aber nicht mehr auf den nächsten
 * Boots-Druck – sonst hinge eine liegengebliebene Zeit eines früheren Laufs am ersten Boot, das
 * im nächsten angetippt wird.
 */
export function pendingAssignmentMark(
    marks: BoardMark[],
    skipped: Set<string>,
    notBefore?: number,
): BoardMark | undefined {
    return marks
        .filter(
            mark =>
                mark.status === 'ACTIVE' &&
                mark.assignedTeam == null &&
                !mark.pending &&
                !mark.failed &&
                !skipped.has(mark.id) &&
                (notBefore === undefined || mark.timestampMillis >= notBefore),
        )
        .sort((a, b) => a.timestampMillis - b.timestampMillis)[0]
}

/**
 * Der früheste Ist-Start unter den Läufen, die am Posten gerade erwartet werden, als Epoch-Millis;
 * `undefined`, wenn keiner von ihnen einen Ist-Start trägt (dann gibt es keine Grenze).
 */
export function earliestRunningStart(
    matches: Pick<TimingMatchDto, 'startedAt'>[],
    zoneOffsetMs: number | null = serverZoneOffsetMs(),
): number | undefined {
    const starts = matches
        .map(match =>
            match.startedAt ? parseServerLocalDateTime(match.startedAt, zoneOffsetMs) : NaN,
        )
        .filter(start => !Number.isNaN(start))
    return starts.length > 0 ? Math.min(...starts) : undefined
}

export type DayScheduleStatus = {
    kind: TimingMatchDto['progress']
    /** Boote mit Zielmarke — nur bei `STARTED` als „n/m im Ziel" angezeigt. */
    finished: number
    total: number
}

/**
 * Der Status einer Partie in der Tagesablauf-Spalte: offen / Sequenz läuft / gestartet (mit
 * „n/m im Ziel") / fertig. Nur eine dünne Ableitung über `progress` plus Ziel-Zählung — als Daten
 * statt Text, damit die Übersetzung in der Komponente bleibt.
 */
export function dayScheduleStatus(match: TimingMatchDto): DayScheduleStatus {
    return {
        kind: match.progress,
        finished: match.teams.filter(team => team.finished).length,
        total: match.teams.length,
    }
}

/**
 * Die kompakte Zeile der Tagesablauf-Spalte: Kennung (Rennnummer) plus Kürzel des Wettkampfs, wie
 * der Zeitplan sie in seiner Kurzform zeigt (`competitionTag`-Muster: "17 CM 4x+"), gefolgt von
 * Runde/Partie. Ohne gepflegtes Kürzel bleibt der volle Wettkampfname der Fallback — eine Zeile
 * ganz ohne Wettkampfangabe wäre in der Spalte unbrauchbar.
 */
export function compactScheduleTitle(match: {
    competitionIdentifier?: string | null
    competitionShortName?: string | null
    competitionName?: string | null
    roundName?: string | null
    matchName?: string | null
}): string {
    const competition = [
        match.competitionIdentifier,
        match.competitionShortName ?? match.competitionName,
    ]
        .filter(part => part != null && part !== '')
        .join(' ')
    const round = roundMatchLabel(match.roundName, match.matchName, ' ')
    return [competition, round].filter(part => part !== '').join(' · ')
}

export type ModeChipParts = {
    name: string
    /** null = Start von Hand (kein automatisches Intervall). */
    intervalSeconds: number | null
    startGrouping: TimingStartGrouping
}

/**
 * Die anzeigerelevanten Teile eines Zeitnahmetyps für den Chip an der Partie — als Daten statt
 * als fertiger Text, damit die Übersetzung in der Komponente bleibt und die Ableitung testbar ist.
 */
export function modeChipParts(mode: TimingModeDto): ModeChipParts {
    return {
        name: mode.name,
        intervalSeconds: mode.intervalSeconds ?? null,
        startGrouping: mode.startGrouping,
    }
}

export type DayScheduleGroup = {
    /** Lokaler Tagesschlüssel `YYYY-MM-DD`, oder `'none'` für Partien ohne geplante Startzeit. */
    dayKey: string
    /** Der Tag als Datum für die Beschriftung — `null` in der Gruppe ohne Startzeit. */
    date: Date | null
    matches: TimingMatchDto[]
}

/** Lokaler Tagesschlüssel `YYYY-MM-DD` — bewusst lokal, weil der Posten in Ortszeit denkt. */
function localDayKey(date: Date): string {
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${date.getFullYear()}-${month}-${day}`
}

/**
 * Die Partien der Tagesablauf-Spalte in Tagesblöcke schneiden, damit ein Tageswechsel sichtbar
 * wird: die Spalte zeigt nur Stunde und Minute, auf `18:48` folgt sonst wortlos `09:00` des
 * nächsten Tages. Die Liste kommt bereits sortiert vom Server — hier wird deshalb ausschließlich
 * gruppiert und NICHT umsortiert: die Blöcke stehen in der Reihenfolge ihres ersten Auftretens,
 * innerhalb eines Blocks bleibt die Eingabereihenfolge unangetastet.
 *
 * Partien ohne (oder mit unbrauchbarer) `startTime` landen in einer eigenen Gruppe `'none'` ganz
 * am Ende — sie gehören zu keinem Tag, und vorne würden sie den Tagesanfang verstellen. Ein
 * unlesbares Datum wie ein fehlendes zu behandeln hält „Invalid Date" aus der Beschriftung.
 */
export function groupMatchesByDay(matches: TimingMatchDto[]): DayScheduleGroup[] {
    const groups = new Map<string, DayScheduleGroup>()
    for (const match of matches) {
        const parsed =
            match.startTime != null
                ? new Date(parseServerLocalDateTime(match.startTime, serverZoneOffsetMs()))
                : null
        const date = parsed !== null && !Number.isNaN(parsed.getTime()) ? parsed : null
        const dayKey = date !== null ? localDayKey(date) : 'none'
        const existing = groups.get(dayKey)
        if (existing !== undefined) {
            existing.matches.push(match)
        } else {
            groups.set(dayKey, {dayKey, date, matches: [match]})
        }
    }
    // Die Gruppe ohne Startzeit ans Ende ziehen — alle übrigen behalten ihre Reihenfolge.
    const withoutTime = groups.get('none')
    if (withoutTime !== undefined) groups.delete('none')
    const ordered = [...groups.values()]
    if (withoutTime !== undefined) ordered.push(withoutTime)
    return ordered
}

/**
 * Gehört die Sequenz zu einem anderen Lauf als dem, den der Startposten gerade fokussiert? Der
 * Fokus rückt nach einem Start weiter; eine noch scharfe Sequenz („Sequenz starten") startet dann
 * den VORIGEN Lauf. Die Leiste macht das sichtbar. Ohne eine der beiden Seiten gibt es nichts zu
 * vergleichen.
 */
export function sequenceMatchDiffersFromFocus(
    sequenceMatch: TimingMatchDto | undefined,
    focusedMatch: TimingMatchDto | undefined,
): boolean {
    if (sequenceMatch === undefined || focusedMatch === undefined) return false
    return sequenceMatch.competitionSetupMatch !== focusedMatch.competitionSetupMatch
}
