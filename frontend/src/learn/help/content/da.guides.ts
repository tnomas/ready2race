import type {HelpContent} from './types.ts'

// Vejledninger, dansk. `[[nøgle]]` henter en betegnelse fra brugerfladen (se types.ts).

export const groups: HelpContent['groups'] = {
    orientation: {
        title: 'Find rundt',
        lead: 'Hvordan brugerfladen er bygget op, og hvor tingene står.',
    },
    setup: {
        title: 'Sæt arrangementet op',
        lead: 'Opret, vælg apps, offentliggør, sammensæt teamet.',
    },
    planning: {
        title: 'Planlæg og opsæt',
        lead: 'Konkurrencer, runder, tidsplan, tidtagning, skærme, hjælpere.',
    },
    entries: {
        title: 'Tilmeldinger og kasse',
        lead: 'Fra tilmeldingsperioden over færdiggørelsen til fakturaen.',
    },
    raceDay: {
        title: 'På regattadagen',
        lead: 'Kald frem, start, tag tider, frigiv resultater.',
    },
    after: {
        title: 'Efter det sidste løb',
        lead: 'Kontrollér resultater, lav diplomer og lister.',
    },
    personal: {
        title: 'For mig',
        lead: 'Følg med, din egen tidsplan, din egen konto.',
    },
    organizer: {
        title: 'Arrangør og platform',
        lead: 'Det, der gælder ud over det enkelte arrangement.',
    },
}

export const guides: HelpContent['guides'] = {
    'first-steps': {
        title: 'De første 15 minutter',
        summary:
            'Hvordan brugerfladen er bygget op: arrangement, app, område – og hvor indstillinger og hjælp står.',
        steps: [
            'Åbn skifteren med arrangementets navn øverst til venstre. Her skifter du arrangement; ”[[apps.frame.allEvents]]” fører til listen.',
            'Arrangementets startside viser dine apps med deres tilstand, for eksempel ”[[apps.ids.raceOffice.name]]” eller ”[[apps.ids.timing.name]]”. Du ser kun de apps, du har en rolle til.',
            'Åbn en app. Til venstre står dens områder, i [[apps.ids.raceOffice.name]] for eksempel ”[[apps.areas.planning]]”, ”[[apps.areas.registrations]]” og ”[[apps.areas.raceDay]]”.',
            'Tandhjulet øverst til højre åbner [[apps.frame.settings]] – altid i afsnittet for det område, du er i.',
            'Forstørrelsesglasset øverst til højre er [[quickJump.label]]: Skriv navnet på et område, en konkurrence eller en indstilling, og spring direkte derhen. Tasten ”/” åbner det.',
            'Spørgsmålstegnet viser hjælpen til den side, du er på.',
        ],
        notes: [
            'Mangler et menupunkt, mangler du som regel rollen til det, eller appen er ikke slået til for dette arrangement.',
            'Arbejdspladser som [[workplace.names.leitstand]], [[workplace.names.director]] og [[workplace.names.speaker]] åbner i deres eget vindue.',
        ],
        keywords:
            'kom i gang begyndelse start overblik orientering navigation menu første skridt intro',
    },
    'find-settings': {
        title: 'Find indstillingerne',
        summary:
            'Alle indstillinger for et arrangement står på én side. Hver indstilling findes præcis ét sted.',
        steps: [
            'Klik på tandhjulet øverst til højre i arrangementet.',
            'Til venstre står grupperne: ”[[settings.nav.groups.event]]” med [[settings.sections.basics]], [[settings.sections.publication]], [[settings.sections.apps]] og [[settings.sections.team]], og derunder hver apps afsnit.',
            'Brug sidens søgefelt, hvis du ikke ved, hvor en indstilling står. [[quickJump.label]] finder også indstillinger.',
            'Ret værdien. Kontakter gælder med det samme. Tekst, tal og datoer gemmes, når du forlader feltet eller trykker Enter. Esc fortryder det, du har skrevet.',
            'Det lille ”i” ved en linje forklarer, hvad indstillingen påvirker.',
        ],
        notes: [
            'Der er ingen gem-knap. Afviser appen en værdi, bliver den stående i feltet, og linjen nævner årsagen.',
            'Afsnit, du kun må læse, viser værdierne uden betjeningselementer.',
            '”[[settings.sections.device]]” gælder kun for denne browser på denne enhed.',
            'Tidtagning og livestream sætter du op på deres arbejdsplads: ”[[settings.nav.workplaces.leitstand]]” og ”[[settings.nav.workplaces.director]]”.',
        ],
        keywords: 'tandhjul konfiguration opsætning valgmuligheder gem gemme setup indstilling',
    },
    'quick-jump': {
        title: 'Hurtigspring og tastatur',
        summary: 'Med få tastetryk til områder, konkurrencer, indstillinger og vejledninger.',
        steps: [
            'Tryk ”/”, eller klik på forstørrelsesglasset øverst til højre.',
            'Skriv mindst to tegn: navnet på et område, et løbsnummer, navnet på en konkurrence eller en indstilling.',
            'Vælg med piletasterne, og bekræft med Enter. Esc lukker [[quickJump.label]].',
            'Med ”[[quickJump.teams]]” og et løbsnummer, for eksempel ”[[quickJump.teams]] 10”, åbner du direkte besætningen for det løb.',
            'Med adgang til planlægning åbner ”[[quickJump.rounds]] #10” rundeplanen for løb 10. Mellemrummet før nummertegnet er valgfrit. Challenges har ingen runder.',
        ],
        notes: [
            '[[quickJump.label]] søger også i denne hjælp. Resultaterne står under ”Hjælp”.',
            'På arbejdspladserne for tidtagning og regi findes [[quickJump.label]] ikke: Der har tasterne deres egne opgaver.',
        ],
        keywords:
            'genvej genvejstast tastaturgenvej shortcut søg søgning forstørrelsesglas lup tastatur skråstreg',
    },
    'create-event': {
        title: 'Opret et arrangement',
        summary: 'En ny regatta med navn, sted og de apps, den har brug for.',
        steps: [
            'Åbn listen over arrangementer, og vælg ”Opret arrangement”.',
            'Skriv navn og sted samt ”[[settings.create.firstDay]]” og ”[[settings.create.lastDay]]”: Arrangementsdagene oprettes med det samme.',
            'Vælg under ”[[settings.create.apps]]” kun de apps, du faktisk bruger. [[apps.ids.raceOffice.name]] er altid med.',
            'Vælg ”[[settings.create.submit]]”. Arrangementet er nu oprettet, men endnu ikke offentliggjort; du lander på dets startside.',
            'Følg dér kortet ”[[prepPath.title]]”: Det nævner det næste trin og fører dig dertil med ét klik – fra den første konkurrence til tidsplanen.',
        ],
        notes: [
            'Kun den, der har retten til det hos arrangøren, kan oprette, for eksempel ”[[job.ORGANIZER_MANAGEMENT.name]]”. En rolle på et enkelt arrangement er ikke nok.',
            'Apps kan altid slås til og fra senere. Apps, der er slået fra, forsvinder for alle, men deres data bliver.',
        ],
        keywords: 'ny nyt regatta stævne opret oprette lav begivenhed event',
    },
    'reuse-event': {
        title: 'Brug sidste års regatta som grundlag',
        summary:
            'Dupliker et tidligere arrangement: Du vælger, hvad der kommer med, og alle datoer flytter til det nye år.',
        steps: [
            'Åbn listen over arrangementer.',
            'Vælg ”[[duplicateEvent.action]]” i rækken for det arrangement, der skal være forbillede.',
            'Vælg formålet ”[[duplicateEvent.purpose.nextYear.label]]” under ”[[duplicateEvent.purposeTitle]]”. Dialogen foreslår den første dag et år senere på samme ugedag og tæller et årstal i navnet med. Hvis den foreslåede dato allerede er passeret, kan du vælge den næste passende dato direkte.',
            'Tjek under ”[[duplicateEvent.previewTitle]]”, hvorhen tilmeldingsperiode, tilmeldingsfrist og betalingsfrist flytter. Passer dagen ikke, så angiv en anden under ”[[duplicateEvent.firstDay]]”. Ligger datoerne endnu ikke fast, så vælg ”[[duplicateEvent.dates.none]]”.',
            'Åbn om nødvendigt ”[[duplicateEvent.detailsToggle]]”, og fravælg det, du vil bygge op på ny, eller tilvælg det, der ellers bliver tilbage: ”[[duplicateEvent.part.DOCUMENTS.label]]” og ”[[duplicateEvent.part.TEAM.label]]”.',
            'Vælg ”[[duplicateEvent.submit]]”. Du lander på kopiens startside. Tjek dér de årstal i beskrivelsen, som dialogen nævnte.',
            'Hvis teamet ikke kan kopieres, vælg ”[[duplicateEvent.removeTeam]]”. Gennemgå dit valg, og vælg derefter ”[[duplicateEvent.submit]]”.',
        ],
        notes: [
            'Et navn, du selv indtaster, bevares, når du ændrer datoerne. Under navnefeltet kan du vælge forslaget og gendanne din egen tekst.',
            'Aldrig kopieret bliver løb og resultater, fakturaer, enhedslinks og materielanmodninger. Tilmeldinger kommer kun med til et testarrangement.',
            'Det, du fravælger, efterlader intet hul: Tidsplanen kommer kun med sammen med dage og konkurrencer, og en visning, der viser en konkurrence, som ikke er kopieret, er tom på det sted.',
            'Uden datoer har kopien ingen arrangementsdage, ingen tidsplan og ingen vagter. Du opretter dagene senere under planlægning.',
            'Teamet kommer kun med, hvis du må administrere teamet. Hvem der var ansvarlig for opgaver eller tildelt vagter, bliver altid tilbage.',
            'Kopien tilhører samme arrangør og er ikke offentliggjort, før du selv slår det til.',
        ],
        keywords:
            'kopiere kopi skabelon sidste år næste år genbruge klone duplikat overføre flytte datoer',
    },
    'test-event': {
        title: 'Prøv uden risiko: testarrangementet',
        summary: 'Øv forløb, uden at klubber får mails, eller noget bliver offentligt.',
        steps: [
            'Dupliker et arrangement, og vælg formålet ”[[duplicateEvent.purpose.rehearsal.label]]”: Kopien er et testarrangement, og tilmeldingerne kommer med. Eller opret et nyt arrangement, og vælg ”[[testEvent.createLabel]]”.',
            'Arbejd i testarrangementet som i et rigtigt: tilmeld, færdiggør, opret runder, kald løb frem, tag tider. Det bærer overalt mærket ”[[testEvent.chip]]”.',
            'Tjek enheder, boards og roller med dit team i testarrangementet.',
            'Slet testarrangementet, når du er færdig. Det kan slettes med alle data, også med tilmeldinger.',
        ],
        notes: [
            'Et testarrangement bliver aldrig offentligt, opretter ingen fakturaer og sender ingen mails. Det bliver aldrig til et rigtigt: Til den rigtige regatta duplikerer du med formålet ”[[duplicateEvent.purpose.nextYear.label]]” eller ”[[duplicateEvent.purpose.custom.label]]”.',
            'Tidsplanen for et rigtigt arrangement kan du desuden gennemspille med ”[[operations.try]]”: Det ændrer intet i den rigtige tilstand.',
            'Et testsystem kender du på det farvede bånd øverst. Der kan data slettes når som helst – planlæg ikke en rigtig regatta dér.',
        ],
        keywords: 'teste øve prøve sandkasse øveregatta testsystem afprøve legeplads demo',
    },
    apps: {
        title: 'Slå apps til og fra',
        summary: 'Hvilke arbejdsområder et arrangement bruger.',
        steps: [
            'Åbn [[apps.frame.settings]] › [[settings.sections.apps]].',
            'Slå det til, arrangementet har brug for: [[apps.ids.referee.name]], [[apps.ids.timing.name]], [[apps.ids.boards.name]], [[apps.ids.speaker.name]], [[apps.ids.livestream.name]], [[apps.ids.helpers.name]], [[apps.ids.material.name]].',
            'Når du slår [[apps.ids.timing.name]], [[apps.ids.boards.name]] eller [[apps.ids.livestream.name]] fra, spørger appen først, hvis der allerede hænger enhedslinks på den.',
        ],
        notes: [
            'En app, der er slået fra, vises ikke længere for nogen. Dens data bevares, og dens enhedslinks hviler.',
            '[[apps.ids.raceOffice.name]] og klubbernes visning er altid slået til.',
            'At slå appen [[apps.ids.helpers.name]] fra fjerner kun oversigten. Hjælper-appen kan stadig åbnes.',
        ],
        keywords: 'moduler aktivere deaktivere tænd sluk områder funktioner',
    },
    'publish-period': {
        title: 'Offentliggør og fastlæg tilmeldingsperioden',
        summary:
            'To adskilte indstillinger: Hvem ser arrangementet, og hvornår må klubberne tilmelde.',
        steps: [
            'Åbn [[apps.frame.settings]] › [[settings.sections.publication]], og slå ”[[settings.setup.published.label]]” til, når klubber og offentlighed skal kunne se arrangementet.',
            'Åbn [[apps.frame.settings]] › [[settings.sections.registrations]], og angiv start og tilmeldingsfrist under ”[[settings.raceOffice.registrationPeriod.label]]”.',
            'Udfyld ”[[settings.raceOffice.registrationPeriod.lateTo]]”, hvis du tillader eftertilmeldinger. Hvilke konkurrencer der tager imod eftertilmeldinger, bestemmer du på konkurrencen.',
            'Tjek linjen under felterne: Den sammenfatter i én sætning, hvad der gælder nu.',
            'Åbn den offentlige side med ”[[settings.setup.published.link]]”, og se den med en klubs øjne.',
        ],
        notes: [
            'Uden en start på tilmeldingsperioden forbliver tilmeldingen lukket, også selv om arrangementet er offentliggjort.',
            'Så længe arrangementet ikke er offentliggjort, ser kun konti, der er logget ind og har en rolle på det, arrangementet.',
            'Under ”[[settings.raceOffice.requirements.label]]” bestemmer du, hvilken dokumentation deltagerne skal have.',
        ],
        keywords:
            'tilmeldingsfrist frist deadline sidste tilmelding synlig offentlig publicere åbne tilmelding eftertilmelding',
    },
    'team-roles': {
        title: 'Team og roller',
        summary:
            'Hvem arbejder med på arrangementet eller hos arrangøren – og med hvilke rettigheder.',
        steps: [
            'For et enkelt arrangement: Åbn [[apps.frame.settings]] › [[settings.sections.team]].',
            'For alle arrangørens arrangementer: Åbn ”[[organizer.area.members]]” i området ”[[organizer.area.title]]”.',
            'Vælg ”[[team.add]]”. Find kontoen, og vælg rollen, for eksempel ”[[job.TIMEKEEPER.name]]” eller ”[[job.JUDGE.name]]”.',
            'Har personen endnu ingen konto, vælger du ”[[team.invite]]” og skriver personens e-mailadresse. Personen får et link.',
            'Bed personen om at logge ind én gang før regattadagen og åbne sin arbejdsplads.',
        ],
        notes: [
            'En rolle på arrangementet gælder kun der. En rolle hos arrangøren gælder i alle arrangørens arrangementer.',
            'Du kan kun tildele roller, hvis rettigheder du selv har.',
            'At skifte rolle betyder: tildel den nye, fjern den gamle.',
            'At oprette og slette arrangementer og at ændre skabeloner og egne roller kræver en rolle hos arrangøren.',
        ],
        keywords:
            'rettigheder tilladelse adgang medarbejder bruger invitere tildeling personale frivillige',
    },
    competitions: {
        title: 'Opret konkurrencer',
        summary: 'Løbene i indbydelsen: løbsnummer, navn, besætning, gebyrer.',
        steps: [
            'Åbn [[apps.ids.raceOffice.name]] › [[apps.areas.planning]].',
            'Opret en konkurrence. Guiden ”[[event.competition.setup.wizard.title]]” fører dig gennem [[event.competition.setup.wizard.basics]], [[event.competition.setup.wizard.crew]], [[event.competition.setup.wizard.options]] og [[event.competition.setup.wizard.format]].',
            'Angiv identifikatoren: Det er løbsnummeret i indbydelsen. Navnet er det, klubberne læser.',
            'Fastlæg besætningen: hvor mange personer i hvilken rolle der starter på et hold.',
            'Tjek gebyrerne, og om eftertilmeldinger er tilladt (”[[event.competition.lateRegistrationAllowed]]”).',
            'Tjek til sidst opsummeringen, og opret konkurrencen.',
        ],
        notes: [
            'Kategorier, gebyrer og deltagertyper kommer fra arrangørens kataloger (”[[organizer.area.templatesOffice]]”). Er de tomme, vedligeholder en person med en rolle hos arrangøren dem der.',
            'Mange konkurrencer på én gang? Opret én, og brug den som forlæg for de næste.',
        ],
        keywords:
            'løb disciplin bådklasse bådtype indbydelse løbsnummer forkortelse kort navn opret klasse',
    },
    rounds: {
        title: 'Planlæg runder',
        summary:
            'Indledende heats, opsamlingsheats, finale: hvor mange løb der er, og hvem der går videre.',
        steps: [
            'Åbn konkurrencen og dér fanen ”[[event.competition.page.tabs.setup]]”.',
            'Vælg en skabelon (”[[event.competition.setup.template.select]]”), eller byg runderne selv.',
            'Kan alle hold være i ét løb, er en finale nok. Ellers opretter du indledende heats og bestemmer, hvilke placeringer der går videre til næste runde.',
            'Tjek for hver plads i den efterfølgende runde, hvor den bliver besat fra. Appen markerer pladser, der er brugt to gange eller ikke kan nås.',
            'Gem rundeplanlægningen.',
        ],
        notes: [
            'Rundeplanlægningen er kun planen. Løbene med deres hold opstår først, når du opretter runden i fanen ”[[event.competition.page.tabs.execution]]”.',
            'En oversidder er et løb uden modstander: Holdet går videre uden at ro.',
            'Vil du ikke bygge det forfra hver gang, opretter du forløb som skabelon hos arrangøren.',
        ],
        keywords:
            'indledende heat forsøgsheat opsamling opsamlingsheat finale semifinale knockout turneringstræ gå videre kvalifikation seedning rundestruktur setup',
    },
    schedule: {
        title: 'Læg tidsplanen',
        summary: 'Hvert løb får en plads i programmet og et starttidspunkt.',
        steps: [
            'Åbn [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]].',
            'Vælg dagen. Under ”[[event.schedule.unplanned]]” står de løb, der endnu ikke har et tidspunkt.',
            'Opret programpunkter med ”[[event.schedule.addSlot]]”, og knyt løb til dem. Pauser er også programpunkter.',
            'Lad der være tid nok mellem runderne i en konkurrence til restitution og bådskifte.',
            'Gennemspil dagen én gang med ”[[operations.try]]”. Så ser du overlap, før de viser sig ved broen.',
        ],
        notes: [
            'Løb uden programpunkt kalder automatikken aldrig frem.',
            'Mangler et løb på listen, mangler det i konkurrencens rundeplanlægning.',
            'På regattadagen flytter du hele blokke med ”[[event.schedule.shift.title]]” – se ”Forsinkelse på regattadagen”.',
        ],
        keywords:
            'program starttider starttidspunkt dagsprogram dagsplan køreplan slots slot programpunkt generalprøve øve',
    },
    'timing-setup': {
        title: 'Opsæt tidtagningen',
        summary: 'Hvad der tages tid med, hvor posterne står, og hvordan der startes.',
        steps: [
            'Åbn [[apps.frame.settings]] og dér ”[[settings.nav.workplaces.leitstand]]”. Arbejdspladsen åbner i sit eget vindue.',
            'Vælg under ”[[timing.setup.part.basics]]”, hvad arrangementet tager tid med: appens egen tidtagning eller den tilsluttede tjeneste RaceClocker.',
            'Egen tidtagning: Opret posterne under ”[[timing.setup.part.course]]” – start, mellemtider, mål – i den rækkefølge, bådene passerer dem.',
            'Fastlæg under ”[[timing.setup.part.flows]]”, hvordan der startes, og hvilke toner der lyder. Tryk på et trin for at høre det.',
            'Tjek under ”[[timing.setup.part.profiles]]”, hvilken tidtagning der gælder for hvilken konkurrence.',
            'Afslut opsætningen med ”[[workplace.done]]”.',
        ],
        notes: [
            'Hver ændring gælder med det samme. Der er ingen gem-knap.',
            '”[[timing.setup.part.course]]” og ”[[timing.setup.part.flows]]” findes kun med egen tidtagning.',
            'Meterne for en mellemtid hører til konkurrencen, ikke til posten: Den samme post står for noget andet på langdistancen end på sprinten.',
            'Med RaceClocker: Tjek før det første løb, at løbene er oprettet der og tilknyttet under ”[[timing.setup.part.basics]]”.',
        ],
        keywords:
            'stopur tidsmåling tidtagning poster bane rute sekvens startsekvens toner lyd raceclocker profil målepunkt',
    },
    devices: {
        title: 'Forbind enheder',
        summary: 'Få en telefon eller tablet på en post – uden at nogen dér skal have en konto.',
        steps: [
            'Åbn arbejdspladsen [[workplace.names.leitstand]] og dér fanen ”[[timing.leitstand.tab.devices]]”.',
            'Vælg ”[[timing.station.share.action]]” ved posten.',
            'Vælg, hvad enheden skal vise: ”[[timing.station.share.target.capture]]” til at tage tid eller ”[[timing.station.share.target.display]]” til startvisningen.',
            'Scan koden med enheden, eller send den linket (”[[timing.station.share.copy]]”).',
            'Åbn registreringen på enheden, og tag en prøvetid. Den skal nå frem til [[workplace.names.leitstand]].',
        ],
        notes: [
            'Linket gælder for præcis denne post. Den, der har det, kan tage tid der – giv det kun til personen på posten.',
            'En enhed, der én gang har været forbundet, finder sin post igen efter en genindlæsning.',
            'Skærme til boards og livestreamens scener får deres eget link på samme måde.',
        ],
        keywords:
            'telefon mobil mobiltelefon tablet qr link dele parre token forbinde smartphone enhedslink',
    },
    boards: {
        title: 'Opsæt boards til skærme',
        summary: 'Skærme på pladsen: løb, resultater, ur og meddelelser.',
        steps: [
            'Åbn [[apps.ids.boards.name]] › [[apps.areas.boards]].',
            'Vælg ”[[event.boards.create]]” og en skabelon, for eksempel ”[[event.boards.template.dock.name]]”. Giv boardet et navn efter dets placering.',
            'Tilpas felterne: hvert felt får sin egen position i løbsrækkefølgen eller et andet indhold. Fastlæg kolonner og opdateringsinterval.',
            'Tjek boardet i fuld størrelse med ”[[event.boards.card.preview]]”.',
            'Vælg ”[[event.boards.card.toScreen]]”, og åbn linket på skærmen på stedet. Skærmen behøver ingen konto.',
        ],
        notes: [
            'Hvert board har sit eget link. Med ”[[event.boards.share.revoke.action]]” bliver et link ugyldigt.',
            'Boards viser kun frigivne resultater.',
            'Om pauser står på offentlige boards, indstiller du under [[apps.frame.settings]] › [[settings.sections.displays]].',
        ],
        keywords:
            'skærm visning monitor fjernsyn tv felt flise infoskærm storskærm resultattavle display',
    },
    livestream: {
        title: 'Livestream: scener og regi',
        summary: 'Opsæt grafik til streamen, øv den, og kør den på regattadagen.',
        steps: [
            'Åbn [[apps.frame.settings]] og dér ”[[settings.nav.workplaces.director]]”. [[workplace.names.director]] åbner i sit eget vindue.',
            'Opret en scene, og placér grafikken på gitteret over forhåndsvisningen.',
            'Indsæt scenen som browserkilde i dit streamingprogram. ”[[event.stream.director.shareLink]]” til venstre i regien giver dig linket.',
            'Slå ”[[event.stream.director.trial.title]]” til, og gå faserne i et løb igennem: startliste, startsekvens, løb, målgang.',
            'Slå ”[[event.stream.director.trial.title]]” fra igen før udsendelsen.',
        ],
        notes: [
            'I ”[[event.stream.director.trial.title]]” viser scenen et demoløb, ikke rigtige data.',
            'Streamen viser kun frigivne resultater.',
        ],
        keywords:
            'stream streaming udsendelse transmission video obs wirecast overlay grafik scene regi browserkilde prøvetilstand',
    },
    helpers: {
        title: 'Planlæg hjælpere og vagter',
        summary: 'Hvem står hvor og hvornår.',
        steps: [
            'Tjek hos arrangøren under ”[[organizer.area.templatesHelpers]]” de [[work.type.types]], der findes: Ud fra dem opstår opgaver og vagter.',
            'Åbn [[apps.ids.helpers.name]] › [[apps.areas.team]] i arrangementet.',
            'Opret vagter i [[work.shift.plan]]: arbejdstype, start, slut, hvor mange personer mindst og højst.',
            'Sæt personer på vagterne. Fastlæg under ”[[task.tasks]]”, hvad der skal gøres én gang.',
            'Giv hjælperne rollen til deres opgave, for eksempel ”[[job.HELPER_CHECK_IN.name]]” – under [[apps.frame.settings]] › [[settings.sections.team]].',
        ],
        notes: [
            'De, der er sat på, ser deres vagter og opgaver i hjælper-appen under ”[[app.assignments.title]]”.',
            '[[work.type.types]] tilhører arrangøren og gælder for alle arrangørens arrangementer.',
        ],
        keywords:
            'vagtplan vagtskema vagter frivillig frivillige opgaver bemanding officials volunteers',
    },
    'material-event': {
        title: 'Skaf materiel til regattaen',
        summary: 'Som arrangør: invitér udbydere, meld behov, og se, hvad der er givet tilsagn om.',
        steps: [
            'Slå appen ”[[apps.ids.material.name]]” til under [[apps.frame.settings]] › [[settings.sections.apps]].',
            'Åbn [[apps.frame.settings]] › [[settings.sections.providers]], vælg udbyderen, og vælg ”[[event.material.invite]]”. Du kan sende en besked med.',
            'Udbyderen får en e-mail og accepterer eller afviser. På listen står tilstanden: inviteret, med eller afvist.',
            'Står udbyderen ikke på listen, vælger du ”[[material.parties.create.open]]” og angiver navn og kontaktens e-mailadresse. Kontakten får et link og overtager udbyderen med sin konto.',
            'Åbn [[apps.frame.settings]] › [[settings.sections.offers]], og vælg ”[[material.parties.demand.add]]”: materieltype, ønsket antal, note. Det kan du gøre, allerede før udbyderen har svaret.',
            'Udbyderen giver tilsagn – eventuelt med et andet antal – eller afviser. Du får en e-mail, og på linjen står for eksempel, at der er givet tilsagn om 2 af 3 ønskede.',
            'Fra tilsagnet kan klubberne forespørge på materiellet ved tilmeldingen. Udbyderen afgør forespørgslerne; under [[apps.ids.material.name]] kan du også selv afgøre og tildele stykker.',
            'Færdiggør først tilmeldingerne, når forespørgslerne er afgjort.',
        ],
        notes: [
            'Et afvist behov stiller du igen med ”[[material.parties.demand.askAgain]]”, og en udbyder, der har afvist, inviterer du igen med ”[[material.parties.invitation.inviteAgain]]”.',
            'Du kan trække et behov med tilsagn tilbage, så længe ingen klub har forespurgt på materiellet. Udbyderen får en e-mail.',
            'Det, du afgør eller tildeler i stedet for udbyderen, er mærket ”[[material.dashboard.decidedByOrganizer]]” eller ”[[material.dashboard.assignedByOrganizer]]”. Flåde og skader vedligeholder kun udbyderen.',
            'En udbyder, du har oprettet, repræsenterer du, indtil kontakten overtager den: Du opretter tilbud og stykker for den. Så længe er det kun dig og platformen, der ser den. Linket gælder i 14 dage; du kan sende det igen eller trække det tilbage.',
            'Mangler der en materieltype på listen, opretter du den direkte i dialogen.',
            'Appen skriver ikke fakturaer for lejet materiel. ”[[material.dashboard.billingExport]]” giver de bekræftede forespørgsler pr. klub som CSV-fil, med sum, hvor tilbuddet har et beløb pr. dag.',
            'Når et arrangement duplikeres, følger udbyderne med som nye invitationer og deres tilbud som behov. Der sendes ingen e-mails i den forbindelse.',
            'Med reglen ”[[settings.raceOffice.teamNumbers.label]]” får en lånebåd sit bådnummer som tilmeldingsnummer.',
        ],
        keywords:
            'lånebåd lejebåd båd låne leje udlejning udlejer udbyder udlån udstyr tilbehør behov invitere invitation tilsagn ny udbyder oprette materieltype afregning eksport csv',
    },
    'material-answer': {
        title: 'Besvar invitation og behov',
        summary: 'Som udbyder: sig til, om du er med, og hvad du stiller til rådighed.',
        steps: [
            'Når en arrangør inviterer dig, får du en e-mail. Åbn ”[[navigation.titles.material]]”: Arrangementet står under ”[[material.parties.events.needsAnswer]]”.',
            'Vælg ”[[material.parties.invitation.accept]]” eller ”[[material.parties.invitation.decline]]”. Når du afviser, kan du tilføje en note.',
            'Når du har accepteret, åbner du arrangementet og dér [[apps.frame.settings]] › [[settings.sections.offers]]. Dér står, hvad arrangøren har brug for.',
            'Vælg ”[[material.parties.decision.accept]]” for hvert behov: Du fastsætter antal, prisangivelse og skiftetid. Antallet må afvige fra ønsket.',
            'Det, du ikke kan stille til rådighed, afviser du med en note. Arrangøren kan så stille behovet igen.',
            'Med ”[[material.parties.offer.add]]” tilbyder du derudover det, ingen har spurgt efter.',
        ],
        notes: [
            'Har en arrangør oprettet dig som ny udbyder, får du et link. Log ind, eller opret en konto, og vælg ”[[material.claim.submit]]”. Derefter vedligeholder du selv flåde og tilbud. Linket gælder én gang og i 14 dage.',
            'Før du accepterer, ser klubberne intet fra dig, og du kan hverken give tilsagn eller oprette tilbud.',
            'Afviser du invitationen, gælder det allerede meldte behov også som afvist. Arrangementet forsvinder fra din liste, indtil arrangøren inviterer dig igen.',
            'Med tilsagnet kan klubberne forespørge på materiellet ved tilmeldingen. Du afgør hver forespørgsel; arrangøren kan også afgøre og tildele, og så står det på linjen.',
            'Arrangøren kan trække et behov med tilsagn tilbage, så længe ingen klub har forespurgt. Du får så en e-mail.',
        ],
        keywords:
            'invitation acceptere afvise tilsagn behov tilbud udlejning udbyder forespørgsel arrangør overtage link konto',
    },
    'club-account': {
        title: 'Opret en konto som klub',
        summary: 'Det første skridt for enhver klub, der vil tilmelde.',
        steps: [
            'Åbn startsiden, og vælg ”[[user.login.login]]” og derefter ”[[user.login.signUp.link]]”.',
            'Vælg ”[[user.registration.asClubRepresentative]]”, og skriv dit navn, din e-mailadresse og din klub.',
            'Bekræft linket i den e-mail, du får.',
            'En ny klub bliver først kontrolleret. Du får en e-mail, så snart den er godkendt.',
            'Log ind. Du ser nu de offentliggjorte arrangementer og din klub.',
        ],
        notes: [
            'Har din klub allerede en konto? Så kan den person, der står for den, invitere dig.',
            'Kommer der ingen e-mail, så se i spam-mappen. Adressen skal være helt rigtig.',
        ],
        keywords:
            'registrere registrering tilmelde opret bruger ny konto klub roklub klubrepræsentant adgang account',
    },
    'club-people': {
        title: 'Vedligehold klubbens personer',
        summary: 'Opret atleterne én gang, og brug dem igen i hver tilmelding.',
        steps: [
            'Åbn ”[[navigation.titles.myClub]]”.',
            'Opret personer enkeltvis, eller brug ”[[club.participant.import]]” til en liste som CSV-fil.',
            'Tjek fornavn, efternavn, fødselsår og køn: Det afgør, hvilke konkurrencer en person må starte i.',
            'Skriv en e-mailadresse, hvis personen skal kunne se sin egen tidsplan i sin konto.',
        ],
        notes: [
            'Personerne tilhører din klub, ikke et arrangement. De står klar igen ved næste tilmelding.',
            'Ved importen spørger dialogen efter navnene på dine kolonner og filens separator.',
        ],
        keywords:
            'medlemmer atleter roere udøvere deltagere importere csv liste stamdata medlemsliste',
    },
    'club-entry': {
        title: 'Tilmeld som klub',
        summary: 'Tilmeld dine atleter til konkurrencerne i et arrangement.',
        steps: [
            'Åbn arrangementet. ”[[apps.areas.clubRegistration]]” viser i én sætning, hvor din tilmelding står, og hvor længe du kan ændre den.',
            'Vælg ”[[event.registration.club.action.start]]”.',
            'Trin 1 viser personerne i din klub. Tjek oplysningerne; manglende personer opretter du dér med ”[[event.registration.addParticipant]]”.',
            'Trin 2: Sæt for hver person flueben ved de individuelle konkurrencer, personen starter i.',
            'Trin 3: Tilføj et hold til hver holdkonkurrence, og vælg besætningen. Feltet siger, hvor mange personer der hører til i båden.',
            'Tilbyder arrangementet lejet materiel, forespørger du på det for hvert hold.',
            'Tjek i sidste trin opsummeringen med startgebyret, og vælg ”[[event.registration.finish]]”. Først da er tilmeldingen gemt.',
        ],
        notes: [
            'Indtil tilmeldingsfristen ændrer du din tilmelding, så meget du vil, med ”[[event.registration.club.action.edit]]”. Hvad der er tilmeldt, står under ”[[event.registration.entries.title]]” på samme kort.',
            'Forlader du guiden, før du sender, gemmer denne enhed det indtastede i to uger. Næste gang du åbner den, tilbyder appen ”[[event.registration.draft.resume]]”.',
            'Efter tilmeldingsfristen er tilmeldte hold bindende. Flere hold koster gebyret for eftertilmelding, og ikke alle konkurrencer tager imod eftertilmeldinger.',
            'Fakturaen kommer pr. e-mail til din klubs konti, så snart arrangementet opretter den. I arrangementet står den under ”[[invoice.invoices]]”: ”[[invoice.download]]” åbner den, og ved siden af står ”[[invoice.payment.paid]]” eller ”[[invoice.payment.open]]”.',
            'Kort før og under arrangementet viser det samme kort under ”[[event.registration.raceDay.title]]”, hvornår dine både starter, med hvilket startnummer, og bagefter deres resultater.',
            'Den tilmeldende klub står ikke på nogen lister. Der vises klubberne for personerne i båden.',
        ],
        keywords:
            'tilmelde tilmelding anmelde anmeldelse melde båd hold mandskab tilmeldingsformular',
    },
    'late-change': {
        title: 'Eftertilmeld, ombyt, afmeld',
        summary: 'Hvad der stadig kan lade sig gøre efter tilmeldingsfristen – og hvem der må.',
        steps: [
            'Eftertilmelding: Så længe ”[[settings.raceOffice.registrationPeriod.lateTo]]” ikke er nået, eftertilmelder klubben selv. Det kan kun lade sig gøre i konkurrencer, der tillader eftertilmeldinger.',
            'Ombytning betyder: at erstatte en person i båden. Åbn konkurrencen, fanen ”[[event.competition.page.tabs.execution]]”, og vælg ”[[event.competition.execution.substitution.add.add]]”.',
            'Vælg, hvem der går ud, og hvem der kommer ind. Ombytningen gælder fra den runde, du registrerer den for.',
            'Afmelding: Åbn konkurrencen, fanen ”[[event.competition.page.tabs.registrations]]”, og vælg ”[[event.competition.registration.deregister.deregister]]” ved holdet. Skriv årsagen.',
            'Tjek derefter startlisten for det berørte løb.',
        ],
        notes: [
            'Så længe en tilmelding stadig kan ændres, bliver den slettet i stedet for afmeldt. Afmeldt bliver den først derefter.',
            'En afmeldt båd bliver stående på listerne, uden placering og nederst. Den starter ikke. Årsagen ser kun administrationen.',
            'Gebyrerne består ved en afmelding.',
            'En afmelding trækker man tilbage med ”[[event.competition.registration.deregister.revertDeregistration.revertDeregistration]]”, så længe runden ikke er gået videre.',
        ],
        keywords:
            'eftertilmelding ombytning afmelding afbud reserve udskiftning bytte skifte stryge trække tilbage frafald syg dns',
    },
    'check-entries': {
        title: 'Kontrollér tilmeldinger og dokumentation',
        summary: 'Før færdiggørelsen: Er holdene fuldtallige, og foreligger dokumentationen?',
        steps: [
            'Åbn [[apps.ids.raceOffice.name]] › [[apps.areas.registrations]]. Visningen ”[[apps.views.registrations]]” viser tilmeldingerne pr. klub.',
            'Åbn en konkurrence og dér fanen ”[[event.competition.page.tabs.teams]]”: Du ser for hvert hold besætningen og manglende dokumentation.',
            'Skift til visningen ”[[apps.views.participants]]”. Pilen ved siden af ”[[event.participantRequirement.checkUpload]]” åbner ”[[event.participantRequirement.checkManuallyAction]]”: Vælg dokumentationen dér, og kryds de personer af, som har den.',
            'Afklar mangler med den tilmeldende klub. Dens kontaktoplysninger står ved tilmeldingen.',
        ],
        notes: [
            'Hvilken dokumentation der kræves, står under [[apps.frame.settings]] › [[settings.sections.registrations]] › ”[[settings.raceOffice.requirements.label]]”.',
            'Hjælpere kan også krydse dokumentation af i hjælper-appen på regattadagen, hvis de har rollen ”[[job.HELPER_REQUIREMENTS.name]]”.',
            'I [[quickJump.label]] åbner ”[[quickJump.teams]] 10” besætningen for løb 10.',
        ],
        keywords:
            'kontrol tjek deltagerbetingelser betingelser krav licens lægeattest attest dokumentation bevis besætning mandskab',
    },
    finalize: {
        title: 'Færdiggør tilmeldingerne og tildel tilmeldingsnumre',
        summary: 'Trinnet efter tilmeldingsfristen: Hvert hold får sit faste nummer.',
        steps: [
            'Åbn [[apps.ids.raceOffice.name]] › [[apps.areas.registrations]].',
            'Tjek den regel, appen viser: Enten er startnummeret lig med tilmeldingsnummeret, eller også følger startnummeret seedningen i hvert løb.',
            'Vælg ”[[prepCheck.check]]”: Første trin viser, hvilke konkurrencer der er berørt, andet trin afslutter med ”[[event.action.finalizeRegistrations.confirm.ok]]”.',
            'Kommer der eftertilmeldinger bagefter, viser appen en besked. Vælg ”[[event.action.finalizeRegistrations.refinalize]]”, og lad ”[[event.action.finalizeRegistrations.keepTeamNumbers.keep]]” være markeret.',
        ],
        notes: [
            'Først efter færdiggørelsen kan der oprettes runder.',
            'Nytilmeldte hold starter ikke, før du har færdiggjort igen.',
            'Hold, der allerede står i løb, beholder altid deres nummer.',
            'Med lejet materiel: Lad først udbyderen afgøre alle forespørgsler. Ellers stemmer bådnummer og tilmeldingsnummer kun tilfældigt overens.',
        ],
        keywords:
            'færdiggørelse færdiggøre fastlåse låse afslutte numre tildele bådnummer tilmeldingsnummer holdnummer spærre',
    },
    invoices: {
        title: 'Opret fakturaer og registrér betalinger',
        summary:
            'Afregn tilmeldingsgebyrerne – hver for sig for tilmeldinger og eftertilmeldinger.',
        steps: [
            'Tjek under [[apps.frame.settings]] › [[settings.sections.cash]]: [[settings.raceOffice.bankAccount.label]], [[settings.raceOffice.contact.label]], [[settings.raceOffice.invoicePrefix.label]] og betalingsfrister.',
            'Åbn [[apps.ids.raceOffice.name]] › [[apps.areas.cash]] efter tilmeldingsfristen.',
            'Vælg ”[[event.action.produceInvoices]]” og derefter, for hvad: ”[[invoice.produce.type.REGULAR]]” eller ”[[invoice.produce.type.LATE]]”.',
            'Fakturaerne bliver oprettet og sendt pr. e-mail til klubbernes konti. Det kan tage nogle minutter.',
            'Kommer der en betaling, vælger du ”[[invoice.action.setPaid]]” ved fakturaen.',
        ],
        notes: [
            'Bankforbindelse og kontakt arver arrangementet fra arrangøren, så længe det ikke har sine egne.',
            'Fakturanumrene tæller arrangøren fortløbende på tværs af alle sine arrangementer.',
            'Opret ikke fakturaer to gange, hvis forbindelsen ryger: Genindlæs først listen.',
        ],
        keywords:
            'faktura regning gebyr tilmeldingsgebyr startgebyr betaling indbetaling kasse bank iban kontonummer rykker',
    },
    'race-day': {
        title: 'Før et løb gennem regattadagen',
        summary: 'Kald frem, registrér start, afslut – regattadagens rytme.',
        steps: [
            'Åbn [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]]. Båndet ”[[event.raceDay.band.title]]” øverst viser, hvad der forberedes, hvad der er i gang, og hvad der kommer som det næste.',
            'Før første runde i en konkurrence: Åbn konkurrencen, fanen ”[[event.competition.page.tabs.execution]]”, og opret runden. Først da findes der løb med hold.',
            'Kald løbet frem med ”[[event.match.call.call]]”. Det har nu tilstanden ”Forbereder”, og alle skærme viser det.',
            'Når bådene sejler af sted, vælger du ”[[event.competition.execution.match.control.markStarted]]”. Med egen tidtagning sætter startsekvensen selv starten.',
            'Når alle er i mål, og tiderne stemmer, vælger du ”[[event.competition.execution.match.control.finish]]”.',
            'Er automatikken slået til, kalder afslutningen det næste løb frem. Ellers kalder du det frem manuelt.',
        ],
        notes: [
            'Dagens første løb bliver altid kaldt frem manuelt.',
            'Kaldt det forkerte løb frem? ”[[event.match.call.uncall]]” trækker kaldet tilbage.',
            'Afsluttet for tidligt? ”[[event.competition.execution.match.control.reopen]]” fortryder afslutningen.',
            'Automatikken hedder ”[[settings.raceOffice.chainProgression.label]]” i indstillingerne.',
        ],
        keywords:
            'løbsdag stævnedag konkurrencedag afvikling kald kalde frem opråb starte afslutte forløb bro ponton aktivere til start',
    },
    'referee-dashboard': {
        title: 'Dommer-dashboardet ved broen',
        summary:
            'Det igangværende og det næste løb på en tablet – med de håndgreb, der hører til ved broen.',
        steps: [
            'Åbn [[apps.ids.referee.name]] › [[apps.areas.dashboard]].',
            'Tjek opstillingen for det næste løb: Stemmer både, startnumre og besætning med det, der ligger ved broen?',
            'Vælg ”[[event.liveDashboard.control.markStarted]]”, så snart løbet er startet.',
            'Vælg ”[[event.liveDashboard.control.finish]]”, når alle er i mål.',
            'Er der uenighed om noget, sætter du løbet under afklaring med ”[[event.liveDashboard.clarification.set]]” i stedet for at standse afviklingen.',
        ],
        notes: [
            'Øverst står, om dashboardet er forbundet. Ved ”[[event.liveDashboard.connection.offline]]” viser det den sidst kendte tilstand.',
            'Mangler der resultater ved afslutningen, advarer dashboardet – og kalder alligevel de næste løb frem.',
            'Hvor strengt dokumentationen kontrolleres, står under [[apps.frame.settings]] › [[settings.sections.checks]].',
        ],
        keywords: 'dommer banedommer starter måldommer bro ponton tablet jury official',
    },
    'timing-post': {
        title: 'Bemand en tidtagningspost',
        summary: 'Tag tider ved starten, ved mellemtiden eller i mål – med telefonen.',
        steps: [
            'Åbn det link, du har fået af tidtagningsledelsen, eller siden ”[[workplace.names.stations]]” og dér ”[[timing.station.openCapture]]”.',
            'Tjek øverst, at den rigtige post og det rigtige løb vises.',
            'Er posten deaktiveret, holder du kontakten nede i et sekund for at aktivere den.',
            'Tryk på båden, når den krydser din linje. Kan du ikke genkende den sikkert, tager du tiden uden tilknytning og knytter den til bagefter.',
            'Hold øje med beskeden ”endnu ikke overført”: Så længe den står der, har enheden ingen forbindelse. Tiderne går ikke tabt.',
        ],
        notes: [
            'Hver tid bliver først gemt på enheden og derefter sendt. Uden net sender enheden bagefter, så snart den igen er forbundet. Luk ikke siden indtil da.',
            'Hellere en tid uden tilknytning end slet ingen: Ledelsen kan knytte den til senere, men en mistet tid får ingen tilbage.',
            'Hold enheden opladet og skærmen tændt.',
        ],
        keywords:
            'tage tid tidtagning stoppe registrering post start mål mellemtid telefon mobil aktiveret deaktiveret offline mærke stempel',
    },
    'timing-control': {
        title: 'Betjen tidtagningens kontrolpult',
        summary: 'Alle poster i syne, kontrollér tider, fastlæg de officielle tider.',
        steps: [
            'Åbn appen ”[[apps.ids.timing.name]]”. Arbejdspladsen åbner i sit eget vindue.',
            'Fanen ”[[timing.leitstand.tab.overview]]” viser posterne, og om deres enheder er forbundet.',
            'Under ”[[timing.leitstand.tab.times]]” løber de tagne tider ind. Knyt tider uden båd til den rigtige båd.',
            'Under ”[[timing.leitstand.tab.results]]” kontrollerer du tiderne for hvert løb og indtaster tidsstraffe.',
            'Under ”[[timing.leitstand.tab.devices]]” åbner og deler du poster.',
        ],
        notes: [
            'Tandhjulet øverst på arbejdspladsen åbner opsætningen.',
            'Et nyt klik på appen henter det åbne vindue frem i stedet for at åbne et nyt.',
            'Med RaceClocker er der ingen egne poster. Appen henter resultaterne derfra.',
        ],
        keywords:
            'kontrolpult tidtagning tidtagningsleder ledelse oversigt tider tilknytte officiel tid kontrolrum',
    },
    'enter-results': {
        title: 'Indtast og ret resultater',
        summary: 'Når tiderne kommer i hånden – eller en tid ikke stemmer.',
        steps: [
            'Åbn konkurrencen og dér fanen ”[[event.competition.page.tabs.execution]]”.',
            'Vælg ”[[event.competition.execution.results.enter]]” ved løbet.',
            'Indtast placering og tid for hvert hold. Den, der ikke er startet eller ikke er kommet i mål, får den passende markering i stedet for en tid.',
            'En straf indtaster du med sekunder og årsag.',
            'Gem, og tjek rækkefølgen.',
        ],
        notes: [
            'Tidsstraffe bliver kun vist, ikke lagt til. Den indtastede tid gælder, som den står – inklusive straf.',
            'Under ”[[event.competition.execution.moreActions.label]]” henter du resultater fra RaceClocker eller fra en fil.',
            'Hver rettelse trækker frigivelsen af resultatet tilbage. Frigiv igen bagefter.',
            'Med egen tidtagning kommer tiderne fra [[workplace.names.leitstand]]. I hånden indtaster du kun det, der mangler der.',
        ],
        keywords:
            'tider placering plads rettelse rette ændre forkert straf straftid tidsstraf dns dnf dsq diskvalifikation import',
    },
    clarification: {
        title: 'Afklaring og straffe',
        summary: 'Et omstridt løb holder ikke regattadagen op.',
        steps: [
            'Sæt løbet under afklaring: i dashboardet med ”[[event.liveDashboard.clarification.set]]”, i konkurrencen under ”[[event.competition.execution.moreActions.label]]” med ”[[event.competition.execution.moreActions.setClarification]]”.',
            'Skriv kort, hvad det drejer sig om.',
            'Det næste løb går videre. Det omstridte står i båndet ”[[event.raceDay.band.title]]” under afklaring, og dets resultat gælder som foreløbigt.',
            'Træf afgørelsen. Indtast en straf i resultatet, eller ret tid og placering.',
            'Vælg ”[[event.liveDashboard.clarification.resolve]]”.',
        ],
        notes: [
            'Et løb under afklaring kan ikke kaldes frem og ikke startes igen.',
            'Hænger en efterfølgende runde på resultatet, besætter du den først efter afklaringen.',
        ],
        keywords:
            'protest indsigelse klage omstridt uenighed tvist foreløbig afgørelse jury straf tidsstraf',
    },
    release: {
        title: 'Frigiv resultater',
        summary: 'Hvis det ønskes, bliver et resultat først offentligt, når nogen frigiver det.',
        steps: [
            'Åbn [[apps.frame.settings]] › [[settings.sections.results]], og slå ”[[settings.raceOffice.resultsRelease.label]]” til, hvis resultater skal kontrolleres før offentliggørelsen.',
            'Efter et løb: Åbn konkurrencen, fanen ”[[event.competition.page.tabs.execution]]”, og tjek tider og placeringer.',
            'Vælg ”[[event.competition.execution.release.release]]”. Nu står resultatet på den offentlige side, på boards og i streamen.',
            'Frigivet ved en fejl? ”[[event.competition.execution.release.revoke]]” tager straks resultatet væk fra offentligheden igen.',
        ],
        notes: [
            'Indtil frigivelsen står der offentligt ”[[results.resultPending]]”.',
            'Hver rettelse trækker frigivelsen tilbage. Tjek, og frigiv igen.',
            'Er indstillingen slået fra, er hvert resultat offentligt, så snart løbet er afsluttet.',
            'Det, der allerede var afsluttet, da indstillingen blev slået til, gælder som frigivet.',
        ],
        keywords:
            'offentliggøre offentlig frigivelse frigive godkende resultat følger spærre trække tilbage publicere',
    },
    'next-rounds': {
        title: 'Opret efterfølgende runder',
        summary: 'Resultaterne fra de indledende heats bliver til næste runde.',
        steps: [
            'Åbn konkurrencen og dér fanen ”[[event.competition.page.tabs.execution]]”.',
            'Er alle løb i runden afsluttet og har placeringer, vælger du ”[[event.competition.execution.nextRound.create]]”.',
            'Tjek startlisten for den nye runde: Hvem er gået videre, og hvem står på hvilken plads?',
            'Kan det ikke lade sig gøre, nævner appen årsagen: som regel manglende placeringer, et løb under afklaring eller tilmeldinger, der ikke er færdiggjort.',
        ],
        notes: [
            'Med ”[[settings.raceOffice.followingRounds.label]]” under [[apps.frame.settings]] › [[settings.sections.raceDay]] opretter appen selv næste runde, så snart resultaterne er fuldstændige.',
            'En afmeldt båd efterlader en tom plads. Dens modstander bliver oversidder.',
            'Efter en rettelse i den foregående runde: Slet den efterfølgende runde, så længe den ikke har resultater, og opret den igen.',
        ],
        keywords:
            'næste runde finale semifinale gå videre kvalificeret besætte automatisk efterfølgende runde',
    },
    delay: {
        title: 'Forsinkelse på regattadagen: justér tidsplanen, og informér alle',
        summary: 'Når planen ikke længere holder.',
        steps: [
            'Åbn [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]], og vælg ”[[event.schedule.shift.title]]”.',
            'Vælg det programpunkt, der skal flyttes fra, og metoden: alle efterfølgende nogle minutter, kun et udsnit, sæt et nyt starttidspunkt, eller indhent forsinkelsen frem til et senere punkt.',
            'Se på ”[[event.schedule.shift.preview]]”: gamle og nye tider står ved siden af hinanden.',
            'Vælg ”[[event.schedule.shift.apply]]”.',
            'Vælg ”[[event.notice.action]]”, og skriv en kort meddelelse. Den står på den offentlige side og på boards.',
        ],
        notes: [
            'Løb, der allerede er startet, beholder deres faktiske starttidspunkt.',
            'Ændrer du formularen efter forhåndsvisningen, kræver appen en ny forhåndsvisning.',
            'Atleterne ser det ændrede starttidspunkt i ”[[myEvent.tab]]”.',
            'Fjern meddelelsen igen med ”[[event.notice.remove]]”, når den ikke længere gælder.',
        ],
        keywords:
            'forsinkelse forsinket udsættelse udsætte flytte rykke pause afbrydelse vejr vind besked meddelelse information',
    },
    speaker: {
        title: 'Speaker-boardet',
        summary: 'Aktuelt løb, næste løb, startliste og resultater på én skærm.',
        steps: [
            'Åbn appen ”[[apps.ids.speaker.name]]”. Boardet åbner i sit eget vindue.',
            'Tjek forbindelsen øverst: ”[[speaker.connection.live]]” betyder, at tilstanden kommer uden forsinkelse.',
            'Vælg i programmet til venstre det løb, du taler om – eller lad ”[[speaker.dashboard.followingLive]]” være slået til, så viser midten selv det aktuelle løb. Du ser hold, klubber, besætning og – under løbet – mellemstillingerne.',
            'Tilpas størrelse og farver til din skærm via tandhjulet. Valget gælder kun på denne enhed.',
        ],
        notes: [
            'Du ser resultater, så snart de er indtastet – også før frigivelsen. Sådanne resultater er markeret. Annoncér dem som foreløbige.',
            'Øverst står det næste løb med klokkeslæt og tiden indtil da. Når dagen er slut, står der, at alle løb er afsluttet.',
            'Speaker-boardet ændrer ingenting. Du kan ikke ødelægge noget.',
        ],
        keywords: 'speaker kommentator konferencier vært annoncering mikrofon højttaler oplæser',
    },
    'helper-app': {
        title: 'Hjælper-appen: scan og kryds af',
        summary: 'Check-in, dokumentation og udlevering med telefonen.',
        steps: [
            'Åbn hjælper-appen: i arrangementet via [[apps.ids.helpers.name]] › [[apps.areas.helperApp]] eller direkte på den adresse, du har fået. Log ind.',
            'Appen vælger selv det igangværende arrangement. Med kun én opgave står du straks på ”[[app.scan.title]]”, ellers vælger du ”[[app.world.SCAN]]” på startsiden.',
            'Giv adgang til kameraet, og hold armbåndets QR-kode i billedet. Scanningen udløses af sig selv.',
            'Over kameraet står din opgave, for eksempel ”[[app.mode.APP_COMPETITION_CHECK]]”. Har du flere opgaver, spørger appen ved det første scan; tryk senere på denne linje for at skifte.',
            'Appen viser navnet og tilstanden i ord, for eksempel ”[[app.checkin.stateIn]]”. Bekræft med den store knap, eller gå videre med ”[[app.result.next]]”.',
            'Kan en kode ikke læses, vælger du ”[[app.scan.manual.open]]” og skriver det lange id fra armbåndet af.',
        ],
        notes: [
            'Du ser kun det, der hører til din rolle.',
            'Spørgsmålstegnet øverst til højre åbner hjælpen direkte i appen.',
            'Uden net viser appen ”[[app.offline.title]]”. Scanninger virker først igen med forbindelse.',
            'Under ”[[app.assignments.title]]” står dine vagter og opgaver.',
            'Appen kan lægges på telefonens startskærm og åbner derefter som enhver anden app.',
        ],
        keywords:
            'qr scanne scanning checkin check-in tjek ind tjekke ind tjek ud armbånd bånd telefon mobil pwa hjælper udlevering forplejning mad',
    },
    'material-provider': {
        title: 'Som udbyder: forespørgsler, tildeling, skader',
        summary: 'Fra tilbuddet til båden ved broen.',
        steps: [
            'Vedligehold dine materieltyper og stykker med deres numre under ”[[apps.areas.fleet]]”.',
            'Acceptér arrangementets invitation, og giv tilsagn om det meldte behov under [[apps.frame.settings]] › [[settings.sections.offers]]. Dine egne tilbud opretter du samme sted.',
            'Åbn [[apps.ids.material.name]] › [[apps.areas.requests]], og afgør hver forespørgsel: bekræft, sæt på venteliste eller afvis.',
            'Slå ”[[material.settings.requestsClosed]]” til, når der ikke skal komme flere til.',
            'Tildel under ”[[apps.areas.assignment]]” hvert bekræftet hold et stykke. ”[[material.assignment.assignByTeamNumber]]” foreslår stykker, hvis nummer passer til tilmeldingsnummeret.',
            'Registrér skader på det berørte stykke under ”[[apps.areas.damages]]”.',
            'Efter arrangementet henter du med ”[[material.dashboard.billingExport]]” de bekræftede forespørgsler pr. klub som CSV-fil.',
        ],
        notes: [
            'Eksporten beregner kun summer, hvor tilbuddet har et beløb pr. stykke og dag: antal gange beløb gange arrangementsdage. Fakturaerne skriver du selv.',
            'Arrangøren kan også afgøre og tildele ved sit arrangement, for eksempel når du ikke kan træffes. Så står det på linjen.',
            'Ingen rykker af sig selv op fra ventelisten. Det bestemmer du.',
            'Falder et stykke ud, indtaster du en ”[[material.assignment.exception]]” for det berørte løb. Den går forud for grundtildelingen.',
            'Bland ikke to tal sammen: Tilmeldingsnummeret gælder for hele konkurrencen, startnummeret for ét løb.',
        ],
        keywords:
            'udlejning udlån flåde både stykke enhed tildele venteliste skade defekt reparation forespørgsel bekræfte afregning eksport csv',
    },
    'results-certificates': {
        title: 'Resultater, diplomer og lister',
        summary: 'Hvad der kommer ud af appen efter det sidste løb.',
        steps: [
            'Åbn [[apps.ids.raceOffice.name]] › [[apps.areas.results]], og tjek, om alle løb er afsluttet og – hvis nødvendigt – frigivet.',
            'Åbn en konkurrence, fanen ”[[event.competition.page.tabs.places]]”: Der står ranglisten, også pr. rangeringskategori.',
            'Vælg ”[[awardCertificate.download.button]]”. Fastlæg, til og med hvilken placering, og om det er pr. person eller pr. båd.',
            'Kun ved en challenge: Når den er slut, sender du deltagelsesbeviser pr. e-mail under [[apps.areas.results]] med ”[[event.action.sendCertificates]]”. Ved en regatta findes knappen ikke.',
            'Tjek til sidst den offentlige resultatside, sådan som tilskuerne ser den.',
        ],
        notes: [
            'Skabeloner til diplomer og lister står under [[apps.frame.settings]] › [[settings.sections.results]] › ”[[settings.raceOffice.templates.label]]”. De tilhører arrangøren.',
            'Udskriv ét diplom som prøve, før du udskriver alle. På fortrykt papir udelader du designet.',
            'Tjek stavningen af navnene før udskrivningen: Den kommer fra klubbernes personer.',
        ],
        keywords:
            'diplom sejrsdiplom deltagelsesbevis deltagerdiplom rangliste placering præmieoverrækkelse medaljer pdf eksport resultatliste udskrive printe',
    },
    follow: {
        title: 'Følg resultater og live-stilling',
        summary: 'Uden konto: hvad der er i gang, hvad der kommer, og hvem der har vundet.',
        steps: [
            'Åbn ”[[landing.liveEventsLink]]” på startsiden, og vælg arrangementet.',
            '”[[results.tabs.live]]” viser, hvilket løb der er i gang lige nu, og hvilke der kommer som de næste.',
            '”[[results.tabs.schedule]]” viser dagens program med starttidspunkterne.',
            '”[[results.tabs.results]]” viser resultaterne pr. konkurrence.',
        ],
        notes: [
            'Står der ”[[results.resultPending]]” ved et løb, bliver resultatet stadig kontrolleret.',
            'Siden opdaterer sig selv. Du behøver ikke genindlæse.',
            'Starttidspunkter kan flytte sig på regattadagen. Arrangementets meddelelser står øverst på siden.',
        ],
        keywords:
            'tilskuer tilskuere live resultater tidsplan offentlig følge med publikum forældre',
    },
    'my-event': {
        title: 'Mit event: din egen tidsplan',
        summary: 'For atleter: dine egne løb, starttidspunkter og resultater.',
        steps: [
            'Scan koden på dit deltagerarmbånd med kameraet på din telefon.',
            '”[[myEvent.tab]]” åbner med dit næste løb, alle dine øvrige løb og dine resultater.',
            'Under ”[[myEvent.requirements]]” ser du, om der stadig mangler dokumentation. Få det afklaret i regattakontoret før dit første løb.',
            'Lad siden stå åben, eller gem den som bogmærke. Ændrer et starttidspunkt sig, viser siden det.',
        ],
        notes: [
            'Du behøver ingen konto til det.',
            'Med en konto går det også uden armbånd: Har din klub forbundet din post med din konto, åbner du ”[[myEvent.tab]]” fra din konto under ”[[personLink.own.title]]”.',
            'Den, der har koden, ser din tidsplan. Giv ikke armbåndet videre.',
        ],
        keywords:
            'atlet roer udøver deltager min tidsplan starttid starttidspunkt qr armbånd hvornår starter jeg personlig',
    },
    account: {
        title: 'Konto, adgangskode, sprog, lys og mørk',
        summary: 'Alt det, der kun angår dig.',
        steps: [
            'Klik på personsymbolet øverst til højre.',
            '”[[user.settings.profile]]” åbner din konto: navn, e-mailadresse, adgangskode og dine forbundne personer.',
            'Derunder vælger du visningen: ”[[displayMode.light]]”, ”[[displayMode.dark]]” eller ”[[displayMode.system]]”. Valget gælder i denne browser.',
            'Sproget skifter du via sprogsymbolet i topbjælken: tysk, engelsk eller dansk.',
            'Glemt adgangskoden? Vælg ”[[user.login.forgotPassword]]” på loginsiden, og skriv din e-mailadresse. Du får et link.',
        ],
        notes: [
            'Efter seks timer uden aktivitet udløber dit login. Log ind igen; dine gemte data er ikke gået tabt.',
            'Arbejdspladser ved broen og på posterne vises altid i lys visning, så de kan læses i solen.',
            'Med ”[[user.settings.logout]]” logger du ud. Gør det på enheder, som andre også bruger.',
        ],
        keywords:
            'adgangskode kodeord password glemt nulstille login log ind logge ind log ud profil sprog tysk engelsk dansk mørk tilstand darkmode lys mørk tema e-mail email',
    },
    'person-link': {
        title: 'Forbind person og konto',
        summary: 'Så atleterne kan se deres tidsplan i deres egen konto.',
        steps: [
            'Som klub: Åbn ”[[navigation.titles.myClub]]” og menuen ”[[personLink.club.menu]]” ved personen.',
            'Vælg ”[[personLink.club.invite]]”. Personen får en e-mail til den adresse, der er angivet ved personen. Mangler adressen, fører ”[[personLink.club.addEmail]]” direkte til at indtaste den.',
            'Som inviteret person: Åbn linket, log ind eller opret en konto, og bekræft.',
            'Under ”[[user.settings.profile]]” › ”[[personLink.own.title]]” står din post nu med vejen til ”[[myEvent.tab]]”.',
        ],
        notes: [
            'Forbindelsen er frivillig og opstår kun, når den konto, der er logget ind, bekræfter den.',
            'Den giver ingen yderligere rettigheder. Den åbner kun ”[[myEvent.tab]]” uden kode.',
            'Begge parter kan til enhver tid ophæve forbindelsen. Posten i klubben består.',
            'Klubben ser kun tilstanden: inviteret, forbundet eller ophævet.',
        ],
        keywords:
            'forbinde forbindelse tilknytte tilknytning kobling atletkonto invitation egen adgang',
    },
    'organizer-setup': {
        title: 'Sæt arrangøren op',
        summary: 'Angiv én gang det, der gælder i alle arrangementer.',
        steps: [
            'Åbn området ”[[organizer.area.title]]” uden for et arrangement.',
            '”[[organizer.area.master]]”: navn, kortadresse til indgangssiden, afsendernavn og svaradresse for e-mails.',
            '”[[organizer.area.appearance]]”: logo, farver og skrift. De gælder i arrangørens arrangementer og på arrangørens indgangsside.',
            '”[[organizer.area.templatesOffice]]”: kataloger som kategorier, gebyrer og deltagertyper, skabeloner til konkurrencer, dokumenter og diplomer samt bankforbindelse og kontakt som standard.',
            '”[[organizer.area.mails]]”: teksterne i de e-mails, der går til klubber og konti.',
            '”[[organizer.area.members]]”: hvem der arbejder med hos arrangøren, og egne roller.',
        ],
        notes: [
            'Tomme felter betyder: som platformen. Du behøver ikke udfylde noget, du ikke vil ændre.',
            'En ændret kortadresse bryder gamle links til indgangssiden.',
            'Arbejder du for flere arrangører, vælger du øverst i sidebjælken, hvem du arbejder for lige nu.',
            'Det, et arrangement har brug for, henter det fra disse kataloger. Ændrer du et katalog, virker det på nye valg, ikke med tilbagevirkende kraft på gamle konkurrencer.',
        ],
        keywords:
            'arrangør vært værtsklub stævnearrangør forening stamdata logo farver branding afsender skabeloner kataloger gebyrer kategorier mailskabelon',
    },
    platform: {
        title: 'Drift af platformen',
        summary: 'For operatører: opret arrangører, vedligehold konti og klubber.',
        steps: [
            'Åbn området ”[[platform.area]]” uden for et arrangement.',
            '”[[platform.organizers.title]]”: Med ”[[platform.organizers.create]]” opretter du en arrangør – tom eller med kopierede skabeloner – og indsætter arrangørens første ledelse.',
            '”[[navigation.titles.users]]”: alle platformens konti, invitationer og afventende registreringer.',
            '”[[navigation.titles.clubs]]”: opret og godkend klubber, og vedligehold deres korte navne.',
            '”[[navigation.titles.materialAdmin]]”: opret udbydere af lejet materiel, og tilknyt konti.',
            '”[[navigation.titles.administration]]”: udseendet og indstillingerne for hele platformen.',
        ],
        notes: [
            'Operatører arbejder i ethvert arrangement hos enhver arrangør.',
            'Med ”[[platform.assignments.demote.action]]” binder du en tildeling på hele platformen til én arrangør. Den sidste operatør kan ikke nedgraderes.',
            'Ingen arrangør ser en anden arrangørs data. Konti, klubber, personer og udbydere deler alle.',
        ],
        keywords:
            'admin administrator operatør driftsansvarlig superadmin system installation arrangører vært oprette konti brugere',
    },
}
