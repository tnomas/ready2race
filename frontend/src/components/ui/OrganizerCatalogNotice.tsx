import {Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateTemplateGlobal} from '@authorization/privileges.ts'
import type {ConfigurationTab} from '../../pages/configurationPageLogic.ts'
import {EmptyState} from './EmptyState.tsx'
import {ButtonLink} from './links.tsx'

/** Kataloge des Ausrichters, die Apps einer Veranstaltung zur Auswahl anbieten. */
export type OrganizerCatalog =
    | 'bankAccount'
    | 'contact'
    | 'workType'
    | 'fee'
    | 'ratingCategory'
    | 'participantRequirement'
    | 'documentTemplate'

const target: Record<OrganizerCatalog, {tab: ConfigurationTab; hash?: string}> = {
    bankAccount: {tab: 'organisation'},
    contact: {tab: 'organisation'},
    workType: {tab: 'organisation', hash: 'worktypes'},
    fee: {tab: 'competition-elements'},
    ratingCategory: {tab: 'competition-elements'},
    participantRequirement: {tab: 'event-elements'},
    documentTemplate: {tab: 'event-elements'},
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
    const {tab, hash} = target[catalog]
    const action = user.checkPrivilege(updateTemplateGlobal) ? (
        <ButtonLink to={'/config'} search={{tab}} hash={hash} size={'small'}>
            {t('organizerCatalog.open')}
        </ButtonLink>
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
        <Stack direction={'row'} spacing={1} alignItems={'center'} flexWrap={'wrap'}>
            <Typography variant={'body2'} color={'text.secondary'}>
                {who}
            </Typography>
            {action}
        </Stack>
    )
}
