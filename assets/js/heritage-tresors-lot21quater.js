/**
 * ✨ Trésors — lot 21 quater (1/4) : 🎨 Papier et déco. Les aides communes du lot 21 quater (ext.L21q) sont ici, lues par
 * lot21quater-b, -c et -d ; celles des lots 21 (ext.L21) et 21 ter (ext.L21t) sont reprises telles quelles.
 * Nouveaux : papier cadeau aux motifs de la famille, motif de tee-shirt ou de sac de cousinade (en miroir pour le papier transfert),
 * set de table, menu de fête (les plats du 🥘 livre de recettes), couverture de magazine, affiche de film, billet de jeu « sans valeur »
 * (170 × 60 mm, aucune monnaie réelle), carte d'embarquement « voyage aux origines » (compagnie imaginaire), kaléidoscope de photos,
 * album d'images à coller (les numéros des 🎴 cartes à collectionner), calendrier perpétuel des anniversaires.
 * Déjà là, étendus (heritage-tresors-lot21.js) : 👗 Habiller l'ancêtre (le choix de l'époque, et toute la garde-robe) ;
 * 🔠 Mots croisés et mots mêlés (une troisième grille : les mots fléchés).
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'imprime (H.safe) ; le calendrier perpétuel montre les vivants par leur
 * prénom seulement, sans l'année (comme le 📆 calendrier de la famille, qui les montre sans l'année) ; tout est dessiné dans le
 * navigateur, rien ne part sur Internet ; ni marque, ni logo, ni symbole politique ou religieux ; consultation : lecture seule.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, L = () => ext.L21t;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════════ Les aides communes du lot 21 quater (ext.L21q) ═════════ */
    const CSS = `.h-l21q-stage{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:12px;min-width:0;overflow-wrap:anywhere;margin:0 0 14px}
.h-l21q-big{font-size:clamp(26px,8vw,64px);font-weight:800;text-align:center;line-height:1.1;margin:10px 0;overflow-wrap:anywhere}
.h-l21q-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.h-l21q-row~.h-l21q-row{margin-top:8px}
.h-l21-form label>select+input{margin-top:5px}
.h-l21q-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,96px),1fr));gap:8px}
.h-l21q-tile{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;font:inherit;padding:6px;text-align:center;min-width:0;overflow-wrap:anywhere;cursor:pointer;border-radius:0}
.h-l21q-tile .e{font-size:34px;display:block;line-height:1.2}
.h-l21q-tile[aria-pressed="true"]{background:var(--blue,#2a7de1);color:var(--on-blue,#fff)}
.h-l21q-canvas{display:block;max-width:100%;height:auto;border:2px solid var(--ink,#111);background:#fff;touch-action:none}
.h-l21q-timer{font-variant-numeric:tabular-nums;font-weight:800;font-size:20px}
.h-l21q-grid{display:grid;gap:4px;max-width:420px}
.h-l21q-grid button{aspect-ratio:1;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;font:inherit;font-weight:700;padding:0;min-width:0;overflow:hidden;border-radius:0}
.h-l21q-grid button.is-given{background:#e8eef8;color:#111}
.h-l21q-grid button img{width:100%;height:100%;object-fit:cover;display:block}
.h-l21q-card{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:10px;min-width:0;overflow-wrap:anywhere}
.h-l21q-card img{width:100%;max-height:160px;object-fit:cover;display:block;border:2px solid var(--ink,#111)}
.h-l21q-stats{list-style:none;padding:0;margin:8px 0 0;display:grid;gap:4px}
.h-l21q-stats button{width:100%;display:flex;justify-content:space-between;gap:6px;font:inherit;color:inherit;background:transparent;border:2px solid var(--ink,#111);padding:4px 8px;cursor:pointer;border-radius:0;text-align:left}
.h-l21q-stats button:disabled{cursor:default;opacity:.85}
:root[data-theme="dark"] .h-l21q-grid button.is-given{background:#2b3550;color:#fff}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l21q-grid button.is-given{background:#2b3550;color:#fff}}`;
    const css = () => { L().injectCss(); if (document.getElementById('h-l21q-css')) return; const st = document.createElement('style'); st.id = 'h-l21q-css'; st.textContent = CSS; document.head.appendChild(st); };
    const Q = ext.L21q = {css, N, esc, i18n};
    Q.first = p => String(p?.first || '').split(/[\s-]/)[0] || (p ? ext.tresors.T.name(p) : '');
    Q.shuffle = (a, R = Math.random) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    Q.lines = (t, max = 60) => String(t || '').split(/\n|;/).map(s => s.trim()).filter(Boolean).slice(0, max);
    Q.fam = (T, tr) => H().surname(T, tr) || 'MAZAUD';
    /** les images qu'on peut utiliser : les photos de famille (seulement des disparus) et les portraits → [{v, l, src}] */
    Q.pics = async (T, tr) => [...(await L().photos(T, tr)).map(m => ({v: 'm' + m.id, l: m.title || i18n('Une photo de famille'), src: m.src, people: m.people})),
        ...tr.people.filter(p => H().safe(p) && p.portrait).map(p => ({v: 'p' + p.id, l: i18n('📷 Portrait de {name}', {name: T.name(p)}), src: T.portraitUrl(p), people: [p.id]}))];
    /** un emoji dans un SVG (centré) */
    Q.emo = (x, y, s, e) => `<text x="${H().r(x)}" y="${H().r(y + s * 0.35)}" font-size="${H().r(s)}" text-anchor="middle" font-family="'Noto Color Emoji','Segoe UI Emoji','Apple Color Emoji',sans-serif">${e}</text>`;
    /** un cadre de découpe en pointillés */
    Q.cut = (x, y, w, h, extra = '') => `<rect x="${H().r(x)}" y="${H().r(y)}" width="${H().r(w)}" height="${H().r(h)}" fill="none" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1.2" ${extra}/>`;
    /** un minuteur dans un élément : s'arrête seul quand l'élément quitte la page → stop() */
    Q.timer = (el, sec, onEnd) => { let left = sec; const tick = () => { if (!el.isConnected) return clearInterval(id); el.textContent = `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`; if (left-- <= 0) { clearInterval(id); onEnd?.(); } }; const id = setInterval(tick, 1000); tick(); return () => clearInterval(id); };
    /** une feuille A4 de cartes (n par page) : cards = [(x, y) => svg] */
    Q.sheet = (cards, cols, rows, w, h, {land = false, gap = 4} = {}) => { const W = land ? 297 : 210, Hh = land ? 210 : 297, per = cols * rows, ox = (W - cols * w - (cols - 1) * gap) / 2, oy = (Hh - rows * h - (rows - 1) * gap) / 2, pages = [];
        for (let i = 0; i < cards.length; i += per) pages.push(H().a4(cards.slice(i, i + per).map((c, k) => c(H().r(ox + (k % cols) * (w + gap)), H().r(oy + Math.floor(k / cols) * (h + gap)), i + k)).join(''), land)); return pages; };
    /** un petit motif neutre (feuille, cœur, petit arbre, point) */
    Q.motif = (k, x, y, s, c) => { const r = H().r;
        if (k === 'coeur') return `<path d="M${r(x)},${r(y + s * .35)} C${r(x - s * .9)},${r(y - s * .3)} ${r(x - s * .35)},${r(y - s * .85)} ${r(x)},${r(y - s * .3)} C${r(x + s * .35)},${r(y - s * .85)} ${r(x + s * .9)},${r(y - s * .3)} ${r(x)},${r(y + s * .35)} Z" fill="${c}"/>`;
        if (k === 'feuille') return `<path d="M${r(x - s * .5)},${r(y + s * .4)} Q${r(x - s * .5)},${r(y - s * .5)} ${r(x + s * .5)},${r(y - s * .4)} Q${r(x + s * .45)},${r(y + s * .45)} ${r(x - s * .5)},${r(y + s * .4)} Z M${r(x - s * .5)},${r(y + s * .4)} L${r(x + s * .2)},${r(y - s * .15)}" fill="${c}" stroke="${c}" stroke-width="0.3"/>`;
        if (k === 'arbre') return `<g><rect x="${r(x - s * .07)}" y="${r(y)}" width="${r(s * .14)}" height="${r(s * .45)}" fill="${c}"/><circle cx="${r(x)}" cy="${r(y - s * .1)}" r="${r(s * .38)}" fill="${c}"/></g>`;
        return `<circle cx="${r(x)}" cy="${r(y)}" r="${r(s * .18)}" fill="${c}"/>`; };
    const PAL = [['bleu', '#1f4e9a', '#e7eefb'], ['rouge', '#b3261e', '#fbe9e7'], ['vert', '#1e6b3a', '#e6f4ea'], ['or', '#a87b12', '#fbf3df'], ['prune', '#6a1b4d', '#f6e7ef']];
    Q.palSeg = (cur = 'bleu') => `<div><span class="pk-lab">${esc(i18n('La couleur'))}</span>${H().seg('col', PAL.map(([k]) => [k, i18n({bleu: N('Bleu'), rouge: N('Rouge'), vert: N('Vert'), or: N('Doré'), prune: N('Prune')}[k])]), cur)}</div>`;
    Q.col = form => PAL.find(([k]) => k === H().segVal(form, 'col')) || PAL[0];
    /** une image (photo ou portrait) choisie dans un menu */
    Q.picSelect = (pics, name = 'pic', none = '') => `<label>${esc(i18n('L’image'))}<select name="${name}">${none ? `<option value="">${esc(none)}</option>` : ''}${pics.map(x => `<option value="${esc(x.v)}">${esc(x.l)}</option>`).join('')}</select></label>`;
    /** des faits courts tirés de l'arbre (pour les titres, les « Le savais-tu ? ») */
    Q.facts = (T, tr) => { const pp = tr.people.filter(H().safe), out = [], old = pp.filter(p => p.by).sort((a, b) => a.by - b.by)[0], long = pp.filter(p => p.by && p.dy).sort((a, b) => (b.dy - b.by) - (a.dy - a.by))[0];
        const places = [...new Set(pp.map(p => T.place(tr, p.bplace)).filter(Boolean))], occs = [...new Set(pp.map(p => p.occ).filter(Boolean))];
        if (old) out.push(T.g(old, '{name}, le plus ancien de l’arbre, est né en {y}.', '{name}, la plus ancienne de l’arbre, est née en {y}.', {name: T.name(old), y: String(old.by)}));
        if (long) out.push(i18n('{name} a vécu jusqu’à {n} ans.', {name: T.name(long), n: String(long.dy - long.by)}));
        if (places.length) out.push(i18n('Les ancêtres sont nés dans {n} lieux différents, dont {list}.', {n: String(places.length), list: T.and(places.slice(0, 3))}));
        if (occs.length) out.push(i18n('Parmi leurs métiers : {list}.', {list: T.and(occs.slice(0, 4))}));
        return out; };
    /** le texte (une ligne) qui tient dans une largeur (mm) à une taille donnée, sinon coupé */
    Q.fit = (t, w, size) => { const max = Math.max(3, Math.floor(w / (size * 0.52))); t = String(t || ''); return t.length > max ? t.slice(0, max - 1) + '…' : t; };

    /* ═════════ 🎁 1. Le papier cadeau aux motifs de la famille ═════════ */
    async function renderWrap(host, T) {
        css(); const tr = await T.tree(), pp = tr.people.filter(H().safe), fam = Q.fam(T, tr);
        const names = [...new Set(pp.map(Q.first).filter(Boolean))], lasts = [...new Set(pp.map(p => (p.last || '').toUpperCase()).filter(Boolean))];
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une feuille A4 à motifs qui se répètent : imprime-la plusieurs fois et assemble les feuilles pour les grands paquets. Seulement les prénoms des ancêtres disparus.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le motif'))}</span>${H().seg('mo', [['prenoms', i18n('✍️ Les prénoms')], ['initiales', i18n('🔤 Les initiales des noms')], ['arbre', i18n('🌳 Petits arbres')], ['coeur', i18n('💛 Cœurs')], ['feuille', i18n('🍃 Feuilles')]], 'prenoms')}</div>
                ${Q.palSeg('rouge')}<div><span class="pk-lab">${esc(i18n('Le fond'))}</span>${H().seg('bg', [['clair', i18n('Clair')], ['fonce', i18n('Foncé')]], 'clair')}</div>
                <label class="checkbox-line"><input type="checkbox" name="fam" checked> ${esc(i18n('Le nom de la famille, de temps en temps'))}</label>`,
            draw: form => {
                const [, c, light] = Q.col(form), dark = H().segVal(form, 'bg') === 'fonce', ink = dark ? '#fff' : c, bg = dark ? c : light, mo = H().segVal(form, 'mo'), R = T.rng(7);
                const words = mo === 'prenoms' ? (names.length ? names : [fam]) : mo === 'initiales' ? (lasts.length ? lasts.map(x => x[0]) : [fam[0]]) : [];
                let s = `<rect width="210" height="297" fill="${bg}"/>`, k = 0;
                for (let row = 0; row < 14; row++) for (let col = 0; col < 7; col++) { const x = 15 + col * 30 + (row % 2 ? 15 : 0), y = 12 + row * 21.5, rot = (R() - 0.5) * 30; k++;
                    if (form.elements.fam.checked && (row * 7 + col) % 11 === 5) { s += `<text x="${x}" y="${y + 2}" text-anchor="middle" font-size="5.2" font-weight="700" fill="${ink}" transform="rotate(${H().r(rot / 2)} ${x} ${y})" letter-spacing="0.6">${H().x(fam)}</text>`; continue; }
                    if (words.length) s += `<text x="${x}" y="${y + 2}" text-anchor="middle" font-size="${mo === 'initiales' ? 11 : 5.6}" font-style="italic" fill="${ink}" transform="rotate(${H().r(rot)} ${x} ${y})">${H().x(words[k % words.length])}</text>`;
                    else s += `<g transform="rotate(${H().r(rot)} ${x} ${y})">${Q.motif(mo, x, y, 9, ink)}</g>`;
                    s += Q.motif('point', x + 15, y + 10, 4, ink); }
                return {pages: [H().a4(s)], title: i18n('Le papier cadeau de la famille {name}', {name: fam}), name: 'papier-cadeau'};
            }});
    }
    F.push({key: 'papier-cadeau', group: 'creer', icon: '🎁', title: 'Le papier cadeau de la famille', desc: 'Une feuille à motifs qui se répètent : les prénoms des ancêtres, les initiales des noms, des petits arbres, des cœurs ou des feuilles. À imprimer et à assembler.', render: renderWrap});

    /* ═════════ 👕 2. Le motif de tee-shirt ou de sac de la cousinade ═════════ */
    async function renderTee(host, T) {
        css(); const tr = await T.tree(), fam = Q.fam(T, tr), lin = H().lineage(T, tr, 4), lasts = [...new Set(lin.map(x => (x.p.last || '').toUpperCase()).filter(Boolean))].slice(0, 8);
        const old = tr.people.filter(p => H().safe(p) && p.by && p.bplace).sort((a, b) => a.by - b.by)[0], y0 = new Date().getFullYear();
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un motif pour du papier transfert (tee-shirt, sac en toile) ou pour un imprimeur : l’image PNG est en haute définition. Pour le papier transfert, coche « en miroir » : le motif se retourne quand on le repasse.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="30" value="${esc(i18n('Cousinade {name}', {name: fam}))}"></label><label>${esc(i18n('L’année'))}<input type="number" name="y" value="${y0}" min="1900" max="2200" style="width:6.5em"></label>
                <label>${esc(i18n('Le lieu'))}<input name="place" maxlength="40" value="${esc(old ? T.place(tr, old.bplace) : '')}"></label>
                <div><span class="pk-lab">${esc(i18n('La forme'))}</span>${H().seg('sh', [['rond', i18n('⭕ Rond')], ['arbre', i18n('🌳 Arbre des noms')], ['carre', i18n('⬛ Carré')]], 'rond')}</div>${Q.palSeg('vert')}
                <label class="checkbox-line"><input type="checkbox" name="mirror"> ${esc(i18n('En miroir (papier transfert)'))}</label>`,
            draw: form => {
                const [, c, light] = Q.col(form), sh = H().segVal(form, 'sh'), title = form.elements.title.value.trim() || i18n('Cousinade {name}', {name: fam}), y = form.elements.y.value, place = form.elements.place.value.trim(), cx = 105, cy = 140, r = H().r;
                let d = '';
                const tree = (sc = 1) => { let t = `<path d="M${cx - 6 * sc},${cy + 60 * sc} L${cx - 4 * sc},${cy + 10 * sc} Q${cx},${cy - 6 * sc} ${cx + 4 * sc},${cy + 10 * sc} L${cx + 6 * sc},${cy + 60 * sc} Z" fill="${c}"/>`;
                    lasts.forEach((n, i) => { const a = Math.PI * (0.12 + 0.76 * (lasts.length < 2 ? 0.5 : i / (lasts.length - 1))), x = cx - Math.cos(a) * 46 * sc, yy = cy - 4 * sc - Math.sin(a) * 40 * sc;
                        t += `<line x1="${cx}" y1="${r(cy + 10 * sc)}" x2="${r(x)}" y2="${r(yy + 4)}" stroke="${c}" stroke-width="${r(1.6 * sc)}"/><ellipse cx="${r(x)}" cy="${r(yy)}" rx="${r(17 * sc)}" ry="${r(7 * sc)}" fill="${light}" stroke="${c}" stroke-width="0.8"/><text x="${r(x)}" y="${r(yy + 1.6 * sc)}" text-anchor="middle" font-size="${r(Math.min(5, 34 / Math.max(5, n.length)) * sc)}" font-weight="700" fill="${c}" font-family="system-ui,sans-serif">${H().x(n)}</text>`; });
                    return t; };
                if (sh === 'rond') d = `<circle cx="${cx}" cy="${cy}" r="80" fill="${light}" stroke="${c}" stroke-width="3"/><circle cx="${cx}" cy="${cy}" r="72" fill="none" stroke="${c}" stroke-width="0.8"/><defs><path id="l21q-tt" d="M${cx - 62},${cy} A62,62 0 0,1 ${cx + 62},${cy}"/><path id="l21q-tb" d="M${cx - 68},${cy} A68,68 0 0,0 ${cx + 68},${cy}"/></defs>
                    <text font-size="13" font-weight="800" fill="${c}" letter-spacing="1" font-family="system-ui,sans-serif"><textPath href="#l21q-tt" startOffset="50%" text-anchor="middle">${H().x(title.toUpperCase())}</textPath></text><text font-size="9" fill="${c}" font-family="system-ui,sans-serif"><textPath href="#l21q-tb" startOffset="50%" text-anchor="middle">${H().x([place, y].filter(Boolean).join(' · '))}</textPath></text>
                    <g transform="translate(${cx},${cy + 6}) scale(0.62) translate(${-cx},${-cy})">${tree(1)}</g>`;
                else if (sh === 'carre') d = `<rect x="${cx - 80}" y="${cy - 80}" width="160" height="160" fill="${light}" stroke="${c}" stroke-width="3"/><rect x="${cx - 74}" y="${cy - 74}" width="148" height="148" fill="none" stroke="${c}" stroke-width="0.8"/><text x="${cx}" y="${cy - 52}" text-anchor="middle" font-size="14" font-weight="800" fill="${c}" font-family="system-ui,sans-serif">${H().x(Q.fit(title.toUpperCase(), 140, 14))}</text>
                    <g transform="translate(${cx},${cy + 2}) scale(0.58) translate(${-cx},${-cy})">${tree(1)}</g><text x="${cx}" y="${cy + 66}" text-anchor="middle" font-size="9" fill="${c}" font-family="system-ui,sans-serif">${H().x([place, y].filter(Boolean).join(' · '))}</text>`;
                else d = `${tree(1.35)}<text x="${cx}" y="${cy - 82}" text-anchor="middle" font-size="15" font-weight="800" fill="${c}" font-family="system-ui,sans-serif">${H().x(Q.fit(title.toUpperCase(), 180, 15))}</text><text x="${cx}" y="${cy + 98}" text-anchor="middle" font-size="10" fill="${c}" font-family="system-ui,sans-serif">${H().x([place, y].filter(Boolean).join(' · '))}</text>`;
                const mirror = form.elements.mirror.checked, body = mirror ? `<g transform="translate(210,0) scale(-1,1)">${d}</g>` : d;
                return {pages: [H().a4(`${body}<text x="105" y="290" text-anchor="middle" font-size="3.4" fill="#777">${H().x(mirror ? i18n('En miroir : à repasser face imprimée contre le tissu.') : i18n('Pour le papier transfert, coche « en miroir ».'))}</text>`)], title, name: `motif-${H().slug(title)}`};
            }});
    }
    F.push({key: 'motif-cousinade', group: 'creer', icon: '👕', title: 'Le motif de tee-shirt ou de sac de la cousinade', desc: 'Un motif rond, carré ou en arbre avec les noms de la famille, l’année et le lieu : en haute définition, et en miroir pour le papier transfert.', render: renderTee});

    /* ═════════ 🍽️ 3. Le set de table imprimable ═════════ */
    async function renderPlacemat(host, T) {
        css(); const tr = await T.tree(), fam = Q.fam(T, tr), facts = Q.facts(T, tr);
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un set de table A4 à l’italienne : l’assiette, un petit arbre, des mots mêlés et deux « Le savais-tu ? ». Une page par convive si tu écris les prénoms (rien n’est gardé).'))}</p>`,
            controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="40" value="${esc(i18n('À table chez les {name} !', {name: fam}))}"></label>
                <label class="h-l21t-wide">${esc(i18n('Les convives (un prénom par ligne, facultatif)'))}<textarea name="guests" rows="3" maxlength="800" placeholder="Paul&#10;Lucie"></textarea></label>${Q.palSeg('bleu')}
                <label>${esc(i18n('Le tirage'))}<input type="number" name="seed" min="1" max="9999" value="1" style="width:80px"></label>`,
            draw: form => {
                const [, c, light] = Q.col(form), title = form.elements.title.value.trim(), guests = Q.lines(form.elements.guests.value, 30), seed = Number(form.elements.seed.value) || 1, R = T.rng(seed);
                const words = Q.shuffle(H().words(T, tr, {min: 3, max: 8}).map(x => x.w), R).slice(0, 7), ws = H().wordSearch(words, 8, false, seed);
                const lin = H().lineage(T, tr, 2), r = H().r;
                const page = guest => { let s = `<rect x="6" y="6" width="285" height="198" fill="${light}" stroke="${c}" stroke-width="1.5"/><text x="148.5" y="20" text-anchor="middle" font-size="9" font-weight="700" fill="${c}">${H().x(title)}</text>`;
                    s += `<circle cx="148.5" cy="112" r="52" fill="#fff" stroke="${c}" stroke-width="1"/><circle cx="148.5" cy="112" r="40" fill="none" stroke="${c}" stroke-width="0.4"/>${guest ? `<text x="148.5" y="115" text-anchor="middle" font-size="9" font-style="italic" fill="${c}">${H().x(guest)}</text>` : ''}`;
                    s += `<path d="M85,70 v84 M81,70 v16 q4,6 8,0 v-16" fill="none" stroke="#777" stroke-width="1.2"/><path d="M212,70 q8,20 0,40 v44" fill="none" stroke="#777" stroke-width="1.2"/>`;
                    s += `<text x="14" y="34" font-size="5" font-weight="700">${H().x(i18n('Mots mêlés'))}</text>`;
                    ws.grid.forEach((row, i) => row.forEach((ch, j) => { s += `<rect x="${14 + j * 7}" y="${38 + i * 7}" width="7" height="7" fill="#fff" stroke="#111" stroke-width="0.2"/><text x="${17.5 + j * 7}" y="${43 + i * 7}" text-anchor="middle" font-size="4.2" font-family="system-ui,sans-serif">${ch}</text>`; }));
                    ws.placed.forEach((p, i) => { s += `<text x="${14 + (i % 2) * 30}" y="${102 + Math.floor(i / 2) * 5}" font-size="3.4" font-family="system-ui,sans-serif">☐ ${p.w}</text>`; });
                    s += `<text x="14" y="136" font-size="5" font-weight="700">${H().x(i18n('Le savais-tu ?'))}</text>${H().lines(14, 143, facts.slice(0, 2).flatMap(f => H().wrap(f, 30)).slice(0, 9), 3.4, 1.3)}`;
                    s += `<text x="222" y="34" font-size="5" font-weight="700">${H().x(i18n('Mon petit arbre'))}</text>`;
                    lin.slice(0, 7).forEach((x, i) => { const g = x.gen, row = lin.filter(z => z.gen === g), k = row.indexOf(x), w = 66 / Math.max(1, row.length), bx = 222 + k * w, by = 160 - g * 36;
                        s += `<rect x="${r(bx + 1)}" y="${by}" width="${r(w - 2)}" height="16" fill="#fff" stroke="${c}" stroke-width="0.5"/><text x="${r(bx + w / 2)}" y="${by + 7}" text-anchor="middle" font-size="${w < 30 ? 2.8 : 3.6}" font-weight="700">${H().x(Q.fit(Q.first(x.p), w - 3, w < 30 ? 2.8 : 3.6))}</text><text x="${r(bx + w / 2)}" y="${by + 12}" text-anchor="middle" font-size="2.6" fill="#555">${H().x(T.life(x.p))}</text>`; });
                    if (!lin.length) s += `<text x="222" y="60" font-size="3.6" fill="#555">${H().x(i18n('(personne à montrer)'))}</text>`;
                    return H().a4(s, true); };
                return {pages: (guests.length ? guests : ['']).map(page), land: true, title, name: 'set-de-table'};
            }});
    }
    F.push({key: 'set-de-table', group: 'creer', icon: '🍽️', title: 'Le set de table de la famille', desc: 'Un set de table A4 avec l’assiette, un petit arbre, des mots mêlés et des « Le savais-tu ? » tirés de l’arbre ; une page par convive.', render: renderPlacemat});

    /* ═════════ 🍲 4. Le menu de fête (les plats de la famille) ═════════ */
    Q.recipes = async (T, tr) => { const r = await T.api('tresor_memories', {kind: 'recipe'}).catch(() => ({items: []}));
        return (r.items || []).map(x => { const id = Number(x.data?.from) || 0, p = id ? tr.byId.get(id) : null; return id && !H().safe(p) ? null : {title: x.title, by: p ? Q.first(p) : ''}; }).filter(Boolean); };
    async function renderMenu(host, T) {
        css(); const tr = await T.tree(), rec = await Q.recipes(T, tr), fam = Q.fam(T, tr);
        const opt = (n, def) => `<label>${esc(i18n({e: N('L’entrée'), p: N('Le plat'), d: N('Le dessert')}[n]))}<select name="r${n}"><option value="">${esc(i18n('(écrire ci-dessous)'))}</option>${rec.map((x, i) => `<option value="${i}" ${i === def ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select><input name="t${n}" maxlength="60" placeholder="${esc(i18n('ou un autre plat'))}"></label>`;
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Les plats viennent du 🥘 livre de recettes (seulement ceux des ancêtres qu’on peut montrer) ; tu peux aussi en écrire d’autres.'))}</p>`,
            controls: `<label>${esc(i18n('L’occasion'))}<input name="occ" maxlength="50" value="${esc(i18n('Le repas de la cousinade'))}"></label><label>${esc(i18n('Le jour'))}<input name="day" maxlength="40" placeholder="${esc(i18n('Dimanche 12 juillet'))}"></label>
                ${opt('e', rec.length > 2 ? 2 : -1)}${opt('p', rec.length > 1 ? 1 : -1)}${opt('d', rec.length ? 0 : -1)}${Q.palSeg('or')}`,
            draw: form => {
                const [, c, light] = Q.col(form), el = form.elements, dish = n => { const t = el['t' + n].value.trim(); if (t) return {title: t, by: ''}; const x = rec[Number(el['r' + n].value)]; return el['r' + n].value !== '' && x ? x : {title: i18n({e: N('Le velouté du jardin'), p: N('Le plat mijoté de la famille'), d: N('Le gâteau des grands jours')}[n]), by: ''}; };
                let s = `<rect x="22" y="16" width="166" height="265" fill="${light}" stroke="${c}" stroke-width="1.4"/><rect x="27" y="21" width="156" height="255" fill="none" stroke="${c}" stroke-width="0.4"/>
                    <text x="105" y="48" text-anchor="middle" font-size="16" font-style="italic" fill="${c}">${H().x(i18n('Menu'))}</text><text x="105" y="60" text-anchor="middle" font-size="6">${H().x(el.occ.value)}</text><text x="105" y="68" text-anchor="middle" font-size="4.4" fill="#555">${H().x(el.day.value)}</text>`;
                ['e', 'p', 'd'].forEach((n, i) => { const d = dish(n), y = 100 + i * 52;
                    s += `<text x="105" y="${y}" text-anchor="middle" font-size="4" letter-spacing="1" fill="${c}">${H().x(i18n({e: N('L’entrée'), p: N('Le plat'), d: N('Le dessert')}[n]).toUpperCase())}</text>${H().lines(105, y + 11, H().wrap(d.title, 34).slice(0, 2), 7, 1.2, 'text-anchor="middle" font-weight="700"')}
                        ${d.by ? `<text x="105" y="${y + 28}" text-anchor="middle" font-size="4.2" font-style="italic" fill="#555">${H().x(i18n('la recette de {first}', {first: d.by}))}</text>` : ''}${Q.motif('feuille', 105, y + 36, 5, c)}`; });
                s += `<text x="105" y="268" text-anchor="middle" font-size="4">${H().x(i18n('La famille {name}', {name: fam}))}</text>`;
                return {pages: [H().a4(s)], title: i18n('Menu : {occ}', {occ: el.occ.value}), name: 'menu-de-fete'};
            }});
    }
    F.push({key: 'menu-fete', group: 'creer', icon: '🍲', title: 'Le menu de fête avec les plats de la famille', desc: 'Un menu à poser sur la table : l’entrée, le plat et le dessert tirés du livre de recettes, avec « la recette de Rosalie ». À imprimer.', render: renderMenu});
    ext.tresorRelated['menu-fete'] = [[i18n('🥘 Le livre de recettes'), () => ext.tresors.open('recettes')]];

    /* ═════════ 📰 5. La couverture de magazine ═════════ */
    const headlines = (T, tr, p) => { const g = (m, f, v) => T.g(p, m, f, v), out = [], at = T.place(tr, p.bplace);
        out.push(at ? g('EXCLUSIF : {first} raconte son enfance à {place}', 'EXCLUSIF : {first} raconte son enfance à {place}', {first: Q.first(p), place: at}) : i18n('EXCLUSIF : {first} se confie', {first: Q.first(p)}));
        if (p.occ) out.push(i18n('Le métier de {occ} : tous ses secrets', {occ: p.occ}));
        const kids = new Set(tr.kids.get(p.id) || []).size; if (kids) out.push(i18n('{n} enfant(s) : la vie de famille sans filtre', {n: String(kids)}));
        if (p.by && p.dy) out.push(i18n('{n} ans de souvenirs', {n: String(p.dy - p.by)}));
        out.push(i18n('Spécial cousinade : le grand arbre en cadeau')); return out; };
    async function renderMagazine(host, T) {
        css(); const tr = await T.tree(), list = tr.people.filter(H().safe); if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '📰'}); return; }
        const def = list.find(p => p.portrait) || list[0], fam = Q.fam(T, tr), mo = new Date();
        H().creation(host, T, {controls: `<label>${esc(i18n('En couverture'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label><label>${esc(i18n('Le nom du magazine'))}<input name="mag" maxlength="20" value="${esc(i18n('{name} Mag', {name: fam}))}"></label>
                <label>${esc(i18n('Le numéro'))}<input type="number" name="no" value="1" min="1" max="999" style="width:5em"></label>${Q.palSeg('rouge')}
                <label class="h-l21t-wide">${esc(i18n('Les gros titres (un par ligne, sinon tirés de sa fiche)'))}<textarea name="hl" rows="3" maxlength="400"></textarea></label>`,
            draw: form => {
                const p = tr.byId.get(Number(form.elements.who.value)); if (!p) return null; const [, c] = Q.col(form), hl = Q.lines(form.elements.hl.value, 5), heads = hl.length ? hl : headlines(T, tr, p), u = T.portraitUrl(p);
                let s = u ? `<image href="${esc(u)}" x="0" y="0" width="210" height="297" preserveAspectRatio="xMidYMid slice"/>` : `<rect width="210" height="297" fill="#e9e2d0"/><text x="105" y="190" text-anchor="middle" font-size="120" fill="#cbbf9f">${H().x((p.first || '?')[0])}</text>`;
                s += `<rect x="0" y="0" width="210" height="58" fill="#fff" opacity="0.88"/><text x="105" y="44" text-anchor="middle" font-size="${Math.min(38, 300 / Math.max(6, form.elements.mag.value.length))}" font-weight="900" fill="${c}" font-family="system-ui,sans-serif" letter-spacing="-1">${H().x(form.elements.mag.value.toUpperCase())}</text>
                    <text x="12" y="54" font-size="4" font-family="system-ui,sans-serif">${H().x(i18n('N° {n}', {n: form.elements.no.value}))} · ${H().x(`${T.month(mo.getMonth() + 1)} ${mo.getFullYear()}`)}</text><text x="198" y="54" text-anchor="end" font-size="4" font-family="system-ui,sans-serif">${H().x(i18n('Prix : un sourire'))}</text>`;
                heads.slice(0, 5).forEach((h, i) => { const y = 82 + i * 30, lines = H().wrap(h, 26).slice(0, 2);
                    s += `<rect x="${i % 2 ? 112 : 8}" y="${y - 8}" width="90" height="${lines.length * 8 + 5}" fill="${i ? '#fff' : c}" opacity="0.92"/>${H().lines(i % 2 ? 116 : 12, y, lines, 6, 1.3, `font-weight="800" font-family="system-ui,sans-serif" fill="${i ? '#111' : '#fff'}"`)}`; });
                s += `<rect x="0" y="262" width="210" height="35" fill="${c}"/><text x="105" y="278" text-anchor="middle" font-size="11" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">${H().x(T.name(p).toUpperCase())}</text><text x="105" y="289" text-anchor="middle" font-size="5" fill="#fff" font-family="system-ui,sans-serif">${H().x(T.life(p))}</text>`;
                return {pages: [H().a4(s)], title: i18n('La couverture de magazine de {name}', {name: T.name(p)}), name: `magazine-${p.first || 'ancetre'}`};
            }});
    }
    F.push({key: 'couverture-magazine', group: 'creer', icon: '📰', title: 'La couverture de magazine', desc: 'Un ancêtre en couverture d’un magazine imaginaire, avec de gros titres tirés de sa fiche (« EXCLUSIF : Pierre raconte son enfance à Naves »).', render: renderMagazine});

    /* ═════════ 🎬 6. L'affiche de film ═════════ */
    async function renderMovie(host, T) {
        css(); const tr = await T.tree(), list = tr.people.filter(H().safe); if (!list.length) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🎬'}); return; }
        const def = list.find(p => p.portrait && p.occ) || list.find(p => p.portrait) || list[0], fam = Q.fam(T, tr);
        H().creation(host, T, {controls: `<label>${esc(i18n('La vedette'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label><label>${esc(i18n('Le titre du film'))}<input name="title" maxlength="40" placeholder="${esc(i18n('La saga des {name}', {name: fam}))}"></label>
                <label class="h-l21t-wide">${esc(i18n('La phrase d’accroche'))}<input name="tag" maxlength="80" value="${esc(i18n('Une famille. Des générations. Une seule histoire.'))}"></label>
                <div><span class="pk-lab">${esc(i18n('Le genre'))}</span>${H().seg('g', [['aventure', i18n('🧭 Aventure')], ['drame', i18n('🎭 Grand drame')], ['comedie', i18n('😄 Comédie')]], 'aventure')}</div>`,
            draw: form => {
                const p = tr.byId.get(Number(form.elements.who.value)); if (!p) return null; const g = H().segVal(form, 'g'), [bg, fg, ac] = g === 'drame' ? ['#14141c', '#fff', '#c9a227'] : g === 'comedie' ? ['#fff3c4', '#111', '#d84315'] : ['#0d2a3a', '#fff', '#f0a830'];
                const title = form.elements.title.value.trim() || i18n('La saga des {name}', {name: fam}), u = T.portraitUrl(p);
                const cast = [...new Set([p, ...(tr.fams.get(p.id) || []).map(f => tr.byId.get(f.a === p.id ? f.b : f.a)), ...[...new Set(tr.kids.get(p.id) || [])].map(k => tr.byId.get(k)), tr.byId.get(p.father), tr.byId.get(p.mother)])].filter(x => H().safe(x)).slice(0, 6);
                let s = `<rect width="210" height="297" fill="${bg}"/>${u ? `<image href="${esc(u)}" x="25" y="40" width="160" height="170" preserveAspectRatio="xMidYMid slice"/><rect x="25" y="40" width="160" height="170" fill="none" stroke="${ac}" stroke-width="1.5"/>` : `<circle cx="105" cy="125" r="70" fill="${ac}" opacity="0.3"/><text x="105" y="150" text-anchor="middle" font-size="80" fill="${ac}">${H().x((p.first || '?')[0])}</text>`}`;
                s += `<text x="105" y="26" text-anchor="middle" font-size="7" fill="${fg}" letter-spacing="2" font-family="system-ui,sans-serif">${H().x(cast.map(x => (x.last || '').toUpperCase()).filter((v, i, a) => v && a.indexOf(v) === i).slice(0, 3).join('   '))}</text>`;
                s += H().lines(105, 228, H().wrap(title.toUpperCase(), 20).slice(0, 2), 15, 1.05, `text-anchor="middle" font-weight="900" fill="${ac}" font-family="system-ui,sans-serif"`);
                s += `<text x="105" y="256" text-anchor="middle" font-size="5" font-style="italic" fill="${fg}">${H().x(form.elements.tag.value)}</text>`;
                s += H().lines(105, 270, H().wrap(i18n('avec {list}', {list: T.and(cast.map(x => T.name(x)))}), 70).slice(0, 2), 3.4, 1.3, `text-anchor="middle" fill="${fg}" font-family="system-ui,sans-serif"`);
                s += `<text x="105" y="288" text-anchor="middle" font-size="6" font-weight="700" fill="${ac}" font-family="system-ui,sans-serif">${H().x(i18n('Prochainement à la cousinade'))}</text>`;
                return {pages: [H().a4(s)], title, name: `affiche-${H().slug(title)}`};
            }});
    }
    F.push({key: 'affiche-film', group: 'creer', icon: '🎬', title: 'L’affiche de film de la famille', desc: 'Un ancêtre en vedette d’une affiche de cinéma imaginaire : le titre, l’accroche, la distribution tirée de l’arbre. Aventure, grand drame ou comédie.', render: renderMovie});

    /* ═════════ 💵 7. Le billet de jeu de la famille (sans valeur) ═════════ */
    Q.NOTE = {w: 170, h: 60}; // ni le format ni l'allure d'un vrai billet (les billets en euros vont de 120 × 62 à 160 × 82 mm, ratio ≈ 2)
    const UNITS = [['souvenirs', N('souvenirs')], ['sourires', N('sourires')], ['calins', N('câlins')]];
    const NOTE_COLS = {1: ['#e3f2e1', '#2e7d32'], 5: ['#e6eefb', '#1f4e9a'], 10: ['#fdf0dc', '#a35b00'], 50: ['#f3e5f5', '#6a1b9a']};
    Q.note = (T, p, val, unit, fam, x, y, back) => { const {w, h} = Q.NOTE, [bg, c] = NOTE_COLS[val] || NOTE_COLS[1], u = !back && p ? T.portraitUrl(p) : '', r = H().r, id = `l21q-n${val}${back ? 'b' : 'f'}${Math.round(x)}${Math.round(y)}`;
        let s = `<g data-note="${val}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${bg}" stroke="#111" stroke-width="0.5"/><rect x="${x + 3}" y="${y + 3}" width="${w - 6}" height="${h - 6}" fill="none" stroke="${c}" stroke-width="0.6" stroke-dasharray="3 1"/>`;
        for (let k = 0; k < 9; k++) s += Q.motif('feuille', x + 12 + k * 18, y + h - 7, 4, c);
        if (back) s += `<text x="${x + w / 2}" y="${y + 30}" text-anchor="middle" font-size="22" font-weight="900" fill="${c}" font-family="system-ui,sans-serif">${val}</text><text x="${x + w / 2}" y="${y + 39}" text-anchor="middle" font-size="5" fill="${c}">${H().x(unit)}</text>${Q.motif('arbre', x + 28, y + 30, 18, c)}${Q.motif('arbre', x + w - 28, y + 30, 18, c)}`;
        else s += `<defs><clipPath id="${id}"><ellipse cx="${x + 32}" cy="${y + h / 2 - 2}" rx="20" ry="22"/></clipPath></defs><ellipse cx="${x + 32}" cy="${y + h / 2 - 2}" rx="21" ry="23" fill="#fff" stroke="${c}" stroke-width="0.8"/>${u ? `<image href="${esc(u)}" x="${x + 12}" y="${y + 6}" width="40" height="44" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>` : Q.motif('arbre', x + 32, y + h / 2, 22, c)}
            <text x="${x + 60}" y="${y + 14}" font-size="5" font-weight="700" fill="${c}">${H().x(i18n('Billet de jeu de la famille {name}', {name: fam}))}</text><text x="${x + w - 8}" y="${y + 26}" text-anchor="end" font-size="16" font-weight="900" fill="${c}" font-family="system-ui,sans-serif">${val}</text><text x="${x + w - 8}" y="${y + 33}" text-anchor="end" font-size="4.6" fill="${c}">${H().x(unit)}</text>
            ${p ? `<text x="${x + 60}" y="${y + 24}" font-size="4.2" fill="#111">${H().x(T.name(p))}</text><text x="${x + 60}" y="${y + 30}" font-size="3.4" fill="#555">${H().x(T.life(p))}</text>` : ''}`;
        s += `<g transform="rotate(-12 ${r(x + w / 2)} ${r(y + h / 2)})"><rect x="${r(x + w / 2 - 52)}" y="${r(y + h / 2 - 5)}" width="104" height="10" fill="#fff" opacity="0.85" stroke="#b3261e" stroke-width="0.6"/><text x="${r(x + w / 2)}" y="${r(y + h / 2 + 2.6)}" text-anchor="middle" font-size="7" font-weight="900" fill="#b3261e" font-family="system-ui,sans-serif" data-novalue="1">${H().x(i18n('SANS VALEUR · JEU'))}</text></g>`;
        s += `<text x="${x + w / 2}" y="${y + h - 1.2}" text-anchor="middle" font-size="2.6" fill="#111">${H().x(i18n('Billet de jeu, sans aucune valeur : il ne peut servir à rien payer. {w} × {h} mm.', {w: String(w), h: String(h)}))}</text></g>`;
        return s; };
    async function renderNote(host, T) {
        css(); const tr = await T.tree(), list = tr.people.filter(H().safe), fam = Q.fam(T, tr), def = list.find(p => p.portrait) || list[0];
        H().creation(host, T, {intro: `<p class="h-l21-warn" data-note-warn>${esc(i18n('Un billet pour jouer à la marchande ou à la cousinade : il porte « SANS VALEUR » des deux côtés, n’imite aucune monnaie (ni euro, ni franc, ni dessin de vrai billet) et n’a pas le format d’un vrai billet. Ne jamais s’en servir pour payer.'))}</p>`,
            controls: `<label>${esc(i18n('Le portrait'))}<select name="who"><option value="">${esc(i18n('(un petit arbre)'))}</option>${H().personOptions(T, list, def?.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('La valeur pour jouer'))}</span>${H().seg('v', [['all', i18n('Les quatre')], ['1', '1'], ['5', '5'], ['10', '10'], ['50', '50']], 'all')}</div>
                <div><span class="pk-lab">${esc(i18n('L’unité'))}</span>${H().seg('u', UNITS.map(([k, l]) => [k, i18n(l)]), 'souvenirs')}</div>`,
            draw: form => {
                const p = tr.byId.get(Number(form.elements.who.value)) || null, v = H().segVal(form, 'v'), vals = v === 'all' ? [1, 5, 10, 50] : [1, 2, 3, 4].map(() => Number(v)), unit = i18n((UNITS.find(([k]) => k === H().segVal(form, 'u')) || UNITS[0])[1]);
                const x = 20, ys = [18, 88, 158, 228], front = H().a4(vals.map((val, i) => Q.note(T, p, val, unit, fam, x, ys[i], false)).join('') + `<text x="105" y="12" text-anchor="middle" font-size="3.6" fill="#555">${H().x(i18n('Recto · à découper'))}</text>`);
                const back = H().a4(vals.map((val, i) => Q.note(T, p, val, unit, fam, x, ys[i], true)).join('') + `<text x="105" y="12" text-anchor="middle" font-size="3.6" fill="#555">${H().x(i18n('Verso · à imprimer au dos'))}</text>`);
                return {pages: [front, back], title: i18n('Les billets de jeu de la famille {name}', {name: fam}), name: 'billets-de-jeu'};
            }});
    }
    F.push({key: 'billet-famille', group: 'creer', icon: '💵', title: 'Le billet de jeu de la famille (sans valeur)', desc: 'Des billets pour jouer, avec le portrait d’un ancêtre et des valeurs en « souvenirs » ou en « câlins » : marqués SANS VALEUR, sans aucune ressemblance avec une vraie monnaie.', render: renderNote});

    /* ═════════ 🎫 8. La carte d'embarquement « voyage aux origines » ═════════ */
    async function renderBoarding(host, T) {
        css(); const tr = await T.tree(), st = T.start(tr);
        if (!tr.people.some(H().safe)) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🎫'}); return; }
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une carte d’embarquement imaginaire pour chaque ancêtre : la destination, c’est son lieu de naissance ; la date, son année de naissance. La « Compagnie des origines » n’existe pas, et le code-barres est un simple décor.'))}</p>`,
            controls: `<label>${esc(i18n('Le passager ou la passagère'))}<input name="pax" maxlength="40" placeholder="${esc(i18n('Ton prénom'))}"></label><label>${esc(i18n('Départ'))}<input name="from" maxlength="30" value="${esc(i18n('Aujourd’hui'))}"></label>
                <div><span class="pk-lab">${esc(i18n('Jusqu’à'))}</span>${H().seg('gen', [['2', i18n('2 générations')], ['3', i18n('3 générations')], ['4', i18n('4 générations')]], '3')}</div>`,
            draw: form => {
                const G = Number(H().segVal(form, 'gen')) || 3, s = st ? L().sosa(tr, st, G) : {}, list = Object.entries(s).filter(([k, p]) => Number(k) > 1 && H().safe(p)).map(([k, p]) => ({k: Number(k), p}));
                if (st && H().safe(st)) list.unshift({k: 1, p: st}); if (!list.length) return null;
                const pax = form.elements.pax.value.trim() || i18n('Passager ou passagère'), from = form.elements.from.value.trim() || i18n('Aujourd’hui');
                const pass = ({k, p}) => (x, y) => { const to = T.place(tr, p.bplace) || i18n('Lieu inconnu'), gen = Math.floor(Math.log2(k)), R = T.rng(k * 13 + 5), r = H().r;
                    let bars = ''; for (let i = 0, bx = x + 158; i < 34; i++) { const bw = R() < 0.5 ? 0.6 : 1.2; bars += `<rect x="${r(bx)}" y="${y + 52}" width="${bw}" height="14" fill="#111"/>`; bx += bw + 0.6; }
                    return `<g data-pass="${p.id}"><rect x="${x}" y="${y}" width="190" height="80" fill="#fff" stroke="#111" stroke-width="0.6"/><rect x="${x}" y="${y}" width="190" height="13" fill="#1f4e9a"/><text x="${x + 5}" y="${y + 9}" font-size="5.2" font-weight="700" fill="#fff" font-family="system-ui,sans-serif">${H().x(i18n('Compagnie des origines · Carte d’embarquement'))}</text>
                        <line x1="${x + 150}" y1="${y + 13}" x2="${x + 150}" y2="${y + 80}" stroke="#888" stroke-width="0.4" stroke-dasharray="2 1.2"/>
                        <text x="${x + 5}" y="${y + 21}" font-size="3" fill="#555" font-family="system-ui,sans-serif">${H().x(i18n('PASSAGER'))}</text><text x="${x + 5}" y="${y + 27}" font-size="5" font-weight="700" font-family="system-ui,sans-serif">${H().x(Q.fit(pax.toUpperCase(), 80, 5))}</text>
                        <text x="${x + 5}" y="${y + 36}" font-size="3" fill="#555" font-family="system-ui,sans-serif">${H().x(i18n('DE'))}</text><text x="${x + 5}" y="${y + 44}" font-size="7" font-weight="800" font-family="system-ui,sans-serif">${H().x(Q.fit(from.toUpperCase(), 60, 7))}</text>
                        <text x="${x + 72}" y="${y + 44}" font-size="7" font-family="system-ui,sans-serif">✈</text><text x="${x + 82}" y="${y + 36}" font-size="3" fill="#555" font-family="system-ui,sans-serif">${H().x(i18n('À'))}</text><text x="${x + 82}" y="${y + 44}" font-size="7" font-weight="800" font-family="system-ui,sans-serif">${H().x(Q.fit(to.toUpperCase(), 66, 7))}</text>
                        <text x="${x + 5}" y="${y + 56}" font-size="3" fill="#555" font-family="system-ui,sans-serif">${H().x(i18n('POUR RENCONTRER'))}</text><text x="${x + 5}" y="${y + 62}" font-size="4.6" font-weight="700">${H().x(Q.fit(T.name(p), 100, 4.6))}</text>
                        <text x="${x + 5}" y="${y + 72}" font-size="3.6" font-family="system-ui,sans-serif">${H().x(i18n('Date : {d}', {d: p.by ? T.dateFr(p.bd, p.by) : '?'}))}   ${H().x(i18n('Porte : génération {g}', {g: String(gen)}))}   ${H().x(i18n('Siège : Sosa {n}', {n: String(k)}))}</text>
                        <text x="${x + 154}" y="${y + 22}" font-size="3" fill="#555" font-family="system-ui,sans-serif">${H().x(i18n('À'))}</text><text x="${x + 154}" y="${y + 29}" font-size="4.4" font-weight="800" font-family="system-ui,sans-serif">${H().x(Q.fit(to.toUpperCase(), 32, 4.4))}</text><text x="${x + 154}" y="${y + 37}" font-size="3.4" font-family="system-ui,sans-serif">${H().x(p.by ? String(p.by) : '?')}</text>
                        <text x="${x + 154}" y="${y + 45}" font-size="3" font-family="system-ui,sans-serif">${H().x(i18n('Sosa {n}', {n: String(k)}))}</text>${bars}</g>`; };
                const pages = Q.sheet(list.map(pass), 1, 3, 190, 80, {gap: 10});
                return {pages, title: i18n('Voyage aux origines'), name: 'cartes-embarquement'};
            }});
    }
    F.push({key: 'carte-embarquement', group: 'creer', icon: '🎫', title: 'La carte d’embarquement « voyage aux origines »', desc: 'Une carte d’embarquement imaginaire par ancêtre : départ d’aujourd’hui, arrivée dans son village natal, à la date de sa naissance. Porte : sa génération ; siège : son numéro Sosa.', render: renderBoarding});

    /* ═════════ 🔮 9. Le kaléidoscope de photos ═════════ */
    Q.kaleido = (ctx, img, size, n, rot, zoom) => { const R = size / 2, a = Math.PI * 2 / n, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.max(R * 1.6 / iw, R * 1.6 / ih) * zoom;
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, size, size);
        for (let i = 0; i < n; i++) { ctx.save(); ctx.translate(R, R); ctx.rotate(i * a); if (i % 2) ctx.scale(1, -1); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, -a / 2 - 0.01, a / 2 + 0.01); ctx.closePath(); ctx.clip(); ctx.rotate(rot); ctx.drawImage(img, -iw * k / 2 + R * 0.3, -ih * k / 2, iw * k, ih * k); ctx.restore(); } };
    async function renderKaleido(host, T) {
        css(); const tr = await T.tree(), pics = await Q.pics(T, tr);
        if (!pics.length) { host.innerHTML = T.empty(i18n('Aucune photo de famille à utiliser pour l’instant'), {icon: '🔮', hint: i18n('Rattache des photos aux fiches des personnes disparues (Médias) : elles viendront ici.')}); return; }
        host.innerHTML = `<form class="h-l21-panel h-l21-form h-tr-noprint" data-kal-form data-lc-nosubmit>${Q.picSelect(pics)}<div><span class="pk-lab">${esc(i18n('Les miroirs'))}</span>${H().seg('n', [['6', '6'], ['8', '8'], ['12', '12']], '8')}</div>
            <label>${esc(i18n('Le zoom'))}<input type="range" name="zoom" min="0.6" max="2.5" step="0.05" value="1.2"></label><label class="checkbox-line"><input type="checkbox" name="anim" checked> ${esc(i18n('Tourner tout seul'))}</label></form>
            <canvas class="h-l21q-canvas" width="720" height="720" data-kal style="width:min(100%,520px)"></canvas><p class="h-l21-note">${esc(i18n('Tout est dessiné ici, sur l’ordinateur : la photo ne part nulle part.'))}</p>`;
        const form = host.querySelector('[data-kal-form]'), cv = host.querySelector('[data-kal]'), ctx = cv.getContext('2d'); let img = null, rot = 0, last = 0;
        const load = () => new Promise(res => { const src = (pics.find(x => x.v === form.elements.pic.value) || pics[0]).src, i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
        const paint = () => { if (img) Q.kaleido(ctx, img, cv.width, Number(H().segVal(form, 'n')) || 8, rot, Number(form.elements.zoom.value) || 1); };
        const loop = t => { if (!cv.isConnected) return; if (form.elements.anim.checked && t - last > 50) { rot += 0.01; last = t; paint(); } requestAnimationFrame(loop); };
        form.addEventListener('change', async e => { if (e.target.name === 'pic') img = await load(); paint(); }); form.addEventListener('input', paint);
        form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); paint(); });
        img = await load(); paint(); requestAnimationFrame(loop);
        const title = i18n('Le kaléidoscope de la famille');
        T.actions(host, {exports: [{icon: '🖼', label: i18n('Image PNG'), name: 'kaleidoscope.png', make: () => T.canvasPng(cv)}], media: H().ro() ? null : true,
            print: {attrs: 'data-l21-print', run: () => H().print(title, [H().a4(`<text x="105" y="24" text-anchor="middle" font-size="8" font-weight="700">${H().x(title)}</text><image href="${cv.toDataURL('image/jpeg', 0.92)}" x="15" y="40" width="180" height="180"/><circle cx="105" cy="130" r="90" fill="none" stroke="#111" stroke-width="0.6"/>`)])}});
    }
    F.push({key: 'kaleidoscope-photos', group: 'creer', icon: '🔮', title: 'Le kaléidoscope de photos', desc: 'Une photo de famille démultipliée dans des miroirs, qui tourne doucement à l’écran : 6, 8 ou 12 miroirs, à imprimer ou à garder en image.', render: renderKaleido});

    /* ═════════ 📒 10. L'album d'images à collectionner ═════════ */
    async function renderAlbum(host, T) {
        css(); const tr = await T.tree(), fam = Q.fam(T, tr);
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('L’album des 🎴 cartes à collectionner : une case numérotée par ancêtre, au format des cartes (63 × 88 mm). Les numéros sont ceux des cartes, avec les mêmes réglages de générations.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Jusqu’à'))}</span>${H().seg('gen', [['3', i18n('3 générations')], ['5', i18n('5 générations')], ['8', i18n('8 générations')], ['99', i18n('Tous les ancêtres')]], '5')}</div><label class="checkbox-line"><input type="checkbox" name="cover" checked> ${esc(i18n('Une page de couverture'))}</label>`,
            more: [{label: i18n('🎴 Les cartes à collectionner'), run: () => ext.tresors.open('cartes-ancetres')}],
            draw: form => {
                const list = H().lineage(T, tr, Number(H().segVal(form, 'gen')) || 5); if (!list.length) return null;
                const slot = ({p, gen}, n) => (x, y) => `<g data-slot="${n}"><rect x="${x}" y="${y}" width="63" height="88" fill="#f6f2e8" stroke="#111" stroke-width="0.5" stroke-dasharray="3 1.5"/><text x="${x + 31.5}" y="${y + 40}" text-anchor="middle" font-size="18" font-weight="800" fill="#d6cbb0">${n}</text>
                    <text x="${x + 31.5}" y="${y + 54}" text-anchor="middle" font-size="3.4" fill="#777">${H().x(i18n('Colle ici la carte n° {n}', {n: String(n)}))}</text><text x="${x + 31.5}" y="${y + 96}" text-anchor="middle" font-size="3.8" font-weight="700">${H().x(Q.fit(T.name(p), 66, 3.8))}</text><text x="${x + 31.5}" y="${y + 101}" text-anchor="middle" font-size="3" fill="#555">${H().x(`${T.life(p)}${gen ? ` · ${i18n('génération {g}', {g: String(gen)})}` : ''}`)}</text></g>`;
                const pages = []; for (let i = 0; i < list.length; i += 6) pages.push(H().a4(list.slice(i, i + 6).map((x, k) => slot(x, i + k + 1)(30 + (k % 2) * 87, 16 + Math.floor(k / 2) * 95)).join('') + `<text x="105" y="292" text-anchor="middle" font-size="3.4" fill="#777">${pages.length + (form.elements.cover.checked ? 2 : 1)}</text>`));
                if (form.elements.cover.checked) pages.unshift(H().a4(`<rect x="15" y="15" width="180" height="267" fill="#f6f2e8" stroke="#111" stroke-width="1.2"/><text x="105" y="110" text-anchor="middle" font-size="16" font-weight="800">${H().x(i18n('L’album des ancêtres'))}</text><text x="105" y="128" text-anchor="middle" font-size="8" font-style="italic">${H().x(i18n('La famille {name}', {name: fam}))}</text>
                    ${Q.motif('arbre', 105, 175, 50, '#1e6b3a')}<text x="105" y="240" text-anchor="middle" font-size="5">${H().x(i18n('{n} cartes à collectionner', {n: String(list.length)}))}</text><text x="105" y="250" text-anchor="middle" font-size="4" fill="#555">${H().x(i18n('Cet album appartient à : ____________________'))}</text>`));
                return {pages, title: i18n('L’album des ancêtres'), name: 'album-ancetres'};
            }});
    }
    F.push({key: 'album-images', group: 'creer', icon: '📒', title: 'L’album d’images à collectionner', desc: 'L’album où coller les cartes à collectionner des ancêtres : une case numérotée par carte, avec le nom et les dates, et une couverture.', render: renderAlbum});
    ext.tresorRelated['album-images'] = [[i18n('🎴 Les cartes à collectionner'), () => ext.tresors.open('cartes-ancetres')]];

    /* ═════════ 🎂 11. Le calendrier perpétuel des anniversaires ═════════ */
    /** les anniversaires (sans les jours de la semaine : il sert tous les ans) → [12 × [{d, text, kind}]] ; disparus : nom et année ;
     *  vivants (si demandé) : le prénom seulement, sans l'année ; ni fiche confidentielle, ni personne cachée au partage */
    Q.perpetual = (T, tr, {living = true, marriages = true} = {}) => {
        if (ext.L21t?.kiosk?.()) living = false; // en consultation : jamais les vivants, même par leur prénom
        const out = Array.from({length: 12}, () => []), put = (iso, e) => { const [y, m, d] = String(iso || '').split('-').map(Number); if (y && m && d) out[m - 1].push({...e, d}); };
        const near = p => p.living || p.sh, only = p => String(p?.first || '').split(/[\s-]/)[0] || '…'; // vivant déclaré ou probable (caché au partage) : le prénom seulement, sans l'année (jamais le nom)
        tr.people.forEach(p => { if (p.priv || !p.bd) return; if (near(p) && !living) return;
            put(p.bd, {kind: 'b', living: near(p), text: near(p) ? only(p) : i18n('{name} ({year})', {name: T.name(p), year: p.bd.slice(0, 4)})}); });
        if (marriages) tr.families.forEach(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b), both = [a, b].filter(Boolean); if (!f.md || !both.length || both.some(x => x.priv)) return;
            const liv = both.some(near); if (liv && !living) return; const nm = both.map(x => (liv ? only(x) : Q.first(x))).join(' & ');
            put(f.md, {kind: 'm', living: liv, text: liv ? nm : i18n('{name} ({year})', {name: nm, year: f.md.slice(0, 4)})}); });
        out.forEach(l => l.sort((x, y) => x.d - y.d)); return out; };
    async function renderPerpetual(host, T) {
        css(); const tr = await T.tree(), DIM = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un calendrier sans jours de la semaine, qui sert tous les ans : à accrocher dans la cuisine ou les toilettes. Les disparus avec leur année ; les vivants par leur prénom seulement, sans l’année ; jamais les fiches confidentielles.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('La mise en page'))}</span>${H().seg('lay', [['2', i18n('L’année sur deux pages')], ['12', i18n('Un mois par page')]], '2')}</div>
                <label class="checkbox-line"><input type="checkbox" name="living" checked> ${esc(i18n('Les vivants aussi (le prénom seulement)'))}</label><label class="checkbox-line"><input type="checkbox" name="mar" checked> ${esc(i18n('Les mariages'))}</label>`,
            draw: form => {
                const M = Q.perpetual(T, tr, {living: form.elements.living.checked, marriages: form.elements.mar.checked}), big = H().segVal(form, 'lay') === '12', ic = e => (e.kind === 'm' ? '💍' : '🎂');
                const month = (m, x, y, w, h) => { const lh = h / 32, fs = Math.min(big ? 5 : 2.7, lh * 0.72); let s = `<g data-month="${m + 1}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#111" stroke-width="0.5"/><text x="${H().r(x + w / 2)}" y="${H().r(y + lh * 0.8)}" text-anchor="middle" font-size="${H().r(Math.min(big ? 10 : 5, lh))}" font-weight="700">${H().x(T.month(m + 1))}</text>`;
                    for (let d = 1; d <= DIM[m]; d++) { const yy = y + lh * (d + 0.75), es = M[m].filter(e => e.d === d); s += `<line x1="${x}" y1="${H().r(yy + lh * 0.25)}" x2="${x + w}" y2="${H().r(yy + lh * 0.25)}" stroke="#ccc" stroke-width="0.2"/><text x="${x + 1.5}" y="${H().r(yy)}" font-size="${H().r(fs)}" font-weight="700">${d}</text>`;
                        if (es.length) { const tx = es.map(e => `${ic(e)} ${e.text}`).join(' · '), room = w - fs * 2.6, f2 = Math.max(fs * 0.55, Math.min(fs, room / (tx.length * 0.52))); // un jour chargé : la ligne rapetisse avant d'être coupée
                            s += `<text x="${H().r(x + fs * 2.2)}" y="${H().r(yy)}" font-size="${H().r(f2)}">${H().x(Q.fit(tx, room, f2))}</text>`; } }
                    return s + '</g>'; };
                const pages = big ? M.map((_, m) => H().a4(month(m, 15, 15, 180, 267))) : [0, 6].map(o => H().a4(`<text x="105" y="11" text-anchor="middle" font-size="5" font-weight="700">${H().x(i18n('Les anniversaires de la famille'))}</text>${[0, 1, 2, 3, 4, 5].map(k => month(o + k, 8 + (k % 3) * 65.5, 15 + Math.floor(k / 3) * 140, 63, 136)).join('')}`));
                return {pages, title: i18n('Le calendrier perpétuel des anniversaires'), name: 'calendrier-perpetuel'};
            }});
    }
    F.push({key: 'calendrier-perpetuel', group: 'creer', icon: '🎂', title: 'Le calendrier perpétuel des anniversaires', desc: 'Un calendrier sans jours de la semaine, qui sert tous les ans : les anniversaires de naissance et de mariage, jour par jour. Les vivants par leur prénom seulement.', render: renderPerpetual});
    ext.tresorRelated['calendrier-perpetuel'] = [[i18n('📆 Le calendrier de la famille à imprimer'), () => ext.tresors.open('calendrier-famille')]];
})();
