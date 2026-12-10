'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📅 Dates de toutes sortes dans la fenêtre Événements, et ⚰️ statut « Décédé » mis tout seul :
 *   node tests/test-dates-republicaines-statut.js
 *  1. Une naissance « 12 brumaire an III » (calendrier républicain) est classée EN PREMIER et donne l'âge des événements suivants ;
 *     le texte tapé reste affiché tel quel (avec « Grégorien : 02/11/1794 » à côté). Toutes les autres formes ont aussi leur place :
 *     « 3 vend. an 8 », « vers 1810 », « entre 1818 et 1822 », une date julienne, « mai 1826 », « 05/1827 », « avant 1828 », « ABT 1829 »,
 *     « BET 1830 AND 1832 », « après 1835 », « 1er mars 1840 », « 03/04/1845 »… ; seul un texte illisible va à la fin (sans âge).
 *  2. Un décès ajouté sur une fiche « À vérifier » la fait passer « Décédé » (message + « ↶ Annuler », jamais confirm()) ;
 *     un statut « Vivante » choisi à la main n'est jamais changé ; les fiches déjà en base sont remises d'aplomb une fois (ensure).
 *     La même aide (window.LCNDA_APP.statusAutoToast) sert aux autres fenêtres qui ajoutent un décès (tables décennales, sources ouvertes, à trier).
 *  2 bis. Le serveur range pareil : clé de tri (events.sort_date) et année pour chaque forme de date ; les événements déjà en base
 *     sont relus une fois depuis leur texte (« 12 brum. an III » rangé en 12 → 1794), le texte tapé n'est jamais touché.
 *  3. Consultation (kiosque) : une fiche sans décès reste cachée comme vivante ; une fiche confidentielle reste cachée même décédée.
 *  1440 px et 390 px (pas de défilement de côté) ; aucune erreur JS. Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const appRoot = path.resolve(__dirname, '..');

const results = [];
const t = (name, fn) => { try { fn(); results.push(['ok', name]); } catch (e) { results.push(['ÉCHEC', name, e.message]); } };

async function run(viewport) {
    const B = await require('./prendre-depuis-seed.js').start({viewport});
    const p = B.page, tag = `${viewport.width} px`, wide = viewport.width >= 600;
    const ev = (fn, arg) => p.evaluate(fn, arg);
    const post = (action, body) => ev(([a, b]) => window.LCNDA_APP.api(a, {}, {method: 'POST', body: b}).then(r => r?.result ?? r, e => ({error: e.message})), [action, body]);
    const php = code => { const bin = findPhp([devBundledPhp()]) || 'php'; const r = spawnSync(bin, [...phpRuntimeArgs(bin), '-r', code], {cwd: appRoot, encoding: 'utf8', env: {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1'}}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    let confirmCalls = 0;
    p.on('dialog', d => { confirmCalls++; d.dismiss().catch(() => {}); });
    const out = {};
    try {
        await ev(() => { window.confirm = () => { window.__confirmCalls = (window.__confirmCalls || 0) + 1; return true; }; });
        const types = await ev(() => { const o = {}; for (const ty of window.LCNDA_APP.state.bootstrap?.eventTypes || []) { if (ty.gedcom_tag && ty.scope !== 'family' && !o[ty.gedcom_tag]) o[ty.gedcom_tag] = Number(ty.id); } return o; });
        const other = types.RESI || types.OCCU || types.EVEN;
        const person = async (first, last, gender, living_status) => Number((await post('save_person', {first_name: first, last_name: last, gender, living_status}))?.id || 0);
        const addEv = (person_id, type, date_text, extra = {}) => post('add_event', {person_id, event_type_id: type, date_text, ...extra});

        /* ═════ 1. Pierre MAZAUD : naissance républicaine et dates de toutes sortes ═════ */
        const pm = await person('Pierre', 'MAZAUD', 'male', 'unknown');
        // saisies dans le désordre ; la naissance en dernier (avant, elle partait à la fin, sans âge)
        const dates = [
            ['illisible (acte abîmé)', other], ['après 1835', other], ['BET 1830 AND 1832', other], ['ABT 1829', other], ['avant 1828', other], ['05/1827', other], ['mai 1826', other],
            ['1er mars 1825', other, {date_calendar: 'julian'}], ['entre 1818 et 1822', other], ['vers 1810', other], ['3 vend. an 8', other], ['03/04/1845', other], ['1er mars 1840', other],
        ];
        for (const [d, ty, x] of dates) await addEv(pm, ty, d, x || {});
        await addEv(pm, types.BIRT, '12 brumaire an III');
        await ev(id => window.LCNDA_APP.openPersonById(id), pm);
        await p.waitForFunction(() => document.querySelectorAll('#workspace .event-row').length >= 14, null, {timeout: 20000}); await sleep(300);
        out.rows = await ev(() => [...document.querySelectorAll('#workspace .events-list .event-row, #workspace .event-row')].filter((r, i, a) => a.indexOf(r) === i)
            .map(r => { const d = r.querySelector('.event-date'); const small = [...(d?.querySelectorAll('small') || [])]; return {tag: r.dataset.eventTag, text: d?.childNodes[0]?.textContent.trim() || '', conv: d?.querySelector('.event-date-converted')?.textContent || '', age: small.length ? small[small.length - 1].textContent.trim() : ''}; }));
        out.years = await ev(() => Object.fromEntries((window.LCNDA_APP.state.currentPerson?.events || []).map(e => [e.date_text, e.year])));
        out.overflow = await ev(() => document.documentElement.scrollWidth - window.innerWidth);
        out.parse = await ev(() => { const P = window.LCNDA_APP.parsedGenealogyDate, s = x => { const r = P(x); return r ? `${r.exact ? '=' : '≈'}${r.date.toISOString().slice(0, 10)}` : null; };
            return Object.fromEntries(['12 brumaire an III', '3 vendémiaire an 8', '12 brum. an III', '1er jour complémentaire an II', 'an II', '@#DFRENCH R@ 15 BRUM 2', '@#DJULIAN@ 3 JAN 1700', 'ABT 1780', 'BEF 1780', 'AFT 1780', 'EST 1780', 'CAL 1780',
                'BET 1778 AND 1780', 'de 1778 à 1780', 'circa 1780', 'ca 1780', 'env. 1780', '~1780', '1780 ?', '3 JUL 1832', '03/07/1832', '3/7/1832', '1832-07-03', '07/1832', 'juillet 1832', '1832', 'Date inconnue', 'xyz'].map(x => [x, s(x)])); });

        /* ═════ 2. ⚰️ décès ajouté par la fenêtre Événements : « À vérifier » → « Décédé » + ↶ Annuler ═════ */
        await p.click('#workspace [data-add-event-inline]'); await p.waitForSelector('#event-dialog[open]', {timeout: 10000});
        await ev(id => { const f = document.querySelector('#event-form'); f.elements.event_type_id.value = String(id); f.elements.event_type_id.dispatchEvent(new Event('change', {bubbles: true})); f.elements.date_text.value = '15 mars 1850'; f.elements.date_text.dispatchEvent(new Event('input', {bubbles: true})); }, types.DEAT);
        await ev(() => document.querySelector('#event-form').requestSubmit());
        await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /Décédé/.test(x.textContent) && /Annuler/.test(x.textContent)), null, {timeout: 15000}).catch(() => {});
        out.toast = await ev(() => [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).filter(x => /Décédé/.test(x)).pop() || '');
        out.statusAfter = await ev(() => window.LCNDA_APP.state.currentPerson?.person?.living_status);
        out.lastAge = await ev(() => { const r = [...document.querySelectorAll('#workspace .event-row')].find(x => x.dataset.eventTag === 'DEAT'); const s = [...(r?.querySelectorAll('.event-date small') || [])]; return s.length ? s[s.length - 1].textContent : ''; });
        await ev(() => { const b = [...document.querySelectorAll('.ui-toast button')].filter(x => /Annuler/.test(x.textContent)).pop(); b?.click(); });
        await p.waitForFunction(() => window.LCNDA_APP.state.currentPerson?.person?.living_status === 'unknown', null, {timeout: 10000}).catch(() => {});
        out.statusUndone = await ev(() => window.LCNDA_APP.state.currentPerson?.person?.living_status);
        out.texts = await ev(() => document.body.innerText);

        /* un statut choisi à la main n'est jamais changé */
        const jl = await person('Jeanne', 'LACOMBE', 'female', 'living');
        out.handAdd = await addEv(jl, types.DEAT, '2 juin 1901');
        out.handStatus = await ev(async id => (await window.LCNDA_APP.api('person', {id}))?.person?.living_status, jl).catch(() => null);

        /* la même aide pour les autres fenêtres (tables décennales, sources ouvertes, à trier) : la réponse du serveur suffit */
        const ma = await person('Marie', 'VALOMBRE', 'female', 'unknown');
        await ev(() => document.querySelectorAll('.ui-toast').forEach(x => x.remove()));
        out.shared = await ev(async ([id, ty]) => { const A = window.LCNDA_APP; const r = await A.api('add_event', {}, {method: 'POST', body: {person_id: id, event_type_id: ty, date_text: ''}}); A.statusAutoToast(r); A.statusAutoToast({id: 1}); await new Promise(res => setTimeout(res, 300));
            const toasts = [...document.querySelectorAll('.ui-toast')].map(x => x.textContent).filter(x => /Statut passé/.test(x));
            [...document.querySelectorAll('.ui-toast button')].filter(x => /Annuler/.test(x.textContent)).pop()?.click(); await new Promise(res => setTimeout(res, 1200));
            return {toasts, after: (await A.api('person', {id}))?.person?.living_status}; }, [ma, types.BURI || types.DEAT]);
        out.callers = ['app-a-trier.js', 'heritage-decennales.js', 'heritage-sources-ouvertes.js', 'heritage-sources-ouvertes-4.js', 'heritage-sources-ouvertes-7.js'].filter(f => !require('node:fs').readFileSync(path.join(appRoot, 'assets/js', f), 'utf8').includes('statusAutoToast'));

        /* le serveur range comme la fenêtre Événements : clé de tri et année pour chaque forme */
        out.server = JSON.parse(php(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php';
            echo json_encode(db()->query("SELECT date_text, year, sort_date FROM events WHERE person_id=${pm} ORDER BY COALESCE(year,9999), sort_date, id")->fetchAll(PDO::FETCH_ASSOC));`).trim().split('\n').pop());

        /* ═════ 3. consultation : sans décès → caché ; avec inhumation → montré ; confidentiel → caché ═════ */
        const hv = await person('Hugo', 'VALOMBRE', 'male', 'unknown'); await addEv(hv, types.BIRT, '12 mars 1990');
        const pd = await person('Paul', 'DURAND', 'male', 'unknown'); await addEv(pd, types.BIRT, '12 mars 1950');
        out.buri = await addEv(pd, types.BURI || types.DEAT, '4 avril 2001');
        const ld = await person('Louise', 'DURAND', 'female', 'unknown'); await addEv(ld, types.BIRT, '12 mars 1940'); await addEv(ld, types.DEAT, '5 mai 1999');
        php(`require 'lib/paths.php'; require 'lib/bootstrap.php'; db()->prepare('UPDATE persons SET is_private=1 WHERE id=?')->execute([${ld}]);`);
        out.kin = await post('kiosk_enter', {password: 'secret-1234'});
        out.kiosk = await ev(async () => { const r = await window.LCNDA_APP.api('dates_feter', {period: 'today', today: '2026-03-12', kinds: 'birth'}); return (r.items || []).flatMap(i => i.persons.map(x => ({id: x.id, first: x.first, last: x.last, living: x.living, masked: i.masked}))); });
        out.kout = await post('kiosk_exit', {password: 'secret-1234'});

        /* ═════ données déjà en base : remises d'aplomb une fois (sans numéro de migration) ═════ */
        if (wide) {
            out.ensure = JSON.parse(php(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db();
                $d = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='DEAT' LIMIT 1")->fetchColumn();
                $pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Martial','MAZAUD','male','unknown'),('Anne','LACOMBE','female','living'),('Léonard','VALOMBRE','male','unknown')");
                $ids = array_map('intval', $pdo->query("SELECT id FROM persons ORDER BY id DESC LIMIT 3")->fetchAll(PDO::FETCH_COLUMN)); [$c, $b, $a] = $ids;
                $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text) VALUES('person',?,?,'1870')")->execute([$a, $d]);
                $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text) VALUES('person',?,?,'1871')")->execute([$b, $d]);
                $pdo->exec("DELETE FROM app_migrations WHERE name='living_status_from_death_events_1'");
                living_status_from_death_ensure($pdo); living_status_from_death_ensure($pdo);
                $st = fn($id) => $pdo->query("SELECT living_status FROM persons WHERE id=$id")->fetchColumn();
                echo json_encode(['withDeath' => $st($a), 'handLiving' => $st($b), 'noDeath' => $st($c)]);`).trim().split('\n').pop());
            out.ensureDates = JSON.parse(php(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db();
                $r = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='RESI' LIMIT 1")->fetchColumn() ?: (int) $pdo->query("SELECT id FROM event_types LIMIT 1")->fetchColumn();
                $pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Catherine','LACOMBE','female','deceased')"); $pid = (int) $pdo->lastInsertId();
                $ins = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date) VALUES('person',?,?,?,?,?)");
                foreach ([['12 brum. an III', 12, null], ['entre 1778 et 1780', 1778, null], ['illisible', 1801, null], ['3 mai 1780', 1780, '1780-05-03']] as [$t, $y, $sd]) { $ins->execute([$pid, $r, $t, $y, $sd]); }
                $before = $pdo->query("SELECT max(updated_at) FROM events WHERE person_id=$pid")->fetchColumn();
                $pdo->exec("DELETE FROM app_migrations WHERE name='event_dates_sort_key_1'");
                event_dates_sort_ensure($pdo); event_dates_sort_ensure($pdo);
                echo json_encode($pdo->query("SELECT date_text, year, sort_date FROM events WHERE person_id=$pid ORDER BY id")->fetchAll(PDO::FETCH_ASSOC));`).trim().split('\n').pop());
        }
        out.confirm = confirmCalls + await ev(() => window.__confirmCalls || 0);
        out.errs = B.errs.slice();
    } finally { await B.stop(); }

    const R = out.rows, idx = s => R.findIndex(r => r.text === s);
    t(`${tag} : la naissance « 12 brumaire an III » est classée en premier, le texte tapé gardé, l'équivalent grégorien à côté`, () => {
        assert.equal(R[0]?.tag, 'BIRT', JSON.stringify(R.slice(0, 3)));
        assert.equal(R[0].text, '12 brumaire an III');
        assert.match(R[0].conv, /02\/11\/1794/);
        assert.equal(out.years['12 brumaire an III'], 1794); assert.equal(out.years['3 vend. an 8'], 1799, 'abréviation lue côté serveur');
    });
    t(`${tag} : toutes les sortes de dates sont rangées dans l'ordre, l'illisible à la fin`, () => {
        const order = ['12 brumaire an III', '3 vend. an 8', 'vers 1810', 'entre 1818 et 1822', '1er mars 1825', 'mai 1826', '05/1827', 'avant 1828', 'ABT 1829', 'BET 1830 AND 1832', 'après 1835', '1er mars 1840', '03/04/1845', 'illisible (acte abîmé)']; // (le décès est ajouté plus bas)
        const got = order.map(idx);
        assert.ok(got.every(i => i >= 0), JSON.stringify(R.map(r => r.text)));
        assert.deepEqual([...got].sort((a, b) => a - b), got, JSON.stringify(R.map(r => r.text)));
        assert.equal(R[R.length - 1].text, 'illisible (acte abîmé)');
    });
    t(`${tag} : les âges sont donnés (exacts, ou « environ » pour une date approchée), aucun pour l'illisible`, () => {
        const age = s => R[idx(s)]?.age || '';
        assert.equal(age('12 brumaire an III'), 'À la naissance');
        assert.match(age('3 vend. an 8'), /^4 ans 10 mois et 23 jours$/);
        assert.match(age('vers 1810'), /^Environ 16 ans$/);
        assert.match(age('entre 1818 et 1822'), /^Environ 26 ans$/);
        assert.match(age('1er mars 1840'), /^45 ans 3 mois/);
        assert.match(age('après 1835'), /^Environ 41 ans$/);
        assert.equal(age('illisible (acte abîmé)'), '');
        assert.match(out.lastAge, /^55 ans 4 mois/, 'âge au décès');
    });
    t(`${tag} : le lecteur de dates comprend toutes les formes (républicain, julien, GEDCOM, approché, bornes, mois seul)`, () => {
        const P = out.parse;
        assert.deepEqual([P['12 brumaire an III'], P['3 vendémiaire an 8'], P['12 brum. an III'], P['1er jour complémentaire an II'], P['@#DFRENCH R@ 15 BRUM 2']], ['=1794-11-02', '=1799-09-25', '=1794-11-02', '=1794-09-17', '=1793-11-05']);
        assert.match(P['an II'], /^≈1794/);
        assert.equal(P['@#DJULIAN@ 3 JAN 1700'], '=1700-01-13');
        for (const x of ['ABT 1780', 'BEF 1780', 'AFT 1780', 'EST 1780', 'CAL 1780', 'circa 1780', 'ca 1780', 'env. 1780', '~1780', '1780 ?', '1832']) assert.match(P[x] || '', /^≈1(780|832)/, x);
        assert.equal(P['BET 1778 AND 1780'], '≈1779-01-01'); assert.equal(P['de 1778 à 1780'], '≈1779-01-01');
        for (const x of ['3 JUL 1832', '03/07/1832', '3/7/1832', '1832-07-03']) assert.equal(P[x], '=1832-07-03', x);
        assert.equal(P['07/1832'], '≈1832-07-01'); assert.equal(P['juillet 1832'], '≈1832-07-01');
        assert.equal(P['Date inconnue'], null); assert.equal(P.xyz, null);
    });
    t(`${tag} : un décès passe la fiche « À vérifier » à « Décédé », avec « ↶ Annuler » (qui la remet « À vérifier »), sans confirm()`, () => {
        assert.match(out.toast, /Statut passé à « Décédé » : un décès est renseigné/); assert.match(out.toast, /Annuler/);
        assert.equal(out.statusAfter, 'deceased'); assert.equal(out.statusUndone, 'unknown');
        assert.equal(out.confirm, 0);
    });
    t(`${tag} : un statut « Vivante » choisi à la main n'est pas changé par un décès`, () => {
        assert.ok(out.handAdd?.id && !out.handAdd.status_auto, JSON.stringify(out.handAdd));
        if (out.handStatus !== null) assert.equal(out.handStatus, 'living');
    });
    t(`${tag} : consultation — sans décès la fiche reste cachée comme vivante ; inhumée elle est montrée ; confidentielle elle reste cachée`, () => {
        assert.ok(!out.kin?.error, JSON.stringify(out.kin));
        assert.equal(out.buri?.status_auto?.to, 'deceased');
        const K = out.kiosk;
        const hugo = K.filter(x => x.first === 'Hugo'); assert.ok(hugo.length, JSON.stringify(K)); assert.ok(hugo.every(x => x.living && x.id === 0 && x.last === ''), JSON.stringify(hugo));
        const paul = K.find(x => x.first === 'Paul' && x.last === 'DURAND'); assert.ok(paul && !paul.living && paul.id > 0, JSON.stringify(K));
        assert.ok(!K.some(x => x.first === 'Louise'), 'fiche confidentielle montrée : ' + JSON.stringify(K));
    });
    t(`${tag} : jamais « Personne #… » ni « fiche n° » ; pas de défilement de côté ; aucune erreur JS`, () => {
        assert.doesNotMatch(out.texts, /Personne #\d|fiche n°/i);
        assert.ok(out.overflow <= 1, `débordement ${out.overflow}px`);
        assert.deepEqual(out.errs, []);
    });
    t(`${tag} : la même aide « ↶ Annuler » sert aux autres fenêtres qui ajoutent un décès ou une inhumation`, () => {
        assert.equal(out.shared.toasts.length, 1, JSON.stringify(out.shared.toasts)); assert.match(out.shared.toasts[0], /Décédée/); assert.match(out.shared.toasts[0], /Annuler/);
        assert.equal(out.shared.after, 'unknown');
        assert.deepEqual(out.callers, [], 'fenêtres sans l’aide');
    });
    t(`${tag} : le serveur range dans le même ordre, avec une clé de tri et une année pour chaque forme`, () => {
        const S = out.server, key = Object.fromEntries(S.map(e => [e.date_text, [Number(e.year), e.sort_date]]));
        assert.deepEqual(S.map(e => e.date_text).filter(x => x !== '15 mars 1850'), R.map(r => r.text), JSON.stringify(S));
        assert.deepEqual(key['12 brumaire an III'], [1794, '1794-11-02']); assert.deepEqual(key['3 vend. an 8'], [1799, '1799-09-25']);
        assert.deepEqual(key['entre 1818 et 1822'], [1818, '1820'], 'année : la première borne (comme avant) ; clé : le milieu'); assert.deepEqual(key['mai 1826'], [1826, '1826-05']); assert.deepEqual(key['05/1827'], [1827, '1827-05']);
        assert.deepEqual(key['1er mars 1825'], [1825, '1825-03-13'], 'date julienne'); assert.deepEqual(key['avant 1828'], [1828, '1828']); assert.deepEqual(key['BET 1830 AND 1832'], [1830, '1831']);
        assert.deepEqual(key['illisible (acte abîmé)'], [0, null]);
    });
    if (out.ensureDates) t('base déjà remplie : années et clés de tri relues une fois depuis la date tapée (texte gardé, illisible laissé tel quel)', () => {
        assert.deepEqual(out.ensureDates, [{date_text: '12 brum. an III', year: 1794, sort_date: '1794-11-02'}, {date_text: 'entre 1778 et 1780', year: 1778, sort_date: '1779'},
            {date_text: 'illisible', year: 1801, sort_date: null}, {date_text: '3 mai 1780', year: 1780, sort_date: '1780-05-03'}]);
    });
    if (out.ensure) t('base déjà remplie : « À vérifier » + décès → « Décédé » ; « Vivante » à la main gardée ; sans décès inchangé (ensure rejouable)', () => {
        assert.deepEqual(out.ensure, {withDeath: 'deceased', handLiving: 'living', noDeath: 'unknown'});
    });
}

(async () => {
    for (const vp of [{width: 1440, height: 900}, {width: 390, height: 844}]) {
        try { await run(vp); } catch (e) { results.push(['ÉCHEC', `${vp.width} px : arrêt`, e.stack || e.message]); }
    }
    for (const [s, n, m] of results) console.log(`${s === 'ok' ? '✓' : '✗'} ${n}${m ? `\n    ${m}` : ''}`);
    const bad = results.filter(r => r[0] !== 'ok').length;
    console.log(bad ? `\n${bad} échec(s) sur ${results.length}` : `\nTout est bon (${results.length} vérifications)`);
    process.exit(bad ? 1 : 0);
})();
