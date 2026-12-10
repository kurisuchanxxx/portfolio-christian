# Concept: tre direzioni

Dai riferimenti ho preso tre cose. Da to-portfolio, un solo oggetto che si trasforma da una sezione all'altra. Da leandropuca, la tipografia usata come immagine e i numeri come prova. Da rmoon, la chiarezza delle prime righe: chi è, cosa fa, come contattarlo. Le tre direzioni partono da qui, ma ognuna ha un'idea presa da Christian: uno che costruisce (siti, gestionali, automazioni), che vende (outbound, pipeline) e che firma il suo studio con un tasto, Ctrl.

Valgono per tutte e tre: il contenuto sta in HTML semantico sotto la scena e la scena si carica dopo; in 5 secondi l'hero dice nome, ruolo, una frase e come contattarlo; /cv ha la stessa palette e gli stessi caratteri, senza scena; c'è una versione statica curata per reduced motion e per i dispositivi deboli.

---

## A. Compile

- **Idea portante.** Migliaia di piccoli cubi opachi, un unico InstancedMesh in Three.js, costruiscono sezione dopo sezione le cose che Christian costruisce. Lo scroll è una compilazione: ogni sezione è un passo di build e i cubi si riassemblano nel suo risultato.
- **Cosa racconta.** Dal brand all'automazione, alla lettera: i cubi passano da un marchio a una pagina, a un gestionale, a un flusso di automazione.
- **Palette.** Carta #EEEBE4, inchiostro #121212, grigio per il testo secondario #5C5952. Accento blu cobalto #2233FF, solo su caret, stato attivo e il cubo "in costruzione". È l'unica direzione chiara delle tre: si stacca dai portfolio neri e ha il lusso di una stampa editoriale.
- **Caratteri.** Instrument Serif per titoli e manifesto, anche in corsivo, più JetBrains Mono per interfaccia, etichette e log.
- **Hero.** Il nome in Instrument Serif molto grande, sotto il ruolo e una frase. Dietro, i cubi neri compongono la parola `ctrl` in voxel, che ruota piano e si disperde al passaggio del cursore. In basso una riga di log in mono scrive in tempo reale: `> build christian-ray-lantieri v1.0 · brand ✓ web ✓ software ✓ automation …`
- **Transizione principale.** I cubi si staccano dalla forma e ricadono in ordine nella successiva, mentre il log stampa il passo. Manifesto: il wireframe di una pagina. Numeri: colonne di cubi che si contano davvero, 10 cubi per i 10 clienti e 8 per i progetti consegnati. Lavori: la schermata del progetto pixelata in cubi, campionata dall'immagine. Servizi: un grafo di nodi come un flusso n8n. Timeline: una mappa d'Europa in voxel con l'arco Lisbona → Ancona. Contatti: resta un solo cubo che lampeggia come un cursore.
- **Mobile e statico.** Su mobile circa un quarto dei cubi e una forma per schermata, in verticale. Nella versione statica ogni forma diventa un'illustrazione isometrica in SVG.

## B. Pipeline

- **Idea portante.** Un campo di 2.000 punti, uno per ogni persona contattata con Flexistaff, che scorre come un funnel commerciale: i punti compongono il nome, poi si incanalano, si filtrano e diventano numeri e progetti. È la direzione tipografica e generativa: canvas 2D o OGL, leggera.
- **Cosa racconta.** L'altra metà di Christian, quella business: trasforma contatti in clienti e clienti in prodotti. I numeri non decorano la pagina: sono il campo stesso che si condensa.
- **Palette.** Nero #0A0A0A, bianco caldo #EDEBE6, grigio #8C8A85. Accento arancio segnale #FF5A1F, solo per i punti "convertiti" e per lo stato live.
- **Caratteri.** Archivo variabile, con l'asse di larghezza da extra condensed a normale e pesi alti, più IBM Plex Mono.
- **Hero.** CHRISTIAN RAY LANTIERI in Archivo extra condensed a tutta pagina, fatto dei 2.000 punti che respirano e seguono il cursore. Sotto, due righe in chiaro con il ruolo doppio, builder e business, e il contatto diretto. Nessun ritratto in apertura: la foto in bianco e nero arriva nella bio.
- **Transizione principale.** Il funnel. Allo scroll i punti escono dalle lettere e scendono in un imbuto che si stringe. Nella sezione numeri, fissata durante lo scroll, ogni numero è un piccolo funnel con la sua fonte, mai mescolato con gli altri: Flexistaff, 2.000 contatti → oltre 60 partnership; Clion, 15 conversazioni → 6 opportunità. Il campo si riduce davvero mentre il contatore scorre: i punti scartati sfumano nel grigio, quelli convertiti diventano arancio. Lavori: una grande composizione tipografica dei nomi dei progetti; al passaggio il nome si allarga sull'asse di larghezza e i punti compongono in mezzatinta l'anteprima. Timeline: i punti si allineano in una sola linea, che diventa l'asse degli anni.
- **Mobile e statico.** Su mobile il nome va su quattro righe e il funnel diventa verticale a schermo intero. Nella versione statica il nome è testo e i numeri restano grandi, senza animazione.

## C. Keystroke

- **Idea portante.** Un solo oggetto 3D: il tasto Ctrl, un keycap in resina nera opaca reso come uno scatto di prodotto, con luce da studio, ombre morbide e retroilluminazione ambra. Il nome dello studio diventa l'oggetto che tiene insieme il sito.
- **Cosa racconta.** Ctrl vuol dire controllo: Christian segue tutto il processo. Il tasto, esploso in strati, mostra lo stack che costruisce, dal brand all'automazione.
- **Palette.** Grafite calda #121110, avorio #ECE8E1, grigio #8F8B84. Accento ambra #FFB547, usato solo come luce: il LED sotto il tasto, il focus, lo stato attivo.
- **Caratteri.** Geist per titoli, testo e legende dei tasti, più Departure Mono per dati, etichette e versioni (carattere pixel con licenza OFL, ospitato nel sito).
- **Hero.** Il keycap al centro, grande, ruota di pochi gradi seguendo il mouse; sopra il nome in Geist, sotto il ruolo e la frase. Se si preme davvero Ctrl sulla tastiera, o si tocca il tasto su mobile, il tasto si abbassa con il suo scatto e la luce ambra si accende. Così la navigazione da tastiera entra nel concept: Ctrl/⌘+K apre un menu comandi per saltare alle sezioni, aprire /cv, cambiare lingua e copiare l'email.
- **Transizione principale.** La vista esplosa. Allo scroll il tasto si separa in strati che si allontanano in verticale: ogni strato è un servizio (brand, sito, software, automazione) e la sua etichetta in mono gli si aggancia accanto. Lavori: la faccia superiore del tasto diventa uno schermo che mostra il progetto. Timeline: i tasti si moltiplicano in una fila di tastiera, un tasto per ruolo, e quello attivo si illumina. Contatti: accanto a Ctrl compare la C, e copiare l'email vuol dire premere Ctrl + C.
- **Mobile e statico.** Su mobile c'è uno strato per schermata con il tasto in alto. La versione statica usa render pre-calcolati dello stesso tasto (immagini AVIF), quindi lo stile resta identico.

---

## Confronto

|  | A. Compile | B. Pipeline | C. Keystroke |
|---|---|---|---|
| Lato di Christian | builder | business | il marchio, che tiene insieme i due lati |
| Lettore servito meglio | studi creativi | recruiter e aziende: i numeri arrivano subito | clienti potenziali |
| Peso tecnico | alto: morphing di migliaia di istanze | basso-medio: 2D o OGL | medio: un modello, luci, uno shader |
| Rischio principale | se curato poco, somiglia a to-portfolio | il nome fatto di punti richiama leandropuca | regge solo se il render è all'altezza di uno scatto di prodotto |
| Prestazioni su mobile | le più difficili | le migliori | buone |

**Raccomandazione: C.** Nessuno dei tre riferimenti fa qualcosa di simile, lega il sito al marchio Ctrl Studio e si ricorda in una frase: "il sito del tasto Ctrl". In più trasforma la navigazione da tastiera, che il brief chiede come vincolo, in parte dell'idea. Si può prendere da B il trattamento della sezione numeri, i funnel con la fonte, senza aggiungere una seconda idea portante. Il rischio è tutto nella qualità del render: se al primo giro di screenshot non regge il confronto con i riferimenti, la direzione di riserva è B.

## Per scegliere

Basta rispondere con la lettera, A, B o C, e con eventuali modifiche: palette, caratteri o singole idee da spostare da una direzione all'altra. Con la scelta scrivo il piano (passo 2 del brief): struttura dei file, scene, ordine di lavoro.

## Scelta

4 dicembre 2026: Christian ha scelto **A, Compile**, con modifiche. Il tono è etereo e tech, sul modello di to-portfolio, con cubi chiari in vetro satinato su una nebbia grigio chiaro fredda. Da siman.li arrivano l'hero, la riga viva e lo stato. La timeline usa una mappa a linea sottile. Dalla B prende la sezione numeri, dalla C il menu comandi. Il concept aggiornato e il piano sono in `plan.md`.
