/**
 * Reine Regeln der Wettkampfliste im Meldeformular: Reihenfolge, Suche, Zähler. Die Liste zeigt
 * die Wettkämpfe sortiert, das Formular bindet sie aber weiter an ihren Platz in der Antwort des
 * Servers (`competitionRegistrations.<index>`); deshalb reist der ursprüngliche Index mit.
 */

type Identified = {identifier: string; name: string}

const collator = new Intl.Collator('de', {numeric: true, sensitivity: 'base'})

/** Natürliche Ordnung der Kennungen: 1, 2, 10 und M1, M2, M10; bei Gleichstand nach Name. */
export const compareCompetitions = (a: Identified, b: Identified): number =>
    collator.compare(a.identifier.trim(), b.identifier.trim()) || collator.compare(a.name, b.name)

export type IndexedCompetition<T> = {
    competition: T
    /** Platz in der ursprünglichen Liste – daran hängen die Formularfelder. */
    index: number
}

/** Sortiert nach Kennung und merkt sich je Wettkampf seinen ursprünglichen Platz. */
export const sortCompetitions = <T extends Identified>(
    competitions: readonly T[],
): IndexedCompetition<T>[] =>
    competitions
        .map((competition, index) => ({competition, index}))
        .sort((a, b) => compareCompetitions(a.competition, b.competition) || a.index - b.index)

const normalize = (s: string) =>
    s
        .toLocaleLowerCase('de')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')

/** Jeder Suchbegriff muss in Kennung, Kurzname oder Name vorkommen. */
export const competitionMatchesQuery = (
    competition: Identified & {shortName?: string},
    query: string,
): boolean => {
    const terms = normalize(query).split(/\s+/).filter(Boolean)
    if (terms.length === 0) return true
    const haystack = normalize(
        [competition.identifier, competition.shortName ?? '', competition.name].join(' '),
    )
    return terms.every(term => haystack.includes(term))
}

/** Bis zu so vielen Wettkämpfen überblickt man die Liste ohne Suche. */
export const COMPETITION_FILTER_THRESHOLD = 6

export const showsCompetitionFilter = (competitionCount: number): boolean =>
    competitionCount > COMPETITION_FILTER_THRESHOLD

export type TeamRegistrationCounts = {
    /** Wettkämpfe mit mindestens einem Team. */
    registered: number
    total: number
    teams: number
}

/**
 * Zähler über der Liste: „n von m Wettkämpfen gemeldet · k Teams“. `teamCounts[i]` ist die Zahl
 * der Teams des Wettkampfs an Platz `i`; fehlende Plätze zählen als null.
 */
export const teamRegistrationCounts = (
    total: number,
    teamCounts: ReadonlyArray<number | undefined>,
): TeamRegistrationCounts => {
    let registered = 0
    let teams = 0
    for (let i = 0; i < total; i++) {
        const count = teamCounts[i] ?? 0
        if (count > 0) registered++
        teams += count
    }
    return {registered, total, teams}
}

/** Wert der Kategorie-Auswahl für „alle Kategorien“. */
export const ALL_CATEGORIES = 'show_all_categories'

/** Ob ein Wettkampf nach Kategorie, Suche und „Nur gemeldete“ zu sehen ist. */
export const competitionVisible = (
    competition: Identified & {shortName?: string; competitionCategory?: string},
    filter: {
        /** `null` = alle Kategorien. */
        category: string | null
        query: string
        onlyRegistered: boolean
    },
    teamCount: number,
): boolean =>
    (filter.category === null || competition.competitionCategory === filter.category) &&
    competitionMatchesQuery(competition, filter.query) &&
    (!filter.onlyRegistered || teamCount > 0)
