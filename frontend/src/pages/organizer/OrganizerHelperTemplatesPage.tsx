import {Box, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {WorkTypeDto} from '@api/types.gen.ts'
import {useEntityAdministration} from '@utils/hooks.ts'
import {PageHeader} from '@components/ui'
import WorkTypeDialog from '@components/work/WorkTypeDialog.tsx'
import WorkTypeTable from '@components/work/WorkTypeTable.tsx'
import {useOrganizerName} from './useOrganizerName.ts'

/** „Vorlagen: Helfer“ (Design 7.3, ADR-0127): Arbeitsarten für Aufgaben und Schichten. */
const OrganizerHelperTemplatesPage = () => {
    const {t} = useTranslation()
    const workTypeAdministrationProps = useEntityAdministration<WorkTypeDto>(t('work.type.type'))
    return (
        <Box>
            <PageHeader
                title={t('organizer.area.templatesHelpers')}
                subtitle={useOrganizerName()}
            />
            <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 3}}>
                {t('organizer.area.templatesHelpersEffect')}
            </Typography>
            {/* Ohne Überschrift: einziger Inhalt der Seite, der Satz darüber nennt ihn schon. */}
            <WorkTypeTable
                {...workTypeAdministrationProps.table}
                listName={t('work.type.types')}
                hints={[t('work.type.tableHint')]}
            />
            <WorkTypeDialog {...workTypeAdministrationProps.dialog} />
        </Box>
    )
}

export default OrganizerHelperTemplatesPage
