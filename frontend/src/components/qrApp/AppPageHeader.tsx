import {Box, IconButton, Stack, Tooltip, Typography} from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import SettingsIcon from '@mui/icons-material/Settings'
import HelpOutlineIcon from '@mui/icons-material/HelpOutline'
import {ReactNode} from 'react'
import {useNavigate} from '@tanstack/react-router'
import {useTranslation} from 'react-i18next'

type Props = {
    /** Der Seitentitel – das eine `h1` der Seite. */
    title: string
    /** Meist der Name der Veranstaltung — damit auf jeder Seite steht, wofür man gerade arbeitet. */
    subtitle?: string
    /** Zurück-Pfeil links vom Titel. */
    onBack?: () => void
    /** Zeigt rechts das Zahnrad zu den Einstellungen – und davor das Fragezeichen zur Hilfe. */
    settings?: boolean
    /** Zeigt das Fragezeichen auch ohne Zahnrad (Seiten vor der Anmeldung, Sackgassen). */
    help?: boolean
    /** Weitere Aktionen rechts, vor dem Zahnrad. */
    actions?: ReactNode
    /** Zusätzliche Zeile unter dem Titel, etwa der Modus-Chip. */
    children?: ReactNode
}

/**
 * Der Kopf jeder Seite der Helfer-App: Zurück links, Titel linksbündig als einziges `h1`,
 * Aktionen rechts. Der Zurück-Pfeil ist nötig, weil die installierte App keine Browser-Leiste
 * hat; das Zahnrad ist der einzige Weg zu allem, was nicht in den Ablauf gehört, das Fragezeichen
 * daneben der Weg zur Hilfe (`/app/hilfe`).
 *
 * Das Gegenstück der Verwaltung ist `PageHeader` aus `@components/ui`; dessen Breadcrumbs gehören
 * in den Rahmen der Verwaltung, den die App nicht hat.
 */
const AppPageHeader = ({title, subtitle, onBack, settings, help, actions, children}: Props) => {
    const {t} = useTranslation()
    const navigate = useNavigate()
    return (
        <Stack component="header" spacing={1} sx={{width: 1, mb: 1}}>
            <Stack direction="row" spacing={1} sx={{width: 1, alignItems: 'flex-start'}}>
                {onBack && (
                    <Tooltip title={t('common.back')}>
                        <IconButton
                            onClick={onBack}
                            aria-label={t('common.back')}
                            edge="start"
                            className="cursor-pointer"
                            sx={{flexShrink: 0}}>
                            <ArrowBackIcon />
                        </IconButton>
                    </Tooltip>
                )}
                <Box sx={{flex: 1, minWidth: 0}}>
                    {/* Kein `noWrap`: eine lange Veranstaltungs- oder Postenbezeichnung soll auf eine
                        zweite Zeile umbrechen statt mit „…“ abgeschnitten zu werden (Spezifikation
                        §11). `overflowWrap: 'anywhere'` bricht dabei auch mitten in einem langen Wort
                        ohne Leerzeichen um. Die Mindesthöhe hält eine einzeilige Überschrift auf
                        der Mitte der 48 px hohen Symbolknöpfe links und rechts. */}
                    <Typography
                        variant="h1"
                        sx={{
                            minHeight: 48,
                            display: 'flex',
                            alignItems: 'center',
                            overflowWrap: 'anywhere',
                        }}>
                        {title}
                    </Typography>
                    {subtitle && (
                        <Typography
                            variant="body2"
                            color="text.secondary"
                            sx={{overflowWrap: 'anywhere'}}>
                            {subtitle}
                        </Typography>
                    )}
                </Box>
                {(actions || settings || help) && (
                    <Stack direction="row" spacing={0.5} sx={{flexShrink: 0, alignItems: 'center'}}>
                        {actions}
                        {(settings || help) && (
                            <Tooltip title={t('app.help.open')}>
                                <IconButton
                                    onClick={() => void navigate({to: '/app/hilfe'})}
                                    aria-label={t('app.help.open')}
                                    edge={settings ? false : 'end'}
                                    className="cursor-pointer">
                                    <HelpOutlineIcon />
                                </IconButton>
                            </Tooltip>
                        )}
                        {settings && (
                            <Tooltip title={t('app.header.settings')}>
                                <IconButton
                                    onClick={() => void navigate({to: '/app/einstellungen'})}
                                    aria-label={t('app.header.settings')}
                                    edge="end"
                                    className="cursor-pointer">
                                    <SettingsIcon />
                                </IconButton>
                            </Tooltip>
                        )}
                    </Stack>
                )}
            </Stack>
            {children}
        </Stack>
    )
}

export default AppPageHeader
