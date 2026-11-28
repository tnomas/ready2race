import {Box, List, ListItemIcon, ListItemText, ListSubheader, Typography} from '@mui/material'
import OpenInNewRounded from '@mui/icons-material/OpenInNewRounded'
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded'
import {useTranslation} from 'react-i18next'
import {ListItemButtonLink} from '@components/ui'
import type {EventSettingsSearch} from '@utils/navigation/searchParams.ts'
import {areaLink, SettingsNavGroup, SettingsSectionId} from '../../../pages/event/eventApps.ts'
import {settingsSectionLink} from '../../../pages/event/eventSettingsPageLogic.ts'

type Props = {
    eventId: string
    groups: SettingsNavGroup[]
    /** Der gezeigte Abschnitt; `null` auf der Übersicht. */
    current: SettingsSectionId | null
    /** Was beim Wechsel des Abschnitts mitreist (Rückweg, Anbieter). */
    search: EventSettingsSearch
    /** Am Telefon die erste Ebene: größere Einträge mit Pfeil. */
    asPage?: boolean
}

/**
 * Die Navigation der Einstellungsseite (Spec 4.2): Gruppen aus dem App-Verzeichnis, je Abschnitt
 * ein Eintrag; „… einrichten ↗“ öffnet den Arbeitsplatz im Zustand „Einrichten“ in einem eigenen
 * Fenster (das Verhalten des Fensters verfeinert W1).
 */
const SettingsNav = ({eventId, groups, current, search, asPage = false}: Props) => {
    const {t} = useTranslation()
    return (
        <Box component={'nav'} aria-label={t('settings.nav.label')}>
            {groups.map(group => (
                <List
                    key={group.id}
                    dense={!asPage}
                    disablePadding
                    sx={{mb: 1.5}}
                    subheader={
                        <ListSubheader
                            disableSticky
                            sx={{
                                bgcolor: 'transparent',
                                lineHeight: 2.2,
                                px: 1.5,
                                fontSize: '0.75rem',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em',
                            }}>
                            {t(group.labelKey as 'settings.nav.groups.event')}
                        </ListSubheader>
                    }>
                    {group.entries.map(entry =>
                        entry.kind === 'section' ? (
                            <ListItemButtonLink
                                key={entry.id}
                                {...settingsSectionLink(eventId, entry.id)}
                                search={search}
                                selected={current === entry.id}
                                aria-current={current === entry.id ? 'page' : undefined}
                                sx={{
                                    borderRadius: 1,
                                    cursor: 'pointer',
                                    minHeight: asPage ? 48 : 36,
                                }}>
                                <ListItemText
                                    primary={t(`settings.sections.${entry.id}`)}
                                    secondary={
                                        entry.editable ? undefined : t('apps.frame.readOnly')
                                    }
                                    slotProps={{secondary: {sx: {fontSize: '0.75rem'}}}}
                                />
                                {asPage && <ChevronRightRounded fontSize={'small'} />}
                            </ListItemButtonLink>
                        ) : (
                            <ListItemButtonLink
                                key={entry.workplace}
                                {...areaLink(eventId, {
                                    kind: 'workplace',
                                    workplace: entry.workplace,
                                    setup: true,
                                })}
                                target={'_blank'}
                                sx={{
                                    borderRadius: 1,
                                    cursor: 'pointer',
                                    minHeight: asPage ? 48 : 36,
                                }}>
                                <ListItemText
                                    primary={t(
                                        entry.labelKey as 'settings.nav.workplaces.leitstand',
                                    )}
                                />
                                <ListItemIcon sx={{minWidth: 0}}>
                                    <OpenInNewRounded
                                        fontSize={'small'}
                                        titleAccess={t('settings.nav.opensWindow')}
                                    />
                                </ListItemIcon>
                            </ListItemButtonLink>
                        ),
                    )}
                </List>
            ))}
            {groups.length === 0 && (
                <Typography variant={'body2'} color={'text.secondary'}>
                    {t('settings.page.overview')}
                </Typography>
            )}
        </Box>
    )
}

export default SettingsNav
