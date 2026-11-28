import {useState} from 'react'
import {Box, Button, IconButton, Stack, Tooltip, Typography} from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import OpenInNewIcon from '@mui/icons-material/OpenInNewRounded'
import PhoneAndroidOutlined from '@mui/icons-material/PhoneAndroidOutlined'
import QrCode2Icon from '@mui/icons-material/QrCode2'
import SmartDisplayOutlinedIcon from '@mui/icons-material/SmartDisplayOutlined'
import {useTranslation} from 'react-i18next'
import {TimingStationDto} from '@api/types.gen.ts'
import {updateAppTimingGlobal, updateTimingGlobal} from '@authorization/privileges.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useFeedback} from '@utils/hooks.ts'
import {stationBoardPath, stationBoardUrl} from '@utils/timing/stationLink.ts'
import AreaButton from '@components/event/apps/AreaButton.tsx'
import TimingStationShareDialog from '@components/event/timing/TimingStationShareDialog.tsx'
import StationBoardLink from '@components/timing/StationBoardLink.tsx'

export type StationCaptureListProps = {
    eventId: string
    stations: readonly TimingStationDto[]
    /** Text ohne Posten: im Leitstand der Weg zum Anlegen, auf der Posten-Seite, wer anlegt. */
    emptyText: string
}

/**
 * Die Posten einer Veranstaltung mit den Wegen an die Arbeit (Spec 5.2): Erfassung öffnen,
 * Startbildschirm (Start- und Anzeige-Posten), Board-Adresse kopieren und – nur mit UPDATE TIMING,
 * wie der Server – per Link auf ein Gerät teilen; darunter der Weg in die mobile Erfassung der
 * Helfer-App (APP_TIMING). Ein Baustein für Leitstand › Geräte und die Posten-Seite; angelegt und
 * eingestellt wird nur auf der Strecke im Leitstand (ADR-0118).
 */
const StationCaptureList = ({eventId, stations, emptyText}: StationCaptureListProps) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const user = useUser()
    const mayShare = user.checkPrivilege(updateTimingGlobal)
    const mayCapture = user.checkPrivilege(updateAppTimingGlobal)
    const [shareStation, setShareStation] = useState<TimingStationDto | null>(null)

    const sorted = [...stations].sort((a, b) => a.sorting - b.sorting)

    return (
        <Stack spacing={1.5} sx={{minWidth: 0}}>
            <Typography variant={'body2'} color={'text.secondary'}>
                {mayShare ? t('timing.stationList.hint') : t('timing.stationList.hintOpen')}
            </Typography>
            {sorted.length === 0 ? (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {emptyText}
                </Typography>
            ) : (
                <Box
                    component={'ul'}
                    aria-label={t('timing.stationList.heading')}
                    sx={{
                        listStyle: 'none',
                        m: 0,
                        p: 0,
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 1,
                        '& > li + li': {borderTop: 1, borderColor: 'divider'},
                    }}>
                    {sorted.map(station => (
                        <Box
                            component={'li'}
                            key={station.id}
                            sx={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                columnGap: 1.5,
                                rowGap: 1,
                                px: 1.5,
                                py: 1,
                            }}>
                            <Box sx={{flex: '1 1 160px', minWidth: 0}}>
                                <Stack direction={'row'} spacing={0.5} alignItems={'center'}>
                                    <Typography component={'span'} noWrap sx={{fontWeight: 600}}>
                                        {/* Der Name führt auf das Board (ein ANZEIGE-Posten leitet
                                            selbst auf seine Anzeige weiter). */}
                                        <StationBoardLink eventId={eventId} stationId={station.id}>
                                            {station.name}
                                        </StationBoardLink>
                                    </Typography>
                                    <Tooltip title={t('timing.station.copyUrl')}>
                                        <IconButton
                                            size={'small'}
                                            aria-label={t('timing.station.copyUrl')}
                                            sx={{cursor: 'pointer'}}
                                            onClick={() => {
                                                void navigator.clipboard
                                                    .writeText(stationBoardUrl(eventId, station.id))
                                                    .then(() =>
                                                        feedback.success(
                                                            t('timing.station.urlCopied'),
                                                        ),
                                                    )
                                            }}>
                                            <ContentCopyIcon fontSize={'inherit'} />
                                        </IconButton>
                                    </Tooltip>
                                </Stack>
                                <Typography variant={'caption'} color={'text.secondary'}>
                                    {t(`timing.station.types.${station.type}`)}
                                </Typography>
                            </Box>
                            <Stack
                                direction={'row'}
                                flexWrap={'wrap'}
                                useFlexGap
                                gap={1}
                                sx={{minWidth: 0}}>
                                {station.type !== 'ANZEIGE' && (
                                    <Button
                                        size={'small'}
                                        variant={'outlined'}
                                        href={stationBoardPath(eventId, station.id)}
                                        target={'_blank'}
                                        rel={'noopener'}
                                        endIcon={<OpenInNewIcon />}
                                        aria-description={t('apps.frame.newWindow')}
                                        sx={{cursor: 'pointer'}}>
                                        {t('timing.station.openCapture')}
                                    </Button>
                                )}
                                {(station.type === 'START' || station.type === 'ANZEIGE') && (
                                    <Button
                                        size={'small'}
                                        variant={'outlined'}
                                        href={`${stationBoardPath(eventId, station.id)}/anzeige`}
                                        target={'_blank'}
                                        rel={'noopener'}
                                        startIcon={<SmartDisplayOutlinedIcon />}
                                        aria-description={t('apps.frame.newWindow')}
                                        sx={{cursor: 'pointer'}}>
                                        {t('timing.station.openStartDisplay')}
                                    </Button>
                                )}
                                {mayShare && (
                                    <Button
                                        size={'small'}
                                        startIcon={<QrCode2Icon />}
                                        onClick={() => setShareStation(station)}
                                        sx={{cursor: 'pointer'}}>
                                        {t('timing.station.share.action')}
                                    </Button>
                                )}
                            </Stack>
                        </Box>
                    ))}
                </Box>
            )}
            {mayCapture && (
                <Stack
                    direction={'row'}
                    flexWrap={'wrap'}
                    useFlexGap
                    alignItems={'center'}
                    gap={1.5}>
                    <AreaButton
                        eventId={eventId}
                        target={{kind: 'external', external: 'mobileCapture'}}
                        variant={'outlined'}
                        startIcon={<PhoneAndroidOutlined />}>
                        {t('timing.stationList.mobileCapture')}
                    </AreaButton>
                    <Typography variant={'body2'} color={'text.secondary'} sx={{minWidth: 0}}>
                        {t('timing.stationList.mobileCaptureHint')}
                    </Typography>
                </Stack>
            )}
            {shareStation !== null && (
                <TimingStationShareDialog
                    open
                    onClose={() => setShareStation(null)}
                    eventId={eventId}
                    station={shareStation}
                />
            )}
        </Stack>
    )
}

export default StationCaptureList
