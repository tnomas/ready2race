import {Chip, SxProps, Theme} from '@mui/material'
import {ScienceOutlined} from '@mui/icons-material'
import {useTranslation} from 'react-i18next'

/**
 * Die eine Kennzeichnung einer Testveranstaltung (ADR-0135): Kopfleiste, Startseite der Veranstaltung,
 * Veranstaltungsliste und Umschalter zeigen denselben Baustein.
 */
export const TestEventChip = ({sx}: {sx?: SxProps<Theme>}) => {
    const {t} = useTranslation()
    return (
        <Chip
            size={'small'}
            color={'warning'}
            icon={<ScienceOutlined />}
            label={t('testEvent.chip')}
            sx={sx}
        />
    )
}
