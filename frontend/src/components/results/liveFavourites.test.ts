import {expect, test} from 'vitest'
import {liveFavourites, favouriteMatches} from './liveFavourites'

test('zeigt alle Läufe eines favorisierten Wettkampfs in Programmreihenfolge, ohne Pausen', () => {
    const a = {competitionId: 'A'},
        b = {competitionId: 'B'}
    expect(
        favouriteMatches([a, b, {name: 'Pause', competitionId: 'A'}, a], new Set(['A'])),
    ).toEqual([a, a])
})
test('trennt Veranstaltungen, entfernt leere Listen und verkraftet ungültige Daten', () => {
    const data = new Map<string, string>()
    const store = {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => data.set(k, v),
        removeItem: (k: string) => data.delete(k),
    }
    const fav = liveFavourites('e', store)
    expect(fav.write(new Set(['A']))).toBe(true)
    expect(fav.read()).toEqual(new Set(['A']))
    expect(liveFavourites('f', store).read().size).toBe(0)
    fav.write(new Set())
    expect(data.size).toBe(0)
    expect(liveFavourites('e', {...store, getItem: () => '?'}).read().size).toBe(0)
    expect(liveFavourites('e', null).write(new Set())).toBe(false)
})
