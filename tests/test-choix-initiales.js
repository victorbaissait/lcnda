'use strict';
/**
 * Les initiales sur un rond ou un carré de couleur : noires ou blanches, celle qui contraste le plus (≥ 4,5 : 1), clair et sombre.
 * node tests/test-choix-initiales.js  (CHROMIUM_PATH si besoin)
 */
const path = require('path'), fs = require('fs');
try { require('playwright'); } catch (_) { console.log('Playwright absent : sauté'); process.exit(0); }
const R = require('./robot-maladroit.js');

let fail = 0;
const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };

/* [classe(s) du rond, classes du parent] */
const RONDS = [
    ['lc-av lc-av-34 is-m'], ['lc-av lc-av-34 is-f'], ['lc-av lc-av-34 is-u'], ['lc-av lc-av-34 is-a'],
    ['pk-av m'], ['pk-av f'], ['pk-av u'], ['pk-av a'],
    ['lca-av is-m'], ['lca-av is-f'], ['lca-av is-x'], ['lca-av'],
    ['ouc-av is-m'], ['ouc-av is-f'], ['ouc-av'],
    ['h-txa-av is-m'], ['h-txa-av is-f'], ['h-txa-av'],
    ['pv-av is-m'], ['pv-av is-f'], ['pv-av'],
    ['ar-av m'], ['ar-av f'], ['ar-av'], ['cr-av m'], ['cr-av f'], ['cr-av'],
    ['ui-card-av is-m'], ['ui-card-av is-f'], ['ui-card-av is-a'], ['ui-card-av'],
    ['xl-av'], ['xl-av is-place'], ['xl-av is-free'],
    ['bk-pawn g-m'], ['bk-pawn g-f'], ['bk-pawn g-u'], ['dac-ini', 'background:#4e79a7'], ['dac-ini', 'background:#e15759'], ['dac-ini', 'background:#9aa3ad'],
    ['ong-av is-m'], ['ong-av is-f'],
    ['h-emp-ini'], ['h-tr-ava is-m'], ['h-tr-ava is-f'], ['h-tr-ava'],
    ['h-cw-who-ini is-m'], ['h-cw-who-ini is-f'], ['h-cw-who-ini'],
    ['h-fi-ini is-m'], ['h-fi-ini is-f'], ['h-fi-ini'], ['cad-ini'], ['sc-ini'],
];

(async () => {
    const B = await R.start({base: 'famille', w: 1440, h: 900, dark: false});
    await B.go('#people');
    await B.page.waitForFunction(() => window.LCNDA_UI?.avatar);

    const u = await B.page.evaluate(() => {
        const UI = window.LCNDA_UI, P = window.LCNDA_PORTRAITS;
        if (!UI.inkOn) return null;
        const lum = h => { const v = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
        const cr = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
        let worst = 99, notBest = 0, pale = 99;
        for (let r = 0; r < 256; r += 15) for (let g = 0; g < 256; g += 15) for (let b = 0; b < 256; b += 15) {
            const bg = '#' + [r, g, b].map(x => x.toString(16).padStart(2, '0')).join(''), ink = UI.inkOn(bg);
            worst = Math.min(worst, cr(bg, ink));
            if (cr(bg, ink) < cr(bg, ink === '#000000' ? '#ffffff' : '#000000')) notBest++;
        }
        for (const c of ['#3c78d8', '#d9488f', '#8a8f99', '#e9a23b', '#0066cc', '#ffff00', '#000000']) for (const cmode of ['pale', 'unique']) {
            const [bg, fg] = P.colorsOf({cmode, one: c, m: c, bwphoto: false}, 'm');
            pale = Math.min(pale, cr(bg, fg));
        }
        return {worst, notBest, pale, blue: UI.inkOn('#3c78d8'), navy: UI.inkOn('#000080'),
            plein: P.colorsOf({cmode: 'plein', m: '#3c78d8'}, 'm')[1], bw: P.colorsOf({cmode: 'unique', bwphoto: true}, 'm')};
    });
    ok(!!u, 'une seule fonction commune : UI.inkOn');
    if (u) {
        ok(u.worst >= 4.5 && u.notBest === 0, `sur 5 832 couleurs : toujours l’encre qui contraste le plus, au pire ${u.worst.toFixed(2)} : 1`);
        ok(u.blue === '#000000' && u.navy === '#ffffff' && u.plein === '#000000', 'le bleu de départ des hommes : lettres noires ; un bleu foncé : blanches');
        ok(u.pale >= 4.5, `portraits « pâles » : la couleur choisie reste, lisible (au pire ${u.pale.toFixed(2)} : 1)`);
    }

    const measure = dark => B.page.evaluate(([list, dark]) => {
        document.documentElement.dataset.theme = dark ? 'dark' : 'light';
        const box = document.createElement('div');
        box.innerHTML = list.map(([c, st]) => `<span class="${c}" style="${st || ''}">AB</span>`).join('');
        document.body.appendChild(box);
        const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
        const lum = a => { const v = a.slice(0, 3).map(x => x / 255).map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
        const bad = [...box.children].map(el => {
            const s = getComputedStyle(el), f = rgb(s.color), b = rgb(s.backgroundColor);
            const cr = (Math.max(lum(f), lum(b)) + .05) / (Math.min(lum(f), lum(b)) + .05);
            const pure = f.slice(0, 3).every(x => x <= 17) || f.slice(0, 3).every(x => x === 255);
            return cr >= 4.5 && pure && (b.length < 4 || b[3] > 0) ? '' : `${el.className} ${s.color} sur ${s.backgroundColor} = ${cr.toFixed(2)}`;
        }).filter(Boolean);
        box.remove();
        return bad;
    }, [RONDS, dark]);
    for (const dark of [false, true]) {
        const bad = await measure(dark);
        ok(!bad.length, `${dark ? 'sombre' : 'clair'} : ${RONDS.length} sortes de ronds, lettres noires ou blanches, lisibles${bad.length ? '\n    ' + bad.join('\n    ') : ''}`);
    }
    await B.stop();

    /* le partage de famille (page à part) et les dessins : la couleur des lettres suit le fond */
    const root = path.resolve(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
    ok(/\.fs-av \{[^}]*color: #000;/.test(read('assets/css/family-share.css')), 'partage de famille : lettres noires (blanches sur le bleu foncé)');
    for (const f of ['heritage-layout.js', 'heritage-tresors-t2.js', 'heritage-diagram-lot17b.js', 'app-vue-haut-plan.js', 'app-pastilles-core.js', 'app-jeu-trad-dessin.js']) ok(/inkOn/.test(read('assets/js/' + f)), `${f} : suit la règle commune`);

    console.log(fail ? `✗ ${fail} échec(s)` : '✓ initiales : tout est bon');
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
