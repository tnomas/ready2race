import {Box, Grid2} from '@mui/material'
import {useTranslation} from 'react-i18next'
import {PageHeader} from '@components/ui'
import {useUser} from '@contexts/user/UserContext.ts'
import {useMemo} from 'react'
import {UpcomingEventsWidget} from '@components/dashboard/UpcomingEventsWidget.tsx'
import {EventRegistrationsWidget} from '@components/dashboard/EventRegistrationsWidget.tsx'
import {readRegistrationGlobal} from '@authorization/privileges.ts'
import {TasksWidget} from '@components/dashboard/TasksWidget.tsx'
import {ShiftWidget} from '@components/dashboard/ShiftWidget.tsx'
import {CurrentEventsWidget} from '@components/dashboard/CurrentEventsWidget.tsx'

import PendingClubRepresentativeAlert from '@components/user/PendingClubRepresentativeAlert.tsx'
import {MyPersonsWidget} from '@components/dashboard/MyPersonsWidget.tsx'
import {PersonalStartCard} from '@components/dashboard/PersonalStartCard.tsx'
import {
    accountKind,
    isClubAccount,
    showsEmptyOwnWork,
} from '@components/dashboard/accountStartLogic.ts'
import {ClubStartCard} from '@components/dashboard/ClubStartCard.tsx'

const Dashboard = () => {
    const {t} = useTranslation()
    const user = useUser()

    const {
        userId,
        clubId,
        registrationReadPrivilege,
        eventReadAny,
        personal,
        clubOnly,
        showEmptyOwnWork,
    } = useMemo(() => {
        const facts = {
            readsEvents: user.loggedIn && user.getPrivilegeScope('READ', 'EVENT') !== undefined,
            hasClub: user.loggedIn && user.clubId !== undefined,
            hasMaterialProvider: user.loggedIn && user.materialProviderId !== undefined,
            readsAllEvents: user.loggedIn && user.getPrivilegeScope('READ', 'EVENT') === 'GLOBAL',
        }
        return {
            showEmptyOwnWork: user.loggedIn && showsEmptyOwnWork(facts),
            // Konto, das nur für seinen Verein arbeitet: bekommt seine Übersicht mit dem Stand je
            // Veranstaltung statt der allgemeinen Kacheln.
            clubOnly:
                user.loggedIn &&
                isClubAccount({
                    readsEvents: user.getPrivilegeScope('READ', 'EVENT') !== undefined,
                    hasClub: user.clubId !== undefined,
                    hasMaterialProvider: user.materialProviderId !== undefined,
                    readsAllEvents: user.getPrivilegeScope('READ', 'EVENT') === 'GLOBAL',
                }),
            // Konto ohne Verwaltungsaufgabe (Athletin, Elternteil, frisch registriert): bekommt
            // statt leerer Kacheln gesagt, was es hier tun kann.
            personal:
                user.loggedIn &&
                accountKind({
                    readsEvents: user.getPrivilegeScope('READ', 'EVENT') !== undefined,
                    hasClub: user.clubId !== undefined,
                    hasMaterialProvider: user.materialProviderId !== undefined,
                }) === 'personal',
            userId: user.loggedIn && user.id,
            // Irgendein Leserecht auf Veranstaltungen (auch OWN, etwa Vereinsvertretungen)
            eventReadAny: user.loggedIn && user.getPrivilegeScope('READ', 'EVENT') !== undefined,
            clubId: user.loggedIn && user.clubId,
            registrationReadPrivilege: user.checkPrivilege(readRegistrationGlobal),
        }
    }, [user])

    return (
        <Box>
            <PageHeader title={t('navigation.titles.dashboard')} />
            <Grid2
                container
                spacing={{xs: 1.5, lg: 3}}
                alignContent={'flex-start'}
                alignItems={'stretch'}>
                <PendingClubRepresentativeAlert gridItem />
                {personal && <PersonalStartCard />}
                {/* „Mein Event“ der verbundenen Personen (ADR-0129): für persönliche Konten der
                    Hauptinhalt, für alle anderen nur, wenn es eine Verbindung gibt. */}
                {userId && <MyPersonsWidget userId={userId} showEmpty={personal} />}
                {/* Reihenfolge: erst der Einstieg in die Veranstaltungen, dann was die Person
                    selbst zu tun hat (Aufgaben, Schichten), dann Neues (Anmeldungen); Vereine
                    sehen gleich danach die offenen Meldestrecken. */}
                {clubOnly && clubId && <ClubStartCard clubId={clubId} />}
                {eventReadAny && !clubOnly && <CurrentEventsWidget />}
                {clubId && !clubOnly && <UpcomingEventsWidget />}
                {/* Die eigenen Aufgaben und Schichten liefert der Server jedem Konto (OwnAccess,
                    d69a42da) – auch dem eingeteilten Helfer ohne READ EVENT (Befund R-43). */}
                {userId && (
                    <>
                        <TasksWidget userId={userId} showEmpty={showEmptyOwnWork} />
                        <ShiftWidget userId={userId} showEmpty={showEmptyOwnWork} />
                    </>
                )}
                {registrationReadPrivilege && <EventRegistrationsWidget />}
            </Grid2>
        </Box>
    )
}

export default Dashboard
