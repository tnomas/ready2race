import {Button, ButtonProps} from '@mui/material'
import PlayArrow from '@mui/icons-material/PlayArrow'
import Undo from '@mui/icons-material/Undo'
import {useTranslation} from 'react-i18next'
import {matchCallKeys, MatchCallTarget} from './matchCall.ts'
import type {MatchCall} from './useMatchCall.ts'

/**
 * Der Knopf dazu: „Aufrufen" (gefüllt) für einen nicht aufgerufenen Lauf, „Aufruf zurücknehmen"
 * (leise) für einen aufgerufenen. Touch-Ziel 44 px (Tablet am Steg).
 */
const MatchCallButton = ({
    matchCall,
    target,
    called,
    size = 'medium',
    sx,
}: {
    matchCall: MatchCall
    target: MatchCallTarget
    called: boolean
    size?: ButtonProps['size']
    sx?: ButtonProps['sx']
}) => {
    const {t} = useTranslation()
    const busy = matchCall.busyMatchId === target.matchId
    return called ? (
        <Button
            size={size}
            variant={'text'}
            color={'inherit'}
            startIcon={<Undo />}
            disabled={busy}
            aria-label={t(matchCallKeys.uncallNamed, {label: target.label})}
            onClick={() => matchCall.uncall(target)}
            sx={{minHeight: 44, cursor: 'pointer', whiteSpace: 'nowrap', ...sx}}>
            {t(matchCallKeys.uncall)}
        </Button>
    ) : (
        <Button
            size={size}
            variant={'contained'}
            startIcon={<PlayArrow />}
            disabled={busy}
            aria-label={t(matchCallKeys.callNamed, {label: target.label})}
            onClick={() => void matchCall.call(target)}
            sx={{minHeight: 44, cursor: 'pointer', whiteSpace: 'nowrap', ...sx}}>
            {t(matchCallKeys.call)}
        </Button>
    )
}

export default MatchCallButton
