'use strict';
/** 🔵 Carte à pastilles : les nombres de ronds, rien qui se touche, la liste et la loupe, puis « Partir des données » (ni vivant, ni fiche confidentielle) et une élection
 *  sur une petite base fabriquée ici (chiffres inventés). Node et PHP, sans navigateur ni réseau : node tests/test-diagrammes-pastilles.js */
const assert = require('node:assert/strict'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {spawnSync} = require('node:child_process');
const H = require('./lib/diagrammes-haut.js');
const RACINE = path.resolve(__dirname, '..'), J = x => JSON.parse(JSON.stringify(x));
let ok = 0, ko = 0;
async function t(nom, f) { try { await f(); ok++; console.log('✓', nom); } catch (e) { ko++; console.log('✗', nom, '\n   ', String(e.stack || e).slice(0, 600)); } }

/* ── le calcul seul, sur une carte carrée inventée ── */
const CP = require('../assets/js/app-pastilles-core.js');
const carre = (x, y, c) => [[x, y], [x + c, y], [x + c, y + c], [x, y + c]];
const grille = (n, c = 100) => { const col = Math.ceil(Math.sqrt(n)); return {W: col * c, H: Math.ceil(n / col) * c, z: Array.from({length: n}, (_, i) => ({i: 'z' + i, n: 'Zone ' + i, p: [[carre((i % col) * c, Math.floor(i / col) * c, c)]]}))}; };
const CATS = [{k: 'a', n: 'A', c: '#d93636'}, {k: 'b', n: 'B', c: '#2878c8'}];
const donnees = (T, f) => ({cats: CATS, z: Object.fromEntries(T.z.map((z, i) => [z.i, f(i)]))});
const calc = (T, D, o = {}, W = 900) => CP.carte(T, D, {...CP.DEPART, couleurs: {}, pos: {}, ...o}, W);
const ronds = (p, c) => p.ronds.filter(r => r.c === c).length;
const boite = (x, y) => Math.abs(x.x - y.x) < (x.w + y.w) / 2 - 1 && Math.abs(x.y - y.y) < (x.h + y.h) / 2 - 1;

(async () => {
    await t('1 rond = N : autant de ronds que le tableau le dit', () => {
        const T = grille(4, 250), R = calc(T, donnees(T, i => ({a: 6 + i, b: 3})), {unite: 1});
        R.poses.forEach(p => { const i = Number(p.i.slice(1)); assert.equal(ronds(p, 'a'), 6 + i); assert.equal(ronds(p, 'b'), 3); });
        const R5 = calc(T, donnees(T, () => ({a: 50, b: 25})), {unite: 5}); R5.poses.forEach(p => { assert.equal(ronds(p, 'a'), 10); assert.equal(ronds(p, 'b'), 5); });
    });
    await t('parts : la somme est exacte dans chaque zone', () => {
        const T = grille(6, 200); for (const part of [10, 20, 50, 100]) { const R = calc(T, donnees(T, i => ({a: 1 + i * 7, b: 13})), {part}); (R.liste ? R.lignes : R.poses).forEach(p => assert.equal(p.ronds.length, part)); }
    });
    await t('virgules, zéro, table vide', () => {
        const T = grille(3, 250), R = calc(T, donnees(T, i => [{a: 2.5, b: .5}, {a: 0, b: 0}, {a: 3}][i]), {unite: 1, reste: 'entame'});
        assert.equal(R.poses.length, 2); assert.ok(R.poses.some(p => p.ronds.some(r => r.f < 1)));
        const V = calc(T, donnees(T, () => ({}))); assert.equal(V.poses.length, 0); assert.equal(V.total, 0);
    });
    await t('jamais plus de 3000 ronds ; au-delà de 150 zones : la liste, et ce qui manque est compté', () => {
        const T = grille(400, 40), R = calc(T, donnees(T, i => ({a: 500 + i, b: 700}))); assert.ok(R.liste); assert.equal(R.lignes.length, 300); assert.equal(R.coupees, 100);
        assert.ok(R.lignes.reduce((s, l) => s + l.ronds.length, 0) <= 3300);
        const P = calc(grille(60, 60), donnees(grille(60, 60), () => ({a: 1, b: 1})), {part: 100}); assert.ok((P.liste ? P.lignes : P.poses).reduce((s, l) => s + l.ronds.length, 0) <= 3000);
    });
    await t('rien ne sort du cadre, rien ne se touche, chaque paquet est dans sa zone ou relié, aucun rond sur un nom', () => {
        for (const W of [360, 900, 1200]) for (const n of [1, 4, 9, 16]) {
            const T = grille(n), R = calc(T, donnees(T, i => ({a: 1 + i % 12, b: (i * 7) % 20})), {}, W); if (R.liste) continue;
            assert.ok(CP.propre(R.poses, W, R.h), `${n} zones, ${W}`);
            R.poses.forEach((p, i) => { R.poses.slice(i + 1).forEach(q => assert.ok(!boite(p, q))); assert.ok(p.in || Array.isArray(p.a));
                p.ronds.forEach(r => { assert.ok(r.x - r.r >= 0 && r.x + r.r <= W && r.y - r.r >= 0 && r.y + r.r <= R.h); if (p.nom) assert.ok(!(Math.abs(r.x - p.nom.x) < p.nom.w / 2 + r.r && Math.abs(r.y - p.nom.y) < p.nom.h / 2 + r.r)); }); });
        }
    });
    await t('des zones minuscules et serrées : une loupe, ou un trait, ou la liste', () => {
        const T = grille(1, 800); for (let i = 0; i < 9; i++) T.z.push({i: 'p' + i, n: 'P' + i, p: [[carre(820 + (i % 3) * 12, (i / 3 | 0) * 12, 12)]]}); T.W = 860;
        const R = calc(T, donnees(T, () => ({a: 9, b: 9}))); assert.ok(R.liste || R.loupe.length || R.poses.some(p => !p.in));
    });

    /* ── dans l'app : les vraies cartes ── */
    const M = H.monde({files: ['heritage-diagram-pastilles-def.js', 'app-pastilles-core.js', 'heritage-diagram-pastilles.js']});
    const K = M.ext.diagramRender.KINDS.pastilles, P = () => M.ext.diagramPastilles;
    const spec = x => ({kind: 'pastilles', o: {map: 'fr', level: 'dep', ...x.o}, series: x.series || [{name: 'A'}, {name: 'B'}], rows: x.rows || []});
    const dessine = async (s, W = 900) => { await M.dessine(s, W); return P().dessin(s, W); };
    await t('la sorte est déclarée, rangée dans les cartes, avec quatre modèles qui se dessinent sans zone inconnue', async () => {
        assert.equal(K.group, 'Cartes'); assert.equal(K.presets.length, 4);
        for (const p of K.presets) for (const W of [900, 360]) { const b = await dessine({kind: 'pastilles', ...J(p.sample())}, W); assert.ok(!/Pas trouvé|undefined|NaN/.test(b.svg), `${p.id} ${W} ${(/.{40}(Pas trouvé|undefined|NaN).{40}/.exec(b.svg) || [''])[0]}`); assert.ok(!/gradient/i.test(b.svg)); await M.dessine({kind: 'pastilles', ...J(p.sample())}, W); const s = J(p.sample()), base = M.ext.diagramCartes.loaded(M.ext.diagramCartes.baseIdOf(s.o, M.ext.diagramCartes.viewOf(s.o))); assert.deepEqual(J(P().preparer(s, base).inconnus), [], p.id); assert.match(b.svg, /data-pc="(paquet|liste):/); }
    });
    await t('chaque rond est un morceau à refaire, avec son nom ; aucune clé en double', async () => {
        const b = await dessine(spec({rows: [{label: '19', s0: 3, s1: 2}, {label: '87', s0: 4}], o: {unite: 1}})), cles = [...b.svg.matchAll(/data-pc="(rond:[^"]+)" data-pn="([^"]+)"/g)];
        assert.equal(cles.length, 9); assert.equal(new Set(cles.map(m => m[1])).size, 9); assert.match(cles[0][2], /Corrèze|Haute-Vienne/);
    });
    await t('toutes les cartes et tous leurs découpages de la carte colorée se dessinent', async () => {
        const GC = M.ext.diagramCartes, rate = [];
        const cartes = Object.entries(GC.MAPS).flatMap(([map, m]) => (map === 'pays' ? ['DE', 'IT', 'CA', 'JP'].flatMap(country => GC.paysLevels(country).map(l => ({map, country, level: l[0]}))) : m.levels.map(l => ({map, level: l[0]})))).filter(o => o.level !== 'par');
        for (const o of cartes) { try { const b = await dessine(spec({o}), 900); if (!(b.h > 20) || /NaN|undefined/.test(b.svg) || (!/data-pc="zone:/.test(b.svg) && !/trop/.test(b.svg))) rate.push(JSON.stringify(o)); } catch (e) { rate.push(JSON.stringify(o) + ' ' + String(e.message).slice(0, 80)); } }
        console.log('   ', cartes.length, 'découpages essayés'); assert.deepEqual(rate, []);
    });
    await t('l’outre-mer : toutes les îles, une vignette par département, son nom dessous ou sur l’étiquette', async () => {
        const chemin = (svg, nom) => (new RegExp(`data-pc="zone:${nom}"[^>]*>\\s*<path[^>]*? d="([^"]+)"`).exec(svg) || [])[1] || '', DOM = ['Guadeloupe', 'Martinique', 'Guyane', 'La Réunion', 'Mayotte'];
        for (const W of [1000, 366]) {
            const b = await dessine(spec({rows: [{label: 'La Réunion', s0: 3}], o: {map: 'fr'}}), W), S = Array.from(b.res.sous);
            assert.ok((chemin(b.svg, 'guadeloupe').match(/M/g) || []).length >= 5, 'Basse-Terre, Grande-Terre, Marie-Galante, La Désirade et Les Saintes : ' + (chemin(b.svg, 'guadeloupe').match(/M/g) || []).length);
            assert.deepEqual(S.map(x => x.t), DOM.filter(n => n !== 'La Réunion'), 'le nom de La Réunion est déjà sur l’étiquette de ses ronds');
            S.forEach((x, i) => { assert.ok(x.x - x.w / 2 >= 0 && x.x + x.w / 2 <= W && x.y + x.h / 2 <= b.res.h, x.t); S.slice(i + 1).forEach(y => assert.ok(Math.abs(x.x - y.x) >= (x.w + y.w) / 2 + 4, `${x.t} touche ${y.t}`)); b.res.poses.forEach(p => assert.ok(Math.abs(x.x - p.x) >= (x.w + p.w) / 2 || Math.abs(x.y - p.y) >= (x.h + p.h) / 2, `un paquet sur « ${x.t} »`)); });
            const c = await dessine(spec({rows: [], o: {map: 'fr', level: 'can14'}}), W); assert.deepEqual(Array.from(c.res.sous, x => x.t), DOM, 'cantons : une vignette par département, pas une par canton');
            assert.equal((await dessine(spec({rows: [], o: {map: 'fr', noms: 'non'}}), W)).res.sous.length, 0); assert.ok(!/zone:guadeloupe/.test((await dessine(spec({o: {map: 'fr', insets: false}}), W)).svg));
        }
    });
    await t('ce que compte un rond est écrit, dans la note et dans la bulle', async () => {
        const rows = [{label: '19', s0: 30}];
        assert.match((await dessine(spec({o: {mot: 'personnes', unite: 1}, rows}))).svg, /1 rond = 1 personne\./);
        const b = await dessine(spec({o: {mot: 'voix', unite: 10}, rows})); assert.match(b.svg, /1 rond = 10 voix \(nombre arrondi\)/); assert.match(b.svg, /data-bl-vt="30 voix"/);
        assert.match((await dessine(spec({o: {mot: 'autre', motLibre: 'sièges', compte: 'parts'}, rows}))).svg, /1 rond = 5 % des sièges/);
        assert.match((await dessine(spec({o: {level: 'can14', frame: 'zone', frameZone: '19'}, rows: [{label: 'Egletons', s0: 3}]}))).svg.replace(/<[^>]*>/g, ' '), /^(?!.*Pas trouvé)/s);
    });
    await t('pendant qu’on choisit : des couleurs pleines, jamais transparentes', async () => {
        const b = await dessine(spec({o: {quelles: 'choix', choisir: true, zonesSel: '19'}})); assert.ok(!/data-pcz="[^"]*"[^>]*opacity/.test(b.svg));
        assert.ok(new Set([...b.svg.matchAll(/data-pcz="[^"]*" d="[^"]*" fill="([^"]+)"/g)].map(m => m[1])).size === 2);
    });
    await t('noms avec < & \' et zone inconnue : écrits sans casser le dessin', async () => {
        const b = await dessine(spec({series: [{name: '<b> & l’autre \'"'}], rows: [{label: '19', s0: 4}, {label: '<script>x</script> & Co', s0: 2}]}));
        assert.ok(!b.svg.includes('<script>')); assert.ok(!b.svg.includes('<b>')); assert.match(b.svg, /Pas trouvé/);
    });
    await t('101 départements : moins de 400 ms sur la machine partagée, et la phrase', async () => {
        const s = spec({rows: []}); await dessine(s); const base = M.ext.diagramCartes.loaded('fr-departements');
        s.rows = base.zones.map((z, i) => ({label: z.id, s0: 1 + i % 17, s1: i % 9})); P().dessin(s, 900);
        let ms = 1e9, b; for (let i = 0; i < 5; i++) { const d = Date.now(); b = P().dessin(s, 900); ms = Math.min(ms, Date.now() - d); } console.log('    101 départements :', ms, 'ms'); assert.ok(ms < 400, `${ms} ms`); /* le meilleur de cinq : la machine est partagée */ assert.ok(b.res.liste || b.res.poses.length > 50); assert.match(b.svg, /1 rond = /);
    });
    await t('Paris, un département par canton, les comtés d’un État, le monde', async () => {
        for (const [o, rows] of [[{level: 'plm', frame: 'paris'}, [{label: '75101', s0: 3}, {label: '75112', s0: 8}]], [{level: 'can14', frame: 'zone', frameZone: '19'}, [{label: 'Ussel', s0: 9}]],
            [{map: 'us', level: 'comtes', frame: 'zone', frameZone: 'Vermont'}, []], [{map: 'monde', level: 'pays'}, [{label: 'Canada', s0: 5}]]]) {
            const s = spec({o, rows}), b = await dessine(s); assert.ok(b.h > 100, JSON.stringify(o)); assert.ok(!/NaN|undefined/.test(b.svg), JSON.stringify(o));
        }
    });
    await t('quelles zones : choisies, autour d’un lieu, avec un chiffre ; le film cache les derniers paquets', async () => {
        const rows = [{label: '19', s0: 4}, {label: '87', s0: 2}, {label: '29', s0: 6}], zones = b => [...b.svg.matchAll(/data-pc="zone:/g)].length;
        assert.equal(zones(await dessine(spec({o: {quelles: 'chiffres'}, rows}))), 3);
        assert.equal(zones(await dessine(spec({o: {quelles: 'choix', zonesSel: '19; Cantal'}, rows}))), 2);
        const a = zones(await dessine(spec({o: {quelles: 'autour', lieu: '19', km: 90}, rows}))); assert.ok(a >= 2 && a < 15, String(a));
        assert.match((await dessine(spec({o: {avance: .3}, rows}))).svg, /visibility="hidden"/);
    });

    await t('une élection rangée dans les zones : par départements, par régions, par communes d’un département ; « Partir des données » remplit le tableau', async () => {
        const api = async (action, q) => (q.what === 'vote' ? {label: 'Élection inventée', source: 'Source inventée', cats: [{n: 'Liste du Moulin', c: '#2878c8'}, {n: 'Liste du Pont', c: '#e87818'}],
            rows: q.by === 'com' ? {19272: [60, 40], 19031: [10, 30]} : {19: [60, 40], 87: [10, 30]}} : {cats: [{k: 'a', n: 'Acte trouvé', c: '#198754'}], sans: 0, items: [[1, 'a', 7], [1, 'a', 8]], places: [{id: 1, name: 'Tulle', county: 'Corrèze', state: '', country: 'France', code: '19', insee: '19272', lat: 45.27, lon: 1.77}]});
        const N = H.monde({files: ['heritage-diagram-pastilles-def.js', 'app-pastilles-core.js', 'heritage-diagram-pastilles.js'], api}), Q = () => N.ext.diagramPastilles;
        await N.dessine(spec({}), 900);
        for (const [o, n] of [[{level: 'dep'}, 2], [{level: 'reg'}, 1], [{level: 'com', frame: 'zone', frameZone: '19'}, 2]]) {
            const r = await Q().election(spec({o}), 1, 'family'); assert.equal(r.rows.length, n, o.level); assert.equal(r.o.compte, 'parts'); assert.equal(r.o.mot, 'voix'); assert.equal(r.rows.reduce((x, l) => x + l.s0 + l.s1, 0), 140);
            delete r.resume; const b = await N.dessine(r, 900).then(() => Q().dessin(r, 900)); assert.match(b.svg, /Source inventée/); assert.ok(!/Pas trouvé/.test(b.svg), o.level);
        }
        const r = await Q().deMonArbre(spec({}), 'acts'); assert.deepEqual(J(r.rows), [{label: 'Corrèze', s0: 2}]); assert.equal(r.o.mot, 'actes'); assert.deepEqual(J(r.o.pcIds), {Corrèze: [2, '7,8']});
    });

    /* ── le serveur : une petite base inventée ── */
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pastilles-'));
    fs.mkdirSync(path.join(tmp, 'elections'));
    const mk = spawnSync('python3', [path.join(RACINE, 'scripts/elections/make-fixture.py'), path.join(tmp, 'elections')], {encoding: 'utf8'});
    const php = `require '${RACINE}/lib/paths.php'; $p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
        require APP_ROOT.'/lib/bootstrap.php'; $p = db(); require APP_ROOT.'/lib/diagram_pastilles.php';
        require_once APP_ROOT.'/lib/gedcom.php'; $src = file_get_contents(APP_ROOT.'/api.php'); $i = strpos($src, 'function export_death_cutoff_year(): ?int'); eval(substr($src, $i, strpos($src, "\\n}\\n", $i) + 3 - $i));
        $i = strpos($src, 'function person_select(): string'); eval(substr($src, $i, strpos($src, "\\n}\\n", $i) + 3 - $i));
        $p->exec('DELETE FROM persons');
        foreach ([[1,'Paul','MAZAUD',1,0,'deceased'],[2,'Jean','MAZAUD',0,0,'deceased'],[3,'Marie','DURAND',0,0,'deceased'],[4,'Vivante','LACOMBE',0,0,'living'],[5,'Secret','VALOMBRE',0,1,'deceased']] as $r) $p->prepare('INSERT INTO persons(id,first_name,last_name,is_start,is_private,living_status) VALUES(?,?,?,?,?,?)')->execute($r);
        $p->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(1,'Villeneuve','Corrèze','France',45.3,1.9)");
        $t = (int) $p->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT'")->fetchColumn();
        foreach ([1=>1950,2=>1850,3=>1760,4=>1990,5=>1900] as $i=>$y) $p->exec("INSERT INTO events(scope,person_id,event_type_id,place_id,year,sort_date) VALUES('person',$i,$t,1,$y,'$y-01-01')");
        $out = [];
        foreach (['century','surname','acts','branch','trade'] as $w) $out[$w] = diagram_pastilles($p, ['what'=>$w, 'vivants'=>'1']);
        $out['elections'] = diagram_pastilles($p, ['what'=>'elections']);
        if ($out['elections']['list']) $out['vote'] = diagram_pastilles($p, ['what'=>'vote', 'election'=>(string) $out['elections']['list'][0]['id'], 'by'=>'dep']);
        echo json_encode($out);`;
    const run = spawnSync('php', ['-r', php], {encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1'}});
    let S = null;
    await t('« Partir des données » : jamais un vivant ni une fiche confidentielle', () => {
        assert.equal(run.status, 0, run.stderr + run.stdout.slice(0, 400)); S = JSON.parse(run.stdout.slice(run.stdout.indexOf('{')));
        for (const w of ['century', 'surname', 'acts', 'branch', 'trade']) { assert.ok(S[w].items.every(i => i[2] !== 4 && i[2] !== 5), w); assert.ok(!/LACOMBE|VALOMBRE|Secret|Vivante/i.test(JSON.stringify(S[w])), w); }
        assert.equal(S.century.items.length, 3); assert.ok(S.acts.items.every(i => i[1] === 'non'));
    });
    await t('une élection sur une base fabriquée : des voix par département, avec la source', () => {
        assert.equal(mk.status, 0, mk.stderr); assert.ok(S?.elections.installed); assert.match(S.vote.source, /Cagé/);
        const l = Object.values(S.vote.rows); assert.ok(l.length > 0); l.forEach(v => assert.equal(v.length, S.vote.cats.length));
    });
    fs.rmSync(tmp, {recursive: true, force: true});
    console.log(`${ok} réussis, ${ko} ratés`); process.exit(ko ? 1 : 0);
})();
