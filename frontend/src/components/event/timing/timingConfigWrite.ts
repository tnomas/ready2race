import {getEventTimingConfig, updateEventTimingConfig} from '@api/sdk.gen.ts'
import {EventTimingConfigDto, EventTimingConfigRequest} from '@api/types.gen.ts'
import {isDefaultStartDisplay} from '@utils/timing/startDisplay.ts'
import {createKeyedQueue} from '@components/event/settings/keyedQueue.ts'
import {isRequestNetworkError, networkError} from '@utils/request.ts'

/**
 * Die EINE Stelle, über die die Zeitnahme-Konfiguration der Veranstaltung geschrieben wird
 * (ADR-0118, Gegenstück zu `writeEventSettings`).
 *
 * `PUT /event/{id}/timing-config` ersetzt die ganze Konfiguration. Bis A3b schrieben zwei Stellen
 * sie aus ihrem eigenen Ladestand: das Formular der Einstellungen (alles, was beim Öffnen galt) und
 * der Dialog am Startbildschirm (alles, was beim Öffnen des Dialogs galt). Wer in einer Stelle
 * speicherte, setzte still zurück, was die andere inzwischen geändert hatte. Hier wird deshalb vor
 * jedem Schreiben **frisch gelesen**, nur der Patch ersetzt und je Veranstaltung nacheinander
 * geschrieben.
 */
export type TimingConfigPatch = Partial<EventTimingConfigRequest>

export type TimingConfigApi = {
    read: (eventId: string) => Promise<{data?: EventTimingConfigDto; error?: unknown}>
    write: (eventId: string, body: EventTimingConfigRequest) => Promise<{error?: unknown}>
}

export type TimingConfigResult =
    | {ok: true; config: EventTimingConfigDto}
    | {ok: false; stage: 'read' | 'write'; error: unknown}

// Netzfehler wirft der Client; hier werden sie zur Marke wie bei `runRequest`.
const caught = async <T>(call: () => Promise<T>): Promise<T | {error: unknown}> => {
    try {
        return await call()
    } catch (e) {
        return {error: networkError(e)}
    }
}

const defaultApi: TimingConfigApi = {
    read: eventId => caught(() => getEventTimingConfig({path: {eventId}})),
    write: (eventId, body) => caught(() => updateEventTimingConfig({path: {eventId}, body})),
}

/** Der Text zu einem gescheiterten Schreiben (Netz, ungültige Werte, sonst unerwartet). */
export function timingConfigErrorKey(
    result: Extract<TimingConfigResult, {ok: false}>,
): 'common.error.network' | 'event.timing.invalid' | 'common.error.unexpected' {
    if (isRequestNetworkError(result.error)) return 'common.error.network'
    const status = (result.error as {status?: {value?: number}} | undefined)?.status?.value
    return status === 422 ? 'event.timing.invalid' : 'common.error.unexpected'
}

/**
 * Der Request aus dem frischen Stand und dem Patch, mit den Regeln, die früher das Formular beim
 * Speichern anwandte: Startlisten- und Importformat gibt es nur für die Fremdsysteme, den
 * automatischen Abruf nur für RaceClocker — eine unsichtbare Voreinstellung, die still an alle
 * Wettkämpfe vererbt wird, wäre die unangenehmste Art einer vergessenen Einstellung. Takte,
 * Genauigkeit und Anzeige reisen unverändert mit: ein Systemwechsel soll sie nicht verlieren. Ein
 * Startbildschirm-Block, der den Vorgaben gleicht, wird wieder `null` (die Veranstaltung folgt dann
 * späteren Änderungen der Vorgaben, statt sie einzufrieren).
 */
export function applyTimingConfigPatch(
    fresh: EventTimingConfigDto,
    patch: TimingConfigPatch,
): EventTimingConfigRequest {
    const merged: EventTimingConfigRequest = {...fresh, ...patch}
    const system = merged.timingSystem ?? null
    const external = system === 'RACECLOCKER' || system === 'WEBSCORER'
    return {
        ...merged,
        timingSystem: system,
        startlistConfig: external ? (merged.startlistConfig ?? null) : null,
        resultImportConfig: external ? (merged.resultImportConfig ?? null) : null,
        autoPull: system === 'RACECLOCKER' && merged.autoPull,
        startDisplay:
            merged.startDisplay && !isDefaultStartDisplay(merged.startDisplay)
                ? merged.startDisplay
                : null,
    }
}

const enqueue = createKeyedQueue()

/** Schreibt die Felder des [patch]: frisch lesen, Patch anwenden, schreiben — nacheinander je Veranstaltung. */
export function writeTimingConfig(
    eventId: string,
    patch: TimingConfigPatch,
    api: TimingConfigApi = defaultApi,
): Promise<TimingConfigResult> {
    return enqueue(eventId, async (): Promise<TimingConfigResult> => {
        const {data: fresh, error: readError} = await api.read(eventId)
        if (readError || !fresh) return {ok: false, stage: 'read', error: readError}
        const body = applyTimingConfigPatch(fresh, patch)
        const {error: writeError} = await api.write(eventId, body)
        if (writeError) return {ok: false, stage: 'write', error: writeError}
        return {ok: true, config: {...fresh, ...body}}
    })
}
