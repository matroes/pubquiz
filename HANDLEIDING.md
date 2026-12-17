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
4. Spelers kiezen hun taal rechtsboven op hun telefoon. Het tv-scherm van de quizmaster blijft Nederlands.

Pas je later een vraag aan? Dan zie je bij de talen dat die vraag niet meer vertaald is. Kopieer dan opnieuw de vertaalopdracht: daarin staan alleen de vragen die nog vertaald moeten worden.
