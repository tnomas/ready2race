import {Box, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateTemplateGlobal} from '@authorization/privileges.ts'
import type {OfficeTab} from '../../pages/organizer/organizerTemplatesLogic.ts'
import {EmptyState} from './EmptyState.tsx'
import {ButtonLink} from './links.tsx'
import {LevelMark} from './LevelMark.tsx'

/** Kataloge des Ausrichters, die Apps einer Veranstaltung zur Auswahl anbieten. */
export type OrganizerCatalog =
    | 'bankAccount'
    | 'contact'
    | 'workType'
    | 'fee'
    | 'ratingCategory'
    | 'participantRequirement'
    | 'documentTemplate'
    | 'competitionTemplate'

/** Wo der Katalog gepflegt wird (Bereich „Ausrichter“, ADR-0127); Arbeitsarten unter „Vorlagen: Helfer“. */
const target: Record<OrganizerCatalog, OfficeTab | 'helpers'> = {
    bankAccount: 'finance',
    contact: 'finance',
    workType: 'helpers',
    fee: 'competition-elements',
    ratingCategory: 'competition-elements',
    participantRequirement: 'event-elements',
    documentTemplate: 'event-elements',
    competitionTemplate: 'competition-templates',
}

export type OrganizerCatalogNoticeProps = {
    catalog: OrganizerCatalog
    /** Leerer Katalog: als leerer Zustand statt einer leeren Auswahl. Sonst ein einzeiliger Hinweis. */
    empty?: boolean
}

/**
 * Sagt an einer App-Stelle wahrheitsgemäß, wer einen Katalog des Ausrichters pflegt und wo (ADR-0117:
 * Schreiben auf TEMPLATE gilt nur beim Ausrichter), und bietet den Weg dorthin nur, wer das Recht dort hält.
 * Der Nutzer ist an der Veranstaltung verengt; eine Zuweisung beim Ausrichter gilt dort weiter.
 */
export const OrganizerCatalogNotice = ({catalog, empty}: OrganizerCatalogNoticeProps) => {
    const {t} = useTranslation()
    const user = useUser()
    const place = target[catalog]
    const action = user.checkPrivilege(updateTemplateGlobal) ? (
        place === 'helpers' ? (
            <ButtonLink to={'/organizer/templates/helpers'} size={'small'}>
                {t('organizerCatalog.open')}
            </ButtonLink>
        ) : (
            <ButtonLink to={'/organizer/templates'} search={{tab: place}} size={'small'}>
                {t('organizerCatalog.open')}
            </ButtonLink>
        )
    ) : undefined
    const who = t(`organizerCatalog.${catalog}.who`)

    if (empty) {
        return (
            <EmptyState
                dense
                title={t(`organizerCatalog.${catalog}.empty`)}
                description={who}
                action={action}
            />
        )
    }
    return (
        <Stack direction={'row'} gap={1} alignItems={'center'} flexWrap={'wrap'}>
            {/* Marke der Ebene „Ausrichter“ (ADR-0137): die Auswahl stammt von dort und gilt für alle seine
                Veranstaltungen. */}
            <Stack direction={'row'} gap={0.75} alignItems={'flex-start'} sx={{minWidth: 0}}>
                <Box sx={{color: 'primary.main', pt: '3px', flexShrink: 0}}>
                    <LevelMark level={'organizer'} />
                </Box>
                <Typography variant={'body2'} color={'text.secondary'}>
                    {who} {t('scope.fromOrganizer')}
                </Typography>
            </Stack>
            {action}
        </Stack>
    )
}
