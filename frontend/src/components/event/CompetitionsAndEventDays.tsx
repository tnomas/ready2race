import CompetitionTable from '@components/event/competition/CompetitionTable.tsx'
import {
    readEventGlobal,
    updateCompetitionGlobal,
    updateTemplateGlobal,
} from '@authorization/privileges.ts'
import InlineLink from '@components/InlineLink.tsx'
import CompetitionDialog from '@components/event/competition/CompetitionDialog.tsx'
import EventDayTable from '@components/event/eventDay/EventDayTable.tsx'
import EventDayDialog from '@components/event/eventDay/EventDayDialog.tsx'
import {useEntityAdministration} from '@utils/hooks.ts'
import {CompetitionDto, EventDayDto} from '@api/types.gen.ts'
import {Trans, useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {Button, Paper, Stack, Typography} from '@mui/material'
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined'
import SettingsOutlined from '@mui/icons-material/SettingsOutlined'
import {useAppSettings} from '@components/appbar/appSettingsContext.ts'

type Props = {
    isChallengeEvent: boolean
}

const CompetitionsAndEventDays = (props: Props) => {
    const {t} = useTranslation()
    const user = useUser()

    const competitionAdministrationProps = useEntityAdministration<CompetitionDto>(
        t('event.competition.competition'),
    )
    const eventDayAdministrationProps = useEntityAdministration<EventDayDto>(
        t('event.eventDay.eventDay'),
    )

    const appSettings = useAppSettings()
    // Die Tage liegen nur im ⚙ Planung (ADR-0116); wer sie ändern darf, bekommt hier den Weg
    // dorthin, statt sie suchen zu müssen (ADR-0118).
    const daysInSettings =
        !props.isChallengeEvent &&
        user.checkPrivilege(updateCompetitionGlobal) &&
        appSettings.available

    return (
        <Stack spacing={2}>
            {daysInSettings && (
                <Paper
                    variant={'outlined'}
                    sx={{
                        px: 2,
                        py: 1.25,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        flexWrap: 'wrap',
                    }}>
                    <CalendarMonthOutlined color={'action'} />
                    <Typography
                        variant={'body2'}
                        color={'text.secondary'}
                        sx={{flex: 1, minWidth: 200}}>
                        {t('event.eventDay.inSettingsHint')}
                    </Typography>
                    <Button
                        variant={'outlined'}
                        size={'small'}
                        endIcon={<SettingsOutlined />}
                        onClick={() => appSettings.open({app: 'raceOffice', section: 'planning'})}
                        sx={{minHeight: 36, cursor: 'pointer'}}>
                        {t('event.eventDay.setUpDays')}
                    </Button>
                </Paper>
            )}
            <CompetitionTable
                {...competitionAdministrationProps.table}
                title={t('event.competition.competitions')}
                hints={[
                    ...(user.checkPrivilege(updateTemplateGlobal)
                        ? [
                              <>
                                  {t('event.competition.tableHint.templates.part1')}
                                  <InlineLink
                                      to={'/organizer/templates'}
                                      search={{tab: 'competition-templates'}}>
                                      {t('event.competition.tableHint.templates.part2Link')}
                                  </InlineLink>
                                  {t('event.competition.tableHint.templates.part3')}
                              </>,
                              <>
                                  {t('event.competition.tableHint.competitionComponents.part1')}
                                  <InlineLink
                                      to={'/organizer/templates'}
                                      search={{tab: 'competition-elements'}}>
                                      {t(
                                          'event.competition.tableHint.competitionComponents.part2Link',
                                      )}
                                  </InlineLink>
                                  {t('event.competition.tableHint.competitionComponents.part3')}
                              </>,
                          ]
                        : []),
                    ...(user.loggedIn && user.clubId
                        ? [
                              <>
                                  <Trans i18nKey={'event.competition.tableHint.registration'} />
                              </>,
                          ]
                        : []),
                ]}
            />
            <CompetitionDialog
                {...competitionAdministrationProps.dialog}
                isChallengeEvent={props.isChallengeEvent}
            />
            {/* Ergebnisliste und Siegerehrungsbogen standen bis zum 13.11.2026 hier unter der
                Wettkampftabelle; sie liegen jetzt im Bereich „Ergebnisse & Urkunden"
                (pages/event/tabs/ResultsTab.tsx), mit denselben Bedingungen. */}
            {/* Tage richtet ein, wer die Planung bedient (UPDATE COMPETITION) – im ⚙ des
                Regattabüros, Abschnitt Planung (ADR-0116). Hier sehen sie nur noch Lesende. */}
            {!props.isChallengeEvent &&
                user.checkPrivilege(readEventGlobal) &&
                !user.checkPrivilege(updateCompetitionGlobal) && (
                    <>
                        <EventDayTable
                            {...eventDayAdministrationProps.table}
                            title={t('event.eventDay.eventDays')}
                        />
                        <EventDayDialog {...eventDayAdministrationProps.dialog} />
                    </>
                )}
        </Stack>
    )
}
export default CompetitionsAndEventDays
