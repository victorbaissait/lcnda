/* LCNDA — 📊 Diagrammes animés, propositions 11 à 20 : ceux qui se construisent sous les yeux ou dont quelque chose se déplace
 *  (maquette validée docs/design/diagrammes-animes.html). Aucune sorte nouvelle : les sortes existantes de ext.diagramRender.KINDS savent
 *  maintenant se dessiner « jusqu'à un instant », dans leur propre fichier ; ici, ce qu'elles ont en commun.
 *   11. 🦋 butterfly, ⊞ htree, ⏳ hourglass, 🧱 icicle, 🪭 n1descfan : génération après génération ;
 *   12. ⏳ lexis : toutes les vies avancent ensemble ;           13. 🌀 spiral, tempspiral, ▥ stripes : elles s'enroulent, bande après bande ;
 *   14. 🪵 treerings : un anneau par année ;                      15. 🧱 p25bricks : rangée par rangée, les inconnus en creux ;
 *   16. ✨ constellation : dans l'ordre des naissances ;          17. 🪜 waterfall : marche par marche, le total suit ;
 *   18. 🚆 marey, 🚇 metro : les trains roulent ;                 19. 🧊 stcube : il se remplit en tournant ;
 *   20. 🕛 clock24, ☀ sunyear, 🌕 moongrid : la journée, l'année défilent.
 *  Deux façons (contrats de heritage-diagram-perso.js et heritage-anim-render.js) :
 *   · la construction : animParams « avance », de 0 à 1, gardée dans spec.o.avance ; absente ou 1 : le dessin complet, au caractère près celui d'avant ;
 *   · les années : time {range, at} ; at(spec, année) pose spec.o.__an (année à virgule) : la mise en page vient toujours de TOUTES les données,
 *     rien ne saute d'une image à l'autre, et l'image d'un instant se calcule seule.
 *  film(spec) : ce que lit la barre ▶ commune (heritage-diagram-perso.js : player), en continu ; sa vidéo ; ⚙️ Personnaliser → « 🎬 Se construit ».
 *  Le Studio d'animation : open({diagram}) pose les deux points ◆ de sceneParams (la construction, puis le dessin complet).
 *  API : ext.animeConstruit = {BUILD, YEARS, av, an, prog, pop, slide, dash, cutPts, pathPts, cap, say, sayGen, film, note, sceneParams}.
 *  Essai : tests/test-diagrammes-animes-2.js */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const i18n = (s, v) => (root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const r2 = v => Math.round(v * 100) / 100;
    const num = v => (v === '' || v === null || v === undefined || typeof v === 'object' ? NaN : Number(String(v).replace(',', '.')));
    const K = () => ext.diagramRender?.KINDS || {};

    /* la durée de départ (secondes) de chaque sorte */
    const BUILD = {butterfly: 10, htree: 12, hourglass: 10, icicle: 10, n1descfan: 10, p25bricks: 14, constellation: 14, waterfall: 10, marey: 16, metro: 14, clock24: 16, sunyear: 14, moongrid: 16};
    const YEARS = {lexis: 20, spiral: 18, tempspiral: 16, stripes: 16, treerings: 20, stcube: 18};

    /* ═════════ L'instant, et de quoi dessiner « jusque-là » ═════════ */
    /** l'avancée : null = pas d'animation (le dessin complet) */
    const av = o => { const v = num(o?.avance); return Number.isFinite(v) && v < 1 - 1e-9 ? clamp(v, 0, 1) : null; };
    /** l'année lue (à virgule) : null = pas d'animation */
    const an = o => (Number.isFinite(o?.__an) ? o.__an : null);
    const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
    /** l'élément i sur n, à l'avancée v : 0 → 1, chacun son tour (lap : combien ils se chevauchent) ; tous finis à v = 1 */
    const prog = (v, i, n, lap = .6) => ease((v * (Math.max(1, n) + lap) - i) / (1 + lap));
    /** un morceau qui grandit depuis (cx, cy) */
    const pop = (k, cx, cy, svg) => (k <= 0 ? '' : k >= 1 ? svg : `<g opacity="${r2(Math.min(1, k * 1.5))}" transform="translate(${r2(cx)} ${r2(cy)}) scale(${r2(Math.max(.02, k))}) translate(${r2(-cx)} ${r2(-cy)})">${svg}</g>`);
    /** un morceau qui arrive de (dx, dy), en fondu */
    const slide = (k, svg, dx = 0, dy = 0) => (k <= 0 ? '' : k >= 1 ? svg : `<g opacity="${r2(Math.min(1, k * 1.6))}" transform="translate(${r2(dx * (1 - k))} ${r2(dy * (1 - k))})">${svg}</g>`);
    /** un trait tracé à la part k (rev : depuis sa fin) */
    const dash = (k, rev = false) => (k >= 1 ? '' : ` pathLength="1" stroke-dasharray="${Math.round(k * 1e4) / 1e4} 2"${rev ? ` stroke-dashoffset="${Math.round((k - 1) * 1e4) / 1e4}"` : ''}`);
    /** les points d'un chemin fait de M et de L */
    const pathPts = d => [...String(d).matchAll(/[ML](-?[\d.]+)[ ,](-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
    const lenOf = P => { let s = 0; for (let i = 1; i < P.length; i++) s += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return s; };
    /** le début d'une ligne brisée, sur la longueur L : {pts, at: [x, y]} */
    function cutPts(P, L) {
        if (!P.length) return {pts: [], at: [0, 0]}; const out = [P[0]]; let left = Math.max(0, L);
        for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d >= left) { const k = d ? left / d : 0; out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); return {pts: out, at: out[out.length - 1]}; } left -= d; out.push(b); }
        return {pts: out, at: P[P.length - 1]};
    }
    /** le texte de l'instant posé dans le dessin (l'heure, la date, le total…) : lisible sur tout fond, présent aussi dans la vidéo */
    const cap = (x, y, t, size, {anchor = 'end', fill = 'currentColor', halo = '#ffffff', weight = 800} = {}) => `<text class="dga-cap" x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" font-weight="${weight}" text-anchor="${anchor}" dominant-baseline="middle" fill="${esc(fill)}" paint-order="stroke" stroke="${esc(halo)}" stroke-width="${r2(size * .28)}" stroke-linejoin="round">${esc(t)}</text>`;
    /** ce que dit la barre ▶ pour cet instant : écrit par le dessin lui-même, lu juste après par film() */
    let said = ''; const say = t => { said = String(t ?? ''); return ''; };
    /** « Génération 3 sur 5 » : n générations, la première déjà là */
    const sayGen = (v, n) => say(i18n('Génération {g} sur {n}', {g: Math.min(n, 1 + Math.ceil(v * (n - 1) + 1e-6)), n}));

    /* ═════════ Le film : lu par la barre ▶ commune, en continu ═════════ */
    const saved = o => !!(o?.time && (o.time.show || num(o.time.from) || num(o.time.to) || num(o.time.step)));
    /** une sorte qui se construit ET dont les données ont des dates : au choix (o.time.by : 'build' | 'years') ; rien de choisi : la construction,
     *  sauf si le diagramme avait déjà ses réglages de lecture dans le temps */
    const dual = spec => { if (!BUILD[spec?.kind]) return false; const s = {...spec, o: {...(spec.o || {}), time: {...(spec.o?.time || {}), by: 'years'}}}; try { return !!ext.diagramPerso?.timeInfo?.(s); } catch (_) { return false; } };
    const mode = spec => { const k = spec?.kind; if (YEARS[k]) return 'years'; if (!BUILD[k]) return ''; const by = spec.o?.time?.by; return by === 'build' ? 'build' : by === 'years' || saved(spec.o) ? (dual(spec) ? 'plain' : 'build') : 'build'; };
    /** les étapes d'une construction (0 à 100) pour la lecture pas à pas, mouvements réduits */
    const STAGES = Array.from({length: 13}, (_, i) => Math.round(i / 12 * 1000) / 10);
    /** le film d'un diagramme : {from, to, full, dur, hold, years, yearAt(seconde), secOf(valeur), svg(valeur), label(valeur), build, rec} ; null : rien à construire */
    function film(spec) {
        const m = mode(spec), R = ext.diagramRender; if (!R || (m !== 'build' && m !== 'years')) return null;
        const TI = m === 'years' ? ext.diagramPerso?.timeInfo?.(spec) : null; if (m === 'years' && (!TI || !(TI.to > TI.from))) return null;
        if (m === 'build' && note(spec).stop) return null;
        const a = TI ? TI.from : 0, b = TI ? TI.to : 100, dur = clamp(num(spec.o?.time?.dur) || BUILD[spec.kind] || YEARS[spec.kind], 2, 300);
        const specAt = TI ? TI.at : y => (y >= 100 - 1e-6 ? {...spec, o: {...(spec.o || {}), avance: undefined}} : {...spec, o: {...(spec.o || {}), avance: y / 100}});
        let memo = {y: NaN, svg: '', said: ''};
        const at = y => { if (memo.y !== y) { said = ''; const svg = R.svg(specAt(y)); memo = {y, svg, said}; } return memo; };
        const n = Math.round(clamp(dur * 1000 / 70, 24, 420));
        return {from: a, to: b, full: TI ? TI.full || [a, b] : [0, 100], dur, hold: 1.2, build: !TI, years: TI ? TI.years : STAGES,
            yearAt: s => a + (b - a) * clamp(s / dur, 0, 1), secOf: y => clamp((y - a) / (b - a), 0, 1) * dur,
            svg: y => at(y).svg, label: y => at(y).said || (TI ? String(Math.floor(y + 1e-6)) : `${Math.round(y)} %`),
            rec: rate => ({years: Array.from({length: n + 1}, (_, i) => a + (b - a) * i / n), at: specAt, per: Math.max(60, dur * 1000 / n / (rate || 1))})};
    }
    /** ce qu'il faut savoir de ces données avant de les animer : {stop: true} s'il n'y a rien à construire ; text : la phrase, avec le nombre */
    function note(spec) {
        const R = l => (Array.isArray(l) ? l : []).filter(r => r && typeof r === 'object'), k = spec?.kind, rows = R(spec?.rows), has = v => String(v ?? '').trim() !== '';
        const few = (n, t) => ({stop: true, text: i18n(t, {n})});
        if (['butterfly', 'htree', 'p25bricks'].includes(k)) { const l = rows.filter(r => num(r.sosa) >= 1); return l.length < 2 ? few(l.length, 'Rien à construire : {n} ancêtre avec un numéro Sosa, il en faut au moins 2.') : {text: ''}; }
        if (k === 'hourglass') { const g = new Set(rows.filter(r => has(r.name)).map(r => Math.round(num(r.gen)))); return g.size < 2 ? few(g.size, 'Rien à construire : {n} génération, il en faut au moins 2.') : {text: ''}; }
        if (k === 'icicle' || k === 'n1descfan') { const l = rows.filter(r => has(r.parent)); return l.length < 1 ? few(l.length, 'Rien à construire : {n} personne rattachée à un parent, il en faut au moins 1.') : {text: ''}; }
        if (k === 'constellation') { const all = rows.filter(r => has(r.name)), no = all.filter(r => !/\d{3,4}/.test(String(r.born ?? ''))); if (all.length < 2) return few(all.length, 'Rien à construire : {n} étoile, il en faut au moins 2.'); return {text: no.length ? i18n('{n} étoiles sans année de naissance : elles s’allument à la fin.', {n: no.length}) : ''}; }
        if (k === 'waterfall') return rows.length < 2 ? few(rows.length, 'Rien à construire : {n} marche, il en faut au moins 2.') : {text: ''};
        if (k === 'marey') { const t = new Map(); rows.forEach(r => { if (/\d{1,2}\s*(h|:|\.)/i.test(String(r.time ?? ''))) t.set(r.train, (t.get(r.train) || 0) + 1); }); const n = [...t.values()].filter(x => x > 1).length; return n < 1 ? few(n, 'Aucun train à faire rouler : {n} train avec au moins deux heures de passage.') : {text: i18n('Entre deux gares, la place du train est calculée : comme s’il roulait toujours à la même vitesse.')}; }
        if (k === 'metro') { const t = new Map(); rows.forEach(r => { if (has(r.line) && has(r.stop)) t.set(r.line, (t.get(r.line) || 0) + 1); }); const n = [...t.values()].filter(x => x > 1).length; if (n < 1) return few(n, 'Aucune ligne à parcourir : {n} ligne avec au moins deux arrêts.'); return {text: ext.diagramMetroClock?.(spec) ? i18n('Entre deux arrêts datés, la place du train est calculée.') : i18n('Des arrêts n’ont ni heure ni année : les trains avancent tous à la même allure, sans horaire.')}; }
        if (k === 'clock24') return rows.length < 1 ? few(0, 'Rien à parcourir : {n} moment dans la journée.') : {text: ''};
        if (k === 'sunyear') return R(spec.places).length < 1 ? few(0, 'Rien à parcourir : {n} lieu.') : {text: ''};
        if (k === 'stcube') return {text: i18n('Entre deux dates connues, la place est calculée en ligne droite.')};
        return {text: ''};
    }
    /** 🎞 les points ◆ d'une scène du Studio : la construction pendant 85 % de la scène, puis le dessin complet ; {} si rien ne se construit */
    function sceneParams(spec) { const m = mode(spec); return m === 'build' && !note(spec).stop ? {params: {avance: [{t: 0, v: 0, e: 'linear'}, {t: .85, v: 1, e: 'linear'}]}, dur: clamp(num(spec.o?.time?.dur) || BUILD[spec.kind], 2, 300)} : {}; }

    /* ═════════ ⚙️ Personnaliser → 🎬 Se construit ═════════ */
    const ro = () => !!(root.LCNDA_GUEST || root.document?.body?.classList?.contains('is-kiosk') || root.document?.documentElement?.classList?.contains('base-readonly'));
    function html(spec) {
        const m = mode(spec), n = note(spec), tm = spec.o?.time || {}, dis = ro() ? ' disabled' : '', build = m === 'build', two = dual(spec);
        const noTime = m === 'years' && !ext.diagramPerso?.timeInfo?.(spec);
        if (n.stop || noTime) return `<p class="ui-hint" data-dga-stop>${esc(n.stop ? n.text : i18n('Pas assez de dates pour animer ce diagramme : {n} ligne(s) datée(s) lue(s).', {n: datedRows(spec)}))}</p>`;
        const radio = (v, on, t, plus, moins) => `<label class="ui-toggle dga-by"><input type="radio" name="dga-by" value="${v}" data-dga-by${on ? ' checked' : ''}${dis}><i></i><span><b>${esc(i18n(t))}</b><small class="muted">✓ ${esc(i18n(plus))} · ✗ ${esc(i18n(moins))}</small></span></label>`;
        return `<p class="ui-hint">${esc(i18n('Le bouton ▶ sous l’aperçu le construit sous tes yeux ; 🎬 Vidéo et 🎞 Animer en font un film.'))}</p>${n.text ? `<p class="ui-hint" data-dga-note>${esc(n.text)}</p>` : ''}
            ${two ? `<div class="dga-ways">${radio('build', build, 'Il se construit', 'chaque chose garde sa place', 'sans curseur des années')}${radio('years', !build, 'Année après année', 'on choisit l’année', 'le dessin se réarrange à chaque pas')}</div>` : ''}
            ${m === 'plain' ? '' : `<label class="h-dgp-row"><span>${esc(i18n('Durée'))}</span><input type="number" min="2" max="300" step="1" value="${esc(tm.dur ?? '')}" placeholder="${BUILD[spec.kind] || YEARS[spec.kind]}" data-dga-dur data-unit="${esc(i18n('secondes'))}"${dis}></label>`}
            ${build ? `<details class="dga-more"><summary>⚙️ ${esc(i18n('Réglages avancés'))}</summary><label class="ui-toggle"><input type="checkbox" data-dga-k="show"${tm.show ? ' checked' : ''}${dis}><i></i>${esc(i18n('Montrer aussi la barre ▶ là où le diagramme est posé (Graphiques, fiches, tableau de bord)'))}</label>
            <label class="ui-toggle"><input type="checkbox" data-dga-k="loop"${tm.loop ? ' checked' : ''}${dis}><i></i>${esc(i18n('Recommencer au début (boucle)'))}</label></details>` : ''}`;
    }
    const datedRows = spec => (Array.isArray(spec?.rows) ? spec.rows : []).filter(r => r && typeof r === 'object' && ['date', 'year', 'birth', 'start'].some(k => /\d{3,4}/.test(String(r[k] ?? '')))).length;
    function bind(el, api, sig) {
        el.addEventListener('change', e => {
            const d = e.target.dataset || {}; if (ro() || !('dgaBy' in d || 'dgaDur' in d || 'dgaK' in d)) return;
            const s = api.spec(); s.o = s.o || {}; const t = {...(s.o.time || {})};
            if ('dgaBy' in d) t.by = e.target.value; else if ('dgaDur' in d) { const v = num(e.target.value); if (v > 0) t.dur = clamp(v, 2, 300); else delete t.dur; } else if (e.target.checked) t[d.dgaK] = true; else delete t[d.dgaK];
            if ('dgaK' in d && !t.by) t.by = 'build'; // la construction, même une fois la barre posée ailleurs
            s.o.time = t; api.changed(); if ('dgaBy' in d) api.repaintPerso?.();
        }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({id: 'construit', title: '🎬 ' + i18n('Se construit'), hint: '', when: s => !!(BUILD[s?.kind] || YEARS[s?.kind]), html, bind});

    /* ═════════ Le contrat animParams des sortes qui se construisent ═════════ */
    Object.keys(BUILD).forEach(k => { const D = K()[k]; if (!D || (D.animParams || []).some(p => p.key === 'avance')) return;
        D.animParams = [...(D.animParams || []), {key: 'avance', label: ['marey', 'metro', 'clock24', 'sunyear', 'moongrid'].includes(k) ? 'Avancée' : 'Construction', min: 0, max: 1, step: .005, default: 1}]; });

    ext.animeConstruit = {BUILD, YEARS, av, an, ease, prog, pop, slide, dash, pathPts, lenOf, cutPts, cap, say, sayGen, film, mode, dual, note, sceneParams, html};
})();
