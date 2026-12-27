/**
 * ✨ Trésors — lot 24 (2/2), avec les aides de heritage-tresors-lot24.js (ext.L24).
 * Ici : 🪙 La carte à gratter des pays de la famille, 🖼 Le fond d'écran avec l'arbre (PNG aux tailles du téléphone et de l'ordinateur),
 * 📗 Le livre « Mes 4 grands-parents », 🍽 L'ancêtre du jour à raconter à table.
 * Et les trésors qui existaient déjà, améliorés ici (posé après leur dessin, sans toucher leur fichier) :
 *   🚶 La promenade guidée : la distance à pied et l'itinéraire GPX (personne disparue seulement) ;
 *   🍽️ Le menu de noces d'antan : ce qu'était un repas de noces à cette époque, avec ses sources ↗ ;
 *   🎶 Les tubes de chaque époque : la musique de leur jeunesse, par décennie et par région (liens ↗ seulement) ;
 *   🌦️ Le temps qu'il faisait : mon mariage et ceux des ancêtres côte à côte (relevés installés, sinon « 📦 Installer ») ;
 *   ⚖️ Plus vieux ou plus jeune ? : les cartes à imprimer ; 🗝️ La chasse au trésor : des idées de cachettes, pièce par pièce.
 * Règles : comme le lot (H.safe dans ce qui s'imprime ou s'exporte ; les jeux sans les personnes « respect », H.play ; consultation :
 * lecture seule ; réglages sous « genealogie-tresors-lot24 »).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L24, A = () => window.LCNDA_APP;
    if (!X) return;
    const {i18n, esc, N} = X;

    /* ═════════ 🪙 39. La carte à gratter des pays de la famille ═════════ */
    async function renderScratch(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), C = ext.L21tc, W = await Promise.resolve(ext.L21t?.data?.('ne-monde-50m.json.gz')).catch(() => null);
        if (!W || !C?.countryOf) { host.innerHTML = T.empty(i18n('La carte du monde n’est pas installée.'), {icon: '🪙'}); return; }
        const by = new Map(); tr.events.forEach(e => { if (!e.place || !e.p) return; const p = tr.byId.get(e.p), pl = tr.places[e.place]; if (!H().safe(p) || !pl || pl.lat == null) return; const c = C.countryOf(W, pl.lat, pl.lng); if (!c) return;
            if (!by.has(c)) by.set(c, {people: new Set(), first: 9999}); const o = by.get(c); o.people.add(p.id); if (e.y && e.y < o.first) o.first = e.y; });
        const list = [...by].sort((a, b) => a[1].first - b[1].first);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut des lieux avec latitude et longitude dans les fiches des ancêtres.'), {icon: '🪙'}); return; }
        const done = new Set((X.pref('carte-gratter').done || []).filter(c => by.has(c))), save = () => X.setPref('carte-gratter', {done: [...done]});
        const PAL = ['#2a7de1', '#d2483f', '#3f9b4b', '#e0a800', '#8e44ad', '#e67e22', '#16a085'], col = c => PAL[list.findIndex(([n]) => n === c) % PAL.length];
        const Xp = v => H().r((v / 100 + 180) * 2), Yp = v => H().r((90 - v / 100) * 2);
        const map = (print = false) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 20 720 300" role="img" aria-label="${esc(i18n('Carte du monde'))}"><defs><pattern id="l24-silver" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#b8b8b8"/><path d="M0,4 L4,0" stroke="#e6e6e6" stroke-width="1"/></pattern></defs><rect y="20" width="720" height="300" fill="#eef4fb"/>${W.countries.map(c => { const fam = by.has(c.n);
            const fill = print ? (fam ? '#fff' : '#ece7da') : fam ? (done.has(c.n) ? col(c.n) : 'url(#l24-silver)') : '#e7e2d6';
            return `<path d="${c.r.map(r => { let s = ''; for (let i = 0; i < r.length; i += 2) s += `${i ? 'L' : 'M'}${Xp(r[i])},${Yp(r[i + 1])}`; return s + 'Z'; }).join('')}" fill="${fill}" stroke="${fam ? '#111' : '#fff'}" stroke-width="${fam ? 0.6 : 0.3}"${fam ? ` data-c="${esc(c.n)}"` : ''}/>`; }).join('')}</svg>`;
        const chip = ([c, o], i) => (done.has(c) ? `<button type="button" class="h-l24-chip is-on" data-sc-chip="${esc(c)}">🌍 <b>${esc(C.countryName(c))}</b> · ${esc(i18n('{n} personne(s), depuis {y}', {n: String(o.people.size), y: String(o.first === 9999 ? '?' : o.first)}))}</button>`
            : `<button type="button" class="h-l24-chip" data-sc-chip="${esc(c)}">🪙 ${esc(i18n('Pays n° {n} : à gratter', {n: String(i + 1)}))}</button>`);
        const draw = () => {
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les pays où la famille a vécu sont cachés sous une couche argentée : gratte la carte avec la souris ou le doigt (ou touche un pays) pour les découvrir. Les frontières sont celles d’aujourd’hui.'))}</p>
                <div class="h-l24-svg" data-sc-map>${map()}</div><p class="h-l24-big" data-sc-count>${esc(i18n('{k} pays découverts sur {n}', {k: String(done.size), n: String(list.length)}))}</p>
                <div class="h-l24-chips" data-sc-chips>${list.map(chip).join('')}</div><p class="h-l21-note">${H().src('https://www.naturalearthdata.com/about/terms-of-use/', i18n('Carte du monde : Natural Earth (domaine public)'))}</p>`;
            T.actions(host, {primary: done.size ? {label: i18n('🔄 Tout recouvrir'), attrs: 'data-sc-reset', run: reset} : null,
                print: {attrs: 'data-l21-print', title: i18n('La carte à colorier, et la liste des pays à cocher'), run: () => H().print(i18n('La carte à gratter des pays de la famille'), [H().a4(`<text x="148.5" y="16" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Les pays de la famille'))}</text><svg x="10" y="22" width="277" height="116" viewBox="0 20 720 300">${map(true).replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</svg>
                    ${list.slice(0, 24).map(([c, o], i) => `<text x="${i < 12 ? 20 : 155}" y="${150 + (i % 12) * 4.6}" font-size="3.6">${H().x(`☐ ${C.countryName(c)} — ${i18n('{n} personne(s), depuis {y}', {n: String(o.people.size), y: String(o.first === 9999 ? '?' : o.first)})}`)}</text>`).join('')}`, true)], true)},
                exports: [{icon: '⤓', label: i18n('La carte (SVG)'), name: 'carte-a-gratter.svg', make: async () => map(), media: false}, {icon: '🖼', label: i18n('La carte (PNG)'), name: 'carte-a-gratter.png', make: async () => T.svgPng(map(), 2400)}]});
        };
        const reveal = c => { if (!c || !by.has(c) || done.has(c)) return; done.add(c); save();
            host.querySelectorAll('[data-sc-map] [data-c]').forEach(el => { if (el.dataset.c === c) el.setAttribute('fill', col(c)); });
            const i = list.findIndex(([n]) => n === c), ch = [...host.querySelectorAll('[data-sc-chip]')].find(b => b.dataset.scChip === c); if (ch) ch.outerHTML = chip(list[i], i);
            host.querySelector('[data-sc-count]').textContent = i18n('{k} pays découverts sur {n}', {k: String(done.size), n: String(list.length)});
            if (done.size === list.length) T.toast(i18n('Bravo : tous les pays de la famille sont découverts !'), 'success');
            if (done.size === 1) draw(); };
        const reset = () => { const before = [...done]; done.clear(); save(); draw();
            if (A().undoToast) A().undoToast(i18n('La carte est recouverte.'), {undo: () => { before.forEach(c => done.add(c)); save(); draw(); }}); else T.toast(i18n('La carte est recouverte.')); };
        let scratching = false;
        host.addEventListener('pointerdown', e => { if (!e.target.closest('[data-sc-map]')) return; scratching = true; reveal(e.target.closest('[data-c]')?.dataset.c); });
        host.addEventListener('pointermove', e => { if (!scratching) return; reveal(document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-c]')?.dataset.c); });
        window.LCNDA_PERF.tantQue(host, window, 'pointerup', () => { scratching = false; });
        host.addEventListener('click', e => { const b = e.target.closest('[data-sc-chip]'); if (b) reveal(b.dataset.scChip); });
        draw();
    }
    F.push({key: 'carte-gratter', group: 'lieux', icon: '🪙', title: 'La carte à gratter des pays de la famille', desc: 'Les pays où la famille a vécu, cachés sous une couche argentée : gratte la carte du monde pour les découvrir un à un. Et la carte à colorier.', render: renderScratch});
    ext.tresorRelated['carte-gratter'] = [[i18n('🌐 Les pays de la famille'), () => ext.tresors.open('pays-famille')]];

    /* ═════════ 🖼 47. Le fond d'écran avec l'arbre ═════════ */
    const WP = ['pc', 'qhd', 'uhd', 'mac', 'tab', 'tabv', 'tel', 'android'];
    const sizes = () => ext.tresorWallpaper?.SIZES || {pc: ['Ordinateur', 1920, 1080], tel: ['Téléphone', 1179, 2556]};
    /** l'arbre des ancêtres disparus, aux dimensions d'un écran (pixels) → un texte SVG */
    X.wallTree = (T, tr, root, {W, Hh, gens, style, bg, ink, title}) => {
        const r = H().r, x = H().x, m = Math.min(W, Hh), tall = Hh > W, top = tall ? Hh * 0.22 : Hh * 0.08, bot = Hh * (tall ? 0.84 : 0.86), all = X.tree(T, tr, root, gens - 1), at = new Map(all.map(a => [a.sosa, a.p]));
        let s = `<rect width="${W}" height="${Hh}" fill="${bg}"/>`;
        if (style === 'fan') { const R = Math.min(W * 0.46, bot - top), ring = R / gens, cx = W / 2;
            for (let g = gens - 1; g >= 0; g--) { const n = 2 ** g; for (let i = 0; i < n; i++) { const p = at.get(n + i), a0 = Math.PI + i * Math.PI / n, a1 = Math.PI + (i + 1) * Math.PI / n, ro = ring * (g + 1), ri = ring * g, ok = H().safe(p);
                const P = (rr, a) => `${r(cx + rr * Math.cos(a))},${r(bot + rr * Math.sin(a))}`;
                s += g ? `<path d="M${P(ri, a0)} L${P(ro, a0)} A${r(ro)},${r(ro)} 0 0 1 ${P(ro, a1)} L${P(ri, a1)} A${r(ri)},${r(ri)} 0 0 0 ${P(ri, a0)} Z" fill="${ink}" fill-opacity="${ok ? (i % 2 ? 0.28 : 0.4) : 0.08}" stroke="${bg}" stroke-width="${r(m * 0.003)}"/>`
                    : `<path d="M${P(ro, Math.PI)} A${r(ro)},${r(ro)} 0 0 1 ${P(ro, 0)} Z" fill="${ink}" fill-opacity="0.5"/>`;
                if (ok) { const am = (a0 + a1) / 2, rm = g ? (ri + ro) / 2 : ro * 0.45, fs = Math.max(m * 0.012, Math.min(m * 0.032, (ro * Math.PI / n) * 0.16));
                    s += `<text x="${r(cx + rm * Math.cos(am))}" y="${r(bot + rm * Math.sin(am))}" text-anchor="middle" font-size="${r(fs)}" font-weight="700" fill="#111">${x(g < 2 ? T.name(p) : X.first(p))}</text>`; } } } }
        else { const step = (bot - top) / Math.max(1, gens - 1), pos = (g, i) => [W * 0.05 + (i + 0.5) * (W * 0.9 / 2 ** g), bot - g * step];
            s += `<path d="M${r(W / 2 - m * 0.03)},${r(Hh)} L${r(W / 2 - m * 0.012)},${r(bot)} L${r(W / 2 + m * 0.012)},${r(bot)} L${r(W / 2 + m * 0.03)},${r(Hh)} Z" fill="${ink}"/>`;
            for (let g = 1; g < gens; g++) for (let i = 0; i < 2 ** g; i++) { const [x1, y1] = pos(g - 1, Math.floor(i / 2)), [x2, y2] = pos(g, i); s += `<path d="M${r(x1)},${r(y1)} C${r(x1)},${r((y1 + y2) / 2)} ${r(x2)},${r((y1 + y2) / 2)} ${r(x2)},${r(y2)}" fill="none" stroke="${ink}" stroke-width="${r(Math.max(2, m * 0.009 * (1 - g * 0.15)))}" stroke-linecap="round"/>`; }
            for (let g = 0; g < gens; g++) for (let i = 0; i < 2 ** g; i++) { const p = at.get(2 ** g + i), [px, py] = pos(g, i), rad = m * 0.02 * (1 - g * 0.1), ok = H().safe(p), fs = Math.max(m * 0.011, m * 0.024 * (1 - g * 0.13));
                s += `<circle cx="${r(px)}" cy="${r(py)}" r="${r(rad)}" fill="${ok ? ink : bg}" stroke="${ink}" stroke-width="${r(m * 0.003)}"/>`;
                if (ok) s += `<text x="${r(px)}" y="${r(py + rad + fs * 1.1)}" text-anchor="middle" font-size="${r(fs)}" font-weight="700" fill="#111">${x(g < 2 || W / 2 ** g > fs * 9 ? T.name(p) : X.first(p))}</text>${g < 4 && p.by ? `<text x="${r(px)}" y="${r(py + rad + fs * 2.1)}" text-anchor="middle" font-size="${r(fs * 0.75)}" fill="#333">${x(T.life(p))}</text>` : ''}`; } }
        if (title) s += `<text x="${r(W / 2)}" y="${r(Hh * (tall ? 0.94 : 0.96))}" text-anchor="middle" font-size="${r(m * 0.03)}" font-style="italic" fill="#111">${x(title)}</text>`;
        return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${Hh}" viewBox="0 0 ${W} ${Hh}" font-family="Georgia,serif">${s}</svg>`;
    };
    async function renderWallTree(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr), S = sizes();
        if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🖼'}); return; }
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('L’arbre des ancêtres disparus en fond d’écran, aux dimensions exactes de ton téléphone ou de ton ordinateur : ⤓ Exporter ▾ donne l’image PNG. Sur un téléphone, le haut reste libre pour l’heure.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-wt-form data-lc-nosubmit>
                <label>${esc(i18n('Pour'))}<select name="size">${WP.filter(k => S[k]).map(k => `<option value="${k}">${esc(`${i18n(S[k][0])} — ${S[k][1]} × ${S[k][2]}`)}</option>`).join('')}</select></label>
                <label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Le dessin'))}</span>${H().seg('style', [['tree', i18n('Un arbre')], ['fan', i18n('Un éventail')]], 'tree')}</div>
                <div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', [['3', '3'], ['4', '4'], ['5', '5']], '4')}</div>
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="40" value="${esc(i18n('La famille {name}', {name: (st.last || '').toUpperCase()}))}"></label>
                ${X.colorSlot('bg', i18n('Le fond'), '#f4efe2')}${X.colorSlot('ink', i18n('Les branches'), '#3d6b4f')}</form><div class="h-l24-svg" data-wt-out></div>`;
        const form = host.querySelector('[data-wt-form]'), out = host.querySelector('[data-wt-out]'); X.setup(form, 'fond-arbre');
        const cur = () => { const [, W0, H0] = S[form.elements.size.value] || S.pc, root = tr.byId.get(Number(form.elements.who.value)) || st;
            return {W: W0, Hh: H0, root, svg: X.wallTree(T, tr, root, {W: W0, Hh: H0, gens: Number(H().segVal(form, 'gens')) || 4, style: H().segVal(form, 'style') || 'tree', bg: X.color(form, 'bg', '#f4efe2'), ink: X.color(form, 'ink', '#3d6b4f'), title: form.elements.title.value.trim()})}; };
        const draw = () => { const c = cur(); out.innerHTML = `<img alt="${esc(i18n('Le fond d’écran'))}" data-wt-img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(c.svg)}">`; };
        const file = e => `fond-ecran-arbre-${form.elements.size.value}${e}`;
        form.addEventListener('change', draw); form.addEventListener('input', () => { clearTimeout(form._t); form._t = setTimeout(draw, 250); });
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(z => z.setAttribute('aria-pressed', String(z === b))); draw(); });
        T.actions(host, {exports: [{icon: '🖼', label: i18n('Le fond d’écran (image PNG)'), name: () => file('.png'), make: async () => { const c = cur(); return T.svgPng(c.svg, c.W); }}, {icon: '⤓', label: i18n('Image SVG'), name: () => file('.svg'), make: async () => cur().svg, media: false}],
            print: {attrs: 'data-l21-print', run: () => T.printNode(i18n('Le fond d’écran avec l’arbre'), out, 'img{max-width:100%;max-height:260mm}')}, media: X.ro() ? null : true});
        draw();
    }
    F.push({key: 'fond-arbre', group: 'creer', icon: '🖼', title: 'Le fond d’écran avec l’arbre', desc: 'L’arbre des ancêtres, en arbre ou en éventail, à la taille exacte de ton téléphone ou de ton ordinateur : une image PNG à mettre en fond d’écran.', render: renderWallTree});
    ext.tresorRelated['fond-arbre'] = [[i18n('🖥️ Le fond d’écran du jour'), () => ext.tresors.open('fond-ecran')]];

    /* ═════════ 📗 48. Le livre « Mes 4 grands-parents » ═════════ */
    const GP = [N('Le papa de papa'), N('La maman de papa'), N('Le papa de maman'), N('La maman de maman')];
    X.grandParents = (tr, kid) => { const f = tr.byId.get(kid?.father), m = tr.byId.get(kid?.mother); return [tr.byId.get(f?.father), tr.byId.get(f?.mother), tr.byId.get(m?.father), tr.byId.get(m?.mother)]; };
    async function renderGrandBook(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(), st0 = T.start(tr), kiosk = X.kiosk();
        const kids = tr.people.filter(p => H().safe(p) && X.grandParents(tr, p).some(Boolean)), def = st0 && X.grandParents(tr, st0).some(Boolean) ? st0 : kids[0];
        if (!def) { host.innerHTML = T.empty(i18n('Il faut des grands-parents dans l’arbre.'), {icon: '📗'}); return; }
        const opts = `${st0 && !H().safe(st0) && X.grandParents(tr, st0).some(Boolean) ? `<option value="${st0.id}">${esc(i18n('La personne de départ'))}</option>` : ''}${H().personOptions(T, kids, def.id)}`;
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un petit livre à imprimer, couper en deux et agrafer : une page par grand-parent, avec son portrait et sa vie s’il est disparu, ou des lignes à remplir et un cadre pour coller une photo. Les grands-parents vivants ne sont jamais nommés.'))}</p>`,
            controls: `<label>${esc(i18n('Les grands-parents de'))}<select name="who">${opts}</select></label>
                ${kiosk ? '' : `<label>${esc(i18n('Le prénom de l’enfant (gardé nulle part)'))}<input name="kid" maxlength="40" autocomplete="off" data-nosave></label>
                <label class="checkbox-line"><input type="checkbox" name="named" data-nosave> ${esc(i18n('Écrire son prénom dans le livre'))}</label>`}
                ${X.colorSlot('ink', i18n('La couleur'), '#2e7d6b')}`,
            draw: form => {
                const kid = tr.byId.get(Number(form.elements.who.value)) || def, gps = X.grandParents(tr, kid), ink = X.color(form, 'ink', '#2e7d6b'), r = H().r, x = H().x;
                const name = !kiosk && form.elements.named?.checked ? String(form.elements.kid?.value || '').trim() : '';
                const frame = ox => `<rect x="${r(ox + 8)}" y="8" width="132.5" height="194" fill="none" stroke="${ink}" stroke-width="1"/>`;
                const line = (ox, y, label) => `<text x="${r(ox + 18)}" y="${y}" font-size="4.2" font-weight="700" fill="${ink}">${x(label)}</text><line x1="${r(ox + 18)}" y1="${y + 8}" x2="${r(ox + 130)}" y2="${y + 8}" stroke="#999" stroke-width="0.3" stroke-dasharray="1 1"/>`;
                const cover = ox => `${frame(ox)}<text x="${r(ox + 74)}" y="40" text-anchor="middle" font-size="10" font-weight="700" fill="${ink}">${x(name ? i18n('Les 4 grands-parents de {name}', {name}) : i18n('Mes 4 grands-parents'))}</text>
                    ${gps.map((p, i) => (H().safe(p) ? H().face(T, p, r(ox + 22 + (i % 2) * 58), 62 + Math.floor(i / 2) * 64, 46, 56) : `<rect x="${r(ox + 22 + (i % 2) * 58)}" y="${62 + Math.floor(i / 2) * 64}" width="46" height="56" fill="#fff" stroke="${ink}" stroke-width="0.5" stroke-dasharray="2 1.5"/><text x="${r(ox + 45 + (i % 2) * 58)}" y="${92 + Math.floor(i / 2) * 64}" text-anchor="middle" font-size="16">?</text>`)).join('')}
                    <text x="${r(ox + 74)}" y="196" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('Un livre à lire, à colorier et à compléter'))}</text>`;
                const page = i => ox => { const p = gps[i], he = i % 2 === 0; let s = frame(ox) + `<text x="${r(ox + 74)}" y="22" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${x(i18n(GP[i]))}</text>`;
                    if (H().safe(p)) { s += H().face(T, p, r(ox + 46), 30, 56, 66) + `<text x="${r(ox + 74)}" y="108" text-anchor="middle" font-size="5.4" font-weight="700">${x(T.name(p))}</text><text x="${r(ox + 74)}" y="115" text-anchor="middle" font-size="4" fill="#555">${x(T.life(p))}</text>`;
                        s += H().lines(r(ox + 16), 126, H().kidStory(T, tr, p).slice(0, -1).flatMap(t => H().wrap(t, 54)).slice(0, 15), 3.7, 1.35); return s; }
                    s += `<rect x="${r(ox + 46)}" y="30" width="56" height="66" fill="#fff" stroke="${ink}" stroke-width="0.5" stroke-dasharray="2 1.5"/><text x="${r(ox + 74)}" y="65" text-anchor="middle" font-size="3.6" fill="#777">${x(i18n('Colle sa photo ici'))}</text>`;
                    [i18n('Son prénom :'), he ? i18n('Il est né à :') : i18n('Elle est née à :'), i18n('Son métier :'), he ? i18n('Ce que j’aime faire avec lui :') : i18n('Ce que j’aime faire avec elle :')].forEach((l, k) => { s += line(ox, 112 + k * 20, l); });
                    return s; };
                const tree = ox => { let s = frame(ox) + `<text x="${r(ox + 74)}" y="24" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${x(i18n('Mon arbre'))}</text>`;
                    const box = (cx, cy, t) => `<rect x="${r(cx - 15)}" y="${cy - 7}" width="30" height="14" fill="#fff" stroke="${ink}" stroke-width="0.6"/>${H().lines(r(cx), cy - 1, H().wrap(t, 14).slice(0, 2), 3, 1.15, 'text-anchor="middle"')}`;
                    const xs = [ox + 26, ox + 58, ox + 90, ox + 122];
                    s += `<path d="M${r(ox + 42)},88 V108 H${r(ox + 74)} M${r(ox + 106)},88 V108 H${r(ox + 74)} V150 M${r(xs[0])},60 V74 H${r(xs[1])} V60 M${r(xs[2])},60 V74 H${r(xs[3])} V60 M${r(ox + 42)},74 V88 M${r(ox + 106)},74 V88" fill="none" stroke="${ink}" stroke-width="0.5"/>`;
                    gps.forEach((p, i) => { s += box(xs[i], 52, H().safe(p) ? T.name(p) : i18n(GP[i])); });
                    s += box(ox + 42, 95, i18n('Papa')) + box(ox + 106, 95, i18n('Maman')) + box(ox + 74, 157, name || i18n('Moi'));
                    return s; };
                const halves = [cover, page(0), page(1), page(2), page(3), tree], pages = [];
                for (let i = 0; i < halves.length; i += 2) pages.push(H().a4(halves[i](0) + (halves[i + 1] ? halves[i + 1](148.5) : '') + '<line x1="148.5" y1="0" x2="148.5" y2="210" stroke="#bbb" stroke-width="0.3" stroke-dasharray="3 2"/>', true));
                return {pages, land: true, title: i18n('Mes 4 grands-parents'), name: 'mes-4-grands-parents'};
            }});
        X.setup(c.form, 'livre-grands-parents');
    }
    F.push({key: 'livre-grands-parents', group: 'creer', icon: '📗', title: 'Le livre « Mes 4 grands-parents »', desc: 'Un petit livre pour un enfant : une page par grand-parent, son portrait et sa vie racontée simplement, ou des lignes à remplir ; et son arbre à la fin.', render: renderGrandBook});
    ext.tresorRelated['livre-grands-parents'] = [[i18n('🌱 « Mon premier arbre » pour les tout-petits'), () => ext.tresors.open('premier-arbre')]];

    /* ═════════ 🍽 50. L'ancêtre du jour à raconter à table ═════════ */
    X.dayAncestor = (T, tr, date) => { const pool = tr.people.filter(p => H().play(p) && p.first && (p.by || p.occ || p.bplace)); if (!pool.length) return null;
        return pool[Math.floor(T.rng(Number(new Date(date - date.getTimezoneOffset() * 6e4).toISOString().slice(0, 10).replace(/-/g, '')) % 2147483000 + 13)() * pool.length)]; };
    X.tableQuestions = (T, tr, p) => { const out = [], kids = [...new Set(tr.kids.get(p.id) || [])].length;
        if (p.occ) out.push([i18n('Devinez son métier !'), p.occ]);
        if (p.bplace) out.push([T.g(p, 'Où est-il né ?', 'Où est-elle née ?'), T.place(tr, p.bplace)]);
        if (kids) out.push([T.g(p, 'Combien d’enfants a-t-il eus ?', 'Combien d’enfants a-t-elle eus ?'), String(kids)]);
        if (p.by && p.dy) out.push([T.g(p, 'À quel âge est-il mort ?', 'À quel âge est-elle morte ?'), i18n('{n} ans', {n: String(p.dy - p.by)})]);
        if (p.by) out.push([T.g(p, 'En quelle année est-il né ?', 'En quelle année est-elle née ?'), String(p.by)]);
        return out.slice(0, 3); };
    async function renderTable(host, T) {
        X.css(); host.classList.add('h-l24'); const tr = await T.tree(); let off = 0, extra = 0;
        const pick = () => { const d = new Date(); d.setDate(d.getDate() + off); let p = X.dayAncestor(T, tr, d); if (extra) { const pool = tr.people.filter(q => H().play(q) && q.first && (q.by || q.occ || q.bplace)); p = pool[(pool.indexOf(p) + extra) % pool.length]; } return {p, d}; };
        const card = (p, d) => { const story = H().kidStory(T, tr, p), qs = X.tableQuestions(T, tr, p), r = H().r, x = H().x;
            const fact = p.by ? T.g(p, 'Il est né il y a {n} ans.', 'Elle est née il y a {n} ans.', {n: String(d.getFullYear() - p.by)}) : '';
            const svg = H().a4(`<rect x="15" y="15" width="180" height="267" fill="#fffaf0" stroke="#8a6b3a" stroke-width="1"/><text x="105" y="32" text-anchor="middle" font-size="5" fill="#8a6b3a">${x(i18n('L’ancêtre du jour — {date}', {date: T.dateFr(new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10))}))}</text>
                ${H().face(T, p, 80, 40, 50, 60)}<text x="105" y="114" text-anchor="middle" font-size="9" font-weight="700">${x(T.name(p))}</text><text x="105" y="122" text-anchor="middle" font-size="5" fill="#555">${x(T.life(p))}</text>
                ${H().lines(28, 136, [...story, fact].filter(Boolean).flatMap(t => H().wrap(t, 64)).slice(0, 14), 4.3, 1.4)}
                <text x="28" y="${r(212)}" font-size="5" font-weight="700" fill="#8a6b3a">${x(i18n('Les questions à poser à table'))}</text>${qs.map((q, i) => `<text x="30" y="${222 + i * 9}" font-size="4.2">${x(`${i + 1}. ${q[0]}`)}</text>`).join('')}
                <text x="105" y="272" text-anchor="middle" font-size="3.4" fill="#777" transform="rotate(180 105 271)">${x(i18n('Réponses : {list}', {list: qs.map((q, i) => `${i + 1}. ${q[1]}`).join(' · ')}))}</text>`);
            return {story, qs, fact, svg}; };
        const draw = () => { const {p, d} = pick();
            if (!p) { host.innerHTML = T.empty(i18n('Pas encore d’ancêtre disparu à raconter.'), {icon: '🍽'}); T.actions(host, {}); return; }
            const c = card(p, d);
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Chaque jour, un ancêtre disparu à raconter pendant le repas : sa vie en quelques phrases simples, et trois questions pour faire deviner les enfants.'))}</p>
                <div class="h-l24-card" data-tab-card><h3>🍽 ${esc(T.name(p))} <small class="h-tr-muted">${esc(T.life(p))}</small></h3><p class="h-tr-muted" data-tab-date>${esc(T.dateFr(new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)))}</p>
                ${[...c.story, c.fact].filter(Boolean).map(t => `<p class="h-l24-big">${esc(t)}</p>`).join('')}
                <h4>${esc(i18n('Les questions à poser à table'))}</h4><ol data-tab-q>${c.qs.map(q => `<li>${esc(q[0])} <details><summary>${esc(i18n('La réponse'))}</summary>${esc(q[1])}</details></li>`).join('')}</ol>
                <p>${esc(i18n('Et toi, qu’aurais-tu aimé lui demander ?'))}</p></div>
                <div class="h-l24-row h-tr-noprint"><button type="button" class="button secondary" data-tab-prev>${esc(i18n('◀ La veille'))}</button><button type="button" class="button secondary" data-tab-next>${esc(i18n('Le lendemain ▶'))}</button><button type="button" class="button secondary" data-tab-other>${esc(i18n('🎲 Un autre'))}</button><button type="button" class="button secondary" data-tab-stop>${esc(i18n('⏹ Silence'))}</button></div>`;
            T.actions(host, {primary: {label: i18n('🔊 Raconter à voix haute'), attrs: 'data-tab-say', run: async () => { T.hush(); await T.say([...c.story, c.fact, ...c.qs.map(q => q[0])].filter(Boolean).join(' ')); }},
                print: {attrs: 'data-l21-print', title: i18n('La carte à poser sur la table (les réponses à l’envers, en bas)'), run: () => H().print(i18n('L’ancêtre du jour'), [c.svg])},
                exports: [{icon: '🖼', label: i18n('Image PNG'), name: `ancetre-du-jour-${new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10)}.png`, make: async () => T.svgPng(await H().inline(c.svg), 1600)}], media: X.ro() ? null : true}); };
        host.addEventListener('click', e => { if (e.target.closest('[data-tab-prev]')) { off--; extra = 0; draw(); } else if (e.target.closest('[data-tab-next]')) { off++; extra = 0; draw(); } else if (e.target.closest('[data-tab-other]')) { extra++; draw(); } else if (e.target.closest('[data-tab-stop]')) T.hush(); });
        draw();
    }
    F.push({key: 'ancetre-table', group: 'decouvrir', icon: '🍽', title: 'L’ancêtre du jour à raconter à table', desc: 'Chaque jour un ancêtre disparu : sa vie en phrases simples, lue à voix haute si on veut, et trois questions à poser aux enfants pendant le repas.', render: renderTable});
    ext.tresorRelated['ancetre-table'] = [[i18n('🕵️ L’ancêtre mystère'), () => ext.tresors.open('mystere')]];

    /* ═════════ Les trésors qui existaient déjà, améliorés ═════════ */
    const fmtH = h => { const t = Math.round(h * 60); return t < 60 ? i18n('{m} min', {m: String(t)}) : i18n('{h} h {m} min', {h: String(Math.floor(t / 60)), m: String(t % 60).padStart(2, '0')}); };
    /** 🚶 29. La promenade guidée : à pied, et l'itinéraire GPX */
    X.gpx = (title, stops) => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="LCNDA" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${H().x(title)}</name></metadata>\n${stops.map((s, i) => `<wpt lat="${s.lat}" lon="${s.lng}"><name>${H().x(`${i + 1}. ${s.name}`)}</name></wpt>`).join('\n')}\n<rte><name>${H().x(title)}</name>${stops.map((s, i) => `<rtept lat="${s.lat}" lon="${s.lng}"><name>${H().x(`${i + 1}. ${s.name}`)}</name></rtept>`).join('')}</rte>\n</gpx>\n`;
    const walk = async (host, T) => {
        const tr = await T.tree(), form = host.querySelector('[data-wk]'), list = host.querySelector('[data-wk-list]'); if (!form || !ext.tresorWalk?.walkStops) return;
        const m = X.more(host, 'promenade'), who = () => tr.byId.get(Number(form.elements.who?.value) || 0), stops = () => ext.tresorWalk.walkStops(T, tr, Number(form.elements.who?.value) || 0, form.elements.mode.value);
        const info = () => { const s = stops(), km = s.reduce((n, z) => n + (z.km || 0), 0);
            m.innerHTML = `<div class="h-l24-card" data-wk-foot><h4>🚶 ${esc(i18n('À pied'))}</h4><p>${esc(s.length > 1 ? i18n('{n} étapes, {km} km en tout : environ {h} de marche (à 4 km/h).', {n: String(s.length), km: km < 10 ? km.toFixed(1) : String(Math.round(km)), h: fmtH(km / 4)}) : i18n('Une seule étape : rien à parcourir.'))}</p>
                <p class="h-l21-note">${esc(i18n('⤓ Exporter ▾ donne l’itinéraire GPX, pour une application de randonnée ou un GPS (seulement pour une personne disparue).'))}</p></div>`; };
        T.actions(host, {print: {attrs: 'data-wk-print', title: i18n('Le guide de la promenade, étape par étape'), run: () => T.printNode(i18n('La promenade guidée'), list, '.h-tr-walk li{margin:0 0 5mm}')},
            exports: [{icon: '🧭', label: i18n('L’itinéraire (GPX)'), name: 'promenade.gpx', make: async () => { const p = who(); if (!H().safe(p)) { T.toast(i18n('Seulement pour une personne disparue.'), 'error'); return null; }
                const s = stops(); if (!s.length) { T.toast(i18n('Aucune étape placée sur la carte.'), 'error'); return null; } return new Blob([X.gpx(i18n('Sur les pas de {name}', {name: T.name(p)}), s)], {type: 'application/gpx+xml'}); }}]});
        form.addEventListener('change', () => setTimeout(info, 0)); info();
    };
    /** 🍽️ 28. Le menu de noces : ce qu'était un repas de noces à cette époque */
    const ERAS = [[1850, N('Avant 1850'), N('Les noces duraient souvent deux ou trois jours, dans la grange ou la cour de la ferme : la soupe, le bouilli, les volailles de la basse-cour et le vin du pays, puis on dansait.')],
        [1914, N('De 1850 à 1913'), N('Le repas se faisait chez les parents de la mariée ou à l’auberge ; dans les familles aisées, un menu imprimé annonçait plusieurs viandes à la suite, puis les desserts.')],
        [1919, N('Pendant la Grande Guerre'), N('Beaucoup de mariages se faisaient vite, pendant une permission, avec un repas simple : les hommes étaient au front et tout manquait.')],
        [1940, N('Entre les deux guerres'), N('Le banquet à l’hôtel ou au restaurant du village devient courant, et la pièce montée trône au dessert.')],
        [1950, N('Les années de rationnement'), N('Avec les tickets de rationnement, pain, viande et sucre étaient comptés : on mettait de côté pendant des semaines, et la ferme de la famille aidait.')],
        [9999, N('Depuis 1950'), N('Le vin d’honneur, puis le banquet au restaurant ou dans la salle des fêtes ; la pièce montée de choux et le menu imprimé deviennent habituels.')]];
    const wikiSearch = q => `https://fr.wikipedia.org/w/index.php?search=${encodeURIComponent(q)}`;
    const menu = async (host, T) => {
        const tr = await T.tree(), form = host.querySelector('[data-l21-form]'); if (!form?.elements.fam) return;
        const m = X.more(host, 'menu-noces');
        const draw = () => { const f = tr.families.find(z => z.id === Number(form.elements.fam.value)); if (!f?.my) { m.innerHTML = ''; return; } const [, title, text] = ERAS.find(e => f.my < e[0]);
            m.innerHTML = `<div class="h-l24-card" data-menu-era><h4>🕰 ${esc(i18n('À cette époque : {era}', {era: i18n(title)}))}</h4><p>${esc(i18n(text))}</p><p class="h-l21-note">${esc(i18n('Des généralités, pas l’histoire de ce mariage-là.'))}</p>
                <p>${H().src(wikiSearch('repas de noces France histoire'), i18n('Le repas de noces (Wikipédia)'))} ${f.my >= 1940 && f.my < 1950 ? H().src(wikiSearch('rationnement en France 1940'), i18n('Le rationnement (Wikipédia)')) : ''} ${H().src(`https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&version=1.2&query=${encodeURIComponent(`(gallica all "menu") and (gallica all "noces") and (gallicapublication_date>="${f.my - 5}" and gallicapublication_date<="${f.my + 5}")`)}`, i18n('Des menus de noces de ces années-là (Gallica, BnF)'))}</p></div>`; };
        form.addEventListener('change', draw); draw();
    };
    /** 🎶 36. La musique de leur jeunesse, par décennie et par région (liens ↗ seulement) */
    const REG = {bretagne: N('Bretagne'), nord: N('Nord'), normandie: N('Normandie'), alsace: N('Alsace'), savoie: N('Savoie'), provence: N('Provence'), limousin: N('Limousin'), auvergne: N('Auvergne'), sudouest: N('Gascogne'), france: N('France')};
    const songs = async (host, T) => {
        const tr = await T.tree(), B = ext.L21b, m = X.more(host, 'tubes-epoque'), groups = new Map();
        H().lineage(T, tr, 8).map(z => z.p).filter(p => H().safe(p) && p.by && (!p.dy || p.dy - p.by >= 15)).forEach(p => { const dec = Math.floor((p.by + 18) / 10) * 10, reg = (B?.regionOf ? B.regionOf(tr.places[p.bplace]) : 'france') || 'france', k = `${dec}|${reg}`;
            if (!groups.has(k)) groups.set(k, {dec, reg, people: []}); groups.get(k).people.push(p); });
        const list = [...groups.values()].sort((a, b) => a.dec - b.dec);
        m.innerHTML = list.length ? `<div class="h-l24-card" data-youth><h3>🎶 ${esc(i18n('La musique de leur jeunesse'))}</h3><p class="h-l21-note">${esc(i18n('Leurs 15 – 25 ans, par décennie et par région de naissance : des liens ↗ pour écouter ou lire ailleurs. Rien n’est copié ni joué ici.'))}</p>
            <ul class="h-l21-list">${list.map(g => { const rg = i18n(REG[g.reg] || 'France'); return `<li data-youth-dec="${g.dec}"><b>${esc(i18n('Les années {d}', {d: String(g.dec)}))}</b> · ${esc(rg)} — ${esc(T.and(g.people.map(p => T.name(p))))}<br>
                ${H().src(wikiSearch(`chanson française années ${g.dec}`), i18n('Les chansons des années {d} (Wikipédia)', {d: String(g.dec)}))} ${H().src(`https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&version=1.2&query=${encodeURIComponent(`(dc.type all "partition") and (gallicapublication_date>="${g.dec}" and gallicapublication_date<="${g.dec + 9}")`)}`, i18n('Partitions des années {d} (Gallica, BnF)', {d: String(g.dec)}))}
                ${g.reg !== 'france' ? H().src(wikiSearch(`musique traditionnelle ${rg}`), i18n('La musique traditionnelle : {r} (Wikipédia)', {r: rg})) : ''}</li>`; }).join('')}</ul></div>` : '';
        if (list.length) T.actions(host, {print: {attrs: 'data-l21-print', run: () => { const w = document.createElement('div'); w.append(host.cloneNode(true), m.cloneNode(true)); T.printNode(i18n('Les tubes de chaque époque'), w); }}});
    };
    /** 🌦️ 49. Le temps qu'il faisait : mon mariage et ceux des ancêtres */
    const weddings = async (host, T) => {
        const tr = await T.tree(), m = X.more(host, 'meteo-jour'), kiosk = X.kiosk();
        const fams = tr.families.filter(f => /^\d{4}-\d\d-\d\d$/.test(f.md || '') && [f.a, f.b].every(id => H().safe(tr.byId.get(id))) && tr.places[f.mplace]?.lat != null).sort((a, b) => a.md.localeCompare(b.md)).slice(0, 12);
        const places = Object.entries(tr.places).filter(([, p]) => p.lat != null && p.lng != null).sort((a, b) => a[1].name.localeCompare(b[1].name, 'fr'));
        m.innerHTML = `<div class="h-l24-card" data-wxm><h3>💍 ${esc(i18n('Mon mariage et ceux des ancêtres'))}</h3><p class="h-l21-note">${esc(i18n('Le temps qu’il faisait le jour des mariages de la famille, d’après les relevés installés. Pour ton mariage, la date et le lieu ne sont gardés nulle part.'))}</p>
            ${kiosk ? '' : `<form class="h-l24-row h-tr-noprint" data-wxm-form data-lc-nosubmit><label>${esc(i18n('Le jour de mon mariage'))}<input type="date" name="d"></label><label>${esc(i18n('Le lieu'))}<select name="pl"><option value="">${esc(i18n('(lieu)'))}</option>${places.map(([id, p]) => `<option value="${id}">${esc(p.name)}</option>`).join('')}</select></label><button type="submit" class="button secondary">${esc(i18n('Comparer'))}</button></form>`}
            <div data-wxm-out></div></div>`;
        const run = async () => {
            const out = m.querySelector('[data-wxm-out]'), f = m.querySelector('[data-wxm-form]'); out.innerHTML = `<p class="h-tr-muted">${esc(i18n('Lecture des relevés…'))}</p>`;
            const want = fams.map(fa => ({who: `${T.name(tr.byId.get(fa.a))} & ${T.name(tr.byId.get(fa.b))}`, date: fa.md, place: tr.places[fa.mplace]}));
            if (f && f.elements.d.value && tr.places[f.elements.pl.value]) want.unshift({who: i18n('Mon mariage'), date: f.elements.d.value, place: tr.places[f.elements.pl.value], mine: true});
            if (!want.length) { out.innerHTML = T.empty(i18n('Aucun mariage daté au jour près, avec un lieu placé sur la carte.'), {icon: '💍'}); return; }
            const rows = []; let installed = true;
            for (const w of want) { const r = await T.api('meteo_point', {lat: w.place.lat, lon: w.place.lng, date: w.date, place: w.place.name, detail: '0'}).catch(() => null); if (r && r.installed === false) { installed = false; break; } rows.push({...w, r: r?.result || null}); }
            if (!installed) { out.innerHTML = `<p data-wxm-noinstall><b>🌦 ${esc(i18n('Les données météo ne sont pas installées sur cet ordinateur.'))}</b></p>${X.ro() ? '' : `<p><button type="button" class="button" data-wxm-install>${esc(i18n('📦 Installer les données météo…'))}</button></p>`}`; return; }
            out.innerHTML = `<table class="h-l24-table" data-wxm-table><thead><tr><th>${esc(i18n('Qui'))}</th><th>${esc(i18n('Le jour'))}</th><th>${esc(i18n('Le lieu'))}</th><th>${esc(i18n('Le temps'))}</th></tr></thead><tbody>${rows.map(z => { const ok = z.r?.ok, lk = ok ? (ext.meteo?.look ? ext.meteo.look(z.r) : {icon: '🌡️', title: ''}) : null, d = z.r?.day || {};
                return `<tr${z.mine ? ' data-wxm-mine' : ''}><td>${esc(z.who)}</td><td>${esc(T.dateFr(z.date))}</td><td>${esc(z.place.name)}</td><td>${lk ? `${lk.icon} ${esc(lk.title)}${d.tx != null ? ` · ${Math.round(d.tx)} °C` : ''}` : esc(i18n('Pas de relevé pour ce jour-là'))}</td></tr>`; }).join('')}</tbody></table>`;
        };
        m.addEventListener('submit', e => { e.preventDefault(); run(); });
        m.addEventListener('click', e => { if (e.target.closest('[data-wxm-install]')) { e.preventDefault(); if (ext.meteo?.openSettings) ext.meteo.openSettings(); } });
        await run();
    };
    /** ⚖️ 38. Plus vieux ou plus jeune ? : les cartes à imprimer */
    const olderCards = async (host, T) => {
        const tr = await T.tree(), pool = tr.people.filter(p => H().play(p) && p.by); if (pool.length < 2) return;
        const print = () => { const R = T.rng(Date.now() % 100000), pairs = [];
            for (let k = 0; k < 64 && pairs.length < 16; k++) { const a = pool[Math.floor(R() * pool.length)], b = pool[Math.floor(R() * pool.length)]; if (a !== b && a.by !== b.by && !pairs.some(q => q.includes(a) && q.includes(b))) pairs.push([a, b]); }
            const r = H().r, x = H().x, cards = pairs.map(([a, b]) => (cx, cy) => { const old = a.by < b.by ? a : b;
                return `<rect x="${cx}" y="${cy}" width="92" height="62" fill="#fff" stroke="#111" stroke-width="0.5"/><text x="${r(cx + 46)}" y="${r(cy + 9)}" text-anchor="middle" font-size="4.4" font-weight="700">${x(i18n('Qui est né le premier ?'))}</text>
                    <text x="${r(cx + 46)}" y="${r(cy + 22)}" text-anchor="middle" font-size="4.2">${x(T.name(a))}</text><text x="${r(cx + 46)}" y="${r(cy + 30)}" text-anchor="middle" font-size="3.6" fill="#777">${x(i18n('ou'))}</text><text x="${r(cx + 46)}" y="${r(cy + 38)}" text-anchor="middle" font-size="4.2">${x(T.name(b))}</text>
                    <text x="${r(cx + 46)}" y="${r(cy + 55)}" text-anchor="middle" font-size="3.2" fill="#555" transform="rotate(180 ${r(cx + 46)} ${r(cy + 54)})">${x(i18n('Réponse : {name} ({year})', {name: T.name(old), year: String(old.by)}))}</text>`; });
            const pages = []; for (let i = 0; i < cards.length; i += 8) pages.push(H().a4(cards.slice(i, i + 8).map((c, k) => c(r(10 + (k % 2) * 98), r(20 + Math.floor(k / 2) * 66))).join('')));
            H().print(i18n('Plus vieux ou plus jeune ?'), pages); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Des cartes à découper : qui est né le premier ? (la réponse à l’envers)'), run: print}});
    };
    /** 🗝️ 32. La chasse au trésor : des idées de cachettes dans la maison de famille, pièce par pièce */
    const SPOTS = [N('dans la cuisine, sous la nappe'), N('au grenier, dans la vieille malle'), N('à la cave, derrière les bouteilles'), N('dans le jardin, sous le pot de fleurs'), N('dans l’armoire de la chambre'), N('derrière le cadre de la photo de mariage'), N('dans la boîte à couture'), N('sous l’escalier'), N('dans le buffet de la salle à manger'), N('près de la cheminée')];
    const hunt = async host => {
        if (X.ro()) return;
        const put = () => { const ta = host.querySelector('[data-hu-form] textarea[name=spots]'); if (!ta || ta.parentElement.querySelector('[data-l24-spots]')) return;
            ta.insertAdjacentHTML('afterend', `<span class="h-l24-chips" data-l24-spots><span class="pk-lab">${esc(i18n('Des idées de cachettes dans la maison de famille :'))}</span>${SPOTS.map(s => `<button type="button" class="h-l24-chip" data-l24-spot="${esc(i18n(s))}">＋ ${esc(i18n(s))}</button>`).join('')}</span>`); };
        host.addEventListener('click', e => { const b = e.target.closest('[data-l24-spot]'); if (!b) return; e.preventDefault(); const ta = host.querySelector('[data-hu-form] textarea[name=spots]'); if (!ta) return;
            ta.value = [...ta.value.split('\n').map(s => s.trim()).filter(Boolean), b.dataset.l24Spot].join('\n'); b.disabled = true; ta.dispatchEvent(new Event('input', {bubbles: true})); });
        put(); new MutationObserver(put).observe(host, {childList: true});
    };
    const improve = () => {
        X.decorate('promenade', walk); X.decorate('menu-noces', menu); X.decorate('tubes-epoque', songs); X.decorate('meteo-jour', weddings); X.decorate('plus-vieux', olderCards); X.decorate('chasse', hunt);
        const rel = (k, l, to) => { const cur = ext.tresorRelated[k] || []; if (!cur.some(z => z[0] === l)) ext.tresorRelated[k] = [...cur, [l, () => ext.tresors.open(to)]]; };
        rel('lettre-bebe', i18n('👶 La lettre « tes ancêtres »'), 'tes-ancetres'); rel('pays-famille', i18n('🪙 La carte à gratter des pays'), 'carte-gratter'); rel('medaillon-3d', i18n('🔘 Le mini-arbre à imprimer'), 'mini-arbre'); rel('fond-ecran', i18n('🖼 Le fond d’écran avec l’arbre'), 'fond-arbre');
    };
    improve(); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', improve);
})();
