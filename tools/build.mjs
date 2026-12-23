// Bundles everything into one HTML file that opens with a double click.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const r = await build({
  entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false,
  target: 'es2022', loader: { '.webp': 'dataurl' },
});
const js = r.outputFiles[0].text.replaceAll('</script', '<\\/script');
mkdirSync('dist', { recursive: true });
const html = readFileSync('src/index.html', 'utf8').replace('<!--APP-->', () => `<script>${js}</script>`);
writeFileSync('dist/castillo-montjuic.html', html);
console.log('dist/castillo-montjuic.html', (html.length / 1e6).toFixed(1), 'MB');
