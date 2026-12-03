import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { Plugin } from 'vite';

/** Inject the exact built shell into the existing native worker. */
export function pwaBuild(): Plugin {
  let out = 'dist';
  return {
    name: 'gks-versioned-pwa', apply: 'build',
    configResolved(config) { out = config.build.outDir; },
    closeBundle() {
      const assets = readdirSync(`${out}/assets`).filter(f => /\.(js|css|woff2?)$/.test(f)).map(f => `/assets/${f}`);
      const shell = ['/', '/manifest.webmanifest', '/brand/logo.png', '/fonts/inter-v20-latin.woff2', '/fonts/inter-v20-latin-ext.woff2', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png', '/icons/apple-touch-icon.png', '/products/placeholder.svg', ...assets];
      const revision = createHash('sha256');
      for (const url of shell) revision.update(readFileSync(`${out}/${url === '/' ? 'index.html' : url.slice(1)}`));
      writeFileSync(`${out}/sw.js`, readFileSync('public/sw.js', 'utf8').replace('__GKS_VERSION__', revision.digest('hex').slice(0, 16)).replace('/* __GKS_PRECACHE__ */ []', JSON.stringify(shell)));
    },
  };
}
