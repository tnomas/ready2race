import {Alert, AlertTitle, Box, Button, Collapse, Link} from '@mui/material'
import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {getPendingResultReleases, releaseAllResults} from '@api/sdk.gen.ts'
import {readResultGlobal, updateResultGlobal} from '@authorization/privileges.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useEventRefresh} from '@utils/eventChange/useEventRefresh'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {roundMatchLabel} from '@utils/roundMatchLabel.ts'

type Props = {
    eventId: string
    /** Nur die Läufe dieses Wettkampfs nennen (Durchführung); freigegeben wird immer alles. */
    competitionId?: string
    /** Nach der Freigabe: die Ansicht darunter neu laden. */
    onReleased?: () => void
}

/** Alle 30 Sekunden als Sicherheitsnetz; der Kanal der Veranstaltung meldet Änderungen sofort. */
const POLL_MS = 30_000

/**
 * Was auf die Freigabe wartet (Befund N-22 vom 21.12.2026): Mit „Ergebnisse erst nach Freigabe
 * veröffentlichen“ steht ein beendeter Lauf öffentlich als „Ergebnis folgt“, bis jemand ihn
 * freigibt - bisher je Lauf im ⋮-Menü der Durchführung, und niemand sah, wie viele hängen. Der
 * Hinweis nennt die Zahl und gibt alle auf einmal frei. Ohne die Einstellung und ohne wartende
 * Läufe rendert er nichts.
 */
const PendingReleaseNotice = ({eventId, competitionId, onReleased}: Props) => {
    const {t} = useTranslation()
    const user = useUser()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const mayRead = user.checkPrivilege(readResultGlobal)
    const mayRelease = user.checkPrivilege(updateResultGlobal)
    const [expanded, setExpanded] = useState(false)
    const [releasing, setReleasing] = useState(false)

    const {data, pending, reload} = useFetch(
        signal => getPendingResultReleases({signal, path: {eventId}}),
        {deps: [eventId], preCondition: () => mayRead},
    )
    useEventRefresh(eventId, mayRead ? POLL_MS : undefined, pending, reload)

    const all = data?.pending ?? []
    if (!mayRead || data == null || !data.requireRelease || all.length === 0) return null

    const here = competitionId ? all.filter(match => match.competitionId === competitionId) : all
    const elsewhere = all.length - here.length

    const release = () =>
        confirmAction(
            async () => {
                const {data: released, error} = await runRequest(setReleasing, () =>
                    releaseAllResults({path: {eventId}}),
                )
                if (error) {
                    feedback.error(
                        t(
                            isRequestNetworkError(error)
                                ? 'common.error.network'
                                : 'event.competition.execution.release.all.error',
                        ),
                    )
                } else {
                    feedback.success(
                        t('event.competition.execution.release.all.done', {
                            count: released?.released ?? 0,
                        }),
                    )
                    onReleased?.()
                }
                reload()
            },
            {
                title: t('event.competition.execution.release.all.confirmTitle'),
                content: t('event.competition.execution.release.all.confirmText', {
                    count: all.length,
                }),
                okText: t('event.competition.execution.release.all.action', {count: all.length}),
            },
        )

    return (
        <Alert
            severity="warning"
            action={
                mayRelease ? (
                    <Button
                        color="inherit"
                        disabled={releasing}
                        onClick={release}
                        sx={{whiteSpace: 'nowrap', fontWeight: 700}}>
                        {t('event.competition.execution.release.all.action', {count: all.length})}
                    </Button>
                ) : undefined
            }>
            <AlertTitle>
                {t('event.competition.execution.release.all.title', {count: all.length})}
            </AlertTitle>
            {t('event.competition.execution.release.all.text')}{' '}
            {competitionId !== undefined && elsewhere > 0 && here.length > 0
                ? t('event.competition.execution.release.all.split', {
                      here: here.length,
                      elsewhere,
                  })
                : null}{' '}
            <Link
                component="button"
                type="button"
                onClick={() => setExpanded(open => !open)}
                sx={{cursor: 'pointer', verticalAlign: 'baseline'}}>
                {expanded
                    ? t('event.competition.execution.release.all.hideList')
                    : t('event.competition.execution.release.all.showList')}
            </Link>
            <Collapse in={expanded} unmountOnExit>
                <Box component="ul" sx={{m: 0, mt: 1, pl: 2.5}}>
                    {all.map(match => (
                        <li key={match.matchId}>
                            {[
                                [
                                    match.competitionIdentifier,
                                    match.competitionShortName ?? match.competitionName,
                                ]
                                    .filter(Boolean)
                                    .join(' '),
                                roundMatchLabel(match.roundName, match.matchName),
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </li>
                    ))}
                </Box>
            </Collapse>
            {!mayRelease && (
                <Box sx={{mt: 1}}>{t('event.competition.execution.release.all.noRight')}</Box>
            )}
        </Alert>
    )
}

export default PendingReleaseNotice
