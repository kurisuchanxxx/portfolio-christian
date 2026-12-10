// Avvio della scena: sceglie il livello (numero di cubi, densità dei pixel) e, se il dispositivo
// non regge, chiede di spegnerla: il sito resta completo senza scena.
import { createEngine } from './engine.js';
import { createDirector } from './director.js';

export function sceneSupport() {
  const params = new URLSearchParams(location.search);
  if (params.get('scene') === 'off') return { ok: false, reason: 'off' };
  const force = params.get('scene') === 'force';
  const nav = force ? {} : navigator;
  if (nav.connection?.saveData) return { ok: false, reason: 'save-data' };
  if (nav.deviceMemory && nav.deviceMemory < 2) return { ok: false, reason: 'memory' };
  if (nav.hardwareConcurrency && nav.hardwareConcurrency < 3) return { ok: false, reason: 'cpu' };
  try {
    const c = document.createElement('canvas');
    if (!c.getContext('webgl2')) return { ok: false, reason: 'webgl2' };
  } catch {
    return { ok: false, reason: 'webgl2' };
  }
  return { ok: true, force };
}

export function bootScene({ canvas, ScrollTrigger, log, onFallback, force = false }) {
  const mobile = window.matchMedia('(max-width: 860px)').matches || window.matchMedia('(pointer: coarse)').matches;
  const tier = mobile ? { count: 1100, dpr: 1.5, antialias: false, ghosts: 2 } : { count: 4000, dpr: 1.75, antialias: true, ghosts: 3 };

  let director = null;
  const engine = createEngine(canvas, {
    ...tier,
    watchdog: !force,
    onFrame: (s) => director?.onFrame(s),
    onSlow: () => onFallback?.('slow'),
  });
  director = createDirector({ engine, ScrollTrigger, log });

  let resizeTimer = 0;
  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      engine.resize();
      director.relayout();
    }, 180);
  };
  window.addEventListener('resize', onResize);

  const onVisibility = () => (document.hidden ? engine.stop() : hasScene && engine.start());
  document.addEventListener('visibilitychange', onVisibility);

  let hasScene = false;
  function setPage() {
    hasScene = director.setPage();
    if (hasScene) {
      engine.start();
      document.documentElement.classList.add('scene-on');
    } else {
      engine.stop();
      document.documentElement.classList.remove('scene-on');
    }
  }

  function dispose() {
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibility);
    director.beforeSwap();
    engine.dispose();
    document.documentElement.classList.remove('scene-on');
  }

  return { setPage, beforeSwap: () => director.beforeSwap(), dispose };
}
