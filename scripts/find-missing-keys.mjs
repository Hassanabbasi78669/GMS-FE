// Scans page/portal components for referenced i18n keys and reports which are
// NOT defined in en.json. Run: node scripts/find-missing-keys.mjs
import { readFileSync, readdirSync, statSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const en = JSON.parse(readFileSync(join(root, 'public/i18n/en.json'), 'utf8'));

const has = (obj, path) => path.split('.').reduce((o, k) => (o && typeof o === 'object' ? o[k] : undefined), obj) !== undefined;

function walk(dir, acc = []) {
    for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        const st = statSync(p);
        if (st.isDirectory()) walk(p, acc);
        else if (name.endsWith('.ts') || name.endsWith('.html')) acc.push(p);
    }
    return acc;
}

// Match 'ns.key.sub' style string literals (translation keys). Keep to keys with a dot and known-ish shape.
const KEY_RE = /'([a-zA-Z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9_]+)+)'/g;
const files = [...walk(join(root, 'src/app/pages')), ...walk(join(root, 'src/app/portal'))];

const missingByNs = {};
for (const f of files) {
    const txt = readFileSync(f, 'utf8');
    // only consider strings used with translate pipe or this.t.instant / .get / .stream
    const usesTranslate = txt.includes('| translate') || /\.(instant|get|stream)\(/.test(txt);
    if (!usesTranslate) continue;
    let m;
    while ((m = KEY_RE.exec(txt))) {
        const key = m[1];
        const ns = key.split('.')[0];
        // skip obvious non-i18n dotted strings
        if (/(service|component|\.html|\.ts|\.json|pi-|p-)/.test(key)) continue;
        if (!has(en, key)) {
            (missingByNs[ns] ??= new Set()).add(key);
        }
    }
}

const summary = Object.entries(missingByNs)
    .map(([ns, set]) => [ns, set.size])
    .sort((a, b) => b[1] - a[1]);
console.log('Missing keys by namespace:');
for (const [ns, n] of summary) console.log(`  ${ns}: ${n}`);
console.log(`TOTAL missing: ${summary.reduce((s, [, n]) => s + n, 0)} across ${summary.length} namespaces`);

// Emit the full missing key list grouped, for downstream filling.
const out = {};
for (const [ns, set] of Object.entries(missingByNs)) out[ns] = [...set].sort();
import { writeFileSync } from 'fs';
writeFileSync(join(root, 'scripts/missing-keys.json'), JSON.stringify(out, null, 2));
console.log('Wrote scripts/missing-keys.json');
