import {Box, Button} from '@mui/material'
import {TOUCH_TARGET} from '../../theme/adminTheme.ts'

const STEPS = [0.1, 0.2, 0.5, 1]

// `&&&` hebt die Regel über die Handy-Vergrößerung des Mandanten-Themes
// (`.mobile-optimized-layout`, 1.2 rem und breiter Innenabstand): Fünf Knöpfe müssen in eine Zeile.
const stepButtonSx = {
    '&&&': {
        minWidth: 0,
        minHeight: TOUCH_TARGET,
        px: 0.5,
        fontSize: '1rem',
        fontVariantNumeric: 'tabular-nums',
    },
}

export const PriceAdjuster = ({
    price,
    onPriceChange,
}: {
    price: string
    onPriceChange: (price: string) => void
}) => {
    const adjustPrice = (amount: number) => {
        const currentPrice = parseFloat(price || '0')
        const newPrice = Math.max(0, currentPrice + amount)
        onPriceChange(newPrice.toFixed(2))
    }

    return (
        <Box
            sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                gap: 1,
                width: 1,
            }}>
            <Button
                variant="outlined"
                onClick={() => onPriceChange('0')}
                sx={stepButtonSx}
                color="secondary">
                C
            </Button>
            {STEPS.map(step => (
                <Button
                    key={step}
                    variant="outlined"
                    onClick={() => adjustPrice(step)}
                    sx={stepButtonSx}>
                    +{step}
                </Button>
            ))}
        </Box>
    )
}
