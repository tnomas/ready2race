import {shortScreen} from '../../theme/compactViewport'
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
 * öffentlichen Seiten (`PublicAppBar`, dort stehen Logo, Sprache und Anmelden): Der Zurück-Knopf steht neben dem Titel. Datum und Ort nutzen mobil die ganze Breite.
 */
const PublicPageHeader = ({back, overline, title, meta}: Props) => (
    <Box
        component="header"
        sx={{
            mb: {xs: 1.5, sm: 2},
            display: 'grid',
            gridTemplateColumns: back ? '44px minmax(0,1fr)' : 'minmax(0,1fr)',
            columnGap: 1,
            rowGap: 1,
            [shortScreen]: {rowGap: 0.25, mb: 1},
            alignItems: 'center',
            overflowWrap: 'anywhere',
        }}>
        {back && (
            <Box
                sx={{
                    alignSelf: overline ? 'start' : 'center',
                    '& .MuiIconButton-root': {width: 44, height: 44},
                }}>
                {back}
            </Box>
        )}
        <Stack sx={{minWidth: 0}}>
            {overline && (
                <Typography
                    variant="body2"
                    sx={{fontWeight: 600, color: theme => primaryTextColor(theme)}}>
                    {overline}
                </Typography>
            )}
            <Typography
                variant={'h1'}
                sx={{
                    fontSize: {xs: '1.375rem', sm: '1.75rem'},
                    fontWeight: 700,
                    [shortScreen]: {fontSize: '1.375rem'},
                    letterSpacing: '-0.01em',
                    overflowWrap: 'anywhere',
                }}>
                {title}
            </Typography>
        </Stack>
        {meta && (
            <Box
                sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    columnGap: 2,
                    rowGap: 0.5,
                    gridColumn: {xs: '1 / -1', sm: back ? '2 / -1' : '1 / -1'},
                    minWidth: 0,
                    color: 'text.secondary',
                }}>
                {meta}
            </Box>
        )}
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
