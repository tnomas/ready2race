import type {HelpContent} from './types.ts'
import {groups, guides} from './en.guides.ts'
import {roles} from './en.roles.ts'
import {checklists, concepts, diagrams, faq, glossary, incidents, synonyms} from './en.reference.ts'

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
