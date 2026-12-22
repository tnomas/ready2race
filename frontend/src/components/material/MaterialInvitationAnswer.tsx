import {useState} from 'react'
import {
    Alert,
    Button,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {answerMaterialInvitation} from '@api/sdk.gen.ts'
import BaseDialog from '@components/BaseDialog.tsx'
import {useFeedback} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {materialErrorKey} from './materialErrors.ts'

type Props = {
    eventId: string
    providerId: string
    /** Name der Veranstaltung, für die Knöpfe in einer Liste mehrerer Einladungen. */
    eventName?: string
    organizerName?: string | null
    /** Nachricht des Ausrichters aus der Einladung. */
    message?: string | null
    /** Nach jeder Antwort – auch einer, die der Server abweist: Die Fläche lädt ihren Stand neu. */
    onAnswered: () => void
}

/**
 * Der Anbieter beantwortet die Einladung zu einer Veranstaltung (ADR-0142): annehmen sofort,
 * ablehnen mit einem Satz dazu. Derselbe Baustein steht in der Veranstaltungsliste des Anbieters,
 * in der App Materialvermietung und in den Einstellungen der Veranstaltung.
 */
const MaterialInvitationAnswer = ({
    eventId,
    providerId,
    eventName,
    organizerName,
    message,
    onAnswered,
}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [busy, setBusy] = useState(false)
    const [declining, setDeclining] = useState(false)
    const [note, setNote] = useState('')

    const answer = async (accept: boolean) => {
        if (busy) return
        const {error} = await runRequest(setBusy, () =>
            answerMaterialInvitation({
                path: {eventId, providerId},
                body: {accept, note: accept || note.trim() === '' ? undefined : note.trim()},
            }),
        )
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
            return
        }
        if (error) {
            const key = materialErrorKey(error)
            feedback.error(key ? t(key) : t('material.parties.invitation.error'))
        } else {
            feedback.success(
                accept
                    ? t('material.parties.invitation.acceptedDone')
                    : t('material.parties.invitation.declinedDone'),
            )
        }
        setDeclining(false)
        setNote('')
        onAnswered()
    }

    return (
        <>
            <Alert
                severity={'info'}
                data-material-invitation={eventId}
                sx={{'& .MuiAlert-message': {flex: 1, minWidth: 0}}}>
                <Stack spacing={1}>
                    <Typography fontWeight={600} sx={{overflowWrap: 'anywhere'}}>
                        {organizerName
                            ? t('material.parties.invitation.prompt', {organizer: organizerName})
                            : t('material.parties.invitation.promptPlain')}
                    </Typography>
                    {message && (
                        <Typography variant={'body2'} sx={{overflowWrap: 'anywhere'}}>
                            {t('material.parties.invitation.message', {message})}
                        </Typography>
                    )}
                    <Typography variant={'body2'}>
                        {t('material.parties.invitation.promptHint')}
                    </Typography>
                    <Stack direction={'row'} gap={1} flexWrap={'wrap'}>
                        <Button
                            variant={'contained'}
                            size={'small'}
                            aria-label={
                                eventName
                                    ? t('material.parties.invitation.acceptNamed', {
                                          event: eventName,
                                      })
                                    : undefined
                            }
                            onClick={() => void answer(true)}
                            sx={{cursor: 'pointer'}}>
                            {t('material.parties.invitation.accept')}
                        </Button>
                        <Button
                            size={'small'}
                            aria-label={
                                eventName
                                    ? t('material.parties.invitation.declineNamed', {
                                          event: eventName,
                                      })
                                    : undefined
                            }
                            onClick={() => setDeclining(true)}
                            sx={{cursor: 'pointer'}}>
                            {t('material.parties.invitation.decline')}
                        </Button>
                    </Stack>
                </Stack>
            </Alert>
            <BaseDialog
                open={declining}
                onClose={() => setDeclining(false)}
                maxWidth={'sm'}
                mobileFullScreen={false}>
                <DialogTitle>{t('material.parties.invitation.declineTitle')}</DialogTitle>
                <DialogContent>
                    <Stack spacing={2} sx={{pt: 1}}>
                        <Typography>{t('material.parties.invitation.declineHint')}</Typography>
                        <TextField
                            label={t('material.parties.invitation.note')}
                            value={note}
                            onChange={e => setNote(e.target.value)}
                            multiline
                            minRows={2}
                            slotProps={{htmlInput: {maxLength: 1000}}}
                        />
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setDeclining(false)} sx={{cursor: 'pointer'}}>
                        {t('common.cancel')}
                    </Button>
                    <Button
                        variant={'contained'}
                        color={'error'}
                        onClick={() => void answer(false)}
                        sx={{cursor: 'pointer'}}>
                        {t('material.parties.invitation.decline')}
                    </Button>
                </DialogActions>
            </BaseDialog>
        </>
    )
}

export default MaterialInvitationAnswer
