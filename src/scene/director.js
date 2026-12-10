// La regia: legge le sezioni della pagina (data-scene), segue lo scroll e dice al motore
// quale forma comporre e dove. Scrive anche la riga del log di ogni sezione (data-log).
//
// In questa base solo l'hero ha una forma. Ogni altra sezione porta i cubi nella forma di riposo.
// Per dare una forma a una sezione: scrivi il generatore in shapes.js, registralo in SHAPES con il nome
// del suo data-scene e, se serve, la sua posizione in LAYOUT.
import * as S from './shapes.js';

const isMobile = () => window.matchMedia('(max-width: 860px)').matches;

/** Forme per sezione: nome del data-scene → funzione che restituisce la forma. */
const SHAPES = {
  hero: ({ mobile }) => ({ ...S.core({ mobile }), mouse: 0.6 }),
};

/**
 * Dove sta la forma: [centro x, centro y, larghezza, altezza] in frazioni della vista
 * (0,0 è il centro dello schermo; x e y vanno da -0.5 a 0.5).
 */
const LAYOUT = {
  desktop: { hero: [0.2, 0.0, 0.42, 0.62], default: [0.2, 0, 0.4, 0.5] },
  mobile: { hero: [0, 0.135, 1, 0.37], default: [0, 0.2, 0.8, 0.34] },
};

export function createDirector({ engine, ScrollTrigger, log }) {
  let triggers = [];
  let current = '';
  let sections = [];
  const cache = new Map();

  function shapeFor(name) {
    const mobile = isMobile();
    const key = `${name}:${mobile ? 'm' : 'd'}`;
    if (!cache.has(key)) cache.set(key, (SHAPES[name] ?? S.idle)({ mobile }));
    return cache.get(key);
  }

  function layoutFor(name, shape) {
    const { W, H } = engine.view;
    const table = isMobile() ? LAYOUT.mobile : LAYOUT.desktop;
    const [cx, cy, aw, ah] = table[name] ?? table.default;
    const b = shape.bounds;
    // ingombro approssimato dopo la rotazione
    const bw = Math.max(b.w, b.d * 0.6) * 1.08 + 1;
    const bh = Math.max(b.h, b.d * 0.6) * 1.08 + 1;
    const fit = Math.min((aw * W) / bw, (ah * H) / bh);
    return { anchor: [cx * W, cy * H, 0], fit };
  }

  function activate(name, el, { quiet = false } = {}) {
    const key = `${name}:${isMobile() ? 'm' : 'd'}`;
    if (key === current) return;
    current = key;
    const shape = shapeFor(name);
    engine.setShape(shape, layoutFor(name, shape), { duration: 2.3, dur: 0.42, glitch: quiet ? 0.3 : 1 });
    if (el?.dataset.log) log?.(el.dataset.log);
  }

  function setPage() {
    triggers.forEach((t) => t.kill());
    triggers = [];
    current = '';
    cache.clear();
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
      triggers.push(ScrollTrigger.create({
        trigger: el,
        start: name === 'hero' ? 'top top' : 'top 55%',
        end: 'bottom 45%',
        onToggle: (self) => self.isActive && activate(name, el),
      }));
    }
    ScrollTrigger.refresh();
    // forma iniziale: la sezione che sta a metà schermo
    const mid = window.innerHeight * 0.5;
    const first = sections.find((s) => { const r = s.getBoundingClientRect(); return r.top <= mid && r.bottom >= mid; }) ?? sections[0];
    if (first) activate(first.dataset.scene, first);
    return sections.length > 0;
  }

  function relayout() {
    const name = current.split(':')[0];
    const el = sections.find((s) => s.dataset.scene === name);
    current = '';
    cache.clear();
    if (name) activate(name, el, { quiet: true });
  }

  function beforeSwap() {
    triggers.forEach((t) => t.kill());
    triggers = [];
  }

  return { setPage, relayout, beforeSwap, onFrame: () => {} };
}
