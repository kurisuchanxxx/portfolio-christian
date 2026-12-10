// Motore della scena: un unico InstancedMesh di cubi in vetro satinato, linee sottili che li collegano,
// il morph in GPU tra le forme e il disturbo a righe durante le transizioni.
// I cubi possono scorrere lungo un'orbita (aOrbit: asse e velocità), e un piccolo strato di poliedri
// (tetraedri, ottaedri, icosaedri, dodecaedri) compare dove la forma li chiede (shape.polys).
// Non sa nulla delle sezioni: riceve forme e posizioni dalla regia (director.js).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, BoxGeometry, InstancedBufferGeometry,
  TetrahedronGeometry, OctahedronGeometry, IcosahedronGeometry, DodecahedronGeometry, EdgesGeometry,
  LineBasicMaterial, Quaternion,
  InstancedBufferAttribute, BufferGeometry, BufferAttribute, ShaderMaterial, Mesh, LineSegments,
  Vector3, Vector2, Plane, Raycaster, Color, CustomBlending, OneFactor, OneMinusSrcAlphaFactor,
} from 'three';

const COMMON = /* glsl */ `
  attribute vec4 aFrom;
  attribute vec4 aTo;
  attribute vec4 aMeta;   // ritardo, casuale, enfasi di partenza, enfasi di arrivo
  attribute vec4 aOrbit;  // asse dell'orbita (xyz) e velocità in rad/s (w); asse nullo = fermo
  uniform float uProgress, uDur, uLift, uTime, uGlitch, uWobble, uMouseAmt, uMouseR;
  uniform vec3 uLiftDir, uMouse;

  float hash(float n) { return fract(sin(n) * 43758.5453123); }
  float easeIO(float t) { return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0; }

  mat3 rotAxis(vec3 a, float ang) {
    float s = sin(ang), c = cos(ang), oc = 1.0 - c;
    return mat3(oc*a.x*a.x + c, oc*a.x*a.y + a.z*s, oc*a.z*a.x - a.y*s,
                oc*a.x*a.y - a.z*s, oc*a.y*a.y + c, oc*a.y*a.z + a.x*s,
                oc*a.z*a.x + a.y*s, oc*a.y*a.z - a.x*s, oc*a.z*a.z + c);
  }
  // rotazione dell'orbita al tempo corrente (identità se il cubo non orbita)
  mat3 orbitR() {
    float l = length(aOrbit.xyz);
    if (l < 0.5) return mat3(1.0);
    return rotAxis(aOrbit.xyz / l, aOrbit.w * uTime);
  }

  float cubeP() { return clamp((uProgress - aMeta.x * (1.0 - uDur)) / uDur, 0.0, 1.0); }

  vec3 cubeCenter(float p) {
    float e = easeIO(p);
    vec3 c = mix(aFrom.xyz, orbitR() * aTo.xyz, e) + uLiftDir * sin(p * 3.14159) * uLift * (0.55 + 0.45 * aMeta.y);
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
  uniform float uHover, uHoverAmt;
  varying vec3 vN;
  varying vec3 vL;
  varying vec3 vV;
  varying float vE;

  void main() {
    float p = cubeP();
    vec3 c = cubeCenter(p);
    float e = easeIO(p);
    float s = mix(aFrom.w, aTo.w, e);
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
  }
`;

const CUBE_FRAG = /* glsl */ `
  uniform vec3 uBg, uAccent;
  uniform float uGlitch, uTime, uBlink, uFogNear, uFogFar, uAlpha;
  varying vec3 vN;
  varying vec3 vL;
  varying vec3 vV;
  varying float vE;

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
    vec3 accCol = mix(uAccent, vec3(1.0), edge * 0.35 + fres * 0.15 + (up - 0.5) * 0.25);
    col = mix(col, accCol, acc);
    float blink = mix(1.0, 0.8 + 0.2 * step(0.5, fract(uTime * 0.85)), uBlink * acc);
    alpha = mix(alpha, 0.96 * blink, acc);
    float fog = smoothstep(uFogNear, uFogFar, -vV.z);
    col = mix(col, uBg, fog * 0.8);
    alpha *= (1.0 - fog * 0.78) * uAlpha;
    alpha *= 1.0 - uGlitch * 0.45 * step(1.5, mod(gl_FragCoord.y, 3.0));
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

// Poliedri: stesso vetro satinato dei cubi, faccette piatte, spigoli disegnati a parte.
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
  uniform vec3 uBg;
  uniform float uFogNear, uFogFar, uA;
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
    float fog = smoothstep(uFogNear, uFogFar, -vV.z);
    col = mix(col, uBg, fog * 0.8);
    alpha *= 1.0 - fog * 0.78;
    gl_FragColor = vec4(col * alpha, alpha);
  }
`;
const POLY_GEOS = {
  tetra: () => new TetrahedronGeometry(0.62),
  octa: () => new OctahedronGeometry(0.56),
  ico: () => new IcosahedronGeometry(0.52),
  dodeca: () => new DodecahedronGeometry(0.52),
};
const MAX_POLYS = 20;

const premult = { transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, premultipliedAlpha: true };
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function createEngine(canvas, opts) {
  const { count: N, dpr, antialias, onFrame = () => {}, onSlow = () => {}, watchdog = true } = opts;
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

  // ---- uniforms condivisi
  const U = {
    uProgress: { value: 1 }, uDur: { value: 0.42 }, uLift: { value: 2 }, uLiftDir: { value: new Vector3(0, 1, 0) },
    uTime: { value: 0 }, uGlitch: { value: 0 }, uWobble: { value: 1 },
    uMouse: { value: new Vector3(999, 999, 0) }, uMouseAmt: { value: 0 }, uMouseR: { value: 4 },
    uHover: { value: -1 }, uHoverAmt: { value: 0 }, uBlink: { value: 0 },
    uBg: { value: new Color('#e3e7ec') }, uAccent: { value: new Color('#2a44e8') },
    uFogNear: { value: 33 }, uFogFar: { value: 62 }, uAlpha: { value: 1 },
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
  geo.setAttribute('aOrbit', aOrbit);
  geo.setAttribute('aFrom', aFrom);
  geo.setAttribute('aTo', aTo);
  geo.setAttribute('aMeta', aMeta);
  geo.setAttribute('aGroup', aGroup);
  const cubeMat = new ShaderMaterial({ uniforms: U, vertexShader: CUBE_VERT, fragmentShader: CUBE_FRAG, ...premult });
  const cubes = new Mesh(geo, cubeMat);
  cubes.frustumCulled = false;
  rig.add(cubes);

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

  // ---- poliedri: un piccolo gruppo di mesh riusate, che crescono e spariscono tra le forme
  const polyGeo = {};
  const polys = [];
  function polyFor(type) {
    let p = polys.find((q) => q.type === type && !q.taken);
    if (!p && polys.length < MAX_POLYS) {
      polyGeo[type] ??= POLY_GEOS[type]();
      const mat = new ShaderMaterial({
        uniforms: { uBg: U.uBg, uFogNear: U.uFogNear, uFogFar: U.uFogFar, uA: { value: 0 } },
        vertexShader: POLY_VERT, fragmentShader: POLY_FRAG, ...premult,
      });
      const mesh = new Mesh(polyGeo[type], mat);
      const edges = new LineSegments(new EdgesGeometry(polyGeo[type]), new LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
      mesh.add(edges);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      mesh.visible = false;
      rig.add(mesh);
      p = { type, mesh, edges, s: 0, target: null, base: new Vector3(), q: new Quaternion(), axis: new Vector3(0, 1, 0), speed: 0, orbit: new Vector3(0, 1, 0), orbitSpeed: 0, delay: 0 };
      polys.push(p);
    }
    if (p) p.taken = true;
    return p;
  }
  const tmpQ = new Quaternion();
  const tmpA = new Vector3();
  function updatePolys(dt) {
    for (const p of polys) {
      const show = p.target && tr.t >= p.delay;
      const ts = show ? p.target.s : 0;
      p.s = damp(p.s, ts, show ? 2.2 : 4, dt);
      if (p.s < 0.002 && !show) { p.mesh.visible = false; continue; }
      p.mesh.visible = true;
      if (p.target) {
        // orbita lenta intorno al nucleo e rotazione sul proprio asse
        tmpA.copy(p.base).applyAxisAngle(p.orbit, U.uTime.value * p.orbitSpeed);
        p.mesh.position.lerp(tmpA, 1 - Math.exp(-3 * dt));
      }
      tmpQ.setFromAxisAngle(p.axis, p.speed * dt);
      p.q.premultiply(tmpQ);
      p.mesh.quaternion.copy(p.q);
      p.mesh.scale.setScalar(Math.max(1e-4, p.s));
      const a = p.target ? Math.min(1, p.s / Math.max(1e-3, p.target.s)) : p.s;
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

  // ---- transizione corrente
  const tr = { t: 1, dur: 1, active: false, glitch: 0 };
  const rigTarget = { pos: new Vector3(), rot: new Vector3(), spin: 0, follow: null };
  let spinAngle = 0;
  let layout = null;
  let shapeNow = null;

  function currentState(i, out) {
    const k = i * 4;
    const d = aMeta.array[k], r = aMeta.array[k + 1];
    const p = Math.min(1, Math.max(0, (U.uProgress.value - d * (1 - U.uDur.value)) / U.uDur.value));
    const e = easeIO(p);
    const lift = Math.sin(p * Math.PI) * U.uLift.value * (0.55 + 0.45 * r);
    const L = U.uLiftDir.value;
    let tx = aTo.array[k], ty = aTo.array[k + 1], tz = aTo.array[k + 2];
    const ox = aOrbit.array[k], oy = aOrbit.array[k + 1], oz = aOrbit.array[k + 2];
    const ol = Math.hypot(ox, oy, oz);
    if (ol > 0.5) {
      // stessa rotazione dello shader (Rodrigues), per ripartire da dove il cubo si trova davvero
      const ax = ox / ol, ay = oy / ol, az = oz / ol;
      const ang = aOrbit.array[k + 3] * U.uTime.value, c = Math.cos(ang), s = Math.sin(ang);
      const dot = ax * tx + ay * ty + az * tz;
      const cx = ay * tz - az * ty, cy = az * tx - ax * tz, cz = ax * ty - ay * tx;
      [tx, ty, tz] = [tx * c + cx * s + ax * dot * (1 - c), ty * c + cy * s + ay * dot * (1 - c), tz * c + cz * s + az * dot * (1 - c)];
    }
    out[0] = aFrom.array[k] + (tx - aFrom.array[k]) * e + L.x * lift;
    out[1] = aFrom.array[k + 1] + (ty - aFrom.array[k + 1]) * e + L.y * lift;
    out[2] = aFrom.array[k + 2] + (tz - aFrom.array[k + 2]) * e + L.z * lift;
    out[3] = aFrom.array[k + 3] + (aTo.array[k + 3] - aFrom.array[k + 3]) * e;
    out[4] = aMeta.array[k + 2] + (aMeta.array[k + 3] - aMeta.array[k + 2]) * e;
  }

  /**
   * Porta i cubi su una nuova forma.
   * lay: { anchor:[x,y,z] in unità mondo, fit: fattore unità forma → mondo, follow?: () => [x,y] }
   */
  function setShape(shape, lay, { duration = 2.2, dur = 0.42, glitch = 1 } = {}) {
    layout = lay;
    shapeNow = shape;
    const f = lay.fit;
    const M = Math.min(shape.pts.length, N);
    const tmp = new Float32Array(5);
    const cur = new Float32Array(N * 5);
    for (let i = 0; i < N; i++) { currentState(i, tmp); cur.set(tmp, i * 5); }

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
    for (let j = 0; j < M; j++) {
      const i = chosen[j], { p, idx } = targets[j];
      assign[idx] = i;
      active[i] = 1;
      const k = i * 4;
      aFrom.array.set([cur[i * 5], cur[i * 5 + 1], cur[i * 5 + 2], cur[i * 5 + 3]], k);
      aTo.array.set([p.x * f, p.y * f, p.z * f, p.s * f], k);
      aMeta.array[k] = Math.min(1, p.o * 0.85 + rand[i] * 0.15);
      aMeta.array[k + 2] = cur[i * 5 + 4];
      aMeta.array[k + 3] = p.e;
      aGroup.array[i * 2] = aGroup.array[i * 2 + 1];
      aGroup.array[i * 2 + 1] = p.g ?? -1;
      if (p.orbit) aOrbit.array.set(p.orbit, k); else aOrbit.array.fill(0, k, k + 4);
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
    }
    aFrom.needsUpdate = aTo.needsUpdate = aMeta.needsUpdate = aGroup.needsUpdate = aOrbit.needsUpdate = true;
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
        lg.attributes.aFade.array[v] = 1;
        v++;
      }
      if (v % 2) v--; // mai mezze linee
    }
    lg.setDrawRange(0, v);
    for (const name of ['aFrom', 'aTo', 'aMeta', 'aOrbit', 'aFade']) lg.attributes[name].needsUpdate = true;
    const lu = linksIn.material.uniforms;
    lu.uProgress.value = 0; lu.uDur.value = dur; lu.uLift.value = shape.lift ?? 2;
    lu.uLiftDir.value.fromArray(shape.liftDir ?? [0, 1, 0]);
    lu.uLinkAlpha.value = 0;

    U.uProgress.value = 0;
    U.uDur.value = dur;
    U.uLift.value = shape.lift ?? 2;
    U.uLiftDir.value.fromArray(shape.liftDir ?? [0, 1, 0]);
    U.uBlink.value = shape.blink ? 1 : 0;
    U.uMouseAmt.value = shape.mouse ?? 0.35;
    tr.t = 0; tr.dur = duration; tr.active = true; tr.glitch = glitch;

    rigTarget.pos.fromArray(lay.anchor);
    rigTarget.rot.fromArray(shape.rot ?? [0, 0, 0]);
    rigTarget.spin = shape.spin ?? 0;
    rigTarget.follow = lay.follow ?? null;
  }

  function highlight(g) {
    U.uHover.value = g == null ? -1 : g;
  }

  // ---- mouse
  const ndc = new Vector2(0, 0);
  let pointerSeen = false;
  const mouseLocal = new Vector3(999, 999, 0);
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
  let frames = 0, slowAcc = 0, sampleStart = 0;
  function tick(now) {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(MAX_DT, (now - last) / 1000);
    last = now;
    U.uTime.value += dt;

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

    // rig: posizione, rotazione e rotazione lenta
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
    const mx = ndc.x * 0.06, my = ndc.y * 0.04;
    rig.rotation.x = damp(rig.rotation.x, rigTarget.rot.x - my, 2, dt);
    rig.rotation.y = damp(rig.rotation.y, rigTarget.rot.y + spinAngle + mx, 2, dt);
    rig.rotation.z = damp(rig.rotation.z, rigTarget.rot.z, 2, dt);
    rig.updateMatrixWorld();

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

    updatePolys(dt);
    renderer.render(scene, camera);
    onFrame({ toScreen, view, shape: shapeNow, layout });

    // controllo prestazioni: se sotto i 30 fps per 2 secondi, si passa alla versione statica
    if (watchdog) {
      frames++;
      if (frames === 40) { sampleStart = now; slowAcc = 0; }
      else if (frames > 40 && frames <= 160) {
        if (frames === 160) {
          const fps = 120 / ((now - sampleStart) / 1000);
          if (fps < 30) onSlow(fps);
        }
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
    linksIn.geometry.dispose(); linksOut.geometry.dispose();
    for (const p of polys) { p.mesh.material.dispose(); p.edges.geometry.dispose(); p.edges.material.dispose(); }
    for (const g of Object.values(polyGeo)) g.dispose();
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

  return { setShape, highlight, resize, start, stop, dispose, toScreen, view, renderer, get running() { return running; } };
}
