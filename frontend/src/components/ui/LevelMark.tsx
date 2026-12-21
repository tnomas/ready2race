import DevicesOutlined from '@mui/icons-material/DevicesOutlined'
import type {ScopeLevel} from './scopeLogic.ts'
import {DATA_LEVELS} from './scopeLogic.ts'

/** Breite der drei Balken: Plattform trägt alles, darunter der Ausrichter, darunter die Veranstaltung. */
const BAR_WIDTH = [14, 10, 6] as const

export type LevelMarkProps = {
    level: ScopeLevel
    /** Kantenlänge in px (Standard 16). */
    size?: number
}

/**
 * Marke einer Ebene: drei Balken (Plattform · Ausrichter · Veranstaltung), der gemeinte ist gefüllt. Dieselbe
 * Marke steht an der Seitenleiste, am Seitenkopf, an Zuweisungen und im Schaubild – wer sie einmal gelesen
 * hat, erkennt die Ebene überall. Rein dekorativ: der Satz daneben sagt dasselbe in Worten.
 */
export const LevelMark = ({level, size = 16}: LevelMarkProps) => {
    if (level === 'device') {
        return <DevicesOutlined aria-hidden sx={{fontSize: size, display: 'block'}} />
    }
    return (
        <svg
            width={size}
            height={size}
            viewBox={'0 0 16 16'}
            aria-hidden
            focusable={false}
            style={{display: 'block', flexShrink: 0}}>
            {DATA_LEVELS.map((entry, index) => (
                <rect
                    key={entry}
                    x={1}
                    y={1.5 + index * 4.75}
                    width={BAR_WIDTH[index]}
                    height={3.5}
                    rx={1}
                    fill={'currentColor'}
                    opacity={entry === level ? 1 : 0.24}
                />
            ))}
        </svg>
    )
}

export default LevelMark
