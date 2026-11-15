import {describe, expect, test} from 'vitest'
import deTranslations from '@i18n/de/translations.json'
import enTranslations from '@i18n/en/translations.json'
import daTranslations from '@i18n/da/translations.json'
import {networkError} from '@utils/request.ts'
import {callActionsOffered, matchCallErrorKey, matchCallKeys} from './matchCall.ts'

const lookup = (tree: unknown, key: string) =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], tree)

describe('Aufrufen: ein Fehlertext für beide Wege', () => {
    test('beendeter Lauf, egal über welchen Endpunkt', () => {
        const dashboard = {message: 'x', errorCode: 'LIVE_DASHBOARD_MATCH_ALREADY_FINISHED'}
        const slot = {message: 'x', errorCode: 'SCHEDULE_SLOT_MATCH_ALREADY_FINISHED'}
        expect(matchCallErrorKey(dashboard)).toBe('event.match.call.error.alreadyFinished')
        expect(matchCallErrorKey(slot)).toBe('event.match.call.error.alreadyFinished')
    })

    test('Netzfehler und alles andere', () => {
        expect(matchCallErrorKey(networkError(new Error('offline')))).toBe('common.error.network')
        expect(matchCallErrorKey({message: 'Forbidden'})).toBe('event.match.call.error.failed')
        expect(matchCallErrorKey(undefined)).toBe('event.match.call.error.failed')
    })

    test('alle Texte in de, en und da; „Aufrufen" heißt überall gleich', () => {
        const keys = [
            ...Object.values(matchCallKeys),
            'event.match.call.error.alreadyFinished',
            'event.match.call.error.failed',
        ]
        for (const tree of [deTranslations, enTranslations, daTranslations]) {
            for (const key of keys) expect(typeof lookup(tree, key), key).toBe('string')
        }
        expect(lookup(deTranslations, matchCallKeys.call)).toBe('Aufrufen')
        expect(lookup(deTranslations, matchCallKeys.uncall)).toBe('Aufruf zurücknehmen')
    })
})

describe('callActionsOffered', () => {
    test('bietet Aufrufen und Zurücknehmen in jedem Zustand außer Klärung an', () => {
        expect(callActionsOffered('UPCOMING')).toBe(true)
        expect(callActionsOffered('PREPARING')).toBe(true)
        expect(callActionsOffered('RUNNING')).toBe(true)
        expect(callActionsOffered(undefined)).toBe(true)
        expect(callActionsOffered('CLARIFICATION')).toBe(false)
    })
})
