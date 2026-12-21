import {useSettingsLink} from '@components/event/settings/useSettingsLink.ts'
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {
    finalizeRegistrations,
    getEventMatches,
    getEventMaterialProviders,
    getRegistrationResult,
    getRegistrationsWithoutTeamNumber,
} from '@api/sdk.gen.ts'
import {useState} from 'react'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {eventRoute} from '@routes'
import * as React from 'react'
import Checkbox from '@mui/material/Checkbox'
import FormInputLabel from '@components/form/input/FormInputLabel.tsx'
import Throbber from '@components/Throbber.tsx'
import {ErrorState, TextLink} from '@components/ui'
import ReplayIcon from '@mui/icons-material/Replay'
import DownloadIcon from '@mui/icons-material/Download'
import {HtmlTooltip} from '@components/HtmlTooltip.tsx'
import {Info} from '@mui/icons-material'
import BaseDialog from '@components/BaseDialog.tsx'
import {runDownload} from '@utils/download.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {showExistingMatchesHint} from './finalizeRegistrationsLogic.ts'
import {useAppActive} from '../../../../pages/event/useAppActive.ts'

type Props = {
    registrationsFinalized: boolean
    /**
     * Die Meldungsnummern-Regel der Veranstaltung (⚙ Meldungen, ADR-0119): Leihboote bekommen ihre
     * Bootsnummer als Meldungsnummer, neue Runden die Meldungsnummer als Startnummer. Die Fixierung
     * wendet sie an, sie stellt sie nicht mehr.
     */
    teamNumbersAsStartNumbers: boolean
    /** Fixieren und Refinalisieren (UPDATE REGISTRATION); ohne bleibt das Meldeergebnis. */
    canFinalize: boolean
    /**
     * Nach erfolgreicher Fixierung: Die Veranstaltung neu laden, damit ihr gespeicherter Schalter
     * auch nach einem Bereichswechsel stimmt (sonst belegte ein neu eingehängter Block den Haken mit
     * dem Stand von vor der Fixierung vor).
     */
    onFinalized?: () => void
}
const FinalizeRegistrations = ({
    registrationsFinalized,
    teamNumbersAsStartNumbers,
    canFinalize,
    onFinalized,
}: Props) => {
    const {t} = useTranslation()
    const materialActive = useAppActive('material')
    const feedback = useFeedback()
    const [review, setReview] = useState(false)

    const {eventId} = eventRoute.useParams()
    const registrationSettings = useSettingsLink(eventId, {section: 'registrations'})

    const [finalized, setFinalized] = useState<false | number>(
        registrationsFinalized ? Date.now() : false,
    )

    const [finalizing, setFinalizing] = useState(false)
    // Nach einer Fixierung in dieser Sitzung: sagen, was vergeben wurde und wo es steht.
    const [justFinalized, setJustFinalized] = useState(false)
    // Der Server wendet die Regel der Veranstaltung an (ADR-0119); der Dialog stellt sie nicht.
    const handleFinalizeRegistrations = async (keepNumbers: boolean) => {
        if (finalizing) return
        const {error} = await runRequest(setFinalizing, () =>
            finalizeRegistrations({path: {eventId}, query: {keepNumbers}}),
        )
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            feedback.error(t('common.error.unexpected'))
        } else {
            feedback.success(t('event.action.finalizeRegistrations.success'))
            setFinalized(Date.now())
            setJustFinalized(true)
            closeDialog()
            onFinalized?.()
        }
    }

    const handleReportDownload = async () => {
        const {downloaded, error} = await runDownload(
            undefined,
            () =>
                getRegistrationResult({
                    path: {eventId},
                    query: {
                        remake: true,
                    },
                }),
            'registration-result.pdf',
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error || !downloaded) {
            feedback.error(t('event.document.download.error'))
        }
    }

    const {
        data: registrationsWithoutTeamNumber,
        pending: pendingRegistrationsWithoutTeamNumber,
        error: loadError,
        reload: retry,
    } = useFetch(signal => getRegistrationsWithoutTeamNumber({signal, path: {eventId}}), {
        deps: [eventId, finalized],
    })

    // Offene Materialanfragen: erst entscheiden, dann fixieren (sonst greift die Nummerngleichheit
    // nur zufällig).
    const {data: materialProviders} = useFetch(
        signal => getEventMaterialProviders({signal, path: {eventId}}),
        {
            preCondition: () => canFinalize && materialActive,
            deps: [eventId, canFinalize, materialActive],
        },
    )
    const openMaterialRequests =
        materialProviders?.reduce((sum, provider) => sum + provider.openRequests, 0) ?? 0

    // Schon angelegte Läufe: Ihre Teams behalten beim Refinalisieren die Meldungsnummer, und die
    // Läufe ihre Regel - der Dialog sagt das nur, wenn es welche gibt.
    const {data: eventMatches} = useFetch(signal => getEventMatches({signal, path: {eventId}}), {
        deps: [eventId, finalized],
    })
    const existingMatchesHint = showExistingMatchesHint(eventMatches?.length ?? null)

    const [dialogIsOpen, setDialogIsOpen] = useState(false)
    const openDialog = () => {
        setDialogIsOpen(true)
    }
    const closeDialog = () => {
        setDialogIsOpen(false)
    }

    const [keepTeamNumbersSelected, setKeepTeamNumbersSelected] = useState(true)
    const handleKeepNumbersChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        setKeepTeamNumbersSelected(event.target.checked)
    }

    // Die Regel zeigen und dorthin verweisen, wo man sie ändert (Einstellungen › Meldungen).
    const counts = new Map<string, {name: string; count: number}>()
    if (!finalized && canFinalize) {
        for (const row of registrationsWithoutTeamNumber ?? []) {
            const group = counts.get(row.competitionId)
            if (group) group.count++
            else
                counts.set(row.competitionId, {
                    name: row.competitionIdentifier + ' · ' + row.competitionName,
                    count: 1,
                })
        }
    }
    const preview =
        registrationsWithoutTeamNumber &&
        t('prepCheck.count', {
            n: registrationsWithoutTeamNumber.length,
            races: counts.size,
        })
    const numbersRule = (
        <>
            <Alert
                severity={'info'}
                action={
                    <TextLink {...registrationSettings}>
                        {t('event.action.finalizeRegistrations.rule.change')}
                    </TextLink>
                }>
                {teamNumbersAsStartNumbers
                    ? t('event.action.finalizeRegistrations.rule.on')
                    : t('event.action.finalizeRegistrations.rule.off')}
            </Alert>
            {openMaterialRequests > 0 && (
                <Alert severity={'warning'}>
                    {t('event.action.finalizeRegistrations.material.openRequestsHint', {
                        count: openMaterialRequests,
                    })}
                </Alert>
            )}
        </>
    )

    const existingMatchesAlert = existingMatchesHint && (
        <Alert severity={'warning'}>
            {t('event.action.finalizeRegistrations.material.existingMatches')}
        </Alert>
    )

    return (
        <Box>
            <Stack spacing={4}>
                {registrationsWithoutTeamNumber !== null ? (
                    finalized === false ? (
                        canFinalize && (
                            <Stack spacing={2} sx={{alignItems: 'start'}}>
                                {/* Zustand, Folge und Handlung in einer Zeile: Wer selten fixiert,
                                    liest hier, wozu der Knopf da ist. */}
                                <Alert
                                    severity="info"
                                    sx={{
                                        width: 1,
                                        alignItems: 'center',
                                        flexWrap: {xs: 'wrap', sm: 'nowrap'},
                                        // Schmal: Symbol und Satz bleiben in einer Zeile, der
                                        // Knopf bekommt die nächste für sich.
                                        '& .MuiAlert-message': {flex: '1 1 0', minWidth: 0},
                                        '& .MuiAlert-action': {
                                            flexBasis: {xs: '100%', sm: 'auto'},
                                            pt: 0,
                                            pl: {xs: 4, sm: 2},
                                            ml: {xs: 0, sm: 'auto'},
                                            mr: 0,
                                        },
                                    }}
                                    action={
                                        <Button
                                            variant="contained"
                                            disabled={
                                                finalizing ||
                                                registrationsWithoutTeamNumber.length === 0
                                            }
                                            sx={{whiteSpace: 'nowrap', minHeight: 40}}
                                            onClick={() => {
                                                setReview(false)
                                                openDialog()
                                            }}>
                                            {t('prepCheck.check')}
                                        </Button>
                                    }>
                                    {registrationsWithoutTeamNumber.length === 0
                                        ? t('prepCheck.nothingToFinalize')
                                        : preview}
                                </Alert>
                                <BaseDialog
                                    open={dialogIsOpen}
                                    onClose={() => {
                                        if (!finalizing) closeDialog()
                                    }}
                                    maxWidth="sm">
                                    <DialogTitle>
                                        {review
                                            ? '2 / 2 · ' +
                                              t('event.action.finalizeRegistrations.confirm.title')
                                            : '1 / 2 · ' + t('prepCheck.preview')}
                                    </DialogTitle>
                                    <DialogContent>
                                        <Stack spacing={2} sx={{mt: 1}}>
                                            {review ? (
                                                <>
                                                    <Alert severity="warning">
                                                        {t(
                                                            'event.action.finalizeRegistrations.confirm.content',
                                                        )}
                                                    </Alert>
                                                    <Box>{preview}</Box>
                                                </>
                                            ) : (
                                                <>
                                                    <Box>{t('prepCheck.review')}</Box>
                                                    <Box component="ul" sx={{pl: 3}}>
                                                        {[...counts].map(([id, row]) => (
                                                            <li key={id}>
                                                                {row.name} · {row.count}
                                                            </li>
                                                        ))}
                                                    </Box>
                                                </>
                                            )}
                                            {numbersRule}
                                            {existingMatchesAlert}
                                        </Stack>
                                    </DialogContent>
                                    <DialogActions>
                                        <Button disabled={finalizing} onClick={closeDialog}>
                                            {t('common.cancel')}
                                        </Button>
                                        {review ? (
                                            <>
                                                <Button
                                                    disabled={finalizing}
                                                    onClick={() => setReview(false)}>
                                                    {t('common.back')}
                                                </Button>
                                                <Button
                                                    variant="contained"
                                                    disabled={finalizing}
                                                    onClick={() =>
                                                        void handleFinalizeRegistrations(false)
                                                    }>
                                                    {t(
                                                        'event.action.finalizeRegistrations.confirm.ok',
                                                    )}
                                                </Button>
                                            </>
                                        ) : (
                                            <Button
                                                variant="contained"
                                                onClick={() => setReview(true)}>
                                                {t('common.next')}
                                            </Button>
                                        )}
                                    </DialogActions>
                                </BaseDialog>
                            </Stack>
                        )
                    ) : (
                        <>
                            {registrationsWithoutTeamNumber.length > 0 && (
                                <Alert severity={'warning'}>
                                    <Box sx={{display: 'flex', gap: 1}}>
                                        <AlertTitle>
                                            {t(
                                                'event.action.finalizeRegistrations.newRegistrations.altertTitle',
                                            )}
                                        </AlertTitle>
                                        <HtmlTooltip
                                            placement={'bottom'}
                                            title={
                                                <TableContainer>
                                                    <Table>
                                                        <TableHead>
                                                            <TableRow>
                                                                <TableCell>
                                                                    {t(
                                                                        'event.competition.competition',
                                                                    )}
                                                                </TableCell>
                                                                <TableCell>
                                                                    {t(
                                                                        'event.registration.registration',
                                                                    )}
                                                                </TableCell>
                                                            </TableRow>
                                                        </TableHead>
                                                        <TableBody>
                                                            {registrationsWithoutTeamNumber
                                                                ?.sort((a, b) =>
                                                                    a.competitionIdentifier ===
                                                                    b.competitionIdentifier
                                                                        ? a.registrationClub >
                                                                          b.registrationClub
                                                                            ? -1
                                                                            : 1
                                                                        : a.competitionIdentifier >
                                                                            b.competitionIdentifier
                                                                          ? -1
                                                                          : 1,
                                                                )
                                                                .map(reg => (
                                                                    <TableRow
                                                                        key={reg.registrationId}>
                                                                        <TableCell>
                                                                            {
                                                                                reg.competitionIdentifier
                                                                            }
                                                                        </TableCell>
                                                                        <TableCell>
                                                                            {reg.registrationClub +
                                                                                (reg.registrationName ??
                                                                                    '')}
                                                                        </TableCell>
                                                                    </TableRow>
                                                                ))}
                                                        </TableBody>
                                                    </Table>
                                                </TableContainer>
                                            }>
                                            <Info color={'info'} fontSize={'small'} />
                                        </HtmlTooltip>
                                    </Box>
                                    {t('event.action.finalizeRegistrations.newRegistrations.hint')}
                                </Alert>
                            )}
                            {justFinalized && (
                                <Alert severity={'success'} onClose={() => setJustFinalized(false)}>
                                    {t('event.action.finalizeRegistrations.whereNumbers')}
                                </Alert>
                            )}
                            <Stack spacing={1} sx={{alignItems: 'start'}}>
                                <Button
                                    variant={'contained'}
                                    onClick={handleReportDownload}
                                    startIcon={<DownloadIcon />}
                                    sx={{flex: 1}}>
                                    {t('event.action.registrationsReport.download')}
                                </Button>
                                {canFinalize && (
                                    <Button
                                        variant={'outlined'}
                                        onClick={openDialog}
                                        startIcon={<ReplayIcon />}>
                                        {t(
                                            'event.action.finalizeRegistrations.refinalizeRegistrations',
                                        )}
                                    </Button>
                                )}
                            </Stack>
                            <BaseDialog open={dialogIsOpen} onClose={closeDialog} maxWidth={'xs'}>
                                <DialogTitle>
                                    {t(
                                        'event.action.finalizeRegistrations.refinalizeRegistrations',
                                    )}
                                </DialogTitle>
                                {registrationsWithoutTeamNumber.length > 0 ? (
                                    <>
                                        <DialogContent>
                                            <Stack spacing={2} sx={{m: 2}}>
                                                <FormInputLabel
                                                    label={t(
                                                        'event.action.finalizeRegistrations.keepTeamNumbers.keep',
                                                    )}
                                                    required={true}
                                                    horizontal
                                                    reverse>
                                                    <Checkbox
                                                        checked={keepTeamNumbersSelected}
                                                        onChange={handleKeepNumbersChange}
                                                    />
                                                </FormInputLabel>
                                                <Alert severity={'info'}>
                                                    {t(
                                                        'event.action.finalizeRegistrations.keepTeamNumbers.hint',
                                                    )}
                                                </Alert>
                                                {numbersRule}
                                                {existingMatchesAlert}
                                            </Stack>
                                        </DialogContent>
                                        <DialogActions>
                                            <Button variant={'outlined'} onClick={closeDialog}>
                                                {t('common.cancel')}
                                            </Button>
                                            <Button
                                                variant={'contained'}
                                                disabled={finalizing}
                                                onClick={() => {
                                                    void handleFinalizeRegistrations(
                                                        keepTeamNumbersSelected,
                                                    )
                                                    setDialogIsOpen(false)
                                                }}>
                                                {t('event.action.finalizeRegistrations.refinalize')}
                                            </Button>
                                        </DialogActions>
                                    </>
                                ) : (
                                    <>
                                        <DialogContent>
                                            <Stack spacing={2} sx={{m: 2}}>
                                                <Alert severity={'info'}>
                                                    {t(
                                                        'event.action.finalizeRegistrations.reshuffle',
                                                    )}
                                                </Alert>
                                                {numbersRule}
                                                {existingMatchesAlert}
                                            </Stack>
                                        </DialogContent>
                                        <DialogActions>
                                            <Button variant={'outlined'} onClick={closeDialog}>
                                                {t('common.cancel')}
                                            </Button>
                                            <Button
                                                variant={'contained'}
                                                disabled={finalizing}
                                                onClick={() =>
                                                    void handleFinalizeRegistrations(false)
                                                }>
                                                {t('event.action.finalizeRegistrations.refinalize')}
                                            </Button>
                                        </DialogActions>
                                    </>
                                )}
                            </BaseDialog>
                        </>
                    )
                ) : pendingRegistrationsWithoutTeamNumber ? (
                    <Throbber />
                ) : (
                    loadError && <ErrorState onRetry={retry} />
                )}
            </Stack>
        </Box>
    )
}
export default FinalizeRegistrations
