import {describe, expect, it} from 'vitest'
import type {OrganizerDto, OrganizerRequest} from '@api/types.gen.ts'
import {OrganizerApi, writeOrganizerField} from './organizerWrite.ts'

const deferred = () => {
    let resolve: () => void = () => {}
    const promise = new Promise<void>(r => (resolve = r))
    return {promise, resolve}
}

/** Ein Server im Speicher: `PUT` ersetzt die Stammdaten als Ganzes, wie der echte. */
const fakeServer = (initial: OrganizerDto) => {
    let stored = {...initial}
    const writes: OrganizerRequest[] = []
    const gates: ReturnType<typeof deferred>[] = []
    const api: OrganizerApi = {
        read: async () => ({data: {...stored}}),
        write: async (organizerId, body) => {
            const gate = deferred()
            gates.push(gate)
            await gate.promise
            writes.push(body)
            stored = {
                ...stored,
                id: organizerId,
                name: body.name,
                shortName: body.shortName,
                mailSenderName: body.mailSenderName,
                mailReplyTo: body.mailReplyTo,
            }
            return {}
        },
    }
    return {api, writes, gates, stored: () => stored}
}

const ORGANIZER: OrganizerDto = {id: 'o1', name: 'RC Kiel', shortName: 'rc-kiel'}

const flush = () => new Promise(r => setTimeout(r, 0))

describe('writeOrganizerField', () => {
    it('zwei Felder kurz nacheinander: das zweite Schreiben verliert das erste nicht', async () => {
        const server = fakeServer(ORGANIZER)
        const first = writeOrganizerField('o1', 'name', 'Ruderclub Kiel', server.api)
        const second = writeOrganizerField('o1', 'mailSenderName', 'Regattabüro', server.api)
        await flush()
        server.gates[0].resolve()
        await first
        await flush()
        server.gates[1].resolve()
        await second
        expect(server.writes).toHaveLength(2)
        expect(server.writes[1]).toMatchObject({
            name: 'Ruderclub Kiel',
            mailSenderName: 'Regattabüro',
        })
        expect(server.stored()).toMatchObject({
            name: 'Ruderclub Kiel',
            shortName: 'rc-kiel',
            mailSenderName: 'Regattabüro',
        })
    })

    it('liest frisch: was der Server schon hat, bleibt erhalten', async () => {
        const server = fakeServer({...ORGANIZER, mailReplyTo: 'buero@rc-kiel.de'})
        const done = writeOrganizerField('o1', 'name', 'RC Kiel e. V.', server.api)
        await flush()
        server.gates[0].resolve()
        expect(await done).toEqual({ok: true})
        expect(server.writes[0]).toEqual({
            name: 'RC Kiel e. V.',
            shortName: 'rc-kiel',
            mailSenderName: undefined,
            mailReplyTo: 'buero@rc-kiel.de',
        })
    })

    it('ein anderer Ausrichter im frischen Stand: nichts schreiben', async () => {
        const server = fakeServer({...ORGANIZER, id: 'o2'})
        const result = await writeOrganizerField('o1', 'name', 'X', server.api)
        expect(result.ok).toBe(false)
        expect(server.gates).toHaveLength(0)
    })

    it('Lesefehler und Schreibfehler kommen als Ergebnis zurück', async () => {
        const readFails: OrganizerApi = {
            read: async () => ({error: {status: {value: 500}}}),
            write: async () => ({}),
        }
        expect(await writeOrganizerField('o1', 'name', 'X', readFails)).toEqual({
            ok: false,
            error: {status: {value: 500}},
        })
        const writeFails: OrganizerApi = {
            read: async () => ({data: ORGANIZER}),
            write: async () => ({error: {errorCode: 'ORGANIZER_SHORT_NAME_TAKEN'}}),
        }
        expect(await writeOrganizerField('o1', 'shortName', 'rc-x', writeFails)).toEqual({
            ok: false,
            error: {errorCode: 'ORGANIZER_SHORT_NAME_TAKEN'},
        })
    })
})
