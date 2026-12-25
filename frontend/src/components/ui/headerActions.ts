/** Gleiche Aktionszeile an Seiten, Abschnitten und Tabellen. */
export const headerActions = {
    minWidth: 0,
    maxWidth: '100%',
    alignItems: 'center',
    justifyContent: {xs: 'flex-start', sm: 'flex-end'},
    '& > .MuiStack-root': {flexWrap: 'wrap', rowGap: 1},
    '& .MuiButton-root': {
        maxWidth: '100%',
        whiteSpace: 'normal',
        overflowWrap: 'anywhere',
        minHeight: 44,
    },
    width: {xs: '100%', sm: 'auto'},
    '&:empty': {display: 'none'},
    '& > *': {minWidth: 0, maxWidth: '100%'},
    '& > .MuiButton-root': {
        flex: {xs: '1 1 auto', sm: '0 1 auto'},
    },
} as const
