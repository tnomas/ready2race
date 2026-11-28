import {ReactNode} from 'react'
import {Card, Stack, Typography} from '@mui/material'
import LockOutlined from '@mui/icons-material/LockOutlined'
import {useTranslation} from 'react-i18next'
import {getCurrentOrganizer} from '@api/sdk.gen.ts'
import type {OrganizerDto} from '@api/types.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import {ErrorState, LoadingState} from '@components/ui'

/**
 * Lädt den Ausrichter der Verwaltung für die Seiten seines Auftritts (Stammdaten & Absender,
 * Erscheinungsbild) und zeigt Lade- und Fehlerzustand; `reload` holt ihn nach einer Änderung neu.
 */
export const CurrentOrganizer = ({
    children,
}: {
    children: (organizer: OrganizerDto, reload: () => void) => ReactNode
}) => {
    const {data, pending, reload} = useFetch(signal => getCurrentOrganizer({signal}))
    if (pending && !data) return <LoadingState variant={'section'} />
    if (!data) {
        return (
            <Card>
                <ErrorState onRetry={reload} />
            </Card>
        )
    }
    return children(data, reload)
}

/** Einmal je Seite gesagt statt an jeder Zeile. */
export const ReadOnlyNote = () => {
    const {t} = useTranslation()
    return (
        <Stack direction={'row'} spacing={1} alignItems={'center'} sx={{color: 'text.secondary'}}>
            <LockOutlined sx={{fontSize: 16}} />
            <Typography variant={'caption'}>{t('settings.section.readOnly')}</Typography>
        </Stack>
    )
}
