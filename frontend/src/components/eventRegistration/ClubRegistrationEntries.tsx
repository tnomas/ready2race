import {useMemo} from 'react'
import {Box, Chip, Divider, Stack, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {getEventRegistrationTemplate, getParticipantsForEvent} from '@api/sdk.gen.ts'
import {ErrorState, LoadingState} from '@components/ui'
import {useFetch} from '@utils/hooks.ts'
import {useFormatMoney} from '@utils/money.ts'
import {clubEntryGroups} from './clubRegistrationStatusLogic.ts'
import {
    buildRegistrationSummary,
    needsKnownPeople,
    templateForReading,
} from './eventRegistrationLogic.ts'

type Props = {
    eventId: string
    /** Meldung eines anderen Vereins (Regattabüro); ohne Angabe der eigene Verein. */
    clubId?: string
    /** Ändert sich, wenn die Meldung neu geladen werden soll (etwa `updatedAt`). */
    version?: string
}

/**
 * „Gemeldet sind“: die Boote einer Vereinsmeldung zum Nachlesen – Wettkampf, Besetzung, Meldegeld
 * und der Stand der Materialanfragen. Vorher zeigte die Karte nur Zahlen; wer wissen wollte, wen
 * er gemeldet hat, musste das Formular zum Bearbeiten öffnen.
 */
const ClubRegistrationEntries = ({eventId, clubId, version}: Props) => {
    const {t} = useTranslation()
    const formatMoney = useFormatMoney()

    const {data, error, pending, reload} = useFetch(
        signal =>
            getEventRegistrationTemplate({
                signal,
                path: {eventId},
                query: clubId ? {clubId} : undefined,
            }),
        {deps: [eventId, clubId, version]},
    )

    // Nach dem letzten Meldeschluss nennt die Vorlage nur noch Kennungen; die Namen stehen in der
    // Teilnehmerliste der Veranstaltung.
    const namesNeeded = data !== undefined && data !== null && needsKnownPeople(data)
    const {data: known, error: knownError} = useFetch(
        signal => getParticipantsForEvent({signal, path: {eventId}, query: {limit: 1000}}),
        {preCondition: () => namesNeeded, deps: [eventId, namesNeeded, version]},
    )

    const groups = useMemo(
        () =>
            data
                ? clubEntryGroups(
                      buildRegistrationSummary(templateForReading(data, known?.data), data.info),
                  )
                : [],
        [data, known],
    )
    const showFees = groups.some(g => g.rows.some(r => r.amount > 0))

    if ((pending && !data) || (namesNeeded && !known && !knownError)) return <LoadingState />
    if (error || knownError || !data)
        return <ErrorState dense onRetry={reload} message={t('event.registration.entries.error')} />

    return (
        <Box component={'section'} aria-label={t('event.registration.entries.title')}>
            <Typography variant={'subtitle2'} component={'h3'} color={'text.secondary'}>
                {t('event.registration.entries.title')}
            </Typography>
            {groups.length === 0 ? (
                <Typography variant={'body2'} sx={{mt: 0.5}}>
                    {t('event.registration.entries.none')}
                </Typography>
            ) : (
                <Stack divider={<Divider flexItem />} sx={{mt: 0.5}}>
                    {groups.map(group => (
                        <Box key={group.competitionId} sx={{py: 1}}>
                            <Typography sx={{fontWeight: 600}}>{group.label}</Typography>
                            <Stack spacing={0.75} sx={{mt: 0.25}}>
                                {group.rows.map((row, index) => (
                                    <Box key={row.key}>
                                        <Stack
                                            direction={'row'}
                                            spacing={1}
                                            alignItems={'baseline'}
                                            justifyContent={'space-between'}>
                                            <Typography
                                                variant={'body2'}
                                                sx={{minWidth: 0, overflowWrap: 'anywhere'}}>
                                                {group.kind === 'team' && group.rows.length > 1
                                                    ? `${t('event.registration.teamNumber', {number: index + 1})}: `
                                                    : ''}
                                                {row.names.length > 0
                                                    ? row.names.join(', ')
                                                    : t('event.registration.review.noMembers')}
                                            </Typography>
                                            {showFees && (
                                                <Typography
                                                    variant={'body2'}
                                                    color={'text.secondary'}
                                                    sx={{
                                                        flexShrink: 0,
                                                        fontVariantNumeric: 'tabular-nums',
                                                    }}>
                                                    {formatMoney(row.amount)}
                                                </Typography>
                                            )}
                                        </Stack>
                                        {(row.late || row.material.length > 0) && (
                                            <Stack
                                                direction={'row'}
                                                spacing={1}
                                                flexWrap={'wrap'}
                                                useFlexGap
                                                alignItems={'center'}
                                                sx={{mt: 0.25}}>
                                                {row.late && (
                                                    <Chip
                                                        size={'small'}
                                                        variant={'outlined'}
                                                        color={'warning'}
                                                        label={t('event.registration.review.late')}
                                                    />
                                                )}
                                                {row.material.map(m => (
                                                    <Typography
                                                        key={m.typeName}
                                                        variant={'body2'}
                                                        color={'text.secondary'}>
                                                        {t('event.registration.entries.material', {
                                                            type: m.typeName,
                                                            provider: m.providerName ?? '–',
                                                            status: t(
                                                                `material.registration.status.${m.status}`,
                                                            ),
                                                        })}
                                                    </Typography>
                                                ))}
                                            </Stack>
                                        )}
                                    </Box>
                                ))}
                            </Stack>
                        </Box>
                    ))}
                </Stack>
            )}
        </Box>
    )
}

export default ClubRegistrationEntries
