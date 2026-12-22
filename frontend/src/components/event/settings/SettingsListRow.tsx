import {ReactNode} from 'react'
import {Stack, Typography} from '@mui/material'
import {format, parseISO} from 'date-fns'
import {useTranslation} from 'react-i18next'
import {
    getDocuments,
    getEventDays,
    getEventMaterialProviders,
    getEventStaff,
    getExportBundle,
    getParticipantRequirementsForEvent,
    getRatingCategoriesForEvent,
} from '@api/sdk.gen.ts'
import {useFetch} from '@utils/hooks.ts'
import {settingsCarry} from '@utils/navigation/searchParams.ts'
import {ButtonLink, SettingRow} from '@components/ui'
import {eventRoute, eventSettingsRoute} from '@routes'
import {
    settingsListLink,
    SettingsListId,
    settingsListSummary,
} from '../../../pages/event/eventSettingsPageLogic.ts'

type ListCount = {
    count?: number
    active?: number
    waiting?: number
    dates?: readonly string[]
}

/**
 * Zählt eine Liste für ihre Zeile – mit demselben Abruf wie ihre Tabelle, also mit demselben Recht
 * (Abschnitt lesen darf nichts laden, was dessen Recht nicht trägt).
 */
const useListCount = (list: SettingsListId, eventId: string): ListCount => {
    const path = {eventId}
    const when = (kind: SettingsListId) => ({
        preCondition: () => list === kind,
        deps: [list, eventId],
    })
    const days = useFetch(s => getEventDays({signal: s, path, query: {limit: 100}}), when('days'))
    const categories = useFetch(
        s => getRatingCategoriesForEvent({signal: s, path}),
        when('ratingCategories'),
    )
    const requirements = useFetch(
        s =>
            getParticipantRequirementsForEvent({signal: s, path, query: {page: 0, pageSize: 1000}}),
        when('requirements'),
    )
    const bundle = useFetch(s => getExportBundle({signal: s, path}), when('exportBundle'))
    const documents = useFetch(
        s => getDocuments({signal: s, path, query: {limit: 1}}),
        when('documents'),
    )
    const staff = useFetch(s => getEventStaff({signal: s, path}), when('team'))
    const providers = useFetch(s => getEventMaterialProviders({signal: s, path}), when('providers'))
    switch (list) {
        case 'days':
            return days.data
                ? {count: days.data.pagination.total, dates: days.data.data.map(d => d.date)}
                : {}
        case 'ratingCategories':
            return categories.data ? {count: categories.data.length} : {}
        case 'requirements':
            return requirements.data
                ? {
                      count: requirements.data.pagination.total,
                      active: requirements.data.data.filter(r => r.active).length,
                  }
                : {}
        case 'exportBundle':
            return bundle.data ? {count: bundle.data.length} : {}
        case 'documents':
            return documents.data ? {count: documents.data.pagination.total} : {}
        case 'team':
            return staff.data ? {count: staff.data.length} : {}
        case 'providers':
            return providers.data
                ? {
                      count: providers.data.length,
                      active: providers.data.filter(p => p.status === 'ACCEPTED').length,
                      waiting: providers.data.filter(p => p.status === 'INVITED').length,
                  }
                : {}
    }
}

type Props = {
    list: SettingsListId
    label: string
    effect: string
    /** Kennung im Katalog: Sprungziel der Suche. */
    settingId?: string
    affects?: readonly string[]
    more?: ReactNode
    /** Darf die Person die Liste ändern? Sonst „Ansehen“ statt „Bearbeiten“. */
    editable: boolean
}

/**
 * Eine Einstellung, die eine Liste ist (Spec 4.4): im Abschnitt nur Bezeichnung, Zustand in Worten
 * und „Bearbeiten“; die Liste selbst steht auf ihrer Unterseite in voller Breite.
 */
export const SettingsListRow = ({
    list,
    label,
    effect,
    settingId,
    affects,
    more,
    editable,
}: Props) => {
    const {t} = useTranslation()
    const {eventId} = eventRoute.useParams()
    const search = settingsCarry(eventSettingsRoute.useSearch())
    const summary = settingsListSummary(list, useListCount(list, eventId))
    const day = (iso: string | number | undefined) =>
        typeof iso === 'string' && iso !== '' ? format(parseISO(iso), 'dd.MM.') : ''
    const text = t(summary.key as 'settings.list.summary.loading', {
        ...summary.params,
        date: day(summary.params.date),
        from: day(summary.params.from),
        to: day(summary.params.to),
    })
    return (
        <SettingRow
            label={label}
            effect={effect}
            settingId={settingId}
            affects={affects}
            more={more}
            control={
                <Stack direction={'row'} spacing={1.5} alignItems={'center'}>
                    <Typography variant={'body2'} sx={{fontWeight: 600}} data-list-summary={list}>
                        {text}
                    </Typography>
                    <ButtonLink
                        {...settingsListLink(eventId, list)}
                        search={search}
                        size={'small'}
                        variant={'outlined'}
                        aria-label={`${editable ? t('settings.list.edit') : t('settings.list.view')}: ${label}`}
                        sx={{flexShrink: 0}}>
                        {editable ? t('settings.list.edit') : t('settings.list.view')}
                    </ButtonLink>
                </Stack>
            }
        />
    )
}
