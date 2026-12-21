import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {
    Alert,
    Autocomplete,
    Button,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {ClubSearchDto, OpenForRegistrationType} from '@api/types.gen.ts'
import {getClubNames} from '@api/sdk.gen.ts'
import BaseDialog from '@components/BaseDialog.tsx'
import {ButtonLink} from '@components/ui'
import {useFetch} from '@utils/hooks.ts'

type Props = {
    eventId: string
    open: boolean
    onClose: () => void
    registrationState: OpenForRegistrationType
}

/**
 * Das Regattabüro meldet für einen Verein: Verein wählen, dann öffnet sich dasselbe Meldeformular,
 * das der Verein sieht (`/event/$eventId/register?club=`). Nach Meldeschluss nimmt das Formular
 * nichts mehr an; dann nennt der Dialog den Weg über die Wettkämpfe.
 */
const RegisterForClubDialog = ({eventId, open, onClose, registrationState}: Props) => {
    const {t} = useTranslation()
    const [club, setClub] = useState<ClubSearchDto | null>(null)
    const closed = registrationState === 'CLOSED'

    const {data: clubs, pending} = useFetch(
        signal =>
            getClubNames({
                signal,
                query: {sort: JSON.stringify([{field: 'NAME', direction: 'ASC'}])},
            }),
        {preCondition: () => open && !closed, deps: [open, closed]},
    )

    return (
        <BaseDialog open={open} onClose={onClose} maxWidth={'sm'}>
            <DialogTitle>{t('event.registration.office.dialogTitle')}</DialogTitle>
            <DialogContent>
                {closed ? (
                    <Alert severity={'info'}>{t('event.registration.office.closedHint')}</Alert>
                ) : (
                    <Stack spacing={2} sx={{pt: 1}}>
                        <Typography color={'text.secondary'}>
                            {t('event.registration.office.dialogHint')}
                        </Typography>
                        <Autocomplete
                            options={clubs?.data ?? []}
                            loading={pending}
                            value={club}
                            onChange={(_, value) => setClub(value)}
                            getOptionLabel={option => option.name}
                            isOptionEqualToValue={(a, b) => a.id === b.id}
                            renderInput={params => (
                                <TextField
                                    {...params}
                                    autoFocus
                                    label={t('event.registration.office.club')}
                                />
                            )}
                        />
                    </Stack>
                )}
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose}>{t('common.cancel')}</Button>
                {closed ? (
                    <ButtonLink
                        to={'/event/$eventId'}
                        params={{eventId}}
                        search={{tab: 'competitions'}}
                        variant={'contained'}
                        onClick={onClose}>
                        {t('event.registration.office.toCompetitions')}
                    </ButtonLink>
                ) : (
                    <ButtonLink
                        to={'/event/$eventId/register'}
                        params={{eventId}}
                        search={{club: club?.id}}
                        variant={'contained'}
                        disabled={club === null}>
                        {t('event.registration.office.open')}
                    </ButtonLink>
                )}
            </DialogActions>
        </BaseDialog>
    )
}

export default RegisterForClubDialog
