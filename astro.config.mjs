// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  // Dominio da impostare prima del deploy (serve per canonical e hreflang assoluti).
  // site: 'https://www.example.com',
  i18n: {
    locales: ['en', 'it'],
    defaultLocale: 'en',
    routing: { prefixDefaultLocale: false },
  },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'auto' },
  // three.js è un unico modulo grande, caricato dopo il contenuto: alziamo la soglia dell'avviso.
  vite: { build: { chunkSizeWarningLimit: 700 } },
});
