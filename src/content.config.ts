import { defineCollection } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Un testo in due lingue: en è la principale, it la secondaria.
const l10n = z.object({ en: z.string(), it: z.string() });

const settings = defineCollection({
  loader: glob({ pattern: 'settings.yaml', base: './src/content' }),
  schema: z.object({
    version: z.string(),
    status: z.object({ open: z.boolean(), label: l10n }),
    email: z.email(),
    links: z.array(z.object({ id: z.string(), label: z.string(), url: z.url() })),
    location: z.object({
      city: z.string(),
      country: z.string(),
      latitude: z.number(),
      longitude: z.number(),
      timezone: z.string(),
    }),
  }),
});

const profile = defineCollection({
  loader: glob({ pattern: 'profile.yaml', base: './src/content' }),
  schema: z.object({
    name: z.string(),
    firstName: z.string(),
    greeting: l10n,
    roles: z.array(l10n).min(1),
    intro: l10n,
    about: z.object({ title: l10n, paragraphs: z.array(l10n) }),
    cv: z.object({ headline: l10n, summary: l10n }),
    skills: z.array(l10n),
    languages: z.array(z.object({ name: l10n, level: l10n })),
    interests: l10n,
  }),
});

const ui = defineCollection({
  loader: glob({ pattern: 'ui.yaml', base: './src/content' }),
  // Le etichette sono molte e cambiano spesso: si controlla solo la forma generale.
  schema: z.record(z.string(), z.any()),
});

const stats = defineCollection({
  loader: file('src/content/stats.yaml'),
  schema: z.object({
    visible: z.boolean().default(true),
    prefix: z.string().optional(),
    value: z.number(),
    suffix: z.string().optional(),
    to: z.number().optional(),
    toSuffix: z.string().optional(),
    unit: z.number().default(1),
    label: l10n,
    source: l10n,
  }),
});

const experience = defineCollection({
  loader: file('src/content/experience.yaml'),
  schema: z.object({
    type: z.enum(['work', 'education']),
    visible: z.boolean().default(true),
    start: z.string().regex(/^\d{4}(-\d{2})?$/),
    end: z.string().regex(/^(\d{4}(-\d{2})?)?$/).default(''),
    city: z.string(),
    place: l10n,
    org: z.string(),
    url: z.url().optional(),
    title: l10n,
    summary: l10n.optional(),
    points: z.array(l10n).default([]),
  }),
});

const services = defineCollection({
  loader: file('src/content/services.yaml'),
  schema: z.object({ title: l10n, text: l10n }),
});

const stack = defineCollection({
  loader: file('src/content/stack.yaml'),
  schema: z.object({ title: l10n, tools: z.array(z.string()).min(1) }),
});

const image = z.object({ src: z.string(), alt: l10n, width: z.number(), height: z.number() });

const projects = defineCollection({
  loader: glob({ pattern: '*.yaml', base: './src/content/projects' }),
  schema: z.object({
    slug: z.string().regex(/^[a-z0-9-]+$/),
    order: z.number().default(99),
    featured: z.boolean().default(true),
    showInCv: z.boolean().default(false),
    title: l10n,
    type: l10n,
    summary: l10n,
    year: z.string(),
    role: l10n,
    services: z.array(l10n).default([]),
    stack: z.array(z.string()).default([]),
    url: z.string().default(''),
    cover: image,
    gallery: z.array(image).default([]),
    results: z.array(z.object({ value: z.string(), label: l10n })).default([]),
  }),
});

const caseStudies = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/case-studies' }),
  schema: z.object({ project: z.string() }),
});

export const collections = { settings, profile, ui, stats, experience, services, stack, projects, caseStudies };
