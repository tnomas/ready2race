import {getTimingStations, updateTimingStation} from '@api/sdk.gen.ts'
import {TimingStationDto, TimingStationRequest} from '@api/types.gen.ts'
import {createKeyedQueue} from '@components/event/settings/keyedQueue.ts'
import {networkError} from '@utils/request.ts'

/** Der Request eines Postens nach einer Änderung (der Server ersetzt alle Felder). */
export const stationRequest = (
    station: TimingStationDto,
    patch: Partial<TimingStationRequest>,
): TimingStationRequest => {
    const merged: TimingStationRequest = {
        name: station.name,
        type: station.type,
        sorting: station.sorting,
        linkedStation: station.linkedStation ?? null,
        captureMode: station.captureMode,
        ...patch,
    }
    // Nur ANZEIGE spiegelt einen Start; sonst wird die Verknüpfung verworfen.
    return {...merged, linkedStation: merged.type === 'ANZEIGE' ? merged.linkedStation : null}
}

/**
 * Die Schreibstelle der Posten im Leitstand › Einrichten › Strecke (ADR-0118), nach dem Muster
 * von `writeTimingConfig`: frisch lesen, nur die Felder des Patch ersetzen, je Veranstaltung
 * nacheinander schreiben. `PUT …/timing/stations/{id}` ersetzt den ganzen Posten; aus dem Ladestand
 * gebaut setzte eine zweite schnelle Änderung (Name, dann gleich Betriebsart) die erste zurück,
 * ebenso ein zweites Fenster.
 */
export type StationApi = {
    read: (eventId: string) => Promise<{data?: TimingStationDto[]; error?: unknown}>
    write: (
        eventId: string,
        stationId: string,
        body: TimingStationRequest,
    ) => Promise<{error?: unknown}>
}

export type StationWriteResult = {ok: true} | {ok: false; error: unknown}

/** Der Posten ist inzwischen gelöscht (anderes Fenster). */
export const STATION_GONE = {kind: 'stationGone'} as const

const caught = async <T>(call: () => Promise<T>): Promise<T | {error: unknown}> => {
    try {
        return await call()
    } catch (e) {
        return {error: networkError(e)}
    }
}

const defaultApi: StationApi = {
    read: eventId => caught(() => getTimingStations({path: {eventId}})),
    write: (eventId, stationId, body) =>
        caught(() => updateTimingStation({path: {eventId, stationId}, body})),
}

const enqueue = createKeyedQueue()

export function writeStation(
    eventId: string,
    stationId: string,
    patch: Partial<TimingStationRequest>,
    api: StationApi = defaultApi,
): Promise<StationWriteResult> {
    return enqueue(eventId, async (): Promise<StationWriteResult> => {
        const {data, error: readError} = await api.read(eventId)
        if (readError || !data) return {ok: false, error: readError ?? STATION_GONE}
        const fresh = data.find(s => s.id === stationId)
        if (!fresh) return {ok: false, error: STATION_GONE}
        const {error} = await api.write(eventId, stationId, stationRequest(fresh, patch))
        return error ? {ok: false, error} : {ok: true}
    })
}
