import type {HelpContent} from './types.ts'

// Roller, dansk: hvad rollen gør, hvad der skal gøres før, på og efter regattadagen, faldgruber.

export const roles: HelpContent['roles'] = {
    spectator: {
        name: 'Tilskuer',
        lead: 'Du vil vide, hvad der er i gang, hvornår nogen starter, og hvem der har vundet. Det kræver ingen konto: Tidsplan, live-stilling og resultater er offentlige.',
        before: [
            'Åbn arrangementet under ”[[landing.liveEventsLink]]”, og se på tidsplanen.',
            'Gem siden som bogmærke.',
        ],
        during: [
            '”[[results.tabs.live]]” viser det igangværende løb og de næste.',
            'Hold øje med arrangementets meddelelser øverst på siden: Der står forsinkelserne.',
        ],
        after: ['Under ”[[results.tabs.results]]” står alle resultater pr. konkurrence.'],
        pitfalls: [
            'Starttidspunkter er planlagte tider. På regattadagen flytter de sig.',
            '”[[results.resultPending]]” betyder: Løbet er slut, og resultatet bliver stadig kontrolleret.',
        ],
        keywords: 'publikum forældre fans gæst besøgende se med følge med',
    },
    athlete: {
        name: 'Atlet',
        lead: 'Du starter selv. Din klub har tilmeldt dig; du vil vide, hvornår og hvor det er din tur. Koden på dit deltagerarmbånd åbner din personlige tidsplan – uden konto.',
        before: [
            'Spørg din klub, hvilke konkurrencer du er tilmeldt.',
            'Find ud af, hvilken dokumentation arrangementet kræver, og tag den med.',
        ],
        during: [
            'Hent dit deltagerarmbånd, og scan koden.',
            'Tjek under ”[[myEvent.requirements]]”, om der stadig mangler noget.',
            'Se før hvert løb en gang til på ”[[myEvent.next]]”: Starttidspunktet kan have flyttet sig.',
        ],
        after: ['Dine resultater står i ”[[myEvent.tab]]” og på den offentlige resultatliste.'],
        pitfalls: [
            'Startnummeret gælder for ét løb. I finalen kan du have et andet end i det indledende heat.',
            'Uden godkendt dokumentation må du, alt efter arrangementet, ikke starte.',
            'Du kan ikke selv foretage en ombytning. Det gør din klub via regattakontoret.',
        ],
        keywords: 'roer udøver sportsudøver deltager starter aktiv aktive',
    },
    club: {
        name: 'Klub (den, der tilmelder)',
        lead: 'Du tilmelder din klubs atleter. Du vedligeholder personerne én gang, tilmelder dem til konkurrencer, forespørger på lejet materiel og får fakturaen.',
        before: [
            'Opret din konto, og vent på, at din klub bliver godkendt.',
            'Vedligehold dine personer: navn, fødselsår, køn.',
            'Tilmeld i god tid før tilmeldingsfristen. Indtil da kan du ændre alt.',
            'Tjek din faktura efter tilmeldingsfristen, og overfør beløbet.',
        ],
        during: [
            'Frafald og udskiftninger i båden melder du til regattakontoret. Det registrerer ombytningen eller afmeldingen.',
            'Dine holds resultater og tidsplan står i arrangementet og på den offentlige side.',
        ],
        after: [
            'Dine holds resultater og diplomer finder du i arrangementet under ”[[apps.areas.clubResults]]”.',
        ],
        pitfalls: [
            'Offentliggjort betyder ikke, at tilmeldingen er åben: Tilmeldingsperioden er en selvstændig angivelse.',
            'Efter tilmeldingsfristen er tilmeldte hold bindende.',
            'På listerne står klubberne for personerne i båden, ikke den klub, der har tilmeldt.',
            'Uden en e-mailadresse ved personen kan du ikke forbinde personen med en konto.',
        ],
        keywords:
            'klubrepræsentant roklub holdleder træner rochef kontaktperson tilmeldingsansvarlig',
    },
    helper: {
        name: 'Hjælper',
        lead: 'Du giver en hånd med på regattadagen: ved check-in, ved udleveringen, på en tidtagningspost. Du arbejder med telefonen i hjælper-appen og ser kun det, der hører til din opgave.',
        before: [
            'Acceptér invitationen, og log ind én gang.',
            'Åbn hjælper-appen, og læg den på startskærmen på din telefon.',
            'Se under ”[[app.assignments.title]]”, hvornår og hvor du er sat på.',
        ],
        during: [
            'Kom med en opladet telefon. Giv adgang til kameraet.',
            'Scan armbåndet, læs navn og tilstand, og bekræft med den store knap.',
            'Uklart tilfælde? Send personen til regattakontoret i stedet for at gætte.',
        ],
        after: ['Log ud, når du afleverer en lånt enhed.'],
        pitfalls: [
            'Over kameraet står, hvad du scanner for (”Opgave: …”). Tjek linjen, når du skifter plads.',
            'Uden net virker check-in ikke; appen viser ”[[app.offline.title]]”. Tidtagningsposter gemmer derimod deres tider på enheden.',
        ],
        keywords: 'frivillig frivillige official volunteer checkin post scanne',
    },
    raceOffice: {
        name: 'Regattakontor',
        lead: 'Du er klubbernes kontaktpunkt. Du holder øje med tilmeldingsperioden, kontrollerer tilmeldinger og dokumentation, registrerer ombytninger og afmeldinger og færdiggør tilmeldingerne.',
        before: [
            'Tjek tilmeldingsperiode og deltagerbetingelser.',
            'Besvar klubbernes spørgsmål, og se de indkomne tilmeldinger igennem.',
            'Færdiggør tilmeldingerne efter tilmeldingsfristen.',
        ],
        during: [
            'Registrér ombytninger og afmeldinger med det samme, så startlisterne stemmer.',
            'Kryds dokumentation af, som bliver afleveret på dagen.',
            'Færdiggør igen efter eftertilmeldinger – med bevarede numre.',
        ],
        after: ['Afklar manglende dokumentation og spørgsmål til fakturaer med kassen.'],
        pitfalls: [
            'Nytilmeldte hold starter ikke, før der er færdiggjort igen.',
            'En afmelding fjerner ikke noget gebyr.',
            'En ombytning gælder fra en bestemt runde. Tjek, at det er den rigtige.',
        ],
        keywords:
            'stævnekontor regattakontor tilmeldingskontor kontor sekretariat tilmelding bureau',
    },
    management: {
        name: 'Konkurrenceledelse',
        lead: 'Du har ansvaret for afviklingen: planlæg konkurrencer og runder, læg tidsplanen, kald løb frem og afslut dem på regattadagen, opret efterfølgende runder. Du ser alle arrangementets områder.',
        before: [
            'Opret konkurrencerne og deres runder.',
            'Læg tidsplanen, og afprøv den.',
            'Sammensæt teamet, og lad hver person åbne sin arbejdsplads én gang.',
            'Beslut: Kalder automatikken det næste løb frem? Bliver resultater frigivet før offentliggørelsen?',
        ],
        during: [
            'Opret første runde før det første løb i hver konkurrence.',
            'Hold øje med båndet ”[[event.raceDay.band.title]]”.',
            'Flyt tidsplanen ved forsinkelse, og sæt en meddelelse.',
            'Opret efterfølgende runder, så snart resultaterne foreligger.',
        ],
        after: ['Tjek, at alle løb er afsluttet og frigivet.', 'Lav diplomer og lister.'],
        pitfalls: [
            'Rundeplanlægningen er kun planen. Løb med hold findes først, når runden er oprettet.',
            'Uden færdiggjorte tilmeldinger kan der ikke oprettes nogen runde.',
            'Løb uden plads i tidsplanen kalder automatikken aldrig frem.',
        ],
        keywords:
            'regattaledelse stævneledelse stævneleder løbsleder konkurrenceleder leder organisation chef',
    },
    referee: {
        name: 'Dommer',
        lead: 'Du står ved broen eller er på vandet. På dashboardet ser du det igangværende og det næste løb, tjekker opstillingen, registrerer start og afslutning og sætter omstridte løb under afklaring.',
        before: [
            'Åbn dashboardet én gang på den enhed, du bruger ved broen.',
            'Aftal med ledelsen, hvem der afslutter løb: du eller regattakontoret.',
        ],
        during: [
            'Tjek opstillingen før hver start.',
            'Registrér starten, og afslut løbet.',
            'Sæt løbet under afklaring ved uenighed, og lad det næste starte.',
            'Indtast straffe med årsag.',
        ],
        after: ['Ophæv alle afklaringer. Intet løb forbliver foreløbigt.'],
        pitfalls: [
            'Når automatikken er slået til, kalder en afslutning straks det næste løb frem.',
            'En tidsstraf bliver vist, ikke lagt til: Tiden i resultatet skal allerede indeholde straffen.',
            'Dashboardet vises altid i lys visning, også selv om du ellers arbejder i mørk.',
        ],
        keywords: 'banedommer jury starter måldommer official umpire',
    },
    timing: {
        name: 'Tidtagning',
        lead: 'Du sørger for, at hver tid stemmer. Som leder sætter du bane, poster og forløb op og overvåger alle enheder fra kontrolpulten. På posten tager du tiderne med telefonen.',
        before: [
            'Opsæt tidtagningen, og forbind hver enhed med dens post.',
            'Tag en prøvetid med hver enhed.',
            'Afspil en startsekvens med lyd over det anlæg, du bruger på dagen.',
        ],
        during: [
            'Hold øje med posternes forbindelse på kontrolpulten.',
            'Knyt tider uden båd til, mens hukommelsen er frisk.',
            'Kontrollér tiderne for hvert løb, før det bliver afsluttet.',
        ],
        after: [
            'Tjek, at ingen enhed stadig har tider, der ikke er overført, før den bliver slukket.',
        ],
        pitfalls: [
            'Et postlink gælder for præcis én post.',
            'En deaktiveret post tager ingen tider – undtagen tiden uden tilknytning.',
            'Appen ”[[apps.ids.timing.name]]” skal være slået til på arrangementet, ellers hviler alle enhedslinks.',
        ],
        keywords: 'tidtager tidtagere tidsmåling timing tage tid stopur kontrolpult',
    },
    speaker: {
        name: 'Speaker',
        lead: 'Du er speaker. Speaker-boardet viser dig på én skærm, hvem der ror lige nu, hvem der kommer som de næste, hvem der sidder i båden, og hvordan det gik. Du læser kun – du kan ikke komme til at ændre noget.',
        before: [
            'Åbn boardet på speakerpladsen, og indstil størrelse og farver.',
            'Læs klubbernes og holdenes navne igennem én gang.',
        ],
        during: [
            'Hold øje med ”[[speaker.connection.live]]”.',
            'Annoncér markerede resultater som foreløbige.',
        ],
        after: ['Luk vinduet. Mere er der ikke at gøre.'],
        pitfalls: [
            'Du ser resultater tidligere end publikum på boards.',
            'Et løb under afklaring har endnu ikke et gyldigt resultat.',
        ],
        keywords: 'kommentator konferencier vært annoncør stadionspeaker oplæser',
    },
    director: {
        name: 'Regi og livestream',
        lead: 'Du får grafikken ind i streamen: startliste, ur, mellemtider, resultat. I regien sætter du scener op, øver dem og ser på regattadagen, hvad der er i udsendelsen.',
        before: [
            'Opsæt scene og grafik, og indsæt scenen som browserkilde.',
            'Øv alle faser i et løb i ”[[event.stream.director.trial.title]]”.',
        ],
        during: [
            'Tjek før udsendelsen, at ”[[event.stream.director.trial.title]]” er slået fra.',
            'Grafikken følger løbets tilstand. Bliver et løb kaldt frem, vises dets startliste.',
        ],
        after: ['Fjern browserkilden fra dit streamingprogram, når udsendelsen slutter.'],
        pitfalls: [
            'I ”[[event.stream.director.trial.title]]” er dataene opdigtede.',
            'Streamen viser kun frigivne resultater. Uden frigivelse forbliver resultatgrafikken tom.',
        ],
        keywords: 'stream streaming video obs wirecast billedregi producer udsendelse transmission',
    },
    displays: {
        name: 'Skærme',
        lead: 'Du passer skærmene på pladsen. Du bygger boards af felter, får dem ud på enhederne og sætter meddelelser til alle.',
        before: [
            'Opret et board pr. skærm, og test det på den rigtige enhed.',
            'Indstil skærmene, så de ikke går i dvale.',
        ],
        during: [
            'Gå en runde forbi alle skærme om morgenen.',
            'Sæt en meddelelse ved forsinkelse, og fjern den igen.',
        ],
        after: ['Træk delte links tilbage, hvis enheder har været udlånt.'],
        pitfalls: [
            'Hvert board skal have sit eget link.',
            'Boards viser kun frigivne resultater.',
            'Viser en skærm en gammel tilstand eller ”[[event.boards.display.unauthorized.title]]”, genindlæser du siden på den. Hjælper det ikke, udleverer du linket igen.',
        ],
        keywords: 'skærme monitorer infoskærm storskærm resultattavle teknik',
    },
    cash: {
        name: 'Kasse',
        lead: 'Du afregner tilmeldingsgebyrerne. Du angiver bankforbindelse og betalingsfrister, opretter fakturaerne efter tilmeldingsfristen og registrerer betalinger.',
        before: [
            'Tjek bankforbindelse, kontakt, fakturapræfiks og betalingsfrister.',
            'Opret fakturaerne for tilmeldingerne efter tilmeldingsfristen.',
        ],
        during: [
            'Opret fakturaerne for eftertilmeldinger, når eftertilmeldingen er lukket.',
            'Registrér kontante betalinger med det samme.',
        ],
        after: ['Afstem indbetalingerne, og følg op på ubetalte fakturaer.'],
        pitfalls: [
            'Fakturaen går til klubbens konti, ikke til en særskilt fakturaadresse.',
            'Afmeldinger ændrer ikke fakturaen.',
            'Appen skriver ikke fakturaer for lejet materiel. Der er kun en eksport pr. udbyder.',
        ],
        keywords: 'kasserer økonomi økonomiansvarlig regnskab bogholderi faktura',
    },
    provider: {
        name: 'Materieludbyder',
        lead: 'Du udlejer både og udstyr. Du vedligeholder din flåde, laver tilbud til hvert arrangement, afgør klubbernes forespørgsler, tildeler stykker og registrerer skader.',
        before: [
            'Vedligehold din flåde.',
            'Acceptér arrangementets invitation, og giv tilsagn om det meldte behov, eller opret dine egne tilbud.',
            'Afgør forespørgslerne, og luk tildelingen, før tilmeldingerne bliver færdiggjort.',
            'Tildel stykkerne.',
        ],
        during: [
            'Udlevér stykkerne efter tildelingen.',
            'Indtast en undtagelse for det berørte løb, hvis et stykke falder ud.',
            'Registrér skader med det samme.',
        ],
        after: ['Afslut skadessagerne.', 'Hent afregningen pr. klub som CSV-fil.'],
        pitfalls: [
            'Ingen rykker op af sig selv.',
            'En skade, der sætter et stykke ud af drift, ændrer ingen tildeling. Det gør du med en undtagelse pr. løb.',
            'Trækker en klub sin tilmelding tilbage, frigiver den også sine forespørgsler.',
        ],
        keywords: 'udlejning udlejer bådudlejning lånebåde lejebåde flåde udbyder',
    },
    organizerLead: {
        name: 'Arrangørens ledelse',
        lead: 'Du leder arrangøren: den klub eller det forbund, der arrangerer regattaer. Du opretter arrangementer, vedligeholder kataloger og skabeloner, der gælder i alle dine arrangementer, og bestemmer, hvem der arbejder med.',
        before: [
            'Angiv stamdata, afsender, bankforbindelse og kontakt én gang hos arrangøren.',
            'Vedligehold katalogerne: kategorier, gebyrer, deltagertyper.',
            'Opret arrangementet, og indsæt konkurrenceledelsen.',
        ],
        during: ['Du har alle rettigheder i hvert af dine arrangementer og kan træde til overalt.'],
        after: ['Brug arrangementet som udgangspunkt for den næste udgave.'],
        pitfalls: [
            'Kataloger og skabeloner tilhører arrangøren, ikke et arrangement.',
            'Konti og klubber tilhører platformen. Du ser dem, men det gør andre arrangører også.',
            'Du har ingen rettigheder på platformen: Nye arrangører opretter operatøren, nye udbydere også et arrangement.',
        ],
        keywords: 'arrangør vært værtsklub bestyrelse forbund forening formand stævnearrangør ejer',
    },
    operator: {
        name: 'Platformens operatør',
        lead: 'Du driver platformen. Du opretter arrangører, vedligeholder konti, klubber og materieludbydere og træder til hos enhver arrangør, når noget driller.',
        before: [
            'Opret arrangøren, og indsæt arrangørens første ledelse.',
            'Godkend nyregistrerede klubber.',
            'Opret materieludbydere, og tilknyt konti til dem. Læg dobbelte udbydere sammen.',
        ],
        during: ['Hold dig klar: Du kan arbejde i ethvert arrangement hos enhver arrangør.'],
        after: [
            'Gennemgå tildelingerne på hele platformen, og nedgradér dem, der ikke længere har brug for dem.',
        ],
        pitfalls: [
            'Arbejder du for flere arrangører, vælger du først, for hvem. Ellers viser appen ”[[organizer.choice.choose]]”.',
            'Den sidste operatør kan ikke nedgraderes.',
            'En rolle på hele platformen gælder hos enhver arrangør. Tildel den sparsomt.',
        ],
        keywords:
            'admin administrator superadmin system hosting installation drift driftsansvarlig',
    },
}
