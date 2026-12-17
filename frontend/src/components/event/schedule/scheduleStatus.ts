import type {ChipProps} from '@mui/material'
import type {EventScheduleSlotDto} from '@api/types.gen'
import {matchStatusChip, slotMatchStatus} from '../match/matchStatusChip'

/**
 * Der Chip in der Status-Spalte.
 *
 * Ist der Slot mit einem Lauf verknüpft, entscheidet der Lauf-Status — bis hierher stand dort nur
 * "Verknüpft", eine Aussage über den Plan statt über den Lauf. Programmpunkte und wartende Runden
 * haben keinen Lauf und behalten deshalb unverändert ihren Slot-Chip.
 *
 * [now] speist nur die Anzeige ("Überfällig", verstrichene Minuten); der Zustand selbst kommt vom
 * Server.
 */
export const stateChipProps = (
    slot: EventScheduleSlotDto,
    now: Date,
    t: (key: string, values?: Record<string, string | number>) => string,
): {label: string; color: ChipProps['color']; sx?: ChipProps['sx']} => {
    const matchStatus = slotMatchStatus(slot)
    if (matchStatus) {
        const chip = matchStatusChip(matchStatus, slot.startTime, now)
        return {
            label: t(chip.labelKey, chip.values),
            color: chip.color,
            sx: chip.strikeThrough ? {textDecoration: 'line-through'} : undefined,
        }
    }
    if (slot.matchFinishedAt) {
        return {label: t('event.schedule.state.finished'), color: 'success'}
    }
    switch (slot.state) {
        case 'WAITING':
            return {label: t('event.schedule.state.WAITING'), color: 'warning'}
        case 'LINKED':
            return {label: t('event.schedule.state.LINKED'), color: 'primary'}
        case 'OBSOLETE':
            return {
                label: t('event.schedule.state.OBSOLETE'),
                color: 'default',
                sx: {textDecoration: 'line-through'},
            }
        case 'SKIPPED':
            return {label: t('event.schedule.state.SKIPPED'), color: 'default'}
        case 'FREE':
        default:
            return {label: t('event.schedule.state.FREE'), color: 'default'}
    }
}
