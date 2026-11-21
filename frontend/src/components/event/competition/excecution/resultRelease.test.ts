import {describe, expect, it} from 'vitest'
import {resultReleaseAction, resultReleaseChip, resultReleaseState} from './resultRelease.ts'

const finished = {finishedAt: '2026-11-21T03:00:00', resultReleasedAt: undefined}

describe('resultReleaseState', () => {
    it('ohne Schalter (oder älterer Server) kein Freigabe-Zustand', () => {
        expect(resultReleaseState(finished, false)).toBe('NONE')
        expect(resultReleaseState(finished, undefined)).toBe('NONE')
    })

    it('nur beendete Läufe warten auf Freigabe', () => {
        expect(resultReleaseState({finishedAt: undefined}, true)).toBe('NONE')
        expect(resultReleaseState(finished, true)).toBe('PENDING')
        expect(
            resultReleaseState({...finished, resultReleasedAt: '2026-11-21T03:05:00'}, true),
        ).toBe('RELEASED')
    })
})

describe('resultReleaseChip und resultReleaseAction', () => {
    it('vermerkt „nicht freigegeben“ und bietet die passende Aktion nur mit Recht', () => {
        expect(resultReleaseChip('PENDING')?.color).toBe('warning')
        expect(resultReleaseChip('NONE')).toBeNull()
        expect(resultReleaseAction('PENDING', true)).toBe('releaseResult')
        expect(resultReleaseAction('RELEASED', true)).toBe('revokeRelease')
        expect(resultReleaseAction('PENDING', false)).toBeNull()
        expect(resultReleaseAction('NONE', true)).toBeNull()
    })
})
