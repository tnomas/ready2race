import {useState} from 'react'
import {Alert, Box, Button, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {getEventTimingConfig} from '@api/sdk.gen'
import {useFetch} from '@utils/hooks'

export function TimingCheck({eventId}: {eventId: string}) {
    const {t, i18n} = useTranslation()
    const [open, setOpen] = useState(false)
    const [start, setStart] = useState<number>()
    const [elapsed, setElapsed] = useState<number>()
    const config = useFetch(signal => getEventTimingConfig({signal, path: {eventId}}), {
        preCondition: () => open,
        deps: [eventId, open],
    })
    const system = config.data?.timingSystem
    return (
        <Box
            component="details"
            onToggle={e => {
                setOpen(e.currentTarget.open)
                if (!e.currentTarget.open) {
                    setStart(undefined)
                    setElapsed(undefined)
                }
            }}
            sx={{
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                p: 2,
                '& summary': {cursor: 'pointer', fontWeight: 600},
            }}>
            <summary>{t('prepCheck.test')}</summary>
            {open && (
                <Stack spacing={2} sx={{mt: 2}}>
                    {config.error ? (
                        <Alert severity="warning">{t('learning.guide.unknown')}</Alert>
                    ) : (
                        config.data && (
                            <Typography>
                                {system === 'INTERN'
                                    ? t('prepCheck.internal')
                                    : system === 'WEBSCORER'
                                      ? 'WebScorer'
                                      : system === 'RACECLOCKER'
                                        ? 'RaceClocker'
                                        : t('learning.guide.timing')}
                            </Typography>
                        )
                    )}
                    <Box component="ol" sx={{pl: 3}}>
                        {t('prepCheck.timingSteps')
                            .split('\n')
                            .map(line => (
                                <li key={line}>{line}</li>
                            ))}
                    </Box>
                    <Alert severity="info">{t('prepCheck.local')}</Alert>
                    <Button
                        variant="outlined"
                        onClick={() => {
                            if (start === undefined) {
                                setElapsed(undefined)
                                setStart(performance.now())
                            } else {
                                setElapsed(performance.now() - start)
                                setStart(undefined)
                            }
                        }}>
                        {t(start === undefined ? 'prepCheck.start' : 'prepCheck.stop')}
                    </Button>
                    <Typography role="status">
                        {elapsed !== undefined &&
                            (elapsed / 1000).toLocaleString(i18n.language, {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                            }) + ' s'}
                    </Typography>
                </Stack>
            )}
        </Box>
    )
}
