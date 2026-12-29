import {DisclosurePanel} from '@components/ui'
import {useState} from 'react'
import {Alert, Box, Button, MenuItem, Stack, TextField, Typography} from '@mui/material'
import {ArrowForward} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {formatPlaceOrdinal} from '@utils/placeOrdinal'
import type {FormSetupGroup, FormSetupMatch, FormSetupRound} from './common'
import {destinationFilter, progression, filterProgression, progressionEntries} from './progression'

export function ProgressionPreview({
    rounds,
    go,
}: {
    rounds: FormSetupRound[]
    go: (index: number) => void
}) {
    const {t, i18n} = useTranslation()
    const {t: plan} = useTranslation(undefined, {keyPrefix: 'event.competition.setup.plan'})
    const [expanded, setExpanded] = useState(false)
    const [filter, setFilter] = useState(-1)
    const [selected, select] = useState(0)
    if (rounds.length < 2) return null
    const index = Math.min(selected, rounds.length - 2)
    const from = rounds[index],
        to = rounds[index + 1]
    const roundLabel = (i: number) => rounds[i].name?.trim() || plan('roundNumber', {number: i + 1})
    const sources = progressionEntries(from)
    const targets = progressionEntries(to)
    const grouped = from.isGroupRound || to.isGroupRound
    const heatLabel = (match: FormSetupMatch | FormSetupGroup, i: number) => {
        if ('executionOrder' in match)
            return match.name?.trim() || plan('heatNumber', {number: match.executionOrder})
        const group = t('progression.groupNumber', {number: i + 1})
        return match.name?.trim() ? group + ' · ' + match.name.trim() : group
    }
    const position = (n: number) =>
        i18n.language.startsWith('en') ? formatPlaceOrdinal(n) : n + '.'
    const view = expanded ? progression(sources, targets) : null
    const filtered = view ? filterProgression(view, filter, sources.length) : null
    return (
        <DisclosurePanel
            title={t(
                rounds.some(r => r.isGroupRound) ? 'progression.groupTitle' : 'progression.title',
            )}
            open={expanded}
            onChange={setExpanded}>
            {expanded && (
                <Stack
                    spacing={1.5}
                    sx={{
                        p: {xs: 1.5, sm: 2},
                        pt: 1,
                        minWidth: 0,
                        '& .MuiSelect-select': {whiteSpace: 'normal', overflowWrap: 'anywhere'},
                    }}>
                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%, 16rem),1fr))',
                            gap: 1.5,
                            alignItems: 'start',
                            '& .MuiInputBase-root': {minHeight: 44},
                        }}>
                        <TextField
                            select
                            size="small"
                            fullWidth
                            label={t('progression.transition')}
                            value={index}
                            onChange={e => {
                                select(Number(e.target.value))
                                setFilter(-1)
                            }}>
                            {rounds.slice(1).map((_, i) => (
                                <MenuItem
                                    key={i}
                                    value={i}
                                    sx={{whiteSpace: 'normal', overflowWrap: 'anywhere'}}>
                                    {i + 1}. {roundLabel(i)} → {roundLabel(i + 1)}
                                </MenuItem>
                            ))}
                        </TextField>
                        {view &&
                            filtered &&
                            sources.length > 0 &&
                            targets.length > 0 &&
                            (sources.length > 1 || targets.length > 1 || view.issues > 0) && (
                                <TextField
                                    select
                                    size="small"
                                    fullWidth
                                    label={t('progression.filter')}
                                    value={filtered.filter}
                                    onChange={e => setFilter(Number(e.target.value))}>
                                    <MenuItem value={-1}>
                                        {t(
                                            from.isGroupRound
                                                ? 'progression.allGroups'
                                                : 'progression.all',
                                        )}
                                    </MenuItem>
                                    {view.issues > 0 && (
                                        <MenuItem value={-2} sx={{whiteSpace: 'normal'}}>
                                            {t('progression.issuesOnly')}
                                        </MenuItem>
                                    )}
                                    {sources.length > 1 &&
                                        sources.map((m, i) => (
                                            <MenuItem
                                                key={i}
                                                value={i}
                                                sx={{
                                                    whiteSpace: 'normal',
                                                    overflowWrap: 'anywhere',
                                                }}>
                                                {t('progression.fromEntry', {
                                                    name: heatLabel(m, i),
                                                })}
                                            </MenuItem>
                                        ))}
                                    {targets.length > 1 &&
                                        targets.map((m, i) => (
                                            <MenuItem
                                                key={destinationFilter(i)}
                                                value={destinationFilter(i)}
                                                sx={{
                                                    whiteSpace: 'normal',
                                                    overflowWrap: 'anywhere',
                                                }}>
                                                {t('progression.toEntry', {name: heatLabel(m, i)})}
                                            </MenuItem>
                                        ))}
                                </TextField>
                            )}
                    </Box>
                    {!view || !filtered || !sources.length || !targets.length ? (
                        <Typography>{plan('noMatches')}</Typography>
                    ) : (
                        <>
                            <Typography variant="body2" color="text.secondary">
                                {grouped
                                    ? t('progression.groupHint')
                                    : view.open
                                      ? plan('unlimited')
                                      : plan('seedHint')}
                                {grouped && view.open ? ' ' + plan('unlimited') : null}
                            </Typography>
                            {!filtered.groups.length && (
                                <Alert severity="info">
                                    {t(
                                        from.isGroupRound
                                            ? 'progression.noGroupPath'
                                            : 'progression.noPath',
                                    )}
                                </Alert>
                            )}
                            {view.issues > 0 && (
                                <Alert severity="warning">
                                    {t('progression.issues', {total: view.issues})}
                                    <Box>
                                        <Button
                                            type="button"
                                            color="inherit"
                                            variant="outlined"
                                            sx={{mt: 1, minHeight: 44, overflowWrap: 'anywhere'}}
                                            onClick={() =>
                                                setFilter(filtered.filter === -2 ? -1 : -2)
                                            }>
                                            {filtered.filter === -2
                                                ? t(
                                                      from.isGroupRound
                                                          ? 'progression.allGroups'
                                                          : 'progression.all',
                                                  )
                                                : t('progression.issuesOnly')}
                                        </Button>
                                    </Box>
                                </Alert>
                            )}
                            <Box
                                sx={{
                                    display: 'grid',
                                    gap: {xs: 1.5, sm: 2},
                                    gridTemplateColumns:
                                        'repeat(auto-fit,minmax(min(100%, 340px),1fr))',
                                    alignItems: 'start',
                                }}>
                                {filtered.groups.map(({paths, index: i}) => (
                                    <Box
                                        key={i}
                                        sx={{
                                            minWidth: 0,
                                            overflowWrap: 'anywhere',
                                            borderLeft: 3,
                                            borderColor: 'primary.main',
                                            pl: {xs: 1, sm: 1.5},
                                        }}>
                                        <Typography fontWeight={700}>
                                            {heatLabel(targets[i], i)}
                                        </Typography>
                                        {!paths.length && (
                                            <Typography variant="body2">
                                                {t('progression.pending')}
                                            </Typography>
                                        )}
                                        {paths.map(({origin, seed, missing, duplicate}, j) => (
                                            <Box
                                                key={j}
                                                sx={{
                                                    display: 'grid',
                                                    gridTemplateColumns: {
                                                        xs: 'minmax(0,1fr) 20px minmax(0,0.85fr)',
                                                        sm: 'minmax(0,1fr) 22px minmax(0,0.64fr)',
                                                    },
                                                    gap: 1,
                                                    alignItems: 'center',
                                                    bgcolor:
                                                        missing || duplicate
                                                            ? 'action.hover'
                                                            : undefined,
                                                    borderBottom: 1,
                                                    borderColor: 'divider',
                                                    py: 1,
                                                    typography: 'body2',
                                                }}>
                                                <Box>
                                                    {origin
                                                        ? t('progression.origin', {
                                                              place: position(origin.place),
                                                              heat: heatLabel(
                                                                  sources[origin.heat],
                                                                  origin.heat,
                                                              ),
                                                          })
                                                        : missing
                                                          ? t(
                                                                from.isGroupRound
                                                                    ? 'progression.missingGroup'
                                                                    : 'progression.missing',
                                                            )
                                                          : t('progression.pending')}
                                                </Box>
                                                <ArrowForward
                                                    fontSize="small"
                                                    color="action"
                                                    aria-hidden
                                                />
                                                <Box
                                                    sx={{
                                                        fontWeight: 600,
                                                        fontVariantNumeric: 'tabular-nums',
                                                    }}>
                                                    {t('progression.seed', {seed})}
                                                    {duplicate && (
                                                        <Typography
                                                            variant="caption"
                                                            component="div"
                                                            color="error">
                                                            {plan('duplicate')}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            </Box>
                                        ))}
                                    </Box>
                                ))}
                            </Box>
                            {filtered.filter === -1 &&
                                view.remaining !== undefined &&
                                !view.issues && (
                                    <Typography variant="body2" color="text.secondary">
                                        {t('progression.remaining', {total: view.remaining})}
                                    </Typography>
                                )}
                        </>
                    )}
                    <Stack direction={{xs: 'column', sm: 'row'}} flexWrap="wrap" useFlexGap gap={1}>
                        {[index, index + 1].map(i => (
                            <Button
                                variant="outlined"
                                key={i}
                                type="button"
                                sx={{overflowWrap: 'anywhere', minHeight: 44}}
                                onClick={() => go(i)}>
                                {t('progression.open', {round: roundLabel(i)})}
                            </Button>
                        ))}
                    </Stack>
                </Stack>
            )}
        </DisclosurePanel>
    )
}
