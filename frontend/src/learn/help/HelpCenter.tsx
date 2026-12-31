import {ReactNode, useEffect, useMemo, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {
    Box,
    Button,
    Checkbox,
    FormControlLabel,
    GlobalStyles,
    InputAdornment,
    Stack,
    TextField,
    Typography,
} from '@mui/material'
import {
    ArrowForward,
    ChevronRight,
    ExpandLess,
    ExpandMore,
    OpenInNew,
    Print,
    Search,
    WarningAmberOutlined,
} from '@mui/icons-material'
import {Navigate, useLocation, useParams} from '@tanstack/react-router'
import {
    ButtonLink,
    EmptyState,
    ErrorState,
    LoadingState,
    PageHeader,
    TextLink,
} from '@components/ui'
import {useUser} from '@contexts/user/UserContext.ts'
import type {Crumb} from '@utils/navigation/breadcrumbs.ts'
import {
    CHECKLIST_IDS,
    CONCEPT_DIAGRAM,
    CONCEPT_IDS,
    ChecklistId,
    ConceptId,
    Entry,
    entryOf,
    FAQ_IDS,
    FAQ_SEE,
    GUIDE_GROUPS,
    GUIDES,
    GuideId,
    guidesOfGroup,
    INCIDENT_IDS,
    INCIDENTS,
    PageId,
    RoleId,
    ROLES,
    rolesOfGuide,
    Slug,
    slugOf,
    targetsOf,
} from './catalog.ts'
import type {HelpContent} from './content/types.ts'
import {orderedRoles, roleFacts} from './roles.ts'
import {anchorOf, SearchDoc, searchHelp} from './search.ts'
import {eventIdOfPath, resolveTarget} from './links.ts'
import {useHelp, useLabel, useTargetContext} from './useHelp.ts'
import {entryHead, PAGE_KEY, usePageHead} from './entryHead.ts'
import {Blocks, Bullets, Diagram, Rich, Steps} from './HelpParts.tsx'
import {statusTextColor} from '../../theme/themeColors.ts'

/**
 * Das Hilfe-Zentrum (ADR-0136): `/help` ist die Übersicht, `/help/<thema>` ein Eintrag. Ohne Anmeldung
 * erreichbar; dann stehen die Rollen ohne Konto vorn, angemeldet die Rollen, die das Konto wirklich hat.
 */

const READING_WIDTH = 760
const HOME_WIDTH = 1080

/** Druckt nur den Bogen: alles, was weder ihn enthält noch in ihm liegt, fällt weg. */
const printStyles = (
    <GlobalStyles
        styles={{
            '@media print': {
                'body *:not(:has([data-help-print])):not([data-help-print]):not([data-help-print] *)':
                    {display: 'none !important'},
                '*:has([data-help-print])': {
                    display: 'block !important',
                    position: 'static !important',
                    overflow: 'visible !important',
                    height: 'auto !important',
                    maxHeight: 'none !important',
                    width: 'auto !important',
                    maxWidth: 'none !important',
                    margin: '0 !important',
                    padding: '0 !important',
                    border: '0 !important',
                    background: 'none !important',
                    transform: 'none !important',
                },
                '[data-help-print]': {
                    border: '0 !important',
                    padding: '0 !important',
                    maxWidth: 'none !important',
                    color: '#000',
                    background: '#fff',
                },
                '[data-help-noprint]': {display: 'none !important'},
                '@page': {margin: '14mm'},
            },
        }}
    />
)

const HelpLink = ({slug, hash, children}: {slug: Slug; hash?: string; children: ReactNode}) => (
    <TextLink to={'/help/$topic'} params={{topic: slug}} hash={hash}>
        {children}
    </TextLink>
)

function Sheet({children, printable}: {children: ReactNode; printable?: boolean}) {
    return (
        <Box
            {...(printable ? {'data-help-print': true} : {})}
            sx={{
                bgcolor: 'background.paper',
                border: 1,
                borderColor: 'divider',
                borderRadius: 2,
                p: {xs: 2, sm: 4},
            }}>
            {children}
        </Box>
    )
}

const SubHeading = ({children}: {children: ReactNode}) => (
    <Typography variant={'h2'} sx={{fontSize: '1.25rem'}}>
        {children}
    </Typography>
)

const PrintButton = () => {
    const {t} = useTranslation()
    return (
        <Button
            data-help-noprint
            variant={'contained'}
            startIcon={<Print />}
            onClick={() => window.print()}>
            {t('help.print')}
        </Button>
    )
}

/** Zeile einer Liste von Einträgen: Titel als Link, ein Satz darunter. */
function EntryRow({
    slug,
    hash,
    title,
    text,
    kind,
}: {
    slug: Slug
    hash?: string
    title: string
    text?: string
    kind?: string
}) {
    return (
        <Box
            sx={{py: 1.25, borderBottom: 1, borderColor: 'divider', '&:last-of-type': {border: 0}}}>
            <Stack
                direction={'row'}
                spacing={1}
                alignItems={'baseline'}
                flexWrap={'wrap'}
                useFlexGap>
                <Typography sx={{fontWeight: 600}}>
                    <HelpLink slug={slug} hash={hash}>
                        {title}
                    </HelpLink>
                </Typography>
                {kind && (
                    <Typography variant={'caption'} color={'text.secondary'}>
                        {kind}
                    </Typography>
                )}
            </Stack>
            {text && (
                <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 0.25}}>
                    {text}
                </Typography>
            )}
        </Box>
    )
}

export function SearchResults({docs, limit}: {docs: SearchDoc[]; limit?: number}) {
    const {t} = useTranslation()
    if (docs.length === 0)
        return (
            <Typography role={'status'} color={'text.secondary'}>
                {t('help.empty')}
            </Typography>
        )
    return (
        <Box>
            <Typography role={'status'} variant={'body2'} color={'text.secondary'}>
                {t('help.resultCount', {count: docs.length})}
            </Typography>
            {(limit ? docs.slice(0, limit) : docs).map(doc => (
                <EntryRow
                    key={doc.key}
                    slug={doc.slug}
                    hash={doc.hash}
                    title={doc.title}
                    text={doc.excerpt}
                    kind={t(`help.kind.${doc.kind}`)}
                />
            ))}
        </Box>
    )
}

export function SearchField({
    value,
    onChange,
    autoFocus,
    hint,
}: {
    value: string
    onChange: (value: string) => void
    autoFocus?: boolean
    /** Beispiele unter dem Feld (Übersicht). */
    hint?: boolean
}) {
    const {t} = useTranslation()
    return (
        <TextField
            type={'search'}
            fullWidth
            autoFocus={autoFocus}
            value={value}
            onChange={e => onChange(e.target.value)}
            placeholder={t('help.find')}
            helperText={hint ? t('help.findPlaceholder') : undefined}
            inputProps={{'aria-label': t('help.find')}}
            InputProps={{
                startAdornment: (
                    <InputAdornment position={'start'}>
                        <Search />
                    </InputAdornment>
                ),
            }}
            sx={{
                '& .MuiInputBase-root': {bgcolor: 'background.paper'},
                '& .MuiFormHelperText-root': {mx: 0, mt: 0.75},
            }}
        />
    )
}

// ---------------------------------------------------------------------------------------------
// Übersicht
// ---------------------------------------------------------------------------------------------

function RoleTile({id, content, compact}: {id: RoleId; content: HelpContent; compact?: boolean}) {
    const role = content.roles[id]
    return (
        <ButtonLink
            to={'/help/$topic'}
            params={{topic: `role-${id}`}}
            variant={'outlined'}
            color={'inherit'}
            sx={{
                display: 'block',
                textAlign: 'left',
                textTransform: 'none',
                px: {xs: 1.5, sm: 2},
                py: compact ? 1.25 : {xs: 1.5, sm: 2},
                minHeight: 44,
                bgcolor: 'background.paper',
                borderColor: 'divider',
                height: '100%',
            }}>
            <Stack direction={'row'} justifyContent={'space-between'} alignItems={'center'}>
                <Typography sx={{fontWeight: compact ? 600 : 700}}>{role.name}</Typography>
                <ChevronRight sx={{color: 'text.secondary'}} />
            </Stack>
            {!compact && (
                <Typography
                    variant={'body2'}
                    color={'text.secondary'}
                    sx={{
                        mt: 0.5,
                        fontWeight: 400,
                        display: '-webkit-box',
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: 'vertical',
                        overflow: 'hidden',
                    }}>
                    {role.lead}
                </Typography>
            )}
        </ButtonLink>
    )
}

function HomeSection({title, lead, children}: {title: string; lead?: string; children: ReactNode}) {
    return (
        <Stack component={'section'} spacing={1.5}>
            <Box>
                <Typography variant={'h2'}>{title}</Typography>
                {lead && (
                    <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 0.5}}>
                        {lead}
                    </Typography>
                )}
            </Box>
            {children}
        </Stack>
    )
}

function Home({content, index}: {content: HelpContent; index: SearchDoc[]}) {
    const {t} = useTranslation()
    const user = useUser()
    const [query, setQuery] = useState('')
    const [allRoles, setAllRoles] = useState(false)
    const {own, others} = useMemo(() => orderedRoles(roleFacts(user)), [user])
    const found = useMemo(
        () => searchHelp(index, query, content.synonyms),
        [index, query, content.synonyms],
    )
    const searching = query.trim().length >= 2
    const tileGrid = {
        display: 'grid',
        gap: {xs: 1, sm: 1.5},
        gridTemplateColumns: {
            xs: 'minmax(0,1fr)',
            sm: 'repeat(2, minmax(0,1fr))',
            lg: 'repeat(3, minmax(0,1fr))',
        },
    }
    const pageRow = (id: PageId) => (
        <EntryRow
            key={id}
            slug={id}
            title={t(`help.pages.${PAGE_KEY[id]}.title`)}
            text={t(`help.pages.${PAGE_KEY[id]}.summary`)}
        />
    )
    return (
        <Stack
            spacing={{xs: 2.5, sm: 3, md: 4}}
            sx={{
                minWidth: 0,
                overflowWrap: 'anywhere',
                maxWidth: HOME_WIDTH,
                mx: 'auto',
                width: '100%',
            }}>
            <Box
                sx={{
                    display: 'grid',
                    gridTemplateColumns: {
                        xs: 'minmax(0, 1fr)',
                        md: 'minmax(0, 1fr) minmax(0, 1fr)',
                    },
                    alignItems: 'center',
                    gap: {xs: 1.5, md: 3},
                    '& > header': {mb: 0},
                }}>
                <PageHeader title={t('help.center')} subtitle={t('help.lead')} />
                <Box sx={{minWidth: 0}}>
                    <SearchField value={query} onChange={setQuery} hint />
                </Box>
            </Box>
            {searching ? (
                <Sheet>
                    <Box sx={{maxWidth: READING_WIDTH}}>
                        <SearchResults docs={found} />
                    </Box>
                </Sheet>
            ) : (
                <>
                    <HomeSection
                        title={t('help.home.iAm')}
                        lead={t(user.loggedIn ? 'help.home.ownAccount' : 'help.home.ownPublic')}>
                        <Box sx={tileGrid}>
                            {own.map(id => (
                                <RoleTile key={id} id={id} content={content} />
                            ))}
                        </Box>
                        {others.length > 0 && !user.loggedIn && (
                            <Box>
                                <Typography
                                    variant={'subtitle2'}
                                    color={'text.secondary'}
                                    sx={{mb: 0.75}}>
                                    {t('help.home.accountRoles')}
                                </Typography>
                                <Box sx={tileGrid}>
                                    {others.map(id => (
                                        <RoleTile key={id} id={id} content={content} compact />
                                    ))}
                                </Box>
                            </Box>
                        )}
                        {others.length > 0 && user.loggedIn && (
                            <Box>
                                <Button
                                    onClick={() => setAllRoles(open => !open)}
                                    aria-expanded={allRoles}
                                    endIcon={allRoles ? <ExpandLess /> : <ExpandMore />}>
                                    {t('help.home.otherRoles')}
                                </Button>
                                {allRoles && (
                                    <Box sx={[tileGrid, {mt: 1}]}>
                                        {others.map(id => (
                                            <RoleTile key={id} id={id} content={content} compact />
                                        ))}
                                    </Box>
                                )}
                            </Box>
                        )}
                    </HomeSection>

                    <Box
                        component={'section'}
                        sx={theme => ({
                            border: 1,
                            borderColor: 'divider',
                            borderLeft: 6,
                            borderLeftColor: statusTextColor(theme, 'warning'),
                            borderRadius: 2,
                            bgcolor: 'background.paper',
                            p: {xs: 2, sm: 3},
                        })}>
                        <Stack direction={'row'} spacing={1} alignItems={'center'}>
                            <WarningAmberOutlined
                                sx={theme => ({color: statusTextColor(theme, 'warning')})}
                            />
                            <Typography variant={'h2'}>{t('help.pages.trouble.title')}</Typography>
                        </Stack>
                        <Typography
                            color={'text.secondary'}
                            sx={{mt: 0.5, maxWidth: READING_WIDTH}}>
                            {t('help.pages.trouble.summary')}
                        </Typography>
                        <Box
                            sx={{
                                mt: 1.5,
                                display: 'grid',
                                columnGap: 3,
                                rowGap: 0.75,
                                gridTemplateColumns: {xs: '1fr', sm: 'repeat(2, 1fr)'},
                            }}>
                            {INCIDENT_IDS.map(id => (
                                <HelpLink key={id} slug={'trouble'} hash={id}>
                                    <Rich text={content.incidents[id].title} />
                                </HelpLink>
                            ))}
                        </Box>
                        <Stack
                            direction={{xs: 'column', sm: 'row'}}
                            useFlexGap
                            flexWrap="wrap"
                            gap={1}
                            sx={{
                                mt: 2,
                                '& .MuiButton-root': {
                                    minHeight: 44,
                                    maxWidth: '100%',
                                    overflowWrap: 'anywhere',
                                },
                            }}>
                            <ButtonLink
                                to={'/help/$topic'}
                                params={{topic: 'emergency-card'}}
                                variant={'contained'}
                                startIcon={<Print />}>
                                {t('help.pages.emergencyCard.title')}
                            </ButtonLink>
                            <ButtonLink
                                to={'/help/$topic'}
                                params={{topic: 'checklists'}}
                                variant={'outlined'}>
                                {t('help.pages.checklists.title')}
                            </ButtonLink>
                        </Stack>
                    </Box>

                    <HomeSection title={t('help.home.guides')} lead={t('help.home.guidesLead')}>
                        <Box
                            sx={{
                                columnCount: {xs: 1, sm: 2, lg: 3},
                                columnGap: 4,
                            }}>
                            {GUIDE_GROUPS.map(group => (
                                <Box key={group} sx={{breakInside: 'avoid', mb: 3}}>
                                    <Typography variant={'subtitle2'} color={'text.secondary'}>
                                        {content.groups[group].title}
                                    </Typography>
                                    <Stack spacing={0.75} sx={{mt: 0.75}}>
                                        {guidesOfGroup(group).map(id => (
                                            <HelpLink key={id} slug={id}>
                                                {content.guides[id].title}
                                            </HelpLink>
                                        ))}
                                    </Stack>
                                </Box>
                            ))}
                        </Box>
                    </HomeSection>

                    <Box
                        sx={{
                            display: 'grid',
                            gap: 5,
                            gridTemplateColumns: {xs: '1fr', md: 'repeat(2, 1fr)'},
                        }}>
                        <HomeSection title={t('help.home.understand')}>
                            <Sheet>
                                {CONCEPT_IDS.map(id => (
                                    <EntryRow
                                        key={id}
                                        slug={id}
                                        title={content.concepts[id].title}
                                        text={content.concepts[id].summary}
                                    />
                                ))}
                            </Sheet>
                        </HomeSection>
                        <HomeSection title={t('help.home.lookup')}>
                            <Sheet>
                                {pageRow('glossary')}
                                {pageRow('faq')}
                                {pageRow('checklists')}
                                {pageRow('emergency-card')}
                            </Sheet>
                        </HomeSection>
                    </Box>
                </>
            )}
        </Stack>
    )
}

// ---------------------------------------------------------------------------------------------
// Einträge
// ---------------------------------------------------------------------------------------------

function GoThere({guide}: {guide: GuideId}) {
    const {t} = useTranslation()
    const label = useLabel()
    const ctx = useTargetContext()
    const path = useLocation({select: location => location.pathname})
    const outsideEvent = eventIdOfPath(path) === null
    const eventBound = targetsOf(guide).some(
        target => target.kind !== 'route' && target.kind !== 'account' && target.kind !== 'ownClub',
    )
    const resolved = targetsOf(guide)
        .map(target => resolveTarget(target, ctx))
        .filter(r => r !== null)
    if (resolved.length === 0) return null
    const links = resolved.filter(r => r.state === 'link')
    const needsEvent = resolved.some(r => r.state === 'needsEvent')
    const needsLogin = resolved.some(r => r.state === 'needsLogin')
    return (
        <Box
            data-help-noprint
            sx={{bgcolor: 'canvas', borderRadius: 1.5, p: 2, border: 1, borderColor: 'divider'}}>
            <Typography variant={'subtitle2'} color={'text.secondary'} sx={{mb: 1}}>
                {t('help.guide.goThere')}
            </Typography>
            {links.length > 0 && (
                <Stack direction={'row'} flexWrap={'wrap'} useFlexGap gap={1}>
                    {links.map((r, index) => (
                        <ButtonLink
                            key={r.key}
                            {...r.link}
                            variant={index === 0 ? 'contained' : 'outlined'}
                            endIcon={r.newWindow ? <OpenInNew /> : <ArrowForward />}
                            aria-label={
                                r.newWindow
                                    ? `${label(r.labelKey)} (${t('apps.frame.newWindow')})`
                                    : undefined
                            }>
                            {label(r.labelKey)}
                        </ButtonLink>
                    ))}
                </Stack>
            )}
            {links.length > 0 && eventBound && outsideEvent && (
                <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 1}}>
                    {t('help.guide.lastEvent')}
                </Typography>
            )}
            {needsEvent && (
                <Stack spacing={1} alignItems={'flex-start'}>
                    <Typography variant={'body2'}>{t('help.guide.needsEvent')}</Typography>
                    <ButtonLink to={'/event'} variant={'outlined'} endIcon={<ArrowForward />}>
                        {t('apps.frame.allEvents')}
                    </ButtonLink>
                </Stack>
            )}
            {needsLogin && links.length === 0 && (
                <Stack spacing={1} alignItems={'flex-start'}>
                    <Typography variant={'body2'}>{t('help.guide.needsLogin')}</Typography>
                    <ButtonLink to={'/login'} variant={'outlined'} endIcon={<ArrowForward />}>
                        {t('user.login.login')}
                    </ButtonLink>
                </Stack>
            )}
        </Box>
    )
}

/** Kern einer Anleitung: Schritte, „Dorthin“, Hinweise. So zeigt ihn auch die Schublade. */
export function GuideCore({id, content}: {id: GuideId; content: HelpContent}) {
    const {t} = useTranslation()
    const guide = content.guides[id]
    return (
        <Stack spacing={3}>
            <Steps steps={guide.steps} />
            <GoThere guide={id} />
            {guide.notes && guide.notes.length > 0 && (
                <Stack spacing={1}>
                    <SubHeading>{t('help.guide.notes')}</SubHeading>
                    <Bullets items={guide.notes} />
                </Stack>
            )}
        </Stack>
    )
}

function GuideEntry({id, content}: {id: GuideId; content: HelpContent}) {
    const {t} = useTranslation()
    const group = GUIDES[id].group
    const siblings = guidesOfGroup(group).filter(other => other !== id)
    const roles = rolesOfGuide(id)
    return (
        <Stack spacing={3}>
            <Sheet>
                <GuideCore id={id} content={content} />
            </Sheet>
            {roles.length > 0 && (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('help.guide.for')}{' '}
                    {roles.map((role, index) => (
                        <span key={role}>
                            {index > 0 && ' · '}
                            <HelpLink slug={`role-${role}`}>{content.roles[role].name}</HelpLink>
                        </span>
                    ))}
                </Typography>
            )}
            {siblings.length > 0 && (
                <Box>
                    <Typography variant={'subtitle2'} color={'text.secondary'} sx={{mb: 0.75}}>
                        {t('help.guide.more', {group: content.groups[group].title})}
                    </Typography>
                    <Stack spacing={0.75}>
                        {siblings.map(other => (
                            <HelpLink key={other} slug={other}>
                                {content.guides[other].title}
                            </HelpLink>
                        ))}
                    </Stack>
                </Box>
            )}
        </Stack>
    )
}

function RoleEntry({id, content}: {id: RoleId; content: HelpContent}) {
    const {t} = useTranslation()
    const role = content.roles[id]
    const spec = ROLES[id]
    const checklist: ChecklistId | undefined = 'checklist' in spec ? spec.checklist : undefined
    const phases = [
        {title: t('help.role.before'), items: role.before},
        {title: t('help.role.during'), items: role.during},
        {title: t('help.role.after'), items: role.after},
    ]
    return (
        <Stack spacing={3}>
            <Sheet>
                <Stack spacing={1}>
                    <SubHeading>{t('help.role.tasks')}</SubHeading>
                    <Box>
                        {spec.guides.map(guide => (
                            <EntryRow
                                key={guide}
                                slug={guide}
                                title={content.guides[guide].title}
                                text={content.guides[guide].summary}
                            />
                        ))}
                    </Box>
                </Stack>
            </Sheet>
            <Sheet>
                <Stack spacing={3}>
                    {phases.map(phase => (
                        <Stack key={phase.title} spacing={1}>
                            <SubHeading>{phase.title}</SubHeading>
                            <Bullets items={phase.items} />
                        </Stack>
                    ))}
                </Stack>
            </Sheet>
            <Box
                sx={theme => ({
                    borderLeft: 6,
                    borderColor: statusTextColor(theme, 'warning'),
                    bgcolor: 'background.paper',
                    borderRadius: 1,
                    p: {xs: 2, sm: 3},
                })}>
                <Stack spacing={1}>
                    <SubHeading>{t('help.role.pitfalls')}</SubHeading>
                    <Bullets items={role.pitfalls} />
                </Stack>
            </Box>
            <Stack direction={{xs: 'column', sm: 'row'}} spacing={1.5}>
                {checklist && (
                    <ButtonLink
                        to={'/help/$topic'}
                        params={{topic: `checklist-${checklist}`}}
                        variant={'outlined'}>
                        {content.checklists[checklist].title}
                    </ButtonLink>
                )}
                <ButtonLink to={'/help/$topic'} params={{topic: 'trouble'}} variant={'outlined'}>
                    {t('help.pages.trouble.title')}
                </ButtonLink>
            </Stack>
        </Stack>
    )
}

function ConceptEntry({id, content}: {id: ConceptId; content: HelpContent}) {
    const {t} = useTranslation()
    const user = useUser()
    const concept = content.concepts[id]
    const diagram = CONCEPT_DIAGRAM[id]
    return (
        <Sheet>
            <Stack spacing={4}>
                {diagram && <Diagram id={diagram} texts={content.diagrams} />}
                <Blocks blocks={concept.blocks} />
                {id === 'rights' && <Diagram id={'scopes'} texts={content.diagrams} />}
                {id === 'levels' && user.loggedIn && (
                    <Box data-help-noprint>
                        <ButtonLink
                            to={'/structure'}
                            variant={'outlined'}
                            endIcon={<ArrowForward />}>
                            {t('help.concept.structure')}
                        </ButtonLink>
                    </Box>
                )}
                {id === 'levels' && (
                    <Typography variant={'body2'}>
                        <HelpLink slug={'rights'}>{content.concepts.rights.title}</HelpLink>
                    </Typography>
                )}
                {id === 'rights' && (
                    <Typography variant={'body2'}>
                        <HelpLink slug={'levels'}>{content.concepts.levels.title}</HelpLink>
                        {' · '}
                        <HelpLink slug={'team-roles'}>
                            {content.guides['team-roles'].title}
                        </HelpLink>
                    </Typography>
                )}
            </Stack>
        </Sheet>
    )
}

function TroublePage({content}: {content: HelpContent}) {
    const {t} = useTranslation()
    return (
        <Stack spacing={2}>
            <Box data-help-noprint>
                <ButtonLink
                    to={'/help/$topic'}
                    params={{topic: 'emergency-card'}}
                    variant={'contained'}
                    startIcon={<Print />}>
                    {t('help.pages.emergencyCard.title')}
                </ButtonLink>
            </Box>
            {INCIDENT_IDS.map(id => {
                const incident = content.incidents[id]
                const spec = INCIDENTS[id]
                const guide: GuideId | undefined = 'guide' in spec ? spec.guide : undefined
                return (
                    <Box key={id} id={id} sx={{scrollMarginTop: 96}}>
                        <Sheet>
                            <Stack spacing={1.5}>
                                <SubHeading>
                                    <Rich text={incident.title} />
                                </SubHeading>
                                <Box>
                                    <Typography variant={'subtitle2'} color={'text.secondary'}>
                                        {t('help.incident.cause')}
                                    </Typography>
                                    <Typography sx={{lineHeight: 1.55}}>
                                        <Rich text={incident.cause} />
                                    </Typography>
                                </Box>
                                <Box>
                                    <Typography variant={'subtitle2'} color={'text.secondary'}>
                                        {t('help.incident.now')}
                                    </Typography>
                                    <Steps steps={incident.now} />
                                </Box>
                                {guide && (
                                    <Typography variant={'body2'}>
                                        {t('help.incident.guide')}{' '}
                                        <HelpLink slug={guide}>
                                            {content.guides[guide].title}
                                        </HelpLink>
                                    </Typography>
                                )}
                            </Stack>
                        </Sheet>
                    </Box>
                )
            })}
        </Stack>
    )
}

function EmergencyCard({content}: {content: HelpContent}) {
    const {t} = useTranslation()
    return (
        <Stack spacing={2}>
            {printStyles}
            <Box>
                <PrintButton />
            </Box>
            <Sheet printable>
                <Typography
                    sx={{
                        display: 'none',
                        '@media print': {display: 'block'},
                        fontWeight: 800,
                        fontSize: 20,
                        mb: 1,
                    }}>
                    {t('help.pages.emergencyCard.title')}
                </Typography>
                <Box
                    component={'dl'}
                    sx={{
                        m: 0,
                        display: 'grid',
                        gridTemplateColumns: {xs: '1fr', sm: 'minmax(180px, 2fr) 5fr'},
                        '@media print': {gridTemplateColumns: '2fr 5fr', fontSize: '10.5pt'},
                        '& dt': {
                            fontWeight: 700,
                            pt: 1.25,
                            pr: 2,
                            borderTop: 1,
                            borderColor: 'divider',
                        },
                        '& dd': {
                            m: 0,
                            pt: {xs: 0.25, sm: 1.25},
                            pb: 1.25,
                            borderTop: {xs: 0, sm: 1},
                            borderColor: {sm: 'divider'},
                            lineHeight: 1.5,
                            '@media print': {pt: 1.25, borderTop: 1, borderColor: 'divider'},
                        },
                    }}>
                    {INCIDENT_IDS.map(id => (
                        <Box key={id} sx={{display: 'contents'}}>
                            <dt>
                                <Rich text={content.incidents[id].title} />
                            </dt>
                            <dd>
                                <Rich text={content.incidents[id].card} />
                            </dd>
                        </Box>
                    ))}
                </Box>
                <Typography variant={'body2'} color={'text.secondary'} sx={{mt: 2}}>
                    {t('help.card.contacts')}
                </Typography>
                <Box
                    aria-hidden
                    sx={{
                        mt: 1,
                        display: 'grid',
                        gridTemplateColumns: {xs: '1fr', sm: 'repeat(2, 1fr)'},
                        columnGap: 4,
                        '@media print': {gridTemplateColumns: 'repeat(2, 1fr)'},
                    }}>
                    {[0, 1, 2, 3].map(line => (
                        <Box
                            key={line}
                            sx={{height: 34, borderBottom: 1, borderColor: 'text.secondary'}}
                        />
                    ))}
                </Box>
            </Sheet>
        </Stack>
    )
}

function ChecklistsPage({content}: {content: HelpContent}) {
    return (
        <Sheet>
            {CHECKLIST_IDS.map(id => (
                <EntryRow
                    key={id}
                    slug={`checklist-${id}`}
                    title={content.checklists[id].title}
                    text={content.checklists[id].intro}
                />
            ))}
        </Sheet>
    )
}

function ChecklistEntry({id, content}: {id: ChecklistId; content: HelpContent}) {
    const checklist = content.checklists[id]
    return (
        <Stack spacing={2}>
            {printStyles}
            <Box>
                <PrintButton />
            </Box>
            <Sheet printable>
                <Typography
                    sx={{
                        display: 'none',
                        '@media print': {display: 'block'},
                        fontWeight: 800,
                        fontSize: 20,
                    }}>
                    {checklist.title}
                </Typography>
                <Typography color={'text.secondary'} sx={{mb: 1.5}}>
                    {checklist.intro}
                </Typography>
                <Stack component={'ul'} sx={{listStyle: 'none', p: 0, m: 0}}>
                    {checklist.items.map((item, index) => (
                        <Box
                            component={'li'}
                            key={index}
                            sx={{borderTop: 1, borderColor: 'divider', breakInside: 'avoid'}}>
                            <FormControlLabel
                                control={<Checkbox />}
                                label={<Rich text={item} />}
                                sx={{
                                    alignItems: 'flex-start',
                                    m: 0,
                                    py: 0.25,
                                    width: '100%',
                                    '& .MuiFormControlLabel-label': {pt: 1.125, lineHeight: 1.5},
                                }}
                            />
                        </Box>
                    ))}
                </Stack>
            </Sheet>
        </Stack>
    )
}

function GlossaryPage({content}: {content: HelpContent}) {
    const {t} = useTranslation()
    const [filter, setFilter] = useState('')
    const needle = filter.trim().toLowerCase()
    const entries = content.glossary.filter(
        entry =>
            !needle ||
            entry.term.toLowerCase().includes(needle) ||
            entry.also?.some(word => word.toLowerCase().includes(needle)),
    )
    return (
        <Stack spacing={2}>
            <SearchField value={filter} onChange={setFilter} />
            <Sheet>
                {entries.length === 0 && (
                    <Typography role={'status'} color={'text.secondary'}>
                        {t('help.empty')}
                    </Typography>
                )}
                <Box component={'dl'} sx={{m: 0}}>
                    {entries.map(entry => (
                        <Box
                            key={entry.term}
                            id={anchorOf(entry.term)}
                            sx={{
                                py: 1.25,
                                borderBottom: 1,
                                borderColor: 'divider',
                                scrollMarginTop: 96,
                                '&:last-of-type': {border: 0},
                                '&:target': {bgcolor: 'action.hover'},
                            }}>
                            <Stack
                                component={'dt'}
                                direction={'row'}
                                spacing={1}
                                alignItems={'baseline'}
                                flexWrap={'wrap'}
                                useFlexGap>
                                <Typography component={'span'} sx={{fontWeight: 700}}>
                                    {entry.term}
                                </Typography>
                                {entry.also && entry.also.length > 0 && (
                                    <Typography
                                        component={'span'}
                                        variant={'body2'}
                                        color={'text.secondary'}>
                                        {t('help.glossary.also')} {entry.also.join(', ')}
                                    </Typography>
                                )}
                            </Stack>
                            <Typography component={'dd'} sx={{m: 0, mt: 0.25, lineHeight: 1.55}}>
                                <Rich text={entry.text} />
                            </Typography>
                        </Box>
                    ))}
                </Box>
            </Sheet>
        </Stack>
    )
}

function FaqPage({content}: {content: HelpContent}) {
    const {t} = useTranslation()
    return (
        <Sheet>
            {FAQ_IDS.map(id => (
                <Box
                    key={id}
                    id={id}
                    sx={{
                        py: 1.75,
                        borderBottom: 1,
                        borderColor: 'divider',
                        scrollMarginTop: 96,
                        '&:last-of-type': {border: 0},
                    }}>
                    <Typography variant={'h2'} sx={{fontSize: '1.0625rem'}}>
                        {content.faq[id].question}
                    </Typography>
                    <Typography sx={{mt: 0.5, lineHeight: 1.55}}>
                        <Rich text={content.faq[id].answer} />
                    </Typography>
                    <Typography variant={'body2'} sx={{mt: 0.5}}>
                        <HelpLink slug={FAQ_SEE[id]}>{t('help.faq.more')}</HelpLink>
                    </Typography>
                </Box>
            ))}
        </Sheet>
    )
}

/** Der Inhalt eines Eintrags ohne Seitenkopf – so zeigt ihn auch die Schublade. */
export function EntryBody({entry, content}: {entry: Entry; content: HelpContent}) {
    switch (entry.kind) {
        case 'guide':
            return <GuideEntry id={entry.id} content={content} />
        case 'role':
            return <RoleEntry id={entry.id} content={content} />
        case 'concept':
            return <ConceptEntry id={entry.id} content={content} />
        case 'checklist':
            return <ChecklistEntry id={entry.id} content={content} />
        case 'page':
            switch (entry.id) {
                case 'trouble':
                    return <TroublePage content={content} />
                case 'emergency-card':
                    return <EmergencyCard content={content} />
                case 'checklists':
                    return <ChecklistsPage content={content} />
                case 'glossary':
                    return <GlossaryPage content={content} />
                case 'faq':
                    return <FaqPage content={content} />
            }
    }
}

function EntryPage({entry, content}: {entry: Entry; content: HelpContent}) {
    const {t} = useTranslation()
    const pageHead = usePageHead()
    const head = entryHead(entry, content, pageHead)
    const hash = useLocation({select: location => location.hash})
    useEffect(() => {
        if (!hash) return
        document.getElementById(decodeURIComponent(hash))?.scrollIntoView({block: 'start'})
    }, [hash, entry])

    const crumbs: Crumb[] = [{label: t('help.title'), link: {to: '/help'}}]
    if (entry.kind === 'guide') crumbs.push({label: content.groups[GUIDES[entry.id].group].title})
    if (entry.kind === 'role') crumbs.push({label: t('help.home.iAm')})
    if (entry.kind === 'concept') crumbs.push({label: t('help.home.understand')})
    if (entry.kind === 'checklist')
        crumbs.push({
            label: t('help.pages.checklists.title'),
            link: {to: '/help/$topic', params: {topic: 'checklists'}},
        })
    if (entry.kind === 'page' && entry.id === 'emergency-card')
        crumbs.push({
            label: t('help.pages.trouble.title'),
            link: {to: '/help/$topic', params: {topic: 'trouble'}},
        })
    crumbs.push({label: head.title})

    return (
        <Box
            sx={{
                maxWidth: READING_WIDTH,
                mx: 'auto',
                width: '100%',
                minWidth: 0,
                overflowWrap: 'anywhere',
            }}>
            <PageHeader
                title={head.title}
                subtitle={head.summary}
                breadcrumbs={crumbs}
                meta={
                    entry.kind === 'role' && !ROLES[entry.id].account ? (
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {t('help.role.noAccount')}
                        </Typography>
                    ) : undefined
                }
            />
            <EntryBody entry={entry} content={content} />
        </Box>
    )
}

export default function HelpCenter() {
    const {t} = useTranslation()
    const {topic} = useParams({strict: false})
    const help = useHelp()
    if (help.status === 'loading') return <LoadingState />
    if (help.status === 'error')
        return <ErrorState message={t('help.loadError')} onRetry={help.retry} />
    if (topic === undefined) return <Home content={help.content} index={help.index} />
    const entry = entryOf(topic)
    if (entry === null)
        return (
            <EmptyState
                title={t('help.notFound')}
                action={
                    <ButtonLink to={'/help'} variant={'contained'}>
                        {t('help.all')}
                    </ButtonLink>
                }
            />
        )
    // Frühere Adressen der Hilfe führen weiter zu ihrem Nachfolger.
    if (slugOf(entry) !== topic)
        return <Navigate to={'/help/$topic'} params={{topic: slugOf(entry)}} replace />
    return <EntryPage key={topic} entry={entry} content={help.content} />
}
