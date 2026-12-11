'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Tout chercher — les critères « c1 » (1 à 32 de la liste « critères en plus ») :   node tests/test-tout-chercher-c1.js
 *  Identité (surnom:, avec:surnom, prénom-reçu:, prénom-époque:, sans:sexe, sans:nom), Parmi (parrain-de:, même-anniversaire:, actes-témoin:),
 *  Famille (enfants-morts:, avec:morte-en-couches, survécu-à-ses-enfants, remarié-dans-l-année, demi-frère, doubles-noces, né-avant-le-mariage,
 *  petits-enfants:, mois-après-mariage:, mort-dans-l-année-du-mariage, centenaire, âge-en:), Lieux (sans:migration, lieux-de-vie:, conjoint-km:,
 *  conjoint-même-village, changé-de-pays, mort-loin:), Sources (sans:cote, citations:), Documents (teinte:, sans:personne), Mon travail (avec:panier, avec:étiquette).
 *  Chaque critère : le bon résultat, exactement, sur la famille VALOMBRE ajoutée (tests/tout-chercher-c1-seed.php) ; son étiquette ; moins d'une seconde ;
 *  le volet : les lignes sont là, sans « bientôt » ; une case, un choix, un intervalle écrivent la barre ; l'aide les explique ;
 *  en consultation (kiosque) : la vivante n'est pas montrée, avec:panier est ignoré ; 390 px clair et sombre sans défilement de côté ; pas d'erreur JS.
 *  Noms inventés (VALOMBRE, LACOMBE).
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
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tout-chercher-c1-seed.php')],
        {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media')}});
    if (r.status !== 0 || !/"ok":1/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
}
const MY_ROWS = {people: ['i-c1-nick', 'i-c1-nicktxt', 'i-c1-given', 'i-c1-epoch', 'i-c1-nosex', 'i-c1-noname', 'w-c1-godof', 'w-c1-bday'],
    family: ['f-c1-young', 'f-c1-childbed', 'f-c1-outlived', 'f-c1-remarry', 'f-c1-half', 'f-c1-double', 'f-c1-legit', 'f-c1-grand', 'a-c1-months', 'a-c1-deathwed', 'a-c1-100', 'a-c1-agein'],
    places: ['l-c1-same', 'l-c1-places', 'l-c1-spouse', 'l-c1-village', 'l-c1-country', 'l-c1-far'], acts: ['s-c1-nocall', 's-c1-cited', 's-c1-witness'], docs: ['m-c1-tint', 'm-c1-nobody'],
    work: ['k-c1-basket', 'k-c1-label']};

async function run(viewport, dark = false) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px${dark ? ' sombre' : ''}`;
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
        await ev(d => { ['genealogie-tout-chercher', 'genealogie-menus'].forEach(k => localStorage.removeItem(k)); if (d) document.documentElement.setAttribute('data-theme', 'dark'); }, dark);
        await openTout();
        if (!narrow) {
            const Qs = {nick: 'avec:surnom', nickTxt: 'surnom:pitou', nickOui: 'surnom:oui', frere: 'prénom-reçu:frère', parrainN: 'prénom-reçu:parrain', gp: 'prénom-reçu:grand-parent',
                rare: 'prénom-époque:rare', courant: 'prénom-époque:courant', nosex: 'sans:sexe', noname: 'sans:nom', godOf: 'parrain-de:"Séraphine VALOMBRE"', godOf2: 'marraine-de:"Pierre VALOMBRE"',
                bday: 'même-anniversaire:"Paul VALOMBRE"', young: 'enfants-morts:2..', couches: 'avec:morte-en-couches', survecu: 'avec:survécu-à-ses-enfants', remarie: 'avec:remarié-dans-l-année',
                grand: 'petits-enfants:2..', half: 'avec:demi-frère', double: 'avec:doubles-noces', before: 'avec:né-avant-le-mariage', months: 'mois-après-mariage:..7', centenaire: 'avec:centenaire',
                deathwed: 'avec:mort-dans-l-année-du-mariage', agein: 'âge-en:"1789:20..30"', agein2: 'âge-en:20..30', same: 'sans:migration', places: 'lieux-de-vie:4..', far: 'conjoint-km:100..',
                near: 'conjoint-km:..10', village: 'avec:conjoint-même-village', country: 'avec:changé-de-pays', mortloin: 'mort-loin:100..', nocote: 'sans:cote', cited1: 'citations:1',
                cited2: 'citations:2..', witness: 'actes-témoin:3..', witness12: 'actes-témoin:1..2', color: 'teinte:couleur', bw: 'teinte:noir-et-blanc', nobody: 'sans:personne',
                basket: 'avec:panier', label: 'avec:étiquette', both: 'avec:remarié-dans-l-année avec:surnom', none: 'avec:surnom avec:morte-en-couches'};
            out.r = {};
            for (const [k, q] of Object.entries(Qs)) out.r[k] = await ask(q);
        }
        // le volet : toutes les lignes, aucune « bientôt » ; une case, un choix, un intervalle écrivent la barre
        await panel();
        out.soonLeft = []; out.rows = [];
        for (const k of Object.keys(MY_ROWS)) {
            await tab(k);
            out.soonLeft.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] .is-soon')].map(x => x.dataset.tcRow)));
            out.rows.push(...await ev(() => [...document.querySelectorAll('.tc-page [data-tc-crit] [data-tc-row]')].map(x => x.dataset.tcRow)));
        }
        await tab('family');
        await p.fill(Q, 'VALOMBRE');
        await p.click('.tc-page [data-tc-crit] [data-tc-flag="avec:morte-en-couches"]'); await sleep(200);
        out.barFlag = await p.inputValue(Q);
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.uiFlag = await uiNames();
        out.chipFlag = await ev(() => !!document.querySelector('.tc-page [data-tc-chip="f:mortecouches"]'));
        await p.fill(Q, 'VALOMBRE');
        await p.fill('.tc-page [data-tc-crit] [data-tc-range="enfantsmorts"][data-tc-end="a"]', '2');
        await ev(() => document.querySelector('.tc-page [data-tc-crit] [data-tc-range="enfantsmorts"][data-tc-end="a"]').dispatchEvent(new Event('change', {bubbles: true}))); await sleep(200);
        out.barRange = await p.inputValue(Q);
        await tab('people');
        await p.fill(Q, 'VALOMBRE');
        await p.selectOption('.tc-page [data-tc-crit] [data-tc-row="i-c1-given"] select', 'frère'); await sleep(200);
        out.barSel = await p.inputValue(Q);
        await p.click('.tc-page [data-tc-form] button[type=submit]'); await done(); await sleep(300);
        out.uiSel = await uiNames();
        out.critOverflow = await overflow();
        await tab('places'); out.critOverflow = Math.max(out.critOverflow, await overflow());
        // ? Comment chercher : les nouvelles clés y sont
        out.aide = await ev(() => { const H = window.LCNDA_EXT.tcAide; const codes = H.rows().map(r => r.s).join(' \n ');
            return ['surnom:', 'prénom-reçu:', 'prénom-époque:', 'parrain-de:', 'même-anniversaire:', 'enfants-morts:', 'petits-enfants:', 'mois-après-mariage:', 'âge-en:', 'lieux-de-vie:',
                'conjoint-km:', 'citations:', 'actes-témoin:', 'mort-loin:', 'teinte:', 'avec:changé-de-pays', 'sans:migration', 'sans:personne', 'avec:panier', 'avec:centenaire'].filter(c => !codes.includes(c)); });
        // 🔒 consultation (kiosque) : Zoé (vivante) n'est pas montrée ; avec:panier est ignoré (les paniers ne se montrent pas)
        if (!narrow) {
            fs.writeFileSync(path.join(B.tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            out.kNick = await ask('avec:surnom');
            out.kCountry = await ask('avec:changé-de-pays');
            out.kBday = await ask('même-anniversaire:"Paul VALOMBRE"');
            out.kBdayZoe = await ask('même-anniversaire:"Zoé VALOMBRE"');
            out.kBasket = await ask('VALOMBRE avec:panier');
            fs.unlinkSync(path.join(B.tmp, 'consultation.json'));
        }
        out.overflow = await overflow();
    } finally { await B.stop(); }
    return {out, tag, narrow};
}

(async () => {
    const wide = await run({width: 1440, height: 900});
    const small = await run({width: 390, height: 844});
    const smallDark = await run({width: 390, height: 844}, true);
    const {out: o} = wide;
    const ids = (r, k = 'person') => (r?.by?.[k] || []);
    const mine = (r, k = 'person') => ids(r, k).filter(i => (i >= 9601 && i <= 9640) || (i >= 996001 && i <= 996999));   // la famille ajoutée seulement (la base d'essai a 320 autres fiches)
    if (process.env.TC1_DEBUG) console.log(JSON.stringify(o, null, 1).slice(0, 20000));
    const eq = (name, k, want, kind) => t(name, () => { assert.ok(o.r[k]?.ok, JSON.stringify(o.r[k])); assert.deepEqual(mine(o.r[k], kind), want); });
    const MARG = Array.from({length: 19}, (_, i) => 9620 + i);
    eq('👤 avec:surnom → Jean (« Pitou », variante), Gaston (événement NICK), Zoé', 'nick', [9601, 9618, 9640]);
    eq('👤 surnom:pitou → Jean', 'nickTxt', [9601]);
    eq('👤 surnom:oui = avec:surnom', 'nickOui', [9601, 9618, 9640]);
    eq('👶 prénom-reçu:frère → le 2e Baptiste (le 1er mort avant sa naissance)', 'frere', [9605]);
    eq('👶 prénom-reçu:parrain → Séraphine (sa marraine Séraphine LACOMBE)', 'parrainN', [9606]);
    eq('👶 prénom-reçu:grand-parent → Jean le petit-fils', 'gp', [9611]);
    // (les autres VALOMBRE sont nés parmi les 320 fiches de la base d'essai : leur rang dépend d'elles ; on regarde les filles de 1620, seules dans leur demi-siècle)
    const of1620 = (k) => mine(o.r[k]).filter(i => i >= 9620 && i <= 9639);
    t('📊 prénom-époque:rare → Zéphyrine (une seule en 1600-1649)', () => assert.deepEqual(of1620('rare'), [9639]));
    t('📊 prénom-époque:courant → les 12 Marguerite et 7 Catherine', () => assert.deepEqual(of1620('courant'), MARG));
    eq('❔ sans:sexe → Dominique', 'nosex', [9614]);
    eq('❔ sans:nom → la fiche sans nom de famille', 'noname', [9615]);
    eq('🕊 parrain-de:"Séraphine VALOMBRE" → sa marraine (témoin noté « marraine »)', 'godOf', [9616]);
    eq('🕊 marraine-de:"Pierre VALOMBRE" → Gaston (relation « parrain » de Son réseau)', 'godOf2', [9618]);
    eq('🎂 même-anniversaire:"Paul VALOMBRE" → les autres nés un 1er janvier', 'bday', [9614, 9615, 9617, 9640]);
    eq('👪 enfants-morts:2.. → Jean et Marie (les deux Baptiste)', 'young', [9601, 9602]);
    eq('👪 avec:morte-en-couches → Marie (30 jours), Berthe (17 jours)', 'couches', [9602, 9610]);
    eq('👪 avec:survécu-à-ses-enfants → Rose', 'survecu', [9609]);
    eq('👪 avec:remarié-dans-l-année → Jean (7 mois après Marie)', 'remarie', [9601]);
    eq('👪 petits-enfants:2.. → Jean', 'grand', [9601]);
    eq('👪 avec:demi-frère → les enfants de Marie et Paul (fils de Louise)', 'half', [9603, 9604, 9605, 9606, 9608, 9613]);
    eq('💍 avec:doubles-noces → Pierre, Rose, Paul, Berthe (10 juin 1750, Pradelles)', 'double', [9603, 9608, 9609, 9610]);
    eq('🍼 avec:né-avant-le-mariage → Claude', 'before', [9613]);
    eq('🍼 mois-après-mariage:..7 → Pierre (6 mois) et Lucie (7 mois), pas Claude (né avant)', 'months', [9603, 9612]);
    eq('⏳ avec:centenaire → Lucie (101 ans)', 'centenaire', [9612]);
    eq('⏳ avec:mort-dans-l-année-du-mariage → Berthe', 'deathwed', [9610]);
    eq('⏳ âge-en:"1789:20..30" → Hugues (29 ans, vivant)', 'agein', [9617]);
    eq('⏳ âge-en:20..30 (1789 par défaut)', 'agein2', [9617]);
    eq('📍 sans:migration → nés et morts au même endroit', 'same', [9601, 9603, 9604, 9605, 9606, 9608, 9609, 9611, 9612, 9613]);
    eq('📍 lieux-de-vie:4.. → Octave', 'places', [9619]);
    eq('📍 conjoint-km:100.. → Jean et Louise (Lyon), Paul et Berthe (Paris)', 'far', [9601, 9607, 9608, 9610]);
    eq('📍 conjoint-km:..10 → Jean et Marie (Langogne, 6 km), Pierre et Rose', 'near', [9601, 9602, 9603, 9609]);
    eq('📍 avec:conjoint-même-village → Pierre et Rose', 'village', [9603, 9609]);
    eq('🌍 avec:changé-de-pays → Hugues (Chambéry), Octave et Zoé (Strasbourg)', 'country', [9617, 9619, 9640]);
    t('🌍 avec:changé-de-pays → les lieux Strasbourg et Chambéry, la photo de Strasbourg ; pas Lyon ni Pradelles', () => {
        assert.deepEqual(mine(o.r.country, 'place'), [996004, 996005]); assert.deepEqual(mine(o.r.country, 'media'), [996205]); });
    eq('⚰ mort-loin:100.. → Octave (de Paris à Pradelles)', 'mortloin', [9619]);
    eq('📜 sans:cote → les notes', 'nocote', [996102], 'source');
    eq('📜 citations:1 → les notes (une seule fois)', 'cited1', [996102], 'source');
    eq('📜 citations:2.. → le registre', 'cited2', [996101], 'source');
    eq('🕊 actes-témoin:3.. → Gaston', 'witness', [9618]);
    eq('🕊 actes-témoin:1..2 → Séraphine LACOMBE', 'witness12', [9616]);
    eq('🖼 teinte:couleur → la photo de groupe', 'color', [996201], 'media');
    eq('🖼 teinte:noir-et-blanc → le portrait gris et la carte sépia', 'bw', [996202, 996203], 'media');
    eq('🖼 sans:personne → la photo de groupe et la page de registre (pas le visage nommé)', 'nobody', [996201, 996204], 'media');
    t('🧺 avec:panier → Pierre, le registre, la photo de groupe', () => { assert.deepEqual(mine(o.r.basket), [9603]); assert.deepEqual(mine(o.r.basket, 'source'), [996101]); assert.deepEqual(mine(o.r.basket, 'media'), [996201]); });
    t('🏷 avec:étiquette → Paul, les notes', () => { assert.deepEqual(mine(o.r.label), [9608]); assert.deepEqual(mine(o.r.label, 'source'), [996102]); });
    eq('ET : avec:remarié-dans-l-année avec:surnom → Jean', 'both', [9601]);
    eq('ET : avec:surnom avec:morte-en-couches → personne', 'none', []);
    t('🏷 les étiquettes en français', () => {
        const all = Object.values(o.r).flatMap(r => r.chips).join(' ; ');
        for (const s of ['avec un surnom', 'surnom : pitou', 'prénom d’un frère ou d’une sœur mort avant', 'prénom rare pour l’époque', 'sans sexe', 'sans nom de famille', 'parrain ou marraine de Séraphine VALOMBRE',
            'né le même jour de l’année que Paul VALOMBRE', 'enfants morts avant 5 ans : au moins 2', 'morte en couches', 'a survécu à tous ses enfants', 'remarié dans l’année du veuvage',
            'petits-enfants : au moins 2', 'demi-frères ou demi-sœurs', 'doubles noces', 'né avant le mariage de ses parents', 'âge au décès : au moins 100 ans', 'âge en 1789 : de 20 à 30 ans',
            'né et mort au même endroit', 'lieux de vie : au moins 4', 'lieu qui a changé de pays', 'source sans cote', 'source citée : 1', 'témoin ou parrain : au moins 3', 'en couleur', 'noir et blanc',
            'photo où personne n’est nommé', 'dans un panier', 'avec une étiquette']) assert.ok(all.includes(s), s + ' ∉ ' + all);
    });
    t('🏷 un critère sur les personnes laisse de côté les autres sortes (c’est dit)', () => assert.ok(o.r.remarie.skipped.length > 0, JSON.stringify(o.r.remarie.skipped)));
    t('⚡ chacun en moins d’une seconde', () => { const slow = Object.entries(o.r).filter(([, r]) => !(r.ms < 1000)).map(([k, r]) => `${k}=${r.ms}`); assert.deepEqual(slow, []); });
    t('🧩 le volet : toutes les lignes « c1 » sont là, aucune « bientôt »', () => {
        const all = Object.values(MY_ROWS).flat();
        assert.deepEqual(all.filter(k => o.soonLeft.includes(k)), []);
        assert.deepEqual(all.filter(k => !o.rows.includes(k)), []);
    });
    t('🧩 cocher « mère morte en couches » écrit avec:morte-en-couches, et cherche', () => { assert.match(o.barFlag, /avec:morte-en-couches/); assert.ok(o.chipFlag); assert.match(o.uiFlag, /Marie VALOMBRE/); assert.doesNotMatch(o.uiFlag, /Rose VALOMBRE/); });
    t('🧩 « Enfants morts avant 5 ans » 2 → enfants-morts:2..', () => assert.match(o.barRange, /enfants-morts:2\.\./));
    t('🧩 « Prénom reçu de » frère → prénom-reçu:frère, et cherche', () => { assert.match(o.barSel, /prénom-reçu:"?frère/); assert.match(o.uiSel, /Baptiste VALOMBRE/); assert.doesNotMatch(o.uiSel, /Pierre VALOMBRE/); });
    t('❓ l’aide explique les nouvelles clés', () => assert.deepEqual(o.aide, []));
    for (const r of [wide, small, smallDark]) {
        const x = r.out;
        t(`[${r.tag}] pas de défilement de côté`, () => { assert.ok(x.critOverflow <= 0, String(x.critOverflow)); assert.ok(x.overflow <= 0, String(x.overflow)); });
        t(`[${r.tag}] pas d'erreur JS`, () => assert.deepEqual(x.jsErrs, []));
    }
    t('🔒 consultation : Zoé (vivante) n’est pas montrée, ni trouvable par son nom', () => {
        assert.deepEqual(mine(o.kNick), [9601, 9618]); assert.deepEqual(mine(o.kCountry), [9617, 9619]);
        assert.deepEqual(mine(o.kBday), [9614, 9615, 9617]); assert.deepEqual(mine(o.kBdayZoe), []);
    });
    t('🔒 consultation : avec:panier est ignoré (les paniers ne se montrent pas)', () => {
        assert.ok(mine(o.kBasket).includes(9601) && mine(o.kBasket).includes(9603), JSON.stringify(mine(o.kBasket)));
        assert.ok(!o.kBasket.chips.some(c => c.includes('panier')), JSON.stringify(o.kBasket.chips));
    });
    let bad = 0;
    for (const [s, n, m] of results) { if (s !== 'ok') bad++; console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? '\n    ' + m : ''}`); }
    console.log(`${results.length - bad}/${results.length} essais réussis`);
    process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
