import {Chip, SxProps, Theme} from '@mui/material'
import {ScienceOutlined} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'

/**
 * Die eine Kennzeichnung einer Testveranstaltung (ADR-0135): Kopfleiste, Startseite der Veranstaltung,
 * Veranstaltungsliste und Umschalter zeigen denselben Baustein.
 */
export const TestEventChip = ({sx, compact = false}: {sx?: SxProps<Theme>; compact?: boolean}) => {
    const {t} = useTranslation()
    return (
        <Chip
            component="span"
            size={'small'}
            color={'warning'}
            icon={compact ? undefined : <ScienceOutlined />}
            label={compact ? t('testEvent.shortLabel') : t('testEvent.chip')}
            title={t('testEvent.chip')}
            sx={sx}
        />
    )
}
