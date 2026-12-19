import {ReactNode} from 'react'
import {Box, Chip, Stack, Typography} from '@mui/material'
import {EventRegistrationCompetitionDto, EventRegistrationFeeDto} from '../../api'
import {Trans, useTranslation} from 'react-i18next'
import {useFormatMoney} from '@utils/money.ts'

const FeeLine = (props: {
    label: string
    fees: EventRegistrationFeeDto[]
    showLateAmount: boolean
}) => {
    const formatMoney = useFormatMoney()
    return (
        <Stack direction={'row'} flexWrap={'wrap'} useFlexGap sx={{columnGap: 1.5, rowGap: 0.25}}>
            <Typography variant={'body2'} color={'text.secondary'}>
                {props.label}
            </Typography>
            {props.fees.map(fee => (
                <Typography key={fee.id} variant={'body2'}>
                    {fee.label}:{' '}
                    <Box
                        component={'strong'}
                        sx={{fontWeight: 600, fontVariantNumeric: 'tabular-nums'}}>
                        {formatMoney(fee.amount)}
                    </Box>
                    {props.showLateAmount && fee.lateAmount && (
                        <Typography
                            component={'span'}
                            variant={'caption'}
                            color={'text.secondary'}
                            sx={{ml: 0.5}}>
                            (
                            <Trans
                                i18nKey={'event.competition.fee.asLate'}
                                values={{amount: formatMoney(fee.lateAmount)}}
                            />
                            )
                        </Typography>
                    )}
                </Typography>
            ))}
        </Stack>
    )
}

/**
 * Kopf eines Wettkampfs im Meldeformular: eine Zeile „Kennung · Name“, darunter die
 * Beschreibung. Gebühren stehen nur da, wenn der Wettkampf welche hat.
 */
export const EventRegistrationCompetitionHeader = (props: {
    competition: EventRegistrationCompetitionDto
    /** Zusatz neben dem Namen, etwa die Zahl der gemeldeten Teams. */
    badge?: ReactNode
}) => {
    const {t} = useTranslation()
    const {competition} = props

    const requiredFees = competition.fees?.filter(f => f.required) ?? []
    const optionalFees = competition.fees?.filter(f => !f.required) ?? []
    const title = [competition.identifier.trim(), competition.name].filter(Boolean).join(' · ')

    return (
        <Box sx={{minWidth: 0}}>
            <Stack
                direction={'row'}
                alignItems={'center'}
                flexWrap={'wrap'}
                useFlexGap
                sx={{columnGap: 1, rowGap: 0.5}}>
                <Typography variant={'h3'} component={'h3'} sx={{overflowWrap: 'anywhere'}}>
                    {title}
                </Typography>
                {competition.competitionCategory && (
                    <Chip
                        variant={'outlined'}
                        label={competition.competitionCategory}
                        size={'small'}
                    />
                )}
                {props.badge}
            </Stack>
            {competition.description && (
                <Typography
                    variant={'body2'}
                    color={'text.secondary'}
                    sx={{mt: 0.25, overflowWrap: 'anywhere'}}>
                    {competition.description}
                </Typography>
            )}
            {(requiredFees.length > 0 || optionalFees.length > 0) && (
                <Stack spacing={0.25} sx={{mt: 0.75}}>
                    {requiredFees.length > 0 && (
                        <FeeLine
                            label={t('event.competition.fee.fees')}
                            fees={requiredFees}
                            showLateAmount={competition.lateRegistrationAllowed}
                        />
                    )}
                    {optionalFees.length > 0 && (
                        <FeeLine
                            label={t('event.registration.optionalFee')}
                            fees={optionalFees}
                            showLateAmount={competition.lateRegistrationAllowed}
                        />
                    )}
                </Stack>
            )}
        </Box>
    )
}
