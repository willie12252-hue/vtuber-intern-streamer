import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';
import { copyFileSync, rmSync, writeFileSync } from 'node:fs';

const OUT = resolve(__dirname, '../dist-stream');

/** The stream build reuses the studio's public/ folder; drop what the installation never loads. */
function streamOnly(): Plugin {
  return {
    name: 'stream-only',
    apply: 'build',
    closeBundle() {
      for (const p of ['model', 'sar-card', 'bgm', 'og-cover.jpg', 'sitemap.xml', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png']) {
        rmSync(resolve(OUT, p), { recursive: true, force: true });
      }
      copyFileSync(resolve(OUT, 'stream.html'), resolve(OUT, 'index.html'));
      // Link-preview crawlers (LINE and Facebook use facebookexternalhit) may read the game page for the share card; search engines stay out.
      writeFileSync(resolve(OUT, 'robots.txt'), 'User-agent: facebookexternalhit\nAllow: /\nDisallow: /get.html\n\nUser-agent: *\nDisallow: /\n');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), streamOnly()],
  build: {
    outDir: 'dist-stream',
    emptyOutDir: true,
    rollupOptions: { input: { stream: resolve(__dirname, '../stream.html'), get: resolve(__dirname, '../get.html') } },
  },
  server: { port: 5174, host: true },
});
