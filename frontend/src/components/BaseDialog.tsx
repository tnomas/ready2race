import {Dialog, DialogProps, IconButton, useMediaQuery, useTheme} from '@mui/material'
import {Close} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'

export type BaseDialogProps = Omit<DialogProps, 'onClose'> & {
    onClose: () => void
    noTopRightClose?: boolean
    /**
     * Auf Handybreite oder im niedrigen Querformat als Vollbild öffnen (Standard `true`). Ein ausdrückliches `fullScreen`
     * gewinnt immer; `false` hier hält kleine Rückfragen als schwebendes Fenster.
     */
    mobileFullScreen?: boolean
}

const BaseDialog = ({
    className,
    onClose,
    children,
    noTopRightClose,
    mobileFullScreen = true,
    fullScreen,
    sx,
    ...props
}: BaseDialogProps) => {
    const {t} = useTranslation()
    const theme = useTheme()
    // noSsr: sonst liefert der erste Render `false`, und der Dialog springt nach dem Öffnen ins Vollbild.
    const compact = useMediaQuery(
        `${theme.breakpoints.down('sm')}, (max-height: 480px) and (max-width: 960px)`,
        {noSsr: true},
    )

    return (
        <Dialog
            scroll={'paper'}
            fullWidth
            fullScreen={fullScreen ?? (mobileFullScreen && compact)}
            {...props}
            sx={[
                // Lange Titel laufen nicht unter den Schließen-Knopf.
                !noTopRightClose && {
                    '& .MuiDialogTitle-root': {pr: {xs: 7, sm: 8}, overflowWrap: 'anywhere'},
                },
                {
                    '@media (max-height: 480px) and (max-width: 960px)': {
                        '& .MuiDialog-paperFullScreen': {
                            borderRadius: 0,
                            paddingInlineStart: 'env(safe-area-inset-left)',
                            paddingInlineEnd: 'env(safe-area-inset-right)',
                        },
                        '& .MuiDialogTitle-root': {
                            py: 1,
                            pl: 2,
                            minHeight: 52,
                            alignContent: 'center',
                        },
                        '& .MuiDialogContent-root': {px: 2},
                        '& .MuiDialogActions-root': {
                            px: 2,
                            pt: 1,
                            pb: 'max(8px, env(safe-area-inset-bottom))',
                            flexWrap: 'wrap',
                            '& > .MuiButton-root': {minHeight: 44},
                        },
                    },
                },
                ...(Array.isArray(sx) ? sx : [sx]),
            ]}
            className={'ready2race' + (className ? ` ${className}` : '')}
            onClose={(_, reason) => {
                // Ein Klick auf den Hintergrund schließt bewusst nicht (Datenverlustschutz).
                if (reason === 'escapeKeyDown') {
                    onClose()
                }
            }}>
            {!noTopRightClose && (
                <IconButton
                    aria-label={t('common.close')}
                    onClick={onClose}
                    size={'small'}
                    sx={{
                        position: 'absolute',
                        right: {xs: 4, sm: 8},
                        top: {xs: 4, sm: 8},
                        '@media (max-height: 480px) and (max-width: 960px)': {
                            top: 4,
                            right: 'max(4px, env(safe-area-inset-right))',
                        },
                        width: 44,
                        height: 44,
                        cursor: 'pointer',
                    }}>
                    <Close />
                </IconButton>
            )}
            {children}
        </Dialog>
    )
}

export default BaseDialog
