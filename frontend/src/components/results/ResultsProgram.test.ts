// @vitest-environment jsdom
import {createElement} from 'react'
import {fireEvent, render} from '@testing-library/react'
import {expect, it, vi} from 'vitest'
import ResultsProgram from './ResultsProgram'
import {liveFavourites} from './liveFavourites'
import {browserStore} from '@utils/navigation/lastEvent'

vi.mock('@utils/navigation/lastEvent', () => {
    const values = new Map<string, string>()
    const store = {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, v: string) => values.set(key, v),
        removeItem: (key: string) => values.delete(key),
    }
    return {browserStore: () => store}
})
vi.mock('react-i18next', () => ({useTranslation: () => ({t: (key: string) => key})}))
vi.mock('@components/ui', () => ({}))
vi.mock('@api/sdk.gen.ts', () => ({}))
vi.mock('@utils/usePolledFetch.ts', () => ({
    usePolledFetch: () => ({
        data: [
            {competitionId: 'A', competitionName: 'Doppelzweier', state: 'FINISHED'},
            {name: 'Pause', state: 'UPCOMING'},
            {
                competitionId: 'B',
                competitionName: 'Doppelzweier',
                roundName: 'Hoffnungslauf',
                competitionShortName: 'Männer',
                state: 'UPCOMING',
            },
            {competitionId: 'A', competitionName: 'Doppelzweier', state: 'UPCOMING'},
        ],
    }),
}))
it('teilt Favoriten mit der Live-Liste und trennt gleichnamige Wettkämpfe auch bei beendeten Läufen', () => {
    const favourites = liveFavourites('e', browserStore())
    favourites.write(new Set(['A']))
    const view = render(createElement(ResultsProgram, {eventId: 'e'}))
    try {
        const stars = () => view.getAllByRole('button', {name: 'liveFavourites.star'})
        expect(stars().map(b => b.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'true'])
        fireEvent.click(view.getByRole('button', {name: 'liveFavourites.title (2)'}))
        expect(view.queryByText('Pause')).toBeNull()
        expect(stars()).toHaveLength(2)
        fireEvent.click(stars()[0])
        expect(favourites.read().size).toBe(0)
        expect(view.getByText('Pause')).toBeTruthy()
        fireEvent.click(stars()[1])
        expect(favourites.read()).toEqual(new Set(['B']))
    } finally {
        view.unmount()
    }
})

it('sucht über mehrere Felder und Pausen, ohne die Favoriten zu verändern', () => {
    const favourites = liveFavourites('test', browserStore())
    favourites.write(new Set(['A']))
    const view = render(createElement(ResultsProgram, {eventId: 'test'}))
    try {
        const input = view.getByRole('textbox')
        const search = (value: string) => fireEvent.change(input, {target: {value}})
        const filter = view.getByRole('button', {name: 'liveFavourites.title (2)'})
        fireEvent.click(filter)
        search('maenner hoffnung')
        expect(view.getByText('liveFavourites.noFavouriteMatches')).toBeTruthy()
        fireEvent.click(filter)
        expect(view.getAllByText('Doppelzweier')).toHaveLength(1)
        expect(view.queryByText('Pause')).toBeNull()
        search('pause')
        expect(view.getByText('Pause')).toBeTruthy()
        expect(view.queryByText('Doppelzweier')).toBeNull()
        search('unbekannt')
        expect(view.getByText('liveFavourites.noMatches')).toBeTruthy()
        fireEvent.click(view.getByRole('button', {name: 'liveFavourites.clearSearch'}))
        expect(document.activeElement).toBe(input)
        expect(view.getAllByText('Doppelzweier')).toHaveLength(3)
        expect(favourites.read()).toEqual(new Set(['A']))
    } finally {
        view.unmount()
    }
})

it('gleicht Favoriten zwischen Fenstern ab und löst den Filter nach dem letzten Stern', () => {
    const store = browserStore()
    const favourites = liveFavourites('fenster', store)
    const notify = (key: string | null) =>
        fireEvent(window, Object.assign(new Event('storage'), {key, storageArea: store}))
    const view = render(createElement(ResultsProgram, {eventId: 'fenster'}))
    try {
        const stars = () => view.getAllByRole('button', {name: 'liveFavourites.star'})
        favourites.write(new Set(['B']))
        notify(liveFavourites('anderes', store).key)
        expect(stars()[1].getAttribute('aria-pressed')).toBe('false')
        notify(favourites.key)
        expect(stars()[1].getAttribute('aria-pressed')).toBe('true')
        favourites.write(new Set(['A', 'B']))
        fireEvent.click(stars()[1])
        expect(favourites.read()).toEqual(new Set(['A']))
        fireEvent.click(view.getByRole('button', {name: 'liveFavourites.title (2)'}))
        expect(view.queryByText('Pause')).toBeNull()
        favourites.write(new Set())
        notify(null)
        expect(view.getByText('Pause')).toBeTruthy()
    } finally {
        view.unmount()
    }
})

it('blendet beendete Läufe auch innerhalb der Favoriten aus und behält die Auswahl', () => {
    const favourites = liveFavourites('active', browserStore())
    favourites.write(new Set(['A']))
    const view = render(createElement(ResultsProgram, {eventId: 'active'}))
    try {
        fireEvent.click(view.getByRole('button', {name: 'liveFavourites.title (2)'}))
        const toggle = view.getByRole('button', {name: 'liveFavourites.hideFinished'})
        fireEvent.click(toggle)
        expect(view.getAllByText('Doppelzweier')).toHaveLength(1)
        expect(view.queryByText('Pause')).toBeNull()
        expect(favourites.read()).toEqual(new Set(['A']))
        fireEvent.click(toggle)
        expect(view.getAllByText('Doppelzweier')).toHaveLength(2)
    } finally {
        view.unmount()
    }
})
