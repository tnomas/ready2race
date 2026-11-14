import {Box} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {PageHeader} from '@components/ui'
import BoardsPanel from '@components/event/board/BoardsPanel'
import NoticeJumpLink from '@components/eventNotice/NoticeJumpLink.tsx'
import {eventInfoRoute} from '@routes'
import {useUser} from '@contexts/user/UserContext.ts'
import {readBoardGlobal, readEventGlobal} from '@authorization/privileges.ts'

/**
 * Die Verwaltungsseite der Boards (öffentliche Anzeigen). Bis zum Board-Umbau (10.08.2026)
 * rotierte hier die Info-Seite selbst durch ihre Views; die Anzeige läuft jetzt ausschließlich
 * über die öffentlichen Board-URLs (/board/{eventId}/{boardId}), diese Seite konfiguriert sie
 * nur noch.
 *
 * Seit dem 14.11.2026 der Bereich „Boards" der App Anzeigen (ADR-0112). Die Livestream-Szenen
 * haben ihre eigene Seite (App Livestream), die Zeitnahme-Posten liegen in der App Zeitnahme
 * (Bereich „Posten") — beide wohnten früher zeitweise hier.
 */
const EventInfoPage = () => {
    const {t} = useTranslation()
    const {eventId} = eventInfoRoute.useParams()
    const user = useUser()

    // Das Panel gilt für sein eigenes Recht (READ BOARD), nicht nur für den Seitenzugriff
    // insgesamt — ein ungeprüfter Aufruf von getBoards liefe sonst in den 403 des Servers.
    return (
        <Box>
            <PageHeader
                title={t('apps.areas.boards')}
                actions={<NoticeJumpLink eventId={eventId} />}
            />
            {(user.checkPrivilege(readBoardGlobal) || user.checkPrivilege(readEventGlobal)) && (
                <BoardsPanel eventId={eventId} />
            )}
        </Box>
    )
}

export default EventInfoPage
