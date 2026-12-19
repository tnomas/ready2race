import {useId} from 'react'
import {Stack, ToggleButton, ToggleButtonGroup, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {ALL_CATEGORIES} from './competitionListLogic.ts'

/**
 * Auswahl der Wettkampfkategorie über den Wettkampflisten des Meldeformulars. Erscheint nur,
 * wenn es mehr als eine Kategorie gibt (Wettkämpfe ohne Kategorie zählen als eigene).
 */
export const RegistrationCategoryFilter = (props: {
    categories: Array<string | undefined>
    value: string
    onChange: (category: string) => void
}) => {
    const {t} = useTranslation()
    const labelId = useId()
    const distinct = new Set(props.categories)
    if (distinct.size <= 1) return null
    return (
        <Stack
            direction={{xs: 'column', sm: 'row'}}
            spacing={1}
            alignItems={{xs: 'flex-start', sm: 'center'}}>
            <Typography variant={'body2'} color={'text.secondary'} id={labelId}>
                {t('event.competition.category.category')}
            </Typography>
            <ToggleButtonGroup
                size={'small'}
                value={props.value}
                exclusive
                aria-labelledby={labelId}
                onChange={(_, next: string | null) => {
                    if (next !== null) props.onChange(next)
                }}
                sx={{
                    flexWrap: 'wrap',
                    gap: 0.5,
                    '& .MuiToggleButton-root': {
                        minWidth: {xs: '70px', sm: 'auto'},
                        cursor: 'pointer',
                    },
                }}>
                <ToggleButton value={ALL_CATEGORIES}>{t('common.all')}</ToggleButton>
                {Array.from(distinct)
                    .filter((category): category is string => category !== undefined)
                    .map(category => (
                        <ToggleButton key={category} value={category}>
                            {category}
                        </ToggleButton>
                    ))}
            </ToggleButtonGroup>
        </Stack>
    )
}
