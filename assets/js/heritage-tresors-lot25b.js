/**
 * ✨ Trésors — lot 25 (2/4), avec les aides de heritage-tresors-lot25.js (ext.L25). Des jeux sur la carte, hors ligne :
 * les départements livrés avec l'app (IGN Admin Express, Licence Ouverte) et la latitude et la longitude des lieux de l'arbre.
 * Ici : 📍 « Place les villages sur la carte » (le score en kilomètres d'écart), ⚓ la bataille navale sur la carte des villages
 * (deux joueurs sur le même écran, et les grilles à imprimer), 🗾 le puzzle des départements de la famille.
 * Proche, mais différent (pas refait) : ⚓ la bataille navale des Jeux de la famille (contre l'ordinateur, une mer sans carte).
 * Règles : comme le lot (H.play dans les jeux, H.safe dans ce qui s'imprime ; consultation : lecture seule ; réglages sous
 * « genealogie-tresors-lot25 »).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L25, A = () => window.LCNDA_APP;
    if (!X) return;
    const {i18n, esc} = X;

    /** le fond de carte (les départements, ou un simple cadre hors de France) et la projection des lieux */
    const mapBase = async (T, tr, fn, W = 600, Hh = 600) => {
        const deps = await X.deps(), pts = X.geoPlaces(T, tr, fn), fr = pts.filter(X.inFrance), useFr = deps.length && fr.length >= Math.max(1, pts.length / 2), list = useFr ? fr : pts;
        let box = [-5.3, 41.3, 9.7, 51.2];
        if (!useFr && list.length) { const la = list.map(p => p.lat), lo = list.map(p => p.lng), pa = Math.max(0.5, (Math.max(...la) - Math.min(...la)) * 0.15), po = Math.max(0.7, (Math.max(...lo) - Math.min(...lo)) * 0.15); box = [Math.min(...lo) - po, Math.min(...la) - pa, Math.max(...lo) + po, Math.max(...la) + pa]; }
        const P = X.proj(W, Hh, box), base = useFr ? deps.map(d => `<path d="${X.depPath(P, d)}" fill="#f6f1e4" stroke="#b9ad92" stroke-width="0.7"/>`).join('') : '';
        return {P, list, deps, useFr, base: `<rect width="${W}" height="${Hh}" fill="#e8f1fa"/>${base}`};
    };
    const svgPt = (svg, e) => { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const m = svg.getScreenCTM(); return m ? pt.matrixTransform(m.inverse()) : {x: 0, y: 0}; };

    /* ═════════ 📍 4. Place les villages sur la carte ═════════ */
    async function renderVillages(host, T) {
        X.host(host); const tr = await T.tree(), M = await mapBase(T, tr, H().play), saved = X.pref('villages-carte');
        if (M.list.length < 2) { host.innerHTML = T.empty(i18n('Il faut au moins deux lieux avec latitude et longitude dans les fiches des ancêtres.'), {icon: '📍'}); return; }
        const n = () => Math.min(Number(saved.n) || 8, M.list.length); let order = [], i = 0, tries = [], best = Number(saved.best) || 0;
        const start = () => { order = X.shuffle(M.list, T.rng(X.seed())).slice(0, n()); i = 0; tries = []; draw(); };
        const P = M.P, x = H().x, total = () => tries.reduce((s, t) => s + t.km, 0);
        const marks = () => tries.map((t, k) => `<line x1="${P.x(t.lng)}" y1="${P.y(t.lat)}" x2="${P.x(t.pt.lng)}" y2="${P.y(t.pt.lat)}" stroke="#2a7de1" stroke-width="2" stroke-dasharray="5 4"/><circle cx="${P.x(t.lng)}" cy="${P.y(t.lat)}" r="6" fill="#2a7de1" stroke="#111" stroke-width="1.5"/>
            <circle cx="${P.x(t.pt.lng)}" cy="${P.y(t.pt.lat)}" r="6" fill="#c0392b" stroke="#111" stroke-width="1.5"/><text x="${P.x(t.pt.lng) + 9}" y="${P.y(t.pt.lat) - 7}" font-size="14" font-weight="700" fill="#111" paint-order="stroke" stroke="#fff" stroke-width="3">${x(`${t.pt.name}${k === tries.length - 1 ? ` · ${Math.round(t.km)} km` : ''}`)}</text>`).join('');
        const draw = () => { const cur = order[i], end = !cur;
            if (end && tries.length) { const avg = Math.round(total() / tries.length); if (!best || avg < best) { best = avg; X.patchPref('villages-carte', {best}); } }
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Un village de la famille est nommé : touche la carte là où tu penses qu’il se trouve. Le point rouge montre la bonne place, et l’écart se compte en kilomètres (moins, c’est mieux).'))}</p>
                <div class="h-l21-panel h-tr-noprint"><span class="pk-lab">${esc(i18n('Nombre de villages'))}</span>${H().seg('n', [['5', '5'], ['8', '8'], ['12', '12']], String(Math.min(12, Number(saved.n) || 8)))}</div>
                <div class="h-l24-card"><p class="h-l25-score" data-vc-score>${end ? esc(i18n('Fini : {k} km d’écart en tout, {a} km en moyenne.', {k: String(Math.round(total())), a: String(Math.round(total() / Math.max(1, tries.length)))})) : `${esc(i18n('Village {n} sur {m}', {n: String(i + 1), m: String(order.length)}))} — <b data-vc-name>${esc(cur.name)}</b>`}</p>
                <p class="h-l21-note">${esc(best ? i18n('Meilleure moyenne : {b} km', {b: String(best)}) : '')}</p></div>
                <div class="h-l24-svg"><svg viewBox="0 0 ${P.w} ${P.h}" data-vc-map role="img" aria-label="${esc(i18n('Carte'))}" style="cursor:crosshair">${M.base}${marks()}</svg></div>
                <p class="h-l21-note">${M.useFr ? X.DEP_SRC() : esc(i18n('Carte simplifiée (latitude et longitude des lieux de l’arbre)'))}</p>`; };
        host.addEventListener('pointerdown', e => { const svg = e.target.closest('[data-vc-map]'); if (!svg || !order[i]) return; const p = svgPt(svg, e), [lng, lat] = P.inv(p.x, p.y), pt = order[i];
            tries.push({lng, lat, pt, km: X.km(lat, lng, pt.lat, pt.lng)}); i++; draw(); });
        host.addEventListener('click', e => { const s = e.target.closest('[data-seg="n"] [data-v]'); if (s) { saved.n = Number(s.dataset.v); X.patchPref('villages-carte', {n: saved.n}); start(); } });
        const sheet = () => { const L = M.list.slice(0, 16), P2 = X.proj(180, 180), M2 = M.useFr ? M.deps.map(d => `<path d="${X.depPath(P2, d)}" fill="#fff" stroke="#999" stroke-width="0.25"/>`).join('') : '';
            const P3 = M.useFr ? P2 : X.proj(180, 180, [P.inv(0, P.h)[0], P.inv(0, P.h)[1], P.inv(P.w, 0)[0], P.inv(P.w, 0)[1]]);
            const map = dots => `<svg x="15" y="30" width="180" height="180" viewBox="0 0 180 180"><rect width="180" height="180" fill="#f4f8fc" stroke="#111" stroke-width="0.4"/>${M2}${dots ? L.map((p, k) => `<circle cx="${P3.x(p.lng)}" cy="${P3.y(p.lat)}" r="1.3" fill="#c0392b"/><text x="${P3.x(p.lng) + 2}" y="${P3.y(p.lat) - 1.5}" font-size="3">${x(`${k + 1}. ${p.name}`)}</text>`).join('') : ''}</svg>`;
            return [H().a4(`<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Place les villages sur la carte'))}</text>${map(false)}${H().lines(18, 222, L.map((p, k) => `${k + 1}. ${p.name}`), 3.8, 1.3)}`),
                H().a4(`<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Les réponses'))}</text>${map(true)}`)]; };
        T.actions(host, {primary: {label: i18n('🔄 Nouvelle partie'), attrs: 'data-vc-new', run: start}, print: {attrs: 'data-l21-print', title: i18n('La carte à compléter, et les réponses'), run: () => H().print(i18n('Place les villages sur la carte'), sheet())}});
        start();
    }
    F.push({key: 'villages-carte', group: 'lieux', icon: '📍', title: 'Place les villages sur la carte', desc: 'Un village de la famille est nommé : touche la carte là où il se trouve. Le score se compte en kilomètres d’écart. Sur la carte des départements livrée avec l’app, sans Internet.', render: renderVillages});
    ext.tresorRelated['villages-carte'] = [[i18n('🗺️ Le mémory des lieux'), () => ext.tresors.open('memory-lieux')]];

    /* ═════════ ⚓ 7. La bataille navale sur la carte des villages ═════════ */
    const NG = 10, FLEET = [4, 3, 3, 2];
    X.fleet = R => { for (let t = 0; t < 200; t++) { const taken = new Set(), ships = []; let ok = true;
        for (const size of FLEET) { let put = false; for (let k = 0; k < 300 && !put; k++) { const hz = R() < 0.5, r = Math.floor(R() * (hz ? NG : NG - size + 1)), c = Math.floor(R() * (hz ? NG - size + 1 : NG)), cells = Array.from({length: size}, (_, j) => (hz ? [r, c + j] : [r + j, c]));
            if (cells.some(([y, x]) => [-1, 0, 1].some(dy => [-1, 0, 1].some(dx => taken.has(`${y + dy},${x + dx}`))))) continue; cells.forEach(([y, x]) => taken.add(`${y},${x}`)); ships.push({size, cells: cells.map(([y, x]) => `${y},${x}`)}); put = true; }
            if (!put) { ok = false; break; } }
        if (ok) return ships; } return []; };
    async function renderNaval(host, T) {
        X.host(host); const tr = await T.tree(), M = await mapBase(T, tr, H().play, 500, 500), P = M.P, x = H().x, R = T.rng(X.seed());
        const names = [...new Set(tr.people.filter(H().play).map(p => p.last).filter(Boolean))];
        const cellOf = (lng, lat) => { const c = Math.floor(P.x(lng) / (P.w / NG)), r = Math.floor(P.y(lat) / (P.h / NG)); return r >= 0 && r < NG && c >= 0 && c < NG ? `${r},${c}` : null; };
        const towns = new Map(); M.list.forEach(p => { const k = cellOf(p.lng, p.lat); if (k && !towns.has(k)) towns.set(k, p.name); });
        const shipName = i => (names.length ? i18n('Le navire {n}', {n: names[i % names.length]}) : i18n('Le navire n° {n}', {n: String(i + 1)}));
        const who = k => i18n('Joueur {n}', {n: String(k + 1)});
        let pl = [], phase = 'place', cur = 0, msg = '', shot = false;
        const reset = () => { pl = [0, 1].map(() => ({fleet: X.fleet(R), shots: new Map()})); phase = 'place'; cur = 0; msg = ''; shot = false; draw(); };
        const lab = (r, c) => `${String.fromCharCode(65 + c)}${r + 1}`;
        const grid = (k, mode) => { const cw = P.w / NG, ch = P.h / NG, me = pl[k], foe = pl[1 - k]; let s = '';
            for (let r = 0; r < NG; r++) for (let c = 0; c < NG; c++) { const key = `${r},${c}`, sh = mode === 'shots' ? me.shots.get(key) : foe.shots.get(key), ship = mode === 'fleet' && me.fleet.some(sp => sp.cells.includes(key));
                s += `<rect x="${x(cw * c)}" y="${x(ch * r)}" width="${x(cw)}" height="${x(ch)}" data-nv-c="${key}" fill="${ship ? '#5b6b7a' : '#fff'}" fill-opacity="${ship ? 0.75 : 0.01}" stroke="#2a4d7a" stroke-width="0.8"/>`;
                if (sh) s += sh === 'miss' ? `<circle cx="${x(cw * (c + 0.5))}" cy="${x(ch * (r + 0.5))}" r="5" fill="#2a7de1" pointer-events="none"/>` : `<path d="M${x(cw * c + 8)},${x(ch * r + 8)} L${x(cw * (c + 1) - 8)},${x(ch * (r + 1) - 8)} M${x(cw * (c + 1) - 8)},${x(ch * r + 8)} L${x(cw * c + 8)},${x(ch * (r + 1) - 8)}" stroke="#d00" stroke-width="5" pointer-events="none"/>`; }
            for (let c = 0; c < NG; c++) s += `<text x="${x(cw * (c + 0.5))}" y="12" text-anchor="middle" font-size="11" font-weight="700" pointer-events="none">${String.fromCharCode(65 + c)}</text>`;
            for (let r = 0; r < NG; r++) s += `<text x="3" y="${x(ch * (r + 0.5) + 4)}" font-size="11" font-weight="700" pointer-events="none">${r + 1}</text>`;
            M.list.forEach(p => { s += `<circle cx="${P.x(p.lng)}" cy="${P.y(p.lat)}" r="3.5" fill="#c0392b" pointer-events="none"/><text x="${P.x(p.lng) + 5}" y="${P.y(p.lat) - 4}" font-size="11" pointer-events="none" paint-order="stroke" stroke="#fff" stroke-width="3">${x(p.name)}</text>`; });
            return `<svg viewBox="0 0 ${P.w} ${P.h}" data-nv-grid="${mode}" role="img" aria-label="${esc(mode === 'shots' ? i18n('Mes tirs') : i18n('Ma flotte'))}">${M.base}${s}</svg>`; };
        const sunk = (sp, shots) => sp.cells.every(k => shots.get(k) === 'hit');
        const draw = () => { const other = 1 - cur;
            if (phase === 'pass') { host.innerHTML = `<div class="h-l25-pass"><p class="h-l21-big">${esc(i18n('Passe l’écran à {p}', {p: who(cur)}))}</p><p>${esc(i18n('L’autre joueur ne regarde pas !'))}</p><button type="button" class="btn primary" data-nv-go>${esc(i18n('Je suis {p} : jouer', {p: who(cur)}))}</button></div>`; return; }
            if (phase === 'place') { host.innerHTML = `<p class="h-l21-note">${esc(i18n('À deux sur le même écran : chacun place sa flotte en secret sur la carte des villages, puis on tire à tour de rôle (« B4 »). Un village dans la case touchée ? On le crie !'))}</p>
                <div class="h-l24-card"><h3>${esc(i18n('{p} : ta flotte', {p: who(cur)}))}</h3><p>${esc(FLEET.map((s, i) => `${shipName(i)} (${s})`).join(' · '))}</p>
                <div class="h-l21-acts"><button type="button" class="btn" data-nv-shuffle>🎲 ${esc(i18n('Autre placement'))}</button><button type="button" class="btn primary" data-nv-ready>✓ ${esc(SENS('Prêt', 'ready'))}</button></div></div><div class="h-l24-svg">${grid(cur, 'fleet')}</div>`; return; }
            const left = pl[other].fleet.filter(sp => !sunk(sp, pl[cur].shots)).length;
            host.innerHTML = `<div class="h-l24-card"><h3>${esc(phase === 'end' ? i18n('{p} a gagné !', {p: who(cur)}) : i18n('{p} : à toi de tirer', {p: who(cur)}))}</h3><p data-nv-msg>${esc(msg || i18n('Touche une case de la carte de l’adversaire.'))}</p>
                <p class="h-l25-score">${esc(i18n('Navires adverses encore à flot : {n}', {n: String(left)}))}</p>${shot && phase !== 'end' ? `<button type="button" class="btn primary" data-nv-pass>${esc(i18n('Passer à {p} →', {p: who(other)}))}</button>` : ''}</div>
                <div class="h-l25-two"><div><h4>${esc(i18n('Mes tirs'))}</h4><div class="h-l24-svg">${grid(cur, 'shots')}</div></div><div><h4>${esc(i18n('Ma flotte'))}</h4><div class="h-l24-svg">${grid(cur, 'fleet')}</div></div></div>
                <p class="h-l21-note">${M.useFr ? X.DEP_SRC() : ''}</p>`; };
        host.addEventListener('click', e => {
            if (e.target.closest('[data-nv-shuffle]')) { pl[cur].fleet = X.fleet(R); draw(); return; }
            if (e.target.closest('[data-nv-ready]')) { if (cur === 0) { cur = 1; phase = 'pass'; } else { cur = 0; phase = 'pass'; pl.started = true; } draw(); return; }
            if (e.target.closest('[data-nv-go]')) { phase = pl.started ? 'turn' : 'place'; draw(); return; }
            if (e.target.closest('[data-nv-pass]')) { cur = 1 - cur; phase = 'pass'; shot = false; msg = ''; draw(); return; }
            const c = e.target.closest('[data-nv-grid="shots"] [data-nv-c]'); if (!c || phase !== 'turn' || shot) return; const key = c.dataset.nvC, me = pl[cur], foe = pl[1 - cur]; if (me.shots.has(key)) return;
            const sp = foe.fleet.find(s => s.cells.includes(key)), [r, cc] = key.split(',').map(Number), town = towns.get(key);
            me.shots.set(key, sp ? 'hit' : 'miss'); shot = true;
            msg = `${lab(r, cc)}${town ? ` (${town})` : ''} : ${sp ? (sunk(sp, me.shots) ? i18n('coulé ! {s} est au fond.', {s: shipName(foe.fleet.indexOf(sp))}) : i18n('touché !')) : i18n('à l’eau.')}`;
            if (foe.fleet.every(s => sunk(s, me.shots))) phase = 'end'; draw(); });
        const sheet = () => { const PS = X.proj(130, 130), dep = M.useFr ? M.deps.map(d => `<path d="${X.depPath(PS, d)}" fill="#fff" stroke="#aaa" stroke-width="0.2"/>`).join('') : '', cw = 130 / NG;
            const one = (ox, title) => { let s = `<text x="${ox + 65}" y="30" text-anchor="middle" font-size="6" font-weight="700">${x(title)}</text><svg x="${ox}" y="36" width="130" height="130" viewBox="0 0 130 130"><rect width="130" height="130" fill="#f4f8fc"/>${dep}`;
                for (let k = 0; k <= NG; k++) s += `<path d="M${x(k * cw)},0 V130 M0,${x(k * cw)} H130" stroke="#2a4d7a" stroke-width="0.25"/>`;
                (M.useFr ? M.list : []).forEach(p => { s += `<circle cx="${PS.x(p.lng)}" cy="${PS.y(p.lat)}" r="0.9" fill="#c0392b"/><text x="${PS.x(p.lng) + 1.5}" y="${PS.y(p.lat) - 1}" font-size="2.4">${x(p.name)}</text>`; });
                s += '</svg>'; for (let k = 0; k < NG; k++) s += `<text x="${x(ox + (k + 0.5) * cw)}" y="34.5" text-anchor="middle" font-size="3">${String.fromCharCode(65 + k)}</text><text x="${ox - 4}" y="${x(36 + (k + 0.5) * cw + 1)}" text-anchor="middle" font-size="3">${k + 1}</text>`; return s; };
            const page = p => H().a4(`<text x="148.5" y="16" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('La bataille navale des villages — {p}', {p}))}</text>${one(10, i18n('Ma flotte'))}${one(155, i18n('Mes tirs'))}
                ${H().lines(14, 180, H().wrap(i18n('Dessine en secret tes navires sur « Ma flotte » : un de 4 cases, deux de 3, un de 2, droits, sans qu’ils se touchent. Puis on tire chacun son tour en donnant une case (« C5 ») : « à l’eau », « touché » ou « coulé ». Note tes tirs sur « Mes tirs ».'), 150), 3.6, 1.4)}`, true);
            return [page(who(0)), page(who(1))]; };
        T.actions(host, {primary: {label: i18n('🔄 Nouvelle partie'), attrs: 'data-nv-new', run: reset}, print: {attrs: 'data-l21-print', title: i18n('Les grilles des deux joueurs'), run: () => H().print(i18n('La bataille navale des villages'), sheet(), true)}});
        if (M.list.length < 1) { host.innerHTML = T.empty(i18n('Il faut au moins deux lieux avec latitude et longitude dans les fiches des ancêtres.'), {icon: '⚓'}); return; }
        reset();
    }
    F.push({key: 'bataille-villages', group: 'jouer', icon: '⚓', title: 'La bataille navale sur la carte des villages', desc: 'La bataille navale sur une grille posée sur la carte des villages de la famille : à deux sur le même écran (un écran de passage cache la flotte), ou sur les grilles à imprimer.', render: renderNaval});
    ext.tresorRelated['bataille-villages'] = [[i18n('⚓ La bataille navale contre l’ordinateur (Jeux)'), () => A().setModule('jeu')]];

    /* ═════════ 🗾 12. Le puzzle des départements de la famille ═════════ */
    X.familyDeps = async (T, tr) => { const [deps, D] = await Promise.all([X.deps(), X.places25()]), used = new Map();
        // qui est passé dans chaque lieu, rangé une fois pour toutes
        const par = new Map(), met = (id, pid) => { if (!id) return; const k = String(id); if (!par.has(k)) par.set(k, new Set()); par.get(k).add(pid); }, ok = id => par.get(String(id)) || new Set();
        tr.people.filter(H().safe).forEach(p => { met(p.bplace, p.id); met(p.dplace, p.id); }); tr.events.forEach(e => { if (e.place && e.p && H().safe(tr.byId.get(e.p))) met(e.place, e.p); });
        D.rows.forEach(r => { if (!r.dep) return; const n = ok(r.id); if (!n.size) return; const o = used.get(r.dep) || {places: new Set(), people: new Set()}; o.places.add(T.place(tr, r.id)); n.forEach(v => o.people.add(v)); used.set(r.dep, o); });
        if (!used.size) Object.entries(tr.places).forEach(([id, pl]) => { const d = deps.find(z => pl.county && H().fold(z.name) === H().fold(pl.county)); if (!d) return; const n = ok(Number(id)); if (!n.size) return; const o = used.get(d.code) || {places: new Set(), people: new Set()}; o.places.add(pl.name); n.forEach(v => o.people.add(v)); used.set(d.code, o); });
        return {deps, list: deps.filter(d => used.has(d.code)).map(d => ({...d, ...used.get(d.code)}))}; };
    const bboxOf = (P, d) => { let a = 1e9, b = 1e9, c = -1e9, e = -1e9; d.rings.forEach(poly => poly[0]?.forEach(([lng, lat]) => { const px = P.x(lng), py = P.y(lat); a = Math.min(a, px); b = Math.min(b, py); c = Math.max(c, px); e = Math.max(e, py); })); return [a, b, c, e]; };
    async function renderDepPuzzle(host, T) {
        X.host(host); const tr = await T.tree(), {deps, list} = await X.familyDeps(T, tr);
        if (!deps.length) { host.innerHTML = T.empty(i18n('La carte des départements n’est pas disponible.'), {icon: '🗾'}); return; }
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucun lieu de la famille n’est rattaché à un département français.'), {icon: '🗾'}); return; }
        const W = 600, P = X.proj(W, W), x = H().x, PAL = ['#e76f51', '#2a9d8f', '#e9c46a', '#457b9d', '#9c89b8', '#8ab17d', '#f08080', '#c9a227'];
        let placed = new Set(), off = new Map(); const tray = W + 20, TW = 260;
        const scatter = () => { const R = T.rng(X.seed()); off = new Map(list.map((d, i) => { const [a, b, c, e] = bboxOf(P, d); const tx = tray + 20 + R() * (TW - 40 - (c - a)), ty = 20 + ((i * 97) % Math.max(1, W - 40 - (e - b))); return [d.code, [H().r(tx - a), H().r(ty - b)]]; })); placed = new Set(); };
        const draw = () => { host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les départements où la famille a vécu sont mélangés à droite : fais glisser chacun à sa place sur la carte de France. Il se pose tout seul quand il est assez près.'))}</p>
            <p class="h-l25-score" data-dp-score>${esc(placed.size === list.length ? i18n('Bravo : les {n} départements sont à leur place !', {n: String(list.length)}) : i18n('{k} département(s) placé(s) sur {n}', {k: String(placed.size), n: String(list.length)}))}</p>
            <div class="h-l24-svg"><svg viewBox="0 0 ${W + TW + 20} ${W}" data-dp-svg role="img" aria-label="${esc(i18n('Le puzzle des départements'))}"><rect width="${W + TW + 20}" height="${W}" fill="#e8f1fa"/><rect x="${tray}" y="4" width="${TW}" height="${W - 8}" fill="#fff" stroke="#111" stroke-dasharray="6 4"/>
                ${deps.map(d => `<path d="${X.depPath(P, d)}" fill="${list.some(z => z.code === d.code) ? '#fff' : '#f6f1e4'}" stroke="${list.some(z => z.code === d.code) ? '#111' : '#c9bfa6'}" stroke-width="${list.some(z => z.code === d.code) ? 1.2 : 0.6}" ${list.some(z => z.code === d.code) ? 'stroke-dasharray="4 3"' : ''}/>`).join('')}
                ${list.map((d, i) => { const [dx, dy] = placed.has(d.code) ? [0, 0] : off.get(d.code), [a, b, c, e] = bboxOf(P, d);
                    return `<g data-dp-piece="${esc(d.code)}" transform="translate(${dx},${dy})" style="cursor:${placed.has(d.code) ? 'default' : 'grab'}"><path d="${X.depPath(P, d)}" fill="${PAL[i % PAL.length]}" stroke="#111" stroke-width="1.5"/>${placed.has(d.code) ? `<text x="${H().r((a + c) / 2)}" y="${H().r((b + e) / 2 + 4)}" text-anchor="middle" font-size="12" font-weight="700" paint-order="stroke" stroke="#fff" stroke-width="3">${x(d.name)}</text>` : ''}</g>`; }).join('')}</svg></div>
            <ul class="h-l21-list">${list.map(d => `<li><b>${esc(d.name)}</b> (${esc(d.code)}) — ${esc([...d.places].slice(0, 6).join(', '))} · ${esc(i18n('{n} personne(s)', {n: String(d.people.size)}))}</li>`).join('')}</ul><p class="h-l21-note">${X.DEP_SRC()}</p>`; };
        let drag = null;
        host.addEventListener('pointerdown', e => { const g = e.target.closest('[data-dp-piece]'); if (!g || placed.has(g.dataset.dpPiece)) return; const svg = g.ownerSVGElement, p = svgPt(svg, e), o = off.get(g.dataset.dpPiece); drag = {g, code: g.dataset.dpPiece, sx: p.x - o[0], sy: p.y - o[1], svg}; g.parentNode.appendChild(g); g.setPointerCapture?.(e.pointerId); e.preventDefault(); });
        host.addEventListener('pointermove', e => { if (!drag) return; const p = svgPt(drag.svg, e), v = [H().r(p.x - drag.sx), H().r(p.y - drag.sy)]; off.set(drag.code, v); drag.g.setAttribute('transform', `translate(${v[0]},${v[1]})`); });
        const drop = () => { if (!drag) return; const v = off.get(drag.code); if (Math.hypot(v[0], v[1]) < 22) { placed.add(drag.code); if (placed.size === list.length) T.toast(i18n('Bravo : les {n} départements sont à leur place !', {n: String(list.length)}), 'success'); } drag = null; draw(); };
        host.addEventListener('pointerup', drop); host.addEventListener('pointercancel', drop);
        const hint = () => { const d = list.find(z => !placed.has(z.code)); if (d) { placed.add(d.code); draw(); } };
        const sheet = () => { const PP = X.proj(180, 180), pages = [];
            pages.push(H().a4(`<text x="105" y="18" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Le puzzle des départements de la famille'))}</text><svg x="15" y="26" width="180" height="180" viewBox="0 0 180 180">${deps.map(d => `<path d="${X.depPath(PP, d)}" fill="#fff" stroke="${list.some(z => z.code === d.code) ? '#111' : '#bbb'}" stroke-width="${list.some(z => z.code === d.code) ? 0.5 : 0.2}"/>`).join('')}</svg>
                ${H().lines(16, 218, H().wrap(i18n('Découpe les départements de la page suivante (à la même échelle) et pose chacun à sa place sur la carte.'), 90), 3.8, 1.4)}`));
            let s = `<text x="105" y="14" text-anchor="middle" font-size="5" font-weight="700">${x(i18n('Les pièces à découper'))}</text>`, cx = 12, cy = 22, rowH = 0;
            list.forEach((d, i) => { const [a, b, c, e] = bboxOf(PP, d), w = c - a, h = e - b; if (cx + w > 198) { cx = 12; cy += rowH + 8; rowH = 0; } if (cy + h > 285) { pages.push(H().a4(s)); s = ''; cx = 12; cy = 14; rowH = 0; }
                s += `<g transform="translate(${H().r(cx - a)},${H().r(cy - b)})"><path d="${X.depPath(PP, d)}" fill="${PAL[i % PAL.length]}" fill-opacity="0.5" stroke="#111" stroke-width="0.4"/><text x="${H().r((a + c) / 2)}" y="${H().r((b + e) / 2 + 1)}" text-anchor="middle" font-size="2.6" font-weight="700">${x(d.name)}</text></g>`;
                cx += w + 8; rowH = Math.max(rowH, h); });
            pages.push(H().a4(s)); return pages; };
        T.actions(host, {primary: {label: i18n('🔄 Mélanger'), attrs: 'data-dp-new', run: () => { scatter(); draw(); }}, more: [{label: i18n('💡 Placer un département'), attrs: 'data-dp-hint', run: hint}],
            print: {attrs: 'data-l21-print', title: i18n('La carte et les pièces à découper'), run: () => H().print(i18n('Le puzzle des départements de la famille'), sheet())},
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'departements-famille.csv', make: async () => X.csv([[i18n('Département'), i18n('Code'), i18n('Lieux'), i18n('Personnes')], ...list.map(d => [d.name, d.code, [...d.places].join(', '), d.people.size])])}]});
        scatter(); draw();
    }
    F.push({key: 'puzzle-departements', group: 'lieux', icon: '🗾', title: 'Le puzzle des départements de la famille', desc: 'Les départements où la famille a vécu, mélangés : fais glisser chacun à sa place sur la carte de France. Et les pièces à imprimer et découper, à l’échelle.', render: renderDepPuzzle});
    ext.tresorRelated['puzzle-departements'] = [[i18n('🧩 Le puzzle à imprimer'), () => ext.tresors.open('puzzle-imprimable')]];
})();
