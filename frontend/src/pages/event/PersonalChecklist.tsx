import {useDisclosureState} from '@components/ui/useDisclosureState'
import {useEffect, useMemo, useState, useRef} from 'react'
import {
    Alert,
    Box,
    Button,
    TextField,
    MenuItem,
    Checkbox,
    FormControlLabel,
    Stack,
    Typography,
} from '@mui/material'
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
    const areas = useMemo(() => apps.flatMap(app => app.visibleAreas), [apps])
    const checks = useMemo(() => personalChecks(browserStore(), userId, eventId), [userId, eventId])
    const [changes, setChanges] = useState<Partial<Record<EventAreaId, boolean>>>({})
    const filterButton = useRef<HTMLButtonElement>(null)
    const inputs = useRef(new Map<EventAreaId, HTMLInputElement>())
    const [onlyOpen, setOnlyOpen] = useState(false)
    const [lastDone, setLastDone] = useState<EventAreaId | null>(null)
    const restoreFocus = useRef<EventAreaId | null>(null)
    useEffect(() => {
        if (restoreFocus.current) {
            inputs.current.get(restoreFocus.current)?.focus()
            restoreFocus.current = null
        }
    }, [changes])
    const [failed, setFailed] = useState(false)
    useEffect(() => {
        const refresh = (event: StorageEvent) => {
            if (event.storageArea !== browserStore()) return
            if (event.key === null) {
                setLastDone(null)
                setChanges({})
                return
            }
            const area = areas.find(a => checks.key(a.id) === event.key)
            if (!area) return
            setLastDone(id => (id === area.id ? null : id))
            setChanges(previous => {
                const next = {...previous}
                delete next[area.id]
                return next
            })
        }
        window.addEventListener('storage', refresh)
        return () => window.removeEventListener('storage', refresh)
    }, [areas, checks])
    // Pro Darstellung nur einmal je sichtbarer Aufgabe aus dem Browser lesen.
    const completed = new Set(areas.filter(a => changes[a.id] ?? checks.read(a.id)).map(a => a.id))
    const done = (id: EventAreaId) => completed.has(id)
    const scopes = apps.filter(app => app.visibleAreas.length)
    const scopeLabel = (label: string, entries: typeof areas) =>
        t('personalChecks.scopeLabel', {label, remaining: entries.filter(a => !done(a.id)).length})
    const [selectedApp, selectApp] = useState('')
    const active = scopes.find(app => app.id === selectedApp)
    const visible = active?.visibleAreas ?? areas
    const remaining = visible.filter(a => !done(a.id))
    const filter = onlyOpen && areas.length > 1
    const update = (id: EventAreaId, checked: boolean) => {
        setChanges(prev => ({...prev, [id]: checked}))
        setLastDone(filter && checked ? id : null)
        if (!checks.write(id, checked)) setFailed(true)
    }
    if (!areas.length) return null
    return (
        <DisclosurePanel
            title={t('personalChecks.title', {
                done: completed.size,
                total: areas.length,
            })}
            open={open}
            onChange={setOpen}>
            <Stack spacing={1} sx={{px: {xs: 1.5, sm: 2}, pb: 2, minWidth: 0}}>
                <Typography variant="body2" color="text.secondary">
                    {t('personalChecks.hint')}
                </Typography>
                {failed && <Alert severity="warning">{t('personalChecks.failed')}</Alert>}
                <Stack direction="row" flexWrap="wrap" useFlexGap gap={1} alignItems="center">
                    {scopes.length > 1 && (
                        <TextField
                            select
                            size="small"
                            label={t('personalChecks.scope')}
                            value={active?.id ?? 'all'}
                            onChange={e => {
                                selectApp(e.target.value)
                                setLastDone(null)
                            }}
                            sx={{
                                minWidth: 0,
                                flex: '1 1 16rem',
                                '& .MuiSelect-select': {
                                    py: 1.25,
                                    whiteSpace: 'normal',
                                    overflowWrap: 'anywhere',
                                },
                            }}>
                            <MenuItem value="all">
                                {scopeLabel(t('personalChecks.allApps'), areas)}
                            </MenuItem>
                            {scopes.map(app => (
                                <MenuItem
                                    key={app.id}
                                    value={app.id}
                                    sx={{whiteSpace: 'normal', overflowWrap: 'anywhere'}}>
                                    {scopeLabel(t(app.nameKey), app.visibleAreas)}
                                </MenuItem>
                            ))}
                        </TextField>
                    )}
                    {areas.length > 1 && (
                        <Button
                            type="button"
                            ref={filterButton}
                            aria-pressed={filter}
                            variant={filter ? 'contained' : 'outlined'}
                            sx={{
                                minHeight: 44,
                                flex: {xs: '1 1 auto', sm: '0 1 auto'},
                                overflowWrap: 'anywhere',
                            }}
                            onClick={() => {
                                setLastDone(null)
                                setOnlyOpen(!filter)
                            }}>
                            {t('personalChecks.onlyOpen')} ({remaining.length})
                        </Button>
                    )}
                </Stack>
                {filter && lastDone && visible.some(a => a.id === lastDone) && done(lastDone) && (
                    <Button
                        type="button"
                        sx={{
                            minHeight: 44,
                            alignSelf: 'flex-start',
                            textAlign: 'left',
                            overflowWrap: 'anywhere',
                        }}
                        onClick={() => {
                            restoreFocus.current = lastDone
                            update(lastDone, false)
                        }}>
                        {t('personalChecks.undo', {task: t(`personalChecks.${lastDone}` as const)})}
                    </Button>
                )}
                {filter && !remaining.length && (
                    <Typography role="status">
                        {active
                            ? t('personalChecks.appDone', {app: t(active.nameKey)})
                            : t('personalChecks.allDone')}
                    </Typography>
                )}
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 30rem),1fr))',
                        columnGap: 3,
                        '&:empty': {display: 'none'},
                    }}>
                    {(filter ? remaining : visible).map(({id, target, labelKey}, index) => (
                        <Box
                            key={id}
                            sx={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                minWidth: 0,
                                columnGap: 1,
                                rowGap: 0.5,
                                borderTop: 1,
                                borderColor: 'divider',
                                py: 0.5,
                            }}>
                            <FormControlLabel
                                sx={{
                                    flex: '1 1 270px',
                                    minWidth: 0,
                                    m: 0,
                                    overflowWrap: 'anywhere',
                                }}
                                control={
                                    <Checkbox
                                        sx={{p: 1.5}}
                                        inputRef={(node: HTMLInputElement | null) => {
                                            if (node) inputs.current.set(id, node)
                                            else inputs.current.delete(id)
                                        }}
                                        checked={done(id)}
                                        onChange={(event, checked) => {
                                            if (
                                                filter &&
                                                checked &&
                                                document.activeElement === event.target
                                            ) {
                                                const next =
                                                    remaining[index + 1] ?? remaining[index - 1]
                                                const focus = next
                                                    ? inputs.current.get(next.id)
                                                    : filterButton.current
                                                focus?.focus()
                                            }
                                            update(id, checked)
                                        }}
                                    />
                                }
                                label={t(`personalChecks.${id}` as const)}
                            />
                            <AreaButton
                                eventId={eventId}
                                target={target}
                                variant="outlined"
                                sx={{
                                    minHeight: 44,
                                    maxWidth: '100%',
                                    overflowWrap: 'anywhere',
                                    flex: {xs: '1 1 100%', sm: '0 1 auto'},
                                }}>
                                {t(areaNameKey({target, labelKey}))}
                            </AreaButton>
                        </Box>
                    ))}
                </Box>
            </Stack>
        </DisclosurePanel>
    )
}
