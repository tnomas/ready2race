import type {HelpContent} from './types.ts'
import {groups, guides} from './de.guides.ts'
import {roles} from './de.roles.ts'
import {checklists, concepts, diagrams, faq, glossary, incidents, synonyms} from './de.reference.ts'

const content: HelpContent = {
    groups,
    roles,
    guides,
    incidents,
    checklists,
    concepts,
    glossary,
    faq,
    diagrams,
    synonyms,
}
export default content
