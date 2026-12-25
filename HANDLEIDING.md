# Handleiding: je pubquiz gratis online zetten

Dit doe je maar één keer. Reken op ongeveer 45 minuten. Je hebt nodig: een Google-account, een e-mailadres en de bestanden uit **pubquiz.zip**. Pak de zip eerst uit: rechtermuisknop, **Alles uitpakken**.

Je gebruikt twee gratis diensten:

* **Firebase** (van Google): bewaart je quizzen en de antwoorden van spelers, en zorgt voor het live meespelen.
* **GitHub Pages**: zet de webpagina online, op een gratis adres zoals `jouwnaam.github.io/pubquiz`.

Kom je ergens niet uit? Stuur een schermafbeelding in de chat, dan help ik je verder.

---

## Stap 1. Firebase-project maken (± 10 min)

1. Ga naar **https://console.firebase.google.com** en log in met je Google-account.
2. Klik op **Create a project** (of "Een project maken").
3. Geef het een naam, bijvoorbeeld `pubquiz`, en klik op **Continue**.
   Vraagt Firebase of je **Gemini** (AI-assistent) wilt aanzetten? Dat is niet nodig, je kunt het overslaan.
4. Google Analytics heb je niet nodig. Zet het uit en klik op **Create project**.
5. Wacht tot het project klaar is en klik op **Continue**.

## Stap 2. Database en inloggen aanzetten (± 10 min)

**Database**

1. Klik in het menu links op **Build** (of "Databases & Storage") en kies **Realtime Database**. Let op: dus *niet* Firestore.
2. Klik op **Create Database**.
3. Kies een locatie in Europa (bijvoorbeeld *Belgium (europe-west1)*) en klik op **Next**.
4. Kies **Start in locked mode** en klik op **Enable**.
5. Open bovenaan het tabblad **Rules**. Haal alle tekst die er staat weg en plak de volledige inhoud van het bestand `database.rules.json` erin. Klik daarna op **Publish**.

**Inloggen**

6. Klik in het menu links op **Build**, dan **Authentication**, dan **Get started**.
7. Klik onder "Sign-in providers" op **Google**, zet de schakelaar op **Enable**, kies je e-mailadres als support e-mail en klik op **Save**.
8. Klik op **Add new provider**, kies **Anonymous**, zet de schakelaar aan en klik op **Save**. Hiermee kunnen spelers meedoen zonder account.

## Stap 3. De koppeling invullen in `config.js` (± 5 min)

1. Klik linksboven op het tandwieltje ⚙️ en dan op **Project settings**.
2. Scroll naar "Your apps" en klik op het **`</>`**-icoon (Web).
3. Geef de app een naam, bijvoorbeeld `pubquiz`. Zet "Firebase Hosting" **niet** aan en klik op **Register app**.
4. Je ziet nu een stukje code met `const firebaseConfig = { ... }`. Daar heb je vijf regels uit nodig: `apiKey`, `authDomain`, `databaseURL`, `projectId` en `appId`.
   *Staat `databaseURL` er niet bij?* Dan vind je die bovenaan de pagina **Realtime Database**. Het adres eindigt op `firebasedatabase.app`.
5. Open `config.js` met Kladblok (rechtermuisknop, **Openen met**, **Kladblok**) en vul de vijf waarden in tussen de aanhalingstekens. Dat ziet er zo uit:

```js
export const firebaseConfig = {
  apiKey: "AIzaSy....",
  authDomain: "pubquiz-12345.firebaseapp.com",
  databaseURL: "https://pubquiz-12345-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "pubquiz-12345",
  appId: "1:1234567890:web:abcdef"
};
```

6. Sla het bestand op.

> Deze gegevens zijn niet geheim. Ze mogen gewoon op internet staan, want de beveiliging zit in de database-regels uit stap 2.

Liever niet zelf in de code werken? Plak die vijf regels dan in de chat, dan maak ik `config.js` voor je klaar.

## Stap 4. GitHub-account en de site online zetten (± 15 min)

1. Ga naar **https://github.com/signup** en maak een gratis account aan. Je gebruikersnaam komt straks in het webadres, dus kies iets korts.
2. Klik na het inloggen rechtsboven op **+** en dan **New repository**.
3. Vul bij "Repository name" `pubquiz` in. Kies **Public** (dat is nodig voor gratis GitHub Pages) en klik op **Create repository**.
4. Klik op de pagina die volgt op de link **uploading an existing file**.
5. Sleep **alle bestanden** uit de uitgepakte map naar het vak in je browser: `index.html`, `quizmaster.html`, `style.css`, `config.js`, `fb.js`, `logic.js`, `ui.js`, `quizmaster.js`, `speler.js`, `qrcode.js`, `database.rules.json` en dit bestand. Sleep de bestanden zelf, niet de map.
6. Klik onderaan op **Commit changes**.
7. Ga in je repository naar **Settings** (tabblad bovenaan) en klik links op **Pages**.
8. Kies onder "Build and deployment", bij **Source**, voor **Deploy from a branch**. Kies bij Branch **main** en **/ (root)** en klik op **Save**.
9. Wacht 1 à 2 minuten en ververs de pagina. Bovenaan verschijnt: *"Your site is live at https://JOUWNAAM.github.io/pubquiz/"*.

## Stap 5. GitHub-adres toestaan in Firebase (± 2 min)

Dit is nodig om met Google te kunnen inloggen op je site.

1. Ga terug naar Firebase, dan **Authentication**, en open het tabblad **Settings**.
2. Klik op **Authorized domains** en dan **Add domain**.
3. Vul `JOUWNAAM.github.io` in. Dus zonder `https://` en zonder `/pubquiz`. Klik op **Add**.

## Klaar! Zo gebruik je het

* **Jij (quizmaster):** ga naar `https://JOUWNAAM.github.io/pubquiz/quizmaster.html` en log in met Google. Bewaar deze link als bladwijzer.
* **Spelers:** gaan naar `https://JOUWNAAM.github.io/pubquiz/` en vullen de code van 4 tekens in die op jouw scherm staat.

Tip: zet tijdens de quiz het quizmasterscherm via je laptop op de tv. Iedereen ziet dan de vragen, het antwoord met de uitleg en aan het eind het podium.

## Later iets veranderen?

Heb ik een verbeterde versie van een bestand gemaakt? Ga dan in je repository naar **Add file**, **Upload files**, sleep het nieuwe bestand erin en klik op **Commit changes**. Na een minuut staat de nieuwe versie online.

## Wat kost het?

Niets. Het gratis Firebase-pakket ("Spark") laat tot 100 mensen tegelijk meespelen. Je hoeft nergens een betaalkaart in te vullen. Vraagt Firebase toch om te upgraden naar "Blaze", klik dan op annuleren: dat is niet nodig.

## Spelen met een timer

Bij **▶ Spelen** kies je onder **⏱ Tijd per vraag**:

* **Geen timer:** jij bepaalt het tempo.
* **Antwoorden op slot:** als de tijd om is, kan niemand meer antwoorden. Jij klikt zelf op "Toon het antwoord".
* **Vanzelf door:** als de tijd om is, verschijnt het antwoord 10 seconden en gaat de quiz door naar de volgende vraag. Met "⏸ Wacht even" houd je hem tegen. Aan het einde van een ronde wacht de quiz altijd op jou.

Een vraag een eigen tijd geven? Vul in de editor het vakje **⏱ sec** bij die vraag in.

Na de uitslag zien spelers onder het podium alle vragen met het goede antwoord, hun eigen antwoord en de uitleg.

## Een nieuwe versie van de app installeren

1. Pak de nieuwe pubquiz.zip uit.
2. Ga in GitHub naar je repository en klik op **Add file**, dan **Upload files**.
3. Sleep **alle** bestanden uit de uitgepakte map erin. Bestaande bestanden worden dan vervangen. Klik op **Commit changes**.
4. Is `database.rules.json` veranderd? Ga dan in Firebase naar **Realtime Database**, tabblad **Rules**, en vervang de tekst door de nieuwe inhoud van dat bestand. Klik op **Publish**.
5. Wacht een minuut en ververs de quizpagina met **Ctrl + F5**.

Je quizzen blijven gewoon bestaan, want die staan in Firebase.

## Quiz delen met een andere quizmaster

1. Open je quiz en klik bovenaan op **🔗 Deel quiz**. Je krijgt een deelcode van 6 tekens.
2. De ander gaat naar de quizmasterpagina, logt in met Google en vult de code in bij **📥 Quiz ontvangen**.
3. Die persoon krijgt een eigen kopie. Wat hij of zij aanpast, verandert niets aan jouw quiz.

## Andere talen voor spelers

1. Open in de quizmaster je quiz en klap **🌍 Andere talen voor spelers** open.
2. Vink de talen aan die je wilt aanbieden, bijvoorbeeld English.
3. **Snelste manier:** gebruik je Chrome of Edge op een computer? Klik dan op **⚡ Vertaal automatisch**. De eerste keer wordt een taalpakket gedownload, daarna gaat het binnen een paar seconden en is het gratis.
   **Beste kwaliteit:** klik op **Kopieer vertaalopdracht**, plak die in een gesprek met Claude en kopieer het antwoord terug in het vak eronder. Klik daarna op **Vertalingen toevoegen**.
4. Spelers kiezen hun taal rechtsboven op hun telefoon. Het tv-scherm toont de taal waarin de quiz is gemaakt.

Pas je later een vraag aan? Dan zie je bij de talen dat die vraag niet meer vertaald is. Kopieer dan opnieuw de vertaalopdracht: daarin staan alleen de vragen die nog vertaald moeten worden.

## De quizmasterpagina in het Engels

Rechtsboven staat een knop met een vlag. Kies daar **English**. Daarmee zet je de hele quizmasterpagina, de uitleg en de Claude-opdrachten in het Engels. Een nieuwe quiz die je in het Engels maakt, krijgt Engels als taal. Bij **🌍 Andere talen voor spelers** kun je de taal van een quiz ook zelf kiezen.

## Op de tv spelen

1. Sluit je laptop met een HDMI-kabel aan op de tv. Of cast het tabblad: in Chrome via **⋮ > Casten**, op Windows met **Windows-toets + K**.
2. Klik in de wachtkamer op **📺 Groot scherm aan** (tijdens de quiz staat die knop ook bovenaan). Het scherm wordt groot en de knoppen worden klein en doorzichtig.
3. Met de **spatiebalk** ga je door naar de volgende stap (antwoord tonen, volgende vraag, enzovoort).
4. Met **Esc** of **✕ Groot scherm uit** ga je terug.

Het lijstje **👥 Wie heeft geantwoord?** staat standaard dicht en is op het grote scherm verborgen. Zo ziet niemand op de tv wie nog moet antwoorden.

## Beheerpagina (alleen voor jou)

Op `https://matroes.github.io/pubquiz/beheer.html` zie je wie er inlogt, welke quizzen er zijn, wat er gespeeld is en hoeveel opslag er gebruikt wordt. Je kunt er quizmasters blokkeren of verwijderen en oude spellen opruimen.

**Eenmalig instellen:**
1. Zet eerst de nieuwe databaseregels in Firebase (zie "Een nieuwe versie van de app installeren", stap 4).
2. Open de beheerpagina en log in met Google. Je ziet **Geen toegang** en een code. Klik op **📋 Kopieer code**.
3. Open in Firebase **Realtime Database**, tabblad **Data**.
4. Ga met je muis op de bovenste regel staan (de link van je database) en klik op het **plusje (+)**.
5. Vul bij **Key** in: `admins`. Klik bij die nieuwe regel nog een keer op het plusje. Plak bij **Key** je code en vul bij **Value** in: `true`. Klik op **Add**.
6. Laad de beheerpagina opnieuw. Klaar! Op de quizmasterpagina staat nu ook een knop **⚙️ Beheer**.

**Goed om te weten:**
* Quizmasters zien op de inlogpagina dat hun naam, e-mailadres en inlogmomenten worden bewaard, en dat jij hun quizzen kunt inzien.
* Bij **📝 Quizzen** kun je elke quiz bekijken (👁) en een kopie naar je eigen quizzen zetten (📥). De maker merkt daar niets van.
* Een geblokkeerde quizmaster kan niet meer inloggen; de quizzen blijven bewaard. Deblokkeren kan altijd.
* "Verwijderen" gooit de quizzen en gegevens van die persoon weg. Het Google-account zelf staat nog in Firebase onder **Authentication**; daar kun je het ook weghalen als je wilt.
* Bij elke quizmaster staan de knoppen **📝 Quizzen** en **🎮 Spellen**: die tonen alleen de quizzen of gespeelde spellen van die persoon. Met het keuzemenu **Quizmaster** bovenaan de lijst wissel je van persoon of kies je **Iedereen**.
* Bij **🎮 Gespeelde spellen** kun je logregels **📦 archiveren** (ze verdwijnen uit de lijst maar tellen nog mee) of **🗑️ verwijderen**. Vink er meerdere aan om ze in één keer te archiveren of te verwijderen. In **📦 Archief** zet je ze terug.
* Met **🧹 Inloghistorie wissen** maak je de inlogbalkjes van een quizmaster leeg.
* De opslagmeter is een schatting. Het precieze getal staat in Firebase onder **Realtime Database > Usage**.

## Thema's, geluid en de uitslag (versie 2)

**Thema kiezen:** open je quiz in de editor en klap **🎨 Thema** open. Kies bijvoorbeeld Kerst, Halloween of Bruin café. Je ziet het meteen. Bij **Eigen thema** kies je zelf een achtergrondkleur, een knopkleur en een emoji (in Windows: Windows-toets + punt). Het thema verschijnt op de tv en op de telefoons van de spelers.

**Geluid:** op het startscherm van de quiz staat het vinkje **🔊 Geluiden**. Tijdens de quiz zet je het geluid aan of uit met de knop 🔊 bovenaan. Het geluid komt uit je laptop, of uit de tv als je laptop daarop is aangesloten. Klik één keer ergens op de pagina voordat de quiz begint, anders laat de browser nog geen geluid toe. Onder **🎧 Geluiden testen** op het startscherm kun je alle geluiden alvast beluisteren.

**De uitslag onthullen:** na de laatste ronde klik je op **🏆 Naar de uitslag**. Druk daarna steeds op de **spatiebalk** (of klik op **Onthullen** / **Volgende**). Eerst verschijnt de rode lantaarn met applaus, daarna de rest van de lijst, en dan plek 3, 2 en 1 met confetti. Met **⏩ Alles tonen** sla je de spanning over. De spelers zien alles tegelijk op hun telefoon.

## Rondescherm, joker, spelers beheren en proefmodus (versie 3)

**Let op:** bij deze versie horen nieuwe databaseregels. Vervang in Firebase bij **Realtime Database > Rules** de tekst door de inhoud van `database.rules.json` en klik op **Publish**.

**Rondescherm:** voor elke ronde, ook de eerste, zie je het onderwerp van de ronde, het aantal vragen en het maximale aantal punten. Druk op de spatiebalk of klik op **Start ronde** om te beginnen.

**Joker 🃏:** zet op het startscherm het vinkje **Spelen met een joker** aan.
* Elke speler heeft één joker per quiz. Op het rondescherm kan een speler op zijn telefoon **🃏 Zet mijn joker in** kiezen. Zijn punten in die ronde tellen dan dubbel.
* Wie zijn joker heeft ingezet, zie je op het rondescherm en tijdens de vragen van die ronde. Spelers zien het ook.
* Verschillen je rondes veel in punten, dan waarschuwt de editor je.

**Spelers beheren:** klik in de lobby bij een naam op ✏️ om de naam te veranderen, of op ✕ om iemand te verwijderen. Tijdens de quiz kan dat in het lijstje **👥 Wie heeft geantwoord?**. Een verwijderde speler kan niet opnieuw meedoen met dezelfde telefoon.

**Staafgrafiek:** bij het antwoord zie jij hoeveel spelers elk antwoord kozen. Op het grote scherm is hij verborgen.

**Proefmodus 🧪:** op het startscherm kies je het aantal testspelers en klik je op **🧪 Start proefronde**. De testspelers (🤖) antwoorden vanzelf, sommige goed en sommige slecht, en zetten soms hun joker in. Zo zie je alles, tot en met het podium en de rode lantaarn. Je kunt ook zelf meedoen met je telefoon. Een proefronde telt niet mee in het logboek.

## Verbinding na 10 minuten pauzeren

Staat een pagina 10 minuten stil, of 10 minuten op de achtergrond, dan verbreekt de app zelf de verbinding met de database. De pagina blijft gewoon zichtbaar, bijvoorbeeld met de uitslag. Onderin verschijnt "💤 Verbinding gepauzeerd". Tikken of klikken verbindt meteen opnieuw.
* Tijdens een lopende quiz blijft de quizmasterpagina altijd verbonden, ook op de achtergrond, want daar lopen de timers.
* Spelers blijven verbonden zolang de quiz loopt en hun scherm aan staat. Staat hun browser 10 minuten op de achtergrond, dan pauzeert de verbinding. Komen ze terug, dan zijn ze meteen weer bij.

## Open vragen en afbeeldingen (versie 4)

**Let op:** bij deze versie horen nieuwe databaseregels. Vervang in Firebase bij **Realtime Database > Rules** de tekst door de inhoud van `database.rules.json` en klik op **Publish**. Zonder die regels kunnen spelers geen open antwoorden versturen en werkt uploaden niet.

**Open vragen**
* Kies bij een vraag **✍️ Open vraag**. Vul het goede antwoord in en eventueel andere goede antwoorden bij "Ook goed", gescheiden door een puntkomma (bijvoorbeeld `Paris; Parys`).
* Hoofdletters, spaties, accenten en leestekens maken niet uit: "parijs!" telt als "Parijs".
* Spelers typen hun antwoord op hun telefoon. Na de vraag klik je op **🧐 Antwoorden nakijken**. Gelijke antwoorden staan bij elkaar, met hoe vaak ze gegeven zijn. Het goede antwoord en de "ook goed"-antwoorden zijn al goedgekeurd; met ✓ en ✗ verander je dat. Daarna klik je op **Toon het antwoord**.
* Antwoorden die bijna gelijk zijn aan het goede antwoord (een tikfout, of "y" in plaats van "ij", zoals "Parys") staan er direct onder met **≈ lijkt op het goede antwoord**. Die keurt de app niet zelf goed; dat beslis jij.
* Op het grote scherm ziet iedereen de antwoorden tijdens het nakijken, maar zonder namen.
* Claude kan ook open vragen voorstellen: kies bij Vraagvorm "Alleen open vragen".

**Afbeeldingen via een link (voor iedereen)**
* Klik bij een vraag op **🖼️ Afbeelding via link** en plak de link van een afbeelding (klik met rechts op een afbeelding op internet en kies "Adres van afbeelding kopiëren").
* Dit kost geen opslag en telt niet mee voor de downloadlimiet. Sommige websites staan het niet toe; dan zie je geen voorbeeld en kies je een andere link. Wikimedia Commons werkt meestal goed.

**Zelf afbeeldingen uploaden (met toestemming)**
* Uploaden staat standaard op slot. Een quizmaster vraagt toegang aan op de startpagina onder **🖼️ Afbeeldingen**, eventueel met een berichtje. De quizmaster ziet alleen "de beheerder", niet wie jij bent.
* Afbeeldingen worden verkleind tot maximaal 1200 pixels en opgeslagen in normale of hoge kwaliteit. Bekijk het voorbeeld: kleine tekst kan onleesbaar worden.
* Iedereen heeft standaard 10 MB voor al zijn quizzen samen. Op de startpagina zie je hoeveel je gebruikt en hoeveel afbeeldingen er ongeveer nog bij passen. Met **🧹 ongebruikte afbeeldingen weggooien** ruim je afbeeldingen op die in geen quiz meer staan.
* Jij als eigenaar hebt geen limiet. Op je startpagina zie je hoeveel ruimte alle afbeeldingen van iedereen samen gebruiken en hoeveel er nog ongeveer in de database passen.
* Zet je iemand weer op slot, dan kan diegene later opnieuw toegang aanvragen.
* Een geüploade afbeelding wordt nooit gekopieerd. Kopieer je als beheerder een quiz, of haalt iemand een gedeelde quiz op met een deelcode, dan gebruikt de kopie dezelfde afbeelding. De app houdt bij welke quizzen een afbeelding gebruiken.
* Een afbeelding verdwijnt pas als geen enkele quiz hem meer gebruikt: niet die van de maker en ook geen kopie bij iemand anders. Haalt de maker de afbeelding uit zijn quiz of verwijdert hij de quiz, dan blijft hij dus bestaan zolang een kopie hem nog gebruikt.
* De ruimte telt per persoon alle geüploade afbeeldingen in zijn of haar quizzen, ook afbeeldingen in een quiz die je van iemand anders hebt gekregen. Elke afbeelding telt één keer, ook als hij in meerdere quizzen staat.
* Verwijdert de maker zijn quiz, dan krijgt hij die ruimte terug. De afbeelding blijft bestaan zolang iemand anders hem nog in een quiz heeft, en telt dan alleen bij die ander.
* Past een gedeelde quiz niet meer in je ruimte, dan zegt de app dat bij het ophalen.
* Met **🗑️ Afbeeldingen uit zijn quizzen halen** op de beheerpagina haal je de afbeeldingen uit alle quizzen van één persoon. Afbeeldingen die anderen nog gebruiken blijven bestaan.
* Afbeeldingen worden pas geladen als de vraag op het scherm komt, en elke telefoon laadt een afbeelding maar één keer.

**Voor jou als beheerder** (sinds versie 11.4 onder 👤 Quizmasters en 💾 Opslag)
* **📨 Aanvragen**: toestaan of afwijzen. Het aantal open aanvragen staat als rood getal op het tabblad 👤 Quizmasters en bij ⚙️ Beheer.
* **👤 Ruimte per quizmaster**: per persoon een balk met gebruik, het aantal afbeeldingen en de limiet. Je kunt de limiet aanpassen, uploaden weer op slot zetten (bestaande afbeeldingen blijven werken) of de afbeeldingen uit iemands quizzen halen. Met "Toegang geven" geef je iemand toegang zonder aanvraag.
* **📶 Downloads door afbeeldingen**: een schatting per gespeelde quiz (de grote afbeeldingen één keer, plus de kleine kopieën × het aantal spelers) en het totaal van vandaag tegenover de 360 MB per dag. Spellen die meer dan een kwart van de dag gebruiken krijgen een ⚠️. Proefrondes tellen niet mee.
* De beheerpagina laadt afbeeldingen alleen als je 💾 Opslag of de schermafbeeldingen bij 💬 Feedback opent.
* Goed om te weten: de limiet per persoon wordt in de app gecontroleerd, niet door de database zelf. Voor vrienden en familie is dat ruim voldoende; in het tabblad zie je altijd het echte gebruik.

## Inlogs en maandoverzicht (update versie 4)

* Elke keer dat iemand de quizmasterpagina opent, wordt dat bewaard met datum, tijd en apparaat: het soort apparaat, het systeem (bijvoorbeeld Windows 11 of Android 14), de browser en bij Android-telefoons in Chrome of Edge ook het model (bijvoorbeeld Samsung Galaxy S24). Een iPhone geeft alleen "iPhone" door en een computer geeft geen merk of naam door. Opnieuw laden in hetzelfde tabblad telt niet als nieuw bezoek.
* Op de beheerpagina staan onder 👤 Quizmasters de **🔑 Inlogs**: filter per quizmaster (of klik bij een quizmaster op 🔑 Inlogs), en archiveer of verwijder regels los of meerdere tegelijk.
* **Automatisch samenvatten:** zodra jij de beheerpagina opent, worden inlogs en gespeelde spellen die ouder zijn dan een jaar samengevat per persoon per maand (aantal, apparaten, eerste en laatste keer; bij spellen het aantal spellen, spelers en welke quizzen). De losse regels worden dan verwijderd en je ziet een korte melding. Op de achtergrond kan dit niet, omdat het gratis plan geen eigen server heeft.
* Het **📚 Maandoverzicht** staat bij 🔑 Inlogs en bij 🎮 Gespeelde spellen. Je kunt er maanden uit verwijderen, los of meerdere tegelijk.
* Bij **🧹 Opruimen** kies je hoe lang het maandoverzicht bewaard blijft: altijd, of 1 tot 10 jaar. Ouder dan dat wordt vanzelf opgeruimd.
* Met **🧹 Inloghistorie wissen** bij een quizmaster gaan alle inlogs én het maandoverzicht van die persoon weg.
* De privacyzin op de inlogpagina luidt nu: "We bewaren je naam, e-mailadres, je quizzen en wanneer en met welk soort apparaat je inlogt, zodat de beheerder de app kan onderhouden en verbeteren."

## Favorieten en volgorde van je quizzen

* **Mijn quizzen** staan op alfabetische volgorde.
* Klik op het sterretje ☆ vóór de naam van een quiz om hem favoriet te maken; het wordt dan een gevuld sterretje ★. Favorieten staan bovenaan onder **⭐ Favorieten**, ook weer alfabetisch. De rest staat daaronder bij **Overige quizzen**. Heb je geen favorieten, dan zie je die kopjes niet.
* Favorieten zijn per quizmaster en blijven bewaard als je op een ander apparaat inlogt.

## Voorbereiden: voorbeeld, verslepen, speelduur en quizcheck (versie 6)

**👁️ Voorbeeld.** In de editor (en op het startscherm, naast de proefmodus) staat de knop "👁️ Voorbeeld". Je ziet het tv-scherm en de telefoon van een speler naast elkaar en bladert met ◀ en ▶ (of de pijltjestoetsen) door rondescherm, vraag en antwoord. Bij "Begin bij" kies je de ronde of vraag waar je wilt beginnen, en met de taalknoppen zie je de vertaling op de telefoon. Je kunt op de nagebootste telefoon antwoorden om te zien wat een speler ziet; er wordt niets opgeslagen en er start geen spel. Verschil met de proefmodus: die speelt een echt spel met testspelers, tot en met het podium.

**Vragen verslepen.** Pak een vraag of ronde bij het handvat ⠿ en sleep hem naar een nieuwe plek; een gekleurde streep laat zien waar hij komt. Een vraag kun je ook naar een andere ronde slepen (laat hem los op een vraag of op de ronde zelf). Dat werkt met de muis en op een telefoon. De pijltjes ↑↓ naast het handvat werken ook nog, handig op een klein scherm.

**Speelduur.** In Mijn quizzen, bovenaan de editor en bij elke ronde staat een schatting, bijvoorbeeld "⏱️ ± 75 min". Gerekend wordt per vraag de tijd om te antwoorden (de timer van de vraag, anders ongeveer 30 seconden) plus ongeveer 30 seconden voor het antwoord, een minuut extra bij open vragen en een minuut per rondescherm. Spelers zien dit niet.

**🔍 Quizcheck.** Klik in de editor op "🔍 Quizcheck" en dan op "📋 Kopieer checkopdracht". Plak die in Claude en plak het antwoord terug. Je krijgt een nieuwe kopie met "(gecheckt)" achter de naam; je originele quiz blijft onveranderd. Bovenaan de kopie staat een lijstje van alle wijzigingen en opmerkingen. Elke aangepaste vraag heeft een oranje label "✏️ Aangepast door Claude" met wat er veranderd is en hoe de vraag eerst was; vragen met alleen een opmerking krijgen "💬 Opmerking van Claude". Klik op "✓ Gezien, label weghalen" als je het hebt bekeken. Let op: is een vraag aangepast, dan moet de vertaling ervan opnieuw.

## Kleine verbeteringen (versie 6.5)

- **Naam van de ronde is optioneel.** Laat je het vak leeg, dan heet de ronde gewoon "Ronde 1", "Ronde 2" enzovoort. Vul je wel iets in (bijvoorbeeld "Muziek"), dan zie je overal "Ronde 2: Muziek".
- **Afbeelding bij het antwoord.** Onder de antwoorden van een vraag staat het linkje "+ Afbeelding bij het antwoord (optioneel)". Een afbeelding die je daar toevoegt (via link of upload) verschijnt pas als je het antwoord laat zien, in plaats van de afbeelding bij de vraag. Handig voor bijvoorbeeld een uitvergrote foto bij de vraag en de originele foto bij het antwoord. In het voorbeeld zie je het ook.
- **Pijltjes in de editor.** De pijltjes omhoog en omlaag zijn duidelijker. Een pijltje dat niet kan (omhoog bij de eerste, omlaag bij de laatste) is verborgen. Na het verplaatsen licht de ronde of vraag even op op zijn nieuwe plek.

## Toegankelijk en als app (versie 7)

**Eén app: Mr Pubquiz.** De website kan nu als app op je telefoon of computer worden gezet, met het logo (bierglas met vraagteken) en de naam Mr Pubquiz. Er is één app voor iedereen:
- Op Android en Windows (Chrome of Edge) staat onder het meedoen-scherm de knop "📲 Installeer als app". Die knop verschijnt alleen als de browser installeren toestaat en de app er nog niet op staat.
- Op een iPhone staat er "📲 Zet op je beginscherm" met uitleg (deelknop in Safari, "Zet op beginscherm").
- De app opent in het spelersscherm. Onderaan staat de knop met het kroontje, **QuizMstR**, voor de quizmasterpagina. Op de quizmasterpagina staat onderaan "← Naar het spelersscherm". Op Android kun je ook lang op het app-icoon drukken en direct voor QuizMstR kiezen.
- Er zijn geen stores nodig en het kost niets.

**Aa-knop.** Rechtsboven staat op de spelerstelefoon, de quizmasterpagina en de beheerpagina een knop "Aa". Daarmee kies je de lettergrootte (normaal, groot, extra groot) en de weergave (normaal, donker of hoog contrast). Elk apparaat onthoudt zijn eigen keuze. op het grote scherm volgt het scherm altijd het thema van de quiz. Bij donker en hoog contrast blijft de themakleur zichtbaar als rand.

**Automatisch bijwerken.** Zet je een nieuwe versie op GitHub, dan merkt de app dat binnen een paar minuten (GitHub zelf kan tot ongeveer 10 minuten nodig hebben) en ververst hij zichzelf op een rustig moment:
- spelers: vóór het meedoen, in de wachtkamer of na het podium; nooit tijdens een vraag;
- quizmaster: in Mijn quizzen, in de editor als alles is opgeslagen en je even niets typt (je komt terug in dezelfde quiz), of in de wachtkamer en na het podium als het grote scherm uit staat; nooit tijdens een lopende quiz.
Belangrijk: zet bij een nieuwe versie altijd álle bestanden uit de zip op GitHub, ook `version.json`.

**Vergeten spellen.** Is er in een spel 24 uur niets gebeurd, dan wordt het vanzelf afgesloten (net als "Quiz afsluiten"). Dat gebeurt zodra de quizmaster de app opent, of zodra jij de beheerpagina opent. De quiz zelf en het logboek van gespeelde spellen blijven bewaard. Spelers die nog in zo'n spel zaten, zien dat de quiz is afgesloten.

**Uitleg in de editor.** Ga je met de muis over 👁️ Voorbeeld of 🔍 AI Quizcheck, dan zie je kort wat die knop doet. Op het startscherm staat bij grijze knoppen dat je eerst de punten bij "Nog even nakijken" moet oplossen. Een quiz delen doe je in Mijn quizzen met "🔗 Delen".

## Het startscherm (versie 7.5)

Klik je bij een quiz op **▶ Spelen**, dan zie je het startscherm. De beheerder ziet twee tabbladen; andere quizmasters zien alleen het eerste, met rechtsboven de knop **👁️ Voorbeeld bekijken**.

- **🎉 Echt spelen**: hier kies je met tegels wanneer spelers de score zien, welke score ze zien en hoe de tijd per vraag werkt. Onder de tegels staat steeds de uitleg van wat je gekozen hebt. Bij "⚙️ Extra's" zet je met schuifknoppen de joker, het tonen van wie het dichtst bij zat en de geluiden aan of uit. De algemene tips staan ingeklapt onder "💡 Tips voor de avond". Onderin het scherm staat altijd de knop **Quiz openen voor spelers**, met een korte samenvatting van je keuzes.
- **🧪 Eerst oefenen** (alleen voor de beheerder): het Voorbeeld en de proefmodus. De proefronde gebruikt de keuzes van het tabblad Echt spelen.

Kies je bij "Wanneer zien spelers de score?" voor **Alleen aan het einde**, dan wordt "Welke score zien ze?" grijs, want die keuze doet dan niets.

**Na afloop** ziet iedereen in het overzicht per vraag wie het goed had, ongeacht je keuzes. Jij kunt tijdens de quiz altijd stiekem de stand bekijken.

**Het podium** onthul je met "Volgende ▶" in deze volgorde: eerst de rode lantaarn (de laatste plaats), dan in één keer alle andere plaatsen behalve de top 3, en dan plaats 3, 2 en 1.

Je keuzes worden per quiz onthouden. De volgende keer dat je dezelfde quiz speelt, staan ze al goed.

## Twee schermen, terug, pauze en opnieuw koppelen (versie 8)

**Groot scherm en telefoon.** Begin je op de laptop, kies dan op het startscherm **📱 Met mijn telefoon** (zie "Rustiger en één groot scherm (versie 11)"). Begin je op je telefoon, kies dan **📺 Met een groot scherm**. Zo gaat het:

1. Zet de laptop op de tv (HDMI-kabel, of casten vanuit Chrome via menu ⋮ → Casten). Je kunt ook de browser van een smart-tv gebruiken.
2. Open daar de site, kies **QuizMstR** en dan **📺 Gebruik als groot scherm**. Je logt op het grote scherm niet in. Er verschijnt een QR-code.
3. Scan die QR-code met je telefoon en log in als quizmaster. Kies een quiz, tik op ▶ Spelen en open de quiz. Het grote scherm laat hem vanzelf zien.

Je kunt ook eerst de quiz op je telefoon starten en daarna in de wachtkamer het grote scherm koppelen. De QR-code werkt één keer en een paar minuten. Een ander account dat hem scant, krijgt "Dit is niet jouw quiz".

**Op je telefoon** staan altijd de grote knop voor de volgende stap, ◀ Terug en ⏸️ Pauze, een regel met de vraag, hoeveel spelers hebben geantwoord en de tijd, en de vraag met (na het tonen) het antwoord. Daaronder staan "📊 Stand" (alleen voor jou) en alle spelers als bolletjes: groen met ✓ betekent geantwoord. Onder ⚙️ vind je spelers beheren, geluid aan of uit, het grote scherm (opnieuw) koppelen en de quiz stoppen.

**Op het grote scherm** staat alleen de quiz, nooit de stand of wie er heeft geantwoord. Rechtsonder staat altijd een klein ⚙️. Beweeg je de muis, dan verschijnt het bedieningspaneel (terug, pauze, volgende, geluid, volledig scherm, telefoon koppelen). Met 📌 pin je het vast: rood is vast, grijs is los. De spatiebalk werkt ook. Valt je telefoon weg, dan bedien je gewoon verder op het grote scherm, of koppel je een telefoon via "📱 Koppel je telefoon". Bedien je alles met één computer werkt hetzelfde ⚙️-paneel.

**◀ Terug** gaat één stap terug: van het antwoord naar de vraag, naar de vorige vraag, het rondescherm of de vorige podiumplek. Een vraag die al dicht was, gaat nooit meer open, want iedereen kan het antwoord al gezien hebben. Antwoorden en punten blijven zoals ze waren.

**⏸️ Pauze** stopt de timer en laat op de tv en de telefoons "⏸️ Even pauze" zien. Spelers kunnen dan niet antwoorden. Met ▶ Verder (of de spatiebalk) ga je precies verder waar je was, met de tijd die er nog over was.

**Opnieuw koppelen.** Valt de telefoon van een speler uit, kies dan bij spelers beheren (of in de wachtkamer en bij "Wie heeft geantwoord?") **🔁** bij zijn naam. Het spel pauzeert vanzelf en je telefoon laat een QR-code zien. De speler scant die met de nieuwe telefoon, of vult de spelcode en dezelfde naam in. Twee minuten lang kan alleen die naam terugkomen, en maar één keer. Naam, score en joker blijven bewaard. Klopt het niet, tik dan nog een keer op 🔁. Elke naam kan nu maar één keer meedoen (hoofdletters, spaties en accenten tellen niet mee). Verwijderen, hernoemen en opnieuw koppelen vragen altijd eerst "Weet je het zeker?".

**Nieuwe databaseregels.** Versie 8 heeft nieuwe regels nodig: plak `database.rules.json` in Firebase bij Realtime Database → Rules en klik op Publish.

**Versie 8.5.** Op Mijn quizzen staat bovenaan de balk **📺 Gebruik dit apparaat als groot scherm**. Klik je erop, dan gaat het scherm meteen naar volledig scherm. Is dat weg (Esc of herladen), gebruik dan "⛶ Volledig scherm" op het QR-scherm of in het ⚙️-paneel. Quiz ontvangen en back-up terugzetten staan samen in één kaart, en onderaan staan de installeerknop en de knop naar het spelersscherm.

**Kleine update na 8.5.** Op de tv en het grote scherm staat niet meer hoeveel spelers al hebben geantwoord; dat zie alleen jij (op je telefoon of zonder groot scherm). Spelers zien bij elke vraag dat één tik genoeg is en dat ze kunnen wisselen zolang de vraag loopt.

**Kleine update (20261220f).** Op de laptop staat onder de quiz altijd "👥 Spelers beheren" (naast Terug en Pauze). Klik je erop tijdens een vraag of antwoord, dan pauzeert de quiz vanzelf; in de wachtkamer, op de rondeschermen en op het podium niet. In de pauze staan Terug en Pauze niet meer onder het pauzescherm. Bij de namen staat uitgelegd wat ✏️, 🔁 en ✕ doen. Spelers zien dit nooit.

**Mini-update (20261220g).** Kies je "Alleen aan het einde" voor de stand, dan slaat de quiz het scherm "Einde van ronde" over. Na de laatste vraag van een ronde staat op de knop "Naar ronde 2" en ga je meteen naar het rondescherm, met bovenaan "✅ Ronde 1 is klaar". Na de laatste ronde heet de knop "🏆 Naar de uitslag" en ga je meteen naar het podium. Terug brengt je naar het antwoord van de laatste vraag. Met een zichtbare stand blijft alles zoals het was.

**Mini-update (20261220h).** De uitleg "❓ Hoe werkt het?" is nu een klein knopje naast "+ Nieuwe quiz". Klik je erop, dan opent de uitleg in een venster dat je met ✕ sluit. Een nieuwe quizmaster zonder quizzen krijgt dat venster één keer vanzelf te zien. De uitleg heeft 7 nieuwe stappen: open vragen, plaatjes, timer, joker, groot scherm, Terug, Pauze en Spelers beheren staan er nu in. Achter elke quiz staat een "⋯"-knopje met 🔗 Delen, 💾 Back-up downloaden en 🗑 Quiz verwijderen. Verwijderen vraagt eerst "weet je het zeker?". In de editor staan Back-up en Verwijderen nog steeds onderaan.

**Mini-update (20261221a).** De knoppen bij een quiz staan nu in de gewone volgorde: ▶ Spelen, ✏️ Bewerken en dan ⋯. Het menuutje klapt rechts open en blijft op de telefoon binnen het scherm.

## Pauze, tiebreaker, geheime antwoorden en beeld passend (versie 9)

**⏸️ Pauze met tijd en muziek.** In de pauze kies je (op de laptop, je telefoon of in het ⚙️-paneel) 5, 10 of 15 minuten, een eigen tijd of geen tijd. Met een tijd staat op het grote scherm "We gaan verder om 21:15" met een klok die aftelt, en spelers zien "Pauze tot 21:15". Met 🎵 Muziek aan speelt op het grote scherm rustige jazz. Blokkeert de browser het geluid, klik dan één keer op "🎵 Klik hier om de muziek te starten". De muziek staat in de map `muziek`; zonder die map werkt alles gewoon, maar dan zonder muziek.

**Themageluid.** Bij de start van elke ronde klinkt een kort deuntje dat bij je thema past (kerst, oranje, halloween enzovoort). Je hoort het bij de geluidstest onder "🎬 Start van een ronde (thema)".

**Pijltjes in de stand.** In de tussenstand zie je achter elke naam of iemand gestegen (▲), gezakt (▼) of gelijk gebleven (–) is, en schuiven de namen naar hun nieuwe plek. Spelers zien op hun telefoon "Je bent 2 plekken gestegen" of iets dergelijks.

**Tiebreaker.** Onderaan de editor, onder "+ Ronde toevoegen", voeg je een tiebreaker toe: een vraag met een getal als antwoord, bijvoorbeeld "Hoeveel snoepjes zitten in de pot?", met eventueel een eenheid. Staan er aan het einde mensen gelijk op plek 1, 2 of 3, dan komt die vraag vanzelf. Alleen de spelers die gelijk staan vullen een getal in; wie het dichtst bij zit, eindigt hoger. Dat werkt ook als er drie of meer gelijk staan. Staat niemand gelijk, dan sla je hem gewoon over.

**✅ Wanneer zien spelers het goede antwoord?** Op het startscherm kies je 💡 Na elke vraag (het klassieke pubquizgevoel) of 🔒 Pas aan het einde (tot het podium geheim). Bij "Pas aan het einde" gaat de quiz na elke vraag meteen door naar de volgende, zonder antwoord. Jij kunt het antwoord stiekem bekijken. Open vragen kijk je na aan het einde van elke ronde ("Klaar met nakijken →"). De stand is dan ook geheim tot het einde. Na het podium ziet iedereen alle antwoorden en wie wat had.

**📐 Beeld passend maken.** Valt er op de tv een rand van het beeld af, klik dan op "📐 Beeld passend" (in het ⚙️-paneel of op het QR-scherm) of op je telefoon onder ⚙️ "📐 Beeld passend maken (tv)". Er verschijnen vier hoekjes. Maak het beeld kleiner tot je alle hoekjes ziet en klik op Klaar. Met het toetsenbord werken de pijltjes en + en −, en Enter sluit. De tv onthoudt het. Tip: zet in het beeldmenu van je tv het beeldformaat op "Just Scan", "Schermpassend" of "Origineel"; dan is het vaak niet eens nodig. Past de quiz niet helemaal op het scherm, dan maakt de app hem vanzelf een beetje kleiner.

**🔗 App delen.** Op het spelersscherm en onderaan Mijn quizzen staat een knop om de app te delen. Op de telefoon opent het deelmenu (WhatsApp enzovoort), op de laptop wordt de link gekopieerd. In WhatsApp verschijnt een plaatje met het logo en "Mr Pubquiz". Heb je de link eerder gedeeld, dan kan WhatsApp nog even het oude voorbeeld laten zien.

## Uitnodiging, uitslag delen en stemmen (versie 10)

**💌 Uitnodiging.** Achter elke quiz staat in het ⋯-menu "💌 Uitnodiging maken". Vul (als je wilt) een datum, tijd, plek en berichtje in. Met het vinkje "Titel van de quiz tonen" komt de naam van de quiz erop; standaard staat dat uit, zodat het een verrassing blijft. Het plaatje krijgt de kleuren en emoji van je thema. Met 📤 Delen stuur je het via WhatsApp en dergelijke (op de laptop wordt het gedownload), met 💾 Opslaan bewaar je het plaatje, en met 📅 Zet in je agenda (alleen als er een datum is) krijg je een agendabestandje. Wat je invult, onthoudt je apparaat per quiz.

**Het einde voor spelers.** Na het podium zien spelers bovenaan de uitslag met het podium, hun eigen plek in een geel vak en de rode lantaarn. De hele lijst staat ingeklapt onder "Toon de hele uitslag". Daaronder staan "📸 Deel uitslag", een balk om Mr Pubquiz op het beginscherm te zetten (alleen als dat kan en de app nog niet geïnstalleerd is; met ✕ weg voor deze quiz), het stemblok en de vragen met antwoorden en uitleg, per ronde ingeklapt met de eigen score per ronde.

**📸 Deel uitslag.** Spelers krijgen een plaatje met het podium, de rode lantaarn en hun eigen plek. Jij kiest op het eindscherm (laptop, telefoon of het ⚙️-paneel) tussen "🏆 Podium en rode lantaarn" of "📋 De hele lijst". Op de tv zelf staat de knop nooit.

**⭐ Stemmen op de leukste vraag.** Spelers tikken het sterretje naast de vragen die ze leuk vonden; meerdere mag, en het hoeft niet. Jij ziet hoeveel spelers gestemd hebben en kunt met "⭐ Publieksprijs tonen" de winnende vraag op de tv laten zien. Als je de quiz afsluit met "Quiz afsluiten", worden de sterren bij je quiz opgeteld: in de editor staat dan achter een vraag bijvoorbeeld "⭐ 7". Wie stemt nadat je hebt afgesloten, telt niet meer mee.

**Nieuwe databaseregels.** Voor het stemmen zijn de regels aangepast: plak `database.rules.json` in Firebase bij Realtime Database → Rules en klik op Publish.

**Mini-update (20261222c).** In de uitnodiging is "Titel van de quiz tonen" nu een brede tegel met een schuifje. Uit (standaard) blijft de naam een verrassing; aan kleurt de tegel geel en staat de naam op het plaatje. Je kunt op de hele tegel tikken.

**Mini-update (20261222d).** Op de uitnodiging staat de naam van de quiz (als je hem aanzet) groot en vetgedrukt in de themakleur. Het venster van de uitnodiging valt op de telefoon niet meer boven van het scherm af: de titel met het ✕ blijft bovenaan staan, ook als je naar beneden scrolt. Ook andere vensters (zoals "Weet je het zeker?") passen nu altijd op het scherm.

**Mini-update (20261222e).** Na een vraag zien spelers alleen hun score en de stand, zonder pijltjes en zonder "je bent gestegen". De pijltjes en die melding komen alleen nog bij de tussenstand aan het einde van een ronde. Bij een open vraag staat op het grote scherm alleen "🧐 De quizmaster kijkt de antwoorden na…"; de antwoorden en ✓/✗ zie jij op je telefoon. op het grote scherm (alleen de laptop aan de tv) open je het nakijken via ⚙️ → "🧐 Nakijken" (let op: dat is dan wel even op de tv te zien), of je koppelt je telefoon via ⚙️ → "📱 Koppel je telefoon" en kijkt daar na. De laptop blijft dan gewoon het tv-scherm.

**Mini-update (20261222f).** In de wachtkamer (het scherm met de code en de QR-code) staat geen pauzeknop meer, en op het podium ook niet. In de wachtkamer speelt meteen de jazzmuziek op het grote scherm. Met "🎵 Muziek aan / 🔇 Muziek uit" (op de laptop onder het scherm, op je telefoon of in het ⚙️-paneel) zet je hem uit of weer aan. Zodra je de quiz start, stopt de muziek vanzelf. Een browser speelt pas geluid na één klik op die pagina; anders staat er "🎵 Klik hier om de muziek te starten". Tijdens een vraag laat de grote knop zien hoeveel spelers al hebben geantwoord, bijvoorbeeld "Toon het antwoord (3 van 5)", in grijs. Heeft iedereen geantwoord, dan wordt de knop groen en pulseert even: "✅ Iedereen is er! Toon het antwoord". Klik je eerder door, dan vraagt de app "Nog niet iedereen heeft geantwoord (namen). Toch doorgaan?". Is de tijd om, dan komt die vraag niet. Op je telefoon (als afstandsbediening) voel je een kort trillertje als de laatste speler heeft geantwoord (op een iPhone kan trillen helaas niet).

**Mini-update (20261222g en 20261222h).** "Beeld passend" op het grote scherm werkt nu ook als de QR-code (in de wachtkamer) of een plaatje bij een vraag iets later laadt: de QR-code heeft meteen zijn vaste vierkante plek, en zodra een plaatje binnen is, meet de app het scherm opnieuw. Bij een schatvraag met een lange eenheid (langer dan 6 tekens, zoals "spuitelementen") komt de knop Verstuur op de telefoon onder het invulvak, over de hele breedte. Het vak met de eenheid erin is dan breed genoeg voor het getal. Bij korte eenheden zoals "km" of "jaar" blijft alles zoals het was, met het vak en de knop naast elkaar.

**Mini-update (20261222i).** Na de laatste vraag van de laatste ronde ga je meteen naar de uitslag: de knop zegt "🏆 Naar de uitslag" en het scherm "Einde van ronde" met de tussenstand wordt overgeslagen. Is er een gelijkspel op het podium en heeft de quiz een tiebreaker, dan komt die nog wel eerst. Bij geheime antwoorden kijk je de open vragen van de laatste ronde nog eerst na. Bij de andere rondes blijft het einde-van-de-ronde-scherm gewoon staan (als de stand tijdens de quiz zichtbaar is).

**Mini-update (20261222j).** Voor OLED-tv's die een screensaver aanzetten bij een stilstaand beeld: op het grote scherm verschuift het beeld heel langzaam een paar pixels heen en weer (rondje in 4 minuten), en wordt het beeld heel licht een fractie donkerder en weer lichter (in 2,5 minuut). Dat zie je niet, maar de tv ziet een bewegend beeld. Ook blijft het scherm aan zolang de quiz loopt: op het grote scherm (laptop of tv-browser) én op de telefoon of laptop van de quizmaster. Werkt het op jouw tv nog niet, dan kan de beweging iets groter.

**Mini-update (20261222k en 20261222l).** Speel je als quizmaster op je telefoon zonder groot scherm, dan is de bovenbalk kort: het logo, "Quiz afsluiten" en een ⚙️-knop. Onder ⚙️ vind je geluid aan/uit, het grote scherm, de taal (NL/EN), tekstgrootte en contrast (Aa) en Uitloggen. De tip over de spatiebalk staat niet meer op de telefoon. Op de laptop blijft de balk zoals hij was. 👥 Spelers beheren staat altijd onder de vraag, naast ⏸️ Pauze (sinds 20261222l niet meer dubbel in het ⚙️-menu).

## Rustiger en één groot scherm (versie 11)

**De editor is ingeklapt.** Open je een quiz, dan zijn alle rondes en vragen dicht. Je ziet per vraag het nummer, het soort, de tekst, het goede antwoord en de punten. Tik op een regel om hem te openen. Een nieuwe vraag gaat meteen open. Met **⤒ Alles inklappen** klap je alles weer in. Verslepen (⠿) werkt ook als de vragen dicht zijn.

**De balk bovenaan blijft staan.** Het groene vinkje betekent dat alles is opgeslagen. Ga er met de muis op staan, of tik erop met je telefoon, dan zie je "Opgeslagen". Draait het rondje, dan wordt er opgeslagen. Op de telefoon staan Voorbeeld, AI Quizcheck en Alles inklappen onder **⋯**.

**De app kijkt mee.** Is een vraag leeg, staat een antwoord er twee keer, is er geen goed antwoord of laadt een plaatje niet, dan krijgt dat vak een oranje rand met uitleg. Bovenaan staat hoeveel dingen je nog moet nakijken. Tik daarop en je springt naar het eerste punt. Bij een vraag die je net toevoegt, wacht de app tot je verder gaat.

**Naam van de quiz.** Laat je de naam leeg, dan heet de quiz vanzelf "Quiz van" met de datum van vandaag.

**Uitleg per soort vraag** staat achter de ronde knop **i**. De eerste keer gaat die vanzelf open.

**Eén groot scherm.** De naam "tv-modus" bestaat niet meer. Op de laptop kies je op het startscherm waarmee je de quiz bedient:

- **💻 Met deze computer**: je klikt hier zelf verder. Speel je op een tv, klik dan in de wachtkamer op **📺 Groot scherm aan**.
- **📱 Met mijn telefoon**: eerst verschijnt een QR-code met een rode rand en "🔒 Alleen voor de quizmaster". Die scan jij met je telefoon. Daarna wordt de computer het grote scherm en verschijnt de QR-code voor de spelers. Bedenk je je, klik dan op "Toch met deze computer bedienen".

Op de telefoon kies je tussen **Alleen mijn telefoon** en **Met een groot scherm**. Staat de quiz op je telefoon en wil je een laptop of tv erbij, klik daar dan op **📺 Gebruik als groot scherm**. Die knop staat op de inlogpagina en ook boven Mijn quizzen.

**Voor spelers.** In de wachtkamer zien ze wie er allemaal meedoen. Verlaten zit nu onder hun eigen naam rechtsboven, zodat niemand per ongeluk stopt.

**Geen verbinding?** Na 3 seconden verschijnt een oranje balk. Een antwoord dat nog niet is verstuurd, gaat vanzelf weg zodra er weer verbinding is, zolang de vraag nog open staat. Op het grote scherm zie je alleen een klein oranje 📡 linksonder.

**Per ongeluk sluiten.** Loopt er een quiz en sluit de quizmaster of het grote scherm de pagina, dan vraagt de browser eerst of je het zeker weet.

**Mini-update (20261223b en 20261223d).** In de editor staat geen knop ▶ Spelen meer; je start een quiz vanuit Mijn quizzen. Op de telefoon zijn de pijl terug, de knop ⋯ en het menu eronder groter. Thema, Andere talen voor spelers en Tiebreaker hebben een lichtblauwe kleur, zodat de witte rondes meteen opvallen. Ook op de computer zijn de knoppen in de balk bovenaan de editor groter. "Alles dicht" heet nu "Alles inklappen".

**Mini-update (20261223e).** Bovenaan de quizmasterpagina zijn het logo en de knoppen groter. De taal kies je nu met één knop: tik op de vlag en kies Nederlands of English. De app tekent de vlaggen zelf, zodat je ze ook op Windows ziet.

## Afbeeldingen zuiniger (versie 11.3)

**Twee formaten.** Bij elke geüploade afbeelding bewaart de app ook een kleine kopie voor telefoons, gemiddeld een derde van de grote. Spelers laden de kleine, het grote scherm de scherpe. Tikt een speler op de afbeelding om in te zoomen, dan komt de scherpe alsnog. Voor de ruimte van een quizmaster (standaard 10 MB) telt alleen de grote mee. Wordt een afbeelding verwijderd, dan gaat de kopie mee weg.

**Oude afbeeldingen** krijgen vanzelf een kopie als de quizmaster de quiz opent met ✏️ Bewerken of ▶ Spelen. Tot die tijd zien spelers gewoon de grote.

**Bewaren op het apparaat.** Op de apparaten van de quizmaster en op het grote scherm blijven afbeeldingen bewaard in de opslag van de browser. Speel je dezelfde quiz nog een keer, dan hoeven ze niet opnieuw te worden gedownload. De app ruimt zelf op: na 30 dagen zonder gebruik, en nooit meer dan 20 MB. Bij spelers blijft niets achter.

**Beheer.** Onder de opslagbalk zie je hoeveel ruimte de uploads van quizmasters (groen), de kopieën op telefoonformaat (paars) en de quizzen en de rest (grijs) gebruiken.

**Databaseregels.** `database.rules.json` is uitgebreid met een controle op de kleine kopie. Publiceer hem in Firebase bij Realtime Database > Rules. De app werkt ook zolang dat nog niet is gedaan.

## Feedback en de nieuwe beheerpagina (versie 11.4)

**Eerst doen: databaseregels.** Publiceer de nieuwe `database.rules.json` in Firebase bij Realtime Database > Rules. Zolang dat niet is gedaan, kan niemand feedback versturen.

**Feedback geven.** Quizmasters zien bovenaan Mijn quizzen de knop **💬 Feedback**. Spelers tikken op hun naam rechtsboven en kiezen **💬 Feedback geven**. Na het podium staat er ook een knop onder Deel uitslag. Je kiest een idee, iets dat niet goed werkt of een compliment, typt maximaal 500 tekens en voegt eventueel één schermafbeelding toe. De app verkleint die tot ongeveer 150 KB. Komt er tijdens het typen een nieuwe vraag, dan zegt de app dat en blijft de tekst staan. Per persoon kunnen er 5 berichten per dag.

**Wat gaat er mee?** De naam, het soort apparaat, de browser, de versie van de app, het scherm waarop iemand was en bij spelers de naam van de quiz. Alleen de eigenaar kan het lezen.

**Rood bolletje.** Bij ⚙️ Beheer zie je hoeveel nieuwe berichten en uploadaanvragen er zijn.

**Beheer heeft nu vijf tabbladen:**

- **🏠 Overzicht**: wat er op je wacht, de opslag en de laatste activiteit.
- **💬 Feedback**: nieuwe berichten, de lijst en de schermafbeeldingen. Met **📌 Op de lijst** maak je een nieuw punt of voeg je een bericht toe aan een punt dat er al is. Op de lijst kun je punten hernoemen, een notitie geven, omhoog of omlaag zetten en zelf toevoegen. **📋 Kopieer voor Claude** kopieert alles met de gegevens erbij; schermafbeeldingen stuur je los mee. **✅ Klaar en verwijderen** haalt een bericht of punt echt uit de database, met de schermafbeeldingen. Verwijder je alleen een schermafbeelding, dan blijft het bericht staan.
- **👤 Quizmasters**: klik op een naam voor alle gegevens en knoppen, ook de uploadlimiet. Aanvragen staan bovenaan. De inlogs staan ernaast.
- **🎮 Quizzen en spellen**.
- **💾 Opslag**: alle afbeeldingen in quizzen, schermafbeeldingen, downloads en opruimen. Hebben afbeeldingen nog geen kleine kopie, dan maak je die met **📱 Kopieën nu maken**. Lukt dat niet, dan zie je de foutmelding.

**Antwoorden.** Een quizmaster kun je één keer per bericht antwoorden. Die ziet dan een gele balk boven Mijn quizzen. Het antwoord is gelezen zodra het venster opengaat en verdwijnt 7 dagen later vanzelf. Spelers krijgen geen antwoord.

## Decors bij elk thema (versie 11.5)

**Bewegend decor.** Elk thema heeft nu een eigen getekend decor: vallende sneeuw bij Kerst, vliegende vleermuizen bij Halloween, een draaiende roulette bij Casino, enzovoort. Je ziet het over het hele scherm in de wachtkamer, op het rondescherm, aan het einde van een ronde, in de pauze en bij het podium, op de tv en op de telefoons. Tijdens de vragen staat hetzelfde decor stil en donker achter de witte vraagkaart. Bij **Eigen thema** maakt de app zelf een decor met jouw kleuren en jouw emoji.

**Een ander decor voor één ronde.** Open in de editor een ronde en klik onder de naam op **🎨 Decor: zelfde als de quiz**. Kies een plaatje; het menu klapt vanzelf weer dicht. Alleen die ronde krijgt dat decor, die kleuren en het geluid van dat thema. De wachtkamer en het podium houden altijd het thema van de quiz. Is de ronde ingeklapt, dan zie je een klein plaatje voor de naam.

**Rustig beeld.** Staat op een apparaat "minder beweging" aan, dan staat het decor stil. Bij **Aa > Hoog contrast** is de achtergrond effen. Het decor wordt op het apparaat zelf getekend en kost dus geen download van je database.

## Podium met animatie en echte geluiden (versie 11.6)

**Eerst de rode lantaarn, dan omhoog.** Klik bij de eindstand op **🥁 Onthullen**. In het donker verschijnt de rode lantaarn met applaus. Daarna gaat het beeld in één keer langs alle andere spelers omhoog, tot bij het lege podium. De klim duurt hooguit een seconde of tien, ook met 40 spelers. Dit speelt tegelijk op het grote scherm en op de telefoons van de spelers. Op je eigen telefoon is je eigen naam geel.

**Daarna bepaal jij het tempo.** Klik voor nummer 3, nummer 2 en de winnaar. De naam verschijnt precies op de klap van de trommel, dus even na je klik. Na de winnaar volgt de volledige ranglijst. Met **⏩ Naar het podium** sla je het filmpje over, met **⏩ Alles tonen** zie je meteen de hele uitslag. Met 3 spelers of minder begint het direct bij het podium. Staat op een apparaat "minder beweging" aan, dan slaat dat apparaat het filmpje over.

**Echte geluiden.** De tromroffel en het applaus bij het podium zijn echte opnames. Ze staan in vier bestanden die met `geluid-` beginnen, samen ongeveer een halve MB. Zet die net als de andere bestanden in de hoofdmap op GitHub. Ontbreken ze, dan hoor je de oude geluiden. De opnames zijn vrij te gebruiken (CC0): trommels en bekkens uit de Versilian Community Sample Library, applaus via OpenGameArt en freesound.org (138114, 221567 en 221568).

**Nieuwe plaatjes.** De uitslag die je deelt en de uitnodiging hebben nu het decor van het thema.

**Schatvraag: het dichtstbij.** Had niemand het precies goed, dan ziet wie het dichtstbij zat meteen: "🎯 Bijna goed! Jij zat het dichtstbij, dus de punten zijn voor jou".
