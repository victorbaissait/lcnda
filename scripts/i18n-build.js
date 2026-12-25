#!/usr/bin/env node
/* 🌐 Fabrique les fichiers de langue assets/i18n/<code>.json depuis assets/i18n/src/*.tsv (mode d'emploi : docs/I18N.md).
 *
 *   node scripts/i18n-build.js
 *
 * Format d'un fichier .tsv (une zone de l'app par fichier : cadre.tsv, reglages.tsv…) :
 *   - 1re ligne : fr  en  es  de  it  pt  pl  nl   (séparées par une tabulation, ou par « ¦ » entouré d'espaces)
 *   - une ligne par texte : le français exact (la clé), puis les traductions ;
 *   - « ctx|Texte » dans la colonne fr : un même mot traduit autrement selon l'endroit (t('Texte', {ctx: 'ctx'})) ;
 *   - « mot » et « =mot » peuvent exister tous les deux (le mot seul / le mot compté) : aucun n'efface l'autre ;
 *   - « =mot » dans la colonne fr : un pluriel pour plural(n, 'mot') ; chaque traduction donne ses formes séparées
 *     par « | » : one|other (en, es, de, it, pt, nl, sv, da, nb), one|few|many (pl, cs, sk : 1 | 2 à 4 | 5 et plus),
 *     one|few|other (ro : 1 | 0 et 2 à 19 | 20 et plus, « 20 de persoane ») ; one|other aussi pour fi et hu (hu : le nom reste
 *     au singulier après un nombre, « 5 személy », les deux formes sont donc souvent les mêmes) ; one|few|other (hr : 1, 21… |
 *     2 à 4, 22 à 24… | 0, 5 à 20…) ; one|two|few|other (sl : 1, 101… | 2, 102… | 3 et 4, 103, 104… | 0, 5 et plus) ;
 *     one|few|other (lt : 1, 21… sauf 11 | 2 à 9, 22 à 29… sauf 12 à 19 | 0, 10 à 20, 30… ; les nombres à virgule prennent
 *     la forme other) ; zero|one|other (lv : 0, 10 à 20, 30… | 1, 21… sauf 11 | le reste) ; one|other (et) ;
 *     one|other (is : 1, 21, 31, 101… sauf 11, 111… | 0, 2 à 20, 111… ; manneskja|manneskjur) ;
 *     one|other (tr : 1 | le reste ; comme en hongrois, le nom reste au singulier après un nombre, « 5 kişi » : kişi|kişi) ;
 *     one|other (lb : 1 | le reste, comme l’allemand ; Persoun|Persounen) ;
 *     one|other (sq : 1 | le reste ; person|persona) ;
 *     one|two|few|many|other (mt, CLDR 42 et plus : 1 | 2 | 0, 3 à 10, 103 à 110… | 11 à 19, 111 à 119… | 20 à 102, 120…
 *     et les nombres à virgule ; persuna|persuni|persuni|persuna|persuna — « żewġ persuni » s’écrit avec le nombre {n}) ;
 *     other seulement (vi, id : une seule forme pour tous les nombres, sans « | » ; người, orang) ;
 *     one|few|many (ru, uk, comme le polonais : 1, 21… sauf 11 | 2 à 4, 22 à 24… sauf 12 à 14 | 0, 5 à 20, 25… ;
 *     человек|человека|человек, людина|людини|людей ; les nombres à virgule prennent la forme few, « 1,5 человека ») ;
 *     one|other (el, bg : 1 | le reste, comme l’anglais ; άτομο|άτομα, човек|души) ;
 *   - ligne vide ou commençant par « # » : ignorée. Variables {n}, {x} : les mêmes dans toutes les langues.
 * Les langues ajoutées ensuite ont leurs propres fichiers, un par zone, dans un sous-dossier de assets/i18n/src/ :
 * nord/<zone>.tsv (1re ligne « fr ¦ cs ¦ sv ¦ da »), nord2/<zone>.tsv (1re ligne « fr ¦ sk ¦ nb »), nord3/<zone>.tsv
 * (1re ligne « fr ¦ ro »), nord4/<zone>.tsv (1re ligne « fr ¦ fi ¦ hu ») , nord5/<zone>.tsv (1re ligne « fr ¦ hr ¦ sl ») , nord6/<zone>.tsv (1re ligne « fr ¦ lt ¦ lv ¦ et »), nord7/<zone>.tsv (1re ligne « fr ¦ is »), nord8/<zone>.tsv (1re ligne « fr ¦ tr »), nord9/<zone>.tsv (1re ligne « fr ¦ lb ») nord10/<zone>.tsv (1re ligne « fr ¦ sq ¦ mt »), nord11/<zone>.tsv (1re ligne « fr ¦ vi ¦ id »), nord12/<zone>.tsv (1re ligne « fr ¦ ru ¦ uk ») et nord13/<zone>.tsv (1re ligne « fr ¦ el ¦ bg »),
 * mêmes clés
 * (y compris « ctx|… » et « =mot ») que assets/i18n/src/<zone>.tsv : ainsi on les traduit sans toucher aux fichiers des
 * 7 premières langues. Tout sous-dossier de src/ est lu ; chaque fichier dit ses langues dans sa 1re ligne : toutes les
 * sortes de fichiers sont fusionnées, clé par clé.
 * Le français n'a pas de fichier : la clé EST le texte français.
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = path.join(ROOT, 'assets/i18n/src');
const NORD = path.join(SRC, 'nord');
const CORE = ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];  // traduites en entier : une clé absente est une erreur
const NEW_LANGS = ['cs', 'sv', 'da', 'sk', 'nb', 'ro', 'fi', 'hu', 'hr', 'sl', 'lt', 'lv', 'et', 'is', 'tr', 'lb', 'sq', 'mt', 'vi', 'id', 'ru', 'uk', 'el', 'bg']; // en cours de traduction : une clé absente → repli sur le français
const LANGS = [...CORE, ...NEW_LANGS];
const NAMES = {en: 'English', es: 'Español', de: 'Deutsch', it: 'Italiano', pt: 'Português', pl: 'Polski', nl: 'Nederlands', cs: 'Čeština', sv: 'Svenska', da: 'Dansk', sk: 'Slovenčina', nb: 'Norsk (bokmål)', ro: 'Română', fi: 'Suomi', hu: 'Magyar', hr: 'Hrvatski', sl: 'Slovenščina', lt: 'Lietuvių', lv: 'Latviešu', et: 'Eesti', is: 'Íslenska', tr: 'Türkçe', lb: 'Lëtzebuergesch', sq: 'Shqip', mt: 'Malti', vi: 'Tiếng Việt', id: 'Bahasa Indonesia', ru: 'Русский', uk: 'Українська', el: 'Ελληνικά', bg: 'Български'};
const FORMS = {pl: ['one', 'few', 'many'], cs: ['one', 'few', 'many'], sk: ['one', 'few', 'many'], ro: ['one', 'few', 'other'], hr: ['one', 'few', 'other'], sl: ['one', 'two', 'few', 'other'], lt: ['one', 'few', 'other'], lv: ['zero', 'one', 'other'], mt: ['one', 'two', 'few', 'many', 'other'], vi: ['other'], id: ['other'], ru: ['one', 'few', 'many'], uk: ['one', 'few', 'many'], def: ['one', 'other']};

function readFile(file, label) {
    const out = [];
    const lines = fs.readFileSync(file, 'utf8').replace(/\r/g, '').split('\n');
    const head = (lines[0].includes('\t') ? lines[0].split('\t') : lines[0].split(' ¦ ')).map(s => s.trim());
    if (head[0] !== 'fr') throw new Error(`${label} : la 1re ligne doit commencer par « fr »`);
    const bad = head.slice(1).filter(c => !LANGS.includes(c));
    if (bad.length) throw new Error(`${label} : langue inconnue dans la 1re ligne (${bad.join(', ')})`);
    lines.slice(1).forEach((l, i) => {
        if (!l.trim() || /^#(\s|$)/.test(l)) return; // « # commentaire » ; « ## La maison » ou « #nom » sont des textes
        const cells = l.includes('\t') ? l.split('\t') : l.split(' ¦ '); // tabulations, ou « ¦ » entouré d'espaces (plus facile à écrire)
        const vrai = t => t.replace(/\\n/g, '\n'); // « \n » écrit dans le fichier = un vrai retour à la ligne (une adresse sur deux lignes…)
        let key = vrai(cells[0]), plural = false;
        if (key.startsWith('=')) { plural = true; key = key.slice(1); }
        const vals = {};
        head.slice(1).forEach((code, k) => { vals[code] = vrai((cells[k + 1] ?? '').trim()); });
        out.push({key, plural, vals, file: label, line: i + 2, langs: head.slice(1)});
    });
    return out;
}
/** les sous-dossiers de src/ qui ont des .tsv (nord/, nord2/…) : un par groupe de langues ajoutées ensuite */
function extraDirs(src = SRC) {
    if (!fs.existsSync(src)) return [];
    return fs.readdirSync(src, {withFileTypes: true}).filter(d => d.isDirectory()).map(d => path.join(src, d.name))
        .filter(d => fs.readdirSync(d).some(f => f.endsWith('.tsv'))).sort();
}
/** les fichiers d'un sous-dossier (nord/ par défaut), ou de plusieurs : {key, plural, vals: {cs, sv, da…}, file, line, langs} */
function readNord(dirs = NORD) {
    const rows = [];
    for (const dir of [].concat(dirs)) {
        if (!fs.existsSync(dir)) continue;
        const name = path.basename(dir);
        for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.tsv')).sort()) rows.push(...readFile(path.join(dir, f), `${name}/${f}`));
    }
    return rows;
}
/** dans quel sous-dossier s'écrit une langue ajoutée ensuite (lu dans la 1re ligne des fichiers ; sinon nord/) */
function dirOf(code, src = SRC) {
    for (const d of extraDirs(src)) {
        for (const f of fs.readdirSync(d).filter(x => x.endsWith('.tsv'))) {
            const h = fs.readFileSync(path.join(d, f), 'utf8').split('\n')[0];
            if ((h.includes('\t') ? h.split('\t') : h.split(' ¦ ')).map(x => x.trim()).includes(code)) return {dir: path.basename(d), head: h.trim()};
        }
    }
    return {dir: 'nord', head: 'fr ¦ cs ¦ sv ¦ da'};
}
/** les lignes des fichiers de assets/i18n/src/*.tsv, avec les traductions de nord/ fusionnées (même clé) ;
 *  orphans : les lignes de nord/ dont la clé n'existe dans aucun fichier français (clé changée ou mal recopiée) */
function readSources({withOrphans = false, src = SRC, nord = null} = {}) {
    const rows = []; // {key, plural, vals: {en…}, file, line}
    for (const f of fs.readdirSync(src).filter(x => x.endsWith('.tsv')).sort()) rows.push(...readFile(path.join(src, f), f));
    const byId = new Map(rows.map(r => [(r.plural ? '=' : '') + r.key, r]));
    const orphans = [], dups = [], orphanAt = new Map();
    for (const n of readNord(nord || extraDirs(src))) {
        const id = (n.plural ? '=' : '') + n.key, at = `${n.file}:${n.line}`;
        const r = byId.get(id);
        // où chaque langue est déjà écrite (pour les doublons) : sur la ligne française ; à part pour une clé qui n'existe pas en français
        let seen = r ? (r.nord ||= {}) : orphanAt.get(id);
        if (!seen) orphanAt.set(id, seen = {});
        for (const c of n.langs) { // en double = la même clé ET la même langue (nord/ et nord2/ ont chacun leurs langues)
            if (!n.vals[c]) continue;
            if (seen[c]) dups.push(`« ${n.key} » [${c}] (${seen[c]} et ${at})`);
            seen[c] = at;
            if (r) r.vals[c] = n.vals[c];
        }
        if (!r) orphans.push(n);
    }
    if (withOrphans) return {rows, orphans, dups};
    return rows;
}
function forms(code, v) {
    const parts = v.split('|').map(s => s.trim());
    const names = FORMS[code] || FORMS.def, o = {};
    names.forEach((n, i) => { o[n] = parts[i] || parts[parts.length - 1]; });
    if (code === 'pl' || code === 'ru' || code === 'uk') o.other = o.few; // Intl (pl, ru, uk) : 1,5 → « other » (comme « 2 à 4 » : 1,5 osoby, 1,5 человека)
    else if (code === 'cs' || code === 'sk') { o.other = o.many; o.many = o.few; } // Intl (cs, sk) : 5 et plus → « other », 1,5 → « many » (comme « 2 à 4 »)
    else if (code === 'lt') o.many = o.other; // Intl (lt) : 1,5 → « many » : la forme other
    else if (!o.other) o.other = o.one;
    if (code === 'pt' || code === 'es' || code === 'it') o.many = o.other; // « 1 000 000 de… » : Intl donne « many »
    if (code === 'fr') o.many = o.other;
    return o;
}
function build() {
    const {rows, orphans, dups} = readSources({withOrphans: true});
    orphans.forEach(n => console.warn(`⚠️ ${n.file}:${n.line} : « ${n.key} » n'existe dans aucun fichier français de assets/i18n/src/ (clé changée ?) — ignorée`));
    dups.forEach(d => console.warn(`⚠️ en double dans les sous-dossiers : ${d} — la dernière gagne`));
    const out = Object.fromEntries(LANGS.map(c => [c, {}]));
    const seen = new Map();
    for (const r of rows) {
        const id = (r.plural ? '=' : '') + r.key;
        if (seen.has(id)) console.warn(`⚠️ en double : « ${r.key} » (${seen.get(id)} et ${r.file}:${r.line}) — la dernière gagne`);
        seen.set(id, `${r.file}:${r.line}`);
        for (const c of LANGS) {
            const v = r.vals[c]; if (!v) continue;
            // le même mot écrit seul ET compté (« personne », « 3 personnes ») : les formes, et « word » quand le mot seul se dit autrement
            const prev = out[c][r.key], had = prev && typeof prev === 'object';
            if (r.plural) { const f = forms(c, v), w = had ? prev.word : prev; if (w != null && w !== (f.one ?? f.other)) f.word = w; out[c][r.key] = f; }
            else if (had) { if (v !== (prev.one ?? prev.other)) prev.word = v; else delete prev.word; }
            else out[c][r.key] = v;
        }
    }
    // les clés dans l'ordre de leurs octets (UTF-8) : lib/i18n.php (i18n_find) y cherche un texte par moitiés, sans lire tout le fichier
    const bytes = new Map(), inOrder = keys => { for (const k of keys) if (!bytes.has(k)) bytes.set(k, Buffer.from(k, 'utf8')); return keys.sort((a, b) => Buffer.compare(bytes.get(a), bytes.get(b))); };
    for (const c of LANGS) {
        const sorted = {_meta: {lang: c, name: NAMES[c], source: 'fr', ai: true, note: 'Fabriqué par scripts/i18n-build.js depuis assets/i18n/src/*.tsv' + (NEW_LANGS.includes(c) ? ` et assets/i18n/src/${dirOf(c).dir}/*.tsv` : '') + ' : ne pas modifier à la main.'}};
        inOrder(Object.keys(out[c])).forEach(k => { sorted[k] = out[c][k]; });
        fs.writeFileSync(path.join(ROOT, 'assets/i18n', `${c}.json`), JSON.stringify(sorted, null, 1) + '\n');
    }
    return {rows: rows.length, keys: seen.size};
}
module.exports = {readSources, readNord, extraDirs, dirOf, build, LANGS, CORE, NEW_LANGS, FORMS, NAMES, SRC, NORD};
if (require.main === module) { const r = build(); console.log(`✓ ${r.keys} textes (${r.rows} lignes) → assets/i18n/{${LANGS.join(',')}}.json`); }
