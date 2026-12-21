import {
    Alert,
    Box,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Typography,
} from '@mui/material'
import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {
    getParticipantAccountLink,
    inviteParticipantAccountLink,
    ParticipantDto,
    releaseParticipantAccountLink,
} from '@api/index.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {i18nLanguage, languageMapping} from '@utils/helpers.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {ErrorState, LoadingState} from '@components/ui'
import {clubLinkActions, personLinkCallbackUrl} from './personLinkLogic.ts'

const basepath = document.getElementById('ready2race-root')?.dataset.basepath

const formatDate = (value: string | undefined) =>
    value ? new Date(value).toLocaleDateString(undefined, {dateStyle: 'medium'}) : ''

/**
 * Die Verbindung einer Person mit einem Konto, wie der Stammverein sie sieht (ADR-0129): Zustand,
 * einladen, erneut senden, lösen. Kontodaten zeigt der Server nie, also auch nicht dieser Dialog.
 */
const ParticipantAccountLinkDialog = (props: {
    open: boolean
    onClose: () => void
    clubId: string
    /** Öffnet das Bearbeiten der Person; ohne E-Mail-Adresse der einzige nächste Schritt. */
    onEditPerson?: () => void
    participant: ParticipantDto | null
}) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const {confirmAction} = useConfirmation()
    const [pending, setPending] = useState(false)
    const participant = props.participant

    const {data, error, reload} = useFetch(
        signal =>
            getParticipantAccountLink({
                signal,
                path: {clubId: props.clubId, participantId: participant?.id ?? ''},
            }),
        {
            preCondition: () => props.open && participant !== null,
            deps: [props.open, participant?.id],
        },
    )

    const name = participant ? `${participant.firstname} ${participant.lastname}` : ''
    const hasEmail = Boolean(participant?.email)
    const actions = data ? clubLinkActions(data.state, hasEmail) : null
    const releaseKind = actions?.release ?? null
    const inviteKind = actions?.invite ?? null

    const invite = async () => {
        if (!participant) return
        const {error} = await runRequest(setPending, () =>
            inviteParticipantAccountLink({
                path: {clubId: props.clubId, participantId: participant.id},
                body: {
                    callbackUrl: personLinkCallbackUrl(location.origin, basepath),
                    language: languageMapping[i18nLanguage()],
                },
            }),
        )
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            feedback.error(
                error.errorCode === 'PARTICIPANT_EMAIL_MISSING'
                    ? t('personLink.club.error.emailMissing')
                    : error.errorCode === 'PARTICIPANT_ALREADY_LINKED'
                      ? t('personLink.club.error.alreadyLinked')
                      : t('personLink.club.error.invite'),
            )
            reload()
        } else {
            feedback.success(t('personLink.club.invited', {email: participant.email}))
            reload()
        }
    }

    const release = (kind: 'release' | 'withdraw') =>
        confirmAction(
            async () => {
                if (!participant) return
                const {error} = await runRequest(setPending, () =>
                    releaseParticipantAccountLink({
                        path: {clubId: props.clubId, participantId: participant.id},
                    }),
                )
                if (isRequestNetworkError(error)) {
                    feedback.error(t('common.error.network'))
                } else if (error) {
                    feedback.error(t('personLink.club.error.release'))
                } else {
                    feedback.success(t(`personLink.club.${kind}Done`))
                    reload()
                }
            },
            {
                title: t(`personLink.club.${kind}Title`),
                content: t(`personLink.club.${kind}Confirm`, {name}),
                okText: t(`personLink.club.${kind}`),
                destructive: true,
            },
        )

    return (
        <Dialog open={props.open} onClose={props.onClose} fullWidth maxWidth={'sm'}>
            <DialogTitle>{t('personLink.club.title', {name})}</DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{mt: 1}}>
                    <Typography variant={'body2'}>{t('personLink.club.effect')}</Typography>
                    {error ? (
                        <ErrorState message={t('personLink.club.error.load')} onRetry={reload} />
                    ) : !data ? (
                        <LoadingState />
                    ) : (
                        <Alert severity={data.state === 'LINKED' ? 'success' : 'info'}>
                            {data.state === 'NONE' && t('personLink.club.state.NONE')}
                            {data.state === 'INVITED' &&
                                t('personLink.club.state.INVITED', {
                                    email: data.invitedEmail,
                                    date: formatDate(data.since),
                                    expires: formatDate(data.expiresAt),
                                })}
                            {data.state === 'LINKED' &&
                                t('personLink.club.state.LINKED', {date: formatDate(data.since)})}
                            {data.state === 'RELEASED' &&
                                t('personLink.club.state.RELEASED', {date: formatDate(data.since)})}
                        </Alert>
                    )}
                    {data && !hasEmail && data.state !== 'LINKED' && (
                        <Box>
                            <Typography variant={'body2'} color={'text.secondary'}>
                                {t('personLink.club.noEmail')}
                            </Typography>
                            {props.onEditPerson && (
                                <Button
                                    variant={'outlined'}
                                    size={'small'}
                                    onClick={props.onEditPerson}
                                    sx={{mt: 1}}
                                    className={'cursor-pointer'}>
                                    {t('personLink.club.addEmail')}
                                </Button>
                            )}
                        </Box>
                    )}
                </Stack>
            </DialogContent>
            <DialogActions sx={{flexWrap: 'wrap', gap: 1}}>
                {releaseKind && (
                    <Button
                        color={'error'}
                        disabled={pending}
                        onClick={() => release(releaseKind)}
                        className={'cursor-pointer'}>
                        {t(`personLink.club.${releaseKind}`)}
                    </Button>
                )}
                {inviteKind && (
                    <Button
                        variant={'contained'}
                        disabled={pending}
                        onClick={() => void invite()}
                        className={'cursor-pointer'}>
                        {t(`personLink.club.${inviteKind}`)}
                    </Button>
                )}
                <Button onClick={props.onClose} className={'cursor-pointer'}>
                    {t('common.close')}
                </Button>
            </DialogActions>
        </Dialog>
    )
}

export default ParticipantAccountLinkDialog
