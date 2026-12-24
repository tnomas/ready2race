import {useState} from 'react'
import {useTranslation} from 'react-i18next'
import {Alert, Box, Stack, Typography} from '@mui/material'
import {useLocation} from '@tanstack/react-router'
import SimpleFormLayout from '@components/SimpleFormLayout.tsx'
import {ButtonLink, ErrorState, LoadingState} from '@components/ui'
import {SubmitButton} from '@components/form/SubmitButton.tsx'
import {confirmMaterialProviderClaim, getMaterialProviderClaim} from '@api/sdk.gen.ts'
import {materialProviderClaimRoute} from '@routes'
import {useUser} from '@contexts/user/UserContext.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {ClaimOutcome, claimOutcome} from '@components/material/providerClaimLogic.ts'

/**
 * Hinter dem Übernahme-Link (ADR-0142): Wer angemeldet ist, sieht, welchen Anbieter er übernehmen
 * würde, und bestätigt ausdrücklich. Der Link allein bewirkt nichts. Ohne Anmeldung führt die Seite zur
 * Anmeldung (oder Registrierung) und zurück.
 */
const ClaimMaterialProviderPage = () => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const user = useUser()
    const location = useLocation()
    const {claimToken} = materialProviderClaimRoute.useParams()

    const [submitting, setSubmitting] = useState(false)
    const [outcome, setOutcome] = useState<ClaimOutcome | null>(null)
    // Nach der Übernahme gilt der Link nicht mehr; der Name bleibt für die Bestätigung stehen.
    const [name, setName] = useState('')

    const {data, error} = useFetch(
        signal => getMaterialProviderClaim({signal, path: {claimToken}}),
        {
            preCondition: () => user.loggedIn && outcome === null,
            onResponse: ({data}) => {
                if (data) setName(data.providerName)
            },
            deps: [claimToken, user.loggedIn],
        },
    )

    const confirm = async () => {
        const result = await runRequest(setSubmitting, () =>
            confirmMaterialProviderClaim({path: {claimToken}}),
        )
        if (isRequestNetworkError(result.error)) {
            feedback.error(t('common.error.network'))
            return
        }
        const next = claimOutcome(result.error?.status.value, result.error?.errorCode)
        // Rolle und Zuordnung stehen erst in der neu gelesenen Sitzung, sonst fehlt das Menü.
        if (next === 'claimed' && user.loggedIn) await user.refreshSession()
        setOutcome(next)
    }

    return (
        <SimpleFormLayout maxWidth={480}>
            <Stack spacing={3} alignItems={'center'} textAlign={'center'}>
                <Typography variant="h1">{t('material.claim.title')}</Typography>
                {!user.loggedIn ? (
                    <>
                        <Typography>{t('material.claim.loginHint')}</Typography>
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
                ) : outcome === 'claimed' ? (
                    <>
                        <Alert severity={'success'}>{t('material.claim.claimed', {name})}</Alert>
                        <ButtonLink to={'/material'} variant="contained">
                            {t('material.claim.toMaterial')}
                        </ButtonLink>
                    </>
                ) : outcome !== null ? (
                    <Alert severity={'warning'}>{t(`material.claim.outcome.${outcome}`)}</Alert>
                ) : error ? (
                    error.status === 404 ? (
                        <Alert severity={'warning'}>{t('material.claim.outcome.notFound')}</Alert>
                    ) : (
                        <ErrorState message={t('material.claim.loadError')} />
                    )
                ) : !data ? (
                    <LoadingState />
                ) : (
                    <>
                        <Box>
                            <Typography sx={{fontWeight: 600}}>{data.providerName}</Typography>
                            {data.organizerName && (
                                <Typography variant={'body2'} color={'text.secondary'}>
                                    {t('material.claim.createdBy', {organizer: data.organizerName})}
                                </Typography>
                            )}
                        </Box>
                        <Typography>{t('material.claim.effect')}</Typography>
                        <SubmitButton submitting={submitting} onClick={() => void confirm()}>
                            {t('material.claim.submit')}
                        </SubmitButton>
                    </>
                )}
            </Stack>
        </SimpleFormLayout>
    )
}

export default ClaimMaterialProviderPage
