import type {MouseEvent} from 'react'
import type {CrumbLink} from '@utils/navigation/breadcrumbs.ts'
import {areaLinkProps} from '@components/event/apps/areaLinks.ts'
import {areaNameKey, EVENT_APPS, EventAreaId} from '../../pages/event/eventApps.ts'
import {settingsSectionLink} from '../../pages/event/eventSettingsPageLogic.ts'
import {HELP_ROUTES, HelpTarget} from './catalog.ts'

/**
 * „Dorthin“: Aus dem Ziel einer Anleitung wird ein Link im Kontext der geöffneten bzw. zuletzt geöffneten
 * Veranstaltung. Ohne Veranstaltung gibt es für Ziele in einer Veranstaltung keinen Link, sondern den Hinweis,
 * erst eine zu öffnen; ohne Anmeldung nur öffentliche Adressen.
 */
export type TargetContext = {
    loggedIn: boolean
    eventId: string | null
    userId?: string
    clubId?: string
}

export type TargetLink = CrumbLink & {
    target?: string
    rel?: string
    onClick?: (e: MouseEvent<HTMLAnchorElement>) => void
}

export type ResolvedTarget =
    | {state: 'link'; key: string; labelKey: string; link: TargetLink; newWindow: boolean}
    /** Das Ziel liegt in einer Veranstaltung, aber keine ist geöffnet oder gemerkt. */
    | {state: 'needsEvent'; key: string; labelKey: string}
    | {state: 'needsLogin'; key: string; labelKey: string}

const AREAS = EVENT_APPS.flatMap(app => app.areas)

export const areaOf = (id: EventAreaId) => AREAS.find(area => area.id === id)

/** Die Veranstaltung der Adresse (`/event/<id>/…`), sonst `null`. */
export const eventIdOfPath = (path: string): string | null => {
    const match = /^\/event\/([^/]+)/.exec(path)
    return match && match[1] !== 'new' ? match[1] : null
}

export const targetKey = (target: HelpTarget): string => {
    switch (target.kind) {
        case 'area':
            return 'area-' + target.area
        case 'settings':
            return 'settings-' + target.section
        case 'leitstand':
            return 'leitstand-' + target.view
        case 'route':
            return 'route-' + target.to
        default:
            return target.kind
    }
}

export const targetLabelKey = (target: HelpTarget): string => {
    switch (target.kind) {
        case 'area': {
            const area = areaOf(target.area)
            return area ? areaNameKey(area) : `apps.areas.${target.area}`
        }
        case 'settings':
            return `settings.sections.${target.section}`
        case 'start':
            return 'apps.frame.startPage'
        case 'leitstand':
            return target.view === 'setup' ? 'timing.setup.title' : 'timing.leitstand.tab.devices'
        case 'route':
            return HELP_ROUTES[target.to].labelKey
        case 'account':
            return 'user.settings.profile'
        case 'ownClub':
            return 'navigation.titles.myClub'
    }
}

export function resolveTarget(target: HelpTarget, ctx: TargetContext): ResolvedTarget | null {
    const key = targetKey(target)
    const labelKey = targetLabelKey(target)
    const link = (l: TargetLink, newWindow = false): ResolvedTarget => ({
        state: 'link',
        key,
        labelKey,
        link: l,
        newWindow,
    })
    if (target.kind === 'route') {
        if (!ctx.loggedIn && !HELP_ROUTES[target.to].public)
            return {state: 'needsLogin', key, labelKey}
        // Wer angemeldet ist, braucht weder Anmeldung noch Registrierung.
        if (ctx.loggedIn && (target.to === '/login' || target.to === '/registration')) return null
        return link({to: target.to}, target.to === '/app')
    }
    if (!ctx.loggedIn) return {state: 'needsLogin', key, labelKey}
    if (target.kind === 'account')
        return ctx.userId ? link({to: '/user/$userId', params: {userId: ctx.userId}}) : null
    if (target.kind === 'ownClub')
        return ctx.clubId ? link({to: '/club/$clubId', params: {clubId: ctx.clubId}}) : null
    const eventId = ctx.eventId
    if (!eventId) return {state: 'needsEvent', key, labelKey}
    switch (target.kind) {
        case 'start':
            return link({to: '/event/$eventId', params: {eventId}})
        case 'settings':
            return link(settingsSectionLink(eventId, target.section))
        case 'leitstand': {
            const props = areaLinkProps(eventId, {kind: 'workplace', workplace: 'leitstand'})
            return link(
                {
                    to: '/event/$eventId/timing/leitstand',
                    params: {eventId},
                    search: target.view === 'setup' ? {setup: 'course'} : {tab: 'devices'},
                    target: props.target,
                    rel: props.rel,
                },
                true,
            )
        }
        case 'area': {
            const area = areaOf(target.area)
            if (!area) return null
            const {newWindow, workplace, ...props} = areaLinkProps(eventId, area.target)
            return link(props, newWindow || workplace !== null)
        }
    }
}
