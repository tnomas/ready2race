import {useState} from 'react'
import {
    Button,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    List,
    ListItem,
    ListItemText,
    MenuItem,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {demotePlatformAssignment, getPlatformAssignments} from '@api/sdk.gen.ts'
import type {PlatformAssignmentDto} from '@api/types.gen.ts'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {runRequest} from '@utils/request.ts'
import {ErrorState, LoadingState, SectionHeader} from '@components/ui'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateAdministrationConfigGlobal} from '@authorization/privileges.ts'
import {demotable, demoteEffectKey, demoteErrorKey} from './platformAssignmentLogic.ts'

/**
 * Konten mit Zuweisung ohne Kontext (ADR-0127): Wer hier steht, arbeitet bei jedem Ausrichter. Herabstufen
 * bindet die Zuweisung an einen Ausrichter; der letzte Betreiber bleibt (409 vom Server).
 */
const PlatformAssignmentsSection = () => {
    const {t} = useTranslation()
    const user = useUser()
    const canWrite = user.checkPrivilege(updateAdministrationConfigGlobal)
    const [demoting, setDemoting] = useState<PlatformAssignmentDto | null>(null)
    const {data, error, pending, reload} = useFetch(signal => getPlatformAssignments({signal}))

    return (
        <section>
            <SectionHeader
                title={t('platform.assignments.title')}
                description={t('platform.assignments.effect')}
            />
            {error ? (
                <ErrorState message={t('platform.assignments.error.load')} onRetry={reload} />
            ) : pending && !data ? (
                <LoadingState />
            ) : (
                <List dense disablePadding>
                    {(data ?? []).map(row => (
                        <ListItem
                            key={row.id}
                            divider
                            secondaryAction={
                                user.loggedIn && demotable(row, user.id, canWrite) ? (
                                    <Button
                                        size={'small'}
                                        onClick={() => setDemoting(row)}
                                        sx={{cursor: 'pointer'}}>
                                        {t('platform.assignments.demote.action')}
                                    </Button>
                                ) : undefined
                            }>
                            <ListItemText
                                primary={
                                    <Stack direction={'row'} spacing={1} alignItems={'center'}>
                                        <span>{`${row.firstname} ${row.lastname}`}</span>
                                        {row.operatorRole && (
                                            <Chip
                                                size={'small'}
                                                label={t('platform.assignments.operator')}
                                            />
                                        )}
                                    </Stack>
                                }
                                secondary={`${row.roleName} · ${row.email}`}
                                sx={{pr: 14}}
                            />
                        </ListItem>
                    ))}
                </List>
            )}
            {demoting && (
                <DemoteDialog
                    row={demoting}
                    onClose={() => setDemoting(null)}
                    onDone={() => {
                        setDemoting(null)
                        reload()
                    }}
                />
            )}
        </section>
    )
}

const DemoteDialog = ({
    row,
    onClose,
    onDone,
}: {
    row: PlatformAssignmentDto
    onClose: () => void
    onDone: () => void
}) => {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const user = useUser()
    const organizers = user.loggedIn ? user.organizers : []
    const [organizerId, setOrganizerId] = useState(
        (user.loggedIn && user.organizerId) || organizers[0]?.id || '',
    )
    const [submitting, setSubmitting] = useState(false)

    const submit = async () => {
        const {error} = await runRequest(setSubmitting, () =>
            demotePlatformAssignment({path: {assignmentId: row.id}, body: {organizerId}}),
        )
        if (error) {
            feedback.error(t(demoteErrorKey('errorCode' in error ? error.errorCode : undefined)))
        } else {
            feedback.success(t('platform.assignments.demote.done'))
            onDone()
        }
    }

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth={'sm'}>
            <DialogTitle>
                {t('platform.assignments.demote.title', {name: `${row.firstname} ${row.lastname}`})}
            </DialogTitle>
            <DialogContent>
                <Stack spacing={2} sx={{pt: 1}}>
                    <TextField
                        select
                        label={t('platform.assignments.demote.organizer')}
                        value={organizerId}
                        onChange={e => setOrganizerId(e.target.value)}>
                        {organizers.map(o => (
                            <MenuItem key={o.id} value={o.id}>
                                {o.name ?? o.id}
                            </MenuItem>
                        ))}
                    </TextField>
                    <Typography variant={'body2'}>
                        {t(demoteEffectKey(row), {role: row.roleName})}
                    </Typography>
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} sx={{cursor: 'pointer'}}>
                    {t('common.cancel')}
                </Button>
                <Button
                    variant={'contained'}
                    disabled={organizerId === '' || submitting}
                    onClick={submit}
                    sx={{cursor: 'pointer'}}>
                    {t('platform.assignments.demote.submit')}
                </Button>
            </DialogActions>
        </Dialog>
    )
}

export default PlatformAssignmentsSection
