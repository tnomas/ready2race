import {Box, ButtonBase, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {StreamGraphicType, StreamPlacement, StreamSceneGraphicDto} from '@api/types.gen'
import {STREAM_PLACEMENTS} from '../../streamPlacement'
import {DIRECTOR_COLORS} from '../directorTheme'
import {canPlace, graphicsAt, PLACEMENT_ZONES} from './streamSetupLogic'

type Props = {
    graphics: StreamSceneGraphicDto[]
    selected: StreamGraphicType | null
    onSelect: (type: StreamGraphicType) => void
    onPlace: (placement: StreamPlacement) => void
}

/**
 * Das Platz-Raster über dem Programmbild (ADR-0118): Man wählt eine Grafik dort an, wo sie zu
 * sehen ist, und stellt sie um, indem man einen anderen Platz anklickt. Ist eine Grafik gewählt,
 * leuchten die Plätze, an denen sie stehen darf; die übrigen treten zurück.
 */
const PlacementMap = ({graphics, selected, onSelect, onPlace}: Props) => {
    const {t} = useTranslation()
    const selectedGraphic = graphics.find(g => g.type === selected) ?? null

    return (
        <Box sx={{position: 'absolute', inset: 0}}>
            {STREAM_PLACEMENTS.map(placement => {
                const zone = PLACEMENT_ZONES[placement]
                const here = graphicsAt(graphics, placement)
                const allowed = selectedGraphic ? canPlace(selectedGraphic.type, placement) : false
                const current =
                    selectedGraphic?.enabled === true && selectedGraphic.placement === placement
                const target = allowed && !current
                return (
                    <Box
                        key={placement}
                        sx={{
                            position: 'absolute',
                            left: `${zone.left}%`,
                            top: `${zone.top}%`,
                            width: `${zone.width}%`,
                            height: `${zone.height}%`,
                            p: '2px',
                        }}>
                        <Box
                            sx={{
                                position: 'relative',
                                width: '100%',
                                height: '100%',
                                borderRadius: 1,
                                border: '1px dashed',
                                borderColor: target
                                    ? DIRECTOR_COLORS.noFeed
                                    : current
                                      ? 'primary.main'
                                      : 'rgba(255,255,255,0.18)',
                                bgcolor: target ? 'rgba(245, 179, 66, 0.10)' : 'transparent',
                                opacity:
                                    selectedGraphic && !allowed && here.length === 0 ? 0.35 : 1,
                                transition: 'background-color 120ms, border-color 120ms',
                            }}>
                            {target && (
                                <ButtonBase
                                    onClick={() => onPlace(placement)}
                                    aria-label={t('event.stream.setup.placeHere', {
                                        graphic: t(
                                            `event.stream.scenes.type.${selectedGraphic!.type}`,
                                        ),
                                        placement: t(`event.stream.scenes.placement.${placement}`),
                                    })}
                                    sx={{
                                        position: 'absolute',
                                        inset: 0,
                                        borderRadius: 1,
                                        cursor: 'pointer',
                                        alignItems: 'flex-end',
                                        justifyContent: 'flex-end',
                                        p: 0.5,
                                    }}>
                                    <Typography
                                        variant={'caption'}
                                        sx={{color: DIRECTOR_COLORS.noFeed, fontWeight: 700}}>
                                        {t('event.stream.setup.placeHereShort')}
                                    </Typography>
                                </ButtonBase>
                            )}
                            <Box
                                sx={{
                                    position: 'relative',
                                    display: 'flex',
                                    flexWrap: 'wrap',
                                    gap: 0.5,
                                    p: 0.5,
                                    pointerEvents: 'none',
                                }}>
                                {here.map(g => (
                                    <ButtonBase
                                        key={g.type}
                                        onClick={() => onSelect(g.type)}
                                        aria-pressed={g.type === selected}
                                        sx={{
                                            pointerEvents: 'auto',
                                            cursor: 'pointer',
                                            px: 0.75,
                                            py: 0.25,
                                            borderRadius: 0.75,
                                            fontSize: '0.72rem',
                                            fontWeight: 700,
                                            lineHeight: 1.4,
                                            color: g.type === selected ? '#0b111c' : '#fff',
                                            bgcolor:
                                                g.type === selected
                                                    ? 'primary.main'
                                                    : 'rgba(11, 17, 28, 0.78)',
                                            border: '1px solid rgba(255,255,255,0.25)',
                                            backdropFilter: 'blur(2px)',
                                        }}>
                                        {t(`event.stream.scenes.type.${g.type}`)}
                                    </ButtonBase>
                                ))}
                            </Box>
                        </Box>
                    </Box>
                )
            })}
        </Box>
    )
}

export default PlacementMap
