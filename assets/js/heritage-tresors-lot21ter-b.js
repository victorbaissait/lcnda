/**
 * ✨ Trésors — lot 21 ter (2/4) : 🎲 Jouer (aides communes : ext.L21 et ext.L21t, heritage-tresors-lot21ter.js).
 *  Vrai ou faux des ancêtres, plus vieux ou plus jeune ?, le jeu des différences (une photo retouchée sur l'ordinateur, rien n'est
 *  envoyé), le blind test des chansons d'époque (↗ liens seulement : l'app ne livre aucun enregistrement ; chansons de
 *  assets/data/l9a-chansons.json.gz, phrases de Wikipédia CC BY-SA, partitions IMSLP du domaine public), métiers à mimer ou dessiner
 *  (le dictionnaire des métiers anciens livré, CC BY-SA), survivre en 1850 (les budgets de familles ouvrières de Le Play, livre de 1890,
 *  domaine public, et le salaire du journalier du 🪙 Convertisseur d'autrefois), jeux d'autrefois et comptines (règles écrites pour
 *  l'app ; jeux régionaux : td-jeux, Wikipédia CC BY-SA), père Noël secret par branche (tirage sur l'ordinateur, rien n'est gardé),
 *  l'horloge des ancêtres et « Le saviez-vous ? » du jour (aussi en widgets du tableau de bord), la pièce de 1900 à explorer (dessin
 *  de l'app). Les jeux laissent de côté les vivants, les fiches confidentielles et les personnes « respect » (H.play).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const A = () => window.LCNDA_APP;
    const H = () => ext.L21, L = () => ext.L21t;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const B = ext.L21tb = {};
    const shuffle = (a, R = Math.random) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    const personBtn = (T, p) => `<button type="button" class="h-tr-link" data-l21t-person="${p.id}">↗ ${esc(i18n('La fiche de {name}', {name: T.name(p)}))}</button>`;
    document.addEventListener('click', e => { const b = e.target.closest('[data-l21t-person]'); if (b && ext.tresors) { e.preventDefault(); ext.tresors.T.openPerson(Number(b.dataset.l21tPerson)); } });

    /* ═════════ ✅ 16. Vrai ou faux des ancêtres ═════════ */
    /** des phrases tirées des fiches, vraies ou un peu changées → [{text, ok, fix, p}] */
    B.trueFalse = (T, tr, seed = 1, n = 10) => {
        const R = T.rng(seed), pool = tr.people.filter(H().play), places = [...new Set(pool.map(p => T.place(tr, p.bplace)).filter(Boolean))], occs = [...new Set(pool.map(p => p.occ).filter(Boolean))], out = [];
        const other = (list, v) => { const l = list.filter(x => x !== v); return l.length ? l[Math.floor(R() * l.length)] : null; };
        shuffle(pool, R).forEach(p => {
            const g = (m, f, v) => T.g(p, m, f, v), name = T.name(p), bp = T.place(tr, p.bplace), opts = [];
            if (bp) { const o = other(places, bp); const ok = !o || R() < 0.5; opts.push({ok, text: g('{name} est né à {place}.', '{name} est née à {place}.', {name, place: ok ? bp : o}), fix: g('{name} est né à {place}.', '{name} est née à {place}.', {name, place: bp})}); }
            if (p.occ) { const o = other(occs, p.occ); const ok = !o || R() < 0.5; opts.push({ok, text: g('{name} était {occ}.', '{name} était {occ}.', {name, occ: ok ? p.occ : o}), fix: g('{name} était {occ}.', '{name} était {occ}.', {name, occ: p.occ})}); }
            if (p.by && p.dy) { const age = p.dy - p.by, ok = R() < 0.5, fake = age + (R() < 0.5 ? -1 : 1) * (5 + Math.floor(R() * 10)); opts.push({ok: ok || fake <= 0, text: i18n('{name} a vécu jusqu’à {n} ans.', {name, n: String(ok || fake <= 0 ? age : fake)}), fix: i18n('{name} a vécu jusqu’à {n} ans.', {name, n: String(age)})}); }
            if (p.by) { const lim = Math.round(p.by / 25) * 25 + (R() < 0.5 ? 0 : 25); opts.push({ok: p.by < lim, text: g('{name} est né avant {y}.', '{name} est née avant {y}.', {name, y: String(lim)}), fix: g('{name} est né en {y}.', '{name} est née en {y}.', {name, y: String(p.by)})}); }
            const kids = new Set(tr.kids.get(p.id) || []).size; if (kids) { const ok = R() < 0.5, k = ok ? kids : kids + 1 + Math.floor(R() * 3); opts.push({ok, text: i18n('{name} a eu {n} enfant(s).', {name, n: String(k)}), fix: i18n('{name} a eu {n} enfant(s).', {name, n: String(kids)})}); }
            if (opts.length) out.push({...opts[Math.floor(R() * opts.length)], p});
        });
        return out.slice(0, n);
    };
    async function renderTrueFalse(host, T) {
        L().injectCss(); const tr = await T.tree(); let seed = Date.now() % 100000, qs = [], k = 0, score = 0;
        const start = () => { qs = B.trueFalse(T, tr, seed); k = 0; score = 0; draw(); };
        const draw = (fb = '') => {
            if (!qs.length) { host.innerHTML = T.empty(i18n('Il faut des ancêtres avec des dates, des lieux ou des métiers.'), {icon: '✅'}); return; }
            const q = qs[k]; host.innerHTML = k >= qs.length ? `<div class="h-l21t-play" data-tf-end><p class="h-l21t-q">${esc(i18n('Fini ! {s} bonnes réponses sur {n}.', {s: String(score), n: String(qs.length)}))}</p><button type="button" class="button" data-tf-new>${esc(i18n('🔄 Une autre partie'))}</button></div>`
                : `<div class="h-l21t-play" data-tf><div class="h-l21t-score"><span>${esc(i18n('Question {k} sur {n}', {k: String(k + 1), n: String(qs.length)}))}</span><span>${esc(i18n('Score : {s}', {s: String(score)}))}</span></div><p class="h-l21t-q" data-tf-q>${esc(q.text)}</p>
                    <div class="h-l21t-btns"><button type="button" class="button" data-tf-a="1">${esc(i18n('✓ Vrai'))}</button><button type="button" class="button secondary" data-tf-a="0">${esc(i18n('✗ Faux'))}</button></div>${fb}</div>`;
        };
        host.addEventListener('click', e => { if (e.target.closest('[data-tf-new]')) { seed++; start(); return; } const a = e.target.closest('[data-tf-a]'); if (!a || !qs[k]) return; const q = qs[k], good = (a.dataset.tfA === '1') === q.ok; if (good) score++; k++;
            draw(`<p class="${good ? 'h-l21t-ok' : 'h-l21t-ko'}" data-tf-fb>${esc(good ? i18n('Bien vu !') : i18n('Raté…'))} ${esc(q.ok ? i18n('C’était vrai.') : i18n('C’était faux : {fix}', {fix: q.fix}))} ${personBtn(T, q.p)}</p>`); });
        start();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const list = B.trueFalse(T, tr, seed + 7, 20); const pages = L().textPages(i18n('Vrai ou faux ? Les ancêtres'), list.map((q, i) => `${i + 1}. ${q.text}   ☐ ${i18n('Vrai')}  ☐ ${i18n('Faux')}`), {size: 5});
            pages.push(...L().textPages(i18n('Les réponses'), list.map((q, i) => `${i + 1}. ${q.ok ? i18n('Vrai') : i18n('Faux')} — ${q.fix}`), {size: 4.6})); H().print(i18n('Vrai ou faux ? Les ancêtres'), pages); }}});
    }
    F.push({key: 'vrai-faux', group: 'jouer', icon: '✅', title: 'Vrai ou faux des ancêtres', desc: 'Dix phrases sur les ancêtres, tirées de leurs fiches : certaines sont vraies, d’autres un peu changées. À toi de deviner ! À l’écran, ou sur une feuille avec les réponses.', render: renderTrueFalse});

    /* ═════════ ⚖️ 17. Plus vieux ou plus jeune ? ═════════ */
    async function renderOlder(host, T) {
        L().injectCss(); const tr = await T.tree(); let mode = 'ne', a = null, b = null, streak = 0, best = 0, shown = false;
        const pool = () => tr.people.filter(p => H().play(p) && p.by && (mode === 'ne' || p.dy));
        const val = p => (mode === 'ne' ? p.by : p.dy - p.by);
        const next = () => { const l = pool(); if (l.length < 2) { a = b = null; return; } let t = 0; do { a = l[Math.floor(Math.random() * l.length)]; b = l[Math.floor(Math.random() * l.length)]; } while ((a === b || val(a) === val(b)) && ++t < 50); shown = false; };
        const card = (p, side) => `<button type="button" class="h-l21-card" data-old-pick="${side}" style="text-align:center;cursor:pointer;font:inherit;color:inherit"><svg viewBox="0 0 40 46" width="96" height="110" aria-hidden="true">${H().face(T, p, 2, 2, 36, 42)}</svg><h4>${esc(T.name(p))}</h4><p>${esc(T.place(tr, p.bplace) || '')}${p.occ ? ` · ${esc(p.occ)}` : ''}</p>${shown ? `<p class="h-l21-big">${esc(mode === 'ne' ? String(p.by) : i18n('{n} ans', {n: String(val(p))}))}</p>` : ''}</button>`;
        const draw = (fb = '') => { host.innerHTML = `<div class="h-l21-panel"><span class="pk-lab">${esc(i18n('La question'))}</span>${H().seg('mode', [['ne', i18n('Qui est né le premier ?')], ['vie', i18n('Qui a vécu le plus longtemps ?')]], mode)}</div>
            ${a ? `<div class="h-l21t-play" data-old><div class="h-l21t-score"><span>${esc(i18n('Série : {n}', {n: String(streak)}))}</span><span>${esc(i18n('Record : {n}', {n: String(best)}))}</span></div><p class="h-l21t-q">${esc(mode === 'ne' ? i18n('Qui est né le premier ?') : i18n('Qui a vécu le plus longtemps ?'))}</p><div class="h-l21t-two">${card(a, 'a')}${card(b, 'b')}</div>${fb}${shown ? `<p><button type="button" class="button" data-old-next>${esc(i18n('Suivant →'))}</button></p>` : ''}</div>` : T.empty(i18n('Il faut au moins deux ancêtres avec une année de naissance (et de décès pour la durée de vie).'), {icon: '⚖️'})}`; };
        host.addEventListener('click', e => { const s = e.target.closest('[data-seg] [data-v]'); if (s) { mode = s.dataset.v; streak = 0; next(); draw(); return; }
            if (e.target.closest('[data-old-next]')) { next(); draw(); return; }
            const pk = e.target.closest('[data-old-pick]'); if (!pk || shown || !a) return; const pick = pk.dataset.oldPick === 'a' ? a : b, other = pick === a ? b : a;
            const good = mode === 'ne' ? pick.by < other.by : val(pick) > val(other); streak = good ? streak + 1 : 0; best = Math.max(best, streak); shown = true;
            draw(`<p class="${good ? 'h-l21t-ok' : 'h-l21t-ko'}" data-old-fb>${esc(good ? i18n('Bien vu !') : i18n('Raté…'))}</p>`); });
        next(); draw();
    }
    F.push({key: 'plus-vieux', group: 'jouer', icon: '⚖️', title: 'Plus vieux ou plus jeune ?', desc: 'Deux ancêtres côte à côte : lequel est né le premier ? Lequel a vécu le plus longtemps ? Une série à battre, avec les vraies dates.', render: renderOlder});

    /* ═════════ 🔍 18. Le jeu des différences ═════════ */
    /** les différences tirées au hasard (graine) dans une image w × h → [{x, y, w, h, k}] */
    B.diffSpots = (w, h, n, seed) => { const R = ext.tresors.T.rng(seed), out = []; let t = 0;
        while (out.length < n && t++ < 400) { const s = Math.round(Math.min(w, h) * (0.1 + R() * 0.07)), x = Math.round(R() * (w - s)), y = Math.round(R() * (h - s));
            if (out.some(o => x < o.x + o.w + 6 && x + s + 6 > o.x && y < o.y + o.h + 6 && y + s + 6 > o.y)) continue; out.push({x, y, w: s, h: s, k: ['mirror', 'tint', 'clone', 'dot', 'flip'][out.length % 5]}); }
        return out; };
    B.applyDiffs = (ctx, w, h, spots, seed) => { const R = ext.tresors.T.rng(seed + 1);
        spots.forEach(s => { const d = ctx.getImageData(s.x, s.y, s.w, s.h), px = d.data, o = ctx.createImageData(s.w, s.h), q = o.data;
            if (s.k === 'mirror' || s.k === 'flip') { for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const a = (y * s.w + x) * 4, b = s.k === 'mirror' ? (y * s.w + (s.w - 1 - x)) * 4 : ((s.h - 1 - y) * s.w + x) * 4; q[a] = px[b]; q[a + 1] = px[b + 1]; q[a + 2] = px[b + 2]; q[a + 3] = 255; } ctx.putImageData(o, s.x, s.y); }
            else if (s.k === 'tint') { for (let i = 0; i < px.length; i += 4) { q[i] = px[i + 2]; q[i + 1] = px[i]; q[i + 2] = px[i + 1]; q[i + 3] = 255; } ctx.putImageData(o, s.x, s.y); }
            else if (s.k === 'clone') { const sx = Math.max(0, Math.min(w - s.w, s.x + (R() < 0.5 ? -1 : 1) * s.w * 1.4)), sy = s.y; ctx.putImageData(ctx.getImageData(Math.round(sx), sy, s.w, s.h), s.x, s.y); }
            else { ctx.fillStyle = ['#c62828', '#1565c0', '#f9d71c', '#2e7d32'][Math.floor(R() * 4)]; ctx.beginPath(); ctx.arc(s.x + s.w / 2, s.y + s.h / 2, s.w * 0.28, 0, Math.PI * 2); ctx.fill(); } }); };
    async function renderDiff(host, T) {
        L().injectCss(); const tr = await T.tree(), photos = await L().photos(T, tr), pics = [...photos.map(m => ({v: 'm' + m.id, l: m.title || i18n('Une photo de famille'), src: m.src})), ...tr.people.filter(p => H().safe(p) && p.portrait).map(p => ({v: 'p' + p.id, l: i18n('📷 Portrait de {name}', {name: T.name(p)}), src: T.portraitUrl(p)}))];
        let n = 6, seed = 1 + Date.now() % 9999, spots = [], found = new Set(), src = pics[0]?.src || '', W = 0, Hh = 0, orig = null, mod = null;
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('L’image est retouchée ici, sur l’ordinateur : rien n’est envoyé. Clique sur les différences dans l’une ou l’autre image.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-df-form data-lc-nosubmit>${pics.length ? `<label>${esc(i18n('L’image'))}<select name="src">${pics.map(x => `<option value="${esc(x.v)}">${esc(x.l)}</option>`).join('')}</select></label>` : ''}<label>${esc(i18n('Ou une image de l’ordinateur'))}<input type="file" accept="image/*" data-df-file></label>
            <div><span class="pk-lab">${esc(i18n('Différences'))}</span>${H().seg('n', [['5', '5'], ['7', '7'], ['9', '9']], '7')}</div><button type="button" class="button secondary" data-df-new>${esc(i18n('🔄 D’autres différences'))}</button><button type="button" class="button secondary" data-df-show>${esc(i18n('👀 Montrer les réponses'))}</button></form>
            <div class="h-l21t-score" data-df-score></div><div class="h-l21t-two" data-df-out></div>`;
        const out = host.querySelector('[data-df-out]'), score = host.querySelector('[data-df-score]'), form = host.querySelector('[data-df-form]');
        n = Number(H().segVal(form, 'n')) || 7;
        const mark = (cv, all = false) => { const x = cv.getContext('2d'); x.lineWidth = Math.max(3, W / 160); spots.forEach((s, i) => { if (!all && !found.has(i)) return; x.strokeStyle = found.has(i) ? '#e53935' : '#1565c0'; x.beginPath(); x.arc(s.x + s.w / 2, s.y + s.h / 2, s.w * 0.75, 0, Math.PI * 2); x.stroke(); }); };
        const paint = (all = false) => { const [c1, c2] = out.querySelectorAll('canvas'); if (!c1) return; c1.getContext('2d').putImageData(orig, 0, 0); c2.getContext('2d').putImageData(mod, 0, 0); mark(c1, all); mark(c2, all);
            score.innerHTML = `<span data-df-found="${found.size}">${esc(i18n('Trouvées : {k} sur {n}', {k: String(found.size), n: String(spots.length)}))}</span>${found.size === spots.length && spots.length ? `<span class="h-l21t-ok">${esc(i18n('Bravo, tout est trouvé !'))}</span>` : ''}`; };
        const build = async () => {
            if (!src) { out.innerHTML = T.empty(i18n('Choisis une image de l’ordinateur pour commencer.'), {icon: '🔍'}); return; }
            const img = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }); if (!img) { out.innerHTML = T.empty(i18n('Cette image ne s’ouvre pas.'), {icon: '⛔'}); return; }
            W = Math.min(640, img.naturalWidth || 640); Hh = Math.round(W * (img.naturalHeight || 480) / (img.naturalWidth || 640));
            out.innerHTML = `<canvas class="h-l21t-canvas" width="${W}" height="${Hh}" data-df-c="0"></canvas><canvas class="h-l21t-canvas" width="${W}" height="${Hh}" data-df-c="1"></canvas>`;
            const [c1, c2] = out.querySelectorAll('canvas'), x1 = c1.getContext('2d'), x2 = c2.getContext('2d'); x1.drawImage(img, 0, 0, W, Hh); orig = x1.getImageData(0, 0, W, Hh);
            x2.drawImage(img, 0, 0, W, Hh); spots = B.diffSpots(W, Hh, n, seed); B.applyDiffs(x2, W, Hh, spots, seed); mod = x2.getImageData(0, 0, W, Hh); found = new Set(); paint();
            T.actions(host, {print: {attrs: 'data-l21-print', run: async () => { paint(); const a = c1.toDataURL('image/jpeg', 0.9), b = c2.toDataURL('image/jpeg', 0.9); paint(true); const c = c2.toDataURL('image/jpeg', 0.9); paint();
                const hh = Math.min(120, 170 * Hh / W), page = (u1, u2, t) => H().a4(`<text x="105" y="16" text-anchor="middle" font-size="7" font-weight="700">${H().x(t)}</text><image href="${u1}" x="20" y="24" width="170" height="${H().r(hh)}" preserveAspectRatio="xMidYMid meet"/><image href="${u2}" x="20" y="${H().r(30 + hh)}" width="170" height="${H().r(hh)}" preserveAspectRatio="xMidYMid meet"/>`);
                H().print(i18n('Le jeu des différences'), [page(a, b, i18n('Trouve les {n} différences', {n: String(spots.length)})), page(a, c, i18n('Les réponses'))]); }}});
        };
        out.addEventListener('click', e => { const cv = e.target.closest('canvas'); if (!cv) return; const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * Hh / r.height;
            const i = spots.findIndex((s, k) => !found.has(k) && x > s.x - s.w * .3 && x < s.x + s.w * 1.3 && y > s.y - s.h * .3 && y < s.y + s.h * 1.3); if (i >= 0) { found.add(i); paint(); } });
        form.addEventListener('change', e => { if (e.target.name === 'src') { src = (pics.find(p => p.v === e.target.value) || {}).src || ''; build(); } });
        form.addEventListener('click', e => { const s = e.target.closest('[data-seg] [data-v]'); if (s) { s.parentElement.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b === s))); n = Number(s.dataset.v); build(); }
            if (e.target.closest('[data-df-new]')) { seed++; build(); } if (e.target.closest('[data-df-show]')) paint(true); });
        host.querySelector('[data-df-file]').addEventListener('change', e => { const f = e.target.files[0]; if (!f) return; const fr = new FileReader(); fr.onload = () => { src = fr.result; build(); }; fr.readAsDataURL(f); });
        await build();
    }
    F.push({key: 'jeu-differences', group: 'jouer', icon: '🔍', title: 'Le jeu des différences', desc: 'Une vraie photo de famille, et sa copie retouchée sur l’ordinateur : trouve les 5, 7 ou 9 différences. À l’écran, ou imprimé avec les réponses.', render: renderDiff});

    /* ═════════ 🎵 19. Le blind test des chansons d'époque ═════════ */
    const NOT_FOR_GAMES = /r[ée]volution|commune|internationale|marseillaise|politi|boulang|cantique|no[eë]l|dieu|[ée]glise|saint|patrie|guerre|soldat|drapeau|revue|partisan|religi/i;
    async function renderBlind(host, T) {
        L().injectCss(); const tr = await T.tree(), D = await L().data('l9a-chansons.json.gz'), rows = (D?.rows || []).filter(r => r.y && r.t && !NOT_FOR_GAMES.test(`${r.t} ${r.sentence || ''}`));
        if (!rows.length) { host.innerHTML = T.empty(i18n('Les chansons d’époque ne sont pas installées.'), {icon: '🎵'}); return; }
        let list = shuffle(rows), k = 0, teams = 2, pts = [0, 0, 0, 0], shown = false;
        const alive = y => tr.people.filter(p => H().play(p) && p.by && p.by <= y && (!p.dy || p.dy >= y)).sort((a, b) => Math.abs(y - a.by - 20) - Math.abs(y - b.by - 20))[0];
        const draw = () => { const r = list[k % list.length], who = alive(r.y);
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Celui qui anime ouvre le lien sans montrer l’écran, chante ou fait écouter le début ; les autres devinent le titre (1 point) et l’année à dix ans près (1 point de plus). L’app ne joue aucun son : seulement des liens ↗ vers les partitions du domaine public et Wikipédia.'))}</p>
                <div class="h-l21-panel"><span class="pk-lab">${esc(i18n('Les équipes'))}</span>${H().seg('teams', [['2', '2'], ['3', '3'], ['4', '4']], String(teams))}</div>
                <div class="h-l21t-play" data-blind><div class="h-l21t-score">${Array.from({length: teams}, (_, i) => `<span>${esc(i18n('Équipe {n}', {n: String(i + 1)}))} : <b data-blind-pts="${i}">${pts[i]}</b> <button type="button" class="button small secondary" data-blind-add="${i}">+1</button></span>`).join('')}</div>
                <p class="h-l21t-q">${esc(i18n('Chanson {k}', {k: String(k + 1)}))}</p><div class="h-l21t-btns">${r.score?.url ? H().src(r.score.url, i18n('Partition (IMSLP, domaine public)')) : ''} ${r.wp ? H().src(r.wp, i18n('Wikipédia')) : ''}</div>
                ${shown ? `<div data-blind-answer><p class="h-l21-big">${esc(r.t)}</p><p>${esc(i18n('En {y}', {y: String(r.y)}))}${r.authors?.length ? ` · ${esc(r.authors.map(a => a[0]).join(', '))}` : ''}</p>${r.sentence ? `<p class="h-l21-note">« ${esc(r.sentence)} » ${H().src(r.wp, i18n('Wikipédia, CC BY-SA'))}</p>` : ''}${who ? `<p>${esc(T.g(who, 'Cette année-là, {name} avait {n} ans.', 'Cette année-là, {name} avait {n} ans.', {name: T.name(who), n: String(r.y - who.by)}))}</p>` : ''}</div>` : ''}
                <div class="h-l21t-btns" style="margin-top:8px">${shown ? `<button type="button" class="button" data-blind-next>${esc(i18n('Chanson suivante →'))}</button>` : `<button type="button" class="button" data-blind-show>${esc(i18n('👀 Révéler la réponse'))}</button>`}</div></div>`; };
        host.addEventListener('click', e => { const s = e.target.closest('[data-seg] [data-v]'); if (s) { teams = Number(s.dataset.v); draw(); return; }
            const a = e.target.closest('[data-blind-add]'); if (a) { pts[Number(a.dataset.blindAdd)]++; draw(); return; }
            if (e.target.closest('[data-blind-show]')) { shown = true; draw(); } if (e.target.closest('[data-blind-next]')) { k++; shown = false; draw(); } });
        draw();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => H().print(i18n('Le blind test des chansons d’époque'), L().textPages(i18n('Les réponses de l’animateur'), list.map((r, i) => `${i + 1}. ${r.t} — ${r.y}`), {size: 5}))}});
    }
    F.push({key: 'blind-test', group: 'jouer', icon: '🎵', title: 'Le blind test des chansons d’époque', desc: 'Des chansons du temps des ancêtres : l’animateur fait écouter (liens vers les partitions du domaine public), les équipes devinent le titre et l’année. Aucun son copié dans l’app.', render: renderBlind});
    ext.tresorRelated['blind-test'] = [[i18n('🎶 Les tubes de chaque époque'), () => ext.tresors.open('tubes-epoque')]];

    /* ═════════ 🎭 20. Les métiers à mimer ou à dessiner ═════════ */
    B.tradeIndex = M => { const list = []; (M?.trades || []).forEach(t => [t.name, t.fem, ...(t.variants || []), t.key].filter(Boolean).forEach(w => list.push([H().fold(w), t]))); return list.sort((a, b) => b[0].length - a[0].length); };
    /** le même métier revient chez des centaines de personnes : cherché une fois, puis retenu avec la liste */
    B.classify = (idx, occ) => { const f = H().fold(occ); if (!f) return null; const known = idx.known ||= new Map(); if (known.has(f)) return known.get(f);
        let hit = null; for (const [w, t] of idx) if (w.length > 2 && f.includes(w) && new RegExp(`(^|[^a-z])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^a-z])`).test(f)) { hit = t; break; }
        known.set(f, hit); return hit; };
    B.tradeCards = async (T, tr) => { const M = await L().data('metiers-anciens.json'), idx = B.tradeIndex(M), cards = new Map();
        tr.people.filter(H().play).forEach(p => { if (!p.occ) return; const t = B.classify(idx, p.occ), key = t ? t.key : H().fold(p.occ); if (!cards.has(key)) cards.set(key, {name: t ? t.name : p.occ, desc: t?.desc || '', tools: t?.tools || [], dom: t?.domain || '', who: []}); cards.get(key).who.push(p); });
        const fam = [...cards.values()], extra = shuffle((M?.trades || []).filter(t => !cards.has(t.key) && t.tools?.length), T.rng(5)).slice(0, Math.max(0, 16 - fam.length)).map(t => ({name: t.name, desc: t.desc, tools: t.tools || [], dom: t.domain, who: []}));
        return {cards: [...fam, ...extra], M}; };
    async function renderMime(host, T) {
        L().injectCss(); const tr = await T.tree(), {cards, M} = await B.tradeCards(T, tr);
        if (!cards.length) { host.innerHTML = T.empty(i18n('Le dictionnaire des métiers anciens n’est pas installé.'), {icon: '🎭'}); return; }
        let deck = shuffle(cards), k = -1, timer = null, left = 60, pts = [0, 0], team = 0;
        const draw = () => { const c = deck[k], how = k >= 0 ? (k % 2 ? 'draw' : 'mime') : '';
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les métiers de la famille (et quelques autres d’autrefois) : on tire une carte, on la lit sans la montrer, puis on mime ou on dessine pendant une minute. Son équipe doit trouver le métier.'))} ${H().src(M?.sources?.[2]?.[1] || 'https://fr.wikipedia.org/wiki/Liste_des_anciens_m%C3%A9tiers', i18n('Les métiers anciens'))}</p>
                <div class="h-l21t-play" data-mime><div class="h-l21t-score"><span>${esc(i18n('Équipe {n}', {n: '1'}))} : <b>${pts[0]}</b></span><span>${esc(i18n('Équipe {n}', {n: '2'}))} : <b>${pts[1]}</b></span><span>${esc(i18n('À l’équipe {n} de jouer', {n: String(team + 1)}))}</span></div>
                ${c ? `<p class="h-l21t-q" data-mime-card>${how === 'mime' ? '✋ ' + esc(i18n('À mimer :')) : '✏️ ' + esc(i18n('À dessiner :'))} ${esc(c.name)}</p><p>${esc(c.desc)}</p>${c.tools.length ? `<p class="h-l21-note">${esc(i18n('Ses outils : {list}', {list: c.tools.slice(0, 4).join(', ')}))}</p>` : ''}${c.who.length ? `<p>${esc(i18n('Dans la famille : {list}', {list: c.who.slice(0, 3).map(p => T.name(p)).join(', ')}))}</p>` : ''}<p class="h-l21-big" data-mime-left>⏱ ${left}</p>` : `<p class="h-l21t-q">${esc(i18n('{n} cartes dans le paquet', {n: String(deck.length)}))}</p>`}
                <div class="h-l21t-btns"><button type="button" class="button" data-mime-draw>${esc(i18n('🎴 Tirer une carte'))}</button>${c ? `<button type="button" class="button secondary" data-mime-win>${esc(i18n('✓ Trouvé !'))}</button><button type="button" class="button secondary" data-mime-pass>${esc(i18n('✗ Pas trouvé'))}</button>` : ''}</div></div>`; };
        const tick = () => { clearInterval(timer); left = 60; timer = setInterval(() => { const el = host.querySelector('[data-mime-left]'); if (!el) { clearInterval(timer); return; } left = Math.max(0, left - 1); el.textContent = `⏱ ${left}`; if (!left) clearInterval(timer); }, 1000); };
        host.addEventListener('click', e => { if (e.target.closest('[data-mime-draw]')) { k = (k + 1) % deck.length; draw(); tick(); }
            if (e.target.closest('[data-mime-win]')) { pts[team]++; team = 1 - team; clearInterval(timer); k = (k + 1) % deck.length; draw(); tick(); }
            if (e.target.closest('[data-mime-pass]')) { team = 1 - team; clearInterval(timer); k = (k + 1) % deck.length; draw(); tick(); } });
        draw();
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const pages = []; for (let i = 0; i < deck.length; i += 12) pages.push(H().a4(deck.slice(i, i + 12).map((c, j) => { const x = 10 + (j % 3) * 64, y = 12 + Math.floor(j / 3) * 69;
            return `<rect x="${x}" y="${y}" width="62" height="66" fill="#fffdf6" stroke="#111" stroke-width="0.5"/><text x="${x + 31}" y="${y + 12}" text-anchor="middle" font-size="9">${(i + j) % 2 ? '✏️' : '✋'}</text><text x="${x + 31}" y="${y + 24}" text-anchor="middle" font-size="5" font-weight="700">${H().x(c.name)}</text>${H().lines(x + 31, y + 32, H().wrap(c.desc, 36).slice(0, 6), 3.2, 1.3, 'text-anchor="middle"')}`; }).join('')));
            H().print(i18n('Les métiers à mimer ou à dessiner'), pages); }}});
    }
    F.push({key: 'metiers-mimer', group: 'jouer', icon: '🎭', title: 'Les métiers à mimer ou à dessiner', desc: 'Sabotier, couturière, forgeron… les métiers des ancêtres en cartes : on mime ou on dessine en une minute, son équipe devine. Cartes à imprimer aussi.', render: renderMime});

    /* ═════════ 🪙 21. Survivre en 1850 (le budget d'une vraie famille) ═════════ */
    async function renderSurvive(host, T) {
        L().injectCss(); const tr = await T.tree(), E = ext.tresorEpoque;
        const LP = await L().data('l8a-leplay.json.gz'), rows = (LP?.rows || []).filter(r => r.country === 'France' && r.total > 0 && r.food_pct > 0);
        if (!rows.length || !E?.prixData) { host.innerHTML = T.empty(i18n('Les budgets de familles d’autrefois ne sont pas installés.'), {icon: '🪙'}); return; }
        let year = 1850, fam = null, guess = {food: 50, cer: 20}, shown = false, score = 0, round = 0;
        const pick = () => { const near = rows.slice().sort((a, b) => Math.abs(a.year - year) - Math.abs(b.year - year)); const anc = tr.people.filter(p => H().play(p) && p.occ && p.by && p.by < year && (!p.dy || p.dy > year)); const f = H().fold;
            fam = near.find(r => anc.some(p => { try { return new RegExp(r.jobs, 'i').test(f(p.occ)); } catch (_) { return false; } })) || near[round % Math.min(4, near.length)]; };
        const draw = async () => {
            const D = await E.prixData(T, year, '').catch(() => null), pain = D?.goods?.find(g => g.g === 'pain'), wage = D?.wageMo?.text, kg = D?.wage && pain ? D.wage / pain.native : null;
            const anc = tr.people.filter(p => H().play(p) && p.by && p.by <= year && (!p.dy || p.dy >= year)).slice(0, 6);
            const fmt = n => Number(n).toLocaleString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {maximumFractionDigits: 0});
            host.innerHTML = `<div class="h-l21-panel h-l21-form h-tr-noprint"><label>${esc(i18n('L’année'))}<input type="number" name="y" min="1830" max="1890" value="${year}" style="width:6.5em" data-sv-year></label></div>
                <div class="h-l21t-play" data-survive><p class="h-l21t-q">${esc(i18n('La famille d’un {job} ({place}), en {y}', {job: fam.job, place: fam.place, y: String(fam.year)}))}</p>
                <p>${esc(i18n('Toute l’année, la famille gagne {total} francs (le travail de chacun, et ce qu’elle produit elle-même). Combien de francs sur 100 vont à la nourriture ? Et au pain et aux céréales ?', {total: fmt(fam.total)}))}</p>
                <label style="display:grid;gap:4px;max-width:420px">${esc(i18n('La nourriture : {n} % du budget', {n: String(guess.food)}))}<input type="range" min="10" max="90" value="${guess.food}" data-sv="food" ${shown ? 'disabled' : ''}></label>
                <label style="display:grid;gap:4px;max-width:420px">${esc(i18n('Le pain et les céréales : {n} % du budget', {n: String(guess.cer)}))}<input type="range" min="0" max="60" value="${guess.cer}" data-sv="cer" ${shown ? 'disabled' : ''}></label>
                ${shown ? `<div data-sv-answer><p class="h-l21-big">${esc(i18n('En vrai : {f} % pour manger, dont {c} % de pain et de céréales.', {f: String(fam.food_pct), c: String(fam.cereals_pct)}))}</p><p>${esc(i18n('Il leur restait donc {n} francs par an pour le logement, les habits, le chauffage, l’éclairage et tout le reste.', {n: fmt(fam.total - fam.food)}))}</p><p class="h-l21-note">${H().src(fam.page, i18n('Le budget de cette famille (Le Play, Les Ouvriers des deux mondes, domaine public)'))}</p></div>` : ''}
                <div class="h-l21t-score"><span>${esc(i18n('Score : {s}', {s: String(score)}))}</span></div>
                <div class="h-l21t-btns">${shown ? `<button type="button" class="button" data-sv-next>${esc(i18n('Une autre famille →'))}</button>` : `<button type="button" class="button" data-sv-check>${esc(i18n('✓ Vérifier'))}</button>`}</div></div>
                <div class="h-l21-grid" style="margin-top:12px">${wage ? `<div class="h-l21-card"><h4>${esc(i18n('Une journée de journalier'))}</h4><p class="h-l21-big">${esc(wage)}</p>${kg ? `<p>${esc(i18n('soit environ {kg} kg de pain', {kg: (Math.round(kg * 10) / 10).toLocaleString()}))}</p>` : ''}<p class="h-l21-note">${esc(i18n('D’après le 🪙 Convertisseur d’autrefois (ordre de grandeur).'))}</p></div>` : ''}
                ${anc.length ? `<div class="h-l21-card"><h4>${esc(i18n('Dans la famille cette année-là'))}</h4><ul class="h-l21-list">${anc.map(p => `<li>${esc(i18n('{name} : {n} ans', {name: T.name(p), n: String(year - p.by)}))}${p.occ ? ` · ${esc(p.occ)}` : ''}</li>`).join('')}</ul></div>` : ''}</div>
                <p class="h-l21-note">${esc(i18n('Les budgets viennent de vraies familles étudiées par Frédéric Le Play et ses élèves entre 1844 et 1886, recopiés du livre de 1890 qui les compare.'))} ${H().src(LP.url, i18n('Le livre (Internet Archive, domaine public)'))}</p>`;
        };
        host.addEventListener('input', e => { const s = e.target.closest('[data-sv]'); if (s) { guess[s.dataset.sv] = Number(s.value); s.previousSibling.textContent = s.dataset.sv === 'food' ? i18n('La nourriture : {n} % du budget', {n: s.value}) : i18n('Le pain et les céréales : {n} % du budget', {n: s.value}); } });
        host.addEventListener('change', e => { if (e.target.matches('[data-sv-year]')) { year = Math.max(1830, Math.min(1890, Number(e.target.value) || 1850)); shown = false; pick(); draw(); } });
        host.addEventListener('click', e => { if (e.target.closest('[data-sv-check]')) { shown = true; score += Math.max(0, 10 - Math.round(Math.abs(guess.food - fam.food_pct) / 3)) + Math.max(0, 10 - Math.round(Math.abs(guess.cer - fam.cereals_pct) / 2)); draw(); }
            if (e.target.closest('[data-sv-next]')) { round++; const others = rows.filter(r => r !== fam); fam = others[Math.floor(Math.random() * others.length)] || fam; shown = false; guess = {food: 50, cer: 20}; draw(); } });
        pick(); await draw();
    }
    F.push({key: 'survivre-1850', group: 'jouer', icon: '🪙', title: 'Survivre en 1850', desc: 'Le budget d’une vraie famille ouvrière du temps des ancêtres : combien pour manger, pour le pain ? Devine, puis compare avec les vrais chiffres (Le Play, domaine public).', render: renderSurvive});
    ext.tresorRelated['survivre-1850'] = [[i18n('🧺 Le prix des choses'), () => ext.tresors.open('prix-des-choses')]];

    /* ═════════ 🪀 22. Les jeux d'autrefois et les comptines ═════════ */
    const OLD_GAMES = [
        ['marelle', N('La marelle'), N('On trace à la craie des cases numérotées de la « Terre » au « Ciel ». On lance un caillou dans la case 1, on saute à cloche-pied dans les cases sans marcher sur les traits ni dans celle du caillou, on revient en le ramassant ; puis on vise la case 2, et ainsi de suite.'), 'Marelle'],
        ['osselets', N('Les osselets'), N('Cinq petits os (ou cubes) : on en lance un en l’air et, avant qu’il retombe, on ramasse ceux qui sont au sol, un par un, puis deux par deux… Celui qui fait tomber l’osselet passe son tour.'), 'Osselets'],
        ['colin', N('Colin-maillard'), N('Un joueur a les yeux bandés et cherche les autres, qui l’entourent en faisant du bruit. Celui qu’il attrape doit être reconnu au toucher ; s’il le nomme, c’est à lui d’avoir les yeux bandés.'), 'Colin-maillard'],
        ['mouton', N('Saute-mouton'), N('Les joueurs se mettent en file, courbés, les mains sur les genoux. Le dernier saute par-dessus chacun en prenant appui sur son dos, puis se courbe à son tour au bout de la file.'), 'Saute-mouton'],
        ['chat', N('Le chat perché'), N('Le « chat » court après les autres. On est à l’abri quand on est perché (sur un banc, une marche) ; celui qui est touché au sol devient le chat.'), 'Chat perché'],
        ['billes', N('Les billes'), N('On trace un triangle ou on creuse un petit trou : chacun pousse sa bille d’une pichenette du pouce pour sortir celles des autres du triangle, ou pour la mettre dans le trou en premier. Les billes gagnées sont gardées… ou rendues, selon ce qu’on a décidé avant.'), 'Billes (jeu)'],
        ['cerceau', N('Le cerceau'), N('On fait rouler un grand cerceau de bois en le poussant avec une baguette, en courant à côté, le plus loin possible sans le laisser tomber. On peut faire des courses ou des slaloms.'), 'Cerceau'],
        ['toupie', N('La toupie'), N('On enroule une ficelle autour de la toupie, puis on la lance d’un coup sec : celle qui tourne le plus longtemps a gagné. On peut aussi essayer de faire tomber celle des autres.'), 'Toupie'],
        ['corde', N('La corde à sauter'), N('Deux joueurs tournent une longue corde, les autres entrent sauter à tour de rôle en chantant une comptine ; celui qui se prend les pieds dans la corde prend la place d’un tourneur.'), 'Corde à sauter'],
        ['soleil', N('Un, deux, trois, soleil'), N('Un joueur, face au mur, compte « un, deux, trois, soleil ! » puis se retourne. Les autres avancent pendant qu’il compte et s’immobilisent quand il se retourne : celui qui bouge encore retourne au départ. Le premier qui touche le mur a gagné.'), 'Un, deux, trois, soleil'],
        ['quilles', N('Les quilles'), N('On dresse les quilles de bois et on les renverse en lançant une boule depuis une ligne. Chaque quille tombée compte un point ; les règles et le nombre de quilles changent d’un pays à l’autre.'), 'Jeu de quilles'],
    ];
    const RHYMES = [[N('Am stram gram'), N('pour choisir qui commence ou qui « y est » : on désigne chacun tour à tour à chaque syllabe.')], [N('Une poule sur un mur'), N('autre comptine pour désigner celui qui « y est ».')], [N('Il court, il court, le furet'), N('une ronde : un anneau passe de main en main en cachette, celui du milieu doit deviner où il est.')], [N('Pomme de reinette et pomme d’api'), N('pour compter les poings tendus : le poing touché au dernier mot se retire.')], [N('Promenons-nous dans les bois'), N('une ronde avant le jeu du loup : à la fin, le loup est prêt… et tout le monde se sauve.')], [N('Un, deux, trois, nous irons au bois'), N('pour apprendre à compter jusqu’à douze en chantant.')]];
    async function renderOldGames(host, T) {
        L().injectCss(); const tr = await T.tree(), D = await L().data('td-jeux.json.gz'), f = D?.fields || [], col = k => f.indexOf(k);
        const fam = tr.people.filter(H().safe).flatMap(p => [p.bplace, p.dplace]).map(id => tr.places[id]).filter(pl => pl && pl.lat != null);
        const dist = r => { const la = r[col('lat')], lo = r[col('lon')]; if (la == null || !fam.length) return 1e9; return Math.min(...fam.map(p => Math.hypot(p.lat - la, (p.lng - lo) * Math.cos(la * Math.PI / 180)))); };
        const reg = (D?.rows || []).slice().sort((a, b) => dist(a) - dist(b)).slice(0, 12);
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les jeux de la cour de récréation et des veillées, avec leurs règles racontées simplement (écrites pour l’app), et les comptines pour savoir qui commence.'))}</p>
            <h3>${esc(i18n('Les jeux d’autrefois'))}</h3><div class="h-l21-grid" data-oldgames>${OLD_GAMES.map(([k, t, r, w]) => `<article class="h-l21-card" data-oldgame="${k}"><h4>${esc(i18n(t))}</h4><p>${esc(i18n(r))}</p>${L().wps(w, i18n('En savoir plus'))}</article>`).join('')}</div>
            <h3>${esc(i18n('Les comptines'))}</h3><ul class="h-l21-list" data-rhymes>${RHYMES.map(([t, u]) => `<li><b>${esc(i18n(t))}</b> : ${esc(i18n(u))} ${L().wps(t, '↗')}</li>`).join('')}</ul>
            ${reg.length ? `<h3>${esc(i18n('Les jeux des régions de la famille'))}</h3><ul class="h-l21-list" data-regional>${reg.map(r => `<li data-i18n-off lang="fr"><b>${esc(r[col('n')])}</b>${r[col('region')] ? ` · ${esc(r[col('region')])}` : ''}<br><small>« ${esc(String(r[col('ex')] || '').slice(0, 260))} »</small> ${H().src(`https://fr.wikipedia.org/wiki/${encodeURIComponent(String(r[col('frwiki')] || r[col('n')]).replace(/ /g, '_'))}`, i18n('Wikipédia, CC BY-SA'))}</li>`).join('')}</ul>` : ''}`;
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Les jeux d’autrefois et les comptines'), host, '.h-l21-grid{display:grid;grid-template-columns:1fr 1fr;gap:4mm}.h-l21-card{border:1px solid #111;padding:3mm;break-inside:avoid}.h-l21-src{display:none}')}});
    }
    F.push({key: 'jeux-autrefois', group: 'jouer', icon: '🪀', title: 'Les jeux d’autrefois et les comptines', desc: 'La marelle, les osselets, le chat perché, la toupie… les règles racontées simplement, les comptines pour savoir qui commence, et les jeux des régions de la famille.', render: renderOldGames});

    /* ═════════ 🎁 23. Le père Noël secret par branche ═════════ */
    /** le tirage : chacun offre à quelqu'un d'autre ; mode : any | same (dans sa branche) | other (une autre branche) → [[donneur, receveur]] ou null */
    B.santa = (people, mode, seed) => { const R = ext.tresors.T.rng(seed), ok = (a, b) => a !== b && (mode === 'any' || (mode === 'same' ? a.br === b.br : a.br !== b.br));
        const groups = mode === 'same' ? [...new Set(people.map(p => p.br))].map(br => people.filter(p => p.br === br)) : [people], out = [];
        for (const g of groups) { if (g.length < 2) return null; let done = null; for (let t = 0; t < 300 && !done; t++) { const r = shuffle(g, R); if (g.every((a, i) => ok(a, r[i]))) done = g.map((a, i) => [a, r[i]]); } if (!done) return null; out.push(...done); }
        return out; };
    async function renderSanta(host, T) {
        L().injectCss(); let seed = Date.now() % 100000, pairs = null;
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Une personne par ligne, avec sa branche après un tiret : « Paul — MAZAUD ». Le tirage se fait sur l’ordinateur et n’est gardé nulle part : imprime les petits papiers, ou passe l’ordinateur à chacun pour qu’il découvre son nom.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-santa-form data-lc-nosubmit><label class="h-l21t-wide">${esc(i18n('Les participants'))}<textarea name="list" rows="7" maxlength="3000" placeholder="${esc('Paul — MAZAUD\nLucie — MAZAUD\nJeanne — LACOMBE\nMarc — LACOMBE\nNina — DURAND\nHugo — VALOMBRE')}"></textarea></label>
            <div><span class="pk-lab">${esc(i18n('La règle'))}</span>${H().seg('mode', [['other', i18n('Toujours quelqu’un d’une autre branche')], ['same', i18n('Dans sa propre branche')], ['any', i18n('Tout le monde ensemble')]], 'other')}</div>
            <label>${esc(i18n('Le budget du cadeau'))}<input name="budget" maxlength="30" placeholder="20 €"></label><button type="button" class="button" data-santa-go>${esc(i18n('🎲 Tirer au sort'))}</button></form><div data-santa-out></div>`;
        const form = host.querySelector('[data-santa-form]'), out = host.querySelector('[data-santa-out]');
        const read = () => form.elements.list.value.split('\n').map(l => l.trim()).filter(Boolean).slice(0, 80).map(l => { const [n, br] = l.split(/\s+[—–-]\s+|\s*;\s*/); return {n: (n || l).trim().slice(0, 40), br: H().fold(br || '—')}; });
        const show = () => { if (!pairs) { out.innerHTML = T.empty(i18n('Tirage impossible avec cette règle : il faut au moins deux personnes (et deux branches si chacun offre à une autre branche).'), {icon: '🎁'}); T.actions(host, {}); return; }
            out.innerHTML = `<ul class="h-l21-list" data-santa-list>${pairs.map(([a], i) => `<li><b>${esc(a.n)}</b> <button type="button" class="button small secondary" data-santa-see="${i}">${esc(i18n('👀 Voir à qui j’offre'))}</button> <span data-santa-to="${i}" hidden></span></li>`).join('')}</ul><p class="h-l21t-btns"><button type="button" class="button secondary" data-santa-again>${esc(i18n('↶ Refaire le tirage'))}</button></p>`;
            T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const b = form.elements.budget.value.trim(), pages = []; for (let i = 0; i < pairs.length; i += 10) pages.push(H().a4(pairs.slice(i, i + 10).map(([a, r], j) => { const x = 10 + (j % 2) * 96, y = 12 + Math.floor(j / 2) * 56;
                return `<rect x="${x}" y="${y}" width="94" height="52" fill="#fff" stroke="#999" stroke-width="0.3" stroke-dasharray="2 1.5"/><line x1="${x}" y1="${y + 18}" x2="${x + 94}" y2="${y + 18}" stroke="#bbb" stroke-width="0.3" stroke-dasharray="1 1"/>${L().flake(x + 8, y + 9, 4, '#1f4e9a')}<text x="${x + 47}" y="${y + 11}" text-anchor="middle" font-size="5.5" font-weight="700">${H().x(a.n)}</text><text x="${x + 47}" y="${y + 30}" text-anchor="middle" font-size="4.2">${H().x(i18n('Tu offres un cadeau à'))}</text><text x="${x + 47}" y="${y + 40}" text-anchor="middle" font-size="7" font-weight="700" fill="#b3261e">${H().x(r.n)}</text>${b ? `<text x="${x + 47}" y="${y + 48}" text-anchor="middle" font-size="3.6">${H().x(i18n('Budget : {b}', {b}))}</text>` : ''}`; }).join('')));
                H().print(i18n('Le père Noël secret'), pages); }}}); };
        const go = () => { const ppl = read(); pairs = B.santa(ppl, H().segVal(form, 'mode'), seed); show(); };
        form.addEventListener('click', e => { const s = e.target.closest('[data-seg] [data-v]'); if (s) s.parentElement.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b === s))); if (e.target.closest('[data-santa-go]')) go(); });
        out.addEventListener('click', e => { const s = e.target.closest('[data-santa-see]'); if (s) { const i = Number(s.dataset.santaSee), sp = out.querySelector(`[data-santa-to="${i}"]`); if (sp.hidden) { sp.hidden = false; sp.textContent = `🎁 ${pairs[i][1].n}`; setTimeout(() => { sp.hidden = true; }, 4000); } }
            if (e.target.closest('[data-santa-again]')) { seed++; go(); } });
    }
    F.push({key: 'pere-noel-secret', group: 'jouer', icon: '🎁', title: 'Le père Noël secret par branche', desc: 'Chacun tire au sort la personne à qui offrir un cadeau, dans sa branche ou dans une autre : le tirage se fait sur l’ordinateur, rien n’est gardé, et les petits papiers s’impriment.', render: renderSanta});

    /* ═════════ 🕰️ 24. L'horloge des ancêtres (aussi en widget) ═════════ */
    /** les douze ancêtres de l'horloge (un par heure) : la lignée, des parents vers les plus anciens */
    B.clock12 = (T, tr) => H().lineage(T, tr, 8).filter(x => x.gen > 0).slice(0, 12).map(x => x.p);
    B.clockSvg = (T, tr, now = new Date(), size = 300) => { const ppl = B.clock12(T, tr), c = 150, r = H().r, h = now.getHours() % 12, m = now.getMinutes();
        const hand = (ang, len, w, col) => `<line x1="${c}" y1="${c}" x2="${r(c + Math.sin(ang) * len)}" y2="${r(c - Math.cos(ang) * len)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
        let s = `<circle cx="${c}" cy="${c}" r="146" fill="#fffdf6" stroke="#111" stroke-width="4"/>`;
        for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, p = ppl[(k + 11) % 12], x = r(c + Math.sin(a) * 112), y = r(c - Math.cos(a) * 112), cur = (k || 12) % 12 === h;
            s += `<g data-hour="${k || 12}"><circle cx="${x}" cy="${y}" r="26" fill="${cur ? '#2a7de1' : '#fff'}" stroke="#111" stroke-width="1.5"/><text x="${x}" y="${r(y - 8)}" text-anchor="middle" font-size="11" font-weight="700" fill="${cur ? '#fff' : '#111'}">${k || 12}</text>${p ? `<text x="${x}" y="${r(y + 5)}" text-anchor="middle" font-size="9" fill="${cur ? '#fff' : '#111'}">${H().x((p.first || '').slice(0, 10))}</text><text x="${x}" y="${r(y + 15)}" text-anchor="middle" font-size="7.5" fill="${cur ? '#fff' : '#555'}">${H().x(String(p.by || ''))}</text>` : ''}</g>`; }
        s += hand((h + m / 60) * Math.PI / 6, 60, 7, '#111') + hand(m * Math.PI / 30, 85, 4, '#2a7de1') + `<circle cx="${c}" cy="${c}" r="7" fill="#111"/>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="${size}" height="${size}" font-family="Georgia,serif" role="img" aria-label="${esc(i18n('L’horloge des ancêtres'))}">${s}</svg>`; };
    B.hourOf = (T, tr, now = new Date()) => { const ppl = B.clock12(T, tr), h = now.getHours() % 12 || 12; return {h, p: ppl[(h - 1) % 12] || null}; };
    async function renderClock(host, T) {
        L().injectCss(); const tr = await T.tree(), ppl = B.clock12(T, tr);
        if (!ppl.length) { host.innerHTML = T.empty(i18n('Il faut des ancêtres connus pour remplir l’horloge.'), {icon: '🕰️'}); return; }
        const draw = () => { if (!host.isConnected) { clearInterval(host._t); return; } const {h, p} = B.hourOf(T, tr);
            host.innerHTML = `<div class="h-l21t-two"><div class="h-l21t-svgbox" data-clock>${B.clockSvg(T, tr)}</div><div class="h-l21t-play"><p class="h-l21t-q" data-clock-hour>${p ? esc(i18n('Il est {h} heure(s) : c’est l’heure de {name}.', {h: String(h), name: T.name(p)})) : esc(i18n('Il est {h} heure(s).', {h: String(h)}))}</p>${p ? `<p>${esc(T.story(tr, p).slice(0, 3).join(' '))}</p><p>${personBtn(T, p)}</p>` : ''}<p class="h-l21-note">${esc(i18n('Un ancêtre par heure : 1 h et 2 h, les parents ; puis les grands-parents, et ainsi de suite. L’horloge existe aussi en widget du tableau de bord.'))}</p></div></div>`; };
        draw(); clearInterval(host._t); host._t = setInterval(draw, 30000);
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => H().print(i18n('L’horloge des ancêtres'), [H().a4(`<text x="105" y="24" text-anchor="middle" font-size="9" font-weight="700">${H().x(i18n('L’horloge des ancêtres'))}</text><g transform="translate(15 40) scale(0.6)">${B.clockSvg(T, tr, new Date(2000, 0, 1, 10, 10)).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>${H().lines(20, 240, ppl.map((p, i) => `${i + 1} h : ${T.name(p)} (${T.life(p)})`), 4.2, 1.35)}`)])}});
    }
    F.push({key: 'horloge-ancetres', group: 'jouer', icon: '🕰️', title: 'L’horloge des ancêtres', desc: 'Une horloge dont chaque heure porte un ancêtre : à 1 h le père, à 2 h la mère, puis les grands-parents… À chaque heure, son histoire. Aussi en widget.', render: renderClock});

    /* ═════════ 💡 25. « Le saviez-vous ? » du jour (aussi en widget) ═════════ */
    /** des petits faits tirés de l'arbre (et du dictionnaire des métiers) → [{icon, text, pid}] */
    B.facts = async (T, tr) => {
        const S = tr.people.filter(H().safe), out = [], fmtList = l => T.and(l.slice(0, 3));
        (ext.L21b?.records ? ext.L21b.records(T, tr) : []).forEach(r => out.push({icon: r.icon, text: i18n('{title} : {who}, {value}.', {title: r.title, who: r.text, value: r.value}), pid: r.who[0]?.id}));
        const firsts = new Map(); S.forEach(p => { const f = (p.first || '').split(/[\s-]/)[0]; if (f) firsts.set(f, [...(firsts.get(f) || []), p]); });
        [...firsts].filter(([, l]) => l.length > 1).sort((a, b) => b[1].length - a[1].length).slice(0, 3).forEach(([f, l]) => out.push({icon: '👶', text: i18n('Le prénom {first} a été donné {n} fois dans la famille : {list}.', {first: f, n: String(l.length), list: fmtList(l.map(p => T.name(p)))}), pid: l[0].id}));
        const bdays = new Map(); S.filter(p => p.bd).forEach(p => { const k = p.bd.slice(5); bdays.set(k, [...(bdays.get(k) || []), p]); });
        [...bdays].filter(([, l]) => l.length > 1).slice(0, 3).forEach(([k, l]) => out.push({icon: '🎂', text: i18n('{list} sont nés le même jour de l’année : le {day}.', {list: fmtList(l.map(p => T.name(p))), day: T.dayMonth(Number(k.slice(0, 2)), Number(k.slice(3)))}), pid: l[0].id}));
        tr.families.filter(f => f.my).forEach(f => [f.a, f.b].map(id => tr.byId.get(id)).filter(p => H().safe(p) && p.by && f.my - p.by >= 14 && f.my - p.by <= 22).slice(0, 1).forEach(p => out.push({icon: '💍', text: T.g(p, '{name} s’est marié à {n} ans, en {y}.', '{name} s’est mariée à {n} ans, en {y}.', {name: T.name(p), n: String(f.my - p.by), y: String(f.my)}), pid: p.id})));
        const M = await L().data('metiers-anciens.json'); if (M) { const idx = B.tradeIndex(M); S.filter(p => p.occ).slice(0, 40).forEach(p => { const t = B.classify(idx, p.occ); if (t?.desc) { const frag = v => `<span data-i18n-off lang="fr">${esc(v)}</span>`; // (le métier tel qu'il est écrit sur la fiche et sa définition du dictionnaire livré, en français : des données, pas l'interface)
                    out.push({icon: '🛠️', text: i18n('{name} était {occ} : {desc}', {name: T.name(p), occ: p.occ, desc: t.desc}), html: esc(i18n('{name} était {occ} : {desc}', {name: '\u0001N', occ: '\u0001O', desc: '\u0001D'})).replace('\u0001N', () => esc(T.name(p))).replace('\u0001O', () => frag(p.occ)).replace('\u0001D', () => frag(t.desc)), pid: p.id}); } }); }
        const pl = new Map(); S.forEach(p => { const n = T.place(tr, p.bplace); if (n) pl.set(n, (pl.get(n) || 0) + 1); }); const top = [...pl].sort((a, b) => b[1] - a[1])[0];
        if (top && top[1] > 1) out.push({icon: '📍', text: i18n('{n} personnes de l’arbre sont nées à {place}.', {n: String(top[1]), place: top[0]})});
        return out;
    };
    async function renderFacts(host, T) {
        L().injectCss(); const tr = await T.tree(), facts = await B.facts(T, tr);
        if (!facts.length) { host.innerHTML = T.empty(i18n('Pas encore assez de dates, de lieux ou de métiers dans l’arbre.'), {icon: '💡'}); return; }
        let k = L().day() % facts.length;
        const draw = () => { const f = facts[k]; host.innerHTML = `<div class="h-l21t-play" data-facts-day><p class="h-l21-note">${esc(i18n('Le saviez-vous ?'))}</p><p class="h-l21t-q" data-fact>${esc(f.icon)} ${f.html || esc(f.text)}</p>${f.pid ? `<p>${personBtn(T, tr.byId.get(f.pid))}</p>` : ''}<div class="h-l21t-btns"><button type="button" class="button secondary" data-fact-next>${esc(i18n('💡 Un autre'))}</button></div></div>
            <h3>${esc(i18n('Tous les faits de l’arbre ({n})', {n: String(facts.length)}))}</h3><ul class="h-l21-list" data-facts-all>${facts.map(x => `<li>${esc(x.icon)} ${x.html || esc(x.text)}</li>`).join('')}</ul><p class="h-l21-note">${esc(i18n('Chaque fait vient des fiches (ni les vivants ni les fiches confidentielles) ; les métiers, du dictionnaire des métiers anciens livré avec l’app. Un fait différent chaque jour, aussi en widget du tableau de bord.'))}</p>`; };
        host.addEventListener('click', e => { if (e.target.closest('[data-fact-next]')) { k = (k + 1) % facts.length; draw(); } });
        draw(); T.actions(host, {print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Le saviez-vous ?'), host.querySelector('[data-facts-all]'))}});
    }
    F.push({key: 'saviez-vous', group: 'jouer', icon: '💡', title: '« Le saviez-vous ? » du jour', desc: 'Chaque jour, un petit fait étonnant tiré de l’arbre : un record, un prénom qui revient, deux anniversaires le même jour, un vieux métier expliqué. Aussi en widget.', render: renderFacts});

    /* ── les deux widgets du tableau de bord ── */
    const WIDGETS = [['tr_horloge', '🕰️ L’horloge des ancêtres', '4', 'Une horloge dont chaque heure porte un ancêtre, et l’ancêtre de l’heure.'], ['tr_saviez', '💡 Le saviez-vous ?', '4', 'Un petit fait tiré de l’arbre, différent chaque jour.']];
    const register = () => { const app = A(); if (!app?.defaultDashboardBlocks) return; WIDGETS.forEach(([k, l, w, info]) => { if (!app.defaultDashboardBlocks.some(x => x[0] === k)) app.defaultDashboardBlocks.push([k, l]); if (app.defaultDashboardBlockSpans) app.defaultDashboardBlockSpans[k] = w; if (app.dashboardWidgetInfo) app.dashboardWidgetInfo[k] = info; }); };
    register(); document.addEventListener('DOMContentLoaded', register, {once: true});
    ext.dashboard = ext.dashboard || {};
    const T0 = () => ext.tresors?.T, card = (index, w, dflt, body, span, act = '') => A().card(index, String(w?.config?.title || '').trim() || i18n(dflt), '', body, span, act);
    const openBtn = (key, label) => `<button type="button" class="button small secondary" data-trw-open="${esc(key)}">${esc(label)}</button>`;
    ext.dashboard.tr_horloge = {load: async () => { try { return await T0().tree(); } catch (_) { return null; } }, render: (index, w, span, tr) => {
        try { if (!tr || !T0()) return card(index, w, '🕰️ L’horloge des ancêtres', A().empty(i18n('Les Trésors n’ont pas pu se charger.'), {icon: '✨'}), span); const T = T0(), {h, p} = B.hourOf(T, tr);
            if (!B.clock12(T, tr).length) return card(index, w, '🕰️ L’horloge des ancêtres', A().empty(i18n('Il faut des ancêtres connus pour remplir l’horloge.'), {icon: '🕰️'}), span);
            return card(index, w, '🕰️ L’horloge des ancêtres', `<div style="max-width:240px;margin:auto" data-trw-clock>${B.clockSvg(T, tr, new Date(), 240).replace('width="240" height="240"', 'style="display:block;width:100%;height:auto"')}</div><p>${p ? i18n('Il est {h} heure(s) : c’est l’heure de {name}.', {h: String(h), name: esc(T.name(p))}) : esc(i18n('Il est {h} heure(s).', {h: String(h)}))}</p>`, span, openBtn('horloge-ancetres', i18n('Ouvrir')));
        } catch (err) { console.warn(err); return card(index, w, '🕰️ L’horloge des ancêtres', A().empty(i18n('Ce widget n’a pas pu se dessiner.'), {icon: '✨'}), span); } }};
    ext.dashboard.tr_saviez = {load: async () => { try { const tr = await T0().tree(); return {tr, facts: await B.facts(T0(), tr)}; } catch (_) { return null; } }, render: (index, w, span, D) => {
        try { if (!D || !T0()) return card(index, w, '💡 Le saviez-vous ?', A().empty(i18n('Les Trésors n’ont pas pu se charger.'), {icon: '✨'}), span); if (!D.facts.length) return card(index, w, '💡 Le saviez-vous ?', A().empty(i18n('Pas encore assez de dates, de lieux ou de métiers dans l’arbre.'), {icon: '💡'}), span);
            const f = D.facts[L().day() % D.facts.length]; return card(index, w, '💡 Le saviez-vous ?', `<p class="h-trw-big">${esc(f.icon)}</p><p data-trw-fact>${f.html || esc(f.text)}</p>`, span, openBtn('saviez-vous', i18n('D’autres')));
        } catch (err) { console.warn(err); return card(index, w, '💡 Le saviez-vous ?', A().empty(i18n('Ce widget n’a pas pu se dessiner.'), {icon: '✨'}), span); } }};

    /* ═════════ 🏠 26. La pièce de 1900 à explorer ═════════ */
    const ROOM = [
        ['cuisiniere', N('La cuisinière à bois'), N('En fonte, elle chauffe la pièce et cuit les repas à la fois ; on y garde toujours de l’eau chaude dans un réservoir sur le côté. Elle remplace peu à peu la cuisson dans la cheminée au XIXe siècle.'), 'Cuisinière (appareil)'],
        ['lampe', N('La lampe à pétrole'), N('Avant l’électricité, c’est la lumière du soir : on règle la mèche et on protège la flamme avec un verre. Dans beaucoup de campagnes, l’électricité n’arrive qu’entre les deux guerres.'), 'Lampe à pétrole'],
        ['horloge', N('L’horloge comtoise'), N('Une grande horloge à balancier dans une caisse de bois, fabriquée en Franche-Comté ; on la remonte avec ses poids. Elle sonne les heures pour toute la maison.'), 'Horloge comtoise'],
        ['buffet', N('Le buffet'), N('Le meuble où l’on range la vaisselle, le pain et les provisions ; la belle vaisselle est montrée derrière les vitres du haut.'), 'Buffet (meuble)'],
        ['machine', N('La machine à coudre à pédale'), N('Le pied fait tourner la roue par la pédale : plus besoin de tout coudre à la main. Elle se répand dans les familles à la fin du XIXe siècle, souvent achetée à crédit.'), 'Machine à coudre'],
        ['fer', N('Le fer à repasser'), N('Un fer plein, en fonte, qu’on fait chauffer sur la cuisinière ; on en a souvent deux, l’un chauffe pendant qu’on repasse avec l’autre.'), 'Fer à repasser'],
        ['moulin', N('Le moulin à café'), N('On le tient entre les genoux et on tourne la manivelle : le café moulu tombe dans le petit tiroir.'), 'Moulin à café'],
        ['broc', N('Le broc et la cuvette'), N('Pas d’eau courante dans la maison : on va la chercher au puits ou à la fontaine, et on fait sa toilette avec le broc et la cuvette.'), 'Broc (récipient)'],
        ['berceau', N('Le berceau'), N('En bois ou en osier, souvent à bascule, près du feu : le bébé y dort pendant que la famille travaille.'), 'Berceau'],
        ['calendrier', N('L’almanach au mur'), N('Le calendrier vendu chaque fin d’année par le facteur, avec les jours, les phases de la Lune et une belle image.'), 'Almanach'],
    ];
    B.ROOM = ROOM;
    const roomSvg = () => { const g = (k, inner) => `<g data-obj="${k}" tabindex="0" role="button" aria-label="${esc(i18n(ROOM.find(x => x[0] === k)[1]))}" style="cursor:pointer">${inner}</g>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" role="img" aria-label="${esc(i18n('Une pièce de 1900'))}" data-room>
            <rect width="320" height="150" fill="#e9dcc0"/><rect y="150" width="320" height="50" fill="#a3866a"/>${Array.from({length: 8}, (_, i) => `<line x1="${i * 45}" y1="150" x2="${i * 45 - 20}" y2="200" stroke="#8a6d52" stroke-width="0.8"/>`).join('')}
            <rect x="120" y="22" width="60" height="58" fill="#cfe3f2" stroke="#6d4c41" stroke-width="3"/><line x1="150" y1="22" x2="150" y2="80" stroke="#6d4c41" stroke-width="2"/><line x1="120" y1="51" x2="180" y2="51" stroke="#6d4c41" stroke-width="2"/>
            ${g('calendrier', '<rect x="196" y="30" width="20" height="26" fill="#fff" stroke="#111"/><rect x="198" y="32" width="16" height="10" fill="#7cb342"/><line x1="199" y1="46" x2="213" y2="46" stroke="#555"/><line x1="199" y1="50" x2="213" y2="50" stroke="#555"/>')}
            ${g('horloge', '<rect x="20" y="40" width="22" height="120" fill="#8d5a2b" stroke="#111"/><circle cx="31" cy="58" r="9" fill="#f4e3b2" stroke="#111"/><line x1="31" y1="58" x2="31" y2="52" stroke="#111"/><line x1="31" y1="58" x2="35" y2="60" stroke="#111"/><line x1="31" y1="75" x2="31" y2="125" stroke="#c9a227" stroke-width="1.5"/><circle cx="31" cy="128" r="5" fill="#c9a227" stroke="#111"/>')}
            ${g('buffet', '<rect x="232" y="60" width="70" height="100" fill="#9c6b3f" stroke="#111"/><rect x="238" y="66" width="27" height="36" fill="#cfe3f2" stroke="#111"/><rect x="269" y="66" width="27" height="36" fill="#cfe3f2" stroke="#111"/><circle cx="246" cy="80" r="5" fill="#fff" stroke="#555"/><circle cx="286" cy="84" r="5" fill="#fff" stroke="#555"/><rect x="238" y="112" width="27" height="40" fill="#8a5d34" stroke="#111"/><rect x="269" y="112" width="27" height="40" fill="#8a5d34" stroke="#111"/>')}
            ${g('cuisiniere', '<rect x="55" y="112" width="58" height="48" fill="#333" stroke="#111"/><rect x="55" y="106" width="58" height="8" fill="#555" stroke="#111"/><rect x="62" y="124" width="20" height="16" fill="#222" stroke="#999"/><rect x="66" y="128" width="12" height="8" fill="#e67e22"/><rect x="88" y="124" width="18" height="26" fill="#444" stroke="#999"/><rect x="74" y="60" width="10" height="46" fill="#444" stroke="#111"/>')}
            ${g('fer', '<path d="M92,106 l14,0 l-3,-6 l-9,0 z" fill="#222" stroke="#111"/><path d="M96,100 q4,-6 8,0" fill="none" stroke="#111" stroke-width="1.5"/>')}
            <rect x="130" y="118" width="86" height="6" fill="#8d6e63" stroke="#111"/><rect x="136" y="124" width="5" height="36" fill="#8d6e63" stroke="#111"/><rect x="205" y="124" width="5" height="36" fill="#8d6e63" stroke="#111"/>
            ${g('lampe', '<rect x="162" y="110" width="12" height="8" fill="#c9a227" stroke="#111"/><path d="M164,110 q4,-14 8,0" fill="#fff8d0" stroke="#111"/><ellipse cx="168" cy="100" rx="9" ry="3" fill="#2e7d32" stroke="#111"/>')}
            ${g('moulin', '<rect x="190" y="106" width="12" height="12" fill="#6d4c41" stroke="#111"/><rect x="192" y="102" width="8" height="4" fill="#999" stroke="#111"/><line x1="196" y1="102" x2="203" y2="97" stroke="#111" stroke-width="1.2"/><circle cx="203" cy="97" r="1.6" fill="#111"/>')}
            ${g('machine', '<rect x="252" y="170" width="0" height="0"/><rect x="150" y="160" width="0" height="0"/><rect x="104" y="166" width="0" height="0"/><path d="M8,170 h40 v6 h-40 z" fill="#6d4c41" stroke="#111"/><line x1="12" y1="176" x2="12" y2="196" stroke="#111" stroke-width="2"/><line x1="44" y1="176" x2="44" y2="196" stroke="#111" stroke-width="2"/><circle cx="28" cy="188" r="6" fill="none" stroke="#111" stroke-width="1.5"/><path d="M16,170 v-10 h20 v4 h-4 v6" fill="#222" stroke="#111"/>')}
            ${g('broc', '<rect x="250" y="164" width="34" height="5" fill="#8d6e63" stroke="#111"/><rect x="254" y="169" width="3" height="26" fill="#8d6e63"/><rect x="277" y="169" width="3" height="26" fill="#8d6e63"/><ellipse cx="267" cy="162" rx="14" ry="3" fill="#fff" stroke="#111"/><path d="M262,162 v-12 q5,-4 10,0 v12 z" fill="#fff" stroke="#111"/>')}
            ${g('berceau', '<path d="M146,176 a20,10 0 0,0 40,0 z" fill="#d7b98e" stroke="#111"/><path d="M144,190 q22,8 44,0" fill="none" stroke="#111" stroke-width="2"/><circle cx="156" cy="174" r="4" fill="#f1c9a5" stroke="#111"/>')}
        </svg>`; };
    async function renderRoom(host, T) {
        L().injectCss(); const tr = await T.tree(), in1900 = tr.people.filter(p => H().safe(p) && p.by && p.by <= 1900 && (!p.dy || p.dy >= 1900)).sort((a, b) => a.by - b.by).slice(0, 5);
        let quest = null, found = 0;
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Une pièce d’une maison vers 1900, dessinée pour l’app : clique (ou appuie) sur les objets pour savoir à quoi ils servaient. Mode jeu : l’app te demande de trouver un objet.'))}</p>
            <div class="h-l21t-two"><div class="h-l21t-svgbox">${roomSvg()}</div><div class="h-l21t-play" data-room-info><p class="h-l21t-q">${esc(i18n('Clique sur un objet.'))}</p></div></div>
            <div class="h-l21t-btns" style="margin-top:8px"><button type="button" class="button secondary" data-room-quest>${esc(i18n('🎯 Trouve l’objet !'))}</button><span class="h-l21t-score" data-room-score></span></div>
            ${in1900.length ? `<h3>${esc(i18n('En 1900, dans la famille'))}</h3><ul class="h-l21-list">${in1900.map(p => `<li>${esc(i18n('{name} avait {n} ans', {name: T.name(p), n: String(1900 - p.by)}))}${p.bplace ? ` · ${esc(T.place(tr, p.bplace))}` : ''}</li>`).join('')}</ul>` : ''}`;
        const info = host.querySelector('[data-room-info]'), score = host.querySelector('[data-room-score]');
        const show = k => { const o = ROOM.find(x => x[0] === k); if (!o) return;
            if (quest) { const good = quest === k; if (good) found++; info.innerHTML = `<p class="${good ? 'h-l21t-ok' : 'h-l21t-ko'}" data-room-fb>${esc(good ? i18n('Bravo, c’est bien ça !') : i18n('Non, ça c’est : {o}', {o: i18n(o[1])}))}</p>`; if (good) quest = null; score.textContent = i18n('Trouvés : {n}', {n: String(found)}); if (!good) return; }
            info.innerHTML += `<div data-room-obj="${k}"><p class="h-l21t-q">${esc(i18n(o[1]))}</p><p>${esc(i18n(o[2]))}</p><p>${L().wps(o[3], i18n('Wikipédia : {q}', {q: i18n(o[1])}))}</p></div>`; };
        host.addEventListener('click', e => { const o = e.target.closest('[data-obj]'); if (o) { if (!quest) info.innerHTML = ''; show(o.dataset.obj); return; }
            if (e.target.closest('[data-room-quest]')) { quest = ROOM[Math.floor(Math.random() * ROOM.length)][0]; info.innerHTML = `<p class="h-l21t-q" data-room-ask>${esc(i18n('Trouve : {o}', {o: i18n(ROOM.find(x => x[0] === quest)[1])}))}</p>`; } });
        host.addEventListener('keydown', e => { const o = e.target.closest('[data-obj]'); if (o && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); o.dispatchEvent(new MouseEvent('click', {bubbles: true})); } });
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => H().print(i18n('La pièce de 1900'), [H().a4(`<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Une pièce de 1900'))}</text><g transform="translate(10 28) scale(0.594)">${roomSvg().replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>${H().lines(15, 160, ROOM.flatMap(o => H().wrap(`${i18n(o[1])} : ${i18n(o[2])}`, 92)), 3.5, 1.32)}`)])}});
    }
    F.push({key: 'piece-1900', group: 'jouer', icon: '🏠', title: 'La pièce de 1900 à explorer', desc: 'Une pièce de maison vers 1900, dessinée pour l’app : la cuisinière, la lampe à pétrole, l’horloge comtoise… Clique pour savoir à quoi servait chaque objet, ou joue à les retrouver.', render: renderRoom});
})();
