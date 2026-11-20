import {TimingModeDto} from '@api/types.gen.ts'
import {
    DEFAULT_START_TONE_PLAN,
    PreviewTone,
    previewSchedule,
    sequenceSchedule,
    toneTotalMillis,
} from '@utils/timing/tonePlan.ts'
import {BOAT_PITCH_POSITIONS, boatPitch} from '@utils/timing/boatPitch.ts'

/**
 * Ein Zeitnahmetyp als Ablauf (ADR-0118): Countdown → Start → Zwischenzeit → Ziel, daneben der
 * Fehlstart. Jeder Schritt trägt den Ton, der an dieser Stelle wirklich klingt — den aufgelösten
 * Ton-Satz des Typs (eigener Satz, sonst Vorgabe der Veranstaltung, sonst eingebaut). Hören heißt:
 * genau diesen Plan abspielen, nicht einen nachgebauten.
 */
export type FlowStepKind = 'countdown' | 'start' | 'split' | 'finish' | 'falseStart'

export type FlowStep = {
    kind: FlowStepKind
    /** Was dort klingt, als Abspielplan (leer = still). */
    tones: PreviewTone[]
    /** Countdown: Vorlauf in Sekunden. */
    leadInSeconds?: number
    /** Zwischenzeit/Ziel: Ton je Boot unterschiedlich. */
    perBoat?: boolean
}

export type TimingFlow = {
    /** Die Hauptlinie in Reihenfolge. */
    main: FlowStep[]
    /** Fehlstart als Abzweig vom Start, wenn der Typ ihn erlaubt. */
    falseStart: FlowStep | null
}

/** Abstand der Töne, wenn „Ton je Boot" vorgeführt wird. */
const BOAT_AUDITION_GAP_MILLIS = 120

export function timingFlow(mode: TimingModeDto): TimingFlow {
    const tones = mode.resolvedToneSet
    const plan = tones.sequenceTonePlan ?? DEFAULT_START_TONE_PLAN
    const captureTones = (tone: TimingModeDto['resolvedToneSet']['finishTone']): PreviewTone[] =>
        tones.tonePerBoat
            ? Array.from({length: BOAT_PITCH_POSITIONS}, (_, i) => ({
                  atMillis: i * (toneTotalMillis(tone) + BOAT_AUDITION_GAP_MILLIS),
                  step: {...tone, offsetMillis: 0, frequencyHz: boatPitch(tone.frequencyHz, i + 1)},
              }))
            : [{atMillis: 0, step: {...tone, offsetMillis: 0}}]

    const main: FlowStep[] = []
    if (mode.startSequenceEnabled) {
        // Der Startton (Offset 0) gehört zum Start, die Töne davor zum Countdown.
        const before = plan.filter(step => step.offsetMillis < 0)
        const atStart = plan.filter(step => step.offsetMillis >= 0)
        main.push({
            kind: 'countdown',
            leadInSeconds: mode.leadInSeconds,
            tones: previewSchedule(before),
        })
        main.push({kind: 'start', tones: previewSchedule(atStart)})
    } else {
        main.push({kind: 'start', tones: []})
    }
    main.push({kind: 'split', tones: captureTones(tones.splitTone), perBoat: tones.tonePerBoat})
    main.push({kind: 'finish', tones: captureTones(tones.finishTone), perBoat: tones.tonePerBoat})

    return {
        main,
        falseStart:
            mode.startSequenceEnabled && mode.falseStartEnabled
                ? {kind: 'falseStart', tones: sequenceSchedule(tones.falseStartTone)}
                : null,
    }
}
