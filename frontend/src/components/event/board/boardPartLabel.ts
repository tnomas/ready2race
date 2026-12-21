import {useCallback} from 'react'
import {useTranslation} from 'react-i18next'
import {BoardContentPart} from './boardTemplates.ts'

/**
 * Der Name eines Board-Bausteins in den Worten, die auch auf dem Bildschirm stehen („Im Rennen“,
 * „Als Nächstes“, „Letztes Ergebnis“) – für die Karte der Board-Liste und die Warnung im Editor.
 */
export const useBoardPartLabel = () => {
    const {t} = useTranslation()
    return useCallback(
        (part: BoardContentPart): string => {
            if (part.kind === 'match') {
                if (part.offset === 0) return t('event.boards.content.current')
                if (part.offset === 1) return t('event.boards.content.next')
                if (part.offset === -1) return t('event.boards.content.previous')
                return part.offset > 0
                    ? t('event.boards.element.offsetAfter', {count: part.offset})
                    : t('event.boards.element.offsetBefore', {count: -part.offset})
            }
            if (part.kind === 'list') {
                switch (part.mode) {
                    case 'UPCOMING':
                        return t('event.boards.element.listMode.upcoming')
                    case 'RESULTS':
                        return t('event.boards.element.listMode.results')
                    case 'RUNNING':
                        return t('event.boards.element.listMode.running')
                    case 'SCHEDULE':
                        return t('event.boards.element.listMode.schedule')
                }
            }
            switch (part.type) {
                case 'MATCH_DETAIL':
                    return t('event.boards.element.type.matchDetail')
                case 'CLOCK':
                    return t('event.boards.element.type.clock')
                case 'DELAY':
                    return t('event.boards.element.type.delay')
                case 'TEXT':
                    return t('event.boards.element.type.text')
                case 'AWARD_CEREMONY':
                    return t('event.boards.element.type.awardCeremony')
                case 'STREAM':
                    return t('event.boards.element.type.stream')
            }
        },
        [t],
    )
}
