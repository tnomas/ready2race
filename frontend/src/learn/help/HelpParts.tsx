import {Fragment, ReactNode} from 'react'
import {alpha, Box, Stack, Typography, useMediaQuery, useTheme} from '@mui/material'
import {LevelMark} from '@components/ui'
import type {ConceptBlock, DiagramTexts} from './content/types.ts'
import type {DiagramId} from './catalog.ts'
import {useLabel} from './useHelp.ts'
import {primaryTextColor, statusTextColor} from '../../theme/themeColors.ts'

/**
 * Bausteine des Hilfe-Zentrums (ADR-0136): Text mit Bezeichnungen der Oberfläche, Schrittfolgen mit
 * Startnummern-Schild und die Schaubilder. Alles zeichnet im Theme der Verwaltung (ADR-0134), hell und dunkel.
 */

const TOKEN = /\[\[([^\]]+)\]\]/g

/** Ein Hilfetext; `[[schlüssel]]` wird zur Bezeichnung der Oberfläche, leicht hervorgehoben. */
export function Rich({text}: {text: string}) {
    const label = useLabel()
    const parts = text.split(TOKEN)
    return (
        <>
            {parts.map((part, index) =>
                index % 2 === 1 ? (
                    <Box key={index} component={'span'} sx={{fontWeight: 600}}>
                        {label(part)}
                    </Box>
                ) : (
                    <Fragment key={index}>{part}</Fragment>
                ),
            )}
        </>
    )
}

/** Das Schild eines Schritts: gezeichnet wie eine Startnummer am Boot. */
function Bib({n}: {n: number}) {
    return (
        <Box
            aria-hidden
            sx={{
                width: 30,
                height: 30,
                flexShrink: 0,
                display: 'grid',
                placeItems: 'center',
                border: 2,
                borderColor: 'text.primary',
                borderRadius: 0.75,
                bgcolor: 'background.paper',
                fontWeight: 800,
                fontSize: 15,
                lineHeight: 1,
                fontVariantNumeric: 'tabular-nums',
                '@media print': {width: 22, height: 22, fontSize: 12, borderWidth: 1.5},
            }}>
            {n}
        </Box>
    )
}

/** Eine Schrittfolge. Die Zahl steht für Vorleser am Listenelement (`ol`), das Schild ist Zierde. */
export function Steps({steps}: {steps: string[]}) {
    return (
        <Box component={'ol'} sx={{listStyle: 'none', p: 0, m: 0}}>
            {steps.map((step, index) => (
                <Box
                    component={'li'}
                    key={index}
                    sx={{
                        display: 'flex',
                        gap: 1.75,
                        alignItems: 'flex-start',
                        py: 1,
                        breakInside: 'avoid',
                    }}>
                    <Bib n={index + 1} />
                    <Typography sx={{pt: 0.375, lineHeight: 1.55}}>
                        <Rich text={step} />
                    </Typography>
                </Box>
            ))}
        </Box>
    )
}

export function Bullets({items}: {items: string[]}) {
    return (
        <Box
            component={'ul'}
            sx={{
                m: 0,
                pl: 2.5,
                '& li': {mb: 0.75, pl: 0.5, lineHeight: 1.55},
                '& li::marker': {color: 'text.secondary'},
            }}>
            {items.map((item, index) => (
                <li key={index}>
                    <Rich text={item} />
                </li>
            ))}
        </Box>
    )
}

/** Tabelle, die unter `sm` zu Blöcken je Zeile wird: erste Spalte als Kopf, die übrigen darunter. */
export function HelpTable({head, rows}: {head: string[]; rows: string[][]}) {
    return (
        <Box
            component={'table'}
            sx={{
                width: '100%',
                borderCollapse: 'collapse',
                fontSize: 'body2.fontSize',
                '& th, & td': {
                    textAlign: 'left',
                    verticalAlign: 'top',
                    py: 1,
                    pr: 2,
                    borderBottom: '1px solid',
                    borderBottomColor: 'divider',
                    lineHeight: 1.5,
                },
                '& thead th': {color: 'text.secondary', fontWeight: 500},
                '& thead': {display: {xs: 'none', sm: 'table-header-group'}},
                '& tbody tr': {display: {xs: 'block', sm: 'table-row'}, breakInside: 'avoid'},
                '& tbody th, & tbody td': {display: {xs: 'block', sm: 'table-cell'}},
                '& tbody th': {fontWeight: 600},
                '& tbody th, & tbody td:not(:last-child)': {
                    borderBottomWidth: {xs: 0, sm: 1},
                    pb: {xs: 0, sm: 1},
                },
                '@media print': {
                    '& thead': {display: 'table-header-group'},
                    '& tbody tr': {display: 'table-row'},
                    '& tbody th, & tbody td': {display: 'table-cell', borderBottomWidth: 1, pb: 1},
                },
            }}>
            <thead>
                <tr>
                    {head.map((cell, index) => (
                        <th key={index} scope={'col'}>
                            {cell}
                        </th>
                    ))}
                </tr>
            </thead>
            <tbody>
                {rows.map((row, r) => (
                    <tr key={r}>
                        {row.map((cell, c) =>
                            c === 0 ? (
                                <th key={c} scope={'row'}>
                                    <Rich text={cell} />
                                </th>
                            ) : (
                                <td key={c}>
                                    <Rich text={cell} />
                                </td>
                            ),
                        )}
                    </tr>
                ))}
            </tbody>
        </Box>
    )
}

export function Blocks({blocks}: {blocks: ConceptBlock[]}) {
    return (
        <Stack spacing={4}>
            {blocks.map((block, index) => (
                <Stack key={index} spacing={1.5} component={'section'}>
                    {block.heading && (
                        <Typography variant={'h2'} sx={{fontSize: '1.25rem'}}>
                            {block.heading}
                        </Typography>
                    )}
                    {block.table && <HelpTable {...block.table} />}
                    {block.list && <Bullets items={block.list} />}
                    {block.paragraphs?.map((paragraph, p) => (
                        <Typography key={p} sx={{lineHeight: 1.6}}>
                            <Rich text={paragraph} />
                        </Typography>
                    ))}
                </Stack>
            ))}
        </Stack>
    )
}

// ---------------------------------------------------------------------------------------------
// Schaubilder
// ---------------------------------------------------------------------------------------------

function Figure({caption, children}: {caption: string; children: ReactNode}) {
    return (
        <Box component={'figure'} sx={{m: 0, breakInside: 'avoid'}}>
            {children}
            <Typography
                component={'figcaption'}
                variant={'body2'}
                color={'text.secondary'}
                sx={{mt: 1.25}}>
                {caption}
            </Typography>
        </Box>
    )
}

function LevelBox({
    level,
    texts,
    children,
}: {
    level: 'platform' | 'organizer' | 'event'
    texts: DiagramTexts['levels']['platform']
    children?: ReactNode
}) {
    const innermost = level === 'event'
    return (
        <Box
            sx={theme => ({
                border: innermost ? 2 : 1.5,
                borderColor: innermost ? primaryTextColor(theme) : 'text.secondary',
                borderRadius: 1.5,
                p: {xs: 1.5, sm: 2},
                bgcolor: innermost ? alpha(theme.palette.primary.main, 0.08) : 'background.paper',
            })}>
            <Stack direction={'row'} spacing={1} alignItems={'center'} flexWrap={'wrap'} useFlexGap>
                <LevelMark level={level} size={18} />
                <Typography sx={{fontWeight: 700}}>{texts.name}</Typography>
                <Typography variant={'body2'} color={'text.secondary'}>
                    {texts.who}
                </Typography>
            </Stack>
            <Typography variant={'body2'} sx={{mt: 0.75, mb: children ? 1.5 : 0, lineHeight: 1.6}}>
                {texts.items.join(' · ')}
            </Typography>
            {children}
        </Box>
    )
}

function LevelsDiagram({texts}: {texts: DiagramTexts['levels']}) {
    return (
        <Figure caption={texts.caption}>
            <LevelBox level={'platform'} texts={texts.platform}>
                <LevelBox level={'organizer'} texts={texts.organizer}>
                    <LevelBox level={'event'} texts={texts.event} />
                </LevelBox>
            </LevelBox>
        </Figure>
    )
}

function ScopesDiagram({texts}: {texts: DiagramTexts['scopes']}) {
    const levels = ['event', 'organizer', 'platform'] as const
    return (
        <Figure caption={texts.caption}>
            <Stack spacing={1}>
                {texts.rows.map((row, index) => (
                    <Box
                        key={index}
                        sx={theme => ({
                            width: {xs: '100%', sm: `${52 + index * 24}%`},
                            border: 1.5,
                            borderColor: 'text.secondary',
                            borderLeftWidth: 6,
                            borderLeftColor: primaryTextColor(theme),
                            borderRadius: 1,
                            px: 1.5,
                            py: 1,
                            bgcolor: 'background.paper',
                        })}>
                        <Stack direction={'row'} spacing={1} alignItems={'center'}>
                            <LevelMark level={levels[index] ?? 'event'} />
                            <Typography sx={{fontWeight: 600}}>{row.where}</Typography>
                        </Stack>
                        <Typography variant={'body2'} color={'text.secondary'}>
                            {row.reach}
                        </Typography>
                    </Box>
                ))}
            </Stack>
        </Figure>
    )
}

function LifecycleDiagram({texts}: {texts: DiagramTexts['lifecycle']}) {
    return (
        <Figure caption={texts.caption}>
            <Box
                component={'ol'}
                sx={{
                    listStyle: 'none',
                    p: 0,
                    m: 0,
                    display: 'grid',
                    gridTemplateColumns: {xs: '1fr', md: `repeat(${texts.phases.length}, 1fr)`},
                    gap: {xs: 0, md: 0},
                }}>
                {texts.phases.map((phase, index) => {
                    const raceDay = index === 3
                    return (
                        <Box
                            component={'li'}
                            key={index}
                            sx={theme => ({
                                position: 'relative',
                                borderTop: 4,
                                borderColor: raceDay ? primaryTextColor(theme) : 'text.secondary',
                                bgcolor: raceDay
                                    ? alpha(theme.palette.primary.main, 0.08)
                                    : 'background.paper',
                                px: 1.5,
                                py: 1.25,
                                borderRight: {md: index < texts.phases.length - 1 ? 1 : 0},
                                borderRightColor: {md: 'divider'},
                                borderBottom: {xs: 1, md: 0},
                                borderBottomColor: {xs: 'divider'},
                                display: {xs: 'flex', md: 'block'},
                                gap: 1.5,
                                alignItems: 'baseline',
                            })}>
                            <Typography
                                sx={{fontWeight: 700, minWidth: {xs: 118, md: 0}, flexShrink: 0}}>
                                <Box
                                    component={'span'}
                                    sx={{
                                        color: 'text.secondary',
                                        fontVariantNumeric: 'tabular-nums',
                                    }}>
                                    {index + 1}{' '}
                                </Box>
                                {phase.name}
                            </Typography>
                            <Typography variant={'body2'} color={'text.secondary'}>
                                {phase.items.join(' · ')}
                            </Typography>
                        </Box>
                    )
                })}
            </Box>
        </Figure>
    )
}

type Node = {x: number; y: number; w: number; label: string; tone?: 'active' | 'side'}
type Edge = {
    from: [number, number]
    to: [number, number]
    label: string
    at: [number, number]
    anchor?: 'start' | 'middle' | 'end'
    dashed?: boolean
}

const NODE_H = 40

/** Der Weg eines Laufs als Zustandsbild; unter `sm` hochkant, damit die Schrift lesbar bleibt. */
function MatchStatesDiagram({texts}: {texts: DiagramTexts['matchStates']}) {
    const theme = useTheme()
    const wide = useMediaQuery(theme.breakpoints.up('sm'))
    const ink = theme.palette.text.primary
    const soft = theme.palette.text.secondary
    const accent = primaryTextColor(theme)
    const warn = statusTextColor(theme, 'warning')

    const nodes: Node[] = wide
        ? [
              {x: 4, y: 20, w: 132, label: texts.planned},
              {x: 196, y: 20, w: 148, label: texts.preparing, tone: 'active'},
              {x: 404, y: 20, w: 112, label: texts.running, tone: 'active'},
              {x: 576, y: 20, w: 120, label: texts.finished},
              {x: 404, y: 130, w: 112, label: texts.clarification, tone: 'side'},
          ]
        : [
              {x: 20, y: 8, w: 170, label: texts.planned},
              {x: 20, y: 98, w: 170, label: texts.preparing, tone: 'active'},
              {x: 20, y: 188, w: 170, label: texts.running, tone: 'active'},
              {x: 20, y: 368, w: 170, label: texts.finished},
              {x: 130, y: 278, w: 170, label: texts.clarification, tone: 'side'},
          ]
    const edges: Edge[] = wide
        ? [
              {from: [136, 40], to: [196, 40], label: texts.call, at: [166, 12]},
              {from: [344, 40], to: [404, 40], label: texts.start, at: [374, 12]},
              {from: [516, 40], to: [576, 40], label: texts.finish, at: [546, 12]},
              {
                  from: [460, 60],
                  to: [460, 130],
                  label: texts.clarify,
                  at: [452, 100],
                  anchor: 'end',
                  dashed: true,
              },
              {
                  from: [516, 150],
                  to: [636, 60],
                  label: texts.resolve,
                  at: [592, 124],
                  anchor: 'start',
                  dashed: true,
              },
          ]
        : [
              {from: [105, 48], to: [105, 98], label: texts.call, at: [115, 78], anchor: 'start'},
              {
                  from: [105, 138],
                  to: [105, 188],
                  label: texts.start,
                  at: [115, 168],
                  anchor: 'start',
              },
              {from: [70, 228], to: [70, 368], label: texts.finish, at: [62, 300], anchor: 'end'},
              {
                  from: [165, 228],
                  to: [215, 278],
                  label: texts.clarify,
                  at: [225, 258],
                  anchor: 'start',
                  dashed: true,
              },
              {
                  from: [215, 318],
                  to: [150, 368],
                  label: texts.resolve,
                  at: [200, 352],
                  anchor: 'start',
                  dashed: true,
              },
          ]
    const [width, height] = wide ? [700, 190] : [320, 416]
    const desc = [
        `${texts.planned} → ${texts.preparing} (${texts.call})`,
        `${texts.preparing} → ${texts.running} (${texts.start})`,
        `${texts.running} → ${texts.finished} (${texts.finish})`,
        `${texts.running} → ${texts.clarification} (${texts.clarify})`,
        `${texts.clarification} → ${texts.finished} (${texts.resolve})`,
    ].join('; ')

    return (
        <Figure caption={texts.caption}>
            <svg
                viewBox={`0 0 ${width} ${height}`}
                role={'img'}
                aria-label={desc}
                style={{
                    width: '100%',
                    maxWidth: wide ? 700 : 340,
                    height: 'auto',
                    display: 'block',
                }}>
                <defs>
                    <marker
                        id={'help-arrow'}
                        viewBox={'0 0 10 10'}
                        refX={9}
                        refY={5}
                        markerWidth={7}
                        markerHeight={7}
                        orient={'auto-start-reverse'}>
                        <path d={'M0 0 L10 5 L0 10 z'} fill={soft} />
                    </marker>
                </defs>
                {edges.map((edge, index) => (
                    <g key={index}>
                        <line
                            x1={edge.from[0]}
                            y1={edge.from[1]}
                            x2={edge.to[0]}
                            y2={edge.to[1]}
                            stroke={soft}
                            strokeWidth={1.5}
                            strokeDasharray={edge.dashed ? '5 4' : undefined}
                            markerEnd={'url(#help-arrow)'}
                        />
                        <text
                            x={edge.at[0]}
                            y={edge.at[1]}
                            textAnchor={edge.anchor ?? 'middle'}
                            fontSize={12}
                            fill={soft}>
                            {edge.label}
                        </text>
                    </g>
                ))}
                {nodes.map((node, index) => {
                    const stroke =
                        node.tone === 'active' ? accent : node.tone === 'side' ? warn : ink
                    return (
                        <g key={index}>
                            <rect
                                x={node.x}
                                y={node.y}
                                width={node.w}
                                height={NODE_H}
                                rx={6}
                                fill={
                                    node.tone === 'active'
                                        ? alpha(theme.palette.primary.main, 0.1)
                                        : theme.palette.background.paper
                                }
                                stroke={stroke}
                                strokeWidth={node.tone ? 2 : 1.5}
                                strokeDasharray={node.tone === 'side' ? '5 4' : undefined}
                            />
                            <text
                                x={node.x + node.w / 2}
                                y={node.y + NODE_H / 2 + 5}
                                textAnchor={'middle'}
                                fontSize={14}
                                fontWeight={600}
                                fill={ink}>
                                {node.label}
                            </text>
                        </g>
                    )
                })}
            </svg>
        </Figure>
    )
}

export function Diagram({id, texts}: {id: DiagramId; texts: DiagramTexts}) {
    switch (id) {
        case 'levels':
            return <LevelsDiagram texts={texts.levels} />
        case 'scopes':
            return <ScopesDiagram texts={texts.scopes} />
        case 'lifecycle':
            return <LifecycleDiagram texts={texts.lifecycle} />
        case 'matchStates':
            return <MatchStatesDiagram texts={texts.matchStates} />
    }
}
