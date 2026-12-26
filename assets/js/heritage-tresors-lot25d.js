/**
 * ✨ Trésors — lot 25 (4/4), avec les aides de heritage-tresors-lot25.js (ext.L25). Des créations à imprimer :
 * 🔏 le monogramme de la famille et le sceau à cacheter (SVG), 🅰 la lettrine enluminée du nom à colorier, 🌳 le calligramme (l'arbre
 * dessiné avec les prénoms), 🚩 la guirlande de fanions des prénoms, 🧶 l'arbre en fil tendu (gabarit à clous, taille réelle),
 * 🔥 le gabarit de pyrogravure, 🖌 le pochoir mural de l'arbre (en grand, sur plusieurs feuilles, avec les repères d'assemblage),
 * 🪧 le panneau d'entrée de village à ton nom (un panneau générique, sans logo), 📇 la carte de visite à l'ancienne d'un ancêtre.
 * Proches, mais différents (pas refaits) : 🔤 « Signatures et sceaux » (monogrammes et cachets à retoucher dans le dessin vectoriel) ;
 * 🔥 la gravure au laser (le fichier pour une graveuse) ; 🗓️ la frise murale géante ; 🪧 la plaque « Ici vécut… ».
 * Règles : comme le lot (H.safe dans ce qui s'imprime ou s'exporte ; consultation : lecture seule ; réglages sous « genealogie-tresors-lot25 »).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L25, A = () => window.LCNDA_APP;
    if (!X) return;
    const {i18n, esc} = X;
    const surnames = (tr) => { const m = new Map(); tr.people.filter(H().safe).forEach(p => { const s = String(p.last || '').trim(); if (!s) return; const o = m.get(s) || {n: 0, y: 9999}; o.n++; if (p.by && p.by < o.y) o.y = p.by; m.set(s, o); }); return [...m].sort((a, b) => b[1].n - a[1].n); };
    const surnameSelect = (list, label = i18n('Le nom')) => `<label>${esc(label)}<select name="nom">${list.map(([s, o]) => `<option value="${esc(s)}">${esc(s)} (${o.n})</option>`).join('')}</select></label>`;
    const noName = (T, host, icon) => { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu avec un nom de famille.'), {icon}); };

    /* ═════════ 🔏 17. Le monogramme de la famille et le sceau à cacheter ═════════ */
    X.monogram = ({letters, style, ink, legend = '', mirror = false, size = 100}) => {
        const x = H().x, r = H().r, c = size / 2, L = [...String(letters || '?').toUpperCase()].slice(0, 3), fs = size * (L.length > 2 ? 0.34 : L.length > 1 ? 0.46 : 0.6);
        const glyphs = L.map((ch, i) => { const dx = (i - (L.length - 1) / 2) * fs * 0.42, dy = (i % 2 ? 1 : -1) * fs * 0.06 * (L.length > 1 ? 1 : 0);
            return `<text x="${r(c + dx)}" y="${r(c + fs * 0.35 + dy)}" text-anchor="middle" font-size="${r(fs)}" font-family="'Palatino Linotype',Palatino,Georgia,serif" font-style="italic" font-weight="700" fill="${ink}" stroke="#fff" stroke-width="${r(size * 0.012)}" paint-order="stroke">${x(ch)}</text>`; }).join('');
        let frame = '';
        if (style === 'entrelace') frame = `<circle cx="${c}" cy="${c}" r="${r(size * 0.47)}" fill="none" stroke="${ink}" stroke-width="${r(size * 0.012)}"/><circle cx="${c}" cy="${c}" r="${r(size * 0.43)}" fill="none" stroke="${ink}" stroke-width="${r(size * 0.005)}"/>${[0, 90, 180, 270].map(a => `<path d="M${c},${r(size * 0.02)} l${r(size * 0.03)},${r(size * 0.03)} l${r(-size * 0.03)},${r(size * 0.03)} l${r(-size * 0.03)},${r(-size * 0.03)} Z" fill="${ink}" transform="rotate(${a} ${c} ${c})"/>`).join('')}`;
        else { const R0 = size * (style === 'cachet' ? 0.42 : 0.46), id = `l25leg${Math.round(Math.random() * 1e6)}`, rr = size * 0.37;
            frame = style === 'cachet' ? `<path d="${Array.from({length: 36}, (_, i) => { const a = i / 36 * 2 * Math.PI, R1 = R0 + (i % 2 ? size * 0.03 : 0); return `${i ? 'L' : 'M'}${r(c + R1 * Math.cos(a))},${r(c + R1 * Math.sin(a))}`; }).join('')}Z" fill="${ink}" fill-opacity="0.12" stroke="${ink}" stroke-width="${r(size * 0.01)}"/>` : '';
            frame += `<circle cx="${c}" cy="${c}" r="${r(R0)}" fill="none" stroke="${ink}" stroke-width="${r(size * 0.014)}"/><circle cx="${c}" cy="${c}" r="${r(size * 0.3)}" fill="none" stroke="${ink}" stroke-width="${r(size * 0.006)}"/>`;
            if (legend) frame += `<defs><path id="${id}" d="M${r(c - rr)},${c} A${r(rr)},${r(rr)} 0 1 1 ${r(c + rr)},${c} A${r(rr)},${r(rr)} 0 1 1 ${r(c - rr)},${c}"/></defs><text font-size="${r(size * 0.075)}" font-family="Georgia,serif" font-weight="700" letter-spacing="${r(size * 0.006)}" fill="${ink}"><textPath href="#${id}" startOffset="25%" text-anchor="middle">${x(String(legend).toUpperCase())}</textPath></text>`;
            frame += `<text x="${c}" y="${r(size * 0.93)}" text-anchor="middle" font-size="${r(size * 0.06)}" fill="${ink}">✦</text>`; }
        return `<g${mirror ? ` transform="translate(${size},0) scale(-1,1)"` : ''}>${frame}${style === 'entrelace' ? glyphs : `<g transform="translate(${c},${c}) scale(0.62) translate(${-c},${-c})">${glyphs}</g>`}</g>`;
    };
    async function renderMonogram(host, T) {
        X.host(host); const tr = await T.tree(), list = surnames(tr); if (!list.length) return noName(T, host, '🔏');
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Les initiales de la famille entrelacées, en monogramme ou en sceau rond avec sa légende. Pour un tampon ou un cachet de cire à faire graver : la version en miroir, à la taille réelle. Tout s’exporte en SVG.'))}</p>`,
            controls: `${surnameSelect(list)}<label>${esc(i18n('Les initiales (1 à 3 lettres)'))}<input name="ini" maxlength="3" style="width:5em" placeholder="${esc(list[0][0][0])}"></label>
                <label>${esc(i18n('La légende du sceau'))}<input name="legend" maxlength="40" placeholder="${esc(i18n('Famille {name}', {name: list[0][0]}))}"></label>
                <div><span class="pk-lab">${esc(i18n('La forme'))}</span>${H().seg('style', [['entrelace', i18n('Monogramme')], ['sceau', i18n('Sceau rond')], ['cachet', i18n('Cachet de cire')]], 'sceau')}</div>
                <label>${esc(i18n('Taille réelle du cachet (mm)'))}<input type="number" name="mm" min="15" max="60" value="25" style="width:5em"></label>${X.colorSlot('ink', i18n('La couleur'), '#8b1e1e')}`,
            draw: form => { const nom = form.elements.nom.value, o = list.find(z => z[0] === nom)?.[1] || {}, letters = H().up(form.elements.ini.value) || H().up(nom)[0] || '?', style = H().segVal(form, 'style') || 'sceau', ink = X.color(form, 'ink', '#8b1e1e');
                const legend = form.elements.legend.value.trim() || (o.y && o.y < 9999 ? i18n('Famille {name} · depuis {y}', {name: nom, y: String(o.y)}) : i18n('Famille {name}', {name: nom})), mm = Math.max(15, Math.min(60, Number(form.elements.mm.value) || 25)), x = H().x;
                const big = `<svg x="35" y="30" width="140" height="140" viewBox="0 0 100 100">${X.monogram({letters, style, ink, legend})}</svg>`;
                const real = [0, 1, 2].map(i => `<svg x="${30 + i * (mm + 12)}" y="200" width="${mm}" height="${mm}" viewBox="0 0 100 100">${X.monogram({letters, style, ink: '#111', legend})}</svg>`).join('') + [0, 1, 2].map(i => `<svg x="${30 + i * (mm + 12)}" y="${210 + mm}" width="${mm}" height="${mm}" viewBox="0 0 100 100">${X.monogram({letters, style, ink: '#111', legend, mirror: true})}</svg>`).join('');
                const page = H().a4(`<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700" fill="${ink}">${x(legend)}</text>${big}<text x="30" y="194" font-size="3.6">${x(i18n('À la taille réelle ({n} mm) :', {n: String(mm)}))}</text><text x="${36 + 3 * (mm + 12)}" y="${200 + mm / 2}" font-size="3.2">${x(i18n('à l’endroit'))}</text>${real}<text x="${36 + 3 * (mm + 12)}" y="${210 + mm * 1.5}" font-size="3.2">${x(i18n('en miroir (pour graver un tampon ou un cachet)'))}</text>`);
                const solo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${mm}mm" height="${mm}mm"><rect width="100" height="100" fill="#fff"/>${X.monogram({letters, style, ink, legend})}</svg>`;
                return {pages: [page], title: i18n('Le monogramme de la famille'), name: `monogramme-${H().slug(nom)}`, solo, mirror: solo.replace('<rect width="100" height="100" fill="#fff"/>', `<rect width="100" height="100" fill="#fff"/><g transform="translate(100,0) scale(-1,1)">`).replace(/<\/svg>$/, '</g></svg>')}; }});
        X.setup(c.form, 'monogramme-sceau');
        T.actions(host, {primary: X.ro() || !ext.openSeals ? null : {label: i18n('🔤 Ouvrir dans Signatures et sceaux'), attrs: 'data-mo-seal', run: () => ext.openSeals(null, {mode: 'seal'})},
            print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (c.last?.pages) H().print(c.last.title, c.last.pages); }},
            exports: [{icon: '⤓', label: i18n('Le sceau seul (SVG, taille réelle)'), name: () => `${c.last?.name || 'monogramme'}.svg`, make: async () => c.last?.solo || null, media: false},
                {icon: '⤓', label: i18n('Le sceau en miroir (SVG, pour graver)'), name: () => `${c.last?.name || 'monogramme'}-miroir.svg`, make: async () => c.last?.mirror || null, media: false},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: () => `${c.last?.name || 'monogramme'}.png`, make: async () => (c.last?.pages?.[0] ? T.svgPng(c.last.pages[0], 2400) : null)}], media: X.ro() ? null : true});
    }
    F.push({key: 'monogramme-sceau', group: 'creer', icon: '🔏', title: 'Le monogramme et le sceau de la famille', desc: 'Les initiales de la famille entrelacées, en monogramme, en sceau rond avec sa légende ou en cachet de cire : en SVG, à la taille réelle et en miroir pour la gravure.', render: renderMonogram});
    ext.tresorRelated['monogramme-sceau'] = [[i18n('📚 L’ex-libris de la famille'), () => ext.tresors.open('ex-libris')]];

    /* ═════════ 🅰 18. La lettrine enluminée du nom, à colorier ═════════ */
    X.ornament = (style, x0, y0, w, h, R) => { const r = H().r; let s = '';
        if (style === 'entrelacs') { const n = Math.round(w / 12); for (let i = 0; i < n; i++) { const cx = x0 + (i + 0.5) * w / n; s += `<circle cx="${r(cx)}" cy="${r(y0 + 6)}" r="7" fill="none" stroke="#111" stroke-width="0.6"/><circle cx="${r(cx)}" cy="${r(y0 + h - 6)}" r="7" fill="none" stroke="#111" stroke-width="0.6"/>`; }
            const m = Math.round(h / 12); for (let i = 0; i < m; i++) { const cy = y0 + (i + 0.5) * h / m; s += `<circle cx="${r(x0 + 6)}" cy="${r(cy)}" r="7" fill="none" stroke="#111" stroke-width="0.6"/><circle cx="${r(x0 + w - 6)}" cy="${r(cy)}" r="7" fill="none" stroke="#111" stroke-width="0.6"/>`; } return s; }
        for (let k = 0; k < 4; k++) { let d = ''; const yy = y0 + h * (0.15 + k * 0.23); for (let i = 0; i <= 12; i++) { const px = x0 + 10 + i * (w - 20) / 12, py = yy + Math.sin(i * 1.1 + k) * 9; d += `${i ? 'L' : 'M'}${r(px)},${r(py)}`;
            if (i % 2 === 0) { const a = R() * 360; s += style === 'fleurs' && i % 4 === 0 ? `<g transform="translate(${r(px)},${r(py)})">${[0, 72, 144, 216, 288].map(b => `<ellipse cx="0" cy="-4" rx="2.4" ry="4" transform="rotate(${b})" fill="#fff" stroke="#111" stroke-width="0.5"/>`).join('')}<circle r="1.8" fill="#fff" stroke="#111" stroke-width="0.5"/></g>`
                : `<ellipse cx="${r(px + 4)}" cy="${r(py)}" rx="5" ry="2.2" transform="rotate(${r(a)} ${r(px)} ${r(py)})" fill="#fff" stroke="#111" stroke-width="0.5"/>`; } }
            s = `<path d="${d}" fill="none" stroke="#111" stroke-width="0.7"/>` + s; }
        return s; };
    async function renderLettrine(host, T) {
        X.host(host); const tr = await T.tree(), list = surnames(tr); if (!list.length) return noName(T, host, '🅰');
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Comme dans les manuscrits anciens : la première lettre du nom, grande et ornée de feuillages, à colorier. Le reste du nom suit en lettres creuses.'))}</p>`,
            controls: `${surnameSelect(list)}<label>${esc(i18n('Ou un autre mot'))}<input name="word" maxlength="20"></label>
                <div><span class="pk-lab">${esc(i18n('Les ornements'))}</span>${H().seg('style', [['feuilles', i18n('Feuillages')], ['fleurs', i18n('Fleurs')], ['entrelacs', i18n('Entrelacs')]], 'feuilles')}</div>
                <label class="checkbox-line"><input type="checkbox" name="gold" checked> ${esc(i18n('Un fond quadrillé (comme la feuille d’or)'))}</label>`,
            draw: form => { const word = (form.elements.word.value.trim() || form.elements.nom.value).toUpperCase(), L = word[0] || '?', rest = word.slice(1), style = H().segVal(form, 'style') || 'feuilles', x = H().x, R = T.rng(word.length * 31 + 7);
                let s = `<rect x="30" y="30" width="150" height="150" fill="#fff" stroke="#111" stroke-width="1.6"/><rect x="35" y="35" width="140" height="140" fill="none" stroke="#111" stroke-width="0.6"/>`;
                if (form.elements.gold.checked) for (let i = 1; i < 14; i++) s += `<path d="M${35 + i * 10},35 V175 M35,${35 + i * 10} H175" stroke="#ccc" stroke-width="0.25"/>`;
                s += X.ornament(style, 35, 35, 140, 140, R);
                s += `<text x="105" y="158" text-anchor="middle" font-size="130" font-family="'Palatino Linotype',Palatino,Georgia,serif" font-weight="700" fill="#fff" stroke="#111" stroke-width="1.4" paint-order="stroke">${x(L)}</text>`;
                s += `<text x="105" y="158" text-anchor="middle" font-size="130" font-family="'Palatino Linotype',Palatino,Georgia,serif" font-weight="700" fill="none" stroke="#111" stroke-width="0.5" transform="translate(105 105) scale(0.88) translate(-105 -105)">${x(L)}</text>`;
                [[30, 30], [180, 30], [30, 180], [180, 180]].forEach(([cx, cy]) => { s += `<circle cx="${cx}" cy="${cy}" r="5" fill="#fff" stroke="#111" stroke-width="0.8"/><circle cx="${cx}" cy="${cy}" r="2" fill="none" stroke="#111" stroke-width="0.5"/>`; });
                if (rest) s += `<text x="105" y="220" text-anchor="middle" font-size="${Math.min(34, 300 / Math.max(1, rest.length))}" font-family="'Palatino Linotype',Palatino,Georgia,serif" font-weight="700" fill="#fff" stroke="#111" stroke-width="0.8" letter-spacing="2">${x(rest)}</text>`;
                s += `<text x="105" y="270" text-anchor="middle" font-size="3.6" fill="#555">${x(i18n('À colorier : au feutre doré, aux crayons, ou à l’aquarelle.'))}</text>`;
                return {pages: [H().a4(s)], title: i18n('La lettrine de la famille {name}', {name: word}), name: `lettrine-${H().slug(word)}`}; }});
        X.setup(c.form, 'lettrine-coloriage');
    }
    F.push({key: 'lettrine-coloriage', group: 'creer', icon: '🅰', title: 'La lettrine enluminée du nom', desc: 'Comme dans les manuscrits anciens : la première lettre du nom de famille, grande et ornée de feuillages, de fleurs ou d’entrelacs, à colorier.', render: renderLettrine});
    ext.tresorRelated['lettrine-coloriage'] = [[i18n('🖍️ Arbre à colorier'), () => ext.tresors.open('coloriage')]];

    /* ═════════ 🌳 19. Le calligramme : l'arbre dessiné avec les prénoms ═════════ */
    const GENC = ['#1b5e20', '#2e7d32', '#558b2f', '#7cb342', '#9e9d24', '#ef6c00', '#8d6e63'];
    async function renderCalli(host, T) {
        X.host(host); const tr = await T.tree(), st = H().startSafe(T, tr), list = tr.people.filter(H().safe); if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🌳'}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un calligramme : le feuillage de l’arbre est écrit avec les prénoms des ancêtres (une couleur par génération), et le tronc avec le nom de famille.'))}</p>`,
            controls: `${X.personSelect(T, tr, 'who', list, st.id, i18n('Les ancêtres de'))}<label>${esc(i18n('Générations'))}<input type="number" name="gens" min="2" max="8" value="5" style="width:5em"></label>
                <div><span class="pk-lab">${esc(i18n('La forme'))}</span>${H().seg('shape', [['rond', i18n('Ronde')], ['haut', i18n('Haute')], ['large', i18n('Large')]], 'rond')}</div>
                <label class="checkbox-line"><input type="checkbox" name="color" checked> ${esc(i18n('Une couleur par génération'))}</label>`,
            draw: form => { const root = tr.byId.get(Number(form.elements.who.value)) || st, gens = Math.max(2, Math.min(8, Number(form.elements.gens.value) || 5)), x = H().x, r = H().r, col = form.elements.color.checked;
                const names = X.tree(T, tr, root, gens).filter(a => H().safe(a.p) && a.p.first).sort((a, b) => a.gen - b.gen || a.sosa - b.sosa).map(a => ({t: X.first(a.p), g: a.gen}));
                if (!names.length) return {pages: []};
                const [rx, ry, cy] = {rond: [85, 82, 118], haut: [58, 105, 130], large: [95, 66, 110]}[H().segVal(form, 'shape') || 'rond'], cx = 105, lh = 6.2, fs = 5.2; let s = '', k = 0;
                for (let y = cy - ry + lh; y < cy + ry - 2; y += lh) { const half = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)); if (half < 8) continue; const want = Math.max(1, Math.round(half * 2 / (fs * 0.55))); let line = [], len = 0;
                    while (len < want) { const n = names[k % names.length]; line.push(n); len += n.t.length + 1; k++; }
                    s += `<text x="${r(cx - half)}" y="${r(y)}" font-size="${fs}" textLength="${r(half * 2)}" lengthAdjust="spacingAndGlyphs" font-family="Georgia,serif" font-weight="700">${line.map(n => `<tspan fill="${col ? GENC[n.g % GENC.length] : '#1b5e20'}">${x(n.t)} </tspan>`).join('')}</text>`; }
                const last = String(root.last || T.name(root)).toUpperCase(), top = cy + ry - 4;
                for (let y = top + 6, i = 0; y < 262; y += 5.2, i++) { const half = 9 + Math.max(0, (y - 240)) * 0.9; s += `<text x="${r(cx - half)}" y="${r(y)}" font-size="4.6" textLength="${r(half * 2)}" lengthAdjust="spacingAndGlyphs" font-family="Georgia,serif" fill="#5d4037">${x(Array(4).fill(last).join(' '))}</text>`; }
                s += `<text x="105" y="278" text-anchor="middle" font-size="7" font-style="italic" fill="#5d4037">${x(i18n('La famille {name}', {name: last}))}</text>`;
                if (col) s += Array.from({length: gens + 1}, (_, g) => `<rect x="${16 + g * 22}" y="284" width="4" height="4" fill="${GENC[g % GENC.length]}"/><text x="${22 + g * 22}" y="287.5" font-size="3">${x(i18n('Génération {n}', {n: String(g + 1)}))}</text>`).join('');
                return {pages: [H().a4(s)], title: i18n('Le calligramme de l’arbre'), name: 'calligramme-arbre'}; }});
        X.setup(c.form, 'calligramme-arbre');
    }
    F.push({key: 'calligramme-arbre', group: 'creer', icon: '🌳', title: 'Le calligramme de l’arbre', desc: 'L’arbre dessiné avec des mots : le feuillage écrit avec les prénoms des ancêtres, une couleur par génération, et le tronc avec le nom de famille.', render: renderCalli});
    ext.tresorRelated['calligramme-arbre'] = [[i18n('☁️ Le nuage des prénoms'), () => ext.tresors.open('nuage-prenoms')]];

    /* ═════════ 🚩 20. La guirlande de fanions des prénoms ═════════ */
    async function renderFlags(host, T) {
        X.host(host); const tr = await T.tree(), st = H().startSafe(T, tr); if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '🚩'}); return; }
        const firsts = [...new Set(X.tree(T, tr, T.start(tr) || st, 4).filter(a => H().safe(a.p)).map(a => X.first(a.p)).filter(Boolean))];
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une guirlande à suspendre pour une fête de famille : un fanion par prénom d’ancêtre, ou une lettre par fanion pour écrire un mot. Deux fanions par feuille : découpe, plie la bande du haut sur une ficelle et colle.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Sur les fanions'))}</span>${H().seg('mode', [['prenoms', i18n('Un prénom par fanion')], ['mot', i18n('Une lettre par fanion')]], 'prenoms')}</div>
                <label>${esc(i18n('Le mot'))}<input name="word" maxlength="24" value="${esc(i18n('BIENVENUE'))}"></label>
                <label>${esc(i18n('Nombre de prénoms'))}<input type="number" name="n" min="2" max="30" value="${Math.min(12, Math.max(2, firsts.length))}" style="width:5em"></label>
                ${X.colorSlot('c1', i18n('Couleur 1'), '#f4b6b0')}${X.colorSlot('c2', i18n('Couleur 2'), '#b7d3f2')}${X.colorSlot('c3', i18n('Couleur 3'), '#f7e79a')}`,
            draw: form => { const mode = H().segVal(form, 'mode') || 'prenoms', cols = ['c1', 'c2', 'c3'].map((k, i) => X.color(form, k, ['#f4b6b0', '#b7d3f2', '#f7e79a'][i])), x = H().x;
                const items = mode === 'mot' ? [...H().up(form.elements.word.value) || 'FAMILLE'] : firsts.slice(0, Math.max(2, Math.min(30, Number(form.elements.n.value) || 12)));
                if (!items.length) return {pages: []};
                const flag = (t, i, oy) => { const w = 150, h = 112, ox = 30, fsz = t.length === 1 ? 70 : Math.min(26, 260 / t.length);
                    return `<rect x="${ox}" y="${oy}" width="${w}" height="12" fill="#fff" stroke="#999" stroke-width="0.3" stroke-dasharray="2 1.5"/><text x="${ox + w / 2}" y="${oy + 7.5}" text-anchor="middle" font-size="3">${x(i18n('pli : la ficelle passe ici'))}</text>
                        <path d="M${ox},${oy + 12} H${ox + w} L${ox + w / 2},${oy + 12 + h} Z" fill="${cols[i % 3]}" stroke="#111" stroke-width="0.5" stroke-dasharray="3 1.5"/>
                        <path d="M${ox + 8},${oy + 18} H${ox + w - 8} L${ox + w / 2},${oy + h - 2} Z" fill="none" stroke="#fff" stroke-width="1.2" stroke-dasharray="1 2"/>
                        <text x="${ox + w / 2}" y="${oy + 12 + h * 0.38 + fsz * 0.35}" text-anchor="middle" font-size="${fsz}" font-family="Georgia,serif" font-weight="700" fill="#111">${x(t)}</text>`; };
                const pages = []; for (let i = 0; i < items.length; i += 2) pages.push(H().a4(flag(items[i], i, 14) + (items[i + 1] ? flag(items[i + 1], i + 1, 152) : '')));
                return {pages, title: i18n('La guirlande de fanions'), name: 'guirlande-fanions'}; }});
        X.setup(c.form, 'guirlande-fanions');
    }
    F.push({key: 'guirlande-fanions', group: 'creer', icon: '🚩', title: 'La guirlande de fanions des prénoms', desc: 'Une guirlande à suspendre pour la fête de famille : un fanion par prénom d’ancêtre, ou une lettre par fanion pour écrire un mot. Deux fanions par feuille.', render: renderFlags});
    ext.tresorRelated['guirlande-fanions'] = [[i18n('📣 L’affiche de la réunion de famille'), () => ext.tresors.open('affiche-reunion')]];

    /* ═════════ 🧶 21. L'arbre en fil tendu (string art) ═════════ */
    /** une forme pleine dessinée sur un canevas → son contour (points dans un carré 0–200) */
    X.shapeOutline = async (kind, letter, n) => { const cv = document.createElement('canvas'); cv.width = 240; cv.height = 240; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 240, 240); g.fillStyle = '#000';
        if (kind === 'arbre') { [[120, 70, 52], [78, 100, 42], [162, 100, 42], [96, 128, 40], [144, 128, 40]].forEach(([a, b, rr]) => { g.beginPath(); g.arc(a, b, rr, 0, 2 * Math.PI); g.fill(); }); g.beginPath(); g.moveTo(104, 140); g.lineTo(98, 228); g.lineTo(142, 228); g.lineTo(136, 140); g.fill(); }
        else if (kind === 'coeur') { g.beginPath(); for (let i = 0; i <= 200; i++) { const t = i / 200 * 2 * Math.PI, px = 120 + 6.5 * 16 * Math.sin(t) ** 3, py = 110 - 6.5 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)); if (i) g.lineTo(px, py); else g.moveTo(px, py); } g.fill(); }
        else { g.font = 'bold 210px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(letter || 'A')[0], 120, 132); }
        return X.contour(cv.toDataURL('image/png'), n); };
    async function renderString(host, T) {
        X.host(host); const tr = await T.tree(), list = surnames(tr);
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('L’arbre en fil tendu : un gabarit à la taille réelle, à scotcher sur la planche. On plante un clou sur chaque point, on retire le papier, puis on tend le fil de clou en clou. Plusieurs feuilles A4 à assembler (repères rouges).'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('La forme'))}</span>${H().seg('shape', [['arbre', i18n('Un arbre')], ['coeur', i18n('Un cœur')], ['lettre', i18n('L’initiale')]], 'arbre')}</div>
                <label>${esc(i18n('L’initiale'))}<input name="letter" maxlength="1" style="width:4em" value="${esc((list[0]?.[0] || 'A')[0])}"></label>
                <label>${esc(i18n('Largeur de la planche (cm)'))}<input type="number" name="w" min="15" max="80" value="30" style="width:5em"></label>
                <label>${esc(i18n('Un clou tous les (mm)'))}<input type="number" name="gap" min="6" max="30" value="12" style="width:5em"></label>
                <label>${esc(i18n('Le nom à peindre (facultatif)'))}<input name="label" maxlength="30" value="${esc(list[0]?.[0] || '')}"></label>`,
            draw: async form => { const shape = H().segVal(form, 'shape') || 'arbre', W = Math.max(150, Math.min(800, (Number(form.elements.w.value) || 30) * 10)), gap = Math.max(6, Math.min(30, Number(form.elements.gap.value) || 12)), Hh = Math.round(W * 1.15), x = H().x, r = H().r;
                const raw = await X.shapeOutline(shape, form.elements.letter.value.trim().toUpperCase(), 400); if (!raw) return {pages: []};
                const xs = raw.map(p => p[0]), ys = raw.map(p => p[1]), a = Math.min(...xs), b = Math.min(...ys), k = Math.min((W - 40) / (Math.max(...xs) - a), (Hh - 70) / (Math.max(...ys) - b)), ox = (W - (Math.max(...xs) - a) * k) / 2;
                const pts = raw.map(([px, py]) => [ox + (px - a) * k, 20 + (py - b) * k]); let per = 0; for (let i = 0; i < pts.length; i++) { const q = pts[(i + 1) % pts.length]; per += Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]); }
                const nails = X.resample(pts, Math.max(12, Math.round(per / gap))).map(([px, py]) => [r(px), r(py)]), label = form.elements.label.value.trim();
                const inner = `<rect width="${W}" height="${Hh}" fill="#fff" stroke="#111" stroke-width="0.8"/><polygon points="${nails.map(p => p.join(',')).join(' ')}" fill="none" stroke="#bbb" stroke-width="0.4"/>${nails.map(([px, py], i) => `<circle cx="${px}" cy="${py}" r="1.5" fill="none" stroke="#111" stroke-width="0.4"/><path d="M${px - 2.5},${py} h5 M${px},${py - 2.5} v5" stroke="#111" stroke-width="0.25"/>${i % 5 === 0 ? `<text x="${r(px + 2.5)}" y="${r(py - 2.5)}" font-size="3" font-family="system-ui,sans-serif">${i + 1}</text>` : ''}`).join('')}
                    ${label ? `<text x="${W / 2}" y="${Hh - 18}" text-anchor="middle" font-size="${Math.min(24, W / Math.max(6, label.length) * 1.2)}" font-family="Georgia,serif" fill="none" stroke="#999" stroke-width="0.4">${x(label)}</text>` : ''}`;
                const {pages, cols, rows} = X.tiles(inner, W, Hh, {title: i18n('L’arbre en fil tendu')});
                const plan = X.planPage(inner, W, Hh, cols, rows, i18n('L’arbre en fil tendu'), [i18n('{n} clous, un tous les {g} mm (clous à tête de 15 à 20 mm, enfoncés à moitié).', {n: String(nails.length), g: String(gap)}), i18n('Fil à broder ou laine : noue le fil au clou 1, puis tends-le d’un clou à un autre en traversant la forme (par exemple en sautant 7 clous), jusqu’à remplir.'), i18n('Pour les petits : un adulte plante les clous.')]);
                return {pages: [plan, ...pages], title: i18n('L’arbre en fil tendu'), name: 'arbre-fil-tendu', count: nails.length}; }});
        X.setup(c.form, 'string-art-arbre');
    }
    F.push({key: 'string-art-arbre', group: 'creer', icon: '🧶', title: 'L’arbre en fil tendu (gabarit à clous)', desc: 'Le gabarit à la taille réelle pour un tableau en fil tendu (string art) : un arbre, un cœur ou l’initiale de la famille, un point par clou, sur plusieurs feuilles à assembler.', render: renderString});
    ext.tresorRelated['string-art-arbre'] = [[i18n('🧵 La broderie au point de croix'), () => ext.tresors.open('broderie')]];

    /* ═════════ 🔥 22. Le gabarit de pyrogravure ou de gravure sur bois ═════════ */
    async function renderPyro(host, T) {
        X.host(host); const tr = await T.tree(), list = surnames(tr), st = H().startSafe(T, tr); if (!list.length || !st) return noName(T, host, '🔥');
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un gabarit au trait, à la taille réelle de la planche : décalque-le sur le bois (papier carbone, ou mine de plomb au dos), puis grave au pyrograveur ou à la gouge. Les grands gabarits se découpent en feuilles A4.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le motif'))}</span>${H().seg('design', [['plaque', i18n('La plaque au nom')], ['arbre', i18n('L’arbre et les noms')], ['initiales', i18n('Les initiales')]], 'plaque')}</div>
                ${surnameSelect(list)}${X.personSelect(T, tr, 'who', tr.people.filter(H().safe), st.id, i18n('L’arbre de'))}
                <label>${esc(i18n('Largeur de la planche (cm)'))}<input type="number" name="w" min="10" max="80" value="25" style="width:5em"></label>
                <div><span class="pk-lab">${esc(i18n('Les lettres', {ctx: 'alphabet'}))}</span>${H().seg('fill', [['trait', i18n('Au trait (contour)')], ['plein', i18n('Pleines')]], 'trait')}</div>
                <label class="checkbox-line"><input type="checkbox" name="mirror"> ${esc(i18n('En miroir (transfert à chaud)'))}</label>`,
            draw: form => { const design = H().segVal(form, 'design') || 'plaque', nom = form.elements.nom.value, o = list.find(z => z[0] === nom)?.[1] || {}, W = Math.max(100, Math.min(800, (Number(form.elements.w.value) || 25) * 10)), x = H().x, r = H().r;
                const Hh = Math.round(W * (design === 'plaque' ? 0.5 : design === 'initiales' ? 1 : 0.85)), outline = (H().segVal(form, 'fill') || 'trait') === 'trait', txt = sz => (outline ? `fill="none" stroke="#111" stroke-width="${r(sz * 0.025)}"` : 'fill="#111"'); let s = `<rect width="${W}" height="${Hh}" rx="${r(W * 0.03)}" fill="#fff" stroke="#111" stroke-width="0.6" stroke-dasharray="4 2"/>`;
                const sprig = (cx, cy, sc, flip = 1) => `<g transform="translate(${r(cx)},${r(cy)}) scale(${r(sc * flip)},${r(sc)})" fill="none" stroke="#111" stroke-width="${r(0.9 / sc)}"><path d="M0,0 C10,-6 22,-6 34,-2"/>${[6, 14, 22, 30].map((t, i) => `<path d="M${t},${-3 + (i % 2) * 0} q4,${i % 2 ? 6 : -7} 9,${i % 2 ? 2 : -2} q-4,${i % 2 ? -2 : 1} -9,${i % 2 ? -2 : 2}Z"/>`).join('')}</g>`;
                if (design === 'plaque') { const fs = Math.min(Hh * 0.38, W * 1.4 / Math.max(4, nom.length)); s += `<text x="${W / 2}" y="${r(Hh * 0.5 + fs * 0.3)}" text-anchor="middle" font-size="${r(fs)}" font-family="Georgia,serif" font-weight="700" ${txt(fs)}>${x(nom.toUpperCase())}</text>`;
                    if (o.y && o.y < 9999) s += `<text x="${W / 2}" y="${r(Hh * 0.82)}" text-anchor="middle" font-size="${r(Hh * 0.1)}" font-family="Georgia,serif" font-style="italic" ${txt(Hh * 0.1)}>${x(i18n('depuis {y}', {y: String(o.y)}))}</text>`;
                    s += sprig(W * 0.06, Hh * 0.2, W / 300) + sprig(W * 0.94, Hh * 0.2, W / 300, -1); }
                else if (design === 'initiales') { const ini = H().up(nom)[0] || '?'; s += `<g transform="translate(${r(W * 0.1)},${r(W * 0.1)}) scale(${r(W * 0.8 / 100)})">${X.monogram({letters: ini, style: 'sceau', ink: '#111', legend: nom})}</g>`; }
                else { const root = tr.byId.get(Number(form.elements.who.value)) || st, anc = X.tree(T, tr, root, 2), cx = W / 2, base = Hh * 0.95, fs = W * 0.028;
                    s += `<path d="M${r(cx - W * 0.05)},${r(base)} C${r(cx - W * 0.03)},${r(Hh * 0.7)} ${r(cx - W * 0.02)},${r(Hh * 0.6)} ${r(cx)},${r(Hh * 0.55)} C${r(cx + W * 0.02)},${r(Hh * 0.6)} ${r(cx + W * 0.03)},${r(Hh * 0.7)} ${r(cx + W * 0.05)},${r(base)}" fill="none" stroke="#111" stroke-width="${r(W * 0.004)}"/>`;
                    const pos = {1: [0.5, 0.5], 2: [0.27, 0.32], 3: [0.73, 0.32], 4: [0.14, 0.12], 5: [0.38, 0.12], 6: [0.62, 0.12], 7: [0.86, 0.12]};
                    anc.forEach(a => { const [px, py] = pos[a.sosa] || [0.5, 0.5], par = a.sosa > 1 ? pos[Math.floor(a.sosa / 2)] : [0.5, 0.55]; s += `<path d="M${r(par[0] * W)},${r(par[1] * Hh + fs)} Q${r(px * W)},${r(par[1] * Hh)} ${r(px * W)},${r(py * Hh + fs * 1.6)}" fill="none" stroke="#111" stroke-width="${r(W * 0.003)}"/>`;
                        if (H().safe(a.p)) s += `<text x="${r(px * W)}" y="${r(py * Hh + fs)}" text-anchor="middle" font-size="${r(a.sosa > 3 ? fs * 0.8 : fs)}" font-family="Georgia,serif" font-weight="700" ${txt(fs)}>${x(a.sosa > 3 ? X.first(a.p) : T.name(a.p))}</text>`; });
                    s += `<text x="${W / 2}" y="${r(Hh * 0.99)}" text-anchor="middle" font-size="${r(fs * 1.2)}" font-family="Georgia,serif" font-style="italic" ${txt(fs)}>${x(i18n('La famille {name}', {name: nom}))}</text>`; }
                const inner = form.elements.mirror.checked ? `<g transform="translate(${W},0) scale(-1,1)">${s}</g>` : s;
                const {pages, cols, rows} = X.tiles(inner, W, Hh, {title: i18n('Le gabarit de pyrogravure')});
                return {pages: cols * rows > 1 ? [X.planPage(inner, W, Hh, cols, rows, i18n('Le gabarit de pyrogravure'), [i18n('Décalque les traits sur le bois, puis grave d’abord les contours, ensuite les détails. Bois tendre et clair : tilleul, peuplier, bouleau.')]), ...pages] : pages,
                    title: i18n('Le gabarit de pyrogravure'), name: 'gabarit-pyrogravure', svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${Hh}" width="${W}mm" height="${Hh}mm">${inner}</svg>`}; }});
        X.setup(c.form, 'gabarit-pyrogravure');
    }
    F.push({key: 'gabarit-pyrogravure', group: 'creer', icon: '🔥', title: 'Le gabarit de pyrogravure ou de gravure sur bois', desc: 'La plaque au nom de la famille, l’arbre et les noms, ou les initiales : un dessin au trait, à la taille réelle de la planche, à décalquer puis graver.', render: renderPyro});
    ext.tresorRelated['gabarit-pyrogravure'] = [[i18n('🔥 La gravure au laser'), () => ext.tresors.open('laser')]];

    /* ═════════ 🖌 23. Le pochoir mural de l'arbre ═════════ */
    X.fractal = (W, Hh, R, density = 1) => { const r = H().r; let s = '', leaves = '';
        const br = (x1, y1, ang, len, w, d) => { const x2 = x1 + Math.cos(ang) * len, y2 = y1 - Math.sin(ang) * len, nx = Math.sin(ang) * w / 2, ny = Math.cos(ang) * w / 2, w2 = w * 0.62, mx = Math.sin(ang) * w2 / 2, my = Math.cos(ang) * w2 / 2;
            s += `M${r(x1 - nx)},${r(y1 - ny)} L${r(x2 - mx)},${r(y2 - my)} L${r(x2 + mx)},${r(y2 + my)} L${r(x1 + nx)},${r(y1 + ny)} Z `;
            if (d <= 0 || len < W * 0.03) { const n = Math.round(3 * density); for (let i = 0; i < n; i++) { const a = R() * 2 * Math.PI, dd = W * 0.02 + R() * W * 0.03, lx = x2 + Math.cos(a) * dd, ly = y2 + Math.sin(a) * dd; leaves += `<ellipse cx="${r(lx)}" cy="${r(ly)}" rx="${r(W * 0.022)}" ry="${r(W * 0.011)}" transform="rotate(${r(R() * 180)} ${r(lx)} ${r(ly)})"/>`; } return; }
            const spread = 0.35 + R() * 0.2; br(x2, y2, ang + spread, len * (0.68 + R() * 0.1), w2, d - 1); br(x2, y2, ang - spread, len * (0.68 + R() * 0.1), w2, d - 1); if (R() < 0.35) br(x2, y2, ang + (R() - 0.5) * 0.3, len * 0.6, w2 * 0.8, d - 2); };
        br(W / 2, Hh * 0.97, Math.PI / 2, Hh * 0.27, W * 0.075, 6); return {branches: s, leaves}; };
    async function renderStencil(host, T) {
        X.host(host); const tr = await T.tree(), list = surnames(tr);
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un grand arbre à peindre au mur : imprime toutes les feuilles, assemble-les grâce aux repères (A1, A2… et les croix rouges), puis découpe les parties noires dans un carton fin ou un film plastique. Le nom de famille a des petits ponts pour que les lettres tiennent.'))}</p>`,
            controls: `<label>${esc(i18n('Largeur sur le mur (cm)'))}<input type="number" name="w" min="40" max="200" value="80" style="width:5em"></label>
                <div><span class="pk-lab">${esc(i18n('Le feuillage'))}</span>${H().seg('leaves', [['1', i18n('Léger')], ['2', i18n('Moyen')], ['3', i18n('Touffu')]], '2')}</div>
                <label>${esc(i18n('Le nom sous l’arbre (facultatif)'))}<input name="label" maxlength="24" value="${esc(list[0]?.[0] || '')}"></label>
                <label>${esc(i18n('Variante n°'))}<input type="number" name="seed" min="1" max="999" value="1" style="width:5em"></label>${X.colorSlot('ink', i18n('La couleur de l’aperçu'), '#2f5d3a')}`,
            draw: form => { const W = Math.max(400, Math.min(2000, (Number(form.elements.w.value) || 80) * 10)), Hh = Math.round(W * 1.15), R = T.rng(Number(form.elements.seed.value) || 1), x = H().x, ink = X.color(form, 'ink', '#2f5d3a');
                const fr = X.fractal(W, Hh * (form.elements.label.value.trim() ? 0.86 : 1), R, Number(H().segVal(form, 'leaves')) || 2), label = form.elements.label.value.trim().toUpperCase();
                let inner = `<rect width="${W}" height="${Hh}" fill="#fff"/><g fill="${ink}"><path d="${fr.branches}"/>${fr.leaves}</g>`;
                if (label) { const fs = Math.min(Hh * 0.1, W * 1.5 / Math.max(5, label.length)), y = Hh * 0.95; inner += `<text x="${W / 2}" y="${H().r(y)}" text-anchor="middle" font-size="${H().r(fs)}" font-family="Arial Black,Arial,sans-serif" font-weight="900" fill="${ink}" letter-spacing="${H().r(fs * 0.08)}">${x(label)}</text><rect x="0" y="${H().r(y - fs * 0.4)}" width="${W}" height="${H().r(fs * 0.07)}" fill="#fff"/>`; }
                const {pages, cols, rows} = X.tiles(inner, W, Hh, {title: i18n('Le pochoir mural de l’arbre')});
                return {pages: [X.planPage(inner, W, Hh, cols, rows, i18n('Le pochoir mural de l’arbre'), [i18n('Assemble les feuilles dans l’ordre (A1 en haut à gauche) en superposant les bandes bleues et les croix rouges, scotche-les, puis découpe le noir au cutter.'), i18n('Pose le pochoir au mur avec un adhésif de masquage et peins au rouleau ou à la bombe, en couches fines.')]), ...pages],
                    title: i18n('Le pochoir mural de l’arbre'), name: 'pochoir-arbre', count: cols * rows}; }});
        X.setup(c.form, 'pochoir-arbre');
    }
    F.push({key: 'pochoir-arbre', group: 'creer', icon: '🖌', title: 'Le pochoir mural de l’arbre', desc: 'Un grand arbre à peindre au mur, avec le nom de la famille : imprimé en grand sur plusieurs feuilles A4, avec les repères d’assemblage, à découper en pochoir.', render: renderStencil});
    ext.tresorRelated['pochoir-arbre'] = [[i18n('🗓️ La frise murale géante'), () => ext.tresors.open('frise-geante')]];

    /* ═════════ 🪧 24. Le panneau d'entrée de village à ton nom ═════════ */
    X.roadSign = ({top, sub, exit, w = 280, h = 150}) => { const x = H().x, r = H().r, fs = Math.min(h * 0.34, w * 1.55 / Math.max(5, top.length)), fsub = Math.min(h * 0.12, w * 1.6 / Math.max(10, sub.length));
        return `<rect x="4" y="4" width="${w - 8}" height="${h - 8}" rx="${r(h * 0.08)}" fill="#fff" stroke="#c8102e" stroke-width="${r(h * 0.06)}"/><rect x="${r(h * 0.1)}" y="${r(h * 0.1)}" width="${r(w - h * 0.2)}" height="${r(h * 0.8)}" rx="${r(h * 0.04)}" fill="none" stroke="#111" stroke-width="0.4" opacity="0.15"/>
            <text x="${w / 2}" y="${r(h * (sub ? 0.5 : 0.6))}" text-anchor="middle" font-size="${r(fs)}" font-family="'Arial Narrow','Helvetica Neue',Arial,sans-serif" font-weight="700" fill="#111" letter-spacing="0.5">${x(top.toUpperCase())}</text>
            ${sub ? `<text x="${w / 2}" y="${r(h * 0.76)}" text-anchor="middle" font-size="${r(fsub)}" font-family="'Arial Narrow','Helvetica Neue',Arial,sans-serif" fill="#111">${x(sub)}</text>` : ''}
            ${exit ? `<line x1="${r(w * 0.06)}" y1="${r(h * 0.9)}" x2="${r(w * 0.94)}" y2="${r(h * 0.1)}" stroke="#c8102e" stroke-width="${r(h * 0.07)}" stroke-linecap="round"/>` : ''}`; };
    async function renderSign(host, T) {
        X.host(host); const tr = await T.tree(), list = surnames(tr), places = X.geoPlaces(T, tr).map(p => p.name), st = H().startSafe(T, tr);
        const vus = new Set(); tr.people.forEach(p => { if (H().safe(p)) { vus.add(tr.places[p.bplace]); vus.add(tr.places[p.dplace]); } }); // (une seule lecture de l'arbre)
        const names = [...new Set([...places, ...Object.values(tr.places).filter(pl => vus.has(pl)).map(pl => pl.name)])].sort((a, b) => a.localeCompare(b, 'fr'));
        const nom = list[0]?.[0] || (st ? st.last : '') || '';
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un panneau à la manière des panneaux d’entrée de ville (un dessin générique, sans aucun logo) : le village de la famille, ou ton nom comme si c’était un village. Pour une fête de famille, une porte de chambre, une photo souvenir.'))}</p>`, one: true,
            controls: `<label>${esc(i18n('Sur le panneau'))}<input name="top" maxlength="28" value="${esc(nom ? i18n('{name}-les-Bains', {name: nom}) : (names[0] || ''))}" list="l25-sign-places"></label><datalist id="l25-sign-places">${names.map(n => `<option value="${esc(n)}">`).join('')}${list.map(([s]) => `<option value="${esc(s)}">`).join('')}</datalist>
                <label>${esc(i18n('En dessous (facultatif)'))}<input name="sub" maxlength="50" value="${esc(nom ? i18n('Berceau de la famille {name}', {name: nom}) : '')}"></label>
                <div><span class="pk-lab">${esc(i18n('Le panneau'))}</span>${H().seg('kind', [['in', i18n('Entrée')], ['out', i18n('Sortie (barré)')]], 'in')}</div>
                <div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('size', [['a4', 'A4'], ['a3', i18n('A3 (2 feuilles A4)')]], 'a4')}</div>`,
            draw: form => { const top = form.elements.top.value.trim() || '…', sub = form.elements.sub.value.trim(), exit = H().segVal(form, 'kind') === 'out', big = H().segVal(form, 'size') === 'a3';
                const sign = X.roadSign({top, sub, exit}), page = H().a4(`<svg x="8" y="30" width="281" height="150" viewBox="0 0 280 150">${sign}</svg>`, true);
                let pages = [page]; if (big) { const inner = `<svg width="400" height="214" viewBox="0 0 280 150">${sign}</svg>`; pages = [page, ...X.tiles(inner, 400, 214, {title: i18n('Le panneau du village')}).pages]; }
                return {pages, land: !big, printPages: big ? pages.slice(1) : pages, title: i18n('Le panneau du village'), name: `panneau-${H().slug(top)}`}; }});
        X.setup(c.form, 'panneau-village');
    }
    F.push({key: 'panneau-village', group: 'creer', icon: '🪧', title: 'Le panneau d’entrée de village à ton nom', desc: 'À la manière d’un panneau d’entrée de ville (dessin générique, sans logo) : le village de la famille, ou ton nom en village. En A4 ou en grand, pour une fête ou une photo.', render: renderSign});
    ext.tresorRelated['panneau-village'] = [[i18n('🪧 La plaque « Ici vécut… »'), () => ext.tresors.open('plaque-ici-vecut')]];

    /* ═════════ 📇 25. La carte de visite à l'ancienne d'un ancêtre ═════════ */
    async function renderCard(host, T) {
        X.host(host); const [tr, homes] = await Promise.all([T.tree(), A().api('tresor22', {what: 'homes'}).then(r => r.rows || []).catch(() => [])]);
        const list = tr.people.filter(H().safe).sort((a, b) => (b.occ ? 1 : 0) - (a.occ ? 1 : 0)); if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon: '📇'}); return; }
        const addr = p => { const h = homes.filter(z => z.pid === p.id && z.address).sort((a, b) => (a.year || 0) - (b.year || 0)); const z = h[Math.floor(h.length / 2)]; return z ? {street: z.address, town: T.place(tr, z.place_id) || T.place(tr, p.bplace), year: z.year} : {street: '', town: T.place(tr, p.dplace) || T.place(tr, p.bplace), year: null}; };
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('La carte de visite qu’un ancêtre aurait pu donner : son nom, son métier, sa rue et sa ville (d’après les résidences et les adresses notées dans l’arbre). Dix cartes par feuille, aux mesures d’une carte de visite.'))}</p>`,
            controls: `${X.personSelect(T, tr, 'who', list, list[0].id, i18n('L’ancêtre'))}<div><span class="pk-lab">${esc(i18n('Le style'))}</span>${H().seg('style', [['grave', i18n('Gravé')], ['nouveau', i18n('Art nouveau')], ['simple', i18n('Simple')]], 'grave')}</div>
                <label>${esc(i18n('La rue (si elle manque)'))}<input name="street" maxlength="60" data-nosave></label>${X.colorSlot('ink', i18n('L’encre'), '#2b2b2b')}`,
            draw: form => { const p = tr.byId.get(Number(form.elements.who.value)) || list[0], a = addr(p), style = H().segVal(form, 'style') || 'grave', ink = X.color(form, 'ink', '#2b2b2b'), x = H().x, street = a.street || form.elements.street.value.trim();
                const card = (ox, oy) => { const W = 85, Hc = 55; let s = `<rect x="${ox}" y="${oy}" width="${W}" height="${Hc}" fill="#fffdf6" stroke="#ccc" stroke-width="0.2"/>`;
                    if (style === 'grave') s += `<rect x="${ox + 3}" y="${oy + 3}" width="${W - 6}" height="${Hc - 6}" fill="none" stroke="${ink}" stroke-width="0.5"/><rect x="${ox + 4.2}" y="${oy + 4.2}" width="${W - 8.4}" height="${Hc - 8.4}" fill="none" stroke="${ink}" stroke-width="0.2"/>`;
                    if (style === 'nouveau') s += `<path d="M${ox + 4},${oy + Hc - 4} C${ox + 4},${oy + 20} ${ox + 14},${oy + 8} ${ox + 30},${oy + 5} M${ox + W - 4},${oy + 4} C${ox + W - 4},${oy + 36} ${ox + W - 14},${oy + 48} ${ox + W - 30},${oy + Hc - 5}" fill="none" stroke="${ink}" stroke-width="0.4"/><circle cx="${ox + 30}" cy="${oy + 5}" r="1" fill="${ink}"/><circle cx="${ox + W - 30}" cy="${oy + Hc - 5}" r="1" fill="${ink}"/>`;
                    s += `<text x="${ox + W / 2}" y="${oy + 22}" text-anchor="middle" font-size="${style === 'simple' ? 5.4 : 6}" font-family="${style === 'nouveau' ? "'Palatino Linotype',Palatino,Georgia,serif" : 'Georgia,serif'}" font-style="${style === 'simple' ? 'normal' : 'italic'}" fill="${ink}">${x(T.name(p))}</text>`;
                    if (p.occ) s += `<text x="${ox + W / 2}" y="${oy + 30}" text-anchor="middle" font-size="3.4" letter-spacing="0.5" font-family="Georgia,serif" fill="${ink}">${x(p.occ.toUpperCase())}</text>`;
                    if (street) s += `<text x="${ox + 7}" y="${oy + Hc - 8}" font-size="2.7" font-family="Georgia,serif" fill="${ink}">${x(street.slice(0, 40))}</text>`;
                    if (a.town) s += `<text x="${ox + W - 7}" y="${oy + Hc - 8}" text-anchor="end" font-size="2.7" font-family="Georgia,serif" font-style="italic" fill="${ink}">${x(a.town)}</text>`;
                    return s; };
                let s = ''; for (let i = 0; i < 10; i++) { const ox = 17 + (i % 2) * 91, oy = 14 + Math.floor(i / 2) * 55; s += card(ox, oy); }
                for (let i = 0; i <= 2; i++) s += `<path d="M${17 + i * 91 - (i === 2 ? 6 : 0) - (i ? 3 : 0)},8 v4 M${17 + i * 91 - (i === 2 ? 6 : 0) - (i ? 3 : 0)},289 v-4" stroke="#999" stroke-width="0.2"/>`;
                s += `<text x="105" y="293" text-anchor="middle" font-size="3" fill="#777">${x(a.year ? i18n('D’après l’adresse notée vers {y}.', {y: String(a.year)}) : i18n('Pas d’adresse notée : la ville vient de l’arbre.'))}</text>`;
                return {pages: [H().a4(s)], title: i18n('La carte de visite de {name}', {name: T.name(p)}), name: `carte-visite-${H().slug(T.name(p))}`}; }});
        X.setup(c.form, 'carte-visite-ancetre');
    }
    F.push({key: 'carte-visite-ancetre', group: 'creer', icon: '📇', title: 'La carte de visite à l’ancienne d’un ancêtre', desc: 'La carte de visite qu’un ancêtre aurait pu donner : son nom, son métier, sa rue et sa ville, d’après les adresses de l’arbre. Dix par feuille, gravée, art nouveau ou simple.', render: renderCard});
    ext.tresorRelated['carte-visite-ancetre'] = [[i18n('🎴 Les cartes à collectionner des ancêtres'), () => ext.tresors.open('cartes-ancetres')]];
})();
