import {useEffect, useState} from 'react'
import {
    Box,
    Button,
    MenuItem,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material'
import ArrowBack from '@mui/icons-material/ArrowBack'
import ArrowForward from '@mui/icons-material/ArrowForward'
import DeleteOutline from '@mui/icons-material/DeleteOutline'
import OpenInNew from '@mui/icons-material/OpenInNew'
import QrCode2 from '@mui/icons-material/QrCode2'
import SmartDisplayOutlined from '@mui/icons-material/SmartDisplayOutlined'
import {useTranslation} from 'react-i18next'
import {
    TimingCaptureMode,
    TimingStationDto,
    TimingStationRequest,
    TimingStationType,
} from '@api/types.gen.ts'
import {armedGateApplies} from '@utils/timing/armed.ts'
import {stationBoardUrl} from '@utils/timing/stationLink.ts'

const TYPES: TimingStationType[] = ['START', 'SPLIT', 'FINISH', 'ANZEIGE']

/** Der Request eines Postens nach einer Änderung (der Server ersetzt alle Felder). */
export const stationRequest = (
    station: TimingStationDto,
    patch: Partial<TimingStationRequest>,
): TimingStationRequest => {
    const merged: TimingStationRequest = {
        name: station.name,
        type: station.type,
        sorting: station.sorting,
        linkedStation: station.linkedStation ?? null,
        captureMode: station.captureMode,
        ...patch,
    }
    // Nur ANZEIGE spiegelt einen Start; sonst wird die Verknüpfung verworfen.
    return {...merged, linkedStation: merged.type === 'ANZEIGE' ? merged.linkedStation : null}
}

type Props = {
    eventId: string
    station: TimingStationDto
    starts: TimingStationDto[]
    busy: boolean
    canMoveLeft: boolean
    canMoveRight: boolean
    onSave: (patch: Partial<TimingStationRequest>) => void
    onMove: (direction: -1 | 1) => void
    onShare: () => void
    onDelete: () => void
}

/**
 * Einen Posten am Ort einstellen (ADR-0118): Name, Art, Betriebsart, gespiegelter Start; dazu das
 * Gerät (Link mit Zugang teilen), das Board öffnen, verschieben, löschen. Jede Änderung gilt sofort.
 */
const StationEditor = ({
    eventId,
    station,
    starts,
    busy,
    canMoveLeft,
    canMoveRight,
    onSave,
    onMove,
    onShare,
    onDelete,
}: Props) => {
    const {t} = useTranslation()
    const [name, setName] = useState(station.name)
    useEffect(() => setName(station.name), [station.name])
    const nameDirty = name !== station.name
    const commitName = () => {
        if (!nameDirty) return
        if (name.trim() === '') setName(station.name)
        else onSave({name: name.trim()})
    }
    // Die Betriebsart wirkt nur, wo die Sperre greift (Zwischenzeit, Ziel) — sonst ausgeblendet.
    const captureModeMatters = armedGateApplies(station.type, 'ARMED')
    const url = stationBoardUrl(eventId, station.id)

    return (
        <Stack spacing={2}>
            <Stack
                direction={{xs: 'column', sm: 'row'}}
                spacing={2}
                alignItems={{sm: 'flex-start'}}>
                <TextField
                    label={t('timing.station.name')}
                    value={name}
                    disabled={busy}
                    error={nameDirty && name.trim() === ''}
                    onChange={e => setName(e.target.value)}
                    onBlur={commitName}
                    onKeyDown={e => {
                        if (e.key === 'Enter') commitName()
                        if (e.key === 'Escape') setName(station.name)
                    }}
                    sx={{flex: 1, minWidth: 0}}
                />
                <TextField
                    select
                    label={t('timing.station.type')}
                    value={station.type}
                    disabled={busy}
                    onChange={e => onSave({type: e.target.value as TimingStationType})}
                    sx={{minWidth: 200}}>
                    {TYPES.map(type => (
                        <MenuItem key={type} value={type}>
                            {t(`timing.station.types.${type}`)}
                        </MenuItem>
                    ))}
                </TextField>
            </Stack>

            {captureModeMatters && (
                <Box>
                    <Typography variant={'subtitle2'}>
                        {t('timing.station.captureMode.label')}
                    </Typography>
                    <ToggleButtonGroup
                        exclusive
                        size={'small'}
                        value={station.captureMode}
                        disabled={busy}
                        onChange={(_, value: TimingCaptureMode | null) =>
                            value && onSave({captureMode: value})
                        }
                        sx={{mt: 0.5}}>
                        {(['ONETOUCH', 'ARMED'] as const).map(mode => (
                            <ToggleButton key={mode} value={mode} sx={{cursor: 'pointer'}}>
                                {t(`timing.station.captureMode.${mode}`)}
                            </ToggleButton>
                        ))}
                    </ToggleButtonGroup>
                    <Typography
                        variant={'caption'}
                        color={'text.secondary'}
                        component={'div'}
                        sx={{mt: 0.5}}>
                        {t('timing.station.captureMode.hint')}
                    </Typography>
                </Box>
            )}

            {station.type === 'ANZEIGE' && (
                <Box>
                    <TextField
                        select
                        label={t('timing.station.linkedStation.label')}
                        value={station.linkedStation ?? ''}
                        disabled={busy}
                        onChange={e =>
                            onSave({linkedStation: e.target.value === '' ? null : e.target.value})
                        }
                        sx={{minWidth: 260, maxWidth: '100%'}}>
                        <MenuItem value={''}>{t('timing.station.linkedStation.all')}</MenuItem>
                        {starts.map(s => (
                            <MenuItem key={s.id} value={s.id}>
                                {s.name}
                            </MenuItem>
                        ))}
                    </TextField>
                    <Typography
                        variant={'caption'}
                        color={'text.secondary'}
                        component={'div'}
                        sx={{mt: 0.5}}>
                        {t('timing.station.linkedStation.hint')}
                    </Typography>
                </Box>
            )}

            <Stack direction={'row'} gap={1} flexWrap={'wrap'}>
                {station.type !== 'ANZEIGE' && (
                    <>
                        <Button
                            variant={'outlined'}
                            size={'small'}
                            startIcon={<ArrowBack />}
                            disabled={busy || !canMoveLeft}
                            onClick={() => onMove(-1)}
                            sx={{cursor: 'pointer'}}>
                            {t('timing.setup.course.moveEarlier')}
                        </Button>
                        <Button
                            variant={'outlined'}
                            size={'small'}
                            endIcon={<ArrowForward />}
                            disabled={busy || !canMoveRight}
                            onClick={() => onMove(1)}
                            sx={{cursor: 'pointer'}}>
                            {t('timing.setup.course.moveLater')}
                        </Button>
                    </>
                )}
                <Button
                    variant={'outlined'}
                    size={'small'}
                    startIcon={<QrCode2 />}
                    onClick={onShare}
                    sx={{cursor: 'pointer'}}>
                    {t('timing.setup.course.device')}
                </Button>
                {station.type !== 'ANZEIGE' && (
                    <Button
                        size={'small'}
                        startIcon={<OpenInNew />}
                        href={url}
                        target={'_blank'}
                        rel={'noopener'}
                        sx={{cursor: 'pointer'}}>
                        {t('timing.station.openCapture')}
                    </Button>
                )}
                {(station.type === 'START' || station.type === 'ANZEIGE') && (
                    <Button
                        size={'small'}
                        startIcon={<SmartDisplayOutlined />}
                        href={`${url}/anzeige`}
                        target={'_blank'}
                        rel={'noopener'}
                        sx={{cursor: 'pointer'}}>
                        {t('timing.station.openStartDisplay')}
                    </Button>
                )}
                <Box sx={{flex: 1}} />
                <Button
                    size={'small'}
                    color={'error'}
                    startIcon={<DeleteOutline />}
                    disabled={busy}
                    onClick={onDelete}
                    sx={{cursor: 'pointer'}}>
                    {t('common.delete')}
                </Button>
            </Stack>
        </Stack>
    )
}

export default StationEditor
