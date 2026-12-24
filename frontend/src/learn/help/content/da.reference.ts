import type {HelpContent} from './types.ts'

// Driftsforstyrrelser, tjeklister, forståelse, ordliste, ofte stillede spørgsmål – dansk.

export const incidents: HelpContent['incidents'] = {
    network: {
        title: 'Nettet er væk',
        cause: 'Wi-fi eller mobilnet er faldet ud eller er overbelastet. Appen melder ”[[common.error.network]]” eller viser ”[[event.liveDashboard.connection.offline]]”.',
        now: [
            'Bevar roen: Det, der var gemt, er stadig gemt.',
            'Tidtagningsposterne tager fortsat tider. De ligger på enheden og bliver sendt bagefter. Luk ikke siden.',
            'Alt andet kræver net. Skift på den vigtigste enhed til hotspottet på en telefon.',
            'Før kald, starter og tider på papir så længe.',
            'Tilbage på nettet: Genindlæs siden, tjek tilstanden, indtast det fra papiret. Udløs ikke noget to gange.',
        ],
        card: 'Posterne tager fortsat tider. Ellers: hotspot, skriv med på papir, genindlæs efter genforbindelsen, og indtast bagefter.',
        keywords:
            'internet wifi wi-fi offline forbindelse udfald ingen dækning mobilnet signal fejl',
    },
    'device-silent': {
        title: 'En enhed på en post sender ikke',
        cause: 'Enheden har intet net, posten er deaktiveret, siden er forældet, eller appen [[apps.ids.timing.name]] er slået fra på arrangementet.',
        now: [
            'På enheden: Står der ”endnu ikke overført”? Så mangler kun nettet. Tag fortsat tider, og lad siden stå åben.',
            'Står der ”[[timing.board.armed.blockedTitle]]”? Hold kontakten nede i et sekund.',
            'Genindlæs siden. Posten forbliver forbundet.',
            'Hjælper det ikke: Del posten igen i [[workplace.names.leitstand]] under ”[[timing.leitstand.tab.devices]]”, og åbn det nye link på enheden.',
            'Tag indtil da tiden på denne post i hånden, og indtast den senere.',
        ],
        card: 'Net? Aktiveret? Genindlæs. Ellers del posten igen fra kontrolpulten. Tag tid i hånden så længe.',
        keywords:
            'telefon mobil tablet post registrering ingen tider kommer ikke frem overført sender ikke',
    },
    'wrong-call': {
        title: 'Det forkerte løb er kaldt frem',
        cause: 'Et klik på det forkerte løb, eller automatikken har kaldt et løb frem, som endnu ikke står for tur.',
        now: [
            'Vælg ”[[event.match.call.uncall]]” ved det forkerte løb.',
            'Kald det rigtige løb frem med ”[[event.match.call.call]]”.',
            'Tjek, om skærmene viser det rigtige løb.',
        ],
        card: 'Vælg ”Træk kaldet tilbage” ved det forkerte løb, og kald derefter det rigtige frem.',
        keywords: 'forkert kaldt frem fejlklik klikket forkert kald tilbage forbereder',
    },
    'start-missed': {
        title: 'Starten blev ikke registreret',
        cause: 'Bådene er undervejs, men ingen har valgt ”[[event.competition.execution.match.control.markStarted]]”, eller startsekvensen kørte ikke.',
        now: [
            'Vælg straks ”[[event.competition.execution.match.control.markStarted]]”. Løbet står derefter som ”I gang”.',
            'Notér det faktiske starttidspunkt, helst på tiendedele af et sekund.',
            'Med egen tidtagning: I [[workplace.names.leitstand]] under ”[[timing.leitstand.tab.results]]” står der ”[[timing.leitstand.results.manualStart.action]]” ved løbet. Indtast klokkeslættet; allerede registrerede måltider beregnes straks.',
            'Uden egen tidtagning: Indtast tiderne i hånden efter målgangen, i konkurrencen under ”[[event.competition.page.tabs.execution]]”.',
        ],
        card: 'Vælg straks ”Registrér start”, og notér det rigtige starttidspunkt. I Tidtagning under Resultater: ”Efterregistrer start”.',
        keywords: 'start glemt ikke startet uret går ikke reel start faktisk start',
    },
    'wrong-time': {
        title: 'En tid er forkert',
        cause: 'Trykket for tidligt eller for sent, knyttet til den forkerte båd, eller to cifre er byttet om.',
        now: [
            'Med egen tidtagning: Knyt tiden til den rigtige båd i [[workplace.names.leitstand]] under ”[[timing.leitstand.tab.times]]”.',
            'Ellers: Åbn konkurrencen, fanen ”[[event.competition.page.tabs.execution]]”, vælg ”[[event.competition.execution.results.enter]]” ved løbet, og ret tiden.',
            'Var resultatet allerede frigivet: Rettelsen trækker frigivelsen tilbage. Tjek, og frigiv igen.',
            'Hænger en efterfølgende runde på resultatet: Tjek besætningen af pladserne.',
        ],
        card: 'Knyt tiden til på ny fra kontrolpulten, eller ret den i konkurrencen under Afvikling. Frigiv derefter igen.',
        keywords: 'forkert tid tastefejl rette ombyttede cifre tilknytning forkert båd',
    },
    'finished-by-mistake': {
        title: 'Et løb blev afsluttet ved en fejl',
        cause: 'Trykket for tidligt på ”[[event.competition.execution.match.control.finish]]”. Er automatikken slået til, er det næste løb derved allerede kaldt frem.',
        now: [
            'Ved broen: Efter afslutningen viser [[event.liveDashboard.title]] øverst en besked med ”[[event.liveDashboard.control.reopen.action]]”. Det virker, så længe der ikke er opstået en næste runde af løbet.',
            'På regattakontoret: Vælg ”[[event.competition.execution.match.control.reopen]]” ved løbet. Findes den næste runde allerede, slettes den først.',
            'Blev det næste løb derved kaldt frem, og står det endnu ikke for tur: vælg ”[[event.match.call.uncall]]” der.',
            'Før løbet til ende på normal vis.',
        ],
        card: '”Åbn igen” ved broen, ”Fortryd afslutning” på kontoret. Træk kaldet tilbage for det næste løb, der blev kaldt frem for tidligt.',
        keywords: 'afsluttet ved en fejl for tidligt fortryd genåbne åbne igen',
    },
    'wrong-published': {
        title: 'Et forkert resultat er offentligt',
        cause: 'Frigivet, før det var kontrolleret, eller frigivelsen er slet ikke slået til for arrangementet.',
        now: [
            'Med frigivelse: Vælg ”[[event.competition.execution.release.revoke]]” ved løbet. Resultatet er straks ikke længere offentligt.',
            'Uden frigivelse: Sæt løbet under afklaring. Det gælder derefter som foreløbigt.',
            'Ret resultatet, tjek det, og frigiv det, eller ophæv afklaringen.',
            'Er det allerede annonceret, eller er præmierne overrakt: Informér speakeren og præmieoverrækkelsen.',
        ],
        card: '”Træk frigivelse tilbage”, eller sæt løbet under afklaring. Ret. Informér speakeren.',
        keywords: 'forkert offentliggjort resultat offentligt trække tilbage frigivelse fejl',
    },
    'boat-missing': {
        title: 'En båd mangler på startlisten',
        cause: 'Holdet blev tilmeldt efter færdiggørelsen, det er afmeldt, eller runden blev oprettet, før det var tilmeldt.',
        now: [
            'Åbn konkurrencen, fanen ”[[event.competition.page.tabs.registrations]]”: Er holdet tilmeldt? Har det et tilmeldingsnummer? Er det afmeldt?',
            'Mangler nummeret: Vælg ”[[event.action.finalizeRegistrations.refinalize]]” under [[apps.areas.registrations]], og behold de tildelte numre.',
            'Findes runden allerede, og har den endnu ingen resultater: Slet runden, og opret den igen.',
            'Har runden allerede resultater: Konkurrenceledelsen afgør, om båden ror med i et senere løb.',
        ],
        card: 'Tilmeldt? Nummer tildelt? Afmeldt? Færdiggør igen (behold numrene), og opret en runde uden resultater på ny.',
        keywords: 'hold mangler startliste står ikke på glemt eftertilmelding ikke seedet',
    },
    'session-expired': {
        title: 'Dit login er udløbet',
        cause: 'Efter seks timer uden aktivitet udløber dit login. Appen fører til loginsiden, eller en arbejdsplads viser ”[[timing.board.banner.unauthorized]]”.',
        now: [
            'Log ind igen. Appen fører dig tilbage til det sted, hvor du var.',
            'Noget, du lige var begyndt at skrive, indtaster du en gang til.',
            'Enheder på poster, boards og scener arbejder med deres eget link og er ikke berørt.',
        ],
        card: 'Log ind igen. Enheder med eget link (poster, boards) er ikke berørt.',
        keywords: 'logget ud logget af session login udløbet smidt ud',
    },
    'stale-display': {
        title: 'En skærm viser en gammel tilstand',
        cause: 'Skærmen har mistet forbindelsen, enheden er gået i dvale, eller resultatet er endnu ikke frigivet.',
        now: [
            'Tjek, om det virkelig er gammelt: Boards viser kun frigivne resultater.',
            'Genindlæs siden på skærmen.',
            'Tjek skærmens net. Slå strømsparetilstand og pauseskærm fra.',
            'Forbliver boardet tomt: Er dets link trukket tilbage, eller er appen [[apps.ids.boards.name]] slået fra?',
        ],
        card: 'Frigivet? Genindlæs siden på skærmen. Tjek net og strømsparetilstand.',
        keywords: 'board skærm forældet opdaterer ikke hænger frosset gammel',
    },
    forbidden: {
        title: '”Ingen adgang” – et menupunkt mangler, eller en handling bliver afvist',
        cause: 'Du mangler rollen til dette sted. Eller din rolle gælder på et andet arrangement. Eller appen er slået fra for dette arrangement. Åbner du en side, du mangler retten til, fører appen dig til din oversigt og siger det i en kort besked.',
        now: [
            'Tjek øverst, hvilket arrangement du er i.',
            'Bed ledelsen om at tjekke din rolle under [[apps.frame.settings]] › [[settings.sections.team]].',
            'Efter en ny tildeling: Genindlæs siden.',
            'På regattadagen: Den, der har rollen, overtager håndgrebet. Rettighederne afklarer I bagefter.',
        ],
        card: 'Det rigtige arrangement? Ledelsen tjekker rollen under Indstillinger › Team. Genindlæs.',
        keywords:
            '403 ingen tilladelse ikke tilladt forbudt mangler menu usynlig rettigheder adgang nægtet',
    },
    'organizer-choice': {
        title: 'Appen kræver ”[[organizer.choice.choose]]”',
        cause: 'Din konto arbejder for flere arrangører. Uden for et arrangement skal appen vide, hvem du arbejder for lige nu.',
        now: [
            'Vælg arrangøren øverst i sidebjælken.',
            'Valget bliver på denne enhed, indtil du ændrer det.',
            'I et arrangement er der ikke noget at vælge: Det tilhører præcis én arrangør.',
        ],
        card: 'Vælg arrangøren øverst i sidebjælken.',
        keywords: 'vælg arrangør vært valg hvilken arrangør flere arrangører',
    },
    'app-missing': {
        title: 'En app er forsvundet',
        cause: 'Appen er ikke slået til for dette arrangement. Siden viser så ”[[apps.inactive.action]]” eller nævner, hvem der kan slå den til.',
        now: [
            'Den, der sætter arrangementet op, slår appen til under [[apps.frame.settings]] › [[settings.sections.apps]].',
            'Appens data er ikke væk. Enhedslinks virker igen, så snart appen er slået til.',
        ],
        card: 'Slå den til igen under Indstillinger › Apps. Data og links bliver.',
        keywords: 'app mangler ikke aktiveret slået fra forsvundet deaktiveret væk',
    },
    'club-cannot-enter': {
        title: 'En klub kan ikke tilmelde',
        cause: 'Arrangementet er ikke offentliggjort, tilmeldingsperioden er ikke begyndt eller er forbi, eller klubben er endnu ikke godkendt.',
        now: [
            'Tjek under [[apps.frame.settings]] › [[settings.sections.publication]]: Er ”[[settings.setup.published.label]]” slået til?',
            'Tjek ”[[settings.raceOffice.registrationPeriod.label]]” under [[apps.frame.settings]] › [[settings.sections.registrations]].',
            'Efter tilmeldingsfristen: Tager konkurrencen imod eftertilmeldinger?',
            'Er klubben ny? Så skal operatøren godkende den.',
        ],
        card: 'Offentliggjort? Tilmeldingsperiode åben? Tager konkurrencen imod eftertilmeldinger? Klub godkendt?',
        keywords: 'klub tilmelding virker ikke lukket kan ikke tilmelde ikke muligt',
    },
    'next-round-blocked': {
        title: 'Den næste runde kan ikke oprettes',
        cause: 'Der mangler placeringer, et løb er under afklaring, eller tilmeldingerne er ikke færdiggjort. Appen nævner årsagen i fanen ”[[event.competition.page.tabs.execution]]”.',
        now: [
            'Læs beskeden i fanen ”[[event.competition.page.tabs.execution]]”.',
            'Indtast manglende resultater, og ophæv afklaringer.',
            'En delt plads stopper kun runden, hvis den afgør, hvem der går videre: Beskeden nævner løb og plads. Afgør det døde løb (målfoto, lodtrækning), og sæt pladserne manuelt i resultatet.',
            'Starter der kun én båd i et løb, mangler plads 1 også dér: Beskeden tilbyder ”[[event.competition.execution.soloMatches.name]]”.',
            'Er tilmeldingerne ikke færdiggjort: færdiggør dem under [[apps.areas.registrations]].',
            'Vælg derefter ”[[event.competition.execution.nextRound.create]]”.',
        ],
        card: 'Læs beskeden under Afvikling: Resultater fuldstændige? Åben afklaring? Tilmeldinger færdiggjort?',
        keywords: 'efterfølgende runde næste runde finale kan ikke oprette blokeret mangler',
    },
    'mail-missing': {
        title: 'En e-mail kommer ikke frem',
        cause: 'E-mailen ligger i spam-mappen, adressen har en tastefejl, eller afsendelsen er stadig i gang.',
        now: [
            'Tjek spam-mappen. Afsenderen er arrangørens navn.',
            'Tjek adressen: ved kontoen eller ved personen.',
            'Send invitationen igen. Fakturaer er nogle minutter om at komme, efter de er oprettet.',
            'Kommer der stadig intet: Operatøren tjekker platformens afsendelse.',
        ],
        card: 'Tjek spam, tjek adressen, send igen.',
        keywords: 'email e-mail mail kommer ikke invitation faktura ikke modtaget spam',
    },
    'provider-away': {
        title: 'Materieludbyderen kan ikke træffes',
        cause: 'Forespørgsler er åbne, en båd er faldet ud, eller et hold står uden stykke, og ingen tager telefonen hos udbyderen.',
        now: [
            'Åbn [[apps.ids.material.name]], og vælg udbyderen. Den, der opsætter arrangementet, må handle for udbyderen dér.',
            'Afgør de åbne forespørgsler under ”[[apps.areas.requests]]” med blik for det planlagte antal.',
            'Tildel et ledigt stykke under ”[[apps.areas.assignment]]”; mangler en båd kun i ét løb, indtaster du en ”[[material.assignment.exception]]” dér.',
            'Notér en skade på papir: Kun udbyderen fører skadessagerne.',
            'Giv udbyderen besked bagefter. På hver linje står, at arrangøren har handlet.',
        ],
        card: 'Åbn materieludlejning, afgør og tildel for udbyderen, skader på papir, giv besked bagefter.',
        keywords:
            'udbyder udlejer lånebåd kan ikke træffes telefon erstatningsbåd tildele repræsentere',
    },
}

export const checklists: HelpContent['checklists'] = {
    'week-before': {
        title: 'En uge før',
        intro: 'For konkurrenceledelsen. Det, der er på plads nu, skal ingen lede efter på regattadagen.',
        items: [
            'Tilmeldingsfristen er forbi, tilmeldingerne er kontrolleret og færdiggjort.',
            'Hver konkurrence har en rundeplanlægning.',
            'Hvert løb har en plads i tidsplanen. Tidsplanen er gennemspillet én gang.',
            'Fakturaerne for tilmeldingerne er oprettet.',
            'Teamet er på plads: Hver person har sin rolle og har logget ind én gang.',
            'Tidtagningen er sat op: system valgt, poster oprettet, forløb hørt.',
            'Boards er bygget og tjekket på de rigtige skærme.',
            'Livestream: Scenen er indsat og øvet i prøvetilstand.',
            'Hjælperne er sat på og kender deres vagt.',
            'Lejet materiel: forespørgsler afgjort, tildeling lukket, stykker tildelt.',
            'Diplomskabelonen er prøveudskrevet på det rigtige papir.',
            'Nødkort og tjeklister er udskrevet.',
        ],
    },
    'day-before': {
        title: 'Dagen før',
        intro: 'På stedet, med de enheder, der er i brug i morgen.',
        items: [
            'Wi-fi og mobilnet er tjekket ved bro, start, mål og regattakontor.',
            'Et hotspot ligger klar som reserve.',
            'Alle enheder er opladet, opladere og powerbanks er på stedet.',
            'Hver enhed på en post er forbundet og har sendt en prøvetid.',
            'Startsekvensen er hørt med lyd over anlægget.',
            'Hver skærm viser sit board. Strømsparetilstand er slået fra.',
            'Eftertilmeldingerne er indarbejdet, og der er færdiggjort igen med bevarede numre.',
            'Første runde i de første konkurrencer er oprettet, startlisterne er tjekket.',
            'Startlister og tidsplan ligger udskrevet i regattakontoret.',
            'Aftalt: Hvem kalder frem, hvem afslutter, hvem frigiver.',
            'Deltagerarmbåndene ligger sorteret klar til udlevering.',
        ],
    },
    morning: {
        title: 'Om morgenen på regattadagen',
        intro: 'En time før den første start.',
        items: [
            'Det rigtige arrangement er åbnet, på hver enhed.',
            'Alle er logget ind. Et login holder i seks timer uden aktivitet.',
            'Kontrolpult: alle poster forbundet.',
            'Dommer-dashboardet viser det første løb.',
            'Speaker-boardet er live forbundet.',
            'Boards kører. Der står ingen meddelelse fra i går.',
            'Livestream: Prøvetilstand er slået fra.',
            'Check-in er bemandet og scanner.',
            'Morgenens ombytninger og afmeldinger er registreret.',
            'Dagens første løb bliver kaldt frem manuelt.',
        ],
    },
    'after-event': {
        title: 'Efter det sidste løb',
        intro: 'Før alle går hjem.',
        items: [
            'Intet løb står længere som ”Forbereder”, ”I gang” eller ”Afklaring”.',
            'Alle resultater er frigivet.',
            'Ingen enhed på en post har stadig tider, der ikke er overført.',
            'Diplomerne er lavet, præmieoverrækkelsen er forberedt.',
            'Fakturaerne for eftertilmeldinger er oprettet.',
            'Skader på det lejede materiel er registreret.',
            'Meddelelsen til alle er fjernet.',
            'Lånte enheder er logget ud, delte links er trukket tilbage.',
            'Noteret, hvad der skal gå anderledes næste gang.',
        ],
    },
    'desk-office': {
        title: 'Arbejdsplads regattakontor',
        intro: 'For regattakontor og konkurrenceledelse på regattadagen.',
        items: [
            'Computeren har strøm, printeren virker.',
            'Åbnet: [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]].',
            'Båndet ”[[event.raceDay.band.title]]” viser det første løb under ”[[event.raceDay.band.next]]”.',
            'Det er kendt, om automatikken er slået til.',
            'Startlister og tidsplan på papir er lige ved hånden.',
            'Formular eller seddel til ombytninger og afmeldinger ligger fremme.',
            'Telefonnumre til bro, tidtagning og speaker ligger klar.',
            'Nødkortet hænger synligt.',
        ],
    },
    'desk-timing': {
        title: 'Arbejdsplads tidtagning',
        intro: 'For tidtagningsledelsen og hver post.',
        items: [
            'Kontrolpulten er åbnet, i sit eget vindue.',
            'Hver post er bemandet. Hver enhed viser den rigtige post.',
            'Hver enhed: opladet, skærmen forbliver tændt, lyden er slået til.',
            'En prøvetid fra hver post er nået frem til kontrolpulten.',
            'Posterne ved: hellere en tid uden tilknytning end ingen.',
            'Posterne ved: ved ”endnu ikke overført” skal siden stå åben.',
            'Stopur og seddel som reserve ved start og mål.',
            'Aftalt, hvem der knytter tider uden båd til.',
        ],
    },
    'desk-referee': {
        title: 'Arbejdsplads dommer',
        intro: 'Ved broen, med tabletten.',
        items: [
            'Dashboardet er åbnet og forbundet.',
            'Tabletten er opladet, kan læses i solen og er beskyttet mod vand.',
            'Det første løb står som det næste, opstillingen er tjekket.',
            'Aftalt: Hvem registrerer starten, hvem afslutter løbet.',
            'Det er kendt, hvordan et løb sættes under afklaring.',
            'Startliste på papir som reserve.',
        ],
    },
    'desk-speaker': {
        title: 'Arbejdsplads speaker',
        intro: 'Ved mikrofonen.',
        items: [
            'Speaker-boardet er åbnet, ”[[speaker.connection.live]]”.',
            'Størrelse og farver passer til skærmen.',
            'Tidsplan på papir som reserve.',
            'Det er kendt, hvordan foreløbige resultater genkendes.',
            'Der er forbindelse til regattakontoret: telefon eller radio.',
        ],
    },
    'desk-director': {
        title: 'Arbejdsplads regi',
        intro: 'Ved streamingcomputeren.',
        items: [
            'Regien er åbnet, i sit eget vindue.',
            'Scenen er indsat som browserkilde og er synlig.',
            '”[[event.stream.director.trial.title]]” er slået fra.',
            'Tjekket ved det første kald: Startlisten vises.',
            'Det er kendt: Resultater vises først efter frigivelsen.',
        ],
    },
    'desk-displays': {
        title: 'Arbejdsplads skærme',
        intro: 'For alle skærme på pladsen.',
        items: [
            'Hver skærm viser sit board i fuld størrelse.',
            'Strømsparetilstand og pauseskærm er slået fra.',
            'Uret på boards passer.',
            'Der står ingen gammel meddelelse længere.',
            'Det er kendt, hvor man sætter en meddelelse til alle.',
            'Links til boards ligger klar, hvis en enhed skal skiftes ud.',
        ],
    },
    'desk-helpers': {
        title: 'Arbejdsplads check-in og udlevering',
        intro: 'For hjælpere med hjælper-appen.',
        items: [
            'Telefonen er opladet, hjælper-appen er åbnet, og du er logget ind.',
            'Det rigtige arrangement er valgt.',
            'Kameraet er tilladt, et prøvescan er lykkedes.',
            'Linjen ”Opgave: …” over kameraet stemmer.',
            'Det er kendt, hvordan man indtaster en kode manuelt, og hvor hjælpen er (spørgsmålstegnet øverst til højre).',
            'Det er kendt, hvor uklare tilfælde skal hen: til regattakontoret.',
        ],
    },
}

export const concepts: HelpContent['concepts'] = {
    levels: {
        title: 'Platform, arrangør, arrangement',
        summary:
            'Tre niveauer, hvert med sine egne data. Har man først forstået det, ved man, hvor man skal ændre noget – og hvem ændringen gælder for.',
        blocks: [
            {
                paragraphs: [
                    'Platformen er softwaren som helhed. På den arbejder en eller flere arrangører. Hver arrangør afholder arrangementer.',
                    'Den, der siger ”vært” eller ”stævnearrangør”, mener i denne app arrangøren: den klub eller det forbund, der arrangerer regattaer.',
                ],
            },
            {
                heading: 'Det, alle har til fælles: platformen',
                list: [
                    'Konti. En person har én konto, uanset hvor mange arrangører eller klubber personen arbejder for.',
                    'Klubber og deres personer. En klub vedligeholder sine atleter én gang og tilmelder dem hos enhver arrangør.',
                    'Materieludbydere og deres flåder. Ethvert arrangement kan invitere udbydere eller oprette en ny.',
                    'De faste roller som ”[[job.COMPETITION_MANAGEMENT.name]]” eller ”[[job.TIMEKEEPER.name]]”. De hedder det samme overalt og betyder det samme overalt.',
                    'Platformens udseende og mailserveren.',
                ],
                paragraphs: [
                    'Alt dette vedligeholder platformens operatør i området ”[[platform.area]]”.',
                ],
            },
            {
                heading: 'Det, en arrangør har på tværs af alle sine arrangementer',
                list: [
                    'Sine arrangementer. Kun arrangøren opretter og sletter dem.',
                    'Kataloger: kategorier, gebyrer, deltagertyper og hvad der ellers står i valglister.',
                    'Skabeloner: til konkurrencer og deres rundeforløb, til dokumenter, diplomer, tidtagning og hjælpernes arbejdstyper.',
                    'Standarder: bankforbindelse og kontakt, som hvert arrangement arver, så længe det ikke har sine egne.',
                    'Egne roller, når de faste ikke passer.',
                    'E-mail-skabeloner og afsenderen af e-mails.',
                    'Sin fremtoning: navn, logo, farver og indgangssiden med alle sine offentliggjorte arrangementer.',
                    'Fakturaer og det fortløbende fakturanummer.',
                    'Sine medlemmer: Den, der har en rolle hos arrangøren, har den i hvert af arrangørens arrangementer.',
                ],
                paragraphs: [
                    'Alt dette står i området ”[[organizer.area.title]]”, uden for et arrangement. Er det vedligeholdt én gang, står det klar i hvert arrangement.',
                ],
            },
            {
                heading: 'Det, der kun hører til ét arrangement',
                list: [
                    'Navn, sted, dage, offentliggørelse og tilmeldingsperiode.',
                    'Valget af apps.',
                    'Konkurrencer, runder, løb og tidsplanen.',
                    'Tilmeldinger, ombytninger, afmeldinger og dokumentation.',
                    'Opsætningen af tidtagningen: bane, poster, enheder.',
                    'Boards, livestreamens scener, vagter og opgaver.',
                    'Resultater og diplomer.',
                    'Arrangementets team: roller, der kun gælder her.',
                    'Materieludlejning: inviterede udbydere, meldt behov og tilbud.',
                ],
                paragraphs: ['Alt dette står i selve arrangementet og bag dets tandhjul.'],
            },
            {
                heading: 'Hvor ændrer jeg hvad?',
                table: {
                    head: ['Jeg vil …', 'Niveau', 'Der'],
                    rows: [
                        [
                            'ændre et gebyr for alle fremtidige regattaer',
                            'Arrangør',
                            '[[organizer.area.templatesOffice]]',
                        ],
                        [
                            'ændre gebyret for en konkurrence i denne regatta',
                            'Arrangement',
                            '[[apps.ids.raceOffice.name]] › [[apps.areas.planning]]',
                        ],
                        [
                            'give nogen tidtagningen for en enkelt regatta',
                            'Arrangement',
                            '[[apps.frame.settings]] › [[settings.sections.team]]',
                        ],
                        [
                            'give nogen tidtagningen for alle vores regattaer',
                            'Arrangør',
                            '[[organizer.area.members]]',
                        ],
                        ['ændre logo og farver', 'Arrangør', '[[organizer.area.appearance]]'],
                        [
                            'angive bankforbindelsen for alle fakturaer',
                            'Arrangør',
                            '[[organizer.area.templatesOffice]]',
                        ],
                        [
                            'bruge en anden bankkonto til én regatta',
                            'Arrangement',
                            '[[apps.frame.settings]] › [[settings.sections.cash]]',
                        ],
                        [
                            'godkende en klub eller slå klubber sammen',
                            'Platform',
                            '[[navigation.titles.clubs]]',
                        ],
                        ['oprette en ny arrangør', 'Platform', '[[platform.organizers.title]]'],
                        [
                            'optage en ny bådudbyder',
                            'Platform',
                            '[[navigation.titles.materialAdmin]]',
                        ],
                    ],
                },
            },
            {
                heading: 'Det, en arrangør ikke ser',
                paragraphs: [
                    'Ingen arrangør ser en anden arrangørs arrangementer, kataloger, skabeloner, roller eller fakturaer.',
                    'Konti og klubber er derimod fælles: En klub, der tilmelder hos to arrangører, er den samme klub med de samme personer.',
                ],
            },
            {
                heading: 'Hvordan kan jeg se, hvor jeg er?',
                paragraphs: [
                    'Står navnet på et arrangement øverst, arbejder du i det. Alt, hvad du ændrer der, gælder kun for det.',
                    'Uden for et arrangement viser sidebjælken områderne ”[[organizer.area.title]]” og – kun for operatører – ”[[platform.area]]”.',
                    'Er der kun én arrangør på din platform, mærker du ikke meget til det mellemste niveau: Det er så ganske enkelt ”din” administration.',
                ],
            },
        ],
        keywords:
            'arrangør vært værtsklub stævnearrangør forening global niveauer hierarki organisation tenant hvem ejer hvad gælder hvor på tværs fælles',
    },
    rights: {
        title: 'Hvem må hvad: roller, og hvor de gælder',
        summary: 'En rolle siger, hvad nogen må. Hvor den er tildelt, siger, hvor det gælder.',
        blocks: [
            {
                paragraphs: [
                    'Hver konto får en eller flere roller. Den samme rolle kan være tildelt tre steder – og rækker så forskelligt langt.',
                ],
            },
            {
                heading: 'De faste roller',
                table: {
                    head: ['Rolle', 'Må'],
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
                heading: 'Hvor en rolle gælder',
                list: [
                    'Tildelt på et arrangement: gælder kun der. Rigtigt for hjælpere, dommere og tidtagning i en enkelt weekend.',
                    'Tildelt hos arrangøren: gælder i alle arrangørens arrangementer, også fremtidige. Rigtigt for det faste team.',
                    'Tildelt på hele platformen: gælder hos enhver arrangør. Det er operatøren.',
                ],
            },
            {
                heading: 'Regler, det er godt at kende',
                list: [
                    'Den, der har rollen til en app, betjener den og sætter den op. Tidtagningen indstiller tidtagningen, kassen kassen.',
                    'At oprette og slette arrangementer og at ændre kataloger, skabeloner og egne roller: Det kræver en rolle hos arrangøren og kan aldrig ske ud fra en rolle på et arrangement.',
                    'Du tildeler kun roller, hvis rettigheder du selv har – og kun der, hvor du har dem.',
                    'Klubber og udbydere har rettigheder ”i eget område”: De ser og ændrer kun deres egen klub eller deres eget materiel.',
                    'At læse er ikke at ændre. Områder, du kun må læse, bærer mærkningen ”[[apps.frame.readOnly]]”.',
                    'En app, der er slået fra, ser ingen, uanset rolle.',
                ],
            },
            {
                heading: 'Egne roller',
                paragraphs: [
                    'Passer ingen fast rolle, opretter arrangøren sin egen under ”[[organizer.area.members]]”. Den tilhører arrangøren og kan kun tildeles hos arrangøren.',
                ],
            },
        ],
        keywords:
            'rettigheder tilladelse rolle job adgang gyldighedsområde privilegium må ikke tilladt admin scope tildeling',
    },
    lifecycle: {
        title: 'Et arrangements forløb',
        summary: 'Fra idé til diplom: fem faser, hver med sine håndgreb.',
        blocks: [
            {
                heading: '1. Sæt op',
                paragraphs: [
                    'Opret arrangementet, eller overtag det fra et tidligere. Vælg apps. Sammensæt teamet. Endnu er intet offentligt.',
                ],
            },
            {
                heading: '2. Planlæg',
                paragraphs: [
                    'Opret konkurrencer med besætning og gebyrer. Planlæg runder. Opsæt tidtagning, boards og livestream. Sæt hjælpere på.',
                ],
            },
            {
                heading: '3. Tilmeld',
                paragraphs: [
                    'Offentliggør, og åbn tilmeldingsperioden. Klubberne tilmelder. Efter tilmeldingsfristen: kontrollér, færdiggør, opret fakturaer. Læg derefter tidsplanen.',
                ],
            },
            {
                heading: '4. Regattadag',
                paragraphs: [
                    'Opret runder, kald løb frem, start, tag tider, afslut, frigiv. Opret efterfølgende runder. Flyt tidsplanen ved forsinkelse.',
                ],
            },
            {
                heading: '5. Afslut',
                paragraphs: [
                    'Kontrollér resultater, lav diplomer, afregn eftertilmeldinger, registrér skader. Arrangementet er udgangspunktet for næste år.',
                ],
            },
            {
                heading: 'Det, der ikke kan gøres om',
                list: [
                    'Sendte e-mails og fakturaer.',
                    'Tilmeldingsnumre for hold, der allerede står i løb.',
                    'Om et arrangement kører i Challenge-tilstand: Det bliver fastlagt ved oprettelsen.',
                ],
                paragraphs: [
                    'Næsten alt andet kan trækkes tilbage: kald, afslutning, frigivelse, afmelding, offentliggørelse.',
                ],
            },
        ],
        keywords: 'forløb faser rækkefølge hvornår hvad først overblik proces køreplan',
    },
    'match-states': {
        title: 'Et løbs tilstande',
        summary: 'Hvert løb er i præcis én tilstand. Alle skærme aflæser den samme sted.',
        blocks: [
            {
                table: {
                    head: ['Tilstand', 'Betyder', 'Sådan opstår den'],
                    rows: [
                        [
                            '[[event.match.status.upcoming]]',
                            'Planlagt, endnu ikke for tur.',
                            'Løbet står i tidsplanen.',
                        ],
                        [
                            '[[event.match.status.preparing]]',
                            'Bådene går på vandet. Alle skærme viser løbet.',
                            '”[[event.match.call.call]]”',
                        ],
                        [
                            '[[event.match.status.runningPlain]]',
                            'Løbet er i gang.',
                            '”[[event.competition.execution.match.control.markStarted]]” eller startsekvensen',
                        ],
                        [
                            '[[event.match.status.clarification]]',
                            'Omstridt. Resultatet er foreløbigt, afviklingen går videre.',
                            '”[[event.liveDashboard.clarification.set]]”',
                        ],
                        [
                            '[[event.match.status.finished]]',
                            'Afsluttet. Resultatet tæller.',
                            '”[[event.competition.execution.match.control.finish]]”',
                        ],
                        [
                            '[[event.match.status.cancelled]]',
                            'Finder ikke sted.',
                            'Aflyst i tidsplanen.',
                        ],
                    ],
                },
            },
            {
                heading: 'Tre særlige tilfælde',
                list: [
                    'Oversidder: et løb uden modstander. Ingen selvstændig tilstand – holdet går videre uden at ro.',
                    'Afmeldt: Båden står på listen, uden placering og nederst. Den starter ikke.',
                    'Frigivet: ikke en tilstand for løbet, men for resultatet. Et afsluttet løb kan offentligt stadig vise ”[[results.resultPending]]”.',
                ],
            },
            {
                heading: 'Hvert trin har en vej tilbage',
                list: [
                    '”[[event.match.call.uncall]]” gør ”Forbereder” til ”Kommende” igen.',
                    '”[[event.competition.execution.match.control.reopen]]” åbner et afsluttet løb igen.',
                    '”[[event.liveDashboard.clarification.resolve]]” afslutter afklaringen.',
                    '”[[event.competition.execution.release.revoke]]” tager et resultat væk fra offentligheden.',
                ],
            },
        ],
        keywords:
            'status tilstand forbereder forberedelse i gang afsluttet afklaring kommende aktiv til start aktivere løbsstatus',
    },
    numbers: {
        title: 'Startnummer og tilmeldingsnummer',
        summary: 'To tal på én båd. De ser ens ud og betyder noget forskelligt.',
        blocks: [
            {
                table: {
                    head: ['', 'Tilmeldingsnummer', 'Startnummer'],
                    rows: [
                        ['Gælder for', 'hele konkurrencen', 'et enkelt løb'],
                        [
                            'Opstår',
                            'når tilmeldingerne bliver færdiggjort',
                            'når runden bliver oprettet',
                        ],
                        [
                            'Ændrer sig',
                            'ikke længere, så snart holdet står i et løb',
                            'fra runde til runde',
                        ],
                        [
                            'Bruges til',
                            'administrationen og tildelingen af lejet materiel',
                            'at genkende båden på vandet, ved start og mål',
                        ],
                    ],
                },
            },
            {
                heading: 'Arrangementets regel',
                paragraphs: [
                    'Uden en særlig regel tildeler appen startnummeret i hvert løb efter seedningen: 1, 2, 3 …',
                    'Med ”[[settings.raceOffice.teamNumbers.label]]” bærer en båd sit tilmeldingsnummer i hvert løb. Det er rigtigt, når nummeret sidder på båden – for eksempel ved lånebåde.',
                    'Reglen virker, når nye runder bliver oprettet. Eksisterende løb beholder det, de har.',
                ],
            },
            {
                heading: 'Og ”banen”?',
                paragraphs: [
                    'Som betegnelse for bådens plads i et løb findes ordet ikke længere i appen. Hvor der før stod ”bane”, står der i dag startnummeret.',
                ],
            },
        ],
        keywords:
            'bane banenummer bådnummer bovnummer holdnummer nummer startplads lane bib forskel',
    },
    shortcuts: {
        title: 'Tastatur og hurtigspring',
        summary: 'Få taster, der sparer mange klik.',
        blocks: [
            {
                table: {
                    head: ['Tast', 'Virkning'],
                    rows: [
                        ['/', 'åbner [[quickJump.label]]'],
                        ['Pil op, pil ned', 'vælger et resultat i [[quickJump.label]]'],
                        ['Enter', 'springer til resultatet; gemmer et felt i indstillingerne'],
                        [
                            'Esc',
                            'lukker [[quickJump.label]]; fortryder det, der er skrevet i et felt i indstillingerne',
                        ],
                        [
                            'Tab',
                            'går til næste felt; gemmer samtidig det felt i indstillingerne, du forlader',
                        ],
                    ],
                },
            },
            {
                heading: 'Hvad hurtigspringet finder',
                list: [
                    'Appernes områder, for eksempel ”[[apps.areas.raceDay]]”.',
                    'Konkurrencer efter løbsnummer eller navn.',
                    'Enkelte indstillinger.',
                    'Andre arrangementer.',
                    'Vejledninger i denne hjælp.',
                ],
            },
            {
                paragraphs: [
                    'På arbejdspladserne for tidtagning og regi findes [[quickJump.label]] ikke: Der tilhører tasterne arbejdspladsen.',
                ],
            },
        ],
        keywords:
            'genvej genvejstast tastaturgenvej shortcut hotkey søg søgning forstørrelsesglas skråstreg tastatur hurtig',
    },
}

export const glossary: HelpContent['glossary'] = [
    {
        term: 'Afklaring',
        also: ['protest', 'indsigelse', 'omstridt'],
        text: 'Et løb er omstridt. Dets resultat gælder som foreløbigt, og regattadagen går videre.',
    },
    {
        term: 'Afmelding',
        also: ['strygning', 'afbud', 'DNS'],
        text: 'En tilmeldt båd starter ikke. Den bliver stående på listerne, uden placering og nederst. Gebyrerne består.',
    },
    {
        term: 'Aktivere en post',
        also: ['deaktivere', 'låse op', 'skarp'],
        text: 'At åbne en post for registrering. En deaktiveret post tager ingen tider med tilknytning.',
    },
    {
        term: 'App',
        also: ['modul', 'område'],
        text: 'Et arbejdsområde i et arrangement, for eksempel regattakontor, tidtagning eller skærme. Kan slås til og fra for hvert arrangement.',
    },
    {
        term: 'Arbejdsplads',
        also: ['fuld skærm'],
        text: 'En anvendelse i sit eget vindue: kontrolpult, poster, regi, speaker.',
    },
    {
        term: 'Arrangement',
        also: ['regatta', 'stævne', 'begivenhed', 'event'],
        text: 'En regatta med dens dage, konkurrencer, tilmeldinger og resultater.',
    },
    {
        term: 'Arrangør',
        also: ['vært', 'værtsklub', 'stævnearrangør'],
        text: 'Den klub eller det forbund, der afholder arrangementer. Arrangøren ejer kataloger, skabeloner, egne roller og fakturaer.',
    },
    {
        term: 'Betingelser',
        also: ['dokumentation', 'deltagerbetingelser', 'licens', 'lægeattest'],
        text: 'Det, en person skal fremlægge for at måtte starte. Fastlagt for hvert arrangement, krydset af for hver person.',
    },
    {
        term: 'Board',
        also: ['skærm', 'visning', 'infoskærm', 'resultattavle'],
        text: 'En skærmside af felter med sit eget link til en skærm på pladsen.',
    },
    {
        term: 'Bølge',
        also: ['kæde', 'startgruppe'],
        text: 'Løb, der bliver kaldt frem sammen i tidsplanen.',
    },
    {
        term: 'Båndet ”Nu”',
        also: ['drift'],
        text: 'Toppen af løbsdagen: hvad der forberedes, er i gang eller står under afklaring, og hvad der kommer som det næste.',
    },
    {
        term: 'Check-in',
        also: ['tjekke ind', 'check-out'],
        text: 'Protokollen over, hvornår en båd går på vandet og kommer tilbage. Den griber ikke ind i løbenes afvikling.',
    },
    {
        term: 'Denne enhed',
        text: 'Indstillinger, der kun gælder i denne browser, for eksempel skriftstørrelse eller toner.',
    },
    {
        term: 'Eftertilmelding',
        also: ['sen tilmelding'],
        text: 'En tilmelding efter tilmeldingsfristen, med sit eget gebyr og kun i konkurrencer, der tillader den.',
    },
    {
        term: 'Enhedslink',
        also: ['token', 'QR-kode', 'postlink'],
        text: 'Et link, som en enhed arbejder med uden konto: på en post, som board eller som scene.',
    },
    {
        term: 'Frigivelse',
        also: ['offentliggøre'],
        text: 'At gøre et resultat offentligt. Kun nødvendigt, hvis arrangementet er indstillet sådan. Hver rettelse trækker den tilbage.',
    },
    {
        term: 'Færdiggørelse',
        also: ['fastlåsning', 'afslutte tilmeldinger'],
        text: 'Trinnet efter tilmeldingsfristen, som giver hvert hold dets tilmeldingsnummer. Forudsætning for at oprette runder.',
    },
    {
        term: 'Gyldighedsområde',
        also: ['scope', 'kontekst'],
        text: 'Hvor en rolle gælder: på et arrangement, hos arrangøren eller på hele platformen.',
    },
    {
        term: 'Hjælper-app',
        also: ['PWA', 'scanner-app'],
        text: 'Visningen til telefonen: scanning, check-in, dokumentation, tidtagningsposter, egne opgaver.',
    },
    {
        term: 'Hold',
        also: ['mandskab', 'båd', 'crew', 'besætning'],
        text: 'De personer, der starter sammen i en konkurrence. Ordet ”team” står derimod for medarbejderne på et arrangement eller hos en arrangør.',
    },
    {
        term: 'Identifikator',
        also: ['løbsnummer', 'kode'],
        text: 'En konkurrences nummer i indbydelsen, for eksempel ”12”.',
    },
    {
        term: 'Kalde frem',
        also: ['aktivere', 'til start', 'igangværende løb'],
        text: 'At annoncere et løb. Det har derefter tilstanden ”Forbereder”. Modstykket hedder ”Træk kaldet tilbage”.',
    },
    {
        term: 'Katalog',
        also: ['stamdata', 'valgliste'],
        text: 'En liste hos arrangøren, som arrangementerne vælger fra: kategorier, gebyrer, deltagertyper.',
    },
    {
        term: 'Klubkæde',
        also: ['kombineret mandskab', 'fællesbåd', 'klubfællesskab'],
        text: 'Klubberne for personerne i en båd i bådens rækkefølge. Sådan bliver en blandet båd benævnt.',
    },
    {
        term: 'Konkurrence',
        also: ['løb', 'disciplin', 'bådklasse'],
        text: 'Et løb i indbydelsen, for eksempel ”12 JM4x”. Den består af runder og løb.',
    },
    {
        term: 'Kontrolpult',
        also: ['tidtagningscentral', 'kontrolrum'],
        text: 'Tidtagningsledelsens arbejdsplads: poster, tider, resultater, enheder.',
    },
    {
        term: 'Kort navn',
        also: ['forkortelse', 'bådklasse'],
        text: 'Forkortelsen for en konkurrence, for eksempel ”JM4x”.',
    },
    {
        term: 'Løb',
        also: ['heat', 'race', 'afdeling', 'match'],
        text: 'En enkelt start inden for en runde.',
    },
    {
        term: 'Løbsdag',
        also: ['konkurrencedag', 'regattadag', 'tidsplan'],
        text: 'Det område i regattakontoret, der har tidsplanen og båndet ”Nu”.',
    },
    {
        term: 'Mellemtid',
        also: ['split', 'passagetid'],
        text: 'En tid på en post mellem start og mål.',
    },
    {
        term: 'Mit event',
        also: ['personlig tidsplan'],
        text: 'En atlets personlige side: egne løb, starttidspunkter, resultater, manglende dokumentation.',
    },
    {
        term: 'Ombytning',
        also: ['reserve', 'udskiftning', 'substitution'],
        text: 'En person i båden bliver erstattet af en anden, fra en bestemt runde.',
    },
    {
        term: 'Operatør',
        also: ['admin', 'administrator', 'superadmin'],
        text: 'Den, der driver platformen: opretter arrangører, vedligeholder konti, klubber og udbydere, arbejder hos enhver arrangør.',
    },
    {
        term: 'Opsætning',
        also: ['setup', 'konfiguration'],
        text: 'Den tilstand på en arbejdsplads, hvor man indstiller den: på kontrolpulten banen, i regien scenen.',
    },
    {
        term: 'Oversidder',
        also: ['frirunde', 'bye', 'uden modstander'],
        text: 'Et løb uden modstander. Holdet går videre uden at ro.',
    },
    {
        term: 'Platform',
        also: ['installation', 'system'],
        text: 'Softwaren som helhed med alt det, alle arrangører har til fælles: konti, klubber, personer, udbydere.',
    },
    {
        term: 'Post',
        also: ['målepunkt', 'station'],
        text: 'Et sted på banen, hvor der tages tider: start, mellemtid, mål.',
    },
    {
        term: 'Programpunkt',
        also: ['slot', 'tidsrum'],
        text: 'En post i tidsplanen med starttidspunkt: et løb, en startgruppe eller en pause.',
    },
    {
        term: 'Rangeringskategori',
        also: ['vurderingskategori', 'klasse'],
        text: 'En selvstændig rangliste inden for en konkurrence, for eksempel efter aldersklasse.',
    },
    {
        term: 'Regattakontor',
        also: ['tilmeldingskontor', 'stævnekontor', 'sekretariat'],
        text: 'Appen til planlægning, tilmeldinger, løbsdag, resultater og kasse. Altid slået til.',
    },
    {
        term: 'Regi',
        also: ['billedregi', 'stream-regi'],
        text: 'Arbejdspladsen for livestreamens grafik.',
    },
    {
        term: 'Rolle',
        also: ['job', 'tilladelse', 'rettighed'],
        text: 'Et bundt af rettigheder, som bliver tildelt en konto. Faste roller hedder det samme overalt; egne roller tilhører en arrangør.',
    },
    {
        term: 'Runde',
        also: ['indledende heat', 'opsamlingsheat', 'semifinale', 'finale'],
        text: 'Et trin i en konkurrence. Den samler løb.',
    },
    {
        term: 'Scene',
        also: ['overlay', 'browserkilde'],
        text: 'En sammensætning af grafik til livestreamen, indsat i streamingprogrammet.',
    },
    {
        term: 'Skabelon',
        also: ['template', 'forlæg'],
        text: 'Noget forberedt til genbrug: et rundeforløb, et dokument, et diplom, en e-mail.',
    },
    {
        term: 'Standard',
        also: ['forvalg', 'default'],
        text: 'Arrangørens bankforbindelse eller kontakt, som et arrangement arver, så længe det ikke har sin egen.',
    },
    {
        term: 'Startnummer',
        also: ['bane', 'banenummer', 'startplads', 'lane'],
        text: 'En båds nummer i et løb.',
    },
    {
        term: 'Startsekvens',
        also: ['forløb', 'nedtælling', 'startprocedure'],
        text: 'Det tidsstyrede forløb for en start med toner. Den sætter selv løbets start.',
    },
    {
        term: 'Testarrangement',
        also: ['øvelsesregatta', 'testsystem', 'sandkasse', 'prøve'],
        text: 'Et arrangement til at øve i: aldrig offentligt, uden e-mails og fakturaer.',
    },
    {
        term: 'Tidsstraf',
        also: ['straf', 'penalty', 'straftid'],
        text: 'Bliver vist ved resultatet, men ikke lagt til: Den indtastede tid indeholder den allerede.',
    },
    {
        term: 'Tidtagningsprofil',
        also: ['tidtagningstype'],
        text: 'Fastlægger, hvordan der tages tid i en konkurrence, en runde eller et løb. Nedarves fra arrangementet og nedefter.',
    },
    {
        term: 'Tildeling',
        text: 'Forbindelsen mellem konto og rolle ét sted: arrangement, arrangør eller platform.',
    },
    {
        term: 'Tilmeldende klub',
        text: 'Den klub, der afgiver en tilmelding og får fakturaen. Den bliver ikke vist nogen steder.',
    },
    {
        term: 'Tilmelding',
        also: ['anmeldelse', 'registrering'],
        text: 'En klub tilmelder personer eller hold til konkurrencer i et arrangement.',
    },
    {
        term: 'Tilmeldingsnummer',
        also: ['bådnummer', 'holdnummer'],
        text: 'Et holds faste nummer i konkurrencen. Opstår ved færdiggørelsen.',
    },
]

export const faq: HelpContent['faq'] = {
    'who-sees-event': {
        question: 'Hvem ser mit arrangement, så længe det ikke er offentliggjort?',
        answer: 'Kun konti, der er logget ind og har en rolle på det eller hos dets arrangør. Klubber og offentlighed ser det først efter offentliggørelsen.',
    },
    'organizer-vs-platform': {
        question: 'Hvad gælder for alle arrangører, og hvad kun for os?',
        answer: 'Konti, klubber, personer og materieludbydere deler alle. Arrangementer, kataloger, skabeloner, egne roller og fakturaer tilhører hver sin arrangør.',
    },
    'change-after-close': {
        question: 'Tilmeldingsfristen er forbi. Hvad kan stadig lade sig gøre?',
        answer: 'Eftertilmelding, så længe eftertilmeldingen er åben, og konkurrencen tillader den. Derefter registrerer regattakontoret ombytninger og afmeldinger.',
    },
    'two-numbers': {
        question: 'Hvorfor har en båd to numre?',
        answer: 'Tilmeldingsnummeret gælder for hele konkurrencen, startnummeret for ét løb. Hvis det ønskes, er de to ens.',
    },
    'no-menu': {
        question: 'Hvorfor kan jeg ikke se et menupunkt, som andre har?',
        answer: 'Du mangler rollen til det, din rolle gælder på et andet arrangement, eller appen er slået fra for dette arrangement.',
    },
    'test-safely': {
        question: 'Hvordan prøver jeg noget af uden at gøre skade?',
        answer: 'I et testarrangement: Det bliver aldrig offentligt og sender ingenting. Tidsplanen for et rigtigt arrangement gennemspiller du med ”[[operations.try]]”.',
    },
    'results-not-public': {
        question: 'Løbet er afsluttet. Hvorfor står der endnu intet resultat offentligt?',
        answer: 'Arrangementet kræver en frigivelse, og den mangler endnu. Eller resultatet er blevet rettet: Det trækker frigivelsen tilbage.',
    },
    'offline-timing': {
        question: 'Hvad sker der med tiderne, hvis nettet falder ud på posten?',
        answer: 'De ligger sikkert på enheden og bliver sendt, så snart den igen er forbundet. Luk ikke siden indtil da.',
    },
    'forgot-password': {
        question: 'Jeg har glemt min adgangskode.',
        answer: 'Vælg ”[[user.login.forgotPassword]]” på loginsiden. Du får et link pr. e-mail.',
    },
    language: {
        question: 'Hvordan skifter jeg sprog?',
        answer: 'Via sprogsymbolet i topbjælken: tysk, engelsk eller dansk. Valget gælder for din konto.',
    },
    print: {
        question: 'Kan jeg udskrive tjeklister og nødkortet?',
        answer: 'Ja. Hver tjekliste og nødkortet har en knap ”Udskriv”. Der udskrives kun listen, uden menuer.',
    },
    'no-account-needed': {
        question: 'Behøver jeg en konto?',
        answer: 'Ikke for at se med. Atleter åbner deres tidsplan med koden på armbåndet. En konto skal den have, der tilmelder eller arbejder med på arrangementet.',
    },
}

export const diagrams: HelpContent['diagrams'] = {
    levels: {
        caption: 'Hvert niveau indeholder det næste. Det, der står længere ude, gælder for mere.',
        platform: {
            name: 'Platform',
            items: ['Konti', 'Klubber og personer', 'Materieludbydere', 'faste roller'],
            who: 'vedligeholdes af operatøren',
        },
        organizer: {
            name: 'Arrangør',
            items: [
                'Kataloger og skabeloner',
                'Standarder',
                'egne roller',
                'E-mail-skabeloner',
                'Fremtoning',
                'Fakturaer',
                'Medlemmer',
            ],
            who: 'vedligeholdes af arrangørens ledelse',
        },
        event: {
            name: 'Arrangement',
            items: [
                'Konkurrencer og løb',
                'Tilmeldinger',
                'Tidsplan',
                'Tidtagning',
                'Boards',
                'Resultater',
                'Team',
            ],
            who: 'vedligeholdes af arrangementets team',
        },
    },
    scopes: {
        caption: 'Den samme rolle, tre rækkevidder.',
        rows: [
            {where: 'på et arrangement', reach: 'kun dette arrangement'},
            {where: 'hos arrangøren', reach: 'alle denne arrangørs arrangementer'},
            {where: 'på hele platformen', reach: 'alle arrangører og deres arrangementer'},
        ],
    },
    lifecycle: {
        caption: 'Fem faser. Overgangene er de steder, hvor noget bliver fast.',
        phases: [
            {name: 'Sæt op', items: ['opret', 'apps', 'team']},
            {name: 'Planlæg', items: ['konkurrencer', 'runder', 'tidtagning']},
            {name: 'Tilmeld', items: ['offentliggør', 'færdiggør', 'tidsplan']},
            {name: 'Regattadag', items: ['kald frem', 'start', 'frigiv']},
            {name: 'Afslut', items: ['resultater', 'diplomer', 'kasse']},
        ],
    },
    matchStates: {
        caption: 'Et løbs vej. Afklaringen er en sidevej, ikke en afslutning.',
        planned: 'Kommende',
        preparing: 'Forbereder',
        running: 'I gang',
        finished: 'Afsluttet',
        clarification: 'Afklaring',
        call: 'kald frem',
        start: 'registrér start',
        finish: 'afslut',
        clarify: 'sæt under afklaring',
        resolve: 'ophæv',
        released: 'frigivet',
    },
}

export const synonyms: HelpContent['synonyms'] = [
    ['arrangør', 'vært', 'værtsklub', 'stævnearrangør'],
    ['bane', 'banenummer', 'startnummer', 'startplads'],
    ['bådnummer', 'holdnummer', 'tilmeldingsnummer'],
    ['adgangskode', 'kodeord', 'password', 'login'],
    ['login', 'logge', 'indlogning'],
    ['anmeldelse', 'tilmelding', 'tilmelde'],
    ['løb', 'konkurrence', 'heat', 'race'],
    ['regatta', 'arrangement', 'stævne', 'begivenhed', 'event'],
    ['aktivere', 'kalde', 'opråb'],
    ['protest', 'indsigelse', 'afklaring'],
    ['skærm', 'monitor', 'board', 'visning'],
    ['telefon', 'mobil', 'smartphone', 'tablet', 'enhed'],
    ['rettigheder', 'tilladelse', 'rolle', 'adgang'],
    ['admin', 'administrator', 'operatør'],
    ['reserve', 'ombytning', 'udskiftning'],
    ['stryge', 'afmelding', 'afmelde', 'afbud'],
    ['diplom', 'certifikat', 'bevis'],
    ['darkmode', 'mørk', 'nattilstand'],
    ['kopiere', 'duplikere', 'skabelon'],
    ['teste', 'øve', 'testarrangement', 'øvelsesregatta'],
    ['straf', 'tidsstraf', 'penalty'],
    ['tilmeldingsfrist', 'deadline', 'tilmeldingsperiode'],
    ['offline', 'net', 'forbindelse', 'internet', 'wifi'],
    ['udskrive', 'printe', 'print', 'pdf'],
    ['lånebåd', 'lejebåd', 'materiel', 'materieludlejning'],
    ['tidtagning', 'tidsmåling', 'stopur'],
    ['hjælper', 'frivillig', 'official'],
]
