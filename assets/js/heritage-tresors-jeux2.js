/**
 * ✨ Trésors — jeux et maison (lot C). Ce qui existait déjà est réutilisé, pas refait :
 *  - 🕵️ Le Qui est-ce ? de la famille : la porte d'entrée du « Qui est-ce ? des ancêtres » des Jeux de la famille
 *    (app-jeu-quiestce.js, logique app-jeu-famille-logique.js) — un aperçu des portraits et des questions tirées de l'arbre,
 *    puis la partie contre l'app ; les questions « D'après l'arbre, a-t-elle vécu à … ? » viennent des résidences.
 *  - 🗺️ Le mémory des lieux : le « Memory des portraits » (app-jeu-memory.js) en paires personne ↔ village ou lieu de vie,
 *    trois niveaux, et le meilleur score gardé (genealogie-jeux-memory-records).
 *  - 🎱 Le loto des prénoms : des grilles différentes, remplies avec les prénoms de la famille, à imprimer (⤓ PDF), et le tirage à l'écran.
 *  - 🏺 L'inventaire des objets de famille : une vue « mémoire » des Objets de famille (Listes, tables family_objects et
 *    family_object_transfers) avec la chaîne des propriétaires des actes (Héritages et successions, succession_chain) ;
 *    « à qui il ira » est un élément des trésors (tresor_items, sorte object_to). Lien dans les deux sens avec la liste.
 *  - 🏠 La maison de famille : une maison de l'outil Maison (table houses : plan, habitants, époques) à travers le temps —
 *    la frise de qui y a vécu (habitants de la maison, résidences et événements des fiches au même lieu), ses photos
 *    (images de lieux), ses parcelles du cadastre, et les liens vers la carte, les vieux plans, Remonter le temps (IGN) et Mérimée (POP).
 * Mode consultation (body.is-kiosk, LCNDA_GUEST) : rien n'est écrit, aucun bouton pour modifier.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    const A = () => window.LCNDA_APP;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const ro = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const fold = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const goList = type => { A().state.listType = type; A().setModule('listes'); };
    const JL = () => window.LCNDA_JEUX_LOGIQUE;
    /** les jeux de la famille sont chargés à la demande (app-a-la-demande.js, groupe « jeux ») */
    const loadGames = async () => { const LZ = window.LCNDA_LAZY; if (LZ && !LZ.ready('jeux')) await LZ.load('jeux'); return !!JL(); };
    const play = (key, cfg) => (window.LCNDA_PARTS?.openFamilyGame ? window.LCNDA_PARTS.openFamilyGame(key, cfg) : A().setModule('jeu'));
    const avatar = (p, size = 64) => (window.LCNDA_UI?.avatar ? window.LCNDA_UI.avatar({id: p.id, first_name: p.first, last_name: p.last, gender: p.g === 'm' || p.gender === 'male' ? 'male' : p.g === 'f' || p.gender === 'female' ? 'female' : '', photo: p.photo || (p.portrait ? `media/${encodeURIComponent(p.portrait)}` : ''), name: p.name}, size, {noSosa: true}) : '');

    /* Le style (bords noirs 2px, coins carrés, ombre bleue décalée), posé une fois */
    const CSS = `.h-tr2-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:8px}
.h-tr2-face{display:grid;justify-items:center;gap:4px;padding:10px 12px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);text-align:center;font-size:12px;min-width:0}
.h-tr2-face b{overflow-wrap:anywhere}
.h-tr2-box{padding:16px 20px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small);min-width:0}
.h-tr2-box h3{margin:0 0 8px}
.h-tr2-seg{display:flex;flex-wrap:wrap;gap:6px}
.h-tr2-seg button{font:inherit;padding:6px 12px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;cursor:pointer}
.h-tr2-seg button[aria-pressed="true"]{background:var(--blue,#2a7de1);color:var(--on-blue,#fff);box-shadow:var(--shadow-small)}
.h-tr2-qs{margin:0;padding-left:20px}.h-tr2-qs li{margin:3px 0}
.h-tr2-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:14px}
.h-tr2-loto{border-collapse:collapse;width:100%;table-layout:fixed}
.h-tr2-loto td{border:2px solid var(--ink,#111);padding:6px 2px;text-align:center;font-weight:700;font-size:14px;overflow-wrap:break-word;hyphens:auto;height:42px}
.h-tr2-loto td.is-on{background:var(--blue,#2a7de1);color:var(--on-blue,#fff)}
.h-tr2-card{border:2px solid var(--ink,#111);padding:10px 12px;background:var(--card-bg,#fff);box-shadow:var(--shadow-small);min-width:0}
.h-tr2-card header{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px;font-size:13px}
.h-tr2-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:14px}
.h-tr2-draw{display:grid;gap:10px;justify-items:center;text-align:center;padding:16px 20px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small)}
.h-tr2-draw:fullscreen{align-content:center;background:#0d1a33;color:#fff}
.h-tr2-ball{font-size:clamp(30px,7vw,72px);font-weight:800;font-family:Georgia,serif;line-height:1.1;overflow-wrap:anywhere;max-width:100%}
.h-tr2-chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.h-tr2-chip{padding:2px 8px;border:2px solid var(--ink,#111);font-size:13px}
.h-tr2-obj{display:grid;grid-template-columns:120px 1fr;gap:14px;padding:16px 20px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small);min-width:0}
.h-tr2-obj img{width:120px;height:120px;object-fit:cover;border:2px solid var(--ink,#111)}
.h-tr2-obj .h-tr2-noimg{width:120px;height:120px;display:grid;place-items:center;font-size:44px;border:2px dashed var(--ink,#111)}
.h-tr2-obj h3{margin:0 0 4px;overflow-wrap:anywhere}.h-tr2-obj dl{display:grid;grid-template-columns:max-content 1fr;gap:3px 10px;margin:8px 0}.h-tr2-obj dt{font-weight:700}.h-tr2-obj dd{margin:0;min-width:0;overflow-wrap:anywhere}
.h-tr2-acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.h-tr2-house{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,260px);gap:14px}
.h-tr2-house img.h-tr2-plan{width:100%;border:2px solid var(--ink,#111);background:#fff}
.h-tr2-frise{width:100%;height:auto;display:block}
.h-tr2-photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(110px,1fr));gap:8px}
.h-tr2-photos figure{margin:0;border:2px solid var(--ink,#111);background:var(--card-bg,#fff)}.h-tr2-photos img{width:100%;height:90px;object-fit:cover;display:block}.h-tr2-photos figcaption{font-size:11px;padding:3px 5px;overflow-wrap:anywhere}
.h-tr2-links{display:flex;flex-wrap:wrap;gap:6px}
.h-tr2-rec{margin:0;padding-left:20px}
@media (max-width:620px){.h-tr2-obj{grid-template-columns:1fr}.h-tr2-house{grid-template-columns:1fr}.h-tr2-loto td{font-size:12px;padding:6px 2px}}`;
    const injectCss = () => { if (document.getElementById('h-tr2-css')) return; const st = document.createElement('style'); st.id = 'h-tr2-css'; st.textContent = CSS; document.head.appendChild(st); };
    const seg = (name, opts, cur) => `<div class="h-tr2-seg" role="group" data-seg="${name}">${opts.map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('')}</div>`;

    /* ═════════ 🕵️ Le Qui est-ce ? de la famille ═════════ */
    async function gamePeople() {
        if (!(await loadGames())) return null;
        const data = await A().api('mode_simple_data');
        return JL().pool(data, {scope: 'all', sosa: A().sosaMap?.() || {}});
    }
    async function renderWho(host, T) {
        injectCss();
        const people = await gamePeople();
        if (!people) { host.innerHTML = T.empty(i18n('Les jeux de la famille ne sont pas disponibles ici.'), {icon: '⛔'}); return; }
        if (people.length < 4) { host.innerHTML = T.empty(i18n('Il faut au moins 4 personnes (sans les vivants ni les fiches confidentielles) pour jouer.'), {icon: '🕵️'}); return; }
        let size = 16, seed = JL().newSeed();
        const draw = () => {
            const board = JL().shuffle(people, JL().rng(seed)).slice(0, Math.min(size, people.length)), qs = JL().quizQuestions(board);
            const cats = new Map(); qs.forEach(q => { if (!cats.has(q.cat)) cats.set(q.cat, q); });
            const lived = qs.filter(q => q.id.startsWith('lv:')).slice(0, 2), sample = [...new Set([...lived, ...cats.values()])].slice(0, 6);
            host.innerHTML = `<div class="h-tr2-box"><h3>${T.esc(i18n('Le plateau'))}</h3>
                <div class="h-tr-row">${seg('size', [[9, T.esc(i18n('9 portraits (enfants)'))], [16, T.esc(i18n('16 portraits'))], [24, T.esc(i18n('24 portraits'))]], size)}<button type="button" class="button small secondary" data-who-mix>${T.esc(i18n('🔀 D’autres portraits'))}</button></div>
                <p class="h-tr-muted">${T.esc(i18n('L’app cache un de ces ancêtres. Pose tes questions : les portraits qui ne collent plus se grisent. Trouve-le avec le moins de questions possible.'))}</p>
                <div class="h-tr2-grid" data-who-board>${board.map(p => `<div class="h-tr2-face">${avatar(p, 56)}<b>${T.esc(p.name)}</b><small>${T.esc(JL().lifeOf(p))}</small></div>`).join('')}</div></div>
                <div class="h-tr2-box"><h3>${T.esc(i18n('Des questions tirées de ton arbre'))}</h3>${sample.length ? `<ul class="h-tr2-qs" data-who-qs>${sample.map(q => `<li>${T.esc(q.text)} <small class="h-tr-muted">(${T.esc(i18n('{y} oui, {n} non', {y: String(q.yes), n: String(q.no)}))})</small></li>`).join('')}</ul>` : T.empty(i18n('Pas encore de question qui départage ces portraits'))}
                <p class="h-tr-muted">${T.esc(i18n('Les réponses viennent des fiches : dates, lieux de naissance, de décès et de résidence, métiers, côté de la famille. Ni les vivants ni les fiches confidentielles.'))}</p></div>`;
        };
        T.actions(host, {primary: {label: i18n('▶ Jouer contre l’app'), attrs: 'data-who-play', run: () => play('quiz', {size, seed, players: [{name: i18n('Joueur {n}', {n: 1})}], scope: {kind: 'all', gen: 3}})}});
        host.addEventListener('click', e => {
            const b = e.target.closest('[data-seg="size"] [data-v]'); if (b) { size = Number(b.dataset.v); draw(); return; }
            if (e.target.closest('[data-who-mix]')) { seed = JL().newSeed(); draw(); }
        });
        draw();
    }
    F.push({key: 'qui-est-ce', group: 'jouer', icon: '🕵️', title: 'Le Qui est-ce ? de la famille', desc: 'Une grille de portraits de l’arbre, des questions tirées des vraies fiches (« né avant 1900 ? », « a vécu à… ? ») : trouve l’ancêtre caché par l’app.', render: renderWho});

    /* ═════════ 🗺️ Le mémory des lieux ═════════ */
    const REC_KEY = 'genealogie-jeux-memory-records'; // le même réglage que le Memory des portraits (app-jeu-memory.js)
    const records = () => { try { const v = JSON.parse(localStorage.getItem(REC_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const LEVELS = [['facile', '🌱 Facile', 6], ['moyen', '🌿 Moyen', 10], ['difficile', '🌳 Difficile', 16]];
    async function renderMemoryPlaces(host, T) {
        injectCss();
        const people = await gamePeople();
        if (!people) { host.innerHTML = T.empty(i18n('Les jeux de la famille ne sont pas disponibles ici.'), {icon: '⛔'}); return; }
        const usable = {village: JL().memoryDeck(people, 'village', 99, 'x').pairs, lieu: JL().memoryDeck(people, 'lieu', 99, 'x').pairs};
        let kind = usable.village >= usable.lieu ? 'village' : 'lieu', level = 'moyen';
        const fmt = ms => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
        const pairsOf = () => Math.min(LEVELS.find(l => l[0] === level)[2], usable[kind]);
        const draw = () => {
            const towns = [...new Set(people.flatMap(p => (kind === 'village' ? [p.btown] : [(p.homes || [])[0] || p.dtown])).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
            const rec = records(), mine = Object.entries(rec).filter(([k]) => k.startsWith(kind + ':')).map(([k, v]) => ({pairs: Number(k.split(':')[1]), ...v})).sort((a, b) => a.pairs - b.pairs);
            host.innerHTML = usable[kind] < 3 && usable.village < 3 && usable.lieu < 3 ? T.empty(i18n('Il faut au moins 3 lieux différents (naissance ou résidence) chez les ancêtres pour jouer.'), {icon: '🗺️'}) : `<div class="h-tr2-two">
                <div class="h-tr2-box"><h3>${T.esc(i18n('Les paires'))}</h3>${seg('kind', [['village', T.esc(i18n('📍 Village de naissance ↔ ancêtre'))], ['lieu', T.esc(i18n('🏠 Lieu de vie ↔ ancêtre'))]], kind)}
                    <h3 style="margin-top:14px">${T.esc(i18n('Le niveau'))}</h3>${seg('level', LEVELS.map(([k, l, n]) => [k, `${T.esc(i18n(l))} <small>(${T.esc(T.pl(Math.min(n, usable[kind]), i18n('paire'), i18n('paires')))})</small>`]), level)}
                    <p class="h-tr-muted">${T.esc(i18n('Retourne deux cartes : un ancêtre et un lieu. Le compteur de coups et le chrono tournent ; ton meilleur score est gardé.'))}</p>
                    <p class="h-tr-muted" data-mem-towns>${towns.length ? T.esc(i18n('Les lieux possibles : {list}', {list: towns.slice(0, 30).join(', ') + (towns.length > 30 ? '…' : '')})) : ''}</p></div>
                <div class="h-tr2-box" data-mem-records><h3>${T.esc(i18n('🏆 Meilleurs scores'))}</h3>${mine.length ? `<ul class="h-tr2-rec">${mine.map(r => `<li>${T.esc(T.pl(r.pairs, i18n('paire'), i18n('paires')))} : <b>${T.esc(T.pl(r.moves, i18n('coup'), i18n('coups')))}</b> ${T.esc(i18n('en {time}', {time: fmt(r.ms || 0)}))}${r.at ? ` <small class="h-tr-muted">(${T.esc(T.dateFr(r.at))})</small>` : ''}</li>`).join('')}</ul>` : T.empty(i18n('Pas encore de record pour ces paires'), {icon: '🏆', hint: i18n('Joue seul une partie jusqu’au bout.')})}</div></div>`;
        };
        T.actions(host, {primary: {label: i18n('▶ Jouer'), attrs: 'data-mem-play', run: () => (usable[kind] >= 3 ? play('memory', {kind, pairs: Math.max(6, pairsOf()), scope: {kind: 'all', gen: 3}}) : T.toast(i18n('Pas assez de lieux différents pour cette sorte de paires.'), 'error'))}});
        host.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; if (b.closest('[data-seg="kind"]')) kind = b.dataset.v; else level = b.dataset.v; draw(); });
        draw();
    }
    F.push({key: 'memory-lieux', group: 'jouer', icon: '🗺️', title: 'Le mémory des lieux', desc: 'Des paires « lieu ↔ ancêtre » prises dans l’arbre, trois niveaux, un compteur de coups et le meilleur score gardé.', render: renderMemoryPlaces});

    /* ═════════ 🎱 Le loto des prénoms ═════════ */
    const firstName = p => String(p?.first || '').trim().split(/\s+/)[0] || '';
    /** les prénoms de la famille : [{name, people}] (jamais les fiches confidentielles ni les fiches « de respect ») */
    function namePool(tr, withLiving) {
        const m = new Map();
        tr.people.forEach(p => { if (p.priv || p.mem || (p.living && !withLiving)) return; const f = firstName(p); if (f.length < 2) return; const k = fold(f); const x = m.get(k) || {name: f, people: []}; x.people.push(p); m.set(k, x); });
        return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }
    /** la forme des grilles selon le nombre de prénoms (il en faut plus que de cases, pour que les grilles soient différentes) */
    const lotoShape = n => (n >= 24 ? [3, 5] : n >= 18 ? [3, 4] : n >= 12 ? [3, 3] : n >= 8 ? [2, 3] : null);
    /** des grilles toutes différentes, toujours les mêmes pour une même série */
    function lotoCards(T, pool, count, serie) {
        const shape = lotoShape(pool.length); if (!shape) return {shape: null, cards: []};
        const k = shape[0] * shape[1], seen = new Set(), cards = [];
        for (let i = 0; cards.length < count && i < count * 40; i++) {
            const r = T.rng(serie * 7919 + i * 104729 + 1), idx = pool.map((_, j) => j);
            for (let j = idx.length - 1; j > 0; j--) { const q = Math.floor(r() * (j + 1)); [idx[j], idx[q]] = [idx[q], idx[j]]; }
            const pick = idx.slice(0, k), sig = [...pick].sort((a, b) => a - b).join(','); if (seen.has(sig)) continue; seen.add(sig);
            cards.push({n: cards.length + 1, names: pick.map(j => pool[j].name)});
        }
        return {shape, cards};
    }
    /** une grille : ses lignes complètes (quines) et si elle est pleine */
    function lotoCheck(card, shape, drawn) {
        const on = new Set(drawn.map(fold)), rows = [];
        for (let r = 0; r < shape[0]; r++) { const row = card.names.slice(r * shape[1], (r + 1) * shape[1]); if (row.every(n => on.has(fold(n)))) rows.push(r + 1); }
        return {rows, full: card.names.every(n => on.has(fold(n))), marked: card.names.filter(n => on.has(fold(n))).length};
    }
    const gridHtml = (T, card, shape, drawn = []) => { const on = new Set(drawn.map(fold)); let h = '<table class="h-tr2-loto"><tbody>';
        for (let r = 0; r < shape[0]; r++) h += `<tr>${card.names.slice(r * shape[1], (r + 1) * shape[1]).map(n => `<td class="${on.has(fold(n)) ? 'is-on' : ''}">${T.esc(n)}</td>`).join('')}</tr>`;
        return h + '</tbody></table>'; };
    async function renderLoto(host, T) {
        injectCss();
        const tr = await T.tree(), fam = T.start(tr)?.last || '';
        let withLiving = !ro(), count = 8, serie = 1000 + Math.floor(Math.random() * 9000), drawn = [], pool = [], set = {shape: null, cards: []};
        const rebuild = () => { pool = namePool(tr, withLiving); set = lotoCards(T, pool, count, serie); };
        const who = name => { const x = pool.find(p => fold(p.name) === fold(name)); return x ? x.people.slice(0, 6).map(p => `${T.name(p)}${T.life(p) ? ` (${T.life(p)})` : ''}`).join(' · ') + (x.people.length > 6 ? ' …' : '') : ''; };
        const drawHtml = () => { const last = drawn[drawn.length - 1];
            return `<p class="h-tr-muted">${T.esc(i18n('{a} prénoms tirés sur {b}', {a: String(drawn.length), b: String(pool.length)}))}</p>
                <div class="h-tr2-ball" data-loto-ball aria-live="polite">${last ? T.esc(last) : '🎱'}</div>${last ? `<small>${T.esc(who(last))}</small>` : `<small>${T.esc(i18n('Touche « 🎱 Tirer un prénom » : le prénom s’affiche en grand, avec ceux qui l’ont porté.'))}</small>`}
                <div class="h-tr-row" style="justify-content:center">${drawn.length ? `<button type="button" class="button small secondary" data-loto-undo>${T.esc(i18n('↶ Annuler le dernier tirage'))}</button><button type="button" class="button small secondary" data-loto-reset>${T.esc(i18n('↺ Nouvelle partie'))}</button>` : ''}<button type="button" class="button small secondary" data-loto-full>${T.esc(i18n('⛶ Plein écran'))}</button></div>
                ${drawn.length ? `<div class="h-tr2-chips">${drawn.map(n => `<span class="h-tr2-chip">${T.esc(n)}</span>`).join('')}</div>` : ''}`; };
        const draw = () => {
            rebuild();
            if (!set.shape) { host.innerHTML = T.empty(i18n('Il faut au moins 8 prénoms différents dans l’arbre pour faire des grilles'), {icon: '🎱'}); return; }
            const k = set.shape[0] * set.shape[1];
            host.innerHTML = `<div class="h-tr2-box h-tr-noprint"><div class="h-tr-row">
                    <label>${T.esc(i18n('Nombre de grilles'))}<input type="number" min="1" max="60" value="${count}" data-loto-count style="width:6em"></label>
                    <label>${T.esc(i18n('N° de série'))}<input type="number" min="1000" max="9999" value="${serie}" data-loto-serie style="width:6em"></label>
                    ${ro() ? '' : `<label class="checkbox-line"><input type="checkbox" data-loto-living ${withLiving ? 'checked' : ''}> ${T.esc(i18n('Avec les prénoms des vivants'))}</label>`}
                    <button type="button" class="button small secondary" data-loto-new>${T.esc(i18n('🔀 D’autres grilles'))}</button></div>
                <p class="h-tr-muted">${T.esc(i18n('{n} prénoms de la famille, {k} par grille ; {g} toutes différentes. Garde le n° de série pour réimprimer les mêmes.', {n: String(pool.length), k: String(k), g: T.pl(set.cards.length, i18n('grille'), i18n('grilles'))}))}</p></div>
                <div class="h-tr2-two"><div class="h-tr2-draw" data-loto-draw>${drawHtml()}</div>
                <div class="h-tr2-box h-tr-noprint"><h3>${T.esc(i18n('Vérifier une grille'))}</h3><div class="h-tr-row"><label>${T.esc(i18n('Grille n°'))}<input type="number" min="1" max="${set.cards.length}" value="1" data-loto-check style="width:5em"></label></div><div data-loto-verdict></div></div></div>
                <h3>${T.esc(i18n('Les grilles'))}</h3><div class="h-tr2-cards" data-loto-cards>${set.cards.slice(0, 6).map(c => `<div class="h-tr2-card"><header><b>${T.esc(i18n('Grille n° {n}', {n: String(c.n)}))}</b><small>${T.esc(i18n('série {s}', {s: String(serie)}))}</small></header>${gridHtml(T, c, set.shape, drawn)}</div>`).join('')}</div>
                ${set.cards.length > 6 ? `<p class="h-tr-muted">${T.esc(i18n('… et {n} autres grilles, dans « 🖨 Imprimer ».', {n: String(set.cards.length - 6)}))}</p>` : ''}`;
            verdict();
        };
        const verdict = () => {
            const box = host.querySelector('[data-loto-verdict]'), n = Number(host.querySelector('[data-loto-check]')?.value) || 1, c = set.cards[n - 1]; if (!box) return;
            if (!c) { box.innerHTML = T.empty(i18n('Cette grille n’existe pas dans la série'), {icon: '❓'}); return; }
            const r = lotoCheck(c, set.shape, drawn);
            box.innerHTML = `${gridHtml(T, c, set.shape, drawn)}<p class="h-tr-big" data-loto-result>${r.full ? T.esc(i18n('🎉 Carton plein !')) : r.rows.length ? T.esc(i18n('✅ Quine : ligne {list}', {list: r.rows.join(', ')})) : T.esc(i18n('{n} cases sur {k}', {n: String(r.marked), k: String(c.names.length)}))}</p>`;
        };
        const redrawDraw = () => { const d = host.querySelector('[data-loto-draw]'); if (d) d.innerHTML = drawHtml(); host.querySelectorAll('[data-loto-cards] .h-tr2-card').forEach((el, i) => { const c = set.cards[i]; if (c) el.querySelector('table').outerHTML = gridHtml(T, c, set.shape, drawn); }); verdict(); };
        const pull = () => { const left = pool.map(p => p.name).filter(n => !drawn.includes(n)); if (!left.length) { T.toast(i18n('Tous les prénoms sont sortis.')); return; } drawn.push(left[Math.floor(Math.random() * left.length)]); redrawDraw(); };
        const printCards = () => {
            const css = `.pg{max-width:190mm;margin:0 auto;font-family:Georgia,serif;color:#111}.cd{border:2px solid #111;padding:4mm 5mm;margin:0 0 7mm;break-inside:avoid}.cd header{display:flex;justify-content:space-between;font-size:11pt;margin-bottom:2mm}.cd h2{font-size:15pt;margin:0}table{border-collapse:collapse;width:100%;table-layout:fixed}td{border:2px solid #111;height:16mm;text-align:center;font-size:14pt;font-weight:700;padding:1mm}`;
            ext.tresorPrint(i18n('Le loto des prénoms'), css, `<main class="pg">${set.cards.map(c => `<section class="cd"><header><h2>🎱 ${T.esc(i18n('Loto des prénoms'))}${fam ? ` · ${T.esc(fam)}` : ''}</h2><span>${T.esc(i18n('Grille n° {n}', {n: String(c.n)}))} · ${T.esc(i18n('série {s}', {s: String(serie)}))}</span></header>${gridHtml(T, c, set.shape)}</section>`).join('')}</main>`);
        };
        const printCaller = () => {
            const css = `.pg{max-width:190mm;margin:0 auto;font-family:Georgia,serif;color:#111}ul{columns:2;list-style:none;padding:0}li{break-inside:avoid;margin:0 0 2mm}li i{display:inline-block;width:4mm;height:4mm;border:1.5px solid #111;margin-right:2mm;vertical-align:-0.5mm}small{color:#555}`;
            ext.tresorPrint(i18n('La feuille du meneur'), css, `<main class="pg"><h1>🎱 ${T.esc(i18n('Loto des prénoms : la feuille du meneur'))}</h1><p>${T.esc(i18n('série {s}', {s: String(serie)}))} · ${T.esc(T.pl(pool.length, i18n('prénom'), i18n('prénoms')))}</p><ul>${pool.map(p => `<li><i></i><b>${T.esc(p.name)}</b> <small>${T.esc(p.people.filter(x => !x.living).slice(0, 3).map(x => `${T.name(x)}${x.by ? ` (${x.by})` : ''}`).join(', '))}</small></li>`).join('')}</ul></main>`);
        };
        T.actions(host, {primary: {label: i18n('🎱 Tirer un prénom'), attrs: 'data-loto-pull', run: pull}, print: [{label: i18n('Les grilles'), help: i18n('Toutes les grilles de la série, à découper'), run: printCards}, {label: i18n('La feuille du meneur'), help: i18n('Tous les prénoms, à cocher au tirage'), run: printCaller}]});
        host.addEventListener('click', e => {
            if (e.target.closest('[data-loto-undo]')) { const n = drawn.pop(); redrawDraw(); if (n && A().undoToast) A().undoToast(i18n('« {name} » remis dans le sac.', {name: n}), {undo: () => { drawn.push(n); redrawDraw(); }}); return; }
            if (e.target.closest('[data-loto-reset]')) { const was = drawn; drawn = []; redrawDraw(); if (A().undoToast) A().undoToast(i18n('Nouvelle partie : tous les prénoms sont remis dans le sac.'), {undo: () => { drawn = was; redrawDraw(); }}); return; }
            if (e.target.closest('[data-loto-new]')) { serie = 1000 + Math.floor(Math.random() * 9000); drawn = []; draw(); return; }
            if (e.target.closest('[data-loto-full]')) { const d = host.querySelector('[data-loto-draw]'); if (document.fullscreenElement) document.exitFullscreen?.(); else d?.requestFullscreen?.().catch(() => {}); }
        });
        host.addEventListener('change', e => {
            if (e.target.matches('[data-loto-count]')) { count = Math.max(1, Math.min(60, Number(e.target.value) || 8)); draw(); }
            else if (e.target.matches('[data-loto-serie]')) { serie = Math.max(1000, Math.min(9999, Number(e.target.value) || serie)); drawn = []; draw(); }
            else if (e.target.matches('[data-loto-living]')) { withLiving = e.target.checked; drawn = []; draw(); }
            else if (e.target.matches('[data-loto-check]')) verdict();
        });
        host.addEventListener('input', e => { if (e.target.matches('[data-loto-check]')) verdict(); });
        draw();
    }
    F.push({key: 'loto-prenoms', group: 'jouer', icon: '🎱', title: 'Le loto des prénoms', desc: 'Pour la réunion de famille : des grilles de loto toutes différentes avec les prénoms de l’arbre, à imprimer, et le tirage à l’écran.', render: renderLoto});
    ext.tresorLoto = {namePool, lotoShape, lotoCards, lotoCheck};

    /* ═════════ 🏺 L'inventaire des objets de famille ═════════ */
    const openObject = id => { A().state.listType = 'family_objects'; A().setModule('listes').then(() => A().renderFamilyObjectsList?.(++A().state.workspaceToken, id)); };
    const objWho = (T, p, txt) => (p ? `${p.first_name || ''} ${p.last_name || ''}`.trim() || txt || '' : txt || '');
    async function renderObjects(host, T) {
        injectCss();
        const load = async () => {
            const [objs, heirs] = await Promise.all([T.api('family_objects').then(r => r.objects || []), T.items('object_to').catch(() => [])]);
            return {objs, heirs: new Map(heirs.map(h => [Number(h.data?.object_id), h]))};
        };
        let {objs, heirs} = await load(), q = '';
        const tr = await T.tree();
        const card = o => {
            const ph = (o.media || []).find(m => m.media_type === 'image'), h = heirs.get(Number(o.id)), hp = h?.person_id ? tr.byId.get(Number(h.person_id)) : null;
            const chain = (o.transfers || []).map(t => `${objWho(T, t.from_person, t.from_text) || '?'} → ${objWho(T, t.to_person, t.to_text) || '?'}${t.date_text ? ` (${t.date_text})` : ''}`);
            const now = [objWho(T, o.holder_person, o.holder_text), o.location_text].filter(Boolean).join(' · ');
            return `<article class="h-tr2-obj" data-obj="${o.id}">${ph ? `<img src="media/${encodeURIComponent(ph.filename)}" alt="${T.esc(ph.title || o.title)}" loading="lazy">` : '<span class="h-tr2-noimg" aria-hidden="true">🏺</span>'}
                <div style="min-width:0"><h3>${T.esc(o.title)}${o.kind ? ` <span class="h-tr-pill">${T.esc(o.kind)}</span>` : ''}</h3>${o.description ? `<p>${T.esc(o.description)}</p>` : ''}
                <dl>${o.origin_text ? `<dt>${T.esc(i18n('D’où il vient'))}</dt><dd>${T.esc(o.origin_text)}</dd>` : ''}
                    ${chain.length ? `<dt>${T.esc(i18n('Il a appartenu à'))}</dt><dd>${T.esc(chain.join(' · '))}</dd>` : ''}
                    ${now ? `<dt>${T.esc(i18n('Où il est maintenant'))}</dt><dd>${T.esc(now)}</dd>` : ''}
                    <dt>${T.esc(i18n('À qui il ira'))}</dt><dd data-obj-heir>${h ? T.esc([hp ? T.name(hp) : h.data?.to_text, h.body].filter(Boolean).join(' — ')) : `<span class="h-tr-muted">${T.esc(i18n('pas encore décidé'))}</span>`}</dd></dl>
                <div class="h-tr2-acts h-tr-noprint">${ext.tresorObjectTrip ? `<button type="button" class="button small secondary" data-obj-trip="${o.id}">${T.esc(i18n('🗺️ Son voyage'))}</button>` : ''}${ro() ? '' : `<button type="button" class="button small secondary" data-obj-heir-edit="${o.id}">${T.esc(i18n('🎁 À qui il ira'))}</button><button type="button" class="button small secondary" data-obj-edit="${o.id}">${T.esc(i18n('✎ Modifier l’objet'))}</button>`}<button type="button" class="button small secondary" data-obj-chain="${o.id}" aria-expanded="false">${T.esc(i18n('📜 Dans les actes'))}</button></div><div data-obj-chain-box hidden></div></div></article>`;
        };
        const draw = () => {
            if (!objs.length) { host.innerHTML = T.empty(i18n('Aucun objet de famille pour l’instant'), {icon: '🏺', hint: i18n('La bague, l’horloge, le livre de messe… : ajoute-les avec leur photo, d’où ils viennent et qui les a eus.')}); return; }
            const words = fold(q).split(/\s+/).filter(Boolean), list = objs.filter(o => words.every(w => fold(`${o.title} ${o.kind} ${o.description} ${o.origin_text} ${o.holder_text} ${o.location_text}`).includes(w)));
            const decided = objs.filter(o => heirs.has(Number(o.id))).length;
            host.innerHTML = `<div class="h-tr-row h-tr-noprint"><input type="search" data-obj-q value="${T.esc(q)}" placeholder="${T.esc(i18n('Chercher un objet…'))}" aria-label="${T.esc(i18n('Chercher un objet'))}"><span class="h-tr-muted">${T.esc(i18n('{n} objets · {d} avec quelqu’un à qui il ira', {n: String(objs.length), d: String(decided)}))}</span></div>
                <div class="h-tr-cards" style="grid-template-columns:1fr" data-obj-list>${list.map(card).join('') || T.empty(i18n('Aucun objet ne correspond'), {icon: '🔍'})}</div>`;
        };
        const reload = async () => { ({objs, heirs} = await load()); const f = document.activeElement?.matches?.('[data-obj-q]'); draw(); if (f) host.querySelector('[data-obj-q]')?.focus(); };
        const editHeir = o => {
            const h = heirs.get(Number(o.id));
            ext.openDialog({eyebrow: i18n('OBJETS DE FAMILLE'), title: `🎁 ${o.title}`, submitLabel: i18n('Enregistrer'),
                body: `<div class="form-grid"><div class="span-2"><span class="pk-lab">${T.esc(i18n('À qui il ira (une personne de l’arbre)'))}</span>${T.personField('heir_pid', h?.person_id || null)}</div>
                    <label class="span-2">${T.esc(i18n('Ou quelqu’un hors de l’arbre'))}<input name="to_text" maxlength="120" value="${T.esc(h?.data?.to_text || '')}"></label>
                    <label class="span-2">${T.esc(i18n('Un mot (pourquoi, quand)'))}<input name="note" maxlength="300" value="${T.esc(h?.body || '')}" placeholder="${T.esc(i18n('pour ses 18 ans, comme sa grand-mère l’avait voulu'))}"></label></div>`,
                onSubmit: async form => {
                    const pid = Number(form.elements.heir_pid?.value) || 0, txt = form.elements.to_text.value.trim(), note = form.elements.note.value.trim();
                    if (!pid && !txt) { if (h) { await T.removeUndo(h.id, {label: o.title, msg: i18n('« À qui il ira » retiré pour « {title} ».', {title: o.title}), after: reload}); return; } return T.fail(form.elements.to_text, i18n('Choisis une personne ou écris un nom.')); }
                    await T.save({id: h?.id, kind: 'object_to', person_id: pid || null, title: o.title, body: note, data: {object_id: Number(o.id), to_text: txt}});
                    await reload(); T.toast(i18n('Enregistré.'), 'success');
                }});
        };
        const showChain = async (o, btn) => {
            const box = btn.closest('[data-obj]').querySelector('[data-obj-chain-box]'), open = btn.getAttribute('aria-expanded') !== 'true';
            btn.setAttribute('aria-expanded', String(open)); box.hidden = !open; if (!open) return;
            box.innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Lecture…')) : '…';
            try {
                const c = await T.api('succession_chain', {kind: 'object', id: o.id}), steps = c.steps || [];
                box.innerHTML = (steps.length ? (ext.successions?.chainHtml ? ext.successions.chainHtml(c) : `<ol>${steps.map(s => `<li>${T.esc([s.year || s.date_text, s.act_title, (s.from || []).map(x => x.title).join(', ') + ' → ' + (s.to || []).map(x => x.title).join(', ')].filter(Boolean).join(' · '))}</li>`).join('')}</ol>`) : T.empty(i18n('Aucun acte ne parle encore de cet objet'), {icon: '📜', hint: i18n('Un testament, un partage, un inventaire : note-le dans Héritages et successions et relie-le à l’objet.')}))
                    + `<div class="h-tr2-acts"><button type="button" class="button small secondary" data-obj-succ>${T.esc(i18n('📜 Héritages des ancêtres'))}</button></div>`;
            } catch (err) { box.innerHTML = T.empty(i18n('La chaîne des propriétaires n’a pas pu être lue.'), {icon: '⚠️'}); }
        };
        const printAll = () => T.printNode(i18n('L’inventaire des objets de famille'), host.querySelector('[data-obj-list]') || host, '.h-tr2-obj{display:grid;grid-template-columns:32mm 1fr;gap:5mm;border:2px solid #111;padding:4mm;margin:0 0 5mm;break-inside:avoid}.h-tr2-obj img{width:32mm;height:32mm;object-fit:cover}.h-tr2-noimg{font-size:24pt}dl{display:grid;grid-template-columns:max-content 1fr;gap:1mm 4mm}dt{font-weight:700}dd{margin:0}h3{margin:0}');
        T.actions(host, {primary: ro() ? null : {label: i18n('＋ Objet'), attrs: 'data-obj-add', run: () => openObject(0)}, print: {label: i18n('L’inventaire'), title: i18n('L’inventaire, une fiche par objet (aperçu, ⤓ PDF)'), run: printAll}});
        host.addEventListener('click', e => {
            const o = id => objs.find(x => Number(x.id) === Number(id));
            const ed = e.target.closest('[data-obj-edit]'); if (ed) { openObject(Number(ed.dataset.objEdit)); return; }
            const he = e.target.closest('[data-obj-heir-edit]'); if (he) { editHeir(o(he.dataset.objHeirEdit)); return; }
            const ch = e.target.closest('[data-obj-chain]'); if (ch) { showChain(o(ch.dataset.objChain), ch); return; }
            const tp = e.target.closest('[data-obj-trip]'); if (tp) { ext.tresorObjectTrip?.(Number(tp.dataset.objTrip)); return; } // 🗺️ le voyage de l'objet (heritage-tresors-lot21c.js)
            if (e.target.closest('[data-obj-succ]')) goList('successions');
        });
        host.addEventListener('input', e => { if (!e.target.matches('[data-obj-q]')) return; q = e.target.value; const pos = e.target.selectionStart; draw(); const i = host.querySelector('[data-obj-q]'); i.focus(); try { i.setSelectionRange(pos, pos); } catch (_) {} });
        draw();
    }
    F.push({key: 'objets-famille', group: 'memoire', icon: '🏺', title: 'L’inventaire des objets de famille', desc: 'La bague, l’horloge, le livre de messe : leur photo, d’où ils viennent, à qui ils ont appartenu, où ils sont et à qui ils iront.', render: renderObjects});

    /* ═════════ 🏠 La maison de famille ═════════ */
    /** les habitants d'une maison à travers le temps : [{p, from, to, how, dated}] — habitants notés dans la maison (outil Maison),
     *  puis les fiches qui ont vécu au même lieu (naissance, résidence, mariage, décès : ext.tresorHouses.dwellers) */
    function houseRows(T, tr, h) {
        const rows = new Map(), evAt = (pid, plId) => (tr.evBy.get('p' + pid) || []).filter(e => e.place === plId && e.y);
        (h.links?.people || []).forEach(x => {
            const p = tr.byId.get(Number(x.id)); if (!p || p.priv) return;
            const ev = h.place_id ? evAt(p.id, h.place_id) : [], ys = ev.map(e => e.y);
            const from = ys.length ? Math.min(...ys) : p.by, to = ys.length ? Math.max(...ys, ...(p.dplace === h.place_id && p.dy ? [p.dy] : [])) : (p.dy || (p.living ? new Date().getFullYear() : null));
            rows.set(p.id, {p, from: from || to, to: to || from, how: [...(x.how || []), ...ev.map(e => `${e.label.toLowerCase()} ${e.y}`)].filter(Boolean), dated: !!ys.length, inHouse: true});
        });
        if (h.place_id && ext.tresorHouses?.dwellers) ext.tresorHouses.dwellers(T, tr, h.place_id).forEach(r => { if (!r.p || r.p.priv || rows.has(r.p.id)) return; rows.set(r.p.id, {p: r.p, from: r.from, to: r.to, how: r.what, dated: true, inHouse: false}); });
        return [...rows.values()].filter(r => r.from).sort((a, b) => a.from - b.from || a.to - b.to);
    }
    function friseSvg(T, rows) {
        if (!rows.length) return '';
        const y0 = Math.floor(Math.min(...rows.map(r => r.from)) / 10) * 10, y1 = Math.ceil(Math.max(...rows.map(r => r.to)) / 10) * 10 + 10, W = 900, L = 200, sx = (W - L - 70) / Math.max(10, y1 - y0), H = 40 + rows.length * 30, step = y1 - y0 > 150 ? 50 : y1 - y0 > 60 ? 20 : 10;
        const ticks = []; for (let y = Math.ceil(y0 / step) * step; y <= y1; y += step) { const x = L + (y - y0) * sx; ticks.push(`<line x1="${x}" y1="18" x2="${x}" y2="${H - 6}" stroke="#ccc"/><text x="${x}" y="13" font-size="11" text-anchor="middle" fill="#777">${y}</text>`); }
        return `<svg viewBox="0 0 ${W} ${H}" class="h-tr2-frise" role="img" aria-label="${T.esc(i18n('Qui a vécu dans la maison, et quand'))}">${ticks.join('')}${rows.map((r, k) => { const y = 26 + k * 30, col = r.inHouse ? '#2a7de1' : '#8a8f99';
            return `<text x="${L - 8}" y="${y + 13}" font-size="13" text-anchor="end" fill="currentColor">${T.esc(T.name(r.p).slice(0, 28))}</text><rect x="${L + (r.from - y0) * sx}" y="${y}" width="${Math.max(6, (r.to - r.from) * sx)}" height="16" fill="${col}" stroke="#111" stroke-width="1.5" ${r.dated ? '' : 'stroke-dasharray="4 3" fill-opacity=".45"'}><title>${T.esc(r.how.join(', '))}</title></rect><text x="${L + (r.to - y0) * sx + 6}" y="${y + 13}" font-size="11" fill="#777">${r.from}${r.to > r.from ? `–${r.to}` : ''}</text>`; }).join('')}</svg>`;
    }
    async function renderHouse(host, T) {
        injectCss();
        const [houses, tr] = await Promise.all([T.api('houses').then(r => r.items || []).catch(() => []), T.tree()]);
        const newHouse = () => (ext.openHouse ? ext.openHouse({}) : goList('houses'));
        if (!houses.length) {
            host.innerHTML = T.empty(i18n('Aucune maison de famille pour l’instant'), {icon: '🏠', hint: i18n('Dessine-la dans l’outil Maison (son plan, ses pièces, ses habitants) : elle apparaîtra ici avec qui y a vécu, et quand.')});
            T.actions(host, {primary: ro() ? null : {label: i18n('＋ Maison'), attrs: 'data-ho2-new', run: newHouse}});
            return;
        }
        let cur = houses[0].id;
        const parcels = await T.api('cadastre_parcels').then(r => r.items || []).catch(() => []);
        const draw = async () => {
            const h = houses.find(x => x.id === cur) || houses[0], pl = h.place_id ? tr.places[h.place_id] : null, rows = houseRows(T, tr, h);
            const mine = parcels.filter(p => (p.houses || []).some(x => x.id === h.id)), commune = pl?.name || h.place || '';
            const links = [
                pl?.lat != null ? `<button type="button" class="button small secondary" data-ho2-map>${T.esc(i18n('🗺️ Sur la carte'))}</button>` : '',
                ...mine.map(p => `<button type="button" class="button small secondary" data-ho2-parcel="${p.id}">▦ ${T.esc(i18n('Parcelle {ref}', {ref: p.title || `${p.section} ${p.numero}`}))}</button>`),
                `<button type="button" class="button small secondary" data-ho2-list="cadastre">${T.esc(i18n('▦ Le cadastre'))}</button>`,
                `<button type="button" class="button small secondary" data-ho2-list="old_maps">${T.esc(i18n('📜 Les vieux plans'))}</button>`,
                pl?.lat != null ? `<a class="button small secondary" target="_blank" rel="noopener" href="https://remonterletemps.ign.fr/comparer?lon=${Number(pl.lng).toFixed(5)}&lat=${Number(pl.lat).toFixed(5)}&z=17&layer1=ORTHOIMAGERY.ORTHOPHOTOS.1950-1965&layer2=ORTHOIMAGERY.ORTHOPHOTOS&mode=vSlider">${T.esc(i18n('🛩️ Vers 1950 et aujourd’hui (IGN)'))} ↗</a>` : '',
                commune ? `<a class="button small secondary" target="_blank" rel="noopener" href="https://pop.culture.gouv.fr/search/list?base=${encodeURIComponent(JSON.stringify(['Patrimoine architectural (Mérimée)']))}&mainSearch=${encodeURIComponent(JSON.stringify(commune))}">${T.esc(i18n('🏛️ Monuments de {place} (Mérimée)', {place: commune}))} ↗</a>` : ''].filter(Boolean);
            host.innerHTML = `${houses.length > 1 ? `<div class="h-tr-row h-tr-noprint"><label>${T.esc(i18n('La maison'))}<select data-ho2-pick>${houses.map(x => `<option value="${x.id}"${x.id === h.id ? ' selected' : ''}>${T.esc(x.name || i18n('Maison de famille'))}${x.place ? ` — ${T.esc(x.place)}` : ''}</option>`).join('')}</select></label></div>` : ''}
                <div class="h-tr2-house"><div class="h-tr2-box" style="min-width:0"><h3>🏠 ${T.esc(h.name || i18n('Maison de famille'))}</h3>
                    <p>${T.esc([commune, h.period].filter(Boolean).join(' · '))}</p>
                    <p class="h-tr-muted">${T.esc([T.pl((h.links?.people || []).length, i18n('habitant noté dans la maison'), i18n('habitants notés dans la maison')), T.pl(h.floors || 0, 'étage'), T.pl(h.rooms || 0, i18n('pièce', {ctx: 'maison'}), i18n('pièces', {ctx: 'maison'})), T.pl((h.links?.versions || []).length, i18n('époque'), i18n('époques'))].join(' · '))}</p>
                    ${(h.links?.versions || []).length ? `<p>${T.esc(i18n('Les époques du plan : {list}', {list: h.links.versions.map(v => [v.date, v.label].filter(Boolean).join(' ')).join(' · ')}))}</p>` : ''}
                    <div class="h-tr2-links h-tr-noprint">${links.join('')}</div></div>
                    <div class="h-tr2-box">${h.thumb ? `<img class="h-tr2-plan" src="${T.esc(h.thumb)}" alt="${T.esc(i18n('Le plan de la maison'))}">` : T.empty(i18n('Pas encore de plan dessiné'), {icon: '📐'})}${ro() ? '' : `<div class="h-tr2-acts h-tr-noprint"><button type="button" class="button small secondary" data-ho2-open>${T.esc(i18n('📐 Ouvrir le plan'))}</button></div>`}</div></div>
                <div class="h-tr2-box"><h3>${T.esc(i18n('Qui y a vécu, et quand'))}</h3>${rows.length ? `${friseSvg(T, rows)}<p class="h-tr-muted">${T.esc(i18n('En bleu : les habitants notés dans la maison. En gris : les fiches qui ont vécu au même lieu (naissance, résidence, mariage, décès). En pointillé : pas de date à ce lieu, ce sont les dates de vie.'))}</p>
                    <ul class="h-tr-list">${rows.map(r => `<li class="h-tr-item"><span class="h-tr-ic">${r.inHouse ? '🏠' : '📍'}</span><div class="h-tr-grow"><button type="button" class="h-tr-link" data-ho2-person="${r.p.id}">${T.esc(T.name(r.p))}</button> <small>${T.esc(r.how.join(' · '))}</small></div></li>`).join('')}</ul>` : T.empty(i18n('Personne n’est encore rattaché à cette maison ni à son lieu'), {icon: '👪', hint: i18n('Dans l’outil Maison, onglet « Habitants », ajoute qui y a vécu.')})}</div>
                <div class="h-tr2-box"><h3>${T.esc(i18n('Les photos du lieu'))}</h3><div data-ho2-photos>${window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Lecture…')) : '…'}</div></div>`;
            const box = host.querySelector('[data-ho2-photos]');
            let photos = []; if (h.place_id) { try { photos = (await T.api('place_photos', {place_id: h.place_id})).items || []; } catch (_) { photos = []; } }
            photos = photos.filter(x => x.thumb || x.src || x.filename).slice(0, 12);
            if (box?.isConnected) box.innerHTML = photos.length ? `<div class="h-tr2-photos">${photos.map(x => `<figure><img src="${T.esc(x.thumb || x.src || `media/${encodeURIComponent(x.filename)}`)}" alt="${T.esc(x.title || '')}" loading="lazy"><figcaption>${T.esc([x.title, x.year].filter(Boolean).join(' · '))}</figcaption></figure>`).join('')}</div>`
                : T.empty(i18n('Pas encore de photo de ce lieu'), {icon: '📷', hint: i18n('Listes › Images de lieux : une carte postale, une vieille photo du village.')});
        };
        T.actions(host, {primary: ro() ? null : {label: i18n('＋ Maison'), attrs: 'data-ho2-new', run: newHouse}, print: {label: i18n('La fiche de la maison'), run: () => T.printNode(i18n('La maison de famille'), host, '.h-tr2-frise{width:100%}.h-tr2-plan{max-width:120mm}.h-tr2-photos{display:grid;grid-template-columns:repeat(4,1fr);gap:3mm}.h-tr2-photos img{width:100%}figure{margin:0}')}});
        host.addEventListener('change', e => { if (e.target.matches('[data-ho2-pick]')) { cur = Number(e.target.value); draw(); } });
        host.addEventListener('click', e => {
            const h = houses.find(x => x.id === cur) || houses[0], pl = h.place_id ? tr.places[h.place_id] : null;
            if (e.target.closest('[data-ho2-open]')) { ext.openHouse ? ext.openHouse({id: h.id}) : goList('houses'); return; }
            if (e.target.closest('[data-ho2-map]') && pl) { A().state.mapCenter = {lat: pl.lat, lon: pl.lng}; A().state.mapKeepCenter = true; A().setModule('carte'); return; }
            const pa = e.target.closest('[data-ho2-parcel]'); if (pa) { ext.cadastre?.open ? ext.cadastre.open(Number(pa.dataset.ho2Parcel), {dialog: true}) : goList('cadastre'); return; }
            const li = e.target.closest('[data-ho2-list]'); if (li) { goList(li.dataset.ho2List); return; }
            const pe = e.target.closest('[data-ho2-person]'); if (pe) T.openPerson(Number(pe.dataset.ho2Person));
        });
        await draw();
    }
    F.push({key: 'maison-famille', group: 'lieux', icon: '🏠', title: 'La maison de famille', desc: 'Une maison à travers le temps : son plan, ses photos, ses parcelles, et la frise de qui y a vécu et quand.', render: renderHouse});

    /* ═════════ Les liens dans les deux sens (en haut de la page d'un trésor ; la liste renvoie au trésor par data-tr2-goto) ═════════ */
    // heritage-tresors-listes.js remplace ext.tresorRelated en entier : on ajoute les nôtres maintenant ET une fois tous les fichiers lus
    const related = () => Object.assign(ext.tresorRelated = ext.tresorRelated || {}, {
        'objets-famille': [[i18n('📋 Voir dans Listes › Objets de famille'), () => goList('family_objects')], [i18n('📜 Héritages des ancêtres'), () => goList('successions')]],
        'maison-famille': [[i18n('🏡 Listes › Maisons de famille'), () => goList('houses')], [i18n('🏡 Les maisons dans le temps (un village)'), () => ext.tresors?.open('maisons')]],
        'qui-est-ce': [[i18n('🎲 Tous les jeux de la famille'), () => A().setModule('jeu')]],
        'memory-lieux': [[i18n('🎲 Tous les jeux de la famille'), () => A().setModule('jeu')]],
    });
    related(); document.addEventListener('DOMContentLoaded', related);
    document.addEventListener('click', e => { const b = e.target.closest?.('[data-tr2-goto]'); if (!b || !ext.tresors) return; e.preventDefault(); ext.tresors.open(b.dataset.tr2Goto); });
})();
