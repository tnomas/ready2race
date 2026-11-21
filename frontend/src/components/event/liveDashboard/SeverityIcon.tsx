import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import CancelIcon from '@mui/icons-material/Cancel'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import RadioButtonUncheckedIcon from '@mui/icons-material/RadioButtonUnchecked'
import AssignmentLateIcon from '@mui/icons-material/AssignmentLate'
import {Tooltip} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {EffectiveSeverity} from '@api/types.gen.ts'
import {RowCheckSignal} from './rowCheckSignal.ts'

/**
 * Draußen zählt Kontrast: die dunklen Palette-Varianten bleiben auch bei Sonne lesbar, während die
 * konfigurierten main-Töne verblassen.
 */
const SeverityIcon = ({severity, size = 28}: {severity: EffectiveSeverity; size?: number}) => {
    const sx = {fontSize: size, display: 'block'}
    switch (severity) {
        case 'OK':
            return <CheckCircleIcon sx={{...sx, color: 'success.dark'}} />
        case 'WARNING':
            return <WarningAmberIcon sx={{...sx, color: 'warning.dark'}} />
        case 'CRITICAL':
            return <CancelIcon sx={{...sx, color: 'error.dark'}} />
        case 'NEUTRAL':
            return <RadioButtonUncheckedIcon sx={{...sx, color: 'text.disabled'}} />
    }
}

const severityColor: Record<EffectiveSeverity, string> = {
    OK: 'success.dark',
    WARNING: 'warning.dark',
    CRITICAL: 'error.dark',
    NEUTRAL: 'text.disabled',
}

/**
 * Das Prüf-Zeichen einer Bootszeile mit Beschriftung: eine offene Teilnahmebedingung hat ein
 * eigenes Zeichen (Klemmbrett), Rechnung/Arena das Ampel-Zeichen (Befund R-31). Der Start wird
 * dadurch nicht gesperrt – das entscheidet der Besitzer.
 */
export const RowCheckIcon = ({signal, size = 28}: {signal: RowCheckSignal; size?: number}) => {
    const {t} = useTranslation()
    const title =
        signal.kind === 'requirement'
            ? t('event.liveDashboard.rowCheck.requirement')
            : t(`event.liveDashboard.rowCheck.${signal.severity}`)
    return (
        <Tooltip title={title}>
            <span role="img" aria-label={title} style={{display: 'block'}}>
                {signal.kind === 'requirement' ? (
                    <AssignmentLateIcon
                        sx={{
                            fontSize: size,
                            display: 'block',
                            color: severityColor[signal.severity],
                        }}
                    />
                ) : (
                    <SeverityIcon severity={signal.severity} size={size} />
                )}
            </span>
        </Tooltip>
    )
}

export default SeverityIcon
