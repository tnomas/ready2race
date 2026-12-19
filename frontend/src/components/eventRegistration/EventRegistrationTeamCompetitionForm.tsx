import * as React from 'react'
import {
    Box,
    Button,
    FormControlLabel,
    IconButton,
    InputAdornment,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material'
import {Clear, Search, SearchOff} from '@mui/icons-material'
import {useFormContext, useWatch} from 'react-hook-form-mui'
import EventRegistrationTeamsForm from './EventRegistrationTeamsForm.tsx'
import {useTranslation} from 'react-i18next'
import {useEventRegistration} from '@contexts/eventRegistration/EventRegistrationContext.ts'
import {EmptyState} from '@components/ui'
import {EventRegistrationFormData} from '../../pages/eventRegistration/EventRegistrationCreatePage.tsx'
import {RegistrationCategoryFilter} from './RegistrationCategoryFilter.tsx'
import {
    ALL_CATEGORIES,
    competitionVisible,
    showsCompetitionFilter,
    sortCompetitions,
    teamRegistrationCounts,
} from './competitionListLogic.ts'

export const EventRegistrationTeamCompetitionForm = () => {
    const {t} = useTranslation()
    const [category, setCategory] = React.useState<string>(ALL_CATEGORIES)
    const [query, setQuery] = React.useState('')
    const [onlyRegistered, setOnlyRegistered] = React.useState(false)

    const {info} = useEventRegistration()
    const formContext = useFormContext<EventRegistrationFormData>()
    const competitionRegistrations = useWatch({
        control: formContext.control,
        name: 'competitionRegistrations',
    })

    // Angezeigt wird nach Kennung sortiert; die Formularfelder hängen weiter am Platz des
    // Wettkampfs in der Antwort des Servers (`index`).
    const competitions = React.useMemo(
        () => sortCompetitions(info?.competitionsTeam ?? []),
        [info?.competitionsTeam],
    )
    const total = competitions.length
    const teamCounts = competitions.map(
        ({index}) => competitionRegistrations?.[index]?.teams?.length ?? 0,
    )
    const counts = teamRegistrationCounts(total, teamCounts)

    // Suche und „Nur gemeldete“ gibt es erst, wenn die Liste lang genug ist, um sie zu brauchen.
    const filterShown = showsCompetitionFilter(total)
    const filter = {
        category: category === ALL_CATEGORIES ? null : category,
        query: filterShown ? query : '',
        onlyRegistered: filterShown && onlyRegistered,
    }
    const visible = competitions.map(({competition}, position) =>
        competitionVisible(competition, filter, teamCounts[position]),
    )
    const shown = visible.filter(Boolean).length

    const resetFilter = () => {
        setQuery('')
        setOnlyRegistered(false)
        setCategory(ALL_CATEGORIES)
    }

    return (
        <Stack spacing={1.5}>
            <Stack
                direction={{xs: 'column', md: 'row'}}
                alignItems={{xs: 'stretch', md: 'center'}}
                flexWrap={{md: 'wrap'}}
                useFlexGap
                sx={{columnGap: 2, rowGap: 1}}>
                {filterShown && (
                    <>
                        <TextField
                            size={'small'}
                            value={query}
                            onChange={e => setQuery(e.target.value)}
                            placeholder={t('event.registration.competitionList.search')}
                            inputProps={{
                                'aria-label': t('event.registration.competitionList.search'),
                            }}
                            sx={{flex: {md: '1 1 18rem'}, maxWidth: {md: '26rem'}}}
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position={'start'}>
                                        <Search fontSize={'small'} />
                                    </InputAdornment>
                                ),
                                endAdornment: query ? (
                                    <InputAdornment position={'end'}>
                                        <IconButton
                                            size={'small'}
                                            aria-label={t('entity.search.clear')}
                                            sx={{cursor: 'pointer'}}
                                            onClick={() => setQuery('')}>
                                            <Clear fontSize={'small'} />
                                        </IconButton>
                                    </InputAdornment>
                                ) : undefined,
                            }}
                        />
                        <FormControlLabel
                            sx={{cursor: 'pointer', mr: 0}}
                            control={
                                <Switch
                                    checked={onlyRegistered}
                                    onChange={(_, checked) => setOnlyRegistered(checked)}
                                />
                            }
                            label={t('event.registration.competitionList.onlyRegistered')}
                        />
                    </>
                )}
                <Typography
                    variant={'body2'}
                    color={'text.secondary'}
                    aria-live={'polite'}
                    sx={{fontVariantNumeric: 'tabular-nums', ml: {md: 'auto'}}}>
                    {t('event.registration.competitionList.count', {
                        registered: counts.registered,
                        count: counts.total,
                    })}
                    {' · '}
                    {t('event.registration.review.entriesTeam', {count: counts.teams})}
                </Typography>
            </Stack>
            <RegistrationCategoryFilter
                categories={competitions.map(({competition}) => competition.competitionCategory)}
                value={category}
                onChange={setCategory}
            />
            {shown === 0 && total > 0 && (
                <EmptyState
                    dense
                    icon={<SearchOff />}
                    title={t('event.registration.competitionList.noMatch')}
                    action={
                        <Button variant={'outlined'} onClick={resetFilter} sx={{cursor: 'pointer'}}>
                            {t('event.registration.competitionList.reset')}
                        </Button>
                    }
                />
            )}
            <Stack spacing={1} useFlexGap>
                {competitions.map(({competition, index}, position) => (
                    <Box
                        key={competition.id}
                        // Nur ausgeblendet, nicht entfernt: Die Felder behalten ihre Werte und
                        // werden weiter geprüft.
                        hidden={!visible[position]}>
                        <EventRegistrationTeamsForm
                            index={index}
                            competition={competition}
                            isLate={info?.state === 'LATE'}
                        />
                    </Box>
                ))}
            </Stack>
        </Stack>
    )
}

export default EventRegistrationTeamCompetitionForm
