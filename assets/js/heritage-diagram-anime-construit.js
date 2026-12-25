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
    /** un anneau (de ri à ro, autour de cx, cy) qui sort de derrière l'anneau d'avant : à dessiner du plus grand au plus petit */
    const ringOut = (k, cx, cy, ri, ro, svg) => { if (k <= 0) return ''; if (k >= 1) return svg; const z = ri / ro + (1 - ri / ro) * k; return `<g opacity="${r2(Math.min(1, k * 2))}" transform="translate(${r2(cx)} ${r2(cy)}) scale(${Math.round(z * 1e4) / 1e4}) translate(${r2(-cx)} ${r2(-cy)})">${svg}</g>`; };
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
    const sayGen = (v, n) => say(i18n('Génération {g} sur {n}', {g: Math.min(n, 1 + Math.max(0, Math.ceil(v * (n - 1) - 1e-6))), n}));

    /* ═════════ Le film : lu par la barre ▶ commune, en continu ═════════ */
    const saved = o => !!(o?.time && (o.time.show || num(o.time.from) || num(o.time.to) || num(o.time.step)));
    /** une sorte qui se construit ET dont les données ont des dates : au choix (o.time.by : 'build' | 'years') ; rien de choisi : la construction,
     *  sauf si le diagramme avait déjà ses réglages de lecture dans le temps */
    const dual = spec => { if (!BUILD[spec?.kind]) return false; const s = {...spec, o: {...(spec.o || {}), time: {...(spec.o?.time || {}), by: 'years'}}}; try { return !!ext.diagramPerso?.timeInfo?.(s); } catch (_) { return false; } };
    const mode = spec => { const k = spec?.kind; if (YEARS[k]) return 'years'; if (!BUILD[k]) return ''; const by = spec.o?.time?.by; return by === 'build' ? 'build' : by === 'years' || saved(spec.o) ? (dual(spec) ? 'plain' : 'build') : 'build'; };
    /** une entrée en scène ou une transformation demandée (heritage-diagram-anime-tous.js) : son film à elle joue aussi la construction ou les années */
    const scened = spec => { const D = ext.diagramAnime; try { return !!(D?.film && (D.entry?.(spec) || D.becoming?.(spec))); } catch (_) { return false; } };
    /** cette sorte se lit ici (sans entrée en scène ni transformation demandée) : la barre ▶ prend film(spec), sinon les années de timeInfo */
    const own = spec => !!(BUILD[spec?.kind] || YEARS[spec?.kind] || ext.animeTemps?.film?.(spec)) && !scened(spec); // 📅 et les époques (heritage-diagram-anime-temps.js) : même barre, même vidéo relue sans les vivants
    /** les étapes d'une construction (0 à 100) pour la lecture pas à pas, mouvements réduits */
    const STAGES = Array.from({length: 13}, (_, i) => Math.round(i / 12 * 1000) / 10);
    /** le film d'un diagramme : {from, to, full, dur, hold, years, yearAt(seconde), secOf(valeur), svg(valeur), label(valeur), build, rec} ; null : rien à construire */
    function film(spec) {
        const m = mode(spec), R = ext.diagramRender; if (!m) return (!scened(spec) && ext.animeTemps?.film?.(spec)) || null; // 📅 propositions 1 à 10 (heritage-diagram-anime-temps.js) : même barre, même vidéo, même envoi
        if (!R || (m !== 'build' && m !== 'years') || scened(spec)) return null;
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
        if (k === 'constellation') { const all = rows.filter(r => has(r.name)), no = all.filter(r => !/\d{3,4}/.test(String(r.born ?? ''))); if (all.length < 2) return few(all.length, 'Rien à construire : {n} étoile, il en faut au moins 2.'); return {text: no.length ? i18n('Étoiles sans année de naissance : {n}. Elles s’allument à la fin.', {n: no.length}) : ''}; }
        if (k === 'waterfall') return rows.length < 2 ? few(rows.length, 'Rien à construire : {n} marche, il en faut au moins 2.') : {text: ''};
        if (k === 'marey') { const t = new Map(); rows.forEach(r => { if (/\d{1,2}\s*(h|:|\.)/i.test(String(r.time ?? ''))) t.set(r.train, (t.get(r.train) || 0) + 1); }); const n = [...t.values()].filter(x => x > 1).length; return n < 1 ? few(n, 'Aucun train à faire rouler : {n} train avec au moins deux heures de passage.') : {text: i18n('Entre deux gares, la place du train est calculée : comme s’il roulait toujours à la même vitesse.')}; }
        if (k === 'metro') { const t = new Map(); rows.forEach(r => { if (has(r.line) && has(r.stop)) t.set(r.line, (t.get(r.line) || 0) + 1); }); const n = [...t.values()].filter(x => x > 1).length; if (n < 1) return few(n, 'Aucune ligne à parcourir : {n} ligne avec au moins deux arrêts.'); return {text: ext.diagramMetroClock?.(spec) ? i18n('Entre deux arrêts datés, la place du train est calculée.') : i18n('Des arrêts n’ont ni heure ni année : les trains avancent tous à la même allure, sans horaire.')}; }
        if (k === 'clock24') return rows.length < 1 ? few(0, 'Rien à parcourir : {n} moment dans la journée.') : {text: ''};
        if (k === 'sunyear') return R(spec.places).length < 1 ? few(0, 'Rien à parcourir : {n} lieu.') : {text: ''};
        if (k === 'stcube') return {text: i18n('Entre deux dates connues, la place est calculée en ligne droite.')};
        return {text: ''};
    }
    /** 🎞 les points ◆ d'une scène du Studio : la construction pendant 85 % de la scène, puis le dessin complet ; {} si rien ne se construit */
    function sceneParams(spec) { const m = mode(spec); return m === 'build' && !note(spec).stop && !scened(spec) ? {params: {avance: [{t: 0, v: 0, e: 'linear'}, {t: .85, v: 1, e: 'linear'}]}, dur: clamp(num(spec.o?.time?.dur) || BUILD[spec.kind], 2, 300)} : {}; }

    /* ═════════ ⚙️ Personnaliser → 🎬 Se construit ═════════ */
    const canOut = () => !ro() && !!ext.animExport?.encodeFrames && !!ext.diagramsInternals?.exportDialog;
    const ro = () => !!(root.LCNDA_GUEST || root.document?.body?.classList?.contains('is-kiosk') || root.document?.documentElement?.classList?.contains('base-readonly'));
    function html(spec) {
        const m = mode(spec), n = note(spec), tm = spec.o?.time || {}, dis = ro() ? ' disabled' : '', build = m === 'build', two = dual(spec);
        const noTime = m === 'years' && !ext.diagramPerso?.timeInfo?.(spec);
        if (n.stop || noTime) return `<p class="ui-hint" data-dga-stop>${esc(n.stop ? n.text : i18n('Pas assez de dates pour animer ce diagramme (lignes datées : {n}).', {n: datedRows(spec)}))}</p>`;
        const radio = (v, on, t, plus, moins) => `<label class="radio-line dga-by"><input type="radio" name="dga-by" value="${v}" data-dga-by${on ? ' checked' : ''}${dis}><span><b>${esc(i18n(t))}</b><small class="muted">✓ ${esc(i18n(plus))} · ✗ ${esc(i18n(moins))}</small></span></label>`;
        return `<p class="ui-hint">${esc(i18n('Le bouton ▶ sous l’aperçu le construit sous tes yeux ; 🎬 Vidéo et 🎞 Animer en font un film.'))}</p>${n.text ? `<p class="ui-hint" data-dga-note>${esc(n.text)}</p>` : ''}
            ${two ? `<div class="dga-ways">${radio('build', build, 'Il se construit', 'chaque chose garde sa place', 'sans curseur des années')}${radio('years', !build, 'Année après année', 'on choisit l’année', 'le dessin se réarrange à chaque pas')}</div>` : ''}
            ${m === 'plain' ? '' : `<label class="h-dgp-row"><span>${esc(i18n('Durée'))}</span><input type="number" min="2" max="300" step="1" value="${esc(tm.dur ?? '')}" placeholder="${BUILD[spec.kind] || YEARS[spec.kind]}" data-dga-dur data-unit="${esc(i18n('secondes'))}"${dis}></label>`}
            ${canOut() ? `<div class="h-dg-gridtools"><button type="button" class="button small secondary" data-dga-out>🎬 ${esc(i18n('Vidéo ou GIF'))}</button>${ext.sendTo ? `<button type="button" class="button small secondary" data-dga-send>📤 ${esc(i18n('Envoyer le film vers…'))}</button>` : ''}</div>` : ''}
            ${build ? `<details class="dga-more"><summary>⚙️ ${esc(i18n('Réglages avancés'))}</summary><label class="ui-toggle"><input type="checkbox" data-dga-k="show"${tm.show ? ' checked' : ''}${dis}><i></i>${esc(i18n('Montrer aussi la barre ▶ là où le diagramme est posé (Graphiques, fiches, tableau de bord)'))}</label>
            <label class="ui-toggle"><input type="checkbox" data-dga-k="loop"${tm.loop ? ' checked' : ''}${dis}><i></i>${esc(i18n('Recommencer au début (boucle)'))}</label></details>` : ''}`;
    }
    const datedRows = spec => { const rx = spec?.kind === 'tempspiral' || (spec?.kind === 'spiral' && ['day', 'week', 'year'].includes(spec.o?.turn)) ? /\d{3,4}-\d{1,2}-\d{1,2}|\d{1,2}[/.]\d{1,2}[/.]\d{4}/ : /\d{3,4}/; return (Array.isArray(spec?.rows) ? spec.rows : []).filter(r => r && typeof r === 'object' && ['date', 'year', 'birth', 'start'].some(k => rx.test(String(r[k] ?? '')))).length; };
    function bind(el, api, sig) {
        el.addEventListener('click', e => {
            const s = api.spec(), name = s.o?.title || '';
            if (e.target.closest('[data-dga-out]')) openExport({name, getSpec: () => api.spec()}); else { const b = e.target.closest('[data-dga-send]'); if (b) send({spec: s, name, anchor: b}); }
        }, sig);
        el.addEventListener('change', e => {
            const d = e.target.dataset || {}; if (ro() || !('dgaBy' in d || 'dgaDur' in d || 'dgaK' in d)) return;
            const s = api.spec(); s.o = s.o || {}; const t = {...(s.o.time || {})};
            if ('dgaBy' in d) t.by = e.target.value; else if ('dgaDur' in d) { const v = num(e.target.value); if (v > 0) t.dur = clamp(v, 2, 300); else delete t.dur; } else if (e.target.checked) t[d.dgaK] = true; else delete t[d.dgaK];
            if ('dgaK' in d && !t.by) t.by = 'build'; // la construction, même une fois la barre posée ailleurs
            s.o.time = t; api.changed(); if ('dgaBy' in d) api.repaintPerso?.();
        }, sig);
    }
    (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({id: 'construit', title: i18n('🎬 Se construit'), hint: '', when: s => !!(BUILD[s?.kind] || YEARS[s?.kind]), html, bind});

    /* ═════════ 🎬 Le film qui sort : relu « pour partager » (resolveLive {share: true} : ni vivants, ni confidentiels), rien n'est demandé à Internet ═════════ */
    const T = i18n, toast = (m, k) => root.LCNDA_APP?.toast?.(m, k);
    const shared = async spec => { const I = ext.diagramsInternals; if (!I?.resolveLive) throw new Error(T('Les diagrammes ne sont pas chargés.')); return hide(await I.resolveLive(spec, {share: true})); };
    let hiddenP = null; // les fiches vivantes ou confidentielles, avec la règle des exports (diagram_lot17?what=hidden&share=1) ; relu à chaque sortie : une fiche peut le devenir pendant que l'app est ouverte ; sans réponse, rien ne sort
    const hiddenIds = () => (hiddenP ||= root.LCNDA_APP.api('diagram_lot17', {what: 'hidden', share: '1'}).then(r => { hiddenP = null; return new Set([...(r?.living || []), ...(r?.private || [])].map(Number)); }).catch(() => { hiddenP = null; throw new Error(T('La vérification des personnes vivantes n’a pas répondu : rien n’est exporté.')); }));
    /** le diagramme sans les vivants ni les confidentiels : ni nommés, ni comptés ; sous une personne retirée, sa descendance l'est aussi */
    async function hide(spec) {
        const L = l => (Array.isArray(l) ? l : []).filter(r => r && typeof r === 'object'), all = [...L(spec.rows), ...L(spec.marks)], ids = all.some(r => Number(r.pid) > 0 || Number(r.pa) > 0) ? await hiddenIds() : new Set(), masked = new Set(['Personne vivante', T('Personne vivante'), 'Fiche confidentielle', T('Fiche confidentielle')]);
        const out = r => ids.has(Number(r.pid)) || ids.has(Number(r.pa)) || ids.has(Number(r.pb)) || /^(1|oui|yes|x|vrai|true)$/i.test(String(r.living ?? '')) || masked.has(String(r.name ?? '').trim()), gone = new Set(L(spec.rows).filter(out)), names = new Set();
        if (!gone.size && !L(spec.marks).some(out)) return spec;
        const key = r => String(r.id || r.name || ''); gone.forEach(r => names.add(key(r)));
        for (let again = true; again;) { again = false; L(spec.rows).forEach(r => { if (!gone.has(r) && r.parent && names.has(String(r.parent))) { gone.add(r); names.add(key(r)); again = true; } }); }
        const s = {...spec, rows: L(spec.rows).filter(r => !gone.has(r))}; if (spec.marks) s.marks = L(spec.marks).filter(r => !out(r) && !names.has(String(r.who ?? r.name ?? '')));
        if ([...gone].some(r => Number(r.sosa) === 1 || Number(r.gen) === 0) && s.o?.title) s.o = {...s.o, title: T(K()[spec.kind]?.label || '')}; // le titre nomme souvent la personne de départ
        return s;
    }
    /** la taille de la vidéo : celle du dessin, agrandie ou réduite pour tenir dans max, en nombres pairs */
    const sizeOf = (svg, max) => { const m = String(svg).match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w = Number(m?.[1]) || 900, h = Number(m?.[2]) || 600, k = max / Math.max(w, h); return [w, h].map(v => Math.max(2, Math.round(v * k / 2) * 2)); };
    /** makeFilm(spec déjà relu, {kind: 'mp4' | 'webm' | 'gif', big, onProgress, alive}) → {blob, ext} */
    async function makeFilm(spec, {kind = 'mp4', big = false, onProgress = null, alive = () => true} = {}) {
        const F = film(spec); if (!F) throw new Error(note(spec).text || T('Pas assez de dates pour animer ce diagramme (lignes datées : {n}).', {n: datedRows(spec)}));
        const gif = kind === 'gif', [W, H] = sizeOf(F.svg(F.to), gif ? (big ? 900 : 640) : big ? 1920 : 1280), total = F.dur + F.hold, fps = gif ? clamp(Math.floor(240 / total), 4, 12) : 30, inline = ext.animRender?.inlineSvg; let key = NaN, img = null;
        return ext.animExport.encodeFrames({W, H, fps, total, format: kind, onProgress, draw: async (g, sec) => {
            if (!alive()) throw new Error(T('Arrêté.')); const y = F.yearAt(sec);
            if (y !== key) { let svg = F.svg(y); if (inline) svg = await inline(svg); svg = svg.replace(/^<svg[^>]*>/, x => x.replace(/\s(width|height)="[^"]*"/g, '').replace('<svg', `<svg width="${W}" height="${H}"`)); if (!/^<svg[^>]*\sxmlns=/.test(svg)) svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
                img = await new Promise((yes, no) => { const i = new Image(); i.onload = () => yes(i); i.onerror = () => no(new Error(T('Image illisible.'))); i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); }); key = y; }
            g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.drawImage(img, 0, 0, W, H); }});
    }
    /** « ⤓ Exporter » gagne trois formats pour ces sortes ; les autres diagrammes : rien ne change */
    function extra({name, getSpec}) {
        const sp = getSpec(); if (!canOut() || !film(sp)) return null;
        const go = kind => async o => {
            const dlg = root.document.querySelector('dialog.ui-export[open]'), btn = dlg?.querySelector('[data-ui-go]'), alive = () => !dlg || dlg.isConnected, base = o.base || 'diagramme';
            const out = await makeFilm(await shared(getSpec()), {kind, big: o.fields?.dgasize === 'big', alive, onProgress: k => { if (btn) btn.textContent = `⏳ ${Math.round(k * 100)} %`; }}); if (!alive()) return;
            const a = root.document.createElement('a'); a.href = URL.createObjectURL(out.blob); a.download = `${base}.${out.ext}`; root.document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
            if (o.saveCopy && root.LCNDA_APP?.importMediaFile) { try { await root.LCNDA_APP.importMediaFile(new File([out.blob], `${base}.${out.ext}`, {type: out.blob.type}), [kind === 'gif' ? 'image' : 'video']); toast(T('Une copie est rangée dans les médias.')); return; } catch (e) { toast(e.message, 'error'); } }
            toast(T('✓ C’est prêt : {name}', {name: `${base}.${out.ext}`}));
        };
        const X = {quality: false, copy: true}, ids = ['dga-mp4', 'dga-webm', 'dga-gif'];
        return {fields: [{id: 'dgasize', label: T('Taille'), value: 'normal', options: [['normal', T('Normale')], ['big', T('Grande (1080p, plus lourde)')]], show: id => ids.includes(id)}],
            formats: [{id: ids[0], label: '🎬 ' + T('Vidéo MP4'), hint: T('le diagramme qui bouge ; lue partout'), ext: 'mp4', goLabel: '🎬 ' + T('Fabriquer la vidéo'), ...X, run: go('mp4')},
                {id: ids[1], label: '🎬 ' + T('Vidéo WebM'), hint: T('plus légère'), ext: 'webm', goLabel: '🎬 ' + T('Fabriquer la vidéo'), ...X, run: go('webm')},
                {id: ids[2], label: '🎞 ' + T('GIF animé'), hint: T('pour un message ; petit et sans son'), ext: 'gif', goLabel: '🎞 ' + T('Fabriquer le GIF'), ...X, run: go('gif')}]};
    }
    const before = ext.diagramExportExtra;
    ext.diagramExportExtra = o => { const a = before ? before(o) : null; let b = null; try { b = extra(o); } catch (e) { console.error(e); } return b ? {...(a || {}), fields: [...(a?.fields || []), ...b.fields], formats: [...b.formats, ...(a?.formats || [])]} : a; };
    const openExport = ({name = '', getSpec, value = 'dga-mp4'}) => ext.diagramsInternals.exportDialog(name, getSpec, {value});
    /** 📤 le film vers les outils qui prennent une vidéo (le menu commun) */
    async function send({spec, name = '', anchor = null}) {
        if (ro()) return;
        if (ext.titreGarde && !await ext.titreGarde([name, spec.o?.title, spec.o?.subtitle])) return; // un nom de vivant dans le titre : on prévient
        const old = anchor?.textContent, title = name || spec.o?.title || T(K()[spec.kind]?.label || 'Diagramme'); if (anchor) anchor.disabled = true;
        try { const s = await shared(spec), cap = await ext.animExport.capabilities(1280, 720), out = await makeFilm(s, {kind: cap.webcodecs && cap.avc ? 'mp4' : 'webm', onProgress: k => { if (anchor) anchor.textContent = `⏳ ${Math.round(k * 100)} %`; }});
            if (anchor) { anchor.disabled = false; anchor.textContent = old; } await ext.sendTo('video', {blob: out.blob}, {title, anchor}); }
        catch (e) { toast(e.message || String(e), 'error'); } finally { if (anchor) { anchor.disabled = false; anchor.textContent = old; } }
    }
    /** le bouton 🎬 de la barre ▶ : la fenêtre d'export commune ; sans elle (invité, vieux navigateur) : simple(diagramme relu pour partager) */
    async function video(spec, simple) { if (canOut()) return openExport({name: spec.o?.title || '', getSpec: () => spec}); try { return await simple(await shared(spec)); } catch (e) { toast(e.message || String(e), 'error'); } }

    /* ═════════ Le contrat animParams des sortes qui se construisent ═════════ */
    Object.keys(BUILD).forEach(k => { const D = K()[k]; if (!D || (D.animParams || []).some(p => p.key === 'avance' && !p.when)) return;
        D.animParams = [...(D.animParams || []), {key: 'avance', label: ['marey', 'metro', 'clock24', 'sunyear', 'moongrid'].includes(k) ? 'Avancée de la lecture' : 'Avancée de la construction', min: 0, max: 1, step: .005, default: 1, dur: BUILD[k]}]; });

    ext.animeConstruit = {BUILD, YEARS, av, an, ease, prog, pop, ringOut, slide, dash, pathPts, lenOf, cutPts, cap, say, sayGen, film, own, mode, dual, note, sceneParams, html, sizeOf, hide, makeFilm, openExport, send, video, extra};
})();
