import {EventRegistrationNamedParticipantDto} from '@api/types.gen.ts'
import {useTranslation} from 'react-i18next'
import {Typography} from '@mui/material'
import {crewRequirement} from '@components/eventRegistration/registrationOfficeLogic.ts'

/**
 * Was eine Rolle im Boot verlangt, als ein Satz: „Ruderin/Ruderer – 2 Personen: 2 Frauen“. Die
 * Aufteilung nach Geschlecht steht nur da, wenn die Rolle eine vorgibt.
 */
export const TeamNamedParticipantLabel = (props: {
    namedParticipant: EventRegistrationNamedParticipantDto
}) => {
    const {t} = useTranslation()
    const need = crewRequirement(props.namedParticipant)
    const split = [
        need.females > 0 && t('event.registration.crew.females', {count: need.females}),
        need.males > 0 && t('event.registration.crew.males', {count: need.males}),
        need.nonBinary > 0 && t('event.registration.crew.nonBinary', {count: need.nonBinary}),
        need.fixed && need.mixed > 0 && t('event.registration.crew.any', {count: need.mixed}),
    ].filter(Boolean)

    return (
        <Typography>
            {props.namedParticipant.name}
            <Typography component={'span'} color={'text.secondary'}>
                {' – '}
                {t('event.registration.crew.need', {count: need.total})}
                {split.length > 0 && `: ${split.join(', ')}`}
            </Typography>
        </Typography>
    )
}
