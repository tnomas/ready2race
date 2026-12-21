import {useEffect, useState} from 'react'
import {
    Box,
    Button,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material'
import DeleteOutline from '@mui/icons-material/DeleteOutline'
import LinkIcon from '@mui/icons-material/Link'
import {useTranslation} from 'react-i18next'
import {StreamBackground, StreamSceneDto, StreamSceneRequest} from '@api/types.gen'
import {HEX_COLOR_REGEX} from '../../streamSceneValidation'
import {parseBoundedInt} from '../../boundedInt'

type Props = {
    scene: StreamSceneDto
    /** Sperrt nur das Löschen; Felder schreiben über die Schlange (`streamSetupWrite.ts`). */
    busy: boolean
    onSave: (patch: Partial<StreamSceneRequest>) => void
    onShare: () => void
    onDelete: () => void
}

/**
 * Die Szene selbst einstellen — Name, Hintergrund, Chroma-Farbe, Sicherheitsabstand — direkt neben
 * ihrer Vorschau (ADR-0118). Hintergrund gilt beim Antippen, Text und Zahlen mit Enter oder beim
 * Verlassen des Felds; ungültige Eingaben fallen auf den gespeicherten Wert zurück.
 */
const SceneSetupPanel = ({scene, busy, onSave, onShare, onDelete}: Props) => {
    const {t} = useTranslation()
    return (
        <Stack spacing={1.5}>
            <DraftField
                label={t('event.stream.scenes.name')}
                stored={scene.name}
                valid={v => v.trim() !== ''}
                error={t('event.stream.scenes.validation.name')}
                onCommit={v => onSave({name: v.trim()})}
            />
            <Stack direction={'row'} alignItems={'center'} gap={1.5} flexWrap={'wrap'}>
                <ToggleButtonGroup
                    exclusive
                    size={'small'}
                    value={scene.background}
                    aria-label={t('event.stream.scenes.background.label')}
                    onChange={(_, value: StreamBackground | null) =>
                        value &&
                        onSave({
                            background: value,
                            chromaColor:
                                value === 'CHROMA' ? (scene.chromaColor ?? '#00FF00') : null,
                        })
                    }>
                    <ToggleButton value={'TRANSPARENT'} sx={{cursor: 'pointer'}}>
                        {t('event.stream.scenes.background.TRANSPARENT')}
                    </ToggleButton>
                    <ToggleButton value={'CHROMA'} sx={{cursor: 'pointer'}}>
                        {t('event.stream.scenes.background.CHROMA')}
                    </ToggleButton>
                </ToggleButtonGroup>
                {scene.background === 'CHROMA' && (
                    <TextField
                        type={'color'}
                        label={t('event.stream.scenes.chromaColor')}
                        // Der Farbwähler meldet jede Bewegung; gespeichert wird beim Schließen.
                        defaultValue={scene.chromaColor ?? '#00FF00'}
                        key={scene.chromaColor ?? ''}
                        onBlur={e =>
                            HEX_COLOR_REGEX.test(e.target.value) &&
                            e.target.value !== scene.chromaColor &&
                            onSave({chromaColor: e.target.value})
                        }
                        sx={{width: 120}}
                    />
                )}
                <DraftField
                    label={t('event.stream.scenes.safeAreaPercent')}
                    type={'number'}
                    stored={String(scene.safeAreaPercent)}
                    valid={v => parseBoundedInt(v, 0, 100) !== null}
                    error={t('event.stream.scenes.validation.safeAreaPercent')}
                    onCommit={v => onSave({safeAreaPercent: parseBoundedInt(v, 0, 100)!})}
                    width={150}
                />
            </Stack>
            <Typography variant={'caption'} color={'text.secondary'}>
                {t('event.stream.scenes.safeAreaPercentHint')}
            </Typography>
            <Stack direction={'row'} gap={1} flexWrap={'wrap'}>
                <Button
                    variant={'outlined'}
                    startIcon={<LinkIcon />}
                    onClick={onShare}
                    sx={{cursor: 'pointer'}}>
                    {t('event.stream.director.shareLink')}
                </Button>
                {/* Löschen steht abgesetzt am anderen Ende der Zeile, nicht neben der Hauptaktion. */}
                <Box sx={{flex: 1}} />
                <Button
                    color={'error'}
                    size={'small'}
                    startIcon={<DeleteOutline />}
                    disabled={busy}
                    onClick={onDelete}
                    sx={{cursor: 'pointer'}}>
                    {t('event.stream.setup.deleteScene')}
                </Button>
            </Stack>
        </Stack>
    )
}

const DraftField = ({
    label,
    stored,
    valid,
    error,
    onCommit,
    type = 'text',
    width,
}: {
    label: string
    stored: string
    valid: (value: string) => boolean
    error: string
    onCommit: (value: string) => void
    type?: 'text' | 'number'
    width?: number
}) => {
    const [draft, setDraft] = useState(stored)
    useEffect(() => setDraft(stored), [stored])
    const dirty = draft !== stored
    const ok = valid(draft)
    const commit = () => {
        if (!dirty) return
        if (!ok) {
            setDraft(stored)
            return
        }
        onCommit(draft)
    }
    return (
        <TextField
            type={type}
            label={label}
            value={draft}
            error={dirty && !ok}
            helperText={dirty && !ok ? error : undefined}
            onChange={e => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={e => {
                if (e.key === 'Enter') commit()
                if (e.key === 'Escape') setDraft(stored)
            }}
            sx={width ? {width} : {maxWidth: 360}}
            fullWidth={!width}
        />
    )
}

export default SceneSetupPanel
