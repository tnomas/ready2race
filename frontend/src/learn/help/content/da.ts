import type {HelpContent} from './types.ts'
import {groups, guides} from './da.guides.ts'
import {roles} from './da.roles.ts'
import {checklists, concepts, diagrams, faq, glossary, incidents, synonyms} from './da.reference.ts'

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
