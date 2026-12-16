import {useRef, useState} from 'react'
import {useTranslation} from 'react-i18next'
import {useFeedback} from '@utils/hooks'
import {isRequestNetworkError, runRequest} from '@utils/request'
import type {ApiError, EventScheduleSlotDto} from '@api/types.gen'
import {buildShiftPreviewRows, type ShiftPreviewRow} from './common'
import {verifiedShift, type ShiftRequest} from './verifiedShift'

export function useSchedulePreview(
    slots: EventScheduleSlotDto[],
    onClose: () => void,
    reloadData: () => void,
    showError: (error: ApiError) => void,
) {
    const {t} = useTranslation()
    const feedback = useFeedback()
    const [previewRows, setRows] = useState<ShiftPreviewRow[] | null>(null)
    const [previewSnapshot, setSnapshot] = useState<string | null>(null)
    const [pending, setPending] = useState<'preview' | 'apply' | null>(null)
    const [problem, setProblem] = useState<'stale' | 'uncertain' | null>(null)
    const busy = useRef(false)
    const clear = () => {
        setRows(null)
        setSnapshot(null)
    }
    const resetPreview = () => {
        clear()
        setProblem(null)
    }
    const close = () => {
        if (busy.current) return
        if (problem) reloadData()
        onClose()
    }
    const preview = async (snapshot: string, request: ShiftRequest) => {
        if (busy.current || problem) return
        busy.current = true
        clear()
        setPending('preview')
        try {
            const {data, error} = await runRequest(undefined, () => request(true))
            if (isRequestNetworkError(error)) feedback.error(t('common.error.network'))
            else if (error) showError(error)
            else if (data && data.applied === false) {
                setRows(buildShiftPreviewRows(data.entries, slots))
                setSnapshot(snapshot)
            } else feedback.error(t('common.error.unexpected'))
        } finally {
            busy.current = false
            setPending(null)
        }
    }
    const apply = async (snapshot: string, request: ShiftRequest, success?: () => void) => {
        if (
            !previewRows?.some(row => row.changed) ||
            snapshot !== previewSnapshot ||
            busy.current ||
            problem
        )
            return
        busy.current = true
        setPending('apply')
        try {
            const result = await verifiedShift(previewRows, request)
            if (result.kind === 'applied') {
                success?.()
                reloadData()
                onClose()
                return
            }
            clear()
            if (result.kind === 'offline') feedback.error(t('common.error.network'))
            else if (result.kind === 'rejected') showError(result.error)
            else setProblem(result.kind)
        } finally {
            busy.current = false
            setPending(null)
        }
    }
    return {
        previewRows,
        previewSnapshot,
        previewing: pending === 'preview',
        applying: pending === 'apply',
        problem,
        resetPreview,
        close,
        preview,
        apply,
    }
}
