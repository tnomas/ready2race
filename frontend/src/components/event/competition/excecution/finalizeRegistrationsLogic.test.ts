import {describe, expect, test} from 'vitest'
import {showExistingMatchesHint} from './finalizeRegistrationsLogic.ts'

describe('Dialogtexte', () => {
    test('Hinweis auf bestehende Läufe nur, wenn es welche gibt (unbekannt: zeigen)', () => {
        expect(showExistingMatchesHint(0)).toBe(false)
        expect(showExistingMatchesHint(3)).toBe(true)
        expect(showExistingMatchesHint(null)).toBe(true)
    })
})
