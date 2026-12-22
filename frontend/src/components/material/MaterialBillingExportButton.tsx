import {useState} from 'react'
import {Button, Tooltip} from '@mui/material'
import DownloadIcon from '@mui/icons-material/Download'
import {useTranslation} from 'react-i18next'
import {getMaterialBillingCsv} from '@api/sdk.gen.ts'
import {useFeedback} from '@utils/hooks.ts'
import {runDownload} from '@utils/download.ts'
import {isRequestNetworkError} from '@utils/request.ts'
import {materialErrorKey} from './materialErrors.ts'

type Props = {
    eventId: string
    providerId: string
}

/**
 * Abrechnung als Export (ADR-0142): Das System stellt keine Rechnung, es legt Anbieter und Ausrichter
 * die bestätigten Anfragen je Verein als CSV hin. Dieselbe Datei für beide Seiten.
 */
const MaterialBillingExportButton = ({eventId, providerId}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [busy, setBusy] = useState(false)

    const download = async () => {
        if (busy) return
        const {downloaded, error} = await runDownload(
            setBusy,
            // Als Blob lesen: der Textweg würde die UTF-8-Kennung verschlucken, die Excel für die
            // Umlaute braucht.
            () => getMaterialBillingCsv({path: {eventId, providerId}, parseAs: 'blob'}),
            `Abrechnung-${eventId}.csv`,
        )
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error || !downloaded) {
            const key = materialErrorKey(error)
            feedback.error(key ? t(key) : t('common.error.unexpected'))
        }
    }

    return (
        <Tooltip title={t('material.dashboard.billingExportHint')}>
            <span>
                <Button
                    variant={'outlined'}
                    startIcon={<DownloadIcon />}
                    onClick={download}
                    disabled={busy}
                    data-material-billing-export
                    sx={{cursor: 'pointer'}}>
                    {t('material.dashboard.billingExport')}
                </Button>
            </span>
        </Tooltip>
    )
}

export default MaterialBillingExportButton
