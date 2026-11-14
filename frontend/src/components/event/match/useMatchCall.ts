import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {setLiveDashboardMatchActivated, updateMatchActivation} from '@api/sdk.gen.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {useFeedback} from '@utils/hooks.ts'
import {runRequest} from '@utils/request.ts'
import {matchCallErrorKey, matchCallKeys, MatchCallTarget, MatchCallVia} from './matchCall.ts'

export type MatchCall = {
    /** Ruft den Lauf auf — ohne Rückfrage: es ist umkehrbar und am Steg zählt jeder Klick. */
    call: (target: MatchCallTarget) => Promise<void>
    /** Nimmt den Aufruf nach Rückfrage zurück (löscht auch einen schon gesetzten Ist-Start). */
    uncall: (target: MatchCallTarget) => void
    /** Der Lauf, dessen Aufruf gerade unterwegs ist. */
    busyMatchId: string | null
}

/**
 * Die eine Umsetzung von „Aufrufen" / „Aufruf zurücknehmen" (ADR-0114) für Zeitplan, Band
 * „Jetzt", Durchführung und Schiedsrichter-Dashboard: derselbe Schreibweg je Recht (`via`),
 * dieselbe Rückfrage, dieselben Rückmeldungen. [onChanged] lädt die aufrufende Sicht nach — auch
 * nach einem Fehler, denn dann stimmt meist der angezeigte Stand nicht mehr.
 */
export const useMatchCall = (
    eventId: string,
    via: MatchCallVia,
    onChanged: () => void,
    /** Eigene Sperre je Lauf der aufrufenden Sicht (Dashboard: alle Knöpfe einer Karte). */
    busyOf?: (matchId: string) => (busy: boolean) => void,
): MatchCall => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const [busyMatchId, setBusyMatchId] = useState<string | null>(null)

    const send = async (target: MatchCallTarget, activated: boolean) => {
        const external = busyOf?.(target.matchId)
        const busy = (b: boolean) => {
            setBusyMatchId(b ? target.matchId : null)
            external?.(b)
        }
        const {error} = await runRequest(busy, () => {
            if (via === 'referee') {
                return setLiveDashboardMatchActivated({
                    path: {eventId, matchId: target.matchId},
                    query: {activated},
                })
            }
            return updateMatchActivation({
                path: {
                    eventId,
                    competitionId: target.competitionId ?? '',
                    competitionMatchId: target.matchId,
                },
                body: {activated},
            })
        })
        if (error) {
            feedback.error(t(matchCallErrorKey(error)))
        } else {
            feedback.success(
                t(activated ? matchCallKeys.called : matchCallKeys.uncalled, {
                    label: target.label,
                }),
            )
        }
        onChanged()
    }

    return {
        call: target => send(target, true),
        uncall: target =>
            confirmAction(() => void send(target, false), {
                content: t(matchCallKeys.uncallConfirm, {label: target.label}),
                okText: t(matchCallKeys.uncall),
            }),
        busyMatchId,
    }
}
