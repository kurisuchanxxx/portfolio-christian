// Transizioni tra le sezioni: lo schermo viene attraversato da barre chiare verticali o da blocchi di
// pixel grigi, per meno di un secondo. Stanno sotto il testo (z-index 1, come la scena) e non
// intercettano il puntatore: il contenuto resta sempre leggibile e cliccabile.
// Le usa solo il regista della scena, quindi mai senza JavaScript o con prefers-reduced-motion.

let host = null;

function ensureHost() {
  if (host?.isConnected) return host;
  host = document.createElement('div');
  host.className = 'wipe';
  host.setAttribute('aria-hidden', 'true');
  document.body.append(host);
  return host;
}

const rand = (a, b) => a + Math.random() * (b - a);

function bars(el) {
  const W = window.innerWidth;
  let x = rand(-20, 20);
  while (x < W) {
    const w = rand(10, 70);
    const b = document.createElement('i');
    const top = Math.random() < 0.5 ? 0 : rand(0, 0.5);
    b.style.cssText = `left:${x}px;width:${w}px;top:${top * 100}%;height:${rand(0.35, 1) * (1 - top) * 100}%;`;
    el.append(b);
    const d = rand(0, 260);
    b.animate(
      [{ transform: 'scaleY(0)', opacity: 0.95 }, { transform: 'scaleY(1)', opacity: 0.95, offset: 0.45 }, { transform: 'scaleY(1)', opacity: 0 }],
      { duration: rand(420, 700), delay: d, easing: 'cubic-bezier(0.2,0.7,0.1,1)', fill: 'both' },
    );
    x += w + rand(4, 60);
  }
}

function pixels(el) {
  const size = Math.max(36, Math.round(window.innerWidth / 24));
  const cols = Math.ceil(window.innerWidth / size), rows = Math.ceil(window.innerHeight / size);
  const n = Math.round(cols * rows * 0.16);
  const greys = ['#7d838c', '#9aa1aa', '#b9bec5', '#d5d9de', '#eef0f3'];
  for (let k = 0; k < n; k++) {
    const b = document.createElement('i');
    const w = size * (Math.random() < 0.25 ? 2 : 1);
    b.style.cssText = `left:${Math.floor(Math.random() * cols) * size}px;top:${Math.floor(Math.random() * rows) * size}px;width:${w}px;height:${size}px;background:${greys[(Math.random() * greys.length) | 0]};`;
    el.append(b);
    b.animate(
      [{ opacity: 0 }, { opacity: 0.85 }, { opacity: 0.85 }, { opacity: 0 }],
      { duration: rand(260, 520), delay: rand(0, 320), easing: 'steps(3, end)', fill: 'both' },
    );
  }
}

let timer = 0;
/** kind: 'bars' o 'pixels'. */
export function wipe(kind = 'bars') {
  const el = ensureHost();
  el.replaceChildren();
  (kind === 'pixels' ? pixels : bars)(el);
  clearTimeout(timer);
  timer = setTimeout(() => el.replaceChildren(), 1200);
}
