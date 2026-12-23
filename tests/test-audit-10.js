'use strict';
/**
 * Grand audit, équipe 10 : le réseau, les clés et les grosses bases. Un essai par défaut corrigé (les défauts voisins ensemble).
 * Un vrai serveur PHP sur une base temporaire (noms inventés) ; Internet est remplacé par tests/fixtures/audit-10/reseau.php :
 * rien ne sort de l'ordinateur, et l'on voit chaque demande qui serait partie.
 *   node tests/test-audit-10.js [bout du nom d'un essai]        AUDIT10_RACINE=/autre/copie : essayer une autre copie de l'app
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const root = path.resolve(process.env.AUDIT10_RACINE || path.join(__dirname, '..'));
const FX = path.join(__dirname, 'fixtures', 'audit-10');
const only = (process.argv[2] || '').toLowerCase();
const php = findPhp([devBundledPhp()]);
if (!php) { console.log('— PHP absent, essai sauté'); process.exit(0); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-10-'));
const OFF = 'curl_init,curl_setopt,curl_setopt_array,curl_exec,curl_getinfo,curl_errno,curl_error,curl_close,curl_reset,curl_multi_init,curl_multi_add_handle,curl_multi_exec,curl_multi_select,'
    + 'curl_multi_info_read,curl_multi_remove_handle,curl_multi_close,curl_multi_getcontent,gethostbynamel,gethostbyname,dns_get_record,stream_socket_client,fsockopen';
const FAUX = ['-d', 'disable_functions=' + OFF, '-d', 'auto_prepend_file=' + path.join(FX, 'reseau.php')];
const servers = [];
let failed = 0, passed = 0;
const t = async (name, fn) => { if (only && !name.toLowerCase().includes(only)) return; try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n', e && e.stack ? e.stack : e); } };
const freePort = () => new Promise(r => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });
const plain = s => String(s).replace(/[’]/g, "'");

/** Une base neuve ; `people` : nombre de personnes en plus (une grande famille). */
function newBase(name, people = 0) {
    const dir = path.join(tmp, name); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const r = spawnSync(php, [...phpRuntimeArgs(php), path.join(FX, 'base.php'), root, String(people)], { encoding: 'utf8', timeout: 300000, env: { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' } });
    assert.ok(/ok$/.test(r.stdout.trim()), 'base : ' + r.stdout + r.stderr);
    return dir;
}
const sql = (dir, q) => { const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', '$p=new PDO("sqlite:".$argv[1]);$p->setAttribute(3,2);$s=$p->query($argv[2]);echo json_encode($s?$s->fetchAll(PDO::FETCH_ASSOC):[]);', dir + '/genealogy.sqlite', q], { encoding: 'utf8' }); return JSON.parse(r.stdout || '[]'); };

/** Le serveur de l'app, sans Internet : `net()` règle ce que répondraient les sites, `asked()` rend ce qui est parti. */
async function start(dataDir, env = {}) {
    const port = await freePort(), faux = fs.mkdtempSync(path.join(tmp, 'reseau-')), GATE = 'porte-d-essai-audit-10';
    const e = { ...process.env, GENEALOGY_DATA_DIR: dataDir, GENEALOGY_MEDIA_DIR: path.join(dataDir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_GATE_SECRET: GATE, FAUX_RESEAU: faux };
    delete e.GENEALOGY_TEST; Object.assign(e, env);
    const log = fs.openSync(path.join(faux, 'php.log'), 'a');
    const proc = spawn(php, [...phpRuntimeArgs(php), '-d', 'memory_limit=1024M', '-d', 'max_execution_time=300', ...FAUX, '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], { cwd: root, env: e, stdio: ['ignore', log, log] });
    servers.push(proc);
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 400; i++) { try { await fetch(base + '__health'); break; } catch (_) { await new Promise(r => setTimeout(r, 50)); } }
    const page = await fetch(base), cookie = (page.headers.get('set-cookie') || '').split(';')[0], csrf = JSON.parse(((await page.text()).match(/window\.INSTALL_CSRF = ("[^"]*")/) || [])[1] || '""');
    const GUEST = { 'x-carnet-gate': GATE, 'x-carnet-device': '0123456789abcdef', 'x-carnet-device-name': 'Tablette', 'x-carnet-device-ip': '192.168.1.20', 'x-carnet-device-kind': 'lecture', 'x-carnet-device-pw': '0' };
    const file = path.join(faux, 'appels.jsonl');
    const s = {
        dir: dataDir, base, log: () => fs.readFileSync(path.join(faux, 'php.log'), 'utf8'),
        net: x => { fs.writeFileSync(path.join(faux, 'scene.json'), JSON.stringify(typeof x === 'string' ? { mode: x, noms: x !== 'hors' } : x)); try { fs.unlinkSync(file); } catch (_) {} },
        asked: () => fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map(x => JSON.parse(x)) : [],
        urls: () => s.asked().filter(x => x.url).map(x => x.url),
        req: async (action, q, o = {}) => {
            const headers = o.guest ? { ...GUEST } : { Cookie: cookie }; let body;
            if (o.post) { headers['Content-Type'] = 'application/json'; headers['X-CSRF-Token'] = csrf; body = JSON.stringify({ ...o.post, csrf }); }
            const r = await fetch(base + 'api.php?' + new URLSearchParams({ action, ...q }), { method: o.post ? 'POST' : 'GET', headers, body, signal: AbortSignal.timeout(280000) });
            const buf = Buffer.from(await r.arrayBuffer()), text = buf.toString('utf8'); let j = null; try { j = JSON.parse(text); } catch (_) {}
            return { status: r.status, text, buf, j, msg: plain((j && (j.error || j.message || (j.result && j.result.message))) || '') };
        },
        get: (a, q = {}, o = {}) => s.req(a, q, o), post: (a, b = {}) => s.req(a, {}, { post: b }),
        stop: () => { try { proc.kill('SIGTERM'); } catch (_) {} },
    };
    s.net('hors');
    return s;
}
const fake = (rules, more = {}) => ({ mode: 'hors', noms: true, rules, ...more }); // les sites cités répondent, les autres sont hors ligne
const TECH = /SQLSTATE|Undefined|TypeError|\bcURL\b|must be of type|[Ss]yntax error|Unexpected token|Couldn.t resolve|Could not resolve|Failed to connect|Timeout was reached|Transferred a partial/;
const clean = (r, what) => { assert.ok(r.j, `${what} : une réponse JSON (${r.status} ${r.text.slice(0, 160)})`); assert.doesNotMatch(r.text, TECH, `${what} : pas de message technique (${r.text.slice(0, 220)})`); };

(async () => {
    const dir = newBase('base');
    const s = await start(dir);

    /* ═══ 1. ce qui part, et quand ═══ */

    await t('invité et mode consultation : aucune lecture ne demande quoi que ce soit à un site extérieur', async () => {
        const place = { place_id: 1, id: 1, name: 'Aubusson', insee: '23008', lat: 45.956, lon: 2.168, fresh: 1 };
        const R = [['cc_wiki', place], ['cplus_images', place], ['cplus_church', place], ['cplus_cemeteries', place], ['l8a_maps', place], ['l9b_langues', place], ['l10o_musee', { id: 3 }], ['l10o_plaques', { id: 3 }], ['l10v_pop', place], ['l10t_risques', place],
            ['mr_rivers', place], ['mr_pop', place], ['employer_lookup', { q: 'Tapisserie' }], ['tr_nom', { id: 3 }], ['tm_homonymes', { id: 3 }], ['cplus_newspapers', { id: 3, last: 'VALOMBRE' }], ['insee_remote_files', {}], ['lp_dl_info', {}]];
        let owner = 0;
        for (const [a, q] of R) { s.net('obj'); await s.get(a, q); if (s.asked().length) owner++; }
        assert.ok(owner >= 14, `la même demande part bien pour le propriétaire (${owner} sur ${R.length})`);
        for (const [a, q] of R) { s.net('obj'); const r = await s.get(a, q, { guest: true }); assert.deepEqual(s.asked(), [], a + ' (invité)'); clean(r, a); }
        fs.writeFileSync(path.join(dir, 'consultation.json'), JSON.stringify({ hash: 'x', since: '2026-12-22' }));
        try { for (const [a, q] of R) { s.net('obj'); await s.get(a, q); assert.deepEqual(s.asked(), [], a + ' (consultation)'); } } finally { fs.unlinkSync(path.join(dir, 'consultation.json')); }
    });

    await t('recherches en ligne faites pour une personne : rien ne part pour une fiche confidentielle, vivante ou peut-être vivante', async () => {
        const R = { journaux: i => s.get('cplus_newspapers', { id: i, person_id: i, fresh: 1 }), rues: i => s.get('cc_rues', { id: i, person_id: i, fresh: 1 }), nom: i => s.get('tr_nom', { id: i, fresh: 1 }), homonymes: i => s.get('tm_homonymes', { id: i, fresh: 1 }),
            actes: i => s.post('ou_chercher_openarch', { id: i, fresh: 1 }), livres: i => s.get('adn_livres', { id: i, person_id: i, fresh: 1 }), musée: i => s.get('l10o_musee', { id: i, fresh: 1 }), herbier: i => s.get('l10o_herbier', { id: i, fresh: 1 }) };
        let shown = 0; const bad = [];
        for (const [name, f] of Object.entries(R)) {
            s.net('obj'); await f(3); if (s.urls().length) shown++;
            for (const [id, words] of [[4, /Zo[eé]|MAZAUD/i], [6, /Paulin|LACOMBE/i], [7, /Luce|DURAND/i], [8, /Firmin|VALOMBRE/i]]) {
                s.net('obj'); await f(id); const out = s.asked().filter(x => x.url).map(x => decodeURIComponent(x.url.replace(/\+/g, ' ')) + ' ' + (x.post || '')).join('\n');
                if (words.test(out)) bad.push(name + ' · fiche ' + id);
            }
        }
        assert.ok(shown >= 6, 'une personne montrée est bien cherchée (' + shown + ')'); assert.deepEqual(bad, []);
        s.net('obj'); await s.get('cc_list', { kind: 'rues', n: 30, fresh: 1 }); // la liste des noms : comptée sans les vivants ni les peut-être vivants
        assert.doesNotMatch(s.urls().join('\n'), /LACOMBE/i, 'LACOMBE : seulement des vivants');
    });

    /* ═══ 2. hors ligne, page web à la place, réponse vide, coupée, trop longue ═══ */

    await t('hors ligne : l’app dit qu’il n’y a pas de connexion ; une adresse de la maison reste refusée', async () => {
        for (const a of ['lp_dl_info', 'gov_dl_info', 'hist_dl_info', 'meteo_dl_info', 'gp_dl_info', 'elections_dl_info']) {
            s.net('hors'); const r = await s.get(a); clean(r, a); assert.doesNotMatch(r.text, /Adresse refusée/, a);
        }
        s.net('hors'); let r = await s.post('cx_write', { op: 'fetch_url', url: 'https://www.exemple.org/a.csv' }); assert.match(r.msg, /introuvable|connexion/i); assert.doesNotMatch(r.msg, /Adresse refusée/);
        s.net('ok'); r = await s.post('cx_write', { op: 'fetch_url', url: 'http://192.168.1.1/' }); assert.match(r.msg, /Adresse refusée/); assert.deepEqual(s.urls(), []);
        s.net('500'); r = await s.get('insee_remote_files'); assert.doesNotMatch(r.text, /Wikip/i, 'la liste des décès vient de data.gouv.fr'); clean(r, 'liste INSEE');
        s.net('hors'); r = await s.post('i2a_write', { op: 'bm_check', id: 1 }); clean(r, 'favori');
    });

    await t('une réponse illisible n’est jamais gardée comme « rien trouvé »', async () => {
        const place = { place_id: 2, id: 2, name: 'Limoges', insee: '87085', lat: 45.8336, lon: 1.2611 };
        const R = [['l9b_langues', { insee: '87085' }, '{"error":{"code":"maxlag","info":"Waiting"}}'], ['l10t_parcelle', { insee: '87085', lieudit: 'La Combe' }, '{}'], ['l9b_these', { id: 1 }, '<html><title>Wifi</title></html>'],
            ['cplus_cemeteries', place, '{"version":0.6,"elements":[],"remark":"runtime error: Query timed out"}'], ['l10o_plaques', place, '{"version":0.6,"elements":[],"remark":"runtime error: Query timed out"}'], ['br_day', { date: '1852-02-12' }, '{}']];
        const bad = [];
        for (const [a, q, body] of R) {
            s.net({ mode: 'ok', noms: true, body }); const first = await s.get(a, { ...q, fresh: 1 }); clean(first, a);
            s.net('hors'); const then = await s.get(a, q); // hors ligne ensuite : rien ne doit ressortir de la mémoire
            if ((then.j && then.j.ok !== false && !then.msg) || (first.j.ok !== false && !first.msg)) bad.push(a + ' → ' + then.text.slice(0, 140));
        }
        assert.deepEqual(bad, []);
        // et le cadastre, les ventes, les employeurs, les actes en ligne
        for (const mode of ['html', 'vide']) {
            s.net(mode); let r = await s.get('cadastre_lookup', { mode: 'ref', insee: '23008', section: 'AB', numero: '12' }); assert.equal(r.status >= 400, true, 'cadastre ' + mode + ' : ' + r.text.slice(0, 200)); clean(r, 'cadastre');
            s.net(fake([{ match: 'apicarto', body: JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: [[[[2.1, 45.9], [2.11, 45.9], [2.11, 45.91], [2.1, 45.9]]]] }, properties: { idu: '23008000AB0012', code_insee: '23008', section: 'AB', numero: '0012', contenance: 500, nom_com: 'Aubusson' } }] }) }]));
            r = await s.get('cadastre_lookup', { mode: 'ref', insee: '23008', section: 'AB', numero: '12' }); assert.match(r.text, /23008000AB0012/, 'le service revient : la parcelle aussi (' + mode + ') ' + r.text.slice(0, 200));
            fs.rmSync(path.join(dir, 'cache', 'cadastre'), { recursive: true, force: true });
            s.net(mode); r = await s.get('employer_lookup', { q: 'Tapisserie' }); assert.ok(r.msg, 'employeur ' + mode + ' : ' + r.text.slice(0, 160));
        }
        for (const mode of ['obj', 'liste']) { s.net(mode); const r = await s.post('ou_chercher_openarch', { id: 3, fresh: 1 }); assert.equal(r.status, 422, r.text.slice(0, 200)); const a = await s.post('ou_chercher_openarch_add', { person_id: 3, archive: 'tst', identifier: 'A1', pid: 'P1', mode: 'event' }); assert.equal(a.status, 422, a.text.slice(0, 200)); }
    });

    await t('images d’une commune : quand il n’y a que des photos récentes, la réponse reste lisible', async () => {
        const F = path.join(root, 'tests', 'fixtures', 'commune-plus') + '/';
        s.net({ mode: 'ok', noms: true, body: '{"batchcomplete":true}', rules: [{ match: 'list=search', file: F + 'wd_search_commune.json' }, { match: 'action=wbgetentities', file: F + 'wd_commune.json' },
            { match: 'generator=categorymembers', body: JSON.stringify({ batchcomplete: true, query: { pages: [{ pageid: 1, ns: 6, title: 'File:Mairie 2019.jpg', imageinfo: [{ mime: 'image/jpeg', url: 'https://upload.wikimedia.org/x.jpg', extmetadata: { DateTimeOriginal: { value: '2019-05-04' }, LicenseShortName: { value: 'CC BY-SA 4.0' } } }] }] } }) }] });
        const r = await s.get('cplus_images', { place_id: 2, fresh: 1 }); assert.equal(r.status, 200, r.text.slice(0, 300)); clean(r, 'images');
    });

    await t('un téléchargement coupé en route n’est jamais pris pour le fichier entier', async () => {
        const d = path.join(tmp, 'coupe'); fs.mkdirSync(path.join(d, 'media'), { recursive: true });
        const r = spawnSync(php, [...phpRuntimeArgs(php), ...FAUX, path.join(FX, 'coupe.php'), root], { encoding: 'utf8', timeout: 120000, env: { ...process.env, FAUX_RESEAU: d, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: d + '/media', GENEALOGY_SKIP_REFERENCE: '1' } });
        const o = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))), bad = [];
        for (const [name, by] of Object.entries(o)) { assert.equal(typeof by[0], 'number', name + ' : le fichier entier passe (' + by[0] + ')'); for (const e of ['18', '28', '56']) if (typeof by[e] === 'number') bad.push(name + ' ' + e); }
        assert.ok(Object.keys(o).length >= 12); assert.deepEqual(bad, []);
    });

    await t('adresses de la BAN et horaires de la SNCF : une page web ou un fichier coupé ne remplace pas ce qui est déjà là', async () => {
        const gz = path.join(tmp, 'adresses.gz');
        fs.writeFileSync(gz, zlib.gzipSync('id;id_fantoir;numero;rep;nom_voie;code_postal;code_insee;nom_commune;lon;lat\n' + Array.from({ length: 200 }, (_, i) => `23008_${i};x;${i + 1};;Rue ${Math.random()};23200;23008;Aubusson;2.168;45.956`).join('\n') + '\n'));
        const files = re => { const o = []; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (re.test(e.name)) o.push(f); } }; walk(dir); return o; };
        s.net(fake([{ match: 'csv.gz', file: gz }])); let r = await s.post('addr_ban_download', { dept: '23', insee: '23008' }); assert.equal(r.status, 200, r.text.slice(0, 200));
        const good = files(/adresses-23/).map(f => fs.readFileSync(f).toString('base64')); assert.equal(good.length, 1);
        s.net(fake([{ match: 'csv.gz', type: 'text/html', body: '<!doctype html><title>Wifi</title>' + '<p>Bienvenue</p>'.repeat(200) }])); r = await s.post('addr_ban_download', { dept: '23', insee: '23008' });
        assert.ok(r.status >= 400, r.text.slice(0, 200)); assert.deepEqual(files(/adresses-23/).map(f => fs.readFileSync(f).toString('base64')), good, 'le bon fichier est toujours là');
        s.net({ mode: 'coupe', noms: true, body: 'PK' + 'x'.repeat(400000) }); r = await s.post('vols_trains_write', { op: 'sncf_install' }); assert.ok(r.status >= 400 || r.msg, r.text.slice(0, 200)); assert.deepEqual(files(/sncf/).filter(f => fs.statSync(f).size > 1000), [], 'rien ne reste du fichier coupé');
    });

    await t('décès de l’INSEE : une page web n’est pas installée, le site n’est pas redemandé sans fin, un fichier énorme ne remplit pas la mémoire', async () => {
        const U = 'https://static.data.gouv.fr/resources/fichier-des-personnes-decedees/x/', html = '<!DOCTYPE html>\n<html><body><h1>Connexion au wifi</h1></body></html>\n';
        const run = async (size, rule) => {
            s.net(fake([{ match: 'www.data.gouv.fr/api', body: JSON.stringify({ resources: [{ url: U + 'deces-2023.txt', title: 'deces-2023.txt', filesize: size, last_modified: '2026-11-10T08:00:00', checksum: null }] }) }, { match: 'deces-2023.txt', ...rule }]));
            await s.post('insee_maj_start', { years: [2023] }); let r;
            for (let i = 0; i < 4; i++) { r = await s.post('insee_maj_step', {}); if (!r.j.job || r.j.job.status !== 'running' || r.j.wait) break; }
            const n = s.urls().filter(u => u.includes('deces-2023')).length; await s.post('insee_maj_cancel', {}); return { n, r };
        };
        for (const size of [null, 5000]) { const { n, r } = await run(size, { body: html, type: 'text/html' }); assert.ok(n <= 6, n + ' demandes au site'); assert.match(plain(JSON.stringify(r.j)), /abîmé/); }
        const { n } = await run(5000, { body: 'MAZAUD*JEAN/', errno: 18 }); assert.ok(n <= 6, n + ' demandes au site (coupé toujours au même endroit)');
        assert.equal(sql(dir, "SELECT COUNT(*) n FROM insee_deces WHERE nom LIKE '%<%' OR nom LIKE '%wifi%'")[0].n, 0);
        s.net({ mode: 'enorme', noms: true, taille: 330000000 }); const r = await s.post('insee_remote_import', { url: U + 'deces-2024-m01.txt' }); clean(r, 'fichier énorme'); assert.ok(r.status >= 400 && r.msg, r.text.slice(0, 200));
    });

    await t('podcast et lieux à placer : une réponse vide ou illisible est dite, sans message technique', async () => {
        s.net('vide'); let r = await s.post('podcasts_write', { op: 'add', url: 'https://www.exemple.org/feed.xml' }); clean(r, 'podcast vide'); assert.notEqual(r.status, 500);
        for (const [mode, re] of [['html', /illisible/], ['429', /429/], ['500', /500/]]) { s.net(mode); r = await s.post('lieux_online', { q: 'Vallière' }); clean(r, mode); assert.match(plain(r.text.replace(/\\u([0-9a-f]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))), re, mode + ' : ' + r.text.slice(0, 220)); }
    });

    await t('vérifier les liens : hors ligne, aucun lien n’est noté mort ; un site disparu l’est, avec sa copie', async () => {
        const U = ['https://www.exemple-vivant.org/a', 'https://site-disparu.example/x'], get = u => (sql(dir, `SELECT status, archive_url FROM link_checks WHERE url='${u}'`)[0] || {});
        s.net({ mode: 'ok', noms: true, body: '<html>ok</html>', type: 'text/html' }); await s.post('check_links', { urls: U }); const before = U.map(get);
        s.net('hors'); await s.post('check_links', { urls: U }); assert.deepEqual(U.map(get), before, 'hors ligne : ce qu’on savait reste');
        s.net({ mode: 'ok', noms: true, body: '<html>ok</html>', type: 'text/html', disparus: ['site-disparu.example'], rules: [{ match: 'archive.org/wayback', body: JSON.stringify({ archived_snapshots: { closest: { available: true, url: 'http://web.archive.org/web/2015/https://site-disparu.example/x', status: '200' } } }) }] });
        await s.post('check_links', { urls: U }); assert.match(String(get(U[1]).archive_url || ''), /web\.archive\.org/);
    });

    /* ═══ 3. les clés, l'IA en ligne et les services ═══ */

    const KEY = 'sk-ant-MARQUEZ9ia0123456789abcdef', p = (a, b) => s.post(a, b);
    const answer = (content, stop) => JSON.stringify({ id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-sonnet-5-6', content, stop_reason: stop, usage: { input_tokens: 120, output_tokens: 30 } });
    const send = async body => { s.net('noms'); const id = (await p('iael_prepare', { task: 'traduire', text: 'Anno Domini millesimo octingentesimo die prima mensis maii' })).j.result.prep_id; s.net(fake([{ match: 'api.anthropic.com/v1/messages', ...(typeof body === 'string' ? { body } : body) }])); return p('iael_send', { prep_id: id }); };

    await t('IA en ligne : éteinte au départ ; un refus ou une réponse sans texte n’est pas montré comme réussi ; une liaison coupée est comptée', async () => {
        const st = (await s.get('iael_get')).j; assert.equal(!!st.enabled, false); s.net('ok'); await p('iael_prepare', { task: 'traduire', text: 'Anno Domini' }); assert.deepEqual(s.asked(), []);
        assert.equal((await p('mes_cles_write', { op: 'save', service: 'ia-claude', key: KEY })).status, 200); assert.equal((await p('iael_save', { enabled: true, ack: true, limit: 5 })).status, 200);
        let r = await send(answer([{ type: 'text', text: 'L’an du Seigneur mil huit cent.' }], 'end_turn')); assert.equal(r.status, 200, r.text.slice(0, 200)); assert.match(plain(r.j.result.text), /L'an du Seigneur/);
        for (const [what, body] of [['refus', answer([], 'refusal')], ['sans texte', answer([{ type: 'thinking', thinking: '', signature: 'x' }], 'max_tokens')], ['blancs', answer([{ type: 'text', text: '   ' }], 'end_turn')]]) { r = await send(body); assert.ok(r.status >= 400 && r.msg, what + ' : ' + r.text.slice(0, 200)); clean(r, what); }
        r = await send({ body: '{"type":"message","content":[{"ty', errno: 56 }); assert.ok(r.status >= 400, r.text.slice(0, 200));
        const last = JSON.parse(fs.readFileSync(path.join(dir, 'ia-en-ligne', 'journal.json'), 'utf8'))[0]; assert.ok(Number(last.cost) > 0, 'l’envoi coupé compte dans la limite : ' + JSON.stringify(last).slice(0, 200));
    });

    await t('ce qui part en ligne : jamais le nom ni le document d’une personne vivante, peut-être vivante ou confidentielle', async () => {
        await p('mes_cles_write', { op: 'save', service: 'ia-claude', key: KEY }); await p('iael_save', { enabled: true, ack: true, limit: 5 });
        await p('mes_cles_write', { op: 'save', service: 'escriptorium', key: 'EscrMARQUEZ90123456789' }); await p('svk_write', { op: 'save', options: { libretranslate: { url: 'https://traduction.example.org' }, escriptorium: { url: 'https://escr.example.org', model: '12' } } });
        const text = n => `Anno Domini baptizatus est ${n} filius Petri de Aubusson.`, bad = [];
        for (const n of ['Zoé MAZAUD', 'ZOE MAZAUD', 'MAZAUD, Zoé', 'Zoé Louise MAZAUD', 'Jean Baptiste Lacombe', 'Paulin LACOMBE', 'Luce DURAND', 'Firmin VALOMBRE']) {
            s.net('ok'); const a = await p('iael_prepare', { task: 'traduire', text: text(n) }); if (!(a.j && a.j.result && a.j.result.refused)) bad.push('IA : ' + n);
            s.net('ok'); await p('svk_write', { op: 'translate', text: text(n), target: 'fr' }); if (s.urls().length) bad.push('traduction : ' + n);
        }
        assert.deepEqual(bad, []);
        s.net('ok'); const shown = await p('iael_prepare', { task: 'traduire', text: text('Honoré VALOMBRE') }); assert.ok(shown.j.result.prep_id, 'une personne montrée passe : ' + shown.text.slice(0, 160));
        s.net('ok'); await p('svk_write', { op: 'translate', text: text('Honoré VALOMBRE'), target: 'fr' }); assert.ok(s.urls().length, 'et sa traduction part');
        const png = 'data:image/png;base64,' + fs.readFileSync(path.join(dir, 'media', 'essai-1.png')).toString('base64');
        for (const [id, ok] of [[1, true], [4, true], [2, false], [3, false]]) { s.net('ok'); const a = await p('iael_prepare', { task: 'lire', image_b64: png, lang: 'fra', media_id: id }); assert.equal(!!(a.j && a.j.result && a.j.result.prep_id), ok, `image ${id} : ` + a.text.slice(0, 160));
            s.net('ok'); await p('svk_write', { op: 'escr_send', media_id: id }); assert.equal(s.urls().length > 0, ok, `eScriptorium, image ${id}`); }
    });

    await t('mes clés : une clé oubliée est effacée, une clé locale abîmée ne bloque pas, une clé ne va qu’à son site, et n’apparaît nulle part', async () => {
        const w = b => p('mes_cles_write', b);
        assert.equal((await w({ op: 'save', service: 'discogs', key: 'MARQUEZ9discogs0123456789ABCDEFabcdef' })).status, 200); await w({ op: 'forget', id: 's_discogs' });
        sql(dir, "UPDATE mes_cles SET deleted_at=datetime('now','-5 hours')"); await w({ op: 'save', service: 'tmdb', key: 'MARQUEZ9abcdef0123456789abcdef01' });
        assert.deepEqual(sql(dir, "SELECT id FROM mes_cles WHERE deleted_at IS NOT NULL AND LENGTH(COALESCE(secret,''))>0"), [], 'oubliée depuis des heures : effacée');
        await w({ op: 'save', service: 'ia-claude', key: KEY });
        for (const id of ['s_ia-claude', 'ia-claude']) { s.net('ok'); await w({ op: 'try', id, url_tpl: 'https://tuiles.autre-site.example/{z}/{x}/{y}.png?k={cle}' }); assert.ok(!s.asked().some(x => JSON.stringify(x).includes('MARQUEZ9')), 'la clé d’un service ne part pas vers un autre site'); }
        const f = await w({ op: 'save', service: 'fond', label: 'Mon fond', key: 'MARQUEZ9fond0123456789', url_tpl: 'https://tuiles.example.org/{z}/{x}/{y}.png?k={cle}', attribution: '© Essai', rights: true }); const fid = f.j.result.id;
        s.net('ok'); await w({ op: 'try', id: fid, url_tpl: 'https://tuiles.example.org/{z}/{x}/{y}.png?k={cle}' }); assert.ok(s.urls().some(u => u.includes('MARQUEZ9fond')), 'son site la reçoit');
        s.net('ok'); await w({ op: 'try', id: fid, url_tpl: 'https://autre-site.example/{z}/{x}/{y}.png?k={cle}' }); assert.ok(!s.urls().some(u => u.includes('MARQUEZ9')), 'pas un autre');
        const all = []; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const x = path.join(d, e.name); if (e.isDirectory()) walk(x); else all.push(x); } }; walk(dir);
        assert.deepEqual(all.filter(x => fs.readFileSync(x).includes('MARQUEZ9')).map(x => path.relative(dir, x)), [], 'chiffrée partout'); assert.ok(!s.log().includes('MARQUEZ9'), 'absente du journal');
        for (const [a, q] of [['export_json', {}], ['bootstrap', {}], ['mes_cles', {}], ['iael_get', {}], ['svk_status', {}], ['settings', {}]]) assert.ok(!(await s.get(a, q)).text.includes('MARQUEZ9'), a);
        const kf = path.join(dir, '.mes-cles.key'); if (!fs.existsSync(kf)) return; const good = fs.readFileSync(kf);
        for (const c of ['', 'bonjour']) { fs.writeFileSync(kf, c); const r = await w({ op: 'save', service: 'europeana', key: 'MARQUEZ9euro0123' }); assert.equal(r.status, 200, 'clé locale abîmée : on peut encore enregistrer (' + r.text.slice(0, 160) + ')'); fs.writeFileSync(kf, good); }
    });

    await t('services en ligne : une page web (portail d’un wifi) n’est jamais prise pour un envoi réussi', async () => {
        for (const [id, key] of [['webdav', 'MARQUEZ9webdav0123'], ['caldav', 'MARQUEZ9caldav0123'], ['copie-chiffree', 'MARQUEZ9copie0123456789'], ['ia-compatible', 'MARQUEZ9compat0123456789'], ['transcription', 'MARQUEZ9trans0123456789'], ['escriptorium', 'MARQUEZ9escr0123456789'], ['site-webdav', 'MARQUEZ9site0123456789']]) await p('mes_cles_write', { op: 'save', service: id, key });
        let r = await p('svk_write', { op: 'save', options: { backup: { kind: 'webdav', url: 'https://nuage.example.org/dav/lcnda', user: 'moi', auto: true }, caldav: { url: 'https://agenda.example.org/cal/famille', user: 'moi' }, ntfy: { server: 'https://ntfy.sh', topic: 'essai-audit', ev_backup: true }, escriptorium: { url: 'https://escr.example.org', model: '12' } } }); assert.equal(r.status, 200, r.text.slice(0, 200));
        await p('sc2_conf_save', { id: 'transcription', base_url: 'https://transcription.example.org', opts: { on: true } });
        const fails = async (what, a, b) => { s.net('html'); const x = await p(a, b); const o = JSON.stringify(x.j || {}); assert.ok(x.status >= 400 || (x.j && (x.j.error || x.j.ok === false || (x.j.result && (x.j.result.ok === false || x.j.result.error)))), what + ' : ' + x.text.slice(0, 220)); clean(x, what); return o; };
        await fails('copie chiffrée', 'svk_write', { op: 'backup_now' }); await fails('agenda', 'svk_write', { op: 'caldav_sync' }); await fails('téléphone', 'svk_write', { op: 'test', id: 'ntfy' });
        await fails('🧪 eScriptorium', 'svk_write', { op: 'test', id: 'escriptorium' }); await fails('🧪 transcription', 'sc2_test', { id: 'transcription' });
        s.net('ok'); await p('svk_write', { op: 'test', id: 'ntfy' }); assert.equal(s.urls().length, 1, '« Tester » envoie bien un message');
        s.net(fake([{ match: 'nuage.example.org', code: 201 }])); r = await p('svk_write', { op: 'backup_now' }); assert.equal(r.status, 200, 'la vraie réponse passe : ' + r.text.slice(0, 200));
        // une photo coupée en route n'entre pas dans les Documents
        await p('mes_cles_write', { op: 'save', service: 'immich', key: 'MARQUEZ9immich0123456789' }); await p('sc2_conf_save', { id: 'immich', base_url: 'https://immich.example.org', opts: { on: true } });
        const A = '01234567-89ab-cdef-0123-456789abcdef', jpg = path.join(tmp, 'photo.jpg'); fs.writeFileSync(jpg, Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(20000, 7)]));
        for (const errno of [18, 28, 0]) { const n = sql(dir, 'SELECT COUNT(*) n FROM media')[0].n; s.net(fake([{ match: '/original', file: jpg, type: 'image/jpeg', errno }, { match: '/api/assets/' + A, body: JSON.stringify({ id: A, originalFileName: 'photo.jpg', fileCreatedAt: '1990-01-01T00:00:00Z' }) }])); r = await p('sc2_immich_take', { asset: A, person_id: 0 });
            assert.equal(sql(dir, 'SELECT COUNT(*) n FROM media')[0].n - n, errno ? 0 : 1, `photo (${errno}) : ` + r.text.slice(0, 200)); assert.equal(r.status === 200, !errno); }
        // la liste des modèles gardée n'est pas vidée par une page web
        await p('iael_save', { enabled: true, ack: true, limit: 50, provider: 'compatible', base_url: 'https://ia.example.org' }); s.net(fake([{ match: '/models', body: '{"data":[{"id":"modele-a"},{"id":"modele-b"}]}' }])); r = await p('iael_models', { provider: 'compatible' }); assert.match(r.text, /modele-a/);
        s.net('html'); r = await p('iael_models', { provider: 'compatible' }); assert.ok(r.status >= 400, r.text.slice(0, 160)); assert.match((await s.get('iael_get')).text, /modele-a/);
        // site publié par WebDAV
        const sv = await p('save_website', { name: 'Site essai', data: { title: 'Site essai', pages: [{ id: 'accueil', title: 'Accueil', kind: 'text', html: '<p>Bonjour</p>' }] } }), id = (sv.j.result || sv.j).id;
        await fails('site publié', 'website_publish', { id, provider: 'webdav', url: 'https://site.example.org/dav/', user: 'moi', pass: 'MARQUEZ9motdepasse' });
        s.net(fake([{ match: 'site.example.org', code: 201 }])); r = await p('website_publish', { id, provider: 'webdav', url: 'https://site.example.org/dav/', user: 'moi', pass: 'MARQUEZ9motdepasse' }); assert.equal(r.status, 200, r.text.slice(0, 200));
    });

    await t('agenda en ligne et fichier .ics : une nouvelle adresse reçoit tout, et personne de vivant n’y est nommé en mode confidentialité', async () => {
        await p('mes_cles_write', { op: 'save', service: 'caldav', key: 'MARQUEZ9caldav0123' }); const conf = url => p('svk_write', { op: 'save', options: { caldav: { url, user: 'moi', g_feast: true } } });
        const sync = async () => { s.net(fake([{ match: 'example.org', code: 201 }])); const r = await p('svk_write', { op: 'caldav_sync' }); assert.equal(r.status, 200, r.text.slice(0, 200)); return s.asked().filter(x => x.url && x.verb === 'PUT'); };
        await conf('https://agenda-a.example.org/cal/famille'); const first = await sync(); assert.ok(first.length > 3, 'premier envoi : ' + first.length); assert.equal((await sync()).length, 0, 'rien de neuf : rien ne part');
        await conf('https://agenda-b.example.org/cal/famille'); const again = await sync(); assert.equal(again.length, first.length); assert.ok(again.every(x => x.url.includes('agenda-b.')));
        const HIDDEN = ['Zoé', 'Jean-Baptiste LACOMBE', 'Paulin', 'Luce', 'Firmin']; const flat = again.map(x => String(x.post || '').replace(/\r?\n /g, '')).join('\n'); assert.match(flat, /Honoré/); assert.deepEqual(HIDDEN.filter(n => flat.includes(n)), []);
        assert.doesNotMatch(flat, /1806/, 'l’événement confidentiel de Marie DURAND n’y est pas non plus');
        await p('sc2_conf_save', { id: 'noaa', opts: { on: true } }); s.net('liste'); const w = await s.get('sc2_noaa_event', { id: 900 }); assert.equal(w.status, 422, w.text.slice(0, 200)); assert.deepEqual(s.urls(), []);
        const ics = (await s.get('export_plus', { format: 'ics', groups: 'birth,union,death,feast', privacy: 1 })).text.replace(/\r?\n /g, ''); assert.match(ics, /Honoré/); assert.deepEqual(HIDDEN.filter(n => ics.includes(n)), []);
    });

    /* ═══ 4. partage et grosses bases ═══ */

    await t('partage à la famille : un ancêtre dont les deux prénoms ressemblent au nom d’un vivant ne le bloque pas', async () => {
        const d = newBase('homonyme'); sql(d, "INSERT INTO persons(id,first_name,middle_name,last_name,gender,living_status) VALUES(50,'Jean','','MARTIN','male','living')"); sql(d, "INSERT INTO persons(id,first_name,middle_name,last_name,gender,living_status) VALUES(51,'Jean','Martin','DURAND','male','deceased')");
        sql(d, "INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',51,(SELECT id FROM event_types WHERE gedcom_tag='DEAT'),'5 mai 1880',1880)");
        const h = await start(d); for (const [a, q] of [['family_share_preview', { person_id: 1 }], ['family_share_export', { person_id: 1 }]]) { const r = await h.get(a, q); assert.equal(r.status, 200, a + ' : ' + r.text.slice(0, 200)); } h.stop();
    });

    await t('grande famille : le partage prend un temps en rapport avec le nombre de personnes', async () => {
        const time = {}; for (const n of [700, 2800]) { const d = newBase('famille-' + n, n), h = await start(d); await h.get('family_share_preview', { person_id: 100 }); const cpu = () => { const x = spawnSync('ps', ['-o', 'cputimes=', '-p', String(servers[servers.length - 1].pid)], { encoding: 'utf8' }); return Number(x.stdout) || 0; };
            const c0 = process.platform === 'win32' ? 0 : cpu(), t0 = Date.now(); const r = await h.get('family_share_export', { person_id: 100 }); assert.equal(r.status, 200, r.text.slice(0, 200)); time[n] = process.platform === 'win32' ? (Date.now() - t0) / 1000 : cpu() - c0; h.stop(); }
        assert.ok(time[2800] <= 9, `2 800 personnes : ${time[2800]} s de calcul (700 : ${time[700]} s)`); // avant : le temps grandissait avec le carré
    });

    await t('livre de famille : écrire la biographie de milliers de fiches ne garde rien de plus en mémoire à chaque fiche', () => {
        const dir = newBase('bio', 1200), code = `$_SERVER['REMOTE_ADDR']='127.0.0.1';chdir($argv[1]);foreach(['bootstrap','text','biographie'] as $f)require_once $argv[1].'/lib/'.$f.'.php';
            $p=new LcndaDb('sqlite:'.$argv[2]);$p->setAttribute(3,2);$p->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE,PDO::FETCH_ASSOC);$ids=$p->query('SELECT id FROM persons ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
            foreach($ids as $i=>$id){bio_text_for($p,(int)$id);if($i===200)$m=memory_get_usage();}gc_collect_cycles();echo json_encode([count($ids),memory_get_usage()-$m]);`;
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-d', 'memory_limit=1024M', '-r', code, root, dir + '/genealogy.sqlite'], { encoding: 'utf8', timeout: 200000, env: { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_SKIP_REFERENCE: '1' } });
        const [n, more] = JSON.parse(r.stdout.slice(r.stdout.lastIndexOf('['))); assert.ok(n > 1000, `${n} fiches ${r.stderr}`); assert.ok(more < 400000, `${n - 200} fiches de plus : ${Math.round(more / 1024)} Ko restent en mémoire`);
    });
    await t('toute demande vers l’extérieur vérifie le certificat du site, aussi sous Windows', async () => {
        const bad = []; for (const f of fs.readdirSync(path.join(root, 'lib')).filter(x => x.endsWith('.php'))) { const src = fs.readFileSync(path.join(root, 'lib', f), 'utf8'); if (/CURLOPT_SSL_VERIFY(PEER|HOST)\s*(=>|,)\s*(false|0)\b/.test(src)) bad.push(f + ' : vérification éteinte'); if (/['"]https:\/\/api\.(netlify|github)\.com/.test(src) && /curl_init/.test(src) && !/lcnda_curl_tls/.test(src)) bad.push(f); }
        const cles = fs.readFileSync(path.join(root, 'lib', 'mes_cles.php'), 'utf8'), pub = fs.readFileSync(path.join(root, 'lib', 'website_publish.php'), 'utf8'); if (!/lcnda_curl_tls/.test(cles)) bad.push('mes_cles.php'); if (!/lcnda_curl_tls/.test(pub)) bad.push('website_publish.php');
        assert.deepEqual(bad, []);
    });

    await t('assistant : le nom d’une personne cachée est retiré, quelle que soit la façon de l’écrire ; une personne montrée garde le sien', async () => {
        const T = ['Zoé MAZAUD', 'Zoé Louise MAZAUD', 'ZOE MAZAUD', 'MAZAUD (Zoé)', 'Jean Baptiste Lacombe', 'Firmin VALOMBRE', 'Honoré VALOMBRE', 'Pierre MAZAUD'].map(n => `Né de ${n}, cultivateur.`);
        const r = spawnSync(php, [...phpRuntimeArgs(php), path.join(FX, 'assistant.php'), root, JSON.stringify(T)], { encoding: 'utf8', timeout: 120000, env: { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' } });
        const o = JSON.parse(r.stdout.slice(r.stdout.indexOf('['))); assert.deepEqual(o.slice(0, 6).filter(x => /Zo[eé]|MAZAUD|LACOMBE|VALOMBRE|Firmin/i.test(x)), []); assert.deepEqual(o.slice(6), T.slice(6));
    });

    await t('imports de disques et de films : la mention demandée par Discogs et par TMDB est écrite, et traduite', async () => {
        const js = fs.readFileSync(path.join(root, 'assets/js/heritage-artist-import.js'), 'utf8'), tsv = fs.readFileSync(path.join(root, 'assets/i18n/src/listes4.tsv'), 'utf8').split('\n');
        for (const [fr, en] of [['Ce produit utilise l’API TMDB, mais il n’est ni approuvé ni certifié par TMDB.', 'This product uses the TMDB API but is not endorsed or certified by TMDB.'], ['Cette app utilise l’API de Discogs, sans être liée à Discogs, ni parrainée ou approuvée par lui.', 'is not affiliated with, sponsored or endorsed by Discogs.']]) {
            assert.ok(js.includes(fr), fr); const line = tsv.find(l => l.startsWith(fr)); assert.ok(line && line.includes(en), en); assert.equal(line.split(' ¦ ').length, 8); }
        assert.match(js, /data-credit hidden/);
    });

    await t('application de bureau : la recherche d’une nouvelle version s’arrête toute seule quand le réseau ne répond jamais', async () => {
        const mute = net.createServer(() => {}); await new Promise(r => mute.listen(0, '127.0.0.1', r)); const { check } = require(path.join(root, 'electron', 'updates.js'));
        const r = await Promise.race([check({ current: '0.9.0', force: true, apiUrl: `http://127.0.0.1:${mute.address().port}/`, timeout: 400 }), new Promise(x => setTimeout(() => x(null), 6000))]); mute.close();
        assert.ok(r, 'une réponse, pas une attente sans fin'); assert.equal(r.info.ok, false); assert.match(r.info.error, /Pas de réponse/);
    });

    await t('panneau « À côté » : cinquante ouvertures et fermetures ne laissent aucune minuterie en marche', async () => {
        const src = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), a = src.indexOf('function openSidePanel('), b = src.indexOf('function bindSidePanelButton('); assert.ok(a > 0 && b > a);
        let here = null, seq = 0; const timers = new Map(), cl = {add() {}, remove() {}, toggle() {}, contains: () => false};
        const elem = () => ({style: {setProperty() {}}, classList: cl, dataset: {}, addEventListener() {}, append() {}, contentDocument: null});
        const panel = () => { const p = elem(); p.remove = () => { here = null; }; Object.defineProperty(p, 'isConnected', {get: () => here === p}); return p; };
        const ctx = {window: {innerWidth: 1440, innerHeight: 900, open() {}}, localStorage: {getItem: () => null, setItem() {}}, viewSnapshot: () => ({}), viewUrl: () => 'about:blank', applyViewSnapshot() {}, setModule() {},
            document: {createElement: panel, body: {append(p) { here = p; }, contains: p => here === p, style: {setProperty() {}}, classList: cl}}, $: s => (s === '#side-panel' ? here : elem()), $$: () => [],
            setInterval: f => { timers.set(++seq, f); return seq; }, clearInterval: i => timers.delete(i), getComputedStyle: () => ({getPropertyValue: () => ''})};
        const vm = require('vm'); vm.createContext(ctx); vm.runInContext(src.slice(a, b) + ';this.ouvre=openSidePanel;this.ferme=closeSidePanel;', ctx); const tic = () => { for (const f of [...timers.values()]) f(); };
        for (let i = 0; i < 50; i++) { ctx.ouvre(); assert.ok(here); ctx.ferme(); }
        tic(); assert.equal(timers.size, 0, 'panneau fermé : plus rien en marche'); ctx.ouvre(); tic(); assert.equal(timers.size, 1, 'panneau ouvert : son titre suit toujours');
    });

    await t('le journal du serveur reste sans erreur PHP', async () => { const w = [...new Set(s.log().match(/PHP (?:Warning|Fatal|Notice|Deprecated)[^\n]{0,200}/g) || [])]; assert.deepEqual(w, []); });
})().catch(e => { failed++; console.error(e); }).finally(() => { for (const x of servers) { try { x.kill('SIGTERM'); } catch (_) {} } setTimeout(() => { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (_) {} console.log(`${passed} réussis, ${failed} en échec`); process.exit(failed ? 1 : 0); }, 300); });
