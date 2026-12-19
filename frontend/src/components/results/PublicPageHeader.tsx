import {ReactNode} from 'react'
import {Box, Stack, Typography} from '@mui/material'
import {primaryTextColor} from '../../theme/themeColors.ts'

type Props = {
    /** Zurück-Knopf links oben (`IconButtonLink` bzw. `IconButton` mit `aria-label`). */
    back?: ReactNode
    /** Kleine Zeile über dem Titel, z. B. „Ergebnisse & Live". */
    overline?: string
    /** Das einzige `<h1>` der Seite. */
    title: string
    /** Datum, Ort u. ä. unter dem Titel; bricht auf schmalen Bildschirmen um. */
    meta?: ReactNode
}

/**
 * Seitenkopf der Ergebnisseiten (Auswahl und Ergebnisseite) unter dem gemeinsamen Kopf der
 * öffentlichen Seiten (`PublicAppBar`, dort stehen Logo, Sprache und Anmelden): Zurück und die
 * kleine Zeile in einer Leiste, darunter ein großer, immer sichtbarer Titel. Früher stand der
 * Veranstaltungsname nur ab `sm` mittig in der Leiste – auf dem Telefon, mit dem die meisten
 * Zuschauer per QR-Code kommen, fehlte er ganz.
 */
const PublicPageHeader = ({back, overline, title, meta}: Props) => (
    <Box component={'header'} sx={{mb: {xs: 2, sm: 2.5}}}>
        <Box
            sx={{
                display: 'flex',
                alignItems: 'center',
                minHeight: 48,
                mx: -1,
            }}>
            <Box>{back}</Box>
            {overline && (
                <Typography
                    variant="body2"
                    sx={{
                        flex: 1,
                        minWidth: 0,
                        fontWeight: 600,
                        overflowWrap: 'anywhere',
                        color: theme => primaryTextColor(theme),
                        px: 1,
                    }}>
                    {overline}
                </Typography>
            )}
        </Box>
        <Stack spacing={0.5} sx={{mt: 0.5}}>
            <Typography
                variant={'h1'}
                sx={{
                    fontSize: {xs: '1.375rem', sm: '1.75rem'},
                    fontWeight: 700,
                    letterSpacing: '-0.01em',
                    overflowWrap: 'anywhere',
                }}>
                {title}
            </Typography>
            {meta && (
                <Box
                    sx={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        columnGap: 2,
                        rowGap: 0.5,
                        pt: 0.5,
                        color: 'text.secondary',
                    }}>
                    {meta}
                </Box>
            )}
        </Stack>
    </Box>
)

/** Eine Angabe in der Meta-Zeile: kleines Icon plus Text. */
export const PublicMetaItem = ({icon, children}: {icon: ReactNode; children: ReactNode}) => (
    <Stack
        direction={'row'}
        spacing={0.75}
        sx={{alignItems: 'center', minWidth: 0, '& .MuiSvgIcon-root': {fontSize: 18}}}>
        <Box aria-hidden sx={{display: 'flex', color: 'text.secondary'}}>
            {icon}
        </Box>
        <Typography variant={'body2'} color={'text.secondary'} sx={{overflowWrap: 'anywhere'}}>
            {children}
        </Typography>
    </Stack>
)

export default PublicPageHeader
