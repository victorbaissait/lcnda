'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Tout chercher — les critères « bientôt » du lot « fam », devenus de vrais critères :   node tests/test-tout-chercher-bientot-fam.js
 *  Lieux (zone: dessinée au lasso de la Carte, altitude:, avec:commune-disparue), Famille (avec:veuf, enfant-naturel, placement, jumeau, mariage-cousins,
 *  famille-recomposee, implexe, rang:), Actes (acte:, registre:, cité:, avec:contradiction, preuve:, signé:, avec:mention-marginale, langue:),
 *  Métiers (famille-métier:, avec:changement-metier, metier-disparu, proprietaire, noble, clerge, elu, sait-lire, diplôme:).
 *  Chaque critère : le bon résultat, exactement, sur la famille VALOMBRE ajoutée (tests/tout-chercher-bientot-fam-seed.php) ; son étiquette ;
 *  le volet : plus de « bientôt » pour eux, une case cochée écrit la barre ; ✏ Dessiner sur la carte → lasso → la recherche avec la zone ;
 *  un vivant n'est pas montré en consultation (kiosque) ; 390 px sans défilement de côté ; pas d'erreur JS.  Noms inventés (VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const root = path.join(__dirname, '..');

const results = [];
const t = (name, fn) => { try { fn(); results.push(['ok', name]); } catch (e) { results.push(['ÉCHEC', name, e.message]); } };

function seedMore(tmp) {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tout-chercher-bientot-fam-seed.php')],
        {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media')}});
    if (r.status !== 0 || !/"ok":1/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
}
const ZONE = '44.7,3.8;44.8,3.8;44.8,3.95;44.7,3.95'; // autour de Pradelles
const MY_ROWS = ['l-draw', 'l-alt', 'l-gone', 'f-widow', 'f-natural', 'f-placed', 'f-twins', 'f-cousins', 'f-step', 'f-implex', 'f-rank', 's-type', 's-reg', 's-role', 's-contra', 's-proof',
    's-signed', 's-nosign', 's-margin', 's-lang', 'j-family', 'j-change', 'j-gone', 'j-owner', 'j-noble', 'j-clergy', 'j-elected', 'j-read', 'j-diploma'];

async function run(viewport) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px`;
    const out = {jsErrs: []};
    p.on('pageerror', e => out.jsErrs.push(e.message));
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const Q = '.tc-page [data-tc-form] [name=q]';
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const openTout = async () => { await ev(() => { const A = window.LCNDA_APP; A.state.researchKind = 'tout'; A.renderSidebar?.(); A.setModule('recherche'); }); await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); };
    const done = () => p.waitForFunction(() => { const s = document.querySelector('.tc-page .tc-speed'); return s && !s.classList.contains('is-busy'); }, null, {timeout: 30000});
    const panel = async () => { if (!(await p.$('.tc-page [data-tc-crit]:not([hidden]) [data-tc-tab]'))) await p.click('.tc-page [data-tc-chips] [data-tc-addcrit]'); await p.waitForSelector('.tc-page [data-tc-crit] [data-tc-tab]', {timeout: 5000}); };
    const tab = async k => { await p.click(`.tc-page [data-tc-crit] [data-tc-tab="${k}"]`); await sleep(100); };
    const uiNames = () => ev(() => [...document.querySelectorAll('.tc-page [data-tc-res] .tc-open')].map(b => b.textContent).join(' | '));
    /** la recherche par l'API de la page : {kind: [ids]}, les étiquettes, les sortes laissées de côté */
    const ask = q => ev(q => window.LCNDA_APP.api('tout_chercher', {q: q + ' max:500', o: JSON.stringify({parts: ['persons', 'sources', 'documents', 'places']})}).then(r => {
        const by = {}; (r.groups || []).forEach(g => (g.items || []).forEach(it => { (by[it.k] = by[it.k] || []).push(it.id); }));
        Object.values(by).forEach(a => a.sort((x, y) => x - y));
        return {ok: !!r.groups, by, chips: (r.chips || []).map(c => c.k + '=' + c.t), skipped: r.skipped || [], problem: r.problem || '', ms: r.ms};
    }, e => ({err: e.message})), q);
    try {
        seedMore(B.tmp);
        await ev(() => { ['genealogie-tout-chercher', 'genealogie-menus'].forEach(k => localStorage.removeItem(k)); });
        await openTout();
        if (!narrow) {
            const Qs = {veuf: 'avec:veuf', naturel: 'avec:enfant-naturel', placement: 'avec:placement', jumeau: 'avec:jumeau', cousins: 'avec:mariage-cousins', recompose: 'avec:famille-recomposee',
                implexe: 'avec:implexe', aine: 'rang:aîné', cadet: 'rang:cadet', benjamin: 'rang:benjamin', unique: 'rang:unique', gone: 'avec:commune-disparue', alt: 'altitude:1000..', altLow: 'altitude:..100',
                zone: `zone:"${ZONE}"`, mariage: 'acte:mariage', naissance: 'acte:naissance', paroissial: 'registre:paroissial', parrain: 'cité:parrain', temoin: 'cité:témoin', cite: 'cité:tout',
                contra: 'avec:contradiction', prouvee: 'preuve:prouvée', signe: 'signé:oui', nosign: 'signé:non', nosign2: 'sans:signature', latin: 'langue:latin', marge: 'avec:mention-marginale',
                agri: 'famille-métier:agriculture', clergeF: 'famille-métier:clergé', chg: 'avec:changement-metier', disparu: 'avec:metier-disparu', proprio: 'avec:proprietaire', noble: 'avec:noble',
                clerge: 'avec:clerge', elu: 'avec:elu', lire: 'avec:sait-lire', diplome: 'diplôme:oui', bac: 'diplôme:bac', both: 'avec:veuf signé:oui', none: 'avec:veuf avec:jumeau'};
            out.r = {};
            for (const [k, q] of Object.entries(Qs)) out.r[k] = await ask(q);
        }
        // le volet : plus de « bientôt » pour ces lignes ; une case cochée écrit la barre ; un choix écrit rang:
        await panel();
        out.soonLeft = []; out.rows = [];
        for (const k of ['places', 'family', 'acts', 'jobs']) {
            await tab(k);
            out.soonLeft.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] .is-soon')].map(x => x.dataset.tcRow)));
            out.rows.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row]')].map(x => x.dataset.tcRow)));
        }
        await tab('family');
        await p.fill(Q, 'VALOMBRE');
        await p.click('.tc-page [data-tc-crit] [data-tc-flag="avec:jumeau"]'); await sleep(200);
        out.barFlag = await p.inputValue(Q);
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.uiTwins = await uiNames();
        out.chipTwins = await ev(() => !!document.querySelector('.tc-page [data-tc-chip="f:jumeau"]'));
        await p.fill(Q, 'VALOMBRE');
        await p.selectOption('.tc-page [data-tc-crit] [data-tc-row="f-rank"] select', 'aîné'); await sleep(200);
        out.barRank = await p.inputValue(Q);
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.uiRank = await uiNames();
        await tab('places');
        out.critOverflow = await overflow();
        // ✏ Dessiner sur la carte → le lasso de la Carte → retour dans Tout chercher avec zone:"…"
        await p.fill(Q, 'VALOMBRE'); await sleep(150);
        await p.click('.tc-page [data-tc-crit] [data-tc-zone-draw]');
        await p.waitForSelector('#cpl-capture', {timeout: 20000});
        out.lasso = await ev(() => window.LCNDA_EXT.carteAjouts.state().tool);
        await ev(z => window.LCNDA_EXT.carteAjouts.select({kind: 'lasso', poly: z.split(';').map(x => x.split(',').map(Number))}), ZONE);
        await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); await done(); await sleep(400);
        out.barZone = await p.inputValue(Q);
        out.uiZone = await uiNames();
        out.chipZone = await ev(() => !!document.querySelector('.tc-page [data-tc-chip="f:zone"]'));
        // 🔎 « Tout chercher dans cette zone » sur la carte de la sélection
        await ev(() => { const A = window.LCNDA_APP; A.state.mapMode = 'standard'; A.setModule('carte'); });
        await p.waitForSelector('#map-stage', {timeout: 20000});
        await ev(z => window.LCNDA_EXT.carteAjouts.select({kind: 'rayon', center: [44.7717, 3.8853], km: 5}), ZONE); await sleep(400);
        out.selTc = await ev(() => !!document.querySelector('#cpl-side [data-cpl-act="sel-tc"]'));
        if (out.selTc) {
            await p.click('#cpl-side [data-cpl-act="sel-tc"]');
            await p.waitForSelector('#workspace .tc-page [data-tc-form]', {timeout: 20000}); await done(); await sleep(400);
            out.barRayon = await p.inputValue(Q);
            out.uiRayon = await uiNames();
        }
        // 🔒 consultation (kiosque) : Zoé, vivante, à Pradelles, n'est pas montrée
        if (!narrow) {
            fs.writeFileSync(path.join(B.tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            out.kAlt = await ask('altitude:1000..');
            out.kZone = await ask(`zone:"${ZONE}"`);
            out.kVeuf = await ask('avec:veuf');
            fs.unlinkSync(path.join(B.tmp, 'consultation.json'));
        }
        out.overflow = await overflow();
    } finally { await B.stop(); }
    return {out, tag, narrow};
}

(async () => {
    const wide = await run({width: 1440, height: 900});
    const small = await run({width: 390, height: 844});
    const {out: o} = wide;
    const ids = (r, k = 'person') => (r?.by?.[k] || []);
    const fam = (r, k = 'person') => ids(r, k).filter(i => i >= 9101 && i <= 9129);   // la famille ajoutée seulement (la base d'essai a 320 autres fiches)
    if (process.env.TCF_DEBUG) console.log(JSON.stringify(o, null, 1).slice(0, 20000));
    const eq = (name, k, want, kind) => t(name, () => { assert.ok(o.r[k]?.ok, JSON.stringify(o.r[k])); assert.deepEqual(fam(o.r[k], kind), want); });
    eq('👪 avec:veuf → Jean (Marie morte avant lui)', 'veuf', [9101]);
    eq('👪 avec:enfant-naturel → Claude (né de mère seule, reconnu)', 'naturel', [9117]);
    eq('👪 avec:placement → Victor (placé à l’hospice)', 'placement', [9118]);
    eq('👪 avec:jumeau → Pierre et Paul (nés le même jour)', 'jumeau', [9104, 9105]);
    eq('👪 avec:mariage-cousins → Hugues et Rose (un grand-père commun)', 'cousins', [9110, 9111]);
    eq('👪 avec:famille-recomposee → Jean et les enfants de ses deux mariages', 'recompose', [9101, 9104, 9105, 9106, 9107, 9108]);
    eq('👪 avec:implexe → Guy et Berthe (le même ancêtre deux fois)', 'implexe', [9112, 9116]);
    eq('👪 rang:aîné → Louise', 'aine', [9107]);
    eq('👪 rang:cadet → les jumeaux du milieu', 'cadet', [9104, 9105]);
    eq('👪 rang:benjamin → Jacques', 'benjamin', [9106]);
    eq('👪 rang:unique → les enfants seuls', 'unique', [9108, 9110, 9111, 9115]);
    eq('📍 avec:commune-disparue → né à Arlod (Valserhône)', 'gone', [9108]);
    t('📍 avec:commune-disparue → le lieu Arlod aussi', () => assert.ok(ids(o.r.gone, 'place').includes(990002) && !ids(o.r.gone, 'place').includes(990001), JSON.stringify(o.r.gone.by)));
    eq('📍 altitude:1000.. → Pradelles (1150 m)', 'alt', [9101, 9102, 9103, 9104, 9105, 9107, 9129]);
    eq('📍 altitude:..100 → un événement à Rive-Basse (40 m)', 'altLow', [9102, 9106, 9110, 9111, 9117, 9121]);
    eq('📍 zone:"…" → ceux de la zone (Pradelles)', 'zone', [9101, 9102, 9103, 9104, 9105, 9107, 9129]);
    t('📍 zone et altitude → le lieu aussi', () => { assert.ok(ids(o.r.zone, 'place').includes(990001)); assert.ok(!ids(o.r.zone, 'place').includes(990003)); assert.ok(ids(o.r.alt, 'place').includes(990001)); });
    eq('📜 acte:mariage → Jean (acte transcrit)', 'mariage', [9101]);
    eq('📜 acte:naissance → Pierre (source), Jacques (transcription)', 'naissance', [9104, 9106]);
    eq('📜 registre:paroissial → Pierre (cote de registre paroissial)', 'paroissial', [9104]);
    t('📜 registre:paroissial → la source aussi', () => assert.ok(ids(o.r.paroissial, 'source').includes(990101), JSON.stringify(o.r.paroissial.by)));
    eq('📜 cité:parrain → Gaston', 'parrain', [9119]);
    eq('📜 cité:témoin → Henri', 'temoin', [9120]);
    eq('📜 cité:tout → Gaston et Henri', 'cite', [9119, 9120]);
    eq('📜 avec:contradiction → Odile (deux décès différents) ; deux mariages ne se contredisent pas', 'contra', [9121]);
    eq('📜 preuve:prouvée → Odile', 'prouvee', [9121]);
    eq('📜 signé:oui → Jean', 'signe', [9101]);
    eq('📜 signé:non → Marie', 'nosign', [9102]);
    eq('📜 sans:signature = signé:non', 'nosign2', [9102]);
    eq('📜 langue:latin → Pierre (baptême en latin)', 'latin', [9104]);
    eq('📜 avec:mention-marginale → Jacques', 'marge', [9106]);
    eq('⚒ famille-métier:agriculture → Firmin (laboureur)', 'agri', [9122]);
    eq('⚒ famille-métier:clergé → Basile (curé)', 'clergeF', [9125]);
    eq('⚒ avec:changement-metier → Firmin', 'chg', [9122]);
    t('⚒ avec:metier-disparu → laboureur (pas meunier ni curé, toujours là)', () => { const f = fam(o.r.disparu); assert.ok(f.includes(9122), JSON.stringify(f)); assert.ok(!f.includes(9101) && !f.includes(9125) && !f.includes(9126), JSON.stringify(f)); });
    eq('⚒ avec:proprietaire → Ernest', 'proprio', [9123]);
    eq('⚒ avec:noble → Armand (écuyer)', 'noble', [9124]);
    eq('⚒ avec:clerge → Basile', 'clerge', [9125]);
    eq('⚒ avec:elu → Léon (maire)', 'elu', [9126]);
    eq('⚒ avec:sait-lire → Octave (degré 3), pas Émile (degré 0)', 'lire', [9127]);
    eq('⚒ diplôme:oui → Émile', 'diplome', [9128]);
    eq('⚒ diplôme:bac → Émile (Baccalauréat)', 'bac', [9128]);
    eq('ET : avec:veuf signé:oui → Jean', 'both', [9101]);
    eq('ET : avec:veuf avec:jumeau → personne', 'none', []);
    t('🏷 les étiquettes en français', () => {
        const all = Object.values(o.r).flatMap(r => r.chips).join(' ; ');
        for (const s of ['veuf ou veuve', 'rang : aîné(e)', 'commune disparue', 'altitude : au moins 1000 m', 'dans la zone dessinée', 'type d’acte : mariage', 'registre : paroissial', 'cité comme parrain ou marraine',
            'preuve : prouvé', 'a signé', 'ne sait signer', 'langue de l’acte : latin', 'mention marginale', 'famille de métier : agriculture et forêt', 'métier disparu', 'sait lire', 'avec un diplôme']) assert.ok(all.includes(s), s + ' ∉ ' + all);
    });
    t('🏷 un critère sur les personnes laisse de côté les autres sortes (c’est dit)', () => assert.ok(o.r.veuf.skipped.length > 0, JSON.stringify(o.r.veuf.skipped)));
    t('⚡ chacun en moins d’une seconde', () => { const slow = Object.entries(o.r).filter(([, r]) => !(r.ms < 1000)).map(([k, r]) => `${k}=${r.ms}`); assert.deepEqual(slow, []); });
    t('🧩 le volet : plus de « bientôt » pour ces critères, et toutes leurs lignes sont là', () => {
        assert.deepEqual(MY_ROWS.filter(k => o.soonLeft.includes(k)), []);
        assert.deepEqual(MY_ROWS.filter(k => !o.rows.includes(k)), []);
    });
    t('🧩 cocher « jumeaux » écrit avec:jumeau, et cherche', () => { assert.match(o.barFlag, /avec:jumeau/); assert.ok(o.chipTwins); assert.match(o.uiTwins, /Pierre VALOMBRE/); assert.doesNotMatch(o.uiTwins, /Louise VALOMBRE/); });
    t('🧩 Rang « aîné » écrit rang:aîné, et cherche', () => { assert.match(o.barRank, /rang:aîné/); assert.match(o.uiRank, /Louise VALOMBRE/); assert.doesNotMatch(o.uiRank, /Jacques VALOMBRE/); });
    for (const r of [wide, small]) {
        const x = r.out;
        t(`[${r.tag}] ✏ Dessiner sur la carte → le lasso, puis la recherche avec la zone`, () => {
            assert.equal(x.lasso, 'lasso'); assert.match(x.barZone, /^VALOMBRE zone:"?44\.7000,3\.8000;/); assert.ok(x.chipZone);
            assert.match(x.uiZone, /Louise VALOMBRE/); assert.doesNotMatch(x.uiZone, /Jacques VALOMBRE|Firmin VALOMBRE/);
        });
        t(`[${r.tag}] 🗺 « Tout chercher dans cette zone » (rayon) → zone: et les gens de Pradelles`, () => { assert.ok(x.selTc); assert.match(x.barRayon, /zone:"?44\.\d{4},3\.\d{4};/); assert.match(x.uiRayon, /Louise VALOMBRE/); assert.doesNotMatch(x.uiRayon, /Jacques VALOMBRE/); });
        t(`[${r.tag}] pas de défilement de côté`, () => { assert.ok(x.critOverflow <= 0, String(x.critOverflow)); assert.ok(x.overflow <= 0, String(x.overflow)); });
        t(`[${r.tag}] pas d'erreur JS`, () => assert.deepEqual(x.jsErrs, []));
    }
    t('🔒 consultation : Zoé (vivante) n’est pas montrée, les autres oui', () => {
        assert.ok(!fam(o.kAlt).includes(9129) && fam(o.kAlt).includes(9107), JSON.stringify(fam(o.kAlt)));
        assert.ok(!fam(o.kZone).includes(9129) && fam(o.kZone).includes(9101), JSON.stringify(fam(o.kZone)));
        assert.deepEqual(fam(o.kVeuf), [9101]);
    });
    let bad = 0;
    for (const [s, n, m] of results) { if (s !== 'ok') bad++; console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? '\n    ' + m : ''}`); }
    console.log(`${results.length - bad}/${results.length} essais réussis`);
    process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
