import {Stack} from '@mui/material'
import React, {useMemo} from 'react'
import {useFetch} from '@utils/hooks.ts'
import {getUsersForEvent} from '@api/sdk.gen.ts'
import {useTranslation} from 'react-i18next'
import PersonIcon from '@mui/icons-material/Person'
import AssignmentSearchField from '@components/qrApp/assign/AssignmentSearchField.tsx'
import AppEntryCard from '@components/qrApp/AppEntryCard.tsx'
import AppSectionHeading from '@components/qrApp/AppSectionHeading.tsx'
import {EmptyState} from '@components/ui'

interface UserAssignmentProps {
    eventId: string
    onSelectUser: (user: {id: string; firstname: string; lastname: string}) => void
}

const UserAssignment: React.FC<UserAssignmentProps> = ({eventId, onSelectUser}) => {
    const {t} = useTranslation()
    const [searchQuery, setSearchQuery] = React.useState('')

    const users = useFetch(signal => getUsersForEvent({signal, path: {eventId}})).data

    const filteredUsers = useMemo(() => {
        return users?.data
            .filter(
                user =>
                    searchQuery === '' ||
                    `${user.firstname} ${user.lastname}`
                        .toLowerCase()
                        .includes(searchQuery.toLowerCase()),
            )
            .sort((a, b) => {
                const nameA = `${a.firstname} ${a.lastname}`.toLowerCase()
                const nameB = `${b.firstname} ${b.lastname}`.toLowerCase()
                return nameA.localeCompare(nameB)
            })
    }, [searchQuery, users])

    return (
        <Stack sx={{width: 1}} spacing={1}>
            <AppSectionHeading>{t('qrAssign.users')}</AppSectionHeading>

            <AssignmentSearchField setSearchQuery={setSearchQuery} />

            <Stack spacing={1}>
                {filteredUsers && filteredUsers.length > 0 ? (
                    filteredUsers.map(user => (
                        // Wer schon ein Band trägt, bleibt sichtbar, ist aber nicht wählbar.
                        <AppEntryCard
                            key={user.id}
                            icon={<PersonIcon />}
                            title={`${user.firstname} ${user.lastname}`}
                            disabled={user.qrCodeId !== undefined}
                            badge={user.qrCodeId !== undefined ? t('qrAssign.hasBand') : undefined}
                            onClick={() => !user.qrCodeId && onSelectUser(user)}
                        />
                    ))
                ) : (
                    <EmptyState icon={<PersonIcon />} title={t('qrAssign.noData')} dense />
                )}
            </Stack>
        </Stack>
    )
}

export default UserAssignment
