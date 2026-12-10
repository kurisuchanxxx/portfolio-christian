# Portfolio Christian Ray Lantieri

Portfolio e CV di Christian. Astro 7 statico, Three.js per la scena, GSAP ScrollTrigger e Lenis per lo scroll. Il brief è in `BRIEF.md`, concept e piano in `docs/`, lo stato del lavoro in `docs/handoff.md`.

## Comandi

- `npm install`: serve Node 22.23.4 o successivo.
- `npm run dev`: http://localhost:4321.
- `npm run build`, poi `npm run preview`.
- Test, con `preview` attivo: `npm run test:hero`, `test:shots`, `test:keyboard`, `test:pdf`. Serve Chromium: `npx playwright install chromium`, oppure `CHROME_PATH` verso un Chrome già presente.
- Parametri nell'URL: `?scene=force` (scena anche in headless), `?scene=off`, `?hold` (ruoli dell'hero fermi).

## Dove stanno le cose

- **Contenuti:** `src/content/` (`*.yaml`, `projects/`, `case-studies/{en,it}/`). Gli schemi sono in `src/content.config.ts`, il caricamento in `src/lib/site.ts`.
- **Pagine:** in `src/pages/`, l'inglese senza prefisso e l'italiano in `/it/`. Il markup sta in `src/components/`.
- **Token di design:** `:root` in `src/styles/global.css`, la stampa del CV in `src/styles/cv.css`. L'accento è ripetuto in `uAccent` in `src/scene/engine.js`.
- **Scena:**
  - `src/scene/shapes.js`: le forme, senza DOM;
  - `director.js`: l'associazione tra sezione e forma, con `SHAPES` e `LAYOUT`;
  - `engine.js`: Three.js;
  - `index.js`: avvio, livelli e spegnimento.
- **Interfaccia:** `src/scripts/app.js`. Scroll e sezioni fissate: `src/scripts/motion.js`.

## Regole

- Testi e dati arrivano solo dai file in `src/content/`, mai scritti nel codice. Ogni testo ha `en` e `it`.
- Niente numeri, clienti, risultati o testimonianze inventati: si usa solo `content/christian.md` o quello che aggiunge Christian. Dove manca qualcosa, si mette `[DA COMPILARE]`.
- Ogni numero mostrato ha la sua fonte (`source`), e numeri di contesti diversi non si mescolano.
- Il sito resta completo senza JavaScript e con prefers-reduced-motion. La scena si carica dopo il contenuto e non porta mai contenuto che manchi nell'HTML.
- I contrasti restano leggibili e tutto il sito si usa da tastiera.
- Forme delle sezioni, mobile e versione statica le sceglie Christian: proponi e aspetta la sua scelta.
- Prima di dire che hai finito: `npm run build` senza errori, console pulita, screenshot a 1440 e 390 px.
