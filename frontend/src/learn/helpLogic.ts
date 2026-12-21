export const topics = [
    'start',
    'event',
    'reuse',
    'races',
    'rounds',
    'entries',
    'schedule',
    'day',
    'timing',
    'results',
    'team',
    'helpers',
    'displays',
    'material',
    'cash',
    'trouble',
    'glossary',
] as const
export type Topic = (typeof topics)[number]
export function contextTopic(path: string, tab: unknown): Topic {
    const section = path.split('/').filter(Boolean).pop()
    if (path.includes('/help/')) return topics.find(id => id === section) ?? 'start'
    if (path.includes('/settings')) {
        switch (section) {
            case 'providers':
                return 'material'
            case 'cash':
                return 'cash'
            case 'displays':
                return 'displays'
            case 'team':
                return 'team'
            case 'planning':
                return 'races'
            case 'registrations':
                return 'entries'
            case 'raceDay':
                return 'day'
            case 'results':
                return 'results'
            default:
                return 'event'
        }
    }
    if (path.includes('/material')) return 'material'
    if (section === 'liveDashboard') return 'day'
    if (section === 'info' || section === 'streamPanel' || section === 'streamScenes')
        return 'displays'
    if (path.includes('/timing')) return 'timing'
    if (path.includes('/registration/') || section === 'register') return 'entries'
    switch (tab) {
        case 'invoices':
            return 'cash'
        case 'organization':
            return 'helpers'
        case 'participants':
            return 'entries'
        case 'execution':
            return 'day'
        case 'competitions':
            return 'races'
        case 'registrations':
        case 'teams':
            return 'entries'
        case 'setup':
            return 'rounds'
        case 'schedule':
            return 'schedule'
        case 'timing':
            return 'timing'
        case 'places':
        case 'results':
            return 'results'
        default:
            return path.includes('/competition/') ? 'races' : 'start'
    }
}
export type Article = {topic: Topic; title: string; body: string}
const normalize = (s: string) =>
    s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss')
export function matches(articles: Article[], query: string) {
    const words = normalize(query.trim()).split(/\s+/)
    return articles
        .filter(a =>
            words.every(w =>
                normalize(
                    a.title + ' ' + a.body + (a.topic === 'timing' ? ' RaceClocker' : ''),
                ).includes(w),
            ),
        )
        .sort(
            (a, b) =>
                Number(normalize(b.title).includes(words[0])) -
                Number(normalize(a.title).includes(words[0])),
        )
}
