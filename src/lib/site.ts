import { getCollection, getEntry } from 'astro:content';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

/** L'ordine delle voci com'è scritto nel file YAML (le collezioni lo restituiscono per id). */
function fileOrder(file: string) {
  const list = parse(readFileSync(join(process.cwd(), 'src/content', file), 'utf8')) as { id: string }[];
  const order = new Map(list.map((x, i) => [String(x.id), i]));
  return <T extends { id: string }>(a: T, b: T) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0);
}

/** Tutti i contenuti del sito, letti una volta per pagina. */
export async function loadSite() {
  const [settings, profile, ui] = await Promise.all([
    getEntry('settings', 'settings'),
    getEntry('profile', 'profile'),
    getEntry('ui', 'ui'),
  ]);
  if (!settings || !profile || !ui) throw new Error('Mancano settings.yaml, profile.yaml o ui.yaml in src/content');

  const stats = (await getCollection('stats')).filter((s) => s.data.visible).sort(fileOrder('stats.yaml'));
  const experience = (await getCollection('experience'))
    .filter((e) => e.data.visible)
    .sort((a, b) => a.data.start.localeCompare(b.data.start) || fileOrder('experience.yaml')(a, b));
  const services = (await getCollection('services')).sort(fileOrder('services.yaml'));
  const stack = (await getCollection('stack')).sort(fileOrder('stack.yaml'));
  const projects = (await getCollection('projects')).sort((a, b) => a.data.order - b.data.order);
  const caseStudies = await getCollection('caseStudies');

  return {
    settings: settings.data,
    profile: profile.data,
    ui: ui.data as Record<string, any>,
    stats,
    experience,
    services,
    stack,
    projects,
    caseStudies,
  };
}

export type Site = Awaited<ReturnType<typeof loadSite>>;
