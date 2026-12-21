import {useEntityAdministration} from '@utils/hooks.ts'
import {AppUserDto, AppUserInvitationDto, AppUserRegistrationDto} from '@api/types.gen.ts'
import {Stack} from '@mui/material'
import UserTable from '@components/user/UserTable.tsx'
import {useTranslation} from 'react-i18next'
import UserInvitationTable from '@components/user/UserInvitationTable.tsx'
import UserRegistrationTable from '@components/user/UserRegistrationTable.tsx'
import UserInvitationDialog from '@components/user/UserInvitationDialog.tsx'
import {PageHeader} from '@components/ui'
import PlatformAssignmentsSection from '@components/platform/PlatformAssignmentsSection.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {readAdministrationConfigGlobal} from '@authorization/privileges.ts'

const UsersPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    // Plattformweite Zuweisungen (ADR-0127) sieht nur der Betreiber; das Team des Ausrichters steht unter
    // „Mitglieder & Rollen“.
    const showPlatformAssignments = user.checkPrivilege(readAdministrationConfigGlobal)
    const userAdministrationProps = useEntityAdministration<AppUserDto>(t('user.user'), {
        entityCreate: false,
        entityUpdate: false,
    })
    const invitationAdministrationProps = useEntityAdministration<AppUserInvitationDto>(
        t('user.invitation.invitation'),
        {
            entityUpdate: false,
        },
    )
    const registrationAdministrationProps = useEntityAdministration<AppUserRegistrationDto>(
        t('user.user'),
        {
            entityCreate: false,
            entityUpdate: false,
        },
    )

    return (
        <Stack spacing={2}>
            <PageHeader
                title={t('user.users')}
                scope={'platform'}
                scopeDetail={t(
                    showPlatformAssignments ? 'scope.detail.accounts' : 'scope.detail.accountsLead',
                )}
            />
            {/* Ohne Tabellentitel: der Seitenkopf trägt ihn bereits. */}
            <UserTable {...userAdministrationProps.table} />
            <UserInvitationTable
                {...invitationAdministrationProps.table}
                title={t('user.invitation.pendingInvitations')}
            />
            <UserInvitationDialog {...invitationAdministrationProps.dialog} />
            <UserRegistrationTable
                {...registrationAdministrationProps.table}
                title={t('user.registration.pendingRegistrations')}
            />
            {showPlatformAssignments && <PlatformAssignmentsSection />}
        </Stack>
    )
}

export default UsersPage
