import {describe, expect, it} from 'vitest'
import {EventDto} from '@api/types.gen.ts'
import {
    applyEventSettingsPatch,
    EventSettingsApi,
    writeEventSettings,
} from './eventSettingsWrite.ts'
import {EventSettingsSectionKey} from './eventSettingsSections.ts'

const event: EventDto = {
    id: 'e1',
    name: 'DM Coastal',
    description: 'alt',
    location: 'Kiel',
    invoicePrefix: 'DM',
    published: false,
    registrationsFinalized: false,
    teamNumbersAsStartNumbers: false,
    challengeEvent: false,
    allowSelfSubmission: false,
    submissionNeedsVerification: false,
    allowParticipantSelfRegistration: false,
    chainProgressionMode: 'DEAKTIVIERT',
    autoCreateFollowingRounds: false,
    showBreaksOnPublicBoards: false,
    publicResultsVisibility: 'FINISHED_ONLY',
    executionAutoRefresh: true,
    executionAutoRefreshSeconds: 5,
}

type Call = {section: EventSettingsSectionKey; eventId: string; body: unknown}

/** Ein Server im Speicher, der je Abschnitt mitschreibt und auf Wunsch einen Abschnitt verweigert. */
const fakeApi = (forbidden: EventSettingsSectionKey[] = []) => {
    const calls: Call[] = []
    const handler =
        (section: EventSettingsSectionKey) =>
        async (eventId: string, body: unknown): Promise<{error?: unknown}> => {
            calls.push({section, eventId, body})
            return forbidden.includes(section) ? {error: {status: 403}} : {}
        }
    const api: EventSettingsApi = {
        setup: handler('setup'),
        planning: handler('planning'),
        registration: handler('registration'),
        raceDay: handler('raceDay'),
        results: handler('results'),
        cash: handler('cash'),
        displays: handler('displays'),
    }
    return {api, calls}
}

describe('writeEventSettings', () => {
    it('schreibt ein Feld über seinen Abschnitt, nur mit diesem Feld', async () => {
        const {api, calls} = fakeApi()
        const result = await writeEventSettings('e1', {invoicePrefix: 'CRF26'}, api)
        expect(result).toEqual({ok: true})
        expect(calls).toEqual([{section: 'cash', eventId: 'e1', body: {invoicePrefix: 'CRF26'}}])
    })

    it('leert über clear', async () => {
        const {api, calls} = fakeApi()
        await writeEventSettings('e1', {registrationAvailableTo: undefined}, api)
        expect(calls[0]).toMatchObject({
            section: 'registration',
            body: {clear: ['registrationAvailableTo']},
        })
    })

    it('Stammdaten gehen an setup', async () => {
        const {api, calls} = fakeApi()
        await writeEventSettings('e1', {published: true}, api)
        expect(calls.map(c => c.section)).toEqual(['setup'])
    })

    it('meldet den verweigerten Abschnitt und schreibt danach nichts mehr', async () => {
        const {api, calls} = fakeApi(['setup'])
        const result = await writeEventSettings('e1', {name: 'X', invoicePrefix: 'Y'}, api)
        expect(result).toEqual({ok: false, section: 'setup', error: {status: 403}, written: []})
        expect(calls).toHaveLength(1)
    })

    it('Teilfehler: nennt die schon geschriebenen Abschnitte', async () => {
        // Der Server hat setup übernommen, bevor cash verweigert wurde; die Oberfläche muss das
        // wissen, sonst zeigt sie den alten Namen, obwohl er gespeichert ist.
        const {api} = fakeApi(['cash'])
        const result = await writeEventSettings('e1', {name: 'X', invoicePrefix: 'Y'}, api)
        expect(result).toEqual({
            ok: false,
            section: 'cash',
            error: {status: 403},
            written: ['setup'],
        })
    })

    it('ein Fehler hält die Warteschlange nicht an', async () => {
        const {api, calls} = fakeApi(['setup'])
        const first = writeEventSettings('e1', {published: true}, api)
        const second = writeEventSettings('e1', {showBreaksOnPublicBoards: true}, api)
        expect((await first).ok).toBe(false)
        expect((await second).ok).toBe(true)
        expect(calls.map(c => c.section)).toEqual(['setup', 'displays'])
    })

    it('ein leerer Patch schreibt nichts', async () => {
        const {api, calls} = fakeApi()
        expect(await writeEventSettings('e1', {}, api)).toEqual({ok: true})
        expect(calls).toHaveLength(0)
    })
})

describe('applyEventSettingsPatch', () => {
    it('ändert nur die Felder des Patch', () => {
        const next = applyEventSettingsPatch(event, {published: true})
        expect(next.published).toBe(true)
        expect(next.name).toBe('DM Coastal')
        expect(next.executionAutoRefreshSeconds).toBe(5)
    })

    it('ein leeres Feld, das der Abschnitt nicht leeren kann, bleibt (wie auf dem Server)', () => {
        expect(applyEventSettingsPatch(event, {name: ''}).name).toBe('DM Coastal')
    })

    it('nur die Felder der geschriebenen Abschnitte', () => {
        const next = applyEventSettingsPatch(event, {name: 'X', invoicePrefix: 'Y'}, ['setup'])
        expect(next.name).toBe('X')
        expect(next.invoicePrefix).toBe('DM')
    })

    it('ein geleertes Feld fehlt danach', () => {
        expect(applyEventSettingsPatch(event, {description: undefined}).description).toBeUndefined()
        expect(applyEventSettingsPatch(event, {location: ''}).location).toBeUndefined()
    })
})
