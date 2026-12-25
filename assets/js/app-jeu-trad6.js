/* LCNDA — 🎲 Jeux traditionnels, 6e lot : les énigmes de famille. Ici, la fiche de chaque jeu (textes, réglages, règle, panneau sous le plateau) ; les moteurs
 * et les dessins sont dans app-jeu-trad6-moteur.js et app-jeu-trad6-moteur-b.js (l'acte déchiré, l'échelle de mots et ses dictionnaires), chargés à la première partie.
 * Le cadre commun : app-jeu-trad.js.
 *  - 🌾 Le partage du champ (champ) : la succession d'une vraie fratrie, douze carrés chacun.
 *  - 📜 L'acte déchiré (acte) : un acte inventé, ou une image de la base, à recoller ; puis une question dont la réponse est dans le texte.
 *  - 🏘 L'énigme du village (village) : qui est qui, d'après des indices ; une seule solution, vérifiée par le programme.
 *  - 🎒 La tournée du colporteur (colporteur) : le plus court chemin entre les villages de l'arbre.
 *  - 🪜 L'échelle de mots (echellemots) : d'un mot à l'autre, une lettre à la fois.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const Z = window.LCNDA_JEUX_TRAD; if (!Z) return;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const li = (...l) => `<ul>${l.filter(Boolean).map(x => `<li>${esc(T(...[].concat(x)))}</li>`).join('')}</ul>`, h4 = t => `<h4>${esc(T(t))}</h4>`, p = (...x) => `<p>${esc(T(...x))}</p>`;
    const E = k => () => window.LCNDA_JEUX_TRAD6?.[k];
    const HINTS = {k: 'hints', label: 'Les conseils 💡', type: 'select', choices: [['0', 'Aucun'], ['3', '3 par partie'], ['99', 'Autant qu’on veut']], def: '3', group: 'regles', look: true};

    /** les huit motifs du cadre, pour ce qui se remplit (les vignettes sont dessinées par le cadre) */
    const MOTIFS = [['uni', 'Uni'], ['hachures', 'Hachures'], ['croise', 'Hachures croisées'], ['points', 'Points'], ['lignes', 'Rayures'], ['quadrille', 'Quadrillage'], ['damier', 'Damier'], ['ondes', 'Ondes']];

    /* ═════ L'arbre : seulement des personnes décédées, jamais une fiche confidentielle (la même règle que le cadre) ═════ */
    const L = () => window.LCNDA_JEUX_LOGIQUE, tree = async () => { try { return await window.LCNDA_JEUX_FAMILLE.loadData(); } catch (_) { return null; } }, api = async a => { try { return await window.LCNDA_APP.api(a); } catch (_) { return null; } };
    /** {data, ok: Map id → personne permise} */
    async function family() { const data = await tree(); let l = []; try { l = data ? L().pool(data, {scope: 'all', sosa: window.LCNDA_APP?.sosaMap?.() || {}}) : []; } catch (_) { l = []; } return {data: data || {persons: [], families: [], media: []}, ok: new Map(l.map(x => [Number(x.id), x]))}; }
    const first = x => { const f = String(x.first || '').trim(); return f.length <= 13 ? f : f.split(/\s+/)[0]; }, full = x => x.name || `${x.first || ''} ${String(x.last || '').toLocaleUpperCase('fr-FR')}`.trim();
    const pickOne = (l, seed) => (l.length ? l[Math.floor(L().rng(seed)() * l.length)] : null);

    /* ═════ Le doigt suivi en direct : le cadre ne montre un glisser qu'à l'arrivée ; ici on peint, ou on porte, sous le doigt ═════ */
    const hands = new WeakMap(); let seen = null; // seen : ce que le cadre vient de donner à panel() (noms, couleurs, dernier coup)
    /** H : {grab(s, c, id, point) → ce qu'on tient | null, move(tenu, point, s, c) → vrai si le dessin change, shown(tenu, s, c) → l'état à dessiner, drop(tenu, s, c) → coup | null} */
    function hand(d, box, ctx, H) {
        const board = box.closest?.('.jt-main')?.querySelector('[data-jt-board]'), cv = board?.querySelector('[data-jt-cv]'); if (!cv || !Z.painter) return;
        let h = hands.get(board); if (h) { h.ctx = ctx; h.view = seen; return; }
        h = {ctx, view: seen, held: null, on: false, raf: 0, paint: Z.painter(d)}; hands.set(board, h); const opt = {signal: ctx.signal};
        const at = e => { const r = board.getBoundingClientRect(), [W, K] = Z.engineOf(d).size(h.ctx.c); return {x: (e.clientX - r.left) / Math.max(1, r.width) * W, y: (e.clientY - r.top) / Math.max(1, r.height) * K}; };
        const show = () => { h.raf = 0; if (!h.held || !cv.isConnected) return; try { h.paint(cv, {s: H.shown(h.held, h.ctx.s, h.ctx.c), c: h.ctx.c, css: board.clientWidth || 600, v: {...(h.view || {}), pts: [], hint: null, t: 1, now: performance.now()}}); } catch (e) { console.error(e); } };
        board.addEventListener('pointerdown', e => {
            if (e.button > 0 || e.isPrimary === false || h.ctx.off || board.classList.contains('is-aim')) return; const b = e.target.closest?.('[data-jt-id]'); if (!b) return;
            const held = H.grab(h.ctx.s, h.ctx.c, b.dataset.jtId, at(e)); if (!held) return; e.stopPropagation(); Object.assign(h, {held, on: false, id: e.pointerId, x: e.clientX, y: e.clientY});
        }, {...opt, capture: true});
        window.addEventListener('pointermove', e => { if (!h.held || e.pointerId !== h.id) return; if (!h.on && Math.hypot(e.clientX - h.x, e.clientY - h.y) < 7) return; if (!h.on) { h.on = true; board.classList.add('is-dragging'); } if (H.move(h.held, at(e), h.ctx.s, h.ctx.c) && !h.raf) h.raf = requestAnimationFrame(show); }, opt);
        const end = (e, keep) => { if (!h.held || e.pointerId !== h.id) return; const held = h.held, on = h.on; h.held = null; h.on = false; board.classList.remove('is-dragging'); if (!on) return; board.dataset.dropped = '1'; setTimeout(() => { delete board.dataset.dropped; }, 0); const m = keep && !h.ctx.off ? H.drop(held, h.ctx.s, h.ctx.c) : null; if (m) h.ctx.move(m); else h.ctx.refresh(); };
        window.addEventListener('pointerup', e => end(e, true), opt); window.addEventListener('pointercancel', e => end(e, false), opt);
        if (H.warm) try { h.paint(document.createElement('canvas'), {s: ctx.s, c: ctx.c, css: 40, dpr: 1, v: {...(seen || {}), pts: []}}); } catch (_) { /* l'image sera demandée au premier glisser */ }
    }

    /* ═════ 🌾 Le partage du champ ═════ */
    /** une fratrie de l'arbre, et le champ de ses parents : {sig, names, father, place} */
    async function heirs(c) {
        const {data, ok} = await family(), n = Math.round(Number(c.heirs) || 4), who = Number(c.who?.id) || 0, fams = [];
        for (const f of data.families || []) { const kids = (f.c || []).map(id => ok.get(Number(id))).filter(Boolean); if (kids.length > 1) fams.push({f, kids: kids.sort((a, b) => (a.by || 9999) - (b.by || 9999))}); }
        let g = null; if (who) { g = fams.find(x => x.kids.some(k => Number(k.id) === who)) || fams.find(x => Number(x.f.a) === who || Number(x.f.b) === who); if (!g) return {error: 'On ne connaît pas assez de frères et sœurs à cette personne. Choisis quelqu’un d’autre, ou laisse le programme trouver une fratrie.'}; }
        else { const same = fams.filter(x => x.kids.length === n), more = fams.filter(x => x.kids.length > n && x.kids.length <= 6), top = Math.max(0, ...fams.map(x => x.kids.length)); g = pickOne(same.length ? same : more.length ? more : fams.filter(x => x.kids.length === top), `${c.seed}:fratrie`); }
        if (!g) return {error: 'Ton arbre n’a pas encore deux frères ou sœurs décédés. Choisis « Des prénoms inventés » pour jouer quand même.'};
        const kids = g.kids.slice(0, 6), old = [g.f.a, g.f.b].map(id => ok.get(Number(id))).filter(Boolean).sort((a, b) => (a.dy || 9999) - (b.dy || 9999)), all = kids.map(first), names = kids.map((k, i) => (all.filter(x => x === all[i]).length > 1 && k.by ? `${all[i]} ${k.by}` : all[i]));
        // le lieu-dit : une parcelle du cadastre à l'un d'eux, sinon le village des parents
        let place = ''; if (!c.place) { const ids = new Set([...old, ...kids].map(x => Number(x.id))), items = (await api('cadastre_parcels'))?.items || [], plot = items.find(x => x.lieu_dit && (x.people || []).some(q => ids.has(Number(q.id)))); place = plot ? String(plot.lieu_dit) : old.map(x => x.dtown || x.btown).find(Boolean) || kids.map(x => x.btown).find(Boolean) || ''; }
        return {names, father: old[0] ? full(old[0]) : '', place: String(place).slice(0, 60)};
    }
    const champ = {
        key: 'champ', icon: '🌾', label: '🌾 Le partage du champ', short: 'Le partage du champ', title: 'Le partage du champ', lot: 'jeux-trad6', engine: E('champ'), eyebrow: 'ÉNIGME DE FAMILLE',
        desc: 'Le père est mort, il faut partager. Chaque héritier reçoit douze carrés d’un seul tenant, avec une maison, un puits et un arbre. Pars d’une maison et tire le doigt.',
        rulesHint: 'seul, 3 à 10 minutes, dès 8 ans.', namePh: 'Ex : Le champ des Combes',
        hist: ['Ce jeu vient des vieux problèmes de partage de terre des manuels d’arpentage. Les champs sont tirés au sort par notre programme.', {fr: 'Arpentage', en: 'Surveying'}],
        players: {min: 1, max: 1, def: 1}, phones: false, marks: false,
        fields: [
            {k: 'heirs', label: 'Nombre d’héritiers', type: 'range', min: 2, max: 6, step: 1, def: 4, group: 'donnees', when: c => !(c.kin === 'arbre' && c.who)},
            {k: 'look', label: 'Chaque part', type: 'piece', choices: [['c', 'La couleur de son héritier'], ['m', 'Un motif, en noir et blanc']], def: 'c', group: 'couleurs', look: true,
                sw: (D, g, v, w, h) => { ['hachures', 'points', 'croise'].forEach((k, i) => { const b = [i * w / 3, 0, w / 3, h]; if (v === 'm') D.motif(g, null, k, b, {bg: D.C.paper, color: D.C.ink, step: 9, lw: 2}); else { g.fillStyle = D.PLAYERS[i]; g.fillRect(...b); } }); for (const x of [w / 3, w * 2 / 3]) D.line(g, [[x, 0], [x, h]], {w: 4}); }},
            {k: 'limit', label: 'Les limites entre les parts', type: 'piece', choices: [['plein', 'Un trait épais'], ['double', 'Un trait double'], ['pointille', 'Un pointillé']], def: 'plein', group: 'forme', adv: true, look: true,
                sw: (D, g, v, w, h) => { const C = D.C, L = [[w / 2, 0], [w / 2, h]]; [0, 1].forEach(i => { g.fillStyle = D.PLAYERS[i]; g.fillRect(i * w / 2, 0, w / 2, h); }); if (v === 'double') { D.line(g, L, {w: 12}); D.line(g, L, {w: 4, color: C.paper}); } else if (v === 'pointille') { D.line(g, L, {w: 7, color: C.paper}); D.line(g, L, {w: 7, dash: [12, 12]}); } else D.line(g, L, {w: 6}); }},
            {k: 'fill', label: 'Les carrés libres', type: 'matter', choices: MOTIFS, def: 'uni', group: 'couleurs', adv: true, look: true},
            {k: 'names', label: 'Écrire les prénoms', type: 'check', def: true, group: 'textes', look: true},
            {k: 'kin', label: 'Les héritiers', type: 'radio', choices: [['arbre', 'Une fratrie de mon arbre', '✓ de vrais frères et sœurs, avec le nom du lieu-dit · ✗ le nombre d’héritiers est celui de la famille'], ['inv', 'Des prénoms inventés', '✓ toujours prêt · ✗ ce n’est pas ta famille'], ['mes', 'Les prénoms que j’écris', '✓ les enfants de la maison peuvent jouer leur propre rôle · ✗ il faut les écrire']], def: 'inv', group: 'donnees'},
            {k: 'who', label: 'La fratrie de…', type: 'person', group: 'donnees', when: c => c.kin === 'arbre', help: 'Un ancêtre, ou l’un de ses parents. Rien de choisi : une fratrie de ton arbre, au hasard.'},
            {k: 'list', label: 'Les prénoms, séparés par des virgules', type: 'text', max: 160, def: '', ph: 'Ex : Paul, Rose, Lou, Marc', group: 'donnees', when: c => c.kin === 'mes', help: 'Un prénom par héritier. S’il en manque, le programme en invente.'},
            HINTS,
            {k: 'shape', label: 'La forme du champ', type: 'radio', choices: [['r', 'Un rectangle'], ['l', 'Un champ en L'], ['eau', 'Au bord d’une rivière']], def: 'r', group: 'forme', adv: true},
            {k: 'need', label: 'Ce que chaque part doit contenir', type: 'select', choices: [['m', 'Une maison'], ['mp', 'Une maison et un puits'], ['mpa', 'Une maison, un puits et un arbre'], ['mpar', 'Une maison, un puits, un arbre et une ruche']], def: 'mpa', group: 'donnees', adv: true, help: 'Plus il y a de choses à réunir, plus l’énigme est serrée.'},
            {k: 'panc', label: 'Écrire le nom du champ', type: 'check', def: true, group: 'textes', adv: true, look: true},
            {k: 'place', label: 'Le nom du lieu-dit', type: 'text', max: 60, def: '', ph: 'Ex : Les Combes', group: 'textes', adv: true, help: 'Vide : le lieu-dit d’une parcelle de la famille, ou son village.'},
            {k: 'area', label: 'Écrire la surface de chaque part', type: 'check', def: false, group: 'textes', adv: true, look: true},
            {k: 'ares', label: 'Un carré vaut', type: 'range', min: 1, max: 50, step: 1, unit: 'ares', def: 4, group: 'textes', adv: true, look: true, when: c => !!c.area, help: 'Un are, c’est un carré de dix mètres de côté.'},
            {k: 'grow', label: 'Les carrés se remplissent un par un', type: 'check', def: true, group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'facile', name: 'Petit champ', hint: 'deux héritiers, une maison et un puits chacun', cfg: {heirs: 2, need: 'mp', shape: 'r', look: 'c'}},
            {k: 'fratrie', name: 'La vraie succession', hint: 'une fratrie de ton arbre, avec la surface de chaque part', cfg: {kin: 'arbre', look: 'c', area: true, shape: 'l'}},
            {k: 'eau', name: 'Au bord de l’eau', hint: 'cinq héritiers, le long d’une rivière', cfg: {heirs: 5, shape: 'eau', look: 'c'}},
            {k: 'grand', name: 'Le grand partage', hint: 'six héritiers, quatre choses à réunir, en noir et blanc', cfg: {heirs: 6, need: 'mpar', look: 'm'}},
        ],
        rules: c => `${li('Chaque héritier reçoit douze carrés d’un seul tenant : ils se touchent par un côté.', {m: 'Chaque part contient une seule maison.', mp: 'Chaque part contient une maison et un puits, pas plus.', mpa: 'Chaque part contient une maison, un puits et un arbre, pas plus.', mpar: 'Chaque part contient une maison, un puits, un arbre et une ruche, pas plus.'}[c.need] || 'Chaque part contient une maison, un puits et un arbre, pas plus.', 'Pars d’une maison et tire le doigt : les carrés que tu touches vont à cet héritier.', 'Tu peux aussi toucher une maison, puis un carré libre. Toucher un carré de la part choisie le rend.', 'Ce qui n’est plus relié à la maison redevient libre.')}
            ${h4('Qui gagne ?')}${p('Le champ est partagé quand toutes les parts sont justes. Il existe parfois plusieurs bons partages : tous sont acceptés.')}${p('Bloqué ? 💡 donne une part juste. 🏳 montre un partage entier, et la partie s’arrête là.')}`,
        prepare: async c => { if (c.kin !== 'arbre') return {fam: null}; const r = await heirs(c); return r.error ? r : {fam: {...r, sig: E('champ')().famSig(c)}}; },
        panel(s, c, v) { seen = v; const M = E('champ')(); return `<ul class="jt6-list">${s.names.map((name, i) => { const n = M.cells(s, i).length, ok = M.right(s, i); return `<li class="${ok ? 'is-ok' : ''}"><i class="jt6-dot jt6-c${i}${c.look === 'm' ? ' is-motif' : ''}" aria-hidden="true"></i><b>${esc(name)}</b> <span>${esc(n === 1 ? T('Un carré sur {total}', {total: 12}) : T('{n} carrés sur {total}', {n, total: 12}))}${ok ? ' ✓' : ''}</span></li>`; }).join('')}</ul>`; },
        onPanel(box, ctx) {
            const M = E('champ')(); hand(champ, box, ctx, {
                grab: (s, c, id) => { const i = /^c\d+$/.test(id) ? Number(id.slice(1)) : -1; return i >= 0 && s.own[i] >= 0 ? {v: s.own[i], at: i, L: []} : null; },
                move(h, q, s) { const to = M.at(s, q.x, q.y); if (to < 0 || to === h.at) return false; let x = h.at % s.W, y = Math.floor(h.at / s.W); const X = to % s.W, Y = Math.floor(to / s.W); while (x !== X || y !== Y) { if (Math.abs(X - x) >= Math.abs(Y - y)) x += Math.sign(X - x); else y += Math.sign(Y - y); h.L.push(y * s.W + x); } h.at = to; return true; },
                shown: (h, s) => M.paintTo(s, h.v, h.L), drop(h, s) { const cells = M.brush(s, h.v, h.L); return cells.length ? {v: h.v, cells, d: 1} : null; },
            });
        },
    };
    Z.register(champ);

    /* ═════ 📜 L'acte déchiré ═════ */
    /** largeur ÷ hauteur d'une image de la base (0 : on ne sait pas) */
    const ratioOf = src => new Promise(done => { let t = 0; try { const im = new Image(), end = v => { clearTimeout(t); done(v); }; t = setTimeout(() => done(0), 6000); im.onload = () => end(im.naturalHeight ? Math.round(im.naturalWidth / im.naturalHeight * 1000) / 1000 : 0); im.onerror = () => end(0); im.src = src; } catch (_) { done(0); } });
    /** une question tirée de la fiche d'une personne : ce qu'on lit d'habitude dans ce genre d'acte ; de fausses réponses vraisemblables, prises dans l'arbre */
    function ask(x, ok, doc, seed) {
        const R = L().rng(`${seed}:question`), all = [...ok.values()], name = full(x), out = [], some = (k, good) => { const s = [...new Set(all.map(k).filter(v => v && String(v).toLowerCase() !== String(good).toLowerCase()))]; return L().shuffle(s, R).slice(0, 2).map(String); }, year = y => { const a = 2 + Math.floor(R() * 7), b = 11 + Math.floor(R() * 12); return R() < .5 ? [y - a, y + b] : [y + a, y - b]; }, put = (t, good, bad) => { if (good && bad.length) out.push({t, v: {name}, a: [String(good), ...bad.map(String)]}); };
        const birth = () => { if (x.by) put('Quelle est l’année de naissance de {name} ?', x.by, year(x.by)); if (x.btown) put('Quel est le lieu de naissance de {name} ?', x.btown, some(y => y.btown, x.btown)); }, death = () => { if (x.dy) put('Quelle est l’année de décès de {name} ?', x.dy, year(x.dy)); }, job = () => { if (x.job) put('Quel était le métier de {name} ?', x.job, some(y => y.job, x.job)); };
        const d = String(doc || '').toLowerCase(); if (/naiss|bapt/.test(d)) birth(); else if (/d[ée]c[èe]s|s[ée]pult|inhum/.test(d)) { death(); job(); } else if (/maria/.test(d)) { job(); birth(); } if (!out.length) { birth(); job(); death(); } return out.length ? out[Math.floor(R() * out.length)] : null;
    }
    const acte = {
        key: 'acte', icon: '📜', label: '📜 L’acte déchiré', short: 'L’acte déchiré', title: 'L’acte déchiré', lot: 'jeux-trad6b', engine: E('acte'), eyebrow: 'ÉNIGME DE FAMILLE',
        desc: 'Un acte retrouvé en morceaux au fond d’une boîte. Remets les bouts à leur place, puis réponds à une question dont la réponse est dans le texte.',
        rulesHint: 'seul ou à deux, 3 à 10 minutes, dès 7 ans.', namePh: 'Ex : L’acte du grenier',
        hist: ['Une idée à nous, sur un acte inventé. Les vrais actes de naissance, de mariage et de décès sont tenus par les mairies en France depuis 1792.', {fr: 'État_civil', en: 'Civil_registration'}],
        players: {min: 1, max: 2, def: 1}, marks: false,
        fields: [
            {k: 'cut', label: SENS('Morceaux', 'pieces'), type: 'select', choices: [['2x3', '6, pour les petits'], ['3x4', '12'], ['4x5', '20'], ['5x7', '35, difficile']], def: '3x4', group: 'forme'},
            {k: 'act', label: 'L’acte', type: 'radio', choices: [['n', 'Naissance, 1842', 'un acte inventé'], ['m', 'Mariage, 1868', 'un acte inventé'], ['d', 'Décès, 1884', 'un acte inventé'], ['base', 'Un acte de ma base, au hasard', '✓ tes propres photos d’actes se déchirent toutes seules · ✗ il faut au moins un acte dans ta base'], ['moi', 'L’image que je choisis', '✓ n’importe quel document de la famille · ✗ une vieille écriture peut être dure à lire']], def: 'n', group: 'donnees'},
            {k: 'img', label: 'L’image à déchirer', type: 'media', group: 'donnees', when: c => c.act === 'moi'},
            {k: 'auto', label: 'L’image tirée au sort', type: 'media', group: 'donnees', adv: true, when: () => false},
            {k: 'who', label: 'La question porte sur…', type: 'person', group: 'donnees', when: c => c.act === 'moi' && c.ask === 'app', help: 'Le programme regarde sa fiche et pose une question : une année, un lieu, un métier. Personne de choisi : pas de question.'},
            {k: 'paper', label: 'La feuille', type: 'piece', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['gris', 'Grise']], def: 'blanc', group: 'couleurs', look: true, when: c => ['n', 'm', 'd'].includes(c.act),
                sw: (D, g, v, w, h) => { const C = D.C; D.box(g, w / 2 - 24, 8, 48, h - 16, {fill: {bleu: C.pale, gris: C.mid}[v] || C.paper, lw: 3, shadow: 5}); g.fillStyle = C.ink; g.fillRect(w / 2 - 24, 8, 48, 10); for (let i = 0; i < 4; i++) D.line(g, [[w / 2 - 17, 28 + i * 8], [w / 2 + (i === 3 ? 2 : 17), 28 + i * 8]], {w: 2.5}); }},
            {k: 'ghost', label: 'Montrer l’acte en filigrane', type: 'check', def: true, group: 'regles', look: true},
            HINTS,
            {k: 'tear', label: 'Les déchirures', type: 'piece', choices: [['large', 'À grands traits'], ['dents', 'En dents de scie']], def: 'large', group: 'forme', adv: true, look: true,
                sw: (D, g, v, w, h) => { const n = v === 'dents' ? 9 : 4, P = Array.from({length: n + 1}, (_, i) => [w / 2 + (i % 2 ? 1 : -1) * (v === 'dents' ? 5 : 9), i * h / n]), C = D.C; D.poly(g, [[0, 0], ...P, [0, h]]); g.fillStyle = C.pale; g.fill(); D.line(g, P, {w: 4}); }},
            {k: 'worn', label: 'Une page aux bords rongés', type: 'check', def: false, group: 'forme', adv: true, look: true},
            {k: 'gone', label: 'Morceaux perdus', type: 'select', choices: [['0', 'Aucun'], ['1', '1'], ['2', '2'], ['3', '3']], def: '0', group: 'forme', adv: true, when: c => c.cut !== '2x3', help: 'Ils manquent dans le bas de la page : la réponse reste lisible.'},
            {k: 'ink', label: 'L’encre', type: 'select', choices: [['noir', 'Noire'], ['bleu', 'Bleue']], def: 'noir', group: 'couleurs', adv: true, look: true, when: c => ['n', 'm', 'd'].includes(c.act)},
            {k: 'hand', label: 'L’écriture', type: 'piece', choices: [['droite', SENS('Droite', 'upright')], ['italique', 'Penchée']], def: 'droite', group: 'textes', adv: true, look: true, when: c => ['n', 'm', 'd'].includes(c.act),
                sw: (D, g, v, w, h) => { D.txt(g, 'Aa', w / 2, h / 2 + 2, 40, {w: v === 'italique' ? 'italic 600' : '600'}); }},
            {k: 'around', label: 'Autour de la page', type: 'matter', choices: MOTIFS.filter(x => ['uni', 'hachures', 'quadrille'].includes(x[0])).map(x => (x[0] === 'uni' ? ['uni', 'Rien'] : x)), def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'ask', label: 'La question', type: 'select', choices: [['app', 'Celle du programme'], ['moi', 'La mienne'], ['non', 'Pas de question']], def: 'app', group: 'donnees', adv: true},
            {k: 'q', label: 'Ma question', type: 'text', max: 160, def: '', ph: 'Ex : Quel était le métier du père ?', group: 'donnees', adv: true, when: c => c.ask === 'moi'},
            {k: 'a1', label: 'La bonne réponse', type: 'text', max: 60, def: '', ph: 'Ex : Maçon', group: 'donnees', adv: true, when: c => c.ask === 'moi'},
            {k: 'a2', label: 'Une mauvaise réponse', type: 'text', max: 60, def: '', ph: 'Ex : Meunier', group: 'donnees', adv: true, when: c => c.ask === 'moi'},
            {k: 'a3', label: 'Une autre mauvaise réponse', type: 'text', max: 60, def: '', ph: 'Ex : Facteur', group: 'donnees', adv: true, when: c => c.ask === 'moi'},
            {k: 'magnet', label: 'Un morceau proche de sa place s’aimante', type: 'check', def: true, group: 'mouvement', adv: true, look: true, help: 'Sinon, il faut le poser juste au bon endroit.'},
        ],
        ready: [
            {k: 'petits', name: 'Pour les petits', hint: '6 morceaux, avec l’acte en filigrane', cfg: {cut: '2x3', act: 'n', ghost: true, hand: 'droite', gone: '0'}},
            {k: 'grenier', name: 'La boîte du grenier', hint: 'un mariage de 1868, 20 morceaux, sans filigrane', cfg: {cut: '4x5', act: 'm', hand: 'italique', around: 'quadrille', ghost: false}},
            {k: 'feu', name: 'Sauvé du feu', hint: '35 morceaux, des bords rongés, deux morceaux perdus', cfg: {cut: '5x7', act: 'd', paper: 'gris', tear: 'dents', worn: true, gone: '2', ghost: false}},
            {k: 'famille', name: 'Un acte de la famille', hint: 'une photo d’acte de ta base, et une question sur l’ancêtre', cfg: {cut: '3x4', act: 'base', ask: 'app'}},
        ],
        rules: c => `${li('Les morceaux attendent sur les bords. Pose le doigt sur l’un d’eux et amène-le à sa place dans le cadre.', c.magnet === false ? 'Un morceau est placé quand il est juste au bon endroit.' : 'Dès qu’il est assez près de sa place, il se colle tout seul.', 'Tu peux aussi toucher un morceau, puis sa place dans le cadre.', c.ask !== 'non' && 'Quand l’acte est entier, réponds à la question : la réponse est écrite dans l’acte.', c.gone > 0 && c.cut !== '2x3' && 'Des morceaux sont perdus : il restera des trous dans le bas de la page.')}
            ${c.players?.length > 1 ? `${h4('À deux')}${li('Chacun à son tour place un morceau : un point s’il est à sa place. Sinon il revient au bord, et c’est à l’autre.', c.ask !== 'non' && 'La bonne réponse à la question vaut trois points.', 'À la fin, celui qui a le plus de points gagne.')}` : `${h4('Qui gagne ?')}${p('Tu gagnes quand l’acte est entier et que tu as trouvé la réponse.')}`}`,
        check: c => (c.act === 'moi' && !c.img ? 'Choisis l’image à déchirer dans les réglages, ou prends un acte inventé.' : c.ask === 'moi' && !(c.q.trim() && c.a1.trim() && (c.a2.trim() || c.a3.trim())) ? 'Écris ta question, la bonne réponse et au moins une mauvaise réponse.' : ''),
        async prepare(c) {
            const out = {quiz: null, ratio: 0, ratioOf: '', auto: null}; if (c.act !== 'moi' && c.act !== 'base') return out; const {data, ok} = await family(); let who = c.act === 'moi' ? ok.get(Number(c.who?.id)) : null, src = c.img?.src, doc = '';
            if (c.act === 'moi' && c.who && !who && c.ask === 'app') return {error: 'Cette personne ne peut pas servir au jeu : seulement des ancêtres décédés, jamais une fiche confidentielle.'};
            if (c.act === 'base') { // une image d'acte dont toutes les personnes sont décédées et non confidentielles
                const good = (data.media || []).filter(m => /acte|naiss|bapt|maria|d[ée]c[èe]s|s[ée]pult/i.test(`${m.doc || ''} ${m.title || ''}`) && /^media\/[^"'()\\\s]+$/.test(m.src || '') && (m.people || []).length && m.people.every(id => ok.has(Number(id)))), m = pickOne(good, `${c.seed}:acte`);
                if (!m) return {error: 'Aucune photo d’acte d’un ancêtre décédé dans ta base pour l’instant. Choisis un acte inventé, ou une image à toi.'}; out.auto = {id: Number(m.id), name: String(m.title || '').slice(0, 160), src: m.src}; src = m.src; doc = `${m.doc || ''} ${m.title || ''}`; who = ok.get(Number(m.people[0]));
            } else doc = c.img?.name || '';
            if (who && c.ask === 'app') out.quiz = ask(who, ok, doc, c.seed); out.ratio = await ratioOf(src); out.ratioOf = src || ''; return out;
        },
        panel(s, c, v) { seen = v; return ''; },
        onPanel(box, ctx) {
            const M = E('acte')(); hand(acte, box, ctx, {
                warm: true, grab(s, c, id, q) { if (s.phase || !/^[ps]\d+$/.test(id)) return null; const i = M.under(s, c, q.x, q.y); return i < 0 ? null : {i, x: s.x[i], y: s.y[i], ox: q.x - s.x[i], oy: q.y - s.y[i]}; },
                move(h, q) { h.x = q.x - h.ox; h.y = q.y - h.oy; return true; }, drop: (h, s, c) => M.drop(s, c, h.i, h.x, h.y),
                shown(h, s) { const z = {...s, x: s.x.slice(), y: s.y.slice(), lift: h.i}; z.x[h.i] = h.x; z.y[h.i] = h.y; return z; },
            });
        },
    };
    Z.register(acte);

    /* ═════ 🏘 L'énigme du village ═════ */
    /** n ancêtres qui ont vécu dans un même village, avec le plus de réponses toutes différentes (métier, village de naissance, année) */
    function neighbours(list, c, rand) {
        if (c.who !== 'arbre') return []; const n = Math.round(Number(c.n) || 4), M = E('village')(), by = new Map(), key = s => String(s || '').trim().toLowerCase(), add = (v, x) => { const k = key(v); if (!k) return; if (!by.has(k)) by.set(k, new Set()); by.get(k).add(x); }; if (!M) return [];
        for (const x of list) for (const v of new Set([x.btown, x.dtown, ...(x.homes || []).map(h => (typeof h === 'string' ? h : h?.town || h?.place || h?.name))])) add(v, x);
        const want = M.wanted(c); let best = null, top = -1;
        for (const set of L().shuffle([...by.values()].filter(s => s.size >= n), rand).slice(0, 40)) for (let k = 0; k < 24; k++) {
            const g = [], seen = new Set(); for (const x of L().shuffle([...set], rand)) { const f = key(x.first); if (g.length < n && !seen.has(f) && !(k < 16 && g.some(y => (x.job && key(y.job) === key(x.job)) || key(y.btown) === key(x.btown) || y.by === x.by))) { seen.add(f); g.push(x); } }
            if (g.length < n) continue; const F = M.facts(g, null), score = ['job', 'place', 'year'].filter(q => F[q] && want.includes(q)).length * 10 + g.filter(x => x.photo).length; if (score > top) { top = score; best = g; }
        }
        return best && top >= 10 ? best : [];
    }
    const struck = new Map(), wired = new WeakSet(); // les indices barrés, par partie : seulement pour la personne qui joue
    Z.register({
        key: 'village', icon: '🏘', label: '🏘 L’énigme du village', short: 'L’énigme du village', title: 'L’énigme du village', lot: 'jeux-trad6', engine: E('village'), eyebrow: 'ÉNIGME DE FAMILLE',
        desc: 'Des voisins, leurs métiers, leurs villages, leurs années de naissance. Lis les indices et touche les pancartes pour trouver qui est qui.',
        rulesHint: 'seul ou à deux, 5 à 15 minutes, dès 10 ans.', namePh: 'Ex : L’énigme d’Uzerche',
        hist: ['On trouve depuis longtemps ces énigmes de raisonnement dans les magazines de jeux. Les indices sont fabriqués par notre programme, avec une seule solution à chaque fois.', {fr: 'Intégramme', en: 'Logic_puzzle'}],
        players: {min: 1, max: 2, def: 1}, marks: false, people: c => (c.who === 'arbre' ? Number(c.n) || 4 : 0), pick: neighbours,
        fields: [
            {k: 'level', label: 'Difficulté', type: 'radio', choices: [['facile', 'Facile', 'quelques indices donnent une réponse directe'], ['difficile', 'Difficile', 'il faut croiser tous les indices']], def: 'facile', group: 'regles'},
            {k: 'who', label: 'Les voisins', type: 'radio', choices: [['arbre', 'Des ancêtres d’un même village', '✓ une énigme neuve à chaque fois, tirée de ton arbre · ✗ s’il n’y en a pas assez, le programme invente des voisins'], ['inv', 'Des voisins inventés', '✓ toujours prêt · ✗ ce n’est pas ta famille']], def: 'arbre', group: 'donnees'},
            HINTS,
            {k: 'n', label: 'Combien de voisins', type: 'select', choices: [['3', 'Trois'], ['4', 'Quatre'], ['5', 'Cinq']], def: '4', group: 'forme', adv: true},
            {k: 'view', label: 'Comment répondre', type: 'radio', choices: [['rue', 'La rue et ses pancartes', '✓ plus parlant pour les enfants · ✗ il faut retenir ce qui est impossible'], ['grille', 'Une grille à cocher', '✓ on barre ce qui est impossible · ✗ on ne voit plus les maisons']], def: 'rue', group: 'forme', adv: true},
            {k: 'wall', label: 'Les façades', type: 'piece', choices: [['couleur', 'De toutes les couleurs'], ['blanc', 'Blanches'], ['mur', 'En petits carreaux']], def: 'couleur', group: 'couleurs', adv: true, look: true, when: c => c.view !== 'grille',
                sw: (D, g, v, w, h) => [0, 1, 2].forEach(i => { const C = D.C, l = 10 + i * 32; D.box(g, l, 30, 28, 34, {lw: 3, fill: v === 'couleur' ? D.PLAYERS[i] : C.paper, ...(v === 'mur' ? {motif: 'quadrille', mc: C.mid, step: 9} : {})}); D.outline(g, q => { q.moveTo(l - 3, 30); q.lineTo(l + 14, 10); q.lineTo(l + 31, 30); q.closePath(); }, {lw: 3, fill: C.ink}); })},
            {k: 'shut', label: 'Les volets', type: 'piece', choices: [['varie', 'Tous différents'], ['bleu', 'Bleus'], ['vert', 'Verts'], ['rouge', 'Rouges']], def: 'varie', group: 'couleurs', adv: true, look: true, when: c => c.view !== 'grille',
                sw: (D, g, v, w, h) => { const C = D.C, n = {bleu: 3, vert: 2, rouge: 0}[v]; [0, 1].forEach(i => { const x = 30 + i * 52, f = D.PLAYERS[n ?? i + 5]; D.box(g, x - 11, 18, 22, 36, {lw: 3}); for (const d of [-1, 1]) D.box(g, x + d * 17 - 6, 18, 12, 36, {lw: 3, fill: f, motif: 'lignes', mc: C.line, step: 8}); }); }},
            {k: 'roof', label: 'Les toits', type: 'piece', choices: [['mixte', 'Tous différents'], ...MOTIFS], def: 'mixte', group: 'couleurs', adv: true, look: true, when: c => c.view !== 'grille',
                sw: (D, g, v, w, h) => { const C = D.C, one = (x, r, k) => D.outline(g, q => { q.moveTo(x - r, 58); q.lineTo(x, 58 - r * .92); q.lineTo(x + r, 58); q.closePath(); }, {lw: 4, fill: k === 'uni' ? C.ink : C.paper, motif: k, mc: C.ink, step: 9, box: [x - r, 0, 2 * r, 60]}); if (v === 'mixte') { one(31, 24, 'hachures'); one(81, 24, 'lignes'); } else one(w / 2, 46, v); }},
            {k: 'tale', label: 'Les indices', type: 'radio', choices: [['court', 'Courts'], ['conte', 'Racontés, comme une rumeur']], def: 'court', group: 'textes', adv: true, look: true},
            {k: 'kJob', label: 'Trouver les métiers', type: 'check', def: true, group: 'donnees', adv: true},
            {k: 'kPlace', label: 'Trouver les villages de naissance', type: 'check', def: true, group: 'donnees', adv: true},
            {k: 'kYear', label: 'Trouver les années de naissance', type: 'check', def: true, group: 'donnees', adv: true},
            {k: 'kThing', label: 'Trouver les objets', type: 'check', def: false, group: 'donnees', adv: true, help: 'Une lanterne, un violon, une montre… : les objets sont toujours inventés.'},
            {k: 'kKids', label: 'Trouver le nombre d’enfants', type: 'check', def: false, group: 'donnees', adv: true},
        ],
        ready: [
            {k: 'debut', name: 'Pour commencer', hint: 'trois voisins, deux choses à trouver', cfg: {n: '3', level: 'facile', kJob: true, kPlace: true, kYear: false, kThing: false, kKids: false, view: 'rue'}},
            {k: 'veillee', name: 'La veillée', hint: 'quatre voisins, des indices racontés', cfg: {n: '4', level: 'facile', wall: 'blanc', tale: 'conte', view: 'rue'}},
            {k: 'almanach', name: 'Comme dans l’almanach', hint: 'cinq voisins, une grille à cocher, difficile', cfg: {n: '5', level: 'difficile', view: 'grille', kThing: true}},
        ],
        rules: c => `${li('Chaque voisin a une réponse à lui dans chaque liste : personne n’a la même que son voisin.', 'Lis les indices sous le plateau. « Vient de » veut dire : le village où cette personne est née. Touche un indice pour le barrer quand il ne sert plus.', c.players?.length > 1 ? 'Chacun à son tour choisit une pancarte et propose une réponse. Juste : un point, et elle reste. Faux : c’est à l’autre.' : c.view === 'grille' ? 'Touche une case une fois pour une croix (non), une deuxième fois pour une coche (oui).' : 'Touche une pancarte pour faire défiler les réponses possibles.', c.players?.length > 1 ? 'Quand toutes les pancartes sont trouvées, celui qui a le plus de points gagne.' : 'Quand tu penses avoir trouvé, touche « ✓ Vérifier ».')}
            ${p('Il n’y a qu’une seule solution : le programme l’a vérifié. Bloqué ? 💡 pose une pancarte juste. 🏳 montre toute la solution, et la partie s’arrête là.')}`,
        /** combien d'enfants a eus chacun ; un enfant confidentiel (ou inconnu) dans la famille : on n'en dit rien (nombre négatif, le moteur ne s'en sert pas) */
        async prepare(c, people) {
            const ids = new Set((people || []).map(x => Number(x.id))); if (!ids.size || !c.kKids) return {kids: null}; const data = await tree(), kids = {}, open = new Set((data?.persons || []).filter(x => !x.priv).map(x => Number(x.id)));
            for (const f of data?.families || []) for (const id of [f.a, f.b]) if (ids.has(Number(id))) kids[id] = (kids[id] || 0) + ((f.c || []).every(k => open.has(Number(k))) ? (f.c || []).length : -999); return {kids};
        },
        panel(s, c) { const M = E('village')(), off = struck.get(c.seed) || new Set(); return `<h4 class="jt6-h">${esc(T('Les indices'))}</h4><ol class="jt6-clues">${s.clues.map((q, i) => { const [t, v] = M.phrase(s, q); return `<li><label><input type="checkbox" name="jt6-c${i}" data-jt6-clue="${i}"${off.has(i) ? ' checked' : ''}><span>${c.tale === 'conte' ? `<em>${esc(T(M.told(s, i)))}</em> ` : ''}${esc(T(t, v))}</span></label></li>`; }).join('')}</ol>${s.real ? '' : `<p class="muted jf-small">${esc(T('Ces voisins sont inventés.'))}</p>`}`; },
        onPanel(box, ctx) { box.dataset.jt6Seed = ctx.c.seed; if (wired.has(box)) return; wired.add(box); box.addEventListener('change', e => { const t = e.target; if (t?.dataset?.jt6Clue == null) return; const k = box.dataset.jt6Seed, set = struck.get(k) || new Set(); if (t.checked) set.add(Number(t.dataset.jt6Clue)); else set.delete(Number(t.dataset.jt6Clue)); struck.set(k, set); }, {signal: ctx.signal}); },
    });

    /* ═════ 🎒 La tournée du colporteur ═════ */
    const mapFile = async f => { try { const r = await fetch(`assets/data/geo/${f}`, {credentials: 'same-origin'}); return r.ok ? (await r.json()).topo || null : null; } catch (_) { return null; } };
    /** les villages où sont nés les ancêtres permis, avec leur place sur la carte : [nom, latitude, longitude, qui y est né] */
    async function birthplaces() {
        const [{ok}, a] = await Promise.all([family(), api('anim_people')]), by = new Map(); for (const q of a?.people || []) { const x = ok.get(Number(q.id)), pl = a.places?.[q.bp]; if (!x || !pl || pl[1] == null || pl[2] == null) continue; const name = String(pl[0] || '').split(/[,(]/)[0].trim(); if (!name) continue; const k = `${name.toLowerCase()}|${Math.round(pl[1] * 20)}|${Math.round(pl[2] * 20)}`; if (!by.has(k)) by.set(k, {n: name.slice(0, 40), la: Math.round(pl[1] * 1e4) / 1e4, lo: Math.round(pl[2] * 1e4) / 1e4, who: []}); by.get(k).who.push(full(x)); }
        return [...by.values()].map(o => [o.n, o.la, o.lo, o.who.slice(0, 3).join(', ')]);
    }
    Z.register({
        key: 'colporteur', icon: '🎒', label: '🎒 La tournée du colporteur', short: 'La tournée du colporteur', title: 'La tournée du colporteur', lot: 'jeux-trad6', engine: E('colporteur'), eyebrow: 'ÉNIGME DE FAMILLE',
        desc: 'Pars d’une ville, passe une fois par toutes les autres et reviens. Trouve le chemin le plus court : la meilleure tournée est calculée, tu vois de combien tu t’en approches.',
        rulesHint: 'seul, 2 à 10 minutes, dès 9 ans, pour ceux qui aiment les cartes.', namePh: 'Ex : La tournée de Pierre MAZAUD',
        hist: ['C’est un vieux problème de marchand : un manuel allemand de 1832 en parlait déjà. Les distances sont à vol d’oiseau.', {fr: 'Problème_du_voyageur_de_commerce', en: 'Travelling_salesman_problem'}],
        players: {min: 1, max: 1, def: 1}, phones: false, marks: false,
        fields: [
            {k: 'n', label: 'Villes', type: 'range', min: 5, max: 13, step: 1, def: 9, group: 'regles'},
            {k: 'src', label: 'Où voyager', type: 'radio', choices: [['arbre', 'Les villages de ma famille', '✓ on apprend où sont les villages où tes ancêtres sont nés, partout dans le monde · ✗ il faut des lieux placés sur la carte'], ['region', 'Limousin, Quercy et Auvergne', 'les villes d’une vieille région de colporteurs'], ['pays', 'Un pays'], ['monde', 'Le monde entier']], def: 'arbre', group: 'donnees'},
            {k: 'country', label: 'Le pays', type: 'select', choices: [['FR', 'France'], ['BE', 'Belgique'], ['CH', 'Suisse'], ['ES', 'Espagne'], ['PT', 'Portugal'], ['IT', 'Italie'], ['DE', 'Allemagne'], ['NL', 'Pays-Bas'], ['PL', 'Pologne'], ['GB', 'Royaume-Uni'], ['IE', 'Irlande'], ['US', 'États-Unis'], ['CA', 'Canada'], ['BR', 'Brésil']], def: 'FR', group: 'donnees', when: c => c.src === 'pays'},
            {k: 'go', label: 'Je voyage', type: 'piece', choices: [['pied', 'À pied, 30 km par jour'], ['mule', 'Avec une mule, 45 km par jour'], ['dil', 'En diligence, 70 km par jour']], def: 'pied', group: 'regles', look: true,
                sw: (D, g, v) => { const C = D.C, R = D.PLAYERS[0], B = (l, f = C.ink, lw = 1) => l.forEach(([x, y, w, h]) => D.box(g, x, y, w, h, {fill: f, lw})); if (v === 'pied') { D.pawn(g, 58, 42, 18, {color: R, ring: true}); B([[34, 18, 18, 18]], C.paper, 3); } else if (v === 'mule') { B([[32, 44, 5, 18], [42, 44, 5, 18], [58, 44, 5, 18], [68, 44, 5, 18], [28, 28, 48, 20], [68, 12, 12, 26], [70, 10, 22, 12], [71, 3, 4, 9], [79, 3, 4, 9]]); B([[40, 12, 18, 18]], C.paper, 3); } else { B([[18, 16, 60, 32]], R, 3); B([[24, 22, 12, 12], [42, 22, 12, 12], [60, 22, 12, 12]], C.paper, 2); B([[78, 32, 14, 16]]); for (const x of [34, 74]) D.outline(g, q => q.arc(x, 54, 9, 0, 7), {lw: 4}); } }},
            {k: 'map', label: 'La carte', type: 'piece', choices: [['couleur', 'L’eau en bleu pâle'], ['trait', 'Au trait'], ['pointille', 'En pointillés']], def: 'couleur', group: 'fond', look: true,
                sw: (D, g, v, w, h) => { const C = D.C, P = [[0, 20], [22, 12], [40, 24], [62, 18], [78, 34], [70, 52], [84, 72], [0, 72]]; g.fillStyle = v === 'trait' ? C.paper : C.pale; g.fillRect(0, 0, w, h); D.poly(g, P); g.fillStyle = C.paper; g.fill(); D.line(g, P.slice(0, 7), {w: 4, dash: v === 'pointille' ? [7, 6] : null}); D.box(g, 26, 38, 14, 14, {lw: 3}); }},
            {k: 'km', label: 'Écrire les distances', type: 'check', def: true, group: 'textes', look: true},
            {k: 'names', label: 'Écrire le nom des villes', type: 'check', def: true, group: 'textes', adv: true, look: true},
            {k: 'days', label: 'Écrire le jour d’arrivée dans chaque ville', type: 'check', def: false, group: 'textes', adv: true, look: true, help: 'Les jours de marche dépendent de la façon de voyager.'},
            {k: 'trail', label: 'Le chemin', type: 'piece', choices: [['droit', 'Un trait droit'], ['sinueux', 'Un chemin sinueux'], ['pointille', 'Un pointillé']], def: 'droit', group: 'forme', adv: true, look: true,
                sw: (D, g, v, w, h) => { const C = D.C, L = v === 'sinueux' ? Array.from({length: 25}, (_, i) => [18 + i * 76 / 24, 50 - i * 28 / 24 + Math.sin(i / 24 * 9) * 9]) : [[18, 50], [94, 22]]; D.line(g, L, {w: 7, color: C.blue, dash: v === 'pointille' ? [12, 8] : null}); for (const [x, y] of [[18, 50], [94, 22]]) D.box(g, x - 9, y - 9, 18, 18, {lw: 3.5}); }},
            {k: 'earth', label: 'La couleur de la terre', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'water', label: 'La couleur de l’eau', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'path', label: 'La couleur du chemin', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'walk', label: 'Le colporteur marche sur la carte', type: 'check', def: true, group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'debut', name: 'Pour commencer', hint: 'six villes, les distances écrites', cfg: {n: 6, src: 'region', map: 'couleur', km: true}},
            {k: 'famille', name: 'Les villages de la famille', hint: 'neuf villages où tes ancêtres sont nés', cfg: {n: 9, src: 'arbre', map: 'couleur', go: 'mule'}},
            {k: 'monde', name: 'Le tour du monde', hint: 'dix villes du monde entier, en diligence', cfg: {n: 10, src: 'monde', go: 'dil', map: 'couleur'}},
            {k: 'expert', name: 'Le vieux colporteur', hint: 'treize villes de France, sans les distances', cfg: {n: 13, src: 'pays', country: 'FR', map: 'trait', km: false, trail: 'sinueux'}},
        ],
        rules: () => `${li('Touche une ville : c’est ton départ. Touche ensuite les autres villes, une par une, dans l’ordre de ton voyage.', 'Quand tu es passé partout, le colporteur rentre tout seul à la ville de départ.', 'Touche la dernière ville pour l’enlever, ou une ville d’avant pour reprendre le voyage à partir d’elle. Tu peux essayer autant de fois que tu veux.', 'Les distances sont à vol d’oiseau : la ligne droite, sans les virages.')}
            ${h4('Qui gagne ?')}${p('Tu gagnes quand ta tournée est la plus courte possible. Sinon, le jeu dit de combien elle est plus longue. « 🏁 La meilleure tournée » montre la réponse et finit la partie.')}`,
        async prepare(c) {
            const M = E('colporteur')(); if (!M) return {prep: null}; const R = L().rng(`${c.seed}:tournee`), P = M.plan(c, c.src === 'arbre' ? await birthplaces().catch(() => []) : [], R), far = M.wide(P.P), out = {...P, geo: []}, world = c.src === 'monde' || (c.src === 'arbre' && !P.none) || c.src === 'pays';
            try { if (world) { const t = await mapFile(far > 9000 ? 'monde-110m.json' : 'monde-50m.json'); if (t) out.geo = M.outline(t, P.P, c.src === 'pays' ? c.country : ''); } if (far < 520 && (c.src === 'region' || c.src === 'arbre')) { const t = await mapFile('fr-departements.json'); if (t) out.geo.push(...M.outline(t, P.P, '', true)); } } catch (e) { console.error(e); } return {prep: out};
        },
        panel(s, c) {
            const M = E('colporteur')(), t = M.time(s, c), kin = s.v.map((x, i) => (x[3] ? [M.name(s, i), x[3]] : null)).filter(Boolean);
            return `${t ? `<p class="jt6-days">${esc(T(...[].concat(t)))}</p>` : ''}${kin.length ? `<h4 class="jt6-h">${esc(T('Qui est né dans ces villages ?'))}</h4><ul class="jt6-kin">${kin.map(([n, w]) => `<li><b>${esc(n)}</b> <span>${esc(w)}</span></li>`).join('')}</ul>` : ''}${s.none ? `<p class="muted jf-small">${esc(T('Aucun village de naissance de ton arbre n’est placé sur la carte pour l’instant : voici les villes d’une région.'))}</p>` : ''}`;
        },
    });


    /* ═════ 🪜 L'échelle de mots ═════ */
    /** des échelles toutes faites dans chaque langue (bas>haut, avec leurs accents) : de 3 à 9 pas, vérifiées par les essais */
    const LADDERS = {
        fr: 'père>fils loup>lune mari>noce pont>rive port>mari acte>lire cave>toit dame>roue vent>mule four>pain bois>sole mer>sel coq>nid vie>roi route>ferme livre>table vache>poule lapin>sabot',
        en: 'head>tail cold>warm wolf>lamb boat>king moon>star wood>fire barn>road hand>foot rose>seed cat>dog pig>sty hen>fox black>white wheat>bread grass>green',
        es: 'gato>lobo casa>lago vino>copa toro>vaca mano>dedo seda>lana nido>rama luna>nube hijo>boda pino>hoja sol>mar rey>oro uva>ajo perro>tigre campo>trigo playa>arena libro>papel',
        de: 'hund>wolf haus>dorf brot>wein mond>wind baum>wald gold>ring boot>land gans>ente feld>korn herz>hand kuh>hof tag>uhr hut>rad katze>vogel sonne>regen vater>onkel blume>wiese',
        it: 'pane>vino cane>lupo casa>nido sole>luna mare>lago filo>lana nave>muro sale>pepe rosa>seta ape>oro oca>uva tre>sei gatto>mucca madre>nonno notte>sogno porta>tetto fiume>ponte',
        pt: 'lobo>vaca bolo>sopa mesa>copo neve>fogo nave>vela dedo>mapa boca>pele rato>casa mar>sol pão>chá lua>céu ovo>asa vinho>leite noite>tarde areia>praia campo>trigo',
        nl: 'hond>haan melk>wijn maan>zand brug>dorp hand>voet muis>kaas deur>raam veld>boer gans>eend kat>vos kop>pan bloem>plant water>regen brood>bloem tafel>wagen plant>zwart',
        pl: 'lipa>góra zima>lato ryba>woda stół>okno noga>ręka dach>lipa brat>żona pies>ptak kot>las rok>mur lis>kot krowa>trawa burza>wiatr drzwi>szafa lampa>sarna',
    };
    const uiLang = () => { const l = window.LCNDA_I18N?.lang || 'fr'; return LADDERS[l] ? l : 'en'; }, wordLang = c => (LADDERS[c.lang] ? c.lang : uiLang()), rung = w => w.toLocaleUpperCase('fr-FR').replace('>', ' → ');
    const typed = new Map(), ladderCtx = new WeakMap(); // le mot en train d'être écrit, par partie ; la partie que montre chaque panneau
    Z.register({
        key: 'echellemots', icon: '🪜', label: '🪜 L’échelle de mots', short: 'L’échelle de mots', title: 'L’échelle de mots', lot: 'jeux-trad6b', engine: E('echellemots'), eyebrow: 'JEU DE MOTS',
        desc: 'Monte d’un mot à l’autre en changeant une seule lettre à chaque barreau. Chaque barreau doit être un vrai mot.',
        rulesHint: 'seul ou à deux, 3 minutes, dès 8 ans.', namePh: 'Ex : De Jean à Rose',
        hist: ['Lewis Carroll, l’auteur d’« Alice », a inventé ce jeu en 1877. Il est mort en 1898.', {fr: 'Lewis_Carroll', en: 'Word_ladder'}],
        players: {min: 1, max: 2, def: 1}, marks: false, people: c => (c.src === 'arbre' ? 2 : 0), pick: (list, c, rand) => E('echellemots')()?.relatives(list, {...c, lg: uiLang()}, rand) || [],
        fields: [
            {k: 'src', label: 'Les deux mots', type: 'radio', choices: [['liste', 'Une échelle toute faite', '✓ deux mots qui vont ensemble, et un chemin sûr · ✗ la liste est courte'], ['hasard', 'Deux mots au hasard', '✓ des milliers d’échelles possibles · ✗ certains mots du dictionnaire sont rares'], ['mots', 'Tes deux mots', '✓ tu choisis le départ et l’arrivée · ✗ certains mots n’ont pas de chemin entre eux'], ['arbre', 'Deux mots de ta famille', '✓ le départ et l’arrivée viennent de ton arbre · ✗ il faut deux mots courts, de la même longueur']], def: 'liste', group: 'donnees'},
            ...Object.entries(LADDERS).map(([lg, t]) => ({k: `pair_${lg}`, label: 'L’échelle', type: 'select', choices: t.split(' ').map(w => [w, rung(w)]), def: t.split(' ')[0], group: 'donnees', when: c => c.src === 'liste' && wordLang(c) === lg})),
            {k: 'wa', label: 'Le mot du bas', type: 'text', max: 8, def: '', ph: 'Ex : loup', group: 'donnees', when: c => c.src === 'mots'},
            {k: 'wb', label: 'Le mot du haut', type: 'text', max: 8, def: '', ph: 'Ex : lune', help: 'Deux mots de la même longueur, de 3 à 5 lettres.', group: 'donnees', when: c => c.src === 'mots'},
            {k: 'kin', label: 'Les mots de ta famille', type: 'radio', choices: [['pre', 'Deux prénoms'], ['met', 'Deux métiers'], ['vil', 'Deux villages de naissance']], def: 'pre', help: 'S’il n’y en a pas deux qui se rejoignent, un mot du dictionnaire complète.', group: 'donnees', when: c => c.src === 'arbre'},
            HINTS,
            {k: 'form', label: 'La forme', type: 'piece', choices: [['echelle', 'Une échelle'], ['escalier', 'Un escalier'], ['branche', 'Les branches d’un arbre']], def: 'echelle', group: 'forme', look: true,
                sw: (D, g, v) => { const B = (x, y, w, h, fill = D.C.ink, lw = 0) => D.box(g, x, y, w, h, {fill, lw}), W = (x, y) => { B(x, y, 38, 13, D.C.paper, 2.5); for (const k of [12.7, 25.3]) D.line(g, [[x + k, y], [x + k, y + 13]], {w: 1.5}); }; if (v === 'escalier') for (let i = 0; i < 4; i++) W(16 + i * 14, 54 - i * 15); else if (v === 'branche') { B(53, 4, 6, 66); for (let i = 0; i < 4; i++) { B(i % 2 ? 58 : 46, 58 - i * 14, 8, 4); W(i % 2 ? 66 : 8, 54 - i * 14); } } else { for (const x of [24, 82]) B(x, 3, 6, 66); for (let i = 0; i < 3; i++) { B(28, 53 - i * 21, 56, 4); W(37, 49 - i * 21); } } }},
            {k: 'board', label: 'Les cases', type: 'piece', choices: [['blanc', 'Comme la page'], ['bleu', 'Bleu pâle'], ['noir', 'Noires'], ['mien', 'Ma couleur']], def: 'blanc', group: 'couleurs', look: true,
                sw: (D, g, v) => { const C = D.C, f = {blanc: C.paper, bleu: C.pale, noir: C.black, mien: D.PLAYERS[1]}[v]; ['A', 'B'].forEach((l, i) => { D.box(g, 14 + i * 42, 15, 42, 42, {fill: i ? C.blue : f, lw: 3}); D.txt(g, l, 35 + i * 42, 37, 30, {c: D.ink(i ? C.blue : f)}); }); }},
            {k: 'boardc', label: 'La couleur des cases', type: 'color', def: '#f2c230', group: 'couleurs', look: true, when: c => c.board === 'mien'},
            {k: 'ink', label: 'La couleur des lettres', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'mark', label: 'La couleur de la lettre changée', type: 'color', def: '', group: 'couleurs', adv: true, look: true},
            {k: 'around', label: 'Autour de l’échelle', type: 'matter', choices: MOTIFS.filter(x => ['uni', 'hachures', 'quadrille'].includes(x[0])).map(x => (x[0] === 'uni' ? ['uni', 'Rien'] : x)), def: 'uni', group: 'fond', adv: true, look: true},
            {k: 'len', label: 'La longueur des mots', type: 'select', choices: [['3', 'Trois lettres'], ['4', 'Quatre lettres'], ['5', 'Cinq lettres']], def: '4', group: 'textes', adv: true, when: c => c.src === 'hasard' || c.src === 'arbre'},
            {k: 'acc', label: 'Écrire avec les accents', type: 'check', def: false, help: 'Avec les accents, É et E sont deux lettres différentes.', group: 'textes', adv: true},
            {k: 'lang', label: 'Le dictionnaire', type: 'select', choices: [['auto', 'La langue de l’app'], ...Object.keys(LADDERS).map(l => [l, (window.LCNDA_I18N?.LANGS || []).find(x => x.code === l)?.name || l])], def: 'auto', group: 'donnees', adv: true, help: 'Pas encore de dictionnaire dans ta langue ? Les mots sont en anglais.'},
            {k: 'moves', label: 'Le barreau se pose en bougeant', type: 'check', def: true, group: 'mouvement', adv: true, look: true},
        ],
        ready: [
            {k: 'debut', name: 'Pour commencer', hint: 'trois lettres, autant de conseils qu’on veut', cfg: {src: 'hasard', len: '3', hints: '99', acc: false}},
            {k: 'carroll', name: 'Comme en 1877', hint: 'une échelle toute faite, sans conseil', cfg: {src: 'liste', hints: '0', form: 'echelle', board: 'blanc'}},
            {k: 'famille', name: 'Deux prénoms de ta famille', hint: 'le départ et l’arrivée sont des ancêtres', cfg: {src: 'arbre', kin: 'pre', form: 'branche'}},
            {k: 'grand', name: 'Le grand escalier', hint: 'cinq lettres, au hasard, sur des cases noires', cfg: {src: 'hasard', len: '5', board: 'noir', form: 'escalier'}},
        ],
        clean: c => { c.lg = uiLang(); return c; },
        check: c => (c.src === 'mots' ? E('echellemots')()?.wrong({...c, lg: uiLang()}) || null : null),
        prepare: async () => ({lg: uiLang()}), // la langue de l'app au début de la partie : la revoir plus tard dans une autre langue ne change pas les mots
        rules: c => `${li('Pars du mot du bas et monte jusqu’au mot du haut. À chaque barreau, change une seule lettre : il faut que ce soit un vrai mot.', 'Écris le mot sous le plateau et touche « Poser ». Tu peux aussi toucher une lettre du dernier mot, puis la nouvelle lettre.', c.acc ? 'Les accents comptent : É et E sont deux lettres différentes.' : 'On écrit sans accents : É devient E.', 'Un mot ne sert qu’une fois sur la même échelle.', c.players?.length > 1 ? 'Chacun pose un barreau à son tour. Un mot qui rapproche du but vaut un point, le mot du haut en vaut trois.' : '')}
            ${h4('Qui gagne ?')}${p(c.players?.length > 1 ? 'La partie finit au mot du haut. Celui qui a le plus de points gagne.' : 'Tu gagnes en arrivant au mot du haut. Le plus fort, c’est d’y arriver par le chemin le plus court.')}${p('L’échelle est pleine quand elle a {n} pas de plus que la plus courte : la partie s’arrête là. Elle s’arrête aussi quand plus aucun mot n’est possible.', {n: 8})}
            ${p(c.players?.length > 1 ? '💡 pose un barreau d’un plus court chemin, sans donner de point.' : '💡 pose un barreau d’un plus court chemin. 🏳 montre une échelle entière, et la partie s’arrête là.')}`,
        panel(s, c) {
            const M = E('echellemots')(), up = M.up, line = l => l.map(up).join(' → '), KIN = {pre: '{mot} : le prénom de {name}', met: '{mot} : le métier de {name}', vil: '{mot} : le village de naissance de {name}'}, kin = (s.kin || []).map((name, i) => (name ? [KIN[c.kin] || KIN.pre, {mot: up(i ? s.b : s.a), name}] : null)).filter(Boolean);
            const short = s.over && !s.duo && (s.end !== 'top' || s.L.length - 1 > s.min) ? s.sol || M.path(s.lg, s.acc, s.a, s.b) : null;
            return `${s.over ? '' : `<form class="jt6-mot" data-jt6-mot><label>${esc(T('Le mot du barreau suivant'))}<input name="jt6-mot" lang="${esc(s.lg)}" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(typed.get(c.seed) || '')}"></label><button type="submit" class="button" data-jt-keep="jt6-poser">${esc(T('Poser'))}</button></form>`}
                ${s.L.length > 1 ? `<h4 class="jt6-h">${esc(T('Ton échelle'))}</h4><p class="jt6-lad" lang="${esc(s.lg)}" data-i18n-off>${esc(line(s.L))}</p>` : ''}${short ? `<h4 class="jt6-h">${esc(T('Une échelle plus courte'))}</h4><p class="jt6-lad" lang="${esc(s.lg)}" data-i18n-off>${esc(line(short))}</p>` : ''}
                ${kin.length ? `<ul class="jt6-kin">${kin.map(x => `<li>${esc(T(...x))}</li>`).join('')}</ul>` : ''}${s.kin && kin.length < 2 ? `<p class="muted jf-small">${esc(T(kin.length ? 'L’autre mot vient du dictionnaire.' : 'Ton arbre n’a pas deux mots courts qui se rejoignent : voici deux mots du dictionnaire.'))}</p>` : ''}`;
        },
        onPanel(box, ctx) {
            const was = ladderCtx.has(box); ladderCtx.set(box, ctx); if (ctx.off) box.querySelector('[data-jt6-mot]')?.querySelectorAll('input,button').forEach(x => { x.disabled = true; }); if (was) return; const opt = {signal: ctx.signal};
            box.addEventListener('input', e => { if (e.target.name === 'jt6-mot') typed.set(ladderCtx.get(box).c.seed, e.target.value); }, opt);
            box.addEventListener('submit', e => { const f = e.target.closest?.('[data-jt6-mot]'); if (!f) return; e.preventDefault(); const x = ladderCtx.get(box); if (x.off) return; const r = E('echellemots')().read(x.s, f.querySelector('input').value); if (r.move) { typed.delete(x.c.seed); x.move(r.move); } else x.note(r.say); }, opt);
        },
    });
})();
