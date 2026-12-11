// @ts-check
import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { SITE_URL, LAST_UPDATED } from './src/data/site-config.js';
import { ROUTES, NOINDEX_PATHS, LOCALES, DEFAULT_LOCALE } from './src/i18n/routes.js';
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

/* lastmod par page (MASTERFACTORY IV.8.2) : date du dernier commit de SES fichiers de contenu, jamais celle du
   relevé de cours (spot-snapshot.json change plusieurs fois par jour sans changement de fond). */
const gitDate = (files) => { try { return execSync(`TZ=UTC git log -1 --date=format-local:%Y-%m-%d --format=%cd -- ${files.join(' ')}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return ''; } };
const PAGE_FILES = { '/en/': ['src/content/home.ts'] };
for (const f of readdirSync('src/content/pages')) {
  const slug = readFileSync(`src/content/pages/${f}`, 'utf8').match(/slug:\s*"([^"]+)"/)?.[1];
  if (slug) PAGE_FILES[`/en/${slug}/`] = [`src/content/pages/${f}`, ...(f.startsWith('st-') ? ['src/data/states-sales-tax.json'] : [])];
}
const lastmodOf = (p) => {
  const files = PAGE_FILES[p] ?? [`src/pages${p.replace(/\/$/, '')}.astro`].filter(existsSync);
  return (files.length && gitDate(files)) || LAST_UPDATED;
};
export default defineConfig({
  site: SITE_URL, trailingSlash: 'always',
  integrations: [react(), sitemap({
    filter(page) { const p = new URL(page).pathname;
      /* '/' est la page de redirection vers la langue par defaut : elle porte
         un noindex, elle n'a donc rien a faire dans le sitemap. '/embed/' :
         pages d'iframe, hors sitemap pour la meme raison. */
      return p !== '/' && !NOINDEX_PATHS.includes(p) && !p.startsWith('/embed/'); },
    serialize(item) {
      const p = new URL(item.url).pathname;
      item.lastmod = new Date(lastmodOf(p));
      const pair = ROUTES.find((r) => LOCALES.some((l) => r.paths[l] === p));
      if (pair && LOCALES.length > 1) item.links = [...LOCALES.map((l) => ({ lang: l, url: `${SITE_URL}${pair.paths[l]}` })), { lang: 'x-default', url: `${SITE_URL}${pair.paths[DEFAULT_LOCALE]}` }];
      return item;
    },
  })],
  i18n: { defaultLocale: DEFAULT_LOCALE, locales: [...LOCALES], routing: { prefixDefaultLocale: true, redirectToDefaultLocale: false } },
  // __BUILD_DAY__ : jour du build, identique serveur/navigateur — valeur par défaut des champs date au premier rendu.
  vite: { plugins: [tailwindcss()], define: { __BUILD_DAY__: JSON.stringify(new Date().toISOString().slice(0, 10)) } },
});
