// Collects every t('â€¦') key in src/, writes src/i18n/en.json (identity map) and lists keys missing from ne.json.
// Usage: npm run i18n:extract  (add --check to fail when Nepali strings are missing, e.g. in CI)
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name) && !name.endsWith('.d.ts')) files.push(p);
  }
};
walk(root);

const keys = new Set();
// t('text'), t("text"), i18n.t('text'), and t(LABELS[x] ?? x) style lookups declared as label: 'text'.
const call = /\bt\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;
const label = /\blabel:\s*(['"])((?:\\.|(?!\1).)*)\1/g;
const unescape = (s, q) => s.replace(new RegExp(`\\\\${q}`, 'g'), q).replace(/\\\\/g, '\\');
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  for (const m of src.matchAll(call)) keys.add(unescape(m[2], m[1]));
  for (const m of src.matchAll(label)) keys.add(unescape(m[2], m[1]));
  // Validation messages in zod schemas are shown through t(error.message).
  if (/(schemas|validation)\.ts$/.test(f)) for (const m of src.matchAll(/(['"])([A-Z][^'"]*\s[^'"]*)\1/g)) keys.add(m[2]);
}
// Enum names shown through t(value): statuses, payment methods, order and stock types, roles, BS months.
const extra = JSON.parse(readFileSync(new URL('./i18n-enums.json', import.meta.url), 'utf8'));
for (const k of extra) keys.add(k);

const sorted = [...keys].filter(Boolean).sort((a, b) => a.localeCompare(b));
writeFileSync(join(root, 'i18n/en.json'), JSON.stringify(Object.fromEntries(sorted.map((k) => [k, k])), null, 2) + '\n');
const ne = JSON.parse(readFileSync(join(root, 'i18n/ne.json'), 'utf8'));
const missing = sorted.filter((k) => !(k in ne));
const unused = Object.keys(ne).filter((k) => !keys.has(k));
console.log(`${sorted.length} keys; ${missing.length} missing in ne.json; ${unused.length} unused in ne.json`);
if (missing.length) console.log('Missing:\n' + missing.map((k) => `  ${JSON.stringify(k)}`).join('\n'));
if (unused.length) console.log('Unused:\n' + unused.map((k) => `  ${JSON.stringify(k)}`).join('\n'));
if (process.argv.includes('--check') && missing.length) process.exit(1);
