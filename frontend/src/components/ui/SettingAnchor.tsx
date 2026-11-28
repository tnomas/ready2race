import {ReactNode} from 'react'
import {Box} from '@mui/material'
import {settingFocusSx, useSettingFocus} from './settingFocus.ts'

/**
 * Sprungziel für Einstellungen, die keine `SettingRow` sind (Prüfungen, Angebote, Dashboard dieses
 * Geräts).
 */
export const SettingAnchor = ({settingId, children}: {settingId: string; children: ReactNode}) => {
    const {ref, focused} = useSettingFocus<HTMLDivElement>(settingId)
    return (
        <Box
            ref={ref}
            data-setting-id={settingId}
            data-setting-focused={focused ? '' : undefined}
            sx={{scrollMarginTop: 16, ...(focused ? settingFocusSx : {}), p: focused ? 1 : 0}}>
            {children}
        </Box>
    )
}
