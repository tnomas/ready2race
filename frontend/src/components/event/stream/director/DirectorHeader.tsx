import {Chip, IconButton, Tab, Tabs, Tooltip} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import ScienceIcon from '@mui/icons-material/Science'
import {useTranslation} from 'react-i18next'
import {StreamSceneDto} from '@api/types.gen'
import WorkplaceBar, {WorkplaceCloseAction} from '@components/workplace/WorkplaceBar.tsx'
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
    /** „Schließen“ des Arbeitsplatzes (`useWorkplaceClose`). */
    close: WorkplaceCloseAction
    /**
     * Einrichten (ADR-0118) hinter dem Zahnrad: nur für wen die Szenen ändern darf. Aktiv trägt der
     * Kopf einen „+"-Reiter für eine neue Szene, und am Zahnrad steht „Fertig".
     */
    setup?: {active: boolean; onToggle: () => void; onAddScene: () => void; busy: boolean}
}

/**
 * Kopfzeile des Regie-Boards im Kopf der Arbeitsplätze (`WorkplaceBar`): Name und Veranstaltung,
 * die Szenen als Reiter (eine Szene ist ein Shot in Wirecast — die Regie springt zwischen ihnen wie
 * zwischen Kameras), rechts Probemodus und Kanalzustand, Zahnrad, Vollbild, Schließen. Die Sendepause-Warnung nutzt die 30-s-Schwelle des Panels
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
    close,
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
        <WorkplaceBar
            title={t('workplace.names.director')}
            eventName={eventName}
            status={
                <>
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
                </>
            }
            settings={
                setup
                    ? {
                          active: setup.active,
                          onToggle: setup.onToggle,
                          label: t('workplace.setup'),
                      }
                    : undefined
            }
            fullscreen={{active: fullscreen, onToggle: onToggleFullscreen}}
            close={close}
            sx={{
                borderBottom: `1px solid ${DIRECTOR_COLORS.border}`,
                backgroundColor: DIRECTOR_COLORS.paper,
            }}>
            <Tabs
                value={sceneId ?? false}
                onChange={(_, value) => onSelectScene(value)}
                variant="scrollable"
                scrollButtons="auto"
                sx={{
                    flex: 1,
                    minWidth: 0,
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
        </WorkplaceBar>
    )
}

export default DirectorHeader
