/**
 * ✨ Trésors — lot 21 quater (4/4) : ✂️ Ateliers et 🎪 Cousinade (aides communes : ext.L21, ext.L21t, ext.L21q).
 *  Ateliers : portraits-aimants, mobile à suspendre, lanterne à silhouettes (une bougie LED, jamais de flamme), carte pop-up, mandala à
 *  colorier (pétales, feuilles et cercles seulement : aucun symbole religieux).
 *  Cousinade : l'arbre à vœux et la boîte à mots doux pour les aînés (gardés sur cet ordinateur, jamais en consultation), la carte
 *  d'anniversaire animée (un fichier SVG animé fait ici), le juste prix d'autrefois (les prix de Paris d'Allen et Unger, IISG, CC BY-SA 4.0,
 *  et le prix du pain du 🪙 Convertisseur d'autrefois ; chaque prix dit sa source ↗), le tirage au sort des corvées, le gabarit de la
 *  photo de groupe par génération, les trophées rigolos, la chasse aux autographes. Les prénoms tapés pour la cousinade ne sont gardés
 *  nulle part ; le serveur cache en consultation les vœux et les mots doux (TRESOR_KIOSK_HIDDEN : wish, sweetword).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, L = () => ext.L21t, Q = () => ext.L21q;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const D = ext.L21qd = {};
    const players = tr => tr.people.filter(p => H().play(p));
    const nf = (n, d = 2) => { try { return new Intl.NumberFormat(window.LCNDA_I18N?.locale?.() || 'fr-FR', {maximumFractionDigits: d}).format(n); } catch (_) { return String(Math.round(n * 100) / 100); } };
    const genSeg = (def = '3') => `<div><span class="pk-lab">${esc(i18n('Jusqu’à'))}</span>${H().seg('gen', [['2', i18n('2 générations')], ['3', i18n('3 générations')], ['4', i18n('4 générations')], ['5', i18n('5 générations')]], def)}</div>`;
    /** un portrait rond (ou les initiales) */
    const roundFace = (T, p, cx, cy, r, id) => { const u = T.portraitUrl(p), R = H().r;
        return `<circle cx="${R(cx)}" cy="${R(cy)}" r="${R(r)}" fill="#f1ece0" stroke="#111" stroke-width="0.5"/>${u ? `<defs><clipPath id="${id}"><circle cx="${R(cx)}" cy="${R(cy)}" r="${R(r)}"/></clipPath></defs><image href="${esc(u)}" x="${R(cx - r)}" y="${R(cy - r)}" width="${R(2 * r)}" height="${R(2 * r)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`
            : `<text x="${R(cx)}" y="${R(cy + r * 0.3)}" text-anchor="middle" font-size="${R(r * 0.8)}" fill="#8a6b3a">${H().x(((p.first || '?')[0] + (p.last || '')[0]).toUpperCase())}</text>`}`; };

    /* ═════════ 🧲 35. Les portraits-aimants ═════════ */
    async function renderMagnets(host, T) {
        Q().css(); const tr = await T.tree();
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Imprime sur du papier photo, découpe, colle sur une feuille aimantée (ou un petit aimant derrière une capsule) : les ancêtres sur le frigo !'))}</p>`,
            controls: `${genSeg('3')}<div><span class="pk-lab">${esc(i18n('La forme'))}</span>${H().seg('sh', [['rond', i18n('⭕ Rond')], ['carre', i18n('⬛ Carré')]], 'rond')}</div><div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('sz', [['38', '38 mm'], ['50', '50 mm']], '50')}</div>`,
            draw: form => { const list = H().lineage(T, tr, Number(H().segVal(form, 'gen')) || 3); if (!list.length) return null; const sz = Number(H().segVal(form, 'sz')) || 50, rond = H().segVal(form, 'sh') === 'rond', cols = Math.floor(190 / (sz + 6)), rows = Math.floor(270 / (sz + 12));
                const one = ({p}, i) => (x, y) => { const c = sz / 2; return `<g data-magnet="${p.id}">${rond ? `${roundFace(T, p, x + c, y + c, c - 1, `l21q-mg${i}`)}<circle cx="${x + c}" cy="${y + c}" r="${c}" fill="none" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1"/><path d="M${x + 4},${y + c + c * 0.55} h${sz - 8}" stroke="none"/><rect x="${x + c - c * 0.8}" y="${y + c + c * 0.5}" width="${c * 1.6}" height="${c * 0.32}" fill="#fff" opacity="0.85"/><text x="${x + c}" y="${y + c + c * 0.72}" text-anchor="middle" font-size="${H().r(Math.min(4, c * 0.16))}" font-weight="700">${H().x(Q().fit(T.name(p), c * 1.5, Math.min(4, c * 0.16)))}</text>`
                    : `${H().face(T, p, x, y, sz, sz)}${Q().cut(x - 1, y - 1, sz + 2, sz + 2)}<rect x="${x}" y="${y + sz * 0.8}" width="${sz}" height="${sz * 0.2}" fill="#fff" opacity="0.85"/><text x="${x + c}" y="${y + sz * 0.93}" text-anchor="middle" font-size="${H().r(Math.min(4, sz * 0.08))}" font-weight="700">${H().x(Q().fit(T.name(p), sz - 2, Math.min(4, sz * 0.08)))}</text>`}</g>`; };
                return {pages: Q().sheet(list.map(one), cols, rows, sz, sz, {gap: 8}), title: i18n('Les portraits-aimants'), name: 'portraits-aimants'}; }});
    }
    F.push({key: 'portraits-aimants', group: 'creer', icon: '🧲', title: 'Les portraits-aimants', desc: 'Les portraits des ancêtres en ronds ou en carrés, avec leur nom, à coller sur une feuille aimantée : la famille sur le frigo.', render: renderMagnets});

    /* ═════════ 🎐 36. Le mobile à suspendre ═════════ */
    async function renderMobile(host, T) {
        Q().css(); const tr = await T.tree();
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un mobile en carton : une baguette par génération, un rond par ancêtre (portrait d’un côté, nom de l’autre). Perce les petits trous et relie avec du fil.'))}</p>`,
            controls: genSeg('3'),
            draw: form => { const G = Number(H().segVal(form, 'gen')) || 3, list = H().lineage(T, tr, G); if (!list.length) return null; const fam = Q().fam(T, tr);
                let first = `<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Le mobile de la famille {name}', {name: fam}))}</text>${H().lines(20, 32, H().wrap(i18n('1. Découpe les baguettes et les ronds, colle-les sur du carton. 2. Perce les trous (○). 3. Accroche chaque génération sous la baguette du dessus, avec du fil : la plus ancienne génération en bas, comme des racines.'), 95), 4, 1.4)}`;
                const gens = [...new Set(list.map(x => x.gen))]; gens.forEach((g, i) => { const n = list.filter(x => x.gen === g).length, w = Math.min(180, 30 + n * 24), x = 105 - w / 2, y = 60 + i * 22;
                    first += `<rect x="${x}" y="${y}" width="${w}" height="8" fill="#e8d2b0" stroke="#111" stroke-width="0.5"/><circle cx="105" cy="${y + 2.5}" r="1.2" fill="#fff" stroke="#111" stroke-width="0.4"/>${[...Array(n).keys()].map(k => `<circle cx="${H().r(x + (k + 0.5) * w / n)}" cy="${y + 5.5}" r="1.2" fill="#fff" stroke="#111" stroke-width="0.4"/>`).join('')}<text x="${x + 2}" y="${y - 1.5}" font-size="3">${H().x(g ? i18n('Génération {g}', {g: String(g)}) : i18n('Le point de départ'))}</text>`; });
                const disc = ({p, gen}, i) => (x, y) => `<g data-disc="${p.id}">${roundFace(T, p, x + 22, y + 24, 20, `l21q-mb${i}`)}<circle cx="${x + 22}" cy="${y + 2}" r="1.4" fill="#fff" stroke="#111" stroke-width="0.4"/><circle cx="${x + 66}" cy="${y + 24}" r="20" fill="#fff" stroke="#111" stroke-width="0.5"/><circle cx="${x + 66}" cy="${y + 2}" r="1.4" fill="#fff" stroke="#111" stroke-width="0.4"/>
                    ${H().lines(x + 66, y + 20, H().wrap(T.name(p), 16).slice(0, 2), 3.6, 1.2, 'text-anchor="middle" font-weight="700"')}<text x="${x + 66}" y="${y + 32}" text-anchor="middle" font-size="3">${H().x(T.life(p))}</text><text x="${x + 44}" y="${y + 50}" text-anchor="middle" font-size="2.6" fill="#777">${H().x(i18n('recto · verso (plier au milieu)'))}</text><line x1="${x + 44}" y1="${y + 6}" x2="${x + 44}" y2="${y + 42}" stroke="#888" stroke-width="0.3" stroke-dasharray="1.5 1"/></g>`;
                return {pages: [H().a4(first), ...Q().sheet(list.map(disc), 2, 5, 88, 52, {gap: 4})], title: i18n('Le mobile de la famille {name}', {name: fam}), name: 'mobile-famille'}; }});
    }
    F.push({key: 'mobile-suspendre', group: 'creer', icon: '🎐', title: 'Le mobile à suspendre', desc: 'Un mobile en carton : une baguette par génération et un rond par ancêtre, portrait d’un côté et nom de l’autre, à relier avec du fil.', render: renderMobile});

    /* ═════════ 🏮 37. La lanterne à silhouettes ═════════ */
    async function renderLantern(host, T) {
        Q().css(); const tr = await T.tree();
        H().creation(host, T, {intro: `<p class="h-l21-warn">${esc(i18n('Pour l’allumer : seulement une bougie à LED, jamais de flamme dans du papier.'))}</p><p class="h-l21-note">${esc(i18n('Imprime sur du papier calque ou du papier fin, roule la bande en cylindre et colle la languette : les silhouettes des ancêtres s’éclairent.'))}</p>`,
            controls: genSeg('3') + Q().palSeg('or'),
            draw: form => { const list = H().lineage(T, tr, Number(H().segVal(form, 'gen')) || 3).slice(0, 8); if (!list.length) return null; const [, c, light] = Q().col(form), w = 250 / list.length;
                let s = `<rect x="12" y="25" width="262" height="160" fill="${light}" stroke="#111" stroke-width="0.6"/><rect x="274" y="25" width="12" height="160" fill="#fff" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1"/><text x="280" y="108" text-anchor="middle" font-size="3" fill="#777" transform="rotate(90 280 105)">${H().x(i18n('colle ici'))}</text>`;
                s += `<path d="M12,160 Q80,148 148,160 T274,158 V185 H12 Z" fill="${c}" opacity="0.35"/>`;
                for (let k = 0; k < 14; k++) s += `<circle cx="${20 + k * 18.5}" cy="${40 + (k % 3) * 6}" r="1.3" fill="${c}"/>`;
                list.forEach(({p}, i) => { const x = 18 + (i + 0.5) * w; s += `<g data-sil="${p.id}">${L().figure(x, 158, Math.min(34, w * 0.9), p, p.dy && p.by && p.dy - p.by > 70 ? 'old' : 'adult').replace(/fill="#[0-9a-f]{6}"/gi, 'fill="#1a1a1a"').replace(/stroke="#111"/g, 'stroke="#1a1a1a"')}<text x="${H().r(x)}" y="176" text-anchor="middle" font-size="${H().r(Math.min(4, w / 8))}" font-weight="700" fill="#fff">${H().x(Q().fit(Q().first(p), w - 2, Math.min(4, w / 8)))}</text><text x="${H().r(x)}" y="181" text-anchor="middle" font-size="2.8" fill="#fff">${H().x(T.life(p))}</text></g>`; });
                s += `<text x="148.5" y="18" text-anchor="middle" font-size="6" font-weight="700">${H().x(i18n('La lanterne des ancêtres'))}</text><text x="148.5" y="198" text-anchor="middle" font-size="3.4" fill="#555">${H().x(i18n('Une bougie à LED seulement, jamais de flamme.'))}</text>`;
                return {pages: [H().a4(s, true)], land: true, title: i18n('La lanterne des ancêtres'), name: 'lanterne-silhouettes'}; }});
    }
    F.push({key: 'lanterne-silhouettes', group: 'creer', icon: '🏮', title: 'La lanterne à silhouettes', desc: 'Une bande à rouler en lanterne, avec les silhouettes des ancêtres et leurs prénoms, à éclairer d’une bougie à LED.', render: renderLantern});

    /* ═════════ 🃏 38. La carte pop-up ═════════ */
    async function renderPopup(host, T) {
        Q().css(); const tr = await T.tree(), st = H().startSafe(T, tr); if (!st) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🃏'}); return; }
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Page 1 : la carte, avec deux fentes à couper (traits pleins) et le pli de la marche (pointillés). Page 2 : le petit arbre à coller sur la marche, qui se dresse quand on ouvre la carte.'))}</p>`,
            controls: `<label>${esc(i18n('Le message'))}<input name="msg" maxlength="60" value="${esc(i18n('Bonne fête à toute la famille !'))}"></label>${Q().palSeg('vert')}`,
            draw: form => { const [, c, light] = Q().col(form), sosa = L().sosa(tr, st, 2);
                const card = `<rect x="18" y="25" width="261" height="160" fill="${light}" stroke="#111" stroke-width="0.6"/><line x1="148.5" y1="25" x2="148.5" y2="185" stroke="#111" stroke-width="0.4" stroke-dasharray="3 2"/>
                    <line x1="118.5" y1="85" x2="148.5" y2="85" stroke="#111" stroke-width="0.8"/><line x1="118.5" y1="125" x2="148.5" y2="125" stroke="#111" stroke-width="0.8"/><line x1="118.5" y1="85" x2="118.5" y2="125" stroke="#111" stroke-width="0.4" stroke-dasharray="1.5 1"/>
                    <line x1="148.5" y1="85" x2="178.5" y2="85" stroke="#111" stroke-width="0.8"/><line x1="148.5" y1="125" x2="178.5" y2="125" stroke="#111" stroke-width="0.8"/><line x1="178.5" y1="85" x2="178.5" y2="125" stroke="#111" stroke-width="0.4" stroke-dasharray="1.5 1"/>
                    <text x="80" y="160" text-anchor="middle" font-size="6" font-style="italic" fill="${c}">${H().x(form.elements.msg.value)}</text><text x="148.5" y="18" text-anchor="middle" font-size="4">${H().x(i18n('✂ trait plein : couper · - - - pointillés : plier'))}</text>`;
                const box = (p, x, y, w) => (p ? `<rect x="${x}" y="${y}" width="${w}" height="22" fill="#fff" stroke="${c}" stroke-width="0.6"/><text x="${x + w / 2}" y="${y + 9}" text-anchor="middle" font-size="4" font-weight="700">${H().x(Q().fit(Q().first(p), w - 2, 4))}</text><text x="${x + w / 2}" y="${y + 15}" text-anchor="middle" font-size="3">${H().x(Q().fit((p.last || '').toUpperCase(), w - 2, 3))}</text>` : '');
                const tree = `<rect x="60" y="30" width="170" height="130" fill="none" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1.2"/><path d="M140,150 L142,110 Q145,95 148,110 L150,150 Z" fill="#8d6e63"/><ellipse cx="145" cy="80" rx="80" ry="45" fill="${light}" stroke="${c}" stroke-width="1"/>
                    ${box(sosa[1], 120, 118, 50)}${box(sosa[2], 80, 86, 50)}${box(sosa[3], 160, 86, 50)}${box(sosa[4], 70, 50, 36)}${box(sosa[5], 108, 50, 36)}${box(sosa[6], 146, 50, 36)}${box(sosa[7], 184, 50, 36)}<rect x="125" y="160" width="40" height="12" fill="#fff" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1"/><text x="145" y="168" text-anchor="middle" font-size="3" fill="#777">${H().x(i18n('colle sur la marche'))}</text>`;
                return {pages: [H().a4(card, true), H().a4(tree, true)], land: true, title: i18n('La carte pop-up de la famille'), name: 'carte-pop-up'}; }});
    }
    F.push({key: 'carte-popup', group: 'creer', icon: '🃏', title: 'La carte pop-up de l’arbre', desc: 'Une carte qui s’ouvre sur un petit arbre en relief : deux fentes, un pli, l’arbre de trois générations à coller sur la marche.', render: renderPopup});

    /* ═════════ 🌀 39. Le mandala de la famille à colorier ═════════ */
    async function renderMandala(host, T) {
        Q().css(); const tr = await T.tree(), fam = Q().fam(T, tr);
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un mandala à colorier fait de pétales, de feuilles et de cercles (aucun symbole religieux), avec les prénoms des ancêtres en couronne.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Les pétales'))}</span>${H().seg('n', [['8', '8'], ['10', '10'], ['12', '12'], ['16', '16']], '12')}</div>`,
            draw: form => { const n = Number(H().segVal(form, 'n')) || 12, cx = 105, cy = 150, r = H().r, names = [...new Set(players(tr).map(Q().first).filter(Boolean))].slice(0, 24), st = 'fill="#fff" stroke="#111" stroke-width="0.6"';
                let s = `<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Le mandala de la famille {name}', {name: fam}))}</text><circle cx="${cx}" cy="${cy}" r="92" ${st}/><circle cx="${cx}" cy="${cy}" r="84" ${st}/>`;
                for (let k = 0; k < n * 2; k++) { const a = k * Math.PI / n; s += `<g transform="rotate(${r(a * 180 / Math.PI)} ${cx} ${cy})"><path d="M${cx},${cy - 84} q6,6 0,12 q-6,-6 0,-12 Z" ${st}/></g>`; }
                for (let k = 0; k < n; k++) { const a = k * 360 / n; s += `<g transform="rotate(${a} ${cx} ${cy})"><path d="M${cx},${cy - 20} C${cx + 18},${cy - 40} ${cx + 14},${cy - 62} ${cx},${cy - 70} C${cx - 14},${cy - 62} ${cx - 18},${cy - 40} ${cx},${cy - 20} Z" ${st}/><path d="M${cx},${cy - 28} C${cx + 8},${cy - 40} ${cx + 6},${cy - 54} ${cx},${cy - 60} C${cx - 6},${cy - 54} ${cx - 8},${cy - 40} ${cx},${cy - 28} Z" ${st}/><circle cx="${cx}" cy="${cy - 76}" r="3" ${st}/></g>`;
                    s += `<g transform="rotate(${a + 180 / n} ${cx} ${cy})"><path d="M${cx},${cy - 36} q9,-12 0,-26 q-9,14 0,26 Z" ${st}/></g>`; }
                s += `<circle cx="${cx}" cy="${cy}" r="20" ${st}/><circle cx="${cx}" cy="${cy}" r="14" ${st}/>${[...Array(n).keys()].map(k => { const a = k * 2 * Math.PI / n; return `<circle cx="${r(cx + Math.cos(a) * 17)}" cy="${r(cy + Math.sin(a) * 17)}" r="1.6" ${st}/>`; }).join('')}<text x="${cx}" y="${cy + 2}" text-anchor="middle" font-size="5" font-weight="700">${H().x(Q().fit(fam, 26, 5))}</text>`;
                s += `<defs><path id="l21q-md" d="M${cx},${cy - 105} a105,105 0 1,1 -0.1,0"/></defs><text font-size="5" letter-spacing="0.6"><textPath href="#l21q-md">${H().x(names.join(' · '))}</textPath></text>`;
                return {pages: [H().a4(s)], title: i18n('Le mandala de la famille {name}', {name: fam}), name: 'mandala-famille'}; }});
    }
    F.push({key: 'mandala', group: 'creer', icon: '🌀', title: 'Le mandala de la famille à colorier', desc: 'Un mandala de pétales, de feuilles et de cercles, avec le nom de la famille au cœur et les prénoms des ancêtres en couronne. À colorier.', render: renderMandala});

    /* ═════════ 🌳 40. L'arbre à vœux ═════════ */
    F.push({key: 'arbre-voeux', group: 'memoire', icon: '🌳', title: 'L’arbre à vœux de la cousinade', desc: 'Chacun écrit un vœu pour la famille (« qu’on se retrouve tous l’an prochain ! ») : ils deviennent les feuilles d’un grand arbre à imprimer et à afficher.', render: (host, T) => L().kept(host, T, {
        kind: 'wish', hidden: true, icon: '🌳', add: i18n('＋ Accrocher ce vœu'),
        intro: `<p class="h-l21-note">${esc(i18n('Les vœux de la cousinade, gardés sur cet ordinateur. Ils ne sont pas montrés en mode consultation.'))}</p>`,
        fields: [{n: 'who', l: i18n('Ton prénom'), req: true, max: 40}, {n: 'wish', l: i18n('Ton vœu pour la famille'), t: 'area', req: true, max: 160, ph: i18n('Qu’on se retrouve tous l’an prochain !')}],
        title: d => `${d.who} — ${d.wish}`, body: 'wish', empty: i18n('Aucun vœu accroché pour l’instant.'),
        item: x => `🍃 « ${esc(x.data?.wish)} » — <b>${esc(x.data?.who)}</b>`,
        print: items => { const pages = []; for (let i = 0; i < items.length; i += 14) { let s = `<text x="105" y="20" text-anchor="middle" font-size="9" font-weight="700">${H().x(i18n('L’arbre à vœux de la famille'))}</text><path d="M95,290 L98,190 Q105,160 112,190 L115,290 Z" fill="#8d6e63"/><path d="M105,200 L50,120 M105,200 L160,120 M105,180 L105,90" stroke="#6d4c41" stroke-width="4" fill="none"/>`;
            items.slice(i, i + 14).forEach((x, k) => { const a = Math.PI * (0.08 + 0.84 * (k % 7) / 6), rr = k < 7 ? 88 : 55, cx = 105 - Math.cos(a) * rr, cy = 165 - Math.sin(a) * rr * 1.15;
                s += `<ellipse cx="${H().r(cx)}" cy="${H().r(cy)}" rx="22" ry="11" fill="#c8e6c9" stroke="#1e6b3a" stroke-width="0.5"/>${H().lines(H().r(cx), H().r(cy - 3), H().wrap(x.data?.wish || '', 24).slice(0, 3), 2.6, 1.2, 'text-anchor="middle"')}<text x="${H().r(cx)}" y="${H().r(cy + 8)}" text-anchor="middle" font-size="2.4" font-style="italic">${H().x(x.data?.who || '')}</text>`; });
            pages.push(H().a4(s)); } H().print(i18n('L’arbre à vœux'), pages); }})});

    /* ═════════ 💌 41. La boîte à mots doux pour les aînés ═════════ */
    F.push({key: 'mots-doux', group: 'memoire', icon: '💌', title: 'La boîte à mots doux pour les aînés', desc: 'De petits mots pour les grands-parents et les aînés (« Merci pour tes crêpes du dimanche ») : gardés ici, puis imprimés en petites cartes à glisser dans une boîte.', render: (host, T) => L().kept(host, T, {
        kind: 'sweetword', hidden: true, icon: '💌', add: i18n('＋ Glisser ce mot dans la boîte'),
        intro: `<p class="h-l21-note">${esc(i18n('Les mots doux pour les aînés, gardés sur cet ordinateur. Ils ne sont pas montrés en mode consultation.'))}</p>`,
        fields: [{n: 'to', l: i18n('Pour'), req: true, max: 50, ph: i18n('Mamie Jeanne')}, {n: 'from', l: i18n('De la part de'), max: 50}, {n: 'text', l: i18n('Le mot doux'), t: 'area', req: true, max: 300, ph: i18n('Merci pour tes crêpes du dimanche !')}],
        title: d => `${d.to} — ${d.text}`, body: 'text', empty: i18n('La boîte est vide pour l’instant.'),
        item: x => `💌 <b>${esc(x.data?.to)}</b> : « ${esc(x.data?.text)} »${x.data?.from ? ` — <small>${esc(x.data.from)}</small>` : ''}`,
        print: items => H().print(i18n('Les mots doux'), Q().sheet(items.map(x => (X, Y) => `<rect x="${X}" y="${Y}" width="90" height="60" fill="#fff8f8" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1.2"/>${Q().motif('coeur', X + 8, Y + 8, 5, '#e57373')}<text x="${X + 16}" y="${Y + 10}" font-size="4.4" font-weight="700">${H().x(i18n('Pour {name}', {name: x.data?.to || ''}))}</text>
            ${H().lines(X + 6, Y + 22, H().wrap(`« ${x.data?.text || ''} »`, 40).slice(0, 5), 3.8, 1.3, 'font-style="italic"')}${x.data?.from ? `<text x="${X + 84}" y="${Y + 55}" text-anchor="end" font-size="3.4">${H().x(x.data.from)}</text>` : ''}`), 2, 4, 90, 60, {gap: 6}))})});

    /* ═════════ 🎉 42. La carte d'anniversaire animée ═════════ */
    /** une carte 600 × 400 en SVG animé (SMIL : ballons, confettis, le prénom qui apparaît) : le fichier s'ouvre dans un navigateur */
    D.birthdaySvg = ({name, age, msg, from, col = '#b3261e', light = '#fbe9e7'}) => { const R = ext.tresors.T.rng(String(name).length * 7 + 3), x = H().x;
        let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 400" width="600" height="400" font-family="Georgia,serif"><rect width="600" height="400" fill="${light}"/><rect x="10" y="10" width="580" height="380" fill="none" stroke="${col}" stroke-width="4"/>`;
        for (let k = 0; k < 7; k++) { const bx = 50 + k * 85, c = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa', '#fb8c00', '#00acc1'][k], dur = 6 + R() * 4;
            s += `<g><ellipse cx="${bx}" cy="460" rx="22" ry="28" fill="${c}"/><path d="M${bx},488 q6,20 -4,40" stroke="#555" fill="none"/><animateTransform attributeName="transform" type="translate" from="0 0" to="0 -560" dur="${dur.toFixed(1)}s" begin="${(R() * 3).toFixed(1)}s" repeatCount="indefinite"/></g>`; }
        for (let k = 0; k < 40; k++) { const cx = Math.round(R() * 600), c = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'][k % 5];
            s += `<rect x="${cx}" y="-10" width="6" height="10" fill="${c}"><animate attributeName="y" from="-10" to="410" dur="${(3 + R() * 4).toFixed(1)}s" begin="${(R() * 4).toFixed(1)}s" repeatCount="indefinite"/></rect>`; }
        s += `<text x="300" y="120" text-anchor="middle" font-size="46" font-weight="700" fill="${col}" opacity="0">${x(ext.L21q.i18n('Joyeux anniversaire'))}<animate attributeName="opacity" from="0" to="1" dur="1.2s" fill="freeze"/></text>
            <text x="300" y="200" text-anchor="middle" font-size="64" font-style="italic" fill="#111" opacity="0">${x(name)}<animate attributeName="opacity" from="0" to="1" begin="1s" dur="1.2s" fill="freeze"/><animateTransform attributeName="transform" type="scale" values="1;1.04;1" dur="2s" begin="2.2s" repeatCount="indefinite" additive="sum"/></text>
            ${age ? `<text x="300" y="262" text-anchor="middle" font-size="34" fill="${col}" opacity="0">${x(ext.L21q.i18n('{n} ans !', {n: String(age)}))}<animate attributeName="opacity" from="0" to="1" begin="2s" dur="1s" fill="freeze"/></text>` : ''}
            <text x="300" y="315" text-anchor="middle" font-size="20" fill="#333">${x(msg)}</text><text x="300" y="360" text-anchor="middle" font-size="18" font-style="italic" fill="#555">${x(from)}</text></svg>`;
        return s; };
    async function renderBirthday(host, T) {
        Q().css(); const tr = await T.tree(), fam = Q().fam(T, tr);
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Une carte qui bouge (ballons, confettis), faite ici : « ⤓ Exporter » donne un fichier SVG animé à envoyer, qui s’ouvre dans n’importe quel navigateur. Le prénom tapé n’est gardé nulle part.'))}</p>
            <form class="h-l21-panel h-l21-form h-tr-noprint" data-bd-form onsubmit="return false"><label>${esc(i18n('Pour'))}<input name="name" maxlength="30" value="${esc(i18n('Mamie'))}"></label><label>${esc(i18n('L’âge (facultatif)'))}<input type="number" name="age" min="1" max="120" style="width:5em"></label>
            <label class="h-l21t-wide">${esc(i18n('Le message'))}<input name="msg" maxlength="80" value="${esc(i18n('Toute la famille t’embrasse !'))}"></label><label>${esc(i18n('Signé'))}<input name="from" maxlength="50" value="${esc(i18n('La famille {name}', {name: fam}))}"></label>${Q().palSeg('rouge')}</form>
            <div class="h-l21t-svgbox" data-bd-out></div>`;
        const form = host.querySelector('[data-bd-form]'), out = host.querySelector('[data-bd-out]');
        const svg = () => { const [, col, light] = Q().col(form), el = form.elements; return D.birthdaySvg({name: el.name.value.trim() || i18n('Mamie'), age: Number(el.age.value) || 0, msg: el.msg.value, from: el.from.value, col, light}); };
        const draw = () => { out.innerHTML = svg(); };
        form.addEventListener('input', draw); form.addEventListener('click', e => { const b = e.target.closest('[data-seg] [data-v]'); if (!b) return; b.parentElement.querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw(); });
        draw();
        T.actions(host, {exports: [{icon: '🎞', label: i18n('La carte animée (SVG)'), name: () => `anniversaire-${H().slug(form.elements.name.value)}.svg`, make: () => svg(), media: false}, {icon: '🖼', label: i18n('Image PNG (sans animation)'), name: 'anniversaire.png', make: () => T.svgPng(svg().replace(/opacity="0"/g, 'opacity="1"'), 1800)}],
            print: {attrs: 'data-l21-print', run: () => H().print(i18n('Joyeux anniversaire'), [H().a4(`<image href="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg().replace(/opacity="0"/g, 'opacity="1"').replace(/<animate[^>]*\/>|<animateTransform[^>]*\/>/g, ''))}" x="0" y="0" width="297" height="198"/>`, true)], true)}});
    }
    F.push({key: 'carte-anniv-animee', group: 'creer', icon: '🎉', title: 'La carte d’anniversaire animée', desc: 'Une carte qui bouge, avec des ballons qui montent et des confettis : le prénom, l’âge, ton message. À envoyer en fichier SVG animé, fait sur l’ordinateur.', render: renderBirthday});

    /* ═════════ 💰 43. Le juste prix d'autrefois ═════════ */
    const PGOODS = ['pain', 'ble', 'beurre', 'oeufs', 'vin', 'sel', 'sucre', 'boeuf', 'lait', 'fromage', 'chandelles', 'savon'];
    const near5 = (pts, y) => { let best = null; for (const [yy, v] of pts || []) { const d = Math.abs(yy - y); if (d <= 5 && (!best || d < Math.abs(best.y - y))) best = {y: yy, v}; } return best; };
    const interp = (rows, y) => { if (y <= rows[0][0]) return rows[0][1]; for (let k = 1; k < rows.length; k++) if (y <= rows[k][0]) { const [a, va] = rows[k - 1], [b, vb] = rows[k]; return va + (vb - va) * (y - a) / (b - a); } return rows.at(-1)[1]; };
    D.money = (v, y) => window.LCNDA_AUTREFOIS?.worth?.({ok: true, kind: 'plain', value: v}, y)?.nativeText || nf(v, 2);
    /** les questions : un prix connu l'année de naissance (ou des 25 ans) d'un ancêtre → [{y, p, good, unit, v, text, src, url, lic, licUrl, approx}] */
    D.prices = async (T, tr) => {
        const P = await L().data('prix-europe.json'), AF = window.LCNDA_AUTREFOIS, paris = P?.c?.Paris, out = [], seen = new Set();
        players(tr).filter(p => p.by).forEach(p => { [p.by, p.by + 25].forEach(y => { if (paris && y <= 1870) { const rate = (paris.m || []).map(m => near5(m.g, y)).find(Boolean); if (!rate) return;
            PGOODS.forEach(g => { const pr = near5(paris.g?.[g], y); if (!pr || seen.has(`${g}${pr.y}`)) return; seen.add(`${g}${pr.y}`); const v = pr.v / rate.v; out.push({y: pr.y, p, good: P.goods[g].n, unit: P.goods[g].u, v, text: D.money(v, pr.y), src: `${P.src} — Paris`, url: P.url, lic: P.licence, licUrl: P.licence_url}); }); }
            else if (AF?.BREAD && y >= 1600 && y <= 2025 && !seen.has(`pain${y}`)) { seen.add(`pain${y}`); const v = interp(AF.BREAD, y); out.push({y, p, good: i18n('pain ordinaire'), unit: 'kg', v, text: D.money(v, y), src: i18n('ordre de grandeur du 🪙 Convertisseur d’autrefois (INSEE après 1901)'), url: AF.SOURCE_URL, approx: true}); } }); });
        return out; };
    D.question = (q, R = Math.random) => { const fs = Q().shuffle([0.35, 0.5, 2, 3, 5], R).slice(0, 2), texts = new Set([q.text]), opts = [{t: q.text, ok: true}];
        fs.forEach(f => { const t = D.money(q.v * f, q.y); if (!texts.has(t)) { texts.add(t); opts.push({t, ok: false}); } }); return Q().shuffle(opts, R); };
    const unitQ = (q, y) => (q.unit === 'kg' ? i18n('En {y}, à Paris : combien coûtait un kilo de {good} ?', {y, good: q.good}) : q.unit === 'L' ? i18n('En {y}, à Paris : combien coûtait un litre de {good} ?', {y, good: q.good}) : i18n('En {y}, à Paris : combien coûtait un {good} (à la pièce) ?', {y, good: q.good}));
    async function renderPrice(host, T) {
        Q().css(); const tr = await T.tree(), all = await D.prices(T, tr);
        if (!all.length) { host.innerHTML = T.empty(i18n('Aucun prix connu pour les années des ancêtres dans les données de l’app.'), {icon: '💰', hint: i18n('Les prix d’Allen et Unger pour Paris vont de 1431 à 1870 ; le prix du pain du Convertisseur d’autrefois, de 1600 à 2025.')}); return; }
        let qs = [], k = 0, score = 0, ans = null;
        const start = () => { qs = Q().shuffle(all).slice(0, 8).map(q => ({...q, opts: D.question(q)})); k = 0; score = 0; ans = null; draw(); };
        const draw = () => { const q = qs[k];
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les vrais prix d’autrefois, à l’année de naissance d’un ancêtre (ou de ses 25 ans). Chaque prix dit sa source ↗ ; avant 1901, c’est un ordre de grandeur.'))}</p>
                ${!q ? `<div class="h-l21t-play" data-jp-end><p class="h-l21t-q">${esc(i18n('Fini ! {s} bonnes réponses sur {n}.', {s: String(score), n: String(qs.length)}))}</p><button type="button" class="button" data-jp-new>${esc(i18n('🔄 Une autre partie'))}</button></div>`
                : `<div class="h-l21t-play" data-jp><div class="h-l21t-score"><span>${esc(i18n('Question {k} sur {n}', {k: String(k + 1), n: String(qs.length)}))}</span><span>${esc(i18n('Score : {s}', {s: String(score)}))}</span></div>
                    <p class="h-l21t-q">${esc(unitQ(q, String(q.y)))}</p><p>${esc(q.p.by && q.y >= q.p.by ? i18n('{name} avait alors {n} ans.', {name: T.name(q.p), n: String(q.y - q.p.by)}) : i18n('L’année de {name}.', {name: T.name(q.p)}))}</p>
                    <div class="h-l21t-btns">${q.opts.map((o, i) => `<button type="button" class="button ${ans ? (o.ok ? '' : 'secondary') : 'secondary'}" data-jp-a="${i}" ${ans ? 'disabled' : ''}>${esc(o.t)}</button>`).join('')}</div>
                    ${ans ? `<p class="${ans.good ? 'h-l21t-ok' : 'h-l21t-ko'}" data-jp-fb>${esc(ans.good ? i18n('Bien vu !') : i18n('Raté… c’était {t}.', {t: q.text}))}</p><p class="h-l21-note" data-jp-src>${esc(i18n('Source :'))} ${q.url ? H().src(q.url, q.src) : esc(q.src)}${q.lic ? ` · ${H().src(q.licUrl, q.lic)}` : ''}</p><button type="button" class="button" data-jp-next>${esc(i18n('Suivant →'))}</button>` : ''}</div>`}`; };
        host.addEventListener('click', e => { if (e.target.closest('[data-jp-new]')) return start(); if (e.target.closest('[data-jp-next]')) { k++; ans = null; return draw(); }
            const a = e.target.closest('[data-jp-a]'); if (!a || ans) return; const good = qs[k].opts[Number(a.dataset.jpA)].ok; if (good) score++; ans = {good}; draw(); });
        start();
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les questions et les réponses, pour jouer à voix haute'), run: () => { const list = Q().shuffle(all).slice(0, 15).map(q => ({...q, opts: D.question(q)}));
            H().print(i18n('Le juste prix d’autrefois'), [...L().textPages(i18n('Le juste prix d’autrefois'), list.map((q, i) => `${i + 1}. ${unitQ(q, String(q.y))}   ${q.opts.map((o, j) => `${'ABC'[j]}) ${o.t}`).join('   ')}`), {size: 4.6}),
                ...L().textPages(i18n('Les réponses'), list.map((q, i) => `${i + 1}. ${q.text} — ${q.src}${q.url ? ` (${q.url})` : ''}${q.lic ? ` · ${q.lic}` : ''}`), {size: 3.8})]); }}});
    }
    F.push({key: 'juste-prix', group: 'jouer', icon: '💰', title: 'Le juste prix d’autrefois', desc: 'Combien coûtait un kilo de pain l’année de naissance de Pierre ? Trois prix, un seul est le bon : les vrais prix d’autrefois, chacun avec sa source.', render: renderPrice});
    ext.tresorRelated['juste-prix'] = [[i18n('🧺 Le prix des choses'), () => ext.tresors.open('prix-des-choses')]];

    /* ═════════ 🧹 44. Le tirage au sort des corvées ═════════ */
    const CHORES = [N('Mettre la table'), N('Débarrasser'), N('Faire la vaisselle'), N('Essuyer la vaisselle'), N('Aller chercher le pain'), N('Ranger les chaises'), N('Passer le balai'), N('Servir l’apéritif'), N('Sortir les poubelles'), N('Faire le café')];
    /** chaque corvée à quelqu'un, à tour de rôle (personne n'en a deux de plus qu'un autre) → [[corvée, prénom]] */
    D.chores = (names, chores, R = Math.random) => { if (!names.length || !chores.length) return []; const n = Q().shuffle(names, R); return Q().shuffle(chores, R).map((c, i) => [c, n[i % n.length]]); };
    async function renderChores(host, T) {
        Q().css(); let res = [];
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Écris les prénoms et les corvées, puis tire au sort : chacun a sa part, à tour de rôle. Rien n’est gardé.'))}</p>
            <form class="h-l21-panel h-l21-form" data-ch-form onsubmit="return false"><label class="h-l21t-wide">${esc(i18n('Les prénoms (un par ligne)'))}<textarea name="names" rows="4" maxlength="1200" placeholder="Paul&#10;Lucie&#10;Nina"></textarea></label>
            <label class="h-l21t-wide">${esc(i18n('Les corvées (une par ligne)'))}<textarea name="chores" rows="5" maxlength="1500">${esc(CHORES.map(c => i18n(c)).join('\n'))}</textarea></label><button type="button" class="button" data-ch-go>${esc(i18n('🎲 Tirer au sort'))}</button></form><div data-ch-out></div>`;
        const form = host.querySelector('[data-ch-form]'), out = host.querySelector('[data-ch-out]');
        host.addEventListener('click', e => { if (!e.target.closest('[data-ch-go]')) return; const names = Q().lines(form.elements.names.value), chores = Q().lines(form.elements.chores.value);
            if (!names.length) return T.fail(form.elements.names, i18n('Écris au moins un prénom.')); res = D.chores(names, chores);
            out.innerHTML = `<table class="h-l21-table" data-ch-list><tbody>${res.map(([c, n]) => `<tr><td>${esc(c)}</td><td><b>${esc(n)}</b></td></tr>`).join('')}</tbody></table>`; });
        T.actions(host, {print: {attrs: 'data-l21-print', run: () => { if (!res.length) return T.toast(i18n('Tire d’abord au sort.'), 'error'); H().print(i18n('Les corvées de la cousinade'), L().textPages(i18n('Les corvées de la cousinade'), res.map(([c, n]) => `☐ ${c} : ${n}`), {size: 6})); }}});
    }
    F.push({key: 'tirage-corvees', group: 'jouer', icon: '🧹', title: 'Le tirage au sort des corvées', desc: 'La vaisselle, le pain, les chaises : écris les prénoms et les corvées, et le hasard répartit, à tour de rôle. Une feuille à afficher dans la cuisine ; rien n’est gardé.', render: renderChores});

    /* ═════════ 📸 45. Le gabarit de la photo de groupe par génération ═════════ */
    const ROWS = [['g1', N('Les aînés (assis devant)'), 3], ['g2', N('Leurs enfants (debout, au milieu)'), 6], ['g3', N('Les petits-enfants (debout derrière, sur un banc)'), 8], ['g4', N('Les tout-petits (assis par terre, devant)'), 4]];
    async function renderGroupPhoto(host, T) {
        Q().css(); await T.tree();
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Le plan de la photo de groupe : une rangée par génération, les aînés assis au centre. Écris un nombre, ou les prénoms (un par ligne) : rien n’est gardé.'))}</p>`,
            controls: ROWS.map(([k, l, n]) => `<label class="h-l21t-wide">${esc(i18n(l))}<textarea name="${k}" rows="2" maxlength="600">${n}</textarea></label>`).join(''),
            draw: form => { const rows = ROWS.map(([k, l]) => { const v = form.elements[k].value.trim(), names = /^\d+$/.test(v) ? Array.from({length: Math.min(30, Number(v))}, () => '') : Q().lines(v, 30); return {l: i18n(l), names}; });
                const order = [rows[2], rows[1], rows[0], rows[3]], ys = [48, 82, 116, 150], total = rows.reduce((s, r) => s + r.names.length, 0); if (!total) return null; let n = 0, legend = [];
                let s = `<text x="148.5" y="16" text-anchor="middle" font-size="8" font-weight="700">${H().x(i18n('Le plan de la photo de groupe'))}</text><text x="148.5" y="24" text-anchor="middle" font-size="4" fill="#555">${H().x(i18n('{n} personnes · le photographe est ici, en face', {n: String(total)}))}</text><rect x="128.5" y="188" width="40" height="12" fill="#eee" stroke="#111" stroke-width="0.4"/><text x="148.5" y="196" text-anchor="middle" font-size="5">📷</text>`;
                order.forEach((r, i) => { const m = r.names.length; if (!m) return; const w = Math.min(24, 250 / m), x0 = 148.5 - m * w / 2, rad = Math.min(9, w * 0.42); s += `<text x="12" y="${ys[i] + 2}" font-size="3.4" fill="#1f4e9a">${H().x(Q().fit(r.l, 60, 3.4))}</text>`;
                    r.names.forEach((nm, j) => { n++; const cx = x0 + (j + 0.5) * w; s += `<circle cx="${H().r(cx)}" cy="${ys[i]}" r="${H().r(rad)}" fill="${['#e3f2fd', '#e8f5e9', '#fff3e0', '#fce4ec'][i]}" stroke="#111" stroke-width="0.5"/><text x="${H().r(cx)}" y="${ys[i] + 1.5}" text-anchor="middle" font-size="${H().r(Math.min(4.6, rad * 0.6))}" font-weight="700">${n}</text>${nm ? `<text x="${H().r(cx)}" y="${H().r(ys[i] + rad + 3.5)}" text-anchor="middle" font-size="2.6">${H().x(Q().fit(nm, w, 2.6))}</text>` : ''}`; if (nm) legend.push(`${n}. ${nm}`); }); });
                s += H().lines(12, 168, H().wrap(i18n('Conseils : l’appareil sur un pied, le retardateur, la lumière dans le dos du photographe ; les plus grands sur les côtés de la dernière rangée ; une photo de chaque génération seule, puis tous ensemble.'), 140), 3.4, 1.35, 'fill="#333"');
                return {pages: [H().a4(s, true), ...(legend.length ? L().textPages(i18n('Qui est où ?'), legend, {size: 4.6}) : [])], land: true, title: i18n('Le plan de la photo de groupe'), name: 'photo-de-groupe'}; }});
    }
    F.push({key: 'gabarit-photo', group: 'creer', icon: '📸', title: 'Le gabarit de la photo de groupe par génération', desc: 'Le plan de la grande photo de la cousinade : une rangée par génération (les aînés assis devant, les tout-petits par terre), chaque place numérotée, et des conseils.', render: renderGroupPhoto});

    /* ═════════ 🏅 46. Les trophées rigolos ═════════ */
    const TROPHIES = [N('Le plus long voyage pour venir'), N('Le plus beau rire'), N('Le roi ou la reine de la sieste'), N('Le meilleur conteur d’histoires de famille'), N('Le champion de la pétanque'), N('Le plus gourmand du dessert'), N('Le meilleur photographe'), N('La meilleure mémoire des prénoms')];
    async function renderTrophies(host, T) {
        if (ext.L31?.tabs && !host.dataset.l31Sub) return ext.L31.tabs(host, T, 'trophees', [['diplomes', i18n('Diplômes et médailles'), h => renderTrophies(h, T)], ['remise', i18n('La remise des prix'), h => ext.L31.awards(h, T)]]); // 🏆 lot 31 : l'onglet de la remise des prix
        Q().css(); await T.tree(); const def = TROPHIES.map(x => `${i18n(x)} = `).join('\n');
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une ligne par trophée : « le trophée = le prénom ». Deux diplômes par feuille, avec une médaille à découper. Rien n’est gardé.'))}</p>`,
            controls: `<label class="h-l21t-wide">${esc(i18n('Les trophées'))}<textarea name="list" rows="6" maxlength="2000">${esc(def)}</textarea></label><label>${esc(i18n('L’événement'))}<input name="ev" maxlength="50" value="${esc(i18n('La cousinade {y}', {y: String(new Date().getFullYear())}))}"></label>${Q().palSeg('or')}`,
            draw: form => { const [, c, light] = Q().col(form), rows = Q().lines(form.elements.list.value, 40).map(l => { const [t, ...w] = l.split('='); return {t: t.trim(), w: w.join('=').trim()}; }).filter(r => r.t); if (!rows.length) return null;
                const one = r => (x, y) => `<g data-trophy="1"><rect x="${x}" y="${y}" width="190" height="130" fill="${light}" stroke="${c}" stroke-width="1.2"/><rect x="${x + 4}" y="${y + 4}" width="182" height="122" fill="none" stroke="${c}" stroke-width="0.4"/><circle cx="${x + 30}" cy="${y + 52}" r="18" fill="${c}" stroke="#111" stroke-width="0.5"/><circle cx="${x + 30}" cy="${y + 52}" r="13" fill="#fff8e1" stroke="#111" stroke-width="0.4"/><text x="${x + 30}" y="${y + 57}" text-anchor="middle" font-size="12">🏅</text><path d="M${x + 22},${y + 28} l-6,-20 h10 l4,14 M${x + 38},${y + 28} l6,-20 h-10 l-4,14" fill="${c}" stroke="#111" stroke-width="0.4"/>
                    <text x="${x + 115}" y="${y + 28}" text-anchor="middle" font-size="9" font-weight="800" fill="${c}">${H().x(i18n('Trophée'))}</text>${H().lines(x + 115, y + 44, H().wrap(r.t, 34).slice(0, 2), 6, 1.25, 'text-anchor="middle" font-style="italic"')}<text x="${x + 115}" y="${y + 80}" text-anchor="middle" font-size="4">${H().x(i18n('décerné à'))}</text>
                    <text x="${x + 115}" y="${y + 95}" text-anchor="middle" font-size="11" font-weight="700">${H().x(r.w || '______________')}</text><text x="${x + 115}" y="${y + 115}" text-anchor="middle" font-size="4" fill="#555">${H().x(form.elements.ev.value)}</text></g>`;
                return {pages: Q().sheet(rows.map(one), 1, 2, 190, 130, {gap: 10}), title: i18n('Les trophées rigolos'), name: 'trophees'}; }});
    }
    F.push({key: 'trophees', group: 'creer', icon: '🏅', title: 'Les trophées rigolos de la cousinade', desc: 'Le plus long voyage pour venir, le plus beau rire, le roi de la sieste : des diplômes et des médailles à remettre à la fin de la journée. Les prénoms ne sont gardés nulle part.', render: renderTrophies});

    /* ═════════ ✍️ 47. La chasse aux autographes ═════════ */
    D.autographs = (T, tr, R = Math.random) => { const lin = H().lineage(T, tr, 4), pp = players(tr), out = [];
        lin.filter(x => x.gen >= 2 && H().play(x.p)).slice(0, 4).forEach(x => out.push(i18n('Un descendant ou une descendante de {name}', {name: T.name(x.p)})));
        Q().shuffle([...new Set(pp.map(p => T.place(tr, p.bplace)).filter(Boolean))], R).slice(0, 3).forEach(pl => out.push(i18n('Quelqu’un dont un ancêtre est né à {place}', {place: pl})));
        const firsts = [...new Set(pp.map(Q().first).filter(Boolean))]; if (firsts.length) out.push(i18n('Quelqu’un qui porte le prénom d’un ancêtre ({list}…)', {list: Q().shuffle(firsts, R).slice(0, 4).join(', ')}));
        Q().shuffle([...new Set(pp.map(p => p.occ).filter(Boolean))], R).slice(0, 2).forEach(o => out.push(i18n('Quelqu’un qui sait ce que faisait un ou une {occ}', {occ: o})));
        out.push(i18n('Le plus jeune ou la plus jeune de la cousinade'), i18n('La personne venue de plus loin'), i18n('Quelqu’un qui a gardé une très vieille photo'), i18n('Quelqu’un qui connaît une chanson d’autrefois'), i18n('Quelqu’un qui est né le même mois que toi'));
        return out.slice(0, 15); };
    async function renderAutographs(host, T) {
        Q().css(); const tr = await T.tree();
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une feuille par joueur : trouve à la cousinade quelqu’un qui correspond à chaque case, et fais-le signer. Les cases viennent de l’arbre (les branches, les villages, les prénoms, les métiers).'))}</p>`,
            controls: `<label>${esc(i18n('Le tirage'))}<input type="number" name="seed" min="1" max="9999" value="1" style="width:80px"></label>`,
            draw: form => { const list = D.autographs(T, tr, T.rng(Number(form.elements.seed.value) || 1));
                let s = `<text x="105" y="18" text-anchor="middle" font-size="9" font-weight="700">${H().x(i18n('La chasse aux autographes'))}</text><text x="105" y="26" text-anchor="middle" font-size="4">${H().x(i18n('Mon prénom : ____________________'))}</text>`;
                list.forEach((t, i) => { const x = 12 + (i % 3) * 63, y = 32 + Math.floor(i / 3) * 51; s += `<g data-autograph="${i}"><rect x="${x}" y="${y}" width="60" height="48" fill="#fff" stroke="#111" stroke-width="0.5"/>${H().lines(x + 30, y + 7, H().wrap(t, 26).slice(0, 4), 3.2, 1.25, 'text-anchor="middle" font-weight="700"')}<line x1="${x + 5}" y1="${y + 41}" x2="${x + 55}" y2="${y + 41}" stroke="#999" stroke-width="0.3"/><text x="${x + 30}" y="${y + 45.5}" text-anchor="middle" font-size="2.4" fill="#777">${H().x(i18n('signature'))}</text></g>`; });
                return {pages: [H().a4(s)], title: i18n('La chasse aux autographes'), name: 'chasse-autographes'}; }});
    }
    F.push({key: 'chasse-autographes', group: 'jouer', icon: '✍️', title: 'La chasse aux autographes', desc: 'Une feuille de cases à faire signer à la cousinade : « un descendant de Baptiste MAZAUD », « quelqu’un dont un ancêtre est né à Naves »… tirées de l’arbre.', render: renderAutographs});
})();
