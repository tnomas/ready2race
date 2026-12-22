import {useState} from 'react'
import {Alert, Box, Button, MenuItem, Stack, TextField} from '@mui/material'
import AddIcon from '@mui/icons-material/Add'
import {useTranslation} from 'react-i18next'
import {addMaterialType} from '@api/sdk.gen.ts'
import {MaterialCategory, MaterialTypeDto} from '@api/types.gen.ts'
import {AutocompleteOption} from '@utils/types.ts'
import {useFeedback} from '@utils/hooks.ts'
import {runRequest} from '@utils/request.ts'
import {materialErrorKey} from './materialErrors.ts'
import {canCreateType, duplicateTypeOf} from './materialTypeLogic.ts'

type Props = {
    /** Die Arten des Katalogs, soweit geladen: Grundlage des Dublettenhinweises. */
    types: readonly MaterialTypeDto[]
    /** Aus einer Veranstaltung: Der Ausrichter legt mit dem Recht an ihr an (`?event=`). */
    eventId?: string
    /** Die neue (oder die schon vorhandene, gewählte) Art. */
    onPicked: (type: NonNullable<AutocompleteOption>) => void
    /** Nach dem Anlegen den Katalog neu laden. */
    onCreated: () => void
}

/**
 * „Materialart anlegen“ dort, wo man sie braucht (ADR-0142, Stufe 4): in „Bedarf melden“, „Angebot
 * anlegen“ und „Stück anlegen“. Ein Katalog für alle – gibt es den Namen schon (ohne Rücksicht auf
 * Groß- und Kleinschreibung), bietet die Fläche die vorhandene Art an, statt eine Dublette anzulegen.
 */
const MaterialTypeQuickAdd = ({types, eventId, onPicked, onCreated}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [open, setOpen] = useState(false)
    const [name, setName] = useState('')
    const [category, setCategory] = useState<MaterialCategory>('BOAT')
    const [submitting, setSubmitting] = useState(false)

    const duplicate = duplicateTypeOf(name, types)
    const close = () => {
        setOpen(false)
        setName('')
        setCategory('BOAT')
    }

    const create = async () => {
        const {data, error} = await runRequest(setSubmitting, () =>
            addMaterialType({
                body: {name: name.trim(), category},
                query: eventId ? {event: eventId} : undefined,
            }),
        )
        if (error || data === undefined) {
            const key = materialErrorKey(error)
            feedback.error(key ? t(key) : t('entity.add.error', {entity: t('material.type.type')}))
            return
        }
        onCreated()
        onPicked({id: data, label: name.trim()})
        close()
    }

    if (!open) {
        return (
            <Box sx={{mt: -2.5}}>
                <Button
                    size={'small'}
                    startIcon={<AddIcon />}
                    onClick={() => setOpen(true)}
                    sx={{cursor: 'pointer'}}
                    data-material-type-add>
                    {t('material.type.quickAdd.open')}
                </Button>
            </Box>
        )
    }

    return (
        <Stack
            spacing={2}
            sx={{p: 2, border: 1, borderColor: 'divider', borderRadius: 1}}
            data-material-type-quick-add>
            <Stack direction={{xs: 'column', sm: 'row'}} gap={2}>
                <TextField
                    label={t('material.type.quickAdd.name')}
                    value={name}
                    onChange={event => setName(event.target.value)}
                    autoFocus
                    fullWidth
                    size={'small'}
                />
                <TextField
                    select
                    label={t('material.type.category')}
                    value={category}
                    onChange={event => setCategory(event.target.value as MaterialCategory)}
                    size={'small'}
                    sx={{minWidth: 160}}>
                    <MenuItem value={'BOAT'}>{t('material.category.BOAT')}</MenuItem>
                    <MenuItem value={'OTHER'}>{t('material.category.OTHER')}</MenuItem>
                </TextField>
            </Stack>
            {duplicate && (
                <Alert
                    severity={'info'}
                    data-material-type-duplicate
                    action={
                        <Button
                            size={'small'}
                            color={'inherit'}
                            onClick={() => {
                                onPicked({id: duplicate.id, label: duplicate.name})
                                close()
                            }}
                            sx={{cursor: 'pointer'}}>
                            {t('material.type.quickAdd.useExisting')}
                        </Button>
                    }>
                    {t('material.type.quickAdd.duplicate', {name: duplicate.name})}
                </Alert>
            )}
            <Stack direction={'row'} gap={1} justifyContent={'flex-end'}>
                <Button onClick={close} sx={{cursor: 'pointer'}}>
                    {t('common.cancel')}
                </Button>
                <Button
                    variant={'outlined'}
                    disabled={submitting || !canCreateType(name, types)}
                    onClick={() => void create()}
                    sx={{cursor: 'pointer'}}>
                    {t('material.type.quickAdd.create')}
                </Button>
            </Stack>
        </Stack>
    )
}

export default MaterialTypeQuickAdd
