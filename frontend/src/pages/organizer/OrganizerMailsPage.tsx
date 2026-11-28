import {Card, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {PageHeader} from '@components/ui'
import {EmailTemplates} from '@components/administration/emailTemplates/EmailTemplates.tsx'
import {useOrganizerName} from './useOrganizerName.ts'

/**
 * Mailvorlagen des Ausrichters: Lesen und Ändern nur mit UPDATE TEMPLATE beim Ausrichter (ADR-0128);
 * die Route und der Menüeintrag verlangen dasselbe Recht. Jede Vorlage wird in ihrem Editor
 * gespeichert (ein Text mit Vorschau, kein einzelnes Feld).
 */
const OrganizerMailsPage = () => {
    const {t} = useTranslation()
    const organizerName = useOrganizerName()
    return (
        <Stack spacing={3}>
            <PageHeader title={t('organizer.area.mails')} subtitle={organizerName} />
            <Typography variant={'body2'} color={'text.secondary'}>
                {t('organizer.settings.mails.effect')}
            </Typography>
            <Card sx={{p: {xs: 2, sm: 3}}}>
                <EmailTemplates />
            </Card>
        </Stack>
    )
}

export default OrganizerMailsPage
