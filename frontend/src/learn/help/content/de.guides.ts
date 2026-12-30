import type {HelpContent} from './types.ts'

// Anleitungen, deutsch. `[[schlüssel]]` holt eine Bezeichnung der Oberfläche (siehe types.ts).

export const groups: HelpContent['groups'] = {
    orientation: {
        title: 'Zurechtfinden',
        lead: 'Wie die Oberfläche aufgebaut ist und wo was steht.',
    },
    setup: {
        title: 'Veranstaltung aufsetzen',
        lead: 'Anlegen, Apps wählen, veröffentlichen, Team zusammenstellen.',
    },
    planning: {
        title: 'Planen und einrichten',
        lead: 'Wettkämpfe, Runden, Zeitplan, Zeitnahme, Anzeigen, Helfer.',
    },
    entries: {
        title: 'Meldungen und Kasse',
        lead: 'Vom Meldezeitraum über das Fixieren bis zur Rechnung.',
    },
    raceDay: {
        title: 'Am Regattatag',
        lead: 'Aufrufen, starten, Zeiten nehmen, Ergebnisse freigeben.',
    },
    after: {
        title: 'Nach dem letzten Lauf',
        lead: 'Ergebnisse prüfen, Urkunden und Listen erzeugen.',
    },
    personal: {
        title: 'Für mich',
        lead: 'Zuschauen, der eigene Zeitplan, das eigene Konto.',
    },
    organizer: {
        title: 'Ausrichter und Plattform',
        lead: 'Was über einzelne Veranstaltungen hinaus gilt.',
    },
}

export const guides: HelpContent['guides'] = {
    'first-steps': {
        title: 'Die ersten 15 Minuten',
        summary:
            'Wie die Oberfläche aufgebaut ist: Veranstaltung, App, Bereich – und wo Einstellungen und Hilfe stehen.',
        steps: [
            'Öffnen Sie oben links den Umschalter mit dem Namen der Veranstaltung. Dort wechseln Sie die Veranstaltung; „[[apps.frame.allEvents]]“ führt in die Liste.',
            'Die Startseite einer Veranstaltung zeigt Ihre Apps mit ihrem Zustand, zum Beispiel „[[apps.ids.raceOffice.name]]“ oder „[[apps.ids.timing.name]]“. Sie sehen nur die Apps, für die Sie eine Rolle haben.',
            'Öffnen Sie eine App. Links stehen ihre Bereiche, im [[apps.ids.raceOffice.name]] zum Beispiel „[[apps.areas.planning]]“, „[[apps.areas.registrations]]“ und „[[apps.areas.raceDay]]“.',
            'Das Zahnrad oben rechts öffnet die [[apps.frame.settings]] – immer im Abschnitt des Bereichs, in dem Sie gerade sind.',
            'Die Lupe oben rechts ist der [[quickJump.label]]: Tippen Sie den Namen eines Bereichs, eines Wettkampfs oder einer Einstellung und springen Sie direkt dorthin. Die Taste „/“ öffnet ihn.',
            'Das Fragezeichen zeigt die Hilfe zu der Seite, auf der Sie gerade sind.',
        ],
        notes: [
            'Fehlt ein Menüpunkt, fehlt meist die Rolle dafür oder die App ist für diese Veranstaltung nicht eingeschaltet.',
            'Arbeitsplätze wie [[workplace.names.leitstand]], [[workplace.names.director]] und [[workplace.names.speaker]] öffnen in einem eigenen Fenster.',
        ],
        keywords: 'einstieg anfang start überblick orientierung navigation menü erste schritte',
    },
    'find-settings': {
        title: 'Einstellungen finden',
        summary:
            'Alle Einstellungen einer Veranstaltung stehen auf einer Seite. Jede Einstellung gibt es genau einmal.',
        steps: [
            'Klicken Sie in der Veranstaltung auf das Zahnrad oben rechts.',
            'Links stehen die Gruppen: „[[settings.nav.groups.event]]“ mit [[settings.sections.basics]], [[settings.sections.publication]], [[settings.sections.apps]] und [[settings.sections.team]], darunter je App ihre Abschnitte.',
            'Nutzen Sie das Suchfeld der Seite, wenn Sie nicht wissen, wo eine Einstellung steht. Auch der [[quickJump.label]] findet Einstellungen.',
            'Ändern Sie den Wert. Schalter gelten sofort. Text, Zahlen und Daten werden gespeichert, sobald Sie das Feld verlassen oder Enter drücken. Esc verwirft die Eingabe.',
            'Das kleine „i“ an einer Zeile erklärt, worauf die Einstellung wirkt.',
        ],
        notes: [
            'Es gibt keinen Speichern-Knopf. Lehnt die App einen Wert ab, bleibt er im Feld stehen, und die Zeile nennt den Grund.',
            'Abschnitte, die Sie nur lesen dürfen, zeigen die Werte ohne Bedienelemente.',
            '„[[settings.sections.device]]“ gilt nur für diesen Browser auf diesem Gerät.',
            'Zeitnahme und Livestream richten Sie in ihrem Arbeitsplatz ein: „[[settings.nav.workplaces.leitstand]]“ und „[[settings.nav.workplaces.director]]“.',
        ],
        keywords: 'zahnrad konfiguration optionen speichern setup',
    },
    'quick-jump': {
        title: 'Schnellsprung und Tastatur',
        summary: 'Mit wenigen Tasten zu Bereichen, Wettkämpfen, Einstellungen und Anleitungen.',
        steps: [
            'Drücken Sie „/“ oder klicken Sie auf die Lupe oben rechts.',
            'Tippen Sie mindestens zwei Zeichen: den Namen eines Bereichs, eine Rennnummer, den Namen eines Wettkampfs oder einer Einstellung.',
            'Wählen Sie mit den Pfeiltasten und bestätigen Sie mit Enter. Esc schließt den [[quickJump.label]].',
            'Mit „[[quickJump.teams]]“ und einer Rennnummer, zum Beispiel „[[quickJump.teams]] 10“, öffnen Sie direkt die Besetzung dieses Rennens.',
            'Mit Planungsrecht öffnen Sie über „[[quickJump.rounds]] #10“ direkt die Rundenplanung für Rennen 10. Das funktioniert auch ohne Leerzeichen vor der Raute. Bei Challenges gibt es keine Rundenplanung.',
        ],
        notes: [
            'Der [[quickJump.label]] durchsucht auch diese Hilfe. Treffer stehen unter „Hilfe“.',
            'In den Arbeitsplätzen der Zeitnahme und der Regie gibt es keinen [[quickJump.label]]: Dort haben die Tasten eigene Aufgaben.',
        ],
        keywords: 'tastenkürzel shortcut suche lupe tastatur slash',
    },
    'create-event': {
        title: 'Veranstaltung anlegen',
        summary: 'Eine neue Regatta mit Namen, Ort und den Apps, die sie braucht.',
        steps: [
            'Öffnen Sie die Liste der Veranstaltungen und wählen Sie „Veranstaltung anlegen“.',
            'Tragen Sie Namen und Ort ein, dazu „[[settings.create.firstDay]]“ und „[[settings.create.lastDay]]“: Die Veranstaltungstage werden gleich mit angelegt.',
            'Wählen Sie unter „[[settings.create.apps]]“ nur die Apps, die Sie wirklich nutzen. Das [[apps.ids.raceOffice.name]] ist immer dabei.',
            'Wählen Sie „[[settings.create.submit]]“. Die Veranstaltung ist jetzt angelegt, aber noch nicht veröffentlicht; Sie landen auf ihrer Startseite.',
            'Folgen Sie dort der Karte „[[prepPath.title]]“: Sie nennt den nächsten Schritt und führt mit einem Klick dorthin – vom ersten Wettkampf bis zum Zeitplan.',
        ],
        notes: [
            'Anlegen kann nur, wer beim Ausrichter das Recht dazu hat, zum Beispiel die „[[job.ORGANIZER_MANAGEMENT.name]]“. Eine Rolle an einer einzelnen Veranstaltung reicht nicht.',
            'Apps lassen sich später jederzeit ein- und ausschalten. Abgeschaltete Apps verschwinden für alle, ihre Daten bleiben.',
        ],
        keywords: 'neu neue regatta erstellen anlegen event',
    },
    'reuse-event': {
        title: 'Regatta des Vorjahres als Grundlage nehmen',
        summary:
            'Eine frühere Veranstaltung duplizieren: Sie wählen, was mitkommt, und alle Termine wandern ins neue Jahr.',
        steps: [
            'Öffnen Sie die Liste der Veranstaltungen.',
            'Wählen Sie in der Zeile der Veranstaltung, die als Vorbild dient, „[[duplicateEvent.action]]“.',
            'Wählen Sie unter „[[duplicateEvent.purposeTitle]]“ den Zweck „[[duplicateEvent.purpose.nextYear.label]]“. Der Dialog schlägt den ersten Tag ein Jahr später am selben Wochentag vor und zählt eine Jahreszahl im Namen mit. Liegt der Vorschlag bereits in der Vergangenheit, können Sie den nächsten passenden Termin direkt auswählen.',
            'Prüfen Sie unter „[[duplicateEvent.previewTitle]]“, wohin Meldezeitraum, Meldeschluss und Zahlungsziel wandern. Passt der Tag nicht, tragen Sie unter „[[duplicateEvent.firstDay]]“ einen anderen ein. Stehen die Termine noch nicht fest, wählen Sie „[[duplicateEvent.dates.none]]“.',
            'Öffnen Sie bei Bedarf „[[duplicateEvent.detailsToggle]]“ und wählen Sie ab, was Sie neu aufbauen wollen, oder dazu, was sonst zurückbleibt: „[[duplicateEvent.part.DOCUMENTS.label]]“ und „[[duplicateEvent.part.TEAM.label]]“.',
            'Wählen Sie „[[duplicateEvent.submit]]“. Sie landen auf der Startseite der Kopie. Prüfen Sie dort die Jahreszahlen in der Beschreibung, die der Dialog genannt hat.',
            'Falls das Team nicht übernommen werden kann, wählen Sie „[[duplicateEvent.removeTeam]]“. Prüfen Sie die Auswahl und legen Sie die Kopie anschließend mit „[[duplicateEvent.submit]]“ an.',
        ],
        notes: [
            'Ein selbst eingegebener Name bleibt bei Terminänderungen erhalten. Unter dem Namensfeld können Sie zum Vorschlag wechseln und Ihre Eingabe wiederherstellen.',
            'Nie kopiert werden Läufe und Ergebnisse, Rechnungen, Geräte-Links und Materialanfragen. Meldungen kommen nur in eine Testveranstaltung mit.',
            'Was Sie abwählen, hinterlässt keine Lücke: Der Zeitplan kommt nur zusammen mit Tagen und Wettkämpfen mit, und eine Anzeige, die einen nicht kopierten Wettkampf zeigt, ist an dieser Stelle leer.',
            'Ohne Termine hat die Kopie keine Veranstaltungstage, keinen Zeitplan und keine Schichten. Sie legen die Tage später unter Planung an.',
            'Das Team kommt nur mit, wenn Sie das Team verwalten dürfen. Wer für Aufgaben zuständig oder in Schichten eingeteilt war, bleibt immer zurück.',
            'Die Kopie gehört demselben Ausrichter und ist nicht veröffentlicht, bis Sie es selbst einschalten.',
        ],
        keywords:
            'kopieren kopie duplizieren vorlage vorjahr folgejahr nächstes jahr jahresübernahme wiederverwenden klonen duplikat termine verschieben',
    },
    'test-event': {
        title: 'Gefahrlos ausprobieren: die Testveranstaltung',
        summary: 'Abläufe üben, ohne dass Vereine Mails bekommen oder etwas öffentlich wird.',
        steps: [
            'Duplizieren Sie eine Veranstaltung und wählen Sie dabei den Zweck „[[duplicateEvent.purpose.rehearsal.label]]“: Die Kopie ist eine Testveranstaltung, und die Meldungen kommen mit. Oder legen Sie eine neue Veranstaltung an und wählen Sie „[[testEvent.createLabel]]“.',
            'Arbeiten Sie in der Testveranstaltung wie in einer echten: melden, fixieren, Runden anlegen, Läufe aufrufen, Zeiten nehmen. Sie trägt überall die Marke „[[testEvent.chip]]“.',
            'Prüfen Sie Geräte, Boards und Rollen mit Ihrem Team in der Testveranstaltung.',
            'Löschen Sie die Testveranstaltung, wenn Sie fertig sind. Sie lässt sich mit allen Daten löschen, auch mit Meldungen.',
        ],
        notes: [
            'Eine Testveranstaltung erscheint nie öffentlich, erzeugt keine Rechnungen und verschickt keine Mails. Aus ihr wird später keine echte: Für die echte Regatta duplizieren Sie mit dem Zweck „[[duplicateEvent.purpose.nextYear.label]]“ oder „[[duplicateEvent.purpose.custom.label]]“.',
            'Den Zeitplan einer echten Veranstaltung können Sie zusätzlich mit „[[operations.try]]“ durchspielen: Dabei ändert sich nichts am echten Stand.',
            'Ein Testsystem erkennen Sie an dem farbigen Band am oberen Rand. Dort können Daten jederzeit gelöscht werden – planen Sie dort keine echte Regatta.',
        ],
        keywords: 'testen üben probe sandbox übungsregatta testsystem ausprobieren spielwiese demo',
    },
    apps: {
        title: 'Apps ein- und ausschalten',
        summary: 'Welche Arbeitsbereiche eine Veranstaltung nutzt.',
        steps: [
            'Öffnen Sie [[apps.frame.settings]] › [[settings.sections.apps]].',
            'Schalten Sie ein, was die Veranstaltung braucht: [[apps.ids.referee.name]], [[apps.ids.timing.name]], [[apps.ids.boards.name]], [[apps.ids.speaker.name]], [[apps.ids.livestream.name]], [[apps.ids.helpers.name]], [[apps.ids.material.name]].',
            'Beim Abschalten von [[apps.ids.timing.name]], [[apps.ids.boards.name]] oder [[apps.ids.livestream.name]] fragt die App nach, wenn schon Geräte-Links daran hängen.',
        ],
        notes: [
            'Eine abgeschaltete App erscheint für niemanden mehr. Ihre Daten bleiben erhalten, ihre Geräte-Links ruhen.',
            'Das [[apps.ids.raceOffice.name]] und die Sicht der Vereine sind immer an.',
            'Die App [[apps.ids.helpers.name]] abzuschalten nimmt nur die Übersicht weg. Die Helfer-App bleibt erreichbar.',
        ],
        keywords: 'module aktivieren deaktivieren bereiche funktionen',
    },
    'publish-period': {
        title: 'Veröffentlichen und Meldezeitraum festlegen',
        summary:
            'Zwei getrennte Schalter: Wer sieht die Veranstaltung, und wann dürfen Vereine melden.',
        steps: [
            'Öffnen Sie [[apps.frame.settings]] › [[settings.sections.publication]] und schalten Sie „[[settings.setup.published.label]]“ ein, sobald Vereine und Öffentlichkeit die Veranstaltung sehen sollen.',
            'Öffnen Sie [[apps.frame.settings]] › [[settings.sections.registrations]] und tragen Sie unter „[[settings.raceOffice.registrationPeriod.label]]“ Beginn und Meldeschluss ein.',
            'Tragen Sie „[[settings.raceOffice.registrationPeriod.lateTo]]“ ein, wenn Sie Nachmeldungen zulassen. Welche Wettkämpfe Nachmeldungen annehmen, legen Sie am Wettkampf fest.',
            'Prüfen Sie die Zeile unter den Feldern: Sie fasst in einem Satz zusammen, was jetzt gilt.',
            'Öffnen Sie mit „[[settings.setup.published.link]]“ die öffentliche Seite und sehen Sie sie mit den Augen eines Vereins an.',
        ],
        notes: [
            'Ohne Beginn des Meldezeitraums bleibt die Meldung geschlossen, auch wenn die Veranstaltung veröffentlicht ist.',
            'Unveröffentlicht sehen die Veranstaltung nur angemeldete Konten mit einer Rolle an ihr.',
            'Unter „[[settings.raceOffice.requirements.label]]“ legen Sie fest, welche Nachweise Teilnehmende brauchen.',
        ],
        keywords:
            'meldefrist meldeschluss anmeldezeitraum sichtbar öffentlich publizieren nachmeldung frist',
    },
    'team-roles': {
        title: 'Team und Rollen',
        summary:
            'Wer an der Veranstaltung oder beim Ausrichter mitarbeitet – und mit welchen Rechten.',
        steps: [
            'Für eine einzelne Veranstaltung: Öffnen Sie [[apps.frame.settings]] › [[settings.sections.team]].',
            'Für alle Veranstaltungen des Ausrichters: Öffnen Sie „[[organizer.area.members]]“ im Bereich „[[organizer.area.title]]“.',
            'Wählen Sie „[[team.add]]“. Suchen Sie das Konto und wählen Sie die Rolle, zum Beispiel „[[job.TIMEKEEPER.name]]“ oder „[[job.JUDGE.name]]“.',
            'Hat die Person noch kein Konto, wählen Sie „[[team.invite]]“ und tragen Sie ihre E-Mail-Adresse ein. Sie bekommt einen Link.',
            'Bitten Sie die Person, sich vor dem Regattatag einmal anzumelden und ihren Arbeitsplatz zu öffnen.',
        ],
        notes: [
            'Eine Rolle an der Veranstaltung gilt nur dort. Eine Rolle beim Ausrichter gilt in allen seinen Veranstaltungen.',
            'Sie können nur Rollen vergeben, deren Rechte Sie selbst haben.',
            'Rolle wechseln heißt: die neue zuweisen, die alte entfernen.',
            'Veranstaltungen anlegen und löschen, Vorlagen und eigene Rollen ändern geht nur mit einer Rolle beim Ausrichter.',
        ],
        keywords: 'berechtigung rechte mitarbeiter benutzer einladen zuweisung zugriff personal',
    },
    competitions: {
        title: 'Wettkämpfe anlegen',
        summary: 'Die Rennen der Ausschreibung: Kennung, Name, Besetzung, Gebühren.',
        steps: [
            'Öffnen Sie [[apps.ids.raceOffice.name]] › [[apps.areas.planning]].',
            'Legen Sie einen Wettkampf an. Der Assistent „[[event.competition.setup.wizard.title]]“ führt durch [[event.competition.setup.wizard.basics]], [[event.competition.setup.wizard.crew]], [[event.competition.setup.wizard.options]] und [[event.competition.setup.wizard.format]].',
            'Vergeben Sie die Kennung: Das ist die Rennnummer der Ausschreibung. Der Name ist das, was Vereine lesen.',
            'Legen Sie die Besetzung fest: wie viele Personen welcher Rolle in einem Team starten.',
            'Prüfen Sie Gebühren und ob Nachmeldungen erlaubt sind („[[event.competition.lateRegistrationAllowed]]“).',
            'Prüfen Sie zum Schluss die Zusammenfassung und legen Sie den Wettkampf an.',
        ],
        notes: [
            'Kategorien, Gebühren und Teilnehmertypen kommen aus den Katalogen des Ausrichters („[[organizer.area.templatesOffice]]“). Sind sie leer, pflegt sie dort jemand mit einer Rolle beim Ausrichter.',
            'Viele Wettkämpfe auf einmal? Legen Sie einen an und nutzen Sie ihn als Muster für die nächsten.',
        ],
        keywords: 'rennen disziplin bootsklasse ausschreibung rennnummer kürzel kurzname anlegen',
    },
    rounds: {
        title: 'Runden planen',
        summary: 'Vorläufe, Hoffnungsläufe, Finale: wie viele Läufe es gibt und wer weiterkommt.',
        steps: [
            'Öffnen Sie den Wettkampf und dort den Reiter „[[event.competition.page.tabs.setup]]“.',
            'Wählen Sie eine Vorlage („[[event.competition.setup.template.select]]“) oder bauen Sie die Runden selbst.',
            'Passen alle Teams in einen Lauf, genügt ein Finale. Sonst legen Sie Vorläufe an und bestimmen, welche Plätze in die nächste Runde kommen.',
            'Prüfen Sie für jeden Platz der Folgerunde, woher er besetzt wird. Doppelte oder unerreichbare Plätze markiert die App.',
            'Speichern Sie die Rundenplanung.',
        ],
        notes: [
            'Die Rundenplanung ist nur der Plan. Die Läufe mit ihren Teams entstehen erst, wenn Sie im Reiter „[[event.competition.page.tabs.execution]]“ die Runde anlegen.',
            'Ein Freilos ist ein Lauf ohne Gegner: Das Team kommt ohne Rennen weiter.',
            'Wer nicht jedes Mal neu bauen will, legt Abläufe beim Ausrichter als Vorlage an.',
        ],
        keywords:
            'vorlauf hoffnungslauf finale halbfinale ko turnierbaum weiterkommen qualifikation setzen rundenstruktur setup',
    },
    schedule: {
        title: 'Zeitplan aufstellen',
        summary: 'Jeder Lauf bekommt einen Platz im Programm und eine Startzeit.',
        steps: [
            'Öffnen Sie [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]].',
            'Wählen Sie den Tag. Unter „[[event.schedule.unplanned]]“ stehen die Läufe, die noch keine Zeit haben.',
            'Legen Sie mit „[[event.schedule.addSlot]]“ Programmpunkte an und ordnen Sie ihnen Läufe zu. Auch Pausen sind Programmpunkte.',
            'Lassen Sie zwischen den Runden eines Wettkampfs genug Zeit zur Erholung und zum Bootswechsel.',
            'Spielen Sie den Tag mit „[[operations.try]]“ einmal durch. Dabei sehen Sie Überschneidungen, bevor sie am Steg auffallen.',
        ],
        notes: [
            'Läufe ohne Programmpunkt ruft die Automatik nie auf.',
            'Fehlt ein Lauf in der Liste, fehlt er in der Rundenplanung des Wettkampfs.',
            'Am Regattatag verschieben Sie mit „[[event.schedule.shift.title]]“ ganze Blöcke – siehe „Verzug am Regattatag“.',
        ],
        keywords:
            'programm startzeiten tagesplan ablaufplan slots programmpunkt generalprobe proben',
    },
    'timing-setup': {
        title: 'Zeitnahme einrichten',
        summary: 'Womit gestoppt wird, wo die Posten stehen und wie gestartet wird.',
        steps: [
            'Öffnen Sie [[apps.frame.settings]] und dort „[[settings.nav.workplaces.leitstand]]“. Der Arbeitsplatz öffnet in einem eigenen Fenster.',
            'Wählen Sie unter „[[timing.setup.part.basics]]“, womit die Veranstaltung gestoppt wird: mit der eigenen Zeitnahme oder mit dem angebundenen Dienst RaceClocker.',
            'Eigene Zeitnahme: Legen Sie unter „[[timing.setup.part.course]]“ die Posten an – Start, Zwischenzeiten, Ziel – in der Reihenfolge, in der die Boote sie passieren.',
            'Legen Sie unter „[[timing.setup.part.flows]]“ fest, wie gestartet wird und welche Töne dabei erklingen. Tippen Sie einen Schritt an, um ihn zu hören.',
            'Prüfen Sie unter „[[timing.setup.part.profiles]]“, welche Zeitnahme für welchen Wettkampf gilt.',
            'Schließen Sie das Einrichten mit „[[workplace.done]]“.',
        ],
        notes: [
            'Jede Änderung gilt sofort. Es gibt keinen Speichern-Knopf.',
            '„[[timing.setup.part.course]]“ und „[[timing.setup.part.flows]]“ gibt es nur mit der eigenen Zeitnahme.',
            'Die Meter einer Zwischenzeit gehören zum Wettkampf, nicht zum Posten: Derselbe Posten steht für die Langstrecke anders als für den Sprint.',
            'Mit RaceClocker: Prüfen Sie vor dem ersten Lauf, dass die Rennen dort angelegt und unter „[[timing.setup.part.basics]]“ zugeordnet sind.',
        ],
        keywords:
            'stoppuhr zeitmessung posten strecke kurs sequenz startsequenz töne raceclocker profil messstelle',
    },
    devices: {
        title: 'Geräte verbinden',
        summary:
            'Ein Handy oder Tablet an einen Posten bringen – ohne dass dort jemand ein Konto braucht.',
        steps: [
            'Öffnen Sie den Arbeitsplatz [[workplace.names.leitstand]] und dort den Reiter „[[timing.leitstand.tab.devices]]“.',
            'Wählen Sie am Posten „[[timing.station.share.action]]“.',
            'Wählen Sie, was das Gerät zeigen soll: „[[timing.station.share.target.capture]]“ zum Stoppen oder „[[timing.station.share.target.display]]“ für die Startanzeige.',
            'Scannen Sie den Code mit dem Gerät oder schicken Sie ihm den Link („[[timing.station.share.copy]]“).',
            'Öffnen Sie am Gerät die Erfassung und nehmen Sie eine Probezeit. Sie muss im [[workplace.names.leitstand]] ankommen.',
        ],
        notes: [
            'Der Link gilt für genau diesen Posten. Wer ihn hat, kann dort stoppen – geben Sie ihn nur an die Person am Posten.',
            'Ein Gerät, das einmal verbunden war, findet seinen Posten nach dem Neuladen wieder.',
            'Bildschirme für Boards und Szenen des Livestreams bekommen auf dieselbe Weise ihren eigenen Link.',
        ],
        keywords: 'handy tablet qr link teilen koppeln token verbinden smartphone gerätelink',
    },
    boards: {
        title: 'Boards für Bildschirme einrichten',
        summary: 'Anzeigen am Gelände: Läufe, Ergebnisse, Uhr und Hinweise.',
        steps: [
            'Öffnen Sie [[apps.ids.boards.name]] › [[apps.areas.boards]].',
            'Wählen Sie „[[event.boards.create]]“ und eine Vorlage, zum Beispiel „[[event.boards.template.dock.name]]“. Geben Sie dem Board einen Namen nach seinem Standort.',
            'Passen Sie die Kacheln an: Jede Kachel bekommt ihre eigene Position in der Laufreihenfolge oder einen anderen Inhalt. Legen Sie Spalten und Abfragetakt fest.',
            'Prüfen Sie das Board mit „[[event.boards.card.preview]]“ in voller Größe.',
            'Wählen Sie „[[event.boards.card.toScreen]]“ und öffnen Sie den Link am Bildschirm vor Ort. Der Bildschirm braucht kein Konto.',
        ],
        notes: [
            'Jedes Board hat seinen eigenen Link. Mit „[[event.boards.share.revoke.action]]“ wird ein Link ungültig.',
            'Boards zeigen nur freigegebene Ergebnisse.',
            'Ob Pausen auf öffentlichen Boards stehen, stellen Sie unter [[apps.frame.settings]] › [[settings.sections.displays]] ein.',
        ],
        keywords: 'anzeige bildschirm monitor fernseher tv kachel infoscreen anzeigetafel display',
    },
    livestream: {
        title: 'Livestream: Szenen und Regie',
        summary: 'Grafiken für den Stream einrichten, proben und am Regattatag fahren.',
        steps: [
            'Öffnen Sie [[apps.frame.settings]] und dort „[[settings.nav.workplaces.director]]“. Die [[workplace.names.director]] öffnet in einem eigenen Fenster.',
            'Legen Sie eine Szene an und platzieren Sie die Grafiken auf dem Raster über der Vorschau.',
            'Binden Sie die Szene in Ihrem Streaming-Programm als Browserquelle ein. Den Link gibt „[[event.stream.director.shareLink]]“ links in der Regie aus.',
            'Schalten Sie den „[[event.stream.director.trial.title]]“ ein und gehen Sie die Phasen eines Laufs durch: Startliste, Startsequenz, Rennen, Einlauf.',
            'Schalten Sie den „[[event.stream.director.trial.title]]“ vor der Übertragung wieder aus.',
        ],
        notes: [
            'Im „[[event.stream.director.trial.title]]“ zeigt die Bühne einen Demo-Lauf, keine echten Daten.',
            'Der Stream zeigt nur freigegebene Ergebnisse.',
        ],
        keywords:
            'stream übertragung video obs wirecast overlay grafik einblendung szene regie browserquelle probemodus',
    },
    helpers: {
        title: 'Helfer und Schichten planen',
        summary: 'Wer wann an welcher Stelle steht.',
        steps: [
            'Prüfen Sie beim Ausrichter unter „[[organizer.area.templatesHelpers]]“ die [[work.type.types]]: Aus ihnen entstehen Aufgaben und Schichten.',
            'Öffnen Sie in der Veranstaltung [[apps.ids.helpers.name]] › [[apps.areas.team]].',
            'Legen Sie im [[work.shift.plan]] Schichten an: Arbeitsart, Beginn, Ende, wie viele Personen mindestens und höchstens.',
            'Teilen Sie Personen ein. Legen Sie unter „[[task.tasks]]“ fest, was einmalig zu erledigen ist.',
            'Geben Sie den Helfern die Rolle für ihre Aufgabe, zum Beispiel „[[job.HELPER_CHECK_IN.name]]“ – unter [[apps.frame.settings]] › [[settings.sections.team]].',
        ],
        notes: [
            'Eingeteilte sehen ihre Schichten und Aufgaben in der Helfer-App unter „[[app.assignments.title]]“.',
            'Die [[work.type.types]] gehören dem Ausrichter und gelten für alle seine Veranstaltungen.',
        ],
        keywords: 'schichtplan dienstplan ehrenamt freiwillige aufgaben einteilung volunteers',
    },
    'material-event': {
        title: 'Material für die Regatta besorgen',
        summary: 'Als Ausrichter: Anbieter einladen, Bedarf melden und sehen, was zugesagt ist.',
        steps: [
            'Schalten Sie die App „[[apps.ids.material.name]]“ unter [[apps.frame.settings]] › [[settings.sections.apps]] ein.',
            'Öffnen Sie [[apps.frame.settings]] › [[settings.sections.providers]], wählen Sie den Anbieter und wählen Sie „[[event.material.invite]]“. Eine Nachricht können Sie mitgeben.',
            'Der Anbieter bekommt eine E-Mail und nimmt an oder lehnt ab. In der Liste steht sein Zustand: eingeladen, dabei oder abgelehnt.',
            'Steht der Anbieter nicht in der Auswahl, wählen Sie „[[material.parties.create.open]]“ und tragen Name und E-Mail-Adresse des Kontakts ein. Er bekommt einen Link und übernimmt den Anbieter mit seinem Konto.',
            'Öffnen Sie [[apps.frame.settings]] › [[settings.sections.offers]] und wählen Sie „[[material.parties.demand.add]]“: Materialart, gewünschte Anzahl, Notiz. Das geht schon, bevor der Anbieter geantwortet hat.',
            'Der Anbieter sagt zu – auch mit anderer Anzahl – oder lehnt ab. Sie bekommen eine E-Mail; an der Zeile steht etwa „zugesagt: 2 von 3 gewünschten“.',
            'Ab der Zusage können Vereine das Material bei der Meldung anfragen. Über die Anfragen entscheidet der Anbieter; unter [[apps.ids.material.name]] können auch Sie entscheiden und Stücke zuteilen.',
            'Fixieren Sie Meldungen erst, wenn die Anfragen entschieden sind.',
        ],
        notes: [
            'Einen abgelehnten Bedarf stellen Sie mit „[[material.parties.demand.askAgain]]“ neu, einen abgelehnten Anbieter laden Sie mit „[[material.parties.invitation.inviteAgain]]“ erneut ein.',
            'Einen zugesagten Bedarf können Sie zurückziehen, solange kein Verein dieses Material angefragt hat. Der Anbieter bekommt eine E-Mail.',
            'Was Sie statt des Anbieters entscheiden oder zuteilen, trägt den Hinweis „[[material.dashboard.decidedByOrganizer]]“ bzw. „[[material.dashboard.assignedByOrganizer]]“. Flotte und Schäden pflegt nur der Anbieter.',
            'Einen Anbieter, den Sie angelegt haben, vertreten Sie, bis der Kontakt ihn übernimmt: Sie legen Angebote und Stücke für ihn an. So lange sehen ihn nur Sie und die Plattform. Der Link gilt 14 Tage; Sie können ihn erneut senden oder zurückziehen.',
            'Fehlt eine Materialart in der Auswahl, legen Sie sie gleich im Dialog an.',
            'Die App schreibt für Leihmaterial keine Rechnungen. „[[material.dashboard.billingExport]]“ gibt die bestätigten Anfragen je Verein als CSV-Datei aus, mit Summe, wo das Angebot einen Betrag je Tag trägt.',
            'Beim Duplizieren reisen die Anbieter als neue Einladungen und ihre Angebote als Bedarf mit. E-Mails gehen dabei nicht hinaus.',
            'Mit der Regel „[[settings.raceOffice.teamNumbers.label]]“ bekommt ein Leihboot seine Bootsnummer als Meldungsnummer.',
        ],
        keywords:
            'leihboot boot leihen mieten verleih anbieter ausleihe zubehör bedarf einladen einladung zusage neuer anbieter anlegen materialart abrechnung export csv',
    },
    'material-answer': {
        title: 'Einladung und Bedarf beantworten',
        summary: 'Als Anbieter: zusagen, ob Sie dabei sind und was Sie stellen.',
        steps: [
            'Lädt ein Ausrichter Sie ein, bekommen Sie eine E-Mail. Öffnen Sie „[[navigation.titles.material]]“: Die Veranstaltung steht unter „[[material.parties.events.needsAnswer]]“.',
            'Wählen Sie „[[material.parties.invitation.accept]]“ oder „[[material.parties.invitation.decline]]“. Beim Ablehnen können Sie eine Notiz mitgeben.',
            'Nach der Annahme öffnen Sie die Veranstaltung und dort [[apps.frame.settings]] › [[settings.sections.offers]]. Dort steht, was der Ausrichter braucht.',
            'Wählen Sie je Bedarf „[[material.parties.decision.accept]]“: Anzahl, Preisangabe und Wechselzeit legen Sie fest. Die Anzahl darf vom Wunsch abweichen.',
            'Was Sie nicht stellen können, lehnen Sie mit einer Notiz ab. Der Ausrichter kann den Bedarf dann neu stellen.',
            'Mit „[[material.parties.offer.add]]“ bieten Sie zusätzlich an, wonach niemand gefragt hat.',
        ],
        notes: [
            'Hat ein Ausrichter Sie neu angelegt, bekommen Sie einen Link. Melden Sie sich an oder legen Sie ein Konto an und wählen Sie „[[material.claim.submit]]“. Danach pflegen Sie Flotte und Angebote selbst. Der Link gilt 14 Tage und einmal.',
            'Vor der Annahme sehen Vereine nichts von Ihnen, und Sie können weder zusagen noch Angebote anlegen.',
            'Lehnen Sie die Einladung ab, gilt auch der schon gemeldete Bedarf als abgelehnt. Die Veranstaltung verschwindet aus Ihrer Liste, bis der Ausrichter Sie erneut einlädt.',
            'Mit der Zusage können Vereine das Material bei der Meldung anfragen. Über jede Anfrage entscheiden Sie; auch der Ausrichter kann entscheiden und zuteilen, das steht dann dabei.',
            'Der Ausrichter kann einen zugesagten Bedarf zurückziehen, solange kein Verein angefragt hat. Sie bekommen dann eine E-Mail.',
        ],
        keywords:
            'einladung annehmen ablehnen zusagen bedarf angebot verleih anbieter anfrage ausrichter übernehmen link konto',
    },
    'club-account': {
        title: 'Als Verein ein Konto anlegen',
        summary: 'Der erste Schritt für jeden Verein, der melden will.',
        steps: [
            'Öffnen Sie die Startseite und wählen Sie „[[user.login.login]]“, dann „[[user.login.signUp.link]]“.',
            'Wählen Sie „[[user.registration.asClubRepresentative]]“ und tragen Sie Ihren Namen, Ihre E-Mail-Adresse und Ihren Verein ein.',
            'Bestätigen Sie den Link in der E-Mail, die Sie bekommen.',
            'Ein neuer Verein wird zuerst geprüft. Sie bekommen eine E-Mail, sobald er freigegeben ist.',
            'Melden Sie sich an. Sie sehen jetzt die veröffentlichten Veranstaltungen und Ihren Verein.',
        ],
        notes: [
            'Ihr Verein hat schon ein Konto? Dann kann die Person, die es führt, Sie einladen.',
            'Kommt keine E-Mail, sehen Sie im Spam-Ordner nach. Die Adresse muss genau stimmen.',
        ],
        keywords:
            'registrieren registrierung anmelden neues konto verein vereinsvertreter zugang account',
    },
    'club-people': {
        title: 'Personen des Vereins pflegen',
        summary: 'Athletinnen und Athleten einmal anlegen und in jeder Meldung wiederverwenden.',
        steps: [
            'Öffnen Sie „[[navigation.titles.myClub]]“.',
            'Legen Sie Personen einzeln an oder nutzen Sie „[[club.participant.import]]“ für eine Liste als CSV-Datei.',
            'Prüfen Sie Vorname, Nachname, Geburtsjahr und Geschlecht: Danach entscheidet sich, in welchen Wettkämpfen jemand starten darf.',
            'Tragen Sie eine E-Mail-Adresse ein, wenn die Person ihren eigenen Zeitplan im Konto sehen soll.',
        ],
        notes: [
            'Personen gehören Ihrem Verein, nicht einer Veranstaltung. Sie stehen bei der nächsten Meldung wieder bereit.',
            'Beim Import fragt der Dialog nach den Namen Ihrer Spalten und dem Trennzeichen der Datei.',
        ],
        keywords:
            'mitglieder personen athleten sportler teilnehmer importieren csv liste stammdaten',
    },
    'club-entry': {
        title: 'Als Verein melden',
        summary: 'Ihre Athletinnen und Athleten zu den Wettkämpfen einer Veranstaltung melden.',
        steps: [
            'Öffnen Sie die Veranstaltung. „[[apps.areas.clubRegistration]]“ zeigt in einem Satz, wo Ihre Meldung steht und bis wann Sie ändern können.',
            'Wählen Sie „[[event.registration.club.action.start]]“.',
            'Schritt 1 zeigt die Personen Ihres Vereins. Prüfen Sie die Angaben; fehlende Personen legen Sie dort mit „[[event.registration.addParticipant]]“ an.',
            'Schritt 2: Haken Sie je Person die Einzelwettkämpfe an, in denen sie startet.',
            'Schritt 3: Fügen Sie je Mannschaftswettkampf ein Team hinzu und wählen Sie die Besetzung. Das Feld nennt, wie viele Personen ins Boot gehören.',
            'Bietet die Veranstaltung Leihmaterial an, fragen Sie es je Team an.',
            'Prüfen Sie im letzten Schritt die Zusammenfassung mit dem Meldegeld und wählen Sie „[[event.registration.finish]]“. Erst dann ist die Meldung gespeichert.',
        ],
        notes: [
            'Bis zum Meldeschluss ändern Sie Ihre Meldung beliebig mit „[[event.registration.club.action.edit]]“. Was gemeldet ist, steht unter „[[event.registration.entries.title]]“ auf derselben Karte.',
            'Verlassen Sie den Assistenten vor dem Absenden, bewahrt dieses Gerät Ihre Eingaben zwei Wochen auf. Beim nächsten Öffnen bietet die App „[[event.registration.draft.resume]]“ an.',
            'Nach dem Meldeschluss sind gemeldete Teams verbindlich. Weitere Teams kosten das Nachmeldegeld, und nicht jeder Wettkampf nimmt Nachmeldungen an.',
            'Die Rechnung kommt per E-Mail an die Konten Ihres Vereins, sobald die Veranstaltung sie erstellt. In der Veranstaltung steht sie unter „[[invoice.invoices]]“: „[[invoice.download]]“ öffnet sie, daneben steht „[[invoice.payment.paid]]“ oder „[[invoice.payment.open]]“.',
            'Kurz vor und während der Veranstaltung zeigt dieselbe Karte unter „[[event.registration.raceDay.title]]“, wann Ihre Boote starten, mit welcher Startnummer, und danach ihre Ergebnisse.',
            'Der meldende Verein erscheint nirgends auf Listen. Gezeigt werden die Vereine der Personen im Boot.',
        ],
        keywords:
            'anmelden anmeldung meldung melden nennung nennen boot team mannschaft meldeformular',
    },
    'late-change': {
        title: 'Nachmelden, ummelden, abmelden',
        summary: 'Was nach dem Meldeschluss noch geht – und wer es darf.',
        steps: [
            'Nachmelden: Solange „[[settings.raceOffice.registrationPeriod.lateTo]]“ nicht erreicht ist, meldet der Verein selbst nach. Das geht nur in Wettkämpfen, die Nachmeldungen erlauben.',
            'Ummelden heißt: eine Person im Boot ersetzen. Öffnen Sie den Wettkampf, Reiter „[[event.competition.page.tabs.execution]]“, und wählen Sie „[[event.competition.execution.substitution.add.add]]“.',
            'Wählen Sie, wer aussteigt und wer einsteigt. Die Ummeldung gilt ab der Runde, für die Sie sie eintragen.',
            'Abmelden: Öffnen Sie den Wettkampf, Reiter „[[event.competition.page.tabs.registrations]]“, und wählen Sie am Team „[[event.competition.registration.deregister.deregister]]“. Tragen Sie den Grund ein.',
            'Prüfen Sie danach die Startliste des betroffenen Laufs.',
        ],
        notes: [
            'Solange eine Meldung noch änderbar ist, wird sie gelöscht statt abgemeldet. Abgemeldet wird erst danach.',
            'Ein abgemeldetes Boot bleibt in den Listen stehen, ohne Platz und am Ende. Es startet nicht. Den Grund sieht nur die Verwaltung.',
            'Gebühren bleiben bei einer Abmeldung bestehen.',
            'Eine Abmeldung nimmt man mit „[[event.competition.registration.deregister.revertDeregistration.revertDeregistration]]“ zurück, solange die Runde nicht weitergegangen ist.',
        ],
        keywords:
            'nachmeldung ummeldung abmeldung ersatz ersatzmann ersatzfrau tausch wechsel streichen zurückziehen ausfall krank dns',
    },
    'check-entries': {
        title: 'Meldungen und Nachweise prüfen',
        summary: 'Vor dem Fixieren: Sind die Teams vollständig, liegen die Nachweise vor?',
        steps: [
            'Öffnen Sie [[apps.ids.raceOffice.name]] › [[apps.areas.registrations]]. Die Ansicht „[[apps.views.registrations]]“ zeigt die Meldungen je Verein.',
            'Öffnen Sie einen Wettkampf und dort den Reiter „[[event.competition.page.tabs.teams]]“: Sie sehen je Team die Besetzung und offene Nachweise.',
            'Wechseln Sie in die Ansicht „[[apps.views.participants]]“. Der Pfeil neben „[[event.participantRequirement.checkUpload]]“ öffnet „[[event.participantRequirement.checkManuallyAction]]“: Dort wählen Sie den Nachweis und haken die Personen ab, für die er vorliegt.',
            'Klären Sie Lücken mit dem meldenden Verein. Seine Kontaktdaten stehen an der Meldung.',
        ],
        notes: [
            'Welche Nachweise verlangt werden, steht unter [[apps.frame.settings]] › [[settings.sections.registrations]] › „[[settings.raceOffice.requirements.label]]“.',
            'Helfer können Nachweise am Regattatag auch in der Helfer-App abhaken, wenn sie die Rolle „[[job.HELPER_REQUIREMENTS.name]]“ haben.',
            'Im [[quickJump.label]] öffnet „[[quickJump.teams]] 10“ die Besetzung von Rennen 10.',
        ],
        keywords:
            'kontrolle teilnahmebedingungen bedingungen lizenz attest nachweis besetzung crew',
    },
    finalize: {
        title: 'Meldungen fixieren und Meldungsnummern vergeben',
        summary: 'Der Schritt nach dem Meldeschluss: Jedes Team bekommt seine feste Nummer.',
        steps: [
            'Öffnen Sie [[apps.ids.raceOffice.name]] › [[apps.areas.registrations]].',
            'Prüfen Sie die Regel, die die App anzeigt: Entweder ist die Startnummer gleich der Meldungsnummer, oder die Startnummer richtet sich je Lauf nach der Setzposition.',
            'Wählen Sie „[[prepCheck.check]]“: Der erste Schritt zeigt, welche Wettkämpfe betroffen sind, der zweite fixiert mit „[[event.action.finalizeRegistrations.confirm.ok]]“.',
            'Kommen danach noch Nachmeldungen, zeigt die App einen Hinweis. Wählen Sie „[[event.action.finalizeRegistrations.refinalize]]“ und lassen Sie „[[event.action.finalizeRegistrations.keepTeamNumbers.keep]]“ angehakt.',
        ],
        notes: [
            'Erst nach dem Fixieren lassen sich Runden anlegen.',
            'Neu gemeldete Teams starten nicht, bevor Sie erneut fixiert haben.',
            'Teams, die schon in Läufen stehen, behalten ihre Nummer immer.',
            'Mit Leihmaterial: Lassen Sie den Anbieter zuerst alle Anfragen entscheiden. Sonst stimmen Bootsnummer und Meldungsnummer nur zufällig überein.',
        ],
        keywords:
            'fixierung festschreiben abschließen nummern vergeben bootsnummer meldungsnummer teamnummer sperren',
    },
    invoices: {
        title: 'Rechnungen erstellen und Zahlungen verbuchen',
        summary: 'Meldegebühren abrechnen – getrennt für Meldungen und Nachmeldungen.',
        steps: [
            'Prüfen Sie unter [[apps.frame.settings]] › [[settings.sections.cash]]: [[settings.raceOffice.bankAccount.label]], [[settings.raceOffice.contact.label]], [[settings.raceOffice.invoicePrefix.label]] und Zahlungsziele.',
            'Öffnen Sie nach dem Meldeschluss [[apps.ids.raceOffice.name]] › [[apps.areas.cash]].',
            'Wählen Sie „[[event.action.produceInvoices]]“ und dann, wofür: „[[invoice.produce.type.REGULAR]]“ oder „[[invoice.produce.type.LATE]]“.',
            'Die Rechnungen werden erstellt und per E-Mail an die Konten der Vereine verschickt. Das kann einige Minuten dauern.',
            'Geht eine Zahlung ein, wählen Sie an der Rechnung „[[invoice.action.setPaid]]“.',
        ],
        notes: [
            'Bankverbindung und Kontakt erbt die Veranstaltung vom Ausrichter, solange sie keine eigenen hat.',
            'Rechnungsnummern zählt der Ausrichter über alle seine Veranstaltungen fort.',
            'Erstellen Sie Rechnungen nicht zweimal, wenn die Verbindung abbricht: Laden Sie erst die Liste neu.',
        ],
        keywords:
            'rechnung gebühren meldegeld bezahlung zahlung kasse bank iban zahlungseingang mahnung',
    },
    'race-day': {
        title: 'Einen Lauf durch den Regattatag führen',
        summary: 'Aufrufen, Start erfassen, beenden – der Takt des Regattatags.',
        steps: [
            'Öffnen Sie [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]]. Das Band „[[event.raceDay.band.title]]“ oben zeigt, was in Vorbereitung ist, was läuft und was als Nächstes kommt.',
            'Vor der ersten Runde eines Wettkampfs: Öffnen Sie den Wettkampf, Reiter „[[event.competition.page.tabs.execution]]“, und legen Sie die Runde an. Erst dann gibt es Läufe mit Teams.',
            'Rufen Sie den Lauf mit „[[event.match.call.call]]“ auf. Er ist jetzt „In Vorbereitung“, und alle Anzeigen zeigen ihn.',
            'Wenn die Boote losfahren, wählen Sie „[[event.competition.execution.match.control.markStarted]]“. Mit eigener Zeitnahme setzt die Startsequenz den Start selbst.',
            'Wenn alle im Ziel sind und die Zeiten stimmen, wählen Sie „[[event.competition.execution.match.control.finish]]“.',
            'Ist die Automatik an, ruft das Beenden den nächsten Lauf auf. Sonst rufen Sie ihn von Hand auf.',
        ],
        notes: [
            'Der erste Lauf des Tages wird immer von Hand aufgerufen.',
            'Falscher Lauf aufgerufen? „[[event.match.call.uncall]]“ nimmt den Aufruf zurück.',
            'Zu früh beendet? „[[event.competition.execution.match.control.reopen]]“ macht das Beenden rückgängig.',
            'Die Automatik heißt in den Einstellungen „[[settings.raceOffice.chainProgression.label]]“.',
        ],
        keywords:
            'renntag wettkampftag durchführung aufruf aufrufen starten beenden ablauf steg aktivieren am start',
    },
    'referee-dashboard': {
        title: 'Das Schiedsrichter-Dashboard am Steg',
        summary:
            'Der laufende und der nächste Lauf auf einem Tablet – mit den Handgriffen, die am Steg anfallen.',
        steps: [
            'Öffnen Sie [[apps.ids.referee.name]] › [[apps.areas.dashboard]].',
            'Prüfen Sie beim nächsten Lauf die Aufstellung: Stimmen Boote, Startnummern und Besetzung mit dem überein, was am Steg liegt?',
            'Wählen Sie „[[event.liveDashboard.control.markStarted]]“, sobald der Lauf gestartet ist.',
            'Wählen Sie „[[event.liveDashboard.control.finish]]“, wenn alle im Ziel sind.',
            'Ist etwas strittig, setzen Sie den Lauf mit „[[event.liveDashboard.clarification.set]]“ in Klärung, statt den Betrieb anzuhalten.',
        ],
        notes: [
            'Oben steht, ob das Dashboard verbunden ist. Bei „[[event.liveDashboard.connection.offline]]“ zeigt es den letzten bekannten Stand.',
            'Fehlen beim Beenden noch Ergebnisse, warnt das Dashboard – und ruft trotzdem die nächsten Läufe auf.',
            'Wie streng Nachweise geprüft werden, steht unter [[apps.frame.settings]] › [[settings.sections.checks]].',
        ],
        keywords: 'schiri kampfrichter steg tablet startrichter zielrichter jury',
    },
    'timing-post': {
        title: 'Einen Zeitnahme-Posten besetzen',
        summary: 'Am Start, an der Zwischenzeit oder im Ziel Zeiten nehmen – mit dem Handy.',
        steps: [
            'Öffnen Sie den Link, den Sie von der Zeitnahme-Leitung bekommen haben, oder die Seite „[[workplace.names.stations]]“ und dort „[[timing.station.openCapture]]“.',
            'Prüfen Sie oben, dass der richtige Posten und der richtige Lauf angezeigt werden.',
            'Ist der Posten entschärft, halten Sie den Schalter eine Sekunde, um ihn scharf zu schalten.',
            'Tippen Sie auf das Boot, wenn es Ihre Linie quert. Erkennen Sie es nicht sicher, nehmen Sie die Zeit ohne Zuordnung und ordnen Sie sie danach zu.',
            'Achten Sie auf den Hinweis „noch nicht übertragen“: Solange er steht, hat das Gerät keine Verbindung. Die Zeiten gehen nicht verloren.',
        ],
        notes: [
            'Jede Zeit wird zuerst auf dem Gerät gesichert und dann gesendet. Ohne Netz sendet das Gerät nach, sobald es wieder verbunden ist. Schließen Sie die Seite bis dahin nicht.',
            'Lieber eine Zeit ohne Zuordnung als gar keine: Zuordnen kann die Leitung später, eine verpasste Zeit holt niemand zurück.',
            'Halten Sie das Gerät geladen und den Bildschirm an.',
        ],
        keywords:
            'stoppen zeit nehmen erfassung posten start ziel zwischenzeit handy scharf entschärft offline marke stempel',
    },
    'timing-control': {
        title: 'Den Leitstand der Zeitnahme bedienen',
        summary: 'Alle Posten im Blick, Zeiten prüfen, offizielle Zeiten festlegen.',
        steps: [
            'Öffnen Sie die App „[[apps.ids.timing.name]]“. Der Arbeitsplatz öffnet in einem eigenen Fenster.',
            'Der Reiter „[[timing.leitstand.tab.overview]]“ zeigt die Posten und ob ihre Geräte verbunden sind.',
            'Unter „[[timing.leitstand.tab.times]]“ laufen die genommenen Zeiten ein. Ordnen Sie Zeiten ohne Boot dem richtigen Boot zu.',
            'Unter „[[timing.leitstand.tab.results]]“ prüfen Sie je Lauf die Zeiten und tragen Strafzeiten ein.',
            'Unter „[[timing.leitstand.tab.devices]]“ öffnen und teilen Sie Posten.',
        ],
        notes: [
            'Das Zahnrad im Kopf des Arbeitsplatzes öffnet das Einrichten.',
            'Ein zweiter Klick auf die App holt das offene Fenster nach vorn, statt ein neues zu öffnen.',
            'Mit RaceClocker gibt es keine eigenen Posten. Die Ergebnisse holt die App von dort ab.',
        ],
        keywords:
            'leitstand zeitnahme leitung übersicht zeiten zuordnen offizielle zeit kontrollraum',
    },
    'enter-results': {
        title: 'Ergebnisse eintragen und korrigieren',
        summary: 'Wenn Zeiten von Hand kommen – oder eine Zeit nicht stimmt.',
        steps: [
            'Öffnen Sie den Wettkampf und dort den Reiter „[[event.competition.page.tabs.execution]]“.',
            'Wählen Sie am Lauf „[[event.competition.execution.results.enter]]“.',
            'Tragen Sie je Team Platz und Zeit ein. Wer nicht gestartet oder nicht angekommen ist, bekommt den passenden Vermerk statt einer Zeit.',
            'Eine Strafe tragen Sie mit Sekunden und Grund ein.',
            'Speichern Sie und prüfen Sie die Reihenfolge.',
        ],
        notes: [
            'Zeitstrafen werden nur ausgewiesen, nicht hinzugerechnet. Die eingetragene Zeit gilt so, wie sie dasteht – einschließlich Strafe.',
            'Unter „[[event.competition.execution.moreActions.label]]“ holen Sie Ergebnisse aus RaceClocker oder aus einer Datei.',
            'Jede Korrektur nimmt eine Freigabe des Ergebnisses zurück. Geben Sie danach erneut frei.',
            'Mit eigener Zeitnahme kommen die Zeiten aus dem [[workplace.names.leitstand]]. Von Hand tragen Sie nur ein, was dort fehlt.',
        ],
        keywords:
            'zeiten platz platzierung korrektur ändern falsch strafe strafzeit dns dnf dsq disqualifikation import',
    },
    clarification: {
        title: 'Klärung und Strafen',
        summary: 'Ein strittiger Lauf hält den Regattatag nicht auf.',
        steps: [
            'Setzen Sie den Lauf in Klärung: im Dashboard mit „[[event.liveDashboard.clarification.set]]“, im Wettkampf unter „[[event.competition.execution.moreActions.label]]“ mit „[[event.competition.execution.moreActions.setClarification]]“.',
            'Tragen Sie kurz ein, worum es geht.',
            'Der nächste Lauf geht weiter. Der strittige steht im Band „[[event.raceDay.band.title]]“ unter Klärung, sein Ergebnis gilt als vorläufig.',
            'Entscheiden Sie. Tragen Sie eine Strafe im Ergebnis ein oder korrigieren Sie Zeit und Platz.',
            'Wählen Sie „[[event.liveDashboard.clarification.resolve]]“.',
        ],
        notes: [
            'Ein Lauf in Klärung lässt sich nicht aufrufen und nicht neu starten.',
            'Hängt eine Folgerunde am Ergebnis, besetzen Sie sie erst nach der Klärung.',
        ],
        keywords: 'protest einspruch strittig streit vorläufig entscheidung jury strafe zeitstrafe',
    },
    release: {
        title: 'Ergebnisse freigeben',
        summary: 'Auf Wunsch wird ein Ergebnis erst öffentlich, wenn jemand es freigibt.',
        steps: [
            'Öffnen Sie [[apps.frame.settings]] › [[settings.sections.results]] und schalten Sie „[[settings.raceOffice.resultsRelease.label]]“ ein, wenn Ergebnisse vor der Veröffentlichung geprüft werden sollen.',
            'Nach einem Lauf: Öffnen Sie den Wettkampf, Reiter „[[event.competition.page.tabs.execution]]“, prüfen Sie Zeiten und Plätze.',
            'Wählen Sie „[[event.competition.execution.release.release]]“. Jetzt steht das Ergebnis auf der öffentlichen Seite, auf Boards und im Stream.',
            'Falsch freigegeben? „[[event.competition.execution.release.revoke]]“ nimmt das Ergebnis sofort wieder aus der Öffentlichkeit.',
        ],
        notes: [
            'Bis zur Freigabe steht öffentlich „[[results.resultPending]]“.',
            'Jede Korrektur nimmt die Freigabe zurück. Prüfen Sie und geben Sie erneut frei.',
            'Ist der Schalter aus, ist jedes Ergebnis öffentlich, sobald der Lauf beendet ist.',
            'Was beim Einschalten schon beendet war, gilt als freigegeben.',
        ],
        keywords:
            'veröffentlichen öffentlich freigabe ergebnis folgt sperren zurücknehmen publizieren',
    },
    'next-rounds': {
        title: 'Folgerunden anlegen',
        summary: 'Aus den Ergebnissen der Vorläufe wird die nächste Runde.',
        steps: [
            'Öffnen Sie den Wettkampf und dort den Reiter „[[event.competition.page.tabs.execution]]“.',
            'Sind alle Läufe der Runde beendet und haben Plätze, wählen Sie „[[event.competition.execution.nextRound.create]]“.',
            'Prüfen Sie die Startliste der neuen Runde: Wer ist weitergekommen, auf welchem Platz steht wer?',
            'Geht es nicht, nennt die App den Grund: meist fehlende Platzierungen, ein Lauf in Klärung oder nicht fixierte Meldungen.',
        ],
        notes: [
            'Mit „[[settings.raceOffice.followingRounds.label]]“ unter [[apps.frame.settings]] › [[settings.sections.raceDay]] legt die App die nächste Runde selbst an, sobald die Ergebnisse vollständig sind.',
            'Ein abgemeldetes Boot hinterlässt einen leeren Platz. Sein Gegner bekommt ein Freilos.',
            'Nach einer Korrektur in der Vorrunde: Löschen Sie die Folgerunde, solange sie keine Ergebnisse hat, und legen Sie sie neu an.',
        ],
        keywords: 'nächste runde finale halbfinale weiterkommen qualifiziert besetzen automatisch',
    },
    delay: {
        title: 'Verzug am Regattatag: Zeitplan anpassen und alle informieren',
        summary: 'Wenn der Plan nicht mehr stimmt.',
        steps: [
            'Öffnen Sie [[apps.ids.raceOffice.name]] › [[apps.areas.raceDay]] und wählen Sie „[[event.schedule.shift.title]]“.',
            'Wählen Sie den Programmpunkt, ab dem verschoben wird, und die Methode: alle folgenden um einige Minuten, nur einen Bereich, eine neue Startzeit setzen oder den Verzug bis zu einem späteren Punkt aufholen.',
            'Sehen Sie sich die „[[event.schedule.shift.preview]]“ an: alte und neue Zeiten stehen nebeneinander.',
            'Wählen Sie „[[event.schedule.shift.apply]]“.',
            'Wählen Sie „[[event.notice.action]]“ und schreiben Sie einen kurzen Hinweis. Er steht auf der öffentlichen Seite und auf den Boards.',
        ],
        notes: [
            'Bereits gestartete Läufe behalten ihre tatsächliche Startzeit.',
            'Ändern Sie nach der Vorschau das Formular, verlangt die App eine neue Vorschau.',
            'Athletinnen und Athleten sehen die geänderte Startzeit in „[[myEvent.tab]]“.',
            'Nehmen Sie den Hinweis mit „[[event.notice.remove]]“ wieder weg, wenn er nicht mehr gilt.',
        ],
        keywords:
            'verspätung verzögerung verschieben pause unterbrechung wetter durchsage mitteilung ansage hinweis',
    },
    speaker: {
        title: 'Das Sprecher-Board',
        summary: 'Aktueller Lauf, nächster Lauf, Startliste und Ergebnisse auf einem Bildschirm.',
        steps: [
            'Öffnen Sie die App „[[apps.ids.speaker.name]]“. Das Board öffnet in einem eigenen Fenster.',
            'Prüfen Sie oben die Verbindung: „[[speaker.connection.live]]“ heißt, der Stand kommt ohne Verzögerung.',
            'Wählen Sie links im Programm den Lauf, über den Sie sprechen – oder lassen Sie „[[speaker.dashboard.followingLive]]“ eingeschaltet, dann zeigt die Mitte von selbst den aktuellen Lauf. Sie sehen Teams, Vereine, Besetzung und – während des Rennens – die Zwischenstände.',
            'Passen Sie über das Zahnrad Größe und Farben an Ihren Bildschirm an. Die Wahl gilt nur auf diesem Gerät.',
        ],
        notes: [
            'Sie sehen Ergebnisse, sobald sie eingetragen sind – auch vor der Freigabe. Solche Ergebnisse sind gekennzeichnet. Sagen Sie sie als vorläufig an.',
            'Oben steht der nächste Lauf mit Uhrzeit und der Zeit bis dahin. Ist der Tag vorbei, steht dort, dass alle Läufe beendet sind.',
            'Das Sprecher-Board ändert nichts. Sie können nichts kaputt machen.',
        ],
        keywords: 'moderation moderator ansage kommentator durchsage sprecherin',
    },
    'helper-app': {
        title: 'Die Helfer-App: scannen und abhaken',
        summary: 'Check-in, Nachweise und Ausgabe mit dem Handy.',
        steps: [
            'Öffnen Sie die Helfer-App: in der Veranstaltung über [[apps.ids.helpers.name]] › [[apps.areas.helperApp]] oder direkt unter der Adresse, die Sie bekommen haben. Melden Sie sich an.',
            'Die App wählt die laufende Veranstaltung selbst. Mit nur einer Aufgabe stehen Sie sofort auf „[[app.scan.title]]“, sonst wählen Sie auf der Startseite „[[app.world.SCAN]]“.',
            'Erlauben Sie den Zugriff auf die Kamera und halten Sie den QR-Code des Bands ins Bild. Der Scan löst von selbst aus.',
            'Über der Kamera steht Ihre Aufgabe, etwa „[[app.mode.APP_COMPETITION_CHECK]]“. Wer mehrere Aufgaben hat, wird beim ersten Scan gefragt und wechselt später mit einem Tipp auf diese Zeile.',
            'Die App zeigt den Namen und den Zustand in Worten, etwa „[[app.checkin.stateIn]]“. Bestätigen Sie mit dem großen Knopf, oder gehen Sie mit „[[app.result.next]]“ weiter.',
            'Lässt sich ein Code nicht lesen, wählen Sie „[[app.scan.manual.open]]“ und tippen Sie die lange Kennung vom Band ab.',
        ],
        notes: [
            'Sie sehen nur, was zu Ihrer Rolle gehört.',
            'Das Fragezeichen oben rechts öffnet die Hilfe direkt in der App.',
            'Ohne Netz meldet die App „[[app.offline.title]]“. Scans gehen erst wieder mit Verbindung.',
            'Unter „[[app.assignments.title]]“ stehen Ihre Schichten und Aufgaben.',
            'Die App lässt sich auf dem Startbildschirm des Handys ablegen und öffnet dann wie jede andere App.',
        ],
        keywords:
            'qr scannen checkin check-in einchecken auschecken band armband handy pwa helfer ausgabe verpflegung',
    },
    'material-provider': {
        title: 'Als Anbieter: Anfragen, Zuteilung, Schäden',
        summary: 'Vom Angebot bis zum Boot am Steg.',
        steps: [
            'Pflegen Sie unter „[[apps.areas.fleet]]“ Ihre Materialarten und Stücke mit ihren Nummern.',
            'Nehmen Sie die Einladung der Veranstaltung an und sagen Sie unter [[apps.frame.settings]] › [[settings.sections.offers]] den gemeldeten Bedarf zu. Eigene Angebote legen Sie dort ebenfalls an.',
            'Öffnen Sie [[apps.ids.material.name]] › [[apps.areas.requests]] und entscheiden Sie jede Anfrage: bestätigen, auf die Warteliste setzen oder ablehnen.',
            'Schalten Sie „[[material.settings.requestsClosed]]“ ein, wenn nichts mehr dazukommen soll.',
            'Teilen Sie unter „[[apps.areas.assignment]]“ jedem bestätigten Team ein Stück zu. „[[material.assignment.assignByTeamNumber]]“ schlägt Stücke vor, deren Nummer zur Meldungsnummer passt.',
            'Erfassen Sie unter „[[apps.areas.damages]]“ Schäden am betroffenen Stück.',
            'Nach der Veranstaltung laden Sie mit „[[material.dashboard.billingExport]]“ die bestätigten Anfragen je Verein als CSV-Datei herunter.',
        ],
        notes: [
            'Summen rechnet der Export nur, wo das Angebot einen Betrag je Stück und Tag trägt: Anzahl mal Betrag mal Veranstaltungstage. Rechnungen schreiben Sie selbst.',
            'Der Ausrichter kann an seiner Veranstaltung ebenfalls entscheiden und zuteilen, etwa wenn Sie nicht erreichbar sind. Das steht dann an der Zeile.',
            'Niemand rückt von selbst von der Warteliste nach. Das entscheiden Sie.',
            'Fällt ein Stück aus, tragen Sie für den betroffenen Lauf eine „[[material.assignment.exception]]“ ein. Sie geht der Grundzuteilung vor.',
            'Zwei Zahlen nicht verwechseln: Die Meldungsnummer gilt für den ganzen Wettkampf, die Startnummer für einen Lauf.',
        ],
        keywords:
            'verleih flotte boote stück zuteilen warteliste schaden defekt reparatur anfrage bestätigen abrechnung export csv',
    },
    'results-certificates': {
        title: 'Ergebnisse, Urkunden und Listen',
        summary: 'Was nach dem letzten Lauf aus der App kommt.',
        steps: [
            'Öffnen Sie [[apps.ids.raceOffice.name]] › [[apps.areas.results]] und prüfen Sie, ob alle Läufe beendet und – wenn nötig – freigegeben sind.',
            'Öffnen Sie einen Wettkampf, Reiter „[[event.competition.page.tabs.places]]“: Dort steht die Rangliste, auch je Wertungskategorie.',
            'Wählen Sie „[[awardCertificate.download.button]]“. Legen Sie fest, bis zu welchem Platz und ob je Person oder je Boot.',
            'Nur bei einer Challenge: Nach ihrem Ende verschicken Sie Teilnahmeurkunden unter [[apps.areas.results]] mit „[[event.action.sendCertificates]]“ per E-Mail. Bei einer Regatta gibt es diesen Knopf nicht.',
            'Prüfen Sie zum Schluss die öffentliche Ergebnisseite so, wie Zuschauer sie sehen.',
        ],
        notes: [
            'Vorlagen für Urkunden und Listen stehen unter [[apps.frame.settings]] › [[settings.sections.results]] › „[[settings.raceOffice.templates.label]]“. Sie gehören dem Ausrichter.',
            'Drucken Sie eine Urkunde zur Probe, bevor Sie alle drucken. Auf vorgedrucktem Papier lassen Sie das Design weg.',
            'Prüfen Sie die Schreibweise der Namen vor dem Druck: Sie kommt aus den Personen der Vereine.',
        ],
        keywords:
            'urkunde siegerurkunde teilnahmeurkunde rangliste platzierung siegerehrung pdf export ergebnisliste drucken',
    },
    follow: {
        title: 'Ergebnisse und Live-Stand verfolgen',
        summary: 'Ohne Konto: was läuft, was kommt, wer gewonnen hat.',
        steps: [
            'Öffnen Sie auf der Startseite „[[landing.liveEventsLink]]“ und wählen Sie die Veranstaltung.',
            '„[[results.tabs.live]]“ zeigt, welcher Lauf gerade läuft und welche als Nächstes kommen.',
            '„[[results.tabs.schedule]]“ zeigt das Programm des Tages mit den Startzeiten.',
            '„[[results.tabs.results]]“ zeigt die Ergebnisse je Wettkampf.',
        ],
        notes: [
            'Steht bei einem Lauf „[[results.resultPending]]“, wird das Ergebnis noch geprüft.',
            'Die Seite aktualisiert sich selbst. Sie müssen nicht neu laden.',
            'Startzeiten können sich am Regattatag verschieben. Hinweise der Veranstaltung stehen oben auf der Seite.',
        ],
        keywords: 'zuschauer live ergebnisse zeitplan öffentlich verfolgen publikum eltern',
    },
    'my-event': {
        title: 'Mein Event: der eigene Zeitplan',
        summary: 'Für Athletinnen und Athleten: die eigenen Läufe, Startzeiten und Ergebnisse.',
        steps: [
            'Scannen Sie den Code auf Ihrem Teilnehmerband mit der Kamera Ihres Handys.',
            'Es öffnet sich „[[myEvent.tab]]“ mit Ihrem nächsten Lauf, allen weiteren Läufen und Ihren Ergebnissen.',
            'Unter „[[myEvent.requirements]]“ sehen Sie, ob noch ein Nachweis fehlt. Klären Sie das vor Ihrem ersten Lauf in der Meldestelle.',
            'Lassen Sie die Seite offen oder legen Sie sie als Lesezeichen ab. Ändert sich eine Startzeit, zeigt die Seite es an.',
        ],
        notes: [
            'Sie brauchen dafür kein Konto.',
            'Mit Konto geht es auch ohne Band: Hat Ihr Verein Ihren Eintrag mit Ihrem Konto verbunden, öffnen Sie „[[myEvent.tab]]“ aus Ihrem Konto unter „[[personLink.own.title]]“.',
            'Wer den Code hat, sieht Ihren Zeitplan. Geben Sie das Band nicht weiter.',
        ],
        keywords:
            'athlet sportler teilnehmer mein zeitplan startzeit qr band wann starte ich persönlich',
    },
    account: {
        title: 'Konto, Passwort, Sprache, Hell und Dunkel',
        summary: 'Alles, was nur Sie betrifft.',
        steps: [
            'Klicken Sie oben rechts auf das Personen-Symbol.',
            '„[[user.settings.profile]]“ öffnet Ihr Konto: Name, E-Mail-Adresse, Passwort und Ihre verbundenen Personen.',
            'Darunter wählen Sie die Darstellung: „[[displayMode.light]]“, „[[displayMode.dark]]“ oder „[[displayMode.system]]“. Die Wahl gilt in diesem Browser.',
            'Die Sprache wechseln Sie über das Sprach-Symbol in der Kopfleiste: Deutsch, Englisch oder Dänisch.',
            'Passwort vergessen? Wählen Sie auf der Anmeldeseite „[[user.login.forgotPassword]]“ und tragen Sie Ihre E-Mail-Adresse ein. Sie bekommen einen Link.',
        ],
        notes: [
            'Nach sechs Stunden ohne Aktivität endet die Anmeldung. Melden Sie sich neu an; Ihre gespeicherten Daten sind nicht verloren.',
            'Arbeitsplätze am Steg und an den Posten zeichnen immer hell, damit sie in der Sonne lesbar bleiben.',
            'Mit „[[user.settings.logout]]“ melden Sie sich ab. Tun Sie das an Geräten, die andere mitbenutzen.',
        ],
        keywords:
            'passwort kennwort vergessen zurücksetzen login anmelden abmelden profil sprache deutsch englisch dänisch dunkelmodus darkmode hell dunkel theme email',
    },
    'person-link': {
        title: 'Person und Konto verbinden',
        summary: 'Damit Athletinnen und Athleten ihren Zeitplan im eigenen Konto sehen.',
        steps: [
            'Als Verein: Öffnen Sie „[[navigation.titles.myClub]]“ und an der Person das Menü „[[personLink.club.menu]]“.',
            'Wählen Sie „[[personLink.club.invite]]“. Die Person bekommt eine E-Mail an die Adresse, die an ihr eingetragen ist. Fehlt die Adresse, führt „[[personLink.club.addEmail]]“ direkt zum Eintragen.',
            'Als eingeladene Person: Öffnen Sie den Link, melden Sie sich an oder legen Sie ein Konto an, und bestätigen Sie.',
            'Unter „[[user.settings.profile]]“ › „[[personLink.own.title]]“ steht jetzt Ihr Eintrag mit dem Weg zu „[[myEvent.tab]]“.',
        ],
        notes: [
            'Die Verbindung ist freiwillig und entsteht nur, wenn das angemeldete Konto sie bestätigt.',
            'Sie gibt keine weiteren Rechte. Sie öffnet nur „[[myEvent.tab]]“ ohne Code.',
            'Beide Seiten können die Verbindung jederzeit lösen. Der Eintrag im Verein bleibt bestehen.',
            'Der Verein sieht nur den Zustand: eingeladen, verbunden oder gelöst.',
        ],
        keywords: 'verknüpfen verknüpfung verbindung athletenkonto einladung eigener zugang',
    },
    'organizer-setup': {
        title: 'Den Ausrichter einrichten',
        summary: 'Einmal hinterlegen, was in allen Veranstaltungen gilt.',
        steps: [
            'Öffnen Sie außerhalb einer Veranstaltung den Bereich „[[organizer.area.title]]“.',
            '„[[organizer.area.master]]“: Name, Kurzadresse der Einstiegsseite, Absendername und Antwortadresse der E-Mails.',
            '„[[organizer.area.appearance]]“: Logo, Farben und Schrift. Sie gelten in den Veranstaltungen des Ausrichters und auf seiner Einstiegsseite.',
            '„[[organizer.area.templatesOffice]]“: Kataloge wie Kategorien, Gebühren und Teilnehmertypen, Vorlagen für Wettkämpfe, Dokumente und Urkunden, dazu Bankverbindung und Kontakt als Vorgabe.',
            '„[[organizer.area.mails]]“: die Texte der E-Mails, die an Vereine und Konten gehen.',
            '„[[organizer.area.members]]“: wer beim Ausrichter mitarbeitet, und eigene Rollen.',
        ],
        notes: [
            'Leere Felder heißen: wie die Plattform. Sie müssen nichts ausfüllen, was Sie nicht ändern wollen.',
            'Eine geänderte Kurzadresse bricht alte Links auf die Einstiegsseite.',
            'Arbeiten Sie für mehrere Ausrichter, wählen Sie oben in der Seitenleiste, für welchen Sie gerade arbeiten.',
            'Was eine Veranstaltung braucht, holt sie sich aus diesen Katalogen. Ändern Sie einen Katalog, wirkt das auf neue Auswahlen, nicht rückwirkend auf alte Wettkämpfe.',
        ],
        keywords:
            'veranstalter mandant stammdaten logo farben branding absender vorlagen kataloge gebühren kategorien mailvorlage',
    },
    platform: {
        title: 'Die Plattform betreiben',
        summary: 'Für Betreiber: Ausrichter anlegen, Konten und Vereine pflegen.',
        steps: [
            'Öffnen Sie außerhalb einer Veranstaltung den Bereich „[[platform.area]]“.',
            '„[[platform.organizers.title]]“: Mit „[[platform.organizers.create]]“ legen Sie einen Ausrichter an – leer oder mit kopierten Vorlagen – und setzen seine erste Leitung ein.',
            '„[[navigation.titles.users]]“: alle Konten der Plattform, Einladungen und ausstehende Registrierungen.',
            '„[[navigation.titles.clubs]]“: Vereine anlegen, freigeben und ihre Kurznamen pflegen.',
            '„[[navigation.titles.materialAdmin]]“: Anbieter von Leihmaterial anlegen und Konten zuordnen.',
            '„[[navigation.titles.administration]]“: das Erscheinungsbild und die Einstellungen der ganzen Plattform.',
        ],
        notes: [
            'Betreiber arbeiten in jeder Veranstaltung jedes Ausrichters.',
            'Mit „[[platform.assignments.demote.action]]“ binden Sie eine plattformweite Zuweisung an einen Ausrichter. Der letzte Betreiber lässt sich nicht herabstufen.',
            'Kein Ausrichter sieht die Daten eines anderen. Konten, Vereine, Personen und Anbieter teilen sich alle.',
        ],
        keywords:
            'admin administrator betreiber superadmin system installation mandanten veranstalter anlegen konten benutzer',
    },
}
