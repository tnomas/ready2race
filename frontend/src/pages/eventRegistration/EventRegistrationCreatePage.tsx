import {useEffect, useMemo, useRef, useState} from 'react'
import {useForm} from 'react-hook-form-mui'
import {
    addEventRegistration,
    CompetitionRegistrationSingleUpsertDto,
    CompetitionRegistrationTeamUpsertDto,
    CompetitionRegistrationUpsertDto,
    EventRegistrationParticipantUpsertDto,
    EventRegistrationUpsertDto,
    getClub,
    getEventRegistrationTemplate,
    setMaterialRequests,
} from '../../api'
import {useFeedback, useFetch} from '@utils/hooks.ts'
import {useTranslation} from 'react-i18next'
import {eventRegisterIndexRoute, eventRegisterRoute} from '@routes'
import {Result} from '@components/Result.tsx'
import {ButtonLink, PageHeader, ErrorState, LoadingState} from '@components/ui'
import {buildEventTrail} from '@utils/navigation/breadcrumbs.ts'
import {useEventAreaCrumb} from '../event/useEventPlace.ts'
import EventRegistrationForm from '../../components/eventRegistration/EventRegistrationForm.tsx'
import EventRegistrationProvider from '@contexts/eventRegistration/EventRegistrationProvider.tsx'
import {useBlocker} from '@tanstack/react-router'
import {useUser} from '@contexts/user/UserContext.ts'
import {format} from 'date-fns'
import {Alert, AlertTitle, Box, Button, Stack, Typography} from '@mui/material'
import {isRequestNetworkError, runRequest} from '@utils/request.ts'
import {MaterialErrorKey, materialErrorKey} from '@components/material/materialErrors.ts'
import {useConfirmation} from '@contexts/confirmation/ConfirmationContext.ts'
import {shouldConfirmDiscard, shouldConfirmLeaving} from '@utils/entityDialog.ts'
import {readSessionToken} from '@contexts/user/sessionToken.ts'
import {
    afterSubmitSteps,
    buildRegistrationSummary,
    RegistrationSummary,
    submitErrorKey,
    templateToFormData,
} from '@components/eventRegistration/eventRegistrationLogic.ts'
import {
    activeMaterialOfferIds,
    closedOfferIdsOf,
    initialMaterialEntries,
    materialRequestUpdates,
    removedMaterialRequests,
} from '@components/eventRegistration/materialRegistrationLogic.ts'
import {useFormatMoney} from '@utils/money.ts'
import {
    draftDiffers,
    draftFitsTemplate,
    draftKey,
    parseDraft,
    RegistrationDraft,
    serializeDraft,
} from '@components/eventRegistration/registrationDraft.ts'

// Der Speicher des Browsers kann fehlen oder voll sein (privater Modus): Der Entwurf ist eine
// Hilfe, kein Muss – ohne Speicher arbeitet der Assistent wie bisher.
const readStored = (key: string): string | null => {
    try {
        return window.localStorage.getItem(key)
    } catch {
        return null
    }
}
const writeStored = (key: string, value: string) => {
    try {
        window.localStorage.setItem(key, value)
    } catch {
        // siehe oben
    }
}
const removeStored = (key: string) => {
    try {
        window.localStorage.removeItem(key)
    } catch {
        // siehe oben
    }
}

export type CompetitionRegistrationSingleFormData = CompetitionRegistrationSingleUpsertDto & {
    locked: boolean
    isLate: boolean
    materialOfferIds: string[]
}

export type EventRegistrationParticipantFormData = Omit<
    EventRegistrationParticipantUpsertDto,
    'competitionsSingle'
> & {
    competitionsSingle?: CompetitionRegistrationSingleFormData[]
}

export type CompetitionRegistrationTeamFormData = CompetitionRegistrationTeamUpsertDto & {
    locked: boolean
    isLate: boolean
    materialOfferIds: string[]
}

export type CompetitionRegistrationFormData = Omit<CompetitionRegistrationUpsertDto, 'teams'> & {
    teams: CompetitionRegistrationTeamFormData[]
}

export type EventRegistrationFormData = {
    participants: EventRegistrationParticipantFormData[]
    competitionRegistrations: CompetitionRegistrationFormData[]
    message?: string
}

// TODO: validate/sanitize basepath (also in routes.tsx)
const basepath = document.getElementById('ready2race-root')!.dataset.basepath

type MaterialSyncFailure = {
    competitionName: string
    /** „Team 2" bzw. Name der Person – zwei Boote desselben Wettkampfs auseinanderhalten. */
    entryLabel: string
    network: boolean
    /** Fachlicher Grund mit eigenem Text (Vergabe geschlossen, Art nicht im Bedarf, …). */
    reasonKey: MaterialErrorKey | null
}

const formDataToRequest = (formData: EventRegistrationFormData): EventRegistrationUpsertDto => ({
    participants: formData.participants.map(p => ({
        ...p,
        competitionsSingle: p.competitionsSingle
            ?.filter(s => !s.locked)
            .map(s => {
                const single: CompetitionRegistrationSingleUpsertDto = {
                    id: s.id,
                    competitionId: s.competitionId,
                    optionalFees: s.optionalFees,
                    ratingCategory: s.ratingCategory !== 'none' ? s.ratingCategory : undefined,
                }
                return single
            }),
    })),
    competitionRegistrations: formData.competitionRegistrations.map(r => ({
        ...r,
        teams: r.teams
            .filter(t => !t.locked)
            .map(t => {
                const team: CompetitionRegistrationTeamUpsertDto = {
                    id: t.id,
                    clubId: t.clubId,
                    optionalFees: t.optionalFees,
                    namedParticipants: t.namedParticipants,
                    ratingCategory: t.ratingCategory !== 'none' ? t.ratingCategory : undefined,
                }
                return team
            }),
    })),
    message: formData.message,
    callbackUrl: location.origin + (basepath ? `/${basepath}` : '') + '/challenge/',
})

const EventRegistrationCreatePage = () => {
    const {t} = useTranslation()
    const formatMoney = useFormatMoney()
    const areaCrumb = useEventAreaCrumb()

    const user = useUser()
    const feedback = useFeedback()
    const [registrationWasSuccessful, setRegistrationWasSuccessful] = useState<boolean>(false)
    const [submitting, setSubmitting] = useState(false)
    const submittingRef = useRef(false)
    const [submitError, setSubmitError] = useState<string | null>(null)
    const submitErrorRef = useRef<HTMLDivElement>(null)
    const [submittedSummary, setSubmittedSummary] = useState<RegistrationSummary | null>(null)
    // Wettkämpfe, deren Materialwahl nach dem Speichern der Meldung nicht übernommen wurde.
    const [materialFailures, setMaterialFailures] = useState<MaterialSyncFailure[]>([])
    const confirmation = useConfirmation()
    const {eventId} = eventRegisterRoute.useParams()
    // Das Regattabüro meldet für einen Verein (`?club=`); ohne Angabe gilt der eigene Verein.
    const {club: forClubId} = eventRegisterIndexRoute.useSearch()
    const clubQuery = forClubId ? {clubId: forClubId} : undefined
    // Entwurf auf diesem Gerät: nur für die Meldung des eigenen Vereins, nicht im Regattabüro.
    const draftStorageKey =
        !forClubId && user.loggedIn && user.clubId ? draftKey(eventId, user.clubId) : null
    // Der Entwurf gehört dem Konto, das ihn schreibt (Namen und Jahrgänge, siehe registrationDraft.ts).
    const draftOwner = user.loggedIn ? user.id : ''
    const draftCleared = useRef(false)
    const clearDraft = () => {
        draftCleared.current = true
        if (draftStorageKey) removeStored(draftStorageKey)
    }
    const {data: forClub} = useFetch(signal => getClub({signal, path: {clubId: forClubId!}}), {
        preCondition: () => forClubId !== undefined,
        deps: [forClubId],
    })

    const [templateOffline, setTemplateOffline] = useState(false)
    const {
        data,
        reload,
        error: templateError,
        pending: templatePending,
    } = useFetch(
        signal => getEventRegistrationTemplate({signal, path: {eventId}, query: clubQuery}),
        {
            onPanic: () => setTemplateOffline(true),
            onResponse: () => setTemplateOffline(false),
            deps: [eventId, forClubId],
        },
    )

    const onSubmit = async () => {
        // Sperre gegen Doppelklick, bevor der nächste Render den Knopf deaktiviert.
        if (submittingRef.current) return
        submittingRef.current = true
        setSubmitError(null)
        const values = formContext.getValues()
        const {error} = await runRequest(setSubmitting, () =>
            addEventRegistration({
                path: {eventId: eventId},
                query: clubQuery,
                body: formDataToRequest(values),
            }),
        )
        const key = submitErrorKey(error)
        if (key !== null) {
            submittingRef.current = false
            // Eingaben bleiben stehen: Fehler beheben und erneut absenden.
            // Entferntes Team mit Materialanfrage bei geschlossener Vergabe: sagen, welches.
            const blockedRemovals = removedMaterialRequests(
                initialMaterial,
                values,
                closedOfferIdsOf(data?.info ?? null),
            ).filter(r => r.blocked)
            const message =
                key === 'common.error.notFound'
                    ? t(key, {entity: t('event.event')})
                    : key === 'event.registration.error.callbackUrlNotAllowed'
                      ? t(key, {origin: window.location.origin})
                      : key === 'material.error.removalRequestsClosed'
                        ? t(key, {
                              entries:
                                  blockedRemovals
                                      .map(
                                          r =>
                                              `${r.competitionName} · ${r.entryLabel} (${r.providerName})`,
                                      )
                                      .join(', ') || '–',
                          })
                        : t(key)
            // Ein bleibender Hinweis über dem Formular statt einer Einblendung, die verschwindet
            // und auf dem Telefon den Knopf verdeckt.
            setSubmitError(message)
            requestAnimationFrame(() => submitErrorRef.current?.scrollIntoView({block: 'center'}))
        } else {
            // Die Anmeldung ist gespeichert; die Material-Anfragen hängen an ihren Meldungs-IDs
            // und werden erst danach geschrieben (Fehler melden sich je Meldung einzeln).
            let failures: MaterialSyncFailure[] = []
            try {
                failures = await syncMaterialRequests(values)
            } finally {
                submittingRef.current = false
            }
            setMaterialFailures(failures)
            if (failures.length > 0) {
                feedback.error(
                    failures.some(f => f.network)
                        ? t('common.error.network')
                        : t('material.registration.errorSummary', {count: failures.length}),
                )
            }
            setSubmittedSummary(buildRegistrationSummary(values, data?.info ?? null))
            clearDraft()
            setRegistrationWasSuccessful(true)
        }
    }

    const registrationInfo = useMemo(() => data?.info ?? null, [data?.info])

    const formContext = useForm<EventRegistrationFormData>({
        defaultValues: {
            participants: [],
            competitionRegistrations: [],
        },
    })

    /**
     * Angebots-IDs je Meldung im Template (Ausgangszustand vor dieser Bearbeitung) - Grundlage
     * dafür, ob `setMaterialRequests` beim Speichern überhaupt nötig ist.
     */
    const templateMaterialOfferIds = useMemo(() => {
        const map = new Map<string, string[]>()
        data?.upsertableRegistration.competitionRegistrations.forEach(r => {
            r.teams?.forEach(t => {
                map.set(t.id, activeMaterialOfferIds(t.materialRequests))
            })
        })
        data?.upsertableRegistration.participants.forEach(p => {
            p.competitionsSingle?.forEach(s => {
                if (s.id) map.set(s.id, activeMaterialOfferIds(s.materialRequests))
            })
        })
        return map
    }, [data])

    /** Meldungen des Ausgangsstands mit aktiver Materialanfrage (entfernt = Rückzug). */
    const initialMaterial = useMemo(
        () =>
            data
                ? initialMaterialEntries(data.upsertableRegistration, data.info, n =>
                      t('event.registration.teamNumber', {number: n}),
                  )
                : [],
        [data, t],
    )

    /**
     * Schreibt je Meldung die gewählten Material-Angebote fest, wenn sie sich gegenüber dem
     * Template geändert haben. Fehlschläge unterbrechen die anderen Meldungen nicht und kommen
     * gesammelt zurück (Wettkampf, Netzfehler ja/nein); die Erfolgsseite listet sie, weil die
     * Anmeldung selbst zu diesem Zeitpunkt schon gespeichert ist.
     */
    const syncMaterialRequests = async (
        formData: EventRegistrationFormData,
    ): Promise<MaterialSyncFailure[]> => {
        const changed = materialRequestUpdates(
            formData,
            templateMaterialOfferIds,
            registrationInfo,
            n => t('event.registration.teamNumber', {number: n}),
        )
        if (changed.length === 0) return []

        // Die Sperre hält, bis alle Anfragen geschrieben sind; Netzfehler kommen als Ergebnis
        // zurück (runRequest), nicht als Ausnahme, und brechen die übrigen Meldungen nicht ab.
        const results = await runRequest(setSubmitting, () =>
            Promise.all(
                changed.map(async r => {
                    const {error} = await runRequest(undefined, () =>
                        setMaterialRequests({
                            path: {eventId: eventId, competitionRegistrationId: r.registrationId},
                            body: {offerIds: r.offerIds},
                        }),
                    )
                    return {r, error}
                }),
            ).then(data => ({data})),
        )
        return (results.data ?? [])
            .filter(({error}) => error !== undefined)
            .map(({r, error}) => ({
                competitionName: r.competitionName,
                entryLabel: r.entryLabel,
                network: isRequestNetworkError(error),
                reasonKey: materialErrorKey(error),
            }))
    }

    // Ungespeicherte Eingaben: Verlassen (Link, Zurück, Neuladen) fragt nach, wie in den Dialogen.
    const isDirty = formContext.formState.isDirty
    const blockLeaving = shouldConfirmDiscard({
        enabled: !registrationWasSuccessful,
        dirty: isDirty,
        submitting,
    })
    useBlocker({
        // Die Sitzung wird beim Navigieren gelesen, nicht beim Rendern: Das Abmelden löscht sie
        // unmittelbar vor seiner Navigation, ein Render dazwischen ist nicht garantiert.
        shouldBlockFn: () =>
            shouldConfirmLeaving({
                unsavedChanges: blockLeaving,
                signedIn: readSessionToken(false, Date.now(), undefined, {migrate: false}) !== null,
            })
                ? new Promise<boolean>(resolve =>
                      confirmation.confirmAction(() => resolve(false), {
                          title: draftStorageKey
                              ? t('event.registration.leave.titleDraft')
                              : t('entity.discard.title'),
                          content: t(
                              draftStorageKey
                                  ? 'event.registration.leave.contentDraft'
                                  : 'event.registration.leave.content',
                          ),
                          okText: t('event.registration.leave.ok'),
                          cancelText: t('entity.discard.keep'),
                          destructive: !draftStorageKey,
                          cancelAction: () => resolve(true),
                      }),
                  )
                : false,
        enableBeforeUnload: () => blockLeaving,
    })

    const {reset} = formContext
    // Stand des Servers als Formularwerte; Vergleichsgröße für den Entwurf.
    const freshRef = useRef<EventRegistrationFormData | null>(null)
    const [offeredDraft, setOfferedDraft] = useState<RegistrationDraft | null>(null)
    const [draftResumed, setDraftResumed] = useState(false)
    // Ein angebotener Entwurf bleibt liegen, bis er fortgesetzt, verworfen oder überschrieben ist.
    const offeredRef = useRef(false)
    useEffect(() => {
        if (!data) return
        const fresh = templateToFormData(data)
        freshRef.current = fresh
        reset(fresh)
        if (!draftStorageKey) return
        const draft = parseDraft(readStored(draftStorageKey), new Date(), draftOwner)
        if (draft && draftFitsTemplate(draft.data, fresh) && draftDiffers(draft.data, fresh)) {
            offeredRef.current = true
            setOfferedDraft(draft)
        } else {
            removeStored(draftStorageKey)
        }
    }, [data, reset, draftStorageKey, draftOwner])

    // Entwurf mitschreiben: jede Änderung, kurz verzögert. Ein angebotener, noch nicht
    // fortgesetzter Entwurf wird erst überschrieben, wenn wirklich neu eingegeben wird.
    const {watch} = formContext
    useEffect(() => {
        if (!draftStorageKey) return
        let timer: ReturnType<typeof setTimeout> | undefined
        const subscription = watch(() => {
            clearTimeout(timer)
            timer = setTimeout(() => {
                const fresh = freshRef.current
                if (!fresh || draftCleared.current) return
                // In einem anderen Tab abgemeldet: Dort sind die Entwürfe gelöscht worden, und dieses
                // Fenster schreibt sie nicht zurück (Namen und Jahrgänge blieben sonst auf dem Gerät).
                if (readSessionToken(false, Date.now(), undefined, {migrate: false}) === null) return
                const values = formContext.getValues()
                if (draftDiffers(values, fresh)) {
                    writeStored(draftStorageKey, serializeDraft(values, new Date(), draftOwner))
                    offeredRef.current = false
                    setOfferedDraft(null)
                } else if (!offeredRef.current) {
                    removeStored(draftStorageKey)
                }
            }, 600)
        })
        return () => {
            clearTimeout(timer)
            subscription.unsubscribe()
        }
    }, [watch, draftStorageKey, draftOwner, formContext])

    const resumeDraft = () => {
        if (!offeredDraft) return
        // Die Vorgabewerte bleiben der Serverstand: Das Formular gilt danach als geändert.
        reset(offeredDraft.data, {keepDefaultValues: true})
        offeredRef.current = false
        setOfferedDraft(null)
        setDraftResumed(true)
    }
    const discardDraft = () => {
        if (draftStorageKey) removeStored(draftStorageKey)
        offeredRef.current = false
        setOfferedDraft(null)
    }

    if (templatePending) return <LoadingState />
    if (templateOffline || templateError || !data)
        return <ErrorState onRetry={reload} message={t('appReview.registrationError')} />
    return (
        <EventRegistrationProvider info={registrationInfo}>
            {/* Ein Wurzelelement: das Layout verteilt seine Kinder sonst über die volle Höhe. */}
            <Box>
                <PageHeader
                    title={t('event.registration.page.title')}
                    subtitle={
                        forClubId
                            ? t('event.registration.office.forClub', {
                                  club: forClub?.name ?? '…',
                              })
                            : // Der Name der Veranstaltung steht schon in Kopfleiste und Pfad.
                              undefined
                    }
                    breadcrumbs={buildEventTrail({
                        eventId,
                        eventName: registrationInfo?.name,
                        area: areaCrumb,
                        trail: [{label: t('event.registration.page.title')}],
                    })}
                />
                {registrationWasSuccessful ? (
                    <Result
                        status={'SUCCESS'}
                        title={t('event.registration.success.title')}
                        subtitle={[
                            submittedSummary &&
                                t('event.registration.success.entries', {
                                    count:
                                        submittedSummary.openEntries +
                                        submittedSummary.lockedEntries,
                                }),
                            submittedSummary &&
                                submittedSummary.fees.regular + submittedSummary.fees.late > 0 &&
                                t('event.registration.success.amount', {
                                    amount: formatMoney(
                                        submittedSummary.fees.regular + submittedSummary.fees.late,
                                    ),
                                }),
                        ]
                            .filter(Boolean)
                            .join(' ')}
                        extra={
                            <Stack spacing={2} alignItems={'center'}>
                                {/* Was jetzt passiert: Der Verein soll nicht raten müssen, ob
                                    noch etwas zu tun ist. */}
                                {submittedSummary && !forClubId && (
                                    <Box sx={{textAlign: 'left', maxWidth: 480}}>
                                        <Typography variant={'subtitle2'} component={'h3'}>
                                            {t('event.registration.success.next.title')}
                                        </Typography>
                                        <Box
                                            component={'ul'}
                                            sx={{m: 0, mt: 0.5, pl: 2.5, color: 'text.secondary'}}>
                                            {afterSubmitSteps(
                                                submittedSummary,
                                                registrationInfo?.state,
                                            ).map(step => (
                                                <Typography
                                                    component={'li'}
                                                    variant={'body2'}
                                                    key={step}>
                                                    {t(`event.registration.success.next.${step}`)}
                                                </Typography>
                                            ))}
                                        </Box>
                                    </Box>
                                )}
                                {forClubId && (
                                    <Typography variant={'body2'} color={'text.secondary'}>
                                        {t('event.registration.success.subtitle')}
                                    </Typography>
                                )}
                                {materialFailures.length > 0 && (
                                    <Alert severity={'warning'} sx={{textAlign: 'left'}}>
                                        {t('material.registration.errorAfterSave', {
                                            competitions: materialFailures
                                                .map(f => `${f.competitionName} · ${f.entryLabel}`)
                                                .join(', '),
                                        })}
                                        {/* Fachliche Gründe je Wettkampf: „erneut absenden“
                                            hilft bei geschlossener Vergabe nicht, das muss dastehen. */}
                                        {materialFailures.some(f => f.reasonKey !== null) && (
                                            <Box component={'ul'} sx={{m: 0, mt: 1, pl: 2.5}}>
                                                {materialFailures
                                                    .filter(f => f.reasonKey !== null)
                                                    .map((f, index) => (
                                                        <li key={index}>
                                                            {`${f.competitionName} · ${f.entryLabel}: ${t(f.reasonKey!)}`}
                                                        </li>
                                                    ))}
                                            </Box>
                                        )}
                                    </Alert>
                                )}
                                {/* Zwei Wege statt einer Sackgasse. „Ansehen und bearbeiten" führt zurück in
                                dieses Formular, frisch vom Server geladen: Es ist der Ort, an dem ein
                                Verein seine Meldung sieht und ändert (die Meldungsliste der
                                Veranstaltung ist der Veranstaltung vorbehalten). */}
                                <Stack
                                    direction={{xs: 'column', sm: 'row'}}
                                    spacing={1}
                                    sx={{mt: 1}}
                                    justifyContent={'center'}>
                                    {forClubId ? (
                                        <ButtonLink
                                            to={'/event/$eventId'}
                                            params={{eventId}}
                                            search={{tab: 'registrations'}}
                                            variant={'contained'}>
                                            {t('event.registration.office.backToList')}
                                        </ButtonLink>
                                    ) : (
                                        <ButtonLink
                                            to={'/event/$eventId'}
                                            params={{eventId}}
                                            search={{tab: 'registrations'}}
                                            variant={'contained'}>
                                            {t('event.registration.success.toMyEntry')}
                                        </ButtonLink>
                                    )}
                                    <Button
                                        variant={'outlined'}
                                        sx={{cursor: 'pointer'}}
                                        onClick={() => {
                                            reload()
                                            setSubmittedSummary(null)
                                            setMaterialFailures([])
                                            setRegistrationWasSuccessful(false)
                                        }}>
                                        {t('event.registration.success.editRegistration')}
                                    </Button>
                                </Stack>
                            </Stack>
                        }
                    />
                ) : (
                    <Stack spacing={2}>
                        {forClubId && (
                            <Alert severity={'info'}>
                                {t('event.registration.office.forClubHint', {
                                    club: forClub?.name ?? '…',
                                })}
                            </Alert>
                        )}
                        {offeredDraft && (
                            <Alert severity={'info'}>
                                <AlertTitle>{t('event.registration.draft.title')}</AlertTitle>
                                {t('event.registration.draft.offer', {
                                    date: format(
                                        new Date(offeredDraft.savedAt),
                                        t('format.datetime'),
                                    ),
                                })}
                                <Stack direction={'row'} gap={1} flexWrap={'wrap'} sx={{mt: 1}}>
                                    <Button
                                        size={'small'}
                                        variant={'contained'}
                                        onClick={resumeDraft}
                                        sx={{cursor: 'pointer'}}>
                                        {t('event.registration.draft.resume')}
                                    </Button>
                                    <Button
                                        color={'inherit'}
                                        size={'small'}
                                        onClick={discardDraft}
                                        sx={{cursor: 'pointer'}}>
                                        {t('event.registration.draft.discard')}
                                    </Button>
                                </Stack>
                            </Alert>
                        )}
                        {draftResumed && !offeredDraft && !submitError && (
                            <Alert severity={'success'} onClose={() => setDraftResumed(false)}>
                                {t('event.registration.draft.resumed')}
                            </Alert>
                        )}
                        {submitError && (
                            <Alert
                                ref={submitErrorRef}
                                severity={'error'}
                                role={'alert'}
                                onClose={() => setSubmitError(null)}
                                sx={{scrollMarginTop: 96}}>
                                <AlertTitle>
                                    {t('event.registration.submitFailed.title')}
                                </AlertTitle>
                                {submitError} {t('event.registration.submitFailed.kept')}
                            </Alert>
                        )}
                        <EventRegistrationForm
                            onSubmit={onSubmit}
                            formContext={formContext}
                            submitting={submitting}
                            initialMaterial={initialMaterial}
                            draftKept={draftStorageKey !== null}
                        />
                    </Stack>
                )}
            </Box>
        </EventRegistrationProvider>
    )
}

export default EventRegistrationCreatePage
