import {Box, Button, Chip, IconButton, Stack, Tab, Tabs, Tooltip, Typography} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import CheckIcon from '@mui/icons-material/Check'
import TuneIcon from '@mui/icons-material/Tune'
import FullscreenIcon from '@mui/icons-material/Fullscreen'
import FullscreenExitIcon from '@mui/icons-material/FullscreenExit'
import ScienceIcon from '@mui/icons-material/Science'
import {useTranslation} from 'react-i18next'
import {StreamSceneDto} from '@api/types.gen'
import {isPanelStale, secondsSincePush} from '../panel/streamPanelHealth'
import {DIRECTOR_COLORS} from './directorTheme'

interface DirectorHeaderProps {
    eventName: string | null
    scenes: StreamSceneDto[]
    sceneId: string | null
    onSelectScene: (sceneId: string) => void
    /** Kanalzustand der gewählten Szene — null, solange keine Szene gewählt ist. */
    health: {
        connected: boolean
        lastReceivedAt: number | null
        now: number
        trialMode: boolean
    } | null
    fullscreen: boolean
    onToggleFullscreen: () => void
    /** Fehlt, wenn die Startseite ohnehin wieder hierher leitete (nur diese App). */
    onBack?: () => void
    /**
     * Einrichten (ADR-0118): nur für wen die Szenen ändern darf. Aktiv trägt der Kopf einen
     * „+"-Reiter für eine neue Szene und den Knopf „Fertig".
     */
    setup?: {active: boolean; onToggle: () => void; onAddScene: () => void; busy: boolean}
}

/**
 * Kopfzeile des Regie-Boards: Zurück, Titel, die Szenen als Reiter (eine Szene ist ein Shot in
 * Wirecast — die Regie springt zwischen ihnen wie zwischen Kameras), rechts der Kanalzustand
 * und der Vollbild-Schalter. Die Sendepause-Warnung nutzt die 30-s-Schwelle des Panels
 * (`streamPanelHealth.ts`), nicht die 45 s der Bühne — hier liest ein Mensch mit, der früher
 * hinsehen soll, als die Bühne von sich aus Einblendungen sperrt.
 */
const DirectorHeader = ({
    eventName,
    scenes,
    sceneId,
    onSelectScene,
    health,
    fullscreen,
    onToggleFullscreen,
    onBack,
    setup,
}: DirectorHeaderProps) => {
    const {t} = useTranslation()
    const stale = health ? isPanelStale(health.lastReceivedAt, health.now) : false
    const seconds = health ? secondsSincePush(health.lastReceivedAt, health.now) : null

    const healthChip = (() => {
        if (!health) return null
        if (stale && seconds !== null) {
            return (
                <Chip
                    size="small"
                    color="warning"
                    label={t('event.stream.director.health.stale', {seconds})}
                />
            )
        }
        if (!health.connected) {
            return (
                <Chip
                    size="small"
                    color="default"
                    label={t('event.stream.director.health.connecting')}
                />
            )
        }
        return (
            <Chip
                size="small"
                label={t('event.stream.director.health.live')}
                sx={{
                    backgroundColor: 'rgba(77, 159, 133, 0.18)',
                    color: DIRECTOR_COLORS.ready,
                    fontWeight: 700,
                }}
            />
        )
    })()

    return (
        <Stack
            direction="row"
            alignItems="center"
            spacing={1.5}
            useFlexGap
            flexWrap={{xs: 'wrap', md: 'nowrap'}}
            sx={{
                px: 1.5,
                py: 0.75,
                borderBottom: `1px solid ${DIRECTOR_COLORS.border}`,
                backgroundColor: DIRECTOR_COLORS.paper,
                flexShrink: 0,
            }}>
            {onBack && (
                <IconButton
                    onClick={onBack}
                    aria-label={t('event.stream.director.back')}
                    sx={{width: 48, height: 48, cursor: 'pointer'}}>
                    <ArrowBackIcon />
                </IconButton>
            )}
            <Box sx={{minWidth: 0, flex: {xs: 1, md: 'none'}}}>
                <Typography
                    component="h1"
                    variant="subtitle1"
                    sx={{fontWeight: 800, lineHeight: 1.1}}>
                    {t('event.stream.director.title')}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{display: 'block'}}>
                    {eventName ?? ''}
                </Typography>
            </Box>
            <Tabs
                value={sceneId ?? false}
                onChange={(_, value) => onSelectScene(value)}
                variant="scrollable"
                scrollButtons="auto"
                // Auf dem Telefon in eine eigene Zeile unter Titel und Knöpfen.
                sx={{
                    flex: 1,
                    minWidth: {xs: '100%', md: 0},
                    order: {xs: 10, md: 0},
                    minHeight: 48,
                    '& .MuiTab-root': {minHeight: 48, fontWeight: 700},
                }}>
                {scenes.map(scene => (
                    <Tab
                        key={scene.id}
                        value={scene.id}
                        label={scene.name}
                        icon={
                            scene.trialMode ? (
                                <ScienceIcon
                                    sx={{fontSize: '1rem', color: DIRECTOR_COLORS.noFeed}}
                                />
                            ) : undefined
                        }
                        iconPosition="end"
                    />
                ))}
            </Tabs>
            {setup?.active && (
                <Tooltip title={t('event.stream.setup.addScene')}>
                    <span>
                        <IconButton
                            onClick={setup.onAddScene}
                            disabled={setup.busy}
                            aria-label={t('event.stream.setup.addScene')}
                            sx={{
                                width: 44,
                                height: 44,
                                cursor: 'pointer',
                                border: `1px dashed ${DIRECTOR_COLORS.border}`,
                            }}>
                            <AddIcon />
                        </IconButton>
                    </span>
                </Tooltip>
            )}
            {health?.trialMode && (
                <Chip
                    size="small"
                    icon={<ScienceIcon />}
                    label={t('event.stream.director.trial.chip')}
                    sx={{
                        backgroundColor: 'rgba(245, 179, 66, 0.18)',
                        color: DIRECTOR_COLORS.noFeed,
                        fontWeight: 700,
                    }}
                />
            )}
            {healthChip}
            {setup && (
                <Button
                    onClick={setup.onToggle}
                    variant={setup.active ? 'contained' : 'outlined'}
                    color={setup.active ? 'warning' : 'inherit'}
                    startIcon={setup.active ? <CheckIcon /> : <TuneIcon />}
                    aria-pressed={setup.active}
                    sx={{minHeight: 40, cursor: 'pointer', flexShrink: 0}}>
                    {setup.active ? t('event.stream.setup.done') : t('event.stream.setup.start')}
                </Button>
            )}
            <Tooltip title={t('event.stream.director.fullscreen')}>
                <IconButton
                    onClick={onToggleFullscreen}
                    aria-label={t('event.stream.director.fullscreen')}
                    aria-pressed={fullscreen}
                    sx={{width: 48, height: 48, cursor: 'pointer'}}>
                    {fullscreen ? <FullscreenExitIcon /> : <FullscreenIcon />}
                </IconButton>
            </Tooltip>
        </Stack>
    )
}

export default DirectorHeader
