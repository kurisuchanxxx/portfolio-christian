// Scroll morbido (Lenis) e ScrollTrigger (GSAP). Si carica solo quando il movimento è attivo.
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/**
 * Sezioni fissate (.pinned): mentre la sezione resta ferma, lo scroll avanza i suoi passi ([data-step]).
 * Il passo corrente riceve .is-current, quelli già letti .is-on. Funziona anche senza scena.
 */
function setupSteps() {
  for (const el of document.querySelectorAll('.pinned')) {
    const steps = [...el.querySelectorAll('[data-step]')];
    if (!steps.length) continue;
    const apply = (i) => steps.forEach((s, k) => { s.classList.toggle('is-on', k <= i); s.classList.toggle('is-current', k === i); });
    const stepOf = (self) => Math.min(steps.length - 1, Math.floor(self.progress * steps.length * 0.999));
    apply(0);
    ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      onUpdate: (self) => apply(stepOf(self)),
      onRefresh: (self) => apply(stepOf(self)),
    });
  }
}

export function createMotion() {
  const lenis = new Lenis({ autoRaf: false, lerp: 0.085, wheelMultiplier: 0.9, touchMultiplier: 1.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  return {
    lenis,
    gsap,
    ScrollTrigger,
    onPage() {
      lenis.resize();
      if (location.hash) {
        const el = document.querySelector(decodeURIComponent(location.hash));
        if (el) lenis.scrollTo(el, { immediate: true });
      } else {
        lenis.scrollTo(0, { immediate: true });
      }
      setupSteps();
      ScrollTrigger.refresh();
    },
    beforeSwap() {
      ScrollTrigger.getAll().forEach((t) => t.kill());
    },
    refresh() {
      lenis.resize();
      ScrollTrigger.refresh();
    },
    scrollTo(target) {
      lenis.scrollTo(target, { duration: 1.6, easing: (t) => 1 - Math.pow(1 - t, 4) });
    },
  };
}
