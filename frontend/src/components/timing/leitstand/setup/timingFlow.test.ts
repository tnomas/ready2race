import {describe, expect, it} from 'vitest'
import {TimingModeDto} from '@api/types.gen.ts'
import {DEFAULT_START_TONE_PLAN} from '@utils/timing/tonePlan.ts'
import {timingFlow} from './timingFlow.ts'

const mode = (patch: Partial<TimingModeDto> = {}): TimingModeDto => ({
    id: 'm1',
    event: 'e1',
    name: 'Wellenstart',
    startSequenceEnabled: true,
    boatKeysPrimary: '123456',
    falseStartEnabled: true,
    startGrouping: 'WELLE',
    leadInSeconds: 60,
    resolvedToneSet: {
        sequenceTonePlan: null,
        splitTone: {frequencyHz: 700, durationMillis: 100},
        finishTone: {frequencyHz: 880, durationMillis: 150},
        falseStartTone: [
            {offsetMillis: 0, frequencyHz: 300, durationMillis: 200},
            {offsetMillis: 400, frequencyHz: 300, durationMillis: 600},
        ],
        tonePerBoat: false,
    },
    ...patch,
})

describe('timingFlow', () => {
    it('zeigt Countdown, Start, Zwischenzeit, Ziel und den Fehlstart als Abzweig', () => {
        const flow = timingFlow(mode())
        expect(flow.main.map(s => s.kind)).toEqual(['countdown', 'start', 'split', 'finish'])
        expect(flow.main[0].leadInSeconds).toBe(60)
        expect(flow.falseStart?.tones).toHaveLength(2)
    })

    it('teilt den eingebauten Startplan in Countdown-Töne und Startton', () => {
        const flow = timingFlow(mode())
        const countdown = flow.main[0].tones
        const start = flow.main[1].tones
        expect(countdown).toHaveLength(DEFAULT_START_TONE_PLAN.length - 1)
        expect(start).toHaveLength(1)
        expect(start[0].step.frequencyHz).toBe(900)
    })

    it('ohne Startsequenz: kein Countdown, kein Fehlstart, stiller Start', () => {
        const flow = timingFlow(mode({startSequenceEnabled: false}))
        expect(flow.main.map(s => s.kind)).toEqual(['start', 'split', 'finish'])
        expect(flow.main[0].tones).toEqual([])
        expect(flow.falseStart).toBeNull()
    })

    it('kein Fehlstart, wo der Typ ihn nicht erlaubt', () => {
        expect(timingFlow(mode({falseStartEnabled: false})).falseStart).toBeNull()
    })

    it('Ton je Boot: das Ziel führt die Tonleiter vor, Position 1 ist der Zielton', () => {
        const flow = timingFlow(
            mode({resolvedToneSet: {...mode().resolvedToneSet, tonePerBoat: true}}),
        )
        const finish = flow.main.find(s => s.kind === 'finish')!
        expect(finish.perBoat).toBe(true)
        expect(finish.tones.length).toBeGreaterThan(1)
        expect(finish.tones[0].step.frequencyHz).toBe(880)
        expect(finish.tones[1].atMillis).toBeGreaterThan(0)
    })
})
