import {useTranslation} from 'react-i18next'
import type {Entry, PageId} from './catalog.ts'
import type {HelpContent} from './content/types.ts'

export const PAGE_KEY = {
    trouble: 'trouble',
    'emergency-card': 'emergencyCard',
    checklists: 'checklists',
    glossary: 'glossary',
    faq: 'faq',
} as const satisfies Record<PageId, string>

/** Titel und Unterzeile eines Eintrags – auch für Schublade und Schnellsprung. */
export function entryHead(
    entry: Entry,
    content: HelpContent,
    page: (id: PageId) => {title: string; summary: string},
): {title: string; summary: string} {
    switch (entry.kind) {
        case 'guide':
            return content.guides[entry.id]
        case 'concept':
            return content.concepts[entry.id]
        case 'role':
            return {title: content.roles[entry.id].name, summary: content.roles[entry.id].lead}
        case 'checklist':
            return {
                title: content.checklists[entry.id].title,
                summary: content.checklists[entry.id].intro,
            }
        case 'page':
            return page(entry.id)
    }
}

export function usePageHead() {
    const {t} = useTranslation()
    return (id: PageId) => ({
        title: t(`help.pages.${PAGE_KEY[id]}.title`),
        summary: t(`help.pages.${PAGE_KEY[id]}.summary`),
    })
}
