#!/usr/bin/env node
/* 🔁 Noms en double : un même nom (attribut, classe, identifiant) posé sur deux éléments de sortes différentes, et un
 * querySelector qui prend le mauvais. Le bug d'origine : dans « Hier / aujourd'hui » (heritage-tresors-lieux.js), le menu
 * <select data-cu-now> et le calque de carte <div data-cu-now> : querySelector('[data-cu-now]') renvoyait le menu, les tuiles
 * de carte s'écrivaient dedans, le menu paraissait vide.
 *
 * La détection se fait PENDANT l'utilisation, dans la page (une recherche dans les sources ne voit pas les gabarits faits en
 * plusieurs morceaux, ni deux copies d'une même fenêtre à l'écran) :
 *  - Element.prototype.querySelector et Document.prototype.querySelector sont enrobés avant le chargement ; pour un sélecteur
 *    simple ([data-x], [data-x="v"], #id, .cls), si la même portée a au moins 2 éléments qui correspondent et qu'ils ne sont
 *    pas de la même balise, on note : le sélecteur, les balises (la prise en premier), la pile d'appel (fichier:ligne) ;
 *  - les identifiants en double dans le document, seulement ceux apparus pendant le parcours.
 * Le parcours : tous les onglets du haut, chaque trésor (LCNDA_EXT.tresorFeatures), chaque section de Réglages, chaque liste,
 * la fiche d'une personne ; dans chacun, les entrées de la colonne de gauche (les sous-onglets de Successions, Données,
 * Documents, Réglages…) et les onglets de la page ; les fonctions exposées qui ouvrent une fenêtre (la méthode de
 * test-rien-de-colle-3.js : open…, show…, …Dialog…) et, dans chaque écran, les boutons qui ouvrent ; dans chaque fenêtre
 * ouverte, ses onglets ; les diagrammes (un par sorte) et le Studio d'animation.
 * Le test échoue pour tout cas nouveau hors de la liste blanche (ci-dessous, chaque entrée avec sa raison).
 *   node tests/test-noms-en-double.js
 *   DUP_FAST=1      moins de clics (pour essayer vite) ; DUP_REPORT=<fichier> : tout le détail en JSON
 * Base : tests/tresors-seed.php (la fiche ouverte est la personne de départ, ID.jean). */
'use strict';
const fs = require('fs');
const os = require('os');
const net = require('net');
const path = require('path');
const {spawn, spawnSync} = require('child_process');
const {settle} = require('./test-rien-de-colle.js');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const root = path.join(__dirname, '..');

/* la base d'essai (tests/tresors-seed.php : quatre générations, lieux, dates, portraits) et le serveur PHP ; un serveur arrêté
 * de l'extérieur (d'autres essais tournent en même temps) est relancé, sur un autre port s'il le faut */
async function startServer() {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ndbl-')); fs.mkdirSync(path.join(tmp, 'media'));
    const php = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(php, [...phpRuntimeArgs(php), path.join(__dirname, 'tresors-seed.php')], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const q = spawnSync(php, [...phpRuntimeArgs(php), '-r', "require 'lib/paths.php'; require 'lib/bootstrap.php'; echo (int) db()->query(\"SELECT id FROM persons ORDER BY is_start DESC, id LIMIT 1\")->fetchColumn();"], {cwd: root, encoding: 'utf8', env});
    // une copie de la base : un ménage de /tmp fait par un autre essai en parallèle ne nous laisse pas sans base
    const dbFile = path.join(tmp, 'genealogy.sqlite'), dbCopy = fs.readFileSync(dbFile);
    const ID = {jean: +q.stdout.trim().split('\n').pop()}; if (!ID.jean) throw new Error('aucune fiche de départ : ' + q.stderr + q.stdout);
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const S = {ID, base: '', proc: null, stopped: false};
    const up = async () => { for (let i = 0; i < 150; i++) { try { await fetch(S.base + 'api.php?action=kiosk_state'); return true; } catch (_) { await new Promise(r => setTimeout(r, 100)); } } return false; };
    const serve = async newPort => {
        try { S.proc?.kill(); } catch (_) {}
        if (newPort || !S.base) S.base = `http://127.0.0.1:${await freePort()}/`;
        const port = new URL(S.base).port;
        S.proc = spawn(php, [...phpRuntimeArgs(php), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
        return up();
    };
    let reviving = null;
    S.revive = async (force = false) => {
        if (S.stopped) return; if (reviving) return reviving;
        if (!fs.existsSync(dbFile)) { fs.mkdirSync(path.join(tmp, 'media'), {recursive: true}); fs.writeFileSync(dbFile, dbCopy); console.log('  (la base d’essai avait disparu : remise)'); }
        // les 4 équipiers du serveur PHP tués de l'extérieur (il reste seul, tout passe à la file) : relancé aussi
        const kids = () => { try { return fs.readdirSync('/proc').filter(d => /^\d+$/.test(d)).filter(d => { try { return fs.readFileSync(`/proc/${d}/stat`, 'utf8').split(') ')[1].split(' ')[1] === String(S.proc.pid); } catch (_) { return false; } }).length; } catch (_) { return 4; } };
        if (!force && S.proc && fs.existsSync('/proc') && kids() === 0) force = true;
        if (!force) { try { await fetch(S.base + 'api.php?action=kiosk_state'); return; } catch (_) {} }
        reviving = (async () => { if (!(await serve(false))) await serve(true); })().finally(() => { reviving = null; });
        return reviving;
    };
    S.stop = async () => { S.stopped = true; try { S.proc?.kill(); } catch (_) {} fs.rmSync(tmp, {recursive: true, force: true}); };
    if (!(await serve(true))) throw new Error('le serveur PHP ne démarre pas');
    return S;
}

/* ═════════ La liste blanche : sans danger, vérifié à la main ═════════
 * clé : le sélecteur et le fichier qui appelle querySelector (la ligne bouge, le fichier non) ; pour un identifiant en double :
 * 'id:<identifiant>'. */
const SAFE = {
    // la ligne d'un bouton de barre d'outils : on cherche « un titre, n'importe lequel » sous le bouton (<button title> ou <summary title>) pour le nommer
    '[title]|assets/js/heritage-studio.js': 'n’importe quel élément titré convient : c’est le texte d’aide du bouton qu’on veut',
    // « Tout ce qui le concerne » : le <h2 data-ts-title> de l'en-tête vient avant le <div data-ts-title> du corps (où le titre est rangé) ;
    // querySelector prend toujours le <h2>, le bon
    '[data-ts-title]|assets/js/heritage-tout-sur.js': 'le <h2> de l’en-tête est toujours le premier : c’est lui qu’on remplit',
    // « 🎨 Refaire le dessin » : « y a-t-il au moins un morceau repérable dans l'image ? », l'élément trouvé n'est jamais utilisé
    '[data-rk]|assets/js/heritage-diagram-refaire.js': 'on demande seulement s’il y en a un : lequel n’a pas d’importance',
};

/* ═════════ Dans la page, avant tout le reste ═════════ */
const INIT = () => {
    if (window.__dupOn) return; window.__dupOn = 1;
    const hits = window.__dupHits = []; const seen = new Set(); const last = new Map();
    window.__dupCtx = 'chargement';
    const SIMPLE = /^(?:\[[\w-]+(?:=(?:"[^"]*"|'[^']*'|[\w-]+))?\]|#[\w-]+|\.[\w-]+)$/;
    const eqsa = Element.prototype.querySelectorAll, dqsa = Document.prototype.querySelectorAll;
    const FIELD = /^(INPUT|SELECT|TEXTAREA)$/;
    const frames = () => String(new Error().stack || '').split('\n').map(l => l.match(/\/(assets\/js\/[\w.-]+\.js|[\w.-]+\.php)(?:\?[^:]*)?:(\d+):\d+/)).filter(Boolean).map(m => m[1] + ':' + m[2]);
    const wrap = (proto, qsa) => {
        const orig = proto.querySelector;
        proto.querySelector = function (sel) {
            const r = orig.call(this, sel);
            try {
                // le même sélecteur vérifié au plus une fois toutes les 250 ms (une boucle qui le redemande mille fois ne ralentit pas tout)
                if (r && typeof sel === 'string' && SIMPLE.test(sel) && !(last.get(sel) > performance.now() - 250) && last.set(sel, performance.now())) {
                    const all = qsa.call(this, sel);
                    if (all.length >= 2) {
                        const tags = new Set(); let field = false, other = false;
                        for (const e of all) { tags.add(e.tagName); if (FIELD.test(e.tagName)) field = true; else other = true; }
                        if (tags.size > 1 || (field && other)) {
                            const fr = frames(); const key = sel + '|' + (fr[0] || '?');
                            if (!seen.has(key)) {
                                seen.add(key);
                                hits.push({sel, prise: r.tagName.toLowerCase(), balises: [...all].slice(0, 6).map(e => e.tagName.toLowerCase() + (e === r ? '*' : '')), n: all.length, pile: fr.slice(0, 5), ctx: window.__dupCtx, portee: this.nodeType === 9 ? 'document' : (this.tagName || '').toLowerCase() + (this.className && typeof this.className === 'string' ? '.' + this.className.trim().split(/\s+/)[0] : '')});
                            }
                        }
                    }
                }
            } catch (_) {}
            return r;
        };
    };
    wrap(Element.prototype, eqsa); wrap(Document.prototype, dqsa);
    window.__dupIds = () => { const c = new Map(); for (const e of dqsa.call(document, '[id]')) { const id = e.id; if (id) c.set(id, (c.get(id) || 0) + 1); } return [...c].filter(([, n]) => n > 1).map(([id]) => id); };
    window.print = () => {}; window.open = () => null;
    try { localStorage.setItem('genealogie-premier-vu', '1'); } catch (_) {}
};

// une page qui plante pendant qu'une requête est interceptée fait parfois lever à Playwright une erreur interne hors de toute
// promesse (« Invalid InterceptionId ») : notée, le parcours continue (la page sera remplacée)
process.on('uncaughtException', e => { if (/InterceptionId|Target closed|has been closed|crashed/i.test(String(e && e.message))) { console.log('  (erreur interne de Playwright, ignorée : ' + String(e.message).slice(0, 80) + ')'); return; } console.error(e); process.exit(1); });
(async () => {
    const T0 = Date.now(); const sec = () => Math.round((Date.now() - T0) / 1000) + ' s';
    const PW = (() => { try { return require('playwright'); } catch (_) { return require('/opt/node22/lib/node_modules/playwright'); } })();
    const FAST = !!process.env.DUP_FAST, PH = process.env.DUP_PHASES || 'ecrans,fonctions,diagrammes', CTXRX = process.env.DUP_CTX ? new RegExp(process.env.DUP_CTX) : null, WORKERS = +process.env.DUP_WORKERS || 4;
    let fails = 0;
    const t = (name, ok, detail = '') => { if (ok) console.log('✓ ' + name); else { fails++; console.log('✗ ' + name + (detail ? '\n  ' + detail.split('\n').join('\n  ') : '')); } };
    const S = await startServer(); const {ID} = S; const owned = new Set();
    const closedErr = e => /has been closed|Target closed|browser has disconnected|ERR_CONNECTION_REFUSED|ECONNREFUSED|Failed to fetch|crashed|Execution context was destroyed|navigat|Timeout \d+ms exceeded/i.test(String(e && e.message || e));

    /* ── ce qui est trouvé (toutes pages confondues) ── */
    const hits = new Map(); const newIds = new Map(); let screens = 0, windows = 0;
    const harvest = async p => {
        const r = await Promise.race([p.evaluate(() => { const h = window.__dupHits.splice(0); const ids = window.__dupIds(); return {h, ids}; }).catch(() => null), new Promise(res => setTimeout(() => res(null), 15000))]);
        if (!r) return;
        for (const h of r.h) { const k = h.sel + '|' + (h.pile[0] || '?').replace(/:\d+$/, ''); if (!hits.has(k)) hits.set(k, h); }
        for (const id of r.ids) if (!p.baseIds.has(id) && !newIds.has(id)) newIds.set(id, await Promise.race([p.evaluate(() => window.__dupCtx).catch(() => '?'), new Promise(res => setTimeout(() => res('?'), 5000))]));
    };
    const dump = () => fs.writeFileSync(process.env.DUP_REPORT, JSON.stringify({screens, windows, hits: [...hits.entries()].map(([k, h]) => ({k, ...h})), ids: [...newIds].map(([id, ctx]) => ({id, ctx}))}, null, 1));
    const setCtx = (p, c) => p.evaluate(c => { window.__dupCtx = c; }, c).catch(() => {});

    /* le navigateur tué de l'extérieur (d'autres essais tournent en même temps) : on en relance un, autant qu'il faut */
    const launch = async () => { for (let k = 0; ; k++) { try { const b = await PW.chromium.launch(); if (b.isConnected()) return b; } catch (e) { if (k >= 30) throw e; } await new Promise(r => setTimeout(r, 1000 + 200 * k)); } };
    /* chaque équipier a son navigateur à lui (w.b) : un navigateur relancé par l'un ne coupe pas les autres */
    const page = async (w, width = 1440) => {
        for (let k = 0; ; k++) {
            try {
                await S.revive(); if (!w.b || !w.b.isConnected()) { w.b = await launch(); owned.add(w.b); }
                const ctx = await w.b.newContext({viewport: {width, height: 900}});
                await ctx.addInitScript(INIT);
                await ctx.addInitScript(`(() => { if (window.__glueTrack) return; window.__glueTrack = 1; window.__glueFetches = 0; const f = window.fetch; window.fetch = function (...a) { window.__glueFetches++; return f.apply(this, a).finally(() => { window.__glueFetches--; }); }; })();`);
                await ctx.route(u => !u.toString().startsWith(S.base), rt => rt.abort());
                const p = await ctx.newPage(); p.setDefaultTimeout(20000);
                p.on('crash', () => { if (process.env.DUP_VERBOSE) console.log(`  (la page a planté : ${p.__ctx || 'au chargement'})`); });
                p.on('dialog', d => d.dismiss().catch(() => {})); p.on('download', d => d.cancel().catch(() => {}));
                ctx.on('page', pp => { if (pp !== p) pp.close().catch(() => {}); });
                await p.goto(S.base + '#dashboard', {timeout: 180000, waitUntil: 'domcontentloaded'}); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_APP.defaultMaintenanceTabs, null, {timeout: 180000});
                await settle(p, 6000);
                // les identifiants déjà en double au chargement : pas comptés (seulement les nouveaux)
                p.baseIds = new Set(await p.evaluate(() => window.__dupIds()));
                await harvest(p);
                return p;
            } catch (e) {
                if (process.env.DUP_VERBOSE) console.log(`  (page non prête, essai ${k + 1} : ${String(e && e.message || e).split('\n')[0].slice(0, 140)} ; serveur : ${await fetch(S.base + 'api.php?action=kiosk_state').then(r => r.status, x => x.message)} ; navigateur : ${w.b?.isConnected()})`);
                if (k >= 20) throw e; await new Promise(r => setTimeout(r, 1000 + 300 * k));
                // le navigateur fermé (par un autre essai lancé en parallèle) ou qui ne répond plus : on en relance un
                if (!w.b.isConnected() || k % 2 === 1) { await w.b.close().catch(() => {}); w.b = await launch(); owned.add(w.b); }
                await S.revive(k % 3 === 2);
            }
        }
    };
    const quiet = (p, ms = 2500) => settle(p, ms).catch(() => {});
    const pool = async (tasks, fn) => {
        let next = 0;
        await Promise.all(Array.from({length: Math.min(WORKERS, tasks.length)}, async () => {
            const w = {b: null}; let p = await page(w), n = 0;
            while (next < tasks.length) {
                const task = tasks[next++]; const t1 = Date.now();
                // un bouton essayé juste avant a pu recharger l'app (« Revoir l'accueil »…) : on attend qu'elle soit revenue, sinon les écrans suivants étaient sautés
                await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_APP.defaultMaintenanceTabs && window.__dupIds, null, {timeout: 60000}).catch(() => {});
                for (let k = 0; k < 3; k++) {
                    // une page qui ne répond plus (un evaluate sans fin) : abandonnée au bout de 5 minutes, on repart d'une page neuve (sans refaire la tâche)
                    try { let tm; await Promise.race([fn(p, task), new Promise((_, no) => { tm = setTimeout(() => no(new Error('DÉLAI : plus de réponse en 5 minutes')), 300000); })]).finally(() => clearTimeout(tm)); await harvest(p); break; }
                    catch (e) { await harvest(p).catch(() => {}); if (/^DÉLAI/.test(e.message)) { console.log(`  ! ${JSON.stringify(task).slice(0, 80)} : ${e.message}`); await p.context().close().catch(() => {}); p = await page(w); break; } if (!closedErr(e)) { console.log(`  ! ${JSON.stringify(task).slice(0, 80)} : ${String(e.message).split('\n')[0]}`); break; } await p.context().close().catch(() => {}); p = await page(w); }
                }
                if (process.env.DUP_REPORT) dump();
                if (process.env.DUP_VERBOSE) console.log(`    ${JSON.stringify(task).slice(0, 70)} ${Date.now() - t1} ms (${sec()})`);
                if (++n % 30 === 0) { await harvest(p); await p.context().close().catch(() => {}); p = await page(w); }
            }
            await harvest(p); await p.context().close().catch(() => {}); await w.b?.close().catch(() => {});
        }));
    };

    /* ── les fenêtres ouvertes, les fermer ── */
    const openWins = p => p.evaluate(() => {
        const vis = el => (!el.checkVisibility || el.checkVisibility({checkVisibilityCSS: true})) && el.getBoundingClientRect().width >= 100;
        const list = [...document.querySelectorAll('dialog[open]')].filter(vis);
        for (const el of document.querySelectorAll('[role=dialog], [aria-modal="true"]')) if (!el.closest('dialog') && !el.closest('#workspace') && vis(el) && !list.some(d => d.contains(el) || el.contains(d))) list.push(el);
        window.__dk = window.__dk || 0;
        return list.map(el => { if (!el.dataset.dupWin) el.dataset.dupWin = String(++window.__dk); return el.dataset.dupWin; });
    }).catch(() => []);
    const closeAll = async p => {
        await p.keyboard.press('Escape').catch(() => {});
        await p.evaluate(() => {
            for (const d of document.querySelectorAll('dialog[open]')) { try { d.close(); } catch (_) {} }
            for (const el of document.querySelectorAll('[data-dup-win]')) { if (el.tagName === 'DIALOG') continue; if (el.closest('#workspace')) el.hidden = true; else el.remove(); }
            document.querySelectorAll('.modal-backdrop, .ui-menu, .ui-actmenu, [role=menu]:not(#workspace [role=menu]), .ui-colorbox').forEach(m => m.remove());
        }).catch(() => {});
    };
    const waitWin = async (p, before, ms) => { const t1 = Date.now(); while (Date.now() - t1 < ms) { const nw = (await openWins(p)).filter(k => !before.has(k)); if (nw.length) return nw; await new Promise(r => setTimeout(r, 60)); } return []; };

    const DANGER = /supprim|effac|vider|réinitialis|remettre|reset|retir|enlever|oubli|déconnect|quitter|verrou|🔒|fusionn|restaur|remplac|écraser|imprim|🖨|télécharg|envoyer|publier|synchron|mettre à jour|installer|désinstall|fermer|^×$|^✕$|plein écran|⛶|sauvegard|enregistr|valider|appliquer|démarrer|lancer|jouer|▶|annuler|↶|↷|rétabl|déplacer|⇅|copier|coller|tout cocher|stop|arrêter|actualiser|recharger|↻|⟳|mode simple|diaporama|visite guidée|^tour|calculer|vérifier tout|tout vérifier|tout télécharger|import|charger|ouvrir un fichier|choisir un fichier|📂/i;
    const OPENY = /…|\.\.\.|⚙|réglage|personnalis|ajouter|nouve|modifier|choisir|export|aide|\?|organis|＋|^\+|à propos|voir|détail|options|filtr|colonnes|paramètr|⋯|ouvrir|éditer|créer|comparer|chercher|📝|✏|🎨|📤|ℹ|💡/i;
    /* les onglets d'une portée (la page, ou une fenêtre) : cliqués l'un après l'autre */
    const TABSEL = '[role=tab], nav.segmented > button, .segmented > button, [class*="tabs"] > button, [data-dg-tab]';
    const clickTabs = async (p, scope, max) => {
        const n = await p.evaluate(([scope, TABSEL]) => { const S = document.querySelector(scope); if (!S) return 0; const l = [...S.querySelectorAll(TABSEL)].filter(b => b.getBoundingClientRect().width > 0 && !b.disabled); l.forEach((b, i) => { b.dataset.dupTab = String(i); }); return l.length; }, [scope, TABSEL]).catch(() => 0);
        for (let i = 0; i < Math.min(n, max) && !(p.__until < Date.now()); i++) {
            const label = await p.evaluate(([scope, i, D]) => { const b = document.querySelector(`${scope} [data-dup-tab="${i}"]`); if (!b) return null; const txt = (b.textContent || b.title || '').trim().slice(0, 40); if (new RegExp(D, 'i').test(txt)) return null; try { b.click(); } catch (_) {} return txt; }, [scope, i, DANGER.source]).catch(() => null);
            if (label === null) continue;
            await quiet(p, 800);
        }
    };
    /* le contexte (un écran de l'app) */
    const gotoCtx = async (p, c) => {
        await closeAll(p); await setCtx(p, c.label);
        await p.evaluate(async ([c, ID]) => {
            const A = window.LCNDA_APP, E = window.LCNDA_EXT;
            const wait = pr => Promise.race([pr, new Promise(r => setTimeout(r, 5000))]);
            if (c.t === 'module') await wait(A.setModule(c.m));
            else if (c.t === 'reglages') { A.state.maintenanceTab = c.m; await wait(A.setModule('maintenance')); }
            else if (c.t === 'liste') { A.state.listType = c.m; await wait(A.setModule('listes')); }
            else if (c.t === 'fiche') await wait(A.openPersonById(ID.jean));
            else if (c.t === 'tresor') { try { localStorage.setItem('genealogie-menu-tresors', '1'); A.applyMenuOrder?.(); } catch (_) {} await wait(A.setModule('tresors')); await wait(E.tresors.open(c.m)); }
        }, [c, ID]);
        await quiet(p, 3000);
    };
    const ctxState = p => p.evaluate(() => { const s = window.LCNDA_APP.state; return [s.module, s.maintenanceTab, s.listType, s.currentPerson?.person?.id].join('/'); }).catch(() => '');
    const BTNSEL = '#workspace button, #workspace a.button, #workspace [role=button], #workspace summary';
    const markButtons = p => p.evaluate(([DANGER, OPENY, SEL]) => {
        const D = new RegExp(DANGER, 'i'), O = new RegExp(OPENY, 'i');
        const all = [...document.querySelectorAll(SEL)].filter(b => !b.disabled && b.getBoundingClientRect().width > 0);
        const counts = new Map(); const out = [];
        for (const b of all) {
            const txt = (b.textContent || b.title || b.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60);
            const full = txt + ' ' + (b.title || '') + ' ' + (b.getAttribute('aria-label') || '');
            const i = counts.get(txt) || 0; counts.set(txt, i + 1);
            if (!txt || D.test(full) || b.closest('[role=tablist], .segmented, nav, .side-menu, .leaflet-container, .maplibregl-map') || b.matches('[role=tab], [type=submit]')) continue;
            if (b.tagName === 'A' && /^(https?:|mailto:)/.test(b.getAttribute('href') || '')) continue;
            out.push({txt, i, tier: O.test(full) ? 1 : 2});
        }
        return out;
    }, [DANGER.source, OPENY.source, BTNSEL]).catch(() => []);
    const clickBtn = (p, b) => p.evaluate(([sel, txt, i]) => { const x = [...document.querySelectorAll(sel)].filter(y => (y.textContent || y.title || y.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 60) === txt)[i]; if (!x) return false; try { x.click(); } catch (_) {} return true; }, [BTNSEL, b.txt, b.i]).catch(() => false);
    /* une fenêtre qui vient de s'ouvrir : ses onglets, puis fermée */
    const visitWins = async (p, keys, label) => {
        for (const k of keys) { windows++; await setCtx(p, label); await quiet(p, 2500); await clickTabs(p, `[data-dup-win="${k}"]`, FAST ? 3 : 10); }
        await harvest(p); await closeAll(p);
    };

    try {
        const w0 = {b: null}; const p0 = await page(w0);
        /* le témoin : le bug d'origine refait à la main (un <select data-x> et un <div data-x>) est bien vu */
        const tem = await p0.evaluate(() => {
            const h = document.createElement('div'); h.innerHTML = '<select data-dup-temoin></select><div data-dup-temoin></div><p id="dup-t1"></p>'; document.body.append(h);
            h.querySelector('[data-dup-temoin]'); h.querySelector('#dup-t1');
            const got = window.__dupHits.filter(x => x.sel === '[data-dup-temoin]'); window.__dupHits.splice(0); h.remove();
            return got.length === 1 && got[0].prise === 'select' && got[0].balises.join() === 'select*,div';
        });
        t('le détecteur voit le bug d’origine refait à la main (<select data-x> et <div data-x>, querySelector(\'[data-x]\') prend le menu)', tem);
        const meta = await p0.evaluate(() => ({
            mods: [...new Set([...document.querySelectorAll('.main-nav [data-module], [data-module]')].map(b => b.dataset.module).filter(Boolean))],
            tabs: window.LCNDA_APP.defaultMaintenanceTabs.map(t => t[0]),
            lists: (window.LCNDA_APP.defaultListTypes || []).map(t => t[0]),
            tresors: (window.LCNDA_EXT.tresorFeatures || []).map(f => f.key).filter(Boolean),
            kinds: (() => { try { return [...new Set((window.LCNDA_EXT.diagramsInternals?.TEMPLATES?.() || []).map(x => x.kind).filter(Boolean))]; } catch (_) { return []; } })(),
        }));
        await p0.context().close().catch(() => {});
        console.log(`  (onglets : ${meta.mods.length}, Réglages : ${meta.tabs.length}, listes : ${meta.lists.length}, trésors : ${meta.tresors.length}, sortes de diagrammes : ${meta.kinds.length})`);

        /* ═══ 1. les écrans : chaque contexte, ses entrées de la colonne de gauche, ses onglets, ses boutons qui ouvrent ═══ */
        const ctxs = [{t: 'fiche', label: 'fiche de la personne de départ'}, ...meta.mods.map(m => ({t: 'module', m, label: 'onglet ' + m})), ...meta.tabs.map(m => ({t: 'reglages', m, label: 'Réglages → ' + m})),
            ...meta.lists.map(m => ({t: 'liste', m, label: 'Listes → ' + m})), ...meta.tresors.map(m => ({t: 'tresor', m, label: 'Trésors → ' + m}))];
        const clickedTxt = new Map();
        await pool(!PH.includes('ecrans') ? [] : CTXRX ? ctxs.filter(c => CTXRX.test(c.label)) : ctxs, async (p, c) => {
            // le temps de chaque écran est compté (la machine peut être lente) : passé ce temps, on va au suivant
            p.__until = Date.now() + (FAST ? 20000 : c.t === 'module' || c.t === 'fiche' ? 120000 : c.t === 'liste' ? 12000 : 35000);
            await gotoCtx(p, c); screens++;
            const st0 = await ctxState(p);
            await clickTabs(p, '#workspace', FAST ? 4 : c.t === 'liste' ? 3 : 12); await harvest(p);
            // la colonne de gauche des onglets du haut (sous-onglets de Successions, Données, Documents, Réglages…)
            if (c.t === 'module') {
                const n = await p.evaluate(() => { const l = [...document.querySelectorAll('#sidebar-content .side-menu-item, #sidebar-content [data-side-value]')].filter(b => b.getBoundingClientRect().width > 0); l.forEach((b, i) => { b.dataset.dupSide = String(i); }); return l.length; }).catch(() => 0);
                for (let i = 0; i < Math.min(n, FAST ? 5 : 40) && p.__until > Date.now() + 30000; i++) {
                    const lab = await p.evaluate(i => { const b = document.querySelector(`[data-dup-side="${i}"]`); if (!b) return null; const l = (b.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40); window.__dupCtx += ' → ' + l; try { b.click(); } catch (_) {} return l; }, i).catch(() => null);
                    if (lab === null) continue;
                    screens++; await quiet(p, 1500); await clickTabs(p, '#workspace', FAST ? 2 : 6); await harvest(p);
                    await setCtx(p, c.label);
                }
                if ((await ctxState(p)) !== st0) await gotoCtx(p, c);
            }
            const budget = FAST ? (c.t === 'liste' ? 0 : 4) : c.t === 'liste' ? 1 : c.t === 'reglages' || c.t === 'tresor' ? 8 : 20;
            let btns = (await markButtons(p)).filter(b => (clickedTxt.get(b.txt) || 0) < (b.tier === 1 ? 3 : 1)).sort((a, b) => a.tier - b.tier).slice(0, budget);
            for (const b of btns) {
                if (p.__until < Date.now()) break;
                clickedTxt.set(b.txt, (clickedTxt.get(b.txt) || 0) + 1);
                await setCtx(p, c.label + ' → « ' + b.txt + ' »');
                const before = new Set(await openWins(p));
                if (!(await clickBtn(p, b))) continue;
                const nw = await waitWin(p, before, 700);
                await quiet(p, 1500);
                if (nw.length) await visitWins(p, nw, c.label + ' → « ' + b.txt + ' »'); else await harvest(p);
                await closeAll(p);
                if ((await ctxState(p)) !== st0) await gotoCtx(p, c);
            }
        });
        console.log(`  (écrans parcourus : ${screens}, fenêtres : ${windows}, ${sec()})`);

        /* ═══ 2. les fonctions exposées qui ouvrent une fenêtre (fiche personne, nouvelle personne, nouvel animal, cadres, fonds, formes,
         *       organiser les onglets…) : appelées sans rien, puis avec une fiche ═══ */
        const p1 = await page(w0);
        const fns = await p1.evaluate(() => {
            const out = []; const seen = new Set();
            const BAD = /delete|remove|reset|clear|purge|wipe|lock|verrou|logout|sync|publish|restore|install|upload|download|print|share|send|merge|fusion|close|hide|bind|render|html|Html|toggle|apply|^set[A-Z]|save|start|stop|play|tour|visite|reload|refresh/;
            const walk = (o, pre, depth) => {
                if (!o || depth > 2 || seen.has(o)) return; seen.add(o);
                for (const k of Object.keys(o)) {
                    let v; try { v = o[k]; } catch (_) { continue; }
                    if (typeof v === 'function') { if (/^(open|show|edit|pick|choose|ask)|Dialog|Settings|Reglages|Editor$|Picker$|About$/.test(k) && !BAD.test(k)) out.push(pre + k); }
                    else if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Node) && depth < 2) walk(v, pre + k + '.', depth + 1);
                }
            };
            walk(window.LCNDA_EXT, 'LCNDA_EXT.', 0); walk(window.LCNDA_APP, 'LCNDA_APP.', 1); walk(window.LCNDA_UI, 'LCNDA_UI.', 1);
            return out;
        });
        await p1.context().close().catch(() => {});
        await pool(!PH.includes('fonctions') ? [] : (CTXRX ? fns.filter(f => CTXRX.test(f)) : FAST ? fns.slice(0, 40) : fns), async (p, fn) => {
            for (const args of [[], [ID.jean]]) {
                const label = fn + '(' + args.join(',') + ')';
                await setCtx(p, label);
                const before = new Set(await openWins(p));
                const err = await p.evaluate(([fn, args]) => {
                    let o = window, owner = window; for (const k of fn.split('.')) { owner = o; o = o?.[k]; }
                    if (typeof o !== 'function') return 'pas une fonction';
                    try { const r = o.apply(owner, args); if (r && typeof r.catch === 'function') r.catch(() => {}); return ''; } catch (e) { return String(e && e.message || e).slice(0, 120); }
                }, [fn, args]);
                const nw = await waitWin(p, before, args.length ? 500 : 800);
                if (nw.length) await visitWins(p, nw, label); else { await harvest(p); await closeAll(p); }
                if (nw.length || /pas une fonction/.test(err)) break;
            }
        });
        console.log(`  (fonctions essayées : ${fns.length}, fenêtres : ${windows}, ${sec()})`);

        /* ═══ 3. les diagrammes (un par sorte, chaque onglet de l'éditeur) et le Studio d'animation ═══ */
        const studio = ['grandfilm', 'line', 'migrations'];
        const dtasks = [...(FAST ? meta.kinds.slice(0, 5) : meta.kinds).map(k => ({k})), ...studio.map(s => ({s}))];
        await pool(!PH.includes('diagrammes') ? [] : dtasks, async (p, d) => {
            const label = d.k ? 'diagramme ' + d.k : 'Studio ' + d.s;
            await closeAll(p); await setCtx(p, label);
            const before = new Set(await openWins(p));
            await p.evaluate(d => { const E = window.LCNDA_EXT; try { if (d.k) E.openDiagramEditor(null, {kind: d.k}); else E.openAnimStudio?.({template: d.s}); } catch (_) {} }, d);
            const nw = await waitWin(p, before, 4000);
            if (nw.length) await visitWins(p, nw, label);
            await p.evaluate(() => document.querySelectorAll('.h-dg-dlg, .an-dlg').forEach(d => { try { d.close(); } catch (_) {} d.remove(); })).catch(() => {});
        });
        console.log(`  (diagrammes et Studio : ${dtasks.length}, fenêtres : ${windows}, ${sec()})`);

        /* ═══ le bilan ═══ */
        const all = [...hits.entries()].map(([k, h]) => ({k, ...h}));
        const bad = all.filter(h => !SAFE[h.k]);
        const ids = [...newIds].map(([id, ctx]) => ({id, ctx}));
        const badIds = ids.filter(x => !SAFE['id:' + x.id]);
        const fmt = h => `${h.k}\n      ${h.sel} : ${h.n} éléments (${h.balises.join(', ')}), pris : <${h.prise}> ; portée ${h.portee}\n      pile : ${h.pile.join(' ← ')}\n      écran : ${h.ctx}`;
        console.log(`\nÉcrans parcourus : ${screens} ; fenêtres ouvertes : ${windows} ; cas vus : ${all.length} (dont en liste blanche : ${all.length - bad.length}) ; identifiants nouveaux en double : ${ids.length}`);
        t(`le parcours a vu au moins 300 écrans et 150 fenêtres (${screens}, ${windows})`, FAST || (screens >= 300 && windows >= 150));
        t('aucun querySelector qui tombe sur deux éléments de sortes différentes portant le même nom (hors liste blanche)', !bad.length, bad.map(fmt).join('\n'));
        t('aucun identifiant nouveau en double (hors liste blanche)', !badIds.length, badIds.map(x => `id:${x.id} — ${x.ctx}`).join('\n'));
        const stale = Object.keys(SAFE).filter(k => k.startsWith('id:') ? !newIds.has(k.slice(3)) : !hits.has(k));
        if (stale.length && !FAST) console.log(`  (entrées de la liste blanche non revues cette fois : ${stale.length} — ${stale.join(' ; ')})`);
    } finally {
        if (process.env.DUP_REPORT) dump();
        for (const b of owned) await b.close().catch(() => {});
        await S.stop();
    }
    console.log(`\n(${sec()})` + (fails ? `\n${fails} échec(s)` : '\nTout est bon.'));
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
