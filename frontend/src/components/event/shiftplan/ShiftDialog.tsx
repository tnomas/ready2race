import {BaseEntityDialogProps} from '@utils/types.ts'
import {useTranslation} from 'react-i18next'
import {useForm} from 'react-hook-form-mui'
import {useCallback, useMemo} from 'react'
import EntityDialog from '@components/EntityDialog.tsx'
import {Stack} from '@mui/material'
import FormInputDateTime from '@components/form/input/FormInputDateTime.tsx'
import {nowAsFormValue} from '@components/form/input/dateTimeValue.ts'
import {AutocompleteUser} from '@components/user/AutocompleteUser.tsx'
import {addWorkShift, updateWorkShift} from '@api/sdk.gen.ts'
import {eventIndexRoute} from '@routes'
import {WorkShiftUpsertDto, WorkShiftWithAssignedUsersDto} from '@api/types.gen.ts'
import FormInputNumber from '@components/form/input/FormInputNumber.tsx'
import {FormInputText} from '@components/form/input/FormInputText.tsx'
import FormInputAutocomplete from '@components/form/input/FormInputAutocomplete.tsx'
import {useUser} from '@contexts/user/UserContext.ts'
import {updateTaskGlobal} from '@authorization/privileges.ts'

import {existingShift, ShiftResource} from './shiftDialogLogic.ts'

const ShiftDialog = ({
    workTypes,
    ...props
}: BaseEntityDialogProps<WorkShiftWithAssignedUsersDto> & {workTypes: ShiftResource[]}) => {
    const {t} = useTranslation()

    const {eventId} = eventIndexRoute.useParams()
    const user = useUser()

    const userCanEdit = useMemo(() => user.checkPrivilege(updateTaskGlobal), [user])

    const addAction = (formData: WorkShiftUpsertDto) =>
        addWorkShift({
            path: {
                eventId,
            },
            body: formData,
        })

    const editAction = (formData: WorkShiftUpsertDto, entity: WorkShiftWithAssignedUsersDto) =>
        updateWorkShift({
            path: {eventId, workShiftId: entity.id},
            body: formData,
        })

    const defaultValues = useCallback(
        (): WorkShiftUpsertDto => ({
            workType: '',
            timeFrom: nowAsFormValue(),
            timeTo: nowAsFormValue(),
            minUser: 0,
            assignedUsers: [],
        }),
        [],
    )

    const formContext = useForm<WorkShiftUpsertDto>()

    const onOpen = useCallback(() => {
        formContext.reset(props.entity ? mapDtoToForm(props.entity) : defaultValues())
    }, [props.entity, formContext, defaultValues])

    return (
        <EntityDialog
            {...props}
            // Vorbelegung aus dem Schichtplan ohne Kennung = neue Schicht (Titel, Meldung, POST);
            // `onOpen` liest die Vorbelegung weiter aus `props.entity`.
            entity={existingShift(props.entity)}
            formContext={formContext}
            onOpen={onOpen}
            showSaveAndNew={userCanEdit}
            disableSave={!userCanEdit}
            addAction={addAction}
            editAction={editAction}>
            <Stack spacing={4}>
                <FormInputAutocomplete
                    label={t('work.type.type')}
                    required
                    matchId
                    name={'workType'}
                    options={workTypes}
                    autocompleteProps={{
                        getOptionLabel: wt => wt.name,
                        disabled: !userCanEdit,
                        onChange: (_, value) => {
                            if (value)
                                formContext.setValue('minUser', value.minUser, {shouldDirty: true})
                        },
                    }}
                />
                <FormInputDateTime
                    required
                    name="timeFrom"
                    label={t('work.shift.timeFrom')}
                    disabled={!userCanEdit}
                />
                <FormInputDateTime
                    required
                    name="timeTo"
                    label={t('work.shift.timeTo')}
                    disabled={!userCanEdit}
                />
                <FormInputNumber
                    required
                    name="minUser"
                    label={t('work.shift.minUser')}
                    disabled={!userCanEdit}
                />
                <FormInputNumber
                    name="maxUser"
                    label={t('work.shift.maxUser')}
                    disabled={!userCanEdit}
                />
                <FormInputText
                    name="remark"
                    label={t('work.shift.remark')}
                    disabled={!userCanEdit}
                />
                <AutocompleteUser
                    name="assignedUsers"
                    label={t('work.shift.assignedUsers')}
                    disabled={!userCanEdit}
                    noClubRepresentatives
                />
            </Stack>
        </EntityDialog>
    )
}

function mapDtoToForm(dto: WorkShiftWithAssignedUsersDto): WorkShiftUpsertDto {
    return {
        workType: dto.workType,
        timeFrom: dto.timeFrom,
        timeTo: dto.timeTo,
        minUser: dto.minUser,
        maxUser: dto.maxUser,
        remark: dto.remark,
        assignedUsers: dto.assignedUsers.map(u => u.id),
    }
}

export default ShiftDialog
