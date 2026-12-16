import type {ApiError, ShiftPreviewDto, ShiftPreviewEntryDto} from '@api/types.gen'
import {runRequest, isRequestNetworkError} from '@utils/request'
export type ShiftRequest = (dryRun: boolean) => Promise<{data?: ShiftPreviewDto; error?: ApiError}>

/** Vor der Änderung noch einmal mit demselben Formular rechnen. Kein automatischer zweiter Schreibversuch. */
export async function verifiedShift(
    expected: readonly ShiftPreviewEntryDto[],
    request: ShiftRequest,
) {
    const check = await runRequest(undefined, () => request(true))
    if (isRequestNetworkError(check.error)) return {kind: 'offline'} as const
    if (check.error) return {kind: 'rejected', error: check.error} as const
    const actual = check.data?.entries
    if (
        !actual ||
        check.data?.applied !== false ||
        !expected.length ||
        actual.length !== expected.length ||
        actual.some(
            (row, i) =>
                row.slotId !== expected[i].slotId ||
                row.oldStartTime !== expected[i].oldStartTime ||
                row.newStartTime !== expected[i].newStartTime,
        )
    )
        return {kind: 'stale'} as const
    const result = await runRequest(undefined, () => request(false))
    if (
        result.error &&
        !isRequestNetworkError(result.error) &&
        result.error.status?.value >= 400 &&
        result.error.status.value < 500
    )
        return {kind: 'rejected', error: result.error} as const
    if (result.error || result.data?.applied !== true) return {kind: 'uncertain'} as const
    return {kind: 'applied'} as const
}
