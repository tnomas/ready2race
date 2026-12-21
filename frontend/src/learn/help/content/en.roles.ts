import type {HelpContent} from './types.ts'

// Roles, English: what the role does, what is due before, on and after race day, pitfalls.

export const roles: HelpContent['roles'] = {
    spectator: {
        name: 'Spectator',
        lead: 'You want to know what is running, when someone starts and who has won. You need no account for that: schedule, live state and results are public.',
        before: [
            'Open the event under “[[landing.liveEventsLink]]” and look at the schedule.',
            'Save the page as a bookmark.',
        ],
        during: [
            '“[[results.tabs.live]]” shows the current race and the next ones.',
            'Watch for notices of the event at the top of the page: delays are announced there.',
        ],
        after: ['Under “[[results.tabs.results]]” you find all results per competition.'],
        pitfalls: [
            'Start times are planned times. On race day they shift.',
            '“[[results.resultPending]]” means: the race is over, the result is still being checked.',
        ],
        keywords: 'audience parents fans guest visitor watch supporter',
    },
    athlete: {
        name: 'Athlete',
        lead: 'You race yourself. Your club has registered you; you want to know when and where it is your turn. The code on your wristband opens your personal schedule – without an account.',
        before: [
            'Ask your club which competitions you are registered for.',
            'Find out which requirements the event demands, and bring the proof with you.',
        ],
        during: [
            'Collect your wristband and scan the code.',
            'Check under “[[myEvent.requirements]]” whether anything is still open.',
            'Before every race, look at “[[myEvent.next]]” once more: the start time may have shifted.',
        ],
        after: ['Your results are in “[[myEvent.tab]]” and in the public result list.'],
        pitfalls: [
            'The start number applies to one race. In the final you may wear a different one than in the heat.',
            'Depending on the event, you may not start without completed requirements.',
            'You cannot make a substitution yourself. Your club does that through the registration office.',
        ],
        keywords: 'rower sportsman sportswoman participant competitor starter racer',
    },
    club: {
        name: 'Club (registering person)',
        lead: 'You register the athletes of your club. You maintain the people once, register them for competitions, request rental equipment and receive the invoice.',
        before: [
            'Create your account and wait for your club to be approved.',
            'Maintain your people: name, year of birth, gender.',
            'Register in good time before the registration deadline. Until then you can change everything.',
            'After the registration deadline, check your invoice and transfer the money.',
        ],
        during: [
            'Report dropouts and changes in the boat to the registration office. It enters the substitution or deregistration.',
            'Results and schedule of your teams are in the event and on the public page.',
        ],
        after: [
            'You find results and certificates of your teams in the event under “[[apps.areas.clubResults]]”.',
        ],
        pitfalls: [
            'Published does not mean that registration is open: the registration period is a separate setting.',
            'After the registration deadline, registered teams are binding.',
            'Lists show the clubs of the people in the boat, not the club that registered.',
            'Without an email address on the person you cannot link them to an account.',
        ],
        keywords: 'club representative club official coach team manager captain entries secretary',
    },
    helper: {
        name: 'Helper',
        lead: 'You lend a hand on race day: at check-in, at handing out, at a timing station. You work with a phone in the helper app and only see what belongs to your task.',
        before: [
            'Accept the invitation and log in once.',
            'Open the helper app and add it to the home screen of your phone.',
            'Look under “[[app.assignments.title]]” to see when and where you are assigned.',
        ],
        during: [
            'Come with a charged phone. Allow access to the camera.',
            'Scan the wristband, read name and state, and confirm with the large button.',
            'Unclear case? Send the person to the registration office instead of guessing.',
        ],
        after: ['Log out when you return a borrowed device.'],
        pitfalls: [
            'The line above the camera says what you are scanning for (“Task: …”). Check it when you change places.',
            'Check-in does not work without a network; the app shows “[[app.offline.title]]”. Timing stations, by contrast, save their times on the device.',
        ],
        keywords: 'volunteer volunteering marshal checkin station scan',
    },
    raceOffice: {
        name: 'Race office and registration office',
        lead: 'You are the point of contact for clubs. You keep an eye on the registration period, check registrations and requirements, enter substitutions and deregistrations and finalize the registrations.',
        before: [
            'Check the registration period and the participant requirements.',
            'Answer questions from the clubs and look through incoming registrations.',
            'Finalize the registrations after the registration deadline.',
        ],
        during: [
            'Enter substitutions and deregistrations at once so that start lists are right.',
            'Tick off requirements that are handed in on the day.',
            'Finalize again after late registrations – keeping the numbers.',
        ],
        after: ['Clear up open requirements and questions about invoices with finance.'],
        pitfalls: [
            'Newly registered teams do not start before you have finalized again.',
            'A deregistration does not cancel a fee.',
            'A substitution applies from a round. Check that it is the right one.',
        ],
        keywords:
            'entries office registration desk regatta office race office office sign-up secretariat',
    },
    management: {
        name: 'Competition management',
        lead: 'You are responsible for the running of the event: planning competitions and rounds, drawing up the schedule, calling and finishing races on race day, creating following rounds. You see all areas of the event.',
        before: [
            'Create competitions and their rounds.',
            'Draw up the schedule and rehearse it.',
            'Put the team together and have every person open their workplace once.',
            'Decide: does automation call the next race? Are results released before they are published?',
        ],
        during: [
            'Create the first round before the first race of each competition.',
            'Keep an eye on the band “[[event.raceDay.band.title]]”.',
            'In case of delay, shift the schedule and set a notice.',
            'Create following rounds as soon as the results are in.',
        ],
        after: [
            'Check that all races are finished and released.',
            'Produce certificates and lists.',
        ],
        pitfalls: [
            'The round planning is only the plan. Races with teams only exist once the round is created.',
            'Without finalized registrations no round can be created.',
            'Automation never calls races without a place in the schedule.',
        ],
        keywords:
            'regatta director race director race committee chief organiser head of competition management oc',
    },
    referee: {
        name: 'Referee',
        lead: 'You are on the pontoon or on the water. On the dashboard you see the current and the next race, check the lineup, record start and finish and put disputed races under review.',
        before: [
            'Open the dashboard once on the device you use on the pontoon.',
            'Agree with the management who finishes races: you or the race office.',
        ],
        during: [
            'Check the lineup before every start.',
            'Record the start and finish the race.',
            'In a dispute, put the race under review and let the next one start.',
            'Enter penalties with a reason.',
        ],
        after: ['Resolve all reviews. No race stays provisional.'],
        pitfalls: [
            'With automation switched on, finishing calls the next race at once.',
            'A time penalty is shown, not added: the time in the result must already include the penalty.',
            'The dashboard is always drawn light, even if you otherwise work in dark mode.',
        ],
        keywords: 'ref umpire judge jury starter official',
    },
    timing: {
        name: 'Timing',
        lead: 'You make sure that every time is right. As the lead you set up course, stations and sequences and monitor all devices at the control desk. At the station you take the times with a phone.',
        before: [
            'Set up timing and connect every device to its station.',
            'Take a test time with every device.',
            'Play a start sequence with sound over the system you use on the day.',
        ],
        during: [
            'At the control desk, keep an eye on the connection of the stations.',
            'Assign times without a boat while the memory is fresh.',
            'Check the times of every race before it is finished.',
        ],
        after: ['Check that no device still holds unsubmitted times before it is switched off.'],
        pitfalls: [
            'A station link is valid for exactly one station.',
            'A disarmed station takes no times – except the time without an assignment.',
            'The app “[[apps.ids.timing.name]]” must be switched on at the event, otherwise all device links are suspended.',
        ],
        keywords: 'timekeeper timekeeping time measurement timing stopwatch control desk',
    },
    speaker: {
        name: 'Announcer',
        lead: 'You do the commentary. The announcer board shows you on one screen who is racing right now, who comes next, who is in the boat and how it ended. You only read – you cannot change anything.',
        before: [
            'Open the board at the announcer position and set size and colors.',
            'Read through the names of the clubs and teams once.',
        ],
        during: [
            'Watch for “[[speaker.connection.live]]”.',
            'Announce marked results as provisional.',
        ],
        after: ['Close the window. There is nothing more to do.'],
        pitfalls: [
            'You see results earlier than the audience on the boards.',
            'A race under review has no valid result yet.',
        ],
        keywords: 'commentator speaker presenter host mc stadium announcer pa',
    },
    director: {
        name: 'Director and livestream',
        lead: 'You bring graphics into the stream: start list, clock, splits, result. In the director workplace you set up scenes, rehearse them and see on race day what is on air.',
        before: [
            'Set up scene and graphics and embed the scene as a browser source.',
            'Rehearse all phases of a race in “[[event.stream.director.trial.title]]”.',
        ],
        during: [
            'Before the broadcast, check that “[[event.stream.director.trial.title]]” is off.',
            'The graphics follow the state of the race. When a race is called, its start list appears.',
        ],
        after: ['Remove the browser source from your streaming program when the broadcast ends.'],
        pitfalls: [
            'In “[[event.stream.director.trial.title]]” the data is made up.',
            'The stream only shows released results. Without a release, the result graphic stays empty.',
        ],
        keywords: 'stream streaming video obs wirecast vision mixer broadcast production',
    },
    displays: {
        name: 'Displays',
        lead: 'You look after the screens on site. You build boards from tiles, bring them onto the devices and set notices for everyone.',
        before: [
            'Create one board per screen and test it on the real device.',
            'Set the screens so that they do not go to sleep.',
        ],
        during: [
            'Walk past all screens once in the morning.',
            'In case of delay, set a notice and take it away again.',
        ],
        after: ['Withdraw shared links if devices were on loan.'],
        pitfalls: [
            'Every board needs its own link.',
            'Boards only show released results.',
            'If a screen shows an old state or “[[event.boards.display.unauthorized.title]]”, reload the page there. If that does not help, hand out the link again.',
        ],
        keywords: 'screens monitors info screen scoreboard signage tech av',
    },
    cash: {
        name: 'Finance',
        lead: 'You bill the registration fees. You store bank account and payment terms, produce the invoices after the registration deadline and record payments.',
        before: [
            'Check bank account, contact, invoice prefix and payment terms.',
            'After the registration deadline, produce the invoices for the registrations.',
        ],
        during: [
            'Produce the invoices for late registrations when late registration is closed.',
            'Record cash payments right away.',
        ],
        after: ['Reconcile incoming payments and follow up on open invoices.'],
        pitfalls: [
            'The invoice goes to the accounts of the club, not to a separate billing address.',
            'Deregistrations do not change the invoice.',
            'The app does not bill rental equipment.',
        ],
        keywords: 'treasurer cashier finances accounting bookkeeping invoice billing',
    },
    provider: {
        name: 'Equipment provider',
        lead: 'You rent out boats and accessories. You maintain your fleet, make offers per event, decide requests from the clubs, assign items and record damage.',
        before: [
            'Maintain your fleet.',
            'Create your offers as soon as the event has invited you.',
            'Decide the requests and close requests before the registrations are finalized.',
            'Assign the items.',
        ],
        during: [
            'Hand out items according to the assignment.',
            'If an item is out of service, enter an exception for the race concerned.',
            'Record damage at once.',
        ],
        after: ['Close the damage records.'],
        pitfalls: [
            'Nobody moves up automatically.',
            'Damage that takes an item out of service does not change any assignment. You do that with an exception per race.',
            'If a club withdraws its registration, it also gives up its requests.',
        ],
        keywords: 'rental hire boat hire rental boats fleet lender supplier',
    },
    organizerLead: {
        name: 'Organizer management',
        lead: 'You run the organizer: the club or association that hosts regattas. You create events, maintain catalogs and templates that apply in all your events, and decide who works with you.',
        before: [
            'Store master data, sender, bank account and contact once at the organizer.',
            'Maintain the catalogs: categories, fees, participant types.',
            'Create the event and appoint the competition management.',
        ],
        during: ['You have all rights in each of your events and can step in anywhere.'],
        after: ['Use the event as the starting point for the next edition.'],
        pitfalls: [
            'Catalogs and templates belong to the organizer, not to an event.',
            'Accounts and clubs belong to the platform. You see them, but so do other organizers.',
            'You have no platform rights: new organizers and providers are created by the operator.',
        ],
        keywords: 'host promoter board association federation tenant organiser owner',
    },
    operator: {
        name: 'Operator of the platform',
        lead: 'You run the platform. You create organizers, maintain accounts, clubs and equipment providers and step in at any organizer when something is stuck.',
        before: [
            'Create the organizer and appoint its first management.',
            'Approve newly registered clubs.',
            'Create equipment providers and assign accounts to them.',
        ],
        during: ['Stand by: you can work in every event of every organizer.'],
        after: ['Check platform-wide assignments and demote whoever no longer needs them.'],
        pitfalls: [
            'If you work for several organizers, first choose which one. Otherwise the app shows “[[organizer.choice.choose]]”.',
            'The last operator cannot be demoted.',
            'A platform-wide role applies at every organizer. Assign it sparingly.',
        ],
        keywords: 'admin administrator superadmin system hosting installation',
    },
}
