import {
    CHECKLIST_IDS,
    CONCEPT_IDS,
    FAQ_IDS,
    GUIDE_IDS,
    INCIDENT_IDS,
    ROLE_IDS,
    type Slug,
} from './catalog.ts'
import type {HelpContent} from './content/types.ts'

/**
 * Die Suche der Hilfe (ADR-0136): ein Index über alle Inhalte einer Sprache, durchsucht ohne
 * Rücksicht auf Groß- und Kleinschreibung und Akzente, mit Synonymen („Veranstalter“ findet
 * „Ausrichter“) und Nachsicht bei Tippfehlern in längeren Wörtern.
 */

export type DocKind = 'guide' | 'role' | 'incident' | 'checklist' | 'concept' | 'glossary' | 'faq'

export type SearchDoc = {
    /** Eindeutig im Index (Schlüssel für Listen). */
    key: string
    kind: DocKind
    slug: Slug
    /** Sprungmarke auf der Sammelseite (Störfall, Glossar-Eintrag, Frage). */
    hash?: string
    title: string
    /** Ein Satz unter dem Treffer. */
    excerpt: string
    /** Normalisiert, für die Suche. */
    nTitle: string
    nKeywords: string
    nText: string
    words: Set<string>
}

export const normalize = (s: string): string =>
    s
        .toLowerCase()
        .replace(/ß/g, 'ss')
        .replace(/[æ]/g, 'ae')
        .replace(/[ø]/g, 'o')
        .normalize('NFD')
        .replace(/\p{M}/gu, '')

const TOKEN = /\[\[([^\]]+)\]\]/g

/** Ersetzt `[[schlüssel]]` durch die Bezeichnung der Oberfläche. */
export const plainText = (text: string, label: (key: string) => string): string =>
    text.replace(TOKEN, (_, key: string) => label(key))

/** Alle `[[schlüssel]]` eines Textes. */
export const labelKeysIn = (text: string): string[] => Array.from(text.matchAll(TOKEN), m => m[1])

const wordsOf = (normalized: string): string[] => normalized.split(/[^a-z0-9]+/).filter(Boolean)

export const anchorOf = (term: string): string => wordsOf(normalize(term)).join('-') || 'x'

export function buildIndex(content: HelpContent, label: (key: string) => string): SearchDoc[] {
    const plain = (text: string) => plainText(text, label)
    const doc = (
        kind: DocKind,
        slug: Slug,
        title: string,
        excerpt: string,
        body: (string | undefined)[],
        keywords = '',
        hash?: string,
    ): SearchDoc => {
        const nTitle = normalize(plain(title))
        const nKeywords = normalize(keywords)
        const nText = normalize(plain(body.filter(Boolean).join(' ')))
        return {
            key: kind + ':' + slug + (hash ? '#' + hash : ''),
            kind,
            slug,
            hash,
            title: plain(title),
            excerpt: plain(excerpt),
            nTitle,
            nKeywords,
            nText,
            words: new Set(wordsOf(nTitle + ' ' + nKeywords + ' ' + nText)),
        }
    }
    return [
        ...GUIDE_IDS.map(id => {
            const g = content.guides[id]
            return doc(
                'guide',
                id,
                g.title,
                g.summary,
                [g.summary, ...g.steps, ...(g.notes ?? [])],
                g.keywords,
            )
        }),
        ...ROLE_IDS.map(id => {
            const r = content.roles[id]
            return doc(
                'role',
                `role-${id}`,
                r.name,
                r.lead,
                [r.lead, ...r.before, ...r.during, ...r.after, ...r.pitfalls],
                r.keywords,
            )
        }),
        ...INCIDENT_IDS.map(id => {
            const i = content.incidents[id]
            return doc('incident', 'trouble', i.title, i.cause, [i.cause, ...i.now], i.keywords, id)
        }),
        ...CHECKLIST_IDS.map(id => {
            const c = content.checklists[id]
            return doc('checklist', `checklist-${id}`, c.title, c.intro, [c.intro, ...c.items])
        }),
        ...CONCEPT_IDS.map(id => {
            const c = content.concepts[id]
            const body = c.blocks.flatMap(b => [
                b.heading,
                ...(b.paragraphs ?? []),
                ...(b.list ?? []),
                ...(b.table ? [...b.table.head, ...b.table.rows.flat()] : []),
            ])
            return doc('concept', id, c.title, c.summary, [c.summary, ...body], c.keywords)
        }),
        ...content.glossary.map(g =>
            doc(
                'glossary',
                'glossary',
                g.term,
                g.text,
                [g.text],
                (g.also ?? []).join(' '),
                anchorOf(g.term),
            ),
        ),
        ...FAQ_IDS.map(id => {
            const f = content.faq[id]
            return doc('faq', 'faq', f.question, f.answer, [f.answer], '', id)
        }),
    ]
}

/** Abstand zweier Wörter, abgebrochen sobald er `max` übersteigt. */
export function editDistance(a: string, b: string, max: number): number {
    if (Math.abs(a.length - b.length) > max) return max + 1
    let previous = Array.from({length: b.length + 1}, (_, i) => i)
    for (let i = 1; i <= a.length; i++) {
        const current = [i]
        let best = i
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1
            const value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
            current.push(value)
            if (value < best) best = value
        }
        if (best > max) return max + 1
        previous = current
    }
    return previous[b.length]
}

const KIND_WEIGHT: Record<DocKind, number> = {
    guide: 6,
    role: 5,
    incident: 5,
    concept: 4,
    faq: 3,
    glossary: 2,
    checklist: 1,
}

/** Das Suchwort und alles, was dasselbe meint. */
export function expand(word: string, synonyms: string[][]): string[] {
    const found = new Set([word])
    for (const group of synonyms) {
        const members = group.map(normalize)
        if (members.some(m => m === word || (word.length >= 5 && m.startsWith(word))))
            members.forEach(m => found.add(m))
    }
    return [...found]
}

function wordScore(doc: SearchDoc, word: string, variants: string[]): number {
    let best = 0
    for (const variant of variants) {
        // Das getippte Wort zählt mehr als sein Synonym.
        const own = variant === word ? 1 : 0.8
        if (doc.nTitle.includes(variant)) best = Math.max(best, 12 * own)
        else if (doc.nKeywords.includes(variant)) best = Math.max(best, 8 * own)
        else if (doc.nText.includes(variant)) best = Math.max(best, 3 * own)
    }
    if (best > 0 || word.length < 5) return best
    // Tippfehler: ein Zeichen daneben, bei langen Wörtern zwei.
    const max = word.length >= 9 ? 2 : 1
    for (const candidate of doc.words) {
        if (candidate.length < 4) continue
        const head = candidate.slice(0, word.length + 1)
        if (editDistance(word, candidate, max) <= max || editDistance(word, head, max) <= max)
            return doc.nTitle.includes(candidate) ? 5 : 1
    }
    return 0
}

export function searchHelp(index: SearchDoc[], query: string, synonyms: string[][]): SearchDoc[] {
    const words = wordsOf(normalize(query))
    if (words.length === 0) return []
    const variants = words.map(word => expand(word, synonyms))
    const scored: {doc: SearchDoc; score: number}[] = []
    for (const doc of index) {
        let score = 0
        let all = true
        for (let i = 0; i < words.length; i++) {
            const s = wordScore(doc, words[i], variants[i])
            if (s === 0) {
                all = false
                break
            }
            score += s
        }
        if (all) scored.push({doc, score: score * 10 + KIND_WEIGHT[doc.kind]})
    }
    return scored.sort((a, b) => b.score - a.score).map(s => s.doc)
}
