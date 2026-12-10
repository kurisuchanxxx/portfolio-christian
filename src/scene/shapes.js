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
/* Hero: il nucleo. Poliedri diversi e qualche cubo stretti insieme,  */
/* e intorno anelli di cubi che scorrono su orbite inclinate: i pezzi */
/* arrivano e girano intorno a quello che si sta costruendo. Il cubo  */
/* blu è il pezzo in arrivo, su uno degli anelli.                     */
/* ------------------------------------------------------------------ */
export function core({ mobile = false, seed = 11 } = {}) {
  const r = rng(seed);
  const pts = [];
  const polys = [];
  const types = ['ico', 'octa', 'tetra', 'dodeca', 'tetra', 'octa', 'ico', 'tetra', 'octa', 'dodeca', 'tetra', 'ico', 'octa', 'tetra'];
  const nPoly = mobile ? 9 : types.length;
  // nucleo: punti su un guscio irregolare, i più grandi vicino al centro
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
  // qualche cubo dentro il nucleo
  for (let i = 0; i < (mobile ? 10 : 18); i++) {
    const u = r() * 2 - 1, th = r() * Math.PI * 2, rad = 2.6 + r() * 2.6, q = Math.sqrt(1 - u * u);
    pts.push(P(Math.cos(th) * q * rad, u * rad, Math.sin(th) * q * rad, 0.9 + r() * 1.1, 1, -1, r() * 0.3));
  }
  // anelli: raggio, inclinazione (intorno a x e a z), velocità, dimensione dei cubi, enfasi
  const rings = [
    { R: 8.2, tx: 1.15, tz: 0.35, w: 0.16, s: 0.62, e: 1 },
    { R: 10.6, tx: 0.42, tz: -0.62, w: -0.11, s: 0.72, e: 1, accent: true },
    { R: 13.2, tx: 1.38, tz: -0.18, w: 0.075, s: 0.82, e: 0.85 },
    { R: 16.2, tx: 0.86, tz: 0.78, w: -0.055, s: 0.95, e: 0.6 },
  ];
  const use = mobile ? rings.slice(0, 3) : rings;
  use.forEach((g, gi) => {
    // asse dell'anello: y ruotato di tx intorno a x, poi di tz intorno a z
    const cx = Math.cos(g.tx), sx = Math.sin(g.tx), cz = Math.cos(g.tz), sz = Math.sin(g.tz);
    const rotP = (x, y, z) => {
      const y1 = y * cx - z * sx, z1 = y * sx + z * cx;
      return [x * cz - y1 * sz, x * sz + y1 * cz, z1];
    };
    const axis = rotP(0, 1, 0);
    const step = g.s * 1.45;
    const n = Math.floor((Math.PI * 2 * g.R) / step);
    // tratti pieni e vuoti, così lo scorrimento si vede
    const dash = 9 + Math.floor(r() * 10), gap = 2 + Math.floor(r() * 4);
    let accentDone = !g.accent;
    for (let k = 0; k < n; k++) {
      if (k % (dash + gap) >= dash) continue;
      const a = (k / n) * Math.PI * 2;
      const [x, y, z] = rotP(Math.cos(a) * g.R, 0, Math.sin(a) * g.R);
      const p = P(x, y, z, g.s, g.e, -1, 0.35 + gi * 0.15 + (k / n) * 0.15);
      if (!accentDone && k % (dash + gap) === Math.floor(dash / 2) && k > n * 0.55) {
        p.e = 2; p.s = g.s * 1.25; accentDone = true;
      }
      p.orbit = [axis[0], axis[1], axis[2], g.w];
      p.param = k / n;
      pts.push(p);
    }
  });
  const ext = (use.at(-1).R + 1) * 2;
  return {
    pts,
    polys,
    links: [],
    rot: [0.18, 0.4, -0.08],
    spin: 0.02,
    // effetti del motore (vedi engine.js): entrata a esplosione, apertura col cursore e inclinazione,
    // pezzi che si agganciano al nucleo, bagliore, nebbia più stretta, scie, srotolamento con lo scroll
    intro: true,
    open: 5.5,
    tilt: 0.22,
    dock: { every: 3.2, core: 3.2 },
    glow: 0.36,
    glowSize: 18,
    fog: [37, 60],
    trails: true,
    unwind: true,
    lift: 2.4,
    liftDir: [0, 1, 0],
    // desktop: ingombro dichiarato più piccolo degli anelli, così il nucleo resta grande e gli anelli
    // escono dal riquadro. Mobile: ingombro vero, così gli anelli restano tra l'header e il saluto.
    bounds: mobile ? { w: ext * 0.76, h: ext * 0.76, d: 1 } : { w: ext * 0.62, h: ext * 0.62, d: 1 },
  };
}

/* ------------------------------------------------------------------ */
/* Riposo: nessun cubo in forma, tutti nella nebbia come polvere.     */
/* Lo usano le sezioni che non hanno ancora una forma.               */
/* ------------------------------------------------------------------ */
export function idle() {
  return { pts: [], links: [], rot: [0.2, -0.3, 0], spin: 0, lift: 2, liftDir: [0, 1, 0], bounds: { w: 10, h: 10, d: 1 } };
}
