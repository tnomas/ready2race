import {TimingStationDto, TimingStationType} from '@api/types.gen.ts'

/**
 * Die Strecke im Leitstand (ADR-0118): reine Regeln, welche Posten wo auf der Bahn stehen, wo man
 * einen neuen einsetzt und wie sich zwei Posten tauschen. Die Reihenfolge (`sorting`) ordnet die
 * Posten der Veranstaltung; die Meter gehören dem Wettkampf (derselbe Posten steht für die
 * Langstrecke bei 3000 m, für den Sprint bei 250 m) und legen die Bojen nur dann auf echte
 * Abstände, wenn ein Wettkampf gewählt ist.
 */

export type LaneType = Exclude<TimingStationType, 'ANZEIGE'>

export type CourseMarker = {
    station: TimingStationDto
    /** 0 = Start, 1 = Ziel. */
    position: number
    /** Meter auf der Strecke des gewählten Wettkampfs. */
    meters?: number
    /** Mit gewähltem Wettkampf: steht der Posten auf dessen Strecke? */
    onCourse: boolean
}

export type CourseLayout = {
    /** Start, Zwischenzeiten, Ziel in Reihenfolge. */
    lane: CourseMarker[]
    /** Anzeigen, gruppiert nach dem Start, den sie spiegeln (`null` = alle Starts). */
    displays: {station: TimingStationDto; mirrors: string | null}[]
}

const bySorting = (a: TimingStationDto, b: TimingStationDto) =>
    a.sorting - b.sorting || a.name.localeCompare(b.name)

/**
 * Legt die Posten auf die Bahn. Ohne Meter gleichmäßig nach Reihenfolge; mit Metern (Posten-ID →
 * Meter) nach Abstand, Posten ohne Meter dieses Wettkampfs bleiben in Reihenfolge, aber als „nicht
 * auf dieser Strecke" markiert.
 */
export function courseLayout(
    stations: readonly TimingStationDto[],
    meters?: ReadonlyMap<string, number>,
): CourseLayout {
    const laneStations = stations.filter(s => s.type !== 'ANZEIGE').sort(bySorting)
    const displays = stations
        .filter(s => s.type === 'ANZEIGE')
        .sort(bySorting)
        .map(station => ({station, mirrors: station.linkedStation ?? null}))

    const evenly = (index: number) =>
        laneStations.length <= 1 ? 0 : index / (laneStations.length - 1)

    if (!meters) {
        return {
            lane: laneStations.map((station, index) => ({
                station,
                position: evenly(index),
                onCourse: true,
            })),
            displays,
        }
    }
    const max = Math.max(0, ...laneStations.map(s => meters.get(s.id) ?? 0))
    return {
        lane: laneStations.map((station, index) => {
            const m = meters.get(station.id)
            return m === undefined
                ? {station, position: evenly(index), onCourse: false}
                : {station, position: max > 0 ? m / max : 0, meters: m, onCourse: true}
        }),
        displays,
    }
}

/** Welche Art ein neuer Posten an einer Einfügestelle bekommt: vorn Start, hinten Ziel, sonst Zwischenzeit. */
export function laneTypeAt(index: number, laneLength: number): LaneType {
    if (laneLength === 0) return 'START'
    if (index === 0) return 'START'
    if (index >= laneLength) return 'FINISH'
    return 'SPLIT'
}

export type SortingPlan = {
    /** Reihenfolge des neuen Postens. */
    sorting: number
    /** Posten, deren Reihenfolge vorher neu gesetzt werden muss (keine Lücke frei). */
    renumber: {station: TimingStationDto; sorting: number}[]
}

const STEP = 10

/**
 * Reihenfolge für einen neuen Posten, der auf der Bahn an Stelle [index] stehen soll (vor dem
 * Posten, der heute dort steht). Ist zwischen den Nachbarn keine ganze Zahl frei, wird die Bahn in
 * Zehnerschritten neu nummeriert — Anzeigen behalten ihre Zahl (sie stehen nicht auf der Bahn).
 */
export function planInsert(lane: readonly TimingStationDto[], index: number): SortingPlan {
    const before = index > 0 ? lane[index - 1] : undefined
    const after = index < lane.length ? lane[index] : undefined
    if (!after) return {sorting: (before?.sorting ?? 0) + STEP, renumber: []}
    if (!before) return {sorting: after.sorting - STEP, renumber: []}
    if (after.sorting - before.sorting >= 2) {
        return {sorting: Math.floor((before.sorting + after.sorting) / 2), renumber: []}
    }
    const renumber = lane.map((station, i) => ({
        station,
        sorting: (i < index ? i + 1 : i + 2) * STEP,
    }))
    return {
        sorting: (index + 1) * STEP,
        renumber: renumber.filter(r => r.station.sorting !== r.sorting),
    }
}

/** Tauscht die Reihenfolge zweier Posten; bei gleicher Zahl rückt der zweite um eins dahinter. */
export function planSwap(
    a: TimingStationDto,
    b: TimingStationDto,
): {station: TimingStationDto; sorting: number}[] {
    if (a.sorting === b.sorting) return [{station: a, sorting: a.sorting + 1}]
    return [
        {station: a, sorting: b.sorting},
        {station: b, sorting: a.sorting},
    ]
}
