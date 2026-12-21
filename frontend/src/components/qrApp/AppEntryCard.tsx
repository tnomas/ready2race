import {Box, Card, CardActionArea, Chip, Stack, Typography} from '@mui/material'
import ChevronRightIcon from '@mui/icons-material/ChevronRight'
import {ReactElement, ReactNode} from 'react'
import {primaryTextColor} from '../../theme/themeColors.ts'

type Props = {
    /** Symbol links; ohne Symbol beginnt die Zeile mit dem Titel. */
    icon?: ReactElement
    title: string
    /** Nebenangabe unter dem Titel, etwa der Posten-Typ oder das Datum. */
    description?: ReactNode
    /** Kleine Marke rechts, etwa „Zuletzt hier". */
    badge?: string
    /** Hebt den Eintrag mit einem kräftigen Rahmen hervor (zuletzt genutzter Posten). */
    highlighted?: boolean
    /** Nicht wählbar (etwa: Person trägt schon ein Band); die Zeile bleibt lesbar stehen. */
    disabled?: boolean
    onClick: () => void
}

/**
 * Die Auswahl-Zeile der Helfer-App: führt zu einem Arbeitsplatz (Posten, Leitstand, Dashboard)
 * oder wählt etwas aus einer Liste (Veranstaltung, Person, Modus). Eine ganze Zeile als
 * Trefferfläche, mindestens 72 px hoch, damit sie mit nassen Fingern und Handschuhen sicher
 * getroffen wird. Symbol links, Titel in 600, Nebenangabe darunter, Pfeil rechts – so sehen alle
 * Einträge gleich aus, egal von welcher Seite sie kommen.
 */
const AppEntryCard = ({icon, title, description, badge, highlighted, disabled, onClick}: Props) => (
    <Card
        variant="outlined"
        sx={{
            width: 1,
            flexShrink: 0,
            ...(highlighted ? {borderWidth: 2, borderColor: 'primary.main'} : {}),
            opacity: disabled ? 0.6 : 1,
        }}>
        <CardActionArea
            onClick={onClick}
            disabled={disabled}
            className="cursor-pointer"
            sx={{
                minHeight: 72,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-start',
                gap: 2,
                px: 2,
                py: 1.5,
                textAlign: 'left',
            }}>
            {icon && (
                <Box
                    aria-hidden
                    sx={{
                        display: 'flex',
                        color: primaryTextColor,
                        '& svg': {fontSize: 32},
                        flexShrink: 0,
                    }}>
                    {icon}
                </Box>
            )}
            <Stack sx={{flex: 1, minWidth: 0}}>
                <Typography
                    variant="h6"
                    component="span"
                    color="text.primary"
                    sx={{lineHeight: 1.3, overflowWrap: 'anywhere'}}>
                    {title}
                </Typography>
                {description && (
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        component="span"
                        sx={{overflowWrap: 'anywhere'}}>
                        {description}
                    </Typography>
                )}
            </Stack>
            {badge && (
                <Chip
                    size="small"
                    color={disabled ? 'default' : 'primary'}
                    label={badge}
                    sx={{flexShrink: 0}}
                />
            )}
            {!disabled && <ChevronRightIcon sx={{color: 'text.secondary', flexShrink: 0}} />}
        </CardActionArea>
    </Card>
)

export default AppEntryCard
