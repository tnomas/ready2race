import {Box, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {PageHeader} from '@components/ui'
import WebDavExportImport from '@components/configurations/WebDavExportImport.tsx'
import {useUser} from '@contexts/user/UserContext.ts'

/**
 * „Daten“ im Bereich „Ausrichter“ (Design 7.3, ADR-0127): Export und Import über WebDAV. Der Export gehört
 * dem gewählten Ausrichter (die Auswahl reist als `X-Organizer`, ADR-0126); der Satz darunter nennt ihn.
 */
const OrganizerDataPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const organizer = user.loggedIn
        ? user.organizers.find(o => o.id === user.organizerId)?.name
        : undefined
    return (
        <Box>
            <PageHeader title={t('organizer.area.data')} subtitle={organizer} />
            <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 3}}>
                {organizer
                    ? t('organizer.area.dataEffectNamed', {organizer})
                    : t('configuration.tabs.description.exportData')}
            </Typography>
            <WebDavExportImport />
        </Box>
    )
}

export default OrganizerDataPage
