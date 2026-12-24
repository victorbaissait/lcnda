/* LCNDA — 🎲 Jeux traditionnels : le cadre commun (surakarta, konane, pachisi, quilles, boules, petits carrés…), posé sur les Jeux de la famille
 * (app-jeu-famille.js : préparation, parties gardées) et la barre des jeux de plateau (app-jeu-plateau.js : qui joue, chrono, ↶, 💡, ⏸, ?, ⋯).
 * Un jeu = un moteur sans écran (essayé dans Node) + une courte fiche ; tout le reste est ici, le même pour tous :
 *  - les réglages décrits par une liste (simples d'abord, puis « ⚙️ Réglages avancés ▸ » rangés par Forme, Couleurs, Textes, Fond et ombre,
 *    Données, Règles, Mouvement), avec l'aperçu du plateau ; l'allure se change aussi pendant la partie ;
 *  - le plateau dessiné (canvas, à plat, dans l'allure de l'app : app-jeu-trad-dessin.js) avec, par-dessus, de vrais boutons (clavier, lecteur d'écran), le glisser,
 *    la visée (glisser ou deux curseurs) ; les déplacements animés (sauf « Réduire les animations ») ;
 *  - l'ordinateur (facile, moyen, difficile), les conseils, ↶, la partie gardée, revue coup par coup, reprise d'un coup choisi, imprimée avec sa règle ;
 *  - 📱 chacun sur son téléphone (la salle de l'app de bureau, electron/jeu-cousinade-salle.js, étape « plateau ») ;
 *  - 📋 le tableau des points (app-jeu-trad-points.js).
 *
 * window.LCNDA_JEUX_TRAD : {register, engineOf, need, makeX, cleanFields, fieldsOf, state, GROUPS, sound, say, painter, DEFS, rulesHtml}
 *
 * LA FICHE D'UN JEU — register({key, icon, label (« 🐚 Surakarta, … » : avec l'icône, le même texte que dans app-jeu.js), short (son nom court : « Surakarta »), title, desc, rulesHint, namePh, hist: [phrase, {fr, en, …}], rules(c) → html, engine: () => moteur,
 *   lot: 'jeux-trad1' (le groupe de app-a-la-demande.js qui contient le moteur et les dessins : chargé à la première partie),
 *   players: {min, max, def}, ai (true : l'ordinateur sait jouer), aiDef (niveau du 2e joueur au départ, 'moyen'), aiN (les joueurs 2 à aiN sont l'ordinateur au départ ; sinon jusqu'à players.min), sides: [noms des camps], colors: [couleurs des joueurs] (sinon celles des autres jeux de l'app),
 *   matters: ['uni', 'hachures', …] (les motifs du plateau), pieces: ['jeton', …], people: c → nombre d'ancêtres à prendre, scope (true : choisir les personnes), pick(liste, c, rand) → liste (ranger ou choisir les ancêtres), fields: [champs du jeu], ready: [ensembles prêts],
 *   cut(c) → [nombre de pions à découper par joueur], secret (true : chaque téléphone a sa propre image), live(s, c) → bool (redessiné sans arrêt),
 *   panel(s, c, v) → html sous le plateau, onPanel(root, {move, note, refresh, signal, s, c})})
 * UN CHAMP — {k, label, type: 'radio' | 'select' | 'range' | 'check' | 'color' | 'text' | 'area' | 'matter' | 'piece' | 'person' ({id, name}) | 'media' (une image de la base : {id, name, src} ; l'image chargée arrive dans v.media[k]), def, choices: [[valeur, texte, '✓ … · ✗ …']], min, max, step, unit,
 *   max (longueur d'un texte), ph, help, sw(D, g, valeur, l, h) (la vignette d'un choix 'matter' ou 'piece' propre au jeu), adv, group, look (l'allure seulement : se change pendant la partie), when(c) → bool}
 * LE MOTEUR — (sans écran ; l'état s est du JSON ; X = {rand, people, seed, n, i} : toujours tirer au sort avec X.rand, jamais Math.random)
 *   size(c) → [L, H] · create(c, X) → s (s.turn : à qui, s.over) · legal(s, c) → [coups] · play(s, m, c, X) → {anim: {ms}, say: [texte, variables], snd}
 *   ai(s, c, niveau, X) → coup · tell(s, m, c) → [texte, variables] (le coup en mots, AVANT de le jouer) · status(s, c, noms) → [texte, variables]
 *   points(s, c, sel, {me}) → [{id, x, y, r | w, h, label: [texte, variables], k: 'pick' | 'go' | 'take' | 'sel' | 'btn'}] · tap(s, c, id, sel) → {sel} | {move} | {say}
 *   draw(g, s, c, v) · score(s, c, joueur) → texte ou nombre · result(s, c) → {win: [joueurs], draw, text: [texte, variables], pts: [points]}
 *   facultatif : aim(s, c) → {from: [x, y], reach, back, a: [min, max, pas], f: [min, max, pas], a0, f0, al, fl, go, help} et aimMove(s, c, {a, f}) → coup · dropAt(s, c, sel, {x, y}) → coup ·
 *   lines(s, c, i) → [[texte, variables]] (ce que le téléphone du joueur i écrit pour lui seul : ses cartes…) · hint(s, c, X) → coup · best(s, c) → {v, label, low} (le record d'une partie seul)
 * CE QUE draw REÇOIT — v = {D (dessins), W, H, sel, pts, t (0 → 1 pendant un déplacement), m (le coup joué), info, prev (l'état d'avant), hint (coup conseillé), last (dernier coup), people, names, colors,
 *   me (le joueur qui regarde, sur son téléphone), big, contrast, sign, print, line, aim: {a, f}, now, media: {champ: image chargée}, size(n) → taille d'un texte, cache(nom, dessin) → image gardée, T, say}
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2, D = () => window.LCNDA_JEUX_DESSIN, L = () => window.LCNDA_JEUX_LOGIQUE;
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    /** [texte, variables] → la phrase dans la langue de l'app */
    const say = x => (Array.isArray(x) ? T(x[0], x[1]) : x ? T(x) : '');
    const copy = v => JSON.parse(JSON.stringify(v));
    const hexOk = v => /^#[0-9a-f]{6}$/i.test(String(v || ''));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    const calm = () => !!P()?.calm?.();

    /* ═════ Les réglages ═════ */
    const GROUPS = [['forme', 'Forme'], ['couleurs', 'Couleurs'], ['textes', 'Textes'], ['fond', 'Fond et ombre'], ['donnees', 'Données'], ['regles', 'Règles'], ['mouvement', 'Mouvement']];
    const MATTER_TXT = {uni: 'Uni', hachures: 'Hachures', croise: 'Hachures croisées', points: 'Points', lignes: 'Rayures', quadrille: 'Quadrillage', damier: 'Damier', ondes: 'Ondes'};
    const PIECE_TXT = {jeton: 'Pions ronds', carre: 'Pions carrés', losange: 'Losanges', triangle: 'Triangles', coquillage: 'Coquillages', portrait: 'Portraits d’ancêtres'};
    const SENS = {bd: ['En bas à droite', 1, 1], bg: ['En bas à gauche', -1, 1], hd: ['En haut à droite', 1, -1], hg: ['En haut à gauche', -1, -1], b: ['Dessous', 0, 1], d: ['À droite', 1, 0]};
    /** l'allure de l'app au moment de peindre (LCNDA_JEUX_DESSIN.theme) : ses couleurs, claires ou sombres, sa police ; puis ce qui est choisi dans les réglages du jeu */
    const css = k => { try { return getComputedStyle(document.documentElement).getPropertyValue(k).trim(); } catch (_) { return ''; } };
    const appDark = () => document.documentElement?.dataset?.theme === 'dark';
    const themeOf = c => (hexOk(c.bg) ? (D().ink(c.bg) === '#ffffff' ? 'sombre' : 'clair') : c.fond === 'clair' || c.fond === 'sombre' ? c.fond : appDark() ? 'sombre' : 'clair');
    function dress(c, o = {}) {
        const name = o.print || o.clair ? 'clair' : themeOf(c), [, sx, sy] = SENS[c.ombd] || SENS.bd, own = (name === 'sombre') === appDark(); let font = ''; try { font = getComputedStyle(document.body).fontFamily; } catch (_) { /* sans page */ }
        return D().theme(name, {print: !!o.print, contrast: !!c.contrast, line: c.line, k: (Number(c.lw) || 100) / 100, shade: c.ombc, sx, sy, sk: (Number(c.omb) >= 0 ? Number(c.omb) : 100) / 100, font, base: own ? {ink: css('--ink'), paper: css('--white'), blue: css('--blue-bright')} : null});
    }
    function commonFields(d) {
        const out = [];
        if (d.matters?.length) out.push({k: 'matter', label: 'Le motif du plateau', type: 'matter', choices: d.matters.map(m => [m, MATTER_TXT[m] || m]), def: d.matters[0], group: 'forme', look: true});
        if (d.pieces?.length) out.push({k: 'piece', label: 'Les pions', type: 'piece', choices: d.pieces.map(m => [m, PIECE_TXT[m] || m]), def: d.pieces[0], group: 'forme', look: true});
        if (d.ai) out.push({k: 'hints', label: 'Les conseils 💡', type: 'select', choices: [['0', 'Aucun'], ['3', '3 par partie'], ['99', 'Autant qu’on veut']], def: '3', group: 'regles'});
        out.push(
            {k: 'big', label: 'Gros caractères', type: 'check', def: false, group: 'textes', look: true, adv: true},
            {k: 'contrast', label: 'Contraste renforcé', type: 'check', def: false, group: 'textes', look: true, adv: true},
            {k: 'sign', label: 'Un signe sur chaque pion, pour ne pas dépendre des couleurs', type: 'check', def: false, group: 'couleurs', look: true, adv: true},
            {k: 'line', label: 'La couleur des lignes', type: 'color', def: '', group: 'couleurs', look: true, adv: true},
            {k: 'lw', label: 'Épaisseur des traits', type: 'range', min: 50, max: 200, step: 10, unit: '%', def: 100, group: 'forme', look: true, adv: true},
            {k: 'bg', label: 'La couleur autour du plateau', type: 'color', def: '', group: 'fond', look: true, adv: true},
            {k: 'fond', label: 'Le fond', type: 'select', choices: [['app', 'Comme l’app, clair ou sombre'], ['clair', 'Toujours clair'], ['sombre', 'Toujours sombre']], def: 'app', group: 'fond', look: true, adv: true},
            {k: 'omb', label: 'L’ombre décalée', type: 'range', min: 0, max: 200, step: 10, unit: '%', def: 100, group: 'fond', look: true, adv: true, help: 'À 0, il n’y a plus d’ombre.'},
            {k: 'ombd', label: 'Sens de l’ombre', type: 'select', choices: Object.entries(SENS).map(([k, v]) => [k, v[0]]), def: 'bd', group: 'fond', look: true, adv: true, when: c => c.omb > 0},
            {k: 'ombc', label: 'Couleur de l’ombre', type: 'color', def: '', group: 'fond', look: true, adv: true, when: c => c.omb > 0},
            {k: 'undo', label: 'Permettre « ↶ Annuler »', type: 'check', def: true, group: 'regles', adv: true},
            {k: 'pts', label: 'Noter la partie au tableau des points', type: 'check', def: true, group: 'regles', adv: true},
            {k: 'house', label: 'La règle de mon village ou de ma famille', type: 'area', max: 1200, def: '', ph: 'Ex : chez nous, on rejoue quand on prend', help: 'Écrite sous la règle du jeu, et imprimée avec elle.', group: 'regles', adv: true, look: true},
            {k: 'moves', label: 'Montrer les déplacements', type: 'check', def: true, group: 'mouvement', look: true, adv: true},
            {k: 'speed', label: 'La vitesse', type: 'range', min: 1, max: 5, step: 1, def: 3, group: 'mouvement', look: true, adv: true},
            {k: 'snd', label: '🔈 Petits sons', type: 'check', def: false, group: 'mouvement', look: true, adv: true});
        const skip = new Set(d.without || []);
        return out.filter(f => !skip.has(f.k));
    }
    const fieldsOf = d => d._fields || (d._fields = [...(d.fields || []), ...commonFields(d).filter(f => !(d.fields || []).some(x => x.k === f.k))]);
    /** remet chaque réglage dans ce qui est permis (un ancien enregistrement, un fichier importé) */
    function cleanFields(d, c) {
        for (const f of fieldsOf(d)) {
            const v = c[f.k];
            if (f.type === 'check') c[f.k] = v === undefined ? !!f.def : !!v;
            else if (f.type === 'range') { const n = Number(v); c[f.k] = v === undefined || v === '' || !Number.isFinite(n) ? f.def : clamp(n, f.min, f.max); }
            else if (f.type === 'color') c[f.k] = hexOk(v) ? String(v).toLowerCase() : f.def || '';
            else if (f.type === 'text' || f.type === 'area') c[f.k] = String(v ?? f.def ?? '').slice(0, f.max || (f.type === 'area' ? 4000 : 120));
            else if (f.type === 'person') c[f.k] = v && Number(v.id) > 0 ? {id: Number(v.id), name: String(v.name || '').slice(0, 120)} : null;
            else if (f.type === 'media') c[f.k] = v && Number(v.id) > 0 && typeof v.src === 'string' && /^media\/[^"'()\\\s]+$/.test(v.src) ? {id: Number(v.id), name: String(v.name || '').slice(0, 160), src: v.src.slice(0, 400)} : null;
            else c[f.k] = f.choices.some(x => String(x[0]) === String(v)) ? f.choices.find(x => String(x[0]) === String(v))[0] : f.def ?? f.choices[0][0];
        }
        return c;
    }
    const fid = (id, k) => `jt-${id}-${k}`;
    function fieldHtml(f, c, id) {
        const v = c[f.k], lab = esc(T(f.label)), help = f.help ? `<small class="jt-help">${esc(T(f.help))}</small>` : '', wrap = (inner, cls = '') => `<div class="jt-f ${cls}" data-jt-f="${esc(f.k)}"${f.when && !f.when(c) ? ' hidden' : ''}>${inner}${help}</div>`;
        if (f.type === 'check') return wrap(UI().toggleHtml ? UI().toggleHtml(T(f.label), {checked: !!v, attrs: `data-jt="${esc(f.k)}"`}) : `<label class="ui-toggle"><input type="checkbox" data-jt="${esc(f.k)}"${v ? ' checked' : ''}><i></i>${lab}</label>`);
        if (f.type === 'radio') return wrap(`<span class="jt-lab" id="${fid(id, f.k)}">${lab}</span><div class="jt-radios" role="radiogroup" aria-labelledby="${fid(id, f.k)}">${f.choices.map(([val, t, pc]) => `<label><input type="radio" name="${fid(id, f.k)}" value="${esc(val)}" data-jt="${esc(f.k)}"${String(val) === String(v) ? ' checked' : ''}><span><b>${esc(T(t))}</b>${pc ? `<small>${esc(T(pc))}</small>` : ''}</span></label>`).join('')}</div>`);
        if (f.type === 'matter' || f.type === 'piece') return wrap(`<span class="jt-lab" id="${fid(id, f.k)}">${lab}</span><div class="jt-tiles" role="radiogroup" aria-labelledby="${fid(id, f.k)}">${f.choices.map(([val, t]) => `<label><input type="radio" name="${fid(id, f.k)}" value="${esc(val)}" data-jt="${esc(f.k)}"${String(val) === String(v) ? ' checked' : ''}><canvas width="112" height="72" data-jt-sw="${esc(f.k)}:${esc(val)}" aria-hidden="true"></canvas><span>${esc(T(t))}</span></label>`).join('')}</div>`);
        if (f.type === 'select') return wrap(`<label>${lab}<select data-jt="${esc(f.k)}">${f.choices.map(([val, t]) => `<option value="${esc(val)}"${String(val) === String(v) ? ' selected' : ''}>${esc(T(t))}</option>`).join('')}</select></label>`);
        if (f.type === 'range') return wrap(`<div data-jt-range="${esc(f.k)}"></div>`);
        if (f.type === 'color') return wrap(`<span class="jt-lab">${lab}</span><span class="jt-color" data-jt-color="${esc(f.k)}"></span>`, 'jt-f-color');
        if (f.type === 'area') return wrap(`<label>${lab}<textarea data-jt="${esc(f.k)}" rows="${f.rows || 3}" maxlength="${f.max || 4000}" placeholder="${esc(f.ph ? T(f.ph) : '')}">${esc(v)}</textarea></label>`);
        if (f.type === 'person') return wrap(`<span class="jt-lab">${lab}</span>${window.LCNDA_PICKER?.pickerField ? window.LCNDA_PICKER.pickerField({name: fid(id, f.k), kind: 'person', value: v ? {id: v.id, title: v.name} : null}) : ''}`, 'jt-f-person');
        if (f.type === 'media') return wrap(`<span class="jt-lab">${lab}</span>${window.LCNDA_PICKER?.mediaField ? window.LCNDA_PICKER.mediaField({name: fid(id, f.k), types: ['image'], value: v ? {id: v.id, title: v.name, thumb: v.src} : null}) : ''}`, 'jt-f-person');
        return wrap(`<label>${lab}<input data-jt="${esc(f.k)}" maxlength="${f.max || 120}" value="${esc(v)}" placeholder="${esc(f.ph ? T(f.ph) : '')}" autocomplete="off"></label>`);
    }
    /** simples d'abord, puis les avancés rangés par groupe ; only : seulement l'allure (pendant la partie) */
    function fieldsHtml(d, c, id, only) {
        const all = fieldsOf(d).filter(f => !only || f.look), simple = all.filter(f => !f.adv), adv = all.filter(f => f.adv);
        return `<div class="jt-fields" data-jt-fields="${id}">${simple.map(f => fieldHtml(f, c, id)).join('')}
            ${adv.length ? `<details class="jt-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary>${GROUPS.map(([g, t]) => { const l = adv.filter(f => (f.group || 'regles') === g); return l.length ? `<section class="jt-grp"><h4>${esc(T(t))}</h4>${l.map(f => fieldHtml(f, c, id)).join('')}</section>` : ''; }).join('')}</details>` : ''}</div>`;
    }
    function swatches(root, F) {
        const d = D(); if (!d) return; dress({});
        root.querySelectorAll('canvas[data-jt-sw]').forEach(cv => {
            const [key, v] = cv.dataset.jtSw.split(':'), g = cv.getContext('2d'), f = F.get(key); cv.width = 224; cv.height = 144; g.setTransform(2, 0, 0, 2, 0, 0);
            try { if (f?.sw) f.sw(d, g, v, 112, 72); else if (f?.type === 'matter') d.matter(g, 0, 0, 112, 72, v); else { d.piece(g, 34, 35, 21, {kind: v, color: '#ffffff', person: 1}); d.piece(g, 79, 35, 21, {kind: v, color: '#080808', person: 4, open: false}); } } catch (_) { /* vignette seulement */ }
        });
    }
    /** branche les champs ; changed(k) après chaque changement */
    function bindFields(root, d, c, changed, signal) {
        const F = new Map(fieldsOf(d).map(f => [f.k, f])), opt = signal ? {signal} : undefined;
        const after = k => { cleanFields(d, c); root.querySelectorAll('[data-jt-f]').forEach(el => { const f = F.get(el.dataset.jtF); if (f?.when) el.hidden = !f.when(c); }); changed(k); };
        root.querySelectorAll('[data-jt-range]').forEach(slot => {
            const f = F.get(slot.dataset.jtRange), R = UI().rangeField; if (!f) return;
            if (R) { const el = R({label: T(f.label), min: f.min, max: f.max, step: f.step || 1, value: c[f.k], unit: f.unit ? T(f.unit) : '', default: f.def}); el.input.addEventListener('input', () => { c[f.k] = Number(el.input.value); after(f.k); }, opt); slot.replaceChildren(el); }
            else { slot.innerHTML = `<label>${esc(T(f.label))}<input type="number" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${esc(c[f.k])}"></label>`; slot.querySelector('input').addEventListener('input', e => { c[f.k] = Number(e.target.value); after(f.k); }, opt); }
        });
        root.querySelectorAll('[data-jt-color]').forEach(slot => {
            const f = F.get(slot.dataset.jtColor), CF = UI().colorField; if (!f || !CF) return;
            const el = CF({value: c[f.k] || '', allowNone: true, compact: true}); el.input.addEventListener('input', () => { c[f.k] = el.input.value; after(f.k); }, opt); slot.replaceChildren(el);
        });
        const read = e => {
            const t = e.target, f = F.get(t?.dataset?.jt); if (!f) return;
            if (f.type === 'check') c[f.k] = t.checked; else if (t.type === 'radio') { if (!t.checked) return; c[f.k] = t.value; } else c[f.k] = t.value;
            after(f.k);
        };
        root.addEventListener('change', read, opt);
        root.addEventListener('input', e => { if (['TEXTAREA', 'INPUT'].includes(e.target.tagName) && !['checkbox', 'radio'].includes(e.target.type)) read(e); }, opt);
        root.addEventListener('picker-change', e => { const box = e.target.closest?.('[data-jt-f]'), f = box && F.get(box.dataset.jtF); if (!f || (f.type !== 'person' && f.type !== 'media')) return; const it = e.detail?.item || (e.detail?.items || [])[0]; if (f.type === 'media') { c[f.k] = it && Number(it.id) > 0 && it.filename ? {id: Number(it.id), name: String(it.title || ''), src: `media/${encodeURIComponent(it.filename)}`} : null; return after(f.k); } c[f.k] = it && Number(it.id) > 0 ? {id: Number(it.id), name: String(it.title || it.name || '')} : null; after(f.k); }, opt);
        swatches(root, F);
    }

    /* ═════ Petits sons (seulement si on les demande) ═════ */
    let AC = null;
    function sound(kind) {
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext; if (!Ctx) return; AC = AC && AC.state !== 'closed' ? AC : new Ctx(); if (AC.state === 'suspended') AC.resume();
            const t0 = AC.currentTime, note = (f, at, len, type = 'triangle', vol = .12) => { const o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t0 + at); g.gain.setValueAtTime(vol, t0 + at); g.gain.exponentialRampToValueAtTime(.0001, t0 + at + len); o.connect(g).connect(AC.destination); o.start(t0 + at); o.stop(t0 + at + len + .02); };
            if (kind === 'prise') { note(190, 0, .09); note(140, .09, .12); } else if (kind === 'des' || kind === 'roule') [0, .06, .13, .21].forEach((a, i) => note(150 + (i * 47) % 90, a, .05, 'square', .05));
            else if (kind === 'choc') { note(420, 0, .05, 'square', .06); note(210, .03, .09); } else if (kind === 'gagne') [523, 659, 784, 1047].forEach((f, i) => note(f, i * .12, .22)); else if (kind === 'faux') note(120, 0, .22, 'sawtooth', .05); else note(240, 0, .07);
        } catch (_) { /* pas de son ici */ }
    }

    /* ═════ L'état d'une partie : graine + réglages + coups → toujours le même ═════ */
    const DEFS = new Map();
    const engineOf = d => (typeof d.engine === 'function' ? d.engine() : d.engine);
    /** le moteur et le dessin d'un jeu : déjà là, ou chargés à la première partie (d.lot = groupe de app-a-la-demande.js) */
    async function need(d) { if (engineOf(d)) return true; const z = window.LCNDA_LAZY; return !!(d.lot && z && await z.load(d.lot) && engineOf(d)); }
    const missing = () => T('Ce jeu n’a pas pu se charger. Réessaie dans un instant.');
    const makeX = (c, people, i, n) => ({rand: L().rng(`${c.seed}:${i}`), people: people || [], seed: c.seed, n: n || c.players?.length || 1, i});
    /** la partie après k coups */
    function state(d, c, people, moves, k = moves.length) { const E = engineOf(d), s = E.create(c, makeX(c, people, 0)); for (let i = 0; i < k; i++) E.play(s, moves[i], c, makeX(c, people, i + 1)); return s; }

    /* ═════ Les ancêtres des pions (jamais un vivant ni une fiche confidentielle : LCNDA_JEUX_LOGIQUE.pool) ═════ */
    const slim = p => ({id: p.id, first: p.first || '', last: p.last || '', name: p.name || `${p.first || ''} ${String(p.last || '').toLocaleUpperCase('fr-FR')}`.trim(), g: p.g || 'u', by: p.by || 0, dy: p.dy || 0, job: p.job || '', btown: p.btown || '', gen: p.gen ?? -1, side: p.side || '', photo: p.photo || ''});
    async function pickPeople(d, c, src) {
        const n = Math.max(0, Math.round(Number(d.people ? d.people(c) : 0) || 0)); if (!n) return [];
        let list = src?.people || null;
        if (!list) { try { list = L().pool(await J().loadData(), {scope: 'all', sosa: A().sosaMap?.() || {}}); } catch (_) { list = []; } }
        list = L().shuffle(list.filter(p => p && p.first), L().rng(`${c.seed}:ancetres`)); list.sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0));
        if (d.pick) list = d.pick(list, c, L().rng(`${c.seed}:choix`)) || list;
        return list.slice(0, Math.min(n, 400)).map(slim);
    }
    const photoOk = v => typeof v === 'string' && /^media\/[^"'()\\\s]+$/.test(v);
    const photoSrc = v => (photoOk(v) ? v : v && /^[^"'()\\\s/]+$/.test(v) ? `media/${v}` : '');
    /** les photos des pions, chargées une fois ; done() quand il y en a de nouvelles */
    function loadFaces(people, done) {
        let t = 0; const later = () => { clearTimeout(t); t = setTimeout(done, 60); };
        const live = (people || []).map(p => { const o = {...p}, src = photoSrc(p.photo); if (src) { const im = new Image(); im.onload = () => { o.img = im; later(); }; im.src = src; } return o; });
        return live;
    }

    /* ═════ Le peintre : un état → un canvas ═════ */
    function painter(d) {
        const cache = new Map(), imgs = new Map(), pics = fieldsOf(d).filter(f => f.type === 'media'); let sig = '';
        /** les images de la base choisies dans les réglages : demandées une fois ; paint.again() quand l'une arrive */
        const media = c => Object.fromEntries(pics.filter(f => c[f.k]?.src).map(f => { const src = c[f.k].src; let im = imgs.get(src); if (!im) { im = new Image(); im.onload = () => { cache.clear(); paint.again?.(); }; im.src = src; imgs.set(src, im); } return [f.k, im.complete && im.naturalWidth ? im : null]; }));
        /** o : {s, c, v (ce que le cadre ajoute), css (largeur affichée), dpr} */
        return paint; function paint(cv, o) {
            const E = engineOf(d), {s, c} = o, [W, H] = E.size(c), dpr = o.dpr || Math.min(2.5, window.devicePixelRatio || 1), k = clamp((o.css || W) * dpr / W, .2, 4);
            const w = Math.round(W * k), h = Math.round(H * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
            const C = dress(c, o.v), look = JSON.stringify([w, h, o.v?.colors, C, D().F, ...fieldsOf(d).map(f => c[f.k])]);
            if (look !== sig) { cache.clear(); sig = look; }
            const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
            // sans couleur choisie, le plateau est posé sur la page même ; une image, l'impression ou un autre fond que l'app ont besoin d'une feuille
            if (c.bg || o.v?.fill || C.print || (C.name === 'sombre') !== appDark()) { g.fillStyle = !C.print && c.bg || C.paper; g.fillRect(0, 0, W, H); }
            const v = {D: D(), W, H, sel: null, pts: [], t: 1, m: null, info: null, prev: null, hint: null, last: null, people: [], names: [], colors: [], me: null, aim: null, now: 0, print: false, media: pics.length ? media(c) : {}, ...(o.v || {}),
                big: !!c.big, contrast: !!c.contrast, sign: !!c.sign, line: c.line || '', bg: c.bg || '', T, say, size: n => n * (c.big ? 1.28 : 1),
                cache: (name, fn) => { let x = cache.get(name); if (!x) { x = D().off(W, H, fn, k); cache.set(name, x); } g.drawImage(x, 0, 0, W, H); return x; }};
            g.save(); try { E.draw(g, s, c, v); } finally { g.restore(); }
            if (d.marks !== false && !v.print) for (const p of v.pts || []) if (p.x != null && ['sel', 'go', 'take'].includes(p.k)) D().mark(g, p.x, p.y, p.r || Math.min(p.w, p.h) / 2, p.k);
            return v;
        };
    }

    /* ═════ Un jeu dans la liste ═════ */
    const levelTxt = {facile: 'facile', moyen: 'moyen', difficile: 'difficile'};
    function rulesHtml(d, c) {
        const wiki = d.hist && window.LCNDA_JEUX_PLATEAU4?.hist ? window.LCNDA_JEUX_PLATEAU4.hist(esc(T(d.hist[0])), d.hist[1]) : d.hist ? `<p class="jp4-hist">📜 ${esc(T(d.hist[0]))}</p>` : '';
        return `${wiki}${d.rules(c)}${c.house ? `<h4>${esc(T('La règle de la maison'))}</h4><p class="jt-house">${esc(c.house).replace(/\n/g, '<br>')}</p>` : ''}`;
    }
    function register(d) {
        if (!J() || !P() || !D()) return;
        DEFS.set(d.key, d);
        const pl = d.players || {min: 2, max: 2, def: 2};
        const carte = {
            key: d.key, icon: d.icon, label: d.label, short: d.short, title: d.title, eyebrow: d.eyebrow || 'JEU TRADITIONNEL', desc: d.desc, rulesHint: d.rulesHint || '', namePh: d.namePh, fieldsTitle: d.fieldsTitle || 'Le jeu',
            unit: d.unit, unitP: d.unitP, minPeople: d.minPeople, usable: d.usable, scope: !!d.scope, players: pl, ready: d.ready,
            playerExtra: i => ({ai: d.ai && i > 0 && i < (d.aiN ?? pl.min) ? d.aiDef ?? 'moyen' : '', ...(d.colors?.[i] ? {color: d.colors[i]} : {})}),
            defaults: () => ({...(d.scope ? {scope: {kind: 'all', gen: 3}} : {}), ...cleanFields(d, {}), ...(d.defaults?.() || {})}),
            clean: c => { cleanFields(d, c); c.players.forEach(p => { p.ai = d.ai ? P().cleanAi(p.ai) : ''; }); return d.clean ? d.clean(c) : c; },
            fieldsHtml: c => `<div class="jt-setup"><div class="jt-prev"><canvas data-jt-prev role="img" aria-label="${esc(T('Aperçu du plateau'))}"></canvas></div>${fieldsHtml(d, c, 'set')}</div>`,
            bindFields(form, c, save, k) {
                const root = form.querySelector('.jt-setup'), cv = root.querySelector('[data-jt-prev]'), paint = painter(d);
                let people = [], t = 0;
                const draw = () => { if (!cv.isConnected || !engineOf(d)) return; try { const E = engineOf(d), s = E.create(c, makeX(c, people, 0)); paint(cv, {s, c, css: cv.clientWidth || 360, v: {people, colors: c.players.map(p => p.color), names: c.players.map(p => p.name)}}); } catch (_) { /* aperçu seulement */ } };
                const later = () => { clearTimeout(t); t = setTimeout(draw, 40); }; paint.again = later; let pt = 0; const load = () => { if (d.people && !d.scope) pickPeople(d, c).then(l => { people = loadFaces(l, later); later(); }); };
                bindFields(root.querySelector('[data-jt-fields]'), d, c, () => { save(); k.countView?.(); later(); clearTimeout(pt); pt = setTimeout(load, 250); });
                form.addEventListener('input', e => { if (e.target.dataset?.jfPc != null || e.target.name === 'pname') later(); });
                need(d).then(ok => { if (!ok) { cv.closest('.jt-prev').innerHTML = `<p class="muted jf-small">${esc(missing())}</p>`; return; } swatches(root, new Map(fieldsOf(d).map(f => [f.k, f]))); draw(); load(); });
            },
            onChange(t, c) { if (t.name === 'pai') { c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); return 'players'; } },
            playerFields: (p, i) => `${d.sides?.[i] ? `<span class="jp-side">${esc(T(d.sides[i]))}</span>` : ''}${d.ai ? P().levelSelect(p) : ''}`,
            async start(c, src) {
                cleanFields(d, c); if (!await need(d)) return {error: missing()};
                if (d.ai && c.players.every(p => p.ai)) return {error: T('Il faut au moins une personne pour jouer.')};
                const people = await pickPeople(d, c, d.scope ? src : null), bad = d.check?.(c, people, src); if (bad) return {error: say(bad)};
                if (d.prepare) { const r = await d.prepare(c, people, src); if (r?.error) return {error: say(r.error)}; if (r) Object.assign(c, r); }
                const s = engineOf(d).create(c, makeX(c, people, 0)); if (s?.error) return {error: say(s.error)};
                return {s, moves: [], by: [], people, ms: 0, used: 0, finished: false, status: T('Partie en cours'), cfg: c};
            },
            mount(host, g, api) {
                if (engineOf(d)) return mount(d, host, g, api);
                host.innerHTML = UI().spinner ? UI().spinner(T('On prépare le jeu…')) : `<p>${esc(T('On prépare le jeu…'))}</p>`;
                need(d).then(ok => { if (api.signal?.aborted || !host.isConnected) return; if (ok) mount(d, host, g, api); else host.innerHTML = `<p>${esc(missing())}</p>`; });
            },
        };
        J().register(carte); return carte; // (la carte sert aussi aux fiches qui affichent ces réglages ailleurs que dans la préparation)
    }

    /* ═════ La partie ═════ */
    function mount(d, host, g, api) {
        const E = engineOf(d), c = g.cfg, Pl = P(), paint = painter(d), shot = painter(d);
        cleanFields(d, c); g.moves = g.moves || []; g.by = g.by || []; g.used = Number(g.used) || 0;
        let sel = null, busy = false, token = 0, note = '', hint = null, rep = null, aim = null, raf = 0, aiT = 0, people = loadFaces(g.people, () => redraw()), dead = false, news = '', phones = null;
        paint.again = () => redraw();
        const name = i => c.players[i]?.name || T('Joueur {n}', {n: i + 1}), names = () => c.players.map((_, i) => name(i)), human = i => !c.players[i]?.ai;
        const over = () => !!g.finished, S = () => (rep ? rep.s : g.s), humans = () => c.players.map((_, i) => i).filter(human);
        /** la fin de la partie : celle du moteur, ou l'abandon */
        const result = () => (g.resigned != null ? {win: c.players.map((_, i) => i).filter(i => i !== g.resigned), text: ['{name} abandonne.', {name: name(g.resigned)}]} : E.result(g.s, c) || {});
        /** jeux à main cachée, plusieurs personnes sur le même écran : on ne montre la main qu'au clic (seen = le joueur qui regarde) */
        let seen = -1; const veil = () => !!d.secret && !rep && !over() && !busy && !phones?.has(g.s.turn) && !E.open?.(g.s) && humans().length > 1 && human(g.s.turn) && seen !== g.s.turn;
        const eyes = () => (!d.secret ? null : rep || over() ? 'all' : humans().length === 1 ? humans()[0] : phones?.has(g.s.turn) ? null : seen === g.s.turn ? seen : null);
        /** la règle à côté du plateau : ouverte la première fois, puis comme on l'a laissée */
        const ruleOpen = on => { const K = 'lcnda-jeux-trad-regle'; let v = {}; try { v = JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (_) { /* lecture seule */ } if (on === undefined) return v[d.key] !== 0; v[d.key] = on ? 1 : 0; try { localStorage.setItem(K, JSON.stringify(v)); } catch (_) { /* plein */ } return on; };
        const speed = () => [1.7, 1.3, 1, .7, .45][(c.speed || 3) - 1] || 1;
        const sh = Pl.shell(host, g, api, {
            game: d.key, title: d.title, rulesHtml: () => rulesHtml(d, c),
            canUndo: () => c.undo && !rep && !busy && g.moves.length > 0 && g.by.some(human), onUndo: undo,
            hints: () => (d.ai && Number(c.hints) ? (Number(c.hints) >= 99 ? Infinity : Math.max(0, Number(c.hints) - g.used)) : null), onHint: askHint,
            onPause: () => { api.save(); clearTimeout(aiT); refresh(); if (!sh.paused) next(); }, menu,
        });
        host.innerHTML = `<div class="jp-wrap jt-wrap jt-${esc(d.key)}"><div data-jt-bar></div>
            <div class="jt-cols"><div class="jt-main"><p class="jt-status" data-jt-status role="status"></p>
              <div class="jt-scroll" data-jt-scroll><div class="jt-board" data-jt-board><canvas data-jt-cv role="img"></canvas><div class="jt-pts" data-jt-pts></div></div></div>
              <button type="button" class="button small secondary jt-zoom" data-jt-do="zoom" data-jt-zoom hidden></button>
              <div data-jt-aim hidden></div><div class="jt-btns" data-jt-btns></div><div data-jt-panel></div><div data-jt-rep></div></div>
            <aside class="jt-side"><div data-jt-end></div><div data-jt-phones></div>
              <details class="jt-box" data-jt-rule${ruleOpen() ? ' open' : ''}><summary>📖 ${esc(T('Comment on joue'))}</summary><div class="jt-rule">${rulesHtml(d, c)}</div></details>
              <details class="jt-box" data-jt-look><summary>🎨 ${esc(T('L’allure du jeu'))}</summary><div data-jt-lookf></div></details>
              <details class="jt-box" data-jt-hist><summary>📜 ${esc(T('Les coups'))} <span data-jt-nm></span></summary><ol class="jt-moves" data-jt-moves></ol></details><div data-jt-rec></div></aside></div><div data-jt-pause></div></div>`;
        const q = s => host.querySelector(s), cv = q('[data-jt-cv]'), board = q('[data-jt-board]');
        q('[data-jt-rule]').addEventListener('toggle', () => ruleOpen(q('[data-jt-rule]').open), {signal: api.signal});
        const fit = () => { const [W, H] = E.size(c); board.style.setProperty('--jt-w', W); board.style.setProperty('--jt-h', H); };
        const eye = new MutationObserver(() => redraw()); eye.observe(document.documentElement, {attributes: true, attributeFilter: ['data-theme', 'style']}); // l'app passe du clair au sombre : le plateau aussi
        api.onCleanup(() => { dead = true; eye.disconnect(); token++; clearTimeout(aiT); cancelAnimationFrame(raf); ro?.disconnect(); sh.stop?.(); phones?.leave(); });
        /** petit écran : les points sont trop petits pour le doigt → « 🔍 Agrandir le plateau » (on le fait alors glisser) */
        const zoomBtn = () => { const z = q('[data-jt-zoom]'), sc = q('[data-jt-scroll]'), big = sc.classList.contains('is-big'); z.hidden = !big && sc.clientWidth > 620; z.textContent = big ? T('🔍 Tout le plateau') : T('🔍 Agrandir le plateau'); };
        const ro = window.ResizeObserver ? new ResizeObserver(() => { zoomBtn(); redraw(); }) : null; fit(); ro?.observe(board);

        /* ── dessiner ── */
        const colors = () => c.players.map(p => p.color);
        const pts = () => { if (rep || over() || busy || sh.paused || veil()) return []; try { return E.points(g.s, c, sel, {me: g.s.turn}) || []; } catch (e) { console.error(e); return []; } };
        function view(extra) { return {sel, pts: human(g.s.turn) && !rep ? pts() : [], hint: rep ? null : hint, last: (rep ? g.moves[rep.k - 1] : g.moves[g.moves.length - 1]) || null, people, names: names(), colors: colors(), me: eyes(), aim: rep ? null : aim, now: performance.now(), t: 1, ...extra}; }
        function redraw(extra) { if (dead || !cv.isConnected || (busy && !extra)) return; try { paint(cv, {s: extra?.s || S(), c, css: board.clientWidth || 600, v: view(extra)}); } catch (e) { console.error(e); } }
        function live() { cancelAnimationFrame(raf); if (dead || !d.live) return; const f = () => { if (dead) return; if (!busy && !document.hidden && d.live(S(), c) && !calm()) redraw(); raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
        const statusTxt = () => { const s = S(); if (over() && !rep) { const r = result(); return say(r.text) || (r.draw || !r.win?.length ? T('Partie nulle') : T('{name} a gagné', {name: r.win.map(name).join(', ')})); } return E.status ? say(E.status(s, c, names())) : T('Au tour de {name}', {name: name(s.turn)}); };
        function refresh() {
            if (dead) return;
            const bar = q('[data-jt-bar]'); bar.innerHTML = sh.bar(c.players.map((p, i) => ({name: name(i), color: p.color, ai: p.ai, score: E.score ? E.score(S(), c, i) : null, on: !over() && S().turn === i, out: !!S().out?.[i]})));
            q('[data-jt-pause]').innerHTML = sh.pauseHtml(); sh.bind();
            q('[data-jt-status]').innerHTML = `<b>${esc(statusTxt())}</b>${note ? ` <span class="jt-note">${esc(note)}</span>` : ''}${news ? ` <span class="jt-news">${esc(news)}</span>` : ''}`;
            cv.setAttribute('aria-label', `${T(d.title)} · ${statusTxt()}`);
            drawPoints(); drawAim(); drawPanel(); drawEnd(); drawMoves(); redraw(); phones?.send();
        }
        function drawPoints() {
            const box = q('[data-jt-pts]'), [W, H] = E.size(c), list = human(g.s.turn) || rep ? pts() : [], had = document.activeElement?.closest?.('[data-jt-id]')?.dataset.jtId, inner = document.createElement('div');
            const spots = list.filter(p => p.x != null && p.k !== 'btn'), btns = list.filter(p => p.k === 'btn');
            inner.innerHTML = spots.map(p => { const w = p.w || p.r * 2, h = p.h || p.r * 2; return `<button type="button" class="jt-pt is-${esc(p.k || 'pick')}${p.w ? ' is-rect' : ''}${w >= W * .9 || h >= H * .9 ? ' is-all' : ''}" data-jt-id="${esc(p.id)}" data-x="${p.x}" data-y="${p.y}" style="left:${((p.x - w / 2) / W * 100).toFixed(3)}%;top:${((p.y - h / 2) / H * 100).toFixed(3)}%;width:${(w / W * 100).toFixed(3)}%;height:${(h / H * 100).toFixed(3)}%" aria-label="${esc(say(p.label))}" title="${esc(say(p.label))}"></button>`; }).join('');
            box.replaceChildren(inner); P2()?.pointNav?.(inner, api.signal, '[data-x][data-y]');
            q('[data-jt-btns]').innerHTML = veil() ? `<p class="jt-veil">🤫 ${esc(T('À toi, {name}. Que personne d’autre ne regarde.', {name: name(g.s.turn)}))}</p><button type="button" class="button" data-jt-do="see">👁 ${esc(T('Voir mon jeu'))}</button>` : btns.map(p => `<button type="button" class="button${p.main ? '' : ' secondary'}" data-jt-id="${esc(p.id)}">${esc(say(p.label))}</button>`).join('');
            if (had) host.querySelector(`[data-jt-id="${CSS.escape(had)}"]`)?.focus({preventScroll: true});
        }
        function drawPanel() { const box = q('[data-jt-panel]'); if (!d.panel) return; const keep = document.activeElement && box.contains(document.activeElement) ? document.activeElement.name || document.activeElement.dataset.jtKeep : ''; box.innerHTML = d.panel(S(), c, view()) || ''; d.onPanel?.(box, {move: m => human1(m), note: t => { note = say(t); refresh(); }, refresh, signal: api.signal, s: S(), c, off: !!rep || over() || busy || sh.paused || !human(g.s.turn)}); if (keep) box.querySelector(`[name="${CSS.escape(keep)}"],[data-jt-keep="${CSS.escape(keep)}"]`)?.focus({preventScroll: true}); }
        function drawMoves() {
            q('[data-jt-nm]').textContent = g.moves.length ? `(${g.moves.length})` : '';
            const box = q('[data-jt-hist]'); if (!box.open) return; const ol = q('[data-jt-moves]');
            const s = E.create(c, makeX(c, g.people, 0)); ol.innerHTML = g.moves.map((m, i) => { let t = ''; try { t = say(E.tell(s, m, c)); E.play(s, m, c, makeX(c, g.people, i + 1)); } catch (_) { /* un coup illisible */ } return `<li class="${rep && rep.k === i + 1 ? 'is-on' : ''}"><button type="button" class="table-link" data-jt-at="${i + 1}"><i style="--pc:${esc(c.players[g.by[i]]?.color || '#000')}" aria-hidden="true"></i>${esc(t)}</button></li>`; }).join('');
        }

        /* ── jouer ── */
        const human1 = m => { if (busy || rep || over() || sh.paused || !human(g.s.turn)) return; play(m); };
        function tap(id) {
            if (busy || rep || over() || sh.paused || !human(g.s.turn)) return;
            const r = E.tap(g.s, c, id, sel) || {}; note = r.say ? say(r.say) : '';
            if (r.move) return play(r.move); if ('sel' in r) sel = r.sel; refresh();
        }
        async function play(m) {
            const my = ++token, by = g.s.turn, prev = copy(g.s); sh.settle(); news = '';
            const info = E.play(g.s, m, c, makeX(c, g.people, g.moves.length + 1)) || {}; g.moves.push(m); g.by.push(by); sel = null; if (g.s.turn !== by) seen = -1; hint = null; aim = null; note = info.say ? say(info.say) : '';
            if (c.snd) sound(info.snd || 'pose'); g.status = g.s.over ? T('Partie terminée') : T('Au tour de {name}', {name: name(g.s.turn)}); if (g.s.over) finish(); api.save();
            if (info.anim && c.moves && !calm() && !document.hidden) { busy = true; drawPoints(); await animate(prev, m, info, my); if (dead || my !== token) return; busy = false; }
            refresh(); if (!g.s.over) next();
        }
        const animate = (prev, m, info, my) => new Promise(done => {
            const ms = Math.max(60, (info.anim.ms || 350) * speed()), t0 = performance.now(), end = t0 + ms + 400; let fin = false; const stop = () => { if (!fin) { fin = true; done(); } };
            const f = now => { if (dead || my !== token) return stop(); const t = clamp((now - t0) / ms, 0, 1); redraw({s: g.s, prev, m, info, t, pts: []}); if (t >= 1) stop(); else requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(stop, end - t0);
        });
        function next() {
            clearTimeout(aiT); if (dead || over() || rep || sh.paused || busy) return; const p = g.s.turn; if (human(p)) return;
            const my = token; aiT = setTimeout(() => { if (dead || my !== token || over() || rep || sh.paused) return; let m = null; try { m = E.ai(g.s, c, c.players[p].ai, makeX(c, g.people, `ia${g.moves.length}`)); } catch (e) { console.error(e); } if (m == null) m = (E.legal(g.s, c) || [])[0]; if (m != null) play(m); }, 420 * speed());
        }
        function askHint() {
            if (busy || rep || over() || sh.paused || !human(g.s.turn)) return; const X = makeX(c, g.people, `aide${g.moves.length}`); let m = null; try { m = E.hint ? E.hint(g.s, c, X) : E.ai(g.s, c, 'difficile', X); } catch (e) { console.error(e); }
            if (m == null) { note = T('Pas de conseil pour ce coup.'); return refresh(); } g.used++; hint = m; note = T('💡 Conseil : {what}', {what: say(E.tell(g.s, m, c))}); api.save(); refresh();
        }
        function undo() {
            if (!g.moves.length || busy) return; let k = g.moves.length - 1; while (k > 0 && !human(g.by[k])) k--; back(k, false);
        }
        function back(k, tell = true) {
            const was = {moves: g.moves.slice(), by: g.by.slice(), fin: g.finished, res: g.resigned ?? null}; token++; clearTimeout(aiT); sh.settle(); g.moves = g.moves.slice(0, k); g.by = g.by.slice(0, k); g.s = state(d, c, g.people, g.moves); g.finished = false; g.resigned = null; if (g.ptsId) { window.LCNDA_JEUX_POINTS?.remove(g.ptsId); g.ptsId = ''; }
            sel = null; hint = null; aim = null; note = ''; news = ''; rep = null; g.status = T('Au tour de {name}', {name: name(g.s.turn)}); api.save(); api.sidebar(); refresh(); next();
            if (tell) A().undoToast?.(T('La partie reprend à ce coup.'), {undo: () => { if (dead) return; token++; g.moves = was.moves; g.by = was.by; g.s = state(d, c, g.people, g.moves); g.resigned = was.res; g.finished = false; if (was.fin) finish(); api.save(); refresh(); next(); }});
        }
        function resign() { token++; clearTimeout(aiT); busy = false; sh.settle(); g.resigned = human(g.s.turn) ? g.s.turn : humans()[0]; note = ''; hint = null; finish(); g.status = T('Partie terminée'); api.save(); refresh(); }
        function finish() {
            g.finished = true; const r = result(), win = r.win || [], hu = humans();
            const lvl = c.players.map(p => p.ai).filter(Boolean), best = E.best?.(g.s, c) || null, bestT = best ? {...best, label: say(best.label)} : null;
            if (hu.length === 1) { const res = r.draw ? 'd' : win.includes(hu[0]) ? 'w' : 'l', rec = Pl.records.add(d.key, lvl.length ? `ia-${lvl.includes('difficile') ? 'difficile' : lvl.includes('moyen') ? 'moyen' : 'facile'}` : 'seul', res, res === 'w' || !lvl.length ? bestT : null, {g}); if (rec.newBest) news = T('🏆 Nouveau record !'); }
            if (c.pts && !kiosk() && window.LCNDA_JEUX_POINTS && !g.ptsId) g.ptsId = window.LCNDA_JEUX_POINTS.add(d.key, d.short, c.players.map((p, i) => ({n: name(i), ai: p.ai || '', w: r.draw ? 0 : win.includes(i) ? 1 : 0, d: r.draw ? 1 : 0, p: r.pts ? Number(r.pts[i]) || 0 : null})));
            if (c.snd && (r.draw || win.some(human))) setTimeout(() => sound('gagne'), 250); api.sidebar();
        }

        /* ── viser (boules, quilles, billard…) : glisser depuis la boule, ou les deux curseurs ── */
        const aimDef = () => (E.aim && !rep && !over() && !busy && !sh.paused && human(g.s.turn) ? E.aim(g.s, c) : null);
        function drawAim() {
            const box = q('[data-jt-aim]'), z = aimDef(); box.hidden = !z; board.classList.toggle('is-aim', !!z); if (!z) { aim = null; box.dataset.on = ''; return; }
            if (!aim) aim = {a: z.a0 ?? (z.a[0] + z.a[1]) / 2, f: z.f0 ?? (z.f[0] + z.f[1]) / 2};
            if (box.dataset.on === '1') { syncAim(); return; } box.dataset.on = '1';
            box.innerHTML = `<div class="jt-aim"><label>${esc(T(z.al || 'Direction'))}<input type="range" data-jt-a min="${z.a[0]}" max="${z.a[1]}" step="${z.a[2] || 1}"></label><label>${esc(T(z.fl || 'Force'))}<input type="range" data-jt-fo min="${z.f[0]}" max="${z.f[1]}" step="${z.f[2] || 1}"></label><button type="button" class="button" data-jt-shoot>🎯 ${esc(T(z.go || 'Lancer'))}</button></div><p class="muted jf-small">${esc(T(z.help || 'Glisse sur le plateau pour viser, ou règle la direction et la force ici.'))}</p>`; syncAim();
        }
        function syncAim() { const a = q('[data-jt-a]'), f = q('[data-jt-fo]'); if (a && aim) { a.value = aim.a; f.value = aim.f; } }
        const shoot = () => { if (!aimDef() || !aim) return; const m = E.aimMove(g.s, c, {a: Number(aim.a), f: Number(aim.f)}); if (m != null) human1(m); };
        const spot = e => { const r = board.getBoundingClientRect(), [W, H] = E.size(c); return {x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H}; };
        let drag = null;
        board.addEventListener('pointerdown', e => {
            if (e.button > 0) return; const z = aimDef();
            if (z) { drag = {aim: z, moved: false}; try { board.setPointerCapture(e.pointerId); } catch (_) { /* ancien navigateur */ } e.preventDefault(); return; }
            const b = e.target.closest('[data-jt-id]'); if (b) drag = {id: b.dataset.jtId, x: e.clientX, y: e.clientY, moved: false};
        }, {signal: api.signal});
        board.addEventListener('pointermove', e => {
            if (!drag) return; const p = spot(e);
            if (drag.aim) { const z = drag.aim, dx = (z.back ? z.from[0] - p.x : p.x - z.from[0]), dy = (z.back ? z.from[1] - p.y : p.y - z.from[1]), dist = Math.hypot(dx, dy); if (dist < 6) return; drag.moved = true; aim = {a: clamp(Math.atan2(dy, dx) * 180 / Math.PI, z.a[0], z.a[1]), f: clamp(z.f[0] + (z.f[1] - z.f[0]) * dist / (z.reach || 300), z.f[0], z.f[1])}; syncAim(); redraw(); return; }
            if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 9) { drag.moved = true; const on = sel; if (String(on?.id ?? on) !== String(drag.id)) tap(drag.id); board.classList.add('is-dragging'); }
        }, {signal: api.signal});
        window.addEventListener('pointerup', e => {
            const z = drag; drag = null; board.classList.remove('is-dragging'); if (!z || dead) return;
            if (z.aim) { if (z.moved) shoot(); return; } if (!z.moved) return;
            board.dataset.dropped = '1'; setTimeout(() => { delete board.dataset.dropped; }, 0); const p = spot(e);
            if (E.dropAt && sel != null) { const m = E.dropAt(g.s, c, sel, p); if (m) return human1(m); }
            const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-jt-id]'); if (b && board.contains(b) && b.dataset.jtId !== z.id) tap(b.dataset.jtId);
        }, {signal: api.signal});
        board.addEventListener('pointercancel', () => { drag = null; board.classList.remove('is-dragging'); }, {signal: api.signal});

        /* ── clics ── */
        host.addEventListener('click', e => {
            const t = e.target.closest('button'); if (!t || !host.contains(t)) return;
            if (t.dataset.jtId != null) { if (!board.dataset.dropped) tap(t.dataset.jtId); return; }
            if (t.matches('[data-jt-shoot]')) return shoot(); if (t.dataset.jtAt) return replay(Number(t.dataset.jtAt)); if (t.dataset.jtRepA) return repAct(t.dataset.jtRepA); if (t.dataset.jtDo) return act(t.dataset.jtDo);
        }, {signal: api.signal});
        host.addEventListener('input', e => { const t = e.target; if (t.matches('[data-jt-a]')) { aim = {...aim, a: Number(t.value)}; redraw(); } else if (t.matches('[data-jt-fo]')) { aim = {...aim, f: Number(t.value)}; redraw(); } else if (t.matches('[data-jt-k]')) replay(Number(t.value), true); }, {signal: api.signal});
        host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches?.('[data-jt-a],[data-jt-fo]')) { e.preventDefault(); shoot(); } }, {signal: api.signal});
        q('[data-jt-hist]').addEventListener('toggle', () => drawMoves(), {signal: api.signal});
        q('[data-jt-look]').addEventListener('toggle', () => { const b = q('[data-jt-lookf]'); if (!q('[data-jt-look]').open || b.firstChild) return; b.innerHTML = fieldsHtml(d, c, 'look', true); bindFields(b.firstElementChild, d, c, () => { api.save(); fit(); refresh(); }, api.signal); }, {signal: api.signal});

        /* ── revoir la partie coup par coup ── */
        function replay(k, keep) { k = clamp(k, 0, g.moves.length); clearTimeout(aiT); rep = {k, s: state(d, c, g.people, g.moves, k), auto: keep ? rep?.auto : 0}; sel = null; note = ''; drawRep(); refresh(); }
        function drawRep() {
            const box = q('[data-jt-rep]'); if (!rep) { box.innerHTML = ''; return; } const n = g.moves.length;
            if (!box.querySelector('[data-jt-k]')) box.innerHTML = `<div class="jt-rep" role="group" aria-label="${esc(T('Revoir la partie'))}"><button type="button" class="icon-button small" data-jt-rep-a="0" aria-label="${esc(T('Au début'))}">⏮</button><button type="button" class="icon-button small" data-jt-rep-a="-" aria-label="${esc(T('Coup d’avant'))}">‹</button><button type="button" class="icon-button small" data-jt-rep-a="p" aria-label="${esc(T('Rejouer'))}">▶</button><button type="button" class="icon-button small" data-jt-rep-a="+" aria-label="${esc(T('Coup suivant'))}">›</button><button type="button" class="icon-button small" data-jt-rep-a="n" aria-label="${esc(T('À la fin'))}">⏭</button><input type="range" min="0" max="${n}" step="1" data-jt-k aria-label="${esc(T('Le coup montré'))}"><span data-jt-kt></span><button type="button" class="button small secondary" data-jt-rep-a="go">↩ ${esc(T('Reprendre la partie d’ici'))}</button><button type="button" class="button small secondary" data-jt-rep-a="x">✕ ${esc(T('Fermer'))}</button></div>`;
            box.querySelector('[data-jt-k]').value = rep.k; box.querySelector('[data-jt-kt]').textContent = T('Coup {n} sur {total}', {n: String(rep.k), total: String(n)}); const pb = box.querySelector('[data-jt-rep-a="p"]'); pb.textContent = rep.auto ? '⏸' : '▶'; pb.setAttribute('aria-label', rep.auto ? T('Pause') : T('Rejouer'));
        }
        function repAct(a) {
            if (!rep) return; const n = g.moves.length; clearInterval(rep.timer);
            if (a === 'x') { rep = null; drawRep(); refresh(); return next(); } if (a === 'go') { const k = rep.k; rep = null; drawRep(); return k === n ? (refresh(), next()) : back(k); }
            if (a === 'p') { if (rep.auto) { rep.auto = 0; return drawRep(); } if (rep.k >= n) replay(0); rep.auto = 1; drawRep(); const step = () => { if (dead || !rep || !rep.auto) return; if (rep.k >= n) { rep.auto = 0; return drawRep(); } replay(rep.k + 1, true); setTimeout(step, 750 * speed()); }; setTimeout(step, 350); return; }
            replay(a === '0' ? 0 : a === 'n' ? n : rep.k + (a === '+' ? 1 : -1));
        }

        /* ── la fin, les actions ── */
        function drawEnd() {
            const box = q('[data-jt-end]'), hu = humans(), lvl = c.players.map(p => p.ai).find(Boolean);
            box.innerHTML = over() && !rep ? `<div class="jfq-end jt-end"><small>${esc(T('LA PARTIE EST FINIE'))}</small><b>${esc(statusTxt())}</b><div class="jt-acts"><button type="button" class="button small" data-jt-do="rep">▶ ${esc(T('Revoir la partie'))}</button><button type="button" class="button small secondary" data-jt-do="print">🖨 ${esc(T('Imprimer…'))}</button>${kiosk() ? '' : `<button type="button" class="button small secondary" data-jt-do="pts">📋 ${esc(T('Le tableau des points'))}</button>`}</div></div>` : '';
            q('[data-jt-rec]').innerHTML = hu.length === 1 ? Pl.records.html(d.key, lvl ? `ia-${lvl}` : 'seul') : '';
        }
        function menu() {
            const out = []; if (g.moves.length && !rep) out.push({icon: '▶', label: T('Revoir la partie coup par coup'), run: () => replay(over() ? 0 : g.moves.length)});
            if (!kiosk() && humans().length > 0 && d.phones !== false) out.push({icon: '📱', label: phones ? T('Fermer la salle des téléphones') : T('Chacun sur son téléphone…'), run: () => (phones ? closePhones() : openPhones())});
            if (d.ai && !over() && !rep && g.moves.length && humans().length) out.push({icon: '🏳', label: T('Abandonner'), danger: true, run: resign});
            out.push({icon: '🖨', label: T('Imprimer le plateau et la règle…'), run: print}); if (!kiosk()) out.push({icon: '📋', label: T('Le tableau des points'), run: () => window.LCNDA_JEUX_POINTS?.open()}); if (ext.idees36c?.toLayout) out.push({icon: '📐', label: T('Améliorer dans l’atelier de mise en page'), run: toLayout}); return out;
        }
        const act = a => ({zoom: () => { q('[data-jt-scroll]').classList.toggle('is-big'); zoomBtn(); redraw(); }, see: () => { seen = g.s.turn; refresh(); }, rep: () => replay(0), print, pts: () => window.LCNDA_JEUX_POINTS?.open()})[a]?.();
        /** une image du plateau : px de large ; o.s, o.me, o.print */
        function picture(px, o = {}) { const x = document.createElement('canvas'), s = o.s || S(); shot(x, {s, c, css: px, dpr: 1, v: {people, names: names(), colors: colors(), last: g.moves[g.moves.length - 1] || null, print: !!o.print, fill: true, clair: !!o.clair, me: o.me ?? null, pts: o.pts || []}}); return x; }
        function print() {
            const open = UI().openPrintDialog; if (!open) return;
            const empty = () => E.create(c, makeX(c, g.people, 0)), img = (x, w = '100%') => `<img src="${x.toDataURL('image/png')}" alt="" style="width:${w};height:auto;display:block;margin:0 auto 6mm">`;
            const cut = () => { const n = d.cut?.(c); if (!n?.length) return ''; dress(c, {print: true}); return `<h2>${esc(T('Les pions à découper'))}</h2>${n.map((k, i) => { const cols = 8, R = 46, x = D().off(cols * 100, Math.ceil(k / cols) * 100, h => { for (let j = 0; j < k; j++) D().piece(h, (j % cols) * 100 + 50, Math.floor(j / cols) * 100 + 50, R - 8, {kind: c.piece === 'portrait' ? 'portrait' : 'uni', depth: 0, color: colors()[i], person: people[(j + i * k) % Math.max(1, people.length)] ?? j, sign: i + 1}); }, 1.5); return `<p><b>${esc(name(i))}</b></p>${img(x)}`; }).join('')}`; };
            open({title: T(d.title), icon: d.icon, key: 'jeu-trad', photos: false, options: [{key: 'quoi', type: 'radio', label: T('Quoi imprimer'), value: 'partie', choices: [{value: 'partie', label: T('La partie comme elle est, avec sa règle')}, {value: 'vide', label: T('Le plateau de départ, sa règle et les pions à découper')}, {value: 'regle', label: T('La règle seule')}]}],
                html: ch => `<style>.jt-p{font:12pt/1.45 ${String(D().F).replace(/[<>{};]/g, '')};color:#000}.jt-p h1{font-size:20pt;margin:0 0 4mm}.jt-p h2{font-size:14pt;margin:6mm 0 2mm}.jt-p a{color:#000}</style><div class="jt-p"><h1>${esc(`${d.icon} ${T(d.title)}`)}</h1>${ch.quoi === 'regle' ? '' : img(picture(1400, {print: true, s: ch.quoi === 'vide' ? empty() : S()}))}${ch.quoi === 'partie' ? `<p>${esc(statusTxt())}</p>` : ''}<h2>${esc(T('Les règles'))}</h2>${rulesHtml(d, c)}${ch.quoi === 'vide' ? cut() : ''}</div>`});
        }
        function toLayout() { const [W, H] = E.size(c), x = picture(1400, {clair: true}); ext.idees36c.toLayout(T(d.title), `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}"><image href="${x.toDataURL('image/png')}" width="${W}" height="${H}"/></svg>`); }

        /* ── 📱 chacun sur son téléphone ── */
        async function openPhones() { const Ph = window.LCNDA_JEUX_TELEPHONES; if (!Ph) return; phones = await Ph.open({g, api, box: q('[data-jt-phones]'), title: g.name, size: () => E.size(c), seats: humans, name, ask: seatAsk, answer: phoneAnswer, status: () => ({text: statusTxt(), note}), color: i => c.players[i]?.color, lines: i => (E.lines ? (E.lines(S(), c, i) || []).map(say) : []), picture: me => picture(760, {me, pts: seatPts(me)}), secret: !!d.secret, changed: () => refresh(), closed: () => { phones = null; }}); if (phones) phones.send(); }
        function closePhones() { phones?.close(); phones = null; q('[data-jt-phones]').innerHTML = ''; }
        const seatOn = i => !rep && !over() && !busy && !sh.paused && (d.all ? true : g.s.turn === i) && human(i), seatPts = i => (i != null && seatOn(i) && (g.s.turn === i || d.all) ? E.points(g.s, c, g.s.turn === i ? sel : null, {me: i}) || [] : []);
        /** ce que le téléphone du joueur i peut toucher */
        function seatAsk(i) { if (!seatOn(i)) return null; const [W, H] = E.size(c), l = seatPts(i), z = g.s.turn === i ? aimDef() : null; return {W, H, pts: l.filter(p => p.x != null && p.k !== 'btn').map(p => ({id: p.id, x: p.x, y: p.y, w: p.w || p.r * 2, h: p.h || p.r * 2, label: say(p.label)})), btns: l.filter(p => p.k === 'btn').map(p => ({id: p.id, label: say(p.label)})), aim: z ? {a: z.a, f: z.f, a0: z.a0, f0: z.f0, al: T(z.al || 'Direction'), fl: T(z.fl || 'Force')} : null}; }
        function phoneAnswer(i, r) { if (!seatOn(i)) return; if (r.aim) { aim = r.aim; return shoot(); } if (d.all && g.s.turn !== i) { const x = E.tap(g.s, c, r.id, null, {me: i}); if (x?.move) play(x.move); return; } tap(r.id); }

        refresh(); live(); next();
        // le plateau tient dans la fenêtre : si l'en-tête le pousse dehors, on descend jusqu'à la barre du jeu
        requestAnimationFrame(() => { if (!dead && host.isConnected && board.getBoundingClientRect().bottom > window.innerHeight + 4) host.scrollIntoView({block: 'start'}); });
        host.jtGame = {tap, get state() { return g.s; }, get busy() { return busy; }, get sel() { return sel; }, points: pts, replay, back, shoot, setAim: a => { aim = a; syncAim(); redraw(); }}; // pour les essais (tests/lib/jeux-trad.js)
    }

    window.LCNDA_JEUX_TRAD = {register, engineOf, need, makeX, cleanFields, fieldsOf, state, GROUPS, sound, say, painter, DEFS, rulesHtml, levelTxt};
})();
