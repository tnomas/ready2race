import {Box, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {EventDayDto, EventDocumentDto, ParticipantRequirementForEventDto} from '@api/types.gen.ts'
import {getEvent} from '@api/sdk.gen.ts'
import {useEntityAdministration, useFetch} from '@utils/hooks.ts'
import EventDayTable from '@components/event/eventDay/EventDayTable.tsx'
import EventDayDialog from '@components/event/eventDay/EventDayDialog.tsx'
import RatingCategoriesForEvent from '@components/ratingCategory/RatingCategoriesForEvent.tsx'
import ParticipantRequirementForEventTable from '@components/event/participantRequirement/ParticipantRequirementForEventTable.tsx'
import ExportBundleCard from '@components/event/document/ExportBundleCard.tsx'
import DocumentTable from '@components/event/document/DocumentTable.tsx'
import DocumentDialog from '@components/event/document/DocumentDialog.tsx'
import EventMaterialProvidersCard from '@components/event/material/EventMaterialProvidersCard.tsx'
import TeamPanel from '@components/team/TeamPanel.tsx'
import {SETTINGS_LIST_SETTING, SettingsListId} from '../../../pages/event/eventSettingsPageLogic.ts'
import {useSettingText} from './useSettingText.ts'
import {DocumentsHint} from './EventSetupSections.tsx'

/**
 * Eine Liste der Einstellungen in voller Breite (Spec 4.4). Die Tabellen und Dialoge sind
 * dieselben wie bisher in der Seitenfläche bzw. auf „Veranstaltung einrichten“; sie prüfen ihre
 * Schreibknöpfe selbst.
 */
const SettingsListPage = ({eventId, list}: {eventId: string; list: SettingsListId}) => {
    const text = useSettingText()
    return (
        <Box sx={{minWidth: 0}}>
            <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 2, maxWidth: '70ch'}}>
                {text(SETTINGS_LIST_SETTING[list]).effect}
            </Typography>
            <ListBody eventId={eventId} list={list} />
        </Box>
    )
}

const ListBody = ({eventId, list}: {eventId: string; list: SettingsListId}) => {
    switch (list) {
        case 'days':
            return <DaysList />
        case 'ratingCategories':
            return <RatingCategoriesForEvent embedded />
        case 'requirements':
            return <RequirementsList />
        case 'exportBundle':
            return <ExportBundleCard eventId={eventId} embedded />
        case 'documents':
            return <DocumentsList />
        case 'team':
            return <TeamList eventId={eventId} />
        case 'providers':
            return <EventMaterialProvidersCard eventId={eventId} />
    }
}

const DaysList = () => {
    const {t} = useTranslation()
    const days = useEntityAdministration<EventDayDto>(t('event.eventDay.eventDay'))
    return (
        <>
            <EventDayTable {...days.table} />
            <EventDayDialog {...days.dialog} />
        </>
    )
}

const RequirementsList = () => {
    const {t} = useTranslation()
    const requirements = useEntityAdministration<ParticipantRequirementForEventDto>(
        t('participantRequirement.participantRequirements'),
        {entityCreate: false, entityUpdate: false},
    )
    return <ParticipantRequirementForEventTable {...requirements.table} />
}

const DocumentsList = () => {
    const {t} = useTranslation()
    const documents = useEntityAdministration<EventDocumentDto>(t('event.document.document'))
    return (
        <>
            <Typography variant={'body2'} color={'text.secondary'} sx={{mb: 2}}>
                <DocumentsHint />
            </Typography>
            <DocumentTable {...documents.table} />
            <DocumentDialog {...documents.dialog} />
        </>
    )
}

/** Das Team braucht den Ausrichter der Veranstaltung (geerbte Zuweisungen). */
const TeamList = ({eventId}: {eventId: string}) => {
    const {data: event} = useFetch(signal => getEvent({signal, path: {eventId}}), {
        deps: [eventId],
    })
    if (!event) return null
    return <TeamPanel target={{kind: 'event', eventId, organizerId: event.organizerId}} />
}

export default SettingsListPage
