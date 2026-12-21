import {describe, expect, it} from 'vitest'
import {canDuplicate, duplicateEventRequest, nameAfterToggle} from './duplicateEventLogic.ts'

const form = {name: ' Regatta 2027 ', firstDay: '2027-08-13', test: false, withRegistrations: false}

describe('duplicateEventRequest', () => {
    it('sendet Name ohne Rand und den neuen ersten Tag', () => {
        expect(duplicateEventRequest(form)).toEqual({
            name: 'Regatta 2027',
            firstDay: '2027-08-13',
            test: false,
            withRegistrations: false,
        })
    })

    it('lässt die Termine stehen, wenn kein Tag gewählt ist', () => {
        expect(duplicateEventRequest({...form, firstDay: ''}).firstDay).toBeUndefined()
    })

    it('kopiert Meldungen nur in eine Testveranstaltung', () => {
        expect(duplicateEventRequest({...form, withRegistrations: true}).withRegistrations).toBe(
            false,
        )
        expect(
            duplicateEventRequest({...form, test: true, withRegistrations: true}).withRegistrations,
        ).toBe(true)
    })
})

describe('canDuplicate', () => {
    it('verlangt einen Namen', () => {
        expect(canDuplicate(form)).toBe(true)
        expect(canDuplicate({...form, name: '   '})).toBe(false)
    })
})

describe('nameAfterToggle', () => {
    const suggestions = {copy: 'Regatta (Kopie)', test: 'Regatta (Test)'}
    it('wechselt den Vorschlag mit dem Schalter', () => {
        expect(nameAfterToggle('Regatta (Kopie)', suggestions, true)).toBe('Regatta (Test)')
        expect(nameAfterToggle('Regatta (Test)', suggestions, false)).toBe('Regatta (Kopie)')
    })
    it('lässt einen eigenen Namen stehen', () => {
        expect(nameAfterToggle('Generalprobe', suggestions, true)).toBe('Generalprobe')
    })
})
