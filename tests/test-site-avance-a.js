'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Mon site web, version avancée — 1re moitié (idées 1 à 13 de docs/design/site-web-avance.html) :
 *   node tests/test-site-avance-a.js      (navigateur : flock …/browser2.lock timeout 1200 node tests/test-site-avance-a.js)
 * Base neuve (noms inventés) : Pierre MAZAUD (1820-1890) et Marthe LACOMBE (cachée : cl_hidden_people) → Louis MAZAUD (1850-1920) ;
 * Louis → Jean MAZAUD (1880-1950) et Hélène DURAND (fiche confidentielle) → Paul VALOMBRE (1905-1975, descendant d'une cachée).
 * 1. sources : scripts valides, textes traduits (TSV), licence de pdf.js, rien d'interdit (eval, on*=, confirm…) ;
 * 2. export .zip : structure (script, plan du site, images légères <picture>/srcset/WebP), chaque bloc rendu (grille, onglets, accordéon,
 *    cartes, compte à rebours, avant/après, grande citation, chiffres, alerte, haut de page, arbre et frise interactifs, mur, chiffres de la
 *    famille, acte, PDF), thème, clair/sombre, fil d'Ariane ; AUCUNE fuite (noms cachés, photo étiquetée, descendants d'une cachée) ;
 * 3. page verrouillée : sans mot de passe, vide ; avec (site familial complet), chiffrée, photo comprise, rien en clair ;
 * 4. sous-site d'une branche (.zip) : sa page « Notre branche », ses couleurs, sans fuite ; images AVIF/WebP du navigateur : vérifiées ;
 * 5. navigateur : le site exporté ouvert d'un double-clic (file://) à 390 px : sans erreur ni débordement, arbre (zoom), visionneuse
 *    (clavier), onglets, clair/sombre, page verrouillée ouverte avec le mot de passe ; dans l'app : la fenêtre « ✨ Avancé », CSP.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-site-avA-'));
const SECRET = 'secret-de-test-0123456789';
const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_APP_SECRET: SECRET, PHP_CLI_SERVER_WORKERS: '4' };
fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
const FORBIDDEN = [/Marthe/i, /LACOMBE/i, /(?<!Sainte-)H[ée]l[èe]ne/i, /DURAND/i, /Paul VALOMBRE/i, /jardin\.jpg/i, /Photo de famille au jardin/i];
const leaks = (label, text) => FORBIDDEN.filter(re => re.test(text)).map(re => `${label} : ${re}`);
const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
const readZip = file => Object.fromEntries(Object.entries(JSON.parse(spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', '$z=new ZipArchive();$z->open($argv[1]);$o=[];for($i=0;$i<$z->numFiles;$i++){$n=$z->getNameIndex($i);$o[$n]=base64_encode($z->getFromIndex($i));}echo json_encode($o);', file], { encoding: 'utf8' }).stdout)).map(([k, v]) => [k, Buffer.from(v, 'base64')]));
const unzip = (file, to) => { fs.mkdirSync(to, { recursive: true }); php(`$z=new ZipArchive(); if($z->open(${JSON.stringify(file)})!==true) exit(1); $z->extractTo(${JSON.stringify(to)}); $z->close();`); };

(async () => {
    /* ── 1. les sources ── */
    const ED = src('assets/js/heritage-site-web-avance.js'), RT = src('assets/js/site-avance-lcnda.js'), LIB = src('lib/website_avance.php');
    for (const f of ['assets/js/heritage-site-web-avance.js', 'assets/js/site-avance-lcnda.js', 'assets/js/heritage-site-web.js', 'assets/js/heritage-site-web-v5a.js']) { ok(spawnSync(process.execPath, ['--check', path.join(appRoot, f)]).status === 0, `${f} : syntaxe`); }
    for (const f of ['lib/website_avance.php', 'lib/website.php', 'lib/website_v5a.php', 'api.php']) { ok(spawnSync(phpPath, ['-l', path.join(appRoot, f)], { encoding: 'utf8' }).status === 0, `${f} : syntaxe`); }
    for (const [name, code] of [['éditeur', ED], ['script du site', RT]]) {
        ok(!/\beval\s*\(|new Function\s*\(|\bconfirm\s*\(|\bprompt\s*\(|\balert\s*\(/.test(code), `${name} : ni eval, ni new Function, ni confirm/prompt/alert`);
        ok(!/\son[a-z]+\s*=\s*["'`]/.test(code), `${name} : aucun on*= dans le HTML fabriqué`);
        ok(!/https?:\/\/(?!www\.w3\.org)/.test(code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), `${name} : aucune adresse en ligne (CDN)`);
    }
    ok(!/innerHTML/.test(RT), 'script du site : jamais innerHTML');
    ok(/Personne #/.test(ED + RT + LIB) === false, 'jamais « Personne #id »');
    const tsv = src('assets/i18n/src/site-avance-a.tsv').split('\n').slice(1).map(l => l.split(' ¦ ')[0]);
    ok(tsv.length > 100 && src('assets/i18n/src/site-avance-a.tsv').startsWith('fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl'), 'TSV site-avance-a : en-tête et lignes');
    const lits = [...ED.matchAll(/i18n\('((?:[^'\\]|\\.)*)'/g)].map(m => m[1].replace(/\\'/g, "'"));
    const allTsv = new Set(fs.readdirSync(path.join(appRoot, 'assets/i18n/src')).filter(f => f.endsWith('.tsv')).flatMap(f => src(`assets/i18n/src/${f}`).split('\n').map(l => l.split(' ¦ ')[0])));
    const miss = [...new Set(lits)].filter(l => !allTsv.has(l));
    ok(miss.length === 0, 'chaque texte de l’éditeur est traduit : ' + miss.slice(0, 8).join(' | '));
    ok(/pdf\.js/i.test(src('README.md')) && /Apache-2\.0/.test(src('README.md')) && fs.existsSync(path.join(appRoot, 'assets/vendor/pdfjs/LICENSE')), 'pdf.js : licence livrée et listée');
    ok(/heritage-site-web-avance\.js\?v=\d+/.test(src('index.php')), 'index.php charge l’éditeur avancé');
    {   // l'éditeur, chargé dans Node : blocs, modèles et réglages
        const A = require('../assets/js/heritage-site-web-avance.js');
        ok(['grille', 'onglets', 'accordeon', 'cartes', 'rebours', 'avap', 'grandecitation', 'chiffres', 'alerte', 'haut', 'arbrevif', 'frisevive', 'mur', 'chiffresvifs', 'acte', 'pdf'].every(k => A.BLOCKS.some(b => b.key === k)), 'les 16 blocs avancés');
        ok(['lieu', 'source', 'evenement', 'objet', 'cousinade'].every(k => A.PAGE_TPLS.some(t => t.key === k)) && A.SITE_TPL.key === 'cousinade', 'modèles de pages + site cousinade');
        ok(A.THEMES.length === 6, '6 thèmes tout faits');
        const c = A.clean({ theme: 'pirate', locked: ['p2', 'X!'], parents: { p2: 'p2', p3: 'p2' }, branches: [{ name: 'Côté MAZAUD', person: 1, primary: 'red' }, { name: '' }] }, [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }]);
        ok(c.theme === '' && c.locked.join() === 'p2' && c.parents.p3 === 'p2' && !c.parents.p2 && c.branches.length === 1 && c.branches[0].primary === '#2f4f6f' && c.lightbox === true, 'réglages nettoyés ' + JSON.stringify(c));
        const grid = A.BLOCKS.find(b => b.key === 'grille').html({}, { n: 4 });
        ok((grid.match(/class="lc-col"/g) || []).length === 4 && /lc-mob-pile/.test(grid), 'grille : 4 colonnes, empilées sur téléphone');
    }

    /* ── la base ── */
    php(String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = static function (string $tag) use ($pdo): int { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$tag]); return (int) $s->fetchColumn(); };
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES
  (1,'Pierre','MAZAUD','male','unknown',0,0),(2,'Marthe','LACOMBE','female','unknown',0,0),(3,'Louis','MAZAUD','male','unknown',1,0),(4,'Hélène','DURAND','female','deceased',0,1),
  (5,'Jean','MAZAUD','male','deceased',0,0),(6,'Paul','VALOMBRE','male','deceased',0,0)");
$pdo->exec("INSERT INTO places(id,name) VALUES(1,'Tulle'),(4,'Uzerche')");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,3,NULL),(3,4,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(2,5),(2,4),(3,6)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,description,is_private) VALUES(?,?,?,?,?,?,?,?,?,?)");
foreach ([[1,'BIRT',1820,1],[1,'DEAT',1890,4],[3,'BIRT',1850,1],[3,'DEAT',1920,4],[5,'BIRT',1880,1],[5,'DEAT',1950,4],[4,'BIRT',1882,1],[4,'DEAT',1960,1],[6,'BIRT',1905,1],[6,'DEAT',1975,4]] as $e) { $ev->execute(['person', $e[0], null, $t($e[1]), (string) $e[2], $e[2], (string) $e[2], $e[3], '', 0]); }
foreach (['portrait.jpg' => [40, 90, 140], 'jardin.jpg' => [30, 140, 40], 'avant.jpg' => [200, 180, 140]] as $f => $c) { $im = imagecreatetruecolor(1400, 1000); imagefill($im, 0, 0, imagecolorallocate($im, ...$c)); imagejpeg($im, MEDIA_DIR . '/' . $f, 90); }
file_put_contents(MEDIA_DIR . '/registre.pdf', "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n");
$pdo->exec("INSERT INTO media(id,title,filename,media_type,date_text) VALUES(1,'Portrait de Pierre','portrait.jpg','image','1880'),(2,'Photo de famille au jardin','jardin.jpg','image',''),(3,'La maison avant','avant.jpg','image',''),(7,'Registre de Tulle','registre.pdf','document','')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1),(2,'person',1)");
$pdo->exec("INSERT INTO media_tags(media_id,person_id,x,y,w,h) VALUES(2,2,0.1,0.1,0.3,0.3)");
$pdo->exec("UPDATE persons SET portrait_media_id=1 WHERE id=1");
echo 'ok';`);
    const jpg = php(String.raw`$im = imagecreatetruecolor(60, 80); imagefill($im, 0, 0, imagecolorallocate($im, 250, 250, 240)); ob_start(); imagejpeg($im); echo base64_encode(ob_get_clean());`);

    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'memory_limit=1024M', '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    const H = { 'x-carnet-secret': SECRET };
    let browser = null;
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state', { headers: H }); break; } catch (_) { await sleep(100); } }
        const boot = await fetch(base + 'api.php?action=bootstrap', { headers: H });
        const cookie = (boot.headers.get('set-cookie') || '').split(';')[0];
        const csrf = (await boot.json()).csrf;
        const post = async (action, body) => { const r = await fetch(`${base}api.php?action=${action}`, { method: 'POST', headers: { ...H, cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, csrf }) }); const buf = Buffer.from(await r.arrayBuffer()); let j = null; try { j = JSON.parse(buf.toString('utf8')); } catch (_) {} return { status: r.status, j, buf, type: r.headers.get('content-type') || '' }; };
        const get = async q => { const r = await fetch(base + 'api.php?' + new URLSearchParams(q), { headers: { ...H, cookie } }); return { status: r.status, buf: Buffer.from(await r.arrayBuffer()) }; };

        const A = require('../assets/js/heritage-site-web-avance.js');
        const B = k => A.BLOCKS.find(b => b.key === k);
        const parts = [
            '<header class="site-entete"><div class="conteneur"><a href="index.html">La famille MAZAUD</a></div></header>',
            B('alerte').html(), B('grille').html({}, { n: 3 }), B('onglets').html(), B('accordeon').html(), B('cartes').html({}, { list: [{ filename: 'portrait.jpg', title: 'Portrait de Pierre' }] }),
            B('rebours').html({}, { d: '2030-06-01T14:00', what: 'La cousinade' }), B('avap').html({}, { a: { filename: 'avant.jpg', title: 'La maison avant' }, b: { filename: 'portrait.jpg', title: 'Après' } }),
            B('grandecitation').html(), B('chiffres').html(), B('haut').html(),
            '<section class="section"><div class="lc-bloc" data-lc-block="arbrevif" data-person="3" data-gens="4" data-branche="1"></div></section>',
            '<section class="section"><div class="lc-bloc" data-lc-block="frisevive" data-person="3" data-scope="ancetres"></div></section>',
            '<section class="section"><div class="lc-bloc" data-lc-block="mur" data-person="1" data-gens="4"></div></section>',
            '<section class="section"><div class="lc-bloc" data-lc-block="mur" data-person="1" data-gens="4" data-style="eventail"></div></section>',
            '<section class="section"><div class="lc-bloc" data-lc-block="mur" data-person="2"></div></section>',
            '<section class="section"><div class="lc-bloc" data-lc-block="arbrevif" data-person="4"></div></section>',
            '<section class="section"><div class="lc-bloc" data-lc-block="chiffresvifs"></div></section>',
            '<section class="section"><div class="lc-bloc" data-lc-block="pdf" data-media="7" data-pages="1" data-titre="Registre de Tulle"></div></section>',
            A.BLOCKS.find(b => b.key === 'acte').html({}, { m: { filename: 'portrait.jpg', title: 'Acte de naissance' }, lines: ['L’an mil huit cent vingt', 'le trois mai'], src: 'AD19, 2E 12', top: 8, bot: 8 }),
            '<figure class="image"><img src="media/portrait.jpg" alt="Pierre"></figure><img src="media/jardin.jpg" alt="Le jardin">',
            '<footer class="site-pied"><p>Fin</p></footer>',
        ];
        const site = {
            settings: { title: 'La famille MAZAUD', lang: 'fr' }, theme: { primary: '#5a3e1b' }, css: '', js: '',
            frozen: { 'pdf:7:1': `data:image/jpeg;base64,${jpg}` },
            pages: [
                { id: 'p1', name: 'Accueil', html: parts.join('\n') },
                { id: 'p2', name: 'Histoire', slug: 'histoire', html: '<header><a href="index.html">Accueil</a></header><h1>Histoire</h1><p>Texte.</p>' },
                { id: 'p3', name: 'Coffre', slug: 'coffre', html: '<header><a href="index.html">Accueil</a></header><h1>Trésor caché de la famille</h1><img src="media/avant.jpg" alt="La maison">' },
            ],
            avA: { theme: 'archives', toggle: true, crumbs: true, plan: true, lightbox: true, light: { on: true, webp: true }, locked: ['p3'], parents: { p3: 'p2' }, branches: [{ id: 'bmz', name: 'Côté MAZAUD', person: 1, personName: 'Pierre MAZAUD', primary: '#123456', accent: '#abcdef' }] },
        };
        const saved = await post('save_website', { name: 'Site avancé', data: site });
        ok(saved.status === 200 && saved.j.result.id, 'site enregistré ' + JSON.stringify(saved.j).slice(0, 200));
        const id = saved.j.result.id;
        const back = await get({ action: 'website', id });
        const bj = JSON.parse(back.buf.toString('utf8'));
        const data = bj.result?.data || bj.data || bj.website?.data || {};
        ok(data.avA?.theme === 'archives' && data.avA.locked.join() === 'p3' && data.avA.branches[0].primary === '#123456' && data.avA.branches[0].personName === 'Pierre MAZAUD', 'site.avA gardé à l’enregistrement (avec le nom de la personne de la branche, jamais un numéro)');
        ok(data.frozen?.['pdf:7:1'], 'la page du PDF (frozen pdf:7:1) gardée');

        /* ── 2. l'export .zip ── */
        const zr = await get({ action: 'website_export', id });
        ok(zr.status === 200, 'export .zip ' + zr.status + ' ' + zr.buf.toString('utf8').slice(0, 300));
        const zipFile = path.join(dir, 'site.zip'); fs.writeFileSync(zipFile, zr.buf);
        const Z = readZip(zipFile), names = Object.keys(Z), T = f => (Z[f] ? Z[f].toString('utf8') : '');
        ok(['index.html', 'histoire.html', 'coffre.html', 'plan-du-site.html', 'js/avance-lcnda.js', 'css/style.css', 'documents/d7.pdf'].every(f => names.includes(f)), 'structure : ' + names.join(', '));
        const allLeaks = [...leaks('noms de fichiers', names.join('\n')), ...names.flatMap(f => leaks(f, Z[f].toString('latin1') + Z[f].toString('utf8')))];
        ok(allLeaks.length === 0, 'aucune fuite dans le .zip : ' + allLeaks.join(' ; '));
        const idx = T('index.html'), css = T('css/style.css');
        ok(/<script src="js\/avance-lcnda\.js" defer><\/script>/.test(idx) && !/<script>(?!\s*<\/script>)/.test(idx.replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')), 'script à part (CSP : script-src \'self\')');
        ok(/data-lc-theme="archives"/.test(idx) && /font-variant:small-caps/.test(css), '🎨 thème « Archives »');
        ok(/class="lc-av-mode"/.test(idx) && /html\[data-lc-mode=dark\]/.test(css) && /prefers-color-scheme:dark/.test(css), '🌗 bouton clair / sombre et sa palette');
        ok(/class="lc-grille lc-mob-pile"/.test(idx) && /\.lc-grille\.lc-mob-pile\{grid-template-columns:minmax\(0,1fr\)!important\}/.test(css), '🧱 grille, empilée sur téléphone');
        ok(['lc-onglets', 'lc-accordeon', 'lc-cartes', 'lc-rebours', 'lc-avap', 'lc-grande-citation', 'lc-chiffres', 'lc-alerte', 'lc-haut'].every(c => idx.includes(`class="${c}`)), '🧩 les 9 blocs avancés');
        ok(/data-date="2030-06-01T14:00"/.test(idx) && /data-lc-compte="120"/.test(idx), 'compte à rebours, chiffres');
        ok(/class="lc-av-arbre"/.test(idx) && /<b>Pierre MAZAUD<\/b>/.test(idx) && /lc-av-n is-cache">non publié/.test(idx) && /lc-av-dep/.test(idx), '🌳 arbre interactif : Pierre, Marthe « non publié »');
        ok(/class="lc-av-frise"/.test(idx) && /--lc-a0:18\d0/.test(idx) && /lc-av-epoque/.test(idx), '📅 frise interactive avec l’époque');
        const mur = idx.slice(idx.indexOf('class="lc-av-mur"'), idx.indexOf('lc-av-eventail'));
        ok(/Louis MAZAUD/.test(mur) && /Jean MAZAUD/.test(mur) && !/VALOMBRE/.test(mur), '👥 mur : Louis, Jean ; ni Hélène ni son fils Paul');
        ok(/lc-av-eventail/.test(idx) && /<svg viewBox="0 0 600 310"/.test(idx), '👥 mur en éventail');
        ok((idx.match(/n’est pas publiée|ne sera pas publié|pas publié/g) || []).length >= 2, 'mur et arbre d’une personne cachée : la note seule');
        ok(/class="lc-av-chiffres"/.test(idx), '🔢 chiffres de la famille');
        ok(/class="lc-acte"/.test(idx) && /data-lc-zone="8\.00,42\.00"/.test(idx) && /AD19, 2E 12/.test(idx), '📜 acte image + texte, bandes surlignables');
        ok(/class="lc-av-pdf"/.test(idx) && /href="documents\/d7\.pdf" download/.test(idx) && /Registre de Tulle/.test(idx), '📄 PDF en pages + téléchargement');
        ok(/<picture><source type="image\/webp" srcset="images\/[^"]*-480\.webp 480w, [^"]*-960\.webp 960w/.test(idx) && names.some(f => /-480\.webp$/.test(f)) && names.some(f => /-960\.jpg$/.test(f)), '⚡ images légères : <picture>, WebP, plusieurs tailles');
        ok(/data-lc-lb data-lc-date="1880"/.test(idx) || /data-lc-lb[^>]*data-lc-qui="Pierre MAZAUD"/.test(idx), '🔍 visionneuse : légende (date, personnes) sur la photo');
        ok(/aria-current="page">Coffre<\/li>/.test(T('coffre.html')) && />Histoire<\/a>/.test(T('coffre.html')), 'fil d’Ariane : Accueil › Histoire › Coffre (page verrouillée)');
        ok(/<nav class="lc-ariane conteneur"[^>]*><ol><li><a href="index\.html">Accueil<\/a><\/li><li aria-current="page">Histoire<\/li><\/ol><\/nav>/.test(T('histoire.html')), '🧭 fil d’Ariane : Accueil › Histoire');
        ok(/<a href="histoire\.html">Histoire<\/a> *<ul><li><a href="coffre\.html">Coffre<\/a> 🔒/.test(T('plan-du-site.html')) || /histoire\.html">Histoire<\/a><ul><li><a href="coffre\.html">Coffre<\/a> 🔒/.test(T('plan-du-site.html')), '🧭 plan du site : Coffre sous Histoire, marqué 🔒');
        ok(/plan-du-site\.html/.test(idx), 'lien vers le plan du site en bas de page');
        ok(!/Trésor caché/.test(names.map(T).join('\n')) && /elle ne part qu’avec un mot de passe/.test(T('coffre.html')), '🔒 sans mot de passe : la page verrouillée part vide');

        /* ── 3. le verrou étendu : site familial complet, mot de passe ── */
        const v5 = await post('save_website', { id, name: 'Site avancé', data: { ...site, v5a: { lock: true, people: false, sitemap: true, url: 'https://famille-mazaud.example/' } } });
        ok(v5.status === 200, 'site + verrou enregistré');
        const short = await post('website_v5a', { id, mode: 'zip', password: 'court' });
        ok(short.status === 422, 'mot de passe trop court refusé (pages verrouillées, sans pages de personnes)');
        const vr = await post('website_v5a', { id, mode: 'zip', password: 'motdepasse-solide' });
        ok(vr.status === 200 && /zip/.test(vr.type), 'site verrouillé : .zip ' + vr.status + ' ' + vr.buf.toString('utf8').slice(0, 200));
        const vzip = path.join(dir, 'v5a.zip'); fs.writeFileSync(vzip, vr.buf);
        const V = readZip(vzip), vnames = Object.keys(V), VT = f => (V[f] ? V[f].toString('utf8') : '');
        ok(/data-lc5-c="[A-Za-z0-9+/=]{40,}"/.test(VT('coffre.html')) && /js\/verrou-lcnda\.js/.test(VT('coffre.html')) && vnames.includes('js/verrou-lcnda.js'), '🔒 page chiffrée, script du verrou');
        ok(!vnames.some(f => /^images\/m3/.test(f)) && !/Trésor caché/.test(vnames.map(f => V[f].toString('utf8')).join('\n')), '🔒 ni le texte ni la photo de la page ne restent en clair');
        ok(/histoire\.html/.test(VT('sitemap.xml')) && !/coffre\.html/.test(VT('sitemap.xml')), 'sitemap.xml : Histoire oui, la page verrouillée non');
        const vLeaks = vnames.flatMap(f => leaks(f, V[f].toString('utf8')));
        ok(vLeaks.length === 0, 'site verrouillé sans fuite ' + vLeaks.join(' ; '));
        {   // le même calcul que js/verrou-lcnda.js (PBKDF2-SHA-256 → AES-256-GCM), fait ici sans navigateur
            const { webcrypto } = require('node:crypto');
            const cle = JSON.parse((VT('js/verrou-lcnda.js').match(/window\.LCNDA_VERROU_CLE=(\{.*?\});/) || [])[1] || '{}'), co = VT('coffre.html');
            const iv = (co.match(/data-lc5-v="([^"]+)"/) || [])[1] || '', ct = (co.match(/data-lc5-c="([^"]+)"/) || [])[1] || '';
            const unseal = async pw => { const k0 = await webcrypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']); const k = await webcrypto.subtle.deriveKey({ name: 'PBKDF2', salt: Buffer.from(cle.s || '', 'base64'), iterations: cle.i || 1, hash: 'SHA-256' }, k0, { name: 'AES-GCM', length: 256 }, false, ['decrypt']); return Buffer.from(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: Buffer.from(iv, 'base64') }, k, Buffer.from(ct, 'base64'))).toString('utf8'); };
            const clair = await unseal('motdepasse-solide').catch(e => 'ÉCHEC ' + e.message);
            ok(/Trésor caché de la famille/.test(clair) && /<img[^>]+src="data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]{100,}"/.test(clair), '🔒 avec le bon mot de passe : texte et photo (dans la page chiffrée) ' + clair.slice(0, 120));
            ok(await unseal('mauvais-mot-de-passe').then(() => false, () => true), '🔒 un mauvais mot de passe n’ouvre rien');
        }
        await post('save_website', { id, name: 'Site avancé', data: site }); // sans le verrou, pour la suite

        /* ── 4. branche, images du navigateur, demandes refusées ── */
        const br = await post('website_avance', { op: 'branch', id, branch: 'bmz' });
        ok(br.status === 200 && /zip/.test(br.type), '🌿 sous-site de la branche : .zip ' + br.status + ' ' + br.buf.toString('utf8').slice(0, 200));
        const bz = path.join(dir, 'branche.zip'); fs.writeFileSync(bz, br.buf);
        const BZ = readZip(bz), bnames = Object.keys(BZ), BT = f => (BZ[f] ? BZ[f].toString('utf8') : '');
        ok(bnames.includes('notre-branche.html') && /Côté MAZAUD/.test(BT('notre-branche.html')) && /--lc-principale:#123456/i.test(BT('css/style.css')), '🌿 page « Notre branche », couleurs de la branche ' + bnames.join(','));
        ok(/<b>Pierre MAZAUD<\/b>/.test(BT('index.html').slice(BT('index.html').indexOf('lc-av-arbre'))) && !/<b>Louis MAZAUD<\/b> <small>\(1850/.test(BT('index.html').slice(BT('index.html').indexOf('lc-av-arbre'), BT('index.html').indexOf('lc-av-arbre') + 400)), '🌿 un bloc « Suit la branche » prend la personne de la branche');
        const bLeaks = bnames.flatMap(f => leaks(f, BZ[f].toString('utf8')));
        ok(bLeaks.length === 0, '🌿 branche sans fuite ' + bLeaks.join(' ; '));
        ok((await post('website_avance', { op: 'branch', id, branch: 'nope' })).status === 422, 'branche inconnue refusée');
        const need = await get({ action: 'website_avance', op: 'img_need', id });
        ok(need.status === 200 && Array.isArray(JSON.parse(need.buf.toString('utf8')).need), '⚡ img_need (lecture seule)');
        ok((await post('website_avance', { op: 'img_put', file: 'portrait.jpg', w: 480, fmt: 'avif', data: Buffer.from('<?php echo 1; ?>'.repeat(4)).toString('base64') })).status === 422, '⚡ img_put : un faux AVIF refusé');
        ok((await post('website_avance', { op: 'img_put', file: '../../etc/passwd', w: 480, fmt: 'webp', data: 'AAAA' })).status === 422, '⚡ img_put : un fichier hors des médias refusé');
        const fakeAvif = Buffer.concat([Buffer.from([0, 0, 0, 0x1c]), Buffer.from('ftypavif'), Buffer.alloc(40)]);
        ok((await post('website_avance', { op: 'img_put', file: 'portrait.jpg', w: 480, fmt: 'avif', data: fakeAvif.toString('base64') })).status === 200, '⚡ img_put : un AVIF (en-tête) accepté, dossier créé à la demande');
        ok((await post('website_avance', { op: 'zut', id })).status === 422 && !/Action inconnue/.test((await post('website_avance', {})).buf.toString('utf8')), 'website_avance : route connue');
        const rr = await get({ action: 'website_render', blocks: JSON.stringify([{ kind: 'arbrevif', person: '2' }, { kind: 'mur', person: '4' }, { kind: 'pdf', media: '2' }]) });
        const rj = JSON.parse(rr.buf.toString('utf8'));
        ok(rj.html.every(h => !leaks('aperçu', h).length) && rj.avA?.themes?.archives, 'aperçu de l’éditeur : blocs d’une cachée vides, thèmes envoyés');

        /* ── 5. le navigateur ── */
        let pw = null; if (!process.env.SANS_NAVIGATEUR) for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
        if (!pw) { console.log('— navigateur : Playwright absent, partie sautée'); }
        else {
            browser = await pw.chromium.launch();
            const out = path.join(dir, 'export'); unzip(zipFile, out);
            const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, hasTouch: true });
            const page = await ctx.newPage(); const errors = [], outside = [];
            page.on('pageerror', e => errors.push(e.message)); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
            page.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) outside.push(r.url()); });
            await page.goto('file://' + path.join(out, 'index.html')); await sleep(400);
            ok(errors.length === 0, 'file:// : aucune erreur ' + errors.join(' | '));
            ok(outside.length === 0, 'file:// : aucun appel réseau ' + outside.join(' '));
            const of = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, trop: [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 5).map(e => `${e.tagName}.${e.className}:${Math.round(e.getBoundingClientRect().right)}`) }));
            ok(of.sw <= of.w + 1, '390 px : rien ne déborde ' + JSON.stringify(of));
            ok(await page.evaluate(() => document.documentElement.classList.contains('lc-js') && document.querySelectorAll('.lc-onglets-barre [role=tab]').length === 3 && document.querySelectorAll('.lc-onglet[hidden]').length === 2), 'onglets construits');
            ok(await page.evaluate(() => /\d/.test(document.querySelector('.lc-rebours b')?.textContent || '')), 'compte à rebours qui tourne');
            const tr0 = await page.$eval('.lc-av-arbre-plan', e => e.style.transform);
            await page.click('.lc-av-arbre .lc-av-boutons button:first-child'); const tr1 = await page.$eval('.lc-av-arbre-plan', e => e.style.transform);
            ok(tr0 !== tr1 && /scale\(1\.25\)/.test(tr1), '🌳 arbre : ＋ zoome ' + tr1);
            await page.click('.lc-av-arbre .lc-av-boutons button:last-child'); ok(await page.$eval('.lc-av-arbre-plan', e => /scale\(1\)/.test(e.style.transform)), '🌳 arbre : ⟲ recentre'); await page.$eval('.lc-av-arbre', e => e.scrollIntoView({ block: 'start' })); await page.click('.lc-av-arbre .lc-av-dep'); // (le bouton « haut de page », fixe en bas, ne doit pas être sous le doigt)
            ok(await page.$eval('.lc-av-arbre .lc-av-dep', b => b.getAttribute('aria-expanded') === 'false'), '🌳 arbre : replier une branche');
            await page.click('.lc-av-mode'); ok(await page.evaluate(() => document.documentElement.getAttribute('data-lc-mode') === 'dark'), '🌗 clair / sombre');
            await page.locator('figure.image img').scrollIntoViewIfNeeded(); await page.click('figure.image img');
            ok(await page.$('.lc-lb[role=dialog]') !== null, '🔍 visionneuse ouverte au clic');
            await page.keyboard.press('ArrowRight'); await page.keyboard.press('Escape');
            ok(await page.$('.lc-lb') === null && errors.length === 0, '🔍 visionneuse : clavier, Échap ferme');
            const ofDark = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
            ok(ofDark.sw <= ofDark.w + 1, '390 px (sombre) : rien ne déborde');
            // la page verrouillée, ouverte avec le mot de passe (file://)
            const vout = path.join(dir, 'export-verrou'); unzip(vzip, vout);
            await page.goto('file://' + path.join(vout, 'coffre.html')); await sleep(200);
            await page.fill('.lc5-form input[type=password]', 'motdepasse-solide'); await page.click('.lc5-form button[type=submit]');
            await page.waitForFunction(() => /Trésor caché/.test(document.body.textContent), null, { timeout: 20000 });
            ok(await page.waitForFunction(() => [...document.querySelectorAll('img')].some(i => i.src.startsWith('data:image/') && i.complete && i.naturalWidth > 0), null, { timeout: 10000 }).then(() => true, () => false), '🔒 page ouverte : texte et photo déchiffrés');
            ok(errors.length === 0, 'page verrouillée : aucune erreur ' + errors.join(' | '));
            await ctx.close();

            // dans l'app : la fenêtre « ✨ Avancé », sans erreur de CSP
            const actx = await browser.newContext({ viewport: { width: 1280, height: 900 }, extraHTTPHeaders: H });
            const ap = await actx.newPage(); const aerr = [];
            ap.on('pageerror', e => aerr.push(e.message)); ap.on('console', m => { if (m.type() === 'error' && /Content Security Policy|Refused to/i.test(m.text())) aerr.push(m.text()); });
            ap.on('dialog', d => { aerr.push('dialogue natif : ' + d.message()); d.dismiss(); });
            await ap.goto(base, { waitUntil: 'domcontentloaded', timeout: 120000 }); // (machine chargée : l’app entière met parfois plus de 30 s à finir « load »)
            await ap.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.siteWeb && window.LCNDA_EXT?.siteAvance && window.LCNDA_EXT?.siteKit, null, { timeout: 120000 });
            ok(await ap.evaluate(() => window.LCNDA_EXT.siteKit.BLOCKS.some(b => b.key === 'arbrevif') && window.LCNDA_EXT.siteKit.GROUPS.some(g => g[0] === 'avance') && window.LCNDA_EXT.siteKit.TEMPLATES.some(t => t.key === 'cousinade')), 'app : blocs, groupe et modèle branchés');
            await ap.evaluate(i => window.LCNDA_EXT.siteWeb.open({ id: i }), id);
            await ap.waitForSelector('.sw-bar [data-sw-cmd="avA"]', { timeout: 30000 });
            await ap.click('.sw-bar [data-sw-cmd="avA"]'); await ap.waitForSelector('dialog[open] .sva-themes');
            await ap.click('dialog[open] [data-sva-theme="nuit"]'); await sleep(200);
            ok(await ap.evaluate(() => window.LCNDA_EXT.siteWeb.current.site.avA.theme === 'nuit' && window.LCNDA_EXT.siteWeb.current.site.theme.bg === '#15171c'), 'app : thème « Nuit » appliqué');
            await ap.setViewportSize({ width: 390, height: 800 }); await sleep(200);
            const d = await ap.$eval('dialog.sva-dlg[open]', e => ({ r: e.getBoundingClientRect().right, w: innerWidth, sw: e.scrollWidth, cw: e.clientWidth }));
            ok(d.r <= d.w + 1 && d.sw <= d.cw + 1, 'app 390 px : la fenêtre tient ' + JSON.stringify(d));
            await ap.evaluate(() => document.querySelector('dialog.sva-dlg[open]').close()); await sleep(300); // la fenêtre « ✨ Avancé » (l’éditeur du site est ouvert dessous)
            ok(await ap.evaluate(() => [...document.querySelectorAll('.toast, .ui-toast')].some(t => /Réglages du site avancé changés/.test(t.textContent))), 'app : « ↶ Annuler » proposé');
            ok(aerr.length === 0, 'app : aucune erreur, aucune CSP refusée, aucun dialogue natif ' + aerr.join(' | '));
            await actx.close();
        }
        console.log(`✓ ${n} vérifications : site avancé (1re moitié)`);
    } finally {
        if (browser) await browser.close().catch(() => {});
        proc.kill();
        if (!process.env.GARDER) fs.rmSync(dir, { recursive: true, force: true }); else console.log('dossier gardé : ' + dir);
    }
})().catch(e => { console.error(e); process.exit(1); });
