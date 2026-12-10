# Handoff: la base del sito

Questa base copre i passi 1, 2 e 3 di `plan.md` (fondamenta, interfaccia di sistema, motore della scena con l'hero) e una prima versione del passo 4: una forma per ogni sezione e le animazioni dell'interfaccia.

Restano da fare la rifinitura delle forme con Christian, la transizione verso il caso studio e la versione statica con le illustrazioni.

## Come avviarlo in locale

Serve Node 22.23.4 o successivo, il minimo richiesto da Astro 7.4.

```
npm install
npm run dev        # http://localhost:4321
npm run build      # sito statico in dist/
npm run preview    # serve dist/ in locale
```

**Test.** Si lanciano con `npm run preview` attivo e richiedono Chromium. Se Chromium manca, installalo con `npx playwright install chromium`, oppure indica un Chrome già presente con la variabile d'ambiente `CHROME_PATH`.

```
npm run test:hero       # screenshot dell'hero a 1440 e 390 px in tests/output/
npm run test:shots      # screenshot di ogni sezione e di ogni passo
npm run test:keyboard   # tab, menu comandi, cambio pagina e lingua
npm run test:pdf        # /cv in PDF A4
```

**Parametri nell'URL:**
- `?scene=force` avvia la scena anche su macchine lente e in headless;
- `?scene=off` la spegne;
- `?hold` ferma la riga dei ruoli sul primo.

## Cosa è fatto

### 1. Fondamenta

- **Progetto.** Astro 7.4 statico, in inglese su `/` e in italiano su `/it/`, con gli stessi percorsi nelle due lingue.
- **Contenuti.** Stanno in `src/content/`, con gli schemi in `src/content.config.ts`. Ogni testo ha `en` e `it` nello stesso file. I dati vengono da `content/christian.md`, e dove manca qualcosa c'è `[DA COMPILARE]`.
- **Pagine.** Home, `/cv` e `/work/[slug]`, in tutte e due le lingue. Sono HTML semantico completo, leggibile senza JavaScript.
- **Lavori.** C'è un solo lavoro di esempio, fatto di segnaposto: sezione, indice e caso studio sono pronti per quelli veri.
- **Stampa di /cv.** Produce un A4 pulito di due pagine.
- **Caratteri.** Ospitati nel sito: Instrument Serif per saluto, titoli e numeri; Instrument Sans per i paragrafi lunghi; JetBrains Mono per interfaccia, etichette e log.
- **Token di design.** Sono in `:root` di `src/styles/global.css`.

### 2. Interfaccia di sistema

- **Header:**
  - nome e versione del portfolio;
  - navigazione tra parentesi quadre;
  - interruttore `[CV]` / `[PORTFOLIO]` e selettore `EN | IT`;
  - pulsante del menu comandi;
  - riga di stato `[x] Open to roles & collaborations, freelance`, che si accende e si spegne da `settings.yaml`.
- **Barra in basso.** A sinistra il log di build, con una riga per sezione presa da `ui.yaml`. A destra la riga viva: Ancona, ora locale e meteo attuale da Open-Meteo, con l'attribuzione nel footer.
- **Menu comandi.** Si apre con Ctrl/⌘+K o con `[⌘K]`, che su mobile diventa `[MENU]`. Comandi:
  - salto alle sezioni;
  - apertura del CV e dei lavori;
  - cambio lingua;
  - copia dell'email;
  - riduzione del movimento;
  - link esterni.
- **Cursore personalizzato.** Si attiva solo con mouse o trackpad.
- **Scroll e regia.** Scroll morbido con Lenis e GSAP ScrollTrigger. Manifesto, numeri ed esperienza restano fissati mentre si avanza tra i loro passi. Questi passi non dipendono dalla scena: funzionano anche quando la scena è spenta.
- **Transizioni tra pagine.** Sono gestite dal ClientRouter di Astro. Il canvas della scena resta tra una pagina e l'altra.

### 3. Motore della scena e hero

- **Motore** (`src/scene/engine.js`):
  - un unico InstancedMesh di cubi in vetro satinato;
  - linee sottili tra i cubi;
  - morph in GPU con caduta a cascata in ordine di costruzione;
  - disturbo a righe orizzontali solo durante le transizioni;
  - nebbia di profondità;
  - repulsione del mouse e parallasse;
  - evidenziazione per gruppi, pronta per un uso futuro.
- **Regia** (`src/scene/director.js`). Associa ogni sezione (`data-scene`) a una forma tramite `SHAPES` e a una posizione tramite `LAYOUT`.
- **Hero.** Il nucleo in orbita (`core` in `shapes.js`): al centro un gruppo di poliedri in vetro (tetraedri, ottaedri, icosaedri, dodecaedri) mescolati a qualche cubo, ognuno che gira sul proprio asse; intorno quattro anelli inclinati di cubi che scorrono di continuo lungo la loro orbita, con dei vuoti perché il movimento si veda. Il cubo blu è il pezzo in arrivo e viaggia su uno degli anelli. Su mobile gli anelli sono tre e i poliedri nove, e la forma sta tutta tra l'header e il saluto (ingombro in `core()`, posizione in `LAYOUT.mobile`). Il blocco grezzo della prima versione resta in `shapes.js` (`block`), non usato, se serve per un'altra sezione.
- **Effetti dell'hero.** Si accendono dalla forma (`core()` in `shapes.js`) e li applica `engine.js`:
  - `intro`: alla prima apertura i cubi esplodono dal centro e i poliedri si montano uno alla volta con un piccolo rimbalzo;
  - `open` e `tilt`: il cursore vicino al nucleo lo apre e fa accelerare le orbite, e la scena si inclina verso il cursore;
  - `dock`: ogni 3 secondi circa un cubo lascia il suo anello, vola al nucleo e si aggancia con un lampo blu; il posto vuoto si richiude piano;
  - `glow` e `fog`: un bagliore al centro del nucleo e una nebbia che stacca i cubi vicini da quelli lontani;
  - `trails`: scie leggere dietro i cubi in orbita, più lunghe quando le orbite accelerano;
  - `unwind`: uscendo dall'hero gli anelli si srotolano in nastri che scendono verso il manifesto, legati allo scroll; tornando su si riavvolgono. Su schermo stretto i cubi sfumano mentre passano dietro al testo.
- **Motore.** Ogni cubo può avere un'orbita (`orbit: [asse x, y, z, velocità]`) e ogni forma può chiedere dei poliedri (`polys`): il formato è descritto in testa a `shapes.js`. I poliedri crescono con la forma che li chiede e spariscono quando la sezione cambia.
- **Forme delle sezioni** (prima versione, scelte da Christian dal piano; tutte in `shapes.js`, collegate in `director.js`):
  - manifesto (`page`): una pagina wireframe che si riempie a ogni passo;
  - numeri (`number`): percentuale come griglia di 100 cubi che si dissolve, imbuto da→a con i collegamenti, conteggio a griglia. Quando un cubo vale più di uno, la scala `[1 ■ = N]` viene da `unit` in `stats.yaml` ed è visibile solo con la scena;
  - lavori (`screen`): la copertina campionata in cubi, che segue l'immagine nella pagina;
  - servizi (`graph`): un nodo per servizio, con passaggio del mouse e giro automatico;
  - esperienza (`map`): costa a linea sottile, arco Lisbona–Ancona e una torre di cubi sulla città della tappa;
  - stack (`modules`): un modulo per strumento, raggruppato come nella pagina, con passaggio del mouse;
  - contatti (`beacon`): un solo cubo d'accento che lampeggia.
  Su mobile servizi e stack non sono fissati: la forma ha opacità 0,4 (`alpha` in `SHAPES`) perché il testo le scorre sotto.
- **Avvicinamento alla reference to-portfolio** (scelte di Christian):
  - scena unica: ogni sezione porta il nucleo di poliedri e uno o due anelli in orbita (`withCore` in `shapes.js`), e su desktop la scena occupa quasi tutto lo schermo;
  - testo in pannelli HUD (classe `.hud`): angolini, intestazione tratteggiata, sfondo chiaro sfocato; caratteri di dimensione normale;
  - transizioni tra sezioni a barre chiare o blocchi di pixel (`src/scene/wipe.js`), solo con la scena attiva;
  - hero: un pianeta con gli anelli, come Saturno (`core` in `shapes.js`): guscio di cubi grigio medio che gira sul suo asse, quattro fasce di anelli piatti con la divisione vuota, velocità più lenta verso l'esterno, tre piccoli poliedri fermi come lune. Desktop 4.000 cubi, mobile 1.100;
  - sfondo più grigio con vignettatura e fasce scure in alto e in basso; `--ink-2` più scuro (#33383f) per restare leggibile ai bordi;
  - contatti (`gate`): anelli larghi e piatti di cubi che girano intorno al pannello, con il cubo blu sopra;
  - esperienza: il mondo a continenti pieni in cubi grigio scuro (attributo `tone` dei punti, `aTone` nel motore). La maschera delle terre è `src/scene/land.js`, generata da Natural Earth (world-atlas, land-50m, dominio pubblico) a 1°.
- **Animazioni dell'interfaccia** (`src/scripts/reveal.js`): titoli che entrano parola per parola, etichette che si decodificano, numeri che contano e fonti che si scrivono a ogni passo, link e cursore magnetici. Con reduced motion e senza JavaScript non si attiva nulla e il testo resta tutto visibile.
- **Livelli.** Desktop con 4.000 cubi, mobile con 1.100.
- **Quando la scena si spegne.** Senza WebGL2, con il risparmio dati attivo, con poca memoria o CPU, o se resta sotto i 30 fps per circa due secondi. In tutti questi casi il sito resta completo.

## Cosa manca rispetto al piano, e in che ordine conviene continuare

1. **Forme delle sezioni** (passo 4 del piano). C'è una prima versione di tutte; restano:
   - la rifinitura con Christian, forma per forma;
   - la transizione dalla home al caso studio;
   - la schermata dei lavori con le copertine vere (oggi campiona il segnaposto).

   Per ogni forma servono tre cose: un generatore in `src/scene/shapes.js`, una voce in `SHAPES` e una in `LAYOUT` in `director.js`. I dati arrivano dall'HTML con attributi `data-` (`data-shape`, `data-city`, `data-node`, `data-tool`, `data-cover`).
2. **Mobile** (passo 5). Restano da fare l'impaginazione e le forme pensate per 390 px, decidendo dove stanno le forme rispetto al testo. Va decisa anche la strategia di avvio della scena su telefono (vedi i numeri qui sotto).
3. **Versione statica** (passo 6). Servono illustrazioni per la versione senza JavaScript, con reduced motion e sui dispositivi deboli. Oggi in questi casi si vede solo il testo sulla nebbia, che resta comunque completo e leggibile. Il piano prevede di generarle al build con gli stessi generatori: per questo `shapes.js` non usa il DOM.
4. **Verifica finale** (passo 7):
   - Lighthouse su mobile con la scena attiva: almeno 85 in performance e almeno 95 in accessibilità;
   - screenshot di ogni sezione a 1440 e 390 px;
   - prove su Safari, Firefox e telefoni veri.
5. **Contenuti e deploy:**
   - i lavori veri, con un file per lavoro in `projects/` (le istruzioni sono dentro `example-project.yaml`);
   - prima del deploy: `site` in `astro.config.mjs` per canonical e hreflang assoluti, un'immagine og:image e una decisione sul meteo.

## Scelte che ho preso io e che Christian può cambiare

- **Sans dei paragrafi.** Instrument Sans: è della stessa famiglia di Instrument Serif, sobrio, e con il mono non litiga.
- **Accento.** Il blu freddo `#2A44E8`, con contrasto misurato sul fondo. Si cambia in `global.css` e in `uAccent` di `engine.js`.
- **Nebbia.** Il grigio chiaro freddo va da `#F5F7FA` a `#CBD1D8`.
- **Testi scritti da me** partendo da `content/christian.md`: la frase dell'hero, il manifesto, i titoli delle sezioni, il profilo del CV, le descrizioni dei servizi, le traduzioni in inglese, le etichette e le righe del log. Vanno riletti.
- **Numeri visibili.** Sono 5, in questo ordine: 10 clienti, ~60%, 68.313 impression, 15 → 6, ~2.000 → 60+. Fatturati, progetti e Grizzly sono spenti in `stats.yaml`.
- **Fatturati nel CV.** I punti del CV li riportano come il CV originale di Christian (circa 12.000 € e circa 150.000 € a trimestre). Se non li vuole, si tolgono da `experience.yaml`.
- **Ordine del CV.** Va dalla più recente: Clion, da aprile 2026, viene prima di Ctrl Studio, da marzo 2026.
- **Gruppo "Sales" nello stack.** Contiene Apollo.io e LinkedIn, presi dall'esperienza in Ctrl Studio.
- **Sezioni fissate.** Sono manifesto, numeri ed esperienza, con circa 72 svh di scroll per passo. Su mobile il manifesto mostra un paragrafo alla volta.
- **Hero:**
  - 14 poliedri e 4 anelli su desktop, 9 poliedri e 3 anelli su mobile (circa 300 cubi in forma);
  - velocità e inclinazioni degli anelli, dimensioni del nucleo: tutto in `core()` in `shapes.js`;
  - le misure di Lighthouse qui sotto sono della prima versione dell'hero, con il blocco: vanno rifatte;
  - sotto il saluto i ruoli ruotano dalla lista in `profile.yaml`, partendo sempre dal primo.
- **Avvio della scena.** Parte dopo il contenuto, quando il browser è libero, su tutti i dispositivi. Misure su mobile nel mio ambiente (CPU lenta e WebGL emulato in software, quindi stime pessimistiche):
  - **99** in performance senza scena, perché qui la macchina ha meno di 3 core e la scena si spegne da sola;
  - **71** con la scena forzata, con il tempo di blocco a 2,4 s;
  - **96** in una prova precedente in cui la scena partiva al primo gesto, con un'illustrazione statica al suo posto fino ad allora.

  È una scelta da fare insieme al lavoro sul mobile.
- **Meteo.** Viene da Open-Meteo, chiamato dal browser. Dopo un errore riprova solo dopo 10 minuti. Il piano gratuito vale solo per uso non commerciale: prima del deploy va deciso se restare così o passare da un piccolo proxy con cache.

## Verifiche fatte su questa base

- **Build.** `npm run build` termina senza errori e senza avvisi.
- **Console.** Pulita su home, caso studio e /cv, in tutte e due le lingue, navigando con il ClientRouter e con il menu comandi. L'unico errore è la richiesta meteo, bloccata dalla rete del mio ambiente di test.
- **Senza JavaScript.** Tutte le sei pagine hanno il contenuto completo nell'HTML, e gli screenshot a pagina intera a 1440 e 390 px si leggono. Con reduced motion il sito funziona senza scena e senza sezioni fissate.
- **Hero.** Screenshot a 1440 e 390 px in `docs/screenshots/`.
- **Tastiera.** L'ordine di tabulazione è corretto e il focus è visibile ovunque. Ctrl/⌘+K apre il menu, e le frecce con Invio portano a sezioni, pagine e lingua.
- **Limiti.** Ho visto la scena solo con il rendering software di Chrome headless. Non ho provato Safari e Firefox né telefoni veri.
