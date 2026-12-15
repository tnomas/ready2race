import {useState} from 'react'
import {
    Alert,
    Box,
    Button,
    Checkbox,
    FormControlLabel,
    LinearProgress,
    MenuItem,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {ButtonLink} from '@components/ui'
import {race, roles, Role, stages, teams, training} from './practiceLogic'

export default function Practice() {
    const {t} = useTranslation(undefined, {keyPrefix: 'practice'})
    const [role, setRole] = useState<Role>('manager')
    const [run, reset] = useState(0)
    return (
        <Stack
            spacing={2}
            sx={{
                mx: 'auto',
                width: '100%',
                maxWidth: 680,
                p: {xs: 1.5, sm: 3},
                boxSizing: 'border-box',
                bgcolor: 'background.paper',
                borderRadius: 2,
            }}>
            <Typography variant="h1">{t('title')}</Typography>
            <Alert severity="info">{t('safe')}</Alert>
            <TextField
                select
                label={t('role')}
                value={role}
                onChange={e => setRole(e.target.value as Role)}>
                {roles.map(r => (
                    <MenuItem key={r} value={r}>
                        {t(r)}
                    </MenuItem>
                ))}
            </TextField>
            <Exercise key={role + run} role={role} />
            <Button onClick={() => reset(run + 1)}>{t('reset')}</Button>
        </Stack>
    )
}

function Exercise({role}: {role: Role}) {
    const {t, i18n} = useTranslation()
    const {start, end, topic} = training[role]
    const [step, go] = useState<number>(start)
    const [duel, format] = useState(false)
    const [index, next] = useState(0)
    const [present, check] = useState<number[]>([])
    const [running, clock] = useState(false)
    const [choice, pick] = useState<number>()
    const results = race(duel, index)
    const list = results.slice().sort((a, b) => a.id - b.id)
    const last = !duel || index === 2
    const done = step === end
    const released = step === 5
    const winner = results[0].id
    const time = (v: number) =>
        (v / 100).toLocaleString(i18n.language, {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
        }) + ' s'
    const proceed = () => go(step + 1)
    const progress = duel
        ? (Math.min(step, 2) + index * 3 + Math.max(0, step - 2)) / 11
        : (step - start) / (end - start)
    return (
        <>
            <LinearProgress
                variant="determinate"
                value={100 * progress}
                aria-label={t('practice.title')}
            />
            {step >= 2 && (
                <Typography variant="overline">
                    {t('practice.heat', {n: index + 1, total: duel ? 3 : 1})}
                </Typography>
            )}
            <Typography variant="h2" aria-live="polite">
                {t(`practice.${done ? (last ? 'done' : 'next') : stages[step]}`)}
            </Typography>
            {step < 2 &&
                teams
                    .slice(0, step === 0 ? 3 : 4)
                    .map(name => <Typography key={name}>{name}</Typography>)}
            {!done && step === 0 && (
                <Button variant="contained" onClick={proceed}>
                    {t('practice.add')} · {teams[3]}
                </Button>
            )}
            {!done && step === 1 && (
                <>
                    <TextField
                        select
                        label={t('practice.plan')}
                        value={duel ? 'duel' : 'direct'}
                        onChange={e => format(e.target.value === 'duel')}>
                        <MenuItem value="direct">{t('practice.direct')}</MenuItem>
                        <MenuItem value="duel">{t('practice.duel')}</MenuItem>
                    </TextField>
                    <Button variant="contained" onClick={proceed}>
                        {t('practice.lock')}
                    </Button>
                </>
            )}
            {!done && step === 2 && (
                <>
                    {list.map(({id}) => (
                        <FormControlLabel
                            key={id}
                            label={`#${id + 1} · ${teams[id]}`}
                            control={
                                <Checkbox
                                    checked={present.includes(id)}
                                    onChange={(_, on) =>
                                        check(on ? [...present, id] : present.filter(i => i !== id))
                                    }
                                />
                            }
                        />
                    ))}
                    <Button
                        variant="contained"
                        disabled={present.length !== list.length}
                        onClick={proceed}>
                        {t('practice.call')}
                    </Button>
                </>
            )}
            {step === 3 && (
                <Typography>
                    {list.map(({id}) => '#' + (id + 1) + ' ' + teams[id]).join(' · ')}
                </Typography>
            )}
            {!done && step === 3 && (
                <Button variant="contained" onClick={() => (running ? proceed() : clock(true))}>
                    {t(running ? 'practice.finish' : 'practice.start')}
                </Button>
            )}
            {step === 4 && (
                <>
                    {list.map(({id, time: v}) =>
                        done ? (
                            <Typography key={id}>
                                {teams[id]} · {time(v)}
                            </Typography>
                        ) : (
                            <Button
                                key={id}
                                variant={choice === id ? 'contained' : 'outlined'}
                                onClick={() => pick(id)}>
                                {teams[id]} · {time(v)}
                            </Button>
                        ),
                    )}
                    {choice !== undefined && choice !== winner && (
                        <Alert severity="warning">{t('practice.wrong')}</Alert>
                    )}
                    {!done && (
                        <Button disabled={choice !== winner} variant="contained" onClick={proceed}>
                            {t('practice.release')}
                        </Button>
                    )}
                </>
            )}
            {step >= 4 && (
                <Box sx={{bgcolor: 'canvas', p: 2, borderRadius: 2}}>
                    <Typography variant="overline">{t('practice.public')}</Typography>
                    {released ? (
                        results.map(({id, time: v}, i) => (
                            <Typography key={id}>
                                {i + 1}. {teams[id]} · {time(v)}
                            </Typography>
                        ))
                    ) : (
                        <Typography>{t('practice.pending')}</Typography>
                    )}
                </Box>
            )}
            {released &&
                (last ? (
                    <Box sx={{border: 2, borderColor: 'primary.main', p: 3, textAlign: 'center'}}>
                        <Typography variant="overline">{t('practice.certificate')}</Typography>
                        <Typography variant="h2">
                            {teams[winner]} · {time(results[0].time)}
                        </Typography>
                    </Box>
                ) : (
                    <Button
                        variant="contained"
                        onClick={() => {
                            next(index + 1)
                            go(2)
                            check([])
                            clock(false)
                            pick(undefined)
                        }}>
                        {t('practice.next')}
                    </Button>
                ))}
            <ButtonLink to="/help/$topic" params={{topic}} target="_blank">
                {t(`help.${topic}.title`)}
            </ButtonLink>
        </>
    )
}
