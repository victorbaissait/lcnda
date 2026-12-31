/* 🔎 Le diagnostic d'un export (docs/UI.md, « Le diagnostic d'un export ») : un export qui rate le dit, et ne laisse ni page blanche ni faux fichier.
 *
 *   node tests/test-export-diagnostic.js            SEUL=noyau,serveur,bureau,ecran,tailles,langues (tout par défaut)
 *
 *  noyau   : assets/js/app-export-verif.js, le fichier relu et compté (bon, coupé, vide, message d'erreur à la place des données) ;
 *  serveur : lib/export_diag.php (exports ratés, fichiers préparés, ménage, disque, base occupée ou abîmée, invité, mot de passe) ;
 *  bureau  : le vrai electron/main.js avec un faux Electron (tests/lib/faux-electron.js) ;
 *  ecran   : les fenêtres dans le navigateur ; tailles : sur un téléphone, en sombre, en grands caractères ; langues : allemand, grec, vietnamien.
 */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const {spawn, execFileSync} = require('node:child_process');
const root = path.join(__dirname, '..'), R = require('./robot-maladroit.js');
const SEUL = (process.env.SEUL || 'noyau,serveur,bureau,ecran,tailles,langues').split(',');
let ok = 0, ko = 0;
const t = async (nom, f) => { try { const s = await f(); ok++; console.log(`✓ ${nom}${s ? ` (${s})` : ''}`); } catch (e) { ko++; console.log(`✗ ${nom}\n  ${String(e.stack || e).slice(0, 1400)}`); } };
const dors = ms => new Promise(r => setTimeout(r, ms));
const lis = f => fs.readFileSync(path.join(root, f), 'utf8');

/** les exports qui s'écrivent au fur et à mesure, et les gros fichiers préparés d'abord */
const ECRITS = [['export_gedcom', ''], ['export_gedcom', '&gedcom_version=7'], ['export_csv_global', ''], ['export_csv', '&type=persons'], ['export_csv', '&type=events'], ['export_csv', '&type=media'], ['export_json', ''], ['export_research_report', ''],
    ...['', '&format=doc', '&format=odt', '&format=epub', '&format=md', '&format=txt', '&format=csv', '&inline=1'].map(q => ['export_family_book', q]), ...['gramps', 'gedcomx', 'kml', 'geojson', 'obsidian', 'graphml', 'dot', 'ics'].map(f => ['export_plus', '&format=' + f]), ['sources_export', '&format=ris'], ['sources_export', '&format=bib']];
const GROS = [['export_full_backup', ''], ['export_sqlite', ''], ['export_plus', '&format=gedzip'], ['export_plus', '&format=gpkg']];

async function noyau() {
    const V = require('../assets/js/app-export-verif.js'), lire = (s, nom, o) => V.lire(new Blob([s]), nom, o);
    const GED = '0 HEAD\n1 SOUR LCNDA\n1 GEDC\n2 VERS 5.5.1\n2 FORM LINEAGE-LINKED\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Jeanne /MAZAUD/\n1 _LCNDA x\n0 @I2@ INDI\n1 NAME Léon /LACOMBE/\n0 @F1@ FAM\n1 HUSB @I2@\n1 WIFE @I1@\n0 TRLR\n';
    await t('noyau : un GEDCOM entier est lu et compté ; coupé, vide ou remplacé par un message d’erreur, il est refusé', async () => {
        const g = await lire(GED, 'arbre.ged');
        assert.equal(g.ok, true); assert.equal(g.pourquoi, ''); assert.equal(g.compte.persons, 2); assert.equal(g.compte.families, 1); assert.equal(g.version, '5.5.1'); assert.equal(g.propres, 1);
        const c = await lire(GED.slice(0, 180), 'arbre.ged'); assert.equal(c.ok, false); assert.equal(c.pourquoi, 'coupe');
        const e = await lire(GED.slice(0, 180) + '{"error":"Une erreur est survenue."}', 'arbre.ged'); assert.equal(e.ok, false); assert.equal(e.pourquoi, 'message');
        const v = await lire('', 'arbre.ged'); assert.equal(v.ok, false); assert.equal(v.pourquoi, 'vide');
        assert.equal((await lire(GED.replace('5.5.1', '7.0'), 'arbre.ged')).version, '7.0');
    });
    await t('noyau : un tableur se relit même avec des guillemets et des retours à la ligne dans une case ; un message collé à la fin se voit', async () => {
        const csv = '\ufeffid;nom;note\r\n1;MAZAUD;"une « note »; avec un point-virgule\r\net une deuxième ligne, et des ""guillemets"""\r\n2;LACOMBE;\r\n';
        const g = await lire(csv, 'personnes.csv', {table: 'persons'}); assert.equal(g.ok, true); assert.equal(g.compte.persons, 2);
        const e = await lire(csv + '{"error":"Une erreur est survenue."}', 'personnes.csv', {table: 'persons'}); assert.equal(e.ok, false); assert.equal(e.pourquoi, 'message');
    });
    await t('noyau : JSON entier compté, JSON coupé refusé ; « Dans LCNDA » et « Dans le fichier » comparés', async () => {
        const j = JSON.stringify({persons: [{id: 1}, {id: 2}], families: [], events: [{id: 1}]});
        const g = await lire(j, 'genealogie.json'); assert.equal(g.ok, true); assert.equal(g.compte.persons, 2); assert.equal(g.compte.events, 1);
        assert.equal((await lire(j.slice(0, -9), 'genealogie.json')).ok, false);
        const l = V.comparer({persons: 2, events: 3}, g.compte); assert.ok(l.find(x => x.cle === 'persons' || x.kind === 'persons' || x[0] === 'persons'), JSON.stringify(l).slice(0, 200));
    });
}

/** Un robot sans navigateur ; go(action, suite) → {st, cd, ct, t, j, n} */
async function serveur(o = {}) {
    const B = await R.start({base: 'famille', browser: false, workers: 3, ...o});
    const url = B.url.replace(/#.*$/, '').replace(/index\.php$/, '').replace(/\/$/, '');
    const go = async (a, q = '', init) => {
        const r = await fetch(`${url}/api.php?action=${a}${q}`, init), b = Buffer.from(await r.arrayBuffer()), s = b.toString('utf8'); let j = null; try { j = JSON.parse(s); } catch (_) {}
        return {st: r.status, cd: r.headers.get('content-disposition') || '', ct: r.headers.get('content-type') || '', cl: r.headers.get('content-length'), h: r.headers, n: b.length, b, t: s, j};
    };
    const php = c => B.php(`require_once 'lib/bootstrap.php'; $pdo = db(); ${c}`), base = php('echo DB_PATH;').trim(), tmp = php('echo sys_get_temp_dir();').trim();
    return {B, go, php, base, tmp, sans: async (table, f) => { const nomme = (de, a) => php(`$pdo->exec('PRAGMA legacy_alter_table=ON'); $pdo->exec('ALTER TABLE ${de} RENAME TO ${a}');`); nomme(table, table + '_x'); try { return await f(); } finally { nomme(table + '_x', table); } }};
}
const essais = d => fs.readdirSync(d).filter(n => /^lcnda-(?:export-pret|paquet|sauvegarde|protegee|communs)-[0-9a-f]+$/.test(n));
/** le dossier de travail est retiré juste APRÈS le dernier octet envoyé : un ordinateur chargé peut y mettre un instant */
const vide = async d => { for (let i = 0; i < 100 && essais(d).length; i++) await dors(50); assert.deepEqual(essais(d), []); };

async function cote() {
    const prive = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-diag-')), S = await serveur({env: {TMPDIR: prive}}), {go, php, sans} = S;
    try {
        await t('serveur : chaque export donne un fichier entier, à la taille annoncée, et ne laisse rien dans le dossier temporaire', async () => {
            for (const [a, q] of [...ECRITS, ...GROS]) { const r = await go(a, q); assert.equal(r.st, 200, `${a}${q} : ${r.t.slice(0, 200)}`); assert.ok(r.n > 60, a + q); if (!q.includes('inline')) assert.match(r.cd, /^attachment/, a + q); if (r.cl) assert.equal(Number(r.cl), r.n, a + q); }
            await vide(prive); return `${ECRITS.length + GROS.length} exports`;
        });
        await t('serveur : une table illisible au milieu d’un export → une erreur claire, jamais un morceau de fichier', async () => {
            let n = 0;
            for (const table of ['persons', 'events']) await sans(table, async () => {
                for (const [a, q] of [...ECRITS, ...GROS]) {
                    const r = await go(a, q); if (r.st === 200) { assert.ok(table === 'events' || /sources_export|export_csv|export_sqlite/.test(a), `${a}${q} : 200 sans la table ${table}`); assert.doesNotMatch(r.t.slice(-400), /"error"\s*:/, a + q); continue; }
                    n++; assert.equal(r.cd, '', `${a}${q} : ni fichier ni nom de fichier`); assert.ok(r.j?.error, `${a}${q} : ${r.t.slice(0, 200)}`); assert.match(r.j.why, /^(?:unknown|corrupt)$/, a + q); assert.doesNotMatch(r.j.error, /SQLSTATE|no such table|\/lib\//, `${a}${q} : rien de technique à l’écran (${r.j.error.slice(0, 160)})`);
                }
            });
            assert.ok(n >= 40, `${n}`); await vide(prive); return `${n} exports ratés exprès`;
        });
        await t('serveur : le site, le partage, le musée, le livre : une panne de la base est dite sans mot technique ; un .zip qui n’a pas pu s’écrire ne part jamais', async () => {
            for (const [table, L] of [['persons', [['family_share_export', ''], ['fc_publish_export', ''], ['export_family_book', '&format=epub']]], ['museum_rooms', [['museum_export', '&format=site']]]]) await sans(table, async () => {
                for (const [a, q] of L) { const r = await go(a, q); assert.ok(r.st >= 500, `${a} : ${r.st}`); assert.equal(r.cd, '', a); assert.match(r.j?.why || '', /^(?:unknown|corrupt)$/, `${a} : ${r.t.slice(0, 200)}`); assert.doesNotMatch(r.j.error, /SQLSTATE|no such table|\/lib\//, a); }
            });
            // le dossier du .zip disparaît pendant qu'on le remplit : l'erreur est dite, rien n'est donné
            const z = JSON.parse(php(`require_once 'lib/export_diag.php'; $d = sys_get_temp_dir() . '/parti'; mkdir($d); $z = new ZipArchive(); $z->open("$d/a.zip", ZipArchive::CREATE); $z->addFromString('a.txt', 'a'); rmdir($d); export_zip_fini($z, "$d/a.zip"); echo '{"rendu":true}';`)); assert.ok(z.error && z.why, JSON.stringify(z));
            // et chaque .zip que l'app fabrique regarde s'il a été écrit en entier
            let n = 0; for (const f of [...fs.readdirSync(path.join(root, 'lib')).filter(f => f.endsWith('.php')).map(f => 'lib/' + f), 'api.php', 'telecharger.php']) for (const b of lis(f).split(/^(?=\s*(?:(?:public|private|static) )*function \w+)/m)) if (/ZipArchive::(?:CREATE|OVERWRITE)/.test(b)) { n++; assert.doesNotMatch(b, /^\s*\$\w+->close\(\);/m, f); }
            assert.ok(n >= 14, `${n}`); return `${n} fabriques de .zip`;
        });
        await t('serveur : « Qui a vu quoi » note chaque export ; pas ceux qui sont vraiment pour de faux', async () => {
            const n = () => Number(php(`echo (int) $pdo->query("SELECT count(*) FROM access_log WHERE kind='export'")->fetchColumn();`)), note = async (a, q) => { const k = n(); await go(a, q); return n() - k; };
            for (const [a, q] of [['export_gedcom', ''], ['export_json', ''], ['museum_export', '&format=site'], ['museum_export', '&format=site&essai=1'], ['family_share_export', '&compte=1']]) assert.equal(await note(a, q), 1, a + q);
            for (const [a, q] of [['export_gedcom', '&essai=1'], ['export_json', '&compte=1'], ['export_full_backup', '&essai=1'], ['export_diag', '&quoi=export_gedcom']]) assert.equal(await note(a, q), 0, a + q);
        });
        await t('serveur : préparé d’abord (« prepare=1 »), donné une seule fois, repris si on renonce', async () => {
            for (const [a, q] of GROS) {
                const r = await go(a, q + '&prepare=1'); assert.equal(r.st, 200, r.t.slice(0, 200)); assert.match(r.j.ticket, /^[0-9a-f]{32}$/); assert.ok(r.j.lu.persons === r.j.compte.persons || a === 'export_full_backup', a + q);
                const f = await go('export_ticket', '&t=' + r.j.ticket); assert.equal(f.st, 200); assert.equal(f.n, r.j.bytes); assert.match(f.cd, new RegExp(r.j.name.replace(/[.]/g, '\\.')));
                const x = await go('export_ticket', '&t=' + r.j.ticket); assert.equal(x.st, 410); assert.equal(x.j.why, 'gone');
            }
            const r = await go('export_sqlite', '&prepare=1'); assert.equal((await go('export_ticket', `&t=${r.j.ticket}&fini=1`)).j.ok, true); assert.equal((await go('export_ticket', '&t=' + r.j.ticket)).st, 410);
            for (const faux of ['', '../../etc/passwd', 'a'.repeat(32), '0'.repeat(31)]) assert.equal((await go('export_ticket', '&t=' + encodeURIComponent(faux))).st, 410);
            await vide(prive);
        });
        await t('serveur : le ménage retire ce qu’une app quittée en route a laissé, jamais une sauvegarde en cours ni ce vers quoi mène un lien', async () => {
            const fais = (nom, heures, fichier = 'genealogie.db') => { const d = path.join(prive, nom); fs.mkdirSync(d); fs.writeFileSync(path.join(d, fichier), 'x'); const q = new Date(Date.now() - heures * 36e5); fs.utimesSync(d, q, q); return d; };
            const vieux = [fais('lcnda-sauvegarde-0123456789ab', 30), fais('lcnda-protegee-0123456789ab', 30), fais('lcnda-paquet-0123456789ab', 30), fais('lcnda-export-pret-' + 'b'.repeat(32), 1, 'f')], jeunes = [fais('lcnda-sauvegarde-ba9876543210', 5), fais('lcnda-export-pret-' + 'c'.repeat(32), 0.2, 'f')], autres = [fais('lcnda-sauvegarde-de-maman', 90), fais('photos', 90)];
            const loin = fais('ailleurs', 90), lien = path.join(prive, 'lcnda-paquet-abcdefabcdef'); fs.symlinkSync(loin, lien);
            php(`require_once 'lib/export_diag.php'; export_pret_purge();`);
            assert.deepEqual(vieux.filter(d => fs.existsSync(d)), []); assert.deepEqual([...jeunes, ...autres].filter(d => !fs.existsSync(d)), []); assert.ok(fs.existsSync(path.join(loin, 'genealogie.db')), 'le lien n’est pas suivi');
            for (const d of [...jeunes, ...autres, loin]) fs.rmSync(d, {recursive: true}); fs.unlinkSync(lien);
        });
        await t('serveur : pour de faux (« essai=1 »), les nombres seuls (« compte=1 »), sans une fiche (« sauf »), un morceau (« seul »)', async () => {
            const n = Number(php("echo $pdo->query('SELECT count(*) FROM persons')->fetchColumn();"));
            const f = await go('export_gedcom'), e = await go('export_gedcom', '&essai=1'); assert.deepEqual(e.j, {ok: true, bytes: f.n}); assert.equal(e.cd, '');
            const c = (await go('export_json', '&compte=1')).j.compte, j = (await go('export_json')).j; assert.equal(c.persons, n); for (const [k, v] of Object.entries(c)) if (Array.isArray(j[k])) assert.equal(j[k].length, v, k);
            const indi = s => (s.match(/^0 @[^@]+@ INDI$/gm) || []).length;
            assert.equal(indi(f.t), n); assert.equal(indi((await go('export_gedcom', '&sauf=2,3')).t), n - 2); assert.equal(indi((await go('export_gedcom', '&seul=1-5')).t), 5); assert.equal(indi((await go('export_gedcom', '&seul=1-5&sauf=2')).t), 4);
        });
        await t('serveur : le diagnostic dit la base, la place, les photos qui manquent (absentes ou vides) et chez qui', async () => {
            const media = php('echo MEDIA_DIR;').trim(), F = fs.readdirSync(media).filter(f => fs.statSync(path.join(media, f)).isFile());
            const d = (await go('export_diag', '&quoi=export_gedcom')).j; assert.equal(d.base.ok, true); assert.equal(d.photos.missing, 0); assert.ok(d.place.free > 0); assert.ok(d.fiches.n > 0);
            fs.renameSync(path.join(media, F[0]), path.join(media, F[0] + '.parti')); const garde = fs.readFileSync(path.join(media, F[1])); fs.writeFileSync(path.join(media, F[1]), '');
            const p = (await go('export_diag', '&photos=1')).j; assert.equal(p.photos.missing, 2); assert.deepEqual(p.photos.list.map(x => x.why).sort(), ['absent', 'vide']);
            const g = (await go('export_plus', '&format=gedzip&prepare=1')).j; assert.equal(g.missing, 2); assert.equal(g.missing_ids.length, 2); await go('export_ticket', `&t=${g.ticket}&fini=1`);
            fs.renameSync(path.join(media, F[0] + '.parti'), path.join(media, F[0])); fs.writeFileSync(path.join(media, F[1]), garde);
        });
        await t('serveur : une lettre mal codée venue d’un vieux fichier redevient une vraie lettre partout : aucun export bloqué, aucun texte perdu, aucun fichier illisible ailleurs', async () => {
            php(`$s = $pdo->prepare('UPDATE persons SET first_name = CAST(? AS TEXT) WHERE id = 1'); $s->execute(["Jean\\xE9 per\\x0Bdu"]); $s = $pdo->prepare('UPDATE events SET description = CAST(? AS TEXT) WHERE id = (SELECT min(id) FROM events)'); $s->execute([str_repeat("Une phrase avec un octet perdu \\xE9 dedans. ", 20)]);`);
            const juste = new TextDecoder('utf-8', {fatal: true}); let vus = 0;
            for (const [a, q] of ECRITS) {
                const r = await go(a, q); assert.equal(r.st, 200, `${a}${q} : ${r.t.slice(0, 200)}`); if (r.b[0] === 0x1f || r.b[0] === 0x50) continue; // une archive
                try { juste.decode(r.b); } catch (_) { assert.fail(`${a}${q} : un autre logiciel refuserait ce fichier (pas de l’UTF-8)`); }
                assert.doesNotMatch(r.t, /[\x00-\x08\x0b\x0c\x0e-\x1f]/, `${a}${q} : un caractère de contrôle`); if (/Jeané per ?du/i.test(r.t)) vus++;
            }
            assert.ok(vus >= 10, `le nom réparé se lit dans ${vus} fichiers`);
            const j = (await go('export_json')).j; assert.ok(j && Array.isArray(j.persons) && j.persons.length > 5 && Array.isArray(j.events) && j.events.length > 5, 'les parties sont pleines');
        });
        await t('serveur : le rapport GEDCOM ne voit plus d’écart là où il n’y en a pas, et « sans les lignes propres à LCNDA » n’en laisse aucune', async () => {
            for (const q of ['', '&gedcom_version=7', '&include_notes=0', '&target=geneanet', '&ext_tags=0', '&gedcom_version=7&ext_tags=0']) {
                const r = await go('gedcom_rapport_export', q); assert.equal(r.st, 200, r.t.slice(0, 200)); const x = r.j.report || r.j;
                assert.deepEqual(x.rows.filter(l => l.ok === false).map(l => `${l.kind} : ${l.written} écrits, ${l.file} dans le fichier`), [], q); assert.equal(Number(x.problems) || 0, 0, q);
            }
            const plein = (await go('export_gedcom')).t, nu = (await go('export_gedcom', '&ext_tags=0')).t, propres = s => (s.match(/^\d+ (?:@[^@]+@ )?_[A-Z]/gm) || []).length;
            assert.ok(propres(plein) > 0); assert.equal(propres(nu), 0); assert.equal((nu.match(/ INDI$/gm) || []).length, (plein.match(/ INDI$/gm) || []).length);
            let avant = -1; for (const l of nu.split(/\r?\n/).filter(Boolean)) { const n = Number(l.match(/^\d+/)[0]); assert.ok(n <= avant + 1, `un niveau sauté : ${l}`); avant = n; }
        });
        await t('serveur : un invité n’a ni export, ni diagnostic, ni fichier préparé', async () => {
            const k = php('echo kiosk_path();').trim(); const pret = (await go('export_sqlite', '&prepare=1')).j.ticket;
            fs.writeFileSync(k, JSON.stringify({hash: 'essai', since: '2026-01-05'}));
            try { for (const [a, q] of [['export_diag', '&quoi=export_gedcom'], ['export_ticket', '&t=' + pret], ['export_full_backup', '&prepare=1'], ['export_sqlite', ''], ['export_gedcom', '']]) { const r = await go(a, q); assert.ok([403, 423].includes(r.st) && !r.cd, `${a} : ${r.st} ${r.t.slice(0, 120)}`); } } finally { fs.unlinkSync(k); }
            await go('export_ticket', `&t=${pret}&fini=1`);
        });
    } finally { await S.B.stop(); }
    const O = await serveur({env: {TMPDIR: prive}});
    try {
        await t('serveur : base tenue par un autre programme → « occupée », et tout repart quand il la rend', async () => {
            const c = spawn('php', ['-r', `$p = new PDO('sqlite:${O.base}'); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION); $p->exec('PRAGMA busy_timeout=5000'); $p->exec('PRAGMA locking_mode=EXCLUSIVE'); $p->exec('BEGIN EXCLUSIVE'); $p->exec("UPDATE persons SET first_name=first_name WHERE id=1"); echo 'tenue'; fgets(STDIN); $p->exec('COMMIT');`]);
            await new Promise(r => c.stdout.once('data', r));
            try { for (const r of await Promise.all([O.go('export_csv_global'), O.go('export_diag', '&quoi=export_csv_global')])) { assert.equal(r.st, 503); assert.equal(r.j.why, 'busy'); assert.equal(r.cd, ''); } } finally { c.stdin.write('\n'); await new Promise(r => (c.exitCode !== null ? r() : c.on('exit', r))); }
            assert.equal((await O.go('export_csv_global')).st, 200);
        });
        await t('serveur : « 🔎 Rapport de l’export » : « Dans LCNDA » compte aussi le foyer d’un recensement et un événement partagé', async () => {
            O.php("require_once 'tests/api_functions.php'; require_once 'lib/evenements_partages.php'; evp_ensure($pdo); $e = $pdo->query(\"SELECT id, person_id FROM events WHERE scope='person' LIMIT 1\")->fetch(); $p = (int) $pdo->query('SELECT id FROM persons WHERE id<>' . (int) $e['person_id'] . ' LIMIT 1')->fetchColumn(); $pdo->prepare('INSERT INTO event_participants(event_id,person_id,role,position) VALUES(?,?,?,0)')->execute([(int) $e['id'], $p, 'witness']); echo 'ok';");
            for (const v of ['5.5.1', '7']) { const {j} = await O.go('gedcom_rapport_export', `&gedcom_version=${v}`); assert.deepEqual(j.rows.filter(x => x.base !== x.written).map(x => `${x.kind} ${x.base} ${x.written}`), []); assert.equal(j.problems, 0); }
        });
        await t('serveur : « 🔎 Rapport de l’export » d’un fichier coupé (disque plein) → la raison, pas de faux écarts', async () => {
            // un faux disque où seuls les premiers octets s'écrivent
            const disque = `class Court { public $context; static $b = ''; private $p = 0; function stream_open($a, $m) { if ($m[0] === 'w') { self::$b = ''; } return true; }
              function stream_write($d) { if (strlen(self::$b) < PLACE) { self::$b .= $d; } return strlen($d); } function stream_read($n) { $r = substr(self::$b, $this->p, $n); $this->p += strlen($r); return $r; }
              function stream_eof() { return $this->p >= strlen(self::$b); } function stream_stat() { return ['size' => strlen(self::$b)]; } function url_stat($a, $f) { return ['size' => strlen(self::$b)]; } function stream_close() {} function stream_flush() { return true; } }
              stream_wrapper_register('court', 'Court'); $_GET['gedcom_version'] = '7'; try { gedcom_export_report($pdo, 'court://f'); echo '"un rapport"'; } catch (Throwable $e) { echo json_encode($e->getMessage()); }`;
            assert.equal(JSON.parse(O.B.php(`require_once 'lib/bootstrap.php'; $pdo = db(); require_once 'tests/api_functions.php'; require_once 'lib/gedcom.php'; ${disque.replace('PLACE', 2000)}`).trim().split('\n').pop()), 'Il n’y a plus assez de place sur ton disque.');
            const {j} = await O.go('gedcom_rapport_export', '&gedcom_version=7'); assert.ok(j.rows.length > 5 && j.rows.every(x => x.ok), JSON.stringify(j).slice(0, 300)); // un fichier entier : comme avant
        });
        await t('serveur : base abîmée → « abîmée », partout, jamais un faux fichier', async () => {
            O.php("$pdo->exec('PRAGMA wal_checkpoint(TRUNCATE)');"); const n = fs.statSync(O.base).size, h = fs.openSync(O.base, 'r+'); for (let o = 4096 * 30; o < n; o += 4096 * 7) fs.writeSync(h, Buffer.alloc(4096, 0x5a), 0, 4096, o); fs.closeSync(h);
            for (const [a, q] of [['export_csv_global', ''], ['export_json', ''], ['export_gedcom', ''], ['export_full_backup', '&prepare=1'], ['export_sqlite', ''], ['export_diag', '&quoi=export_gedcom']]) { const r = await O.go(a, q); const why = r.j?.why || r.j?.base?.why; assert.equal(why, 'corrupt', `${a} : ${r.t.slice(0, 160)}`); assert.equal(r.cd, ''); }
        });
        await t('serveur : la raison est reconnue : disque plein, mémoire, temps, clé retirée', () => {
            const v = JSON.parse(O.B.php(`require_once 'lib/bootstrap.php'; require_once 'lib/export_diag.php'; $e = static function (int $n, string $m): PDOException { $x = new PDOException("SQLSTATE[HY000]: General error: $n $m"); $x->errorInfo = ['HY000', $n, $m]; return $x; }; echo json_encode(array_map('export_why', [$e(13, 'database or disk is full'), $e(5, 'database is locked'), $e(11, 'database disk image is malformed'), $e(10, 'disk I/O error'), new RuntimeException('Aucun contact à exporter.'), new TypeError('x')]));`));
            assert.deepEqual(v, ['disk', 'busy', 'corrupt', 'cut', 'refused', 'unknown']);
        });
    } finally { await O.B.stop(); fs.rmSync(prive, {recursive: true, force: true}); }
}

/** L'app de bureau : le vrai electron/main.js, un faux Electron */
async function bureau() {
    const {findPhp, devBundledPhp} = require('../electron/php-server'); if (!findPhp([devBundledPhp()])) { console.log('— PHP absent : essais de l’app de bureau sautés'); return; }
    const data = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-diag-app-')), msgs = []; let reste = '', dehors = '';
    const child = spawn(process.execPath, [path.join(__dirname, 'lib/faux-electron.js'), root], {env: {...process.env, CARNET_USER_DATA_DIR: data, LCNDA_NO_WORLD_FETCH: '1', GENEALOGY_SKIP_REFERENCE: '1'}, stdio: ['pipe', 'pipe', 'pipe']});
    child.stdout.on('data', d => { reste += d; for (let i; (i = reste.indexOf('\n')) >= 0;) { const l = reste.slice(0, i); reste = reste.slice(i + 1); if (l.startsWith('@@')) msgs.push(JSON.parse(l.slice(2))); else dehors += l + '\n'; } });
    child.stderr.on('data', d => { dehors += d; }); child.stdin.on('error', () => {});
    const vu = k => msgs.filter(m => k in m), dis = o => child.stdin.write(JSON.stringify(o) + '\n'), jusqua = async (f, ms = 60000) => { for (const t0 = Date.now(); !f() && Date.now() - t0 < ms;) await dors(40); return !!f(); };
    try {
        assert.ok(await jusqua(() => vu('page').length, 120000), 'app lancée\n' + dehors); await dors(300);
        const adresse = vu('page')[0].page, origine = new URL(adresse).origin;
        await t('bureau : une réponse du serveur à la place de l’app (page blanche, texte d’erreur) → l’app revient et refait l’export avec son diagnostic', async () => {
            for (const [ordre, suite] of [[{va: `${origine}/api.php?action=export_gedcom&gedcom_version=7`}, 'export-failed:?action=export_gedcom&gedcom_version=7'], [{rate: `${origine}/api.php?action=export_json`}, 'export-failed:?action=export_json']]) {
                const n = vu('page').length, c = vu('commande').length; dis(ordre);
                assert.ok(await jusqua(() => vu('page').length > n && vu('commande').length > c, 8000), JSON.stringify(msgs.slice(-4))); assert.equal(vu('page').at(-1).page, origine + '/index.php'); assert.equal(vu('commande').at(-1).commande, suite);
            }
            const n = vu('page').length; dis({va: `${origine}/index.php#personnes`}); dis({va: `${origine}/`}); await dors(500); assert.equal(vu('page').length, n, 'une page de l’app reste où elle est');
        });
        await t('bureau : un enregistrement coupé en route est dit une seule fois ; fini ou annulé, rien n’est dit', async () => {
            const c = vu('commande').length; dis({telecharge: 'arbre.gdz', etats: ['progressing', 'interrupted'], fin: null}); assert.ok(await jusqua(() => vu('commande').length > c, 8000)); assert.equal(vu('commande').at(-1).commande, 'download-cut:arbre.gdz');
            await dors(300); assert.equal(vu('commande').length, c + 1); assert.deepEqual(vu('retire').at(-1), {retire: 'arbre.gdz'});
            dis({telecharge: 'bon.gdz', etats: ['interrupted', 'progressing'], fin: 'completed'}); dis({telecharge: 'non.gdz', etats: ['progressing'], fin: 'cancelled'}); await dors(3600); assert.equal(vu('commande').length, c + 1, JSON.stringify(vu('commande').slice(-2)));
        });
    } finally { dis({quitter: true}); await jusqua(() => child.exitCode !== null, 15000); child.kill('SIGKILL'); fs.rmSync(data, {recursive: true, force: true, maxRetries: 5}); }
}

/** L'écran : {p, clic, message, fenetre, ferme} sur la page Réglages → Exporter */
async function page(o = {}) {
    const B = await R.start({base: 'famille', w: 1440, h: 900, barres: true, ...o}), p = B.page, fichiers = [], fautes = [];
    p.on('pageerror', e => fautes.push(e.message)); p.on('download', async d => { const x = {nom: d.suggestedFilename()}; fichiers.push(x); x.rate = await d.failure().catch(() => '?'); if (!x.rate) x.texte = fs.readFileSync(await d.path(), 'latin1'); x.fini = true; });
    await p.goto(B.url + '#reglages'); await p.waitForFunction(() => window.LCNDA_EXT && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
    await p.evaluate(() => { localStorage.setItem('lcnda-offsite-warned', '1'); window.LCNDA_APP.openReglage('export', ''); }); await p.waitForSelector('#gedcom-export-form');
    const E = {B, p, fichiers, fautes,
        message: () => p.evaluate(() => [...document.querySelectorAll('.toast:not(.is-leaving)')].map(e => e.innerText.replace(/\s+/g, ' ')).join(' / ')),
        fenetre: async (re, ms = 20000) => { await p.waitForFunction(s => new RegExp(s).test(document.querySelector('dialog.exd-dialog[open]')?.innerText || ''), re.source, {timeout: ms}); return p.evaluate(() => document.querySelector('dialog.exd-dialog[open]').innerText.replace(/\s+/g, ' ')); },
        ferme: () => p.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelectorAll('.toast').forEach(x => x.close?.()); }),
        sans: async (table, f) => { const nomme = (de, a) => B.php(`require_once 'lib/bootstrap.php'; $p = db(); $p->exec('PRAGMA legacy_alter_table=ON'); $p->exec('ALTER TABLE ${de} RENAME TO ${a}');`); nomme(table, table + '_x'); try { return await f(); } finally { nomme(table + '_x', table); } },
        /** rien ne dépasse, rien n'est coupé, rien ne touche les bords de la fenêtre */
        propre: async quoi => { const v = await p.evaluate(() => { const d = document.querySelector('dialog.exd-dialog[open]'), r = d.getBoundingClientRect(), W = document.documentElement.clientWidth, out = [];
            for (const e of d.querySelectorAll('*')) { if (e.closest('.sr-only, .toast-region') || !e.getClientRects().length) continue; if (/^(?:TH|B)$/.test(e.tagName) && !e.children.length && /^\p{L}+$/u.test(e.textContent.trim()) && e.getClientRects().length && document.createRange) { const g = document.createRange(); g.selectNodeContents(e); if (new Set([...g.getClientRects()].map(z => Math.round(z.top))).size > 1) out.push('mot coupé : ' + e.textContent); } const b = e.getBoundingClientRect(); if (b.right > r.right + 1 || b.left < r.left - 1) out.push('dépasse ' + (e.className || e.tagName)); if (/^(?:BUTTON|A|TD|TH|B|LI)$/.test(e.tagName) && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== 'inline') out.push('coupé ' + (e.className || e.tagName)); }
            const c = d.querySelector('.exd'), k = c?.firstElementChild?.getBoundingClientRect(), z = c?.getBoundingClientRect(); if (k && k.left - r.left < 8) out.push('collé à gauche'); if (z && k && k.top - z.top < 8) out.push('collé en haut'); if (r.right > W + 1 || r.left < -1) out.push('fenêtre plus large que l’écran');
            return [...new Set(out)]; }); assert.deepEqual(v, [], quoi); }};
    return E;
}
/** chaque étape repart d'un écran propre : une étape ratée ne fait pas rater les suivantes */
const etape = (E, nom, f) => t(nom, async () => { await E.p.unrouteAll({behavior: 'ignoreErrors'}); await E.ferme(); return f(); });
const erreur = (why, plus = {}) => ({status: why === 'busy' ? 503 : 500, contentType: 'application/json', body: JSON.stringify({error: 'Une erreur est survenue.', why, ...plus})});

async function ecran() {
    const E = await page(), {p, B} = E;
    try {
        await etape(E, 'écran : un export réussi donne son fichier et un petit message, sans fenêtre ; « 🔎 Vérifier ce fichier » compte ce qu’il y a dedans', async () => {
            for (const [clic, nom] of [['#gedcom-export-form button[type=submit]', /\.ged$/], ['a[href*="export_csv_global"]', /\.csv$/], ['a[href*="export_full_backup"]', /\.zip$/]]) {
                const n = E.fichiers.length; await p.click(clic); await p.waitForSelector('.toast.success:not(.is-leaving) .ui-toast-btn', {timeout: 30000}); await dors(250);
                assert.equal(E.fichiers.length, n + 1); assert.match(E.fichiers.at(-1).nom, nom); assert.match(await E.message(), /Fichier prêt : 20 fiches, .*Vérifier ce fichier/); assert.equal(await p.locator('dialog[open]').count(), 0, 'pas de fenêtre');
                await p.click('.toast.success:not(.is-leaving) .ui-toast-btn'); const s = await E.fenetre(/Tout y est|Il n’est pas vide|Le fichier est complet/); assert.match(s, /Le fichier est bon/); assert.match(s, /Personnes 20 20/); assert.doesNotMatch(s, /écart/); await E.propre(clic); await E.ferme(); await dors(250);
            }
        });
        await etape(E, 'écran : un export raté laisse l’app en place, ne donne aucun fichier et dit pourquoi', async () => {
            await E.sans('persons', async () => {
                for (const clic of ['#gedcom-export-form button[type=submit]', 'a[href*="export_json"]', 'a[href*="type=persons"]', 'a[href*="export_research_report"]', 'a[href*="export_full_backup"]', 'a[href*="export_sqlite"]']) {
                    const n = E.fichiers.length; await p.click(clic); const s = await E.fenetre(/abîmée/); assert.match(s, /L’export n’a pas pu se faire/, clic); assert.match(s, /Ton carnet n’a pas bougé : rien n’est perdu/); assert.equal(E.fichiers.length, n, clic); assert.ok(await p.evaluate(() => !!window.LCNDA_APP && !!document.querySelector('#gedcom-export-form'))); await E.propre(clic); await E.ferme(); await dors(200);
                }
            });
        });
        await etape(E, 'écran : la fiche qui bloque est trouvée toute seule, nommée, et « exporter les autres » donne le fichier sans elle', async () => {
            await p.route(/api\.php\?.*action=export_json/, r => { const q = new URL(r.request().url()).searchParams, sans = (q.get('sauf') || '').split(',').map(Number), m = /^(\d+)-(\d+)$/.exec(q.get('seul') || ''); return !sans.includes(7) && (!m || (7 >= +m[1] && 7 <= +m[2])) ? r.fulfill(erreur('unknown')) : r.continue(); });
            await p.click('a[href*="export_json"]'); await E.fenetre(/bloque/); await E.propre('fiche'); const n = E.fichiers.length;
            const nom = B.php("require_once 'lib/bootstrap.php'; echo db()->query('SELECT last_name FROM persons WHERE id=7')->fetchColumn();").trim(); assert.ok((await E.fenetre(/bloque/)).includes(nom), 'la fiche est nommée');
            await p.locator('dialog.exd-dialog[open] .exd-act .button', {hasText: 'autres fiches'}).click(); await p.waitForFunction(() => !document.querySelector('dialog.exd-dialog[open]')); for (let i = 0; i < 60 && !E.fichiers[n]?.fini; i++) await dors(50);
            assert.equal(JSON.parse(Buffer.from(E.fichiers[n].texte, 'latin1').toString('utf8')).persons.length, 19); await p.unroute(/api\.php\?.*action=export_json/); await E.ferme();
        });
        await etape(E, 'écran : le texte à copier ne contient ni nom, ni lieu, ni date, ni dossier ; « 🐞 Signaler » le met dans le signalement, sans rien envoyer', async () => {
            await p.route(/action=export_json/, r => r.fulfill(erreur('unknown', {error: 'Jeanne MAZAUD, née le 3 mars 1843 à Montval : /Users/jeanne/lcnda-test/data/genealogy.sqlite'}))); let parti = 0; p.on('request', r => { if (r.method() === 'POST' && /report|signal/.test(r.url())) parti++; });
            await p.click('a[href*="export_json"]'); await E.fenetre(/sans doute un défaut/); await p.click('[data-exd-signale]'); const s = await p.waitForSelector('dialog.rp-dialog [name=what]').then(e => e.inputValue());
            assert.match(s, /Données \(\.json\)/); assert.match(s, /raison inconnue/); for (const m of [/MAZAUD/i, /Jeanne/i, /1843/, /Montval/i, /Users/, /sqlite/]) assert.doesNotMatch(s, m); assert.equal(parti, 0); await E.ferme(); await p.unroute(/action=export_json/);
        });
        await etape(E, 'écran : un GEDCOM raté n’a pas de « Rapport de l’export » ; le suivant, réussi, en a un', async () => {
            const rapport = () => p.evaluate(() => { const b = document.querySelector('.gr-report'); return !!b && !b.hidden; }), clic = () => p.click('#gedcom-export-form button[type=submit]');
            await p.route(/action=export_gedcom/, r => r.fulfill(erreur('unknown'))); await clic(); await E.fenetre(/n’a pas pu se faire/); await dors(1200); assert.equal(await rapport(), false); await E.ferme(); await p.unroute(/action=export_gedcom/);
            await clic(); await p.waitForSelector('.gr-report:not([hidden]) table', {timeout: 20000}); await E.ferme();
        });
        await etape(E, 'écran : base occupée → l’app réessaie toute seule, donne le fichier et ferme la fenêtre', async () => {
            let n = 0; await p.route(/action=export_csv_global/, r => (n++ < 1 ? r.fulfill(erreur('busy')) : r.continue())); const f = E.fichiers.length; await p.click('a[href*="export_csv_global"]'); await E.fenetre(/réessaie toute seule dans/); await E.propre('occupée');
            await p.waitForFunction(() => !document.querySelector('dialog.exd-dialog[open]'), null, {timeout: 20000}); await dors(300); assert.equal(E.fichiers.length, f + 1); await p.unroute(/action=export_csv_global/); await E.ferme();
        });
        await etape(E, 'écran : plus de place → combien il en reste, combien il en faut, et le fichier sans les photos', async () => {
            // (ce que l'app regarde ensuite est imité aussi : la place de cet ordinateur-ci change d'un jour à l'autre)
            let place = {ok: false, free: 4e8, need: 9e9}; await p.route(/action=export_diag/, async r => { const rep = await r.fetch(), j = await rep.json(); await r.fulfill({response: rep, json: {...j, place}}); });
            await p.route(/action=export_full_backup/, r => r.fulfill({...erreur('disk', {need: 9e9, free: 4e8}), status: 507})); await p.click('a[href*="export_full_backup"]');
            const s = await E.fenetre(/381 Mo libres, il en faut 8,4 Go/); assert.match(s, /Il en faut 8,4 Go, il en reste 381 Mo\./); assert.match(s, /Exporter sans les photos/); await E.propre('place'); await E.ferme(); await p.unroute(/action=export_full_backup/);
            place = {ok: true, free: 9e10, need: 5e7}; await p.route(/action=export_json/, r => r.fulfill({...erreur('disk', {free: 9e10}), status: 507})); await p.click('a[href*="export_json"]'); // la place est revenue : rien qui se contredit
            const u = await E.fenetre(/Place sur le disque\s+83,8 Go libres/); assert.match(u, /Il n’y a plus assez de place/); assert.doesNotMatch(u, /il en faut/i); await E.ferme(); await p.unroute(/action=export_json/);
        });
        await etape(E, 'écran : il manque des photos → le fichier est donné, et la fenêtre dit lesquelles et chez qui', async () => {
            const media = B.php("require_once 'lib/bootstrap.php'; echo MEDIA_DIR;").trim(), F = fs.readdirSync(media).filter(f => fs.statSync(path.join(media, f)).isFile()); fs.renameSync(path.join(media, F[0]), path.join(media, F[0] + '.parti')); const n = E.fichiers.length;
            await p.evaluate(() => { window.LCNDA_EXT.exporteLance('api.php?action=export_plus&format=gedzip'); }); await p.waitForSelector('.toast:not(.is-leaving) .ui-toast-btn'); assert.match(await E.message(), /⚠ Fichier prêt, mais il manque 1 photo dedans\. Voir lesquelles/); assert.equal(E.fichiers.length, n + 1);
            await p.click('.toast:not(.is-leaving) .ui-toast-btn'); const s = await E.fenetre(/Le fichier est bon et il s’ouvre/); assert.match(s, /Il manque 1 photo dans ton fichier/); assert.equal(await p.locator('dialog.exd-dialog[open] .exd-ph').count() >= 1, true); await E.propre('photos'); await E.ferme(); fs.renameSync(path.join(media, F[0] + '.parti'), path.join(media, F[0]));
        });
        await etape(E, 'écran : le site, le partage, le musée, la copie chez un cousin : le même diagnostic, sous leur nom ; « Réessayer » donne le fichier', async () => {
            const id = await p.evaluate(async d => (await window.LCNDA_APP.api('save_website', {}, {method: 'POST', body: d})).result.id, {name: 'Site essai', data: {settings: {title: 'Site VALOMBRE', lang: 'fr'}, theme: {}, css: '', js: '', pages: [{id: 'p1', name: 'Accueil', html: '<h1>Bonjour</h1>'}], files: []}});
            const gestes = [
                [/website_export(?!_)/, /Site web/, /\.zip$/, async () => { await p.evaluate(i => window.LCNDA_EXT.openWebsite(i), id); await p.waitForFunction(() => window.LCNDA_EXT.siteWeb?.current); await dors(800); await p.evaluate(() => { window.LCNDA_EXT.siteWeb.current.exportDialog(); }); await p.waitForSelector('dialog[open] [data-ui-go]'); await dors(250); await p.locator('dialog[open] [data-ui-go]').last().click(); }],
                [/family_share_export/, /Partager avec la famille/, /\.zip$/, async () => { await p.evaluate(() => { window.LCNDA_EXT.openFamilyShare({branch: {mode: 'descendants', person: 1, personName: 'Essai'}}); }); await p.waitForSelector('dialog[open] [data-fs-summary]'); await dors(1200); await p.locator('dialog[open] button[type=submit]').last().click(); }],
                [/museum_export(?!_)/, /Musée/, /\.zip$/, () => p.evaluate(() => { const a = document.createElement('a'); a.href = 'api.php?action=museum_export&format=site'; a.download = ''; document.body.append(a); a.click(); a.remove(); })],
                [/vault_export/, /Copie chez un cousin/, /\.lcnda-coffre$/, async () => { await p.evaluate(() => window.LCNDA_APP.openReglage('cousin_vault', '')); await p.waitForSelector('#h-vault-export'); for (const [k, v] of [['owner', 'Valombre'], ['password', 'une longue phrase inventée'], ['password2', 'une longue phrase inventée']]) await p.fill(`#h-vault-export [name=${k}]`, v); await p.locator('#h-vault-export button[type=submit]').click(); }],
            ];
            for (const [rx, nom, fichier, geste] of gestes) {
                await p.route(rx, r => r.fulfill(erreur('unknown'))); const n = E.fichiers.length; await geste(); const s = await E.fenetre(/raison/); assert.match(s, nom); assert.match(s, /L’export n’a pas pu se faire/); assert.doesNotMatch(s, /copie de la base/i, String(nom)); assert.equal(E.fichiers.length, n); await E.propre(String(nom));
                await p.unroute(rx); await p.locator('dialog.exd-dialog[open] .exd-act .button', {hasText: 'Réessayer'}).click(); for (let i = 0; i < 400 && !E.fichiers[n]?.fini; i++) await dors(50); assert.match(E.fichiers[n]?.nom || '', fichier, String(nom)); await dors(300);
                assert.equal(await p.locator('dialog.exd-dialog[open]').count(), 0); assert.match(await E.message(), /Vérifier ce fichier/); await E.ferme(); await dors(300);
            }
            await p.evaluate(() => window.LCNDA_APP.openReglage('export', '')); await p.waitForSelector('#gedcom-export-form');
        });
        await etape(E, 'écran : « Un autre logiciel refuse mon fichier… » : la version, un faux fichier, un GEDCOM sans lignes propres à LCNDA', async () => {
            await p.selectOption('#gedcom-export-form [name=gedcom_version]', '7').catch(() => {}); await p.click('[data-exd-ailleurs]'); await p.waitForSelector('[data-exd-choix]', {state: 'attached'});
            const mets = async (nom, s) => { await p.setInputFiles('[data-exd-choix]', {name: nom, mimeType: 'text/plain', buffer: Buffer.from(s)}); await dors(500); return p.evaluate(() => document.querySelector('dialog.exd-dialog[open]').innerText.replace(/\s+/g, ' ')); };
            const GED = v => `0 HEAD\n1 SOUR LCNDA\n1 GEDC\n2 VERS ${v}\n1 CHAR UTF-8\n0 @I1@ INDI\n1 NAME Jeanne /MAZAUD/\n1 _LCNDA x\n0 TRLR\n`;
            assert.match(await mets('a.ged', GED('7.0')), /C’est sans doute la version/); await E.propre('ailleurs'); assert.match(await mets('b.ged', '0 HEAD\n1 GEDC\n2 VERS 5.5.1\n{"error":"Une erreur est survenue."}'), /message d’erreur/);
            await p.selectOption('[data-exd-ou]', 'autre'); assert.match(await mets('c.ged', GED('5.5.1')), /lignes que l’autre logiciel ne connaît pas/); const n = E.fichiers.length;
            await p.locator('dialog.exd-dialog[open] .exd-act .button', {hasText: 'sans elles'}).click(); for (let i = 0; i < 100 && !E.fichiers[n]?.fini; i++) await dors(50); assert.doesNotMatch(E.fichiers[n].texte, /^\d+ (?:@[^@]+@ )?_[A-Z]/m); assert.match(E.fichiers[n].texte, / INDI/); await E.ferme();
        });
        await etape(E, 'écran : une image trop grande ou un fichier vide fabriqué dans la page est dit ; une image normale passe sans rien', async () => {
            await dors(1200); await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 70000; c.height = 40000; c.toBlob(() => {}); }); assert.match(await E.fenetre(/trop grande/), /Au plus/); await E.propre('image'); await E.ferme(); await dors(1200);
            await p.evaluate(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([])); a.download = 'carte.png'; a.click(); }); assert.match(await E.fenetre(/est vide/), /Rien n’a été écrit dedans/); await E.ferme(); await dors(1200);
            const n = E.fichiers.length; await p.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 60; c.getContext('2d').fillRect(5, 5, 20, 20); c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'bonne.png'; a.click(); }); }); await dors(1500); assert.equal(E.fichiers.length, n + 1); assert.equal(await p.locator('dialog.exd-dialog[open]').count(), 0);
        });
        await etape(E, 'écran : sauvegarde protégée par un mot de passe : préparée, donnée, chiffrée ; trop court, une simple phrase', async () => {
            const f = p.locator('#protected-backup-form'); if (!await f.count()) throw new Error('le formulaire a changé de nom'); const n = E.fichiers.length;
            for (const c of await f.locator('input[type=password]').all()) await c.fill('un-long-mot-de-passe'); await f.locator('button[type=submit]').click(); await p.waitForSelector('.toast.success:not(.is-leaving)', {timeout: 30000}); for (let i = 0; i < 100 && !E.fichiers[n]?.fini; i++) await dors(50);
            assert.match(E.fichiers[n].nom, /protegee.*\.zip$/); assert.doesNotMatch(E.fichiers[n].texte, /SQLite format 3/); await E.ferme();
        });
        await etape(E, 'écran (app de bureau) : un enregistrement coupé est dit ; « Réessayer » redonne le même fichier sans le refaire', async () => {
            await p.addInitScript(() => { window.lcnda = {onCommand: f => { (window.__ordres = window.__ordres || []).push(f); }}; });
            await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT && window.LCNDA_APP?.state?.csrf && window.__ordres?.length, null, {timeout: 60000});
            await p.evaluate(() => window.LCNDA_APP.openReglage('export', '')); await p.waitForSelector('a[href*="export_json"]');
            const attend = async k => { for (let i = 0; i < 200 && !E.fichiers[k]?.fini; i++) await dors(50); return E.fichiers[k]; }, n = E.fichiers.length;
            await p.click('a[href*="export_json"]'); const un = await attend(n); assert.match(un.nom, /\.json$/); let refait = 0; await p.route(/action=export_json/, r => { refait++; return r.continue(); });
            await p.evaluate(nom => window.__ordres.forEach(f => f(`download-cut:${nom}`)), un.nom); assert.match(await E.fenetre(/a été coupé/), /ne t’en sers pas/); await E.propre('coupé');
            await p.locator('dialog.exd-dialog[open] .exd-act .button', {hasText: 'Réessayer'}).click(); const deux = await attend(n + 1); assert.equal(deux.nom, un.nom); assert.equal(deux.texte, un.texte); assert.equal(refait, 0);
        });
        assert.deepEqual(E.fautes, []);
    } finally { await B.stop(); }
}

async function tailles() {
    for (const [nom, o] of [['téléphone', {w: 390, h: 844}], ['sombre', {dark: true}], ['1 000 px, texte à 150 %', {w: 1000, h: 700, gros: '150'}]]) {
        const {gros, ...reste} = o, S = await page(reste), q = S.p;
        try {
            if (gros) { await q.evaluate(v => { document.documentElement.style.fontSize = v + '%'; }, gros); await dors(300); }
            await t(`écran, ${nom} : les fenêtres tiennent dans l’écran, rien n’est coupé ni collé, tout se lit`, async () => {
                const lisible = () => q.evaluate(() => { // contraste d'au moins 4,5 pour chaque texte de la fenêtre
                    const rgb = s => (s.match(/[\d.]+/g) || []).map(Number), lum = c => { const f = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; }, out = [];
                    for (const e of document.querySelectorAll('dialog.exd-dialog[open] *')) { if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 1) || !e.getClientRects().length || e.closest('.sr-only, .toast-region')) continue; let b = e, f = null; while (b && !f) { const c = rgb(getComputedStyle(b).backgroundColor); if (c.length && (c[3] ?? 1) > .9) f = c; b = b.parentElement; } const a = lum(rgb(getComputedStyle(e).color)), z = lum(f || [255, 255, 255]), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05); if (k < 4.5) out.push(`${e.textContent.trim().slice(0, 30)} : ${k.toFixed(1)}`); }
                    return out; });
                await q.route(/action=export_json/, r => r.fulfill(erreur('unknown'))); await q.locator('a[href*="export_json"]').click(); await S.fenetre(/sans doute un défaut/); await S.propre('inconnue'); assert.deepEqual(await lisible(), []); await S.ferme(); await q.unroute(/action=export_json/);
                await q.locator('#gedcom-export-form button[type=submit]').click(); await q.waitForSelector('.toast.success:not(.is-leaving) .ui-toast-btn', {timeout: 30000}); await q.locator('.toast.success:not(.is-leaving) .ui-toast-btn').click(); await S.fenetre(/Le fichier est bon/); await S.propre('vérifié'); assert.deepEqual(await lisible(), []); await S.ferme();
                await q.locator('[data-exd-ailleurs]').click(); await q.waitForSelector('dialog.exd-dialog[open] .exd-avis'); await S.propre('ailleurs'); assert.deepEqual(await lisible(), []); assert.deepEqual(S.fautes, []);
            });
        } finally { await S.B.stop(); }
    }
}

async function langues() {
    for (const [l, mot] of [['de', /Export/], ['el', /[α-ω]{4}/], ['vi', /[ăâđêôơư]/]]) {
        const E = await page({lang: l, w: 1000, h: 760}), {p} = E;
        try {
            await t(`langue ${l} : aucune phrase française dans la fenêtre d’un export raté ni dans celle d’un fichier vérifié`, async () => {
                const reste = s => (s.match(/[^.!?×]*(?:\b(?:le|la|les|une|des|est|pas|ton|dans|rien|fichier|fiche|n’a|c’est|l’app)\b)[^.!?×]*/gi) || []).map(x => x.trim()).filter(x => x && !/LCNDA$/.test(x));
                await p.route(/action=export_json/, r => r.fulfill(erreur('unknown'))); await p.locator('a[href*="export_json"]').click(); const a = await E.fenetre(/20/); assert.match(a, mot); if (l !== 'de') assert.deepEqual(reste(a), []); assert.doesNotMatch(a, /n’a pas|Ton carnet|Ce que l’app|bon état/i); await E.propre(l); await E.ferme(); await p.unroute(/action=export_json/);
                await p.locator('#gedcom-export-form button[type=submit]').click(); await p.waitForSelector('.toast.success:not(.is-leaving) .ui-toast-btn', {timeout: 30000}); await p.locator('.toast.success:not(.is-leaving) .ui-toast-btn').click(); const b = await E.fenetre(/20/); assert.doesNotMatch(b, /Tout y est|Personnes|Dans le fichier|a rouvert/); await E.propre(l + ' vérifié');
            });
        } finally { await E.B.stop(); }
    }
}

(async () => {
    if (SEUL.includes('noyau')) await noyau();
    if (SEUL.includes('serveur')) await cote();
    if (SEUL.includes('bureau')) await bureau();
    if (SEUL.includes('ecran')) await ecran();
    if (SEUL.includes('tailles')) await tailles();
    if (SEUL.includes('langues')) await langues();
    void execFileSync; void lis;
    console.log(`\n${ok} ✓  ${ko} ✗`); process.exit(ko ? 1 : 0);
})();
