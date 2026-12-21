import {ReactNode} from 'react'
import {Box, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useUser} from '@contexts/user/UserContext.ts'
import {LevelMark} from './LevelMark.tsx'
import {TextLink} from './links.tsx'
import {scopeSentence, ScopeLevel} from './scopeLogic.ts'
import {useSpeakableOrganizerName} from './useSpeakableOrganizerName.ts'

export type ScopeNoteProps = {
    /** Für wen das hier gilt. */
    level: ScopeLevel
    /** Ein Satz dazu, was das an dieser Stelle heißt (etwa „Ein Konto gibt es einmal …“). */
    detail?: ReactNode
    /** Ohne Link auf „Die drei Ebenen“ (auf der Seite selbst und in Dialogen). */
    plain?: boolean
}

/**
 * Sagt in einem Satz, **für wen das hier gilt**: die ganze Plattform, alle Veranstaltungen des Ausrichters,
 * nur diese Veranstaltung oder nur dieser Browser (ADR-0137). Der Satz kommt aus `scopeSentence`; Seiten
 * setzen ihn über `PageHeader scope=…`, Abschnitte und Dialoge stellen `ScopeNote` selbst hin.
 */
export const ScopeNote = ({level, detail, plain = false}: ScopeNoteProps) => {
    const {t} = useTranslation()
    const user = useUser()
    const organizerName = useSpeakableOrganizerName()
    const sentence = scopeSentence(level, organizerName)
    const text =
        sentence.key === 'scope.organizerNamed'
            ? t(sentence.key, {organizer: sentence.organizer})
            : t(sentence.key)
    const linked = !plain && user.loggedIn && level !== 'device'

    return (
        <Stack direction={'row'} gap={0.75} alignItems={'flex-start'} sx={{minWidth: 0}}>
            <Box sx={{color: 'primary.main', pt: '3px', flexShrink: 0}}>
                <LevelMark level={level} />
            </Box>
            <Typography
                variant={'body2'}
                color={'text.secondary'}
                component={'div'}
                sx={{overflowWrap: 'anywhere', maxWidth: '76ch'}}>
                {linked ? (
                    <TextLink
                        to={'/structure'}
                        hash={level}
                        title={t('scope.explain')}
                        variant={'body2'}
                        sx={{
                            color: 'text.primary',
                            fontWeight: 500,
                            textDecorationStyle: 'dotted',
                            textDecorationColor: theme => theme.palette.text.disabled,
                            textUnderlineOffset: '3px',
                        }}>
                        {text}
                    </TextLink>
                ) : (
                    <Box component={'span'} sx={{color: 'text.primary', fontWeight: 500}}>
                        {text}
                    </Box>
                )}
                {detail && <>. {detail}.</>}
            </Typography>
        </Stack>
    )
}

export default ScopeNote
