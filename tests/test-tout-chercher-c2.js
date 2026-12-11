'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Tout chercher — les critères 33 à 64 (lot « c2 », lib/tout_chercher_c2.php) :   node tests/test-tout-chercher-c2.js
 *  mort-à: (hôpital, hospice, mer, étranger, colonies), avec:sépulture, avec:accident, mort-proche:, avec:mort-année-naissance-enfant, avec:décès-groupés,
 *  fratries et mariages (avec:mariage-même-jour-fratrie, écart-fratrie:, avec:enfant-tardif, né-mariage-parents:, avec:posthume, avec:enfant-trouvé, avec:né-hors-domicile,
 *  avec:épouse-plus-âgée, avec:veuf-épouse-veuve, avec:échange-mariages, avec:mariage-village-époux, avec:contrat-mariage, avec:divorce, avec:branche-éteinte),
 *  Sosa (avec:sosa-pair, avec:sosa-impair, chemins:), avec:/sans:portrait, avec:prénom-autre-sexe, avec:lettre, avec:mémoire, sans:naissance, sans:baptême, avec:âge-différent.
 *  Chaque critère : le bon résultat, exactement, sur les familles VALOMBRE ajoutées (tests/tout-chercher-c2-seed.php) ; son étiquette ; moins d'une seconde ;
 *  le volet : leurs lignes sont là (pas « bientôt »), « fiche jamais ouverte » reste « bientôt » avec sa raison ; une case cochée et un choix écrivent la barre et cherchent ;
 *  en consultation (kiosque) : le vivant n'est pas montré, la branche éteinte (travail de recherche) ne sert pas ; 390 px sans défilement de côté, clair et sombre ; pas d'erreur JS.
 *  Noms inventés (VALOMBRE).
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
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tout-chercher-c2-seed.php')],
        {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media')}});
    if (r.status !== 0 || !/"ok":1/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
}
const MY_ROWS = ['l-deathat', 'l-grave', 'f-sibwed', 'f-span', 'f-late', 'f-paths', 'f-extinct', 'f-bornwed', 'f-outhome', 'f-found', 'f-posthum', 'f-wifeolder', 'f-widows', 'f-swap',
    'f-groomvil', 'f-contract', 'f-divorce', 'w-sosapair', 'w-sosaimpair', 'i-portrait', 'i-noportrait', 'i-othersex', 'm-letter', 'm-memory', 'q-nobirth', 'q-nobapt', 'q-agediff',
    'a-deathnear', 'a-deathyear', 'c-cluster', 'j-accident'];
const TABS = ['main', 'people', 'family', 'dates', 'places', 'docs', 'jobs', 'ctx', 'work', 'quality'];

async function run(viewport, scheme) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px ${scheme}`;
    const out = {jsErrs: []};
    p.on('pageerror', e => out.jsErrs.push(e.message));
    await p.emulateMedia({colorScheme: scheme});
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
            const Qs = {hopital: 'mort-à:hôpital', hospice: 'mort-à:hospice', mer: 'mort-à:mer', etranger: 'mort-à:étranger', colonies: 'mort-à:colonies', sepulture: 'avec:sépulture',
                accident: 'avec:accident', procheJ: 'mort-proche:jour', procheS: 'mort-proche:semaine', mortNais: 'avec:mort-année-naissance-enfant', groupes: 'avec:décès-groupés',
                fratrie: 'avec:mariage-même-jour-fratrie', ecart: 'écart-fratrie:20..', tardif: 'avec:enfant-tardif', neJour: 'né-mariage-parents:jour', neMois: 'né-mariage-parents:mois',
                posthume: 'avec:posthume', trouve: 'avec:enfant-trouvé', domicile: 'avec:né-hors-domicile', agee: 'avec:épouse-plus-âgée', veufs: 'avec:veuf-épouse-veuve',
                echange: 'avec:échange-mariages', village: 'avec:mariage-village-époux', contrat: 'avec:contrat-mariage', divorce: 'avec:divorce', eteinte: 'avec:branche-éteinte',
                pair: 'avec:sosa-pair', impair: 'avec:sosa-impair', chemins: 'chemins:2..', chemins1: 'chemins:1..1', portrait: 'avec:portrait', noportrait: 'sans:portrait',
                autreSexe: 'avec:prénom-autre-sexe', lettre: 'avec:lettre', memoire: 'avec:mémoire', sansNais: 'sans:naissance', sansBapt: 'sans:baptême', ageDiff: 'avec:âge-différent',
                both: 'avec:épouse-plus-âgée mort-proche:jour', none: 'avec:posthume avec:divorce'};
            out.r = {};
            for (const [k, q] of Object.entries(Qs)) out.r[k] = await ask(q);
        }
        // le volet : les lignes de ces critères sont là, sans « bientôt » ; « fiche jamais ouverte » reste « bientôt », avec sa raison
        await panel();
        out.soonLeft = []; out.rows = []; out.never = null;
        for (const k of TABS) {
            await tab(k);
            out.soonLeft.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] .is-soon')].map(x => x.dataset.tcRow)));
            out.rows.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row]')].map(x => x.dataset.tcRow)));
            if (k === 'work') out.never = await ev(() => { const r = document.querySelector('.tc-page [data-tc-crit] [data-tc-row="k-never"]'); return r ? {soon: r.classList.contains('is-soon'), why: r.title} : null; });
            const o = await overflow(); out.critOverflow = Math.max(out.critOverflow ?? -1, o);
        }
        await tab('family');
        await p.fill(Q, 'VALOMBRE');
        await p.click('.tc-page [data-tc-crit] [data-tc-flag="avec:posthume"]'); await sleep(200);
        out.barFlag = await p.inputValue(Q);
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.uiPost = await uiNames();
        out.chipPost = await ev(() => !!document.querySelector('.tc-page [data-tc-chip="f:posthume"]'));
        await tab('places');
        await p.fill(Q, 'VALOMBRE');
        await p.selectOption('.tc-page [data-tc-crit] [data-tc-row="l-deathat"] select', 'mer'); await sleep(200);
        out.barSel = await p.inputValue(Q);
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.uiSel = await uiNames();
        // ✕ sur l'étiquette : enlève le critère de la barre
        await p.click('.tc-page [data-tc-unchip="f:morta"]'); await sleep(250);
        out.barUnchip = await p.inputValue(Q);
        // 🔒 consultation (kiosque) : Lucien (vivant) n'est pas montré ; la branche éteinte ne sert pas
        if (!narrow) {
            fs.writeFileSync(path.join(B.tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            out.kImpair = await ask('avec:sosa-impair');
            out.kEteinte = await ask('VALOMBRE avec:branche-éteinte');
            out.kPost = await ask('avec:posthume');
            fs.unlinkSync(path.join(B.tmp, 'consultation.json'));
        }
        out.overflow = await overflow();
    } finally { await B.stop(); }
    return {out, tag, narrow};
}

(async () => {
    const wide = await run({width: 1440, height: 900}, 'light');
    const small = await run({width: 390, height: 844}, 'dark');
    const {out: o} = wide;
    const ids = (r, k = 'person') => (r?.by?.[k] || []);
    const fam = (r, k = 'person') => ids(r, k).filter(i => i >= 9301 && i <= 9399); // les familles ajoutées seulement (la base d'essai a 320 autres fiches)
    if (process.env.TCF_DEBUG) console.log(JSON.stringify(o, null, 1).slice(0, 20000));
    const eq = (name, k, want, kind) => t(name, () => { assert.ok(o.r[k]?.ok, JSON.stringify(o.r[k])); assert.deepEqual(fam(o.r[k], kind), want); });
    eq('⚰ mort-à:hôpital → Armand (« décédé à l’Hôtel-Dieu »)', 'hopital', [9312]);
    eq('⚰ mort-à:hospice → Zélie', 'hospice', [9313]);
    eq('⚰ mort-à:mer → Octave', 'mer', [9314]);
    eq('⚰ mort-à:étranger → Genève et Alger', 'etranger', [9315, 9316, 9317]);
    eq('⚰ mort-à:colonies → Alger en 1900, pas en 1990', 'colonies', [9316]);
    eq('⚰ avec:sépulture → inhumé à Pradelles, tombe notée', 'sepulture', [9345, 9346]);
    eq('⚰ avec:accident → Firmin (noyé)', 'accident', [9318]);
    eq('⚰ mort-proche:jour → Jean et son fils Paul', 'procheJ', [9301, 9304]);
    eq('⚰ mort-proche:semaine → et Pierre, cinq jours après', 'procheS', [9301, 9303, 9304]);
    eq('⚰ avec:mort-année-naissance-enfant → Hugues', 'mortNais', [9308]);
    eq('⚰ avec:décès-groupés → les trois morts de Pradelles en janvier 1810', 'groupes', [9301, 9303, 9304]);
    eq('👪 avec:mariage-même-jour-fratrie → Pierre et Paul, Rose et Lucie', 'fratrie', [9303, 9304, 9306, 9307]);
    eq('👪 écart-fratrie:20.. → Jean et Marie (23 ans)', 'ecart', [9301, 9302]);
    eq('👪 avec:enfant-tardif → Marie (45 ans)', 'tardif', [9302]);
    eq('👪 né-mariage-parents:jour → Pierre', 'neJour', [9303]);
    eq('👪 né-mariage-parents:mois → Pierre et Xavier', 'neMois', [9303, 9347]);
    eq('👪 avec:posthume → Lucie', 'posthume', [9307]);
    eq('👪 avec:enfant-trouvé → Jules (abandonné), Rémi (« enfant trouvé »), pas Noël (en nourrice)', 'trouve', [9331, 9332]);
    eq('👪 avec:né-hors-domicile → Théo, pas Ursule', 'domicile', [9341]);
    eq('💍 avec:épouse-plus-âgée → Jean et Marie', 'agee', [9301, 9302]);
    eq('💍 avec:veuf-épouse-veuve → Gaston et Berthe', 'veufs', [9309, 9310]);
    eq('💍 avec:échange-mariages → les deux frères et les deux sœurs', 'echange', [9303, 9304, 9306, 9307]);
    eq('💍 avec:mariage-village-époux → Jean et Marie (Pradelles)', 'village', [9301, 9302]);
    eq('💍 avec:contrat-mariage → Gaston et Berthe', 'contrat', [9309, 9310]);
    eq('💍 avec:divorce → Armand et Zélie', 'divorce', [9312, 9313]);
    eq('🍂 avec:branche-éteinte → Eugène', 'eteinte', [9330]);
    eq('🌳 avec:sosa-pair → Gilles, Basile, Claude', 'pair', [9321, 9323, 9325]);
    eq('🌳 avec:sosa-impair → Lucien, Germaine, Anne, Ida', 'impair', [9320, 9322, 9324, 9326]);
    eq('🌳 chemins:2.. → Basile et Anne (deux fois)', 'chemins', [9323, 9324]);
    eq('🌳 chemins:1..1 → les autres ancêtres', 'chemins1', [9320, 9321, 9322, 9325, 9326]);
    eq('👤 avec:portrait → Agathe', 'portrait', [9334]);
    t('👤 sans:portrait → tous sauf Agathe', () => { const f = fam(o.r.noportrait); assert.ok(!f.includes(9334) && f.includes(9301) && f.includes(9335), JSON.stringify(f)); });
    eq('👤 avec:prénom-autre-sexe → Jean-Marie', 'autreSexe', [9340]);
    eq('🖼 avec:lettre → Félix, pas Hector (une simple photo)', 'lettre', [9335]);
    t('🖼 avec:lettre → la lettre aussi, pas la photo ni le portrait', () => { const m = ids(o.r.lettre, 'media'); assert.ok(m.includes(992002) && !m.includes(992003) && !m.includes(992001), JSON.stringify(o.r.lettre.by)); });
    t('🖼 avec:portrait → le portrait aussi', () => assert.ok(ids(o.r.portrait, 'media').includes(992001) && !ids(o.r.portrait, 'media').includes(992002), JSON.stringify(o.r.portrait.by)));
    eq('🖼 avec:mémoire → Honorine', 'memoire', [9337]);
    eq('✔ sans:naissance → Isidore (baptême seul)', 'sansNais', [9338]);
    t('✔ sans:baptême → les naissances sans baptême, pas Justin ni Isidore', () => { const f = fam(o.r.sansBapt); assert.ok(f.includes(9301) && !f.includes(9339) && !f.includes(9338), JSON.stringify(f)); });
    eq('✔ avec:âge-différent → Paul (« 40 ans », il en avait 37) ; pas Jean (59, juste)', 'ageDiff', [9304]);
    eq('ET : avec:épouse-plus-âgée mort-proche:jour → Jean', 'both', [9301]);
    eq('ET : avec:posthume avec:divorce → personne', 'none', []);
    t('🏷 les étiquettes en français', () => {
        const all = Object.values(o.r).flatMap(r => r.chips).join(' ; ');
        for (const s of ['mort à l’hôpital', 'mort en mer', 'mort aux colonies', 'sépulture connue', 'mort par accident', 'mort le même jour qu’un proche', 'décès groupés au même lieu',
            'marié le même jour qu’un frère ou une sœur', 'écart entre l’aîné et le dernier enfant : au moins 20 ans', 'enfant posthume', 'né le jour du mariage de ses parents',
            'épouse plus âgée que son mari', 'un veuf épouse une veuve', 'contrat de mariage', 'branche éteinte', 'Sosa pair (côté père)', 'ancêtre présent au moins 2 fois chez la personne de départ',
            'sans portrait', 'cité dans une lettre ou une carte postale', 'un souvenir dans la Mémoire familiale', 'baptême sans naissance', 'âge écrit au décès différent de l’âge calculé',
            'prénom surtout donné à l’autre sexe']) assert.ok(all.includes(s), s + ' ∉ ' + all);
    });
    t('🏷 un critère sur les personnes laisse de côté les autres sortes (c’est dit)', () => assert.ok(o.r.posthume.skipped.length > 0, JSON.stringify(o.r.posthume.skipped)));
    t('⚡ chacun en moins d’une seconde', () => { const slow = Object.entries(o.r).filter(([, r]) => !(r.ms < 1000)).map(([k, r]) => `${k}=${r.ms}`); assert.deepEqual(slow, []); });
    t('🧩 le volet : toutes les lignes sont là, aucune « bientôt »', () => {
        assert.deepEqual(MY_ROWS.filter(k => o.soonLeft.includes(k)), []);
        assert.deepEqual(MY_ROWS.filter(k => !o.rows.includes(k)), []);
    });
    t('🧩 « fiche jamais ouverte depuis l’import » : grisée « bientôt », avec sa raison', () => { assert.ok(o.never?.soon, JSON.stringify(o.never)); assert.match(o.never.why, /30 dernières fiches/); });
    t('🧩 cocher « enfant posthume » écrit avec:posthume, et cherche', () => { assert.match(o.barFlag, /avec:posthume/); assert.ok(o.chipPost); assert.match(o.uiPost, /Lucie VALOMBRE/); assert.doesNotMatch(o.uiPost, /Rose VALOMBRE/); });
    t('🧩 « Mort à : en mer » écrit mort-à:mer, et cherche ; ✕ l’enlève', () => { assert.match(o.barSel, /mort-à:mer/); assert.match(o.uiSel, /Octave VALOMBRE/); assert.doesNotMatch(o.uiSel, /Armand VALOMBRE/); assert.doesNotMatch(o.barUnchip, /mort-à/); });
    for (const r of [wide, small]) {
        const x = r.out;
        t(`[${r.tag}] pas de défilement de côté`, () => { assert.ok(x.critOverflow <= 0, String(x.critOverflow)); assert.ok(x.overflow <= 0, String(x.overflow)); });
        t(`[${r.tag}] pas d'erreur JS`, () => assert.deepEqual(x.jsErrs, []));
    }
    t('🔒 consultation : Lucien (vivant) n’est pas montré, les autres oui', () => { assert.deepEqual(fam(o.kImpair), [9322, 9324, 9326]); assert.deepEqual(fam(o.kPost), [9307]); });
    t('🔒 consultation : la branche éteinte (travail de recherche) ne sert pas', () => assert.ok(!o.kEteinte.chips.some(c => c.startsWith('f:eteinte')), JSON.stringify(o.kEteinte.chips)));
    let bad = 0;
    for (const [s, n, m] of results) { if (s !== 'ok') bad++; console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? '\n    ' + m : ''}`); }
    console.log(`${results.length - bad}/${results.length} essais réussis`);
    process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
