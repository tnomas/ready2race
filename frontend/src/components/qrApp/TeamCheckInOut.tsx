import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Divider,
    Paper,
    Stack,
    Typography,
} from '@mui/material'
import LoginIcon from '@mui/icons-material/Login'
import LogoutIcon from '@mui/icons-material/Logout'
import {statusTextColor} from '../../theme/themeColors.ts'
import {useTranslation} from 'react-i18next'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {checkInOutParticipant, getTeamsByParticipantQrCode} from '@api/sdk.gen.ts'
import {useState} from 'react'
import {LoadingState} from '@components/ui'
import AppSectionHeading from './AppSectionHeading.tsx'
import LoadingButton from '@components/form/LoadingButton.tsx'
import {participantTrackingErrorKey} from '@components/event/liveDashboard/liveDashboardError.ts'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'

type Props = {
    eventId: string
    qrCodeId: string
    participantId: string
    /** Name der Person für die Rückmeldung; ohne ihn bleibt es beim allgemeinen Satz. */
    name?: string
    onDone: () => void
}

export const TeamCheckInOut = ({eventId, qrCodeId, participantId, name, onDone}: Props) => {
    const {t} = useTranslation()
    const feedback = useFeedback()

    const [submitting, setSubmitting] = useState(false)

    const {data: teamsData, pending: teamsPending} = useFetch(
        signal =>
            getTeamsByParticipantQrCode({
                signal,
                path: {
                    eventId,
                    qrCode: qrCodeId,
                },
            }),
        {
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.multiple.short', {
                            entity: t('club.participant.tracking.teams'),
                        }),
                    )
                }
            },
            deps: [eventId, qrCodeId],
        },
    )

    const selectedParticipant = teamsData
        ?.flatMap(team => team.participants)
        .find(participant => participant.participantId === participantId)

    const anyTeamRequiresCheckInOut = teamsData?.some(team => team.checkInOutRequired) ?? false
    const isIn = selectedParticipant?.currentStatus === 'ENTRY'

    const handleCheckInOut = async (checkIn: boolean) => {
        if (!selectedParticipant) return
        const {error} = await runRequest(setSubmitting, () =>
            checkInOutParticipant({
                path: {
                    eventId,
                    participantId: selectedParticipant.participantId,
                },
                query: {
                    checkIn: checkIn,
                },
            }),
        )
        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
            return
        }
        if (error) {
            // Vier Gründe teilten sich diese beiden Texte - dabei ist "schon eingecheckt" keine
            // Störung, sondern die Auskunft, dass nichts mehr zu tun ist.
            const reason = participantTrackingErrorKey(error)
            feedback.error(
                reason !== undefined
                    ? t(reason)
                    : checkIn
                      ? t('club.participant.tracking.checkIn.error')
                      : t('club.participant.tracking.checkOut.error'),
            )
            // Bei einem Fehler bleibt die Seite stehen, wie bei den anderen Ergebnis-Bausteinen:
            // wer ihn übersieht und weiterscannt, verliert sonst den Check-in/-out kommentarlos.
            return
        }
        // Die Rückmeldung erscheint schon über dem nächsten Scan: Der Name sagt, für wen sie gilt.
        feedback.success(
            name
                ? t(checkIn ? 'app.checkin.doneIn' : 'app.checkin.doneOut', {name})
                : checkIn
                  ? t('club.participant.tracking.checkIn.success')
                  : t('club.participant.tracking.checkOut.success'),
        )
        onDone()
    }

    return (
        <Stack spacing={2} sx={{width: 1, flex: 1}}>
            {teamsPending ? (
                <LoadingState variant="section" />
            ) : !teamsData || selectedParticipant === undefined ? (
                <Alert severity="error">{t('club.participant.tracking.participantNotFound')}</Alert>
            ) : teamsData.length === 0 ? (
                <Alert severity="info">{t('club.participant.tracking.noTeamsFound')}</Alert>
            ) : (
                <Stack spacing={2} sx={{justifyContent: 'space-between', flex: 1}}>
                    <Stack spacing={1}>
                        {/* Der Zustand in Worten, bevor jemand den Knopf liest: „Auschecken“ steht
                            sonst an derselben Stelle wie eben noch „Einchecken“. */}
                        {anyTeamRequiresCheckInOut && (
                            <Paper
                                variant="outlined"
                                role="status"
                                sx={{
                                    px: 2,
                                    py: 1.5,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 1.5,
                                    borderWidth: 2,
                                    borderColor: isIn ? 'success.main' : 'divider',
                                }}>
                                {isIn ? (
                                    <LoginIcon
                                        aria-hidden
                                        sx={{color: theme => statusTextColor(theme, 'success')}}
                                    />
                                ) : (
                                    <LogoutIcon aria-hidden color="action" />
                                )}
                                <Box sx={{minWidth: 0}}>
                                    <Typography variant="h6" component="p">
                                        {isIn
                                            ? t('app.checkin.stateIn')
                                            : selectedParticipant.currentStatus === 'EXIT'
                                              ? t('app.checkin.stateOut')
                                              : t('app.checkin.stateNever')}
                                    </Typography>
                                    {selectedParticipant.lastScanAt && (
                                        <Typography
                                            variant="body2"
                                            color="text.secondary"
                                            sx={{fontVariantNumeric: 'tabular-nums'}}>
                                            {t('app.checkin.since', {
                                                time: new Date(
                                                    selectedParticipant.lastScanAt,
                                                ).toLocaleTimeString(undefined, {
                                                    hour: '2-digit',
                                                    minute: '2-digit',
                                                }),
                                            })}
                                        </Typography>
                                    )}
                                </Box>
                            </Paper>
                        )}
                        <AppSectionHeading>
                            {t('club.participant.tracking.teams')}
                        </AppSectionHeading>
                        <Stack spacing={1}>
                            {teamsData
                                .sort((a, b) =>
                                    a.competitionIdentifier > b.competitionIdentifier ? 1 : -1,
                                )
                                .map(team => (
                                    <Card key={team.competitionRegistrationId} variant="outlined">
                                        <CardContent>
                                            <Stack
                                                direction="row"
                                                justifyContent="space-between"
                                                alignItems="center">
                                                <Stack spacing={0.5} sx={{minWidth: 0}}>
                                                    <Typography
                                                        variant="h6"
                                                        component="h3"
                                                        sx={{overflowWrap: 'anywhere'}}>
                                                        {team.competitionIdentifier} |{' '}
                                                        {team.competitionName}
                                                    </Typography>
                                                    {!team.checkInOutRequired && (
                                                        <Chip
                                                            size="small"
                                                            label={t(
                                                                'club.participant.tracking.noCheckInOutNeeded',
                                                            )}
                                                            sx={{alignSelf: 'flex-start'}}
                                                        />
                                                    )}
                                                    <Typography
                                                        variant="body2"
                                                        color="text.secondary">
                                                        {team.clubName +
                                                            (team.teamName
                                                                ? ' ' + team.teamName
                                                                : '')}
                                                    </Typography>
                                                </Stack>
                                            </Stack>
                                            <Divider sx={{my: 1.5}} />
                                            <Stack spacing={1}>
                                                {team.participants.map(participant => (
                                                    <Stack
                                                        key={
                                                            participant.participantId +
                                                            team.competitionRegistrationId
                                                        }
                                                        direction={'row'}
                                                        spacing={2}
                                                        sx={{
                                                            justifyContent: 'space-between',
                                                            alignItems: 'center',
                                                        }}>
                                                        <Typography
                                                            sx={{
                                                                flex: 1,
                                                                minWidth: 0,
                                                                overflowWrap: 'anywhere',
                                                                // Die gescannte Person hebt sich in ihrem Boot ab.
                                                                fontWeight:
                                                                    participant.participantId ===
                                                                    participantId
                                                                        ? 600
                                                                        : 400,
                                                            }}>
                                                            {participant.firstName}{' '}
                                                            {participant.lastName}
                                                        </Typography>
                                                        {participant.currentStatus && (
                                                            <Chip
                                                                sx={{flexShrink: 0}}
                                                                label={
                                                                    participant.currentStatus ===
                                                                    'ENTRY'
                                                                        ? t(
                                                                              'club.participant.tracking.in',
                                                                          )
                                                                        : t(
                                                                              'club.participant.tracking.out',
                                                                          )
                                                                }
                                                                color={
                                                                    participant.currentStatus ===
                                                                    'ENTRY'
                                                                        ? 'success'
                                                                        : 'default'
                                                                }
                                                                size="small"
                                                            />
                                                        )}
                                                    </Stack>
                                                ))}
                                            </Stack>
                                        </CardContent>
                                    </Card>
                                ))}
                        </Stack>
                    </Stack>
                    {/* Klebt am unteren Rand über der Arbeitsfläche – deshalb deren Farbe. */}
                    <Box
                        sx={{
                            position: 'sticky',
                            bottom: 0,
                            width: 1,
                            display: 'flex',
                            pt: 1,
                            pb: 'calc(8px + env(safe-area-inset-bottom))',
                            bgcolor: 'canvas',
                        }}>
                        <Stack spacing={1} sx={{width: 1}}>
                            {anyTeamRequiresCheckInOut ? (
                                <LoadingButton
                                    pending={submitting || teamsPending}
                                    variant={'contained'}
                                    size="large"
                                    fullWidth
                                    onClick={() => handleCheckInOut(!isIn)}>
                                    {isIn
                                        ? t('club.participant.tracking.checkOutText')
                                        : t('club.participant.tracking.checkInText')}
                                </LoadingButton>
                            ) : (
                                <Typography color="text.secondary">
                                    {t('club.participant.tracking.noCheckInOutForAnyTeam')}
                                </Typography>
                            )}
                            {/* Der Weg zurück liegt unter dem Daumen, nicht nur als Pfeil oben links:
                                Ist nichts zu tun, ist er die Hauptaktion. */}
                            <Button
                                variant={anyTeamRequiresCheckInOut ? 'text' : 'contained'}
                                size="large"
                                fullWidth
                                disabled={submitting}
                                onClick={onDone}>
                                {anyTeamRequiresCheckInOut
                                    ? t('app.result.nextWithoutChange')
                                    : t('app.result.next')}
                            </Button>
                        </Stack>
                    </Box>
                </Stack>
            )}
        </Stack>
    )
}
