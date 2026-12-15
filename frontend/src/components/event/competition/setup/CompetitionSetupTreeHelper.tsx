import {FormEvent, PropsWithChildren, RefObject, useEffect, useState} from 'react'
import {Alert, Box, Button, DialogActions, DialogContent, DialogTitle, Stack} from '@mui/material'
import {CheckboxElement, FormContainer, useForm} from 'react-hook-form-mui'
import {SubmitButton} from '@components/form/SubmitButton.tsx'
import FormInputNumber from '@components/form/input/FormInputNumber.tsx'
import {knockoutSize} from './roundPreview'
import {useTranslation} from 'react-i18next'
import {createPortal} from 'react-dom'
import {knockoutRounds} from './racePlan'
import {FormSetupRound} from '@components/event/competition/setup/common.ts'
import BaseDialog from '@components/BaseDialog.tsx'

type Form = {
    teams: number
    matchForPlaceThree: boolean
    replaceAll: boolean
    // todo: loser tree
}

type Props = {
    resetSetupForm: (formDataRounds: Array<FormSetupRound>) => void
    currentFormData: FormSetupRound[]
    portalContainer: RefObject<HTMLDivElement>
}
const CompetitionSetupTreeHelper = ({resetSetupForm, currentFormData, portalContainer}: Props) => {
    const {t} = useTranslation()

    const [tournamentTreeDialogOpen, setTournamentTreeDialogOpen] = useState(false)

    const openTournamentTreeDialog = () => {
        setTournamentTreeDialogOpen(true)
    }

    const closeTournamentTreeDialog = () => {
        setTournamentTreeDialogOpen(false)
    }

    const formContext = useForm<Form>({
        values: {teams: 8, matchForPlaceThree: true, replaceAll: true},
    })

    const onSubmitWithoutPropagation = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault()
        event.stopPropagation()
        formContext.handleSubmit((data: Form) => updateSetupForm(data))(event)
    }

    const updateSetupForm = ({teams, matchForPlaceThree, replaceAll}: Form) => {
        const tree = knockoutRounds(Number(teams), matchForPlaceThree, t)
        if (!tree.length) return
        if (replaceAll) {
            resetSetupForm(tree)
        } else {
            const newData: FormSetupRound[] = [...currentFormData, ...tree]

            resetSetupForm(newData)
        }

        closeTournamentTreeDialog()
    }

    const preview = knockoutSize(Number(formContext.watch('teams')))
    const watchReplaceAll = formContext.watch('replaceAll')

    return (
        <>
            <Button variant="outlined" onClick={openTournamentTreeDialog}>
                {t('event.competition.setup.tournamentTree.generateTree')}
            </Button>
            <FormPortal container={portalContainer}>
                <BaseDialog
                    open={tournamentTreeDialogOpen}
                    onClose={closeTournamentTreeDialog}
                    maxWidth={'xs'}>
                    <DialogTitle>
                        {t('event.competition.setup.tournamentTree.generateTree')}
                    </DialogTitle>
                    <FormContainer
                        formContext={formContext}
                        handleSubmit={event => onSubmitWithoutPropagation(event)}>
                        <DialogContent dividers>
                            <Stack spacing={2}>
                                <FormInputNumber
                                    name="teams"
                                    label={t(
                                        'event.competition.setup.tournamentTree.participatingTeams',
                                    )}
                                    required
                                    integer
                                    min={3}
                                    max={128}
                                />
                                {preview && (
                                    <Alert severity="info">
                                        {t('event.competition.setup.plan.preview', preview)}{' '}
                                        {preview.byes > 0 &&
                                            t('event.competition.setup.plan.byes', {
                                                count: preview.byes,
                                            })}
                                    </Alert>
                                )}
                                <CheckboxElement
                                    name="matchForPlaceThree"
                                    label={t(
                                        'event.competition.setup.tournamentTree.includeMatchForThirdPlace',
                                    )}
                                />
                                {!!currentFormData?.length && (
                                    <Box>
                                        <CheckboxElement
                                            name="replaceAll"
                                            label={t(
                                                'event.competition.setup.tournamentTree.overwriteSetup',
                                            )}
                                        />
                                        <Alert severity={watchReplaceAll ? 'warning' : 'info'}>
                                            {watchReplaceAll
                                                ? t('event.competition.setup.plan.replace')
                                                : t(
                                                      'event.competition.setup.tournamentTree.info.noOverwrite',
                                                  )}
                                        </Alert>
                                    </Box>
                                )}
                            </Stack>
                        </DialogContent>
                        <DialogActions>
                            <Button onClick={closeTournamentTreeDialog}>
                                {t('common.cancel')}
                            </Button>
                            <SubmitButton submitting={false}>
                                {t('event.competition.setup.tournamentTree.generate')}
                            </SubmitButton>
                        </DialogActions>
                    </FormContainer>
                </BaseDialog>
            </FormPortal>
        </>
    )
}

function FormPortal({
    children,
    container,
}: PropsWithChildren<{container: RefObject<HTMLDivElement>}>) {
    const [ready, setReady] = useState(false)
    useEffect(() => setReady(true), [])
    return ready && container.current ? createPortal(children, container.current) : null
}
export default CompetitionSetupTreeHelper
