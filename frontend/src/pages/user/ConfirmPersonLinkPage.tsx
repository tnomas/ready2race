import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {Alert, Box, Stack, Typography} from '@mui/material'
import {useLocation} from '@tanstack/react-router'
import SimpleFormLayout from '@components/SimpleFormLayout.tsx'
import {ButtonLink, ErrorState, LoadingState} from '@components/ui'
import {SubmitButton} from '@components/form/SubmitButton.tsx'
import {confirmParticipantLinkInvitation, getParticipantLinkInvitation} from '@api/sdk.gen.ts'
import {personLinkTokenRoute} from '@routes'
import {useUser} from '@contexts/user/UserContext.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {ConfirmOutcome, confirmOutcome} from '@components/personLink/personLinkLogic.ts'

/**
 * Hinter dem Einladungslink des Vereins (ADR-0129): Wer angemeldet ist, sieht, welche Person welches Vereins
 * er mit seinem Konto verbinden würde, und bestätigt ausdrücklich. Der Link allein verbindet nichts. Ohne
 * Anmeldung führt die Seite zur Anmeldung (oder Registrierung) und zurück.
 */
const ConfirmPersonLinkPage = () => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const user = useUser()
    const location = useLocation()
    const {linkToken} = personLinkTokenRoute.useParams()

    const [submitting, setSubmitting] = useState(false)
    const [outcome, setOutcome] = useState<ConfirmOutcome | null>(null)

    const {data, error} = useFetch(
        signal => getParticipantLinkInvitation({signal, path: {linkToken}}),
        {preCondition: () => user.loggedIn, deps: [linkToken, user.loggedIn]},
    )

    const confirm = async () => {
        const result = await runRequest(setSubmitting, () =>
            confirmParticipantLinkInvitation({path: {linkToken}}),
        )
        if (isRequestNetworkError(result.error)) {
            feedback.error(t('common.error.network'))
        } else {
            setOutcome(confirmOutcome(result.error?.status.value, result.error?.errorCode))
        }
    }

    const name = data ? `${data.firstname} ${data.lastname}` : ''

    return (
        <SimpleFormLayout maxWidth={480}>
            <Stack spacing={3} alignItems={'center'} textAlign={'center'}>
                <Typography variant="h1">{t('personLink.confirm.title')}</Typography>
                {!user.loggedIn ? (
                    <>
                        <Typography>{t('personLink.confirm.loginHint')}</Typography>
                        <Stack
                            direction={'row'}
                            gap={2}
                            flexWrap={'wrap'}
                            justifyContent={'center'}>
                            <ButtonLink
                                to="/login"
                                search={{redirect: location.href}}
                                variant="contained">
                                {t('personLink.confirm.login')}
                            </ButtonLink>
                            <ButtonLink to="/registration" variant="outlined">
                                {t('personLink.confirm.register')}
                            </ButtonLink>
                        </Stack>
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {t('personLink.confirm.registerHint')}
                        </Typography>
                    </>
                ) : outcome === 'linked' ? (
                    <>
                        <Alert severity={'success'}>{t('personLink.confirm.linked', {name})}</Alert>
                        <ButtonLink
                            to={'/user/$userId'}
                            params={{userId: user.id}}
                            variant="contained">
                            {t('personLink.confirm.toMyPersons')}
                        </ButtonLink>
                    </>
                ) : outcome !== null ? (
                    <Alert severity={'warning'}>{t(`personLink.confirm.outcome.${outcome}`)}</Alert>
                ) : error ? (
                    error.status === 404 ? (
                        <Alert severity={'warning'}>
                            {t('personLink.confirm.outcome.notFound')}
                        </Alert>
                    ) : (
                        <ErrorState message={t('personLink.confirm.loadError')} />
                    )
                ) : !data ? (
                    <LoadingState />
                ) : (
                    <>
                        <Box>
                            <Typography sx={{fontWeight: 600}}>{name}</Typography>
                            <Typography variant={'body2'} color={'text.secondary'}>
                                {data.clubName}
                            </Typography>
                        </Box>
                        <Typography>{t('personLink.confirm.effect', {name})}</Typography>
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {t('personLink.confirm.release')}
                        </Typography>
                        <SubmitButton submitting={submitting} onClick={() => void confirm()}>
                            {t('personLink.confirm.submit')}
                        </SubmitButton>
                    </>
                )}
            </Stack>
        </SimpleFormLayout>
    )
}

export default ConfirmPersonLinkPage
