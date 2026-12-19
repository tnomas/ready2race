import {Stack} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {RoleDto} from '@api/types.gen.ts'
import {useEntityAdministration} from '@utils/hooks.ts'
import {PageHeader, SectionHeader} from '@components/ui'
import TeamPanel from '@components/team/TeamPanel.tsx'
import RoleTable from '@components/role/RoleTable.tsx'
import RoleDialog from '@components/role/RoleDialog.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {readRoleGlobal, readStaffGlobal} from '@authorization/privileges.ts'
import {useOrganizerName} from './useOrganizerName.ts'

/**
 * „Mitglieder & Rollen“ im Bereich „Ausrichter“ (Design 7.3, ADR-0127): das Team des Ausrichters mit
 * Einladungen (ADR-0124) und die Rollen (Jobs und eigene Rollen des Ausrichters). Ersetzt den Abschnitt
 * „Team des Ausrichters“ der Kontenseite und die Seite „Rollen“.
 */
const OrganizerMembersPage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const organizerName = useOrganizerName()
    const organizerId = user.loggedIn ? user.organizerId : undefined
    const roleAdministrationProps = useEntityAdministration<RoleDto>(t('role.role'))

    return (
        <Stack spacing={{xs: 2, sm: 3}}>
            <PageHeader title={t('organizer.area.members')} subtitle={organizerName} />
            {organizerId !== undefined && user.checkPrivilege(readStaffGlobal) && (
                <section>
                    <SectionHeader
                        title={t('team.organizer.title')}
                        description={t('team.organizer.effect')}
                    />
                    <TeamPanel target={{kind: 'organizer', organizerId}} />
                </section>
            )}
            {user.checkPrivilege(readRoleGlobal) && (
                <section>
                    <SectionHeader
                        title={t('role.userRoles')}
                        description={t('organizer.area.rolesEffect')}
                    />
                    <RoleTable {...roleAdministrationProps.table} />
                    <RoleDialog {...roleAdministrationProps.dialog} />
                </section>
            )}
        </Stack>
    )
}

export default OrganizerMembersPage
