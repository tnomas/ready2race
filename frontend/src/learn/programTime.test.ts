import {expect, it} from 'vitest'
import {programTime} from './programTime'

const show = programTime('dd.MM.yyyy', 'HH:mm', 'HH:mm:ss')
const start = new Date(2027, 7, 14, 23, 55).getTime()
it('zeigt Zeitpunkte und kurze Intervalle ohne unnötige Wiederholungen', () => {
    expect(show({start, end: start})).toBe('14.08.2027 23:55')
    expect(show({start, end: start + 60000})).toBe('14.08.2027 23:55 – 23:56')
})
it('kennzeichnet den Tageswechsel und behält Sekunden an beiden Grenzen', () => {
    expect(show({start, end: start + 301000})).toBe('14.08.2027 23:55:00 – 15.08.2027 00:00:01')
})
