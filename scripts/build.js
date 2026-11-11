import { build } from 'esbuild';
import { mkdir, rm, stat, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ComponentStyles } from '../src/components/shared/styles.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const out = root + 'build';
const entry = root + 'src/affinity.js';
const banner = '/*! AffinityJS v' + process.env.npm_package_version + ' | MIT */';

await rm(out, { recursive: true, force: true });

const common = { entryPoints: [entry], bundle: true, minify: true, sourcemap: true, target: 'es2020', legalComments: 'none', banner: { js: banner }, logLevel: 'warning' };

// Both builds contain the runtime and the built-in components.
// ES module build (import { App } from 'affinity.min.js')
await build({ ...common, format: 'esm', outfile: out + '/affinity.min.js' });
// Classic script build exposing window.Affinity
await build({ ...common, format: 'iife', globalName: 'Affinity', outfile: out + '/affinity.iife.min.js' });

// The component stylesheet, for pages that link it instead of letting the
// components inject it: <link rel="stylesheet" href="affinity.css" data-affinity-styles>
await mkdir(out, { recursive: true });
await writeFile(out + '/affinity.css', banner + ComponentStyles);

for (const file of ['affinity.min.js', 'affinity.iife.min.js', 'affinity.css']) {
    console.log(file.padEnd(22), ((await stat(`${out}/${file}`)).size / 1024).toFixed(1) + ' KB');
}
