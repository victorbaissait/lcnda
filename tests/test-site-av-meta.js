#!/usr/bin/env node
/* 🌐 Mon site web : les vidéos et les sons partent SANS leurs infos cachées (lib/website.php website_av_clean).
 *   flock …/browser.lock node tests/test-site-av-meta.js   (PHP, puis une partie dans le navigateur ; LCNDA_SKIP_BROWSER=1 : PHP seulement)
 *  1. avec FFmpeg (s'il est installé sur cet ordinateur : l'appli ne le livre jamais) : une vidéo .mp4 et une .mov avec un lieu
 *     GPS (©xyz), une marque, un modèle, une date, un titre ; un son .mp3 avec étiquettes ID3 (titre, artiste, année) et une
 *     pochette ; un son .flac étiqueté. Export .zip (website_build 'export') et page seule ('inline') : plus rien de tout ça,
 *     l'image et le son toujours là (ffprobe), ni pochette ni ID3 ; le résumé compte av_clean, pas de phrase d'alerte ;
 *     aucun fichier temporaire laissé ; un fichier qui n'est pas une vraie vidéo part tel quel, avec la phrase « n'a pas réussi ».
 *  2. sans FFmpeg (LCNDA_TEST_NO_FFMPEG=1) : les fichiers partent tels quels (comme avant), le résumé (« check » et export)
 *     le dit avec la phrase simple « … car FFmpeg n'est pas installé sur cet ordinateur. », LISEZ-MOI aussi.
 *  3. les phrases : les mêmes dans lib/website.php et assets/js/heritage-site-web.js, traduites (assets/i18n/en.json) ;
 *     l'aide « installer FFmpeg » du convertisseur reprise (ext.convert.help({why})).
 *  4. dans l'app (sans FFmpeg) : la fenêtre d'export dit la phrase + « Comment installer FFmpeg » ; le .zip téléchargé le redit.
 * Noms fictifs : MAZAUD, LACOMBE, DURAND, VALOMBRE. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {spawnSync} = require('child_process');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

const root = path.join(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]) || 'php';
let fails = 0, n = 0;
const t = (name, fn) => { try { fn(); n++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 30).join('\n  ')); } };
const which = b => { const r = spawnSync('sh', ['-c', `command -v ${b}`], {encoding: 'utf8'}); return r.status === 0 ? r.stdout.trim() : ''; };
const FF = ['/usr/bin/ffmpeg', '/usr/local/bin/ffmpeg', '/opt/homebrew/bin/ffmpeg'].find(f => fs.existsSync(f)) || which('ffmpeg');
const FP = FF ? (fs.existsSync(path.join(path.dirname(FF), 'ffprobe')) ? path.join(path.dirname(FF), 'ffprobe') : which('ffprobe')) : '';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-site-av-'));
const media = path.join(tmp, 'media'), tmpdir = path.join(tmp, 'tmp');
fs.mkdirSync(media); fs.mkdirSync(tmpdir);
const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', TMPDIR: tmpdir};
// ce qui ne doit plus rester dans une vidéo ou un son du site
const SECRETS = ['\u00a9xyz', '+45.1234', '+005.6789', 'iPhone', 'Apple', 'VALOMBRE', 'LACOMBE', 'DURAND', 'MAZAUD', '1987', 'loci'];
const left = buf => SECRETS.filter(s => buf.includes(Buffer.from(s, s === '\u00a9xyz' ? 'latin1' : 'utf8')));

const ff = args => { const r = spawnSync(FF, ['-hide_banner', '-v', 'error', '-y', ...args], {encoding: 'utf8'}); if (r.status !== 0) throw new Error('ffmpeg : ' + r.stderr); };
const FILES = ['cousinade-mazaud.mp4', 'noces-valombre.mov', 'temoignage-lacombe.mp3', 'chanson-durand.flac', 'pas-une-video.mp4'];
if (FF) {
    const tags = ['-metadata', 'location=+45.1234+005.6789/', '-metadata', 'make=Apple', '-metadata', 'model=iPhone 15', '-metadata', 'creation_time=1987-05-01T10:00:00Z', '-metadata', 'title=Cousinade MAZAUD à VALOMBRE'];
    const av = ['-f', 'lavfi', '-i', 'testsrc=size=160x120:rate=10', '-f', 'lavfi', '-i', 'sine=frequency=440', '-t', '1', '-c:v', 'mpeg4', '-c:a', 'aac'];
    ff([...av, ...tags, '-f', 'mov', path.join(media, 'noces-valombre.mov')]); // comme un téléphone : le lieu dans ©xyz
    fs.copyFileSync(path.join(media, 'noces-valombre.mov'), path.join(media, 'cousinade-mazaud.mp4'));
    ff(['-f', 'lavfi', '-i', 'sine=frequency=330', '-t', '1', '-c:a', 'libmp3lame', '-metadata', 'title=Mémé LACOMBE raconte', '-metadata', 'artist=DURAND', '-metadata', 'date=1987', '-id3v2_version', '3', '-write_id3v1', '1', path.join(tmp, 'son.mp3')]);
    ff(['-f', 'lavfi', '-i', 'color=red:s=16x16', '-frames:v', '1', path.join(tmp, 'pochette.jpg')]);
    ff(['-i', path.join(tmp, 'son.mp3'), '-i', path.join(tmp, 'pochette.jpg'), '-map', '0:a', '-map', '1:v', '-c', 'copy', '-disposition:v', 'attached_pic', '-metadata', 'title=Mémé LACOMBE raconte', '-metadata', 'artist=DURAND', '-id3v2_version', '4', '-write_id3v1', '1', path.join(media, 'temoignage-lacombe.mp3')]);
    ff(['-f', 'lavfi', '-i', 'sine=frequency=550', '-t', '1', '-c:a', 'flac', '-metadata', 'title=Chanson DURAND', '-metadata', 'comment=VALOMBRE 1987', path.join(media, 'chanson-durand.flac')]);
} else {
    for (const f of FILES.slice(0, 4)) fs.writeFileSync(path.join(media, f), 'FAUX-' + f + '-\u00a9xyz+45.1234+005.6789/iPhone VALOMBRE');
}
fs.writeFileSync(path.join(media, 'pas-une-video.mp4'), 'PAS-UNE-VIDEO-MAZAUD'.repeat(20)); // FFmpeg n'y comprend rien : part tel quel

const php = (code, extra = {}) => {
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=512M', '-r', String.raw`
require 'lib/paths.php';
if (!is_file(DATA_DIR.'/genealogy.sqlite')) { $p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null; }
require 'lib/bootstrap.php'; $pdo = db();
$src = file_get_contents('api.php'); foreach (['person_select(): string', 'export_death_cutoff_year(): ?int'] as $fn) { $i = strpos($src, 'function ' . $fn); eval(substr($src, $i, strpos($src, "\n}\n", $i) + 3 - $i)); } // les mêmes fonctions que l'app (api.php), comme test-site-confidentialite.js
if (!function_exists('website_build')) { require_once 'lib/website.php'; }
` + code], {cwd: root, encoding: 'utf8', env: {...env, ...extra}, maxBuffer: 64 * 1024 * 1024});
    if (r.status !== 0) throw new Error('php : ' + (r.stderr || r.stdout).slice(0, 2000));
    return JSON.parse(r.stdout.trim().split('\n').pop());
};

// le site : une page avec les blocs Vidéo et Son (comme l'éditeur les pose)
const seed = php(String.raw`
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')"); // une base pas vide : l'app s'ouvre sans l'accueil
$ids = [];
foreach ([['La cousinade MAZAUD', 'video', 'cousinade-mazaud.mp4'], ['Les noces à VALOMBRE', 'video', 'noces-valombre.mov'], ['Mémé LACOMBE raconte', 'audio', 'temoignage-lacombe.mp3'], ['La chanson DURAND', 'audio', 'chanson-durand.flac'], ['Pas une vidéo', 'video', 'pas-une-video.mp4']] as [$t, $k, $f]) {
  $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?,?,?,?)")->execute([$t, $k, $f, '']); $ids[$f] = (int) $pdo->lastInsertId(); }
$html = '<h1>Nos films</h1>';
foreach (['cousinade-mazaud.mp4', 'noces-valombre.mov', 'pas-une-video.mp4'] as $f) { $html .= '<figure class="lc-video" data-lc-name="Vidéo"><video controls preload="metadata" playsinline src="media/' . $f . '"></video></figure>'; }
foreach (['temoignage-lacombe.mp3', 'chanson-durand.flac'] as $f) { $html .= '<figure class="lc-son" data-lc-name="Son"><audio controls preload="metadata" src="media/' . $f . '"></audio></figure>'; }
$r = save_website($pdo, ['name' => 'Famille MAZAUD', 'data' => ['pages' => [['id' => 'p1', 'name' => 'Accueil', 'slug' => 'index', 'html' => $html, 'title' => '', 'desc' => '']], 'css' => '', 'js' => '', 'settings' => ['title' => 'Famille MAZAUD']]]);
echo json_encode(['id' => $r['id'], 'ids' => $ids]);`);

// fabrique le site (mode) et rend les fichiers des vidéos et des sons (base64), le résumé, LISEZ-MOI
const build = (mode, extra = {}) => php(String.raw`
[$row, $site] = website_load($pdo, ${seed.id});
$b = website_build($pdo, $site, '${mode}');
$av = [];
foreach ($b['files'] as $k => $v) { if (str_starts_with((string) $k, 'medias/')) { $av[$k] = base64_encode($v); } }
$one = '';
if ('${mode}' === 'inline') { $one = (string) ($b['files']['index.html'] ?? ''); }
echo json_encode(['sum' => $b['summary'], 'av' => $av, 'readme' => (string) ($b['files']['LISEZ-MOI.txt'] ?? ''), 'one' => $one, 'kept' => SITE_AV_KEPT_NOTE, 'failed' => SITE_AV_FAILED_NOTE]);`, extra);
const probe = file => JSON.parse(spawnSync(FP, ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', file], {encoding: 'utf8'}).stdout || '{}');

const ORIG = Object.fromEntries(FILES.map(f => [f, fs.readFileSync(path.join(media, f))]));
const byExt = (av, ext) => Object.entries(av).filter(([k]) => k.endsWith('.' + ext)).map(([, v]) => Buffer.from(v, 'base64'));

if (FF) {
    t('les originaux ont bien leurs infos cachées (sinon l’essai ne prouve rien)', () => {
        assert.ok(ORIG['noces-valombre.mov'].includes(Buffer.from('\u00a9xyz', 'latin1')), '©xyz dans la .mov');
        assert.ok(ORIG['cousinade-mazaud.mp4'].includes(Buffer.from('+45.1234')), 'GPS dans la .mp4');
        assert.ok(ORIG['temoignage-lacombe.mp3'].includes(Buffer.from('LACOMBE')) && ORIG['temoignage-lacombe.mp3'].includes(Buffer.from('APIC')), 'ID3 et pochette dans le .mp3');
        assert.ok(ORIG['chanson-durand.flac'].includes(Buffer.from('VALOMBRE')), 'étiquette dans le .flac');
    });
    let ex;
    t('export .zip avec FFmpeg : GPS, appareil, dates, ID3, pochette retirés ; image et son intacts ; rien de réencodé', () => {
        ex = build('export');
        const s = ex.sum;
        assert.strictEqual(s.av, 5, JSON.stringify(s)); assert.strictEqual(s.av_ffmpeg, true); assert.strictEqual(s.av_clean, 4, JSON.stringify(s)); assert.strictEqual(s.av_kept, 1, 'la fausse vidéo part telle quelle');
        assert.strictEqual(s.av_note, ex.failed, 'une phrase dit qu’un fichier n’a pas pu être nettoyé');
        const mp4 = byExt(ex.av, 'mp4'), mov = byExt(ex.av, 'mov'), mp3 = byExt(ex.av, 'mp3'), flac = byExt(ex.av, 'flac');
        assert.strictEqual(mp4.length, 2); assert.strictEqual(mov.length, 1); assert.strictEqual(mp3.length, 1); assert.strictEqual(flac.length, 1);
        const fake = mp4.find(b => b.equals(ORIG['pas-une-video.mp4'])); assert.ok(fake, 'la fausse vidéo : telle quelle');
        for (const [label, b] of [['mp4', mp4.find(x => x !== fake)], ['mov', mov[0]], ['mp3', mp3[0]], ['flac', flac[0]]]) {
            assert.deepStrictEqual(left(b), [], `${label} : il reste ${left(b).join(', ')}`);
            const f = path.join(tmp, 'sortie.' + label); fs.writeFileSync(f, b);
            if (FP) {
                const p = probe(f), kinds = (p.streams || []).map(x => x.codec_type).sort();
                assert.deepStrictEqual(kinds, label === 'mp3' || label === 'flac' ? ['audio'] : ['audio', 'video'], `${label} : ${kinds}`);
                assert.ok(Math.abs(Number(p.format.duration) - 1) < 0.2, `${label} : durée ${p.format.duration}`);
                assert.ok(!Object.keys(p.format.tags || {}).some(k => /title|artist|date|location|make|model|creation_time|comment/i.test(k)), `${label} : étiquettes ${JSON.stringify(p.format.tags)}`);
                if (label === 'mp4' || label === 'mov') assert.strictEqual(p.streams.find(x => x.codec_type === 'video').codec_name, 'mpeg4', 'copie de flux : le même codec');
            }
        }
        assert.ok(!mp3[0].subarray(0, 3).equals(Buffer.from('ID3')), 'pas d’en-tête ID3'); assert.ok(!mp3[0].includes(Buffer.from('TAG')), 'pas d’ID3v1');
        assert.ok(!mp3[0].includes(Buffer.from('APIC')), 'pas de pochette');
        assert.ok(/vidéos? ou sons? dans medias\//.test(ex.readme) && ex.readme.includes(ex.failed), 'LISEZ-MOI le dit');
        assert.deepStrictEqual(fs.readdirSync(tmpdir).filter(f => /^lca[ve]/.test(f)), [], 'aucun fichier temporaire laissé');
    });
    t('les médias de la base ne sont pas touchés', () => { for (const f of FILES) assert.ok(fs.readFileSync(path.join(media, f)).equals(ORIG[f]), f); });
    t('page seule (.html, tout dedans) : la vidéo et le son en data: sont nettoyés aussi', () => {
        const r = build('inline');
        assert.strictEqual(r.sum.av_clean, 4, JSON.stringify(r.sum));
        const datas = [...r.one.matchAll(/data:(?:video|audio)\/[a-z0-9.+-]+;base64,([A-Za-z0-9+/=]+)/g)].map(m => Buffer.from(m[1], 'base64'));
        assert.strictEqual(datas.length, 5, String(datas.length));
        for (const b of datas) { if (!b.equals(ORIG['pas-une-video.mp4'])) assert.deepStrictEqual(left(b), [], 'il reste ' + left(b).join(', ')); }
    });
    t('le résumé avant l’export (« check ») : FFmpeg trouvé, aucune alerte, FFmpeg pas lancé', () => {
        const r = build('check');
        assert.strictEqual(r.sum.av_ffmpeg, true); assert.strictEqual(r.sum.av_kept, 0); assert.strictEqual(r.sum.av_note, ''); assert.strictEqual(r.sum.av_clean, 0);
    });
} else {
    console.log('… FFmpeg n’est pas installé ici : la partie « avec FFmpeg » est sautée (seule la partie « sans FFmpeg » tourne).');
}

t('sans FFmpeg : fichiers tels quels (comme avant), et la phrase simple dans le résumé, l’export et LISEZ-MOI', () => {
    const c = build('check', {LCNDA_TEST_NO_FFMPEG: '1'});
    assert.strictEqual(c.sum.av_ffmpeg, false); assert.strictEqual(c.sum.av, 5); assert.strictEqual(c.sum.av_kept, 5);
    assert.strictEqual(c.sum.av_note, 'Vidéos et sons : leurs infos cachées (lieu GPS, appareil) sont restées, car FFmpeg n’est pas installé sur cet ordinateur.');
    const e = build('export', {LCNDA_TEST_NO_FFMPEG: '1'});
    assert.strictEqual(e.sum.av_kept, 5); assert.strictEqual(e.sum.av_clean, 0); assert.strictEqual(e.sum.av_note, e.kept);
    const outs = Object.values(e.av).map(v => Buffer.from(v, 'base64'));
    for (const f of FILES) assert.ok(outs.some(b => b.equals(ORIG[f])), `${f} : tel quel`);
    assert.ok(e.readme.includes('⚠️ ' + e.kept), 'LISEZ-MOI le dit');
});

t('sans vidéo ni son : aucune phrase', () => {
    const r = php(String.raw`
[$row, $site] = website_load($pdo, ${seed.id});
$site['pages'][0]['html'] = '<p>Rien à voir</p>';
$b = website_build($pdo, $site, 'export');
echo json_encode($b['summary']);`, {LCNDA_TEST_NO_FFMPEG: '1'});
    assert.strictEqual(r.av, 0); assert.strictEqual(r.av_kept, 0); assert.strictEqual(r.av_note, '');
});

t('les phrases : mêmes dans PHP et JS, traduites ; l’aide FFmpeg du convertisseur reprise', () => {
    const phpSrc = fs.readFileSync(path.join(root, 'lib/website.php'), 'utf8'), js = fs.readFileSync(path.join(root, 'assets/js/heritage-site-web.js'), 'utf8');
    const en = JSON.parse(fs.readFileSync(path.join(root, 'assets/i18n/en.json'), 'utf8'));
    for (const k of ['KEPT', 'FAILED']) {
        const p = (new RegExp(`const SITE_AV_${k}_NOTE = '([^']+)'`).exec(phpSrc) || [])[1], j = (new RegExp(`const AV_${k}_NOTE = '([^']+)'`).exec(js) || [])[1];
        assert.ok(p && p === j, `${k} : ${p} ≠ ${j}`);
        const tr = en[p] ?? en.t?.[p] ?? (en.strings || {})[p];
        assert.ok(typeof tr === 'string' && /FFmpeg/.test(tr) && tr !== p, `${k} : traduction anglaise (${tr})`);
    }
    assert.ok(/ext\.convert\?\.help\?\.\(\{why:/.test(js), 'reprend l’aide du convertisseur');
    assert.ok(/function ffmpegHelp\(o = \{\}\)/.test(fs.readFileSync(path.join(root, 'assets/js/app-convertir.js'), 'utf8')), 'ffmpegHelp({why})');
    assert.ok(/x-lcnda-av-kept/.test(js) && /website_av_headers\(\$b\['summary'\]\)/.test(phpSrc), 'le .zip téléchargé le dit aussi');
    assert.ok(/proc_open\(\$args,/.test(phpSrc) && /'bypass_shell' => true/.test(phpSrc), 'lancé sans shell');
});

// 4. dans l'app (navigateur, sans FFmpeg) : la fenêtre d'export dit la phrase, avec « Comment installer FFmpeg » (l'aide du
//    convertisseur) ; le .zip téléchargé le redit (bandeau). Navigateur : lancer avec flock comme les autres essais de navigateur.
(async () => {
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
    if (!chromium || process.env.LCNDA_SKIP_BROWSER === '1') { console.log('… pas de navigateur (playwright) : la partie « dans l’app » est sautée.'); }
    else {
        const net = require('net'), {spawn} = require('child_process');
        const port = await new Promise(res => { const sv = net.createServer(); sv.listen(0, '127.0.0.1', () => { const pp = sv.address().port; sv.close(() => res(pp)); }); });
        const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=1024M', '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env: {...env, LCNDA_TEST_NO_FFMPEG: '1', PHP_CLI_SERVER_WORKERS: '4'}, stdio: 'ignore'});
        const base = `http://127.0.0.1:${port}/`;
        const browser = await chromium.launch();
        try {
            for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
            const pg = await (await browser.newContext({viewport: {width: 1440, height: 900}, acceptDownloads: true})).newPage();
            const errs = []; pg.on('pageerror', e => errs.push(e.message));
            await pg.goto(base, {timeout: 90000});
            await pg.waitForFunction(() => window.LCNDA_EXT?.siteWeb && window.LCNDA_EXT?.siteKit && window.LCNDA_EXT?.convert?.help && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000})
                .catch(async e => { console.log(await pg.evaluate(() => JSON.stringify({w: !!window.LCNDA_EXT?.siteWeb, k: !!window.LCNDA_EXT?.siteKit, c: !!window.LCNDA_EXT?.convert?.help, s: !!window.LCNDA_APP?.state?.csrf})), errs.slice(0, 5), (await (await fetch(base + 'api.php?action=bootstrap')).text()).slice(0, 400)); throw e; });
            await pg.evaluate(id => window.LCNDA_EXT.siteWeb.open({id}), seed.id);
            await pg.waitForFunction(() => window.LCNDA_EXT.siteWeb.current?.id, null, {timeout: 20000});
            await pg.evaluate(() => { window.LCNDA_EXT.siteWeb.current.exportDialog(); });
            await pg.waitForSelector('dialog[open] .ui-export-info [data-sw-ffhelp]', {timeout: 20000});
            const info = await pg.evaluate(() => document.querySelector('dialog[open] .ui-export-info').textContent);
            t('dans l’app : la fenêtre d’export dit que les infos cachées restent, avec « Comment installer FFmpeg »', () => {
                assert.ok(info.includes('Vidéos et sons : leurs infos cachées (lieu GPS, appareil) sont restées, car FFmpeg n’est pas installé sur cet ordinateur.'), info);
                assert.ok(/Comment installer FFmpeg/.test(info), info);
            });
            await pg.click('dialog[open] .ui-export-info [data-sw-ffhelp]');
            await pg.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some(d => d.classList.contains('cv-ffdlg')), null, {timeout: 10000});
            const help = await pg.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].find(x => x.classList.contains('cv-ffdlg')); const r = {text: d.textContent, again: !!d.querySelector('[data-cv-ffagain]')}; d.querySelector('[type=submit]')?.click(); return r; });
            t('« Comment installer FFmpeg » : l’aide du convertisseur, avec la raison du site et les étapes', () => {
                assert.ok(/Installer FFmpeg/.test(help.text) && /lieu GPS et l’appareil des vidéos/.test(help.text), help.text.slice(0, 300));
                assert.ok(/brew install ffmpeg/.test(help.text) && /winget install/.test(help.text) && /apt install ffmpeg/.test(help.text), 'les étapes Mac, Windows, Linux');
                assert.ok(!help.again && !/Fabriquer des MP4/.test(help.text), 'pas le texte du MP4 ni « ↻ Chercher »');
            });
            await pg.evaluate(() => [...document.querySelectorAll('dialog[open].ui-export [data-ui-x]')].pop()?.click());
            const dl = pg.waitForEvent('download', {timeout: 60000});
            await pg.evaluate(() => window.LCNDA_EXT.siteWeb.current.download('zip'));
            await dl;
            await pg.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /FFmpeg n’est pas installé/.test(x.textContent)), null, {timeout: 10000}).catch(() => {});
            const toastTxt = await pg.evaluate(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).join(' | '));
            t('le .zip téléchargé : un bandeau le redit, avec « Comment installer FFmpeg »', () => {
                assert.ok(/FFmpeg n’est pas installé sur cet ordinateur/.test(toastTxt) && /Comment installer FFmpeg/.test(toastTxt), toastTxt);
                assert.deepStrictEqual(errs, []);
            });
        } catch (e) { fails++; console.log('✗ dans l’app\n  ' + String(e && e.stack || e).split('\n').slice(0, 20).join('\n  ')); }
        finally { await browser.close(); proc.kill(); }
    }
    fs.rmSync(tmp, {recursive: true, force: true});
    console.log(fails ? `✗ ${fails} essai(s) raté(s)` : `✓ ${n} essais réussis`);
    process.exit(fails ? 1 : 0);
})();
