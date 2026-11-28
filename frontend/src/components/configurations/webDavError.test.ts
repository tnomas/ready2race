import {describe, expect, test} from 'vitest'
import {webDavLoadErrorKey} from './webDavError.ts'

describe('webDavLoadErrorKey', () => {
    test('unerreichbarer Server: eigener Satz statt der allgemeinen Meldung', () => {
        expect(webDavLoadErrorKey({errorCode: 'WEBDAV_UNREACHABLE'}, 'folders')).toBe(
            'webDAV.import.error.unreachable',
        )
        expect(webDavLoadErrorKey({errorCode: 'WEBDAV_UNREACHABLE'}, 'options')).toBe(
            'webDAV.import.error.unreachable',
        )
    })

    test('sonst die Meldung des Abrufs', () => {
        expect(webDavLoadErrorKey({status: 500}, 'folders')).toBe('webDAV.import.error.loadFolders')
        expect(webDavLoadErrorKey(undefined, 'options')).toBe('webDAV.import.error.loadOptions')
    })
})
