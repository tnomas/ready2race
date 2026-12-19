import {Box, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {PageHeader} from '@components/ui'
import StartListConfigPanel from '@components/startListConfig/StartListConfigPanel.tsx'
import MatchResultImportConfigPanel from '@components/matchResultImportConfig/MatchResultImportConfigPanel.tsx'
import PaceReferencePanel from '@components/paceReference/PaceReferencePanel.tsx'
import {useOrganizerName} from './useOrganizerName.ts'

/** „Vorlagen: Zeitnahme“ (Design 7.3, ADR-0127): Startlisten- und Importformate, Bezugsgrößen Tempo. */
const OrganizerTimingTemplatesPage = () => {
    const {t} = useTranslation()
    return (
        <Box>
            <PageHeader title={t('organizer.area.templatesTiming')} subtitle={useOrganizerName()} />
            <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 3}}>
                {t('configuration.tabs.description.listsTiming')}
            </Typography>
            <Stack spacing={{xs: 2, sm: 3}}>
                <StartListConfigPanel />
                <MatchResultImportConfigPanel />
                <PaceReferencePanel />
            </Stack>
        </Box>
    )
}

export default OrganizerTimingTemplatesPage
