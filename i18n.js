// Language of the quizmaster and admin pages (NL or EN).
// The pages are written in Dutch; in English mode every Dutch text on screen is swapped for its English
// version as soon as it appears. User content (quiz texts, names) is marked with data-notr and left alone.

export let portalLang = localStorage.getItem('portalLang') ||
  ((navigator.language || 'nl').toLowerCase().startsWith('nl') ? 'nl' : 'en');

export function setPortalLang(l) {
  portalLang = l;
  localStorage.setItem('portalLang', l);
  document.documentElement.lang = l;
}

const EN = {
  // general / header
  '🍻 Quizmaster': '🍻 Quizmaster', 'Uitloggen': 'Log out', 'Welkom, quizmaster': 'Welcome, quizmaster',
  'Log in met je Google-account om je quizzen te beheren.': 'Log in with your Google account to manage your quizzes.',
  'Inloggen met Google': 'Log in with Google', 'Inloggen mislukt: ': 'Login failed: ',
  'We bewaren je naam, e-mailadres en wanneer je inlogt, zodat de beheerder de app kan onderhouden.': 'We store your name, email address and when you log in, so the administrator can maintain the app.',
  'Je account is geblokkeerd door de beheerder.': 'Your account has been blocked by the administrator.',
  '📺 Op de tv': '📺 On the TV', ' Bij schattingsvragen op de tv laten zien wie het dichtst bij zat': ' For estimate questions, show on the TV who was closest',
  'Hoeveel spelers een vraag goed hadden, zie je in tv-modus nooit. Dat houdt het spannend. Zonder tv-modus zie jij het wel.': "How many players got a question right is never shown in TV mode. That keeps it exciting. Outside TV mode you can still see it.",
  // v2: themes, sounds, podium
  '🎨 Thema': '🎨 Theme', 'Het thema kleurt de tv en de telefoons van de spelers. Je ziet het hier meteen.': "The theme colours the TV and the players' phones. You can see it here right away.",
  'Achtergrond ': 'Background ', 'Knoppen ': 'Buttons ', 'Emoji ': 'Emoji ', 'Tip: in Windows open je emoji met de Windows-toets + punt (.).': 'Tip: on Windows, open emoji with the Windows key + period (.).',
  ' 🔊 Geluiden (via de laptop of tv; tijdens de quiz zet je ze aan of uit met 🔊)': ' 🔊 Sounds (through the laptop or TV; during the quiz, turn them on or off with 🔊)',
  '🥁 Onthullen': '🥁 Reveal', 'Volgende ▶': 'Next ▶', '⏩ Alles tonen': '⏩ Show all', 'Geluid aan/uit': 'Sound on/off',
  '🎧 Geluiden testen': '🎧 Test sounds', '🔔 Nieuwe vraag': '🔔 New question', '⏱ Laatste 5 seconden': '⏱ Last 5 seconds', '⏰ Tijd om': "⏰ Time's up",
  '🥁 Antwoord': '🥁 Answer', '🎵 Einde ronde': '🎵 End of round', '🏮 Rode lantaarn': '🏮 Red lantern', '🥉 Podiumplek': '🥉 Podium place', '🏆 Winnaar': '🏆 Winner',
  // v3
  'Klik op ✏️ om een naam te veranderen of op ✕ om iemand te verwijderen.': 'Click ✏️ to change a name or ✕ to remove someone.',
  '🃏 Deze quiz heeft een joker. Voor elke ronde kiezen spelers of ze hem inzetten: dan tellen hun punten in die ronde dubbel. Eén keer per quiz.': '🃏 This quiz has a joker. Before each round, players choose whether to play it: their points in that round then count double. Once per quiz.',
  '🃏 Spelers kunnen nu op hun telefoon hun joker inzetten. Hun punten in deze ronde tellen dan dubbel.': '🃏 Players can now play their joker on their phone. Their points in this round then count double.',
  'Nog niemand heeft zijn joker ingezet.': 'Nobody has played their joker yet.',
  'Naam veranderen': 'Change name', 'Verwijderen': 'Remove', 'Waar': 'True', 'Niet waar': 'False',
  '📊 Gekozen antwoorden (alleen voor jou)': '📊 Answers chosen (only for you)', 'Nieuwe naam voor': 'New name for', 'Deze speler uit de quiz halen?': 'Remove this player from the quiz?',
  '🃏 Joker': '🃏 Joker', ' Spelen met een joker': ' Play with a joker',
  'Elke speler krijgt één joker per quiz. Voor het begin van een ronde kiest een speler op zijn telefoon of hij hem inzet: dan tellen zijn punten in die ronde dubbel. Op het rondescherm en op de tv zie je wie zijn joker heeft ingezet.': 'Every player gets one joker per quiz. Before a round starts, a player chooses on their phone whether to play it: their points in that round then count double. The round screen and the TV show who played their joker.',
  '🧪 Proefmodus': '🧪 Test mode',
  'Speel de quiz eerst zelf door met nep-spelers die vanzelf antwoorden. Zo zie je hoe alles werkt, tot en met het podium en de rode lantaarn. Een proefronde telt niet mee in het logboek. Je kunt ook zelf meedoen met je telefoon.': "Play through the quiz yourself first with fake players who answer by themselves. You'll see how everything works, right up to the podium and the red lantern. A test run doesn't count in the log. You can also join with your own phone.",
  'Aantal testspelers: ': 'Number of test players: ', '🧪 Start proefronde': '🧪 Start test run', '🧪 Proef': '🧪 Test',
  'Spelers zien de eenheid naast het invulvak. Bij "miljoen" vullen ze dus 49,6 in, niet 49600000.': 'Players see the unit next to the input box. With "million" they type 49.6, not 49600000.',
  // admin page
  '⚙️ Beheer': '⚙️ Admin', 'Beheerpagina': 'Admin page', 'Alleen voor de eigenaar van de app.': 'Only for the owner of the app.',
  'Geen toegang': 'No access', 'Deze pagina is alleen voor de beheerder. Ben jij de eigenaar? Maak jezelf dan één keer beheerder:': 'This page is only for the administrator. Are you the owner? Then make yourself administrator once:',
  'Open de ': 'Open the ', 'Firebase-console > Realtime Database': 'Firebase console > Realtime Database',
  'Ga met je muis op de bovenste regel staan (de link van je database) en klik op het plusje (+).': 'Hover over the top line (the link of your database) and click the plus (+).',
  'Vul bij Sleutel in: admins': 'Under Key, enter: admins',
  'Klik bij die nieuwe regel nog een keer op het plusje. Vul bij Sleutel je code hieronder in en bij Waarde: true': 'Click the plus on that new line once more. Under Key, enter your code below, and under Value: true',
  'Klik op Toevoegen en laad deze pagina opnieuw.': 'Click Add and reload this page.', 'Jouw code:': 'Your code:',
  'Laden mislukt': 'Loading failed', 'Heb je de nieuwe databaseregels al gepubliceerd? Zie de handleiding.': 'Have you published the new database rules yet? See the manual.',
  '💾 Opslag': '💾 Storage', '🔄 Vernieuwen': '🔄 Refresh', 'gebruikt van': 'used of', 'vrij': 'free',
  'Dit is een schatting. Het precieze getal zie je in de ': 'This is an estimate. You can see the exact number in the ',
  'Firebase-console onder Gebruik': 'Firebase console under Usage',
  'Quizmasters': 'Quizmasters', 'Quizzen': 'Quizzes', 'Gespeeld': 'Played', 'Open spellen': 'Open games',
  '👤 Quizmasters': '👤 Quizmasters', '📝 Quizzen': '📝 Quizzes', '🎮 Gespeelde spellen': '🎮 Played games', '🧹 Opruimen': '🧹 Clean up',
  'De balkjes laten per maand zien op hoeveel dagen iemand heeft ingelogd (laatste 12 maanden).': 'The bars show on how many days per month someone logged in (last 12 months).',
  'dag(en) ingelogd': 'day(s) logged in', '(onbekend)': '(unknown)', 'jij': 'you', 'geblokkeerd': 'blocked',
  'Eerste keer': 'First time', 'Laatst': 'Last', 'quiz(zen)': 'quiz(zes)', 'gespeeld': 'played',
  '✅ Deblokkeren': '✅ Unblock', '🚫 Blokkeren': '🚫 Block', '🗑️ Verwijderen': '🗑️ Delete', 'Nog niemand ingelogd.': 'Nobody has logged in yet.',
  'Quiz': 'Quiz', 'Maker': 'Maker', 'Gemaakt': 'Created', 'Aangepast': 'Changed', 'Grootte': 'Size', 'Nog geen quizzen.': 'No quizzes yet.',
  'Gespeelde spellen': 'Played games', 'Wanneer': 'When', 'Quizmaster': 'Quizmaster', 'Spelers': 'Players', 'Vragen': 'Questions', 'Uitgespeeld': 'Finished',
  'Er is nog niets gespeeld.': 'Nothing has been played yet.', 'Opruimen': 'Clean up',
  'Elk spel dat wordt gestart blijft in de database staan tot de quizmaster op "Quiz afsluiten" klikt. Vergeten spellen kun je hier weggooien. Quizzen zelf blijven gewoon bewaard.': 'Every game that is started stays in the database until the quizmaster clicks "Close quiz". You can remove forgotten games here. The quizzes themselves are kept.',
  'Spellen ouder dan 1 dag': 'Games older than 1 day', 'losse spelkopieën': 'loose game copies', 'Oude spellen weggooien?': 'Remove old games?',
  'Opgeruimd ✓': 'Cleaned up ✓', '🧹 Oude spellen weggooien': '🧹 Remove old games', 'Logregels ouder dan 1 jaar': 'Log lines older than 1 year',
  'Oude logregels weggooien?': 'Remove old log lines?', '🧹 Oude logregels weggooien': '🧹 Remove old log lines',
  'Deze quizmaster blokkeren? Diegene kan dan niet meer inloggen op de quizmasterpagina. Quizzen blijven bewaard.': 'Block this quizmaster? They can no longer log in to the quizmaster page. Quizzes are kept.',
  'Gedeblokkeerd ✓': 'Unblocked ✓', 'Geblokkeerd ✓': 'Blocked ✓',
  'Deze quizmaster en AL zijn of haar quizzen definitief verwijderen? Dit kan niet ongedaan worden gemaakt.': 'Permanently delete this quizmaster and ALL their quizzes? This cannot be undone.',
  'Verwijderd ✓': 'Deleted ✓', 'Quiz verwijderen?': 'Delete quiz?',
  // list
  'Mijn quizzen': 'My quizzes', '+ Nieuwe quiz': '+ New quiz', '✏️ Bewerken': '✏️ Edit', '🔗 Delen': '🔗 Share', '▶ Spelen': '▶ Play',
  'Je hebt nog geen quizzen. Maak er een met de knop hierboven.': "You don't have any quizzes yet. Create one with the button above.",
  'Back-up terugzetten': 'Restore a backup',
  'Heb je eerder een quiz als back-up opgeslagen? Kies het bestand om hem terug te zetten.': 'Saved a quiz as a backup before? Choose the file to restore it.',
  '📥 Quiz ontvangen': '📥 Receive a quiz',
  'Heeft iemand een quiz met je gedeeld? Vul de deelcode in, dan krijg je een eigen kopie die je kunt aanpassen.': 'Has someone shared a quiz with you? Enter the share code to get your own copy that you can edit.',
  'DEELCODE': 'SHARE CODE', 'Ophalen': 'Get quiz', 'Een deelcode heeft 6 tekens.': 'A share code has 6 characters.',
  'Deze deelcode bestaat niet. Kijk nog eens goed.': "This share code doesn't exist. Please check it.",
  'Ophalen mislukt: ': 'Could not get the quiz: ', 'Quiz teruggezet ✓': 'Quiz restored ✓',
  'Dit is geen back-upbestand van een hele quiz.': 'This is not a backup file of a whole quiz.',
  'Nieuwe quiz': 'New quiz', 'Naamloze quiz': 'Untitled quiz', 'Ronde 1': 'Round 1',
  // help
  '❓ Hoe werkt het?': '❓ How does it work?', 'Maak een quiz': 'Create a quiz',
  'Klik op "+ Nieuwe quiz". Een quiz bestaat uit rondes, bijvoorbeeld één ronde per onderwerp.': 'Click "+ New quiz". A quiz consists of rounds, for example one round per topic.',
  'Tik op "+ Nieuwe quiz". Een quiz bestaat uit rondes, bijvoorbeeld één ronde per onderwerp.': 'Tap "+ New quiz". A quiz consists of rounds, for example one round per topic.',
  'Vul de rondes met vragen': 'Fill the rounds with questions',
  'Typ zelf vragen (meerkeuze, waar/niet waar of een schatvraag), of laat Claude ze bedenken (zie hieronder). Kies per vraag de moeilijkheid; de punten gaan vanzelf mee.': 'Type your own questions (multiple choice, true/false or an estimate), or let Claude come up with them (see below). Choose a difficulty per question; the points follow automatically.',
  'Optioneel: andere talen': 'Optional: other languages',
  'Spreken niet alle gasten Nederlands? Vink bij "🌍 Andere talen voor spelers" een taal aan. Klik daarna op "⚡ Vertaal automatisch" (Chrome of Edge op een computer) of laat Claude vertalen (zie hieronder).': "Not all guests speak the quiz language? Tick a language under \"🌍 Other languages for players\". Then click \"⚡ Translate automatically\" (Chrome or Edge on a computer) or let Claude translate (see below).",
  'Spreken niet alle gasten Nederlands? Vink bij "🌍 Andere talen voor spelers" een taal aan. Laat Claude daarna de vragen vertalen (zie hieronder).': 'Not all guests speak the quiz language? Tick a language under "🌍 Other languages for players". Then let Claude translate the questions (see below).',
  'Spelen': 'Play',
  'Klik op "▶ Spelen", kies wanneer spelers hun score zien en open de quiz. Spelers scannen de QR-code of typen de code in op hun telefoon. Jij klikt steeds door naar het antwoord en de volgende vraag.': 'Click "▶ Play", choose when players see their score and open the quiz. Players scan the QR code or type the code on their phone. You click through to the answer and the next question.',
  'Tik op "▶ Spelen", kies wanneer spelers hun score zien en open de quiz. Spelers scannen de QR-code of typen de code in op hun telefoon. Jij tikt steeds door naar het antwoord en de volgende vraag.': 'Tap "▶ Play", choose when players see their score and open the quiz. Players scan the QR code or type the code on their phone. You tap through to the answer and the next question.',
  'Op de tv spelen': 'Playing on the TV',
  'Sluit je laptop met een HDMI-kabel aan op de tv, of cast het tabblad (Chrome: ⋮ > Casten; Windows: Windows-toets + K). Klik tijdens de quiz op "📺 Tv-modus" voor groot beeld. Met de spatiebalk ga je door naar de volgende stap.': 'Connect your laptop to the TV with an HDMI cable, or cast the tab (Chrome: ⋮ > Cast; Windows: Windows key + K). During the quiz, click "📺 TV mode" for a big screen. Press the space bar to go to the next step.',
  'Delen': 'Sharing',
  'Met "🔗 Delen" krijg je een code. Een andere quizmaster vult die hier in bij "Quiz ontvangen" en krijgt een eigen kopie.': 'With "🔗 Share" you get a code. Another quizmaster enters it here under "Receive a quiz" and gets their own copy.',
  '🤖 Werken met Claude (vragen bedenken en vertalen)': '🤖 Working with Claude (creating and translating questions)',
  'Claude is een AI-assistent die vragen voor je kan bedenken en vertalen. Je hebt alleen een ': 'Claude is an AI assistant that can create and translate questions for you. All you need is a ',
  'gratis account': 'free account', ' nodig op ': ' on ',
  ' (inloggen kan ook met je Google-account). De gratis versie heeft een daglimiet aan berichten, maar dat is ruim genoeg voor een quiz.': ' (you can log in with your Google account). The free version has a daily message limit, but that is plenty for a quiz.',
  'Klik': 'Click', 'Tik': 'Tap',
  ' in deze app op "📋 Kopieer opdracht" (bij ✨ Vragen laten voorstellen) of "📋 Kopieer vertaalopdracht" (bij 🌍 Andere talen).': ' in this app on "📋 Copy request" (under ✨ Suggest questions) or "📋 Copy translation request" (under 🌍 Other languages).',
  'Open ': 'Open ', 'de Claude-app of claude.ai': 'the Claude app or claude.ai',
  'houd je vinger in het berichtvak, tik op Plakken en verstuur': 'press and hold the message box, tap Paste and send',
  'plak met Ctrl + V en druk op Enter': 'paste with Ctrl + V and press Enter',
  'Claude antwoordt met een blok tekst dat begint met {. Klik op het kopieer-icoontje van dat blok.': 'Claude answers with a block of text that starts with {. Click the copy icon of that block.',
  'Claude antwoordt met een blok tekst dat begint met {. Tik op het kopieer-icoontje van dat blok.': 'Claude answers with a block of text that starts with {. Tap the copy icon of that block.',
  'Ga terug naar deze app, houd je vinger in het vak, tik op Plakken en tik op de knop eronder.': 'Go back to this app, press and hold the box, tap Paste and tap the button below it.',
  'Plak het terug in het vak in deze app (Ctrl + V) en klik op de knop eronder.': 'Paste it into the box in this app (Ctrl + V) and click the button below it.',
  'Tip: controleer de vragen altijd even. Claude doet zijn best om alleen kloppende feiten te gebruiken, maar een tweede blik kan geen kwaad.': 'Tip: always check the questions. Claude does its best to use only correct facts, but a second look never hurts.',
  // share modal
  '🔗 Quiz delen': '🔗 Share quiz', 'Geef deze deelcode aan een andere quizmaster:': 'Give this share code to another quizmaster:',
  'Die gaat naar de quizmasterpagina, logt in met Google en vult de code in bij "📥 Quiz ontvangen". Diegene krijgt een eigen kopie; jouw quiz blijft van jou.': 'They go to the quizmaster page, log in with Google and enter the code under "📥 Receive a quiz". They get their own copy; your quiz stays yours.',
  'Pas je de quiz later aan? Klik dan opnieuw op "Deel quiz", dan krijgt de code de nieuwste versie. Wie de quiz al had opgehaald, moet hem opnieuw ophalen.': 'Changing the quiz later? Click "Share quiz" again to update the code with the newest version. Anyone who already got the quiz needs to get it again.',
  '📋 Kopieer code': '📋 Copy code', 'Sluiten': 'Close', 'Code gekopieerd ✓': 'Code copied ✓', 'Kopiëren lukte niet': 'Copying failed', 'Delen mislukt: ': 'Sharing failed: ',
  // editor
  '← Terug naar mijn quizzen': '← Back to my quizzes', '🔗 Deel quiz': '🔗 Share quiz', 'Naam van de quiz': 'Quiz name',
  'Alles wordt automatisch opgeslagen. Je kunt deze pagina gewoon sluiten.': 'Everything is saved automatically. You can simply close this page.',
  'Opgeslagen ✓': 'Saved ✓', 'Opslaan…': 'Saving…', 'Opslaan mislukt: ': 'Saving failed: ',
  '+ Ronde toevoegen': '+ Add round', '💾 Back-up downloaden': '💾 Download backup', '🗑 Quiz verwijderen': '🗑 Delete quiz',
  'Onderwerp / naam van de ronde': 'Topic / name of the round', 'Bijv. "De vishobby van oom Kees"': 'E.g. "Uncle Bob\'s fishing hobby"',
  'Omhoog': 'Move up', 'Omlaag': 'Move down', 'Ronde verwijderen': 'Delete round', 'Vraag verwijderen': 'Delete question', 'Optie weghalen': 'Remove option',
  'Deze ronde heeft nog geen vragen. Voeg hieronder zelf een vraag toe, of laat Claude vragen voorstellen.': 'This round has no questions yet. Add a question below, or let Claude suggest questions.',
  '✨ Vragen laten voorstellen / importeren': '✨ Suggest / import questions',
  '+ 🔘 Meerkeuze': '+ 🔘 Multiple choice', '+ ✔️ Waar / niet waar': '+ ✔️ True / false', '+ 🔢 Schatvraag': '+ 🔢 Estimate',
  'Meerkeuze': 'Multiple choice', 'Waar / niet waar': 'True / false', 'Schatvraag (dichtstbij wint)': 'Estimate (closest wins)',
  'Spelers kiezen uit 2 tot 6 antwoorden.': 'Players choose from 2 to 6 answers.', 'Spelers kiezen waar of niet waar.': 'Players choose true or false.',
  'Spelers typen een getal. Wie het dichtst bij het juiste antwoord zit, krijgt de punten.': 'Players type a number. Whoever is closest to the correct answer gets the points.',
  'Makkelijk': 'Easy', 'Gemiddeld': 'Medium', 'Moeilijk': 'Hard', 'Niemand weet dit': 'Nobody knows this',
  'Punten ': 'Points ', ' sec': ' sec',
  'Hoeveel punten een goed antwoord oplevert. Wordt automatisch ingevuld bij het kiezen van de moeilijkheid, maar je mag het aanpassen.': 'How many points a correct answer gives. Filled in automatically when you choose the difficulty, but you can change it.',
  'Alleen als je bij het spelen een timer kiest. Leeg = de standaardtijd die je bij het starten kiest.': 'Only if you choose a timer when playing. Empty = the default time you choose when starting.',
  'Typ hier de vraag…': 'Type the question here…', 'Antwoordopties (zet het rondje bij het goede antwoord):': 'Answer options (select the circle next to the correct answer):',
  '+ optie': '+ option', ' Waar': ' True', ' Niet waar': ' False', 'Juiste antwoord (getal)': 'Correct answer (number)', 'Eenheid (mag leeg)': 'Unit (optional)',
  'bijv. km, jaar, kg': 'e.g. km, years, kg', 'Uitleg of "wist je dat…" (wordt getoond na het antwoord)': 'Explanation or "did you know…" (shown after the answer)',
  // translations card
  '🌍 Andere talen voor spelers': '🌍 Other languages for players', ' · alleen Nederlands': ' · quiz language only',
  'Spelers kiezen op hun telefoon hun taal. Vink aan welke talen je wilt aanbieden.': 'Players choose their language on their phone. Tick the languages you want to offer.',
  'Taal van deze quiz: ': 'Language of this quiz: ',
  'Ontbrekende vertalingen ziet de speler in het Nederlands. Pas je later een vraag aan, dan moet die opnieuw vertaald worden.': 'Players see missing translations in the quiz language. If you change a question later, it needs to be translated again.',
  '⚡ Vertaal automatisch': '⚡ Translate automatically', ' Gratis, direct in je browser (Chrome of Edge op een computer).': ' Free, right in your browser (Chrome or Edge on a computer).',
  'Vertalen met Claude': 'Translate with Claude', ' (beste kwaliteit)': ' (best quality)',
  ' (gratis account is genoeg), ': ' (a free account is enough), ', ' (een gratis account is genoeg), ': ' (a free account is enough), ',
  ' op "Kopieer vertaalopdracht".': ' on "Copy translation request".',
  'Kopieer het antwoord van Claude, plak het in het vak hieronder en klik op "Vertalingen toevoegen".': 'Copy Claude\'s answer, paste it into the box below and click "Add translations".',
  '📋 Kopieer vertaalopdracht': '📋 Copy translation request', 'Plak hier het antwoord van Claude (het JSON-blok)…': "Paste Claude's answer here (the JSON block)…",
  'Vertalingen toevoegen': 'Add translations', 'Alles is al vertaald ✓': 'Everything is already translated ✓',
  'Vertaalopdracht gekopieerd. Plak hem in een gesprek met Claude.': 'Translation request copied. Paste it into a chat with Claude.',
  'Kopiëren lukte niet; de opdracht staat in het vak hieronder.': 'Copying failed; the request is in the box below.',
  'Automatisch vertalen lukte niet: ': 'Automatic translation failed: ',
  // suggest modal
  'Je kunt Claude (een gratis AI-assistent) vragen laten bedenken. Vul hieronder in waarover, kopieer de opdracht en plak het antwoord terug.': 'Claude (a free AI assistant) can come up with questions. Fill in the topic below, copy the request and paste the answer back.',
  '1. Opdracht voor Claude maken': '1. Create a request for Claude', 'Onderwerp': 'Topic', 'Bijv. "Formule 1 in de jaren 90"': 'E.g. "Formula 1 in the 90s"',
  'Aantal vragen': 'Number of questions', 'Moeilijkheid': 'Difficulty', 'Vraagvorm': 'Question type', 'Mix van alles': 'Mix of everything',
  'Mix van vraagvormen': 'Mix of question types', 'Alleen meerkeuze': 'Multiple choice only', 'Alleen waar / niet waar': 'True / false only', 'Alleen schatvragen': 'Estimates only',
  '📋 Kopieer opdracht': '📋 Copy request', 'Opdracht gekopieerd. Plak hem in een gesprek met Claude.': 'Request copied. Paste it into a chat with Claude.',
  '. Kopieer daarna het antwoord van Claude (het blok dat begint met {) en plak het hieronder.': ". Then copy Claude's answer (the block that starts with {) and paste it below.",
  '2. Antwoord van Claude importeren': "2. Import Claude's answer", 'Vragen toevoegen aan deze ronde': 'Add questions to this round',
  'Dit is een back-up van een hele quiz. Gebruik "Back-up terugzetten" op de startpagina.': 'This is a backup of a whole quiz. Use "Restore a backup" on the start page.',
  'Geen vragen gevonden.': 'No questions found.',
  // start screen
  '← Terug': '← Back', 'Nog even nakijken:': 'Please check:', 'Wanneer zien spelers de score?': 'When do players see the score?',
  'Na elke vraag': 'After every question', 'Na elke ronde': 'After every round', 'Alleen aan het einde': 'Only at the end',
  'Welke score zien ze?': 'Which score do they see?', 'Iedereen ziet alleen zijn eigen score': 'Everyone sees only their own score', 'Iedereen ziet de hele stand': 'Everyone sees the full standings',
  '⏱ Tijd per vraag': '⏱ Time per question', 'Geen timer: jij bepaalt het tempo': 'No timer: you set the pace',
  'Timer: als de tijd om is, gaan de antwoorden op slot. Jij klikt zelf verder.': "Timer: when time's up, answers are locked. You click to continue.",
  'Timer: als de tijd om is, verschijnt het antwoord en gaat de quiz vanzelf door': "Timer: when time's up, the answer appears and the quiz continues by itself",
  'Standaard aantal seconden per vraag: ': 'Default seconds per question: ',
  'Aan het einde ziet iedereen altijd het podium. Jij kunt tijdens de quiz altijd stiekem de stand bekijken.': 'At the end everyone always sees the podium. During the quiz you can always secretly check the standings.',
  'Na het openen krijg je een code en een QR-code. Zet dat scherm op de tv of laat het zien, dan kunnen spelers meedoen.': 'After opening you get a code and a QR code. Put that screen on the TV or show it, so players can join.',
  'Quiz openen voor spelers': 'Open quiz for players', 'De quiz heeft nog geen vragen.': 'The quiz has no questions yet.',
  // game
  'Quiz afsluiten': 'Close quiz', 'Quiz afsluiten? Spelers worden eruit gegooid.': 'Close the quiz? Players will be removed.',
  '📱 Scan de QR-code met je telefooncamera': '📱 Scan the QR code with your phone camera', 'of ga naar': 'or go to', 'en vul deze code in:': 'and enter this code:',
  'Start de quiz': 'Start the quiz', 'Toon het antwoord': 'Show the answer', 'Waar of niet waar?': 'True or false?',
  '⏰ De tijd is om! De antwoorden staan op slot.': "⏰ Time's up! Answers are locked.", 'Het juiste antwoord': 'The correct answer',
  'Tussenstand': 'Standings', 'Volgende vraag →': 'Next question →', 'Einde van de ronde': 'End of the round', 'Gaat vanzelf verder over ': 'Continuing automatically in ',
  '⏸ Wacht even': '⏸ Hold on', 'De stand blijft geheim tot het einde 🤫': 'The standings stay secret until the end 🤫',
  'Spelers zien nu hun eigen score op hun telefoon.': 'Players now see their own score on their phone.', '🏆 Naar de uitslag': '🏆 To the results',
  '🏁 Eindstand': '🏁 Final standings', 'Eindstand': 'Final standings', '👀 Stand bekijken (alleen voor jou)': '👀 View standings (only for you)', 'Verberg stand': 'Hide standings',
  '📺 Tv-modus': '📺 TV mode', '✕ Tv-modus uit': '✕ Exit TV mode', '👥 Wie heeft geantwoord?': '👥 Who has answered?',
  '✅ Iedereen heeft geantwoord!': '✅ Everyone has answered!', 'nog niet': 'not yet', 'geantwoord': 'answered',
  'Tip: druk op de spatiebalk om door te gaan.': 'Tip: press the space bar to continue.',
  '📺 Tip: speel op de tv voor de beste sfeer. Sluit je laptop aan met een HDMI-kabel of cast het tabblad, en klik tijdens de quiz op "📺 Tv-modus".': '📺 Tip: play on the TV for the best atmosphere. Connect your laptop with an HDMI cable or cast the tab, and click "📺 TV mode" during the quiz.',
  'pnt': 'pts', 'Rode lantaarn': 'Red lantern', 'Goed': 'Correct', 'Exact goed': 'Spot on', 'Dichtstbij': 'Closest', 'niemand': 'nobody',
  '📋 Alle vragen en antwoorden': '📋 All questions and answers', 'Jij zei': 'You said', '(geen antwoord)': '(no answer)',
  'Waar': 'True', 'Niet waar': 'False', 'Nederlands': 'Dutch', '(geen naam)': '(no name)',
  'Ik vind geen JSON in de geplakte tekst.': "I can't find any JSON in the pasted text.",
  'De tekst is geen geldige JSON. Plak het hele blok, van de eerste { tot de laatste }.': 'The text is not valid JSON. Paste the whole block, from the first { to the last }.',
  'Ik herken het formaat niet. Verwacht: { "ronde": "...", "vragen": [ ... ] }': 'I don\'t recognise the format. Expected: { "round": "...", "questions": [ ... ] }',
  'Geen vertalingen gevonden in de geplakte tekst.': 'No translations found in the pasted text.',
};

const PATTERNS = [
  [/^Ronde (\d+) van (\d+)$/, 'Round $1 of $2'],
  [/^(\d+) vragen · maximaal (\S+) punten$/, '$1 questions · up to $2 points'],
  [/^⚠️ Je rondes verschillen veel in punten \(van (\d+) tot (\d+)\)\. Speel je met een joker, dan is een grote ronde veel meer waard\.$/, '⚠️ Your rounds differ a lot in points (from $1 to $2). If you play with a joker, a big round is worth much more.'],
  [/^⚠️ Je rondes verschillen veel in punten \(van (\d+) tot (\d+)\)\. Met een joker is een grote ronde dan veel meer waard\. Spelers zien op het rondescherm hoeveel punten er te verdienen zijn\.$/, '⚠️ Your rounds differ a lot in points (from $1 to $2). With a joker, a big round is worth much more. Players see on the round screen how many points can be earned.'],
  [/^🎨 Thema: (.*)\. Kies een ander thema in de editor\.$/s, '🎨 Theme: $1. Choose another theme in the editor.'],
  [/^Ronde (\d+)$/, 'Round $1'], [/^Vraag (\d+)$/, 'Question $1'], [/^Optie ([A-F])$/, 'Option $1'],
  [/^Ronde (\d+): (.*)$/s, 'Round $1: $2'], [/^Ronde (\d+) · (.*)$/s, 'Round $1 · $2'],
  [/^(.*) · Vraag (\d+)\/(\d+)$/s, '$1 · Question $2/$3'], [/^Einde van ronde (\d+)$/, 'End of round $1'],
  [/^Start ronde (\d+): (.*)$/s, 'Start round $1: $2'], [/^Start ronde (\d+)$/, 'Start round $1'],
  [/^Na ronde (\d+), vraag (\d+)$/, 'After round $1, question $2'], [/^Na ronde (\d+)$/, 'After round $1'],
  [/^(\d+) ronde\(s\), (\d+) vragen$/, '$1 round(s), $2 questions'],
  [/^(\d+) ronde\(s\) · (\d+) vragen · maximaal (\d+) punten te verdienen$/, '$1 round(s) · $2 questions · up to $3 points to earn'],
  [/^(\d+) speler\(s\)$/, '$1 player(s)'], [/^(\d+) van (\d+) spelers hebben geantwoord$/, '$1 of $2 players have answered'],
  [/^(\d+) van (\d+) hadden het goed$/, '$1 of $2 got it right'], [/^(Exact goed|Dichtstbij): (.*)$/s, (m, a, b) => `${a === 'Exact goed' ? 'Spot on' : 'Closest'}: ${b === 'niemand' ? 'nobody' : b}`],
  [/^Goed: (.*)$/s, 'Correct: $1'], [/^(.*): (\d+) van (\d+) vragen vertaald( ✓)?$/s, (m, l, a, b, ok) => `${tr(l)}: ${a} of ${b} questions translated${ok || ''}`],
  [/^(\d+) vertalingen toegevoegd ✓(.*)$/s, '$1 translations added ✓$2'], [/^(\d+) vragen toegevoegd\. Controleer ze even ✓$/, '$1 questions added. Please check them ✓'],
  [/^"(.*)" staat nu bij je quizzen ✓$/s, '"$1" is now in your quizzes ✓'], [/^✨ Vragen voor ronde (\d+)$/, '✨ Questions for round $1'],
  [/^⏳ Taalpakket (.*) downloaden: (\d+)%$/, '⏳ Downloading language pack $1: $2%'], [/^⏳ (.*) voorbereiden…$/, '⏳ Preparing $1…'],
  [/^⏳ (.*): (\d+) van (\d+)$/, '⏳ $1: $2 of $3'],
  [/^Een vraag met een eigen tijd \(⏱ in de editor\) gebruikt die tijd\. Bij "vanzelf door" blijft het antwoord (\d+) seconden in beeld\. Aan het einde van elke ronde wacht de quiz altijd op jou\.$/,
    'A question with its own time (⏱ in the editor) uses that time. With "continues by itself" the answer stays on screen for $1 seconds. At the end of each round the quiz always waits for you.'],
  [/^🎯 Schatvraag(.*?): exact goed = punten\. Heeft niemand het exact, dan krijgt wie het dichtstbij zit de punten \(bij gelijke afstand iedereen\)\.$/s,
    (m, u) => `🎯 Estimate${u.replace(' (in ', ' (in ')}: spot on = points. If nobody is exact, whoever is closest gets the points (ties all score).`],
  [/^Ronde (\d+), vraag (\d+): (.*)$/s, (m, a, b, rest) => `Round ${a}, question ${b}: ${tr(rest)}`],
  [/^Vraag (\d+): (.*)$/s, (m, a, rest) => `Question ${a}: ${tr(rest)}`],
  [/^de vraag is leeg\.$/, 'the question is empty.'], [/^vul minstens 2 antwoordopties in\.$/, 'fill in at least 2 answer options.'],
  [/^het goede antwoord is leeg\.$/, 'the correct answer is empty.'], [/^vul een getal in als antwoord\.$/, 'enter a number as the answer.'],
  [/^onbekend type "(.*)"\.$/, 'unknown type "$1".'], [/^het antwoord "(.*)" staat niet tussen de opties\.$/s, 'the answer "$1" is not one of the options.'],
  [/^antwoord moet "waar" of "niet waar" zijn\.$/, 'answer must be "true" or "false".'], [/^het antwoord "(.*)" is geen getal\.$/s, 'the answer "$1" is not a number.'],
  [/^Ronde (\d+) met (\d+) vragen verwijderen\?$/, 'Delete round $1 with $2 questions?'],
  [/^Quiz "(.*)" echt verwijderen\? Dit kan niet ongedaan worden\.$/s, 'Really delete quiz "$1"? This cannot be undone.'],
  [/^(.*) kan je browser niet; gebruik daarvoor Claude\.$/s, '$1: your browser can\'t do this; use Claude instead.'],
];

export function tr(s) {
  if (portalLang !== 'en' || typeof s !== 'string') return s;
  if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s];
  const trimmed = s.trim();
  if (trimmed !== s && Object.prototype.hasOwnProperty.call(EN, trimmed)) return s.replace(trimmed, EN[trimmed]);
  for (const [re, rep] of PATTERNS) if (re.test(s)) return s.replace(re, rep);
  return s;
}

const SKIP = new Set(['TEXTAREA', 'SCRIPT', 'STYLE', 'INPUT']);
function translateNode(node) {
  if (portalLang !== 'en') return;
  if (node.nodeType === 3) {
    const p = node.parentElement;
    if (!p || SKIP.has(p.tagName) || p.closest('[data-notr]')) return;
    const t = tr(node.nodeValue);
    if (t !== node.nodeValue) node.nodeValue = t;
    return;
  }
  if (node.nodeType !== 1 || node.closest('[data-notr]')) return;
  for (const a of ['placeholder', 'title', 'alt']) {
    if (node.hasAttribute(a)) { const v = node.getAttribute(a); const t = tr(v); if (t !== v) node.setAttribute(a, t); }
  }
  if (SKIP.has(node.tagName)) return;
  node.childNodes.forEach(translateNode);
}

export function startAutoTranslate() {
  document.documentElement.lang = portalLang;
  translateNode(document.body);
  new MutationObserver(muts => {
    if (portalLang !== 'en') return;
    for (const m of muts) {
      if (m.type === 'characterData') translateNode(m.target);
      else m.addedNodes.forEach(translateNode);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
}

// The NL/EN switch shown in the page header.
export function langSwitch(h, onChange) {
  return h('div', { class: 'portal-lang', 'data-notr': '' },
    ['nl', 'en'].map(l => h('button', { class: 'pill small' + (portalLang === l ? ' active' : ''), title: l === 'nl' ? 'Nederlands' : 'English',
      onclick: () => { if (portalLang === l) return; setPortalLang(l); onChange(); } }, l === 'nl' ? '🇳🇱 NL' : '🇬🇧 EN')));
}
