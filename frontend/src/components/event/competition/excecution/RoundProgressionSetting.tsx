import {useState} from 'react'
import {Button, CircularProgress, Link, Menu, MenuItem, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {
    CompetitionScopeProps,
    useCompetitionScope,
} from '@components/event/competition/excecution/competitionScope.ts'
import {getRoundProgressionConfig, updateRoundProgressionConfig} from '@api/sdk.gen.ts'
import {useAppSettings, useAppSettingsChanged} from '@components/appbar/appSettingsContext.ts'
import {
    choiceFromDto,
    effectiveFromChoice,
    requestFromChoice,
    RoundProgressionChoice,
} from './roundProgressionForm.ts'

/**
 * „Folgerunden automatisch erzeugen" am Wettkampf (Abweichung am Objekt, Design 7.1, ADR-0116):
 * eine Zeile „Vorgabe: an · abweichen". Die Erklärung steht bei der Vorgabe (Zahnrad des
 * Regattabüros › Renntag); „Vorgabe" springt dorthin. Abweichen speichert sofort.
 */
const RoundProgressionSetting = (scope: CompetitionScopeProps) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const settings = useAppSettings()
    const {eventId, competitionId} = useCompetitionScope(scope)
    const [submitting, setSubmitting] = useState(false)
    const [anchor, setAnchor] = useState<HTMLElement | null>(null)

    const {data, reload} = useFetch(
        signal => getRoundProgressionConfig({signal, path: {eventId, competitionId}}),
        {deps: [eventId, competitionId]},
    )
    // Ändert jemand die Vorgabe im Zahnrad, zieht die Zeile nach.
    useAppSettingsChanged(reload)
    if (!data) return null

    const choice = choiceFromDto(data)
    const eventDefault = data.eventAutoCreateFollowingRounds
    const onOff = (value: boolean) => (value ? t('settings.value.on') : t('settings.value.off'))

    const set = async (next: RoundProgressionChoice) => {
        setAnchor(null)
        const {error} = await runRequest(setSubmitting, () =>
            updateRoundProgressionConfig({
                path: {eventId, competitionId},
                body: requestFromChoice(next),
            }),
        )
        if (isRequestNetworkError(error)) feedback.error(t('common.error.network'))
        else if (error) feedback.error(t('common.error.unexpected'))
        else {
            feedback.success(t('event.competition.execution.roundProgression.saved'))
            reload()
        }
    }

    const openDefault = settings.available
        ? () => settings.open({app: 'raceOffice', section: 'raceDay'})
        : undefined

    return (
        <Stack direction={'row'} spacing={1} alignItems={'center'} flexWrap={'wrap'}>
            <Typography variant={'body2'}>
                {t('settings.deviation.followingRounds.label')}:{' '}
                <strong>{onOff(effectiveFromChoice(choice, eventDefault))}</strong>
            </Typography>
            <Typography variant={'body2'} color={'text.secondary'}>
                {choice === 'INHERIT' ? (
                    <>
                        {openDefault ? (
                            <Link
                                component={'button'}
                                onClick={openDefault}
                                sx={{cursor: 'pointer'}}>
                                {t('settings.deviation.default')}
                            </Link>
                        ) : (
                            t('settings.deviation.default')
                        )}{' '}
                        {t('settings.deviation.ofEvent')}
                    </>
                ) : (
                    t('settings.deviation.deviates', {value: onOff(eventDefault)})
                )}
            </Typography>
            {submitting ? (
                <CircularProgress size={16} />
            ) : (
                <Button
                    size={'small'}
                    onClick={e => setAnchor(e.currentTarget)}
                    sx={{cursor: 'pointer'}}>
                    {choice === 'INHERIT'
                        ? t('settings.deviation.deviate')
                        : t('settings.deviation.change')}
                </Button>
            )}
            <Menu anchorEl={anchor} open={anchor !== null} onClose={() => setAnchor(null)}>
                {choice !== 'INHERIT' && (
                    <MenuItem onClick={() => void set('INHERIT')}>
                        {t('settings.deviation.followDefault', {value: onOff(eventDefault)})}
                    </MenuItem>
                )}
                {choice !== 'ENABLED' && (
                    <MenuItem onClick={() => void set('ENABLED')}>
                        {t('settings.deviation.always', {value: t('settings.value.on')})}
                    </MenuItem>
                )}
                {choice !== 'DISABLED' && (
                    <MenuItem onClick={() => void set('DISABLED')}>
                        {t('settings.deviation.always', {value: t('settings.value.off')})}
                    </MenuItem>
                )}
            </Menu>
        </Stack>
    )
}

export default RoundProgressionSetting
