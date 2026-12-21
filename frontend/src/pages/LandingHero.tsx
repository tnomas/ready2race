import {Box, Grid2, Stack, Typography} from '@mui/material'
import {
    CampaignOutlined,
    CellTowerOutlined,
    GroupsOutlined,
    Login,
    TimerOutlined,
} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {ButtonLink} from '@components/ui'
import type {HeroAction} from './landingLogic.ts'

const filledSx = {
    bgcolor: '#b0f3dc',
    color: '#07364b',
    '&:hover': {bgcolor: '#e4fff5'},
} as const
const outlinedSx = {
    color: 'white',
    borderColor: '#a5d5da',
    '&:hover': {bgcolor: '#ffffff20', borderColor: 'white'},
} as const

/**
 * Der Kopf der Startseite: Name, ein Satz und die zwei Wege für Besucher (anmelden, Ergebnisse
 * ansehen) vor zwei Booten auf dem Wasser. Läuft gerade eine Veranstaltung, ist ihr Live-Stand
 * die gefüllte Aktion und „Anmelden“ die zweite (`heroAction`). Trägt das einzige `h1` der Seite. Die Farben gehören der
 * Zeichnung und sind deshalb fest, in Hell und Dunkel gleich.
 */
export const LandingHero = ({action}: {action: HeroAction}) => {
    const {t} = useTranslation()
    return (
        <Box
            component={'section'}
            sx={{
                position: 'relative',
                overflow: 'hidden',
                isolation: 'isolate',
                borderRadius: 3,
                color: 'white',
                bgcolor: '#07364b',
                px: {xs: 2.5, sm: 4, md: 5},
                py: {xs: 3, md: 4},
                backgroundImage: 'linear-gradient(105deg,#062f45 15%,#07435a 53%,#138982)',
                '& svg.regatta': {
                    position: 'absolute',
                    right: 0,
                    top: 0,
                    height: '100%',
                    width: '51%',
                    zIndex: -1,
                },
                '@media (max-width: 700px)': {'& svg.regatta': {opacity: 0.23, width: '80%'}},
            }}>
            <svg
                className={'regatta'}
                viewBox={'0 0 560 300'}
                preserveAspectRatio={'xMidYMid slice'}
                aria-hidden={'true'}>
                <defs>
                    <g id={'sculler'}>
                        <path
                            d={'M-21 -69 L7 -10 L7 10 L-21 69'}
                            stroke={'#092535'}
                            strokeWidth={'2.5'}
                            fill={'none'}
                        />
                        <path
                            d={'M-17 -60 l-6 3 -8 -15 8 -4z M-17 60 l-6 -3 -8 15 8 4z'}
                            fill={'#ffb057'}
                        />
                        <path d={'M-7 -4 L6 -10 L6 10 L-7 4'} stroke={'#cfe4ed'} fill={'none'} />
                        <rect
                            x={'-12'}
                            y={'-6'}
                            width={'25'}
                            height={'12'}
                            rx={'5'}
                            fill={'#163143'}
                        />
                        <path d={'M-8 -5 L8 -7 L8 7 L-8 5Z'} fill={'#f3f5ef'} />
                        <circle cx={'4'} r={'4.5'} fill={'#fa8153'} />
                    </g>
                    <g id={'shell'}>
                        <path
                            d={'M138 0 Q28 -15 -157 0 Q28 15 138 0'}
                            fill={'currentColor'}
                            stroke={'#fff'}
                            strokeWidth={'1.2'}
                        />
                        {[-69, -26, 17, 60].map(x => (
                            <use key={x} href={'#sculler'} x={x} />
                        ))}
                        <path
                            d={'M134 0 Q59 -17 -369 -38 M134 0 Q59 17 -369 38 M-163 0 L-357 0'}
                            fill={'none'}
                            stroke={'#cefff4'}
                            strokeWidth={'2'}
                            opacity={'.5'}
                        />
                        {[-1, 1].map(side => (
                            <g key={side} transform={`scale(1 ${side})`}>
                                {[-260, -209, -158, -107, -56, -5, 46].map(x => (
                                    <path
                                        key={x}
                                        d={'M0 0 q-19 6 -34 0 q11 4 25 -2'}
                                        transform={`translate(${x} 71)`}
                                        fill={'#b9f4e3'}
                                        opacity={'.65'}
                                    />
                                ))}
                            </g>
                        ))}
                    </g>
                </defs>
                <g transform={'rotate(-26 280 150)'}>
                    {[55, 230, 405].map(y => (
                        <path
                            key={y}
                            d={`M-70 ${y - 85}h760`}
                            stroke={'#bcebd7'}
                            strokeWidth={'4'}
                            strokeDasharray={'4 32'}
                            opacity={'.55'}
                        />
                    ))}
                    <use href={'#shell'} x={'350'} y={'55'} color={'#ffac46'} />
                    <use href={'#shell'} x={'256'} y={'230'} color={'#ecfafc'} />
                </g>
            </svg>
            <Stack spacing={1.5} sx={{maxWidth: {xs: '100%', sm: '57%', md: '52%'}}}>
                <Typography
                    component={'h1'}
                    sx={{
                        fontSize: 'clamp(2.45rem,5vw,4.5rem)',
                        fontWeight: 900,
                        lineHeight: 1,
                        letterSpacing: '-0.045em',
                    }}>
                    Ready2Race
                </Typography>
                <Typography
                    sx={{
                        maxWidth: '30rem',
                        fontSize: {xs: '1rem', md: '1.15rem'},
                        lineHeight: 1.45,
                    }}>
                    {t('landing.hero.subtitle')}
                </Typography>
                <Stack direction={'row'} sx={{gap: 1.5, flexWrap: 'wrap', pt: 1}}>
                    {action.kind === 'live' && (
                        <ButtonLink
                            to={'/results/event/$eventId'}
                            params={{eventId: action.eventId}}
                            variant={'contained'}
                            size={'large'}
                            startIcon={<CellTowerOutlined />}
                            sx={[filledSx, {textAlign: 'left', overflowWrap: 'anywhere'}]}>
                            {t('landing.hero.followLive', {name: action.name})}
                        </ButtonLink>
                    )}
                    {action.kind === 'results' && (
                        <ButtonLink
                            to={'/results'}
                            variant={'contained'}
                            size={'large'}
                            startIcon={<CellTowerOutlined />}
                            sx={filledSx}>
                            {t('landing.actions.results')}
                        </ButtonLink>
                    )}
                    <ButtonLink
                        to={'/login'}
                        variant={action.kind === 'login' ? 'contained' : 'outlined'}
                        size={'large'}
                        startIcon={<Login />}
                        sx={action.kind === 'login' ? filledSx : outlinedSx}>
                        {t('landing.actions.login')}
                    </ButtonLink>
                    {action.kind === 'login' && (
                        <ButtonLink
                            to={'/results'}
                            variant={'outlined'}
                            size={'large'}
                            sx={outlinedSx}>
                            {t('landing.actions.results')}
                        </ButtonLink>
                    )}
                </Stack>
            </Stack>
        </Box>
    )
}

const AUDIENCES = [
    ['clubs', GroupsOutlined],
    ['timing', TimerOutlined],
    ['audience', CampaignOutlined],
] as const

/** Für wen die Anwendung da ist: Vereine, Regattabüro, Publikum – je ein Satz. */
export const LandingAudiences = () => {
    const {t} = useTranslation()
    return (
        <Box component={'section'} sx={{borderTop: 1, borderColor: 'divider', pt: 3}}>
            <Typography variant={'h2'} sx={{mb: 2.5}}>
                {t('landing.hero.title')}
            </Typography>
            <Grid2 container spacing={3}>
                {AUDIENCES.map(([key, Icon]) => (
                    <Grid2 key={key} size={{xs: 12, md: 4}}>
                        <Stack direction={'row'} spacing={1} sx={{alignItems: 'center'}}>
                            <Icon color={'action'} />
                            <Typography sx={{fontWeight: 700}}>
                                {t(`landing.${key}.title`)}
                            </Typography>
                        </Stack>
                        <Typography
                            variant={'body2'}
                            color={'text.secondary'}
                            sx={{mt: 1, maxWidth: '46ch', lineHeight: 1.6}}>
                            {t(`landing.${key}.body`)}
                        </Typography>
                    </Grid2>
                ))}
            </Grid2>
        </Box>
    )
}
