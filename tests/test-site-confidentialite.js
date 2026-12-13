'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔒 Mon site web : rien ne part en ligne pour une personne vivante, peut-être vivante, confidentielle, ni un événement
 * confidentiel :   node tests/test-site-confidentialite.js
 * Serveur « php -S » sur une base neuve :
 *  - Pierre MAZAUD (1820-1890), ancien bien décédé : il paraît (pas de sur-masquage) ;
 *  - Marthe LACOMBE, sa femme : ni date ni décès → cachée SEULEMENT par cl_hidden_people (la règle du partage la laisse passer :
 *    l'âge estimé d'après son fils la fait naître vers 1825) ; leur mariage (à Valombre-les-Noces) ne doit pas paraître ;
 *  - Louis MAZAUD (1850-1920), leur fils ; Hélène DURAND, fiche confidentielle ;
 *  - un événement confidentiel de Pierre (à Valombre-le-Secret) ; une photo « Photo de famille au jardin » reliée à Pierre et
 *    étiquetée avec Marthe ; une photo « Portrait de Pierre » sans personne cachée ;
 *  - des textes libres avec « Marthe LACOMBE » et « Hélène DURAND » (page, fichier JS en plus, CSS, nom d'un bloc).
 * Le site fait de blocs (fiche, arbre, frise, carte, photos, lieu, chiffres) est fabriqué : .zip, page seule (.html), résumé,
 * et le widget de bureau en fichier ; aucun fichier produit ne contient un de ces éléments. L'aperçu de l'éditeur
 * (website_render) dit que la fiche de Marthe ne sera pas publiée.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-site-conf-'));
const SECRET = 'secret-de-test-0123456789';
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_APP_SECRET: SECRET };
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });

// ce qui ne doit JAMAIS sortir (sous toutes ses formes : noms, lieux d'événements cachés, légendes)
const FORBIDDEN = [/Marthe/i, /LACOMBE/i, /H[ée]l[èe]ne/i, /DURAND/i, /Valombre-le-Secret/i, /Valombre-les-Noces/i, /Photo de famille au jardin/i, /jardin\.jpg/i, /Cavalier secret/i];
const leaks = (label, text) => FORBIDDEN.filter(re => re.test(text)).map(re => `${label} : ${re}`);

(async () => {
    {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = static function (string $tag) use ($pdo): int { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$tag]); $id = (int) $s->fetchColumn(); if (!$id) { throw new RuntimeException('type ' . $tag); } return $id; };
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES
  (1,'Pierre','MAZAUD','male','unknown',0,0),(2,'Marthe','LACOMBE','female','unknown',0,0),(3,'Louis','MAZAUD','male','unknown',1,0),(4,'Hélène','DURAND','female','deceased',0,1)");
$pdo->exec("INSERT INTO places(id,name,county,latitude,longitude) VALUES(1,'Tulle','Corrèze',45.267,1.771),(2,'Valombre-les-Noces','',45.1,1.5),(3,'Valombre-le-Secret','',44.9,1.2),(4,'Uzerche','Corrèze',45.42,1.56)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,description,is_private) VALUES(?,?,?,?,?,?,?,?,?,?)");
$ev->execute(['person', 1, null, $t('BIRT'), '3 mai 1820', 1820, '1820-05-03', 1, '', 0]);
$ev->execute(['person', 1, null, $t('DEAT'), '9 juin 1890', 1890, '1890-06-09', 4, '', 0]);
$ev->execute(['person', 1, null, $t('RESI'), '12 mars 1861', 1861, '1861-03-12', 3, 'Cavalier secret', 1]); // confidentiel
$ev->execute(['family', null, 1, $t('MARR'), '1 février 1845', 1845, '1845-02-01', 2, '', 0]);         // couple avec Marthe (cachée)
$ev->execute(['person', 3, null, $t('BIRT'), '1850', 1850, '1850', 1, '', 0]);
$ev->execute(['person', 3, null, $t('DEAT'), '1920', 1920, '1920', 4, '', 0]);
$ev->execute(['person', 4, null, $t('BIRT'), '1800', 1800, '1800', 1, '', 0]);
$ev->execute(['person', 4, null, $t('DEAT'), '1870', 1870, '1870', 1, '', 0]);
foreach (['portrait.jpg' => [40, 90, 140], 'jardin.jpg' => [30, 140, 40]] as $f => $c) { $im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, ...$c)); imagejpeg($im, MEDIA_DIR . '/' . $f, 90); }
$pdo->exec("INSERT INTO media(id,title,filename,media_type) VALUES(1,'Portrait de Pierre','portrait.jpg','image'),(2,'Photo de famille au jardin','jardin.jpg','image')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1),(2,'person',1)");
$pdo->exec("INSERT INTO media_tags(media_id,person_id,x,y,w,h) VALUES(2,2,0.1,0.1,0.3,0.3)"); // Marthe repérée sur la photo du jardin
echo 'ok';`], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    }
    // la règle du partage seule laisse passer Marthe : c'est bien cl_hidden_people qui la cache (sinon le test ne prouve rien)
    {
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); require_once 'lib/gedcom.php'; require_once 'lib/carte_libre.php';
$src = file_get_contents('api.php'); foreach (['person_select(): string', 'export_death_cutoff_year(): ?int'] as $fn) { $i = strpos($src, 'function ' . $fn); eval(substr($src, $i, strpos($src, "\n}\n", $i) + 3 - $i)); } // les mêmes fonctions que l'app (api.php)
$all = $pdo->query(person_select())->fetchAll(); $fam = $pdo->query('SELECT * FROM families')->fetchAll();
$share = gedcom_share_hidden($pdo, $all, $fam); $cl = cl_hidden_people($pdo, [1, 2, 3, 4]); $pv = website_privacy($pdo);
echo json_encode(['share' => array_map('strval', array_keys($share)), 'cl' => array_map('strval', array_keys($cl)), 'site' => array_map('strval', array_keys($pv['hidden'])), 'failed' => $pv['failed']]);`], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
        const j = JSON.parse(r.stdout);
        ok(!j.share.includes('2') && j.cl.includes('2'), 'Marthe : la règle du partage la laisse passer, cl_hidden_people la cache ' + r.stdout);
        ok(j.share.includes('4'), 'Hélène : fiche confidentielle (règle du partage)');
        ok(j.site.includes('2') && j.site.includes('4') && !j.site.includes('1') && !j.site.includes('3') && j.failed === false, 'website_privacy : l’union des deux règles, Pierre et Louis paraissent ' + r.stdout);
    }

    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=1024M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    const H = { 'x-carnet-secret': SECRET };
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state', { headers: H }); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
        const boot = await fetch(base + 'api.php?action=bootstrap', { headers: H });
        const cookie = (boot.headers.get('set-cookie') || '').split(';')[0];
        const csrf = (await boot.json()).csrf;
        ok(cookie && csrf, 'session et jeton');
        const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { ...H, cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, csrf }) }); let j = null; try { j = await r.json(); } catch (_) {} return { status: r.status, j }; };
        const get = async q => { const r = await fetch(base + 'api.php?' + new URLSearchParams(q), { headers: { ...H, cookie } }); return { r, status: r.status, buf: Buffer.from(await r.arrayBuffer()) }; };

        const blk = (kind, attrs = '', name = '') => `<section data-lc-block="${kind}"${name ? ` data-lc-name="${name}"` : ''}${attrs}></section>`;
        const site = {
            settings: { title: 'La famille MAZAUD' }, theme: {}, css: '/* pour Marthe LACOMBE */ body{color:#222}', js: 'console.log("Hélène DURAND");',
            pages: [
                { id: 'p1', name: 'Accueil', html: '<h1>Nos ancêtres</h1><p>Un mot de Marthe LACOMBE et de LACOMBE Marthe, avec Hélène DURAND.</p>'
                    + blk('person', ' data-person="1"', 'Fiche de Pierre MAZAUD') + blk('person', ' data-person="2"', 'Fiche de Marthe LACOMBE') + blk('person', ' data-person="4"', 'Fiche de Hélène DURAND')
                    + blk('person', ' data-person="3"') + blk('tree', ' data-person="3" data-gens="3"', 'Arbre de Louis') + blk('timeline', ' data-person="1"', 'Frise de Pierre')
                    + blk('map', ' data-person="1" data-fond="svg"', 'Carte de Pierre') + blk('map', ' data-person="3" data-scope="ancestors" data-gens="3" data-fond="svg"')
                    + blk('photos', ' data-person="1"', 'Photos de Pierre') + blk('photos', ' data-person="2"', 'Photos de Marthe LACOMBE')
                    + blk('place', ' data-place="1"') + blk('place', ' data-place="4"') + blk('chart', ' data-chart="prenoms"') + blk('chart', ' data-person="3"')
                    + '<img src="media/jardin.jpg" alt="Le jardin" title="Photo de famille au jardin"><img src="media/portrait.jpg" alt="Pierre">' },
                { id: 'p2', name: 'Famille', slug: 'famille', html: '<p>Pierre MAZAUD épousa Marthe LACOMBE.</p>' + blk('timeline', ' data-person="3"') + blk('tree', ' data-person="2" data-gens="2"') },
            ],
            files: [{ id: 'f1', path: 'js/notes.js', content: 'var x = "Marthe LACOMBE";' }, { id: 'f2', path: 'notes.txt', content: 'Hélène DURAND, Marthe LACOMBE' }],
        };
        const saved = await post('save_website', { name: 'Site confidentialité', data: site });
        ok(saved.status === 200 && saved.j.result.id, 'site enregistré : ' + JSON.stringify(saved.j));
        const id = saved.j.result.id;

        // 1. le .zip : chaque fichier, texte ou image, lu par PHP
        const zr = await get({ action: 'website_export', id });
        ok(zr.status === 200, 'export .zip');
        const zipFile = path.join(dir, 'site.zip'); fs.writeFileSync(zipFile, zr.buf);
        const zj = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', '$z=new ZipArchive();$z->open($argv[1]);$o=[];for($i=0;$i<$z->numFiles;$i++){$n=$z->getNameIndex($i);$o[$n]=base64_encode($z->getFromIndex($i));}echo json_encode($o);', zipFile], { encoding: 'utf8' });
        const files = Object.fromEntries(Object.entries(JSON.parse(zj.stdout)).map(([k, v]) => [k, Buffer.from(v, 'base64').toString('latin1') + '\n' + Buffer.from(v, 'base64').toString('utf8')]));
        const names = Object.keys(files);
        ok(names.includes('index.html') && names.includes('famille.html') && names.includes('js/notes.js'), 'fichiers du site : ' + names.join(', '));
        const allLeaks = [...leaks('noms de fichiers', names.join('\n')), ...names.flatMap(f => leaks(f, files[f]))];
        ok(allLeaks.length === 0, 'aucun fichier du .zip ne contient une personne cachée, un événement confidentiel, la photo étiquetée : ' + allLeaks.join(' ; '));
        const imgs = names.filter(f => /^images\//.test(f));
        ok(imgs.length === 1, 'une seule image : le portrait de Pierre (la photo du jardin, avec Marthe dessus, ne part pas) : ' + imgs.join(', '));
        const idx = files['index.html'];
        ok(/Pierre MAZAUD/.test(idx) && /Louis MAZAUD/.test(idx), 'pas de sur-masquage : Pierre et Louis (anciens bien décédés) paraissent');
        ok(/3 mai 1820/.test(idx) && /Tulle/.test(idx) && /Uzerche/.test(idx), 'pas de sur-masquage : la naissance et le décès de Pierre, ses lieux');
        ok(/Portrait de Pierre/.test(idx) && /lc-galerie/.test(idx), 'pas de sur-masquage : la galerie de Pierre garde son portrait');
        ok(/Fils de Pierre MAZAUD/.test(idx) && !/ et de /.test(idx.match(/Fils de [^<]*/)[0]), 'la fiche de Louis : son père seulement (sa mère cachée n’est pas nommée)');
        ok(/lc-tree-box is-m"><b>Pierre MAZAUD/.test(idx) && /non publié/.test(idx), 'l’arbre de Louis : Pierre, la case de Marthe « non publié »');
        ok(/n’est pas publiée/.test(idx) && /\[nom retiré\]/.test(idx), 'fiches cachées remplacées par la note, noms tapés à la main retirés');
        ok(!/Mariage/.test(idx) && !/1845/.test(idx), 'le mariage avec Marthe (événement de couple) ne paraît pas');
        ok(!/1861/.test(idx) && !/Domicile|Résidence/.test(idx), 'l’événement confidentiel de Pierre ne paraît pas');
        ok(/lc-map-svg/.test(idx), 'la carte de Pierre est dessinée (ses lieux publics)');

        // 2. le résumé de l'export, la page seule (tout dedans), l'aperçu isolé
        const chk = await get({ action: 'website_export_check', id });
        const cj = JSON.parse(chk.buf.toString('utf8'));
        ok(chk.status === 200 && cj.summary.refused >= 1 && leaks('résumé', JSON.stringify(cj.files)).length === 0, 'résumé : la photo refusée comptée ' + JSON.stringify(cj.summary));
        for (const [action, extra] of [['website_export', { format: 'html' }], ['website_preview', {}]]) {
            for (const page of ['index', 'famille']) {
                const r = await get({ action, id, page, ...extra });
                const t = r.buf.toString('utf8');
                ok(r.status === 200 && /Pierre MAZAUD/.test(t), `${action} ${page} : fabriqué`);
                const l = leaks(`${action} ${page}`, t);
                ok(l.length === 0, `${action} ${page} : rien de caché (${l.join(' ; ')})`);
            }
        }

        // 3. le widget de bureau en fichier (il sort de l'app) : pas de Marthe parmi les ancêtres de Louis
        const dw = await get({ action: 'desk_widget_file', kind: 'ancestor' });
        const dwt = dw.buf.toString('utf8');
        ok(dw.status === 200 && /Pierre MAZAUD/.test(dwt), 'widget « Un ancêtre » en fichier : Pierre y est');
        ok(leaks('widget', dwt).length === 0, 'widget « Un ancêtre » en fichier : ni Marthe ni Hélène ' + leaks('widget', dwt).join(' ; '));
        const dwp = await get({ action: 'desk_widget_file', kind: 'photo' });
        ok(dwp.status === 200 && (dwp.buf.toString('utf8').match(/data:image\//g) || []).length === 1, 'widget « Photo du jour » en fichier : seulement le portrait (pas la photo étiquetée)');

        // 4. l'aperçu de l'éditeur (sur l'ordinateur) : il dit ce qui ne sera pas publié
        const rr = await get({ action: 'website_render', blocks: JSON.stringify([{ kind: 'person', person: '2' }, { kind: 'person', person: '1' }]) });
        const rj = JSON.parse(rr.buf.toString('utf8'));
        ok(/n’est pas publiée sur le site/.test(rj.html[0]) && /peut-être vivante/.test(rj.html[0]) && !/Marthe/.test(rj.html[0]), 'aperçu de l’éditeur : la fiche de Marthe annonce qu’elle ne sera pas publiée');
        ok(/Pierre MAZAUD/.test(rj.html[1]), 'aperçu de l’éditeur : Pierre paraît');

        // 5. le site familial complet (v5a) sur la même base : pas de page pour Marthe
        const v5 = await post('save_website', { id, name: 'Site confidentialité', data: { ...site, v5a: { people: true, search: true, sitemap: true, url: 'https://exemple.test/', og: true } } });
        ok(v5.status === 200, 'site v5a enregistré');
        const vr = await fetch(`${base}api.php?action=website_v5a`, { method: 'POST', headers: { ...H, cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ id, mode: 'zip', csrf }) });
        ok(vr.status === 200, 'site familial complet : .zip ' + vr.status);
        const vz = path.join(dir, 'v5a.zip'); fs.writeFileSync(vz, Buffer.from(await vr.arrayBuffer()));
        const vj = JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', '$z=new ZipArchive();$z->open($argv[1]);$o=[];for($i=0;$i<$z->numFiles;$i++){$n=$z->getNameIndex($i);$o[$n]=base64_encode($z->getFromIndex($i));}echo json_encode($o);', vz], { encoding: 'utf8' }).stdout);
        const vLeaks = [...leaks('noms', Object.keys(vj).join('\n')), ...Object.entries(vj).flatMap(([f, b]) => leaks(f, Buffer.from(b, 'base64').toString('utf8')))];
        ok(vLeaks.length === 0, 'site familial complet : rien de caché dans aucun fichier ' + vLeaks.join(' ; '));
        ok(Object.entries(vj).some(([f, b]) => /^personnes\//.test(f) && /Pierre/.test(Buffer.from(b, 'base64').toString('utf8'))), 'site familial complet : la page de Pierre existe');

        console.log(`✓ ${n} vérifications : rien de vivant, peut-être vivant, confidentiel ou privé ne part dans le site`);
    } finally {
        proc.kill();
        fs.rmSync(dir, { recursive: true, force: true });
    }
})().catch(e => { console.error(e); process.exit(1); });
