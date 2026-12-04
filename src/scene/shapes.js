// Generatori delle forme. Codice puro, senza DOM, così si possono usare anche fuori dal browser
// (per esempio per generare illustrazioni statiche al build).
//
// In questa base c'è solo la forma dell'hero (block) e la forma di riposo (idle).
// Le forme delle altre sezioni si aggiungono qui e si registrano in director.js (SHAPES).
//
// Ogni forma restituisce cubi in "unità forma" (un cubo nominale = 1):
//   pts:   [{ x, y, z, s, e, g, o }]  posizione, scala, enfasi (0 nebbia · 1 normale · 2 accento),
//                                      gruppo (per l'evidenziazione), ordine di costruzione 0..1
//   links: [[i, j]]                    linee sottili tra cubi
//   rot:   [x, y, z]                   orientamento della forma
//   spin:  rad/s                       rotazione lenta continua (0 = ferma)
//   lift:  altezza dell'arco durante il volo, liftDir: direzione dell'arco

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
/* Riposo: nessun cubo in forma, tutti nella nebbia come polvere.     */
/* Lo usano le sezioni che non hanno ancora una forma.               */
/* ------------------------------------------------------------------ */
export function idle() {
  return { pts: [], links: [], rot: [0.2, -0.3, 0], spin: 0, lift: 2, liftDir: [0, 1, 0], bounds: { w: 10, h: 10, d: 1 } };
}
