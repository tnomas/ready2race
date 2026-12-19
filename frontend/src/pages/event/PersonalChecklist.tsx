import {useDisclosureState} from '@components/ui/useDisclosureState'
import {useState} from 'react'
import {Alert, Box, Checkbox, FormControlLabel, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import AreaButton from '@components/event/apps/AreaButton'
import {DisclosurePanel} from '@components/ui/DisclosurePanel'
import {browserStore} from '@utils/navigation/lastEvent'
import {areaNameKey, type EventAreaId, type VisibleEventApp} from './eventApps'
import {personalChecks} from './personalChecks'

export function PersonalChecklist({
    apps,
    userId,
    eventId,
}: {
    apps: VisibleEventApp[]
    userId: string
    eventId: string
}) {
    const {t} = useTranslation()
    const [open, setOpen] = useDisclosureState()
    const areas = apps.flatMap(app => app.visibleAreas)
    const checks = personalChecks(browserStore(), userId, eventId)
    const [changes, setChanges] = useState<Partial<Record<EventAreaId, boolean>>>({})
    const [failed, setFailed] = useState(false)
    const done = (id: EventAreaId) => changes[id] ?? checks.read(id)
    if (!areas.length) return null
    return (
        <DisclosurePanel
            title={t('personalChecks.title', {
                done: areas.filter(a => done(a.id)).length,
                total: areas.length,
            })}
            open={open}
            onChange={setOpen}>
            <Stack spacing={1} sx={{px: 2, pb: 2}}>
                <Typography variant="body2" color="text.secondary">
                    {t('personalChecks.hint')}
                </Typography>
                {failed && <Alert severity="warning">{t('personalChecks.failed')}</Alert>}
                {areas.map(({id, target, labelKey}) => (
                    <Box
                        key={id}
                        sx={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 1,
                            borderTop: 1,
                            borderColor: 'divider',
                            py: 0.5,
                        }}>
                        <FormControlLabel
                            sx={{flex: '1 1 270px', minWidth: 0, m: 0, overflowWrap: 'anywhere'}}
                            control={
                                <Checkbox
                                    sx={{p: 1.5}}
                                    checked={done(id)}
                                    onChange={(_, checked) => {
                                        setChanges(prev => ({...prev, [id]: checked}))
                                        if (!checks.write(id, checked)) setFailed(true)
                                    }}
                                />
                            }
                            label={t(`personalChecks.${id}` as const)}
                        />
                        <AreaButton
                            eventId={eventId}
                            target={target}
                            variant="outlined"
                            sx={{minHeight: 44, width: {xs: '100%', sm: 'auto'}}}>
                            {t(areaNameKey({target, labelKey}))}
                        </AreaButton>
                    </Box>
                ))}
            </Stack>
        </DisclosurePanel>
    )
}
