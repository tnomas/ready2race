import {useFormContext, useWatch} from 'react-hook-form-mui'
import {Box, IconButton, Paper, Stack, Tooltip, Typography} from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import {useTranslation} from 'react-i18next'
import {FormInputText} from '../form/input/FormInputText.tsx'
import {AutocompleteClub} from '../club/AutocompleteClub.tsx'
import FormInputNumber from '../form/input/FormInputNumber.tsx'
import {useEffect, useMemo, useRef, useState} from 'react'
import {FormInputRadioButtonGroup} from '@components/form/input/FormInputRadioButtonGroup.tsx'
import {FormInputCheckbox} from '@components/form/input/FormInputCheckbox.tsx'
import {Edit, HelpOutline} from '@mui/icons-material'
import {
    EventRegistrationFormData,
    EventRegistrationParticipantFormData,
} from '../../pages/eventRegistration/EventRegistrationCreatePage.tsx'
import FormInputEmail from '@components/form/input/FormInputEmail.tsx'

export const EventRegistrationParticipantForm = (props: {
    index: number
    removeParticipant: () => void
}) => {
    const {t} = useTranslation()

    const [isEditable, setIsEditable] = useState(false)
    const [hasChanged, setHasChanged] = useState<boolean | undefined>(undefined)
    const [isNew, setIsNew] = useState<boolean>(true)

    const [existingParticipantValues, setExistingParticipantValues] = useState<
        EventRegistrationParticipantFormData | undefined
    >(undefined)

    const formContext = useFormContext<EventRegistrationFormData>()
    const cardRef = useRef<HTMLDivElement>(null)
    const [focusNew, setFocusNew] = useState(false)

    const currentYear = useMemo(() => new Date().getFullYear(), [])

    const isExternal = useWatch({name: `participants.${props.index}.external`, defaultValue: false})

    const handleChange = () => {
        if (!hasChanged) {
            setHasChanged(true)
            formContext.setValue(`participants.${props.index}.hasChanged`, true)
        }
    }

    useEffect(() => {
        const isNewParticipant = formContext.getValues(`participants.${props.index}.isNew`)
        if (!isNewParticipant) {
            setIsNew(false)
            const changed = formContext.getValues(`participants.${props.index}.hasChanged`)
            if (changed !== true) {
                setIsEditable(false)
                setExistingParticipantValues(formContext.getValues(`participants.${props.index}`))
            } else {
                setIsEditable(true)
                setHasChanged(true)
            }
        } else {
            setIsEditable(true)
            // Eine gerade angelegte, noch leere Person steht am Ende der Liste: hinrollen und den
            // Vornamen anwählen, sonst passiert nach dem Klick auf dem Telefon scheinbar nichts.
            if (!formContext.getValues(`participants.${props.index}.firstname`)) {
                setFocusNew(true)
            }
        }
    }, [])

    // Erst nach dem Rendern der Felder: beim Anlegen gibt es das Eingabefeld noch nicht.
    useEffect(() => {
        if (!focusNew) return
        cardRef.current?.scrollIntoView({block: 'start'})
        cardRef.current?.querySelector('input')?.focus({preventScroll: true})
        setFocusNew(false)
    }, [focusNew])

    useEffect(() => {
        if (!isExternal) {
            formContext.setValue(`participants.${props.index}.externalClubName`, '')
        }
    }, [isExternal])

    return (
        <Paper
            ref={cardRef}
            sx={{
                p: {xs: 0.5, sm: 1},
                pl: {xs: 1.5, sm: 2},
                pr: {xs: 1, sm: 2},
                scrollMarginTop: 96,
            }}>
            <Stack direction={'row'} alignItems={isEditable ? 'flex-start' : 'center'} spacing={1}>
                {isEditable ? (
                    <>
                        <Stack spacing={1} flex={1} sx={{minWidth: 0, py: 0.5}}>
                            {isNew && (
                                <Typography variant={'subtitle2'} component={'h3'}>
                                    {t('event.registration.newParticipant')}
                                </Typography>
                            )}
                            <Stack
                                direction={{xs: 'column', sm: 'row'}}
                                spacing={2}
                                alignItems={{xs: 'stretch', sm: 'center'}}>
                                <FormInputText
                                    name={`participants.${props.index}.firstname`}
                                    label={t('entity.firstname')}
                                    required
                                    size={'small'}
                                    onChange={handleChange}
                                />
                                <FormInputText
                                    name={`participants.${props.index}.lastname`}
                                    label={t('entity.lastname')}
                                    required
                                    size={'small'}
                                    onChange={handleChange}
                                />
                                <FormInputRadioButtonGroup
                                    label={t('entity.gender')}
                                    name={`participants.${props.index}.gender`}
                                    onChange={() => {
                                        handleChange()
                                        formContext.setValue(
                                            `participants.${props.index}.competitionsSingle`,
                                            [],
                                        )
                                    }}
                                    row
                                    options={(['F', 'M', 'D'] as const).map(id => ({
                                        id,
                                        label: t(`entity.genderValue.${id}`),
                                    }))}
                                    required
                                />
                                <FormInputNumber
                                    name={`participants.${props.index}.year`}
                                    label={t('club.participant.year')}
                                    required
                                    min={currentYear - 120}
                                    max={currentYear}
                                    size={'small'}
                                    onChange={handleChange}
                                />
                            </Stack>
                            <Stack direction="row" spacing={2} alignItems={'center'}>
                                <FormInputEmail
                                    name={`participants.${props.index}.email`}
                                    label={t('user.email.email')}
                                    size={'small'}
                                    onChange={handleChange}
                                    fullWidth
                                />
                            </Stack>
                            <Stack
                                direction={{xs: 'column', sm: 'row'}}
                                spacing={2}
                                alignItems={{xs: 'flex-start', sm: 'center'}}>
                                <FormInputCheckbox
                                    name={`participants.${props.index}.external`}
                                    label={
                                        <Stack>
                                            {t('event.registration.otherClub.label')}
                                            <Typography
                                                variant={'caption'}
                                                color={'text.secondary'}>
                                                {t('event.registration.otherClub.hint')}
                                            </Typography>
                                        </Stack>
                                    }
                                    onChange={handleChange}
                                />
                                <Box flex={1} sx={{width: {xs: '100%', sm: 'auto'}}}>
                                    {isExternal && (
                                        <AutocompleteClub
                                            name={`participants.${props.index}.externalClubName`}
                                            onChange={handleChange}
                                            disabled={!isExternal}
                                            label={t('club.participant.externalClub')}
                                            required
                                        />
                                    )}
                                </Box>
                            </Stack>
                        </Stack>
                        {isNew && (
                            <Tooltip title={t('event.registration.removeNewParticipant')}>
                                <IconButton
                                    onClick={props.removeParticipant}
                                    aria-label={t('event.registration.removeNewParticipant')}
                                    sx={{cursor: 'pointer', minWidth: 44, minHeight: 44}}>
                                    <DeleteIcon />
                                </IconButton>
                            </Tooltip>
                        )}
                    </>
                ) : (
                    <Stack
                        flex={1}
                        direction={'row'}
                        alignItems={'center'}
                        spacing={1}
                        sx={{minWidth: 0}}>
                        {/* Name und Angaben in einer Zeile, der Stift daneben: auf dem Telefon
                            bleibt jede Person eine Zeile hoch. */}
                        <Box sx={{flex: 1, minWidth: 0}}>
                            <Typography sx={{overflowWrap: 'anywhere'}}>
                                {existingParticipantValues?.firstname}{' '}
                                {existingParticipantValues?.lastname}
                            </Typography>
                            <Typography variant={'body2'} color={'text.secondary'}>
                                {[
                                    existingParticipantValues?.gender
                                        ? t(
                                              `entity.genderValue.${existingParticipantValues.gender}`,
                                          )
                                        : undefined,
                                    existingParticipantValues?.year
                                        ? t('club.participant.yearShort', {
                                              year: existingParticipantValues.year,
                                          })
                                        : undefined,
                                    existingParticipantValues?.foreignClubName ??
                                        existingParticipantValues?.externalClubName,
                                ]
                                    .filter(Boolean)
                                    .join(', ')}
                            </Typography>
                        </Box>
                        {/* Personen anderer Vereine (vereinsgemischtes Boot) pflegt ihr Stammverein. */}
                        {existingParticipantValues?.foreignClubName ? (
                            <Tooltip title={t('event.registration.foreignParticipantHint')}>
                                <HelpOutline fontSize={'small'} color={'info'} />
                            </Tooltip>
                        ) : (
                            <Tooltip title={t('event.registration.editParticipant')}>
                                <IconButton
                                    onClick={() => setIsEditable(true)}
                                    aria-label={t('event.registration.editParticipant')}
                                    sx={{cursor: 'pointer', minWidth: 44, minHeight: 44}}>
                                    <Edit />
                                </IconButton>
                            </Tooltip>
                        )}
                    </Stack>
                )}
            </Stack>
        </Paper>
    )
}
