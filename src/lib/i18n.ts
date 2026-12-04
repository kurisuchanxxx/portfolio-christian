export type Lang = 'en' | 'it';
export type L10n = { en: string; it: string };

export const LANGS: Lang[] = ['en', 'it'];
const LOCALE: Record<Lang, string> = { en: 'en-GB', it: 'it-IT' };

/** Testo nella lingua giusta. Accetta anche stringhe semplici (uguali per le due lingue). */
export function t(value: L10n | string | undefined | null, lang: Lang): string {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return value[lang] ?? value.en ?? '';
}

/** Percorso nella lingua indicata: l'inglese non ha prefisso, l'italiano sta in /it/. */
export function localePath(lang: Lang, path = '/'): string {
  const clean = path.startsWith('/') ? path : `/${path}`;
  if (lang === 'en') return clean;
  return clean === '/' ? '/it/' : `/it${clean}`;
}

/** Toglie il prefisso di lingua da un percorso: /it/cv -> /cv. */
export function stripLang(pathname: string): string {
  const p = pathname.replace(/^\/it(?=\/|$)/, '');
  return p === '' ? '/' : p;
}

export function langFromPath(pathname: string): Lang {
  return /^\/it(\/|$)/.test(pathname) ? 'it' : 'en';
}

export function formatNumber(n: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALE[lang], { useGrouping: 'always' } as Intl.NumberFormatOptions).format(n);
}

/** "2026-03" -> "Mar 2026" / "mar 2026"; "2019" -> "2019". */
export function formatMonth(ym: string, lang: Lang): string {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  if (!m) return String(y);
  const d = new Date(Date.UTC(y, m - 1, 1));
  return new Intl.DateTimeFormat(LOCALE[lang], { month: 'short', year: 'numeric', timeZone: 'UTC' })
    .format(d)
    .replace('.', '');
}

export function formatRange(start: string, end: string, lang: Lang, presentLabel: string): string {
  const a = formatMonth(start, lang);
  const b = end ? formatMonth(end, lang) : presentLabel;
  return a === b ? a : `${a} – ${b}`;
}

export function joinList(items: string[], lang: Lang): string {
  return new Intl.ListFormat(LOCALE[lang], { style: 'long', type: 'conjunction' }).format(items);
}

/** Valore di un numero chiave, già formattato: "~2,000 → 60+". */
export function formatStat(
  s: { prefix?: string; value: number; suffix?: string; to?: number; toSuffix?: string },
  lang: Lang,
): string {
  const head = `${s.prefix ?? ''}${formatNumber(s.value, lang)}${s.suffix ?? ''}`;
  if (s.to == null) return head;
  return `${head} → ${formatNumber(s.to, lang)}${s.toSuffix ?? ''}`;
}
