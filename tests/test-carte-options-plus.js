'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺 Carte → colonne de gauche, partie « Options » : les 20 options de plus et « ＋ Créer une option »
 * (assets/js/heritage-carte-options-plus.js, app-carte.js, lib/carte_options_plus.php) :
 *   node tests/test-carte-options-plus.js            (1440 px puis 390 px ; --wide ou --narrow pour une seule largeur)
 *  « Mode », « Affichage », « Options » se replient (▾ / ▸, le nombre quand c'est fermé, gardé dans « genealogie-map-sections »).
 *  Filtrer : 👪 une personne et sa famille proche (liste standard sous la barre), 🌿 une branche (côté / 4 grands-parents), 📚 sourcés,
 *   ♀♂ femmes / hommes, 🔤 un nom et ses variantes, 🪜 générations, ❔ lieux imprécis à part / cachés.
 *  Lire : 📐 couleur selon la distance, 👶 traits parent → enfant, 💍 traits de mariage, 🔟 génération, 📅 année, ⚫ taille, 👻 fantômes.
 *  Fond : 🌊 rivières (IGN, en ligne), ⛰ relief « pas disponible », 🗺 départements (livrés), ▦ quadrillage en km.
 *  Pratique : 📋 copier la vue (et la rouvrir par le lien), ⛶ plein écran.
 *  ＋ Créer une option : conditions ET / OU, effet, couleur par UI.colorField ; ✎ ⧉ 🗑 avec ↶ Annuler ; rien pour le kiosque.
 *  Les 44 autres critères de « ＋ Créer une option » (prénom, âges, jumeaux, parenté, mois, jour, rayon, altitude, panier, enquête,
 *   ADN, guerre…) : chacun filtre la carte comme il faut sur la base d'essai (famille VALOMBRE ajoutée par more()), une ancienne option
 *   enregistrée se charge sans changement, la fenêtre (groupes, 🔍 Chercher un critère, lieu + km) tient à 390 px.
 *  ⇅ réordonner / cacher les options (et 🗂 #map-reorder) ; rapidité (5 000 événements de plus) ; pas de défilement de côté à 390 px.
 * Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const appRoot = path.resolve(__dirname, '..');

const results = [];
const t = (name, fn) => { try { fn(); results.push(['ok', name]); } catch (e) { results.push(['ÉCHEC', name, e.message]); } };
const K_WDAY = String(new Date(Date.UTC(1850, 2, 12)).getUTCDay());
const KEYS = ['copClose', 'copBranch', 'copSourced', 'copSex', 'copSurname', 'copGen', 'copVague', 'copDist', 'copPcLines', 'copMarLines', 'copGenNum', 'copYear', 'copSize', 'copGhost', 'copRivers', 'copRelief', 'copDeps', 'copKm', 'copCopy', 'copFull'];

/** la famille autour de la personne de départ (1) : parents 4 et 5, grands-parents 6–9, un frère (10), un oncle (12) et les siens ;
 *  un lieu imprécis (7, « Quelque part », sans département) où naît la personne 3 */
function family(db) {
    const php = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', `$p = new PDO('sqlite:' . getenv('DB'));
        $f = $p->prepare('INSERT INTO families(id, partner1_id, partner2_id) VALUES(?,?,?)'); $c = $p->prepare('INSERT INTO family_children(family_id, child_id) VALUES(?,?)');
        foreach ([[901, 4, 5, [1, 10]], [902, 6, 7, [4, 12]], [903, 8, 9, [5]], [904, 12, 11, [13]]] as [$id, $a, $b, $kids]) { $f->execute([$id, $a, $b]); foreach ($kids as $k) $c->execute([$id, $k]); }
        $p->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(7,'Quelque part','France',45.9,1.2)");
        $b = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn();
        $p->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',3,?,'1801',1801,'1801-01-01',7)")->execute([$b]);
        echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env: {...process.env, DB: db}});
    if (!/ok/.test(r.stdout || '')) throw new Error(r.stderr || r.stdout || 'famille');
}

/** les autres critères : la famille VALOMBRE (Pierre 952 ⚭ Marie LACOMBE 953 en 1845 ; les jumeaux Paul 950 — mort à 2 ans — et
 *  Pierre 951, « Mort pour la France » en 1915 à Auch), un panier, un kit ADN, un témoin, des signatures, une altitude, un ancien nom… */
function seedMore(tmp) {
    const php = findPhp([devBundledPhp()]) || 'php';
    const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db();
        require_once 'lib/connexions.php'; cx_schema($pdo); require_once 'lib/dna.php'; dna_ensure($pdo); require_once 'lib/sources_ouvertes_4.php'; so4_schema($pdo);
        $t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
        $per = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,'deceased')");
        foreach ([[950,'Paul','VALOMBRE','male'],[951,'Pierre','VALOMBRE','male'],[952,'Pierre','VALOMBRE','male'],[953,'Marie','LACOMBE','female']] as $x) { $per->execute($x); }
        $pdo->exec("UPDATE persons SET mort_pour_la_france='yes' WHERE id=951");
        $pdo->exec("UPDATE persons SET nationality='Suisse', military_data='matricule 1234', portrait_media_id=5 WHERE id=952");
        $pdo->exec("UPDATE persons SET is_private=1 WHERE id=953");
        $pdo->exec("UPDATE persons SET created_at='2020-01-15 10:00:00', updated_at='2025-06-01 10:00:00' WHERE id=950");
        $ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,cause) VALUES(?,?,?,?,?,?,?,?,?)");
        $B = $t('BIRT'); $D = $t('DEAT'); $M = $t('MARR');
        $ev->execute(['person',950,null,$B,'12 mars 1850',1850,'1850-03-12',5,'']); $ev->execute(['person',951,null,$B,'12 mars 1850',1850,'1850-03-12',5,'']);
        $ev->execute(['person',950,null,$D,'3 avril 1852',1852,'1852-04-03',5,'le croup']); $ev->execute(['person',951,null,$D,'8 septembre 1915',1915,'1915-09-08',6,'']); $d951 = (int) $pdo->lastInsertId();
        $ev->execute(['person',952,null,$B,'1820',1820,'1820-01-01',1,'']); $ev->execute(['person',952,null,$D,'1890',1890,'1890-01-01',1,'']);
        $ev->execute(['person',953,null,$B,'1825',1825,'1825-01-01',2,'']); $ev->execute(['person',953,null,$D,'1900',1900,'1900-01-01',2,'']);
        $pdo->exec("UPDATE events SET precise_lat=43.6461, precise_lon=0.5862 WHERE id=$d951");
        $pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(905,952,953)");
        $pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(905,950),(905,951)");
        $ev->execute(['family',null,905,$M,'5 mai 1845',1845,'1845-05-05',1,'']); $mar = (int) $pdo->lastInsertId();
        $pdo->exec("UPDATE events SET signed1=0, signed2=1 WHERE id=$mar");
        $pdo->exec("INSERT INTO event_witnesses(event_id,person_id,note) VALUES($mar,951,'')");
        $pdo->exec("INSERT INTO cx_baskets(id,name) VALUES(7,'Les VALOMBRE')");
        $pdo->exec("INSERT INTO cx_basket_items(basket_id,kind,ref_id,title) VALUES(7,'person',950,'Paul VALOMBRE'),(7,'person',951,'Pierre VALOMBRE')");
        $pdo->exec("INSERT INTO investigation_persons(investigation_id,person_id) VALUES(1,952)");
        $pdo->exec("INSERT INTO dna_kits(person_id,label) VALUES(952,'Kit de Pierre')");
        $pdo->exec("INSERT INTO place_former_names(place_id,name,year) VALUES(2,'Chambaret',1793)");
        $pdo->exec("UPDATE places SET altitude=500 WHERE id=1"); $pdo->exec("UPDATE places SET altitude=200, population=14000 WHERE id=5");
        $pdo->exec("INSERT INTO source_links(source_record_id,entity_type,entity_id,page) VALUES(1,'person',952,''),(2,'person',952,'')");
        echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1'}});
    if (!/ok$/.test((r.stdout || '').trim())) throw new Error(r.stderr || r.stdout || 'seedMore');
}

async function run(viewport) {
    const B = await require('./prendre-depuis-seed.js').start({viewport, big: true});
    const p = B.page, narrow = viewport.width < 600, tag = `${viewport.width} px`;
    const out = {o: {}};
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const OK = 'genealogie-map-options';
    const pts = () => ev(() => (window.LCNDA_APP.state.mapPoints || []).map(x => ({id: Number(x.id), pid: Number(x.person_id), tag: x.gedcom_tag, county: x.county || '', state: x.state || '', sub: x.subdivision || '', place: Number(x.place_id), year: Number(x.year)})));
    const cs = () => ev(() => window.LCNDA_EXT.carteOptionsPlus.state());
    const flip = async k => { // un clic sur l'entrée (à 390 px, la colonne est un tiroir : on passe par le même relais)
        if (narrow) await ev(k => window.LCNDA_EXT.carteOptionsPlus.click(k), k);
        else await p.click(`#sidebar-content [data-map-opt="${k}"]`, {force: true});
        await sleep(1100);
    };
    const isOn = k => ev(([k, OK]) => !!JSON.parse(localStorage.getItem(OK) || '{}')[k], [k, OK]);
    const set = async patch => { await ev(([patch, OK]) => { localStorage.setItem(OK, JSON.stringify({...JSON.parse(localStorage.getItem(OK) || '{}'), ...patch})); window.LCNDA_APP.state.mapKeepCenter = true; window.LCNDA_APP.renderSidebar(); window.LCNDA_PARTS.renderMap(); }, [patch, OK]); await sleep(1100); };
    const center = async (lat, lon, z) => { await ev(([lat, lon, z]) => { const A = window.LCNDA_APP; A.state.mapCenter = {lat, lon}; A.state.mapZoom = z; window.LCNDA_PARTS.drawMap(); }, [lat, lon, z]); await sleep(500); };
    const overflow = () => ev(() => document.documentElement.scrollWidth - window.innerWidth);
    const legend = () => ev(() => document.getElementById('map-legend')?.textContent || '');
    const toastText = () => ev(() => [...document.querySelectorAll('.ui-toast, .toast')].map(x => x.textContent).join(' | '));
    const undoLast = () => ev(() => { const b = [...document.querySelectorAll('.ui-toast button, .toast button')].filter(x => /Annuler/.test(x.textContent)).pop(); if (b) b.click(); return !!b; });
    const clean = () => ev(() => { document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }); });
    try {
        family(path.join(B.tmp, 'genealogy.sqlite')); seedMore(B.tmp);
        await ev(OK => { for (const k of [OK, 'genealogie-map-sections', 'genealogie-map-opt-order', 'genealogie-map-opt-hidden', 'genealogie-map-custom-options', 'genealogie-map-lineage']) localStorage.removeItem(k);
            const A = window.LCNDA_APP; Object.assign(A.state, {mapTab: 'types', mapMode: 'standard', mapTag: 'all', mapDisplay: 'markers', mapYearFrom: '', mapYearTo: '', mapGender: '', mapSurname: ''}); A.setModule('carte'); }, OK);
        await p.waitForSelector('#map-stage'); await p.waitForFunction(() => window.LCNDA_EXT?.carteOptionsPlus && window.LCNDA_APP.state.mapLastDraw, null, {timeout: 30000}); await sleep(900);
        await center(45.6, 1.9, 7);
        const all = await pts(); out.total = all.length;

        /* ═════ les parties qui se replient ═════ */
        out.side = await ev(() => {
            const box = document.getElementById('sidebar-content');
            const secs = [...box.querySelectorAll('[data-map-sec]')].map(s => ({k: s.dataset.mapSec, label: s.textContent.trim(), exp: s.getAttribute('aria-expanded'), role: s.getAttribute('role')}));
            const opts = [...box.querySelectorAll('.map-opt-menu [data-map-opt]')].map(b => b.dataset.mapOpt);
            return {secs, opts, create: !!box.querySelector('.map-opt-menu ~ * [data-cop-create], [data-cop-create]'), createLast: (() => { const c = box.querySelector('[data-cop-create]'), m = box.querySelector('.map-opt-menu'); return !!(c && m && (m.contains(c) ? !c.nextElementSibling || c === m.lastElementChild : true)); })(),
                relief: (() => { const b = box.querySelector('[data-map-opt="copRelief"]'); return b ? {cls: b.className, text: b.textContent} : null; })()};
        });
        const toggleSec = async k => { if (narrow) await ev(k => document.querySelector(`#sidebar-content [data-map-sec="${k}"]`).click(), k); else await p.click(`#sidebar-content [data-map-sec="${k}"]`); await sleep(300); };
        await toggleSec('opts');
        out.shut = await ev(() => { const s = document.querySelector('#sidebar-content [data-map-sec="opts"]'), body = document.querySelector('#sidebar-content [data-map-sec-body="opts"]');
            return {exp: s?.getAttribute('aria-expanded'), hidden: !!body?.hidden, count: s?.dataset.count || '', after: s ? getComputedStyle(s, '::after').content : '', before: s ? getComputedStyle(s, '::before').content : '', saved: JSON.parse(localStorage.getItem('genealogie-map-sections') || '[]'), focus: document.activeElement?.dataset?.mapSec || ''}; });
        await ev(() => { window.LCNDA_APP.renderSidebar(); }); await sleep(200);
        out.shutKept = await ev(() => !!document.querySelector('#sidebar-content [data-map-sec-body="opts"]')?.hidden);
        await ev(() => { const s = document.querySelector('#sidebar-content [data-map-sec="mode"]'); s.focus(); s.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true})); }); await sleep(300);
        out.modeKey = await ev(() => ({exp: document.querySelector('#sidebar-content [data-map-sec="mode"]')?.getAttribute('aria-expanded'), hidden: !!document.querySelector('#sidebar-content [data-map-sec-body="mode"]')?.hidden}));
        await toggleSec('mode'); await toggleSec('opts');
        out.reopened = await ev(() => ({opts: !document.querySelector('#sidebar-content [data-map-sec-body="opts"]')?.hidden, mode: !document.querySelector('#sidebar-content [data-map-sec-body="mode"]')?.hidden}));

        /* ═════ Filtrer ═════ */
        // 👪 une personne et sa famille proche : la liste standard (pickerSuggest) sous la barre de texte
        await flip('copClose');
        if (narrow) await ev(() => window.LCNDA_APP.renderSidebar());
        const q = '#sidebar-content [data-cop-close-q]';
        await p.waitForSelector(q, {state: 'attached'});
        await ev(q => document.querySelector(q)?.scrollIntoView({block: 'center'}), q);
        await p.click(q); await p.keyboard.type('Jean MAZ', {delay: 20});
        await p.waitForSelector('.pk-suggest:not([hidden]) .pk-row', {timeout: 8000});
        out.o.closeRows = await ev(() => [...document.querySelectorAll('.pk-suggest:not([hidden]) .pk-row')].map(r => r.textContent.trim()).slice(0, 3));
        await ev(() => { const r = document.querySelector('.pk-suggest:not([hidden]) .pk-row'); r.dispatchEvent(new MouseEvent('mousedown', {bubbles: true})); r.click(); });
        await sleep(1500);
        out.o.closeWho = await ev(OK => JSON.parse(localStorage.getItem(OK) || '{}').copClosePerson, OK);
        if (out.o.closeWho?.id) {
            out.o.closeSet = await ev(id => window.LCNDA_APP.api('cartes_perso', {op: 'map_close', id}).then(r => r.ids), out.o.closeWho.id);
            out.o.closePts = (await pts()).map(x => x.pid);
            out.o.closeChip = await ev(() => document.querySelector('#sidebar-content .cop-chip')?.textContent || '');
            out.o.closeToast = await toastText();
        }
        await set({copClosePerson: {id: 1, title: ''}});
        out.o.close1 = {set: await ev(() => window.LCNDA_APP.api('cartes_perso', {op: 'map_close', id: 1}).then(r => r.ids.map(Number).sort((a, b) => a - b))), pids: [...new Set((await pts()).map(x => x.pid))].sort((a, b) => a - b)};
        await flip('copClose'); out.o.closeOff = (await pts()).length;

        // 🌿 une branche : un des 4 grands-parents (q1), puis le côté du père (le réglage de Filtrer ▾ → Lignée)
        await set({copBranchV: 'q1'}); await flip('copBranch');
        out.o.people = await ev(() => window.LCNDA_EXT.carteAffichages.loadPeople().then(P => Object.fromEntries([...P.by].map(([k, v]) => [k, v.q]))));
        out.o.gens = await ev(() => window.LCNDA_EXT.carteAffichages.loadPeople().then(P => Object.fromEntries([...P.by].map(([k, v]) => [k, v.gen]))));
        out.o.q1 = (await pts()).map(x => x.pid);
        out.o.branchChip = await ev(() => document.querySelector('.map-chips, #map-chips, .map-active-filters')?.textContent || document.body.textContent.includes('Grand-père paternel'));
        await p.selectOption('#sidebar-content [data-cop-branch]', 'f'); await sleep(1100);
        out.o.branchF = await ev(() => JSON.parse(localStorage.getItem('genealogie-map-lineage') || '{}').side || '');
        await flip('copBranch');
        out.o.branchOff = {side: await ev(() => JSON.parse(localStorage.getItem('genealogie-map-lineage') || '{}').side || ''), n: (await pts()).length};

        // 📚 seulement les événements sourcés
        await flip('copSourced');
        out.o.src = {ids: (await pts()).map(x => x.id), all: await ev(() => window.LCNDA_EXT.carteAffichages.loadPeople().then(P => [...P.src]))};
        await flip('copSourced');

        // ♀♂ femmes ou hommes (le réglage « Sexe » de Filtrer ▾)
        await flip('copSex');
        out.o.sex = {g: await ev(() => window.LCNDA_APP.state.mapGender), n: (await pts()).length};
        if (!narrow) { await p.click('#sidebar-content [data-cop-set="copSexV"][data-cop-v="male"]'); await sleep(1100); }
        else await ev(() => { window.LCNDA_APP.state.mapGender = 'male'; window.LCNDA_PARTS.renderMap(); });
        await sleep(600);
        out.o.sexM = {g: await ev(() => window.LCNDA_APP.state.mapGender), n: (await pts()).length};
        await flip('copSex'); out.o.sexOff = await ev(() => window.LCNDA_APP.state.mapGender);

        // 🔤 un nom et ses variantes
        await flip('copSurname');
        if (narrow) await ev(() => { window.LCNDA_APP.state.mapSurname = 'MAZAUD'; window.LCNDA_APP.renderSidebar(); window.LCNDA_PARTS.renderMap(); });
        else { await p.fill('#sidebar-content [data-cop-surname]', 'MAZAUD'); await p.press('#sidebar-content [data-cop-surname]', 'Enter'); }
        await sleep(1300);
        out.o.surname = {s: await ev(() => window.LCNDA_APP.state.mapSurname), names: [...new Set(await ev(() => (window.LCNDA_APP.state.mapPoints || []).map(x => x.last_name)))]};
        await flip('copSurname'); out.o.surnameOff = await ev(() => window.LCNDA_APP.state.mapSurname);

        // 🪜 une génération ou de… à…
        await set({copGenA: 2, copGenB: 3}); await flip('copGen');
        out.o.gen = (await pts()).map(x => x.pid); await flip('copGen');

        // ❔ lieux imprécis : à part (pointillé) puis cachés
        await center(45.9, 1.2, 10); await flip('copVague');
        out.o.vagueApart = {n: (await pts()).filter(x => x.place === 7).length, cls: await ev(() => document.querySelectorAll('#map-overlay .cop-vague').length)};
        await set({copVagueV: 'hide'});
        out.o.vagueHide = (await pts()).filter(x => x.place === 7).length;
        await flip('copVague');

        /* ═════ Lire ═════ */
        await center(45.6, 1.9, 8);
        await flip('copDist');
        out.o.dist = await ev(() => ({n: document.querySelectorAll('#map-overlay .cop-col').length, c: [...new Set([...document.querySelectorAll('#map-overlay .cop-col')].map(m => m.style.getPropertyValue('--cop-c')))].length, slots: document.querySelectorAll('#sidebar-content [data-cop-color] .ui-color').length}));
        out.o.distLegend = await legend();
        await flip('copDist');
        await flip('copPcLines'); await flip('copMarLines'); await sleep(1500); await ev(() => window.LCNDA_PARTS.drawMap()); await sleep(400);
        out.o.lines = await cs(); out.o.linesLegend = await legend();
        await flip('copPcLines'); await flip('copMarLines');
        await flip('copGenNum'); out.o.genNum = await ev(() => [...document.querySelectorAll('#cop-top text')].map(x => x.textContent).slice(0, 30)); await flip('copGenNum');
        await flip('copYear'); out.o.year = await ev(() => [...document.querySelectorAll('#cop-top text')].map(x => x.textContent).slice(0, 30)); await flip('copYear');
        await flip('copSize'); out.o.size = await ev(() => ({n: document.querySelectorAll('#map-overlay .cop-sized').length, k: [...new Set([...document.querySelectorAll('#map-overlay .cop-sized')].map(m => m.style.getPropertyValue('--cop-k')))].length})); await flip('copSize');
        // 👻 fantômes : avec des années choisies, les autres en gris
        await ev(() => { const st = window.LCNDA_APP.state; st.mapYearFrom = '1780'; st.mapYearTo = '1800'; st.mapKeepCenter = true; window.LCNDA_PARTS.renderMap(); }); await sleep(1200);
        await flip('copGhost'); await sleep(800); await ev(() => window.LCNDA_PARTS.drawMap()); await sleep(300);
        out.o.ghost = await cs();
        await flip('copGhost');
        await ev(() => { const st = window.LCNDA_APP.state; st.mapYearFrom = ''; st.mapYearTo = ''; st.mapKeepCenter = true; window.LCNDA_PARTS.renderMap(); }); await sleep(1200);

        /* ═════ Fond ═════ */
        await flip('copRivers');
        out.o.rivers = await ev(() => ({img: document.querySelector('#cop-rivers img')?.getAttribute('src') || '', n: document.querySelectorAll('#cop-rivers img').length, link: [...document.querySelectorAll('#sidebar-content .cop-sub a')].map(a => a.href + ' ' + a.textContent).join(' ')}));
        await flip('copRivers');
        await flip('copRelief');
        out.o.relief = {on: await isOn('copRelief'), toast: await toastText()};
        await flip('copDeps'); await sleep(800);
        out.o.deps = {st: await cs(), paths: await ev(() => document.querySelectorAll('#cop-under path').length), sub: await ev(() => document.querySelector('#sidebar-content .cop-sub')?.textContent || '')};
        await flip('copDeps');
        await flip('copKm'); out.o.km = await cs(); out.o.kmLegend = await legend(); await flip('copKm');

        /* ═════ Pratique ═════ */
        await set({copDeps: true, copKm: true});
        await ev(() => { window.LCNDA_APP.state.mapGender = 'female'; window.LCNDA_APP.state.mapKeepCenter = true; window.LCNDA_PARTS.renderMap(); }); await sleep(900);
        await center(45.7, 1.8, 9);
        if (!narrow) { await p.click('#sidebar-content [data-map-opt="copCopy"]'); await sleep(300); out.o.copyMenu = await ev(() => [...document.querySelectorAll('.ui-actmenu button')].map(b => b.textContent.trim())); await clean(); }
        out.o.url = await ev(() => window.LCNDA_EXT.carteOptionsPlus.viewUrl());
        // ailleurs, puis on rouvre par le lien (une autre page : la vue revient telle quelle)
        await ev(OK => { localStorage.setItem(OK, '{}'); const st = window.LCNDA_APP.state; st.mapGender = ''; st.mapZoom = 4; st.mapCenter = {lat: 47, lon: 2}; }, OK);
        await p.goto(out.o.url);
        await p.waitForFunction(() => window.LCNDA_APP?.state?.module === 'carte' && window.LCNDA_APP.state.mapLastDraw && !/carte-vue/.test(location.search), null, {timeout: 40000}); await sleep(1500);
        out.o.reopen = await ev(OK => { const st = window.LCNDA_APP.state, o = JSON.parse(localStorage.getItem(OK) || '{}'); return {z: st.mapZoom, lat: st.mapCenter?.lat, g: st.mapGender, deps: !!o.copDeps, km: !!o.copKm, url: location.href}; }, OK);
        await set({copDeps: false, copKm: false}); await ev(() => { window.LCNDA_APP.state.mapGender = ''; window.LCNDA_PARTS.renderMap(); }); await sleep(900);
        out.o.full = await ev(() => { let n = 0; const b = document.getElementById('map-full'); if (b) b.addEventListener('click', () => n++, {once: true}); window.LCNDA_EXT.carteOptionsPlus.click('copFull'); return {btn: !!b, n}; });
        // le plein écran arrive quand le navigateur l'accorde (ou le refuse) : on l'attend avant d'en sortir, sinon il se pose après coup sur la colonne
        await p.waitForFunction(() => document.fullscreenElement || document.querySelector('.map-layout.is-full'), null, {timeout: 8000}).catch(() => {});
        await ev(async () => { if (document.fullscreenElement) await document.exitFullscreen?.(); document.querySelector('.map-layout')?.classList.remove('is-full'); }); await sleep(300);

        /* ═════ ＋ Créer une option ═════ */
        await center(45.6, 1.9, 7);
        if (narrow) await ev(() => window.LCNDA_EXT.carteOptionsPlus.openBuilder(null)); else await p.click('#sidebar-content [data-cop-create]');
        await p.waitForSelector('dialog.cop-dialog[open]');
        out.b = {};
        out.b.dialog = await ev(() => { const d = document.querySelector('dialog.cop-dialog'); const r = d.getBoundingClientRect(); const cs = getComputedStyle(d);
            return {fields: [...d.querySelectorAll('[data-cf="f"] option')].map(o => o.value), effects: [...d.querySelectorAll('[data-cop-set="effect"]')].map(b => b.dataset.copV), color: !!d.querySelector('[data-ccolor] .ui-color'), right: r.right - window.innerWidth, radius: cs.borderTopLeftRadius, shadow: cs.boxShadow}; });
        // « Les MAZAUD » : nom MAZAUD OU génération 2, effet « Filtrer »
        await ev(() => { const d = document.querySelector('dialog.cop-dialog'); const n = d.querySelector('[data-cn]'); n.value = 'Les MAZAUD'; n.dispatchEvent(new Event('input', {bubbles: true}));
            const f = d.querySelector('[data-cf="f"]'); f.value = 'surname'; f.dispatchEvent(new Event('change', {bubbles: true})); });
        await sleep(200);
        await ev(() => { const d = document.querySelector('dialog.cop-dialog'); const v = d.querySelector('[data-cf="v"]'); v.value = 'MAZAUD'; v.dispatchEvent(new Event('input', {bubbles: true})); d.querySelector('[data-cop-set="effect"][data-cop-v="filter"]').click(); });
        await sleep(500);
        out.b.count = await ev(() => document.querySelector('dialog.cop-dialog [data-ccount]')?.textContent || '');
        await ev(() => document.querySelector('dialog.cop-dialog [data-csave]').click()); await sleep(1400);
        out.b.saved = await ev(() => JSON.parse(localStorage.getItem('genealogie-map-custom-options') || '[]'));
        out.b.names = [...new Set(await ev(() => (window.LCNDA_APP.state.mapPoints || []).map(x => x.last_name)))];
        out.b.entry = await ev(() => { const id = JSON.parse(localStorage.getItem('genealogie-map-custom-options') || '[]')[0]?.id; const b = document.querySelector(`#sidebar-content [data-map-opt="c:${id}"]`); return b ? {text: b.textContent, more: !!document.querySelector(`#sidebar-content [data-cop-more="${id}"]`)} : null; });
        out.b.toast = await toastText();
        const cid = out.b.saved[0]?.id;
        // ⋯ → ⧉ Dupliquer, puis ✎ Modifier la copie (effet « Mettre en avant », OU), puis 🗑 Supprimer et ↶ Annuler
        const more = async (id, label) => {
            if (narrow) { await ev(([id, label]) => { const items = {Dupliquer: 'dup', Modifier: 'edit', Supprimer: 'del'}; const C = window.LCNDA_EXT.carteOptionsPlus; if (label === 'Modifier') C.openBuilder(id); else if (label === 'Dupliquer') { const b = document.querySelector(`[data-cop-more="${id}"]`); b.click(); } else { const b = document.querySelector(`[data-cop-more="${id}"]`); b.click(); } return items[label]; }, [id, label]); }
            else await p.click(`#sidebar-content [data-cop-more="${id}"]`);
            await sleep(300);
            if (narrow && label === 'Modifier') return;
            await ev(label => { const b = [...document.querySelectorAll('.ui-actmenu button')].find(x => x.textContent.includes(label)); b?.click(); }, label);
            await sleep(1200);
        };
        await more(cid, 'Dupliquer');
        out.b.dup = await ev(() => JSON.parse(localStorage.getItem('genealogie-map-custom-options') || '[]').map(c => ({name: c.name, on: c.on})));
        const copyId = (await ev(() => JSON.parse(localStorage.getItem('genealogie-map-custom-options') || '[]')))[1]?.id;
        await more(copyId, 'Modifier'); await p.waitForSelector('dialog.cop-dialog[open]');
        await ev(() => { const d = document.querySelector('dialog.cop-dialog'); const n = d.querySelector('[data-cn]'); n.value = 'Les MAZAUD en avant'; n.dispatchEvent(new Event('input', {bubbles: true})); d.querySelector('[data-cop-set="effect"][data-cop-v="hl"]').click(); });
        await sleep(150);
        await ev(() => { const d = document.querySelector('dialog.cop-dialog'); d.querySelector('[data-cadd]').click(); });
        await sleep(150);
        await ev(() => { const d = document.querySelector('dialog.cop-dialog'); const f = d.querySelectorAll('[data-cf="f"]')[1]; f.value = 'gen'; f.dispatchEvent(new Event('change', {bubbles: true})); });
        await sleep(150);
        await ev(() => { const d = document.querySelector('dialog.cop-dialog'); const a = d.querySelector('[data-cf="a"]'), b = d.querySelector('[data-cf="b"]'); a.value = '2'; b.value = '2'; a.dispatchEvent(new Event('input', {bubbles: true})); b.dispatchEvent(new Event('input', {bubbles: true})); d.querySelector('[data-cop-set="join"][data-cop-v="or"]').click(); });
        await sleep(200);
        out.b.joinOr = await ev(() => [...document.querySelectorAll('dialog.cop-dialog .cop-join')].map(x => x.textContent));
        await ev(() => document.querySelector('dialog.cop-dialog [data-csave]').click()); await sleep(1200);
        await ev(id => { const list = JSON.parse(localStorage.getItem('genealogie-map-custom-options') || '[]'); list.forEach(c => { if (c.id === id) c.on = true; }); localStorage.setItem('genealogie-map-custom-options', JSON.stringify(list)); window.LCNDA_APP.renderSidebar(); window.LCNDA_PARTS.drawMap(); }, copyId);
        await sleep(900);
        out.b.edited = await ev(() => JSON.parse(localStorage.getItem('genealogie-map-custom-options') || '[]').map(c => ({name: c.name, effect: c.effect, join: c.join, n: c.conds.length, on: c.on})));
        out.b.hl = await ev(() => document.querySelectorAll('#map-overlay .cop-hl').length);
        await more(cid, 'Supprimer');
        out.b.afterDel = await ev(() => JSON.parse(localStorage.getItem('genealogie-map-custom-options') || '[]').length);
        out.b.undo = await undoLast(); await sleep(900);
        out.b.afterUndo = await ev(() => JSON.parse(localStorage.getItem('genealogie-map-custom-options') || '[]').length);
        out.b.confirmUsed = await ev(() => typeof window.__confirmCalled !== 'undefined');
        // le kiosque : ni « ＋ Créer une option », ni ⋯
        out.b.kiosk = await ev(() => { document.body.classList.add('is-kiosk'); window.LCNDA_APP.renderSidebar(); const r = {create: !!document.querySelector('[data-cop-create]'), more: !!document.querySelector('[data-cop-more]'), reorder: !!document.querySelector('[data-map-opt-reorder]')}; document.body.classList.remove('is-kiosk'); window.LCNDA_APP.renderSidebar(); return r; });
        await ev(() => { localStorage.setItem('genealogie-map-custom-options', '[]'); window.LCNDA_APP.renderSidebar(); window.LCNDA_PARTS.renderMap(); }); await sleep(900);

        /* ═════ ＋ Créer une option : les autres critères (chacun filtre comme il faut) ═════ */
        // le filtre de la carte lui-même (filterPoints), sur tous les points de la base d'essai
        const crit = async (conds, join = 'and') => ev(async ([conds, join]) => {
            const C = window.LCNDA_EXT.carteOptionsPlus, A = window.LCNDA_APP;
            localStorage.setItem('genealogie-map-custom-options', JSON.stringify([{id: 'tcrit', name: 'Essai', icon: '⭐', join, conds, effect: 'filter', on: true}]));
            const kept = await C.filterPoints(A.state.mapPointsAll || window.__copAll);
            return {pids: [...new Set(kept.map(x => Number(x.person_id)))].sort((a, b) => a - b), ev: kept.map(x => ({id: Number(x.id), pid: Number(x.person_id), place: Number(x.place_id), year: Number(x.year), date: x.date_text || '', first: x.first_name || ''}))};
        }, [conds, join]);
        await ev(() => { window.__copAll = (window.LCNDA_APP.state.mapPoints || []).slice(); });
        out.c = {all: await ev(() => window.__copAll.length)};
        const K = {
            first: [{f: 'first', op: 'is', v: 'Pierre'}], anyname: [{f: 'anyname', v: 'valombre'}], anyname2: [{f: 'anyname', v: 'lacômbe'}], nat: [{f: 'nat', op: 'is', v: 'suisse'}],
            mpf: [{f: 'mpf', v: 'yes'}], cause: [{f: 'cause', v: 'CROUP'}], signY: [{f: 'sign', v: 'yes'}], signN: [{f: 'sign', v: 'no'}], priv: [{f: 'priv', v: 'yes'}],
            relC: [{f: 'rel', v: '4'}], relA: [{f: 'rel', v: '5'}], relD: [{f: 'rel', v: '2'}], deg: [{f: 'deg', a: '', b: '2'}],
            nkids: [{f: 'nkids', a: '2', b: '2'}], nunions: [{f: 'nunions', a: '1', b: ''}], samefirst: [{f: 'samefirst', v: 'yes'}], twin: [{f: 'twin', v: 'yes'}], deadyoung: [{f: 'deadyoung', v: 'yes'}],
            month: [{f: 'month', v: '3'}], season: [{f: 'season', v: 'spring'}], wday: [{f: 'wday', v: String(new Date(Date.UTC(1850, 2, 12)).getUTCDay())}],
            byear: [{f: 'byear', a: '1850', b: '1850'}], bdec: [{f: 'bdec', v: '1850'}], bcent: [{f: 'bcent', v: '19'}], dyear: [{f: 'dyear', a: '1915', b: '1915'}],
            agedeath: [{f: 'agedeath', a: '', b: '5'}], agedeath2: [{f: 'agedeath', a: '60', b: '70'}], agemar: [{f: 'agemar', a: '25', b: '25'}], agekid: [{f: 'agekid', a: '30', b: '30'}],
            created: [{f: 'created', a: '2020-01-01', b: '2020-12-31'}], updated: [{f: 'updated', a: '2025-01-01', b: '2025-12-31'}],
            radius: [{f: 'radius', a: '5', v: {id: 5, title: 'Tulle', lat: 45.2675, lon: 1.7711}}], exact: [{f: 'prec', v: 'exact'}], vague: [{f: 'prec', v: 'vague'}], town: [{f: 'prec', v: 'town'}],
            same: [{f: 'migr', v: 'same'}], moved: [{f: 'migr', v: 'moved'}], bdkm: [{f: 'bdkm', a: '150', b: ''}], gone: [{f: 'gone', v: 'yes'}], alt: [{f: 'alt', a: '400', b: ''}], pop: [{f: 'pop', a: '10000', b: ''}],
            nsrc: [{f: 'nsrc', a: '2', b: ''}], photo: [{f: 'photo', v: 'yes'}], media: [{f: 'media', v: 'yes'}], notes: [{f: 'notes', v: 'MOULÎN'}], mil: [{f: 'mil', v: 'yes'}],
            role: [{f: 'role', v: 'Témoin'}], basket: [{f: 'basket', v: '7', t: 'Les VALOMBRE'}], basketAny: [{f: 'basket', v: 'any'}], inv: [{f: 'inv', v: 'any'}], dna: [{f: 'dna', v: 'kit'}],
            war: [{f: 'crisis', v: 'guerre'}],
        };
        out.c.r = {};
        for (const [k, conds] of Object.entries(K)) out.c.r[k] = await crit(conds);
        out.c.ww1 = await ev(() => window.LCNDA_EXT.carteOptionsPlus.loadPart('ctx').then(c => c.world.find(w => /Première Guerre mondiale/.test(w.t))?.id || ''));
        out.c.r.alive = await crit([{f: 'alive', v: out.c.ww1}]);
        out.c.r.or = await crit([{f: 'twin', v: 'yes'}, {f: 'mil', v: 'yes'}], 'or');
        // une ancienne option (enregistrée avant ces critères) : la même forme, le même résultat
        out.c.old = await ev(async () => {
            const C = window.LCNDA_EXT.carteOptionsPlus, all = window.__copAll;
            localStorage.setItem('genealogie-map-custom-options', JSON.stringify([{id: 'old1', name: 'Les femmes de Corrèze', icon: '🌿', join: 'and', conds: [{f: 'sex', op: 'is', v: '2'}, {f: 'dep', op: 'is', v: 'correze'}, {f: 'period', a: '1700', b: '1800'}], effect: 'filter', color: '#d9480f', on: true}]));
            const P = await window.LCNDA_EXT.carteAffichages.loadPeople();
            const kept = await C.filterPoints(all), fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
            const want = all.filter(p => P.by.get(Number(p.person_id))?.g === 2 && fold(`${p.county} ${p.state} ${p.subdivision} ${p.country}`).includes('correze') && Number(p.year) >= 1700 && Number(p.year) <= 1800);
            window.LCNDA_APP.renderSidebar();
            return {n: kept.length, want: want.length, same: kept.length === want.length && kept.every((p, i) => p === want[i]), entry: !!document.querySelector('#sidebar-content [data-map-opt="c:old1"]'), help: document.querySelector('#sidebar-content [data-map-opt="c:old1"]')?.getAttribute('title') || document.querySelector('#sidebar-content [data-map-opt="c:old1"]')?.textContent || ''};
        });
        // sur la vraie carte : « mettre en avant » les jumeaux, puis « filtrer » les morts pour la France
        await ev(() => { localStorage.setItem('genealogie-map-custom-options', JSON.stringify([{id: 'tw', name: 'Jumeaux', icon: '⭐', join: 'and', conds: [{f: 'twin', v: 'yes'}], effect: 'hl', color: '#d9480f', on: true}])); window.LCNDA_APP.renderSidebar(); window.LCNDA_PARTS.drawMap(); });
        await center(45.2675, 1.7711, 9); await sleep(1500); await ev(() => window.LCNDA_PARTS.drawMap()); await sleep(400);
        out.c.hl = await ev(() => document.querySelectorAll('#map-overlay .cop-hl').length);
        await ev(() => { localStorage.setItem('genealogie-map-custom-options', JSON.stringify([{id: 'mpf', name: 'Morts pour la France', icon: '⭐', join: 'and', conds: [{f: 'mpf', v: 'yes'}], effect: 'filter', on: true}])); window.LCNDA_APP.state.mapKeepCenter = true; window.LCNDA_APP.renderSidebar(); window.LCNDA_PARTS.renderMap(); });
        await sleep(1800);
        out.c.mapMpf = [...new Set((await pts()).map(x => x.pid))];
        // rapide : 12 critères à la fois sur tous les points (les données déjà là)
        out.c.perf = await ev(async () => {
            const C = window.LCNDA_EXT.carteOptionsPlus, all = window.__copAll;
            const conds = [{f: 'first', op: 'has', v: 'e'}, {f: 'agedeath', a: '1', b: '120'}, {f: 'month', v: '3'}, {f: 'crisis', v: 'any'}, {f: 'deg', a: '', b: '30'}, {f: 'nsrc', a: '0', b: ''}, {f: 'alt', a: '0', b: ''}, {f: 'radius', a: '500', v: {lat: 45.5, lon: 1.8}}, {f: 'media', v: 'no'}, {f: 'migr', v: 'moved'}, {f: 'bcent', v: '18'}, {f: 'wday', v: '2'}];
            localStorage.setItem('genealogie-map-custom-options', JSON.stringify([{id: 'perf', name: 'Perf', icon: '⭐', join: 'and', conds: conds.reverse(), effect: 'filter', on: true}]));
            await C.filterPoints(all.slice(0, 10)); const t0 = performance.now(); const kept = await C.filterPoints(all); return {ms: performance.now() - t0, n: all.length, kept: kept.length};
        });
        await ev(() => { localStorage.setItem('genealogie-map-custom-options', '[]'); window.LCNDA_APP.state.mapKeepCenter = true; window.LCNDA_APP.renderSidebar(); window.LCNDA_PARTS.renderMap(); }); await sleep(1200);
        // la fenêtre : 6 groupes, « 🔍 Chercher un critère », lieu + km par la liste standard, pas de débordement
        await center(45.6, 1.9, 7);
        await ev(() => window.LCNDA_EXT.carteOptionsPlus.openBuilder(null)); await p.waitForSelector('dialog.cop-dialog[open]'); await sleep(400);
        out.c.ui = await ev(() => { const d = document.querySelector('dialog.cop-dialog'), s = d.querySelector('[data-cf="f"]');
            return {groups: [...s.querySelectorAll('optgroup')].map(g => g.label), n: s.querySelectorAll('option').length, find: !!d.querySelector('[data-cfind]')}; });
        await p.fill('dialog.cop-dialog [data-cfind]', 'âge'); await sleep(200);
        out.c.found = await ev(() => [...document.querySelectorAll('dialog.cop-dialog [data-cpick]')].map(b => b.dataset.cpick));
        await ev(() => document.querySelector('dialog.cop-dialog [data-cpick="agedeath"]')?.click()); await sleep(300);
        out.c.added = await ev(() => [...document.querySelectorAll('dialog.cop-dialog [data-cf="f"]')].map(s => s.value));
        await p.fill('dialog.cop-dialog [data-cfind]', 'rayon'); await p.press('dialog.cop-dialog [data-cfind]', 'Enter'); await sleep(300);
        await ev(() => document.querySelector('dialog.cop-dialog .cop-cond:last-child [data-cf="rplace"]').scrollIntoView({block: 'center'}));
        await p.click('dialog.cop-dialog .cop-cond:last-child [data-cf="rplace"]'); await p.keyboard.type('Tull', {delay: 30});
        try { await p.waitForSelector('.pk-suggest:not([hidden]) .pk-row', {timeout: 8000}); await ev(() => { const r = document.querySelector('.pk-suggest:not([hidden]) .pk-row'); r.dispatchEvent(new MouseEvent('mousedown', {bubbles: true})); r.click(); }); } catch (_) { /* vérifié plus bas */ }
        await sleep(300);
        out.c.box = await ev(() => { const d = document.querySelector('dialog.cop-dialog'), r = d.getBoundingClientRect(); return {right: r.right - window.innerWidth, left: r.left, inner: Math.max(0, ...[...d.querySelectorAll('.cop-cond, .cop-cond *, .cop-found, .cop-add')].map(e => e.getBoundingClientRect().right - r.right)), scroll: d.scrollWidth - d.clientWidth,
            gap: (() => { const l = d.querySelector('.cop-name'); const i = l?.querySelector('input'); return l && i ? i.getBoundingClientRect().top - l.getBoundingClientRect().top : 99; })(), pad: getComputedStyle(d.querySelector('.cop-cond')).paddingLeft}; });
        await ev(() => { const d = document.querySelector('dialog.cop-dialog'), n = d.querySelector('[data-cn]'); n.value = 'Autour de Tulle'; n.dispatchEvent(new Event('input', {bubbles: true}));
            const a = d.querySelectorAll('.cop-cond')[1]?.querySelector('[data-cf="a"]'); if (a) { a.value = '60'; a.dispatchEvent(new Event('input', {bubbles: true})); } });
        await ev(() => document.querySelector('dialog.cop-dialog [data-csave]').click()); await sleep(900);
        out.c.saved = await ev(() => JSON.parse(localStorage.getItem('genealogie-map-custom-options') || '[]')[0]);
        out.c.kioskPriv = await ev(() => { document.body.classList.add('is-kiosk'); const has = window.LCNDA_EXT.carteOptionsPlus.fields().some(f => f[0] === 'priv'); document.body.classList.remove('is-kiosk'); return has; });
        await ev(() => { localStorage.setItem('genealogie-map-custom-options', '[]'); window.LCNDA_APP.renderSidebar(); window.LCNDA_PARTS.renderMap(); }); await sleep(900);

        /* ═════ ⇅ réordonner / cacher ═════ */
        await clean();
        if (narrow) await ev(() => window.LCNDA_PARTS.openMapOptReorder()); else await p.click('#sidebar-content [data-map-opt-reorder]');
        await p.waitForSelector('dialog.dashboard-reorder-dialog[open]');
        out.r = {};
        out.r.rows = await ev(() => document.querySelectorAll('dialog.dashboard-reorder-dialog [data-index]').length);
        await ev(() => { const d = document.querySelector('dialog.dashboard-reorder-dialog'); const row = [...d.querySelectorAll('[data-index]')].find(r => /Relief ombré/.test(r.textContent)); row.querySelector('[data-eye]').click();
            const last = [...d.querySelectorAll('[data-index]')].find(r => /Quadrillage en kilomètres/.test(r.textContent)); const up = last.querySelector('[data-move="-1"], [data-up], button[aria-label*="haut"], button[title*="haut"]'); if (up) up.click(); });
        await sleep(200);
        await ev(() => document.querySelector('dialog.dashboard-reorder-dialog [data-save]').click()); await sleep(600);
        out.r.after = await ev(() => ({relief: !!document.querySelector('#sidebar-content [data-map-opt="copRelief"]'), hidden: JSON.parse(localStorage.getItem('genealogie-map-opt-hidden') || '[]'), order: JSON.parse(localStorage.getItem('genealogie-map-opt-order') || '[]'), opts: [...document.querySelectorAll('#sidebar-content .map-opt-menu [data-map-opt]')].map(b => b.dataset.mapOpt)}));
        out.r.undo = await undoLast(); await sleep(400);
        out.r.undone = await ev(() => ({relief: !!document.querySelector('#sidebar-content [data-map-opt="copRelief"]'), hidden: localStorage.getItem('genealogie-map-opt-hidden')}));
        // 🗂 #map-reorder (en bas de la colonne) : les cartes, et les options
        out.r.footer = await ev(async () => { const b = document.getElementById('map-reorder'); if (!b) return null; b.click(); await new Promise(r => setTimeout(r, 300)); const items = [...document.querySelectorAll('.ui-actmenu button')].map(x => x.textContent.trim());
            const o = [...document.querySelectorAll('.ui-actmenu button')].find(x => /Les options/.test(x.textContent)); o?.click(); await new Promise(r => setTimeout(r, 300)); const dlg = !!document.querySelector('dialog.dashboard-reorder-dialog[open]'); return {items, dlg}; });
        await clean();

        /* ═════ rapidité : tout allumé (sauf les filtres) sur la base « big » ═════ */
        await set({copDist: true, copPcLines: true, copMarLines: true, copGenNum: true, copYear: true, copSize: true, copDeps: true, copKm: true, copVague: true, copVagueV: 'apart'});
        await sleep(1500);
        out.perf = await ev(async () => { const P = window.LCNDA_PARTS, A = window.LCNDA_APP, C = window.LCNDA_EXT.carteOptionsPlus; P.drawMap(); await new Promise(r => setTimeout(r, 400)); const ms = [];
            for (let i = 0; i < 6; i++) { A.state.mapCenter = {lat: 45.6 + i * 0.01, lon: 1.9}; P.drawMap(); await new Promise(r => setTimeout(r, 120)); ms.push(C.state().ms); }
            ms.sort((a, b) => a - b); return {med: ms[3], n: (A.state.mapPoints || []).length, st: C.state()}; });
        out.overflow = await overflow();
        out.subRight = await ev(() => Math.max(0, ...[...document.querySelectorAll('#sidebar-content .cop-sub, #sidebar-content .map-opt, #sidebar-content .map-opt-create')].map(e => e.getBoundingClientRect().right - window.innerWidth)));
        await ev(() => { document.documentElement.dataset.theme = 'dark'; document.body.classList.add('theme-dark', 'dark'); }); await sleep(200);
        out.overflowDark = await overflow();
        out.dark = await ev(() => { const s = document.querySelector('#sidebar-content .cop-sub') || document.querySelector('#sidebar-content .map-opt'); const cs = s ? getComputedStyle(s) : null; return cs ? {color: cs.color} : null; });
        await set({copDist: false, copPcLines: false, copMarLines: false, copGenNum: false, copYear: false, copSize: false, copDeps: false, copKm: false, copVague: false});
        out.body = await ev(() => document.body.innerText);
        out.errs = B.errs.slice();
    } finally { await B.stop(); }

    if (process.env.COP_DEBUG) console.log(JSON.stringify(out, (k, v) => (k === 'body' ? undefined : v)).slice(0, 20000));
    if (process.env.COP_DEBUG && out.c) console.log('COPC ' + JSON.stringify(out.c, (k, v) => (k === 'ev' ? v.length : v)));
    /* ═════ les vérifications ═════ */
    const O = out.o, all = new Set(KEYS);
    t(`[${tag}] « Mode », « Affichage », « Options » se replient (▾ / ▸, nombre quand c'est fermé, gardé)`, () => {
        assert.deepEqual(out.side.secs.map(s => s.k), ['mode', 'disp', 'opts']); assert.deepEqual(out.side.secs.map(s => s.label), ['Mode', 'Affichage', 'Options']);
        assert.ok(out.side.secs.every(s => s.exp === 'true' && s.role === 'button'));
        assert.equal(out.shut.exp, 'false'); assert.ok(out.shut.hidden); assert.match(out.shut.count, /\d/); assert.match(out.shut.after, /\d/); assert.match(out.shut.before, /▸/);
        assert.ok(out.shut.saved.includes('opts'), JSON.stringify(out.shut.saved)); assert.ok(out.shutKept, 'gardé après un nouveau dessin de la colonne');
        assert.equal(out.modeKey.exp, 'false'); assert.ok(out.modeKey.hidden, 'Entrée replie'); assert.ok(out.reopened.opts && out.reopened.mode);
    });
    t(`[${tag}] les 20 options sont dans « Options », « ＋ Créer une option » en bas`, () => { for (const k of KEYS) assert.ok(out.side.opts.includes(k), k); assert.ok(out.side.create); });
    t(`[${tag}] 👪 une personne et sa famille proche (liste standard sous la barre ; ↶ Annuler)`, () => {
        assert.ok(O.closeRows.length > 0, 'la liste'); assert.ok(O.closeWho?.id > 0);
        assert.ok(O.closePts.length > 0 && O.closePts.every(id => O.closeSet.map(Number).includes(id)), JSON.stringify({s: O.closeSet, p: [...new Set(O.closePts)]}));
        assert.ok(O.closeChip.length > 2); assert.match(O.closeToast, /Autour de/);
        for (const id of [1, 4, 5, 10]) assert.ok(O.close1.set.includes(id), `${id} dans ${O.close1.set}`);
        assert.ok(O.close1.pids.length > 0 && O.close1.pids.every(id => O.close1.set.includes(id)), JSON.stringify(O.close1));
        assert.equal(O.closeOff, out.total);
    });
    t(`[${tag}] 🌿 une branche : grand-père paternel (q1), côté du père → Lignée`, () => {
        assert.ok(O.q1.length > 0); assert.ok(O.q1.every(id => O.people[id] === 1), JSON.stringify([...new Set(O.q1)]));
        assert.equal(O.branchF, 'father'); assert.equal(O.branchOff.side, ''); assert.equal(O.branchOff.n, out.total);
    });
    t(`[${tag}] 📚 seulement les événements sourcés`, () => { const s = new Set(O.src.all.map(Number)); assert.ok(O.src.ids.length > 0 && O.src.ids.length < out.total); assert.ok(O.src.ids.every(id => s.has(id))); });
    t(`[${tag}] ♀♂ femmes, puis hommes (le même réglage que Filtrer ▾ → Sexe) — existait déjà`, () => { assert.equal(O.sex.g, 'female'); assert.ok(O.sex.n > 0 && O.sex.n < out.total); assert.equal(O.sexM.g, 'male'); assert.ok(O.sexM.n > 0); assert.equal(O.sexOff, ''); });
    t(`[${tag}] 🔤 un nom (MAZAUD) — existait déjà, joignable depuis Options`, () => { assert.equal(O.surname.s, 'MAZAUD'); assert.deepEqual(O.surname.names, ['MAZAUD']); assert.equal(O.surnameOff, ''); });
    t(`[${tag}] 🪜 générations G2 à G3`, () => { assert.ok(O.gen.length > 0); assert.ok(O.gen.every(id => O.gens[id] >= 2 && O.gens[id] <= 3), JSON.stringify([...new Set(O.gen)].map(id => [id, O.gens[id]]))); for (const id of [4, 5]) assert.ok(O.gen.includes(id), `${id}`); assert.ok(!O.gen.includes(1)); });
    t(`[${tag}] ❔ lieux imprécis : à part (pointillé) puis cachés`, () => { assert.ok(O.vagueApart.n > 0 && O.vagueApart.cls > 0, JSON.stringify(O.vagueApart)); assert.equal(O.vagueHide, 0); });
    t(`[${tag}] 📐 couleur selon la distance (couleurs par UI.colorField, légende)`, () => { assert.ok(O.dist.n > 0 && O.dist.c >= 2, JSON.stringify(O.dist)); if (!narrow) assert.equal(O.dist.slots, 2); assert.match(O.distLegend, /km/); });
    t(`[${tag}] 👶 traits parent → enfant et 💍 traits de mariage`, () => { assert.ok(O.lines.pc > 0, JSON.stringify(O.lines)); assert.ok(O.lines.mm > 0, JSON.stringify(O.lines)); assert.match(O.linesLegend, /Parent → enfant/); assert.match(O.linesLegend, /Mariage/); });
    t(`[${tag}] 🔟 génération et 📅 année sur les points`, () => { assert.ok(O.genNum.some(x => /^G\d+/.test(x)), JSON.stringify(O.genNum)); assert.ok(O.year.some(x => /\d{4}/.test(x)), JSON.stringify(O.year)); });
    t(`[${tag}] ⚫ taille selon le nombre de personnes`, () => assert.ok(O.size.n > 0 && O.size.k >= 2, JSON.stringify(O.size)));
    t(`[${tag}] 👻 points fantômes hors de la période`, () => assert.ok(O.ghost.ghosts > 0 && O.ghost.ghostSrc > 0, JSON.stringify(O.ghost)));
    t(`[${tag}] 🌊 rivières (IGN, Licence Ouverte, lien ↗)`, () => { assert.match(O.rivers.img, /HYDROGRAPHY/); if (!narrow) assert.match(O.rivers.link, /cartes\.gouv\.fr/); });
    t(`[${tag}] ⛰ relief : « pas disponible », jamais allumé, une explication`, () => { assert.match(out.side.relief.cls, /is-unavail/); assert.match(out.side.relief.text, /pas disponible/); assert.equal(O.relief.on, false); assert.match(O.relief.toast, /relief/i); });
    t(`[${tag}] 🗺 départements d'aujourd'hui (livrés, sans Internet ; licence)`, () => { assert.ok(O.deps.st.deps > 10 && O.deps.paths > 10, JSON.stringify(O.deps.st)); if (!narrow) assert.match(O.deps.sub, /Licence Ouverte/); });
    t(`[${tag}] ▦ quadrillage en km`, () => { assert.ok(O.km.grid > 0 && O.km.gridKm > 0, JSON.stringify(O.km)); assert.match(O.kmLegend, /km/); });
    t(`[${tag}] 📋 copier la vue : un lien qui rouvre la même carte`, () => {
        if (!narrow) assert.ok(O.copyMenu.some(x => /Copier le lien/.test(x)) && O.copyMenu.some(x => /Ouvrir une vue copiée/.test(x)), JSON.stringify(O.copyMenu));
        assert.match(O.url, /\?carte-vue=[\w-]+#carte$/);
        assert.equal(O.reopen.z, 9); assert.ok(Math.abs(O.reopen.lat - 45.7) < 0.01); assert.equal(O.reopen.g, 'female'); assert.ok(O.reopen.deps && O.reopen.km); assert.doesNotMatch(O.reopen.url, /carte-vue/);
    });
    t(`[${tag}] ⛶ plein écran (le même bouton que la barre de la carte) — existait déjà`, () => assert.ok(O.full.btn && O.full.n === 1, JSON.stringify(O.full)));
    t(`[${tag}] ＋ Créer une option : conditions, ET / OU, effets, couleur par UI.colorField`, () => {
        for (const f of ['sex', 'surname', 'gen', 'branch', 'period', 'type', 'place', 'dep', 'source', 'living', 'occ', 'label']) assert.ok(out.b.dialog.fields.includes(f), f);
        assert.deepEqual(out.b.dialog.effects, ['filter', 'hl', 'color', 'size', 'label', 'ghost']); assert.ok(out.b.dialog.color);
        assert.ok(out.b.dialog.right <= 1); assert.equal(out.b.dialog.radius, '0px'); assert.notEqual(out.b.dialog.shadow, 'none');
        assert.match(out.b.count, /sur/);
        assert.equal(out.b.saved.length, 1); assert.equal(out.b.saved[0].name, 'Les MAZAUD'); assert.equal(out.b.saved[0].effect, 'filter');
        assert.deepEqual(out.b.names, ['MAZAUD']); assert.ok(out.b.entry && /Les MAZAUD/.test(out.b.entry.text) && out.b.entry.more); assert.match(out.b.toast, /créée/);
    });
    t(`[${tag}] ⋯ ⧉ dupliquer, ✎ modifier (OU, mettre en avant), 🗑 supprimer puis ↶ Annuler`, () => {
        assert.equal(out.b.dup.length, 2); assert.match(out.b.dup[1].name, /copie/);
        assert.deepEqual(out.b.joinOr, ['OU']);
        const e = out.b.edited[1]; assert.equal(e.name, 'Les MAZAUD en avant'); assert.equal(e.effect, 'hl'); assert.equal(e.join, 'or'); assert.equal(e.n, 2);
        assert.ok(out.b.hl > 0, `${out.b.hl}`);
        assert.equal(out.b.afterDel, 1); assert.ok(out.b.undo); assert.equal(out.b.afterUndo, 2);
    });
    const C = out.c, R = C.r, ids = k => R[k].pids, has = (k, ...xs) => xs.every(x => ids(k).includes(x)), not = (k, ...xs) => xs.every(x => !ids(k).includes(x)), only = (k, list) => assert.deepEqual(ids(k), [...list].sort((a, b) => a - b), `${k} : ${JSON.stringify(ids(k).slice(0, 30))}`);
    const tc = (name, fn) => t(`[${tag}] ＋ critère ${name}`, fn);
    tc('prénom (est Pierre)', () => { assert.ok(has('first', 951, 952) && not('first', 950, 953)); assert.ok(R.first.ev.filter(e => !/&/.test(e.first)).every(e => /pierre/i.test(e.first)), JSON.stringify(R.first.ev.slice(0, 5))); });
    tc('nom ou prénom contient (sans accents ni majuscules)', () => { only('anyname', [950, 951, 952]); assert.ok(has('anyname2', 953)); });
    tc('nationalité', () => only('nat', [952]));
    tc('« Mort pour la France »', () => only('mpf', [951]));
    tc('cause du décès contient', () => only('cause', [950]));
    tc('sait signer (oui / non)', () => { assert.ok(has('signY', 953) && not('signY', 952)); only('signN', [952]); });
    tc('fiche confidentielle (propriétaire) — jamais proposée en consultation', () => { only('priv', [953]); assert.equal(C.kioskPriv, false); });
    tc('collatéral, allié, ancêtre', () => { assert.ok(has('relC', 10, 12, 13) && ids('relC').every(x => [10, 12, 13].includes(x)), JSON.stringify(ids('relC'))); assert.ok(has('relA', 11) && not('relA', 10, 12)); assert.ok(ids('relD').length && ids('relD').every(x => [4, 5, 6, 7, 8, 9].includes(x)), JSON.stringify(ids('relD'))); });
    tc('degré de parenté ≤ 2', () => { assert.ok(has('deg', 1, 4, 10) && not('deg', 12, 13, 11, 950), JSON.stringify(ids('deg'))); });
    tc('nombre d’enfants, d’unions', () => { assert.ok(has('nkids', 952, 953, 4) && not('nkids', 950, 1)); assert.ok(has('nunions', 952) && not('nunions', 950)); });
    tc('même prénom qu’un parent, jumeaux, mort avant 5 ans', () => { assert.ok(has('samefirst', 951) && not('samefirst', 950, 952)); only('twin', [950, 951]); only('deadyoung', [950]); });
    tc('mois, saison, jour de la semaine (dates au jour près seulement)', () => {
        assert.ok(R.month.ev.length > 0 && R.month.ev.every(e => /\bmars\b/.test(e.date)), JSON.stringify(R.month.ev.slice(0, 3))); assert.ok(has('month', 950, 951));
        assert.ok(R.season.ev.length > R.month.ev.length && R.season.ev.every(e => /\b(mars|avril|mai)\b/.test(e.date)));
        const M = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'], wd = Number(K_WDAY);
        assert.ok(R.wday.ev.length > 0 && R.wday.ev.every(e => { const m = /^(\d{1,2}) (\S+) (\d{4})$/.exec(e.date); return m && new Date(Date.UTC(Number(m[3]), M.indexOf(m[2]), Number(m[1]))).getUTCDay() === wd; }), JSON.stringify(R.wday.ev.slice(0, 3)));
        assert.ok(has('wday', 950));
    });
    tc('année, décennie, siècle de naissance ; année de décès', () => { only('byear', [950, 951]); assert.ok(has('bdec', 950, 951) && not('bdec', 952, 953)); assert.ok(has('bcent', 950, 952) && not('bcent', 1)); only('dyear', [951]); });
    tc('âge au décès, au premier mariage, au premier enfant', () => { only('agedeath', [950]); assert.ok(has('agedeath2', 952, 951) && not('agedeath2', 950, 953)); assert.ok(has('agemar', 952) && not('agemar', 953)); assert.ok(has('agekid', 952) && not('agekid', 953)); });
    tc('fiche ajoutée / modifiée', () => { only('created', [950]); only('updated', [950]); });
    tc('dans un rayon de 5 km autour de Tulle', () => { assert.ok(R.radius.ev.length > 0 && R.radius.ev.every(e => e.place === 5), JSON.stringify(R.radius.ev.slice(0, 3))); });
    tc('lieu précis, imprécis, position exacte', () => { assert.equal(R.exact.ev.length, 1); assert.deepEqual(R.exact.pids, [951]); assert.ok(R.vague.ev.length > 0 && R.vague.ev.every(e => e.place === 7)); assert.equal(R.town.ev.length + R.vague.ev.length, C.all); });
    tc('né et mort au même lieu / a migré ; distance naissance → décès', () => { assert.ok(has('same', 952, 953, 950) && not('same', 951)); assert.ok(has('moved', 951) && not('moved', 952, 950)); assert.ok(has('bdkm', 951) && not('bdkm', 950, 952)); });
    tc('commune disparue ou renommée, altitude, habitants', () => { assert.ok(R.gone.ev.length > 0 && R.gone.ev.every(e => e.place === 2)); assert.ok(R.alt.ev.length > 0 && R.alt.ev.every(e => e.place === 1)); assert.ok(R.pop.ev.length > 0 && R.pop.ev.every(e => e.place === 5)); });
    tc('nombre de sources, photo, média, mot dans une note', () => { assert.ok(has('nsrc', 952) && not('nsrc', 950)); assert.ok(has('photo', 952) && not('photo', 950)); assert.ok(has('media', 4) && not('media', 950)); only('notes', [1]); });
    tc('dossier militaire, rôle (témoin), panier, enquête, ADN', () => { only('mil', [952]); only('role', [951]); only('basket', [950, 951]); only('basketAny', [950, 951]); assert.ok(has('inv', 1, 952) && not('inv', 950)); only('dna', [952]); });
    tc('pendant une guerre ; vivant pendant la Première Guerre mondiale', () => {
        const wars = [[1793, 1796], [1812, 1815], [1870, 1871], [1914, 1918], [1939, 1945]];
        assert.ok(has('war', 951) && R.war.ev.every(e => wars.some(([a, b]) => e.year >= a && e.year <= b)), JSON.stringify(R.war.ev.filter(e => !wars.some(([a, b]) => e.year >= a && e.year <= b)).slice(0, 3)));
        assert.ok(C.ww1, 'la liste « Le monde autour »'); assert.ok(has('alive', 951) && not('alive', 950, 952, 953), JSON.stringify(ids('alive').filter(x => x > 900)));
    });
    tc('OU entre deux nouveaux critères', () => only('or', [950, 951, 952]));
    tc('une ancienne option se charge et filtre comme avant', () => { assert.ok(C.old.n > 0 && C.old.same, JSON.stringify(C.old)); assert.ok(C.old.entry); });
    tc('sur la carte : « mettre en avant » et « filtrer » avec un nouveau critère', () => { assert.ok(C.hl > 0, `${C.hl}`); assert.deepEqual(C.mapMpf, [951]); });
    tc(`rapide : 12 critères sur ${C.perf?.n} événements < 60 ms`, () => assert.ok(C.perf.ms < 60, JSON.stringify(C.perf)));
    tc('la fenêtre : 6 groupes, 🔍 Chercher un critère, lieu + km (liste standard), rien ne dépasse', () => {
        assert.deepEqual(C.ui.groups, ['Personne', 'Famille', 'Dates', 'Lieux', 'Sources et documents', 'Contexte']); assert.ok(C.ui.n >= 55, `${C.ui.n}`); assert.ok(C.ui.find);
        assert.ok(C.found.includes('agedeath') && C.found.includes('agemar'), JSON.stringify(C.found)); assert.deepEqual(C.added, ['sex', 'agedeath']);
        assert.ok(C.box.right <= 1 && C.box.left >= -1 && C.box.inner <= 1 && C.box.scroll <= 1, JSON.stringify(C.box)); assert.ok(C.box.gap >= 4, JSON.stringify(C.box));
        assert.deepEqual(C.saved?.conds?.map(x => x.f), ['sex', 'agedeath', 'radius']); const rc = C.saved?.conds?.find(x => x.f === 'radius'); assert.ok(rc && Number.isFinite(rc.v?.lat) && /Tulle/.test(rc.v.title), JSON.stringify(C.saved)); assert.ok(C.saved.conds.some(x => x.f === 'agedeath' && x.a === '60'));
    });
    t(`[${tag}] le kiosque : ni « ＋ Créer une option », ni ⋯, ni ⇅`, () => assert.deepEqual(out.b.kiosk, {create: false, more: false, reorder: false}));
    t(`[${tag}] ⇅ réordonner, cacher (↶ Annuler) ; 🗂 #map-reorder propose aussi les options`, () => {
        assert.ok(out.r.rows >= 26, `${out.r.rows}`);
        assert.equal(out.r.after.relief, false); assert.ok(out.r.after.hidden.includes('copRelief')); assert.ok(out.r.after.order.length >= 26);
        assert.ok(out.r.undo); assert.equal(out.r.undone.relief, true);
        if (out.r.footer) { assert.ok(out.r.footer.items.some(x => /Les options/.test(x)) && out.r.footer.items.some(x => /Les cartes/.test(x)), JSON.stringify(out.r.footer.items)); assert.ok(out.r.footer.dlg); }
    });
    t(`[${tag}] rapide : un dessin avec 10 options allumées < 30 ms (${out.perf?.n} événements)`, () => assert.ok(out.perf.med < 30, JSON.stringify(out.perf)));
    t(`[${tag}] pas de défilement de côté (clair et sombre)`, () => { assert.ok(out.overflow <= 1, `${out.overflow}`); assert.ok(out.overflowDark <= 1, `${out.overflowDark}`); assert.ok(out.subRight <= 1, `${out.subRight}`); });
    t(`[${tag}] jamais « Personne #… »`, () => assert.doesNotMatch(out.body, /Personne #\d/));
    t(`[${tag}] aucune erreur JS`, () => assert.deepEqual(out.errs, []));
    void all;
}

(async () => {
    const only = process.argv.includes('--narrow') ? [{width: 390, height: 844}] : process.argv.includes('--wide') ? [{width: 1440, height: 900}] : [{width: 1440, height: 900}, {width: 390, height: 844}];
    for (const vp of only) {
        try { await run(vp); } catch (e) { results.push(['ÉCHEC', `${vp.width} px : arrêt`, e.stack || e.message]); }
    }
    for (const [s, n, m] of results) console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? `\n    ${m}` : ''}`);
    const bad = results.filter(r => r[0] !== 'ok').length;
    console.log(bad ? `\n${bad} échec(s) sur ${results.length}` : `\nTout est bon (${results.length} vérifications)`);
    process.exit(bad ? 1 : 0);
})();
