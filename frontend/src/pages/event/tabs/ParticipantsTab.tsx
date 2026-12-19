import {DisclosurePanel} from '@components/ui'
import {useState} from 'react'
import {Stack, Box} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {EventDto, ParticipantForEventDto, ParticipantTrackingDto} from '@api/types.gen.ts'
import {readRegistrationGlobal} from '@authorization/privileges.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {useEntityAdministration} from '@utils/hooks.ts'
import ParticipantForEventTable from '@components/participant/ParticipantForEventTable.tsx'
import ParticipantTrackingLogTable from '@components/event/participantTracking/ParticipantTrackingLogTable.tsx'

type Props = {
    event: EventDto
}

/** Bereich „Teilnehmende": Teilnehmer-Tabelle und (mit globalem Melde-Leserecht) Check-in-Protokoll. */
const ParticipantsTab = ({event}: Props) => {
    const {t} = useTranslation()
    const [open, setOpen] = useState(false)
    const user = useUser()

    const participantForEventProps = useEntityAdministration<ParticipantForEventDto>(
        t('club.participant.title'),
        {entityCreate: false, entityUpdate: false},
    )
    const participantTrackingProps = useEntityAdministration<ParticipantTrackingDto>(
        t('club.participant.tracking.entry'),
        {entityCreate: false, entityUpdate: false},
    )

    return (
        <Stack spacing={2}>
            <ParticipantForEventTable
                eventData={event}
                {...participantForEventProps.table}
                // Ohne Überschrift: Seitentitel bzw. Reiter heißen schon „Teilnehmende“.
                listName={t('event.participants')}
            />
            {user.checkPrivilege(readRegistrationGlobal) && (
                <DisclosurePanel
                    title={t('club.participant.tracking.log')}
                    open={open}
                    onChange={setOpen}>
                    <Box sx={{px: 2, pb: 2}}>
                        <ParticipantTrackingLogTable {...participantTrackingProps.table} />
                    </Box>
                </DisclosurePanel>
            )}
        </Stack>
    )
}

export default ParticipantsTab
