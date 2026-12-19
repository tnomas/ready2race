import {Stack, Typography} from '@mui/material'
import AppEntryCard from '@components/qrApp/AppEntryCard.tsx'
import {useTranslation} from 'react-i18next'
import {ScanMode} from '@components/qrApp/appAccess.ts'

type Props = {
    options: ScanMode[]
    onChoose: (mode: ScanMode) => void
}

/** Die Nachfrage beim ersten Scan mit mehreren Rechten; die Antwort wird zum Stationsmodus. */
export const ChooseMode = ({options, onChoose}: Props) => {
    const {t} = useTranslation()
    return (
        <Stack spacing={1} sx={{width: 1}}>
            <Typography variant="h3" component="h2">
                {t('app.result.choose.title')}
            </Typography>
            {options.map(mode => (
                <AppEntryCard
                    key={mode}
                    title={t(`app.mode.${mode}`)}
                    onClick={() => onChoose(mode)}
                />
            ))}
            <Typography variant="body2" color="text.secondary">
                {t('app.result.choose.hint')}
            </Typography>
        </Stack>
    )
}
