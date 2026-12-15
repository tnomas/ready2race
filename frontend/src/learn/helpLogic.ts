export const topics = [
    'start',
    'event',
    'races',
    'rounds',
    'entries',
    'schedule',
    'day',
    'timing',
    'results',
    'team',
    'trouble',
    'glossary',
] as const
export type Topic = (typeof topics)[number]
export function contextTopic(path: string, tab: unknown): Topic {
    const section = path.split('/').filter(Boolean).pop()
    if (path.includes('/help/')) return topics.find(id => id === section) ?? 'start'
    if (path.includes('/settings')) {
        switch (section) {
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
    if (path.includes('/timing')) return 'timing'
    if (path.includes('/registration/') || section === 'register') return 'entries'
    switch (tab) {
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
        .filter(a => words.every(w => normalize(a.title + ' ' + a.body).includes(w)))
        .sort(
            (a, b) =>
                Number(normalize(b.title).includes(words[0])) -
                Number(normalize(a.title).includes(words[0])),
        )
}
