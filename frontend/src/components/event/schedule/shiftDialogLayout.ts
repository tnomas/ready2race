export const shiftDialogLayout = {
    '& .MuiDialog-paper > form': {display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1},
    '& .MuiDialogActions-root': {
        gap: 1,
        flexWrap: 'wrap',
        '& .MuiButton-root': {
            minHeight: 44,
            maxWidth: '100%',
            overflowWrap: 'anywhere',
            flex: {xs: '1 1 auto', sm: '0 1 auto'},
        },
    },
} as const
