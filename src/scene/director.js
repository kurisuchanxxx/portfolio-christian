// La regia: legge le sezioni della pagina (data-scene), segue lo scroll e dice al motore
// quale forma comporre e dove. Scrive anche la riga del log di ogni sezione (data-log).
//
// Ogni sezione ha la sua forma (SHAPES) e il suo posto (LAYOUT). Le sezioni fissate (.pinned) cambiano
// forma a ogni passo ([data-step]); i lavori ([data-scene-item]) hanno una forma per ciascuno e la
// schermata segue la sua immagine nella pagina. La scena legge i dati solo dall'HTML: non porta mai
// contenuto che non sia già nella pagina.
import * as S from './shapes.js';
import { wipe } from './wipe.js';

const isMobile = () => window.matchMedia('(max-width: 860px)').matches;

/**
 * Forme per sezione: nome del data-scene → funzione che restituisce la forma.
 * Riceve { mobile, step, data }: step è il passo della sezione fissata o l'indice del lavoro,
 * data sono i dati letti dalla pagina (readData).
 */
const SHAPES = {
  hero: ({ mobile }) => ({ ...S.core({ mobile }), mouse: 0.6 }),
  about: ({ mobile, step }) => ({ ...S.withCore(S.page({ mobile, step }), { mobile, size: 0.2 }), mouse: 0.4 }),
  numbers: ({ mobile, step, data }) => ({ ...S.withCore(S.number({ mobile, data: data.stats[step] ?? {} }), { mobile, size: 0.24 }), mouse: 0.5 }),
  work: ({ mobile, step, data }) => ({ ...S.screen({ mobile, sample: data.samples[step] }), mouse: 0.35 }),
  services: ({ mobile, data }) => ({ ...S.withCore(S.graph({ mobile, count: data.services }), { mobile, size: 0.2 }), mouse: 0.4, alpha: mobile ? 0.4 : 1 }),
  experience: ({ mobile, step, data }) => ({ ...S.withCore(S.map({ mobile, city: data.cities[step] }), { mobile, size: 0.12, ring: 0.62 }), mouse: 0.3 }),
  stack: ({ mobile, data }) => ({ ...S.withCore(S.modules({ mobile, groups: data.groups }), { mobile, size: 0.22 }), mouse: 0.45, alpha: mobile ? 0.4 : 1 }),
  contact: ({ mobile }) => ({ ...S.withCore(S.beacon(), { mobile, size: 0.75, ring: 1.6 }), mouse: 0.8 }),
};

/**
 * Dove sta la forma: [centro x, centro y, larghezza, altezza] in frazioni della vista
 * (0,0 è il centro dello schermo; x e y vanno da -0.5 a 0.5).
 * Desktop: la scena occupa quasi tutto lo schermo, il testo sta nei pannelli sopra di lei.
 */
const LAYOUT = {
  desktop: {
    hero: [0.2, 0.0, 0.42, 0.62],
    about: [0.1, 0.0, 0.74, 0.8],
    numbers: [0.1, 0.0, 0.7, 0.8],
    services: [0.1, 0.0, 0.74, 0.8],
    experience: [0.06, 0.02, 0.92, 0.86],
    stack: [0.1, 0.0, 0.7, 0.8],
    contact: [0.0, 0.16, 0.62, 0.56],
    default: [0.1, 0, 0.7, 0.8],
  },
  mobile: {
    hero: [0, 0.135, 1, 0.37],
    about: [0, 0.27, 0.86, 0.34],
    numbers: [0, 0.27, 0.94, 0.34],
    services: [0, 0.25, 0.94, 0.38],
    experience: [0, 0.31, 0.94, 0.3],
    stack: [0, 0.25, 0.86, 0.38],
    contact: [0, 0.24, 0.9, 0.36],
    default: [0, 0.22, 0.9, 0.38],
  },
};

/** I dati che le forme usano, letti dal markup della pagina. */
function readData() {
  const parse = (s) => { try { return JSON.parse(s); } catch { return {}; } };
  return {
    stats: [...document.querySelectorAll('#numbers [data-shape]')].map((el) => parse(el.dataset.shape)),
    cities: [...document.querySelectorAll('#experience [data-city]')].map((el) => el.dataset.city),
    services: document.querySelectorAll('[data-node]').length || 5,
    groups: [...document.querySelectorAll('.stack-group')].map((g) => g.querySelectorAll('[data-tool]').length),
    samples: [],
  };
}

/** Campiona un'immagine in una griglia di luminosità (0 nero, 1 bianco). */
function sampleImage(src, cols, ratio) {
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      try {
        const rows = Math.max(4, Math.round(cols / (ratio || img.width / img.height)));
        const c = document.createElement('canvas');
        c.width = cols; c.height = rows;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(img, 0, 0, cols, rows);
        const d = g.getImageData(0, 0, cols, rows).data;
        const lum = new Float32Array(cols * rows);
        for (let i = 0; i < cols * rows; i++) {
          const a = d[i * 4 + 3] / 255;
          const l = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
          lum[i] = l * a + (1 - a); // il trasparente conta come bianco
        }
        resolve({ cols, rows, lum });
      } catch { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Indice del passo corrente di una sezione fissata, come in motion.js. */
const stepOf = (progress, n) => Math.min(n - 1, Math.floor(progress * n * 0.999));

export function createDirector({ engine, ScrollTrigger, log }) {
  let triggers = [];
  let current = '';
  let currentName = '';
  let currentEl = null;
  let sections = [];
  let data = readData();
  const cache = new Map();
  const steps = new Map(); // sezione → passo corrente
  let hoverG = null;
  let cycle = 0;
  const off = [];

  const keyOf = (name, step) => `${name}:${step ?? 0}:${isMobile() ? 'm' : 'd'}`;

  function shapeFor(name, step) {
    const key = keyOf(name, step);
    if (!cache.has(key)) cache.set(key, (SHAPES[name] ?? S.idle)({ mobile: isMobile(), step: step ?? 0, data }));
    return cache.get(key);
  }

  function layoutFor(name, shape, el) {
    const { W, H } = engine.view;
    const b = shape.bounds;
    // i lavori: la schermata sta esattamente sopra la sua immagine e la segue con lo scroll
    const fig = name === 'work' ? el?.querySelector('.work-cover') : null;
    if (fig) {
      const r = fig.getBoundingClientRect();
      const wpx = r.width, cxp = r.left + r.width / 2;
      const fit = ((wpx / window.innerWidth) * W) / b.w;
      return {
        anchor: [(cxp / window.innerWidth - 0.5) * W, 0, 0],
        fit,
        follow: () => { const q = fig.getBoundingClientRect(); return q.top + q.height / 2; },
      };
    }
    const table = isMobile() ? LAYOUT.mobile : LAYOUT.desktop;
    const [cx, cy, aw, ah] = table[name] ?? table.default;
    // ingombro approssimato dopo la rotazione
    const bw = Math.max(b.w, b.d * 0.6) * 1.08 + 1;
    const bh = Math.max(b.h, b.d * 0.6) * 1.08 + 1;
    const fit = Math.min((aw * W) / bw, (ah * H) / bh);
    return { anchor: [cx * W, cy * H, 0], fit };
  }

  let wipes = 0;
  function activate(name, el, { quiet = false, step } = {}) {
    const s = step ?? steps.get(name) ?? 0;
    const key = keyOf(name, s);
    if (key === current) return;
    current = key;
    // cambio di sezione (non di passo): barre o pixel, alternati
    if (!quiet && currentName && currentName !== name) wipe(++wipes % 2 ? 'bars' : 'pixels');
    currentName = name;
    currentEl = el;
    const shape = shapeFor(name, s);
    engine.setShape(shape, layoutFor(name, shape, el), { duration: 2.3, dur: 0.42, glitch: quiet ? 0.3 : 1 });
    if (el?.dataset.log && !quiet) log?.(el.dataset.log);
  }

  // ---- passaggio del mouse: servizi e stack sollevano il loro gruppo; da soli scorrono piano
  function onOver(e) {
    const node = e.target.closest?.('[data-node]');
    const tool = e.target.closest?.('[data-tool]');
    if (node && currentName === 'services') hoverG = +node.dataset.node;
    else if (tool && currentName === 'stack') hoverG = [...document.querySelectorAll('[data-tool]')].indexOf(tool);
    else hoverG = null;
    engine.highlight(hoverG);
  }
  function startCycle() {
    clearInterval(cycle);
    let k = 0;
    cycle = setInterval(() => {
      if (hoverG != null) return;
      const n = currentName === 'services' ? data.services : currentName === 'stack' ? data.groups.reduce((a, b) => a + b, 0) : 0;
      engine.highlight(n ? k++ % n : null);
    }, 1400);
  }

  function setPage() {
    triggers.forEach((t) => t.kill());
    triggers = [];
    current = '';
    currentName = '';
    cache.clear();
    steps.clear();
    data = readData();
    sections = [...document.querySelectorAll('[data-scene]')];
    for (const el of sections) {
      const name = el.dataset.scene;
      if (name === 'hero') {
        // uscendo dall'hero le orbite si srotolano verso il basso, legate allo scroll: tornando su si riavvolgono
        triggers.push(ScrollTrigger.create({
          trigger: el,
          start: 'top top',
          end: 'bottom 55%',
          onUpdate: (self) => engine.setUnwind(self.progress),
          onRefresh: (self) => engine.setUnwind(self.progress),
        }));
      }
      // sezioni fissate: una forma per passo
      const nSteps = el.classList.contains('pinned') ? el.querySelectorAll('[data-step]').length : 0;
      if (nSteps > 1) {
        triggers.push(ScrollTrigger.create({
          trigger: el,
          start: 'top top',
          end: 'bottom bottom',
          onUpdate: (self) => {
            const s = stepOf(self.progress, nSteps);
            if (steps.get(name) === s) return;
            steps.set(name, s);
            if (currentName === name) activate(name, el, { quiet: true, step: s });
          },
        }));
      }
      // lavori: una forma per lavoro, che segue la sua immagine
      const items = [...el.querySelectorAll('[data-scene-item]')];
      if (items.length) {
        items.forEach((item, i) => {
          triggers.push(ScrollTrigger.create({
            trigger: item,
            start: 'top 65%',
            end: 'bottom 35%',
            onToggle: (self) => self.isActive && activate(name, item, { step: i }),
          }));
          const ratio = +item.dataset.ratio || 1.6;
          sampleImage(item.dataset.cover, isMobile() ? 24 : 36, ratio).then((smp) => {
            data.samples[i] = smp;
            // se la schermata è già a schermo col segnaposto, si ridisegna con l'immagine
            for (const k of [...cache.keys()]) if (k.startsWith(`${name}:${i}:`)) cache.delete(k);
            if (current === keyOf(name, i)) { current = ''; activate(name, item, { quiet: true, step: i }); }
          });
        });
        continue;
      }
      triggers.push(ScrollTrigger.create({
        trigger: el,
        start: name === 'hero' ? 'top top' : 'top 55%',
        end: 'bottom 45%',
        onToggle: (self) => self.isActive && activate(name, el),
      }));
    }
    document.addEventListener('pointerover', onOver);
    off.push(() => document.removeEventListener('pointerover', onOver));
    startCycle();
    ScrollTrigger.refresh();
    // forma iniziale: la sezione che sta a metà schermo
    const mid = window.innerHeight * 0.5;
    const first = sections.find((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; }) ?? sections[0];
    if (first) activate(first.dataset.scene, first);
    return sections.length > 0;
  }

  function relayout() {
    const name = currentName;
    const el = currentEl ?? sections.find((s) => s.dataset.scene === name);
    const step = steps.get(name);
    current = '';
    cache.clear();
    if (name) activate(name, el, { quiet: true, step });
  }

  function beforeSwap() {
    triggers.forEach((t) => t.kill());
    triggers = [];
    clearInterval(cycle);
    off.splice(0).forEach((f) => f());
    engine.highlight(null);
  }

  return { setPage, relayout, beforeSwap, onFrame: () => {} };
}
