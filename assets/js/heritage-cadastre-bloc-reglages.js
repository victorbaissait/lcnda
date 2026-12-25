/**
 * ⚙️ « Cartes et couleurs » du bloc des parcelles (heritage-cadastre-bloc.js) : la fenêtre des réglages, l'aperçu à côté.
 *  Simples d'abord (combien de cartes, fond, couleurs, mes parcelles), puis « ⚙️ Réglages avancés ▸ » (chaque carte, traits, textes…).
 *  Rien n'est gardé avant « ✓ Garder » (pour cette fiche, ou toutes) ; « ↶ Annuler » ensuite. « ↺ Réglages de départ » : pareil.
 *  Sur l'aperçu : glisser déplace la carte, la molette (ou ＋ −) zoome ; « ⤢ Tout voir » rend le cadrage tout seul.
 * API : ext.cadastreBlocReglages = {open(fiche)}.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP, UI = () => window.LCNDA_UI, B = () => ext.cadastreBloc, C = () => ext.cadastre, esc = v => A().escapeHtml(v ?? '');
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const LAYS = [['com', 'Une carte par commune', '✓ toujours lisible, se fait tout seul · ✗ plusieurs cartes si tu as beaucoup de communes'], ['one', 'Toutes sur une seule carte', '✓ vue d’ensemble · ✗ des parcelles éloignées deviennent de simples points'],
        ['each', 'Une carte par parcelle', '✓ chaque terre en grand · ✗ plus de place'], ['mine', 'Je choisis : chaque parcelle va sur la carte que je veux', '✓ par exemple « Les terres » et « Les maisons » · ✗ à régler soi-même'], ['none', 'Sans carte, juste la liste', '✓ très court · ✗ on ne voit pas où c’est']];
    const LISTS = {by: [['own', 'la couleur de chaque parcelle'], ['role', 'le rôle'], ['nat', 'la nature (pré, vigne…)'], ['same', 'une seule couleur']],
        fill: [['full', 'couleur pleine'], ['hatch', 'hachures'], ['dots', SENS('points', 'dots')], ['none', 'contour seul']], dash: [['', 'continu'], ['8 5', 'tirets'], ['2 5', 'pointillé']],
        lab: [['num', 'le numéro'], ['lieu', 'le lieu-dit'], ['surf', 'la surface'], ['date', 'les années'], ['', 'rien']],
        font: [['', 'celle de l’app'], ['Georgia, serif', 'à empattements'], ['Arial, sans-serif', 'sans empattements'], ['monospace', 'machine à écrire'], ['cursive', 'manuscrite']],
        side: [[1, '1'], [2, '2'], [3, '3']], ord: [['me', 'mon ordre (↑ ↓)'], ['date', 'par année'], ['surf', 'de la plus grande à la plus petite']],
        width: [['12', 'toute la largeur'], ['8', '⅔ largeur'], ['6', '½ largeur'], ['4', '⅓ largeur']]};
    const CHECKS = [['nei', 'Les parcelles voisines'], ['leg', 'La liste sous les cartes'], ['sum', 'La surface totale'], ['cap', 'Le nom sur chaque carte'], ['sca', 'L’échelle'], ['nor', 'Le nord'], ['hou', '🏠 Les maisons'], ['gone', 'Les parcelles vendues, plus pâles']];
    const opts = (L, cur) => L.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(T(l))}</option>`).join('');
    const pic = s => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><path fill="#fff" d="M0 0h60v40H0z"/>${s}</svg>`);
    const PICS = {white: pic('<path fill="none" stroke="#f0a060" stroke-width="1.5" d="M0 12 22 9l38 5M22 9l4 31M0 27l24-2 36 4M44 12l-3 15"/>'), none: pic('')};
    const copy = o => JSON.parse(JSON.stringify(o));

    async function open(pid) {
        const K = B(); if (!K || !ext.openDialog || C().RO()) return;
        let items, plans; try { [items, plans] = await Promise.all([K.load(pid), K.loadPlans()]); } catch (e) { A().toast(e.message, 'error'); return; }
        if (!items.length) return;
        const WIDE = String(A().defaultPersonBlockSpans?.parcels || 12); // la largeur d'un bloc auquel on n'a pas touché (app.js, personBlockSettings)
        const D = K.readAll(pid), wide0 = () => { const s = A().personBlockSettings(pid, 'human'); return String(s.widths?.parcels || WIDE); };
        D.width = LISTS.width.some(x => x[0] === wide0()) ? wide0() : ''; let scope = 'fiche', dlg = null, prev = null, raf = 0;
        const st = () => D.style, fi = () => D.fiche, mapOf = key => (fi().maps[key] ||= {});
        const show = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!prev?.isConnected) return; K.paint(prev, pid, items, {style: D.style, fiche: D.fiche, hand: D.hand}); const h = prev.querySelector('.cadb'); h.insertAdjacentHTML('afterbegin', `<b class="cadb-ptitle">🗺 ${esc(st().title || T(K.title0(items)).replace(/^🗺\s*/, ''))} (${K.pick(items, st(), fi()).length})</b>`); }); };
        // la vignette d'une option (« ✎ Changer », app-icones.js) : une vraie tuile du fond, sauf pour ceux qui n'en ont pas
        const thumb = bg => { const p = /^old:/.test(bg) ? plans.find(x => 'old:' + x.id === bg) : null; return bg === 'white' || bg === 'none' ? `data-ui-img="${esc(PICS[bg])}"` : /^old:/.test(bg) ? `data-ui-img="${p ? esc('media/' + encodeURIComponent(p.thumbnail || p.filename)) : ''}"` : `data-ui-thumb="${esc(bg === 'app' ? C().baseBg() : bg)}"`; };
        const bgOptions = (cur, first) => `${first}<option value="white" ${thumb('white')}${cur === 'white' ? ' selected' : ''}>▦ ${esc(T('Cadastre seul, sur blanc'))}</option><option value="none" ${thumb('none')}${cur === 'none' ? ' selected' : ''}>▢ ${esc(T('Aucun fond'))}</option>
            ${plans.length ? `<optgroup label="${esc(T('Mes plans anciens calés'))}">${plans.map(p => `<option value="old:${Number(p.id)}" ${thumb('old:' + Number(p.id))}${cur === 'old:' + p.id ? ' selected' : ''}>📜 ${esc([p.title, p.year_text].filter(Boolean).join(', '))}</option>`).join('')}</optgroup>` : ''}${A().mapBackgroundSelectHtml(cur)}`;
        const LIM = {op: [0, 90], sw: [1, 8], fs: [8, 24], h: [140, 420], pad: [5, 150]}, inv = (k, v) => (k === 'op' ? 100 - v : v); // on écrit la transparence, on garde l'opacité ; la case du nombre est posée par l'app (enhanceRange, app-ui.js)
        const range = (k, lab, unit) => `<label>${esc(T(lab))}<input type="range" data-s="${k}" data-unit="${unit}" min="${LIM[k][0]}" max="${LIM[k][1]}" value="${inv(k, st()[k])}"></label>`;
        const select = (k, lab) => `<label>${esc(T(lab))}<select data-s="${k}">${opts(LISTS[k], st()[k])}</select></label>`;
        const color = (k, v, lab) => `<span class="cadb-cf" data-cf="${esc(k)}" data-v="${esc(v)}" data-lab="${esc(lab)}"></span>`;

        /* — les parties qui se redessinent seules — */
        const ordered = () => K.pick(items, {...st(), year: '', ord: 'me'}, {...fi(), off: []});
        const nMaps = () => Math.max(fi().n, ...Object.values(K.places(items, fi()))); // « Je choisis » : combien de cartes
        const parcels = (on1 = K.places(items, fi())) => ordered().map((p, i, L) => { const on = !fi().off.includes(Number(p.id)), nm = p.title; return `<div class="cadb-pp${on ? '' : ' is-off'}"><div class="cadb-ppn">${color('p:' + p.id, K.colorOf(p, {...st(), by: 'own'}, D.hand, items), T('Couleur de {n}', {n: nm}))}
                <div><b>${esc(nm)}</b><small class="muted">${esc([p.lieu_dit, p.commune].filter(Boolean).join(' · '))}</small></div></div>
                ${st().lay === 'mine' ? `<select data-on="${p.id}" aria-label="${esc(T('Carte de {n}', {n: nm}))}">${Array.from({length: nMaps()}, (_, j) => `<option value="${j + 1}"${on1[Number(p.id)] === j + 1 ? ' selected' : ''}>${esc(fi().maps['mine:' + (j + 1)]?.name || T('Carte {n}', {n: j + 1, ctx: 'parcelles'}))}</option>`).join('')}</select>` : ''}
                <span class="cadb-ppb">${D.hand[p.id] ? `<button type="button" class="icon-button small" data-auto="${p.id}" aria-label="${esc(T('Reprendre la couleur de départ de {n}', {n: nm}))}">↺</button>` : ''}<button type="button" class="icon-button small" data-up="${p.id}"${i ? '' : ' disabled'} aria-label="${esc(T('Monter {n}', {n: nm}))}">↑</button><button type="button" class="icon-button small" data-down="${p.id}"${i < L.length - 1 ? '' : ' disabled'} aria-label="${esc(T('Descendre {n}', {n: nm}))}">↓</button>
                <button type="button" class="button small secondary" data-hide="${p.id}" aria-pressed="${!on}">${esc(T(on ? 'Cacher' : 'Montrer'))}</button></span></div>`; }).join('')
            + (st().lay === 'mine' && nMaps() < K.MAPS_MAX ? `<button type="button" class="button small secondary" data-newmap>＋ ${esc(T('Une carte de plus'))}</button>` : '');
        const byColors = () => { const by = st().by; if (by === 'same') return `<div class="cadb-keys"><span>${color('same', st().same, T('La couleur'))} ${esc(T('La couleur'))}</span></div>`; if (by === 'own') return '';
            const seen = new Map(items.map(p => [K.colorKey(p, by), p])); return `<div class="cadb-keys">${[...seen].map(([k, p]) => `<span>${color('k:' + k, K.colorOf(p, st(), D.hand, items), k.slice(2) || T('non précisé'))} ${esc(T(k.slice(2)) || T('non précisé'))}</span>`).join('')}</div>`; };
        const maps = () => { const G = K.groups(K.pick(items, st(), fi()), st(), fi(), T, items); return G.length ? G.map(g => { const m = fi().maps[g.key] || {}; return `<fieldset class="cadb-one" data-key="${esc(g.key)}"><legend>${esc(g.name)}</legend><div class="cadb-g2">
                <label>${esc(T('Son nom'))}<input type="text" data-m="name" maxlength="60" value="${esc(m.name || '')}" placeholder="${esc(g.name)}"></label><label>${esc(T('Sa hauteur'))}<input type="range" data-m="h" data-unit="px" min="140" max="420" value="${m.h || st().h}"></label>
                <label class="is-wide">${esc(T('Son fond'))}<select data-m="bg">${bgOptions(m.bg || '', `<option value="same" ${thumb(st().bg)}${m.bg ? '' : ' selected'}>🗺 ${esc(T('Comme les autres cartes'))}</option>`)}</select></label><div class="cadb-zoom is-wide">${UI().checkHtml(T('Toute la largeur du bloc'), {checked: !!m.wide, attrs: 'data-m="wide"'})}
                <span><button type="button" class="icon-button small" data-z="1" aria-label="${esc(T('Zoomer'))}">＋</button><button type="button" class="icon-button small" data-z="-1" aria-label="${esc(T('Dézoomer'))}">−</button><button type="button" class="button small secondary" data-z="0">⤢ ${esc(T('Tout voir'))}</button></span></div></div></fieldset>`; }).join('') : `<p class="muted">${esc(T('Sans carte : rien à régler ici.'))}</p>`; };
        const simple = () => `<h3>${esc(T('Combien de cartes ?'))}</h3><div class="cadb-lays" role="radiogroup">${LAYS.map(([k, l, pc], i) => `<label><input type="radio" name="cadb_lay" value="${k}"${st().lay === k ? ' checked' : ''}><span><b>${esc(T(l))}</b>${i ? '' : ` <em>${esc(T('je conseille'))}</em>`}<small>${esc(T(pc))}</small></span></label>`).join('')}</div>
            <div class="cadb-g2 is-one"><label>${esc(T('Fond de carte'))}<select data-s="bg">${bgOptions(st().bg, `<option value="app" ${thumb('app')}${st().bg === 'app' ? ' selected' : ''}>🗺 ${esc(T('Le fond choisi dans l’app'))}</option>`)}</select></label>${select('by', 'Colorier selon')}</div><div data-part="by">${byColors()}</div>
            <h3>${esc(T('Mes parcelles'))}</h3><div data-part="parcels">${parcels()}</div>`;
        const advanced = () => `<h4>${esc(T('Chaque carte'))}</h4><p class="muted">${esc(T('Sur l’aperçu, glisse une carte pour la déplacer, et zoome avec la molette.'))}</p><div data-part="maps">${maps()}</div>
            <h4>${esc(T('Les parcelles'))}</h4><div class="cadb-g2">${select('fill', 'Remplissage')}${range('op', 'Transparence', '%')}${range('sw', 'Épaisseur du trait', 'px')}${select('dash', 'Style du trait')}
                <label>${esc(T('Couleur du trait'))}<span class="cadb-row"><select data-stc><option value="">${esc(T('celle de la parcelle'))}</option><option value="1"${st().stc ? ' selected' : ''}>${esc(T('une autre'))}</option></select>${st().stc ? color('stc', st().stc, T('Couleur du trait')) : ''}</span></label>
                <label>${esc(T('Une année précise'))}<input type="number" data-year min="1000" max="2100" value="${esc(st().year)}" placeholder="${esc(T('toutes'))}"><small class="muted">${esc(T('Ses terres en 1900, par exemple.'))}</small></label></div>
            <h4>${esc(T('Les textes'))}</h4><div class="cadb-g2"><label>${esc(T('Titre du bloc'))}<input type="text" data-title maxlength="80" value="${esc(st().title)}" placeholder="${esc(T(K.title0(items)).replace(/^🗺\s*/, ''))}"></label>${select('lab', 'Écrit sur la parcelle')}${range('fs', 'Taille du texte', 'px')}${select('font', 'Police')}<label>${esc(T('Couleur du texte'))}<span class="cadb-row">${color('tcol', st().tcol, T('Couleur du texte'))}</span></label></div>
            <h4>${esc(T('La place'))}</h4><div class="cadb-g2">${range('h', 'Hauteur des cartes', 'px')}${range('pad', 'Espace autour', 'm')}${select('side', 'Cartes côte à côte')}${select('ord', 'Ordre des parcelles')}<label>${esc(T('Largeur du bloc'))}<select data-width>${D.width ? '' : `<option value="">${esc(T('comme maintenant'))}</option>`}${opts(LISTS.width, D.width)}</select></label></div>
            <h4>${esc(T('Montrer'))}</h4><div class="cadb-ck">${CHECKS.map(([k, l]) => UI().checkHtml(T(l), {checked: st()[k], attrs: `data-ck="${k}"`})).join('')}</div>`;
        const mount = root => root.querySelectorAll('.cadb-cf:empty').forEach(h => { const f = UI().colorField({value: h.dataset.v, compact: true}); f.querySelector('.ui-color-btn')?.setAttribute('aria-label', h.dataset.lab); f.input.dataset.c = h.dataset.cf; h.appendChild(f); });
        const part = k => { const el = dlg.querySelector(`[data-part="${k}"]`); if (el) { el.innerHTML = {by: byColors, parcels, maps, simple, advanced}[k](); mount(el); } };
        const all = () => { ['simple', 'advanced'].forEach(part); show(); };

        function onColor(k, v) {
            if (k === 'same' || k === 'stc' || k === 'tcol') st()[k] = v;
            else if (k.startsWith('k:')) st().cols[k.slice(2)] = v;
            else if (k.startsWith('p:')) { const first = !D.hand[k.slice(2)]; D.hand[k.slice(2)] = v; if (st().by !== 'own') { st().by = 'own'; dlg.querySelector('[data-s="by"]').value = 'own'; part('by'); } if (first) dlg.cadbAuto = true; }
            show();
        }
        function onInput(e) {
            const t = e.target, d = t.dataset, end = e.type === 'change';
            if (d.c) { onColor(d.c, t.value); if (end && dlg.cadbAuto) { dlg.cadbAuto = false; part('parcels'); } return; }
            if (t.name === 'cadb_lay') { st().lay = t.value; ['parcels', 'maps'].forEach(part); return show(); }
            if (t.name === 'cadb_scope') { scope = t.value; return; }
            if (d.s) { const num = t.type === 'range' || d.s === 'side'; st()[d.s] = num ? inv(d.s, Number(t.value)) : t.value; if (d.s === 'by') part('by'); if ((d.s === 'h' || d.s === 'bg') && end) part('maps'); return show(); }
            if (d.ck) { st()[d.ck] = t.checked; return show(); }
            if (d.stc !== undefined) { st().stc = t.value ? '#111111' : ''; const s = t.parentElement; s.querySelector('.cadb-cf')?.remove(); if (t.value) { s.insertAdjacentHTML('beforeend', color('stc', '#111111', T('Couleur du trait'))); mount(s); } return show(); }
            if (d.title !== undefined) { st().title = t.value.trim().slice(0, 80); return show(); }
            if (d.width !== undefined) { D.width = t.value; return; }
            if (d.year !== undefined) { const y = t.value.trim(); if (y && !/^\d{4}$/.test(y)) return; st().year = y; if (end) part('maps'); return show(); }
            if (d.on) { fi().on = {...K.places(items, fi()), [Number(d.on)]: Number(t.value)}; part('maps'); return show(); }
            if (d.m) { const f = t.closest('[data-key]'), m = mapOf(f.dataset.key); if (d.m === 'name') { m.name = t.value.trim().slice(0, 60); f.querySelector('legend').textContent = m.name || t.placeholder; if (end && st().lay === 'mine') part('parcels'); } else if (d.m === 'bg') { if (t.value === 'same') delete m.bg; else m.bg = t.value; } else if (d.m === 'h') m.h = Number(t.value); else m.wide = t.checked; show(); }
        }
        /** déplacer (dx, dy en pixels) ou zoomer (dz, autour d'un point) une carte de l'aperçu */
        function frameBy(key, {dx = 0, dy = 0, dz = 0, at = null}) {
            const fig = [...prev.querySelectorAll('.cadb-m')].find(f => f.dataset.cadbKey === key), fr = fig?.cadbFrame; if (!fr) return;
            const px = at ? at[0] : fr.W / 2, py = at ? at[1] : fr.H / 2, k = Math.max(8, Math.min(2 ** 21, fr.k * 2 ** dz)), wx = fr.x0 + px / fr.k, wy = fr.y0 + py / fr.k;
            Object.assign(fr, {k, x0: wx - (px + dx) / k, y0: wy - (py + dy) / k}); mapOf(key).view = K.viewOf(fr); fig.cadbSeen = true; K.fill(fig, true);
        }
        function onClick(e) {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset, move = (id, by) => { const L = ordered().map(p => Number(p.id)), i = L.indexOf(Number(id)), j = i + by; if (j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; fi().order = L; st().ord = 'me'; dlg.querySelector('[data-s="ord"]').value = 'me'; part('parcels'); show(); dlg.querySelector(`[data-${by < 0 ? 'up' : 'down'}="${id}"]:not([disabled])`)?.focus(); };
            if (d.up) move(d.up, -1); else if (d.down) move(d.down, 1);
            else if (d.hide) { const id = Number(d.hide); fi().off = fi().off.includes(id) ? fi().off.filter(x => x !== id) : [...fi().off, id]; ['parcels', 'maps'].forEach(part); show(); dlg.querySelector(`[data-hide="${id}"]`)?.focus(); }
            else if (d.auto) { delete D.hand[d.auto]; part('parcels'); show(); }
            else if (d.newmap !== undefined) { fi().n = nMaps() + 1; part('parcels'); }
            else if (d.z !== undefined) { const key = b.closest('[data-key]').dataset.key; if (d.z === '0') { delete mapOf(key).view; show(); } else frameBy(key, {dz: Number(d.z) / 2}); }
            else if (d.reset !== undefined) {
                const now = () => copy({style: D.style, fiche: D.fiche, width: D.width}), was = now(); D.style = K.cleanStyle(null); D.fiche = K.cleanFiche(null); D.width = WIDE; const start = now(); all();
                A().undoToast(T('Réglages de départ remis (les couleurs choisies à la main restent).'), {undo: () => { if (dlg.isConnected) { Object.assign(D, UI().undoOnly(now(), start, was)); all(); } }}); // ce qu'on a réglé depuis reste
            }
        }
        function drag() {
            let g = null;
            prev.addEventListener('pointerdown', e => { const m = e.target.closest('.cadb-map'); if (!m || e.button) return; const fig = m.closest('.cadb-m'); if (!fig.cadbFrame) return; g = {key: fig.dataset.cadbKey, x: e.clientX, y: e.clientY}; prev.setPointerCapture(e.pointerId); });
            prev.addEventListener('pointermove', e => { if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y; if (Math.abs(dx) + Math.abs(dy) < 2) return; g.moved = true; g.x = e.clientX; g.y = e.clientY; frameBy(g.key, {dx, dy}); });
            ['pointerup', 'pointercancel'].forEach(k => prev.addEventListener(k, () => { g = null; }));
            prev.addEventListener('wheel', e => { const m = e.target.closest('.cadb-map'); if (!m || !m.closest('.cadb-m').cadbFrame) return; e.preventDefault(); const r = m.getBoundingClientRect(); frameBy(m.closest('.cadb-m').dataset.cadbKey, {dz: e.deltaY < 0 ? .25 : -.25, at: [e.clientX - r.left, e.clientY - r.top]}); }, {passive: false});
            prev.addEventListener('click', e => { if (e.target.closest('[data-cad-bopen]')) { e.preventDefault(); e.stopPropagation(); } }, true); // l'aperçu n'ouvre pas les parcelles
        }

        function keep() {
            const exc = `genealogie-person-blocks-${pid}`, keys = [K.KEY, K.ficheKey(pid), K.HAND, 'genealogie-person-blocks', exc], snap = () => keys.map(k => localStorage.getItem(k));
            const back = (to, from) => { snap().forEach((v, i) => { const x = UI().undoOnlyRaw(v, from[i], to[i]); if (x == null) localStorage.removeItem(keys[i]); else localStorage.setItem(keys[i], x); }); K.redraw(pid); }; // seulement ce que ce geste a changé : ce qui a suivi reste (app-ui.js)
            const before = snap(), style = K.cleanStyle(D.style), fiche = K.cleanFiche({...D.fiche, style: scope === 'fiche' ? style : null});
            if (scope === 'all') K.write(K.KEY, style);
            K.write(K.ficheKey(pid), fiche); K.write(K.HAND, Object.keys(D.hand).length ? D.hand : null);
            if (D.width && D.width !== wide0()) { const one = id => { const s = A().personBlockSettings(id, 'human'); s.widths = {...(s.widths || {}), parcels: D.width}; A().savePersonBlockSettings(s, id, 'human'); }; if (scope === 'fiche') one(pid); else { one(0); if (localStorage.getItem(exc) !== null) one(pid); } }
            const after = snap(); K.redraw(pid);
            A().undoToast(scope === 'fiche' ? T('Réglages gardés pour cette fiche.') : T('Réglages gardés pour toutes les fiches.'), {undo: () => back(before, after), redo: () => back(after, before)});
        }
        ext.openDialog({eyebrow: T('CADASTRE'), title: T('⚙️ Cartes et couleurs des parcelles'), wide: true, submitLabel: T('✓ Garder'), onSubmit: () => { keep(); },
            body: `<div class="cadb-set"><div class="cadb-prev"><div data-prev></div></div><div class="cadb-opts"><div data-part="simple">${simple()}</div>
                <details class="cadb-adv"><summary>${esc(T('⚙️ Réglages avancés'))}</summary><div data-part="advanced">${advanced()}</div></details>
                <h3>${esc(T('Où garder ces réglages'))}</h3><div class="cadb-lays"><label><input type="radio" name="cadb_scope" value="fiche" checked><span><b>${esc(T('Pour cette fiche seulement'))}</b></span></label><label><input type="radio" name="cadb_scope" value="all"><span><b>${esc(T('Pour toutes les fiches'))}</b><small>${esc(T('Les couleurs choisies à la main restent ; une fiche réglée à part garde ses réglages.'))}</small></span></label></div>
                <button type="button" class="button small secondary" data-reset>${esc(T('↺ Réglages de départ'))}</button></div></div>`,
            onOpen: d => { dlg = d; d.classList.add('cadb-dlg'); prev = d.querySelector('[data-prev]'); mount(d); d.addEventListener('input', onInput); d.addEventListener('change', onInput); d.addEventListener('click', onClick);
                d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input')) e.preventDefault(); }); drag(); show(); }});
    }
    ext.cadastreBlocReglages = {open};
})();
