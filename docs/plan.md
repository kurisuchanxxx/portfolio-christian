# Piano: Compile

Il concept è la direzione A di `concept.md`, con le modifiche di Christian del 4 dicembre 2026. Questo piano è il passo 2 del brief: costruisco solo dopo l'ok.

## 1. Il concept, come è stato deciso

- **Tono.** Etereo e tech, con to-portfolio come riferimento principale. Il fondo è grigio chiaro freddo, con una luce diffusa al centro come una nebbia luminosa. I cubi sono chiari, in vetro satinato semitrasparente, con ombre morbide e linee sottili che li collegano. Un leggero disturbo a righe orizzontali compare solo durante le transizioni.
- **Idea portante.** I cubi compongono le cose che Christian costruisce. Ogni sezione è un passo di build, e il log in basso lo racconta. Non uso poliedri né catene orbitali.
- **Palette.** I contrasti sono misurati sul punto più chiaro e su quello più scuro del fondo.

| Ruolo | Colore | Contrasto sul fondo |
|---|---|---|
| Nebbia, centro | #F5F7FA | |
| Nebbia, base | #E3E7EC | |
| Nebbia, bordi | #CBD1D8 | |
| Testo | #14171C | da 11,7 a 16,7 |
| Testo secondario | #4F5763 | da 4,8 a 6,8 |
| Linee sottili (solo decorative) | #9AA2AD | |
| Accento, blu freddo | #2A44E8 | da 4,4 a 6,3 |

  L'accento serve per tre cose sole: lo stato live, il cubo in costruzione e il focus da tastiera.
- **Caratteri.** Instrument Serif, anche in corsivo, per il saluto, i titoli, il manifesto e i numeri grandi. JetBrains Mono, pesi da 300 a 500, per l'interfaccia di sistema, le etichette, il log e il testo corrente. Li carica la Fonts API di Astro, con hosting locale e preload del corsivo dell'hero.
- **Interfaccia di sistema.** Pochi elementi, e ognuno ha una funzione:
  - in alto a sinistra il nome e `PORTFOLIO v1.0.0`;
  - in alto a destra la navigazione tra parentesi quadre: `[WORK] [ABOUT] [CONTACT]`, poi `[CV]`, `[EN|IT]` e `[⌘K]`;
  - sotto la navigazione, la riga di stato `[x] Open to opportunities`, presa dai file di contenuto;
  - in basso a sinistra il log di build;
  - in basso a destra la riga viva: `● ANCONA, IT · 12:23 CET · 9°C · CLOUDY`. Il pallino è lo stato live, che si accende solo quando ora e meteo sono dati veri.
- **Menu comandi.** Si apre con Ctrl/⌘+K o con `[⌘K]`, che su mobile è il menu del sito. Comandi: sezioni, lavori, /cv, lingua, copia email, LinkedIn, GitHub, Ctrl Studio, riduci movimento. Non c'è nessun Ctrl+C globale.

## 2. Struttura dei file

```
astro.config.mjs        i18n (en senza prefisso, it in /it/), Fonts API, sitemap
src/
  content.config.ts     schemi Zod di tutte le collezioni
  content/
    settings.yaml       open to opportunities on/off, versione, email, social, coordinate e fuso di Ancona
    profile.yaml        nome, ruolo, frase dell'hero, manifesto
    stats.yaml          numeri chiave: valore, fonte, contesto, forma in scena, visibile sì/no
    experience.yaml     ruoli e formazione, con città e anni (alimenta timeline e mappa)
    services.yaml
    stack.yaml
    projects/*.yaml     un file per lavoro: dati comuni e testi brevi
    case-studies/en/*.md, case-studies/it/*.md   testo dei casi studio
    ui.yaml             etichette dell'interfaccia e del menu comandi
  pages/                index, cv, work/[slug]; le stesse in /it/
  layouts/Base.astro    head, header, riga viva, menu comandi, canvas persistente tra le pagine
  components/           Header, Status, LiveLine, BuildLog, CommandMenu, Cursor, una sezione per file, CV
  scene/
    index.ts            avvio dopo il contenuto, scelta del livello, passaggio allo statico
    renderer.ts         renderer, camera, nebbia, passaggio finale con le righe
    cubes.ts            InstancedMesh e materiale in vetro satinato (shader)
    links.ts            linee tra i cubi, calcolate nello stesso shader del morph
    director.ts         regia: sezione e avanzamento dello scroll → forma e transizione
    shapes/             un generatore per forma: block, page, stats, screen, graph, map, stack, cursor
  lib/                  i18n, live.ts (ora e meteo), motion.ts (Lenis + GSAP ScrollTrigger)
  styles/               tokens.css, base.css, cv.css, print.css
scripts/
  build-map.ts          coste e città da Natural Earth (world-atlas, pubblico dominio)
  build-static.ts       fallback SVG generati dagli stessi generatori di forme
tests/                  Playwright: screenshot, reduced motion, stampa di /cv
```

Ho fatto tre scelte di struttura:
- **Due lingue nello stesso file.** I testi brevi hanno il formato `{ en, it }`: Christian modifica un file solo e vede entrambe le lingue, e il passaggio a Sanity è diretto.
- **Una sola fonte per le forme.** Lo stesso codice calcola le posizioni dei cubi per la scena e, al build, le illustrazioni SVG della versione statica. Le due versioni restano coerenti.
- **Gli stessi percorsi nelle due lingue.** `/work/ctrlos` corrisponde a `/it/work/ctrlos`, e il selettore di lingua porta sempre alla pagina gemella.

## 3. Scene

| Sezione | Cosa compongono i cubi | Cosa c'è a schermo | 390 px |
|---|---|---|---|
| Hero | Il blocco grezzo: un cubo fatto di circa 3.000 cubi, appena aperto, che ruota piano nella nebbia dietro il saluto. Il cursore apre un varco tra i cubi vicini. | "Hi, I'm Christian," in Instrument Serif corsivo enorme, con il ruolo sotto. Lo stato in alto a destra, la riga viva in basso. Mentre la scena si carica, il log scrive `> loading scene 64%`, quindi non serve un preloader. | Saluto su due righe, blocco più piccolo dietro, nel terzo superiore. |
| Manifesto | Il blocco si apre e si ricompone nel wireframe di una pagina web, il primo artefatto che Christian costruisce. | Bio breve in serif, rivelata frase per frase. La sezione resta fissata durante lo scroll. | Wireframe di una pagina mobile. |
| Numeri | Un numero per volta, con la sezione fissata, e ogni numero ha la sua fonte. Funnel: Flexistaff, 2.000 contatti → oltre 60 partnership; Clion, 15 conversazioni → 6 opportunità. I cubi scartati sfumano nella nebbia e restano quelli convertiti. Conteggi: 10 clienti nei primi 5 mesi di Ctrl Studio, cioè 10 cubi; 68.313 impression in tre mesi per ctrlstudio.it. Percentuale: un blocco da 100 cubi di cui 60 si dissolvono, il 60% di tempo risparmiato. Quando un cubo vale più unità la scala è dichiarata, per esempio `1 ■ = 10`. | Numero grande in serif. Etichetta e fonte in mono, per esempio `[SRC: CV · FLEXISTAFF 2024]`. | Stessa sequenza, con meno cubi e la scala dichiarata. |
| Lavori | Per ogni lavoro, la schermata del progetto in cubi, pixelata a partire dall'immagine; le linee disegnano la cornice della finestra. Tra un lavoro e l'altro: righe orizzontali e nuovo campionamento. Al clic la schermata resta e si allarga nell'header del caso studio, con View Transitions e canvas persistente. | 4 lavori in evidenza: ctrlOS, Founder's Dilemma, Ink e il sito di Ctrl Studio. Per ciascuno titolo in serif, `[01/04]`, anno, ruolo e stack in mono, `[VIEW CASE]`. Sotto, gli altri 6 lavori in un indice compatto in mono. | Schermata verticale; l'indice diventa una lista. |
| Servizi e competenze | Un grafo di nodi come un flusso di automazione: Brand → Sito → Gestionale → Automazione, più un ramo Business (outbound, pipeline) che rientra. Ogni nodo è un gruppo di cubi e le linee sono i collegamenti. | Lista dei servizi. Il passaggio del mouse o il focus su una voce accende il suo nodo. | Grafo verticale. |
| Esperienza | Una mappa disegnata a linea sottile, con tratto da schizzo a penna come il paesaggio di siman.li: coste di Portogallo, Spagna, Francia meridionale e Italia, disegnate man mano che si scorre, con l'arco Lisbona ↔ Ancona. I cubi viaggiano lungo l'arco e si posano sulla città di ogni tappa: Ancona 2019, Lisbona 2021, Ancona 2022, Lisbona 2023–2025, Marche 2025, Ancona 2026. | Le tappe della timeline, una alla volta, con ruolo, luogo e anni. | Mappa fissata nella metà alta, tappe che scorrono sotto. |
| Stack | Una griglia ordinata di cubi, uno per strumento, raggruppati: Web, Infrastruttura e dati, AI e automazione, Design e app, Business. | I nomi degli strumenti in mono; il passaggio su un nome solleva il suo cubo. | Griglia a 4 colonne. |
| Contatti | Tutti i cubi si raccolgono in uno solo, in accento, che lampeggia come un cursore accanto all'email. | Email grande in serif; LinkedIn, GitHub e Ctrl Studio tra parentesi quadre; il log chiude con `> build complete · v1.0.0`. | Uguale. |

**Come funziona la transizione.**
- **Il morph.** Avviene in GPU: ogni cubo ha una posizione di partenza, una di arrivo e un ritardo, così i cubi ricadono in ordine, a cascata, invece di muoversi tutti insieme.
- **Le righe.** Il disturbo a righe sta nel passaggio finale del rendering, e la sua intensità segue la velocità della transizione: a scena ferma è zero.
- **Lo scroll.** Lenis e GSAP ScrollTrigger guidano lo scorrimento. Manifesto, numeri, lavori ed esperienza restano fissati mentre la scena cambia stato.
- **Il cursore.** È un mirino sottile, attivo solo con mouse o trackpad.

**Contenuto, prestazioni e fallback.**
- **Prima il contenuto.** HTML e CSS arrivano completi, con il fondo a nebbia già in CSS. La scena si importa dopo il `load`, quando il browser è libero, e il canvas entra in dissolvenza.
- **Livelli.**

| Livello | Cubi | Densità dei pixel (DPR) | Righe nelle transizioni |
|---|---|---|---|
| Desktop | circa 3.000 | fino a 1,75 | piene |
| Mobile | circa 800 | fino a 1,5 | leggere |

  Si passa alla versione statica in quattro casi: prefers-reduced-motion attivo, nessun WebGL2, risparmio dati attivo, oppure meno di 30 fps per 2 secondi.
- **Versione statica.** Usa gli SVG delle stesse forme sullo stesso fondo e mappa disegnata. Con reduced motion non c'è scroll morbido, nessuna animazione legata allo scroll e nessuna sezione fissata.

## 4. Pagine oltre la home

- **Casi studio, 4 pagine.** Ognuna ha un header con la schermata in cubi, poi contesto, cosa ha fatto Christian, stack e risultati (solo quelli presenti in `content/christian.md`), e infine il link al lavoro successivo.
- **/cv.** Un'impaginazione calma, con gli stessi token e senza scena: intestazione con nome, ruolo, contatti e stato, poi profilo, esperienza, formazione, lavori selezionati, competenze, stack e lingue. Il pulsante `[PRINT / PDF]` apre la stampa. Il foglio di stampa produce un A4 nero su bianco, con gli URL scritti per esteso e le voci mai spezzate tra due pagine. Dall'header, `[CV]` e `[PORTFOLIO]` portano da una vista all'altra.

## 5. Ordine di lavoro

1. **Fondamenta.**
   - Progetto Astro 7 (oggi 7.4, richiede Node 22) con i18n, Fonts API e token.
   - Collezioni compilate da `content/christian.md`: inglese scritto da me, italiano dalla fonte, segnaposto `[DA COMPILARE]` dove manca qualcosa.
   - Tutte le pagine in HTML semantico, nelle due lingue, e la stampa di /cv.
   - Controllo: il build passa e il sito si legge completo senza JavaScript.
2. **Interfaccia di sistema.** Header, stato, versione, riga viva (ora e meteo), log, menu comandi, cursore, Lenis e ScrollTrigger con le sezioni fissate.
3. **Motore della scena.** Renderer, cubi in vetro satinato, linee, nebbia, righe, morph e regia, partendo dall'hero. Appena l'hero è a posto ti mando gli screenshot e intanto proseguo, così Christian può correggere la rotta presto.
4. **Forme.** Una per sezione, nell'ordine della pagina, poi la transizione verso i casi studio.
5. **Mobile.** Impaginazione e forme verticali a 390 px.
6. **Fallback.** Scelta del livello, SVG statici e reduced motion.
7. **Verifica e rifinitura.** È la lista del brief:
   - build senza errori e console pulita;
   - screenshot di ogni sezione a 1440 e 390 px, confrontati con to-portfolio e siman.li, correggendo quello che non regge;
   - Lighthouse su mobile: almeno 85 in performance e almeno 95 in accessibilità;
   - reduced motion, stampa di /cv in A4, navigazione completa da tastiera.
8. **Consegna.**
   - Non posso fare push sul repo, quindi consegno uno zip del progetto senza node_modules, da copiare nella root del repo.
   - Insieme allo zip: gli screenshot, il PDF del CV e la nota finale con cosa resta da compilare e quali scelte rivedere.

## 6. Scelte che Christian può cambiare all'ok

- **Ruolo nell'hero.** Il materiale ne usa tre. Propongo "Founder of Ctrl Studio", con sotto una riga che tiene insieme le due facce: costruisce e vende prodotti digitali, dal brand all'automazione. È da confermare.
- **Numeri.** Ne mostro 5, quelli della tabella. I fatturati (12.000 € nei primi 5 mesi di Ctrl Studio, 150.000 € a trimestre in Grizzly) sono nei dati ma spenti; si accendono da `stats.yaml`.
- **Lavori.** 4 in evidenza con la loro pagina; gli altri 6 nell'indice, senza pagina finché non ci sono materiali.
- **Esperienze precedenti.** Il tirocinio del 2022 e Mondadori sono nei dati ma esclusi dalla home e da /cv, come suggerisce il materiale.
- **Ritratto.** Il materiale non lo prevede e l'hero non lo usa. Se Christian lo vuole, il posto giusto è il manifesto.
- **Meteo.** Viene da Open-Meteo e si chiede dal browser, senza chiave. Il piano gratuito è riservato all'uso non commerciale e chiede l'attribuzione CC BY 4.0, quindi metto il credito nel footer. Prima del deploy va deciso se restare così o passare da un piccolo proxy con cache. L'ora non usa nessun servizio: è calcolata nel browser sul fuso di Roma.
- **Testo lungo in mono.** Il testo corrente è in JetBrains Mono, per restare dentro la coppia di caratteri. Se nei casi studio pesa, si aggiunge un terzo carattere solo per i paragrafi lunghi.
