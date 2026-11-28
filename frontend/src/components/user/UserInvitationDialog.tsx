import {BaseEntityDialogProps} from '@utils/types.ts'
import {useForm} from 'react-hook-form-mui'
import {useCallback} from 'react'
import EntityDialog from '@components/EntityDialog.tsx'
import {Stack, Typography} from '@mui/material'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import {AppUserInvitationDto, InviteRequest, InviteUserError} from '@api/types.gen.ts'
import {getRoles, inviteUser} from '@api/sdk.gen.ts'
import {i18nLanguage, languageMapping} from '@utils/helpers.ts'
import FormInputEmail from '@components/form/input/FormInputEmail.tsx'
import {useTranslation} from 'react-i18next'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import RolesSelect from './RolesSelect'
import {useUser} from '@contexts/user/UserContext.ts'

type InvitationForm = {
    email: string
    firstname: string
    lastname: string
    roles: string[]
}

const defaultValues: InvitationForm = {
    email: '',
    firstname: '',
    lastname: '',
    roles: [],
}

// TODO: validate/sanitize basepath (also in routes.tsx)
const basepath = document.getElementById('ready2race-root')!.dataset.basepath

const mapFormToRequest = (formData: InvitationForm): InviteRequest => ({
    email: formData.email,
    firstname: formData.firstname,
    lastname: formData.lastname,
    roles: formData.roles,
    language: languageMapping[i18nLanguage()],
    callbackUrl: location.origin + (basepath ? `/${basepath}` : '') + '/invitation/',
})

const addAction = (formData: InvitationForm) =>
    inviteUser({
        body: mapFormToRequest(formData),
    })

const UserInvitationDialog = (props: BaseEntityDialogProps<AppUserInvitationDto>) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const formContext = useForm<InvitationForm>()

    const user = useUser()
    // Bei mehreren erreichbaren Ausrichtern ohne Auswahl wüsste der Server nicht, wo eine Rolle ohne
    // Plattform-Recht landen soll (400 ORGANIZER_REQUIRED, ADR-0127) - die Rollenliste käme leer.
    const organizerMissing = user.loggedIn && user.organizers.length > 1 && !user.organizerId
    const {data} = useFetch(signal => getRoles({signal}), {
        preCondition: () => !organizerMissing, // The backend checks for the privilege READRoleGlobal
        deps: [organizerMissing],
    })

    const onOpen = useCallback(() => {
        formContext.reset(defaultValues)
    }, [props.entity])

    const onAddError = (error: InviteUserError): boolean => {
        if (error.status.value === 409) {
            if (error.errorCode === 'EMAIL_IN_USE') {
                formContext.setError('email', {
                    type: 'validate',
                    message:
                        t('user.email.inUse.statement') +
                        ' ' +
                        t('user.email.inUse.callToAction.invitation'),
                })
            } else if (error.errorCode === 'CANNOT_ASSIGN_ROLES') {
                feedback.error(t('role.error.cannotAssign'))
            } else {
                return false
            }
            return true
        } else if (error.status.value === 403 && 'errorCode' in error && error.errorCode === 'PRIVILEGES_BEYOND_OWN') {
            feedback.error(t('role.error.privilegesBeyondOwn'))
            return true
        } else {
            return false
        }
    }

    return (
        <EntityDialog
            {...props}
            formContext={formContext}
            onOpen={onOpen}
            addAction={addAction}
            onAddError={onAddError}>
            <Stack spacing={4}>
                <FormInputText name={'firstname'} label={t('user.firstname')} required />
                <FormInputText name={'lastname'} label={t('user.lastname')} required />
                <FormInputEmail name={'email'} label={t('user.email.email')} required />
                {organizerMissing ? (
                    <Typography variant={'body2'} color={'text.secondary'}>
                        {t('organizer.choice.rolesNeedOrganizer')}
                    </Typography>
                ) : (
                    <RolesSelect availableRoles={data?.data} />
                )}
            </Stack>
        </EntityDialog>
    )
}

export default UserInvitationDialog
