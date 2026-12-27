import {DuplicateEventRequest, EventCopyPart, EventDto} from '@api/types.gen.ts'

/**
 * Regeln des Dialogs „Veranstaltung duplizieren“ (ADR-0135, ADR-0141), ohne React: Vorbelegungen je
 * Zweck, Abhängigkeiten der Teile, Verschiebung der Termine, Vorschlag für den Namen.
 *
 * Die Abhängigkeiten spiegeln `EventCopyPart.requires`/`needsDates` und `EventCopyLogic.check` des
 * Servers; ändert sich dort etwas, ändert es sich hier mit (der Server antwortet sonst 422).
 */

/** Alle Teile in der Reihenfolge, in der der Dialog sie zeigt. */
export const COPY_PARTS = [
    'DAYS',
    'COMPETITIONS',
    'SCHEDULE',
    'TIMING',
    'BOARDS',
    'STREAM',
    'TASKS',
    'SHIFTS',
    'MATERIAL',
    'DOCUMENTS',
    'TEAM',
] as const satisfies readonly EventCopyPart[]

/** Teile, auf deren Zeilen die Zeilen eines Teils zeigen. */
export const PART_REQUIRES: Record<EventCopyPart, readonly EventCopyPart[]> = {
    DAYS: [],
    COMPETITIONS: [],
    SCHEDULE: ['DAYS', 'COMPETITIONS'],
    TIMING: [],
    BOARDS: [],
    STREAM: [],
    TASKS: [],
    SHIFTS: [],
    MATERIAL: [],
    DOCUMENTS: [],
    TEAM: [],
}

/** Teile, die aus Terminen bestehen: Ohne Termine gibt es sie nicht. */
const NEEDS_DATES: readonly EventCopyPart[] = ['DAYS', 'SCHEDULE', 'SHIFTS']

/** Der Aufbau ohne Dokumente und Team: was der Server ohne Angabe kopiert. */
export const STRUCTURE_PARTS: readonly EventCopyPart[] = COPY_PARTS.filter(
    part => part !== 'DOCUMENTS' && part !== 'TEAM',
)

export type DuplicatePurpose = 'nextYear' | 'rehearsal' | 'custom'
export type DuplicateDates = 'SHIFT' | 'NONE'

/** Was der Dialog abfragt. */
export type DuplicateEventForm = {
    name: string
    dates: DuplicateDates
    /** `YYYY-MM-DD` oder leer: Termine bleiben stehen. */
    firstDay: string
    test: boolean
    withRegistrations: boolean
    parts: readonly EventCopyPart[]
}

/** Was der Dialog über das Konto weiß. */
export type DuplicateContext = {
    /** UPDATE STAFF beim Ausrichter: Nur damit reist das Team mit. */
    mayAssignTeam: boolean
}

type SourceDates = Pick<
    EventDto,
    | 'firstEventDay'
    | 'lastEventDay'
    | 'registrationAvailableFrom'
    | 'registrationAvailableTo'
    | 'lateRegistrationAvailableTo'
    | 'paymentDueBy'
    | 'latePaymentDueBy'
>

// --- Tage ---------------------------------------------------------------------------------------

const DAY = /^(\d{4})-(\d{2})-(\d{2})/

/** Ein Tag als UTC-Mitternacht: gerechnet wird in ganzen Tagen, ohne Zeitzone und Sommerzeit. */
const utc = (day: string): number | null => {
    const match = DAY.exec(day)
    if (!match) return null
    const time = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    return Number.isNaN(time) ? null : time
}

const iso = (time: number): string => new Date(time).toISOString().slice(0, 10)

const MS_PER_DAY = 86_400_000

export const addDays = (day: string, days: number): string | null => {
    const time = utc(day)
    return time === null ? null : iso(time + days * MS_PER_DAY)
}

export const daysBetween = (from: string, to: string): number | null => {
    const a = utc(from)
    const b = utc(to)
    return a === null || b === null ? null : Math.round((b - a) / MS_PER_DAY)
}

export const todayIso = (now = new Date()): string => {
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

/**
 * Derselbe Wochentag ein Jahr später: der gleiche wievielte Wochentag im selben Monat („zweiter
 * Samstag im August“). Das sind 52 oder 53 Wochen; gibt es den fünften im Folgejahr nicht, gilt der
 * letzte. So bleibt ein Samstag ein Samstag und das Wochenende an seinem Platz im Kalender.
 */
export const sameWeekdayNextYear = (day: string): string | null => sameWeekdayInYear(day)

const sameWeekdayInYear = (day: string, targetYear?: number): string | null => {
    const time = utc(day)
    if (time === null) return null
    const date = new Date(time)
    const ordinal = Math.floor((date.getUTCDate() - 1) / 7)
    const year = targetYear ?? date.getUTCFullYear() + 1
    const month = date.getUTCMonth()
    const firstOfMonth = new Date(Date.UTC(year, month, 1))
    const toWeekday = (date.getUTCDay() - firstOfMonth.getUTCDay() + 7) % 7
    const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
    let target = 1 + toWeekday + ordinal * 7
    while (target > lastDay) target -= 7
    return iso(Date.UTC(year, month, target))
}

/** Nur bei älteren Vorlagen. Immer vom Original ausgehen, damit ein fünfter
 * Samstag nach Jahren mit vier Samstagen wieder der fünfte sein kann. */
export const upcomingEdition = (source: string, today: string): string | null => {
    const next = sameWeekdayNextYear(source)
    if (!next || next >= today || utc(today) === null) return null
    const year = Number(today.slice(0, 4))
    const candidate = sameWeekdayInYear(source, year)
    if (!candidate) return null
    if (candidate >= today) return candidate === today ? null : candidate
    return year < 9999 ? sameWeekdayInYear(source, year + 1) : null
}

/** Um wie viele Tage die Termine wandern; ohne Tage an der Quelle oder ohne neuen Tag gar nicht. */
export const offsetDays = (source: SourceDates, form: DuplicateEventForm): number =>
    form.dates === 'NONE' || !source.firstEventDay || form.firstDay === ''
        ? 0
        : (daysBetween(source.firstEventDay, form.firstDay) ?? 0)

export type PreviewKey =
    | 'firstDay'
    | 'lastDay'
    | 'registrationFrom'
    | 'registrationTo'
    | 'lateRegistrationTo'
    | 'paymentDueBy'
    | 'latePaymentDueBy'

export type PreviewDate = {key: PreviewKey; day: string; past: boolean}

/**
 * Die wichtigsten Termine der Kopie, wie der Server sie setzt. Ohne Termine ist die Liste leer;
 * ohne den Teil „Tage“ fehlen erster und letzter Tag.
 */
export const previewDates = (
    source: SourceDates,
    form: DuplicateEventForm,
    context: DuplicateContext,
    today = todayIso(),
): PreviewDate[] => {
    if (form.dates === 'NONE') return []
    const offset = offsetDays(source, form)
    const withDays = effectiveParts(form, context).includes('DAYS')
    const entries: [PreviewKey, string | undefined][] = [
        ['firstDay', withDays ? source.firstEventDay : undefined],
        ['lastDay', withDays ? source.lastEventDay : undefined],
        ['registrationFrom', source.registrationAvailableFrom],
        ['registrationTo', source.registrationAvailableTo],
        ['lateRegistrationTo', source.lateRegistrationAvailableTo],
        ['paymentDueBy', source.paymentDueBy],
        ['latePaymentDueBy', source.latePaymentDueBy],
    ]
    return entries.flatMap(([key, value]) => {
        const day = value ? addDays(value, offset) : null
        if (day === null) return []
        if (key === 'lastDay' && source.lastEventDay === source.firstEventDay) return []
        return [{key, day, past: day < today}]
    })
}

// --- Teile --------------------------------------------------------------------------------------

/** Warum ein Teil gerade nicht wählbar ist. */
export type PartBlock = 'dates' | 'team'

export const partBlock = (
    part: EventCopyPart,
    dates: DuplicateDates,
    context: DuplicateContext,
): PartBlock | null => {
    if (part === 'TEAM' && !context.mayAssignTeam) return 'team'
    if (dates === 'NONE' && NEEDS_DATES.includes(part)) return 'dates'
    return null
}

const dependentsOf = (part: EventCopyPart): EventCopyPart[] =>
    COPY_PARTS.filter(other => PART_REQUIRES[other].includes(part))

/** Ein Teil an: Was er braucht, kommt mit. Ein Teil aus: Was ihn braucht, geht mit. */
export const togglePart = (
    parts: readonly EventCopyPart[],
    part: EventCopyPart,
    on: boolean,
): EventCopyPart[] => {
    const next = new Set(parts)
    const visit = (current: EventCopyPart) => {
        if (on) {
            next.add(current)
            PART_REQUIRES[current].forEach(visit)
        } else {
            next.delete(current)
            dependentsOf(current).forEach(visit)
        }
    }
    visit(part)
    return COPY_PARTS.filter(p => next.has(p))
}

/**
 * Die Teile, die wirklich mitkommen: die gewählten ohne die gesperrten und ohne die, denen dadurch
 * etwas fehlt. Der Haken eines gesperrten Teils bleibt stehen, damit er beim Zurückschalten wieder gilt.
 */
export const effectiveParts = (
    form: Pick<DuplicateEventForm, 'parts' | 'dates'>,
    context: DuplicateContext,
): EventCopyPart[] => {
    let parts = COPY_PARTS.filter(
        part => form.parts.includes(part) && partBlock(part, form.dates, context) === null,
    )
    for (;;) {
        const complete = parts.filter(part =>
            PART_REQUIRES[part].every(needed => parts.includes(needed)),
        )
        if (complete.length === parts.length) return parts
        parts = complete
    }
}

/** Meldungen reisen nur in eine Testveranstaltung und nur mit den Wettkämpfen. */
export const copiesRegistrations = (form: DuplicateEventForm, context: DuplicateContext): boolean =>
    form.test && form.withRegistrations && effectiveParts(form, context).includes('COMPETITIONS')

// --- Zweck --------------------------------------------------------------------------------------

/**
 * Die Vorbelegung je Zweck. „Folgejahr“: der Aufbau ohne Meldungen, Dokumente und Team, ein Jahr
 * später am selben Wochentag. „Proben“: alles samt Meldungen als Testveranstaltung, Termine wie
 * bisher. „Eigene Auswahl“: eine echte Kopie des Aufbaus, alles Weitere von Hand.
 */
export const applyPurpose = (
    purpose: DuplicatePurpose,
    source: Pick<EventDto, 'firstEventDay'>,
    context: DuplicateContext,
): Omit<DuplicateEventForm, 'name'> => {
    const sourceDay = source.firstEventDay ?? ''
    switch (purpose) {
        case 'nextYear':
            return {
                dates: 'SHIFT',
                firstDay: (sourceDay && sameWeekdayNextYear(sourceDay)) || sourceDay,
                test: false,
                withRegistrations: false,
                parts: [...STRUCTURE_PARTS],
            }
        case 'rehearsal':
            return {
                dates: 'SHIFT',
                firstDay: sourceDay,
                test: true,
                withRegistrations: true,
                parts: COPY_PARTS.filter(part => part !== 'TEAM' || context.mayAssignTeam),
            }
        case 'custom':
            return {
                dates: 'SHIFT',
                firstDay: sourceDay,
                test: false,
                withRegistrations: false,
                parts: [...STRUCTURE_PARTS],
            }
    }
}

/**
 * Wofür die Kopie vermutlich ist: Eine Veranstaltung, die vorbei ist oder keine Tage hat, ist die
 * Grundlage der nächsten Ausgabe; eine, die noch bevorsteht, wird geprobt.
 */
export const defaultPurpose = (
    source: Pick<EventDto, 'firstEventDay' | 'lastEventDay'>,
    today = todayIso(),
): DuplicatePurpose => {
    const end = source.lastEventDay ?? source.firstEventDay
    return end !== undefined && end >= today ? 'rehearsal' : 'nextYear'
}

// --- Name und Jahreszahlen ----------------------------------------------------------------------

const YEAR = /\b(?:19|20)\d{2}\b/g

/** Die Jahreszahlen eines Textes, jede einmal, in der Reihenfolge ihres Auftretens. */
export const yearsIn = (text: string | undefined): string[] => [
    ...new Set((text ?? '').match(YEAR) ?? []),
]

const yearOf = (day: string | undefined): number | null => {
    const match = day ? DAY.exec(day) : null
    return match ? Number(match[1]) : null
}

/** Um wie viele Jahre die Kopie später (oder früher) liegt als die Quelle. */
export const yearDelta = (source: SourceDates, form: DuplicateEventForm): number => {
    if (form.dates === 'NONE') return 0
    const from = yearOf(source.firstEventDay)
    const to = yearOf(form.firstDay)
    return from === null || to === null ? 0 : to - from
}

/** Der Name mit mitgezählten Jahreszahlen: „DM 2026“ wird ein Jahr später „DM 2027“. */
export const nameForYear = (name: string, delta: number): string =>
    name.replace(YEAR, year => String(Number(year) + delta))

/**
 * Der vorgeschlagene Name der Kopie. Eine Testveranstaltung heißt wie die Quelle mit Zusatz; eine
 * echte Kopie in einem anderen Jahr zählt die Jahreszahl im Namen mit; sonst „(Kopie)“.
 */
export const suggestedName = (
    source: SourceDates & Pick<EventDto, 'name'>,
    form: DuplicateEventForm,
    labels: {copy: (name: string) => string; test: (name: string) => string},
): string => {
    if (form.test) return labels.test(source.name)
    const delta = yearDelta(source, form)
    return delta !== 0 && yearsIn(source.name).length > 0
        ? nameForYear(source.name, delta)
        : labels.copy(source.name)
}

/**
 * Jahreszahlen der Beschreibung, die nicht zum Jahr der Kopie passen: Der Dialog nennt sie, ersetzt
 * aber nichts – in einem Fließtext kann eine Jahreszahl auch die Gründung des Vereins sein.
 */
export const yearsToCheck = (
    source: SourceDates & Pick<EventDto, 'description'>,
    form: DuplicateEventForm,
): string[] => {
    if (form.test) return []
    const target = form.dates === 'NONE' ? null : yearOf(form.firstDay)
    return yearsIn(source.description).filter(year => Number(year) !== target)
}

// --- Anfrage ------------------------------------------------------------------------------------

/**
 * Der Request zum Duplizieren. Gesendet wird nur, was der Server annimmt: gesperrte Teile und ein
 * stehengebliebener Haken „Meldungen“ zählen nicht (sonst 422 bzw. 400).
 */
export const duplicateEventRequest = (
    form: DuplicateEventForm,
    context: DuplicateContext,
): DuplicateEventRequest => ({
    name: form.name.trim(),
    firstDay: form.dates === 'NONE' || form.firstDay === '' ? undefined : form.firstDay,
    test: form.test,
    withRegistrations: copiesRegistrations(form, context),
    parts: effectiveParts(form, context),
    dates: form.dates,
})

export const canDuplicate = (form: DuplicateEventForm): boolean => form.name.trim() !== ''
