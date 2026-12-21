import FinalizeRegistrations from '@components/event/competition/excecution/FinalizeRegistrations.tsx'
import EventRegistrationTable from '@components/eventRegistration/EventRegistrationTable.tsx'
import RegistrationMailDialog from '@components/eventRegistration/RegistrationMailDialog.tsx'
import RegisterForClubDialog from '@components/eventRegistration/RegisterForClubDialog.tsx'
import {getRegistrationState} from '@utils/helpers.ts'
import {Button, Stack} from '@mui/material'
import {Add, Email} from '@mui/icons-material'
import {useState} from 'react'
import {useEntityAdministration} from '@utils/hooks.ts'
import {EventDto, EventRegistrationViewDto} from '@api/types.gen.ts'
import {eventRoute} from '@routes'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {readRegistrationGlobal, updateRegistrationGlobal} from '@authorization/privileges.ts'

type Props = {
    registrationsFinalized: boolean
    eventDto: EventDto
    /** Nach einer Fixierung: Die Veranstaltung trägt danach einen neuen Schalterstand. */
    reloadEvent?: () => void
}
const EventRegistrations = (props: Props) => {
    const {t} = useTranslation()

    const {eventId} = eventRoute.useParams()
    const {checkPrivilege} = useUser()

    // Seit der Bereich auch Vereinen mit Leserecht OWN offensteht (sie sehen nur ihre eigene
    // Meldung), zeigt er die Verwaltung nur denen, deren Abfragen das Backend auch beantwortet:
    // Meldeabschluss (missingTeamNumbers, registrationResult) braucht Meldungen lesen GLOBAL,
    // Fixieren und die Rundmail (mailRecipients, mail) Meldungen bearbeiten GLOBAL.
    const canReadFinalization = checkPrivilege(readRegistrationGlobal)
    const canWrite = checkPrivilege(updateRegistrationGlobal)
    const canMail = canWrite

    const [mailDialogOpen, setMailDialogOpen] = useState(false)
    const [forClubDialogOpen, setForClubDialogOpen] = useState(false)
    const registrationState = getRegistrationState(props.eventDto)

    const eventRegistrationProps = useEntityAdministration<EventRegistrationViewDto>(
        t('event.registration.registration'),
        {entityCreate: false, entityUpdate: false},
    )

    return (
        <Stack spacing={2}>
            {canReadFinalization && !props.eventDto.challengeEvent && (
                <FinalizeRegistrations
                    registrationsFinalized={props.registrationsFinalized}
                    teamNumbersAsStartNumbers={props.eventDto.teamNumbersAsStartNumbers}
                    canFinalize={canWrite}
                    onFinalized={props.reloadEvent}
                />
            )}
            <EventRegistrationTable
                customTableActions={
                    canWrite && (
                        <Stack direction={'row'} spacing={1} useFlexGap flexWrap={'wrap'}>
                            <Button
                                variant="outlined"
                                startIcon={<Add />}
                                onClick={() => setForClubDialogOpen(true)}>
                                {t('event.registration.office.registerForClub')}
                            </Button>
                            <Button
                                variant="outlined"
                                startIcon={<Email />}
                                onClick={() => setMailDialogOpen(true)}>
                                {t('event.registration.mail.open')}
                            </Button>
                        </Stack>
                    )
                }
                registrationState={registrationState}
                canEdit={canWrite}
                {...eventRegistrationProps.table}
                // Im Regattabüro heißt die Seite schon „Meldungen“; dort keine zweite Überschrift.
                // Wer die Fixierung nicht lesen darf, sieht die Tabelle weiter mit Überschrift.
                title={canReadFinalization ? undefined : t('event.registration.registrations')}
                listName={t('event.registration.registrations')}
                eventId={eventId}
            />
            {canWrite && (
                <RegisterForClubDialog
                    eventId={eventId}
                    open={forClubDialogOpen}
                    onClose={() => setForClubDialogOpen(false)}
                    registrationState={registrationState}
                />
            )}
            {canMail && (
                <RegistrationMailDialog
                    open={mailDialogOpen}
                    onClose={() => setMailDialogOpen(false)}
                    eventId={eventId}
                />
            )}
        </Stack>
    )
}

export default EventRegistrations
