import type {HelpContent} from './types.ts'

// Guides, English. `[[schlüssel]]` (an i18n key) fetches a label of the interface (see types.ts).

export const groups: HelpContent['groups'] = {
    orientation: {
        title: 'Finding your way',
        lead: 'How the interface is built and where things are.',
    },
    setup: {
        title: 'Setting up an event',
        lead: 'Create it, choose apps, publish, put the team together.',
    },
    planning: {
        title: 'Planning and setting up',
        lead: 'Competitions, rounds, schedule, timing, displays, helpers.',
    },
    entries: {
        title: 'Entries and finance',
        lead: 'From the entry period through finalizing to the invoice.',
    },
    raceDay: {
        title: 'On race day',
        lead: 'Call, start, take times, release results.',
    },
    after: {
        title: 'After the last race',
        lead: 'Check results, produce certificates and lists.',
    },
    personal: {
        title: 'For me',
        lead: 'Watching, your own schedule, your own account.',
    },
    organizer: {
        title: 'Organizer and platform',
        lead: 'What applies beyond single events.',
    },
}

export const guides: HelpContent['guides'] = {
    'first-steps': {
        title: 'The first 15 minutes',
        summary: 'How the interface is built: event, app, area – and where settings and help are.',
        steps: [
            'Open the switcher with the name of the event at the top left. There you change the event; “[[apps.frame.allEvents]]” leads to the list.',
            'The start page of an event shows your apps with their state, for example “[[apps.ids.raceOffice.name]]” or “[[apps.ids.timing.name]]”. You only see the apps you have a role for.',
            'Open an app. Its areas are on the left, in the [[apps.ids.raceOffice.name]] for example “[[apps.areas.planning]]”, “[[apps.areas.registrations]]” and “[[apps.areas.raceDay]]”.',
            'The gear at the top right opens the [[apps.frame.settings]] – always in the section of the area you are in.',
            'The magnifying glass at the top right is the [[quickJump.label]]: type the name of an area, a competition or a setting and jump straight there. The “/” key opens it.',
            'The question mark shows the help for the page you are on.',
        ],
        notes: [
            'If a menu item is missing, you usually lack the role for it, or the app is not switched on for this event.',
            'Workplaces such as [[workplace.names.leitstand]], [[workplace.names.director]] and [[workplace.names.speaker]] open in their own window.',
        ],
        keywords:
            'getting started beginning start overview orientation navigation menu first steps intro',
    },
    'find-settings': {
        title: 'Finding settings',
        summary: 'All settings of an event are on one page. Each setting exists exactly once.',
        steps: [
            'In the event, click the gear at the top right.',
            'The groups are on the left: “[[settings.nav.groups.event]]” with [[settings.sections.basics]], [[settings.sections.publication]], [[settings.sections.apps]] and [[settings.sections.team]], and below it the sections of each app.',
            'Use the search field of the page if you do not know where a setting is. The [[quickJump.label]] finds settings too.',
            'Change the value. Switches apply at once. Text, numbers and dates are saved as soon as you leave the field or press Enter. Esc discards the input.',
            'The small “i” on a row explains what the setting affects.',
        ],
        notes: [
            'There is no save button. If the app rejects a value, it stays in the field, and the row states the reason.',
            'Sections you may only read show the values without controls.',
            '“[[settings.sections.device]]” applies only to this browser on this device.',
            'You set up timing and the livestream in their workplace: “[[settings.nav.workplaces.leitstand]]” and “[[settings.nav.workplaces.director]]”.',
        ],
        keywords: 'gear cog configuration options preferences save setup',
    },
    'quick-jump': {
        title: 'Quick jump and keyboard',
        summary: 'A few keys take you to areas, competitions, settings and guides.',
        steps: [
            'Press “/” or click the magnifying glass at the top right.',
            'Type at least two characters: the name of an area, a race number, the name of a competition or of a setting.',
            'Choose with the arrow keys and confirm with Enter. Esc closes the [[quickJump.label]].',
            'With “[[quickJump.teams]]” and a race number, for example “[[quickJump.teams]] 10”, you open the crews of this race directly.',
            'With planning permission, enter “[[quickJump.rounds]] #10” to open round planning for race 10. The space before the number sign is optional. Challenges have no rounds.',
        ],
        notes: [
            'The [[quickJump.label]] also searches this help. Hits are listed under “Help”.',
            'The workplaces of timing and the director have no [[quickJump.label]]: there the keys have their own jobs.',
        ],
        keywords: 'keyboard shortcut hotkey search magnifier slash command palette',
    },
    'create-event': {
        title: 'Creating an event',
        summary: 'A new regatta with a name, a location and the apps it needs.',
        steps: [
            'Open the list of events and choose to create an event.',
            'Enter name and location, plus “[[settings.create.firstDay]]” and “[[settings.create.lastDay]]”: the event days are created along with it.',
            'Under “[[settings.create.apps]]”, choose only the apps you really use. The [[apps.ids.raceOffice.name]] is always included.',
            'Choose “[[settings.create.submit]]”. The event now exists, but it is not published yet; you land on its start page.',
            'Follow the card “[[prepPath.title]]” there: it names the next step and takes you to it with one click – from the first competition to the schedule.',
        ],
        notes: [
            'Only someone with the right to do so at the organizer can create events, for example the “[[job.ORGANIZER_MANAGEMENT.name]]”. A role at a single event is not enough.',
            'Apps can be switched on and off at any time later. Apps that are switched off disappear for everyone; their data stays.',
        ],
        keywords: 'new regatta create add event set up',
    },
    'reuse-event': {
        title: 'Using last year’s regatta as the basis',
        summary:
            'Duplicate an earlier event: you choose what comes along, and all dates move into the new year.',
        steps: [
            'Open the list of events.',
            'In the row of the event that serves as the model, choose “[[duplicateEvent.action]]”.',
            'Under “[[duplicateEvent.purposeTitle]]”, choose the purpose “[[duplicateEvent.purpose.nextYear.label]]”. The dialog suggests the first day one year later on the same weekday and moves a year in the name along. If the suggested date has already passed, you can select the next matching date directly.',
            'Check under “[[duplicateEvent.previewTitle]]” where the entry period, entry deadline and payment date move. If the day does not fit, enter another one under “[[duplicateEvent.firstDay]]”. If the dates are not fixed yet, choose “[[duplicateEvent.dates.none]]”.',
            'If needed, open “[[duplicateEvent.detailsToggle]]” and deselect what you want to build anew, or add what otherwise stays behind: “[[duplicateEvent.part.DOCUMENTS.label]]” and “[[duplicateEvent.part.TEAM.label]]”.',
            'Choose “[[duplicateEvent.submit]]”. You land on the start page of the copy. Check the years in the description that the dialog pointed out.',
            'If the team cannot be copied, choose “[[duplicateEvent.removeTeam]]”. Review your selection, then choose “[[duplicateEvent.submit]]”.',
        ],
        notes: [
            'A name you enter stays unchanged when you change dates. Below the name field you can switch to the suggestion and restore your own entry.',
            'Never copied: races and results, invoices, device links and equipment requests. Entries only come along into a test event.',
            'What you deselect leaves no gap: the schedule only comes along together with days and competitions, and a display that shows a competition that was not copied is empty at that place.',
            'Without dates the copy has no event days, no schedule and no shifts. You create the days later under planning.',
            'The team only comes along if you may manage the team. Who was responsible for tasks or assigned to shifts always stays behind.',
            'The copy belongs to the same organizer and is not published until you switch that on yourself.',
        ],
        keywords:
            'copy clone template last year previous year next year following year reuse duplicate carry over move dates',
    },
    'test-event': {
        title: 'Trying things out safely: the test event',
        summary: 'Practise procedures without clubs getting mails or anything becoming public.',
        steps: [
            'Duplicate an event and choose the purpose “[[duplicateEvent.purpose.rehearsal.label]]”: the copy is a test event, and the entries come along. Or create a new event and choose “[[testEvent.createLabel]]”.',
            'Work in the test event as in a real one: enter, finalize, create rounds, call races, take times. It carries the mark “[[testEvent.chip]]” everywhere.',
            'Check devices, boards and roles with your team in the test event.',
            'Delete the test event when you are done. It can be deleted with all its data, including entries.',
        ],
        notes: [
            'A test event never becomes public, produces no invoices and sends no mails. It never turns into a real one: for the real regatta, duplicate with the purpose “[[duplicateEvent.purpose.nextYear.label]]” or “[[duplicateEvent.purpose.custom.label]]”.',
            'In addition, you can run through the schedule of a real event with “[[operations.try]]”: nothing changes in the real state.',
            'You recognize a test system by the colored band at the top. Data there can be deleted at any time – do not plan a real regatta there.',
        ],
        keywords:
            'test practise practice rehearsal sandbox practice regatta test system try out playground demo',
    },
    apps: {
        title: 'Switching apps on and off',
        summary: 'Which work areas an event uses.',
        steps: [
            'Open [[apps.frame.settings]] › [[settings.sections.apps]].',
            'Switch on what the event needs: [[apps.ids.referee.name]], [[apps.ids.timing.name]], [[apps.ids.boards.name]], [[apps.ids.speaker.name]], [[apps.ids.livestream.name]], [[apps.ids.helpers.name]], [[apps.ids.material.name]].',
            'When you switch off [[apps.ids.timing.name]], [[apps.ids.boards.name]] or [[apps.ids.livestream.name]], the app asks first if device links already depend on it.',
        ],
        notes: [
            'An app that is switched off no longer appears for anyone. Its data is kept, its device links are suspended.',
            'The [[apps.ids.raceOffice.name]] and the view of the clubs are always on.',
            'Switching off the app [[apps.ids.helpers.name]] only removes the overview. The helper app stays reachable.',
        ],
        keywords: 'modules activate deactivate enable disable areas features',
    },
    'publish-period': {
        title: 'Publishing and setting the entry period',
        summary: 'Two separate switches: who sees the event, and when clubs may enter.',
        steps: [
            'Open [[apps.frame.settings]] › [[settings.sections.publication]] and switch on “[[settings.setup.published.label]]” as soon as clubs and the public should see the event.',
            'Open [[apps.frame.settings]] › [[settings.sections.registrations]] and enter the start and the entry deadline under “[[settings.raceOffice.registrationPeriod.label]]”.',
            'Enter “[[settings.raceOffice.registrationPeriod.lateTo]]” if you allow late entries. Which competitions accept late entries is set on the competition.',
            'Check the line below the fields: it sums up in one sentence what applies now.',
            'Open the public page with “[[settings.setup.published.link]]” and look at it through the eyes of a club.',
        ],
        notes: [
            'Without a start of the entry period, entries stay closed, even if the event is published.',
            'Unpublished, the event is seen only by signed-in accounts with a role at it.',
            'Under “[[settings.raceOffice.requirements.label]]” you set which requirements participants must meet.',
        ],
        keywords:
            'entry deadline closing date registration window sign-up period visible public publish late entry deadline',
    },
    'team-roles': {
        title: 'Team and roles',
        summary: 'Who works at the event or at the organizer – and with which rights.',
        steps: [
            'For a single event: open [[apps.frame.settings]] › [[settings.sections.team]].',
            'For all events of the organizer: open “[[organizer.area.members]]” in the area “[[organizer.area.title]]”.',
            'Choose “[[team.add]]”. Search for the account and choose the role, for example “[[job.TIMEKEEPER.name]]” or “[[job.JUDGE.name]]”.',
            'If the person has no account yet, choose “[[team.invite]]” and enter their email address. They get a link.',
            'Ask the person to sign in once before race day and open their workplace.',
        ],
        notes: [
            'A role at the event applies only there. A role at the organizer applies in all its events.',
            'You can only assign roles whose rights you have yourself.',
            'Changing a role means: assign the new one, remove the old one.',
            'Creating and deleting events and changing templates and custom roles is only possible with a role at the organizer.',
        ],
        keywords: 'permission rights staff users invite assignment access personnel members',
    },
    competitions: {
        title: 'Creating competitions',
        summary: 'The races of the notice of race: identifier, name, crew, fees.',
        steps: [
            'Open [[apps.ids.raceOffice.name]] › [[apps.areas.planning]].',
            'Create a competition. The wizard “[[event.competition.setup.wizard.title]]” leads through [[event.competition.setup.wizard.basics]], [[event.competition.setup.wizard.crew]], [[event.competition.setup.wizard.options]] and [[event.competition.setup.wizard.format]].',
            'Assign the identifier: that is the race number of the notice of race. The name is what clubs read.',
            'Set the crew: how many people of which role start in a team.',
            'Check the fees and whether late entries are allowed (“[[event.competition.lateRegistrationAllowed]]”).',
            'Finally check the summary and create the competition.',
        ],
        notes: [
            'Categories, fees and participant types come from the catalogs of the organizer (“[[organizer.area.templatesOffice]]”). If they are empty, someone with a role at the organizer maintains them there.',
            'Many competitions at once? Create one and use it as a pattern for the next ones.',
        ],
        keywords:
            'race event discipline boat class notice of race race number abbreviation short name create',
    },
    rounds: {
        title: 'Planning rounds',
        summary: 'Heats, repechages, final: how many races there are and who advances.',
        steps: [
            'Open the competition and there the tab “[[event.competition.page.tabs.setup]]”.',
            'Choose a template (“[[event.competition.setup.template.select]]”) or build the rounds yourself.',
            'If all teams fit into one race, a final is enough. Otherwise create heats and decide which places go on to the next round.',
            'For every place of the following round, check where it is filled from. The app marks duplicate or unreachable places.',
            'Save the round planning.',
        ],
        notes: [
            'The round planning is only the plan. The races with their teams only come into being when you create the round in the tab “[[event.competition.page.tabs.execution]]”.',
            'A bye is a race without an opponent: the team advances without racing.',
            'If you do not want to build from scratch every time, create progressions as a template at the organizer.',
        ],
        keywords:
            'heat repechage final semi-final knockout bracket advance progression qualification seeding round structure setup',
    },
    schedule: {
        title: 'Drawing up the schedule',
        summary: 'Every race gets a place in the program and a start time.',
        steps: [
            'Open [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]].',
            'Choose the day. Under “[[event.schedule.unplanned]]” are the races that have no time yet.',
            'Create slots with “[[event.schedule.addSlot]]” and assign races to them. Breaks are slots too.',
            'Leave enough time between the rounds of a competition for recovery and for changing boats.',
            'Run through the day once with “[[operations.try]]”. That way you see overlaps before they show up on the pontoon.',
        ],
        notes: [
            'Automation never calls races without a slot.',
            'If a race is missing from the list, it is missing from the round planning of the competition.',
            'On race day you move whole blocks with “[[event.schedule.shift.title]]” – see “Delay on race day”.',
        ],
        keywords:
            'program timetable start times day plan running order slots slot dress rehearsal rehearse',
    },
    'timing-setup': {
        title: 'Setting up timing',
        summary: 'What is used for timing, where the stations are and how races are started.',
        steps: [
            'Open [[apps.frame.settings]] and there “[[settings.nav.workplaces.leitstand]]”. The workplace opens in its own window.',
            'Under “[[timing.setup.part.basics]]”, choose what the event is timed with: the built-in timing or the connected service RaceClocker.',
            'Built-in timing: under “[[timing.setup.part.course]]”, create the stations – start, splits, finish – in the order in which the boats pass them.',
            'Under “[[timing.setup.part.flows]]”, set how races are started and which tones sound. Tap a step to hear it.',
            'Under “[[timing.setup.part.profiles]]”, check which timing applies to which competition.',
            'Finish setting up with “[[workplace.done]]”.',
        ],
        notes: [
            'Every change applies at once. There is no save button.',
            '“[[timing.setup.part.course]]” and “[[timing.setup.part.flows]]” exist only with the built-in timing.',
            'The metres of a split belong to the competition, not to the station: the same station stands for something different in the long distance than in the sprint.',
            'With RaceClocker: before the first race, check that the races are created there and assigned under “[[timing.setup.part.basics]]”.',
        ],
        keywords:
            'stopwatch time measurement station course track sequence start sequence tones beeps raceclocker profile timing point',
    },
    devices: {
        title: 'Connecting devices',
        summary: 'Bring a phone or tablet to a station – without anyone there needing an account.',
        steps: [
            'Open the workplace [[workplace.names.leitstand]] and there the tab “[[timing.leitstand.tab.devices]]”.',
            'On the station, choose “[[timing.station.share.action]]”.',
            'Choose what the device should show: “[[timing.station.share.target.capture]]” for timing or “[[timing.station.share.target.display]]” for the start display.',
            'Scan the code with the device or send it the link (“[[timing.station.share.copy]]”).',
            'Open the capture on the device and take a test time. It must arrive in the [[workplace.names.leitstand]].',
        ],
        notes: [
            'The link is valid for exactly this station. Whoever has it can take times there – give it only to the person at the station.',
            'A device that was connected once finds its station again after reloading.',
            'Screens for boards and scenes of the livestream get their own link in the same way.',
        ],
        keywords: 'phone mobile tablet qr link share pair token connect smartphone device link',
    },
    boards: {
        title: 'Setting up boards for screens',
        summary: 'Displays on site: races, results, clock and notices.',
        steps: [
            'Open [[apps.ids.boards.name]] › [[apps.areas.boards]].',
            'Choose “[[event.boards.create]]” and a template, for example “[[event.boards.template.dock.name]]”. Name the board after its location.',
            'Adjust the tiles: each tile gets its own position in the race order or different content. Set columns and refresh interval.',
            'Check the board at full size with “[[event.boards.card.preview]]”.',
            'Choose “[[event.boards.card.toScreen]]” and open the link on the screen on site. The screen needs no account.',
        ],
        notes: [
            'Every board has its own link. “[[event.boards.share.revoke.action]]” makes a link invalid.',
            'Boards only show released results.',
            'Whether breaks appear on public boards is set under [[apps.frame.settings]] › [[settings.sections.displays]].',
        ],
        keywords: 'display screen monitor television tv tile info screen scoreboard signage',
    },
    livestream: {
        title: 'Livestream: scenes and director',
        summary: 'Set up graphics for the stream, rehearse them and run them on race day.',
        steps: [
            'Open [[apps.frame.settings]] and there “[[settings.nav.workplaces.director]]”. The [[workplace.names.director]] workplace opens in its own window.',
            'Create a scene and place the graphics on the grid above the preview.',
            'Embed the scene in your streaming program as a browser source. “[[event.stream.director.shareLink]]” on the left of the director workplace gives you the link.',
            'Switch on “[[event.stream.director.trial.title]]” and go through the phases of a race: start list, start sequence, race, finish.',
            'Switch “[[event.stream.director.trial.title]]” off again before the broadcast.',
        ],
        notes: [
            'In “[[event.stream.director.trial.title]]” the stage shows a demo race, no real data.',
            'The stream only shows released results.',
        ],
        keywords:
            'stream broadcast video obs wirecast overlay graphic lower third scene director browser source trial mode test mode',
    },
    helpers: {
        title: 'Planning helpers and shifts',
        summary: 'Who is where and when.',
        steps: [
            'At the organizer, check the [[work.type.types]] under “[[organizer.area.templatesHelpers]]”: tasks and shifts are built from them.',
            'In the event, open [[apps.ids.helpers.name]] › [[apps.areas.team]].',
            'Create shifts in the [[work.shift.plan]]: work type, start, end, the minimum and maximum number of people.',
            'Assign people. Under “[[task.tasks]]”, set what has to be done once.',
            'Give the helpers the role for their task, for example “[[job.HELPER_CHECK_IN.name]]” – under [[apps.frame.settings]] › [[settings.sections.team]].',
        ],
        notes: [
            'Those assigned see their shifts and tasks in the helper app under “[[app.assignments.title]]”.',
            'The [[work.type.types]] belong to the organizer and apply to all its events.',
        ],
        keywords: 'shift plan rota roster volunteers volunteering tasks assignment staff',
    },
    'material-event': {
        title: 'Getting equipment for the regatta',
        summary: 'As the organizer: invite providers, report demand and see what is confirmed.',
        steps: [
            'Switch on the app “[[apps.ids.material.name]]” under [[apps.frame.settings]] › [[settings.sections.apps]].',
            'Open [[apps.frame.settings]] › [[settings.sections.providers]], choose the provider and select “[[event.material.invite]]”. You can add a message.',
            'The provider gets an email and accepts or declines. The list shows its state: invited, taking part or declined.',
            'If the provider is not in the list, select “[[material.parties.create.open]]” and enter the name and the email address of the contact. They get a link and take over the provider with their account.',
            'Open [[apps.frame.settings]] › [[settings.sections.offers]] and select “[[material.parties.demand.add]]”: equipment type, quantity wanted, note. This works even before the provider has answered.',
            'The provider confirms – possibly with a different quantity – or declines. You get an email; the row then reads, for example, “confirmed: 2 of 3 wanted”.',
            'Once confirmed, clubs can request the equipment when they enter. The provider decides the requests; under [[apps.ids.material.name]] you can decide and assign items as well.',
            'Finalize entries only once the requests are decided.',
        ],
        notes: [
            'Ask again for a declined demand with “[[material.parties.demand.askAgain]]”; invite a provider that declined again with “[[material.parties.invitation.inviteAgain]]”.',
            'You can withdraw a confirmed demand as long as no club has requested that equipment. The provider gets an email.',
            'What you decide or assign instead of the provider is marked “[[material.dashboard.decidedByOrganizer]]” or “[[material.dashboard.assignedByOrganizer]]”. Fleet and damage are maintained by the provider only.',
            'You represent a provider that you added until the contact takes it over: you create offers and items for it. Until then only you and the platform see it. The link is valid for 14 days; you can resend or withdraw it.',
            'If an equipment type is missing from the list, add it right in the dialog.',
            'The app does not write invoices for rental equipment. “[[material.dashboard.billingExport]]” gives you the confirmed requests per club as a CSV file, with a total where the offer has an amount per day.',
            'When an event is duplicated, its providers travel as new invitations and their offers as demand. No emails are sent in the process.',
            'With the rule “[[settings.raceOffice.teamNumbers.label]]”, a rental boat gets its boat number as its entry number.',
        ],
        keywords:
            'rental boat hire boat borrow rent hire lending provider supplier accessories equipment demand invite invitation confirm new provider add type billing export csv',
    },
    'material-answer': {
        title: 'Answering an invitation and demand',
        summary: 'As a provider: say whether you take part and what you supply.',
        steps: [
            'When an organizer invites you, you get an email. Open “[[navigation.titles.material]]”: the event is listed under “[[material.parties.events.needsAnswer]]”.',
            'Select “[[material.parties.invitation.accept]]” or “[[material.parties.invitation.decline]]”. When declining you can add a note.',
            'After accepting, open the event and there [[apps.frame.settings]] › [[settings.sections.offers]]. It shows what the organizer needs.',
            'For each demand select “[[material.parties.decision.accept]]”: you set quantity, price and changeover time. The quantity may differ from what was wanted.',
            'Decline with a note what you cannot supply. The organizer can then ask again.',
            'With “[[material.parties.offer.add]]” you additionally offer what nobody asked for.',
        ],
        notes: [
            'If an organizer has newly added you, you get a link. Sign in or create an account and select “[[material.claim.submit]]”. From then on you maintain fleet and offers yourself. The link is valid once and for 14 days.',
            'Before you accept, clubs see nothing of you, and you can neither confirm demand nor create offers.',
            'If you decline the invitation, demand already reported counts as declined too. The event disappears from your list until the organizer invites you again.',
            'Once you confirm, clubs can request the equipment when they enter. You decide every request; the organizer can decide and assign as well, and the row then says so.',
            'The organizer can withdraw a confirmed demand as long as no club has requested it. You then get an email.',
        ],
        keywords:
            'invitation accept decline confirm demand offer rental hire provider request organizer take over link account',
    },
    'club-account': {
        title: 'Creating an account as a club',
        summary: 'The first step for every club that wants to enter crews.',
        steps: [
            'Open the start page and choose “[[user.login.login]]”, then “[[user.login.signUp.link]]”.',
            'Choose “[[user.registration.asClubRepresentative]]” and enter your name, your email address and your club.',
            'Confirm the link in the email you receive.',
            'A new club is checked first. You get an email as soon as it is approved.',
            'Sign in. You now see the published events and your club.',
        ],
        notes: [
            'Does your club already have an account? Then the person who runs it can invite you.',
            'If no email arrives, look in the spam folder. The address must be exactly right.',
        ],
        keywords: 'register sign up signup log in new account club club representative access',
    },
    'club-people': {
        title: 'Maintaining the people of the club',
        summary: 'Create athletes once and reuse them in every entry.',
        steps: [
            'Open “[[navigation.titles.myClub]]”.',
            'Create people one by one or use “[[club.participant.import]]” for a list as a CSV file.',
            'Check first name, last name, year of birth and gender: they decide in which competitions someone may start.',
            'Enter an email address if the person should see their own schedule in their account.',
        ],
        notes: [
            'People belong to your club, not to an event. They are ready again for the next entry.',
            'During the import, the dialog asks for the names of your columns and the separator of the file.',
        ],
        keywords: 'members athletes rowers participants import csv list roster master data',
    },
    'club-entry': {
        title: 'Entering as a club',
        summary: 'Enter your athletes for the competitions of an event.',
        steps: [
            'Open the event. “[[apps.areas.clubRegistration]]” shows in one sentence where your entry stands and until when you can change it.',
            'Choose “[[event.registration.club.action.start]]”.',
            'Step 1 lists the people of your club. Check their details; add missing people there with “[[event.registration.addParticipant]]”.',
            'Step 2: for each person, tick the individual competitions they start in.',
            'Step 3: add a team to each team competition and choose its crew. The field says how many people belong in the boat.',
            'If the event offers rental equipment, request it per team.',
            'In the last step, check the summary with the entry fees and choose “[[event.registration.finish]]”. Only then is the entry saved.',
        ],
        notes: [
            'Until the entry deadline you can change your entry as you like with “[[event.registration.club.action.edit]]”. What is entered is listed under “[[event.registration.entries.title]]” on the same card.',
            'If you leave the wizard before submitting, this device keeps your input for two weeks. The next time you open it, the app offers “[[event.registration.draft.resume]]”.',
            'After the entry deadline, entered teams are binding. Further teams cost the late fee, and not every competition accepts late entries.',
            'The invoice comes by email to the accounts of your club as soon as the event produces it. In the event you find it under “[[invoice.invoices]]”: “[[invoice.download]]” opens it, next to it you read “[[invoice.payment.paid]]” or “[[invoice.payment.open]]”.',
            'Shortly before and during the event, the same card shows under “[[event.registration.raceDay.title]]” when your boats start, with which start number, and afterwards their results.',
            'The entering club appears on no list. The clubs of the people in the boat are shown.',
        ],
        keywords: 'enter entry entries sign up register registration boat team crew entry form',
    },
    'late-change': {
        title: 'Late entry, substitution, withdrawal',
        summary: 'What is still possible after the entry deadline – and who may do it.',
        steps: [
            'Late entry: as long as “[[settings.raceOffice.registrationPeriod.lateTo]]” has not been reached, the club enters late itself. That only works in competitions that allow late entries.',
            'A substitution means: replacing a person in the boat. Open the competition, tab “[[event.competition.page.tabs.execution]]”, and choose “[[event.competition.execution.substitution.add.add]]”.',
            'Choose who gets out and who gets in. The substitution applies from the round you enter it for.',
            'Withdrawal: open the competition, tab “[[event.competition.page.tabs.registrations]]”, and choose “[[event.competition.registration.deregister.deregister]]” on the team. Enter the reason.',
            'Then check the start list of the race concerned.',
        ],
        notes: [
            'As long as an entry can still be changed, it is deleted instead of withdrawn. Withdrawal only comes after that.',
            'A withdrawn boat stays in the lists, without a place and at the end. It does not start. Only the administration sees the reason.',
            'Fees remain in place after a withdrawal.',
            'You revert a withdrawal with “[[event.competition.registration.deregister.revertDeregistration.revertDeregistration]]” as long as the round has not moved on.',
        ],
        keywords:
            'late entry substitution substitute replacement swap change scratch withdraw withdrawal drop out sick injured dns',
    },
    'check-entries': {
        title: 'Checking entries and requirements',
        summary: 'Before finalizing: are the teams complete, have the requirements been met?',
        steps: [
            'Open [[apps.ids.raceOffice.name]] › [[apps.areas.registrations]]. The view “[[apps.views.registrations]]” shows the entries per club.',
            'Open a competition and there the tab “[[event.competition.page.tabs.teams]]”: for each team you see the crew and open requirements.',
            'Switch to the view “[[apps.views.participants]]”. The arrow next to “[[event.participantRequirement.checkUpload]]” opens “[[event.participantRequirement.checkManuallyAction]]”: choose the requirement there and tick the people who have met it.',
            'Clear up gaps with the entering club. Its contact details are on the entry.',
        ],
        notes: [
            'Which requirements are demanded is set under [[apps.frame.settings]] › [[settings.sections.registrations]] › “[[settings.raceOffice.requirements.label]]”.',
            'On race day, helpers can also tick off requirements in the helper app if they have the role “[[job.HELPER_REQUIREMENTS.name]]”.',
            'In the [[quickJump.label]], “[[quickJump.teams]] 10” opens the crews of race 10.',
        ],
        keywords:
            'check control conditions of entry requirements licence license medical certificate proof lineup crew',
    },
    finalize: {
        title: 'Finalizing entries and assigning entry numbers',
        summary: 'The step after the entry deadline: every team gets its fixed number.',
        steps: [
            'Open [[apps.ids.raceOffice.name]] › [[apps.areas.registrations]].',
            'Check the rule the app shows: either the start number equals the entry number, or the start number follows the seeding position in each race.',
            'Choose “[[prepCheck.check]]”: the first step shows which competitions are affected, the second finalises with “[[event.action.finalizeRegistrations.confirm.ok]]”.',
            'If late entries come in afterwards, the app shows a notice. Choose “[[event.action.finalizeRegistrations.refinalize]]” and leave “[[event.action.finalizeRegistrations.keepTeamNumbers.keep]]” ticked.',
        ],
        notes: [
            'Rounds can only be created after finalizing.',
            'Newly entered teams do not start before you have finalized again.',
            'Teams that are already in races always keep their number.',
            'With rental equipment: let the provider decide all requests first. Otherwise boat number and entry number only match by chance.',
        ],
        keywords:
            'finalise finalize lock close entries fix assign numbers boat number entry number team number freeze',
    },
    invoices: {
        title: 'Producing invoices and recording payments',
        summary: 'Bill entry fees – separately for entries and late entries.',
        steps: [
            'Check under [[apps.frame.settings]] › [[settings.sections.cash]]: [[settings.raceOffice.bankAccount.label]], [[settings.raceOffice.contact.label]], [[settings.raceOffice.invoicePrefix.label]] and payment terms.',
            'After the entry deadline, open [[apps.ids.raceOffice.name]] › [[apps.areas.cash]].',
            'Choose “[[event.action.produceInvoices]]” and then what for: “[[invoice.produce.type.REGULAR]]” or “[[invoice.produce.type.LATE]]”.',
            'The invoices are produced and sent by email to the accounts of the clubs. That can take a few minutes.',
            'When a payment arrives, choose “[[invoice.action.setPaid]]” on the invoice.',
        ],
        notes: [
            'The event inherits bank account and contact from the organizer as long as it has none of its own.',
            'The organizer numbers invoices consecutively across all its events.',
            'Do not produce invoices twice if the connection drops: reload the list first.',
        ],
        keywords:
            'invoice bill fees entry fee payment paid finance cash bank iban incoming payment reminder',
    },
    'race-day': {
        title: 'Taking a race through race day',
        summary: 'Call, record the start, finish – the rhythm of race day.',
        steps: [
            'Open [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]]. The band “[[event.raceDay.band.title]]” at the top shows what is preparing, what is running and what comes next.',
            'Before the first round of a competition: open the competition, tab “[[event.competition.page.tabs.execution]]”, and create the round. Only then are there races with teams.',
            'Call the race with “[[event.match.call.call]]”. It is now “Preparing”, and all displays show it.',
            'When the boats set off, choose “[[event.competition.execution.match.control.markStarted]]”. With the built-in timing, the start sequence sets the start itself.',
            'When everyone has finished and the times are right, choose “[[event.competition.execution.match.control.finish]]”.',
            'If automation is on, finishing calls the next race. Otherwise you call it by hand.',
        ],
        notes: [
            'The first race of the day is always called by hand.',
            'Called the wrong race? “[[event.match.call.uncall]]” withdraws the call.',
            'Finished too early? “[[event.competition.execution.match.control.reopen]]” undoes the finish.',
            'In the settings, automation is called “[[settings.raceOffice.chainProgression.label]]”.',
        ],
        keywords:
            'race day competition day running execution call start finish procedure pontoon activate at the start',
    },
    'referee-dashboard': {
        title: 'The referee dashboard on the pontoon',
        summary:
            'The current and the next race on a tablet – with the actions that come up on the pontoon.',
        steps: [
            'Open [[apps.ids.referee.name]] › [[apps.areas.dashboard]].',
            'Check the lineup of the next race: do boats, start numbers and crews match what is on the pontoon?',
            'Choose “[[event.liveDashboard.control.markStarted]]” as soon as the race has started.',
            'Choose “[[event.liveDashboard.control.finish]]” when everyone has finished.',
            'If something is in dispute, put the race under review with “[[event.liveDashboard.clarification.set]]” instead of halting operations.',
        ],
        notes: [
            'The top shows whether the dashboard is connected. With “[[event.liveDashboard.connection.offline]]” it shows the last known state.',
            'If results are still missing when you finish, the dashboard warns – and calls the next races anyway.',
            'How strictly requirements are checked is set under [[apps.frame.settings]] › [[settings.sections.checks]].',
        ],
        keywords: 'ref umpire judge pontoon dock tablet starter finish judge jury',
    },
    'timing-post': {
        title: 'Staffing a timing station',
        summary: 'Take times at the start, at a split or at the finish – with a phone.',
        steps: [
            'Open the link you got from the timing lead, or the page “[[workplace.names.stations]]” and there “[[timing.station.openCapture]]”.',
            'Check at the top that the right station and the right race are shown.',
            'If the station is disarmed, hold the switch for one second to arm it.',
            'Tap the boat when it crosses your line. If you cannot identify it for certain, take the time without an assignment and assign it afterwards.',
            'Watch for the notice “not yet submitted”: as long as it is there, the device has no connection. The times are not lost.',
        ],
        notes: [
            'Every time is first saved on the device and then sent. Without a network, the device sends later, as soon as it is connected again. Do not close the page until then.',
            'Better a time without an assignment than none at all: the lead can assign later, but nobody gets a missed time back.',
            'Keep the device charged and the screen on.',
        ],
        keywords:
            'stop time take times capture station start finish split phone armed disarmed offline mark stamp',
    },
    'timing-control': {
        title: 'Operating the timing control desk',
        summary: 'All stations in view, check times, set official times.',
        steps: [
            'Open the app “[[apps.ids.timing.name]]”. The workplace opens in its own window.',
            'The tab “[[timing.leitstand.tab.overview]]” shows the stations and whether their devices are connected.',
            'Under “[[timing.leitstand.tab.times]]” the captured times come in. Assign times without a boat to the right boat.',
            'Under “[[timing.leitstand.tab.results]]” you check the times of each race and enter penalties.',
            'Under “[[timing.leitstand.tab.devices]]” you open and share stations.',
        ],
        notes: [
            'The gear in the header of the workplace opens the setup.',
            'A second click on the app brings the open window to the front instead of opening a new one.',
            'With RaceClocker there are no stations of your own. The app fetches the results from there.',
        ],
        keywords: 'control desk timing lead overview times assign official time control room',
    },
    'enter-results': {
        title: 'Entering and correcting results',
        summary: 'When times come in by hand – or a time is wrong.',
        steps: [
            'Open the competition and there the tab “[[event.competition.page.tabs.execution]]”.',
            'On the race, choose “[[event.competition.execution.results.enter]]”.',
            'Enter place and time for each team. Whoever did not start or did not finish gets the matching remark instead of a time.',
            'Enter a penalty with seconds and reason.',
            'Save and check the order.',
        ],
        notes: [
            'Time penalties are only shown, not added. The entered time counts as it stands – including the penalty.',
            'Under “[[event.competition.execution.moreActions.label]]” you fetch results from RaceClocker or from a file.',
            'Every correction withdraws a release of the result. Release again afterwards.',
            'With the built-in timing, the times come from the [[workplace.names.leitstand]] workplace. By hand you only enter what is missing there.',
        ],
        keywords:
            'times place placing ranking correction change wrong penalty time penalty dns dnf dsq disqualification import',
    },
    clarification: {
        title: 'Review and penalties',
        summary: 'A disputed race does not hold up race day.',
        steps: [
            'Put the race under review: in the dashboard with “[[event.liveDashboard.clarification.set]]”, in the competition under “[[event.competition.execution.moreActions.label]]” with “[[event.competition.execution.moreActions.setClarification]]”.',
            'Enter briefly what it is about.',
            'The next race goes ahead. The disputed one is listed in the band “[[event.raceDay.band.title]]” as under review, and its result counts as provisional.',
            'Decide. Enter a penalty in the result or correct time and place.',
            'Choose “[[event.liveDashboard.clarification.resolve]]”.',
        ],
        notes: [
            'A race under review cannot be called and cannot be restarted.',
            'If a following round depends on the result, fill it only after the review.',
        ],
        keywords:
            'protest objection appeal dispute disputed provisional decision jury penalty time penalty clarification',
    },
    release: {
        title: 'Releasing results',
        summary: 'If you wish, a result only becomes public when someone releases it.',
        steps: [
            'Open [[apps.frame.settings]] › [[settings.sections.results]] and switch on “[[settings.raceOffice.resultsRelease.label]]” if results should be checked before they are published.',
            'After a race: open the competition, tab “[[event.competition.page.tabs.execution]]”, and check times and places.',
            'Choose “[[event.competition.execution.release.release]]”. Now the result is on the public page, on boards and in the stream.',
            'Released by mistake? “[[event.competition.execution.release.revoke]]” takes the result out of public view at once.',
        ],
        notes: [
            'Until the release, the public sees “[[results.resultPending]]”.',
            'Every correction withdraws the release. Check and release again.',
            'If the switch is off, every result is public as soon as the race is finished.',
            'What was already finished when you switched it on counts as released.',
        ],
        keywords: 'publish public release approve result to follow hold back withdraw unpublish',
    },
    'next-rounds': {
        title: 'Creating following rounds',
        summary: 'The results of the heats become the next round.',
        steps: [
            'Open the competition and there the tab “[[event.competition.page.tabs.execution]]”.',
            'When all races of the round are finished and have places, choose “[[event.competition.execution.nextRound.create]]”.',
            'Check the start list of the new round: who has advanced, and who is in which place?',
            'If it does not work, the app states the reason: usually missing places, a race under review or entries that are not finalized.',
        ],
        notes: [
            'With “[[settings.raceOffice.followingRounds.label]]” under [[apps.frame.settings]] › [[settings.sections.raceDay]], the app creates the next round itself as soon as the results are complete.',
            'A withdrawn boat leaves an empty place. Its opponent gets a bye.',
            'After a correction in the previous round: delete the following round as long as it has no results, and create it again.',
        ],
        keywords: 'next round final semi-final advance qualified progression fill automatically',
    },
    delay: {
        title: 'Delay on race day: adjusting the schedule and informing everyone',
        summary: 'When the plan no longer holds.',
        steps: [
            'Open [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]] and choose “[[event.schedule.shift.title]]”.',
            'Choose the slot from which things are moved, and the method: all following ones by some minutes, only a range, set a new start time, or catch up the delay by a later point.',
            'Look at the “[[event.schedule.shift.preview]]”: old and new times are side by side.',
            'Choose “[[event.schedule.shift.apply]]”.',
            'Choose “[[event.notice.action]]” and write a short notice. It appears on the public page and on the boards.',
        ],
        notes: [
            'Races that have already started keep their actual start time.',
            'If you change the form after the preview, the app requires a new preview.',
            'Athletes see the changed start time in “[[myEvent.tab]]”.',
            'Take the notice away again with “[[event.notice.remove]]” when it no longer applies.',
        ],
        keywords:
            'late running behind postponement postpone shift break interruption weather announcement message notice',
    },
    speaker: {
        title: 'The announcer board',
        summary: 'Current race, next race, start list and results on one screen.',
        steps: [
            'Open the app “[[apps.ids.speaker.name]]”. The board opens in its own window.',
            'Check the connection at the top: “[[speaker.connection.live]]” means the state arrives without delay.',
            'Choose the race you are talking about in the programme on the left – or leave “[[speaker.dashboard.followingLive]]” switched on, then the middle shows the current race by itself. You see teams, clubs, crews and – during the race – the intermediate standings.',
            'Use the gear to adapt size and colors to your screen. The choice applies only on this device.',
        ],
        notes: [
            'You see results as soon as they are entered – even before the release. Such results are marked. Announce them as provisional.',
            'The next race is shown at the top with its time and the time until then. When the day is over, it says that all races are finished.',
            'The announcer board changes nothing. You cannot break anything.',
        ],
        keywords: 'commentary commentator speaker presenter host mc announcement pa',
    },
    'helper-app': {
        title: 'The helper app: scanning and ticking off',
        summary: 'Check-in, requirements and handing out with a phone.',
        steps: [
            'Open the helper app: in the event via [[apps.ids.helpers.name]] › [[apps.areas.helperApp]], or directly at the address you were given. Sign in.',
            'The app picks the running event itself. With a single task you land directly on “[[app.scan.title]]”; otherwise choose “[[app.world.SCAN]]” on the start page.',
            'Allow access to the camera and hold the QR code of the wristband in the picture. The scan triggers by itself.',
            'Your task is shown above the camera, for example “[[app.mode.APP_COMPETITION_CHECK]]”. With several tasks the app asks at the first scan; tap this line later to change it.',
            'The app shows the name and the state in words, for example “[[app.checkin.stateIn]]”. Confirm with the large button, or move on with “[[app.result.next]]”.',
            'If a code cannot be read, choose “[[app.scan.manual.open]]” and type in the long ID from the wristband.',
        ],
        notes: [
            'You only see what belongs to your role.',
            'The question mark at the top right opens the help directly in the app.',
            'Without a network the app shows “[[app.offline.title]]”. Scans only work again with a connection.',
            'Your shifts and tasks are under “[[app.assignments.title]]”.',
            'The app can be added to the home screen of the phone and then opens like any other app.',
        ],
        keywords:
            'qr scan checkin check-in check in check out wristband band phone pwa helper volunteer hand out catering',
    },
    'material-provider': {
        title: 'As a provider: requests, assignment, damage',
        summary: 'From the offer to the boat on the pontoon.',
        steps: [
            'Under “[[apps.areas.fleet]]”, maintain your equipment types and items with their numbers.',
            'Accept the invitation of the event and confirm the reported demand under [[apps.frame.settings]] › [[settings.sections.offers]]. You also create your own offers there.',
            'Open [[apps.ids.material.name]] › [[apps.areas.requests]] and decide every request: confirm, put on the waiting list or decline.',
            'Switch on “[[material.settings.requestsClosed]]” when nothing more should be added.',
            'Under “[[apps.areas.assignment]]”, assign an item to every confirmed team. “[[material.assignment.assignByTeamNumber]]” suggests items whose number matches the entry number.',
            'Under “[[apps.areas.damages]]”, record damage on the item concerned.',
            'After the event, use “[[material.dashboard.billingExport]]” to download the confirmed requests per club as a CSV file.',
        ],
        notes: [
            'The export only calculates totals where the offer has an amount per item and day: quantity times amount times event days. You write the invoices yourself.',
            'The organizer can also decide and assign at their event, for example when you cannot be reached. The row then says so.',
            'Nobody moves up from the waiting list automatically. You decide that.',
            'If an item is out of service, enter an “[[material.assignment.exception]]” for the race concerned. It takes precedence over the base assignment.',
            'Do not confuse two numbers: the entry number applies to the whole competition, the start number to one race.',
        ],
        keywords:
            'rental hire fleet boats item assign waiting list waitlist damage defect repair request confirm billing export csv',
    },
    'results-certificates': {
        title: 'Results, certificates and lists',
        summary: 'What comes out of the app after the last race.',
        steps: [
            'Open [[apps.ids.raceOffice.name]] › [[apps.areas.results]] and check whether all races are finished and – if required – released.',
            'Open a competition, tab “[[event.competition.page.tabs.places]]”: the ranking is there, also per rating category.',
            'Choose “[[awardCertificate.download.button]]”. Set down to which place, and whether per person or per boat.',
            'Challenges only: after the challenge has ended, you send certificates of participation by email under [[apps.areas.results]] with “[[event.action.sendCertificates]]”. A regatta does not have this button.',
            'Finally check the public results page the way spectators see it.',
        ],
        notes: [
            'Templates for certificates and lists are under [[apps.frame.settings]] › [[settings.sections.results]] › “[[settings.raceOffice.templates.label]]”. They belong to the organizer.',
            'Print one certificate as a test before you print them all. On pre-printed paper, leave out the design.',
            'Check the spelling of the names before printing: it comes from the people of the clubs.',
        ],
        keywords:
            'certificate award certificate certificate of participation diploma ranking placing prize giving medal ceremony pdf export result list print',
    },
    follow: {
        title: 'Following results and the live state',
        summary: 'Without an account: what is running, what is coming, who has won.',
        steps: [
            'On the start page, open “[[landing.liveEventsLink]]” and choose the event.',
            '“[[results.tabs.live]]” shows which race is running right now and which come next.',
            '“[[results.tabs.schedule]]” shows the program of the day with the start times.',
            '“[[results.tabs.results]]” shows the results per competition.',
        ],
        notes: [
            'If a race shows “[[results.resultPending]]”, the result is still being checked.',
            'The page updates itself. You do not have to reload.',
            'Start times can shift on race day. Notices of the event are at the top of the page.',
        ],
        keywords: 'spectator live results schedule timetable public follow audience parents watch',
    },
    'my-event': {
        title: 'My Event: your own schedule',
        summary: 'For athletes: your own races, start times and results.',
        steps: [
            'Scan the code on your wristband with the camera of your phone.',
            '“[[myEvent.tab]]” opens with your next race, all further races and your results.',
            'Under “[[myEvent.requirements]]” you see whether a requirement is still open. Sort that out at the race office before your first race.',
            'Leave the page open or save it as a bookmark. If a start time changes, the page shows it.',
        ],
        notes: [
            'You do not need an account for this.',
            'With an account it also works without a wristband: if your club has linked your entry to your account, open “[[myEvent.tab]]” from your account under “[[personLink.own.title]]”.',
            'Whoever has the code sees your schedule. Do not pass the wristband on.',
        ],
        keywords:
            'athlete rower participant my schedule start time qr wristband when do i race personal',
    },
    account: {
        title: 'Account, password, language, light and dark',
        summary: 'Everything that concerns only you.',
        steps: [
            'Click the person icon at the top right.',
            '“[[user.settings.profile]]” opens your account: name, email address, password and your linked people.',
            'Below it you choose the appearance: “[[displayMode.light]]”, “[[displayMode.dark]]” or “[[displayMode.system]]”. The choice applies in this browser.',
            'You change the language with the language icon in the header: German, English or Danish.',
            'Forgot your password? On the sign-in page, choose “[[user.login.forgotPassword]]” and enter your email address. You get a link.',
        ],
        notes: [
            'After six hours without activity the session ends. Sign in again; your saved data is not lost.',
            'Workplaces on the pontoon and at the stations are always drawn light so that they stay readable in the sun.',
            'With “[[user.settings.logout]]” you log out. Do that on devices that others share.',
        ],
        keywords:
            'password passcode forgot reset login log in sign in log out sign out profile language german english danish dark mode darkmode light dark theme email',
    },
    'person-link': {
        title: 'Linking a person and an account',
        summary: 'So that athletes see their schedule in their own account.',
        steps: [
            'As a club: open “[[navigation.titles.myClub]]” and, on the person, the menu “[[personLink.club.menu]]”.',
            'Choose “[[personLink.club.invite]]”. The person gets an email at the address entered for them. If the address is missing, “[[personLink.club.addEmail]]” takes you straight to entering it.',
            'As the invited person: open the link, sign in or create an account, and confirm.',
            'Under “[[user.settings.profile]]” › “[[personLink.own.title]]” your entry now appears with the way to “[[myEvent.tab]]”.',
        ],
        notes: [
            'The link is voluntary and only comes about when the signed-in account confirms it.',
            'It gives no further rights. It only opens “[[myEvent.tab]]” without a code.',
            'Both sides can remove the link at any time. The entry in the club remains.',
            'The club only sees the state: invited, linked or removed.',
        ],
        keywords: 'link connect connection athlete account invitation own access',
    },
    'organizer-setup': {
        title: 'Setting up the organizer',
        summary: 'Store once what applies in all events.',
        steps: [
            'Outside an event, open the area “[[organizer.area.title]]”.',
            '“[[organizer.area.master]]”: name, short address of the entry page, sender name and reply-to address of the emails.',
            '“[[organizer.area.appearance]]”: logo, colors and font. They apply in the events of the organizer and on its entry page.',
            '“[[organizer.area.templatesOffice]]”: catalogs such as categories, fees and participant types, templates for competitions, documents and certificates, plus bank account and contact as defaults.',
            '“[[organizer.area.mails]]”: the texts of the emails that go to clubs and accounts.',
            '“[[organizer.area.members]]”: who works at the organizer, and custom roles.',
        ],
        notes: [
            'Empty fields mean: same as the platform. You do not have to fill in anything you do not want to change.',
            'A changed short address breaks old links to the entry page.',
            'If you work for several organizers, choose at the top of the sidebar which one you are working for.',
            'An event takes what it needs from these catalogs. If you change a catalog, that affects new selections, not existing competitions retroactively.',
        ],
        keywords:
            'host promoter tenant organiser master data logo colors colours branding sender templates catalogs catalogues fees categories mail template',
    },
    platform: {
        title: 'Running the platform',
        summary: 'For operators: create organizers, maintain accounts and clubs.',
        steps: [
            'Outside an event, open the area “[[platform.area]]”.',
            '“[[platform.organizers.title]]”: with “[[platform.organizers.create]]” you create an organizer – empty or with copied templates – and appoint its first management.',
            '“[[navigation.titles.users]]”: all accounts of the platform, invitations and pending registrations.',
            '“[[navigation.titles.clubs]]”: create and approve clubs and maintain their short names.',
            '“[[navigation.titles.materialAdmin]]”: create providers of rental equipment and assign accounts.',
            '“[[navigation.titles.administration]]”: the appearance and the settings of the whole platform.',
        ],
        notes: [
            'Operators work in every event of every organizer.',
            'With “[[platform.assignments.demote.action]]” you bind a platform-wide assignment to an organizer. The last operator cannot be demoted.',
            'No organizer sees the data of another. Accounts, clubs, people and providers are shared by all.',
        ],
        keywords:
            'admin administrator operator superadmin system installation tenants host organizer create accounts users',
    },
}
