/** Gleiche Aktionszeile an Seiten, Abschnitten und Tabellen. */
export const headerActions = {
    minWidth: 0,
    maxWidth: '100%',
    width: {xs: '100%', sm: 'auto'},
    '&:empty': {display: 'none'},
    '& > *': {minWidth: 0, maxWidth: '100%'},
    '& > .MuiButton-root': {
        flex: {xs: '1 1 auto', sm: '0 1 auto'},
        minHeight: 44,
        overflowWrap: 'anywhere',
    },
} as const
