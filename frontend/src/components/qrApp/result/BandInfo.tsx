import {Paper, Stack, Typography} from '@mui/material'
import {EmojiEvents} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {StaffQrCodeResponse} from '@components/qrApp/scanDecision.ts'

type Props = {
    response: StaffQrCodeResponse
    /** Beim Check-in stehen die Boote ohnehin darunter — dann wäre die Liste hier doppelt. */
    showCompetitions: boolean
}

/**
 * Die Wettkämpfe der Person. Name, Art des Bands und Verein stehen im Seitenkopf
 * (`ScanResultPage`); gibt es hier nichts zu zeigen, bleibt der Baustein weg.
 */
export const BandInfo = ({response, showCompetitions}: Props) => {
    const {t} = useTranslation()
    const competitions =
        response.type !== 'User' && 'competitions' in response ? (response.competitions ?? []) : []

    if (!showCompetitions || competitions.length === 0) return null

    return (
        <Paper variant="outlined" sx={{p: 2, width: 1}}>
            <Stack spacing={1}>
                <Stack direction="row" spacing={1} alignItems="center">
                    <EmojiEvents color="action" />
                    <Typography variant="subtitle2" component="h2" color="text.secondary">
                        {t('event.competition.competitions')}
                    </Typography>
                </Stack>
                <Stack component="ul" sx={{pl: 4, m: 0, listStyle: 'none'}}>
                    {competitions.map((comp, index) => (
                        <Typography key={index} component="li" sx={{overflowWrap: 'anywhere'}}>
                            {comp}
                        </Typography>
                    ))}
                </Stack>
            </Stack>
        </Paper>
    )
}
