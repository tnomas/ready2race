import {Link, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {getPublicOrganizer, getPublicOrganizers} from '@api/sdk.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import {organizerShortNameOf} from './clubRegistrationStatusLogic.ts'

/**
 * Nach dem Meldeschluss kann der Verein selbst nichts mehr ändern. Die Karte nennt dann, an wen er
 * sich wendet: den öffentlichen Kontakt des Ausrichters (dieselbe Angabe wie auf dessen
 * Einstiegsseite). Die Zuordnung der Veranstaltung selbst darf ein Vereinskonto nicht lesen. Ohne
 * hinterlegten Kontakt bleibt die Zeile weg.
 */
const ClubOrganizerContact = ({organizerId}: {organizerId: string}) => {
    const {t} = useTranslation()

    const {data: organizers} = useFetch(signal => getPublicOrganizers({signal}), {
        deps: [organizerId],
    })
    const shortName = organizerShortNameOf(organizers ?? [], organizerId)

    const {data: organizer} = useFetch(
        signal => getPublicOrganizer({signal, path: {shortName: shortName ?? ''}}),
        {preCondition: () => shortName !== undefined, deps: [shortName]},
    )

    const contact = organizer?.contact
    if (!contact) return null

    return (
        <Typography
            component={'span'}
            variant={'body2'}
            color={'text.secondary'}
            sx={{display: 'block', mt: 1}}>
            {t('event.registration.club.contact.lead')} {contact.name}
            {', '}
            <Link href={`mailto:${contact.email}`}>{contact.email}</Link>
        </Typography>
    )
}

export default ClubOrganizerContact
