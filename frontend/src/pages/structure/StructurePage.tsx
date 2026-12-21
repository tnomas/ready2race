import {ReactNode} from 'react'
import {Box, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {isPlatformOperator} from '@authorization/access.ts'
import {
    ButtonLink,
    LevelMark,
    PageHeader,
    TextLink,
    useSpeakableOrganizerName,
} from '@components/ui'
import type {DataLevel} from '@components/ui'
import {questionTarget, STRUCTURE_QUESTIONS, structureRows} from './structureLogic.ts'

/**
 * „Die drei Ebenen“ (ADR-0137): ein Schaubild, das zeigt, was der Plattform, einem Ausrichter und einer
 * Veranstaltung gehört – als ineinanderliegende Flächen, weil die Ebenen ineinanderliegen – mit dem Weg zur
 * jeweiligen Pflegestelle. Die ausführliche Erklärung steht in der Hilfe; hier nur Aufbau und Wege.
 */
const StructurePage = () => {
    const {t} = useTranslation()
    const user = useUser()
    const operator = user.loggedIn && isPlatformOperator(user.grants)
    const organizerName = useSpeakableOrganizerName()
    const rows = (level: DataLevel) => structureRows(level, user.checkPrivilege, operator)

    return (
        <Box sx={{maxWidth: 980}}>
            <PageHeader title={t('levels.title')} subtitle={t('levels.subtitle')} />
            <Level
                level={'platform'}
                title={t('scope.level.platform')}
                lead={t('levels.platform.lead')}
                who={t('levels.platform.who')}
                rows={rows('platform')}>
                <Many>{t('levels.many.organizers')}</Many>
                <Level
                    level={'organizer'}
                    title={
                        organizerName
                            ? `${t('scope.level.organizer')}: ${organizerName}`
                            : t('scope.level.organizer')
                    }
                    lead={t('levels.organizer.lead')}
                    who={t('levels.organizer.who')}
                    rows={rows('organizer')}>
                    <Many>{t('levels.many.events')}</Many>
                    <Level
                        level={'event'}
                        title={t('scope.level.event')}
                        lead={t('levels.event.lead')}
                        who={t('levels.event.who')}
                        rows={rows('event')}
                        footer={
                            <Stack
                                direction={'row'}
                                flexWrap={'wrap'}
                                alignItems={'center'}
                                gap={1.5}
                                sx={{mt: 1.5}}>
                                <Typography variant={'body2'} color={'text.secondary'}>
                                    {t('levels.event.where')}
                                </Typography>
                                <ButtonLink
                                    to={'/event'}
                                    size={'small'}
                                    variant={'outlined'}
                                    sx={{cursor: 'pointer'}}>
                                    {t('levels.event.open')}
                                </ButtonLink>
                            </Stack>
                        }
                    />
                </Level>
            </Level>

            <Box component={'section'} sx={{mt: 5, maxWidth: '76ch'}}>
                <Typography variant={'h2'}>{t('levels.questions.title')}</Typography>
                <Stack component={'dl'} spacing={2.5} sx={{mt: 2, mb: 0}}>
                    {STRUCTURE_QUESTIONS.map(id => {
                        const target = questionTarget(
                            id,
                            user.checkPrivilege,
                            user.loggedIn ? user.clubId : undefined,
                        )
                        return (
                            <Box key={id}>
                                <Typography component={'dt'} variant={'subtitle1'} fontWeight={600}>
                                    {t(`levels.questions.${id}.q`)}
                                </Typography>
                                <Typography
                                    component={'dd'}
                                    variant={'body2'}
                                    color={'text.secondary'}
                                    sx={{m: 0, mt: 0.5}}>
                                    {t(`levels.questions.${id}.a`)}
                                    {target && (
                                        <>
                                            {' '}
                                            <TextLink {...target}>
                                                {t(`levels.questions.${id}.open`)}
                                            </TextLink>
                                        </>
                                    )}
                                </Typography>
                            </Box>
                        )
                    })}
                </Stack>
                <TextLink
                    to={'/help/$topic'}
                    params={{topic: 'levels'}}
                    variant={'body2'}
                    sx={{display: 'inline-block', mt: 3}}>
                    {t('levels.help')}
                </TextLink>
            </Box>
        </Box>
    )
}

export default StructurePage

/** Zeile zwischen zwei Ebenen: sagt, dass von der inneren beliebig viele in der äußeren liegen. */
const Many = ({children}: {children: ReactNode}) => (
    <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 2.5, mb: 1.25}}>
        {children}
    </Typography>
)

type LevelProps = {
    level: DataLevel
    title: string
    lead: string
    who: string
    rows: ReturnType<typeof structureRows>
    footer?: ReactNode
    children?: ReactNode
}

/**
 * Fläche einer Ebene. Die innere liegt in der äußeren; der versetzte zweite Rand der inneren Flächen steht für
 * „davon gibt es mehrere“ (mehrere Ausrichter, mehrere Veranstaltungen).
 */
const Level = ({level, title, lead, who, rows, footer, children}: LevelProps) => {
    const {t} = useTranslation()
    const inner = level !== 'platform'
    return (
        <Box
            component={'section'}
            id={level}
            sx={theme => ({
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                bgcolor: level === 'organizer' ? 'background.default' : 'background.paper',
                p: {xs: 2, sm: 3},
                scrollMarginTop: 88,
                ...(inner && {
                    boxShadow: `6px 6px 0 -1px ${theme.palette.background.paper}, 6px 6px 0 0 ${theme.palette.divider}`,
                    mr: '6px',
                    mb: '6px',
                }),
                '&:target': {borderColor: 'primary.main'},
            })}>
            <Stack direction={'row'} alignItems={'center'} gap={1.25}>
                <Box sx={{color: 'primary.main'}}>
                    <LevelMark level={level} size={22} />
                </Box>
                <Typography variant={'h2'} sx={{overflowWrap: 'anywhere'}}>
                    {title}
                </Typography>
            </Stack>
            <Typography variant={'body1'} sx={{mt: 1, maxWidth: '68ch'}}>
                {lead}
            </Typography>
            <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 0.5, maxWidth: '68ch'}}>
                {who}
            </Typography>
            <Box
                component={'ul'}
                sx={{
                    listStyle: 'none',
                    p: 0,
                    m: 0,
                    mt: 2,
                    display: 'grid',
                    gridTemplateColumns: {xs: '1fr', md: 'repeat(2, minmax(0, 1fr))'},
                    columnGap: 4,
                }}>
                {rows.map(row => (
                    <Box
                        component={'li'}
                        key={row.id}
                        sx={{
                            py: 0.9,
                            borderTop: 1,
                            borderColor: 'divider',
                        }}>
                        {/* Mit Recht ist die Zeile selbst der Weg zur Pflegestelle; sonst steht sie nur da. */}
                        {row.target ? (
                            <TextLink
                                {...row.target}
                                variant={'body2'}
                                sx={{overflowWrap: 'anywhere', fontWeight: 500}}>
                                {t(`levels.${row.id}`)}
                            </TextLink>
                        ) : (
                            <Typography variant={'body2'} sx={{overflowWrap: 'anywhere'}}>
                                {t(`levels.${row.id}`)}
                            </Typography>
                        )}
                    </Box>
                ))}
            </Box>
            {footer}
            {children}
        </Box>
    )
}
