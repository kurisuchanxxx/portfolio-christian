// Generatori delle forme. Codice puro, senza DOM, così si possono usare anche fuori dal browser
// (per esempio per generare illustrazioni statiche al build).
//
// In questa base c'è la forma dell'hero (core), il blocco grezzo (block, oggi non usato) e la forma
// di riposo (idle).
// Le forme delle altre sezioni si aggiungono qui e si registrano in director.js (SHAPES).
//
// Ogni forma restituisce cubi in "unità forma" (un cubo nominale = 1):
//   pts:   [{ x, y, z, s, e, g, o }]  posizione, scala, enfasi (0 nebbia · 1 normale · 2 accento),
//                                      gruppo (per l'evidenziazione), ordine di costruzione 0..1
//   links: [[i, j]]                    linee sottili tra cubi
//   rot:   [x, y, z]                   orientamento della forma
//   spin:  rad/s                       rotazione lenta continua (0 = ferma)
//   lift:  altezza dell'arco durante il volo, liftDir: direzione dell'arco
//
// Effetti per forma (opzionali, li applica engine.js): intro, open, tilt, dock, glow, glowSize, fog, trails, unwind.
// Un cubo può avere orbit: [ax, ay, az, velocità] e param (0..1, posizione lungo l'anello, per lo srotolamento): scorre di continuo intorno all'asse che passa per il
// centro della forma (che quindi deve stare in 0,0,0). Una forma può avere polys: poliedri in vetro,
//   [{ type: 'tetra'|'octa'|'ico'|'dodeca', x, y, z, s, o, spin, ax, ay, az, orbit, ox, oy, oz, rx, ry, rz, ang }]

import { LAND, LAND_W, LAND_H } from './land.js';

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const P = (x, y, z, s = 1, e = 1, g = -1, o = 0) => ({ x, y, z, s, e, g, o });

function finish(pts, extra = {}) {
  // ordine di costruzione normalizzato e limiti
  let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity, minz = Infinity, maxz = -Infinity;
  for (const p of pts) {
    minx = Math.min(minx, p.x - p.s / 2); maxx = Math.max(maxx, p.x + p.s / 2);
    miny = Math.min(miny, p.y - p.s / 2); maxy = Math.max(maxy, p.y + p.s / 2);
    minz = Math.min(minz, p.z - p.s / 2); maxz = Math.max(maxz, p.z + p.s / 2);
  }
  const cx = (minx + maxx) / 2, cy = (miny + maxy) / 2, cz = (minz + maxz) / 2;
  for (const p of pts) { p.x -= cx; p.y -= cy; p.z -= cz; }
  if (extra.map) {
    const m = extra.map;
    const shift = (q) => [q[0] - cx, q[1] - cy, q[2] - cz];
    m.lines = m.lines.map((l) => l.map(shift));
    m.arc = m.arc.map(shift);
    for (const k of Object.keys(m.cities)) m.cities[k] = shift(m.cities[k]);
  }
  return {
    pts,
    links: [],
    rot: [0, 0, 0],
    spin: 0,
    lift: 2,
    liftDir: [0, 1, 0],
    bounds: { w: maxx - minx, h: maxy - miny, d: maxz - minz },
    ...extra,
  };
}

/** Assegna l'ordine di costruzione in base a una chiave (più bassa = prima). */
function orderBy(pts, key) {
  const idx = pts.map((p, i) => [key(p, i), i]).sort((a, b) => a[0] - b[0]);
  idx.forEach(([, i], rank) => { pts[i].o = idx.length > 1 ? rank / (idx.length - 1) : 0; });
}

/* ------------------------------------------------------------------ */
/* Hero: il blocco grezzo, un cubo di cubi ancora in costruzione.      */
/* ------------------------------------------------------------------ */
export function block({ side = 12, seed = 7 } = {}) {
  const r = rng(seed);
  const sp = 1.2;
  const h = (side - 1) / 2;
  const pts = [];
  let accent = null;
  for (let ix = 0; ix < side; ix++)
    for (let iy = 0; iy < side; iy++)
      for (let iz = 0; iz < side; iz++) {
        const shell = ix === 0 || iy === 0 || iz === 0 || ix === side - 1 || iy === side - 1 || iz === side - 1;
        if (!shell && r() > 0.1) continue;
        let x = (ix - h) * sp, y = (iy - h) * sp, z = (iz - h) * sp;
        const top = iy === side - 1;
        // l'ultimo strato è ancora incompleto: una parte manca, una parte sta arrivando
        if (top && r() < 0.34) {
          if (r() < 0.45) { y += 1.6 + r() * 3.2; x += (r() - 0.5) * 1.4; z += (r() - 0.5) * 1.4; }
          else continue;
        } else if (shell && r() < 0.06) {
          // qualche cubo si stacca dalla superficie
          const ax = Math.abs(ix - h), ay = Math.abs(iy - h), az = Math.abs(iz - h);
          const m = Math.max(ax, ay, az);
          const d = 0.6 + r() * 2.2;
          if (m === ax) x += Math.sign(ix - h) * d; else if (m === az) z += Math.sign(iz - h) * d; else y += Math.sign(iy - h) * d * 0.6;
        }
        const p = P(x, y, z, 1, shell ? 1 : 0.7);
        pts.push(p);
        if (top && ix === side - 2 && iz === side - 2) accent = p;
      }
  if (!accent) accent = pts[pts.length - 1];
  accent.y += 2.6; accent.e = 2;
  // il contorno del blocco finito: 8 punti minuscoli agli angoli, uniti da linee sottili
  const m = h * sp + 0.9;
  const corners = [];
  for (const x of [-m, m]) for (const y of [-m, m]) for (const z of [-m, m]) { corners.push(pts.length); pts.push(P(x, y, z, 0.12, 0.7)); }
  const links = [];
  for (let a = 0; a < 8; a++) for (let b = a + 1; b < 8; b++) if ([1, 2, 4].includes(a ^ b)) links.push([corners[a], corners[b]]);
  // una linea dal cubo in costruzione al suo posto
  links.push([pts.indexOf(accent), corners[7]]);
  orderBy(pts, (p) => p.y * 10 + p.x * 0.3 + p.z * 0.2 + (p.e === 2 ? 1e5 : 0));
  return { ...finish(pts, { rot: [0.46, 0.68, 0], spin: 0.045, lift: 3 }), links };
}

/* ------------------------------------------------------------------ */
/* Hero: il pianeta con gli anelli. Nucleo di poliedri per le sezioni. */
/* ------------------------------------------------------------------ */

/** Il nucleo di poliedri: lo usano le sezioni (withCore). */
export function corePolys({ mobile = false, seed = 11 } = {}) {
  const r = rng(seed);
  const polys = [];
  const types = ['ico', 'octa', 'tetra', 'dodeca', 'tetra', 'octa', 'ico', 'tetra', 'octa', 'dodeca', 'tetra', 'ico', 'octa', 'tetra'];
  const nPoly = mobile ? 9 : types.length;
  for (let i = 0; i < nPoly; i++) {
    const u = r() * 2 - 1, th = r() * Math.PI * 2;
    const rad = i === 0 ? 0 : 2.2 + r() * 2.6;
    const q = Math.sqrt(1 - u * u);
    polys.push({
      type: types[i],
      x: Math.cos(th) * q * rad, y: u * rad * 0.9, z: Math.sin(th) * q * rad,
      s: i === 0 ? 5.2 : 2.2 + r() * 2.4,
      o: i / nPoly,
      spin: (0.08 + r() * 0.18) * (r() < 0.5 ? -1 : 1),
      ax: r() - 0.5, ay: 1, az: r() - 0.5,
      rx: r() - 0.5, ry: r() - 0.5, rz: r() - 0.5, ang: r() * Math.PI * 2,
      orbit: 0.05 + r() * 0.04, ox: 0.15, oy: 1, oz: 0.1,
    });
  }
  return polys;
}

/**
 * Hero: un pianeta con gli anelli, come Saturno. Il pianeta è un guscio di cubi che gira sul suo asse,
 * gli anelli sono fasce piatte di cubi piccoli sullo stesso piano, con una divisione vuota in mezzo;
 * le fasce interne girano più veloci di quelle esterne. Tre poliedri fanno da lune.
 */
export function core({ mobile = false, seed = 11 } = {}) {
  const r = rng(seed);
  const pts = [];
  const PR = 6; // raggio del pianeta
  // pianeta: punti di Fibonacci su una sfera, con fasce di latitudine più o meno chiare
  const nP = mobile ? 320 : 860;
  const sP = mobile ? 1.25 : 0.86;
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < nP; i++) {
    const y = 1 - ((i + 0.5) / nP) * 2, q = Math.sqrt(1 - y * y), a = i * golden;
    const band = Math.floor((y + 1) * 5.5) % 2;
    const p = P(Math.cos(a) * q * PR, y * PR, Math.sin(a) * q * PR, sP * (0.9 + r() * 0.2), band ? 1 : 0.82, -1, 0.05 + r() * 0.3);
    p.orbit = [0, 1, 0, 0.09];
    p.param = (y + 1) / 2;
    // il pianeta è grigio medio, più scuro degli anelli: si legge come un corpo pieno
    p.tone = band ? 0.5 : 0.62;
    pts.push(p);
  }
  // anelli: [raggio interno, raggio esterno, densità, dimensione dei cubi, enfasi]
  const bands = [
    [8.0, 9.6, 1.0, 0.36, 0.75],
    [9.8, 12.4, 1.25, 0.44, 1],
    // divisione vuota tra 12.4 e 13.2
    [13.2, 15.2, 0.95, 0.42, 0.92],
    [15.8, 16.4, 0.45, 0.34, 0.7],
  ];
  const nR = mobile ? 740 : 2900;
  const area = bands.reduce((t, [a, b, d]) => t + (b * b - a * a) * d, 0);
  let accentDone = false;
  bands.forEach(([r0, r1, dens, cs, e], bi) => {
    const n = Math.round((nR * (r1 * r1 - r0 * r0) * dens) / area);
    for (let k = 0; k < n; k++) {
      const rad = Math.sqrt(r0 * r0 + r() * (r1 * r1 - r0 * r0));
      const a = r() * Math.PI * 2;
      const size = (mobile ? cs * 1.6 : cs) * (0.75 + r() * 0.5);
      const p = P(Math.cos(a) * rad, (r() - 0.5) * 0.25, Math.sin(a) * rad, size, e, -1, 0.3 + bi * 0.12 + r() * 0.2);
      if (!accentDone && bi === 1 && k > n * 0.5) { p.e = 2; p.s = size * 2.6; accentDone = true; }
      // velocità di Keplero, più lenta verso l'esterno
      p.orbit = [0, 1, 0, 0.55 * Math.pow(8 / rad, 1.5) * 0.32];
      p.param = a / (Math.PI * 2);
      pts.push(p);
    }
  });
  // lune: tre poliedri piccoli, fermi dietro e ai lati del pianeta (girano solo su sé stessi),
  // così non passano mai davanti alla telecamera
  const moons = [['ico', -18, 5, -9, 0.8], ['octa', 19, -4, -7, 0.6], ['dodeca', 11, 8, -14, 0.55]].slice(0, mobile ? 2 : 3);
  const polys = moons.map(([type, x, y, z, size], i) => ({
    type, x, y, z, s: size, o: 0.6 + i * 0.1,
    spin: 0.2 + i * 0.07, ax: 0.2, ay: 1, az: 0.1, rx: r() - 0.5, ry: r() - 0.5, rz: r() - 0.5, ang: r() * Math.PI * 2,
    orbit: 0, ox: 0, oy: 1, oz: 0,
  }));
  const ext = 16.4 * 2;
  return {
    pts,
    polys,
    links: [],
    // piano degli anelli inclinato verso chi guarda e ruotato in diagonale
    rot: [0.38, 0, -0.32],
    spin: 0,
    // effetti del motore (vedi engine.js): entrata a esplosione, apertura col cursore e inclinazione,
    // pezzi che si agganciano al pianeta, bagliore, nebbia, scie, srotolamento con lo scroll
    intro: true,
    open: 5.5,
    tilt: 0.18,
    dock: { every: 3.2, core: PR },
    glow: 0.32,
    glowSize: 20,
    fog: [37, 64],
    trails: true,
    unwind: true,
    lift: 2.4,
    liftDir: [0, 1, 0],
    bounds: mobile ? { w: ext * 0.98, h: ext * 0.5, d: 1 } : { w: ext * 1.02, h: ext * 0.55, d: 1 },
  };
}

/* ------------------------------------------------------------------ */
/* Aiuti per le forme fatte di linee: punti minuscoli lungo un        */
/* percorso, uniti da linee sottili.                                   */
/* ------------------------------------------------------------------ */
function polyline(pts, links, path, { step = 0.4, s = 0.16, e = 0.8, o0 = 0, o1 = 1, close = false } = {}) {
  const seq = close ? [...path, path[0]] : path;
  const out = [];
  for (let i = 0; i < seq.length - 1; i++) {
    const [a, b] = [seq[i], seq[i + 1]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] ?? 0) - (a[2] ?? 0));
    const n = Math.max(1, Math.round(len / step));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * t]);
    }
  }
  if (!close) out.push(seq.at(-1));
  const first = pts.length;
  out.forEach(([x, y, z], k) => pts.push(P(x, y, z, s, e, -1, o0 + (o1 - o0) * (k / Math.max(1, out.length - 1)))));
  for (let k = first; k < pts.length - 1; k++) links.push([k, k + 1]);
  if (close) links.push([pts.length - 1, first]);
  return [first, pts.length - 1];
}
const rect = (x0, y0, x1, y1, z = 0) => [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]];

/* ------------------------------------------------------------------ */
/* Manifesto: il primo artefatto che Christian costruisce, una pagina */
/* web in wireframe. Si riempie man mano che si legge: i pezzi dei    */
/* passi successivi sono già lì come progetto, tenui, e si accendono  */
/* quando il loro passo arriva.                                        */
/* ------------------------------------------------------------------ */
export function page({ mobile = false, step = 0, seed = 5 } = {}) {
  const r = rng(seed);
  const pts = [], links = [];
  const W = mobile ? 9 : 22, H = mobile ? 17 : 14.5;
  const x0 = -W / 2, x1 = W / 2, y0 = -H / 2, y1 = H / 2;
  // una parte della pagina: fila di cubi; stage = passo in cui si accende
  const add = (x, y, z, s, stage, e = 1, g = -1) => {
    const on = stage <= step;
    const p = P(x, y, z, on ? s : s * 0.42, on ? e : 0.16, g, Math.min(1, Math.max(0, (y1 - y) / H)) * 0.8 + r() * 0.2);
    pts.push(p);
    return p;
  };
  const row = (xa, xb, y, z, s, stage, e = 1, gap = 1.15) => { for (let x = xa; x <= xb + 1e-6; x += s * gap) add(x, y, z, s, stage, e); };
  const fill = (xa, ya, xb, yb, z, s, stage, e = 1) => { for (let y = ya; y <= yb + 1e-6; y += s * 1.15) row(xa, xb, y, z, s, stage, e); };

  // cornice della finestra e barra del titolo, sempre accese
  polyline(pts, links, rect(x0, y0, x1, y1), { close: true, step: 0.55, s: 0.14, e: 0.9, o0: 0, o1: 0.3 });
  polyline(pts, links, [[x0, y1 - 1.3, 0], [x1, y1 - 1.3, 0]], { step: 0.6, s: 0.12, e: 0.7, o0: 0.1, o1: 0.3 });
  for (let k = 0; k < 3; k++) add(x0 + 0.8 + k * 0.8, y1 - 0.65, 0.2, 0.42, 0, k === 0 ? 2 : 1);
  // passo 0: barra di navigazione e titolo
  const top = y1 - 2.4;
  fill(x0 + 0.8, top - 0.5, x0 + (mobile ? 2.4 : 3.2), top, 0.4, 0.5, 0);
  if (!mobile) for (let k = 0; k < 4; k++) row(x1 - 6.6 + k * 1.6, x1 - 5.6 + k * 1.6, top - 0.2, 0.4, 0.3, 0, 0.9);
  const hy = top - (mobile ? 2.4 : 2.6);
  row(x0 + 0.8, x0 + (mobile ? 7.6 : 11.5), hy, 0.8, 0.95, 0);
  row(x0 + 0.8, x0 + (mobile ? 5.4 : 8), hy - 1.25, 0.8, 0.95, 0);
  // passo 1: testo, immagine e pulsante
  const ty = hy - (mobile ? 2.8 : 3.1);
  for (let k = 0; k < 3; k++) row(x0 + 0.8, x0 + (mobile ? 7.8 - k * 1.2 : 10.6 - k * 1.6), ty - k * 0.7, 0.5, 0.32, 1, 0.85);
  for (let x = x0 + 0.8; x <= x0 + 3.2; x += 0.48) add(x, ty - 3, 0.9, 0.42, 1, 2);
  if (mobile) fill(x0 + 0.8, ty - 7.6, x1 - 0.8, ty - 4.4, 1.2, 0.72, 1, 0.9);
  else fill(x1 - 8.6, ty - 2.2, x1 - 0.9, hy + 0.6, 1.3, 0.78, 1, 0.9);
  // passo 2: tre schede in basso
  const cy0 = y0 + 0.9, cy1 = cy0 + (mobile ? 2.4 : 2.8);
  const nCards = mobile ? 2 : 3, cw = (W - 1.6 - (nCards - 1) * 0.8) / nCards;
  for (let c = 0; c < nCards; c++) {
    const cx = x0 + 0.8 + c * (cw + 0.8);
    fill(cx, cy0, cx + cw - 0.4, cy1, 0.6, 0.55, 2, 0.95);
  }
  return { ...finish(pts, { rot: mobile ? [0.08, -0.28, 0.02] : [0.1, -0.46, 0.03], spin: 0, lift: 1.6, tilt: 0.14 }), links };
}

/* ------------------------------------------------------------------ */
/* Numeri: un numero alla volta, fatto di cubi. Legge dal markup:     */
/*   kind  count (un cubo per unità), percent (100 cubi, la parte che */
/*         non conta si dissolve verso l'alto), funnel (da n a to)     */
/*   unit  quante unità vale un cubo (dichiarato accanto alla fonte)   */
/* ------------------------------------------------------------------ */
export function number({ mobile = false, data = {}, seed = 3 } = {}) {
  const r = rng(seed + (data.n ?? 0));
  const pts = [], links = [];
  const unit = data.unit || 1;
  if (data.kind === 'percent') {
    // 100 cubi: restano quelli che contano, gli altri salgono e si sciolgono
    const keep = Math.round(data.n);
    for (let k = 0; k < 100; k++) {
      const cx = k % 10, cy = Math.floor(k / 10);
      const x = (cx - 4.5) * 1.1, y = (cy - 4.5) * 1.1;
      // la parte "risparmiata" è quella in alto, che se ne va
      if (k >= 100 - keep) pts.push(P(x + (r() - 0.5) * 2, y + 2 + r() * 4, (r() - 0.5) * 3, 0.35 + r() * 0.3, 0.4, -1, 0.3 + r() * 0.7));
      else pts.push(P(x, y, 0, 0.92, 1, -1, cy / 10));
    }
    // l'ingombro è la griglia intera: i cubi che salgono possono uscirne un po'
    const out = finish(pts, { rot: [0.32, -0.5, 0], spin: 0.05, lift: 2, tilt: 0.2 });
    out.bounds = { w: 11, h: 13, d: 1 };
    // centro sulla griglia che resta, non sui cubi che salgono
    const grid = out.pts.filter((p) => p.s > 0.9);
    const gy = grid.reduce((a, p) => a + p.y, 0) / Math.max(1, grid.length) + 1.2;
    for (const p of out.pts) p.y -= gy;
    return { ...out, links };
  }
  if (data.kind === 'funnel') {
    const a = Math.round(data.n / unit), b = Math.max(1, Math.round(data.to / unit));
    // in alto tutti i contatti, piccoli e tenui; in basso quelli che sono diventati qualcosa
    const cols = Math.min(a, mobile ? 10 : 20), rows = Math.ceil(a / cols);
    const s1 = a > 30 ? 0.5 : 0.8, g1 = s1 * 1.35;
    const tops = [];
    for (let k = 0; k < a; k++) {
      const cx = k % cols, cy = Math.floor(k / cols);
      tops.push(pts.length);
      pts.push(P((cx - (cols - 1) / 2) * g1, 6 + cy * g1, (r() - 0.5) * 0.6, s1, 0.5, -1, (cx / cols) * 0.4));
    }
    const s2 = 1.5, g2 = 2.1;
    for (let k = 0; k < b; k++) {
      const i = pts.length;
      pts.push(P((k - (b - 1) / 2) * g2, -3, 0.5, s2, k === b - 1 ? 2 : 1, -1, 0.6 + (k / b) * 0.4));
      // le linee del filtro: dall'alto ai cubi che restano
      for (let q = 0; q < 2; q++) links.push([tops[Math.floor(r() * tops.length)], i]);
    }
    return { ...finish(pts, { rot: [0.18, -0.36, 0], spin: 0, lift: 2.4, tilt: 0.18 }), links };
  }
  // count: una colonna di cubi che si impila dal basso
  const k = Math.max(1, Math.round((data.n ?? 1) / unit));
  const cols = k <= 10 ? 5 : 10;
  const s = k <= 10 ? 1.7 : 0.95, g = s * 1.3;
  for (let i = 0; i < k; i++) {
    const cx = i % cols, cy = Math.floor(i / cols);
    pts.push(P((cx - (cols - 1) / 2) * g, cy * g, (r() - 0.5) * 0.4, s, 1, -1, cy / Math.ceil(k / cols)));
  }
  return { ...finish(pts, { rot: [0.3, -0.55, 0], spin: 0.06, lift: 3, liftDir: [0, 1, 0], tilt: 0.2 }), links };
}

/* ------------------------------------------------------------------ */
/* Lavori: la schermata del progetto in cubi, campionata              */
/* dall'immagine (sample: { cols, rows, lum: [...] } da 0 nero a 1    */
/* bianco). Le parti scure sporgono e sono piene, le chiare restano   */
/* tenui. Intorno la cornice della finestra.                          */
/* ------------------------------------------------------------------ */
export function screen({ sample, mobile = false } = {}) {
  const pts = [], links = [];
  const cols = sample?.cols ?? (mobile ? 22 : 34), rows = sample?.rows ?? Math.round(cols / 1.6);
  const g = 1;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      // senza immagine: un gradiente segnaposto
      const L = sample ? sample.lum[j * cols + i] : 0.55 + 0.4 * Math.sin(i * 0.3) * Math.cos(j * 0.4);
      const d = 1 - L;
      pts.push(P((i - (cols - 1) / 2) * g, ((rows - 1) / 2 - j) * g, d * 1.6, 0.35 + d * 0.62, 0.3 + d * 0.9, -1, (j / rows) * 0.7 + (i / cols) * 0.3));
    }
  const w = (cols / 2) * g + 0.6, h = (rows / 2) * g + 0.6;
  polyline(pts, links, rect(-w, -h, w, h + 1.4), { close: true, step: 0.7, s: 0.12, e: 0.9 });
  polyline(pts, links, [[-w, h, 0], [w, h, 0]], { step: 0.8, s: 0.1, e: 0.7 });
  for (let k = 0; k < 3; k++) pts.push(P(-w + 0.8 + k * 0.8, h + 0.7, 0.2, 0.4, k === 0 ? 2 : 1, -1, 0));
  const out = finish(pts, { rot: [0.06, -0.2, 0], spin: 0, lift: 1.5, tilt: 0.1 });
  // la cornice coincide con l'immagine nella pagina: l'ingombro dichiarato è quello della schermata
  out.bounds = { w: cols * g, h: rows * g, d: 0 };
  return { ...out, links };
}

/* ------------------------------------------------------------------ */
/* Servizi: un grafo come un flusso di automazione. Brand → Sito →    */
/* Gestionale → Automazione, e un ramo Business che parte dal brand e */
/* rientra nell'automazione. Ogni nodo è un gruppo (g = indice del    */
/* servizio nella lista), così il passaggio sulla voce lo solleva.     */
/* ------------------------------------------------------------------ */
export function graph({ mobile = false, count = 5 } = {}) {
  const pts = [], links = [];
  const pos = mobile
    ? [[-2.4, 9], [2.4, 4.5], [-2.4, 0], [2.4, -4.5], [5.2, 2.2]]
    : [[-10, 2.5], [-3.6, 5], [3, 2.5], [9.5, 5], [0, -4.5]];
  const centers = [];
  pos.slice(0, count).forEach(([x, y], g) => {
    centers.push(pts.length);
    pts.push(P(x, y, 0, 0.1, 0.8, -1, g / count));
    const big = g === 3;
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      if (big && (i + j + k) % 2 === 0 && i * j * k === 0) continue;
      pts.push(P(x + i * 0.86, y + j * 0.86, k * 0.86, 0.72, g === 3 && i === 1 && j === 1 && k === 1 ? 2 : 1, g, g / count + 0.1));
    }
  });
  const edges = [[0, 1], [1, 2], [2, 3], [0, 4], [4, 3]].filter(([a, b]) => a < count && b < count);
  for (const [a, b] of edges) {
    const A = pts[centers[a]], B = pts[centers[b]];
    // i collegamenti: puntini lungo la linea, come un flusso
    polyline(pts, links, [[A.x, A.y, 0], [B.x, B.y, 0]], { step: 0.75, s: 0.24, e: 0.75, o0: 0.4, o1: 0.9 });
  }
  return { ...finish(pts, { rot: mobile ? [0.15, -0.3, 0] : [0.22, -0.32, 0], spin: 0, lift: 2.2, tilt: 0.16 }), links };
}

/* ------------------------------------------------------------------ */
/* Esperienza: il mondo a continenti pieni, in cubi grigio scuro,     */
/* l'arco Lisbona ↔ Ancona e una pila di cubi sulla città della tappa. */
/* ------------------------------------------------------------------ */
export const CITIES = { lisbon: [-9.14, 38.72], ancona: [13.52, 43.62] };
let landBits = null;
function land() {
  if (!landBits) landBits = Uint8Array.from(atob(LAND), (c) => c.charCodeAt(0));
  return landBits;
}
const isLand = (lon, lat) => {
  const c = Math.floor(lon + 180), r = Math.floor(90 - lat);
  if (c < 0 || c >= LAND_W || r < 0 || r >= LAND_H) return false;
  const k = r * LAND_W + c;
  return ((land()[k >> 3] >> (k & 7)) & 1) === 1;
};

export function map({ mobile = false, city = 'ancona' } = {}) {
  const r = rng(17);
  const pts = [], links = [];
  // una cella ogni `st` gradi; la cella è terra se lo è almeno metà dei suoi gradi
  const st = mobile ? 5 : 3;
  const geo = ([lon, lat]) => [lon / st, lat / st];
  for (let lat = 72; lat > -56; lat -= st) {
    for (let lon = -180; lon < 180; lon += st) {
      let n = 0;
      for (let i = 0; i < st; i++) for (let j = 0; j < st; j++) n += isLand(lon + j + 0.5, lat - i - 0.5);
      if (n * 2 < st * st) continue;
      const [x, y] = geo([lon + st / 2, lat - st / 2]);
      // entrano da ovest a est, come una scansione
      const p = P(x, y, 0, 0.9, 1, -1, ((lon + 180) / 360) * 0.75 + r() * 0.12);
      p.tone = 1;
      pts.push(p);
    }
  }
  // l'arco tra le due città, alto sopra la mappa
  const L = geo(CITIES.lisbon), A = geo(CITIES.ancona);
  const arc = [];
  for (let k = 0; k <= 28; k++) {
    const t = k / 28;
    arc.push([L[0] + (A[0] - L[0]) * t, L[1] + (A[1] - L[1]) * t + Math.sin(t * Math.PI) * 2.2, 0.6 + Math.sin(t * Math.PI) * 4.5]);
  }
  polyline(pts, links, arc, { step: 0.45, s: 0.16, e: 1, o0: 0.7, o1: 0.9 });
  for (const c of Object.values(CITIES)) { const [x, y] = geo(c); pts.push(P(x, y, 0.8, 0.7, 1, -1, 0.8)); }
  // la tappa: una pila di cubi chiari sulla città, con il cubo blu in cima
  const [cx, cy] = geo(CITIES[city] ?? CITIES.ancona);
  const H = mobile ? 4 : 6;
  for (let k = 0; k < H; k++) pts.push(P(cx, cy, 1.4 + k * 0.95, 0.85, 1, -1, 0.85 + (k / H) * 0.15));
  pts.push(P(cx, cy, 1.6 + H * 0.95, 1.05, 2, -1, 1));
  return { ...finish(pts, { rot: [-0.42, 0.0, 0], spin: 0, lift: 3, liftDir: [0, 0, 1], tilt: 0.1, blink: true }), links };
}

/* ------------------------------------------------------------------ */
/* Stack: una griglia ordinata, un modulo di 8 cubi per strumento,    */
/* una colonna per gruppo (su mobile righe da 4). g = indice dello    */
/* strumento nella pagina: il passaggio sul nome solleva il modulo.   */
/* ------------------------------------------------------------------ */
export function modules({ mobile = false, groups = [4, 5, 4, 3, 2] } = {}) {
  const pts = [];
  let g = 0;
  const cell = 2.3;
  const placeModule = (bx, by, gi, o) => {
    for (let k = 0; k < 8; k++) pts.push(P(bx + ((k & 1) - 0.5) * 0.92, by + (((k >> 1) & 1) - 0.5) * 0.92, ((k >> 2) - 0.5) * 0.92, 0.84, 1, gi, o));
  };
  if (mobile) {
    const total = groups.reduce((a, b) => a + b, 0);
    for (let i = 0; i < total; i++) placeModule((i % 4 - 1.5) * cell, -Math.floor(i / 4) * cell, i, i / total);
  } else {
    let col = 0;
    for (const n of groups) {
      for (let k = 0; k < n; k++) { placeModule(col * (cell + 0.9), -k * cell, g, (col + k * 0.2) / groups.length); g++; }
      col++;
    }
  }
  return { ...finish(pts, { rot: [0.42, -0.62, 0], spin: 0, lift: 2.5, tilt: 0.22 }), links: [] };
}

/* ------------------------------------------------------------------ */
/* Nucleo condiviso: ogni sezione porta con sé il nucleo di poliedri  */
/* dell'hero e uno o due anelli in orbita intorno alla sua forma,     */
/* così la scena resta una sola che si trasforma lungo la pagina.     */
/* size: raggio del nucleo rispetto alla forma; ring: raggio degli    */
/* anelli rispetto alla forma (0 = senza anelli).                     */
/* ------------------------------------------------------------------ */
export function withCore(shape, { mobile = false, size = 0.22, ring = 0.92, seed = 23 } = {}) {
  const r = rng(seed);
  const b = shape.bounds;
  const R = Math.max(b.w, b.h) / 2;
  const c = (R * size) / 5;
  const polys = corePolys({ mobile }).slice(0, mobile ? 5 : 9)
    .map((p) => ({ ...p, x: p.x * c, y: p.y * c, z: p.z * c, s: p.s * c }));
  const pts = [...shape.pts];
  if (ring > 0) {
    const rings = mobile ? [{ k: 1, tx: 0.32, tz: 0.12, w: 0.07 }] : [{ k: 1, tx: 0.32, tz: 0.12, w: 0.07 }, { k: 0.78, tx: -0.5, tz: -0.2, w: -0.05 }];
    rings.forEach((g, gi) => {
      const RR = R * ring * g.k;
      const cs = Math.max(0.2, R * 0.03);
      const cx = Math.cos(g.tx), sx = Math.sin(g.tx), cz = Math.cos(g.tz), sz = Math.sin(g.tz);
      const rot = (x, y, z) => { const y1 = y * cx - z * sx, z1 = y * sx + z * cx; return [x * cz - y1 * sz, x * sz + y1 * cz, z1]; };
      const axis = rot(0, 1, 0);
      const n = Math.min(mobile ? 70 : 120, Math.floor((Math.PI * 2 * RR) / (cs * 1.7)));
      const dash = 7 + Math.floor(r() * 8), gap = 2 + Math.floor(r() * 3);
      for (let k = 0; k < n; k++) {
        if (k % (dash + gap) >= dash) continue;
        const a = (k / n) * Math.PI * 2;
        const [x, y, z] = rot(Math.cos(a) * RR, 0, Math.sin(a) * RR);
        const p = P(x, y, z, cs, 0.75, -1, 0.5 + gi * 0.2 + (k / n) * 0.2);
        p.orbit = [axis[0], axis[1], axis[2], g.w];
        pts.push(p);
      }
    });
  }
  return { ...shape, pts, polys, glow: shape.glow ?? 0.24, glowSize: shape.glowSize ?? R * 1.1, open: shape.open ?? R * 0.3 };
}

/* ------------------------------------------------------------------ */
/* Contatti, il cancello: anelli larghi e piatti di cubi che girano    */
/* intorno al pannello dei contatti, un piccolo nucleo al centro e il  */
/* cubo blu che lampeggia sopra.                                       */
/* ------------------------------------------------------------------ */
export function gate({ mobile = false, seed = 29 } = {}) {
  const r = rng(seed);
  const pts = [];
  // [raggio, inclinazione su x, su z, velocità, dimensione dei cubi, altezza]
  const rings = [
    [15, 0.1, 0.05, 0.05, 0.95, 1.2],
    [19, -0.06, -0.08, -0.035, 1.1, -0.6],
    [23, 0.14, 0.04, 0.025, 1.25, 0.4],
  ].slice(0, mobile ? 2 : 3);
  rings.forEach(([R, tx, tz, w, cs, h], gi) => {
    const cx = Math.cos(tx), sx = Math.sin(tx), cz = Math.cos(tz), sz = Math.sin(tz);
    const rot = (x, y, z) => { const y1 = y * cx - z * sx, z1 = y * sx + z * cx; return [x * cz - y1 * sz, x * sz + y1 * cz, z1]; };
    const axis = rot(0, 1, 0);
    const size = mobile ? cs * 1.3 : cs;
    const n = Math.floor((Math.PI * 2 * R) / (size * 1.25));
    const dash = 14 + Math.floor(r() * 10), gap = 2 + Math.floor(r() * 3);
    for (let k = 0; k < n; k++) {
      if (k % (dash + gap) >= dash) continue;
      const a = (k / n) * Math.PI * 2;
      // due file di cubi affiancate, come un nastro
      for (const off of [0, size * 1.05]) {
        const [x, y, z] = rot(Math.cos(a) * (R + off), h, Math.sin(a) * (R + off));
        const p = P(x, y, z, size * (0.85 + r() * 0.2), 0.9, -1, 0.2 + gi * 0.2 + (k / n) * 0.3);
        p.orbit = [axis[0], axis[1], axis[2], w];
        pts.push(p);
      }
    }
  });
  pts.push(P(0, 9, 0, 3, 2, -1, 1));
  const polys = corePolys({ mobile }).slice(0, mobile ? 4 : 7).map((p) => ({ ...p, x: p.x * 0.8, y: p.y * 0.8 + 2, z: p.z * 0.8, s: p.s * 0.8 }));
  return { pts, polys, links: [], rot: [0.32, 0, -0.06], spin: 0, lift: 3, liftDir: [0, 1, 0], blink: true, tilt: 0.15, glow: 0.28, glowSize: 26, open: 6, collapse: true, bounds: { w: 50, h: 22, d: 1 } };
}

/* ------------------------------------------------------------------ */
/* Contatti: tutti i cubi si raccolgono in uno solo, blu, che         */
/* lampeggia come un cursore accanto all'email.                       */
/* ------------------------------------------------------------------ */
export function beacon() {
  return { pts: [P(0, 0, 0, 3.2, 2, -1, 0)], links: [], rot: [0.5, 0.7, 0], spin: 0.25, lift: 3, liftDir: [0, 1, 0], bounds: { w: 7, h: 7, d: 1 }, collapse: true, blink: true, tilt: 0.3 };
}

/* ------------------------------------------------------------------ */
/* Riposo: nessun cubo in forma, tutti nella nebbia come polvere.     */
/* Lo usano le sezioni che non hanno ancora una forma.               */
/* ------------------------------------------------------------------ */
export function idle() {
  return { pts: [], links: [], rot: [0.2, -0.3, 0], spin: 0, lift: 2, liftDir: [0, 1, 0], bounds: { w: 10, h: 10, d: 1 } };
}
