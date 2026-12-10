// Motore della scena: un unico InstancedMesh di cubi in vetro satinato, linee sottili che li collegano,
// il morph in GPU tra le forme e il disturbo a righe durante le transizioni.
// Non sa nulla delle sezioni: riceve forme e posizioni dalla regia (director.js).
//
// Cosa sa fare, oltre al morph (ogni cosa si accende dalla forma, vedi shapes.js):
//   orbite      ogni cubo può scorrere lungo un'orbita (aOrbit: asse e velocità)
//   polys       uno strato di poliedri in vetro (tetraedri, ottaedri, icosaedri, dodecaedri)
//   intro       la prima forma della pagina esplode dal centro invece di arrivare dalla nebbia
//   open        il cursore vicino al nucleo lo apre e fa accelerare le orbite; tilt inclina la scena
//   dock        ogni tanto un cubo lascia la sua orbita, vola al nucleo e si aggancia con un lampo
//   glow, fog   un bagliore al centro e una nebbia più stretta, per dare profondità
//   trails      scie leggere dietro i cubi in orbita
//   unwind      con setUnwind(0..1), legato allo scroll, le orbite si srotolano verso il basso
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BoxGeometry, InstancedBufferGeometry,
  TetrahedronGeometry, OctahedronGeometry, IcosahedronGeometry, DodecahedronGeometry, EdgesGeometry,
  PlaneGeometry, LineBasicMaterial, Quaternion,
  InstancedBufferAttribute, BufferGeometry, BufferAttribute, ShaderMaterial, Mesh, LineSegments,
  Vector3, Vector2, Plane, Raycaster, Color, CustomBlending, OneFactor, OneMinusSrcAlphaFactor,
} from 'three';

const COMMON = /* glsl */ `
  attribute vec4 aFrom;
  attribute vec4 aTo;
  attribute vec4 aMeta;   // ritardo, casuale, enfasi di partenza, enfasi di arrivo
  attribute vec4 aOrbit;  // asse dell'orbita (xyz) e velocità in rad/s (w); asse nullo = fermo
  attribute float aParam; // posizione lungo l'anello, 0..1: l'anello si srotola in ordine
  uniform float uProgress, uDur, uLift, uTime, uGlitch, uWobble, uMouseAmt, uMouseR;
  uniform float uOrbitT, uLag, uUnwind, uUnit, uEaseOut;
  uniform vec3 uLiftDir, uMouse, uDown;

  float hash(float n) { return fract(sin(n) * 43758.5453123); }
  float easeIO(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }
  // l'entrata esplode dal centro: veloce all'inizio, morbida all'arrivo
  float ease(float t) { return mix(easeIO(t), 1.0 - pow(1.0 - t, 3.0), uEaseOut); }

  mat3 rotAxis(vec3 a, float ang) {
    float s = sin(ang), c = cos(ang), oc = 1.0 - c;
    return mat3(oc*a.x*a.x + c, oc*a.x*a.y + a.z*s, oc*a.z*a.x - a.y*s,
                oc*a.x*a.y - a.z*s, oc*a.y*a.y + c, oc*a.y*a.z + a.x*s,
                oc*a.z*a.x + a.y*s, oc*a.y*a.z - a.x*s, oc*a.z*a.z + c);
  }
  bool orbiting() { return length(aOrbit.xyz) > 0.5; }
  // quanto il cubo si è srotolato: l'anello parte da un capo e si svolge fino all'altro
  float unw() { float u = clamp(uUnwind * 1.7 - aParam * 0.7, 0.0, 1.0); return u * u * (3.0 - 2.0 * u); }
  // rotazione dell'orbita al tempo corrente (identità se il cubo non orbita)
  mat3 orbitR() {
    if (!orbiting()) return mat3(1.0);
    return rotAxis(normalize(aOrbit.xyz), aOrbit.w * (uOrbitT - uLag) + sign(aOrbit.w) * unw() * 2.5);
  }
  // dove sta il cubo una volta arrivato: sulla sua orbita, eventualmente srotolata
  vec3 target() {
    if (!orbiting()) return aTo.xyz;
    float u = unw();
    vec3 q = orbitR() * aTo.xyz * (1.0 + u * 0.35);
    // ogni cubo scende in base alla sua posizione sull'anello: l'anello diventa una spirale che cola giù
    return q + uDown * u * (2.0 + aParam * 22.0) * uUnit;
  }

  float cubeP() { return clamp((uProgress - aMeta.x * (1.0 - uDur)) / uDur, 0.0, 1.0); }

  vec3 cubeCenter(float p) {
    float e = ease(p);
    vec3 c = mix(aFrom.xyz, target(), e) + uLiftDir * sin(p * 3.14159) * uLift * (0.55 + 0.45 * aMeta.y);
    float r = aMeta.y;
    float em = mix(aMeta.z, aMeta.w, e);
    float drift = 0.05 + 0.05 * r + step(em, 0.5) * 0.35;
    c += uWobble * drift * vec3(sin(uTime * 0.55 + r * 40.0), cos(uTime * 0.47 + r * 31.0), sin(uTime * 0.39 + r * 17.0));
    vec2 dm = c.xy - uMouse.xy;
    float dl = length(dm);
    c.xy += (dm / (dl + 1e-3)) * max(0.0, uMouseR - dl) * uMouseAmt;
    return c;
  }

  vec4 glitch(vec4 clip) {
    float band = floor((clip.y / clip.w * 0.5 + 0.5) * 26.0);
    float r = hash(band * 12.9898 + floor(uTime * 14.0));
    clip.x += (r - 0.5) * 0.18 * uGlitch * step(0.6, r) * clip.w;
    return clip;
  }
`;

const CUBE_VERT = /* glsl */ `
  ${COMMON}
  attribute vec2 aGroup;
  attribute float aTone;  // 1 = cubo scuro (per esempio i continenti della mappa)
  uniform float uHover, uHoverAmt, uGhost, uGhostScale;
  varying vec3 vN;
  varying vec3 vL;
  varying vec3 vV;
  varying float vE;
  varying float vGate;
  varying float vTone;

  void main() {
    float p = cubeP();
    vec3 c = cubeCenter(p);
    float e = ease(p);
    float s = mix(aFrom.w, aTo.w, e) * uGhostScale;
    float em = mix(aMeta.z, aMeta.w, e);
    float hl = (aGroup.y >= 0.0 && abs(aGroup.y - uHover) < 0.5) ? uHoverAmt * step(0.98, p) : 0.0;
    c.y += hl * 0.9 * s;
    em += hl * 0.35;
    float r = aMeta.y;
    float ang = sin(p * 3.14159) * (r - 0.5) * 5.0;
    // il cubo in orbita gira con la sua traiettoria, così resta allineato alla curva
    mat3 R = (e > 0.0 ? orbitR() : mat3(1.0)) * rotAxis(normalize(vec3(r - 0.5, 0.6, hash(r * 91.0) - 0.5)), ang);
    vec4 mv = modelViewMatrix * vec4(c + R * position * s, 1.0);
    gl_Position = glitch(projectionMatrix * mv);
    vN = normalize(normalMatrix * (R * normal));
    vL = position;
    vV = mv.xyz;
    vE = em;
    vTone = aTone * e;
    // le scie esistono solo per i cubi in orbita, arrivati
    vGate = step(0.98, p) * (orbiting() ? 1.0 : 0.0);
    if (uGhost < 0.999 && vGate < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

const CUBE_FRAG = /* glsl */ `
  uniform vec3 uBg, uAccent;
  uniform float uGlitch, uTime, uBlink, uFogNear, uFogFar, uAlpha, uGhost;
  varying vec3 vN;
  varying vec3 vL;
  varying vec3 vV;
  varying float vE;
  varying float vGate;
  varying float vTone;

  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(-vV);
    float up = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(vec3(0.55, 0.595, 0.66), vec3(0.76, 0.795, 0.84), smoothstep(0.0, 0.55, up));
    col = mix(col, vec3(1.0), smoothstep(0.55, 1.0, up));
    col += clamp(dot(n, normalize(vec3(-0.45, 0.75, 0.5))), 0.0, 1.0) * 0.05;
    float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.5);
    vec3 a = abs(vL) * 2.0;
    float e1 = max(max(min(a.x, a.y), min(a.y, a.z)), min(a.x, a.z));
    float edge = smoothstep(0.84, 0.985, e1);
    col = mix(col, vec3(1.0), edge * 0.7);
    col += (vL.y) * 0.05;
    float alpha = 0.58 + fres * 0.24 + edge * 0.34;
    alpha *= mix(0.05, 1.0, smoothstep(0.0, 0.85, clamp(vE, 0.0, 1.0)));
    float acc = clamp(vE - 1.0, 0.0, 1.0);
    // tono scuro: grigio pieno, quasi opaco
    float dk = vTone * (1.0 - acc);
    col = mix(col, vec3(0.38, 0.41, 0.46) + up * 0.1 + edge * 0.12, dk);
    alpha = mix(alpha, 0.9, dk);
    vec3 accCol = mix(uAccent, vec3(1.0), edge * 0.35 + fres * 0.15 + (up - 0.5) * 0.25);
    col = mix(col, accCol, acc);
    float blink = mix(1.0, 0.8 + 0.2 * step(0.5, fract(uTime * 0.85)), uBlink * acc);
    alpha = mix(alpha, 0.96 * blink, acc);
    float fog = smoothstep(uFogNear, uFogFar, -vV.z);
    col = mix(col, uBg, fog * 0.85);
    alpha *= (1.0 - fog * 0.85) * uAlpha;
    alpha *= 1.0 - uGlitch * 0.45 * step(1.5, mod(gl_FragCoord.y, 3.0));
    alpha *= uGhost < 0.999 ? uGhost * vGate : 1.0;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;

const LINK_VERT = /* glsl */ `
  ${COMMON}
  attribute float aFade;
  varying float vA;
  void main() {
    vec3 c = cubeCenter(cubeP());
    gl_Position = glitch(projectionMatrix * modelViewMatrix * vec4(c, 1.0));
    vA = aFade;
  }
`;
const LINK_FRAG = /* glsl */ `
  uniform float uLinkAlpha, uGlitch;
  varying float vA;
  void main() {
    float a = 0.55 * vA * uLinkAlpha * (1.0 - uGlitch * 0.4 * step(1.5, mod(gl_FragCoord.y, 3.0)));
    gl_FragColor = vec4(vec3(0.54, 0.58, 0.64) * a, a);
  }
`;

// Poliedri (e il cubo che si aggancia): stesso vetro satinato dei cubi, faccette piatte,
// spigoli disegnati a parte. uTint colora il pezzo durante il lampo.
const POLY_VERT = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    vN = normalize(normalMatrix * normal);
    vV = mv.xyz;
  }
`;
const POLY_FRAG = /* glsl */ `
  uniform vec3 uBg, uTint;
  uniform float uFogNear, uFogFar, uA, uTintAmt;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec3 n = normalize(vN);
    vec3 v = normalize(-vV);
    float up = clamp(n.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(vec3(0.6, 0.64, 0.7), vec3(0.8, 0.83, 0.87), smoothstep(0.0, 0.6, up));
    col = mix(col, vec3(1.0), smoothstep(0.6, 1.0, up));
    col += clamp(dot(n, normalize(vec3(-0.45, 0.75, 0.5))), 0.0, 1.0) * 0.07;
    float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 2.0);
    float alpha = (0.6 + fres * 0.3) * uA;
    col = mix(col, mix(uTint, vec3(1.0), fres * 0.3 + (up - 0.5) * 0.2), uTintAmt);
    alpha = mix(alpha, 0.96 * uA, uTintAmt);
    float fog = smoothstep(uFogNear, uFogFar, -vV.z);
    col = mix(col, uBg, fog * 0.85);
    alpha *= 1.0 - fog * 0.85;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;
const POLY_GEOS = {
  tetra: () => new TetrahedronGeometry(0.62),
  octa: () => new OctahedronGeometry(0.56),
  ico: () => new IcosahedronGeometry(0.52),
  dodeca: () => new DodecahedronGeometry(0.52),
  cube: () => new BoxGeometry(1, 1, 1),
};
const MAX_POLYS = 20;

// Bagliore al centro del nucleo: un piano sempre rivolto alla camera con un gradiente radiale.
const GLOW_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const GLOW_FRAG = /* glsl */ `
  uniform float uI, uTintAmt;
  uniform vec3 uAccent;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = (exp(-d * d * 3.5) * 0.55 + exp(-d * d * 26.0) * 0.45) * smoothstep(1.0, 0.75, d) * uI;
    a = min(a, 0.95);
    vec3 col = mix(vec3(1.0), mix(uAccent, vec3(1.0), 0.55), uTintAmt * exp(-d * d * 8.0));
    gl_FragColor = vec4(col * a, a);
  }
`;

const premult = { transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: true };
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/** Ruota v intorno all'asse unitario (ax, ay, az) di ang (Rodrigues), come rotAxis nello shader. */
function rotate(v, ax, ay, az, ang) {
  const c = Math.cos(ang), s = Math.sin(ang);
  const [x, y, z] = v;
  const dot = ax * x + ay * y + az * z;
  const cx = ay * z - az * y, cy = az * x - ax * z, cz = ax * y - ay * x;
  v[0] = x * c + cx * s + ax * dot * (1 - c);
  v[1] = y * c + cy * s + ay * dot * (1 - c);
  v[2] = z * c + cz * s + az * dot * (1 - c);
}

export function createEngine(canvas, opts) {
  const { count: N, dpr, antialias, onFrame = () => {}, onSlow = () => {}, watchdog = true, ghosts = 3 } = opts;
  // con ?scene=force (test) il tempo non viene limitato: le transizioni finiscono anche a pochi fps
  const MAX_DT = watchdog ? 0.05 : 0.5;
  const MAX_LINKS = 600;

  const renderer = new WebGLRenderer({ canvas, antialias, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dpr));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 1, 400);
  camera.position.set(0, 0, 40);
  const rig = new Group();
  scene.add(rig);

  const view = { w: 1, h: 1, W: 1, H: 1 };
  const FOG = [33, 62];

  // ---- uniforms condivisi
  const U = {
    uProgress: { value: 1 }, uDur: { value: 0.42 }, uLift: { value: 2 }, uLiftDir: { value: new Vector3(0, 1, 0) },
    uTime: { value: 0 }, uGlitch: { value: 0 }, uWobble: { value: 1 },
    uMouse: { value: new Vector3(999, 999, 0) }, uMouseAmt: { value: 0 }, uMouseR: { value: 4 },
    uHover: { value: -1 }, uHoverAmt: { value: 0 }, uBlink: { value: 0 },
    uBg: { value: new Color('#e3e7ec') }, uAccent: { value: new Color('#2a44e8') },
    uFogNear: { value: FOG[0] }, uFogFar: { value: FOG[1] }, uAlpha: { value: 1 },
    uOrbitT: { value: 0 }, uLag: { value: 0 }, uUnwind: { value: 0 }, uUnit: { value: 1 }, uEaseOut: { value: 0 },
    uDown: { value: new Vector3(0, -1, 0) }, uGhost: { value: 1 }, uGhostScale: { value: 1 },
  };

  // ---- cubi
  const box = new BoxGeometry(1, 1, 1);
  const geo = new InstancedBufferGeometry();
  geo.index = box.index;
  geo.setAttribute('position', box.getAttribute('position'));
  geo.setAttribute('normal', box.getAttribute('normal'));
  geo.instanceCount = N;
  const aFrom = new InstancedBufferAttribute(new Float32Array(N * 4), 4);
  const aTo = new InstancedBufferAttribute(new Float32Array(N * 4), 4);
  const aMeta = new InstancedBufferAttribute(new Float32Array(N * 4), 4);
  const aGroup = new InstancedBufferAttribute(new Float32Array(N * 2).fill(-1), 2);
  const aOrbit = new InstancedBufferAttribute(new Float32Array(N * 4), 4);
  geo.setAttribute('aFrom', aFrom);
  geo.setAttribute('aTo', aTo);
  geo.setAttribute('aMeta', aMeta);
  geo.setAttribute('aGroup', aGroup);
  geo.setAttribute('aOrbit', aOrbit);
  const aParam = new InstancedBufferAttribute(new Float32Array(N), 1);
  geo.setAttribute('aParam', aParam);
  const aTone = new InstancedBufferAttribute(new Float32Array(N), 1);
  geo.setAttribute('aTone', aTone);
  const cubeMat = new ShaderMaterial({ uniforms: U, vertexShader: CUBE_VERT, fragmentShader: CUBE_FRAG, ...premult });
  const cubes = new Mesh(geo, cubeMat);
  cubes.frustumCulled = false;
  cubes.renderOrder = 1;
  rig.add(cubes);

  // ---- scie: gli stessi cubi ridisegnati un po' indietro sulla loro orbita, più piccoli e più tenui
  const TRAILS = [[0.45, 0.3, 0.86], [0.9, 0.16, 0.72], [1.35, 0.07, 0.58]].slice(0, ghosts);
  const trails = TRAILS.map(([lag, a, sc]) => {
    const m = new ShaderMaterial({
      uniforms: { ...U, uLag: { value: lag }, uGhost: { value: 0 }, uGhostScale: { value: sc } },
      vertexShader: CUBE_VERT, fragmentShader: CUBE_FRAG, ...premult,
    });
    const g = new Mesh(geo, m);
    g.frustumCulled = false;
    g.visible = false;
    g.userData.alpha = a;
    rig.add(g);
    return g;
  });
  let trailAmt = 0;

  // ---- stato per cubo (CPU), per ripartire da dove si trova ogni cubo
  const rand = new Float32Array(N);
  const dustHome = new Float32Array(N * 3);
  const active = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    rand[i] = Math.random();
    dustHome[i * 3] = Math.random() * 2 - 1;
    dustHome[i * 3 + 1] = Math.random() * 2 - 1;
    dustHome[i * 3 + 2] = Math.random();
    aMeta.array[i * 4 + 1] = rand[i];
  }

  // ---- linee tra cubi: due set, quello uscente sfuma
  function makeLinks() {
    const g = new BufferGeometry();
    const n = MAX_LINKS * 2;
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aFrom', new BufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('aTo', new BufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('aMeta', new BufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('aOrbit', new BufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('aParam', new BufferAttribute(new Float32Array(n), 1));
    g.setAttribute('aFade', new BufferAttribute(new Float32Array(n), 1));
    g.setDrawRange(0, 0);
    const u = { ...U, uProgress: { value: 1 }, uDur: { value: 0.42 }, uLift: { value: 2 }, uLiftDir: { value: new Vector3(0, 1, 0) }, uLinkAlpha: { value: 0 } };
    const m = new ShaderMaterial({ uniforms: u, vertexShader: LINK_VERT, fragmentShader: LINK_FRAG, ...premult });
    const l = new LineSegments(g, m);
    l.frustumCulled = false;
    rig.add(l);
    return l;
  }
  let linksIn = makeLinks();
  let linksOut = makeLinks();

  // ---- transizione corrente e stato della forma
  const tr = { t: 1, dur: 1, active: false, glitch: 0 };
  const rigTarget = { pos: new Vector3(), rot: new Vector3(), spin: 0, follow: null, tilt: 0 };
  let spinAngle = 0;
  let layout = null;
  let shapeNow = null;
  let introDone = false;
  let unwindRaw = 0;
  let shapeAlpha = 1;
  let open = 0;          // 0..1: quanto il cursore apre il nucleo
  let orbitMul = 1;      // moltiplicatore della velocità delle orbite
  let glowI = 0, glowPulse = 0, glowTint = 0;

  function polyMaterial() {
    return new ShaderMaterial({
      uniforms: { uBg: U.uBg, uFogNear: U.uFogNear, uFogFar: U.uFogFar, uA: { value: 0 }, uTint: U.uAccent, uTintAmt: { value: 0 } },
      vertexShader: POLY_VERT, fragmentShader: POLY_FRAG, ...premult,
    });
  }
  const polyGeo = {};
  const geoFor = (type) => (polyGeo[type] ??= POLY_GEOS[type]());
  function withEdges(mesh, type) {
    const edges = new LineSegments(new EdgesGeometry(geoFor(type)), new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    mesh.add(edges);
    return edges;
  }

  // ---- bagliore
  const glow = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    uniforms: { uI: { value: 0 }, uTintAmt: { value: 0 }, uAccent: U.uAccent },
    vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, ...premult,
  }));
  glow.frustumCulled = false;
  glow.renderOrder = -1;
  glow.visible = false;
  scene.add(glow);

  // ---- poliedri: un piccolo gruppo di mesh riusate, che crescono e spariscono tra le forme
  const polys = [];
  function polyFor(type) {
    let p = polys.find((q) => q.type === type && !q.taken);
    if (!p && polys.length < MAX_POLYS) {
      const mesh = new Mesh(geoFor(type), polyMaterial());
      const edges = withEdges(mesh, type);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      mesh.visible = false;
      rig.add(mesh);
      p = { type, mesh, edges, s: 0, v: 0, target: null, base: new Vector3(), q: new Quaternion(), axis: new Vector3(0, 1, 0), speed: 0, orbit: new Vector3(0, 1, 0), orbitSpeed: 0, delay: 0 };
      polys.push(p);
    }
    if (p) p.taken = true;
    return p;
  }
  const tmpQ = new Quaternion();
  const tmpA = new Vector3();
  const mouseLocal = new Vector3(999, 999, 0);
  function updatePolys(dt, unwind) {
    const f = U.uUnit.value;
    const mAmt = U.uMouseAmt.value, mR = U.uMouseR.value;
    for (const p of polys) {
      const show = p.target && tr.t >= p.delay;
      if (show) {
        // molla leggermente elastica: i pezzi si montano con un piccolo rimbalzo
        p.v += ((p.target.s - p.s) * 42 - p.v * 8.5) * dt;
        p.s += p.v * dt;
      } else {
        p.v = 0;
        p.s = damp(p.s, 0, 5, dt);
      }
      if (p.s < 0.002 && !show) { p.mesh.visible = false; continue; }
      p.mesh.visible = true;
      if (p.target) {
        // orbita lenta intorno al nucleo, apertura col cursore, spinta lontano dal cursore, srotolamento
        tmpA.copy(p.base).applyAxisAngle(p.orbit, U.uOrbitT.value * p.orbitSpeed);
        tmpA.multiplyScalar(1 + open * 0.6 + unwind * 0.4);
        const dx = tmpA.x - mouseLocal.x, dy = tmpA.y - mouseLocal.y, d = Math.hypot(dx, dy) + 1e-3;
        if (d < mR) { const k = (mR - d) * mAmt * 0.9; tmpA.x += (dx / d) * k; tmpA.y += (dy / d) * k; }
        tmpA.addScaledVector(U.uDown.value, unwind * unwind * 9 * f);
        p.mesh.position.lerp(tmpA, 1 - Math.exp(-4 * dt));
      }
      tmpQ.setFromAxisAngle(p.axis, p.speed * (1 + open * 2.5) * dt);
      p.q.premultiply(tmpQ);
      p.mesh.quaternion.copy(p.q);
      p.mesh.scale.setScalar(Math.max(1e-4, p.s * (1 - unwind * 0.7)));
      const a = (p.target ? Math.min(1, Math.max(0, p.s / Math.max(1e-3, p.target.s))) : Math.min(1, p.s)) * (1 - unwind * 0.6);
      p.mesh.material.uniforms.uA.value = a;
      p.edges.material.opacity = 0.8 * a;
    }
  }
  function setPolys(list = [], f) {
    for (const p of polys) { p.taken = false; p.target = null; }
    for (const d of list.slice(0, MAX_POLYS)) {
      const p = polyFor(d.type);
      if (!p) continue;
      p.target = { s: d.s * f };
      p.base.set(d.x * f, d.y * f, d.z * f);
      if (!p.mesh.visible) {
        // entra dal centro della forma, già nella sua rotazione
        p.mesh.position.set(0, 0, 0);
        p.q.setFromAxisAngle(tmpA.set(d.rx ?? 0, d.ry ?? 1, d.rz ?? 0).normalize(), d.ang ?? 0);
      }
      p.axis.set(d.ax ?? 0.3, d.ay ?? 1, d.az ?? 0.2).normalize();
      p.speed = d.spin ?? 0.2;
      p.orbit.set(d.ox ?? 0, d.oy ?? 1, d.oz ?? 0).normalize();
      p.orbitSpeed = d.orbit ?? 0;
      p.delay = (d.o ?? 0.5) * 0.7;
    }
  }

  // ---- aggancio: un cubo lascia la sua orbita, vola al nucleo e si aggancia con un lampo blu
  const courier = { mesh: new Mesh(geoFor('cube'), polyMaterial()), state: 'idle', t: 0, wait: 2.5, i: -1, w: 0, s: 0, p0: new Vector3(), p1: new Vector3(), p2: new Vector3(), q: new Quaternion(), axis: new Vector3() };
  courier.edges = withEdges(courier.mesh, 'cube');
  courier.mesh.visible = false;
  courier.mesh.frustumCulled = false;
  courier.mesh.renderOrder = 3;
  rig.add(courier.mesh);
  let orbiters = [];
  function stopCourier() {
    if (courier.i >= 0 && courier.state !== 'idle') { aTo.array[courier.i * 4 + 3] = courier.w; aTo.needsUpdate = true; }
    courier.state = 'idle';
    courier.i = -1;
    courier.mesh.visible = false;
    courier.wait = 1.6 + Math.random();
  }
  const bez = (a, b, c, t, out) => out.set(0, 0, 0).addScaledVector(a, (1 - t) * (1 - t)).addScaledVector(b, 2 * (1 - t) * t).addScaledVector(c, t * t);
  function updateCourier(dt, unwind) {
    const dock = shapeNow?.dock;
    if (!dock || tr.active || unwind > 0.02 || !orbiters.length) { if (courier.state !== 'idle') stopCourier(); return; }
    const c = courier, f = U.uUnit.value, m = c.mesh, mu = m.material.uniforms;
    if (c.state === 'idle') {
      c.wait -= dt;
      if (c.wait > 0) return;
      const i = orbiters[Math.floor(Math.random() * orbiters.length)];
      const tmp = new Float32Array(5);
      currentState(i, tmp);
      if (tmp[3] <= 0) { c.wait = 0.5; return; }
      c.i = i; c.w = aTo.array[i * 4 + 3]; c.s = tmp[3];
      aTo.array[i * 4 + 3] = 0; aTo.needsUpdate = true;   // il cubo in orbita viene sostituito dal corriere
      c.p0.set(tmp[0], tmp[1], tmp[2]);
      const core = (dock.core ?? 3) * f;
      c.p2.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(core);
      c.p1.copy(c.p0).lerp(c.p2, 0.45).addScaledVector(c.p0.clone().normalize(), core * 0.9).add(tmpA.set(0, core * 0.8, 0));
      c.q.random(); c.axis.set(Math.random() - 0.5, 1, Math.random() - 0.5).normalize();
      c.state = 'fly'; c.t = 0;
      m.visible = true;
    }
    if (c.state === 'fly') {
      c.t = Math.min(1, c.t + dt / 1.6);
      bez(c.p0, c.p1, c.p2, easeIO(c.t), m.position);
      tmpQ.setFromAxisAngle(c.axis, dt * (2 + 6 * Math.sin(c.t * Math.PI)));
      c.q.premultiply(tmpQ); m.quaternion.copy(c.q);
      m.scale.setScalar(c.s * (1 + 0.25 * Math.sin(c.t * Math.PI)));
      mu.uA.value = 1;
      mu.uTintAmt.value = smooth(0.55, 1, c.t);
      c.edges.material.opacity = 0.8;
      if (c.t >= 1) { c.state = 'dock'; c.t = 0; glowPulse += 0.9; glowTint = 1; }
    } else if (c.state === 'dock') {
      c.t = Math.min(1, c.t + dt / 0.8);
      m.position.copy(c.p2).multiplyScalar(1 - 0.35 * easeIO(c.t));
      m.scale.setScalar(c.s * (1 - easeIO(c.t)) + 1e-4);
      mu.uTintAmt.value = 1;
      mu.uA.value = 1 - c.t * 0.5;
      c.edges.material.opacity = 0.8 * (1 - c.t);
      if (c.t >= 1) { m.visible = false; c.state = 'restore'; c.t = 0; }
    } else if (c.state === 'restore') {
      // il posto vuoto sull'orbita si richiude: il cubo ricompare piano
      c.t = Math.min(1, c.t + dt / 1.1);
      aTo.array[c.i * 4 + 3] = c.w * easeIO(c.t); aTo.needsUpdate = true;
      if (c.t >= 1) { c.state = 'idle'; c.i = -1; c.wait = (dock.every ?? 3.5) * (0.7 + Math.random() * 0.6); }
    }
  }

  function currentState(i, out) {
    const k = i * 4;
    const d = aMeta.array[k], r = aMeta.array[k + 1];
    const p = Math.min(1, Math.max(0, (U.uProgress.value - d * (1 - U.uDur.value)) / U.uDur.value));
    const e = U.uEaseOut.value > 0.5 ? easeOut(p) : easeIO(p);
    const lift = Math.sin(p * Math.PI) * U.uLift.value * (0.55 + 0.45 * r);
    const L = U.uLiftDir.value;
    const t = [aTo.array[k], aTo.array[k + 1], aTo.array[k + 2]];
    const ox = aOrbit.array[k], oy = aOrbit.array[k + 1], oz = aOrbit.array[k + 2];
    const ol = Math.hypot(ox, oy, oz);
    if (ol > 0.5) {
      // stessa posizione dello shader (target()), per ripartire da dove il cubo si trova davvero
      const w = aOrbit.array[k + 3];
      const pa = aParam.array[i];
      const u = smooth(0, 1, U.uUnwind.value * 1.7 - pa * 0.7);
      rotate(t, ox / ol, oy / ol, oz / ol, w * U.uOrbitT.value + Math.sign(w) * u * 2.5);
      const sc = 1 + u * 0.35, dn = U.uDown.value, push = u * (2 + pa * 22) * U.uUnit.value;
      t[0] = t[0] * sc + dn.x * push; t[1] = t[1] * sc + dn.y * push; t[2] = t[2] * sc + dn.z * push;
    }
    out[0] = aFrom.array[k] + (t[0] - aFrom.array[k]) * e + L.x * lift;
    out[1] = aFrom.array[k + 1] + (t[1] - aFrom.array[k + 1]) * e + L.y * lift;
    out[2] = aFrom.array[k + 2] + (t[2] - aFrom.array[k + 2]) * e + L.z * lift;
    out[3] = aFrom.array[k + 3] + (aTo.array[k + 3] - aFrom.array[k + 3]) * e;
    out[4] = aMeta.array[k + 2] + (aMeta.array[k + 3] - aMeta.array[k + 2]) * e;
  }

  /**
   * Porta i cubi su una nuova forma.
   * lay: { anchor:[x,y,z] in unità mondo, fit: fattore unità forma → mondo, follow?: () => [x,y] }
   */
  function setShape(shape, lay, { duration = 2.2, dur = 0.42, glitch = 1 } = {}) {
    stopCourier();
    const intro = !introDone && !!shape.intro;
    introDone = true;
    layout = lay;
    const f = lay.fit;
    const M = Math.min(shape.pts.length, N);
    const tmp = new Float32Array(5);
    const cur = new Float32Array(N * 5);
    for (let i = 0; i < N; i++) { currentState(i, tmp); cur.set(tmp, i * 5); }
    shapeNow = shape;

    // quali cubi vanno nella forma: prima quelli già attivi, poi i più vicini al centro
    const ids = [...Array(N).keys()];
    ids.sort((a, b) => (active[b] - active[a]) || (Math.hypot(cur[a * 5], cur[a * 5 + 1]) - Math.hypot(cur[b * 5], cur[b * 5 + 1])));
    const chosen = ids.slice(0, M);
    const rest = ids.slice(M);
    // abbinamento per posizione: righe alte con righe alte
    const key = (x, y) => Math.round(y * 0.8) * 1e4 + x;
    chosen.sort((a, b) => key(cur[b * 5], -cur[b * 5 + 1]) > key(cur[a * 5], -cur[a * 5 + 1]) ? -1 : 1);
    const targets = shape.pts.slice(0, M).map((p, idx) => ({ p, idx }));
    targets.sort((a, b) => key(b.p.x * f, -b.p.y * f) > key(a.p.x * f, -a.p.y * f) ? -1 : 1);
    const assign = new Int32Array(shape.pts.length).fill(-1);

    active.fill(0);
    orbiters = [];
    for (let j = 0; j < M; j++) {
      const i = chosen[j], { p, idx } = targets[j];
      assign[idx] = i;
      active[i] = 1;
      const k = i * 4;
      if (intro) {
        // entrata: tutti i cubi partono dal centro, quasi insieme
        aFrom.array.set([0, 0, 0, 0.02 * f], k);
        aMeta.array[k] = rand[i] * 0.22;
        aMeta.array[k + 2] = 1;
      } else {
        aFrom.array.set([cur[i * 5], cur[i * 5 + 1], cur[i * 5 + 2], cur[i * 5 + 3]], k);
        aMeta.array[k] = Math.min(1, p.o * 0.85 + rand[i] * 0.15);
        aMeta.array[k + 2] = cur[i * 5 + 4];
      }
      aTo.array.set([p.x * f, p.y * f, p.z * f, p.s * f], k);
      aMeta.array[k + 3] = p.e;
      aGroup.array[i * 2] = aGroup.array[i * 2 + 1];
      aGroup.array[i * 2 + 1] = p.g ?? -1;
      aParam.array[i] = p.param ?? 0;
      aTone.array[i] = p.tone ?? 0;
      if (p.orbit) {
        aOrbit.array.set(p.orbit, k);
        if (p.e < 2) orbiters.push(i);
      } else aOrbit.array.fill(0, k, k + 4);
    }
    const dustW = view.W * 0.75, dustH = view.H * 0.75;
    for (const i of rest) {
      const k = i * 4;
      aFrom.array.set([cur[i * 5], cur[i * 5 + 1], cur[i * 5 + 2], cur[i * 5 + 3]], k);
      if (shape.collapse) {
        aTo.array.set([0, 0, 0, 0], k);
        aMeta.array[k + 3] = 0;
      } else {
        // polvere: pochi cubi minuscoli e lontani, il resto sparisce nella nebbia
        const visible = rand[i] < 0.35;
        const ds = visible ? (0.1 + rand[i] * 0.4) * Math.max(0.6, f) : 0;
        aTo.array.set([dustHome[i * 3] * dustW - lay.anchor[0] * 0.6, dustHome[i * 3 + 1] * dustH - lay.anchor[1] * 0.6, -8 - dustHome[i * 3 + 2] * 18, ds], k);
        aMeta.array[k + 3] = 0.3;
      }
      aMeta.array[k] = rand[i] * 0.6;
      aMeta.array[k + 2] = cur[i * 5 + 4];
      aGroup.array[i * 2 + 1] = -1;
      aOrbit.array.fill(0, k, k + 4);
      aParam.array[i] = 0;
      aTone.array[i] = 0;
    }
    aFrom.needsUpdate = aTo.needsUpdate = aMeta.needsUpdate = aGroup.needsUpdate = aOrbit.needsUpdate = aParam.needsUpdate = aTone.needsUpdate = true;
    U.uUnit.value = f;
    setPolys(shape.polys, f);

    // linee: le vecchie sfumano, le nuove entrano a fine transizione
    [linksIn, linksOut] = [linksOut, linksIn];
    linksOut.material.uniforms.uProgress.value = 1;
    const lg = linksIn.geometry;
    const L = Math.min(shape.links?.length ?? 0, MAX_LINKS);
    let v = 0;
    for (let li = 0; li < L; li++) {
      for (const src of shape.links[li]) {
        const i = assign[src];
        if (i < 0) continue;
        lg.attributes.aFrom.array.set(aFrom.array.subarray(i * 4, i * 4 + 4), v * 4);
        lg.attributes.aTo.array.set(aTo.array.subarray(i * 4, i * 4 + 4), v * 4);
        lg.attributes.aMeta.array.set(aMeta.array.subarray(i * 4, i * 4 + 4), v * 4);
        lg.attributes.aOrbit.array.set(aOrbit.array.subarray(i * 4, i * 4 + 4), v * 4);
        lg.attributes.aParam.array[v] = aParam.array[i];
        lg.attributes.aFade.array[v] = 1;
        v++;
      }
      if (v % 2) v--; // mai mezze linee
    }
    lg.setDrawRange(0, v);
    for (const name of ['aFrom', 'aTo', 'aMeta', 'aOrbit', 'aParam', 'aFade']) lg.attributes[name].needsUpdate = true;
    const lu = linksIn.material.uniforms;
    lu.uProgress.value = 0; lu.uDur.value = dur; lu.uLift.value = shape.lift ?? 2;
    lu.uLiftDir.value.fromArray(shape.liftDir ?? [0, 1, 0]);
    lu.uLinkAlpha.value = 0;

    U.uProgress.value = 0;
    U.uDur.value = intro ? 0.78 : dur;
    U.uEaseOut.value = intro ? 1 : 0;
    U.uLift.value = intro ? 0.3 : (shape.lift ?? 2);
    U.uLiftDir.value.fromArray(shape.liftDir ?? [0, 1, 0]);
    U.uBlink.value = shape.blink ? 1 : 0;
    U.uMouseAmt.value = shape.mouse ?? 0.35;
    tr.t = 0; tr.dur = intro ? 2.8 : duration; tr.active = true; tr.glitch = intro ? 0.35 : glitch;
    if (intro) { glowPulse = 1.3; glowTint = 0.6; }

    rigTarget.pos.fromArray(lay.anchor);
    rigTarget.rot.fromArray(shape.rot ?? [0, 0, 0]);
    rigTarget.spin = shape.spin ?? 0;
    rigTarget.tilt = shape.tilt ?? 0;
    rigTarget.follow = lay.follow ?? null;
  }

  function highlight(g) {
    U.uHover.value = g == null ? -1 : g;
  }

  /** Srotolamento della forma corrente, 0..1 (lo guida la regia con lo scroll). */
  function setUnwind(v) { unwindRaw = Math.min(1, Math.max(0, v)); }

  // ---- mouse
  const ndc = new Vector2(0, 0);
  let pointerSeen = false;
  const ray = new Raycaster();
  const plane = new Plane(new Vector3(0, 0, 1), 0);
  const hit = new Vector3();
  function onPointer(e) {
    if (e.pointerType === 'touch') return;
    pointerSeen = true;
    ndc.set((e.clientX / view.w) * 2 - 1, -(e.clientY / view.h) * 2 + 1);
  }
  window.addEventListener('pointermove', onPointer, { passive: true });

  // ---- dimensioni
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    view.w = w; view.h = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.H = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
    view.W = view.H * camera.aspect;
  }
  resize();

  /** Converte un punto della forma (unità mondo locali al rig) in pixel sullo schermo. */
  const tmpV = new Vector3();
  function toScreen(x, y, z) {
    tmpV.set(x, y, z);
    rig.localToWorld(tmpV);
    tmpV.project(camera);
    return [(tmpV.x * 0.5 + 0.5) * view.w, (-tmpV.y * 0.5 + 0.5) * view.h];
  }
  /** Pixel verticale → y in unità mondo sul piano z=0. */
  const pxToWorldY = (py) => (0.5 - py / view.h) * view.H;

  // ---- ciclo
  let raf = 0, last = performance.now(), running = false;
  let frames = 0, sampleStart = 0;
  const invQ = new Quaternion();
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(MAX_DT, (now - last) / 1000);
    last = now;
    U.uTime.value += dt;
    const sh = shapeNow ?? {};

    if (tr.active) {
      tr.t = Math.min(1, tr.t + dt / tr.dur);
      U.uProgress.value = tr.t;
      linksIn.material.uniforms.uProgress.value = tr.t;
      linksIn.material.uniforms.uLinkAlpha.value = Math.max(0, (tr.t - 0.6) / 0.4);
      if (tr.t >= 1) tr.active = false;
    }
    const lo = linksOut.material.uniforms;
    lo.uLinkAlpha.value = Math.max(0, lo.uLinkAlpha.value - dt * 3);
    if (!tr.active && linksIn.material.uniforms.uLinkAlpha.value < 1) linksIn.material.uniforms.uLinkAlpha.value = Math.min(1, linksIn.material.uniforms.uLinkAlpha.value + dt * 2);
    const g = tr.active ? Math.pow(Math.sin(tr.t * Math.PI), 2) * tr.glitch * (tr.t < 0.55 ? 1 : 0.6) : 0;
    U.uGlitch.value = damp(U.uGlitch.value, g, 10, dt);
    document.documentElement.style.setProperty('--glitch', U.uGlitch.value.toFixed(3));

    // srotolamento: vale solo per le forme che lo chiedono
    const unwind = sh.unwind ? unwindRaw : 0;
    U.uUnwind.value = unwind;
    // su schermo stretto le orbite srotolate passano dietro al testo: lì sfumano
    // e una forma può chiedere un'opacità più bassa (alpha) dove il testo le scorre sotto
    shapeAlpha = damp(shapeAlpha, sh.alpha ?? 1, 3, dt);
    U.uAlpha.value = shapeAlpha * (1 - unwind * (view.w < 860 ? 0.65 : 0));

    // rig: posizione, rotazione, rotazione lenta e inclinazione verso il cursore
    if (rigTarget.follow) {
      const fy = rigTarget.follow();
      if (fy != null) rigTarget.pos.y = pxToWorldY(fy);
    }
    rig.position.x = damp(rig.position.x, rigTarget.pos.x, 2.4, dt);
    rig.position.y = damp(rig.position.y, rigTarget.pos.y, rigTarget.follow ? 9 : 2.4, dt);
    rig.position.z = damp(rig.position.z, rigTarget.pos.z, 2.4, dt);
    if (rigTarget.spin) spinAngle += rigTarget.spin * dt;
    else {
      spinAngle = Math.atan2(Math.sin(spinAngle), Math.cos(spinAngle));
      spinAngle = damp(spinAngle, 0, 1.6, dt);
    }
    const tilt = rigTarget.tilt;
    const mx = ndc.x * (0.06 + tilt), my = ndc.y * (0.04 + tilt * 0.6);
    rig.rotation.x = damp(rig.rotation.x, rigTarget.rot.x - my, 2, dt);
    rig.rotation.y = damp(rig.rotation.y, rigTarget.rot.y + spinAngle + mx, 2, dt);
    rig.rotation.z = damp(rig.rotation.z, rigTarget.rot.z, 2, dt);
    rig.updateMatrixWorld();
    // "giù" sullo schermo, nel sistema del rig: la direzione in cui scorrono le orbite srotolate
    invQ.copy(rig.quaternion).invert();
    U.uDown.value.set(0, -1, 0).applyQuaternion(invQ);

    // mouse nel sistema del rig
    ray.setFromCamera(ndc, camera);
    plane.normal.set(0, 0, 1);
    plane.constant = -rig.position.z;
    if (pointerSeen && ray.ray.intersectPlane(plane, hit)) {
      rig.worldToLocal(hit);
      mouseLocal.x = damp(mouseLocal.x, hit.x, 6, dt);
      mouseLocal.y = damp(mouseLocal.y, hit.y, 6, dt);
      U.uMouse.value.copy(mouseLocal);
    }
    U.uMouseR.value = view.H * 0.14;
    U.uHoverAmt.value = damp(U.uHoverAmt.value, U.uHover.value >= 0 ? 1 : 0, 6, dt);

    // il cursore vicino al nucleo lo apre e fa accelerare le orbite
    const R = (sh.open ?? 0) * U.uUnit.value;
    const openT = pointerSeen && R > 0 && !tr.active ? smooth(R * 2.6, R * 0.7, Math.hypot(mouseLocal.x, mouseLocal.y)) : 0;
    open = damp(open, openT, 3, dt);
    orbitMul = damp(orbitMul, 1 + open * 2.4 + unwind * 1.5, 2.5, dt);
    U.uOrbitT.value += dt * orbitMul;

    // nebbia: più stretta dove la forma la chiede, per dare profondità
    const fog = sh.fog ?? FOG;
    U.uFogNear.value = damp(U.uFogNear.value, fog[0], 2, dt);
    U.uFogFar.value = damp(U.uFogFar.value, fog[1], 2, dt);

    // scie
    trailAmt = damp(trailAmt, sh.trails && !tr.active ? 1 - unwind * 0.3 : 0, 2, dt);
    for (const t of trails) {
      t.visible = trailAmt > 0.01;
      t.material.uniforms.uGhost.value = t.userData.alpha * trailAmt * (1 + open * 0.8);
    }

    updatePolys(dt, unwind);
    updateCourier(dt, unwind);

    // bagliore al centro del nucleo
    glowPulse = damp(glowPulse, 0, 2.2, dt);
    glowTint = damp(glowTint, 0, 1.8, dt);
    glowI = damp(glowI, (sh.glow ?? 0) * (1 + open * 0.5) * (1 - unwind), 2.5, dt);
    const gi = glowI + glowPulse * Math.min(1, (sh.glow ?? 0) * 2);
    glow.visible = gi > 0.005;
    if (glow.visible) {
      glow.position.set(0, 0, 0);
      rig.localToWorld(glow.position);
      glow.position.z -= 2;
      const size = (sh.glowSize ?? 16) * U.uUnit.value * (1 + glowPulse * 0.15);
      glow.scale.set(size, size, 1);
      glow.material.uniforms.uI.value = gi;
      glow.material.uniforms.uTintAmt.value = glowTint;
    }

    renderer.render(scene, camera);
    onFrame({ toScreen, view, shape: shapeNow, layout });

    // controllo prestazioni: se sotto i 30 fps per 2 secondi, si passa alla versione statica
    if (watchdog) {
      frames++;
      if (frames === 40) sampleStart = now;
      else if (frames === 160) {
        const fps = 120 / ((now - sampleStart) / 1000);
        if (fps < 30) onSlow(fps);
      }
    }
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }
  function dispose() {
    stop();
    window.removeEventListener('pointermove', onPointer);
    geo.dispose(); cubeMat.dispose();
    for (const t of trails) t.material.dispose();
    linksIn.geometry.dispose(); linksOut.geometry.dispose();
    for (const p of [...polys, courier]) { p.mesh.material.dispose(); p.edges.geometry.dispose(); p.edges.material.dispose(); }
    for (const g of Object.values(polyGeo)) g.dispose();
    glow.geometry.dispose(); glow.material.dispose();
    renderer.dispose();
  }

  // stato iniziale: tutti i cubi nella nebbia
  for (let i = 0; i < N; i++) {
    const k = i * 4;
    const pos = [dustHome[i * 3] * 30, dustHome[i * 3 + 1] * 20, -10 - dustHome[i * 3 + 2] * 20, 0.3];
    aFrom.array.set(pos, k);
    aTo.array.set(pos, k);
    aMeta.array[k + 2] = 0;
    aMeta.array[k + 3] = 0.4;
  }
  aFrom.needsUpdate = aTo.needsUpdate = aMeta.needsUpdate = true;

  return { setShape, setUnwind, highlight, resize, start, stop, dispose, toScreen, view, renderer, get running() { return running; } };
}
