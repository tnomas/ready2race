import {ErrorState, LoadingState} from '@components/ui'
import {competitionRoute, eventRoute} from '@routes'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {useState} from 'react'
import {useForm} from 'react-hook-form-mui'
import {getCompetitionSetup, updateCompetitionSetup} from '@api/sdk.gen.ts'
import {
    CompetitionSetupForm,
    mapCompetitionSetupDtoToForm,
    mapFormToCompetitionSetupDto,
} from '@components/event/competition/setup/common.ts'
import CompetitionSetup from '@components/event/competition/setup/CompetitionSetup.tsx'
import {useTranslation} from 'react-i18next'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'

const CompetitionSetupForEvent = () => {
    const {eventId} = eventRoute.useParams()
    const {competitionId} = competitionRoute.useParams()
    // Ein altes Formular darf beim Zielwechsel auch vor dem ersten Abruf nicht sichtbar sein.
    return (
        <SetupEditor
            key={eventId + ':' + competitionId}
            eventId={eventId}
            competitionId={competitionId}
        />
    )
}

const SetupEditor = ({eventId, competitionId}: {eventId: string; competitionId: string}) => {
    const {t} = useTranslation()
    const feedback = useFeedback()

    const [submitting, setSubmitting] = useState(false)

    const formContext = useForm<CompetitionSetupForm>()

    const {pending, error, data, reload} = useFetch(
        signal =>
            getCompetitionSetup({signal, path: {eventId: eventId, competitionId: competitionId}}),
        {
            timeoutMs: 30_000,
            clearOnLoad: true,
            retryOnReconnect: true,
            onResponse: ({data}) => {
                if (data) {
                    formContext.reset(mapCompetitionSetupDtoToForm(data))
                }
            },
            deps: [eventId, competitionId],
        },
    )

    if (pending) return <LoadingState />
    if (error || !data) return <ErrorState onRetry={reload} message={t('appReview.planError')} />
    const handleSubmit = async (formData: CompetitionSetupForm) => {
        const {error} = await runRequest(setSubmitting, () =>
            updateCompetitionSetup({
                path: {eventId: eventId, competitionId: competitionId},
                body: mapFormToCompetitionSetupDto(formData),
            }),
        )

        if (isRequestNetworkError(error)) {
            feedback.error(t('common.error.network'))
        } else if (error) {
            feedback.error(t('event.competition.setup.save.error'))
        } else {
            feedback.success(t('event.competition.setup.save.success'))
            reload()
        }
    }

    return (
        <CompetitionSetup
            eventId={eventId}
            formContext={formContext}
            handleFormSubmission={true}
            handleSubmit={handleSubmit}
            submitting={submitting}
        />
    )
}

export default CompetitionSetupForEvent
