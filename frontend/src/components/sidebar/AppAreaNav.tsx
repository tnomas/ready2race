import {ListSubheader, Typography} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {useLocation} from '@tanstack/react-router'
import {areaCarryFrom, areaNameKey, EventPlace} from '../../pages/event/eventApps.ts'
import {areaLinkProps} from '@components/event/apps/areaLinks.ts'
import SidebarItem from './SidebarItem.tsx'
import {useSidebar} from './SidebarContext.ts'

type Props = {
    eventId: string
    place: EventPlace
}

/**
 * Seitenleiste innerhalb einer Veranstaltung (Design 5.2, ADR-0112): nur die Bereiche der
 * geöffneten App, höchstens fünf. Oben der Name der App, damit man auch bei eingeklappter
 * Kopfleiste weiß, wo man ist. Die globalen Einträge stehen außerhalb der Veranstaltung.
 */
const AppAreaNav = ({eventId, place}: Props) => {
    const {t} = useTranslation()
    const {isOpen} = useSidebar()
    const carry = areaCarryFrom(useLocation().search)
    const app = place.app
    const AppIcon = app.icon
    return (
        <>
            {isOpen && (
                <ListSubheader
                    disableSticky
                    component={'li'}
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                        lineHeight: '40px',
                        bgcolor: 'transparent',
                        color: 'text.primary',
                    }}>
                    <AppIcon fontSize={'small'} sx={{color: 'primary.main'}} />
                    <Typography
                        component={'span'}
                        variant={'subtitle2'}
                        sx={{fontWeight: 700}}
                        noWrap>
                        {t(app.nameKey)}
                    </Typography>
                </ListSubheader>
            )}
            {app.visibleAreas.map(area => {
                const Icon = area.icon
                const {newWindow, workplace, onClick, ...link} = areaLinkProps(
                    eventId,
                    area.target,
                    carry,
                )
                return (
                    <SidebarItem
                        key={area.id}
                        text={t(areaNameKey(area))}
                        icon={<Icon />}
                        active={place.area?.id === area.id}
                        onNavigate={onClick}
                        newWindowLabel={
                            workplace
                                ? t('workplace.opensWindow')
                                : newWindow
                                  ? t('apps.frame.newWindow')
                                  : undefined
                        }
                        {...link}
                    />
                )
            })}
        </>
    )
}

export default AppAreaNav
