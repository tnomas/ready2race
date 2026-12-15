import {describe, expect, it} from 'vitest'
import type {TFunction} from 'i18next'
import {racePlan} from './racePlan'
import {mapFormToCompetitionSetupDto} from './common'

const t = ((key: string) => key) as TFunction
describe('Rundenplan für neue Wettkämpfe', () => {
    it('lässt beim direkten Finale die Teamanzahl offen', () => {
        const rounds = racePlan('final', 6, false, t)
        const dto = mapFormToCompetitionSetupDto({rounds})
        expect(dto.rounds).toHaveLength(1)
        expect(dto.rounds[0].matches?.[0].teams).toBeUndefined()
    })
    it('weist die besten Setzplätze aus der offenen Qualifikation dem Finale zu', () => {
        const rounds = racePlan('qualifying', 4, false, t)
        const dto = mapFormToCompetitionSetupDto({rounds})
        expect(dto.rounds[0].isQualification).toBe(true)
        expect(dto.rounds[1].matches?.[0]).toMatchObject({teams: 4, participants: [1, 2, 3, 4]})
    })
    it('setzt bei sechs Teams zwei Freilose und ordnet die beiden Finalläufe zu', () => {
        const rounds = racePlan('knockout', 6, true, t)
        const dto = mapFormToCompetitionSetupDto({rounds})
        expect(dto.rounds[0].matches?.filter(m => m.teams === 1)).toHaveLength(2)
        expect(dto.rounds[1].matches?.map(m => m.participants)).toEqual([
            [1, 4],
            [2, 3],
        ])
        expect(dto.rounds[2].matches?.map(m => m.participants)).toEqual([
            [1, 2],
            [3, 4],
        ])
        expect(dto.rounds[2].placesOption).toBe('CUSTOM')
    })
    it('überschreibt keine Vorlage und erzeugt keinen Plan beim Überspringen', () => {
        expect(racePlan('template', 4, false, t)).toEqual([])
        expect(racePlan('later', 4, false, t)).toEqual([])
    })
    it('verwirft ungültige Startplatzzahlen', () => {
        for (const n of [0, 1, 2.5, 129]) expect(racePlan('qualifying', n, false, t)).toEqual([])
    })
})
