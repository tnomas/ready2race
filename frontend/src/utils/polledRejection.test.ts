import {describe, expect, it} from 'vitest'
import {APP_INACTIVE_RETRY_MS, REJECTED_RETRY_MS, classifyRejection} from './polledRejection.ts'

describe('classifyRejection', () => {
    it('404 hält an', () => {
        expect(classifyRejection(404)).toEqual({kind: 'notFound', retryAfterMs: null})
    })

    it('abgeschaltete App probiert in ruhigem Takt weiter', () => {
        expect(classifyRejection(403, {errorCode: 'EVENT_APP_INACTIVE'})).toEqual({
            kind: 'appInactive',
            retryAfterMs: APP_INACTIVE_RETRY_MS,
        })
        expect(APP_INACTIVE_RETRY_MS).toBeGreaterThanOrEqual(30_000)
        expect(APP_INACTIVE_RETRY_MS).toBeLessThanOrEqual(60_000)
    })

    it('ungültiges Token oder fehlendes Recht probiert nur sehr selten weiter', () => {
        for (const rejection of [
            classifyRejection(401),
            classifyRejection(401, {errorCode: 'EVENT_APP_INACTIVE'}),
            classifyRejection(403),
            classifyRejection(403, {errorCode: 'SOMETHING_ELSE'}),
            classifyRejection(403, 'kein Objekt'),
            classifyRejection(403, null),
        ]) {
            expect(rejection).toEqual({kind: 'unauthorized', retryAfterMs: REJECTED_RETRY_MS})
        }
        expect(REJECTED_RETRY_MS).toBeGreaterThan(APP_INACTIVE_RETRY_MS)
    })

    it('alles andere ist keine Ablehnung', () => {
        expect(classifyRejection(200)).toBeNull()
        expect(classifyRejection(304)).toBeNull()
        expect(classifyRejection(500)).toBeNull()
        expect(classifyRejection(502, {errorCode: 'EVENT_APP_INACTIVE'})).toBeNull()
    })
})
