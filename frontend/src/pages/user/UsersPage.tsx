import {useEntityAdministration} from '@utils/hooks.ts'
import {AppUserDto, AppUserInvitationDto, AppUserRegistrationDto} from '@api/types.gen.ts'
import {Stack} from '@mui/material'
import UserTable from '@components/user/UserTable.tsx'
import {useTranslation} from 'react-i18next'
import UserInvitationTable from '@components/user/UserInvitationTable.tsx'
import UserRegistrationTable from '@components/user/UserRegistrationTable.tsx'
import UserInvitationDialog from '@components/user/UserInvitationDialog.tsx'
import {PageHeader, SectionHeader} from '@components/ui'
import TeamPanel from '@components/team/TeamPanel.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {outsideOrganizer} from '@contexts/user/scopeUser.ts'
import {readStoredOrganizer} from '@utils/organizerHeader.ts'
import {readStaffGlobal} from '@authorization/privileges.ts'

const UsersPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    // Team des Ausrichters (ADR-0124): der Ausrichter der Verwaltung (Kopfzeilen-Auswahl bzw. einzige
    // Bindung). Konten ohne Ausrichter-Bezug (Betreiber) wählen ihn erst mit C3.
    const organizerId = user.loggedIn
        ? outsideOrganizer(user.grants, readStoredOrganizer())
        : undefined
    const showOrganizerTeam = organizerId !== undefined && user.checkPrivilege(readStaffGlobal)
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
            <PageHeader title={t('user.users')} />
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
            {showOrganizerTeam && (
                <section>
                    <SectionHeader
                        title={t('team.organizer.title')}
                        description={t('team.organizer.effect')}
                    />
                    <TeamPanel target={{kind: 'organizer', organizerId}} />
                </section>
            )}
        </Stack>
    )
}

export default UsersPage
