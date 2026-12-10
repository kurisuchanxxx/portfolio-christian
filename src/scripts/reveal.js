// Animazioni dell'interfaccia: titoli che salgono parola per parola, etichette mono che si decodificano,
// numeri che contano con la fonte che si scrive, link e pulsanti magnetici.
// Si accendono solo con il movimento attivo (html.motion): senza JavaScript e con reduced motion
// il testo resta com'è nell'HTML. Il testo non cambia mai per gli screen reader: le parole sono solo
// avvolte in span, e le animazioni dei caratteri lavorano su copie nascoste.

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/\\[]<>_-+=#*';
const reduce = () => !document.documentElement.classList.contains('motion');

/* ---------------- Titoli: parola per parola ---------------- */
const TITLES = '.hero-hello, .h2, .h3, .h4, .tl-title, .contact-mail a, .case-head h1';

function splitWords(el) {
  if (el.dataset.split) return;
  el.dataset.split = '1';
  // solo i nodi di testo diretti o dentro elementi semplici; i figli con struttura restano interi
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const parts = child.textContent.split(/(\s+)/);
        if (parts.every((p) => !p.trim())) continue;
        const frag = document.createDocumentFragment();
        for (const p of parts) {
          if (!p) continue;
          if (!p.trim()) { frag.append(p); continue; }
          const w = document.createElement('span');
          w.className = 'w';
          const i = document.createElement('span');
          i.className = 'wi';
          i.textContent = p;
          w.append(i);
          frag.append(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && !child.classList.contains('vh') && !child.matches('[aria-hidden="true"]')) {
        walk(child);
      }
    }
  };
  walk(el);
  el.querySelectorAll('.wi').forEach((w, k) => w.style.setProperty('--i', k));
  el.classList.add('rv-title');
}

/* ---------------- Etichette: decodifica ---------------- */
const LABELS = '.label, .tl-meta, .stat-index, .work-index th, .meta dt';

function decode(el) {
  if (el.dataset.decoded || el.children.length) return;
  el.dataset.decoded = '1';
  const final = el.textContent;
  // copia visibile che si decodifica; l'originale resta per gli screen reader
  el.setAttribute('aria-label', final.trim());
  const dur = 520 + Math.min(final.length, 40) * 14;
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    let out = '';
    for (let k = 0; k < final.length; k++) {
      const ch = final[k];
      const at = k / Math.max(1, final.length);
      if (ch === ' ' || p > at * 0.75 + 0.25) out += ch;
      else out += GLYPHS[(Math.random() * GLYPHS.length) | 0];
    }
    el.textContent = out;
    if (p < 1) requestAnimationFrame(step);
    else { el.textContent = final; el.removeAttribute('aria-label'); }
  };
  requestAnimationFrame(step);
}

/* ---------------- Numeri: conteggio e fonte scritta ---------------- */
const NUM = /\d{1,3}(?:[.,  ]\d{3})+|\d+/g;

function countUp(el) {
  if (el.dataset.counted) return;
  el.dataset.counted = '1';
  const final = el.textContent;
  const nums = [...final.matchAll(NUM)].map((m) => ({ str: m[0], at: m.index, n: +m[0].replace(/\D/g, ''), sep: (m[0].match(/\D/) || [''])[0] }));
  if (!nums.length) return;
  el.setAttribute('aria-label', final.trim());
  const fmt = (n, sep) => (sep ? String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep) : String(n));
  const dur = 1300;
  const t0 = performance.now();
  const step = (now) => {
    const p = Math.min(1, (now - t0) / dur);
    const e = 1 - Math.pow(1 - p, 4);
    let out = '', last = 0;
    nums.forEach((m, k) => {
      // il secondo numero (dopo la freccia) parte un po' dopo il primo
      const pe = k === 0 ? e : Math.max(0, Math.min(1, (p - 0.35) / 0.65));
      const v = Math.round(m.n * (k === 0 ? pe : 1 - Math.pow(1 - pe, 4)));
      out += final.slice(last, m.at) + fmt(v, m.sep);
      last = m.at + m.str.length;
    });
    out += final.slice(last);
    el.textContent = out;
    if (p < 1) requestAnimationFrame(step);
    else { el.textContent = final; el.removeAttribute('aria-label'); }
  };
  requestAnimationFrame(step);
}

function typeOut(el) {
  if (el.dataset.typed) return;
  el.dataset.typed = '1';
  el.classList.add('rv-type');
  const len = el.textContent.length;
  el.style.setProperty('--chars', len);
  requestAnimationFrame(() => el.classList.add('is-in'));
}

function playStat(stat) {
  const v = stat.querySelector('.stat-value');
  if (v) countUp(v);
  const s = stat.querySelector('.stat-source');
  if (s) typeOut(s);
  const l = stat.querySelector('.stat-index');
  if (l) decode(l);
}

/* ---------------- Paragrafi: dissolvenza leggera ---------------- */
const PARAS = '.work-summary, .service-list p, .skills, .stack-group ul, .contact-actions, .contact-based, .work-cover, .work-index table, .meta, .case-body > *';

/* ---------------- Osservatore ---------------- */
let io = null;
let mo = null;

export function initReveal() {
  io?.disconnect();
  mo?.disconnect();
  if (reduce()) return;
  const main = document.querySelector('main');
  if (!main) return;

  for (const el of main.querySelectorAll(TITLES)) splitWords(el);
  for (const el of main.querySelectorAll(PARAS)) el.classList.add('rv-fade');

  io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target;
      io.unobserve(el);
      if (el.matches('.rv-title, .rv-fade')) el.classList.add('is-in');
      if (el.matches(LABELS)) decode(el);
      // i numeri delle sezioni fissate partono quando diventano il passo corrente (sotto)
      if (el.matches('.stat') && !el.closest('.pinned')) playStat(el);
    }
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.01 });

  const targets = main.querySelectorAll(`${TITLES}, ${PARAS}, ${LABELS}, .stat`);
  for (const el of targets) {
    // dentro un passo di una sezione fissata le animazioni partono quando il passo si accende
    if (el.closest('.pinned [data-step]')) continue;
    io.observe(el);
  }

  // passi delle sezioni fissate: quando un passo diventa corrente, si anima il suo contenuto
  mo = new MutationObserver((list) => {
    for (const m of list) {
      const el = m.target;
      if (!el.classList.contains('is-current')) continue;
      if (el.matches('.stat')) playStat(el);
      el.querySelectorAll('.rv-title').forEach((t) => t.classList.add('is-in'));
      el.querySelectorAll(LABELS).forEach(decode);
    }
  });
  for (const s of main.querySelectorAll('.pinned [data-step]')) {
    mo.observe(s, { attributes: true, attributeFilter: ['class'] });
    if (s.classList.contains('is-current')) {
      if (s.matches('.stat')) playStat(s);
      s.querySelectorAll('.rv-title').forEach((t) => t.classList.add('is-in'));
    }
  }
}

/* ---------------- Magnetismo ---------------- */
const MAGNETS = '.br, .sys-nav a, .h3 a, .contact-mail a, .work-index a';

/**
 * Restituisce il punto verso cui attirare il cursore (o null) e sposta l'elemento verso il puntatore.
 * Lo chiama il ciclo del cursore in app.js a ogni fotogramma.
 */
let current = null;
export function magnet(x, y) {
  const el = document.elementFromPoint(x, y)?.closest?.(MAGNETS) ?? null;
  if (el !== current) {
    if (current) current.style.transform = '';
    current?.classList.remove('is-magnet');
    current = el;
    current?.classList.add('is-magnet');
  }
  if (!current) return null;
  const r = current.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const dx = x - cx, dy = y - cy;
  const k = current.matches('.h3 a, .contact-mail a') ? 0.06 : 0.22;
  current.style.transform = `translate(${(dx * k).toFixed(2)}px, ${(dy * k * 1.4).toFixed(2)}px)`;
  return { x: cx + dx * 0.55, y: cy + dy * 0.55, w: r.width, h: r.height };
}
export function releaseMagnet() {
  if (current) { current.style.transform = ''; current.classList.remove('is-magnet'); }
  current = null;
}
