import {normalizeQuickJumpText, quickJumpMatchRank} from '@utils/navigation/quickJump.ts'
import type {CrumbLink} from '@utils/navigation/breadcrumbs.ts'
import {EventSettingsSearch, settingsCarry} from '@utils/navigation/searchParams.ts'
import {areaLink} from '../../../pages/event/eventApps.ts'
import type {
    EventAppId,
    SettingsNavGroup,
    SettingsSectionId,
    SettingsWorkplace,
} from '../../../pages/event/eventApps.ts'
import {settingsSectionLink} from '../../../pages/event/eventSettingsPageLogic.ts'
import {
    SETTINGS_CATALOG,
    SETTINGS_WORKPLACE_CATALOG,
    SettingsCatalogEntry,
    SettingsWorkplaceEntry,
} from './settingsCatalog.ts'

/**
 * Die Suche der Einstellungsseite und des Schnellsprungs (Spec 4.6): Bezeichnungen, Sätze und
 * Stichwörter des Katalogs, nur in den Abschnitten, die die Person sieht (die Liste kommt vom
 * Aufrufer aus `visibleSettingsSectionIds`, keine zweite Rechtequelle).
 */

/** Übersetzt einen Schlüssel des Katalogs. */
export type Translate = (key: string) => string

export type SettingsHitTarget =
    | {kind: 'section'; section: SettingsSectionId}
    | {kind: 'workplace'; workplace: SettingsWorkplace}

export type SettingsHit = {
    id: string
    label: string
    effect: string
    /** Wo der Suchbegriff traf. */
    match: 'label' | 'effect' | 'keyword'
    target: SettingsHitTarget
}

/**
 * Für Vergleiche: wie im Schnellsprung (klein, ohne Akzente), dazu die deutsche Ersatzschreibung
 * der Umlaute – „ä“, „ae“ und „a“ sind gleich, „ß“ ist „ss“.
 */
export const foldSearchText = (text: string): string =>
    normalizeQuickJumpText(text.replace(/ß/g, 'ss').replace(/ẞ/g, 'SS'))
        .replace(/ae/g, 'a')
        .replace(/oe/g, 'o')
        .replace(/ue/g, 'u')

const FIELD_ORDER = {label: 0, effect: 1, keyword: 2} as const

/** Ab dieser Güte (`quickJumpMatchRank`) trifft der Begriff nur mitten im Wort („takt“ in „Kontakt“). */
const INSIDE_WORD = 3

type Candidate = (SettingsCatalogEntry | SettingsWorkplaceEntry) & {target: SettingsHitTarget}

/**
 * Treffer zu einem Suchbegriff, beste zuerst: ein Treffer in der Bezeichnung vor einem im Satz vor
 * einem im Stichwort, innerhalb davon nach Güte (`quickJumpMatchRank`), sonst in Katalogreihenfolge.
 * Treffer nur mitten im Wort stehen hinter allen Treffern am Wortanfang – sonst schlägt „Kontakt“
 * beim Suchbegriff „Takt“ den Takt der Durchführung.
 * Leere Eingabe ⇒ keine Treffer.
 */
export function searchSettings(
    query: string,
    visible: readonly SettingsSectionId[],
    t: Translate,
    workplaces: readonly SettingsWorkplace[] = [],
    catalog: readonly SettingsCatalogEntry[] = SETTINGS_CATALOG,
    workplaceCatalog: readonly SettingsWorkplaceEntry[] = SETTINGS_WORKPLACE_CATALOG,
): SettingsHit[] {
    const q = foldSearchText(query)
    if (q === '') return []
    const candidates: Candidate[] = [
        ...catalog
            .filter(e => visible.includes(e.section))
            .map(e => ({...e, target: {kind: 'section', section: e.section} as const})),
        ...workplaceCatalog
            .filter(e => workplaces.includes(e.workplace))
            .map(e => ({...e, target: {kind: 'workplace', workplace: e.workplace} as const})),
    ]
    const ranked: {hit: SettingsHit; rank: number; index: number}[] = []
    candidates.forEach((entry, index) => {
        const label = t(entry.labelKey)
        const effect = t(entry.effectKey)
        const fields: [SettingsHit['match'], readonly string[]][] = [
            ['label', [label]],
            ['effect', [effect]],
            ['keyword', entry.keywords ?? []],
        ]
        for (const [match, values] of fields) {
            const rank = quickJumpMatchRank(q, values.map(foldSearchText))
            if (rank === null) continue
            ranked.push({
                hit: {id: entry.id, label, effect, match, target: entry.target},
                rank: (rank >= INSIDE_WORD ? 100 : 0) + FIELD_ORDER[match] * 10 + rank,
                index,
            })
            return
        }
    })
    return ranked.sort((a, b) => a.rank - b.rank || a.index - b.index).map(r => r.hit)
}

/**
 * Der Katalog, den die Person durchsucht: „Dieses Gerät“ nur mit den Zeilen der Apps, deren Teil
 * der Abschnitt ihr zeigt (`deviceSettingsApps`) – wer nur das Dashboard bedient, findet die
 * Schalter des Zeitplans nicht.
 */
export const settingsCatalogFor = (
    deviceApps: readonly EventAppId[],
    catalog: readonly SettingsCatalogEntry[] = SETTINGS_CATALOG,
): SettingsCatalogEntry[] =>
    catalog.filter(e => e.deviceApp === undefined || deviceApps.includes(e.deviceApp))

/** Die Arbeitsplätze, deren „… einrichten ↗“ die Navigation der Person zeigt. */
export const settingsWorkplacesOf = (groups: readonly SettingsNavGroup[]): SettingsWorkplace[] =>
    groups.flatMap(g => g.entries.flatMap(e => (e.kind === 'workplace' ? [e.workplace] : [])))

/** Wo ein Treffer steht, als Textschlüssel: Gruppe der Navigation, dann Abschnitt. */
export function settingsHitPlaceKeys(
    hit: SettingsHit,
    groups: readonly SettingsNavGroup[],
): string[] {
    const target = hit.target
    if (target.kind === 'workplace') return ['settings.nav.groups.workplaces']
    const group = groups.find(g =>
        g.entries.some(e => e.kind === 'section' && e.id === target.section),
    )
    const section = `settings.sections.${target.section}`
    // „Dieses Gerät“: Gruppe und Abschnitt heißen gleich.
    return group && group.id !== 'device' ? [group.labelKey, section] : [section]
}

/**
 * Wohin ein Treffer führt: in den Abschnitt mit `?focus=` (Rückweg und Anbieter reisen mit), bzw.
 * in den Arbeitsplatz im Zustand „Einrichten“ (eigenes Fenster, wie in der Navigation).
 */
export function settingsHitLink(
    eventId: string,
    hit: SettingsHit,
    carry: EventSettingsSearch,
): CrumbLink {
    const target = hit.target
    if (target.kind === 'workplace')
        return areaLink(eventId, {kind: 'workplace', workplace: target.workplace, setup: true})
    return {
        ...settingsSectionLink(eventId, target.section),
        search: {...settingsCarry(carry), focus: hit.id},
    }
}
