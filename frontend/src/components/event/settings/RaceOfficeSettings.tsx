import {ReactNode, useState} from 'react'
import {MenuItem, Stack, Switch, TextField} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {
    assignBankAccount,
    assignContact,
    getAssignedBankAccount,
    getAssignedContact,
    getBankAccounts,
    getContacts,
    getDocumentTemplates,
    getDocumentTemplateTypes,
    getGapDocumentTemplates,
    getGapDocumentTemplateTypes,
} from '@api/sdk.gen.ts'
import {EventDayDto, ParticipantRequirementForEventDto} from '@api/types.gen.ts'
import {useEntityAdministration, useFeedback, useFetch} from '@utils/hooks.ts'
import {
    OrganizerCatalogNotice,
    SettingRow,
    SettingSection,
    SettingStatus,
    TextLink,
} from '@components/ui'
import EventDayTable from '@components/event/eventDay/EventDayTable.tsx'
import EventDayDialog from '@components/event/eventDay/EventDayDialog.tsx'
import RatingCategoriesForEvent from '@components/ratingCategory/RatingCategoriesForEvent.tsx'
import ParticipantRequirementForEventTable from '@components/event/participantRequirement/ParticipantRequirementForEventTable.tsx'
import ExportBundleCard from '@components/event/document/ExportBundleCard.tsx'
import {
    AUTO_REFRESH_MAX_SECONDS,
    AUTO_REFRESH_MIN_SECONDS,
    clampRefreshSeconds,
} from '@components/event/competition/excecution/autoRefresh.ts'
import {useAppSettings, useSettingsDraft} from '@components/appbar/appSettingsContext.ts'
import {useUser} from '@contexts/user/UserContext.ts'
import {readTemplateGlobal, updateTemplateGlobal} from '@authorization/privileges.ts'
import {catalogQuery} from '@utils/catalogQuery.ts'
import type {SettingsSectionId} from '../../../pages/event/eventApps.ts'
import {EventInputSetting, EventSelectSetting, EventSwitchSetting} from './EventSettingFields.tsx'
import {useEventSettings, useSettingsEditable} from './eventSettingsContext.ts'
import {bankAccountLabel, contactLabel, payeeState, payeeView} from './payeeLogic.ts'

/** Kurzform für die Texte einer Einstellung aus `settings.raceOffice.<key>`. */
const useRowText = () => {
    const {t} = useTranslation()
    return (key: RaceOfficeSettingKey, affects: AffectKey[] = [], withMore = false) => ({
        label: t(`settings.raceOffice.${key}.label`),
        effect: t(`settings.raceOffice.${key}.effect`),
        affects: affects.map(a => t(`settings.affects.${a}`)),
        more: withMore
            ? t(`settings.raceOffice.${key}.more` as 'settings.raceOffice.eventDays.more')
            : undefined,
    })
}

type RaceOfficeSettingKey =
    | 'resultsRelease'
    | 'eventDays'
    | 'ratingCategories'
    | 'mixedTeamTerm'
    | 'registrationFrom'
    | 'registrationTo'
    | 'lateRegistrationTo'
    | 'selfRegistration'
    | 'crossClub'
    | 'teamNumbers'
    | 'requirements'
    | 'selfSubmission'
    | 'verification'
    | 'chainProgression'
    | 'followingRounds'
    | 'autoRefresh'
    | 'autoRefreshSeconds'
    | 'publicResults'
    | 'templates'
    | 'exportBundle'
    | 'invoicePrefix'
    | 'paymentDueBy'
    | 'latePaymentDueBy'
    | 'bankAccount'
    | 'contact'
    | 'invoiceTemplate'

type AffectKey =
    | 'schedule'
    | 'dashboard'
    | 'execution'
    | 'publicResults'
    | 'athleteBoard'
    | 'registrationForm'
    | 'invoices'
    | 'competitionPage'
    | 'certificates'
    | 'exportPdf'
    | 'helperApp'
    | 'startPage'
    | 'boards'
    | 'participants'
    | 'finalize'

/** Die Abschnitte des Regattabüros (Design 7.3), je Bereich einer. */
export const RaceOfficeSection = ({
    section,
    editable,
    readOnlyNote,
}: {
    section: SettingsSectionId
    editable: boolean
    readOnlyNote: string
}): ReactNode => {
    const ro: ReadOnly = {readOnly: !editable, readOnlyNote}
    switch (section) {
        case 'planning':
            return <PlanningSection {...ro} />
        case 'registrations':
            return <RegistrationsSection {...ro} />
        case 'raceDay':
            return <RaceDaySection {...ro} />
        case 'results':
            return <ResultsSection {...ro} />
        case 'cash':
            return <CashSection {...ro} />
        default:
            return null
    }
}

/** Ob ein Abschnitt nur gelesen wird, und wer ihn ändert. */
type ReadOnly = {readOnly: boolean; readOnlyNote: string}

const PlanningSection = (ro: ReadOnly) => {
    const {t} = useTranslation()
    const row = useRowText()
    const {event} = useEventSettings()
    const days = useEntityAdministration<EventDayDto>(t('event.eventDay.eventDay'))
    return (
        <SettingSection title={t('settings.sections.planning')} {...ro}>
            {!event.challengeEvent && (
                <SettingRow {...row('eventDays', ['schedule', 'helperApp'], true)} stacked>
                    <EventDayTable {...days.table} />
                    <EventDayDialog {...days.dialog} />
                </SettingRow>
            )}
            <SettingRow {...row('ratingCategories', ['registrationForm', 'publicResults'])} stacked>
                <RatingCategoriesForEvent embedded />
            </SettingRow>
            <EventInputSetting
                field={'mixedTeamTerm'}
                {...row('mixedTeamTerm', ['certificates'])}
                emptyLabel={t('settings.raceOffice.mixedTeamTerm.empty')}
            />
        </SettingSection>
    )
}

const RegistrationsSection = (ro: ReadOnly) => {
    const {t} = useTranslation()
    const row = useRowText()
    const {event} = useEventSettings()
    const requirements = useEntityAdministration<ParticipantRequirementForEventDto>(
        t('participantRequirement.participantRequirements'),
        {entityCreate: false, entityUpdate: false},
    )
    return (
        <SettingSection
            title={t('settings.sections.registrations')}
            {...ro}
            advanced={
                event.challengeEvent ? (
                    <>
                        <EventSwitchSetting
                            field={'allowSelfSubmission'}
                            {...row('selfSubmission', ['competitionPage'])}
                        />
                        <EventSwitchSetting
                            field={'submissionNeedsVerification'}
                            {...row('verification', ['publicResults'])}
                        />
                    </>
                ) : undefined
            }>
            <EventInputSetting
                field={'registrationAvailableFrom'}
                kind={'datetime'}
                {...row('registrationFrom', ['registrationForm', 'startPage'])}
                emptyLabel={t('settings.raceOffice.registrationFrom.empty')}
            />
            <EventInputSetting
                field={'registrationAvailableTo'}
                kind={'datetime'}
                {...row('registrationTo', ['registrationForm', 'startPage'])}
                emptyLabel={t('settings.raceOffice.registrationTo.empty')}
            />
            <EventInputSetting
                field={'lateRegistrationAvailableTo'}
                kind={'datetime'}
                {...row('lateRegistrationTo', ['registrationForm', 'invoices'], true)}
                emptyLabel={t('settings.raceOffice.lateRegistrationTo.empty')}
            />
            <EventSwitchSetting
                field={'allowParticipantSelfRegistration'}
                {...row('selfRegistration', ['registrationForm'])}
            />
            <EventSwitchSetting
                field={'allowCrossClubRegistration'}
                {...row('crossClub', ['registrationForm'], true)}
            />
            {/* Die Regel steht hier; die Fixierung der Meldungen wendet sie an (ADR-0119). */}
            <EventSwitchSetting
                field={'teamNumbersAsStartNumbers'}
                {...row('teamNumbers', ['finalize', 'schedule', 'execution'], true)}
            />
            <SettingRow
                {...row('requirements', ['participants', 'helperApp', 'dashboard'])}
                stacked>
                <ParticipantRequirementForEventTable {...requirements.table} />
            </SettingRow>
        </SettingSection>
    )
}

const RaceDaySection = (ro: ReadOnly) => {
    const {t} = useTranslation()
    const row = useRowText()
    const modes = ['SCHIEDSRICHTER', 'REGATTABUERO', 'DEAKTIVIERT'] as const
    return (
        <SettingSection
            title={t('settings.sections.raceDay')}
            {...ro}
            advanced={
                <>
                    <EventSwitchSetting
                        field={'executionAutoRefresh'}
                        {...row('autoRefresh', ['execution'])}
                    />
                    <RefreshSecondsSetting />
                </>
            }>
            <EventSelectSetting
                field={'chainProgressionMode'}
                {...row('chainProgression', ['schedule', 'dashboard'], true)}
                options={modes.map(mode => ({
                    value: mode,
                    label: t(`settings.raceOffice.chainProgression.options.${mode}`),
                }))}
            />
            <EventSwitchSetting
                field={'autoCreateFollowingRounds'}
                {...row('followingRounds', ['execution', 'competitionPage'], true)}
            />
        </SettingSection>
    )
}

/** Der Takt ist eine Zahl mit Grenzen; gespeichert wird mit „Übernehmen" wie bei Textfeldern. */
const RefreshSecondsSetting = () => {
    const {t} = useTranslation()
    const row = useRowText()
    const {event, save, statusOf} = useEventSettings()
    const editable = useSettingsEditable()
    const stored = String(clampRefreshSeconds(event.executionAutoRefreshSeconds))
    const [draft, setDraft] = useState(stored)
    const dirty = draft !== stored
    useSettingsDraft(dirty)
    const commit = () => {
        if (dirty)
            void save('executionAutoRefreshSeconds', {
                executionAutoRefreshSeconds: clampRefreshSeconds(Number(draft)),
            })
    }
    return (
        <SettingRow
            {...row('autoRefreshSeconds', ['execution'])}
            status={statusOf('executionAutoRefreshSeconds')}
            value={t('settings.raceOffice.autoRefreshSeconds.value', {count: Number(stored)})}
            control={
                editable ? (
                    <TextField
                        size={'small'}
                        type={'number'}
                        value={draft}
                        disabled={!event.executionAutoRefresh}
                        onChange={e => setDraft(e.target.value)}
                        onBlur={commit}
                        onKeyDown={e => e.key === 'Enter' && commit()}
                        slotProps={{
                            htmlInput: {
                                min: AUTO_REFRESH_MIN_SECONDS,
                                max: AUTO_REFRESH_MAX_SECONDS,
                                'aria-label': t('settings.raceOffice.autoRefreshSeconds.label'),
                            },
                        }}
                        sx={{width: 110}}
                    />
                ) : undefined
            }
        />
    )
}

const ResultsSection = (ro: ReadOnly) => {
    const {t} = useTranslation()
    const row = useRowText()
    const {event} = useEventSettings()
    const visibilities = ['FINISHED_ONLY', 'RESULTS_COMPLETE'] as const
    return (
        <SettingSection title={t('settings.sections.results')} {...ro}>
            <EventSelectSetting
                field={'publicResultsVisibility'}
                {...row('publicResults', ['publicResults', 'athleteBoard', 'boards'], true)}
                options={visibilities.map(v => ({
                    value: v,
                    label: t(`settings.raceOffice.publicResults.options.${v}`),
                }))}
            />
            {/* Freigabe-Schritt optional (ADR-0122); Vorgabe aus. */}
            <EventSwitchSetting
                field={'resultsRequireRelease'}
                {...row('resultsRelease', ['publicResults', 'boards', 'execution'], true)}
            />
            <SettingRow
                {...row('templates', ['certificates'])}
                stacked
                value={
                    <GlobalTemplates
                        kinds={[
                            'AWARD_CERTIFICATE',
                            'CERTIFICATE_OF_PARTICIPATION',
                            'START_LIST',
                            'REGISTRATION_REPORT',
                        ]}
                    />
                }
                inherited={<GlobalSettingsLink />}
            />
            <SettingRow {...row('exportBundle', ['exportPdf'])} stacked>
                <ExportBundleCard eventId={event.id} embedded />
            </SettingRow>
        </SettingSection>
    )
}

const CashSection = (ro: ReadOnly) => {
    const {t} = useTranslation()
    const row = useRowText()
    return (
        <SettingSection title={t('settings.sections.cash')} {...ro}>
            <EventInputSetting
                field={'invoicePrefix'}
                {...row('invoicePrefix', ['invoices'])}
                emptyLabel={t('settings.raceOffice.invoicePrefix.empty')}
            />
            <EventInputSetting
                field={'paymentDueBy'}
                kind={'date'}
                {...row('paymentDueBy', ['invoices'])}
                emptyLabel={t('settings.raceOffice.paymentDueBy.empty')}
            />
            <EventInputSetting
                field={'latePaymentDueBy'}
                kind={'date'}
                {...row('latePaymentDueBy', ['invoices'])}
                emptyLabel={t('settings.raceOffice.paymentDueBy.empty')}
            />
            <PayeeSetting kind={'bankAccount'} />
            <PayeeSetting kind={'contact'} />
            <SettingRow
                {...row('invoiceTemplate', ['invoices'])}
                stacked
                value={<GlobalTemplates kinds={['INVOICE']} />}
                inherited={<GlobalSettingsLink />}
            />
        </SettingSection>
    )
}

/** Nur wer die Vorlagen verwalten darf, bekommt den Weg dorthin (die Seite verlangt UPDATE TEMPLATE). */
const GlobalSettingsLink = () => {
    const {t} = useTranslation()
    const {close} = useAppSettings()
    const user = useUser()
    if (!user.checkPrivilege(updateTemplateGlobal)) return null
    return (
        <TextLink to={'/organizer/templates'} search={{tab: 'defaults'}} onClick={close}>
            {t('settings.raceOffice.globalLink')}
        </TextLink>
    )
}

type TemplateKind =
    | 'AWARD_CERTIFICATE'
    | 'CERTIFICATE_OF_PARTICIPATION'
    | 'START_LIST'
    | 'REGISTRATION_REPORT'
    | 'INVOICE'

/**
 * Die Vorlagen gelten heute für alle Veranstaltungen (eine Zuweisung je Veranstaltung lässt sich
 * schreiben, aber nicht lesen); gezeigt wird der wirksame Wert des Ausrichters.
 */
const GlobalTemplates = ({kinds}: {kinds: TemplateKind[]}) => {
    const {t} = useTranslation()
    const user = useUser()
    const {event} = useEventSettings()
    const query = catalogQuery(event.id)
    // Die Namen der Vorlagen liest, wer die Kataloge lesen darf (READ TEMPLATE); sonst steht nur,
    // ob eine eigene Vorlage zugewiesen ist. Mit `?event=` gilt die Zuordnung der Veranstaltung.
    const mayReadNames = user.checkPrivilege(readTemplateGlobal)
    const {data: docTypes} = useFetch(signal => getDocumentTemplateTypes({signal, query}), {
        deps: [event.id],
    })
    const {data: docTemplates} = useFetch(signal => getDocumentTemplates({signal, query}), {
        preCondition: () => mayReadNames,
        deps: [mayReadNames, event.id],
    })
    const {data: gapTypes} = useFetch(signal => getGapDocumentTemplateTypes({signal, query}), {
        deps: [event.id],
    })
    const {data: gapTemplates} = useFetch(signal => getGapDocumentTemplates({signal, query}), {
        preCondition: () => mayReadNames,
        deps: [mayReadNames, event.id],
    })
    const nameOf = (kind: TemplateKind): string => {
        const gap = gapTypes?.find(x => x.type === kind)
        const doc = docTypes?.find(x => x.type === kind)
        const id = (gap ?? doc)?.assignedTemplate?.value
        if (!id) return t('settings.raceOffice.templates.builtIn')
        const name =
            gapTemplates?.data.find(x => x.id === id)?.name ??
            docTemplates?.data.find(x => x.id === id)?.name
        return name ?? t('settings.raceOffice.templates.custom')
    }
    return (
        <Stack component={'span'} spacing={0.25}>
            {kinds.map(kind => (
                <span key={kind}>
                    {t(`settings.raceOffice.templates.kinds.${kind}`)}: {nameOf(kind)}
                </span>
            ))}
        </Stack>
    )
}

/**
 * Bankverbindung und Kontakt der Rechnungen: je Veranstaltung zuweisbar; ohne eigene Zuweisung
 * gilt die Vorgabe des Ausrichters (so rechnet der Server, `InvoiceService`).
 */
const PayeeSetting = ({kind}: {kind: 'bankAccount' | 'contact'}) => {
    const {t} = useTranslation()
    const row = useRowText()
    const feedback = useFeedback()
    const {event} = useEventSettings()
    const editable = useSettingsEditable()
    const {notifyChanged} = useAppSettings()
    const [status, setStatus] = useState<SettingStatus>('idle')
    const [stamp, setStamp] = useState(0)

    const isBank = kind === 'bankAccount'
    const catalog = catalogQuery(event.id)
    const {data: accounts} = useFetch(
        signal => getBankAccounts({signal, query: {limit: 200, ...catalog}}),
        {preCondition: () => isBank, deps: [isBank, event.id]},
    )
    const {data: contacts} = useFetch(
        signal => getContacts({signal, query: {limit: 200, ...catalog}}),
        {preCondition: () => !isBank, deps: [isBank, event.id]},
    )
    const options = isBank
        ? accounts?.data.map(a => ({id: a.id, label: bankAccountLabel(a)}))
        : contacts?.data.map(c => ({id: c.id, label: contactLabel(c)}))

    // Eigene Zuweisung der Veranstaltung; ohne sie liefert der Server die geltende Vorgabe des
    // Ausrichters als `inherited` mit (kein zweiter Abruf ohne `event`, der beim Ausrichter prüft).
    const {data: ownBank} = useFetch(
        signal => getAssignedBankAccount({signal, query: {event: event.id}}),
        {preCondition: () => isBank, deps: [isBank, event.id, stamp]},
    )
    const {data: ownContact} = useFetch(
        signal => getAssignedContact({signal, query: {event: event.id}}),
        {preCondition: () => !isBank, deps: [isBank, event.id, stamp]},
    )
    const view = isBank
        ? payeeView(payeeState(ownBank), bankAccountLabel)
        : payeeView(payeeState(ownContact), contactLabel)
    const own = view.ownId
    const none = t('settings.value.none')

    const change = async (value: string) => {
        setStatus('saving')
        const id = value === '' ? undefined : value
        const {error} = isBank
            ? await assignBankAccount({body: {event: event.id, bankAccount: id}})
            : await assignContact({body: {event: event.id, contact: id}})
        if (error) {
            setStatus('error')
            feedback.error(t('settings.error.save'))
        } else {
            setStatus('saved')
            setStamp(Date.now())
            notifyChanged()
        }
    }

    return (
        <SettingRow
            {...row(kind, ['invoices'])}
            stacked
            status={status}
            value={view.effective ?? none}
            inherited={
                own === null
                    ? t('settings.raceOffice.payee.inherited', {value: view.inherited ?? none})
                    : undefined
            }
            control={
                options?.length === 0 ? (
                    // Leerer Katalog: sagen, wer ihn pflegt, statt einer Auswahl ohne Einträge (R-38).
                    <OrganizerCatalogNotice catalog={kind} empty />
                ) : editable && options && own !== undefined ? (
                    <TextField
                        select
                        size={'small'}
                        value={own ?? ''}
                        onChange={e => void change(e.target.value)}
                        slotProps={{
                            htmlInput: {'aria-label': t(`settings.raceOffice.${kind}.label`)},
                            select: {displayEmpty: true},
                        }}
                        sx={{minWidth: {xs: '100%', sm: 360}, maxWidth: '100%'}}>
                        <MenuItem value={''}>
                            {view.defaultKnown
                                ? t('settings.raceOffice.payee.useDefault', {
                                      value: view.inherited ?? none,
                                  })
                                : t('settings.raceOffice.payee.useDefaultPlain')}
                        </MenuItem>
                        {options.map(o => (
                            <MenuItem key={o.id} value={o.id}>
                                {o.label}
                            </MenuItem>
                        ))}
                    </TextField>
                ) : undefined
            }
        />
    )
}

/** „Dieses Gerät" des Regattabüros: die Darstellung des Zeitplans. */
export const RaceOfficeDeviceSettings = ({
    shortLabels,
    toggleShortLabels,
    openExecutionInNewTab,
    setOpenExecutionInNewTab,
}: {
    shortLabels: boolean
    toggleShortLabels: () => void
    openExecutionInNewTab: boolean
    setOpenExecutionInNewTab: (value: boolean) => void
}) => {
    const {t} = useTranslation()
    const text = (key: 'shortLabels' | 'newWindow') => ({
        label: t(`settings.device.schedule.${key}.label`),
        effect: t(`settings.device.schedule.${key}.effect`),
        affects: [t('settings.affects.schedule')],
    })
    return (
        <SettingSection title={t('settings.device.schedule.title')}>
            <SettingRow
                {...text('shortLabels')}
                control={
                    <Switch
                        checked={shortLabels}
                        onChange={toggleShortLabels}
                        inputProps={{'aria-label': text('shortLabels').label}}
                    />
                }
            />
            <SettingRow
                {...text('newWindow')}
                control={
                    <Switch
                        checked={openExecutionInNewTab}
                        onChange={(_, checked) => setOpenExecutionInNewTab(checked)}
                        inputProps={{'aria-label': text('newWindow').label}}
                    />
                }
            />
        </SettingSection>
    )
}
