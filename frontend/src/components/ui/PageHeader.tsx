import {headerActions} from './headerActions'
import {ReactNode} from 'react'
import {Box, Breadcrumbs, Stack, Typography, useMediaQuery, useTheme} from '@mui/material'
import {ArrowBack} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'
import {Crumb, CrumbLink, finalizeTrail} from '@utils/navigation/breadcrumbs.ts'
import {IconButtonLink, TextLink} from './links.tsx'
import {ScopeNote} from './ScopeNote.tsx'
import type {ScopeLevel} from './scopeLogic.ts'

export type PageHeaderBack = CrumbLink & {
    /** Zugänglicher Name des Zurück-Knopfs; Standard „Zurück" (`common.back`). */
    label?: string
}

export type PageHeaderProps = {
    /** Seitentitel – wird als einziges `<h1>` der Seite gerendert. */
    title: ReactNode
    /** Zeile unter dem Titel in `body2`/`text.secondary`, z. B. Datum und Ort oder Kennung. */
    subtitle?: ReactNode
    /**
     * Für wen das auf dieser Seite gilt (ADR-0137): Plattform, alle Veranstaltungen des Ausrichters, nur diese
     * Veranstaltung. Jede Verwaltungsseite nennt es; der Satz steht direkt unter dem Titel (`ScopeNote`).
     */
    scope?: ScopeLevel
    /** Ein Satz dazu, was die Ebene an dieser Stelle heißt; steht hinter dem Satz der Ebene. */
    scopeDetail?: ReactNode
    /** Kleine Zustandsanzeigen neben dem Titel, z. B. Chips „Veröffentlicht" oder Status. */
    meta?: ReactNode
    /** Seitenaktionen rechts; unter `sm` unter dem Titel in voller Breite. */
    actions?: ReactNode
    /**
     * Pfad über dem Titel, gebaut mit `utils/navigation/breadcrumbs.ts`
     * (`buildEventTrail`, `buildClubTrail`, …). Das letzte Glied ist die aktuelle Seite.
     */
    breadcrumbs?: Crumb[]
    /**
     * Zurück-Pfeil links vom Titel – nur für Vollbild-Arbeitsplätze; Verwaltungsunterseiten
     * nutzen die Breadcrumbs. Ziel ist der fachliche Elternteil, nie `history.back()`.
     */
    back?: PageHeaderBack
}

/**
 * Einheitlicher Seitenkopf jeder Verwaltungsseite: Breadcrumbs, `h1`-Titel, Untertitel, Meta,
 * Aktionen und optional ein Zurück-Pfeil. Ersetzt handgebaute `Typography variant="h1"`-Köpfe.
 *
 * @example
 * <PageHeader
 *     title={event.name}
 *     subtitle={formatDateRange(event)}
 *     meta={event.published && <Chip size="small" label={t('event.published.published')} />}
 *     breadcrumbs={buildEventTrail({eventsLabel: t('navigation.titles.events'), eventId, eventName: event.name})}
 *     actions={<Button variant="contained" onClick={openEdit}>{t('common.edit')}</Button>}
 * />
 */
export const PageHeader = ({
    title,
    subtitle,
    scope,
    scopeDetail,
    meta,
    actions,
    breadcrumbs,
    back,
}: PageHeaderProps) => {
    const {t} = useTranslation()
    const theme = useTheme()
    const narrow = useMediaQuery(theme.breakpoints.down('sm'))
    const crumbs = breadcrumbs ? finalizeTrail(breadcrumbs) : []

    // Den aktuellen Seitennamen nicht unmittelbar über derselben Überschrift wiederholen.
    const path =
        narrow || (typeof title === 'string' && crumbs[crumbs.length - 1]?.label === title.trim())
            ? crumbs.slice(0, -1)
            : crumbs

    return (
        <Box
            component={'header'}
            sx={{mb: {xs: 2, sm: 2.5}, minWidth: 0, '&:has(+ .MuiTabs-root)': {mb: 1}}}>
            {crumbs.length > 1 && (
                <Breadcrumbs
                    aria-label={t('pageHeader.breadcrumbs')}
                    expandText={t('pageHeader.showPath')}
                    maxItems={narrow ? 2 : 8}
                    itemsBeforeCollapse={1}
                    itemsAfterCollapse={1}
                    sx={{
                        mb: 1,
                        color: 'text.secondary',
                        '& .MuiBreadcrumbs-li': {minWidth: 0, maxWidth: '100%'},
                        '& .MuiBreadcrumbs-separator': {mx: 0.75},
                    }}>
                    {path.map((crumb, index) =>
                        crumb.current || !crumb.link ? (
                            <Typography
                                key={index}
                                variant={'body2'}
                                color={crumb.current ? 'text.primary' : 'text.secondary'}
                                aria-current={crumb.current ? 'page' : undefined}
                                sx={{overflowWrap: 'anywhere'}}>
                                {crumb.label}
                            </Typography>
                        ) : (
                            <TextLink
                                key={index}
                                {...crumb.link}
                                activeOptions={{exact: true}}
                                variant={'body2'}
                                sx={{overflowWrap: 'anywhere'}}>
                                {crumb.label}
                            </TextLink>
                        ),
                    )}
                </Breadcrumbs>
            )}
            <Stack
                flexWrap="wrap"
                alignItems={{xs: 'stretch', sm: 'center'}}
                direction={{xs: 'column', sm: 'row'}}
                justifyContent={'space-between'}
                gap={1.5}>
                <Stack
                    direction={'row'}
                    alignItems={'flex-start'}
                    gap={1}
                    sx={{flex: {xs: '0 1 auto', sm: '1 1 18rem'}, minWidth: 0, maxWidth: '100%'}}>
                    {back && (
                        <IconButtonLink
                            to={back.to}
                            params={back.params}
                            search={back.search}
                            hash={back.hash}
                            aria-label={back.label ?? t('common.back')}
                            sx={{ml: -1, mt: {xs: -0.25, sm: 0}}}>
                            <ArrowBack />
                        </IconButtonLink>
                    )}
                    <Box sx={{minWidth: 0}}>
                        <Stack
                            direction={{xs: 'column', sm: 'row'}}
                            alignItems={{xs: 'flex-start', sm: 'center'}}
                            flexWrap={'wrap'}
                            gap={{xs: 0.75, sm: 1}}>
                            <Typography
                                variant={'h1'}
                                sx={{
                                    overflowWrap: 'anywhere',
                                    letterSpacing: '-0.018em',
                                    textWrap: 'balance',
                                    maxWidth: '100%',
                                }}>
                                {title}
                            </Typography>
                            {meta && (
                                <Stack
                                    direction="row"
                                    gap={0.75}
                                    flexWrap="wrap"
                                    sx={{
                                        minWidth: 0,
                                        maxWidth: '100%',
                                        '&:empty': {display: 'none'},
                                        '& .MuiChip-root': {height: 'auto', minHeight: 24},
                                        '& .MuiChip-label': {
                                            whiteSpace: 'normal',
                                            overflowWrap: 'anywhere',
                                        },
                                    }}>
                                    {meta}
                                </Stack>
                            )}
                        </Stack>
                        {scope && (
                            <Box sx={{mt: 0.75}}>
                                <ScopeNote level={scope} detail={scopeDetail} />
                            </Box>
                        )}
                        {subtitle && (
                            <Typography
                                variant={'body2'}
                                color={'text.secondary'}
                                component={'div'}
                                sx={{mt: 0.5, overflowWrap: 'anywhere'}}>
                                {subtitle}
                            </Typography>
                        )}
                    </Box>
                </Stack>
                {actions && (
                    <Stack
                        direction="row"
                        flexWrap="wrap"
                        gap={1}
                        sx={{
                            ...headerActions,
                            alignItems: 'center',
                            justifyContent: {xs: 'flex-start', sm: 'flex-end'},
                            flex: '0 1 auto',
                            '& > .MuiStack-root': {flexWrap: 'wrap', rowGap: 1},
                            '& .MuiButton-root': {
                                maxWidth: '100%',
                                whiteSpace: 'normal',
                                overflowWrap: 'anywhere',
                            },
                        }}>
                        {actions}
                    </Stack>
                )}
            </Stack>
        </Box>
    )
}

export default PageHeader
