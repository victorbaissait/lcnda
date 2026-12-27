'use strict';
/**
 * La vraie application, installée, ouverte et fermée comme chez l'utilisateur :
 *     node electron/test-app-installee.js <programme> [nom]          (sous Linux : précédé de « xvfb-run -a »)
 * Sert à la fabrication (job « Essai », .github/workflows/build.yml) : les fichiers du brouillon sont repris tels quels sur des
 * machines neuves. Sans dépendance (Node ≥ 22) ; l'app est suivie de l'extérieur par le port de débogage de Chromium.
 *  1re ouverture : le premier écran, la base d'exemple, une fiche et ses images, tous les onglets, le chiffrement (mot de passe
 *                  de secours), une copie de sécurité, puis la fenêtre fermée : le programme et son PHP s'arrêtent ;
 *  2e ouverture  : la même base, le même carnet, le même mot de passe.
 * IMAGES=<dossier> : où ranger les images ; JOURNAL=1 : elles sont aussi écrites dans le journal (lignes « IMG <nom> … », base64).
 * GARDER=1 : le dossier d'essai reste ; ARGUMENTS="…" : ajoutés au lancement ; SANS_PHP=1 : ne cherche pas de PHP oublié (d'autres essais tournent sur la machine).
 */
const {spawn, execFileSync} = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const PROG = process.argv[2], NOM = process.argv[3] || process.platform, PORT = 9377, WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
if (!PROG || !fs.existsSync(PROG)) { console.log('Programme introuvable : ' + PROG); process.exit(2); }
const U = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-essai-')), IMG = process.env.IMAGES || path.join(os.tmpdir(), 'lcnda-essai-images'); fs.mkdirSync(IMG, {recursive: true});
const MOT = 'quatre bateaux dorment sous la neige', TEXTE = 'Il a neigé sur Montval, le grenier est fermé';
const ONGLETS = ['personnes', 'animaux', 'suivi', 'documents', 'catalogue', 'successoral', 'graphiques', 'diagrammes', 'carte', 'listes', 'donnees', 'recueils', 'villages', 'depouillements', 'agenda', 'calendrier', 'chronologie', 'recherche', 'enquetes', 'fiches', 'paniers', 'adn', 'comparaison', 'jeu', 'tresors', 'musique', 'maintenance', 'dashboard'];
const dors = ms => new Promise(r => setTimeout(r, ms));
/** le dossier d'essai (≈ 650 Mo : deux bases, une copie, les réserves de Chromium) ne reste pas derrière */
const range = () => { if (!process.env.GARDER) try { fs.rmSync(U, {recursive: true, force: true, maxRetries: 5, retryDelay: 500}); } catch { /* encore tenu par le système */ } };
let ko = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) ko++; return !!c; };

/** le fil avec une page (protocole de débogage de Chromium) */
async function fil(url) {
    const ws = new WebSocket(url), attente = new Map(), oreilles = []; let n = 0;
    await new Promise((r, x) => { ws.onopen = r; ws.onerror = () => x(new Error('page injoignable')); });
    ws.onmessage = e => { const m = JSON.parse(e.data); if (!m.id) { oreilles.forEach(f => f(m)); return; } const p = attente.get(m.id); attente.delete(m.id); if (m.error) p?.x(new Error(m.error.message)); else p?.r(m.result); };
    ws.onclose = () => { attente.forEach(p => p.x(new Error('page fermée'))); attente.clear(); };
    const envoie = (method, params = {}) => new Promise((r, x) => { if (ws.readyState !== 1) { x(new Error('page fermée')); return; } attente.set(++n, {r, x}); ws.send(JSON.stringify({id: n, method, params})); });
    /** joue une fonction dans la page, comme après un vrai geste */
    const dans = async (f, ...a) => {
        const r = await envoie('Runtime.evaluate', {expression: `(${f})(...${JSON.stringify(a)})`, awaitPromise: true, returnByValue: true, userGesture: true});
        if (r.exceptionDetails) throw new Error(String(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 300)); return r.result.value;
    };
    const attends = async (quoi, ms, f, ...a) => {
        const t = Date.now(); let d = ''; while (Date.now() - t < ms) { try { const v = await dans(f, ...a); if (v) return v; } catch (e) { d = ' (' + e.message + ')'; } await dors(400); }
        throw new Error(`rien après ${ms / 1000} s : ${quoi}${d}`);
    };
    const image = async nom => {
        const {data} = await envoie('Page.captureScreenshot', {format: 'jpeg', quality: 55}); fs.writeFileSync(path.join(IMG, `${NOM}-${nom}.jpg`), Buffer.from(data, 'base64'));
        if (process.env.JOURNAL === '1') for (let i = 0; i < data.length; i += 3000) console.log(`IMG ${NOM}-${nom} ${data.slice(i, i + 3000)}`);
    };
    return {envoie, dans, attends, image, ecoute: f => oreilles.push(f)};
}

const pages = () => fetch(`http://127.0.0.1:${PORT}/json/list`).then(r => r.json()).catch(() => []);
/** les PHP livrés avec une app fabriquée, encore en route */
function php() {
    if (process.env.SANS_PHP) return [];
    try {
        if (WIN) return execFileSync('tasklist', ['/FI', 'IMAGENAME eq php.exe', '/FO', 'CSV', '/NH'], {encoding: 'utf8'}).split('\n').filter(l => /php\.exe/i.test(l));
        return execFileSync('ps', ['-axo', 'pid=,command='], {encoding: 'utf8'}).split('\n').filter(l => /resources\/php\/php/i.test(l));
    } catch { return []; }
}
/** ce que l'app a noté dans son propre journal (`moi` : ses phrases à elle, sans les lignes de PHP) */
function carnetDeBord(n, moi) {
    const l = []; const tour = d => { for (const f of fs.readdirSync(d, {withFileTypes: true})) { const q = path.join(d, f.name); if (f.isDirectory()) { if (l.length < 40) tour(q); } else if (/\.log$/.test(f.name)) l.push(...fs.readFileSync(q, 'utf8').split('\n').filter(Boolean)); } };
    try { tour(U); } catch { /* pas encore de dossier */ } return l.filter(x => !moi || /\[app\]/.test(x)).slice(-n).map(x => '    ' + x.slice(0, 260)).join('\n');
}

async function ouvre() {
    const t0 = Date.now(), dit = {texte: '', fini: null, err: []};
    const args = ['--remote-debugging-port=' + PORT, '--lang=fr', ...(MAC ? ['-AppleLanguages', '(fr)'] : []), ...(process.env.ARGUMENTS || '').split(' ').filter(Boolean)];
    const app = spawn(PROG, args, {env: {...process.env, CARNET_USER_DATA_DIR: U, LANG: 'fr_FR.UTF-8', ELECTRON_ENABLE_LOGGING: '1'}, stdio: ['ignore', 'pipe', 'pipe']});
    app.stdout.on('data', d => { dit.texte += d; }); app.stderr.on('data', d => { dit.texte += d; }); app.on('error', e => { dit.fini = e.message; }); app.on('exit', (c, s) => { dit.fini = c ?? s; });
    let c = null; while (!c && dit.fini === null && Date.now() - t0 < 300000) { await dors(400); c = (await pages()).find(x => x.type === 'page' && /^http:/.test(x.url)); }
    if (!c) {
        console.log(`  l'app n'a pas ouvert sa page (${dit.fini === null ? 'toujours en route' : 'arrêtée : ' + dit.fini}) après ${Math.round((Date.now() - t0) / 1000)} s\n${dit.texte.split('\n').slice(-14).map(x => '    ' + x.slice(0, 260)).join('\n')}\n  son journal :\n${carnetDeBord(14)}`);
        const autre = (await pages()).find(x => x.type === 'page'); if (autre) { const p = await fil(autre.webSocketDebuggerUrl); console.log('  à l’écran : ' + await p.dans(() => document.body.innerText.replace(/\s+/g, ' ').slice(0, 600))); await p.image('echec'); }
        app.kill(); throw new Error('pas de fenêtre');
    }
    const p = await fil(c.webSocketDebuggerUrl);
    p.ecoute(m => {
        if (m.method === 'Runtime.exceptionThrown') dit.err.push('js ' + String(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 220));
        else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400 && /127\.0\.0\.1|localhost/.test(m.params.response.url)) dit.err.push(m.params.response.status + ' ' + m.params.response.url.slice(-100));
    });
    for (const x of ['Runtime', 'Page', 'Network']) await p.envoie(x + '.enable');
    await p.attends('un écran lisible', 120000, () => document.body && document.body.innerText.length > 120 && !/Démarrage en cours/.test(document.body.innerText));
    return {p, dit, app, secondes: ((Date.now() - t0) / 1000).toFixed(1)};
}
async function ferme({p, dit, app}) {
    const t = Date.now(); p.dans(() => { window.close(); }).catch(() => {});
    while (dit.fini === null && Date.now() - t < 60000) await dors(300);
    ok(dit.fini !== null, `la fenêtre fermée arrête le programme (${((Date.now() - t) / 1000).toFixed(1)} s, code ${dit.fini})`); if (dit.fini === null) app.kill();
    await dors(1500); const reste = php(); ok(!reste.length, `aucun PHP oublié${reste.length ? ' : ' + reste.length : ''}`);
}
const api = (p, a, corps, q) => p.dans(async (a, corps, q) => { try { return await window.LCNDA_APP.api(a, q || {}, corps ? {method: 'POST', body: corps} : {}); } catch (e) { return {ERREUR: String(e.message).slice(0, 200)}; } }, a, corps || null, q || null);
const pret = () => !!window.LCNDA_APP?.state?.csrf && (document.querySelector('#workspace')?.innerText.length || 0) > 80;
const combien = p => p.dans(async () => { const r = await window.LCNDA_APP.api('people', {limit: 500}).catch(e => ({ERREUR: e.message})); const l = r.items || r.people || r.persons || r.rows || []; return r.total ?? r.count ?? l.length; });

/** les symboles et les emojis de l'app (lus dans ses fichiers, à côté de cet essai) qui n'ont pas de dessin sur cet ordinateur (« □ ») : [[signe, combien de fois]] */
const signes = () => {
    // dans l'app installée ; à défaut (version portable, qui se déballe ailleurs) dans le dossier du code
    const vus = new Map(), R = [path.join(path.dirname(PROG), MAC ? '../Resources' : 'resources', 'php-app'), path.join(__dirname, '..')].find(d => fs.existsSync(path.join(d, 'assets/js'))); if (!R) return [];
    const lis = d => { for (const f of fs.readdirSync(d, {withFileTypes: true})) { const q = path.join(d, f.name); if (f.isDirectory()) { if (!/^(vendor|data|i18n|fonts|img)$/.test(f.name)) lis(q); } else if (/\.(js|css|php)$/.test(f.name))
        for (const [c] of fs.readFileSync(q, 'utf8').matchAll(/[\p{S}\p{P}\p{No}\p{Nl}\p{Lo}\p{Script=Latin}]/gu)) if (c.codePointAt(0) > 0x2010 && !/\p{Emoji_Modifier}|\p{Regional_Indicator}|\p{Co}|\p{Cn}/u.test(c)) vus.set(c, (vus.get(c) || 0) + 1); } };
    for (const d of ['assets/js', 'assets/css', 'lib']) lis(path.join(R, d));
    for (const [c] of fs.readFileSync(path.join(R, 'index.php'), 'utf8').matchAll(/[\p{S}\p{P}]/gu)) if (c.codePointAt(0) > 0x2010 && !vus.has(c)) vus.set(c, 1);
    return [...vus].sort((a, b) => b[1] - a[1]);
};
const sansDessin = (p, liste) => p.dans(async liste => {
    const T = 22, c = Object.assign(document.createElement('canvas'), {width: T * 2, height: T * 2}), g = c.getContext('2d', {willReadFrequently: true}), police = getComputedStyle(document.body).fontFamily; g.textBaseline = 'middle';
    // en maigre et en gras : les boutons sont en gras, et une police déclarée pour une seule graisse n'y servirait pas
    const manque = new Set();
    for (const gras of [400, 700, 900]) {
        const f = `${gras} ${T}px ${police}`; await document.fonts.load(f, liste.map(x => x[0]).join('')).catch(() => {});
        const image = x => { g.clearRect(0, 0, T * 2, T * 2); g.font = f; g.fillText(x, 4, T); return g.getImageData(0, 0, T * 2, T * 2).data.join(); };
        const vide = new Set(['\u0378', '\u{1FBFF}', '\u{2FE0F}'].map(image)); for (const [x] of liste) if (vide.has(image(x))) manque.add(x);
    }
    return liste.filter(([x]) => manque.has(x));
}, liste);

(async () => {
    console.log(`— ${NOM} · ${process.platform}-${process.arch} ${os.release()} · ${path.basename(PROG)}`);
    /* ═════ 1re ouverture ═════ */
    let o = await ouvre(), p = o.p;
    try {
        ok(await p.attends('le premier écran', 60000, () => !!document.querySelector('[data-pl-example]')), `première ouverture en ${o.secondes} s : le premier écran est là`); await dors(1200); await p.image('1-premier-ecran');
        await p.dans(() => document.querySelector('[data-pl-example]').click()); await dors(1500);
        o.dit.err = o.dit.err.filter(x => !x.startsWith('409 ')); /* « pas encore de généalogie » : une réponse, pas un défaut */ await p.attends('la base d’exemple', 180000, pret); await dors(4000); await p.dans(() => window.LCNDA_I18N?.lang !== 'fr' ? window.LCNDA_I18N.setLang('fr') : true);
        const n = await combien(p); ok(n === 39, `la base d’exemple : ${n} personnes`);
        await p.dans(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); [...document.querySelectorAll('button')].find(b => b.checkVisibility() && /^Plus tard$/.test(b.textContent.trim()))?.click(); }); await dors(800); await p.image('2-tableau-de-bord');
        const v = await p.dans(async () => { await window.LCNDA_APP.openPersonById(10); await new Promise(r => setTimeout(r, 2500)); await window.LCNDA_SHEET_LAZY?.showAll?.(); await new Promise(r => setTimeout(r, 2500)); const l = [...document.querySelectorAll('#workspace img')].filter(i => i.checkVisibility() && i.getAttribute('src')); l.forEach(i => { i.loading = 'eager'; }); await new Promise(r => setTimeout(r, 1500)); const ici = l.filter(i => !/^https?:/.test(i.src) || i.src.startsWith(location.origin)); return {nom: window.LCNDA_APP.state.currentPerson?.person?.last_name, images: ici.length, dehors: l.length - ici.length, cassees: ici.filter(i => i.complete && !i.naturalWidth).map(i => i.src.slice(-60))}; });
        ok(v.nom && v.images > 0 && !v.cassees.length, `une fiche et ses images (${v.nom} : ${v.images} images de l’app${v.dehors ? `, ${v.dehors} morceaux de carte` : ''}${v.cassees.length ? ' ; absentes : ' + v.cassees.slice(0, 4).join(' | ') : ''})`); await p.image('3-fiche');
        const avant = o.dit.err.length, vides = [];
        for (const m of ONGLETS) {
            await p.dans(m => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); location.hash = '#' + m; }, m); await dors(1100);
            const vu = await p.attends(m, 20000, () => { const w = document.querySelector('#workspace'); return w.innerText.length >= 40 && {erreur: !!w.querySelector('.fatal, .ui-fail')}; }).catch(() => null); if (!vu || vu.erreur) vides.push(m);
        }
        ok(!vides.length, `${ONGLETS.length} onglets ouverts${vides.length ? ' ; vides ou en erreur : ' + vides.join(', ') : ''}`);
        ok(o.dit.err.length === avant, `aucune erreur dans les onglets${o.dit.err.length > avant ? ' : ' + o.dit.err.slice(avant, avant + 5).join(' | ') : ''}`);
        const S = signes(), s0 = await sansDessin(p, S); if (S.length) ok(!s0.length, `les ${S.length} symboles et emojis de l'app ont un dessin ici${s0.length ? ' ; il en manque ' + s0.length + ' : ' + s0.map(([x, n]) => `${x} ${x.codePointAt(0).toString(16)} ×${n}`).join(', ') : ''}`);
        const c = await api(p, 'carnets_vie_write', {op: 'save', carnet: 'journal', kind: 'ent', title: 'Jour de neige', date: '2026-12-01', data: {text: TEXTE}}), s = await api(p, 'carnets_secours_write', {op: 'choisir', mot: MOT});
        ok(!c.ERREUR && !s.ERREUR, `un carnet confidentiel et son mot de passe de secours (chiffrement)${c.ERREUR || s.ERREUR ? ' : ' + (c.ERREUR || s.ERREUR) : ''}`);
        const b = await api(p, 'autobackup_now', {}); ok(!b.ERREUR && b.ok !== false, `une copie de sécurité${b.ERREUR ? ' : ' + b.ERREUR : ''}`);
        ok(!o.dit.err.length, `aucune erreur en tout${o.dit.err.length ? ' : ' + o.dit.err.slice(0, 5).join(' | ') : ''}`);
    } catch (e) { ok(false, 'première ouverture : ' + e.message); await p.image('echec').catch(() => {}); console.log('  son journal :\n' + carnetDeBord(20)); }
    await ferme(o);

    /* ═════ 2e ouverture ═════ */
    o = await ouvre(); p = o.p;
    try {
        await p.attends('la base', 120000, pret); const n = await combien(p); ok(n === 39, `deuxième ouverture en ${o.secondes} s : ${n} personnes, rien n’est perdu`);
        const l = JSON.stringify(await api(p, 'carnets_vie', null, {op: 'all', carnet: 'journal'})); ok(l.includes(TEXTE), 'le carnet confidentiel se relit');
        const bon = await api(p, 'carnets_secours_write', {op: 'verifier', mot: MOT}), faux = await api(p, 'carnets_secours_write', {op: 'verifier', mot: MOT.replace('quatre', 'trois')});
        ok(!bon.ERREUR && JSON.stringify(bon) !== JSON.stringify(faux), 'le mot de passe de secours est reconnu, un autre est refusé'); await dors(1500); await p.image('4-deuxieme-ouverture');
        ok(!o.dit.err.filter(x => !/carnets_secours_write/.test(x)).length, `aucune erreur${o.dit.err.length ? ' : ' + o.dit.err.slice(0, 5).join(' | ') : ''}`);
    } catch (e) { ok(false, 'deuxième ouverture : ' + e.message); await p.image('echec-2').catch(() => {}); console.log('  son journal :\n' + carnetDeBord(20)); }
    await ferme(o);
    console.log(`  journal de l'app :\n${carnetDeBord(8, true)}`);
    console.log(ko ? `✗ ${NOM} : ${ko} étape(s) en échec` : `✓ ${NOM} : tout est bon`); range(); process.exit(ko ? 1 : 0);
})().catch(e => { console.log('✗ ' + NOM + ' : ' + e.message); range(); process.exit(1); });
