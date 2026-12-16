/**
 * ✨ Trésors — lot 31 « trente-trois de plus » (3/4) : 🔨 à fabriquer (aides : ext.L31, heritage-tresors-lot31.js).
 * Ici : ❄️ La boule à neige de la maison de famille, 🧂 L'arbre en pâte à sel, 🪨 Les galets peints aux prénoms, 🌳 L'arbre à
 * photos, 🐦 Le nichoir de naissance, 🌱 La carte à planter.
 * Les prénoms des vivants ne sont jamais proposés : on les écrit à la main (ou on les tape ici, sans qu'ils soient gardés) ;
 * les photos de vivants ne viennent que de cet ordinateur et ne sont pas gardées.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, Z = ext.L31;
    if (!Z) return;
    const {i18n, esc, N, css} = Z;
    const x = v => H().x(v), r = n => H().r(n);
    const recipePage = (title, blocks) => (ext.L27b?.textPages ? ext.L27b.textPages(title, blocks) : [H().a4(Z.title(title, 20, 8) + blocks.map((b, i) => `<text x="20" y="${36 + i * 9}" font-size="4.4">${x(b.s || '')}</text>`).join(''))]);
    const B = (t, v) => ({t, s: v});

    /** une façade de maison simple (le dessin net de la maquette), dans la boîte x, y, w, h */
    Z.houseFront = (bx, by, w, h, {wall = '#efe6d2', shut = '#2f6b3a', roof = '#a5452c', win = 2} = {}) => {
        const roofH = h * 0.38, wy = by + roofH, wh = h - roofH, st = 'stroke="#111" stroke-width="0.8"';
        let s = `<rect x="${r(bx + w * 0.7)}" y="${r(by + roofH * 0.2)}" width="${r(w * 0.09)}" height="${r(roofH * 0.6)}" fill="${roof}" ${st}/><path d="M${r(bx - w * 0.04)},${r(wy)} L${r(bx + w / 2)},${r(by)} L${r(bx + w * 1.04)},${r(wy)} Z" fill="${roof}" ${st}/><rect x="${r(bx)}" y="${r(wy)}" width="${r(w)}" height="${r(wh)}" fill="${wall}" ${st}/>`;
        const dw = w * 0.18, dh = wh * 0.55; s += `<rect x="${r(bx + w / 2 - dw / 2)}" y="${r(by + h - dh)}" width="${r(dw)}" height="${r(dh)}" fill="#6b4a2a" ${st}/>`;
        const ww = w * 0.16, wh2 = wh * 0.3; for (let i = 0; i < win; i++) { const cx = bx + w * (win === 1 ? 0.22 : [0.2, 0.8, 0.35, 0.65][i] || 0.2), cy = wy + wh * 0.18;
            s += `<rect x="${r(cx - ww / 2 - ww * 0.35)}" y="${r(cy)}" width="${r(ww * 0.35)}" height="${r(wh2)}" fill="${shut}" ${st}/><rect x="${r(cx + ww / 2)}" y="${r(cy)}" width="${r(ww * 0.35)}" height="${r(wh2)}" fill="${shut}" ${st}/><rect x="${r(cx - ww / 2)}" y="${r(cy)}" width="${r(ww)}" height="${r(wh2)}" fill="#cfe3f3" ${st}/>`; }
        return s; };
    const housesOf = T => T.api('houses').then(r0 => r0.items || []).catch(() => []);

    /* ═════════ ❄️ 19. La boule à neige de la maison de famille ═════════ */
    async function renderGlobe(host, T) {
        css(); const tr = await T.tree(), houses = await housesOf(T), last = Z.branches(T, tr, 1)[0] || '';
        const opts = houses.length ? houses.map(h => [String(h.id), h.name || i18n('La maison de famille')]) : [['0', last ? i18n('La maison de la famille {name}', {name: last}) : i18n('La maison de famille')]];
        Z.creation(host, T, {key: 'boule-neige', intro: `<p class="h-l21-note">${esc(i18n('La maison de famille en petite découpe plastifiée, à glisser dans un pot de confiture avec de l’eau et des paillettes. Le dessin vient de 🏘️ la maquette en papier (net, lisible sous l’eau), ou de la photo de 🏠 La maison de famille.'))}</p>`,
            controls: `<label>${esc(i18n('La maison'))}<select name="h">${opts.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('Le pot'))}</span>${H().seg('pot', [['370', i18n('Pot de confiture 370 g (Ø 7 cm)')], ['200', i18n('Petit pot 200 g (Ø 6 cm)')]], '370')}</div>
                <div><span class="pk-lab">${esc(i18n('L’image'))}</span>${H().seg('img', [['dessin', i18n('Le dessin de la maquette')], ['photo', i18n('La photo')]], 'dessin')}</div>${Z.colorSlot('shut', i18n('Les volets'), '#2f6b3a')}`,
            draw: form => { const hv = form.elements.h.value, hs = houses.find(q => String(q.id) === hv), nm = hs?.name || opts[0][1], d = H().segVal(form, 'pot') === '200' ? 60 : 70, photo = H().segVal(form, 'img') === 'photo' && hs?.thumb, shut = Z.color(form, 'shut', '#2f6b3a');
                const w = d * 0.72, h = d * 0.78, fig = (ox, mirror) => `<g transform="translate(${ox} 40)${mirror ? ` translate(${r(w + 12)} 0) scale(-1 1)` : ''}"><rect x="0" y="0" width="${r(w + 12)}" height="${r(h + 16)}" rx="3" fill="#fff" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1.2"/>${photo ? `<image href="${esc(hs.thumb)}" x="6" y="6" width="${r(w)}" height="${r(h)}" preserveAspectRatio="xMidYMid meet"/>` : Z.houseFront(6, 6, w, h, {shut})}<rect x="${r(w * 0.2 + 6)}" y="${r(h + 6)}" width="${r(w * 0.6)}" height="8" fill="#7c5a2e" stroke="#111" stroke-width="0.4"/></g>`;
                let s = Z.title(i18n('La boule à neige · {name}', {name: nm}), 16, 6) + `<text x="105" y="24" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('Taille réelle · recto, verso (en miroir), et le gabarit du couvercle'))}</text>`;
                s += fig(20, false) + fig(110, true) + `<text x="${r(26 + w / 2)}" y="36" text-anchor="middle" font-size="3.4">${x(i18n('recto'))}</text><text x="${r(116 + w / 2)}" y="36" text-anchor="middle" font-size="3.4">${x(i18n('verso'))}</text>`;
                s += `<circle cx="60" cy="${r(70 + h + d / 2)}" r="${d / 2 - 2}" fill="none" stroke="#111" stroke-width="0.5" stroke-dasharray="2 1.2"/><text x="60" y="${r(72 + h + d / 2)}" text-anchor="middle" font-size="3.4">${x(i18n('gabarit du couvercle Ø {d} cm', {d: String(d / 10)}))}</text>`;
                s += H().lines(110, r(60 + h + 12), [i18n('Le matériel'), '• ' + i18n('un pot propre et son couvercle'), '• ' + i18n('eau + 1 c. à soupe de glycérine'), '• ' + i18n('paillettes blanches'), '• ' + i18n('colle résistante à l’eau'), '', ...H().wrap(i18n('Coller recto et verso dos à dos, plastifier ou recouvrir de scotch large, coller sur une capsule au fond du couvercle.'), 46), '', i18n('Un adulte pour la colle et la fermeture.')], 3.8, 1.45);
                return {pages: [H().a4(s)], title: i18n('La boule à neige'), name: 'boule-a-neige'}; }});
    }
    F.push({key: 'boule-neige', group: 'creer', icon: '❄️', title: 'La boule à neige de la maison de famille', desc: 'La maison de famille en petite découpe plastifiée, à glisser dans un pot de confiture avec de l’eau et des paillettes.', render: renderGlobe});
    ext.tresorRelated['boule-neige'] = [[i18n('🏘️ La maquette en papier'), () => ext.tresors.open('maquette-maison')], [i18n('🏠 La maison de famille'), () => ext.tresors.open('maison-famille')]];

    /* ═════════ 🧂 20. L'arbre en pâte à sel ═════════ */
    /** sosa → la personne (1 = la personne de départ) */
    Z.sosa = (T, tr, n) => { const st = T.start(tr), m = new Map(); if (!st) return m; m.set(1, st); for (let k = 1; k < 2 ** n; k++) { const p = m.get(k); if (!p) continue; const f = p.father && tr.byId.get(p.father), mo = p.mother && tr.byId.get(p.mother); if (f) m.set(2 * k, f); if (mo) m.set(2 * k + 1, mo); } return m; };
    async function renderSalt(host, T) {
        css(); const tr = await T.tree(), ro = Z.kiosk();
        let c = null; c = Z.creation(host, T, {key: 'pate-sel', intro: `<p class="h-l21-note">${esc(i18n('Un gabarit à taille réelle (tronc, branches, médaillons à prénoms) et la recette de la pâte. Les médaillons des vivants restent vides : on les écrit à la main.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le gabarit'))}</span>${H().seg('g', [['3', i18n('3 générations (A4)')], ['4', i18n('4 générations (A3 : 2 feuilles A4)')]], '3')}</div>${ro ? '' : `<label>${esc(i18n('Les prénoms des vivants (tapés ici, jamais gardés)'))}<input name="vivants" maxlength="200" data-nosave placeholder="Nina, Léo"></label>`}`,
            draw: form => { const g = Number(H().segVal(form, 'g')) || 3, sm = Z.sosa(T, tr, g), typed = String(form.elements.vivants?.value || '').split(/[,;]/).map(s => Z.clean(s, 20)).filter(Boolean);
                const W = g === 3 ? 210 : 370, Hh = g === 3 ? 297 : 267, top = g === 3 ? 40 : 30, bottom = Hh - 60, R = g === 3 ? 15 : 11; let ti = 0;
                let s = `<path d="M${W / 2 - 22},${Hh - 15} Q${W / 2 - 8},${Hh - 70} ${W / 2 - 10},${bottom - 10} L${W / 2 + 10},${bottom - 10} Q${W / 2 + 8},${Hh - 70} ${W / 2 + 22},${Hh - 15} Z" fill="#e8d9bd" stroke="#111" stroke-width="0.8"/>`;
                const pos = (k) => { const gen = Math.floor(Math.log2(k)), i = k - 2 ** gen, n = 2 ** gen, y = bottom - 20 - gen * ((bottom - 20 - top) / (g - 1)); return {x: W * (i + 0.5) / n, y}; };
                for (let k = 2; k < 2 ** g; k++) { const a = pos(k), b = pos(Math.floor(k / 2)); s += `<line x1="${r(b.x)}" y1="${r(b.y)}" x2="${r(a.x)}" y2="${r(a.y)}" stroke="#c9b48e" stroke-width="${g === 3 ? 9 : 7}" stroke-linecap="round"/>`; }
                for (let k = 1; k < 2 ** g; k++) { const {x: cx, y} = pos(k), p = sm.get(k), shown = p && Z.dead(p) && !p.priv ? Z.first(p) : (p && !Z.dead(p) && typed[ti] ? typed[ti++] : '');
                    s += `<circle cx="${r(cx)}" cy="${r(y)}" r="${R}" fill="#fff8ea" stroke="#111" stroke-width="0.8"/>${shown ? `<text x="${r(cx)}" y="${r(y + 1.6)}" text-anchor="middle" font-size="${R / 3.3}">${x(shown.slice(0, 14))}</text>` : ''}`; }
                s += `<text x="${W / 2}" y="16" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('L’arbre en pâte à sel'))}</text><text x="${W / 2}" y="24" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('Poser la pâte sur le gabarit, graver les prénoms avec un cure-dent.'))}</text>`;
                const recipe = recipePage(i18n('La recette de la pâte à sel'), [B('h', i18n('Les ingrédients')), B('p', '• ' + i18n('2 verres de farine')), B('p', '• ' + i18n('1 verre de sel fin')), B('p', '• ' + i18n('1 verre d’eau tiède')), B('h', i18n('La fabrication')), B('p', i18n('Pétrir 10 min, épaisseur 1 cm. Sécher 2 jours à l’air ou 3 h au four à 100 °C. Peindre, vernir.')), B('p', i18n('Les médaillons des vivants restent vides : on les écrit à la main.'))]);
                if (g === 3) return {pages: [H().a4(s), ...recipe], title: i18n('L’arbre en pâte à sel'), name: 'arbre-pate-a-sel'};
                const all = Z.big(s, W, Hh, i18n('L’arbre en pâte à sel'), [i18n('Imprimer « taille réelle » (sans ajustement).'), i18n('Couper la marge grise, aligner les croix, scotcher au dos.')]);
                return {pages: [Z.bigSvg(s, W, Hh), ...recipe], printPages: [...all, ...recipe], layoutSize: {w: W, h: Hh}, title: i18n('L’arbre en pâte à sel'), name: 'arbre-pate-a-sel'}; },
            print: {attrs: 'data-l21-print', title: i18n('🖨 Imprimer gabarit + recette'), run: () => { const r0 = c?.last; if (r0) H().print(r0.title, r0.printPages || r0.pages); }}});
    }
    F.push({key: 'pate-sel', group: 'creer', icon: '🧂', title: 'L’arbre en pâte à sel', desc: 'Un gabarit à taille réelle (tronc, branches, médaillons à prénoms) et la recette de la pâte.', render: renderSalt});
    ext.tresorRelated['pate-sel'] = [[i18n('🎂 Le gâteau-arbre de la cousinade'), () => ext.tresors.open('gateau-arbre')]];

    /* ═════════ 🪨 21. Les galets peints aux prénoms ═════════ */
    async function renderPebbles(host, T) {
        css(); const tr = await T.tree(), ro = Z.kiosk(), sm = Z.sosa(T, tr, 5);
        Z.creation(host, T, {key: 'galets-prenoms', intro: `<p class="h-l21-note">${esc(i18n('Des prénoms en lettres creuses à la taille d’un galet, à décalquer puis peindre, avec des petits motifs. Les prénoms proposés sont ceux des ancêtres disparus ; ceux des vivants se tapent ici et ne sont pas gardés.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Les prénoms'))}</span>${H().seg('src', [['abg', i18n('Les arrière-grands-parents')], ['gen', i18n('Toute une génération')], ...(ro ? [] : [['moi', i18n('Je les tape')]])], 'abg')}</div>
                <label>${esc(i18n('La génération'))}<select name="gen">${[1, 2, 3, 4].map(n => `<option value="${n}" ${n === 2 ? 'selected' : ''}>${esc([i18n('les parents'), i18n('les grands-parents'), i18n('les arrière-grands-parents'), i18n('la génération d’avant')][n - 1])}</option>`).join('')}</select></label>
                ${ro ? '' : `<label>${esc(i18n('Les prénoms tapés'))}<input name="typed" maxlength="200" data-nosave placeholder="Nina, Léo"></label>`}
                <div><span class="pk-lab">${esc(i18n('Le galet'))}</span>${H().seg('size', [['80', i18n('Moyen (8 cm)')], ['50', i18n('Petit (5 cm)')]], '80')}</div><label class="checkbox-line"><input type="checkbox" name="back"> ${esc(i18n('Un dos de galet avec les années'))}</label>${Z.colorSlot('ink', i18n('Les motifs'), '#2f6b3a')}`,
            draw: form => { const src = H().segVal(form, 'src') || 'abg', gen = src === 'abg' ? 3 : Number(form.elements.gen.value) || 2, ink = Z.color(form, 'ink', '#2f6b3a'), size = Number(H().segVal(form, 'size')) || 80;
                let list = src === 'moi' ? String(form.elements.typed?.value || '').split(/[,;]/).map(s => Z.clean(s, 16)).filter(Boolean).map(n => ({n})) : [];
                const genList = g0 => { const out = []; for (let k = 2 ** g0; k < 2 ** (g0 + 1); k++) { const p = sm.get(k); if (p && Z.dead(p) && !p.priv && Z.first(p)) out.push({n: Z.first(p), y: T.life(p)}); } return out; };
                if (src !== 'moi') { list = genList(gen); if (!list.length && src === 'abg') for (const g0 of [2, 4, 1]) { list = genList(g0); if (list.length) break; } if (!list.length && src === 'abg') list = Z.deadList(tr).filter(p => Z.first(p)).slice(0, 8).map(p => ({n: Z.first(p), y: T.life(p)})); }
                if (!list.length) return {empty: T.empty(src === 'moi' ? i18n('Tape un ou plusieurs prénoms, séparés par des virgules.') : i18n('Aucun ancêtre disparu à cette génération.'), {icon: '🪨'})};
                const cell = size + 10, cols = Math.floor(190 / cell), rows = Math.floor(260 / cell), back = form.elements.back.checked;
                const pebble = (it, flip) => (cx, cy) => { const fs = Math.min(size * 0.34, (size * 1.6) / Math.max(3, it.n.length)), ox = cx + cell / 2, oy = cy + cell / 2;
                    let s = `<ellipse cx="${r(ox)}" cy="${r(oy)}" rx="${size / 2}" ry="${r(size * 0.4)}" fill="none" stroke="#888" stroke-width="0.4" stroke-dasharray="2 1.2"/>`;
                    if (flip) return s + (it.y ? `<text x="${r(ox)}" y="${r(oy + 2)}" text-anchor="middle" font-size="${r(size / 9)}" fill="none" stroke="#111" stroke-width="0.3">${x(it.y)}</text>` : '');
                    s += `<text x="${r(ox)}" y="${r(oy + fs * 0.35)}" text-anchor="middle" font-size="${r(fs)}" font-weight="800" font-family="system-ui,sans-serif" fill="none" stroke="#111" stroke-width="0.45">${x(it.n)}</text>`;
                    for (let i = 0; i < 6; i++) { const a = Math.PI * (0.15 + i * 0.14), px = ox + Math.cos(a + Math.PI) * size * 0.38, py = oy + Math.sin(a) * size * 0.3; s += i % 2 ? `<circle cx="${r(px)}" cy="${r(py)}" r="${r(size / 60)}" fill="${ink}"/>` : `<ellipse cx="${r(px)}" cy="${r(py)}" rx="${r(size / 30)}" ry="${r(size / 70)}" fill="${ink}" transform="rotate(${i * 30} ${r(px)} ${r(py)})"/>`; }
                    return s; };
                const front = Z.sheet(list.map(it => pebble(it, false)), cols, rows, cell, cell, {gap: 2, top: 14, head: Z.title(i18n('Les galets aux prénoms'), 12, 6) + Z.note(i18n('Décalquer au crayon gris, repasser au feutre acrylique.'), 290)});
                const backs = back ? Z.sheet(list.map(it => pebble(it, true)), cols, rows, cell, cell, {gap: 2, top: 14, head: Z.title(i18n('Les dos (les années)'), 12, 6)}) : [];
                return {pages: [...front, ...backs], title: i18n('Les galets aux prénoms'), name: 'galets-prenoms'}; }});
    }
    F.push({key: 'galets-prenoms', group: 'creer', icon: '🪨', title: 'Les galets peints aux prénoms', desc: 'Des prénoms en lettres creuses à la taille d’un galet, à décalquer puis peindre, avec des petits motifs.', render: renderPebbles});

    /* ═════════ 🌳 22. L'arbre à photos ═════════ */
    async function renderPhotoTree(host, T) {
        css(); const tr = await T.tree(), ro = Z.kiosk(), lin = H().lineage(T, tr, 5, p => !!p).filter(q => q.p && Z.dead(q.p) && !q.p.priv), extra = [];
        let c = null; c = Z.creation(host, T, {key: 'arbre-photos', intro: `<p class="h-l21-note">${esc(i18n('Une vraie branche dans un pot, des petites photos à suspendre avec des pinces, et les étiquettes-drapeaux des prénoms. Seules les photos des ancêtres disparus viennent du site ; celles des vivants s’ajoutent depuis cet ordinateur et ne sont pas gardées.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('size', [['50', i18n('5 × 5 cm')], ['70', i18n('7 × 7 cm')]], '50')}</div><label class="checkbox-line"><input type="checkbox" name="sil" checked> ${esc(i18n('Une silhouette quand il n’y a pas de photo'))}</label>`,
            barExtra: ro ? '' : `<button type="button" class="button secondary" data-ap-add>${esc(i18n('＋ Une photo de cet ordinateur'))}</button>`,
            draw: form => { const sz = Number(H().segVal(form, 'size')) || 50, sil = form.elements.sil.checked;
                const items = [...lin.filter(q => sil || q.p.portrait).map(q => ({p: q.p, gen: q.gen, n: Z.first(q.p) || T.name(q.p), y: q.p.by ? String(q.p.by) : ''})), ...extra.map((e, i) => ({src: e, n: i18n('Photo {n}', {n: String(i + 1)}), y: '', gen: 0}))];
                if (!items.length) return {empty: T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🌳'})};
                const cw = sz + 6, ch = sz + 16, cols = Math.floor(190 / (cw + 2)), rows = Math.floor(262 / (ch + 2));
                const card = it => (cx, cy) => `<rect x="${cx}" y="${cy}" width="${cw}" height="${ch}" fill="#fff" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1.2"/>${it.src ? `<image href="${esc(it.src)}" x="${cx + 3}" y="${cy + 3}" width="${sz}" height="${sz}" preserveAspectRatio="xMidYMid slice"/>` : Z.face(T, it.p, cx + 3, cy + 3, sz, sz)}<text x="${r(cx + cw / 2)}" y="${cy + sz + 10}" text-anchor="middle" font-size="4" font-weight="700">${x(`${it.n}${it.y ? ' ' + it.y : ''}`)}</text>`;
                const photos = Z.sheet(items.map(card), cols, rows, cw, ch, {gap: 2, top: 14, head: Z.title(i18n('L’arbre à photos'), 12, 6)});
                const sur = Z.branches(T, tr, 4).slice(0, 4); let flags = Z.title(i18n('Les drapeaux des branches'), 14, 6);
                sur.forEach((l, i) => { const y = 30 + i * 60; flags += `<path d="M20,${y} H170 L150,${y + 20} L170,${y + 40} H20 Z" fill="${['#f6d5cf', '#cfe3f3', '#dcebd2', '#f3e3c3'][i]}" stroke="#111" stroke-width="0.6"/><line x1="20" y1="${y}" x2="20" y2="${y + 40}" stroke="#888" stroke-dasharray="2 1.2" stroke-width="0.4"/><text x="85" y="${y + 25}" text-anchor="middle" font-size="12" font-weight="800">${x(l)}</text>`; });
                const plan = H().a4(`${Z.title(i18n('Le plan d’accrochage'), 16, 7)}${Z.note(i18n('Les plus anciens en haut, une branche par côté de la famille.'), 26)}<path d="M105,280 L105,150 M105,200 L60,120 M105,200 L150,120 M60,120 L35,60 M60,120 L80,60 M150,120 L130,60 M150,120 L175,60" stroke="#6b4a2a" stroke-width="4" fill="none" stroke-linecap="round"/>
                    ${[[i18n('arr.-grands-parents'), 55], [i18n('grands-parents'), 115], [i18n('parents'), 165], [i18n('les enfants, en bas'), 230]].map(([l, y]) => `<text x="198" y="${y}" text-anchor="end" font-size="4.2" fill="#555">${x(l)}</text>`).join('')}${[[35, 60], [80, 60], [130, 60], [175, 60], [60, 120], [150, 120]].map(([a, b]) => `<rect x="${a - 8}" y="${b + 3}" width="16" height="16" fill="#fff" stroke="#111" stroke-width="0.5"/>`).join('')}`);
                return {pages: [...photos, H().a4(flags), plan], title: i18n('L’arbre à photos'), name: 'arbre-a-photos', html: `<p class="h-l31-muted">${esc(i18n('{n} photos', {n: String(items.length)}))}</p>`}; }});
        host.addEventListener('click', async e => { if (!e.target.closest('[data-ap-add]')) return; const src = await Z.photoFile(); if (!src) return; extra.push(await Z.shrink(src, 600)); c.redraw(); });
    }
    F.push({key: 'arbre-photos', group: 'creer', icon: '🌳', title: 'L’arbre à photos', desc: 'Une vraie branche dans un pot, des petites photos à suspendre avec des pinces, et les étiquettes-drapeaux des prénoms.', render: renderPhotoTree});

    /* ═════════ 🐦 23. Le nichoir de naissance ═════════ */
    async function renderBox(host, T) {
        css(); const ro = Z.kiosk();
        Z.creation(host, T, {key: 'nichoir-naissance', intro: `<p class="h-l21-note">${esc(i18n('Un nichoir à fabriquer pour une naissance : la liste des planches à couper et la plaque gravée « prénom + date ». Le prénom et la date ne sont gardés nulle part.'))}</p>`,
            controls: `${ro ? '' : `<label>${esc(i18n('Le prénom'))}<input name="prenom" maxlength="30" data-nosave autocomplete="off" placeholder="Nina"></label><label>${esc(i18n('La date'))}<input type="date" name="date" data-nosave></label>`}
                <div><span class="pk-lab">${esc(i18n('L’oiseau'))}</span>${H().seg('bird', [['28', i18n('Mésange (trou 28 mm)')], ['32', i18n('Moineau (trou 32 mm)')]], '28')}</div>`,
            draw: form => { const e = form.elements, nm = Z.clean(e.prenom?.value, 30) || i18n('Le prénom'), hole = Number(H().segVal(form, 'bird')) || 28, d = e.date?.value ? new Date(e.date.value + 'T12:00:00') : null;
                const when = d ? d.toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}) : '……', bird = hole === 28 ? i18n('une mésange') : i18n('un moineau');
                let s = Z.title(i18n('Le nichoir de naissance'), 16, 7) + `<text x="105" y="25" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('La plaque et le trou à taille réelle · les planches à l’échelle 1/5 (planches de 15 mm)'))}</text>`;
                s += `<rect x="45" y="34" width="120" height="40" rx="4" fill="#f3e3c3" stroke="#111" stroke-width="0.6"/><text x="105" y="52" text-anchor="middle" font-size="11" font-weight="700" font-style="italic">${x(nm)}</text><text x="105" y="64" text-anchor="middle" font-size="4.6">${x(`${i18n('né(e) le {date}', {date: when})} · ${i18n('{bird} pour toi', {bird})}`)}</text><text x="105" y="79" text-anchor="middle" font-size="3.2" fill="#555">${x(i18n('Plaque 12 × 4 cm à décalquer puis pyrograver ou peindre'))}</text>`;
                s += `<circle cx="170" cy="110" r="${hole / 2}" fill="none" stroke="#111" stroke-width="0.6"/><text x="170" y="${110 + hole / 2 + 6}" text-anchor="middle" font-size="3.4">${x(i18n('le trou : Ø {d} mm', {d: String(hole)}))}</text>`;
                const k = 0.2, P = [[i18n('façade'), 150, 250, 1, true], [i18n('dos'), 150, 300, 1], [i18n('côté'), 180, 250, 2], [i18n('toit'), 220, 200, 1], [i18n('fond'), 120, 150, 1]]; let px = 15;
                P.forEach(([l, w, h, n, trou]) => { const y = 140; s += `<rect x="${px}" y="${y}" width="${r(w * k)}" height="${r(h * k)}" fill="#e8d9bd" stroke="#111" stroke-width="0.5"/>${trou ? `<circle cx="${r(px + w * k / 2)}" cy="${r(y + 50 * k)}" r="${r(hole * k / 2)}" fill="#fff" stroke="#111" stroke-width="0.4"/>` : ''}<text x="${r(px + w * k / 2)}" y="${r(y + h * k + 6)}" text-anchor="middle" font-size="3.6" font-weight="700">${x(n > 1 ? `${l} ×${n}` : l)}</text><text x="${r(px + w * k / 2)}" y="${r(y + h * k + 11)}" text-anchor="middle" font-size="3">${w} × ${h} mm</text>`; px += r(w * k) + 6; });
                s += H().lines(15, 222, [i18n('Les planches à couper (bois brut non traité, 15 mm) :'), `• ${i18n('façade')} 150 × 250 mm (${i18n('le trou à 50 mm du haut')})`, `• ${i18n('dos')} 150 × 300 mm`, `• ${i18n('côté')} ×2 180 × 250 mm`, `• ${i18n('toit')} 220 × 200 mm`, `• ${i18n('fond')} 120 × 150 mm (${i18n('percer 4 petits trous')})`, '', ...H().wrap(i18n('Poser le nichoir à 2 ou 3 m de haut, trou vers l’est, hors de portée des chats. Un adulte pour la scie.'), 90)], 3.8, 1.45);
                return {pages: [H().a4(s)], title: i18n('Le nichoir de naissance'), name: 'nichoir'}; }});
    }
    F.push({key: 'nichoir-naissance', group: 'creer', icon: '🐦', title: 'Le nichoir de naissance', desc: 'Un nichoir à fabriquer pour une naissance : la liste des planches à couper et la plaque gravée « prénom + date ».', render: renderBox});
    ext.tresorRelated['nichoir-naissance'] = [[i18n('🌳 Les arbres plantés pour les naissances'), () => ext.tresors.open('arbres-plantes')]];

    /* ═════════ 🌱 24. La carte à planter ═════════ */
    const OCC = {naissance: [N('Naissance'), N('Bienvenue au monde ! Plante cette carte : des fleurs pousseront avec toi.')], souvenir: [N('Souvenir'), N('En souvenir de ceux qui nous ont précédés : plante cette carte, des fleurs pousseront pour eux.')], cousinade: [N('Cousinade'), N('Merci d’être venus ! Plante cette carte : des fleurs des champs du village pousseront chez toi.')]};
    async function renderSeed(host, T) {
        css(); const tr = await T.tree(), counts = new Map(); Z.deadList(tr).forEach(p => { if (p.bplace) counts.set(p.bplace, (counts.get(p.bplace) || 0) + 1); });
        const top = [...counts].sort((a, b) => b[1] - a[1])[0], village = top ? T.place(tr, top[0]) : '';
        Z.creation(host, T, {key: 'carte-planter', intro: `<p class="h-l21-note">${esc(i18n('Une carte en papier ensemencé : on la plante et des fleurs poussent. Le gabarit, le texte, et la recette du papier maison.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('L’occasion'))}</span>${H().seg('occ', Object.entries(OCC).map(([k, [l]]) => [k, i18n(l)]), 'naissance')}</div>
                <div><span class="pk-lab">${esc(i18n('Le papier'))}</span>${H().seg('mode', [['forme', i18n('Carte normale + forme en papier graines')], ['direct', i18n('Directement sur papier ensemencé acheté')]], 'forme')}</div>
                <label>${esc(i18n('La signature'))}<input name="sig" maxlength="60" value="${esc(i18n('Toute la famille'))}"></label>${Z.colorSlot('ink', i18n('La couleur'), '#2f6b3a')}`,
            draw: form => { const occ = H().segVal(form, 'occ') || 'naissance', direct = H().segVal(form, 'mode') === 'direct', ink = Z.color(form, 'ink', '#2f6b3a'), m = direct ? 18 : 8;
                const flower = (cx, cy, s0, col) => `<g transform="translate(${cx} ${cy}) scale(${s0})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-5" rx="3" ry="5" fill="${direct ? 'none' : col}" stroke="${ink}" stroke-width="0.5" transform="rotate(${a})"/>`).join('')}<circle r="2.4" fill="${direct ? 'none' : '#f2c94c'}" stroke="${ink}" stroke-width="0.5"/><line x1="0" y1="4" x2="0" y2="22" stroke="${ink}" stroke-width="0.8"/></g>`;
                const heart = (cx, cy, s0, extra = '') => `<path d="M${cx},${cy + 28 * s0} C${cx - 40 * s0},${cy} ${cx - 30 * s0},${cy - 30 * s0} ${cx},${cy - 14 * s0} C${cx + 30 * s0},${cy - 30 * s0} ${cx + 40 * s0},${cy} ${cx},${cy + 28 * s0} Z" ${extra}/>`;
                let s = `<line x1="148.5" y1="0" x2="148.5" y2="210" stroke="#888" stroke-width="0.3" stroke-dasharray="3 2"/>`;
                s += `<text x="${r(148.5 + 74)}" y="${40 + m}" text-anchor="middle" font-size="16" font-weight="800" fill="${ink}">${x(i18n('Plante-moi !'))}</text>` + [[190, 140, 1.4, '#e74c3c'], [222, 150, 1.8, '#f39c12'], [255, 138, 1.3, '#9b59b6']].map(a => flower(...a)).join('') + `<text x="${r(148.5 + 74)}" y="${r(200 - m)}" text-anchor="middle" font-size="5" fill="${ink}">${x(village ? i18n('Des fleurs des champs de {place}', {place: village}) : i18n('Des fleurs des champs du village'))}</text>`;
                const inside = `<text x="74" y="${30 + m}" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${x(i18n(OCC[occ][0]))}</text>${H().lines(74, 50 + m, H().wrap(i18n(OCC[occ][1]), 34), 5, 1.4, 'text-anchor="middle"')}${direct ? '' : heart(74, 130, 1, `fill="none" stroke="${ink}" stroke-width="0.6" stroke-dasharray="2 1.2"`) + `<text x="74" y="132" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('cœur en papier ensemencé à coller ici'))}</text>`}<text x="74" y="${r(195 - m)}" text-anchor="middle" font-size="5" font-style="italic">${x(Z.clean(form.elements.sig.value, 60))}</text>`;
                const instr = `<text x="${r(148.5 + 74)}" y="${100}" text-anchor="middle" font-size="4" fill="#555">${x(i18n('Mettre la carte en terre, arroser, attendre.'))}</text>`;
                const pages = [H().a4(s, true), H().a4(inside + instr, true)];
                if (!direct) pages.push(H().a4(`${Z.title(i18n('Le papier ensemencé maison'), 18, 8, '#111', 148.5)}${heart(74, 100, 1.3, 'fill="none" stroke="#111" stroke-width="0.6"')}<text x="74" y="104" text-anchor="middle" font-size="3.6">${x(i18n('le gabarit du cœur'))}</text>${H().lines(160, 60, ['1. ' + i18n('Mixer du papier recyclé trempé.'), '2. ' + i18n('Ajouter des graines de fleurs locales.'), '3. ' + i18n('Étaler en cœur sur le gabarit, sécher 24 h.'), '', ...H().wrap(i18n('Ne pas passer de papier à graines dans l’imprimante.'), 50)], 5, 1.5)}`, true));
                return {pages, land: true, title: i18n('La carte à planter'), name: 'carte-a-planter', top: direct ? `<p class="h-l21-warn">${esc(i18n('Papier ensemencé acheté : marges larges, papier épais, une seule feuille à la fois, et pas d’aplats de couleur.'))}</p>` : ''}; }});
    }
    F.push({key: 'carte-planter', group: 'creer', icon: '🌱', title: 'La carte à planter', desc: 'Une carte en papier ensemencé : on la plante et des fleurs poussent. Le gabarit, le texte, et la recette du papier maison.', render: renderSeed});
})();
