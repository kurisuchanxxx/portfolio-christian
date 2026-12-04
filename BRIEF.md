# Obiettivo

Costruisci il sito personale di Christian Ray Lantieri: un portfolio che funzioni anche da CV. Deve stare al livello dei siti premiati su Awwwards come Site of the Day. Per arrivarci servono un'idea visiva forte e riconoscibile, un movimento curato in ogni passaggio e un'estetica premium e di lusso. Questa è la prima versione da far girare in locale. Dominio e deploy arrivano dopo.

Punta in alto. Un sito corretto ma simile a mille template è un risultato fallito, anche se funziona.

# Chi è Christian e chi leggerà il sito

Christian ha fondato Ctrl Studio (ctrlstudio.it), uno studio digitale nelle Marche. Lo studio segue la strategia digitale completa, dal brand fino all'ultima automazione. I siti web sono il suo punto di forza e ora si sta allargando ai gestionali e al software su misura. Christian lavora con Webflow, Astro + Sanity e WordPress, e costruisce molto con strumenti AI.

Il sito ha due tipi di lettori, e vanno serviti entrambi:
- chi deve restare colpito, cioè clienti potenziali e studi creativi, che esplorano con calma;
- chi lo legge come CV, cioè aziende e recruiter, che hanno trenta secondi per capire esperienza, competenze e contatti.

# Riferimenti

In /references ci sono gli screenshot a pagina intera di tre portfolio, in PDF. Guardali prima di tutto. Non vanno copiati: indicano il livello da raggiungere. Da ognuno prendi questo:

- to-portfolio.pdf: tutto il sito è una sola scena 3D, con poliedri chiari che orbitano lungo traiettorie di punti. Quando scorri, la scena cambia: si scompone in griglie di barre e pixel, diventa un planisfero e poi torna. L'interfaccia è in stile sistema o terminale, con testo monospace, etichette tra parentesi quadre e numeri di versione. Qui conta l'idea che un solo elemento visivo faccia da filo conduttore e si trasformi da una sezione all'altra.
- leandropuca.pdf (leandropuca.it): fondo nero, un ritratto in bianco e nero, il nome enorme in un carattere condensato reso a matrice di punti e un solo colore d'accento lime. Ci sono numeri in evidenza, come anni di esperienza e prodotti lanciati, e i progetti sono elencati come una grande composizione tipografica. Qui conta la forza della tipografia e la prova concreta data dai numeri.
- rmoon.pdf (rmoon.me): in apertura una luna fatta di particelle, poi una bio di due righe centrata, un invito alla call e la lista dei clienti, quindi una griglia fitta di lavori con testimonianze in mezzo. Qui conta la chiarezza: in pochi secondi capisci chi è, cosa fa e come contattarlo.

# Direzione

- Il lusso nasce dalla sottrazione: una palette monocromatica con al massimo un accento, molto spazio vuoto, tipografia di carattere e animazioni lente e precise. A fare la differenza è la cura dei dettagli, non il numero di effetti.
- Serve una sola idea forte, in WebGL o tipografica e generativa. Deve accompagnare tutto il sito e trasformarsi tra le sezioni. Meglio ancora se racconta qualcosa di Christian, cioè uno che costruisce cose dal brand all'automazione.
- Lo scroll va pensato come una regia: sezioni fissate durante lo scorrimento, transizioni tra le pagine, cursore personalizzato. Il preloader mettilo solo se dura poco e aggiunge qualcosa.
- Su mobile serve una versione ripensata per lo schermo piccolo, non il desktop rimpicciolito.

# Contenuti

Sezioni della home: hero (nome, ruolo, una frase), manifesto o bio breve, numeri chiave, lavori selezionati (ogni lavoro ha la sua pagina caso studio), servizi e competenze, esperienza in forma di timeline, stack e strumenti, contatti.

Modalità CV: una route /cv, raggiungibile anche da un interruttore visibile nell'header. Mostra gli stessi contenuti in un'impaginazione sobria e veloce da scorrere, con un foglio di stile di stampa che produce un PDF A4 pulito. È lo strumento con cui il sito serve il secondo tipo di lettore, quindi deve essere elegante quanto il resto, solo più calmo.

Lingue: inglese e italiano. L'inglese è la lingua principale: è quella della home e della route /cv. L'italiano è la versione secondaria, raggiungibile da un selettore di lingua nell'header. Tieni la struttura pronta per entrambe le lingue fin da subito.

Tutti i testi e i dati vanno in file di contenuto strutturati (Astro content collections), separati dal codice, così Christian li compila da solo e più avanti si possono spostare su Sanity. Se in /content trovi informazioni su Christian, usale. Dove ti manca un'informazione metti un segnaposto realistico con il marcatore [DA COMPILARE]. Come lavori segnaposto usa: sito di Ctrl Studio, Ink (gestionale SaaS per tatuatori), ctrlOS (gestionale interno con AI). Le immagini sono segnaposto con le proporzioni giuste.

# Tecnica

Astro come base, perché è lo stack di Christian e produce un sito statico veloce. Per il 3D usa Three.js oppure OGL, per lo scroll GSAP con ScrollTrigger e Lenis. Il resto sceglilo tu.

Vincoli che contano:
- Il contenuto deve stare tutto in HTML semantico, leggibile senza JavaScript, così il CV resta indicizzabile e leggibile dai sistemi di screening.
- La scena WebGL si carica dopo il contenuto. Su dispositivi deboli e con prefers-reduced-motion attivo passa a una versione statica curata.
- Navigazione completa da tastiera e contrasti leggibili anche sulla palette scura.

# Come procedere

1. Studia i riferimenti e proponi tre direzioni di concept. Per ognuna scrivi in poche righe: nome, idea portante, palette, coppia di caratteri, come funzionano l'hero e la transizione principale. Salvale in docs/concept.md e fermati: la scelta spetta a Christian.
2. Con il concept scelto, scrivi un piano breve: struttura dei file, scene, ordine di lavoro.
3. Costruisci.

Prima di dire che hai finito, verifica da solo:
- npm run build termina senza errori e la console del browser è pulita;
- con Playwright fai screenshot di ogni sezione a 1440px e a 390px, guardali e confrontali con il livello dei riferimenti, e correggi quello che non regge il confronto;
- su mobile Lighthouse dà almeno 85 in performance e almeno 95 in accessibilità;
- la versione con reduced motion e la stampa di /cv funzionano.

Alla fine scrivi cosa resta da compilare e quali scelte hai fatto che Christian potrebbe voler cambiare.
