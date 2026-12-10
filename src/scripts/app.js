// Interfaccia di sistema: log, riga viva (ora e meteo), ruoli dell'hero, menu comandi, cursore,
// azioni (copia, stampa). Carica lo scroll morbido e la scena solo quando il movimento è attivo.
import { navigate } from 'astro:transitions/client';
import { initReveal, magnet, releaseMagnet } from './reveal.js';

const html = document.documentElement;
const state = { motion: null, scene: null, booting: false, sceneFailed: false, cursor: false };
const hasMotion = () => html.classList.contains('motion');
const logLine = (key, fallback) => document.querySelector('.sys-log')?.dataset[key] || fallback;
const idle = (cb) => ('requestIdleCallback' in window ? requestIdleCallback(cb, { timeout: 1800 }) : setTimeout(cb, 300));

/* ---------------- Log di build ---------------- */
let logTimer = 0;
function writeLog(text) {
  const el = document.querySelector('[data-log-out]');
  if (!el || !text) return;
  clearInterval(logTimer);
  if (!hasMotion()) { el.textContent = text; return; }
  let i = 0;
  el.textContent = '';
  logTimer = setInterval(() => {
    i += 2;
    el.textContent = text.slice(0, i);
    if (i >= text.length) clearInterval(logTimer);
  }, 20);
}

/* ---------------- Riga viva: ora locale e meteo (Open-Meteo) ---------------- */
const WMO = (c) =>
  c === 0 ? 'clear' : c <= 2 ? 'partly' : c === 3 ? 'cloudy' : c <= 48 ? 'fog' : c <= 57 ? 'drizzle' : c <= 67 ? 'rain' : c <= 77 ? 'snow' : c <= 82 ? 'showers' : c <= 86 ? 'snow' : 'storm';
let weather = null;
let weatherPending = false;
let weatherFailedAt = 0;

async function loadWeather(lat, lon, tz) {
  if (weather || weatherPending) return;
  if (weatherFailedAt && Date.now() - weatherFailedAt < 10 * 60 * 1000) return; // niente tentativi a raffica
  try {
    const cached = JSON.parse(sessionStorage.getItem('crl-weather') || 'null');
    if (cached && Date.now() - cached.at < 15 * 60 * 1000) { weather = cached; return; }
  } catch {}
  weatherPending = true;
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code&timezone=${encodeURIComponent(tz)}`;
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json();
    weather = { t: d.current.temperature_2m, code: d.current.weather_code, at: Date.now() };
    try { sessionStorage.setItem('crl-weather', JSON.stringify(weather)); } catch {}
  } catch {
    weather = null;
    weatherFailedAt = Date.now();
  } finally {
    weatherPending = false;
    if (weather) updateLive();
  }
}

function updateLive() {
  const el = document.querySelector('[data-live]');
  if (!el) return;
  const { tz, lang, lat, lon } = el.dataset;
  const time = el.querySelector('[data-live-time]');
  const w = el.querySelector('[data-live-weather]');
  try {
    time.textContent = new Intl.DateTimeFormat(lang === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: tz, timeZoneName: 'short' }).format(new Date());
    time.hidden = false;
  } catch {}
  if (weather) {
    const labels = JSON.parse(el.dataset.weatherLabels || '{}');
    w.textContent = `${Math.round(weather.t)}°C · ${labels[WMO(weather.code)] ?? ''}`;
    w.hidden = false;
    el.classList.add('is-live');
  } else {
    loadWeather(lat, lon, tz);
  }
}
setInterval(updateLive, 15000);

/* ---------------- Hero: la riga dei ruoli ---------------- */
let rotTimer = 0;
function initRotator() {
  clearTimeout(rotTimer);
  const el = document.querySelector('[data-roles]');
  if (!el || !hasMotion()) return;
  const roles = JSON.parse(el.dataset.roles);
  const out = el.querySelector('[data-role-text]');
  if (roles.length < 2 || !out) return;
  if (new URLSearchParams(location.search).has('hold')) return; // per gli screenshot di controllo
  let i = 0;
  const wait = (ms, fn) => { rotTimer = setTimeout(fn, ms); };
  const erase = () => {
    if (document.hidden) return wait(1000, erase);
    if (out.textContent.length) { out.textContent = out.textContent.slice(0, -1); wait(28, erase); }
    else { i = (i + 1) % roles.length; wait(260, type); }
  };
  const type = () => {
    const target = roles[i];
    if (out.textContent.length < target.length) { out.textContent = target.slice(0, out.textContent.length + 1); wait(48 + Math.random() * 40, type); }
    else wait(i === 0 ? 3600 : 2400, erase);
  };
  out.textContent = roles[0];
  wait(3600, erase);
}

/* ---------------- Copia e stampa ---------------- */
async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  try {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

function initActions() {
  document.querySelectorAll('[data-copy]').forEach((b) => {
    b.addEventListener('click', async () => {
      if (!(await copyText(b.dataset.copy))) return;
      const status = document.querySelector('[data-copy-status]');
      if (status) status.textContent = b.dataset.copied;
      writeLog(`> copied ${b.dataset.copy}`);
    });
  });
  document.querySelectorAll('[data-print]').forEach((b) => b.addEventListener('click', () => window.print()));
}

/* ---------------- Menu comandi (Ctrl/Cmd + K) ---------------- */
const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
function dialog() { return document.querySelector('[data-cmd]'); }

function openMenu() {
  const d = dialog();
  if (!d || d.open) return;
  d.showModal();
  state.motion?.lenis.stop();
  const input = d.querySelector('[data-cmd-input]');
  input.value = '';
  filterMenu(d, '');
  input.focus();
}
function closeMenu() {
  const d = dialog();
  if (d?.open) d.close();
  state.motion?.lenis.start(); // subito, non all'evento close: lo scroll che segue deve partire
}

function filterMenu(d, q) {
  const words = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  let first = null;
  const items = [...d.querySelectorAll('[data-cmd-item]')];
  items.forEach((it) => {
    const ok = words.every((w) => it.dataset.keywords.includes(w));
    it.hidden = !ok;
    if (ok && !first) first = it;
  });
  d.querySelectorAll('[data-cmd-group]').forEach((g) => {
    let n = g.nextElementSibling, any = false;
    while (n && !n.hasAttribute('data-cmd-group')) { if (!n.hidden) any = true; n = n.nextElementSibling; }
    g.hidden = !any;
  });
  d.querySelector('[data-cmd-empty]').hidden = !!first;
  select(d, first);
}

function select(d, item) {
  d.querySelectorAll('[data-cmd-item]').forEach((it) => it.setAttribute('aria-selected', String(it === item)));
  const input = d.querySelector('[data-cmd-input]');
  if (item) { input.setAttribute('aria-activedescendant', item.id); item.scrollIntoView({ block: 'nearest' }); }
  else input.removeAttribute('aria-activedescendant');
}

function move(d, dir) {
  const items = [...d.querySelectorAll('[data-cmd-item]:not([hidden])')];
  if (!items.length) return;
  const cur = items.findIndex((it) => it.getAttribute('aria-selected') === 'true');
  select(d, items[(cur + dir + items.length) % items.length]);
}

async function run(d, item) {
  if (!item) return;
  const { action, value } = item.dataset;
  if (action === 'copy') {
    const ok = await copyText(value);
    d.querySelector('[data-cmd-status]').textContent = ok ? d.dataset.labelCopied : '';
    item.querySelector('[data-cmd-label]').textContent = d.dataset.labelCopied;
    writeLog(`> copied ${value}`);
    setTimeout(closeMenu, 650);
    return;
  }
  if (action === 'motion') {
    try { localStorage.setItem('crl-motion', hasMotion() ? 'reduced' : 'full'); } catch {}
    location.reload();
    return;
  }
  closeMenu();
  if (action === 'external') { window.open(value, '_blank', 'noopener'); return; }
  goTo(value);
}

function goTo(href) {
  const url = new URL(href, location.href);
  if (url.pathname === location.pathname && url.hash) {
    const el = document.querySelector(decodeURIComponent(url.hash));
    if (el) {
      if (state.motion) state.motion.scrollTo(el);
      else el.scrollIntoView({ behavior: 'auto' });
      history.replaceState(history.state, '', url.hash);
      el.setAttribute('tabindex', '-1');
      el.focus({ preventScroll: true });
      return;
    }
  }
  navigate(url.pathname + url.hash);
}

function initMenu() {
  const d = dialog();
  if (!d) return;
  d.querySelector('[data-cmd-key]') && (document.querySelectorAll('[data-cmd-key]').forEach((k) => (k.textContent = isMac ? '⌘K' : 'Ctrl K')));
  const reduce = d.querySelector('[data-action="motion"] [data-cmd-label]');
  if (reduce && !hasMotion()) reduce.textContent = d.dataset.labelRestore;
  const input = d.querySelector('[data-cmd-input]');
  input.addEventListener('input', () => filterMenu(d, input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); move(d, 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(d, -1); }
    else if (e.key === 'Enter') { e.preventDefault(); run(d, d.querySelector('[data-cmd-item][aria-selected="true"]')); }
  });
  d.querySelectorAll('[data-cmd-item]').forEach((it) => {
    it.addEventListener('click', () => run(d, it));
    it.addEventListener('pointermove', () => it.getAttribute('aria-selected') !== 'true' && select(d, it));
  });
  d.addEventListener('click', (e) => { if (e.target === d) closeMenu(); });
  d.addEventListener('close', () => state.motion?.lenis.start());
  document.querySelectorAll('[data-cmd-open]').forEach((b) => b.addEventListener('click', openMenu));
}

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    dialog()?.open ? closeMenu() : openMenu();
  }
});

// Link interni con ancora nella stessa pagina: scroll morbido invece del salto.
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href*="#"]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || a.target === '_blank') return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
  const el = document.querySelector(decodeURIComponent(url.hash));
  if (!el) return;
  e.preventDefault();
  goTo(url.href);
}, true);

/* ---------------- Cursore ---------------- */
function initCursor() {
  if (state.cursor || !hasMotion() || !window.matchMedia('(pointer: fine)').matches) return;
  const c = document.querySelector('.cursor');
  if (!c) return;
  state.cursor = true;
  html.classList.add('has-cursor');
  let x = -100, y = -100, tx = -100, ty = -100;
  window.addEventListener('pointermove', (e) => { tx = e.clientX; ty = e.clientY; }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest?.('a, button, [data-cmd-item], [data-node], [data-tool], summary');
    document.querySelector('.cursor')?.classList.toggle('is-link', !!t);
  });
  document.addEventListener('pointerleave', releaseMagnet);
  const loop = () => {
    // vicino a un link o a un pulsante il mirino si aggancia e l'elemento si sposta verso il puntatore
    const m = tx > 0 ? magnet(tx, ty) : null;
    const gx = m ? m.x : tx, gy = m ? m.y : ty;
    x += (gx - x) * (m ? 0.22 : 0.32); y += (gy - y) * (m ? 0.22 : 0.32);
    const el = document.querySelector('.cursor');
    if (el) { el.style.setProperty('--cx', `${x.toFixed(1)}px`); el.style.setProperty('--cy', `${y.toFixed(1)}px`); }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

/* ---------------- Movimento e scena ---------------- */
async function ensureMotion() {
  if (!hasMotion()) return null;
  if (!state.motion) state.motion = (await import('./motion.js')).createMotion();
  return state.motion;
}

function fallback(reason) {
  state.sceneFailed = true;
  state.booting = false;
  try { state.scene?.dispose(); } catch {}
  state.scene = null;
  html.classList.remove('scene-on');
  html.classList.add('scene-fallback');
  writeLog(`${logLine('logStatic', '> static mode')} · ${reason}`);
  state.motion?.refresh();
}

function scheduleScene() {
  if (state.scene || state.booting || state.sceneFailed || !hasMotion() || !state.motion) return;
  if (!document.querySelector('[data-scene]')) return;
  state.booting = true;
  const go = async () => {
    try {
      writeLog(`${logLine('logScene', '> loading scene')} · 1/2`);
      const mod = await import('../scene/index.js');
      const sup = mod.sceneSupport();
      if (!sup.ok) return fallback(sup.reason);
      writeLog(`${logLine('logScene', '> loading scene')} · 2/2`);
      state.scene = mod.bootScene({
        canvas: document.querySelector('[data-scene-canvas]'),
        ScrollTrigger: state.motion.ScrollTrigger,
        log: writeLog,
        onFallback: fallback,
        force: sup.force,
      });
      state.booting = false;
      state.scene.setPage();
    } catch (err) {
      console.warn('[scene]', err);
      fallback('error');
    }
  };
  // La scena si carica dopo il contenuto, quando il browser è libero.
  if (document.readyState === 'complete') idle(go);
  else window.addEventListener('load', () => idle(go), { once: true });
}

/* ---------------- Ciclo di vita delle pagine (ClientRouter) ---------------- */
function applyState() {
  html.classList.toggle('scene-on', !!state.scene && !!document.querySelector('[data-scene]'));
  html.classList.toggle('scene-fallback', state.sceneFailed);
  html.classList.toggle('has-cursor', state.cursor);
}

document.addEventListener('astro:after-swap', applyState);

document.addEventListener('astro:before-swap', () => {
  clearTimeout(rotTimer);
  state.scene?.beforeSwap();
  state.motion?.beforeSwap();
});

document.addEventListener('astro:page-load', async () => {
  applyState();
  initMenu();
  initRotator();
  initActions();
  initCursor();
  initReveal();
  updateLive();
  const pageLog = document.querySelector('main [data-log]')?.dataset.log;
  if (!document.querySelector('[data-scene]') && pageLog) writeLog(pageLog);
  else if (!hasMotion()) writeLog(`${logLine('logStatic', '> static mode')} · reduced motion`);
  const m = await ensureMotion();
  m?.onPage();
  if (state.scene) state.scene.setPage();
  else scheduleScene();
});
