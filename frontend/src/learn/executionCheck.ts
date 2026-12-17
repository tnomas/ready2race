import type {CompetitionMatchDto} from '@api/types.gen'
import {getCompetitionExecutionProgress} from '@api/sdk.gen'

/** Je Wettkampf genau ein Abruf, höchstens zwei gleichzeitig. Nur auf Anforderung. */
export async function executionMatches(
    eventId: string,
    competitions: string[],
    signal: AbortSignal,
) {
    const ids = [...new Set(competitions)]
    const matches = new Map<string, CompetitionMatchDto>()
    const worker = async () => {
        while (!signal.aborted) {
            const competitionId = ids.pop()
            if (!competitionId) return
            const {data} = await getCompetitionExecutionProgress({
                path: {eventId, competitionId},
                signal,
            })
            if (!data) throw Error()
            for (const round of data.rounds)
                for (const match of round.matches) matches.set(match.id, match)
        }
    }
    await Promise.all([worker(), worker()])
    return matches
}
