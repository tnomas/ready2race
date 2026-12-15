import {BaseEntityDialogProps} from '@utils/types.ts'
import CompetitionWizard from './CompetitionWizard'
import EntityDialog from '@components/EntityDialog.tsx'
import {Box, Stack} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {eventRoute} from '@routes'
import {useForm} from 'react-hook-form-mui'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {useCallback} from 'react'
import {
    mapCompetitionFormToCompetitionPropertiesRequest,
    mapCompetitionPropertiesToCompetitionForm,
    CompetitionForm,
    competitionFormDefaultValues,
    competitionLabelName,
} from './common.ts'
import {CompetitionPropertiesFormInputs} from './CompetitionPropertiesFormInputs.tsx'
import {CompetitionDto} from '@api/types.gen.ts'
import {addCompetition, getCompetitionTemplates, updateCompetition} from '@api/sdk.gen.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateCompetitionGlobal} from '@authorization/privileges.ts'
import {catalogQuery} from '@utils/catalogQuery.ts'
import SelectionMenu from '@components/SelectionMenu.tsx'
import {OrganizerCatalogNotice} from '@components/ui'

const CompetitionDialog = ({
    isChallengeEvent,
    ...props
}: BaseEntityDialogProps<CompetitionDto> & {
    isChallengeEvent: boolean
}) => {
    const {t} = useTranslation()
    const user = useUser()
    const feedback = useFeedback()

    const {eventId} = eventRoute.useParams()

    const addAction = (formData: CompetitionForm) => {
        return addCompetition({
            path: {eventId: eventId},
            body: mapCompetitionFormToCompetitionPropertiesRequest(formData, isChallengeEvent),
        })
    }

    const editAction = (formData: CompetitionForm, entity: CompetitionDto) => {
        return updateCompetition({
            path: {eventId: entity.event, competitionId: entity.id},
            body: mapCompetitionFormToCompetitionPropertiesRequest(formData, isChallengeEvent),
        })
    }

    const {data: templatesData, pending: templatesPending} = useFetch(
        signal => getCompetitionTemplates({signal, query: catalogQuery(eventId)}),
        {
            preCondition: () =>
                user.checkPrivilege(updateCompetitionGlobal) && props.entity === undefined,
            onResponse: ({error}) => {
                if (error) {
                    feedback.error(
                        t('common.load.error.multiple.short', {
                            entity: t('event.competition.template.templates'),
                        }),
                    )
                }
            },
        },
    )

    const formContext = useForm<CompetitionForm>()

    const fillFormWithTemplate = async (templateId: string) => {
        const template = templatesData?.data.find(dto => dto?.id === templateId)
        if (template) {
            formContext.reset(
                mapCompetitionPropertiesToCompetitionForm(
                    template.properties,
                    t('decimal.point'),
                    props.entity ? undefined : template.setupTemplate,
                ),
            )
        }
    }

    const onOpen = useCallback(() => {
        formContext.reset(
            props.entity
                ? mapCompetitionPropertiesToCompetitionForm(
                      props.entity.properties,
                      t('decimal.point'),
                  )
                : competitionFormDefaultValues,
        )
    }, [props.entity, formContext, t])

    if (!props.entity && !isChallengeEvent) {
        return props.dialogIsOpen ? (
            <CompetitionWizard {...props} eventId={eventId} templates={templatesData?.data ?? []} />
        ) : null
    }

    return (
        <EntityDialog
            {...props}
            formContext={formContext}
            onOpen={onOpen}
            addAction={addAction}
            editAction={editAction}>
            {
                // render only when all is loaded (templates, categories, namedParticipants)
                // also in CompetitionTemplates
            }
            <Stack spacing={4}>
                {props.entity === undefined && templatesData?.data.length === 0 && (
                    // Leerer Katalog: Hinweis statt eines Knopfs, der ein leeres Menü öffnet.
                    <OrganizerCatalogNotice catalog={'competitionTemplate'} empty />
                )}
                {props.entity === undefined && templatesData?.data.length !== 0 && (
                    <Box>
                        <SelectionMenu
                            buttonContent={t('event.competition.template.select')}
                            onSelectItem={fillFormWithTemplate}
                            keyLabel={'competition-template-selection'}
                            items={templatesData?.data.map(template => ({
                                id: template.id,
                                label: competitionLabelName(
                                    template.properties.identifier,
                                    template.properties.name,
                                ),
                            }))}
                            pending={templatesPending}
                        />
                    </Box>
                )}
                <CompetitionPropertiesFormInputs
                    formContext={formContext}
                    hideCompetitionSetupTemplate={props.entity !== undefined || isChallengeEvent}
                    isChallengeEvent={isChallengeEvent}
                    eventId={eventId}
                />
            </Stack>
        </EntityDialog>
    )
}

export default CompetitionDialog
