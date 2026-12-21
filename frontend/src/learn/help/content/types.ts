import type {
    ChecklistId,
    ConceptId,
    DiagramId,
    FaqId,
    GuideGroup,
    GuideId,
    IncidentId,
    RoleId,
} from '../catalog.ts'

/**
 * Form der Hilfe-Inhalte einer Sprache (ADR-0136). Jede Kennung des Verzeichnisses verlangt ihren
 * Text; fehlt einer, übersetzt die Datei nicht.
 *
 * In jedem Text steht `[[schlüssel]]` für eine Bezeichnung der Oberfläche (Menüname, Knopf): Sie
 * wird beim Anzeigen aus den Übersetzungen der App geholt, damit Hilfe und Oberfläche nicht
 * auseinanderlaufen. `help.test.ts` prüft, dass es jeden Schlüssel in allen drei Sprachen gibt.
 */
export type GuideText = {
    title: string
    /** Ein Satz: wozu, für wen. */
    summary: string
    /** Die Schritte, in der Reihenfolge der Handgriffe. */
    steps: string[]
    /** Was man dabei wissen muss; steht unter den Schritten. */
    notes?: string[]
    /** Zusätzliche Suchwörter, die im Text nicht vorkommen. */
    keywords?: string
}

export type RoleText = {
    name: string
    /** Was diese Rolle hier tut, in zwei, drei Sätzen. */
    lead: string
    before: string[]
    during: string[]
    after: string[]
    pitfalls: string[]
    keywords?: string
}

export type IncidentText = {
    /** Das Symptom, so wie man es erlebt. */
    title: string
    cause: string
    /** Was jetzt zu tun ist, in Reihenfolge. */
    now: string[]
    /** Die eine Zeile für die Notfallkarte. */
    card: string
    keywords?: string
}

export type ChecklistText = {title: string; intro: string; items: string[]}

export type ConceptBlock = {
    heading?: string
    paragraphs?: string[]
    list?: string[]
    table?: {head: string[]; rows: string[][]}
}
export type ConceptText = {
    title: string
    summary: string
    blocks: ConceptBlock[]
    keywords?: string
}

export type GlossaryEntry = {
    term: string
    /** Alte und umgangssprachliche Wörter für dasselbe; nur Suchhilfe und „auch:“-Zeile. */
    also?: string[]
    text: string
}

export type DiagramTexts = {
    levels: {
        caption: string
        platform: {name: string; items: string[]; who: string}
        organizer: {name: string; items: string[]; who: string}
        event: {name: string; items: string[]; who: string}
    }
    scopes: {
        caption: string
        rows: {where: string; reach: string}[]
    }
    lifecycle: {
        caption: string
        phases: {name: string; items: string[]}[]
    }
    matchStates: {
        caption: string
        planned: string
        preparing: string
        running: string
        finished: string
        clarification: string
        call: string
        start: string
        finish: string
        clarify: string
        resolve: string
        released: string
    }
}
export type DiagramTextsOf<D extends DiagramId> = DiagramTexts[D]

export type HelpContent = {
    groups: Record<GuideGroup, {title: string; lead: string}>
    roles: Record<RoleId, RoleText>
    guides: Record<GuideId, GuideText>
    incidents: Record<IncidentId, IncidentText>
    checklists: Record<ChecklistId, ChecklistText>
    concepts: Record<ConceptId, ConceptText>
    glossary: GlossaryEntry[]
    faq: Record<FaqId, {question: string; answer: string}>
    diagrams: DiagramTexts
    /** Gruppen gleichbedeutender Suchwörter (klein, ohne Akzente nötig – die Suche normalisiert). */
    synonyms: string[][]
}
