// Deep-merges public/i18n/_partials/*.json (each { en:{...}, ar:{...} }) into the
// base public/i18n/en.json and ar.json. Base keys win only if a partial omits them;
// partials add their page namespaces. Run: node scripts/merge-i18n.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const i18nDir = join(root, 'public', 'i18n');
const partialsDir = join(i18nDir, '_partials');

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function deepMerge(target, src) {
    for (const k of Object.keys(src)) {
        if (isObj(src[k]) && isObj(target[k])) deepMerge(target[k], src[k]);
        else target[k] = src[k];
    }
    return target;
}

const en = JSON.parse(readFileSync(join(i18nDir, 'en.json'), 'utf8'));
const ar = JSON.parse(readFileSync(join(i18nDir, 'ar.json'), 'utf8'));

let merged = 0;
if (existsSync(partialsDir)) {
    for (const f of readdirSync(partialsDir).filter((f) => f.endsWith('.json')).sort()) {
        const p = JSON.parse(readFileSync(join(partialsDir, f), 'utf8'));
        if (p.en) deepMerge(en, p.en);
        if (p.ar) deepMerge(ar, p.ar);
        console.log(`merged ${f}: en ${Object.keys(p.en || {}).length} ns, ar ${Object.keys(p.ar || {}).length} ns`);
        merged++;
    }
}

writeFileSync(join(i18nDir, 'en.json'), JSON.stringify(en, null, 4) + '\n');
writeFileSync(join(i18nDir, 'ar.json'), JSON.stringify(ar, null, 4) + '\n');
console.log(`Done. ${merged} partial(s). en top-level keys: ${Object.keys(en).length}`);
