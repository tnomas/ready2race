import {Alert, Button, IconButton, Typography} from '@mui/material'
import Star from '@mui/icons-material/Star'
import StarBorder from '@mui/icons-material/StarBorder'
import {useTranslation} from 'react-i18next'
import {useState} from 'react'
import {browserStore} from '@utils/navigation/lastEvent'
import {liveFavourites, favouriteMatches} from './liveFavourites'

type Entry = {competitionId?: string | null; competitionName?: string | null; name?: string | null}

export function useFavourites<T extends Entry>(eventId: string, matches: T[]) {
    const {t} = useTranslation()
    const store = liveFavourites(eventId, browserStore())
    const [ids, setIds] = useState(store.read)
    const [only, setOnly] = useState(false)
    const [storageFailed, setStorageFailed] = useState(false)
    const toggle = (id: string) => {
        const next = new Set(ids)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        setIds(next)
        if (!next.size) setOnly(false)
        setStorageFailed(!store.write(next))
    }

    const selected = favouriteMatches(matches, ids)
    const controls = (
        <>
            {storageFailed && <Alert severity="warning">{t('liveFavourites.storage')}</Alert>}
            {ids.size > 0 && (
                <Button
                    sx={{alignSelf: 'flex-start', minHeight: 44}}
                    variant={only ? 'contained' : 'outlined'}
                    aria-pressed={only}
                    onClick={() => setOnly(!only)}
                    startIcon={<Star />}>
                    {t('liveFavourites.title')} ({selected.length})
                </Button>
            )}
        </>
    )
    const star = (match: Entry) =>
        match.competitionId && match.name == null ? (
            <IconButton
                sx={{flexShrink: 0, width: 44, height: 44}}
                color={ids.has(match.competitionId) ? 'primary' : 'default'}
                aria-pressed={ids.has(match.competitionId)}
                aria-label={t('liveFavourites.star', {
                    name: match.competitionName ?? '',
                })}
                onClick={() => toggle(match.competitionId!)}>
                {ids.has(match.competitionId) ? <Star /> : <StarBorder />}
            </IconButton>
        ) : null
    // Solange noch nichts gemerkt ist, sagt eine Zeile, wozu der Stern da ist – danach erklärt
    // der Knopf „Nur Favoriten“ sich selbst.
    const starrable = matches.some(match => match.competitionId && match.name == null)
    const hint =
        ids.size === 0 && starrable ? (
            <Typography
                variant={'body2'}
                color={'text.secondary'}
                sx={{display: 'flex', alignItems: 'center', gap: 0.5}}>
                <StarBorder fontSize={'small'} aria-hidden />
                {t('liveFavourites.hint')}
            </Typography>
        ) : null
    return {controls, hint, star, only, selected, reset: () => setOnly(false)}
}
