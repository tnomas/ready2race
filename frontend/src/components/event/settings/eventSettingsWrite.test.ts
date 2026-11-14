import {describe, expect, it} from 'vitest'
import {EventDto, UpdateEventRequest} from '@api/types.gen.ts'
import {
    applyEventSettingsPatch,
    EventSettingsApi,
    writeEventSettings,
} from './eventSettingsWrite.ts'

const stale: EventDto = {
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

/** Ein Server im Speicher: liest den aktuellen Stand, schreibt den ganzen Request. */
const fakeServer = (initial: EventDto) => {
    let current = {...initial}
    const writes: UpdateEventRequest[] = []
    const api: EventSettingsApi = {
        read: async () => ({data: {...current}}),
        write: async (_id, body) => {
            writes.push(body)
            current = {...current, ...body}
            return {}
        },
    }
    return {api, writes, current: () => current}
}

describe('applyEventSettingsPatch', () => {
    it('ändert nur die Felder des Patch', () => {
        const request = applyEventSettingsPatch(stale, {published: true})
        expect(request.published).toBe(true)
        expect(request.name).toBe('DM Coastal')
        expect(request.chainProgressionMode).toBe('DEAKTIVIERT')
        expect(request.executionAutoRefreshSeconds).toBe(5)
    })

    it('leert ein Feld, wenn der Patch es ausdrücklich auf undefined setzt', () => {
        const request = applyEventSettingsPatch(stale, {description: undefined})
        expect(request.description).toBeUndefined()
        expect(request.location).toBe('Kiel')
    })
})

describe('writeEventSettings', () => {
    it('liest vor dem Schreiben frisch: eine fremde Änderung bleibt stehen', async () => {
        const server = fakeServer(stale)
        // Ein anderes Fenster hat inzwischen die Automatik eingeschaltet.
        await server.api.write('e1', {
            ...applyEventSettingsPatch(stale, {chainProgressionMode: 'SCHIEDSRICHTER'}),
        })
        const result = await writeEventSettings('e1', {published: true}, server.api)
        expect(result.ok).toBe(true)
        expect(server.current().published).toBe(true)
        expect(server.current().chainProgressionMode).toBe('SCHIEDSRICHTER')
    })

    it('zwei schnelle Schreibvorgänge überschreiben sich nicht', async () => {
        const server = fakeServer(stale)
        await Promise.all([
            writeEventSettings('e1', {published: true}, server.api),
            writeEventSettings('e1', {showBreaksOnPublicBoards: true}, server.api),
        ])
        expect(server.current().published).toBe(true)
        expect(server.current().showBreaksOnPublicBoards).toBe(true)
        expect(server.writes).toHaveLength(2)
    })

    it('meldet Lesefehler ohne zu schreiben', async () => {
        const server = fakeServer(stale)
        const api: EventSettingsApi = {...server.api, read: async () => ({error: {status: 500}})}
        const result = await writeEventSettings('e1', {published: true}, api)
        expect(result).toEqual({ok: false, stage: 'read', error: {status: 500}})
        expect(server.writes).toHaveLength(0)
    })

    it('meldet Schreibfehler und hält die Warteschlange nicht an', async () => {
        const server = fakeServer(stale)
        let fail = true
        const api: EventSettingsApi = {
            read: server.api.read,
            write: async (id, body) => {
                if (fail) {
                    fail = false
                    return {error: {status: 403}}
                }
                return server.api.write(id, body)
            },
        }
        const first = writeEventSettings('e1', {published: true}, api)
        const second = writeEventSettings('e1', {invoicePrefix: 'X'}, api)
        expect((await first).ok).toBe(false)
        expect((await second).ok).toBe(true)
        expect(server.current().invoicePrefix).toBe('X')
        expect(server.current().published).toBe(false)
    })

    it('liefert den Stand nach dem Schreiben', async () => {
        const server = fakeServer(stale)
        const result = await writeEventSettings('e1', {invoicePrefix: 'Z'}, server.api)
        expect(result.ok && result.event.invoicePrefix).toBe('Z')
        expect(result.ok && result.event.name).toBe('DM Coastal')
    })
})
