import {useEffect, useState} from 'react'
import {
    Box,
    Button,
    Chip,
    FormControlLabel,
    MenuItem,
    Stack,
    Switch,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {getDocuments} from '@api/sdk.gen'
import {StreamGraphicSize, StreamSceneGraphicDto} from '@api/types.gen'
import {useFetch} from '@utils/hooks'
import {
    ALLOWED_PLACEMENTS,
    usesDisplaySeconds,
    usesImageDocument,
    usesListLength,
    usesMaterialToggle,
} from '../../streamGraphicCatalog'
import {classifyCourseImageDocuments} from '../../courseImageDocuments'
import {parseBoundedInt} from '../../boundedInt'
import {DIRECTOR_COLORS} from '../directorTheme'
import {GraphicPatch} from './streamSetupWrite'

/** Grenzen der Zahlenfelder — dieselben, die der Server an `StreamGraphicSettings` prüft. */
const BOUNDS = {
    displaySeconds: {min: 1, max: 600},
    listLength: {min: 1, max: 50},
} as const
type NumberField = keyof typeof BOUNDS

type Props = {
    eventId: string
    graphic: StreamSceneGraphicDto
    /**
     * Speichert die geänderten Felder genau dieser Grafik; die Schreibstelle liest frisch und
     * schreibt nacheinander (`streamSetupWrite.ts`), deshalb sperrt die Karte während des
     * Speicherns nichts — ein zweiter schneller Klick geht weder verloren noch setzt er den
     * ersten zurück.
     */
    onChange: (patch: GraphicPatch) => void
}

/**
 * Eine Grafik einstellen, während man sie in der Vorschau sieht (ADR-0118). Jede Änderung gilt
 * sofort — Schalter, Platz und Größe beim Antippen, Zahlen beim Verlassen des Felds oder mit Enter.
 */
const GraphicSetupCard = ({eventId, graphic, onChange}: Props) => {
    const {t} = useTranslation()
    const save = onChange

    // Nur die Bild-Grafik braucht die Dokumente; `getDocuments` verlangt READ EVENT, eine reine
    // Stream-Rolle bekommt 403 — das zeigt die Karte ausdrücklich an statt einer leeren Auswahl.
    const imageNeeded = usesImageDocument(graphic.type)
    const {data: documents, error: documentsError} = useFetch(
        signal => getDocuments({signal, path: {eventId}, query: {limit: 500}}),
        {preCondition: () => imageNeeded, deps: [eventId, imageNeeded]},
    )
    const documentsState = classifyCourseImageDocuments(documentsError, documents)

    return (
        <Stack spacing={1.5}>
            {/* Der Name der Grafik steht schon in der Zeile darüber, die die Karte aufklappt. */}
            <Stack direction={'row'} alignItems={'center'} justifyContent={'flex-end'}>
                <FormControlLabel
                    labelPlacement={'start'}
                    control={
                        <Switch
                            checked={graphic.enabled}
                            onChange={(_, enabled) => save({enabled})}
                        />
                    }
                    label={
                        graphic.enabled
                            ? t('event.stream.setup.enabled')
                            : t('event.stream.setup.disabled')
                    }
                />
            </Stack>

            <Box>
                <Typography variant={'caption'} color={'text.secondary'}>
                    {t('event.stream.scenes.graphicDialog.placement')}
                </Typography>
                <Stack direction={'row'} gap={0.75} flexWrap={'wrap'} sx={{mt: 0.5}}>
                    {ALLOWED_PLACEMENTS[graphic.type].map(placement => (
                        <Chip
                            key={placement}
                            label={t(`event.stream.scenes.placement.${placement}`)}
                            color={graphic.placement === placement ? 'primary' : 'default'}
                            variant={graphic.placement === placement ? 'filled' : 'outlined'}
                            // Wie der Klick in die Vorschau: der Platz schaltet die Grafik ein.
                            onClick={() => save({placement, enabled: true})}
                            sx={{cursor: 'pointer'}}
                        />
                    ))}
                </Stack>
                <Typography
                    variant={'caption'}
                    color={'text.secondary'}
                    component={'div'}
                    sx={{mt: 0.5}}>
                    {t('event.stream.setup.placementHint')}
                </Typography>
            </Box>

            <Stack direction={'row'} alignItems={'center'} gap={1.5} flexWrap={'wrap'}>
                <ToggleButtonGroup
                    exclusive
                    size={'small'}
                    value={graphic.size}
                    onChange={(_, value: StreamGraphicSize | null) => value && save({size: value})}>
                    <ToggleButton value={'COMPACT'} sx={{cursor: 'pointer'}}>
                        {t('event.stream.scenes.graphicDialog.size.COMPACT')}
                    </ToggleButton>
                    <ToggleButton value={'NORMAL'} sx={{cursor: 'pointer'}}>
                        {t('event.stream.scenes.graphicDialog.size.NORMAL')}
                    </ToggleButton>
                </ToggleButtonGroup>
                {(['displaySeconds', 'listLength'] as const)
                    .filter(f =>
                        (f === 'displaySeconds' ? usesDisplaySeconds : usesListLength)(
                            graphic.type,
                        ),
                    )
                    .map(field => (
                        <NumberSetting
                            key={field}
                            field={field}
                            value={graphic.settings[field] ?? null}
                            onCommit={value => save({settings: {[field]: value}})}
                        />
                    ))}
                {usesMaterialToggle(graphic.type) && (
                    <FormControlLabel
                        control={
                            <Switch
                                size={'small'}
                                checked={graphic.settings.showMaterial === true}
                                onChange={(_, showMaterial) => save({settings: {showMaterial}})}
                            />
                        }
                        label={t('event.stream.scenes.graphicDialog.showMaterial')}
                    />
                )}
            </Stack>

            {imageNeeded && documentsState.kind === 'loaded' && (
                <Box>
                    <TextField
                        select
                        size={'small'}
                        label={t('event.stream.scenes.graphicDialog.image')}
                        value={graphic.settings.imageDocument ?? ''}
                        onChange={e =>
                            save({
                                settings: {
                                    imageDocument: e.target.value === '' ? null : e.target.value,
                                },
                            })
                        }
                        sx={{minWidth: 240, maxWidth: '100%'}}>
                        <MenuItem value={''}>
                            {t('event.stream.scenes.graphicDialog.imageNone')}
                        </MenuItem>
                        {documentsState.documents.map(document => (
                            <MenuItem key={document.id} value={document.id}>
                                {document.name}
                            </MenuItem>
                        ))}
                    </TextField>
                    <Typography
                        variant={'caption'}
                        color={'text.secondary'}
                        component={'div'}
                        sx={{mt: 0.5}}>
                        {t('event.stream.scenes.graphicDialog.imageHint')}
                    </Typography>
                </Box>
            )}
            {imageNeeded && documentsState.kind === 'forbidden' && (
                <Typography variant={'body2'} sx={{color: DIRECTOR_COLORS.noFeed}}>
                    {t('event.stream.scenes.graphicDialog.imageForbidden')}
                </Typography>
            )}
            {imageNeeded && documentsState.kind === 'empty' && (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('event.stream.scenes.graphicDialog.imageEmpty')}
                </Typography>
            )}
            {imageNeeded && documentsState.kind === 'error' && (
                <Typography variant={'body2'} color={'error.main'}>
                    {t('event.stream.scenes.graphicDialog.imageLoadError')}
                </Typography>
            )}
        </Stack>
    )
}

/** Zahl mit Grenzen: getippt wird frei, gespeichert beim Verlassen oder mit Enter („Übernehmen"). */
const NumberSetting = ({
    field,
    value,
    onCommit,
}: {
    field: NumberField
    value: number | null
    onCommit: (value: number) => void
}) => {
    const {t} = useTranslation()
    const stored = value === null ? '' : String(value)
    const [draft, setDraft] = useState(stored)
    useEffect(() => setDraft(stored), [stored])
    const parsed = parseBoundedInt(draft, BOUNDS[field].min, BOUNDS[field].max)
    const dirty = draft !== stored
    const commit = () => {
        if (!dirty) return
        if (parsed === null) {
            setDraft(stored)
            return
        }
        onCommit(parsed)
    }
    return (
        <Stack direction={'row'} spacing={1} alignItems={'center'}>
            <TextField
                type={'number'}
                size={'small'}
                label={
                    field === 'displaySeconds'
                        ? t('event.stream.scenes.graphicDialog.displaySeconds')
                        : t('event.stream.scenes.graphicDialog.listLength')
                }
                value={draft}
                error={dirty && parsed === null}
                helperText={
                    dirty && parsed === null
                        ? t('event.stream.scenes.graphicDialog.numberRange', {
                              min: BOUNDS[field].min as number,
                              max: BOUNDS[field].max as number,
                          })
                        : undefined
                }
                onChange={e => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={e => {
                    if (e.key === 'Enter') commit()
                    if (e.key === 'Escape') setDraft(stored)
                }}
                slotProps={{htmlInput: BOUNDS[field]}}
                sx={{width: field === 'displaySeconds' ? 150 : 130}}
            />
            {dirty && parsed !== null && (
                <Button
                    size={'small'}
                    variant={'contained'}
                    onClick={commit}
                    sx={{cursor: 'pointer'}}>
                    {t('settings.row.apply')}
                </Button>
            )}
        </Stack>
    )
}

export default GraphicSetupCard
