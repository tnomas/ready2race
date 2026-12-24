import type {HelpContent} from './types.ts'

// Incidents, checklists, concepts, glossary, frequent questions – English.

export const incidents: HelpContent['incidents'] = {
    network: {
        title: 'The network is down',
        cause: 'Wi-Fi or mobile data has failed or is overloaded. The app reports “[[common.error.network]]” or shows “[[event.liveDashboard.connection.offline]]”.',
        now: [
            'Stay calm: what was saved stays saved.',
            'Timing stations keep taking times. They are stored on the device and sent later. Do not close the page.',
            'Everything else needs a network. Switch the most important device to the hotspot of a phone.',
            'Until then, keep track of calls, starts and times on paper.',
            'Back online: reload the page, check the state, enter what is on paper. Do not trigger anything twice.',
        ],
        card: 'Stations keep taking times. Otherwise: hotspot, write along on paper, after reconnecting reload and enter what is missing.',
        keywords:
            'internet wifi wi-fi wlan offline connection outage no signal mobile data failure',
    },
    'device-silent': {
        title: 'A device at a station is not sending',
        cause: 'The device has no network, the station is disarmed, the page is out of date or the app [[apps.ids.timing.name]] is switched off at the event.',
        now: [
            'On the device: does it say “not yet submitted”? Then only the network is missing. Keep taking times, leave the page open.',
            'Does it say “[[timing.board.armed.blockedTitle]]”? Hold the switch for one second.',
            'Reload the page. The station stays connected.',
            'If that does not help: in the [[workplace.names.leitstand]] workplace, share the station again under “[[timing.leitstand.tab.devices]]” and open the new link on the device.',
            'Until then, take the time at this station by hand and enter it later.',
        ],
        card: 'Network? Armed? Reload. Otherwise share the station again at the control desk. Until then time by hand.',
        keywords: 'phone tablet station capture no times not arriving not submitted sending',
    },
    'wrong-call': {
        title: 'The wrong race has been called',
        cause: 'A click on the wrong race, or automation has called a race whose turn has not come yet.',
        now: [
            'On the wrong race, choose “[[event.match.call.uncall]]”.',
            'Call the right race with “[[event.match.call.call]]”.',
            'Check whether the displays show the right race.',
        ],
        card: 'On the wrong race “Withdraw call”, then call the right one.',
        keywords: 'wrong call called by mistake misclick withdraw call preparing',
    },
    'start-missed': {
        title: 'The start was not recorded',
        cause: 'The boats are on their way, but nobody chose “[[event.competition.execution.match.control.markStarted]]”, or the start sequence did not run.',
        now: [
            'Choose “[[event.competition.execution.match.control.markStarted]]” at once. The race is then “Running”.',
            'Note the actual start time, to the tenth of a second if possible.',
            'With the built-in timing: in the [[workplace.names.leitstand]] under “[[timing.leitstand.tab.results]]”, the race offers “[[timing.leitstand.results.manualStart.action]]”. Enter the clock time; finish times already taken are computed at once.',
            'Without the built-in timing: enter the times by hand after the finish, in the competition under “[[event.competition.page.tabs.execution]]”.',
        ],
        card: '“Record start” at once, note the real start time. In Timing under Results: “Record start”.',
        keywords: 'start forgotten not started clock not running actual start missed',
    },
    'wrong-time': {
        title: 'A time is wrong',
        cause: 'Tapped too early or too late, assigned to the wrong boat, or transposed digits.',
        now: [
            'With the built-in timing: in the [[workplace.names.leitstand]] workplace, assign the time to the right boat under “[[timing.leitstand.tab.times]]”.',
            'Otherwise: open the competition, tab “[[event.competition.page.tabs.execution]]”, choose “[[event.competition.execution.results.enter]]” on the race and correct the time.',
            'If the result was already released: the correction withdraws the release. Check and release again.',
            'If a following round depends on the result: check who is in it.',
        ],
        card: 'Reassign the time at the control desk or correct it in the competition under Execution. Then release again.',
        keywords: 'wrong time typo mistyped correct transposed digits assignment wrong boat',
    },
    'finished-by-mistake': {
        title: 'A race was finished by mistake',
        cause: 'Tapped “[[event.competition.execution.match.control.finish]]” too early. With automation switched on, the next race has already been called as a result.',
        now: [
            'At the jetty: after finishing, the [[event.liveDashboard.title]] shows a notice at the top with “[[event.liveDashboard.control.reopen.action]]”. This works as long as no next round has been created from the race.',
            'In the race office: on the race, choose “[[event.competition.execution.match.control.reopen]]”. If the next round already exists, delete that round first.',
            'If the next race was called as a result and its turn has not come yet: choose “[[event.match.call.uncall]]” there.',
            'Bring the race to its regular end.',
        ],
        card: '“Reopen” at the jetty, “Undo finish” in the office. Withdraw the call of the following race that was called too early.',
        keywords: 'finished ended by mistake accidentally too early undo reopen',
    },
    'wrong-published': {
        title: 'A wrong result is public',
        cause: 'Released before it was checked, or release is not switched on for the event at all.',
        now: [
            'With release: on the race, choose “[[event.competition.execution.release.revoke]]”. The result is no longer public at once.',
            'Without release: put the race under review. It then counts as provisional.',
            'Correct the result, check it, and release it or resolve the review.',
            'If it has already been announced or awarded: inform the announcer and the prize-giving.',
        ],
        card: '“Withdraw release” or put the race under review. Correct. Inform the announcer.',
        keywords: 'wrongly published result public withdraw pull back release error mistake',
    },
    'boat-missing': {
        title: 'A boat is missing from the start list',
        cause: 'The team was entered after finalizing, it is withdrawn, or the round was created before it was entered.',
        now: [
            'Open the competition, tab “[[event.competition.page.tabs.registrations]]”: is the team entered? Does it have an entry number? Is it withdrawn?',
            'If the number is missing: under [[apps.areas.registrations]], choose “[[event.action.finalizeRegistrations.refinalize]]” and keep the assigned numbers.',
            'If the round already exists and has no results yet: delete the round and create it again.',
            'If the round already has results: the competition management decides whether the boat races in a later race.',
        ],
        card: 'Entered? Number assigned? Withdrawn? Finalize again (keep numbers), re-create a round without results.',
        keywords: 'team missing start list not on it forgotten late entry not seeded',
    },
    'session-expired': {
        title: 'The session has expired',
        cause: 'After six hours without activity the session ends. The app leads to the sign-in page, or a workplace shows “[[timing.board.banner.unauthorized]]”.',
        now: [
            'Sign in again. The app takes you back to where you were.',
            'Enter once more any input you had just started.',
            'Devices at stations, boards and scenes work with their own link and are not affected.',
        ],
        card: 'Sign in again. Devices with their own link (stations, boards) are not affected.',
        keywords: 'logged out signed out session login expired timeout',
    },
    'stale-display': {
        title: 'A display shows an old state',
        cause: 'The screen has lost the connection, the device is asleep, or the result has not been released yet.',
        now: [
            'Check whether it really is old: boards only show released results.',
            'Reload the page on the screen.',
            'Check the network of the screen. Switch off power saving and screen saver.',
            'If the board stays empty: was its link withdrawn, or the app [[apps.ids.boards.name]] switched off?',
        ],
        card: 'Released? Reload the page on the screen. Check network and power saving.',
        keywords: 'board screen outdated stale not updating stuck frozen old',
    },
    forbidden: {
        title: '“No access” – a menu item is missing or an action is rejected',
        cause: 'You lack the role for this place. Or your role applies at a different event. Or the app is switched off for this event. If you open a page you lack the right for, the app takes you to your overview and says so in a brief notice.',
        now: [
            'Check at the top which event you are in.',
            'Ask the management to check your role under [[apps.frame.settings]] › [[settings.sections.team]].',
            'After a new assignment: reload the page.',
            'On race day: whoever has the role takes over the action. You sort out rights afterwards.',
        ],
        card: 'Right event? Management checks the role under Settings › Team. Reload.',
        keywords: '403 no permission not allowed forbidden denied missing menu invisible rights',
    },
    'organizer-choice': {
        title: 'The app demands “[[organizer.choice.choose]]”',
        cause: 'Your account works for several organizers. Outside an event, the app has to know which one you are working for.',
        now: [
            'Choose the organizer at the top of the sidebar.',
            'The choice stays on this device until you change it.',
            'In an event there is nothing to choose: it belongs to exactly one organizer.',
        ],
        card: 'Choose the organizer at the top of the sidebar.',
        keywords: 'host choose organiser tenant selection which organizer several multiple',
    },
    'app-missing': {
        title: 'An app has disappeared',
        cause: 'The app is not switched on for this event. The page then shows “[[apps.inactive.action]]” or names who can switch it on.',
        now: [
            'Whoever sets up the event switches the app on under [[apps.frame.settings]] › [[settings.sections.apps]].',
            'The data of the app is not gone. Device links work again as soon as the app is on.',
        ],
        card: 'Switch it on again under Settings › Apps. Data and links stay.',
        keywords: 'app missing not activated switched off disappeared gone deactivated disabled',
    },
    'club-cannot-enter': {
        title: 'A club cannot enter',
        cause: 'The event is not published, the entry period has not started or is over, or the club has not been approved yet.',
        now: [
            'Check under [[apps.frame.settings]] › [[settings.sections.publication]]: is “[[settings.setup.published.label]]” on?',
            'Check the “[[settings.raceOffice.registrationPeriod.label]]” under [[apps.frame.settings]] › [[settings.sections.registrations]].',
            'After the entry deadline: does the competition accept late entries?',
            'Is the club new? Then the operator has to approve it.',
        ],
        card: 'Published? Entry period open? Competition accepts late entries? Club approved?',
        keywords: 'club registration entry not working closed cannot enter sign-up not possible',
    },
    'next-round-blocked': {
        title: 'The next round cannot be created',
        cause: 'Places are missing, a race is under review, or the entries are not finalized. The app states the reason in the tab “[[event.competition.page.tabs.execution]]”.',
        now: [
            'Read the notice in the tab “[[event.competition.page.tabs.execution]]”.',
            'Enter missing results, resolve reviews.',
            'A shared place only blocks the round if it decides who advances: the notice names the race and the place. Decide the tie (photo finish, draw) and set the places by hand in the result.',
            'If only one boat starts in a race, place 1 is missing there too: the notice offers “[[event.competition.execution.soloMatches.name]]”.',
            'If the entries are not finalized: finalize them under [[apps.areas.registrations]].',
            'Then choose “[[event.competition.execution.nextRound.create]]”.',
        ],
        card: 'Read the notice under Execution: results complete? Review open? Entries finalized?',
        keywords: 'following round next round final not working create blocked missing',
    },
    'mail-missing': {
        title: 'An email does not arrive',
        cause: 'The email is in the spam folder, the address has a typo, or sending is still in progress.',
        now: [
            'Check the spam folder. The sender is the name of the organizer.',
            'Check the address: on the account or on the person.',
            'Send the invitation again. Invoices need a few minutes after they are produced.',
            'If nothing arrives at all: the operator checks the mail delivery of the platform.',
        ],
        card: 'Check spam, check the address, send again.',
        keywords: 'email mail not arriving invitation invoice not received spam junk',
    },
    'provider-away': {
        title: 'The equipment provider cannot be reached',
        cause: 'Requests are open, a boat is out of service or a team has no item, and nobody answers the phone at the provider.',
        now: [
            'Open [[apps.ids.material.name]] and choose the provider. Whoever sets up the event may act for them there.',
            'Under “[[apps.areas.requests]]”, decide the open requests, keeping an eye on the planned quantity.',
            'Under “[[apps.areas.assignment]]”, assign a free item; if a boat is only missing for one race, enter an “[[material.assignment.exception]]” there.',
            'Note damage on paper: only the provider maintains the damage records.',
            'Inform the provider afterwards. Every row says that the organizer acted.',
        ],
        card: 'Open equipment rental, decide and assign for the provider, damage on paper, inform them afterwards.',
        keywords: 'provider lender rental boat unreachable phone replacement boat assign represent',
    },
}

export const checklists: HelpContent['checklists'] = {
    'week-before': {
        title: 'One week before',
        intro: 'For the competition management. What is in place now, nobody has to look for on race day.',
        items: [
            'The entry deadline has passed, entries are checked and finalized.',
            'Every competition has a round planning.',
            'Every race has a place in the schedule. The schedule has been rehearsed once.',
            'Invoices for the entries are produced.',
            'The team is in place: every person has their role and has signed in once.',
            'Timing is set up: system chosen, stations created, sequences listened to.',
            'Boards are built and checked on the real screens.',
            'Livestream: scene embedded and rehearsed in trial mode.',
            'Helpers are assigned and know their shift.',
            'Rental equipment: requests decided, requests closed, items assigned.',
            'The certificate template has been test-printed on the real paper.',
            'Emergency card and checklists are printed.',
        ],
    },
    'day-before': {
        title: 'The day before',
        intro: 'On site, with the devices that are in use tomorrow.',
        items: [
            'Wi-Fi and mobile data checked at pontoon, start, finish and race office.',
            'A hotspot is ready as a backup.',
            'All devices charged, chargers and power banks on site.',
            'Every station device is connected and has sent a test time.',
            'Start sequence heard with sound over the system.',
            'Every screen shows its board. Power saving is off.',
            'Late entries are worked in, finalized again with the numbers kept.',
            'The first round of the first competitions is created, start lists are checked.',
            'Start lists and schedule are printed out in the race office.',
            'Agreed: who calls, who finishes, who releases.',
            'Wristbands are sorted and ready to hand out.',
        ],
    },
    morning: {
        title: 'On the morning of race day',
        intro: 'One hour before the first start.',
        items: [
            'The right event is open, on every device.',
            'Everyone is signed in. The session lasts six hours without activity.',
            'Control desk: all stations connected.',
            'The referee dashboard shows the first race.',
            'The announcer board is live connected.',
            'Boards are running. No notice from yesterday is left.',
            'Livestream: trial mode is off.',
            'Check-in is staffed and scanning.',
            'Substitutions and withdrawals from the morning are entered.',
            'The first race of the day is called by hand.',
        ],
    },
    'after-event': {
        title: 'After the last race',
        intro: 'Before everyone goes home.',
        items: [
            'No race is still “Preparing”, “Running” or “Under review”.',
            'All results are released.',
            'No station device still holds unsubmitted times.',
            'Certificates are produced, the prize-giving is prepared.',
            'Invoices for late entries are produced.',
            'Damage to rental equipment is recorded.',
            'The notice for everyone is removed.',
            'Borrowed devices are logged out, shared links withdrawn.',
            'Noted what should go differently next time.',
        ],
    },
    'desk-office': {
        title: 'Workplace race office',
        intro: 'For race office and competition management on race day.',
        items: [
            'Computer plugged in, printer works.',
            'Open: [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]].',
            'The band “[[event.raceDay.band.title]]” shows the first race under “[[event.raceDay.band.next]]”.',
            'Known whether automation is on.',
            'Start lists and schedule on paper within reach.',
            'A form or slips for substitutions and withdrawals are laid out.',
            'Phone numbers of pontoon, timing and announcer are at hand.',
            'The emergency card hangs where it can be seen.',
        ],
    },
    'desk-timing': {
        title: 'Workplace timing',
        intro: 'For the timing lead and every station.',
        items: [
            'Control desk open, in its own window.',
            'Every station is staffed. Every device shows the right station.',
            'Every device: charged, screen stays on, sound on.',
            'A test time from every station has arrived at the control desk.',
            'Stations know: better a time without an assignment than none.',
            'Stations know: with “not yet submitted”, leave the page open.',
            'Stopwatch and paper as a backup at start and finish.',
            'Agreed who assigns times without a boat.',
        ],
    },
    'desk-referee': {
        title: 'Workplace referee',
        intro: 'On the pontoon, with the tablet.',
        items: [
            'Dashboard open, connected.',
            'Tablet charged, readable in the sun, protected against water.',
            'The first race is shown as the next one, lineup checked.',
            'Agreed: who records the start, who finishes the race.',
            'Known how a race is put under review.',
            'Start list on paper as a backup.',
        ],
    },
    'desk-speaker': {
        title: 'Workplace announcer',
        intro: 'At the microphone.',
        items: [
            'Announcer board open, “[[speaker.connection.live]]”.',
            'Size and colors fit the screen.',
            'Schedule on paper as a backup.',
            'Known how to recognize provisional results.',
            'The line to the race office is up: phone or radio.',
        ],
    },
    'desk-director': {
        title: 'Workplace director',
        intro: 'At the streaming computer.',
        items: [
            'Director workplace open, in its own window.',
            'The scene is embedded as a browser source and visible.',
            '“[[event.stream.director.trial.title]]” is off.',
            'Checked at the first call: the start list appears.',
            'Known: results only appear after the release.',
        ],
    },
    'desk-displays': {
        title: 'Workplace displays',
        intro: 'For all screens on site.',
        items: [
            'Every screen shows its board at full size.',
            'Power saving and screen saver are off.',
            'The clock on the boards is right.',
            'No old notice is left.',
            'Known where to set a notice for everyone.',
            'The links of the boards are at hand in case a device is swapped.',
        ],
    },
    'desk-helpers': {
        title: 'Workplace check-in and handing out',
        intro: 'For helpers with the helper app.',
        items: [
            'Phone charged, helper app open, signed in.',
            'The right event is chosen.',
            'Camera allowed, a test scan has worked.',
            'The line “Task: …” above the camera is right.',
            'Known how to enter a code by hand and where the help is (question mark at the top right).',
            'Known where unclear cases go: to the race office.',
        ],
    },
}

export const concepts: HelpContent['concepts'] = {
    levels: {
        title: 'Platform, organizer, event',
        summary:
            'Three levels, each with its own data. Once you have understood this, you know where to change something – and for whom the change applies.',
        blocks: [
            {
                paragraphs: [
                    'The platform is the software as a whole. One or more organizers work on it. Every organizer hosts events.',
                    'If you say “host” or “promoter”, in this app you mean the organizer: the club or association that hosts regattas.',
                ],
            },
            {
                heading: 'What belongs to everyone together: the platform',
                list: [
                    'Accounts. A person has one account, no matter how many organizers or clubs they work for.',
                    'Clubs and their people. A club maintains its athletes once and enters them with every organizer.',
                    'Equipment providers and their fleets. Every event can invite providers or add a new one.',
                    'The fixed roles such as “[[job.COMPETITION_MANAGEMENT.name]]” or “[[job.TIMEKEEPER.name]]”. They have the same name everywhere and mean the same everywhere.',
                    'The appearance of the platform and the mail server.',
                ],
                paragraphs: [
                    'The operator of the platform maintains all of this in the area “[[platform.area]]”.',
                ],
            },
            {
                heading: 'What an organizer has across all its events',
                list: [
                    'Its events. Only the organizer creates and deletes them.',
                    'Catalogs: categories, fees, participant types and whatever else appears in pick lists.',
                    'Templates: for competitions and their round progressions, for documents, certificates, timing and work types of the helpers.',
                    'Defaults: bank account and contact, which every event inherits as long as it has none of its own.',
                    'Custom roles, if the fixed ones do not fit.',
                    'Mail templates and the sender of the emails.',
                    'Its presence: name, logo, colors and the entry page with all its published events.',
                    'Invoices and the consecutive invoice number.',
                    'Its members: whoever has a role at the organizer has it in each of its events.',
                ],
                paragraphs: [
                    'All of this is in the area “[[organizer.area.title]]”, outside an event. Maintained once, it is available in every event.',
                ],
            },
            {
                heading: 'What belongs to one event only',
                list: [
                    'Name, location, days, publication and entry period.',
                    'The selection of apps.',
                    'Competitions, rounds, races and the schedule.',
                    'Entries, substitutions, withdrawals and requirements.',
                    'The timing setup: course, stations, devices.',
                    'Boards, scenes of the livestream, shifts and tasks.',
                    'Results and certificates.',
                    'The team of the event: roles that apply only here.',
                    'Equipment rental: invited providers, reported demand and offers.',
                ],
                paragraphs: ['All of this is in the event itself and behind its gear.'],
            },
            {
                heading: 'Where do I change what?',
                table: {
                    head: ['I want to …', 'Level', 'There'],
                    rows: [
                        [
                            'change a fee for all future regattas',
                            'Organizer',
                            '[[organizer.area.templatesOffice]]',
                        ],
                        [
                            'change the fee of a competition of this regatta',
                            'Event',
                            '[[apps.ids.raceOffice.name]] › [[apps.areas.planning]]',
                        ],
                        [
                            'give someone timing for a single regatta',
                            'Event',
                            '[[apps.frame.settings]] › [[settings.sections.team]]',
                        ],
                        [
                            'give someone timing for all our regattas',
                            'Organizer',
                            '[[organizer.area.members]]',
                        ],
                        ['change logo and colors', 'Organizer', '[[organizer.area.appearance]]'],
                        [
                            'store the bank account for all invoices',
                            'Organizer',
                            '[[organizer.area.templatesOffice]]',
                        ],
                        [
                            'use a different bank account for one regatta',
                            'Event',
                            '[[apps.frame.settings]] › [[settings.sections.cash]]',
                        ],
                        ['approve or merge a club', 'Platform', '[[navigation.titles.clubs]]'],
                        ['create a new organizer', 'Platform', '[[platform.organizers.title]]'],
                        [
                            'add a new boat rental',
                            'Platform',
                            '[[navigation.titles.materialAdmin]]',
                        ],
                    ],
                },
            },
            {
                heading: 'What an organizer does not see',
                paragraphs: [
                    'No organizer sees the events, catalogs, templates, roles or invoices of another.',
                    'Accounts and clubs, by contrast, are shared: a club that enters with two organizers is the same club with the same people.',
                ],
            },
            {
                heading: 'How do I recognize where I am?',
                paragraphs: [
                    'If the name of an event is at the top, you are working in it. Everything you change there applies only to it.',
                    'Outside an event, the sidebar shows the areas “[[organizer.area.title]]” and – only for operators – “[[platform.area]]”.',
                    'If there is only one organizer on your platform, you notice little of the middle level: it is then simply “your” administration.',
                ],
            },
        ],
        keywords:
            'host promoter organiser tenant tenants multi-tenant multitenancy global levels hierarchy organisation organization who owns what applies where across events',
    },
    rights: {
        title: 'Who may do what: roles and where they apply',
        summary: 'A role says what someone may do. Where it is assigned says where that applies.',
        blocks: [
            {
                paragraphs: [
                    'Every account gets one or more roles. The same role can be assigned in three places – and then reaches differently far.',
                ],
            },
            {
                heading: 'The fixed roles',
                table: {
                    head: ['Role', 'May'],
                    rows: [
                        [
                            '[[job.ORGANIZER_MANAGEMENT.name]]',
                            '[[job.ORGANIZER_MANAGEMENT.description]]',
                        ],
                        [
                            '[[job.COMPETITION_MANAGEMENT.name]]',
                            '[[job.COMPETITION_MANAGEMENT.description]]',
                        ],
                        [
                            '[[job.REGISTRATION_OFFICE.name]]',
                            '[[job.REGISTRATION_OFFICE.description]]',
                        ],
                        ['[[job.FINANCE.name]]', '[[job.FINANCE.description]]'],
                        ['[[job.JUDGE.name]]', '[[job.JUDGE.description]]'],
                        ['[[job.TIMEKEEPER.name]]', '[[job.TIMEKEEPER.description]]'],
                        ['[[job.DISPLAYS.name]]', '[[job.DISPLAYS.description]]'],
                        ['[[job.ANNOUNCER.name]]', '[[job.ANNOUNCER.description]]'],
                        ['[[job.STREAM_DIRECTOR.name]]', '[[job.STREAM_DIRECTOR.description]]'],
                        [
                            '[[job.HELPER_COORDINATION.name]]',
                            '[[job.HELPER_COORDINATION.description]]',
                        ],
                        ['[[job.HELPER_CHECK_IN.name]]', '[[job.HELPER_CHECK_IN.description]]'],
                        [
                            '[[job.HELPER_REQUIREMENTS.name]]',
                            '[[job.HELPER_REQUIREMENTS.description]]',
                        ],
                        [
                            '[[job.HELPER_ACCESS_PASS.name]]',
                            '[[job.HELPER_ACCESS_PASS.description]]',
                        ],
                        ['[[job.HELPER_CATERING.name]]', '[[job.HELPER_CATERING.description]]'],
                        [
                            '[[job.CLUB_REPRESENTATIVE.name]]',
                            '[[job.CLUB_REPRESENTATIVE.description]]',
                        ],
                        ['[[job.MATERIAL_PROVIDER.name]]', '[[job.MATERIAL_PROVIDER.description]]'],
                        ['[[job.ADMIN.name]]', '[[job.ADMIN.description]]'],
                    ],
                },
            },
            {
                heading: 'Where a role applies',
                list: [
                    'Assigned at an event: applies only there. Right for helpers, referees, timing for one weekend.',
                    'Assigned at the organizer: applies in all its events, including future ones. Right for the permanent team.',
                    'Assigned platform-wide: applies at every organizer. That is the operator.',
                ],
            },
            {
                heading: 'Rules you should know',
                list: [
                    'Whoever has the role of an app operates it and sets it up. Timing configures timing, finance configures finance.',
                    'Creating and deleting events, changing catalogs, templates and custom roles: that is only possible with a role at the organizer, never from a role at an event.',
                    'You only assign roles whose rights you have yourself – and only where you have them.',
                    'Clubs and providers have rights “in their own area”: they only see and change their club or their equipment.',
                    'Reading does not mean changing. Areas you may only read carry the remark “[[apps.frame.readOnly]]”.',
                    'Nobody sees an app that is switched off, whatever their role.',
                ],
            },
            {
                heading: 'Custom roles',
                paragraphs: [
                    'If no fixed role fits, the organizer creates a custom one under “[[organizer.area.members]]”. It belongs to that organizer and can only be assigned there.',
                ],
            },
        ],
        keywords:
            'rights permission permissions role job access scope privilege may not allowed admin assignment',
    },
    lifecycle: {
        title: 'The path of an event',
        summary: 'From the idea to the certificate: five stages, each with its actions.',
        blocks: [
            {
                heading: '1. Set up',
                paragraphs: [
                    'Create the event or take it over from an earlier one. Choose apps. Put the team together. Nothing is public yet.',
                ],
            },
            {
                heading: '2. Plan',
                paragraphs: [
                    'Create competitions with crew and fees. Plan rounds. Set up timing, boards and livestream. Assign helpers.',
                ],
            },
            {
                heading: '3. Entries',
                paragraphs: [
                    'Publish and open the entry period. Clubs enter. After the entry deadline check, finalize, produce invoices. Then draw up the schedule.',
                ],
            },
            {
                heading: '4. Race day',
                paragraphs: [
                    'Create rounds, call races, start, take times, finish, release. Create following rounds. In case of delay, shift the schedule.',
                ],
            },
            {
                heading: '5. Wrap up',
                paragraphs: [
                    'Check results, produce certificates, bill late entries, record damage. The event is the starting point for next year.',
                ],
            },
            {
                heading: 'What cannot be reversed',
                list: [
                    'Emails and invoices that have been sent.',
                    'Entry numbers of teams that are already in races.',
                    'Whether an event runs in challenge mode: that is set when it is created.',
                ],
                paragraphs: [
                    'Almost everything else can be taken back: call, finish, release, withdrawal, publication.',
                ],
            },
        ],
        keywords:
            'process phases stages order sequence when what first overview workflow roadmap timeline',
    },
    'match-states': {
        title: 'The states of a race',
        summary: 'Every race is in exactly one state. All displays read it from the same place.',
        blocks: [
            {
                table: {
                    head: ['State', 'Means', 'How it comes about'],
                    rows: [
                        [
                            '[[event.match.status.upcoming]]',
                            'Planned, not its turn yet.',
                            'The race is in the schedule.',
                        ],
                        [
                            '[[event.match.status.preparing]]',
                            'The boats go onto the water. All displays show the race.',
                            '“[[event.match.call.call]]”',
                        ],
                        [
                            '[[event.match.status.runningPlain]]',
                            'The race is on.',
                            '“[[event.competition.execution.match.control.markStarted]]” or the start sequence',
                        ],
                        [
                            '[[event.match.status.clarification]]',
                            'Disputed. The result is provisional, operations go on.',
                            '“[[event.liveDashboard.clarification.set]]”',
                        ],
                        [
                            '[[event.match.status.finished]]',
                            'Completed. The result counts.',
                            '“[[event.competition.execution.match.control.finish]]”',
                        ],
                        [
                            '[[event.match.status.cancelled]]',
                            'Does not take place.',
                            'Cancelled in the schedule.',
                        ],
                    ],
                },
            },
            {
                heading: 'Three special cases',
                list: [
                    'Bye: a race without an opponent. Not a state of its own – the team advances without racing.',
                    'Withdrawn: the boat is in the list, without a place and at the end. It does not start.',
                    'Released: not a state of the race but of the result. A finished race can still show “[[results.resultPending]]” in public.',
                ],
            },
            {
                heading: 'Every step has a way back',
                list: [
                    '“[[event.match.call.uncall]]” turns “Preparing” back into “Upcoming”.',
                    '“[[event.competition.execution.match.control.reopen]]” reopens a finished race.',
                    '“[[event.liveDashboard.clarification.resolve]]” ends the review.',
                    '“[[event.competition.execution.release.revoke]]” takes a result out of public view.',
                ],
            },
        ],
        keywords:
            'status state preparing running finished under review clarification upcoming active at the start activate race status',
    },
    numbers: {
        title: 'Start number and entry number',
        summary: 'Two numbers on one boat. They look the same and mean different things.',
        blocks: [
            {
                table: {
                    head: ['', 'Entry number', 'Start number'],
                    rows: [
                        ['Applies to', 'the whole competition', 'a single race'],
                        ['Is created', 'when entries are finalized', 'when the round is created'],
                        ['Changes', 'no more once the team is in a race', 'from round to round'],
                        [
                            'Serves',
                            'administration and the assignment of rental equipment',
                            'recognition on the water, at start and finish',
                        ],
                    ],
                },
            },
            {
                heading: 'The rule of the event',
                paragraphs: [
                    'Without a special rule, the app assigns the start number in each race by seeding position: 1, 2, 3 …',
                    'With “[[settings.raceOffice.teamNumbers.label]]”, a boat carries its entry number in every race. That is right when the number is stuck on the boat – for example on rental boats.',
                    'The rule takes effect when new rounds are created. Existing races keep what they have.',
                ],
            },
            {
                heading: 'And the “lane”?',
                paragraphs: [
                    'The term no longer exists in the app. Where “lane” used to be, there is now the start number.',
                ],
            },
        ],
        keywords:
            'lane lane number boat number bow number team number number starting position bib difference',
    },
    shortcuts: {
        title: 'Keyboard and quick jump',
        summary: 'A few keys that save a lot of clicking.',
        blocks: [
            {
                table: {
                    head: ['Key', 'Effect'],
                    rows: [
                        ['/', 'opens the [[quickJump.label]]'],
                        ['Arrow up, arrow down', 'chooses a hit in the [[quickJump.label]]'],
                        ['Enter', 'jumps to the hit; saves a field of the settings'],
                        [
                            'Esc',
                            'closes the [[quickJump.label]]; discards the input in a field of the settings',
                        ],
                        ['Tab', 'goes to the next field; saves the settings field you leave'],
                    ],
                },
            },
            {
                heading: 'What the quick jump finds',
                list: [
                    'Areas of the apps, for example “[[apps.areas.raceDay]]”.',
                    'Competitions by race number or name.',
                    'Single settings.',
                    'Other events.',
                    'Guides of this help.',
                ],
            },
            {
                paragraphs: [
                    'The workplaces of timing and the director have no [[quickJump.label]]: there the keys belong to the workplace.',
                ],
            },
        ],
        keywords: 'keyboard shortcut hotkey search magnifier slash keys fast quick',
    },
}

export const glossary: HelpContent['glossary'] = [
    {
        term: 'App',
        also: ['module', 'area'],
        text: 'A work area in an event, for example race office, timing or displays. Can be switched on and off per event.',
    },
    {
        term: 'Arm',
        also: ['disarm', 'unlock'],
        text: 'To enable a station for capture. A disarmed station takes no assigned times.',
    },
    {
        term: 'Assignment',
        text: 'The connection of account and role in one place: event, organizer or platform.',
    },
    {
        term: 'Band “Now”',
        also: ['operations'],
        text: 'The head of race day: what is preparing, running or under review, and what comes next.',
    },
    {
        term: 'Board',
        also: ['display', 'screen', 'info screen', 'scoreboard'],
        text: 'A screen page made of tiles with its own link for a screen on site.',
    },
    {
        term: 'Bye',
        also: ['walkover', 'unopposed'],
        text: 'A race without an opponent. The team advances without racing.',
    },
    {
        term: 'Call to start',
        also: ['activate', 'at the start', 'running races'],
        text: 'To announce a race. After that it is “Preparing”. The counterpart is “Withdraw call”.',
    },
    {
        term: 'Catalog',
        also: ['catalogue', 'pick list'],
        text: 'A list of the organizer from which events choose: categories, fees, participant types.',
    },
    {
        term: 'Check-in',
        also: ['checking in', 'check-out'],
        text: 'The log of when a boat goes onto the water and comes back. It does not interfere with the running of the races.',
    },
    {
        term: 'Club chain',
        also: ['composite crew', 'composite'],
        text: 'The clubs of the people in a boat, in boat order. This is how a mixed boat is named.',
    },
    {
        term: 'Competition',
        also: ['event', 'discipline', 'boat class'],
        text: 'A race of the notice of race, for example “12 JM4x”. It consists of rounds and races.',
    },
    {
        term: 'Control desk',
        also: ['timing centre', 'control room'],
        text: 'The workplace of the timing lead: stations, times, results, devices.',
    },
    {
        term: 'Default',
        also: ['standard', 'preset'],
        text: 'Bank account or contact of the organizer, which an event inherits as long as it has none of its own.',
    },
    {
        term: 'Device link',
        also: ['token', 'QR code', 'station link'],
        text: 'A link with which a device works without an account: at a station, as a board or as a scene.',
    },
    {
        term: 'Director',
        also: ['vision mixing', 'stream director'],
        text: 'The workplace for the graphics of the livestream.',
    },
    {
        term: 'Entering club',
        text: 'The club that submits an entry and receives the invoice. It is not shown anywhere.',
    },
    {
        term: 'Entry',
        also: ['entry', 'sign-up'],
        text: 'A club enters people or teams for competitions of an event.',
    },
    {
        term: 'Entry number',
        also: ['boat number', 'team number'],
        text: 'The fixed number of a team in the competition. Created when entries are finalized.',
    },
    {
        term: 'Event',
        also: ['regatta', 'meet', 'competition weekend'],
        text: 'A regatta with its days, competitions, entries and results.',
    },
    {
        term: 'Finalize',
        also: ['finalise', 'close entries'],
        text: 'The step after the entry deadline that gives every team its entry number. Required before rounds can be created.',
    },
    {
        term: 'Helper app',
        also: ['PWA', 'scanner app'],
        text: 'The view for the phone: scanning, check-in, requirements, timing stations, your own assignments.',
    },
    {
        term: 'Identifier',
        also: ['race number'],
        text: 'The number of a competition in the notice of race, for example “12”.',
    },
    {
        term: 'Late entry',
        also: ['late entry'],
        text: 'An entry after the entry deadline, with its own fee and only in competitions that allow it.',
    },
    {
        term: 'My Event',
        also: ['personal schedule'],
        text: 'The personal page of an athlete: own races, start times, results, open requirements.',
    },
    {
        term: 'Operator',
        also: ['admin', 'administrator', 'superadmin'],
        text: 'Whoever runs the platform: creates organizers, maintains accounts, clubs and providers, works at every organizer.',
    },
    {
        term: 'Organizer',
        also: ['organiser', 'host', 'tenant'],
        text: 'The club or association that hosts events. It owns catalogs, templates, custom roles and invoices.',
    },
    {
        term: 'Platform',
        also: ['installation', 'system'],
        text: 'The software as a whole with everything that belongs to all organizers together: accounts, clubs, people, providers.',
    },
    {
        term: 'Race',
        also: ['heat', 'match', 'run', 'start'],
        text: 'A single start within a round.',
    },
    {
        term: 'Race day',
        also: ['competition day', 'regatta day', 'schedule'],
        text: 'The area of the race office with the schedule and the band “Now”.',
    },
    {
        term: 'Race office',
        also: ['registration office', 'entries office'],
        text: 'The app for planning, entries, race day, results and finance. Always switched on.',
    },
    {
        term: 'Rating category',
        also: ['classification', 'class'],
        text: 'A separate ranking within a competition, for example by age group.',
    },
    {
        term: 'Release',
        also: ['publish'],
        text: 'To make a result public. Only needed if the event is set that way. Every correction withdraws it.',
    },
    {
        term: 'Requirements',
        also: ['proof', 'conditions of entry', 'licence', 'medical certificate'],
        text: 'What a person has to present to be allowed to start. Set per event, ticked off per person.',
    },
    {
        term: 'Role',
        also: ['job', 'permission', 'right'],
        text: 'A bundle of rights that is assigned to an account. Fixed roles have the same name everywhere; custom ones belong to one organizer.',
    },
    {
        term: 'Round',
        also: ['heat', 'repechage', 'semi-final', 'final'],
        text: 'A stage of a competition. It groups races.',
    },
    {
        term: 'Scene',
        also: ['overlay', 'browser source'],
        text: 'A set of graphics for the livestream, embedded in the streaming program.',
    },
    {
        term: 'Scope',
        also: ['context', 'reach'],
        text: 'Where a role applies: at an event, at the organizer or platform-wide.',
    },
    {
        term: 'Setup',
        also: ['set up', 'configuration'],
        text: 'The state of a workplace in which you configure it: the course at the control desk, the scene in the director workplace.',
    },
    {
        term: 'Short name',
        also: ['abbreviation', 'boat class'],
        text: 'The abbreviation of a competition, for example “JM4x”.',
    },
    {
        term: 'Slot',
        also: ['schedule item', 'time slot'],
        text: 'An entry in the schedule with a start time: a race, a start group or a break.',
    },
    {
        term: 'Split',
        also: ['split time', 'intermediate time'],
        text: 'A time at a station between start and finish.',
    },
    {
        term: 'Start number',
        also: ['lane', 'lane number', 'bib', 'starting position'],
        text: 'The number of a boat in one race.',
    },
    {
        term: 'Start sequence',
        also: ['sequence', 'countdown', 'start procedure'],
        text: 'The timed procedure of a start with tones. It sets the start of the race itself.',
    },
    {
        term: 'Station',
        also: ['timing point', 'post'],
        text: 'A place on the course where times are taken: start, split, finish.',
    },
    {
        term: 'Substitution',
        also: ['substitute', 'crew change', 'replacement'],
        text: 'A person in the boat is replaced by another, from a certain round on.',
    },
    {
        term: 'Team',
        also: ['crew', 'boat', 'squad', 'lineup'],
        text: 'The people who start together in a competition. Also: the staff of an event or of an organizer.',
    },
    {
        term: 'Template',
        also: ['pattern', 'sample'],
        text: 'Something prepared for reuse: a round progression, a document, a certificate, a mail.',
    },
    {
        term: 'Test event',
        also: ['practice regatta', 'test system', 'sandbox', 'rehearsal'],
        text: 'An event for practising: never public, without emails and invoices.',
    },
    {
        term: 'This device',
        text: 'Settings that apply only in this browser, such as font size or sounds.',
    },
    {
        term: 'Time penalty',
        also: ['penalty', 'penalty time', 'penalty seconds'],
        text: 'Is shown on the result but not added: the entered time already includes it.',
    },
    {
        term: 'Timing profile',
        also: ['timing mode'],
        text: 'Sets how a competition, a round or a race is timed. Is inherited downwards from the event.',
    },
    {
        term: 'Under review',
        also: ['protest', 'objection', 'disputed'],
        text: 'A race is disputed. Its result counts as provisional, race day goes on.',
    },
    {
        term: 'Wave',
        also: ['chain', 'start group'],
        text: 'Races that are called together in the schedule.',
    },
    {
        term: 'Withdrawal',
        also: ['scratch', 'withdrawal', 'DNS'],
        text: 'An entered boat does not start. It stays in the lists, without a place and at the end. Fees remain.',
    },
    {
        term: 'Workplace',
        also: ['full screen'],
        text: 'An application in its own window: control desk, stations, director, announcer.',
    },
]

export const faq: HelpContent['faq'] = {
    'who-sees-event': {
        question: 'Who sees my event while it is not published?',
        answer: 'Only signed-in accounts with a role at it or at its organizer. Clubs and the public only see it after publication.',
    },
    'organizer-vs-platform': {
        question: 'What applies to all organizers, and what only to us?',
        answer: 'Accounts, clubs, people and equipment providers are shared by all. Events, catalogs, templates, custom roles and invoices each belong to one organizer.',
    },
    'change-after-close': {
        question: 'The entry deadline has passed. What is still possible?',
        answer: 'Late entry, as long as late entries are open and the competition allows it. After that, the race office enters substitutions and withdrawals.',
    },
    'two-numbers': {
        question: 'Why does a boat have two numbers?',
        answer: 'The entry number applies to the whole competition, the start number to one race. If you wish, both are the same.',
    },
    'no-menu': {
        question: 'Why do I not see a menu item that others have?',
        answer: 'You lack the role for it, your role applies at a different event, or the app is switched off for this event.',
    },
    'test-safely': {
        question: 'How do I try something out without doing any harm?',
        answer: 'In a test event: it never becomes public and sends nothing. You run through the schedule of a real event with “[[operations.try]]”.',
    },
    'results-not-public': {
        question: 'The race is finished. Why is there no public result yet?',
        answer: 'The event requires a release, and it is still missing. Or the result was corrected: that withdraws the release.',
    },
    'offline-timing': {
        question: 'What happens to times when the network fails at a station?',
        answer: 'They are safe on the device and are sent as soon as it is connected again. Do not close the page until then.',
    },
    'forgot-password': {
        question: 'I have forgotten my password.',
        answer: 'On the sign-in page, choose “[[user.login.forgotPassword]]”. You get a link by email.',
    },
    language: {
        question: 'How do I change the language?',
        answer: 'With the language icon in the header: German, English or Danish. The choice applies to your account.',
    },
    print: {
        question: 'Can I print checklists and the emergency card?',
        answer: 'Yes. Every checklist and the emergency card have a “Print” button. Only the list is printed, without menus.',
    },
    'no-account-needed': {
        question: 'Do I need an account?',
        answer: 'Not for watching. Athletes open their schedule with the code on the wristband. You need an account if you enter crews or work at the event.',
    },
}

export const diagrams: HelpContent['diagrams'] = {
    levels: {
        caption: 'Each level contains the next. What is further out applies to more.',
        platform: {
            name: 'Platform',
            items: ['Accounts', 'Clubs and people', 'Equipment providers', 'fixed roles'],
            who: 'maintained by the operator',
        },
        organizer: {
            name: 'Organizer',
            items: [
                'Catalogs and templates',
                'Defaults',
                'custom roles',
                'Mail templates',
                'Presence',
                'Invoices',
                'Members',
            ],
            who: 'maintained by the organizer management',
        },
        event: {
            name: 'Event',
            items: [
                'Competitions and races',
                'Entries',
                'Schedule',
                'Timing',
                'Boards',
                'Results',
                'Team',
            ],
            who: 'maintained by the team of the event',
        },
    },
    scopes: {
        caption: 'The same role, three reaches.',
        rows: [
            {where: 'at an event', reach: 'only this event'},
            {where: 'at the organizer', reach: 'all events of this organizer'},
            {where: 'platform-wide', reach: 'all organizers and their events'},
        ],
    },
    lifecycle: {
        caption: 'Five stages. The transitions are the points at which something becomes fixed.',
        phases: [
            {name: 'Set up', items: ['create', 'apps', 'team']},
            {name: 'Plan', items: ['competitions', 'rounds', 'timing']},
            {name: 'Entries', items: ['publish', 'finalize', 'schedule']},
            {name: 'Race day', items: ['call', 'start', 'release']},
            {name: 'Wrap up', items: ['results', 'certificates', 'finance']},
        ],
    },
    matchStates: {
        caption: 'The path of a race. The review is a branch, not an end.',
        planned: 'Upcoming',
        preparing: 'Preparing',
        running: 'Running',
        finished: 'Finished',
        clarification: 'Under review',
        call: 'call',
        start: 'record start',
        finish: 'finish',
        clarify: 'put under review',
        resolve: 'resolve',
        released: 'released',
    },
}

export const synonyms: HelpContent['synonyms'] = [
    ['organizer', 'organiser', 'host', 'tenant', 'promoter'],
    ['lane', 'bib', 'start number', 'starting position'],
    ['boat number', 'team number', 'entry number'],
    ['password', 'passcode', 'login'],
    ['login', 'signin', 'sign in', 'log in'],
    ['entry', 'registration', 'signup', 'sign-up'],
    ['race', 'competition', 'heat', 'match'],
    ['regatta', 'event', 'meet'],
    ['activate', 'call'],
    ['protest', 'objection', 'dispute', 'review'],
    ['screen', 'monitor', 'board', 'display'],
    ['phone', 'mobile', 'smartphone', 'tablet', 'device'],
    ['rights', 'permission', 'role', 'access'],
    ['admin', 'administrator', 'operator'],
    ['substitute', 'substitution', 'swap', 'replacement'],
    ['scratch', 'withdraw', 'deregistration', 'deregister'],
    ['certificate', 'diploma'],
    ['darkmode', 'dark', 'dark mode'],
    ['copy', 'duplicate', 'clone', 'template'],
    ['test', 'practice', 'practise', 'test event', 'sandbox'],
    ['penalty', 'time penalty', 'sanction'],
    ['deadline', 'closing date', 'registration period'],
    ['offline', 'network', 'connection', 'internet', 'wifi'],
    ['print', 'printout', 'pdf'],
    ['rental boat', 'hire', 'equipment', 'equipment rental'],
    ['stopwatch', 'timing', 'timekeeping'],
    ['helper', 'volunteer', 'marshal'],
]
