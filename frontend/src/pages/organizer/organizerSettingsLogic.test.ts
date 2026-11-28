import {describe, expect, it} from 'vitest'
import {
    isShortNameValid,
    organizerEntryPath,
    organizerFormOf,
    organizerRequestOf,
} from './organizerSettingsLogic.ts'

describe('organizerSettingsLogic', () => {
    it('Kurzadresse wie der Server: klein, Ziffern, Bindestriche nur innen', () => {
        expect(isShortNameValid('rc-kiel-2')).toBe(true)
        for (const bad of ['', 'RC', 'rc kiel', '-rc', 'rc-', 'rä', 'a'.repeat(61)]) {
            expect(isShortNameValid(bad)).toBe(false)
        }
    })

    it('Einstiegsadresse', () => {
        expect(organizerEntryPath('rc-kiel')).toBe('/o/rc-kiel')
    })

    it('leere Absenderfelder fallen auf die Installation zurück', () => {
        const form = organizerFormOf({id: 'x', name: ' RC ', shortName: 'rc'})
        expect(form.mailSenderName).toBe('')
        expect(organizerRequestOf({...form, mailReplyTo: '  '})).toEqual({
            name: 'RC',
            shortName: 'rc',
            mailSenderName: undefined,
            mailReplyTo: undefined,
        })
    })
})
