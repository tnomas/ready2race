import {describe, expect, it} from 'vitest'
import {
    createFormReady,
    createOrganizerRequest,
    CreateOrganizerForm,
    isValidShortName,
    leadState,
    organizerErrorKey,
    suggestShortName,
} from './platformOrganizersLogic.ts'

const form = (patch: Partial<CreateOrganizerForm>): CreateOrganizerForm => ({
    name: 'Kieler Ruderclub',
    shortName: 'krc',
    leadMode: 'later',
    invite: {email: '', firstname: '', lastname: ''},
    ...patch,
})

describe('Kurzadresse', () => {
    it('schlägt aus dem Namen eine gültige Adresse vor', () => {
        expect(suggestShortName('Kieler Ruderclub e. V.')).toBe('kieler-ruderclub-e-v')
        expect(suggestShortName('Förde-Ruderer Glücksburg')).toBe('foerde-ruderer-gluecksburg')
        expect(suggestShortName('  --René & Co.--  ')).toBe('rene-co')
        expect(isValidShortName(suggestShortName('x'.repeat(80)))).toBe(true)
    })

    it('prüft wie der Server', () => {
        expect(isValidShortName('krc')).toBe(true)
        expect(isValidShortName('k-r-c')).toBe(true)
        expect(isValidShortName('-krc')).toBe(false)
        expect(isValidShortName('KRC')).toBe(false)
        expect(isValidShortName('')).toBe(false)
    })
})

describe('Leitung und Anfrage', () => {
    it('Zustand der Leitung', () => {
        expect(
            leadState({
                leads: [{userId: 'u', firstname: 'A', lastname: 'B', email: 'e'}],
                pendingLeadInvitations: 1,
            }),
        ).toBe('lead')
        expect(leadState({leads: [], pendingLeadInvitations: 1})).toBe('invited')
        expect(leadState({leads: [], pendingLeadInvitations: 0})).toBe('none')
    })

    it('Konto oder Einladung, nie beides', () => {
        expect(createFormReady(form({}))).toBe(true)
        expect(createFormReady(form({leadMode: 'account'}))).toBe(false)
        expect(createFormReady(form({leadMode: 'account', leadUserId: 'u'}))).toBe(true)
        expect(createFormReady(form({shortName: 'Ungültig'}))).toBe(false)

        const withAccount = createOrganizerRequest(
            form({
                leadMode: 'account',
                leadUserId: 'u',
                invite: {email: 'x@y.de', firstname: 'X', lastname: 'Y'},
            }),
            'DE',
            'http://localhost/invitation/',
        )
        expect(withAccount.leadUserId).toBe('u')
        expect(withAccount.copyFrom).toBeUndefined()
        expect(
            createOrganizerRequest(form({copyFrom: 'org-a'}), 'DE', 'http://localhost/invitation/')
                .copyFrom,
        ).toBe('org-a')
        expect(withAccount.leadInvitation).toBeUndefined()

        const invite = createOrganizerRequest(
            form({
                leadMode: 'invite',
                leadUserId: 'u',
                invite: {email: ' x@y.de ', firstname: 'X', lastname: 'Y'},
            }),
            'EN',
            'http://localhost/invitation/',
        )
        expect(invite.leadUserId).toBeUndefined()
        expect(invite.leadInvitation).toEqual({
            email: 'x@y.de',
            firstname: 'X',
            lastname: 'Y',
            language: 'EN',
            callbackUrl: 'http://localhost/invitation/',
        })
    })

    it('Fehlermeldungen', () => {
        expect(organizerErrorKey(409, 'ORGANIZER_SHORT_NAME_TAKEN')).toBe(
            'platform.organizers.error.shortNameTaken',
        )
        expect(organizerErrorKey(409, 'EMAIL_IN_USE')).toBe('platform.organizers.error.emailInUse')
        expect(organizerErrorKey(403)).toBe('platform.organizers.error.forbidden')
        expect(organizerErrorKey(500)).toBe('platform.organizers.error.unexpected')
    })
})
