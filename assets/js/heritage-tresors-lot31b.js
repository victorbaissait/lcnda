/**
 * ✨ Trésors — lot 31 « trente-trois de plus » (2/4) : 🧸 pour les petits (aides : ext.L31, heritage-tresors-lot31.js).
 * Ici : 🖼 L'affiche de naissance, 📚 Le livre d'éveil en tissu, 🛣 Le tapis de jeu du village (le plan simplifié de « Qui habitait
 * là ? », jamais un fond de carte), ✈️ Avions et bateaux en papier, 🕺 Le pantin articulé de l'ancêtre (les habits de « Habiller
 * l'ancêtre »), 📒 Le bulletin rigolo de la cousinade (pour rire : aucun en-tête, aucune école) ; et 🎨 le coloriage magique
 * (ext.L31.paintByNumber, pour 🖍️ Le coloriage d'une photo, lot 21 bis).
 * Ce qui concerne un enfant vivant (prénom, date, poids) est tapé à la main et n'est jamais gardé (data-nosave) ; les photos de
 * vivants ne viennent que de cet ordinateur (jamais du site) et ne sont pas gardées.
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

    /* ═════════ 🖼 11. L'affiche de naissance ═════════ */
    /** l'âge de la Lune (0 nouvelle … 14,8 pleine … 29,5) → l'emoji et son nom */
    Z.moon = d => { const age = (((d.getTime() / 86400000 - 10.17) % 29.530589) + 29.530589) % 29.530589, k = Math.round(age / 29.530589 * 8) % 8;
        return {ic: ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'][k], l: i18n([N('nouvelle lune'), N('premier croissant'), N('premier quartier'), N('lune gibbeuse croissante'), N('pleine lune'), N('lune gibbeuse décroissante'), N('dernier quartier'), N('dernier croissant')][k])}; };
    const STYLES = {aquarelle: {bg: '#fdf6ee', ink: '#3b5b7a'}, typo: {bg: '#ffffff', ink: '#111111'}, herbier: {bg: '#f7f3e6', ink: '#3d5a2a'}};
    async function renderBirth(host, T) {
        css(); const tr = await T.tree(), ro = Z.kiosk(), st = T.start(tr), who = tr.people.filter(p => !p.priv && (ro ? H().safe(p) : true));
        Z.creation(host, T, {key: 'affiche-naissance', noMedia: true, intro: `<p class="h-l21-note">${esc(i18n('Prénom, date, heure, poids, taille, et en bas les prénoms des ancêtres qui l’attendaient. Le prénom et les mesures sont tapés ici et ne sont gardés nulle part.'))}</p>`,
            controls: `${ro ? '' : `<label>${esc(i18n('Le prénom'))}<input name="prenom" maxlength="30" data-nosave autocomplete="off" placeholder="Nina"></label><label>${esc(i18n('Le'))}<input type="date" name="date" data-nosave></label><label>${esc(i18n('À'))}<input data-ui-time name="time" data-nosave></label>
                <label>${esc(i18n('Le poids'))}<input name="poids" maxlength="10" data-nosave placeholder="3,2 kg"></label><label>${esc(i18n('La taille'))}<input name="taille" maxlength="10" data-nosave placeholder="49 cm"></label>`}
                <label>${esc(i18n('Les ancêtres de'))}<select name="who">${H().personOptions(T, who, st?.id)}</select></label>
                <div><span class="pk-lab">${esc(i18n('Le style'))}</span>${H().seg('style', [['aquarelle', i18n('Aquarelle')], ['typo', i18n('Typographie')], ['herbier', i18n('Herbier')]], 'aquarelle')}</div>
                <label class="checkbox-line"><input type="checkbox" name="moon"> ${esc(i18n('Ajouter le jour de la semaine et la Lune'))}</label>${Z.colorSlot('ink', i18n('La couleur'), '#3b5b7a')}`,
            draw: form => { const e = form.elements, sty = H().segVal(form, 'style') || 'aquarelle', S = STYLES[sty], ink = Z.color(form, 'ink', S.ink), nm = Z.clean(e.prenom?.value, 30) || i18n('Le prénom'), d = e.date?.value ? new Date(e.date.value + 'T12:00:00') : null;
                const p = tr.byId.get(Number(e.who.value)) || st, anc = p ? [p, ...T.ancestors(tr, p.id, 4).map(a => tr.byId.get(a.id))].filter(q => q && Z.dead(q)) : [], firsts = [...new Set(anc.map(Z.first).filter(Boolean))].slice(0, 14);
                const when = d ? (window.LCNDA_I18N?.fmtDate ? window.LCNDA_I18N.fmtDate(d, {day: 'numeric', month: 'long', year: 'numeric'}) : d.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric'})) : '';
                let s = `<rect width="210" height="297" fill="${S.bg}"/>`;
                if (sty === 'aquarelle') s += [[40, 50, 38, '#cfe3f3'], [170, 70, 30, '#f6d5cf'], [60, 250, 34, '#dcebd2'], [160, 240, 40, '#f3e3c3']].map(([cx, cy, rr, c]) => `<circle cx="${cx}" cy="${cy}" r="${rr}" fill="${c}" opacity="0.7"/>`).join('');
                if (sty === 'herbier') s += [[24, 40], [186, 60], [30, 260], [180, 250]].map(([cx, cy], i) => `<g transform="translate(${cx} ${cy}) rotate(${i * 70})"><path d="M0,0 C6,-14 6,-26 0,-40" fill="none" stroke="${ink}" stroke-width="0.8"/>${[0, 1, 2, 3].map(k => `<ellipse cx="${k % 2 ? 5 : -5}" cy="${-8 - k * 8}" rx="5" ry="2.4" fill="${ink}" opacity="0.6" transform="rotate(${k % 2 ? -30 : 30} ${k % 2 ? 5 : -5} ${-8 - k * 8})"/>`).join('')}</g>`).join('');
                if (sty === 'typo') s += `<rect x="12" y="12" width="186" height="273" fill="none" stroke="${ink}" stroke-width="1.6"/>`;
                s += `<text x="105" y="112" text-anchor="middle" font-size="${nm.length > 10 ? 26 : 36}" font-weight="700" fill="${ink}" font-style="${sty === 'typo' ? 'normal' : 'italic'}">${x(nm)}</text>`;
                if (when) s += `<text x="105" y="132" text-anchor="middle" font-size="8">${x(i18n('né(e) le {date}', {date: when}))}${e.time?.value ? x(' · ' + i18n('à {t}', {t: e.time.value.replace(':', ' h ')})) : ''}</text>`;
                const mes = [Z.clean(e.poids?.value, 10), Z.clean(e.taille?.value, 10)].filter(Boolean).join(' · '); if (mes) s += `<text x="105" y="146" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${x(mes)}</text>`;
                if (d && e.moon.checked) { const m = Z.moon(d), wd = d.toLocaleDateString(window.LCNDA_I18N?.locale?.() || 'fr-FR', {weekday: 'long'}); s += `<text x="105" y="160" text-anchor="middle" font-size="5.4">${x(i18n('un {day}, {moon}', {day: wd, moon: m.l}))} ${m.ic}</text>`; }
                if (firsts.length) { s += `<line x1="60" y1="200" x2="150" y2="200" stroke="${ink}" stroke-width="0.4"/>` + H().lines(105, 212, H().wrap(i18n('Continue l’histoire de {list}…', {list: firsts.join(', ')}), 52).slice(0, 4), 5.2, 1.35, 'text-anchor="middle" font-style="italic"'); }
                return {pages: [H().a4(s)], title: i18n('L’affiche de naissance'), name: 'affiche-naissance'}; }});
    }
    F.push({key: 'affiche-naissance', group: 'memoire', icon: '🖼', title: 'L’affiche de naissance', desc: 'Prénom, date, heure, poids, taille, et en bas les prénoms des ancêtres qui l’attendaient. Rien n’est gardé.', render: renderBirth});
    ext.tresorRelated['affiche-naissance'] = [[i18n('🍼 Le jour de ta naissance'), () => ext.tresors.open('jour-naissance')], [i18n('🌌 Le ciel de naissance'), () => ext.tresors.open('ciel')]];

    /* ═════════ 📚 12. Le livre d'éveil en tissu ═════════ */
    const CLOTH = [['maison', N('la maison de famille')], ['p1', N('Mamie')], ['p2', N('Papi')], ['chien', N('le chien')], ['village', N('le village')], ['vaches', N('les vaches de la ferme')], ['coucou', N('coucou !')], ['amour', N('je t’aime')]];
    const pic = (k, S) => { const s = S / 150, g = (d, f = '#111') => `<path d="${d}" fill="${f}" transform="scale(${s})"/>`;
        if (k === 'maison') return g('M25 80 L75 35 L125 80 Z', '#c0392b') + g('M35 80 H115 V130 H35 Z', '#111') + g('M65 100 H85 V130 H65 Z', '#ffffff') + g('M45 90 H60 V105 H45 Z M90 90 H105 V105 H90 Z', '#f2c94c');
        if (k === 'chien') return g('M30 100 Q30 70 60 72 L95 72 Q110 60 120 70 L128 90 Q118 98 108 92 L105 120 H92 L90 100 H58 L55 120 H42 L40 100 Z', '#111') + g('M112 70 L118 50 L126 68 Z', '#111') + `<circle cx="${118 * s}" cy="${80 * s}" r="${3 * s}" fill="#fff"/>`;
        if (k === 'village') return g('M15 120 H135 V130 H15 Z', '#111') + g('M25 120 V80 L45 62 L65 80 V120 Z M75 120 V70 L95 50 L115 70 V120 Z', '#111') + g('M35 95 H45 V105 H35 Z M85 85 H95 V95 H85 Z M100 85 H108 V95 H100 Z', '#f2c94c') + g('M118 120 V96 Q128 70 138 96 V120 Z', '#2e7d32');
        if (k === 'vaches') return g('M25 70 H105 Q118 70 118 85 V105 H25 Z', '#ffffff') + `<g transform="scale(${s})" fill="#111"><path d="M40 70 Q55 85 48 105 H30 V70 Z M80 72 Q95 80 88 100 Q75 98 72 82 Z"/><rect x="30" y="105" width="8" height="22"/><rect x="95" y="105" width="8" height="22"/><circle cx="120" cy="82" r="14"/></g><path d="M25 70 H105 Q118 70 118 85 V105 H25 Z" fill="none" stroke="#111" stroke-width="${3 * s}" transform="scale(${s})"/>`;
        if (k === 'coucou') return `<circle cx="${75 * s}" cy="${70 * s}" r="${45 * s}" fill="#d0d6dc" stroke="#111" stroke-width="${4 * s}"/><text x="${75 * s}" y="${74 * s}" text-anchor="middle" font-size="${7 * s}">${x(i18n('miroir en tissu à coudre'))}</text>`;
        if (k === 'amour') return g('M75 125 C20 90 20 40 52 40 C66 40 75 52 75 60 C75 52 84 40 98 40 C130 40 130 90 75 125 Z', '#c0392b');
        return ''; };
    async function renderCloth(host, T) {
        css(); const tr = await T.tree(), ro = Z.kiosk(), faces = Z.deadList(tr).filter(p => p.portrait), photos = {};
        let c = null; c = Z.creation(host, T, {key: 'livre-tissu', noMedia: true, intro: `<p class="h-l21-note">${esc(i18n('Des pages carrées (15 × 15 cm) très contrastées, à imprimer sur papier transfert et à repasser sur du tissu. Les photos de vivants (grands-parents) ne viennent que de cet ordinateur, jamais du site, et ne sont pas gardées. Fais d’abord une feuille d’essai sur papier ordinaire.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le papier'))}</span>${H().seg('paper', [['clair', i18n('Transfert tissu clair')], ['fonce', i18n('Transfert tissu foncé (pas de miroir)')], ['essai', i18n('Papier ordinaire (essai)')]], 'clair')}</div>
                <label class="checkbox-line"><input type="checkbox" name="mirror" checked> ${esc(i18n('Imprimer en miroir (papier transfert)'))}</label>
                ${ro ? '' : `<label>${esc(i18n('Le nom de la page 2'))}<input name="n1" maxlength="20" data-nosave placeholder="${esc(i18n('Mamie Rose'))}"></label><label>${esc(i18n('Le nom de la page 3'))}<input name="n2" maxlength="20" data-nosave placeholder="${esc(i18n('Papi Louis'))}"></label>`}
                ${['p1', 'p2'].map((k, i) => `<label>${esc(i18n('La photo de la page {n}', {n: String(i + 2)}))}<select name="${k}"><option value="">${esc(i18n('Sans photo (un dessin)'))}</option>${faces.map(p => `<option value="${p.id}">${esc(T.name(p))}</option>`).join('')}${ro ? '' : `<option value="file">${esc(i18n('— une photo de l’ordinateur (jamais gardée) —'))}</option>`}</select></label>`).join('')}`,
            draw: async form => { const e = form.elements, paper = H().segVal(form, 'paper') || 'clair';
                for (const k of ['p1', 'p2']) if (e[k].value === 'file' && !photos[k]) { photos[k] = await Z.photoFile(); if (!photos[k]) e[k].value = ''; }
                const mirror = paper !== 'essai' && paper !== 'fonce' && e.mirror.checked, S = 150;
                const pages = CLOTH.map(([k, l]) => { const nm = k === 'p1' ? Z.clean(e.n1?.value, 20) || i18n(l) : k === 'p2' ? Z.clean(e.n2?.value, 20) || i18n(l) : i18n(l), ph = e[k]?.value === 'file' ? photos[k] : e[k]?.value ? T.portraitUrl(tr.byId.get(Number(e[k].value))) : '';
                    let inner = `<rect width="${S}" height="${S}" fill="#fff" stroke="#111" stroke-width="1"/>`;
                    inner += ph ? `<image href="${esc(ph)}" x="15" y="12" width="120" height="105" preserveAspectRatio="xMidYMid slice"/><rect x="15" y="12" width="120" height="105" fill="none" stroke="#111" stroke-width="3"/>` : k === 'p1' || k === 'p2' ? `<circle cx="75" cy="55" r="26" fill="#111"/><path d="M30 118 Q30 82 75 82 Q120 82 120 118 Z" fill="#111"/>` : pic(k, S);
                    inner += `<text x="75" y="140" text-anchor="middle" font-size="15" font-weight="800" font-family="system-ui,sans-serif">${x(nm)}</text>`;
                    return H().a4(`<g transform="translate(30 50)${mirror ? ' translate(150 0) scale(-1 1)' : ''}">${inner}</g>${Z.cut(25, 45, 160, 160)}${mirror ? `<text x="105" y="225" text-anchor="middle" font-size="5" font-weight="700" fill="#b3261e">${x(i18n('Imprimé à l’envers : c’est normal (papier transfert).'))}</text>` : ''}${Z.note(i18n('Repasser sur le tissu, coudre les pages carrées dos à dos, ourlet de 1 cm.'), 240)}`); });
                return {pages, title: i18n('Le livre d’éveil en tissu'), name: 'livre-tissu', top: mirror ? `<p class="h-l21-warn" data-lt-warn>${esc(i18n('⚠️ Miroir coché : les pages sont imprimées à l’envers, c’est normal pour le papier transfert. Fais d’abord une feuille d’essai sur papier ordinaire.'))}</p>` : ''}; }});
    }
    F.push({key: 'livre-tissu', group: 'creer', icon: '📚', title: 'Le livre d’éveil en tissu', desc: 'Des pages carrées très contrastées (la maison, mamie, le chien, le village) à imprimer sur papier transfert et à repasser sur du tissu.', render: renderCloth});

    /* ═════════ 🛣 14. Le tapis de jeu du village ═════════ */
    const SPOTS = [['mairie', N('la mairie'), '#1f4e9a'], ['ecole', N('l’école'), '#b7791f'], ['lavoir', N('le lavoir'), '#3b8fb8'], ['place', N('la place'), '#888888'], ['boulangerie', N('la boulangerie'), '#c0392b'], ['ferme', N('la ferme'), '#2e7d32']];
    async function renderMat(host, T) {
        css(); const tr = await T.tree(), L22 = ext.L22;
        const [homes, houses] = await Promise.all([L22?.get ? L22.get(T, 'homes').then(r0 => r0.rows || []).catch(() => []) : [], T.api('houses').then(r0 => r0.items || []).catch(() => [])]);
        let vs = ext.L22bVillages ? ext.L22bVillages(T, tr, homes, houses).filter(v => !v.region) : [];
        const counts = new Map(); Z.deadList(tr).forEach(p => { if (p.bplace) counts.set(p.bplace, (counts.get(p.bplace) || 0) + 1); });
        const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => ({id, name: T.place(tr, id), n, houses: []}));
        top.forEach(t => { if (!vs.some(v => v.id === t.id)) vs.push(t); }); vs = vs.map(v => ({...v, n: counts.get(v.id) || 0}));
        if (!vs.length) vs = [{id: 0, name: i18n('Le village'), houses: [], n: 0}];
        let edit = false, sel = null;
        const surname = Z.branches(T, tr, 1)[0] || '';
        const spotsOf = v => { const saved = Z.pref('tapis-village')['pos' + v.id] || {}, list = SPOTS.map(([k, l, col], i) => ({k, l: k === 'ferme' && surname ? i18n('la ferme {name}', {name: surname}) : i18n(l), col, x: [0.18, 0.5, 0.82, 0.5, 0.25, 0.8][i], y: [0.22, 0.22, 0.75, 0.5, 0.78, 0.25][i]}));
            (v.houses || []).slice(0, 6).forEach((h, i) => list.push({k: 'h' + i, l: h.label, col: '#8d5524', x: [0.12, 0.35, 0.65, 0.88, 0.35, 0.65][i], y: [0.5, 0.62, 0.62, 0.5, 0.38, 0.38][i]}));
            return list.map(s => ({...s, ...(saved[s.k] || {})})); };
        const plan = (v, W, Hh, forPrint) => { const road = Math.max(60, W / 9), spots = spotsOf(v);
            let s = `<rect width="${W}" height="${Hh}" fill="#cfe1b9"/><g fill="#9a9a9a" stroke="#555" stroke-width="2"><rect x="0" y="${r(Hh / 2 - road / 2)}" width="${W}" height="${r(road)}"/><rect x="${r(W / 2 - road / 2)}" y="0" width="${r(road)}" height="${Hh}"/><rect x="${r(W * 0.15)}" y="${r(Hh * 0.12)}" width="${r(W * 0.7)}" height="${r(road * 0.8)}"/><rect x="${r(W * 0.15)}" y="${r(Hh * 0.12)}" width="${r(road * 0.8)}" height="${r(Hh * 0.76)}"/><rect x="${r(W * 0.85 - road * 0.8)}" y="${r(Hh * 0.12)}" width="${r(road * 0.8)}" height="${r(Hh * 0.76)}"/><rect x="${r(W * 0.15)}" y="${r(Hh * 0.88 - road * 0.8)}" width="${r(W * 0.7)}" height="${r(road * 0.8)}"/></g>`;
            s += `<g stroke="#fff" stroke-width="3" stroke-dasharray="18 14"><line x1="0" y1="${r(Hh / 2)}" x2="${W}" y2="${r(Hh / 2)}"/><line x1="${r(W / 2)}" y1="0" x2="${r(W / 2)}" y2="${Hh}"/></g><circle cx="${r(W / 2)}" cy="${r(Hh / 2)}" r="${r(road * 0.9)}" fill="#bdb6a8" stroke="#555" stroke-width="2"/>`;
            spots.forEach(sp => { const cx = sp.x * W, cy = sp.y * Hh, bw = road * 1.3, bh = road * 0.9, lw = Math.max(bw, String(sp.l).slice(0, 22).length * road * 0.13 + road * 0.2);
                s += `<g data-tp-spot="${esc(sp.k)}"${forPrint ? '' : ' style="cursor:pointer"'}><rect x="${r(cx - bw / 2)}" y="${r(cy - bh / 2)}" width="${r(bw)}" height="${r(bh)}" fill="${sp.col}" stroke="#111" stroke-width="2.5"/><path d="M${r(cx - bw / 2 - 6)},${r(cy - bh / 2)} L${r(cx)},${r(cy - bh)} L${r(cx + bw / 2 + 6)},${r(cy - bh / 2)} Z" fill="#7a2f1d" stroke="#111" stroke-width="2"/>
                    <rect x="${r(cx - lw / 2)}" y="${r(cy + bh / 2 + 4)}" width="${r(lw)}" height="${r(road * 0.42)}" fill="#fff" stroke="#111" stroke-width="1.5"/><text x="${r(cx)}" y="${r(cy + bh / 2 + 4 + road * 0.3)}" text-anchor="middle" font-size="${r(road * 0.22)}" font-weight="700" font-family="system-ui,sans-serif">${x(String(sp.l).slice(0, 22))}</text>${sel === sp.k && !forPrint ? `<rect x="${r(cx - bw / 2 - 8)}" y="${r(cy - bh - 8)}" width="${r(bw + 16)}" height="${r(bh * 1.5 + road * 0.5 + 20)}" fill="none" stroke="#2a7de1" stroke-width="6"/>` : ''}</g>`; });
            return s + `<text x="${W - 14}" y="${Hh - 14}" text-anchor="end" font-size="${r(road * 0.25)}" font-family="system-ui,sans-serif" fill="#333">${x(v.name)} · ${x(i18n('plan simplifié'))}</text>`; };
        let c = null; c = Z.creation(host, T, {key: 'tapis-village', intro: `<p class="h-l21-note">${esc(i18n('Les routes du village de la famille, en grand, pour les petites voitures : la place, l’école, la ferme, le lavoir… dessinés simplement d’après le plan du village de « Qui habitait là ? » (aucun fond de carte), imprimés en plusieurs A4.'))}</p>`,
            controls: `<label>${esc(i18n('Le village'))}<select name="v">${vs.map(v => `<option value="${v.id}">${esc(v.n ? i18n('{name} ({n} ancêtres y sont nés)', {name: v.name, n: String(v.n)}) : v.name)}</option>`).join('')}</select></label>
                <div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('size', [['4x3', i18n('4 × 3 feuilles')], ['6x4', i18n('6 × 4 feuilles')]], '4x3')}</div>${Z.ro() ? '' : `<button type="button" class="button secondary" data-tp-edit aria-pressed="false">${esc(i18n('✏ Placer les bâtiments'))}</button>`}`,
            draw: form => { const v = vs.find(q => String(q.id) === form.elements.v.value) || vs[0], [cols, rows] = (H().segVal(form, 'size') || '4x3').split('x').map(Number), {W, H: Hh} = Z.bigSize(cols, rows);
                const inner = plan(v, W, Hh, false), printInner = plan(v, W, Hh, true), all = Z.big(printInner, W, Hh, i18n('Le tapis de jeu · {name}', {name: v.name}), [i18n('Imprimer « taille réelle » (sans ajustement).'), i18n('Couper la marge grise, aligner les croix, scotcher au dos.')]);
                return {pages: [Z.bigSvg(inner, W, Hh)], printPages: all, v, W, Hh, title: i18n('Le tapis de jeu · {name}', {name: v.name}), name: 'tapis-village', layoutSvg: Z.bigSvg(printInner, W, Hh), layoutSize: {w: W, h: Hh},
                    html: `<p class="h-l31-muted" data-tp-info>${esc(i18n('{n} feuilles A4 à assembler ({c} × {r}), soit {w} × {h} cm.', {n: String(all.length - 1), c: String(cols), r: String(rows), w: String(Math.round(W / 10)), h: String(Math.round(Hh / 10))}))} ${edit ? esc(i18n('Touche un bâtiment, puis l’endroit où le poser.')) : ''}</p>`}; },
            print: {attrs: 'data-l21-print', title: i18n('Les feuilles à assembler'), run: () => { const r0 = c?.last; if (r0) H().print(r0.title, r0.printPages); }}});
        host.addEventListener('click', e => { const b = e.target.closest('[data-tp-edit]'); if (b) { edit = !edit; sel = null; b.setAttribute('aria-pressed', String(edit)); c.redraw(); return; }
            if (!edit) return; const svg = e.target.closest('[data-l31-sheets] svg'); if (!svg) return; const g = e.target.closest('[data-tp-spot]');
            if (g) { sel = g.dataset.tpSpot; c.redraw(); return; }
            if (sel && c.last) { const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY; const q = pt.matrixTransform(svg.getScreenCTM().inverse()), key = 'pos' + c.last.v.id, all = Z.pref('tapis-village');
                Z.setPref('tapis-village', {...all, [key]: {...(all[key] || {}), [sel]: {x: Math.max(0.05, Math.min(0.95, q.x / c.last.W)), y: Math.max(0.05, Math.min(0.95, q.y / c.last.Hh))}}}); sel = null; c.redraw(); } });
    }
    F.push({key: 'tapis-village', group: 'lieux', icon: '🛣', title: 'Le tapis de jeu du village', desc: 'Les routes du village de la famille, en grand, pour les petites voitures : la place, l’école, la ferme, le lavoir, imprimés en plusieurs A4.', render: renderMat});
    ext.tresorRelated['tapis-village'] = [[i18n('🗺 « Qui habitait là ? »'), () => ext.tresors.open('qui-habitait')]];

    /* ═════════ ✈️ 15. Avions et bateaux en papier ═════════ */
    const MODELS = {planeur: N('Le planeur'), fleche: N('La flèche'), bateau: N('Le bateau')};
    async function renderPlanes(host, T) {
        css(); const tr = await T.tree(), list = Z.deadList(tr), def = list.find(p => p.portrait) || list[0];
        if (!def) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '✈️'}); return; }
        Z.creation(host, T, {key: 'avions-bateaux', intro: `<p class="h-l21-note">${esc(i18n('Des feuilles à plier avec le portrait d’un ancêtre sur l’aile ou la voile (les plis sont numérotés), et la feuille du concours de vol. Les scores du concours se notent sur papier : rien n’est gardé.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le modèle'))}</span>${H().seg('m', [...Object.entries(MODELS).map(([k, l]) => [k, i18n(l)]), ['concours', i18n('Le concours')]], 'planeur')}</div><label>${esc(i18n('L’ancêtre'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label>${Z.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}`,
            draw: form => { const m = H().segVal(form, 'm') || 'planeur', p = tr.byId.get(Number(form.elements.who.value)) || def, ink = Z.color(form, 'ink', '#1f4e9a'), nm = Z.first(p) || T.name(p);
                if (m === 'concours') { let s = Z.title(i18n('Le concours de vol'), 22, 9, ink) + Z.note(i18n('Trois catégories : le plus loin, le plus long en l’air, le plus beau looping. Les diplômes : 🏅 les trophées rigolos.'), 32);
                    [i18n('Le plus loin'), i18n('Le plus long en l’air'), i18n('Le plus beau looping')].forEach((cat, k) => { const y0 = 48 + k * 80; s += `<text x="15" y="${y0}" font-size="6" font-weight="700" fill="${ink}">${x(cat)}</text><text x="15" y="${y0 + 9}" font-size="4">${x(i18n('Pilote'))}</text><text x="90" y="${y0 + 9}" font-size="4">${x(i18n('Avion'))}</text><text x="150" y="${y0 + 9}" font-size="4">${x(i18n('Distance'))}</text>`;
                        for (let j = 0; j < 6; j++) s += `<line x1="15" y1="${y0 + 20 + j * 9}" x2="195" y2="${y0 + 20 + j * 9}" stroke="#999" stroke-width="0.3"/>`; });
                    return {pages: [H().a4(s)], title: i18n('Le concours de vol'), name: 'concours-de-vol'}; }
                const face = (cx, cy, w, h, rot = 0) => `<g transform="rotate(${rot} ${cx} ${cy})">${Z.face(T, p, cx - w / 2, cy - h / 2, w, h)}<text x="${cx}" y="${cy + h / 2 + 5}" text-anchor="middle" font-size="4" font-weight="700">${x(nm)}</text></g>`;
                const fold = (x1, y1, x2, y2, n) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${ink}" stroke-width="0.5" stroke-dasharray="3 2"/><circle cx="${r((x1 + x2) / 2)}" cy="${r((y1 + y2) / 2)}" r="4" fill="#fff" stroke="${ink}" stroke-width="0.5"/><text x="${r((x1 + x2) / 2)}" y="${r((y1 + y2) / 2 + 1.5)}" text-anchor="middle" font-size="4" font-weight="700" fill="${ink}">${n}</text>`;
                let s = `<rect x="0" y="0" width="210" height="297" fill="#fff"/>`;
                if (m === 'planeur') s += fold(105, 0, 105, 297, 1) + fold(105, 0, 0, 105, 2) + fold(105, 0, 210, 105, 2) + fold(105, 60, 20, 297, 3) + fold(105, 60, 190, 297, 3) + face(55, 200, 34, 40, -15) + face(155, 200, 34, 40, 15);
                if (m === 'fleche') s += fold(105, 0, 105, 297, 1) + fold(105, 0, 0, 105, 2) + fold(105, 0, 210, 105, 2) + fold(105, 0, 45, 297, 3) + fold(105, 0, 165, 297, 3) + face(30, 230, 26, 32) + face(180, 230, 26, 32);
                if (m === 'bateau') s += fold(0, 148.5, 210, 148.5, 1) + fold(105, 148.5, 30, 60, 2) + fold(105, 148.5, 180, 60, 2) + fold(0, 200, 210, 200, 3) + face(105, 105, 40, 48);
                s += `<rect x="12" y="10" width="186" height="14" fill="#fff" opacity="0.9"/><text x="105" y="20" text-anchor="middle" font-size="6" font-weight="700" fill="${ink}">${x(`${i18n(MODELS[m])} · ${T.name(p)}`)}</text>${Z.note(i18n('Plier dans l’ordre des numéros : 1, puis 2, puis 3. Le portrait se retrouve sur les ailes (ou la voile).'), 285)}`;
                return {pages: [H().a4(s)], title: i18n(MODELS[m]), name: `pliage-${m}`}; }});
    }
    F.push({key: 'avions-bateaux', group: 'jouer', icon: '✈️', title: 'Avions et bateaux en papier', desc: 'Des feuilles à plier avec le portrait d’un ancêtre sur l’aile ou la voile, et la feuille du concours de vol.', render: renderPlanes});
    ext.tresorRelated['avions-bateaux'] = [[i18n('🐦 La cocotte en papier des questions'), () => ext.tresors.open('cocotte-questions')], [i18n('🏅 Les trophées rigolos de la cousinade'), () => ext.tresors.open('trophees')]];

    /* ═════════ 🕺 16. Le pantin articulé de l'ancêtre ═════════ */
    async function renderPuppet(host, T) {
        css(); const tr = await T.tree(), list = Z.deadList(tr), def = list.find(p => p.portrait) || list[0];
        if (!def) { host.innerHTML = T.empty(i18n('Il faut au moins une personne disparue dans l’arbre.'), {icon: '🕺'}); return; }
        Z.creation(host, T, {key: 'pantin-ancetre', intro: `<p class="h-l21-note">${esc(i18n('Le corps, les bras et les jambes à découper, à relier avec des attaches parisiennes, et une ficelle qui fait danser. La tenue est celle de son époque, reprise de « Habiller l’ancêtre » ; le visage est son portrait (sinon une silhouette).'))}</p>`,
            controls: `<label>${esc(i18n('L’ancêtre'))}<select name="who">${H().personOptions(T, list, def.id)}</select></label><div><span class="pk-lab">${esc(i18n('La tenue'))}</span>${H().seg('t', [['couleur', i18n('D’après l’époque, en couleur')], ['trait', i18n('À colorier (trait seul)')]], 'couleur')}</div>`,
            draw: form => { const p = tr.byId.get(Number(form.elements.who.value)) || def, col = H().segVal(form, 't') !== 'trait', fem = p.gender === 'female', era = H().eraOf(p.by ? p.by + 20 : null), cl = H().clothes(fem, era);
                const top = col ? (fem ? '#c4dcf5' : '#9db7d6') : '#fff', legs = col ? (fem ? '#c4dcf5' : '#6b5a48') : '#fff', skin = col ? '#fbe3cf' : '#fff', st = 'stroke="#111" stroke-width="0.6"', hole = (cx, cy) => `<circle cx="${cx}" cy="${cy}" r="1.6" fill="#fff" stroke="#111" stroke-width="0.4"/>`;
                let s = Z.title(`${T.name(p)} (${T.life(p)})`, 14, 6) + `<text x="105" y="21" text-anchor="middle" font-size="3.4" fill="#555">${x(i18n('Une feuille, 7 pièces · ○ = percer et passer une attache parisienne'))}</text>`;
                s += `<g transform="translate(20 30)"><rect x="0" y="40" width="50" height="70" rx="4" fill="${top}" ${st}/>${cl.slice(0, 1).map(c0 => `<path d="${c0.d}" transform="translate(-5 6) scale(1 0.9)" fill="${top}" ${st} opacity="0.8"/>`).join('')}${Z.face(T, p, 7, 0, 36, 42, {round: true})}${hole(8, 48)}${hole(42, 48)}${hole(14, 104)}${hole(36, 104)}<text x="25" y="122" text-anchor="middle" font-size="3.4">${x(i18n('le corps'))}</text></g>`;
                [[95, 40], [125, 40]].forEach(([ax, ay], i) => { s += `<g transform="translate(${ax} ${ay})"><rect x="0" y="0" width="14" height="60" rx="6" fill="${top}" ${st}/><circle cx="7" cy="64" r="7" fill="${skin}" ${st}/>${hole(7, 6)}<text x="7" y="80" text-anchor="middle" font-size="3">${x(i ? i18n('bras droit') : i18n('bras gauche'))}</text></g>`; });
                [[155, 40], [175, 40], [95, 150], [125, 150]].forEach(([lx, ly], i) => { const shin = i >= 2; s += `<g transform="translate(${lx} ${ly})"><rect x="0" y="0" width="16" height="${shin ? 62 : 50}" rx="5" fill="${legs}" ${st}/>${shin ? `<path d="M-2 62 H22 V70 H-2 Z" fill="${col ? '#6b4a2a' : '#fff'}" ${st}/>` : ''}${hole(8, 6)}${shin ? '' : hole(8, 44)}<text x="8" y="${shin ? 80 : 58}" text-anchor="middle" font-size="3">${x(shin ? i18n('jambe') : i18n('cuisse'))}</text></g>`; });
                s += Z.note(i18n('Coller sur du carton léger avant de découper. Relier bras et cuisses au corps, puis les jambes aux cuisses ; une ficelle derrière relie les bras et les jambes : on tire, il danse !'), 250);
                return {pages: [H().a4(s)], title: i18n('Le pantin de {name}', {name: Z.first(p) || T.name(p)}), name: 'pantin'}; }});
    }
    F.push({key: 'pantin-ancetre', group: 'creer', icon: '🕺', title: 'Le pantin articulé de l’ancêtre', desc: 'Le corps, les bras et les jambes à découper, à relier avec des attaches parisiennes, et une ficelle qui fait danser.', render: renderPuppet});
    ext.tresorRelated['pantin-ancetre'] = [[i18n('👗 Habiller l’ancêtre'), () => ext.tresors.open('habiller-ancetre')]];

    /* ═════════ 📒 18. Le bulletin rigolo de la cousinade (pour rire) ═════════ */
    const SUBJ = [N('Sieste après le déjeuner'), N('Récupération de dessert'), N('Questions sur les arrière-grands-parents'), N('Rangement des chaussures'), N('Rires pendant le repas'), N('Cache-cache dans le jardin'), N('Câlins aux grands-parents'), N('Chansons en voiture'), N('Ramassage des mûres'), N('Construction de cabanes'), N('Photos de famille (sourire)'), N('Partage des gâteaux'), N('Imitation des cousins'), N('Lever le matin'), N('Mise de la table'), N('Histoires du soir'), N('Jeux de cartes'), N('Pique-nique sur l’herbe'), N('Accueil des invités'), N('Patience à table'), N('Dessins pour la famille'), N('Vélo dans l’allée'), N('Bisous au départ'), N('Souvenirs de vacances')];
    const MARKS = ['20/20', '19/20', '18/20', '17/20', N('en progrès'), N('très en progrès'), N('champion'), '2/20 😅'];
    const APPR = [N('Élève très doué pour le cache-cache. Peut mieux faire au dodo.'), N('Excellent esprit de famille. Doit encore travailler le rangement.'), N('Rires contagieux : à encourager. Le dessert disparaît mystérieusement.'), N('Un vrai rayon de soleil. Révisera les prénoms des cousins pour l’an prochain.')];
    async function renderReport(host, T) {
        css(); let seed = Date.now() % 100000; const ro = Z.kiosk();
        let c = null; c = Z.creation(host, T, {key: 'bulletin-rigolo', noMedia: true, intro: `<p class="h-l21-note">${esc(i18n('Un faux bulletin pour rire, comme un déguisement de papier : bordure de fête, « pour rire » en bandeau, aucun en-tête d’établissement, aucun nom d’école. Le prénom n’est gardé nulle part ; les matières sont tirées au sort dans une liste douce, jamais vexante.'))}</p>`,
            controls: `${ro ? '' : `<label>${esc(i18n('Le prénom'))}<input name="prenom" maxlength="30" data-nosave autocomplete="off" placeholder="Léo"></label>`}<label>${esc(i18n('La classe'))}<input name="classe" maxlength="40" value="${esc(i18n('les grands cousins'))}"></label>
                <div><span class="pk-lab">${esc(i18n('Les matières'))}</span>${H().seg('mode', [['hasard', i18n('Tirées au sort')], ['choix', i18n('Je choisis')]], 'hasard')}</div><button type="button" class="button secondary" data-bu-new>${esc(i18n('🎲 D’autres matières'))}</button>
                <details style="flex:1 1 100%"><summary>${esc(i18n('Je choisis'))}</summary><div class="h-l31-grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,200px),1fr))">${SUBJ.map((t, i) => `<label class="checkbox-line"><input type="checkbox" name="s${i}" data-nosave ${i < 5 ? 'checked' : ''}> ${esc(i18n(t))}</label>`).join('')}</div></details>${Z.colorSlot('ink', i18n('La couleur'), '#6a4c93')}`,
            draw: form => { const R = T.rng(seed), ink = Z.color(form, 'ink', '#6a4c93'), nm = Z.clean(form.elements.prenom?.value, 30) || '……', cls = Z.clean(form.elements.classe.value, 40);
                const subj = H().segVal(form, 'mode') === 'choix' ? SUBJ.filter((_, i) => form.elements['s' + i]?.checked).slice(0, 8) : Z.shuffle(SUBJ, R).slice(0, 6), marks = Z.shuffle(MARKS, R);
                let s = `<rect x="6" y="6" width="198" height="285" fill="#fff" stroke="${ink}" stroke-width="3"/>`;
                for (let i = 0; i < 20; i++) s += `<circle cx="${6 + i * 10.4}" cy="6" r="2.6" fill="${['#f2c94c', '#e74c3c', '#3498db', '#2ecc71'][i % 4]}"/><circle cx="${6 + i * 10.4}" cy="291" r="2.6" fill="${['#2ecc71', '#f2c94c', '#e74c3c', '#3498db'][i % 4]}"/>`;
                s += `<rect x="6" y="16" width="198" height="10" fill="${ink}"/><text x="105" y="23.5" text-anchor="middle" font-size="5" font-weight="800" fill="#fff">★ ${x(i18n('POUR RIRE'))} ★ ${x(i18n('POUR RIRE'))} ★ ${x(i18n('POUR RIRE'))} ★</text>`;
                s += Z.title(i18n('Le bulletin de la cousinade'), 44, 11, ink) + `<text x="105" y="56" text-anchor="middle" font-size="5.5">${x(i18n('Élève : {name} · Classe : {cls}', {name: nm, cls}))}</text>`;
                subj.forEach((t, i) => { const y = 72 + i * 17, mk = String(marks[i % marks.length]); s += `<rect x="20" y="${y - 8}" width="170" height="14" fill="${i % 2 ? '#fff' : '#f4f0fa'}" stroke="#111" stroke-width="0.3"/><text x="24" y="${y + 1}" font-size="5">${x(i18n(t))}</text><text x="186" y="${y + 1}" text-anchor="end" font-size="5.5" font-weight="800" fill="${ink}">${x(/\d/.test(mk) ? mk : i18n(mk))}</text>`; });
                const y0 = 72 + subj.length * 17 + 10; s += `<text x="20" y="${y0}" font-size="5" font-weight="700">${x(i18n('Appréciation :'))}</text>` + H().lines(20, y0 + 9, H().wrap(`« ${i18n(APPR[Math.floor(R() * APPR.length)])} »`, 60), 5, 1.35, 'font-style="italic"');
                s += `<text x="186" y="270" text-anchor="end" font-size="5">${x(i18n('Signé : le jury des tantes'))}</text><text x="105" y="283" text-anchor="middle" font-size="3.2" fill="#777">${x(i18n('Un bulletin pour rire : ce n’est pas un document.'))}</text>`;
                return {pages: [H().a4(s)], title: i18n('Le bulletin rigolo'), name: 'bulletin-rigolo'}; }});
        host.addEventListener('click', e => { if (e.target.closest('[data-bu-new]')) { seed++; c.redraw(); } });
    }
    F.push({key: 'bulletin-rigolo', group: 'creer', icon: '📒', title: 'Le bulletin rigolo de la cousinade', desc: 'Un faux bulletin pour rire : « sieste : 19/20 », « vol de dessert : en progrès ». Un déguisement de papier, pas un document.', render: renderReport});

    /* ═════════ 🎨 17. Le coloriage magique (pour 🖍️ Le coloriage d'une photo) ═════════ */
    const PALETTE = [[N('jaune'), [245, 205, 60]], [N('bleu ciel'), [120, 180, 230]], [N('rouge'), [210, 50, 45]], [N('marron'), [130, 85, 50]], [N('vert'), [100, 170, 80]], [N('vert foncé'), [40, 95, 50]], [N('orange'), [240, 140, 50]], [N('rose'), [240, 160, 180]], [N('gris'), [150, 150, 150]], [N('noir'), [35, 35, 35]], [N('blanc'), [250, 250, 245]], [N('violet'), [130, 80, 160]], [N('beige'), [225, 200, 160]], [N('bleu foncé'), [35, 60, 130]]];
    /** une photo → le coloriage « magique » : k couleurs (les plus proches de la boîte de feutres), les petites zones fusionnées, un numéro par zone
     *  → {line (canvas numéroté), model (canvas en couleur), legend: [{n, name, rgb}]} */
    Z.paintByNumber = (img, {k = 8, big = true, w = 1200} = {}) => {
        const G = big ? 70 : 110, sc = Math.min(1, G / Math.max(img.width, img.height)), gw = Math.max(8, Math.round(img.width * sc)), gh = Math.max(8, Math.round(img.height * sc)), cv = document.createElement('canvas'); cv.width = gw; cv.height = gh;
        const cx0 = cv.getContext('2d', {willReadFrequently: true}); cx0.drawImage(img, 0, 0, gw, gh); const px = cx0.getImageData(0, 0, gw, gh).data, n = gw * gh, lab = new Int16Array(n);
        // les couleurs : k-moyennes, puis chaque centre devient le feutre le plus proche (deux zones peuvent partager un feutre)
        let cen = Array.from({length: k}, (_, i) => { const j = Math.floor((i + 0.5) * n / k) * 4; return [px[j], px[j + 1], px[j + 2]]; });
        for (let it = 0; it < 8; it++) { const sum = cen.map(() => [0, 0, 0, 0]); for (let i = 0; i < n; i++) { let b = 0, bd = 1e9; for (let c = 0; c < k; c++) { const d = (px[i * 4] - cen[c][0]) ** 2 + (px[i * 4 + 1] - cen[c][1]) ** 2 + (px[i * 4 + 2] - cen[c][2]) ** 2; if (d < bd) { bd = d; b = c; } } lab[i] = b; const s = sum[b]; s[0] += px[i * 4]; s[1] += px[i * 4 + 1]; s[2] += px[i * 4 + 2]; s[3]++; }
            cen = cen.map((c, j) => (sum[j][3] ? [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]] : c)); }
        const pens = cen.map(c => { let b = 0, bd = 1e9; PALETTE.forEach(([, p], j) => { const d = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2; if (d < bd) { bd = d; b = j; } }); return b; });
        for (let i = 0; i < n; i++) lab[i] = pens[lab[i]];
        // lisser (la couleur la plus fréquente autour), deux fois
        for (let pass = 0; pass < 2; pass++) { const cp = lab.slice(); for (let y = 1; y < gh - 1; y++) for (let x0 = 1; x0 < gw - 1; x0++) { const c = {}; let best = cp[y * gw + x0], bn = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const v = cp[(y + dy) * gw + x0 + dx]; c[v] = (c[v] || 0) + 1; if (c[v] > bn) { bn = c[v]; best = v; } } lab[y * gw + x0] = best; } }
        // les zones (4-voisins) ; une zone trop petite prend la couleur de sa voisine
        const zone = () => { const z = new Int32Array(n).fill(-1), sizes = []; let id = 0; for (let i = 0; i < n; i++) { if (z[i] >= 0) continue; const st = [i]; z[i] = id; let sz = 0; while (st.length) { const j = st.pop(); sz++; const y = Math.floor(j / gw), x0 = j % gw; [[x0 - 1, y], [x0 + 1, y], [x0, y - 1], [x0, y + 1]].forEach(([a, b]) => { if (a < 0 || b < 0 || a >= gw || b >= gh) return; const q = b * gw + a; if (z[q] < 0 && lab[q] === lab[j]) { z[q] = id; st.push(q); } }); } sizes.push(sz); id++; } return {z, sizes}; };
        const minSz = big ? 18 : 8; for (let it = 0; it < 4; it++) { const {z, sizes} = zone(); let ch = 0; for (let i = 0; i < n; i++) { if (sizes[z[i]] >= minSz) continue; const y = Math.floor(i / gw), x0 = i % gw; for (const [a, b] of [[x0 - 1, y], [x0 + 1, y], [x0, y - 1], [x0, y + 1]]) { if (a < 0 || b < 0 || a >= gw || b >= gh) continue; const q = b * gw + a; if (sizes[z[q]] >= minSz) { lab[i] = lab[q]; ch++; break; } } } if (!ch) break; }
        const {z, sizes} = zone(), used = [...new Set(Array.from(lab))], num = new Map(used.map((p, i) => [p, i + 1]));
        // le dessin : les bords des zones en noir, un numéro par zone assez grande (au point le plus loin des bords)
        const S = w / gw, W = Math.round(gw * S), Hh = Math.round(gh * S), line = document.createElement('canvas'), model = document.createElement('canvas'); line.width = model.width = W; line.height = model.height = Hh;
        const L = line.getContext('2d'), M = model.getContext('2d'); L.fillStyle = '#fff'; L.fillRect(0, 0, W, Hh);
        for (let i = 0; i < n; i++) { const [rr, gg, bb] = PALETTE[lab[i]][1]; M.fillStyle = `rgb(${rr},${gg},${bb})`; M.fillRect((i % gw) * S, Math.floor(i / gw) * S, S + 0.5, S + 0.5); }
        L.strokeStyle = '#222'; L.lineWidth = Math.max(1, S / 8); L.beginPath();
        for (let y = 0; y < gh; y++) for (let x0 = 0; x0 < gw; x0++) { const i = y * gw + x0; if (x0 < gw - 1 && z[i] !== z[i + 1]) { L.moveTo((x0 + 1) * S, y * S); L.lineTo((x0 + 1) * S, (y + 1) * S); } if (y < gh - 1 && z[i] !== z[i + gw]) { L.moveTo(x0 * S, (y + 1) * S); L.lineTo((x0 + 1) * S, (y + 1) * S); } }
        L.stroke(); L.strokeRect(0, 0, W, Hh);
        const dist = new Int16Array(n).fill(0); for (let i = 0; i < n; i++) { const y = Math.floor(i / gw), x0 = i % gw; let d = 99; for (let rr = 1; rr < 12 && d === 99; rr++) for (const [a, b] of [[x0 - rr, y], [x0 + rr, y], [x0, y - rr], [x0, y + rr]]) { if (a < 0 || b < 0 || a >= gw || b >= gh || z[b * gw + a] !== z[i]) { d = rr; break; } } dist[i] = d; }
        const best = new Map(); for (let i = 0; i < n; i++) { const b = best.get(z[i]); if (!b || dist[i] > dist[b]) best.set(z[i], i); }
        L.fillStyle = '#333'; L.textAlign = 'center'; L.textBaseline = 'middle'; best.forEach((i, zid) => { if (sizes[zid] < minSz / 2) return; L.font = `${Math.round(Math.min(S * 1.6, S * dist[i] * 1.2))}px sans-serif`; L.fillText(String(num.get(lab[i])), (i % gw + 0.5) * S, (Math.floor(i / gw) + 0.5) * S); });
        return {line, model, legend: used.map(p => ({n: num.get(p), name: i18n(PALETTE[p][0]), rgb: PALETTE[p][1]}))};
    };
    /** la page à imprimer : le coloriage numéroté et sa légende ; puis le modèle en couleur (au dos) */
    Z.pbnPages = (res, title) => { const iw = 180, ih = Math.min(220, iw * res.line.height / res.line.width), leg = res.legend.map((l, i) => `<rect x="${15 + (i % 4) * 46}" y="${248 + Math.floor(i / 4) * 12}" width="8" height="8" fill="rgb(${l.rgb.join(',')})" stroke="#111" stroke-width="0.3"/><text x="${26 + (i % 4) * 46}" y="${254 + Math.floor(i / 4) * 12}" font-size="4.4"><tspan font-weight="700">${l.n}</tspan> ${x(l.name)}</text>`).join('');
        return [H().a4(`${Z.title(title, 14, 6)}<image href="${res.line.toDataURL('image/png')}" x="15" y="20" width="${iw}" height="${r(ih)}" preserveAspectRatio="xMidYMid meet"/>${leg}`), H().a4(`${Z.title(i18n('Le modèle en couleur'), 14, 6)}<image href="${res.model.toDataURL('image/png')}" x="15" y="20" width="${iw}" height="${r(ih)}" preserveAspectRatio="xMidYMid meet"/>`)]; };
})();
