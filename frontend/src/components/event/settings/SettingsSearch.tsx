import {useMemo, useState} from 'react'
import {Autocomplete, Box, InputAdornment, TextField, Typography} from '@mui/material'
import SearchRounded from '@mui/icons-material/SearchRounded'
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded'
import {useTranslation} from 'react-i18next'
import {useNavigate, useRouter} from '@tanstack/react-router'
import {useUser} from '@contexts/user/UserContext.ts'
import type {EventSettingsSearch} from '@utils/navigation/searchParams.ts'
import {settingsHitLink} from './settingsSearchLogic.ts'
import {SettingsSearchHit, useSettingsSearch} from './useSettingsSearch.ts'

/**
 * Suchfeld im Kopf der Einstellungsseite (Spec 4.6): findet Einstellungen über Bezeichnung, Satz
 * und Stichwörter in allen Abschnitten, die die Person sieht. Ein Treffer öffnet den Abschnitt mit
 * `?focus=`, die Zeile ist dort hervorgehoben; „… einrichten ↗“ öffnet den Arbeitsplatz in einem
 * eigenen Fenster wie in der Navigation.
 */
const SettingsSearch = ({eventId, carry}: {eventId: string; carry: EventSettingsSearch}) => {
    const {t} = useTranslation()
    const user = useUser()
    const navigate = useNavigate()
    const router = useRouter()
    const search = useSettingsSearch(user)
    const [input, setInput] = useState('')
    // Die Liste nur mit Eingabe: leere Eingabe hat keine Treffer.
    const [popup, setPopup] = useState(false)
    const hits = useMemo(() => search(input), [search, input])

    const open = (hit: SettingsSearchHit) => {
        const link = settingsHitLink(eventId, hit, carry)
        setInput('')
        if (hit.target.kind === 'workplace') {
            window.open(router.buildLocation(link).href, '_blank')
            return
        }
        void navigate(link)
    }

    return (
        <Autocomplete<SettingsSearchHit, false, false, false>
            options={hits}
            value={null}
            inputValue={input}
            onInputChange={(_e, value, reason) => {
                if (reason === 'reset') return
                setInput(value)
                setPopup(true)
            }}
            onChange={(_e, hit) => {
                if (hit) open(hit)
            }}
            filterOptions={x => x}
            getOptionLabel={h => h.label}
            getOptionKey={h => h.id}
            isOptionEqualToValue={(a, b) => a.id === b.id}
            noOptionsText={t('settings.search.noResults')}
            open={popup && input.trim() !== ''}
            onOpen={() => setPopup(true)}
            onClose={() => setPopup(false)}
            forcePopupIcon={false}
            autoHighlight
            blurOnSelect
            clearOnBlur={false}
            size={'small'}
            sx={{width: {xs: '100%', sm: 320}, maxWidth: '100%'}}
            slotProps={{
                popper: {className: 'ready2race', sx: {minWidth: {xs: 0, sm: 360}}},
                listbox: {sx: {maxHeight: '60vh'}},
            }}
            renderOption={(props, hit) => {
                const {key, ...rest} = props
                return (
                    <Box component={'li'} key={key} {...rest} sx={{cursor: 'pointer'}}>
                        <Box sx={{minWidth: 0, flex: 1}}>
                            <Typography
                                variant={'body2'}
                                sx={{
                                    fontWeight: 600,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: 0.5,
                                }}>
                                {hit.label}
                                {hit.target.kind === 'workplace' && (
                                    <OpenInNewRounded
                                        sx={{fontSize: 16}}
                                        titleAccess={t('settings.nav.opensWindow')}
                                    />
                                )}
                            </Typography>
                            <Typography
                                variant={'caption'}
                                color={'text.secondary'}
                                sx={{display: 'block', overflowWrap: 'anywhere'}}>
                                {hit.place}
                            </Typography>
                        </Box>
                    </Box>
                )
            }}
            renderInput={params => (
                <TextField
                    {...params}
                    placeholder={t('settings.search.placeholder')}
                    slotProps={{
                        htmlInput: {...params.inputProps, 'aria-label': t('settings.search.label')},
                        input: {
                            ...params.InputProps,
                            startAdornment: (
                                <InputAdornment position={'start'}>
                                    <SearchRounded fontSize={'small'} />
                                </InputAdornment>
                            ),
                        },
                    }}
                />
            )}
        />
    )
}

export default SettingsSearch
