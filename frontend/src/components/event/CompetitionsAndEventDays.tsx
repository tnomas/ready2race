import CompetitionTable from '@components/event/competition/CompetitionTable.tsx'
import {readEventGlobal, updateEventGlobal} from '@authorization/privileges.ts'
import InlineLink from '@components/InlineLink.tsx'
import CompetitionDialog from '@components/event/competition/CompetitionDialog.tsx'
import EventDayTable from '@components/event/eventDay/EventDayTable.tsx'
import EventDayDialog from '@components/event/eventDay/EventDayDialog.tsx'
import {useEntityAdministration} from '@utils/hooks.ts'
import {CompetitionDto, EventDayDto} from '@api/types.gen.ts'
import {Trans, useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {Stack} from '@mui/material'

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

    return (
        <Stack spacing={2}>
            <CompetitionTable
                {...competitionAdministrationProps.table}
                title={t('event.competition.competitions')}
                hints={[
                    ...(user.checkPrivilege(updateEventGlobal)
                        ? [
                              <>
                                  {t('event.competition.tableHint.templates.part1')}
                                  <InlineLink
                                      to={'/config'}
                                      search={{tab: 'competition-templates'}}>
                                      {t('event.competition.tableHint.templates.part2Link')}
                                  </InlineLink>
                                  {t('event.competition.tableHint.templates.part3')}
                              </>,
                              <>
                                  {t('event.competition.tableHint.competitionComponents.part1')}
                                  <InlineLink to={'/config'} search={{tab: 'competition-elements'}}>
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
            {/* Tage richtet ein, wer UPDATE EVENT hat – im ⚙ des Regattabüros, Abschnitt Planung
                (ADR-0116). Hier sehen sie nur noch Lesende. */}
            {!props.isChallengeEvent &&
                user.checkPrivilege(readEventGlobal) &&
                !user.checkPrivilege(updateEventGlobal) && (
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
