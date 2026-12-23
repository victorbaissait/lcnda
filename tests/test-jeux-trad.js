/* 🎲 Jeux traditionnels : ce qui est commun à tous (sans navigateur, sauf la dernière partie : JT_NAV=1).
 *  1. les réglages remis dans ce qui est permis ; les réglages communs ;
 *  2. 📋 le tableau des points (assets/js/app-jeu-trad-points.js) : par personne, par branche, par cousinade ; règle des points ; l'ordinateur jamais compté ;
 *  3. 📱 la salle des téléphones, étape « plateau » (electron/jeu-cousinade-salle.js) : l'image (la mienne, celle de tous), les points à toucher seulement
 *     pour celui dont c'est le tour, une réponse par étape, une réponse hors des points refusée, la visée bornée, les images refusées ;
 *  4. chaque lot : tests/test-jeux-trad<n>.js.
 */
'use strict';
const assert = require('assert'), http = require('http'), J = require('./lib/jeux-trad.js'), {JeuSalle, cleanStep, cleanPicture} = require('../electron/jeu-cousinade-salle.js');
let ok = 0, ko = 0; const t = async (n, f) => { try { await f(); ok++; console.log(`✓ ${n}`); } catch (e) { ko++; console.log(`✗ ${n}\n    ${String(e.stack || e).split('\n').slice(0, 5).join('\n    ')}`); } };
(async () => {
    const Z = J.lot(1), d = Z.defs.get('surakarta').d;
    await t('réglages : un enregistrement abîmé revient au départ', () => {
        const c = Z.Z.cleanFields(d, {grid: '99', loop: 'abc', omb: 900, lw: 3, fond: 'fluo', two: 'oui', line: 'rouge', side0: 'x'.repeat(200), quiet: null, speed: -4}); assert.equal(c.grid, '6'); assert.equal(c.loop, 0); assert.equal(c.omb, 200); assert.equal(c.lw, 50); assert.equal(c.fond, 'app'); assert.equal(c.two, true); assert.equal(c.line, ''); assert.equal(c.side0.length, 40); assert.equal(c.quiet, '50'); assert.equal(c.speed, 1); assert.equal(c.help, true); assert.equal(c.must, false);
        for (const k of ['hints', 'big', 'contrast', 'sign', 'line', 'lw', 'bg', 'fond', 'omb', 'ombd', 'ombc', 'undo', 'pts', 'house', 'moves', 'speed', 'snd']) assert.ok(Z.Z.fieldsOf(d).some(f => f.k === k), `réglage commun ${k}`);
        assert.equal(Z.Z.fieldsOf(d).filter(f => f.k === 'piece').length, 1, 'un champ du jeu remplace le champ commun');
    });
    await t('la fiche passe aux Jeux de la famille : jamais tous les joueurs « ordinateur », règle de la maison imprimée', async () => {
        const f = Z.defs.get('surakarta').carte, c = {...f.defaults(), players: [{name: 'Anne', ai: 'moyen', color: '#000000'}, {name: 'Lou', ai: 'moyen', color: '#ffffff'}], seed: 's'}; assert.ok((await f.start(c)).error);
        c.players[0].ai = ''; const g = await f.start(c); assert.ok(g.s && g.moves.length === 0); assert.match(Z.Z.rulesHtml(d, {...c, house: 'on rejoue <b>'}), /on rejoue &lt;b&gt;/);
    });

    await t('🎨 l’allure de l’app : aucune couleur écrite à la main, aucun dégradé, aucune ombre floue, aucun arrondi dans les jeux', () => {
        const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../assets/js'), D = Z.D, permis = new Set(['#ffffff', '#fff', '#080808', '#000', '#000000', ...D.PLAYERS]), fautes = [];
        for (const f of fs.readdirSync(dir)) {
            if (!/^app-jeu-trad\d*(-[\w-]+)?\.js$/.test(f) || f === 'app-jeu-trad-dessin.js') continue;
            fs.readFileSync(path.join(dir, f), 'utf8').split('\n').forEach((l, i) => {
                if (/^\s*[a-z]{2}: 'abcdefghijklmnopqrstuvwxyz/.test(l)) return; // les mots d'une langue, serrés en une ligne : ni code ni couleur
                for (const m of l.matchAll(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?![-\w])/gi)) if (!permis.has(m[0].toLowerCase())) fautes.push(`${f}:${i + 1} ${m[0]}`);
                for (const m of l.matchAll(/\b(?:rgba?|hsla?)\(|create(?:Linear|Radial|Conic)Gradient|shadowBlur|roundRect|arcTo\b|Georgia|\bserif\b(?<!sans-serif)/g)) fautes.push(`${f}:${i + 1} ${m[0]}`);
            });
        }
        assert.equal(fautes.length, 0, `${fautes.length} à reprendre :\n    ${fautes.slice(0, 25).join('\n    ')}`);
    });

    const P = require('../assets/js/app-jeu-trad-points.js'), log = [
        {id: '1', t: 1, k: 'surakarta', n: 'Surakarta', e: 'Cousinade 2027', p: [{n: 'Anne', w: 1, d: 0, p: 5}, {n: 'Lou', w: 0, d: 0, p: 2}]}, {id: '2', t: 2, k: 'boules', n: 'Boules', e: 'Cousinade 2027', p: [{n: ' anne ', w: 0, d: 1, p: 3}, {n: 'Lou', w: 0, d: 1, p: 3}]},
        {id: '3', t: 3, k: 'surakarta', n: 'Surakarta', e: '', p: [{n: 'Lou', w: 1, d: 0, p: 1}, {n: 'Joueur 2', ai: 1, w: 0, d: 0, p: 0}]}];
    await t('📋 par personne : accents, majuscules et espaces confondus, l’ordinateur jamais compté', () => {
        const v = P.clean({log}), r = P.table(v, 'qui'); assert.deepEqual(r.map(x => [x.name, x.pts, x.games, x.wins, x.draws]), [['Anne', 4, 2, 1, 1], ['Lou', 4, 3, 1, 1]]); assert.equal(r[0].best, 'Surakarta');
    });
    await t('📋 par branche, par cousinade, une cousinade seulement, les points du jeu en plus', () => {
        const v = P.clean({log, br: {anne: 'branche MAZAUD', lou: 'branche DURAND'}, rule: {win: 10, own: true, play: 1}}); assert.deepEqual(P.table(v, 'branche').map(x => [x.name, x.pts]), [['branche MAZAUD', 10 + 5 + 1 + 1 + 3 + 1], ['branche DURAND', (2 + 1) + (1 + 3 + 1) + (10 + 1 + 1)]]);
        assert.deepEqual(P.table(v, 'qui', 'cousinade 2027').map(x => [x.name, x.games]), [['Anne', 2], ['Lou', 2]]); const f = P.table(v, 'fete'); assert.equal(f.length, 2); assert.equal(f[1].name, 'Cousinade 2027'); assert.equal(f[1].games, 2); assert.deepEqual(P.clean('abîmé').log, []);
    });

    console.log('📱 la salle, étape « plateau »');
    const salle = new JeuSalle({appRoot: require('path').join(__dirname, '..'), packaged: false, test: {bind: '127.0.0.1', address: {ip: '192.168.1.20', prefix: 24}, peer: () => IP}}); let IP = '192.168.1.60';
    const o = await salle.open({kind: 'plateau', title: 'Partie'}), host = `192.168.1.20:${salle.port}`;
    const req = (method, path, {body, token} = {}) => new Promise(done => { const b = body ? JSON.stringify(body) : null, r = http.request({host: '127.0.0.1', port: salle.port, method, path, agent: false, headers: {Host: host, ...(token ? {'x-jeu-joueur': token} : {}), ...(b ? {'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(b), Origin: `http://${host}`} : {})}}, x => { const c = []; x.on('data', y => c.push(y)); x.on('end', () => { const buf = Buffer.concat(c); let json = null; try { json = JSON.parse(buf); } catch (_) { /* image */ } done({status: x.statusCode, type: x.headers['content-type'], buf, json}); }); }); r.on('error', () => done({status: 0})); if (b) r.write(b); r.end(); });
    const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', a = (await req('POST', '/rejoindre', {body: {code: o.code, pseudo: 'Anne'}})).json; IP = '192.168.1.61'; const b = (await req('POST', '/rejoindre', {body: {code: o.code, pseudo: 'Lou'}})).json;
    const seat = {turn: true, name: 'Anne', color: '#aa0000', pts: [[100, 100, 40, 40, 'Mon pion en A3', 'a3'], [200, 100, 40, 40, 'Aller en A4', 'a4']], btns: [['passe', 'Passer']], aim: null, lines: []};
    await t('l’image : refusée sans jeton, celle de tous, puis la mienne', async () => {
        assert.equal(salle.setPicture('', PNG).ok, true); assert.ok([401, 403, 404].includes((await req('GET', '/image')).status)); const r = await req('GET', '/image?n=1', {token: a.token}); assert.equal(r.status, 200); assert.equal(r.type, 'image/png'); assert.equal(r.buf.length, Buffer.from(PNG.split(',')[1], 'base64').length);
        assert.equal(salle.setPicture(b.id, PNG).ok, true); assert.equal((await req('GET', '/image', {token: b.token})).status, 200); assert.equal(salle.setPicture('inconnu', PNG).ok, false); assert.equal(cleanPicture('data:image/svg+xml;base64,PHN2Zz4='), null); assert.equal(cleanPicture('data:image/png;base64,AAAA'), null, 'une fausse image'); assert.equal(cleanPicture('http://ailleurs/x.png'), null);
    });
    await t('les points : seulement pour celui dont c’est le tour ; un point inconnu est refusé ; une réponse par étape', async () => {
        const s = salle.setStep({id: 5, kind: 'plateau', prompt: 'Au tour d’Anne', W: 1000, H: 900, seats: {[a.id]: seat, [b.id]: {...seat, turn: false, name: 'Lou', pts: [], btns: []}}}); assert.equal(s.ok, true); const ea = (await req('GET', '/etat', {token: a.token})).json, eb = (await req('GET', '/etat', {token: b.token})).json;
        assert.equal(ea.step.seat.pts.length, 2); assert.equal(ea.step.W, 1000); assert.equal(eb.step.seat.turn, false); assert.equal(eb.step.seat.pts.length, 0); assert.ok(!JSON.stringify(eb).includes('Mon pion en A3'), 'Lou ne reçoit pas les points d’Anne'); assert.ok(ea.step.pic > 0);
        assert.notEqual((await req('POST', '/reponse', {token: a.token, body: {step: 5, value: {id: 'z9'}}})).status, 200); assert.notEqual((await req('POST', '/reponse', {token: b.token, body: {step: 5, value: {id: 'a3'}}})).status, 200); assert.equal((await req('POST', '/reponse', {token: a.token, body: {step: 5, value: {id: 'a4'}}})).status, 200); assert.equal(salle.hostState().answers[a.id].v.id, 'a4');
        assert.notEqual((await req('POST', '/reponse', {token: a.token, body: {step: 5, value: {id: 'a3'}}})).status, 200, 'une seule réponse par étape');
    });
    await t('la visée est ramenée dans ses bornes ; une étape abîmée est nettoyée', async () => {
        salle.setStep({id: 6, kind: 'plateau', prompt: 'À toi', W: 1000, H: 700, seats: {[a.id]: {...seat, pts: [], btns: [], aim: {a: [-90, 90, 1], f: [10, 100, 1], a0: 0, f0: 50, al: 'Direction', fl: 'Force'}}}}); assert.equal((await req('POST', '/reponse', {token: a.token, body: {step: 6, value: {a: 400, f: -5}}})).status, 200); assert.deepEqual(salle.hostState().answers[a.id].v, {a: 90, f: 10});
        const c = cleanStep({id: 9, kind: 'plateau', W: 'x', H: 1e9, seats: {[a.id]: {turn: 1, color: 'url(x)', pts: [['a', 1, 1, 1, 'x', 'y'], [10, 10, 5, 5, '<b>', 'ok']], btns: 'non'}, pasunid: seat}}, 1); assert.equal(Object.keys(c.seats).length, 1); assert.ok(Number.isFinite(c.W) && Number.isFinite(c.H) && c.H < 1e6); assert.ok(!/url/.test(JSON.stringify(c)));
    });
    await t('un joueur retiré : son image et ses réponses partent avec lui', async () => { salle.kick(b.id); assert.equal(salle.pics.has(b.id), false); assert.equal((await req('GET', '/etat', {token: b.token})).json.joined, false); });
    await salle.close(); console.log(`${ok} ✓  ${ko} ✗`); process.exit(ko ? 1 : 0);
})();
