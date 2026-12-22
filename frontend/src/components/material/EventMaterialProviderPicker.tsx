import {Divider, ListItemButton, Paper, Stack, Typography} from '@mui/material'
import ChevronRight from '@mui/icons-material/ChevronRight'
import {useTranslation} from 'react-i18next'
import {EventMaterialProviderDto} from '@api/types.gen.ts'
import {providerSentence} from './materialPartiesLogic.ts'
import {useFormatDate, useSentence} from './useSentence.ts'

type Props = {
    providers: readonly EventMaterialProviderDto[]
    onSelect: (providerId: string) => void
}

/**
 * Wahl unter den Anbietern der Veranstaltung, für alle, die sie lesen (Ausrichter, Betreiber) und
 * keinen eigenen Anbieter haben. Je Anbieter der Stand in Worten.
 */
const EventMaterialProviderPicker = ({providers, onSelect}: Props) => {
    const {t} = useTranslation()
    const sentence = useSentence()
    const formatDate = useFormatDate()
    return (
        <Stack spacing={1.5} sx={{maxWidth: 720}}>
            <Typography color={'text.secondary'}>{t('material.parties.chooseProvider')}</Typography>
            <Paper variant={'outlined'}>
                <Stack divider={<Divider flexItem />}>
                    {providers.map(provider => (
                        <ListItemButton
                            key={provider.materialProvider}
                            onClick={() => onSelect(provider.materialProvider)}
                            sx={{cursor: 'pointer', py: 1.5, gap: 1}}>
                            <Stack sx={{flex: 1, minWidth: 0}}>
                                <Typography fontWeight={600} sx={{overflowWrap: 'anywhere'}}>
                                    {provider.name}
                                </Typography>
                                <Typography variant={'body2'} color={'text.secondary'}>
                                    {sentence.join(providerSentence(provider, formatDate))}
                                </Typography>
                            </Stack>
                            <ChevronRight color={'action'} />
                        </ListItemButton>
                    ))}
                </Stack>
            </Paper>
        </Stack>
    )
}

export default EventMaterialProviderPicker
