import {describe, expect, it} from 'vitest'
import {OfficialTimeDto} from '@api/types.gen.ts'
import {resultAtMatchDeviation} from './resultAtMatch.ts'

const official = (patch: Partial<OfficialTimeDto>): OfficialTimeDto => ({
    competitionMatchTeam: 'team',
    event: 'event',
    penaltyMillis: 0,
    resultStatus: 'NONE',
    effectiveMillis: 126_712,
    dirty: false,
    ...patch,
})

describe('resultAtMatchDeviation', () => {
    it('Korrektur im Regattabüro: andere Zeit und Strafe am Lauf', () => {
        const row = official({
            teamResult: {
                timeMillis: 136_200,
                penaltySeconds: 10,
                penaltyNote: 'Bahn',
                failed: false,
            },
        })
        expect(resultAtMatchDeviation(row, 'ZEHNTEL')?.timeMillis).toBe(136_200)
    })

    it('übernommen wie berechnet: keine Abweichung (Genauigkeit wie die Übernahme)', () => {
        const row = official({teamResult: {timeMillis: 126_700, failed: false}})
        expect(resultAtMatchDeviation(row, 'ZEHNTEL')).toBeNull()
    })

    it('nichts am Lauf oder alter Server: keine Abweichung', () => {
        expect(
            resultAtMatchDeviation(official({teamResult: {failed: false}}), 'ZEHNTEL'),
        ).toBeNull()
        expect(resultAtMatchDeviation(official({}), 'ZEHNTEL')).toBeNull()
    })

    it('Ausfall am Lauf, Zeit in der Zeitnahme', () => {
        const row = official({teamResult: {failed: true, failedReason: 'DNS'}})
        expect(resultAtMatchDeviation(row, 'ZEHNTEL')?.failedReason).toBe('DNS')
    })
})
