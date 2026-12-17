/**
 * ✨ Trésors — lot 27 (2/2). Les aides communes sont dans heritage-tresors-lot27.js (ext.L27) ; celles des lots 21, 25 et 26 sont
 * reprises telles quelles. Tout vient de l'arbre léger (tresor_tree) ; la carte du monde du globe est celle de Natural Earth
 * (domaine public), livrée avec l'app. Rien ne part sur Internet.
 * Ici : 🙈 le livre à rabats « Qui se cache derrière ? », 🧭 le carnet d'explorateur du village d'origine, 🏠 le diorama d'époque
 * en boîte à chaussures, 🌍 le globe à plier en fuseaux, ☕ le bandeau de tasse, 🏷 la planche d'autocollants.
 * Règles : tout s'imprime en A4 à la taille réelle ; ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte ;
 * réglages gardés sous « genealogie-tresors-lot27 » ; couleurs : UI.colorField ; consultation : lecture seule.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const X = ext.L27;
    if (!X) return;
    const H = () => ext.L21, Y = () => ext.L26, Z = () => ext.L25;
    const {i18n, esc, N, css} = X;

    /* ═════════ 🙈 8. Le livre à rabats « Qui se cache derrière ? » ═════════ */
    /** les indices sur un ancêtre, du plus vague au plus précis (seulement ce que dit sa fiche) */
    X.clues = (T, tr, a) => { const p = a.p, out = [], kids = new Set(tr.kids.get(p.id) || []).size, f = (tr.fams.get(p.id) || []).find(x => x.my);
        if (a.gen) out.push(T.g(p, 'Je suis un ancêtre de la génération {n}.', 'Je suis une ancêtre de la génération {n}.', {n: String(a.gen + 1)}));
        if (kids) out.push(kids === 1 ? i18n('J’ai eu un enfant.') : i18n('J’ai eu {n} enfants.', {n: String(kids)}));
        if (p.by && p.dy) out.push(i18n('J’ai vécu {n} ans.', {n: String(p.dy - p.by)}));
        if (p.occ) out.push(i18n('J’étais {occ}.', {occ: p.occ}));
        if (f) out.push(T.g(p, 'Je me suis marié en {year}.', 'Je me suis mariée en {year}.', {year: String(f.my)}));
        if (p.dplace && p.dplace !== p.bplace) out.push(T.g(p, 'Je suis mort {where}.', 'Je suis morte {where}.', {where: T.at(X.short(T.place(tr, p.dplace)))}));
        if (p.by) out.push(T.g(p, 'Je suis né en {year}{where}.', 'Je suis née en {year}{where}.', {year: String(p.by), where: p.bplace ? ' ' + T.at(X.short(T.place(tr, p.bplace))) : ''}));
        return out; };
    async function renderFlaps(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '🙈'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un livre à soulever : sur chaque rabat, des indices tirés de la fiche d’un ancêtre ; dessous, son portrait et son nom. Imprime les pages, colle la bande grise de chaque rabat juste au-dessus de la case du même numéro, puis relie les pages. À l’écran, touche un rabat pour le soulever.'))}</p>`,
            controls: `${X.rootSel(T, tr, st)}${X.gensSeg([3, 4, 5, 6], 4)}
                <label>${esc(i18n('Nombre de devinettes'))}<input type="number" name="n" min="2" max="24" value="8" style="width:5em"></label>
                <div><span class="pk-lab">${esc(i18n('Indices par rabat'))}</span>${H().seg('k', [['2', '2'], ['3', '3'], ['4', '4']], '3')}</div>
                ${X.colorSlot('flap', i18n('Les rabats'), '#ffd166')}${X.colorSlot('ink', i18n('Les écritures'), '#3d2c1e')}`,
            draw: form => {
                const root = X.root(form, tr, st), k = Number(H().segVal(form, 'k')) || 3, flap = X.color(form, 'flap', '#ffd166'), ink = X.color(form, 'ink', '#3d2c1e'), r = H().r, x = H().x;
                const items = X.list(T, tr, root, X.gens(form, 4)).filter(a => a.gen).sort((a, b) => a.gen - b.gen || a.sosa - b.sosa).map(a => ({a, clues: X.clues(T, tr, a)})).filter(o => o.clues.length >= 2).slice(0, Math.max(2, Math.min(24, Number(form.elements.n.value) || 8)));
                if (!items.length) return {empty: T.empty(i18n('Il faut des ancêtres avec au moins deux choses notées sur leur fiche.'), {icon: '🙈'})};
                items.forEach(o => { o.show = o.clues.slice(0, k); });
                const pages = [], cell = j => [12 + (j % 2) * 96, 14 + Math.floor(j / 2) * 136];
                for (let i = 0; i < items.length; i += 4) { let ans = '', fl = '';
                    items.slice(i, i + 4).forEach((o, j) => { const [cx, cy] = cell(j), p = o.a.p, no = String(i + j + 1);
                        ans += `<rect x="${cx}" y="${cy}" width="90" height="130" fill="#fff" stroke="#111" stroke-width="0.5"/><rect x="${cx}" y="${cy}" width="90" height="10" fill="#f0f0f0"/><text x="${cx + 45}" y="${cy + 6.5}" text-anchor="middle" font-size="3" fill="#777">${x(i18n('le rabat {n} se colle ici', {n: no}))}</text>`;
                        ans += H().face(T, p, cx + 20, cy + 18, 50, 62) + H().lines(cx + 45, cy + 91, H().wrap(T.name(p), 22).slice(0, 2), 6, 1.15, `text-anchor="middle" font-weight="700" fill="${ink}"`) + `<text x="${cx + 45}" y="${cy + 107}" text-anchor="middle" font-size="4.4">${x(T.life(p))}</text><text x="${cx + 45}" y="${cy + 120}" text-anchor="middle" font-size="5" font-style="italic" fill="${ink}">${x(i18n('C’était moi !'))}</text>`;
                        fl += `<rect x="${cx}" y="${cy}" width="90" height="130" fill="${flap}" stroke="#111" stroke-width="0.4" stroke-dasharray="1.6 1"/><rect x="${cx}" y="${cy}" width="90" height="10" fill="#d6d6d6"/><text x="${cx + 45}" y="${cy + 6.5}" text-anchor="middle" font-size="3" fill="#333">${x(i18n('colle ici : en haut de la case {n}', {n: no}))}</text>`;
                        fl += `<circle cx="${cx + 12}" cy="${cy + 20}" r="6" fill="#fff" stroke="#111" stroke-width="0.4"/><text x="${cx + 12}" y="${cy + 22.2}" text-anchor="middle" font-size="6" font-weight="800">${no}</text><text x="${cx + 21}" y="${cy + 22}" font-size="5.2" font-weight="700" fill="${ink}">${x(i18n('Qui se cache derrière ?'))}</text>`;
                        let yy = cy + 34; o.show.forEach(t => { const l = H().wrap(t, 30); fl += H().lines(cx + 7, r(yy), l, 4.4, 1.3, `fill="${ink}"`); yy += l.length * 5.7 + 3; });
                        fl += `<text x="${cx + 45}" y="${cy + 124}" text-anchor="middle" font-size="3.4" fill="#555">${x(i18n('Soulève le rabat !'))}</text>`; });
                    pages.push(H().a4(ans), H().a4(fl)); }
                return {pages, title: i18n('Qui se cache derrière ?'), name: 'livre-a-rabats', items};
            },
            after: (res, out) => { out.insertAdjacentHTML('afterbegin', `<div class="h-l27-flaps" data-flaps style="grid-column:1/-1;--l27-flap:${esc(X.color(c.form, 'flap', '#ffd166'))}">${res.items.map((o, i) => { const u = T.portraitUrl(o.a.p);
                return `<div class="h-l27-flap" data-flap="${i}"><div class="h-l27-under">${u ? `<img src="${esc(u)}" alt="">` : window.LCNDA_UI?.avatar ? window.LCNDA_UI.avatar({id: o.a.p.id, first_name: o.a.p.first, last_name: o.a.p.last, gender: o.a.p.gender, name: o.a.p.name}, 88, {noSosa: true}) : `<span class="h-l27-ini">${esc(Y().ini(o.a.p))}</span>`}<b>${esc(T.name(o.a.p))}</b><span>${esc(T.life(o.a.p))}</span></div>
                    <button type="button" aria-expanded="false"><b>${i + 1}. ${esc(i18n('Qui se cache derrière ?'))}</b>${o.show.map(t => `<span>${esc(t)}</span>`).join('')}</button></div>`; }).join('')}</div>`);
                out.querySelectorAll('[data-flap] > button').forEach(b => b.addEventListener('click', () => { const f = b.parentElement, on = !f.classList.contains('is-open'); f.classList.toggle('is-open', on); b.setAttribute('aria-expanded', String(on)); })); }});
        X.setup(c.form, 'livre-rabats'); X.acts(host, T, c);
    }
    F.push({key: 'livre-rabats', group: 'jouer', icon: '🙈', title: 'Le livre à rabats « Qui se cache derrière ? »', desc: 'Sous chaque rabat, un ancêtre : on lit les indices tirés de sa fiche, on devine, puis on soulève. À l’écran ou à imprimer et coller.', render: renderFlaps});
    ext.tresorRelated['livre-rabats'] = [[i18n('🕵️ Le Qui est-ce ? de la famille'), () => ext.tresors.open('qui-est-ce')]];

    /* ═════════ 🧭 9. Le carnet d'explorateur du village d'origine ═════════ */
    const SPOTS = [N('la mairie'), N('l’école'), N('le lavoir'), N('la fontaine ou le puits'), N('le monument aux morts'), N('le cimetière'), N('la place du village'), N('une maison ancienne'), N('le pont ou la rivière'),
        N('une plaque de rue'), N('la boulangerie'), N('le plus vieil arbre'), N('un nom de la famille écrit quelque part')];
    /** les lieux de la famille : ce qui s'y est passé (personnes qu'on peut montrer) → [{id, name, facts: [[année, texte]]}] */
    X.villages = (T, tr) => { const m = new Map(), add = (id, y, t) => { if (!id) return; const n = T.place(tr, id); if (!n) return; if (!m.has(id)) m.set(id, {id: Number(id), name: n, facts: [], homes: []}); m.get(id).facts.push([y || 0, t]); };
        tr.people.filter(H().safe).forEach(p => { add(p.bplace, p.by, T.g(p, '{name} est né ici en {year}.', '{name} est née ici en {year}.', {name: T.name(p), year: String(p.by || '?')}));
            add(p.dplace, p.dy, T.g(p, '{name} est mort ici en {year}.', '{name} est morte ici en {year}.', {name: T.name(p), year: String(p.dy || '?')}));
            (tr.evBy?.get('p' + p.id) || []).filter(e => e.tag === 'RESI' && e.place).forEach(e => { add(e.place, e.y, i18n('{name} habitait ici{year}.', {name: T.name(p), year: e.y ? ` (${e.y})` : ''})); if (e.what) m.get(e.place)?.homes.push(i18n('la maison de {name} : {what}', {name: T.name(p), what: e.what})); }); });
        tr.families.forEach(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b); if (f.mplace && a && b && H().safe(a) && H().safe(b)) add(f.mplace, f.my, i18n('{a} et {b} se sont mariés ici en {year}.', {a: T.name(a), b: T.name(b), year: String(f.my || '?')})); });
        return [...m.values()].sort((a, b) => b.facts.length - a.facts.length || a.name.localeCompare(b.name)); };
    async function renderExplorer(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), vil = X.villages(T, tr);
        if (!vil.length) { host.innerHTML = T.empty(i18n('Aucun lieu noté pour les ancêtres disparus.'), {icon: '🧭'}); return; }
        const ro = X.ro(), c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un petit carnet A5 à emporter au village de la famille : ce que l’arbre dit de ce village, des lieux à trouver et à cocher sur place, des cases pour dessiner et coller. Imprime, coupe chaque feuille au milieu, et agrafe les pages dans l’ordre.'))}</p>`,
            controls: `<label>${esc(i18n('Le village'))}<select name="place">${vil.map(v => `<option value="${v.id}">${esc(v.name)} (${v.facts.length})</option>`).join('')}</select></label>
                ${ro ? '' : `<label style="flex:1 1 220px">${esc(i18n('D’autres choses à trouver (une par ligne)'))}<textarea name="extra" rows="3" maxlength="600"></textarea></label>`}
                ${X.colorSlot('cover', i18n('La couverture'), '#2d6a4f')}`,
            draw: form => {
                const v = vil.find(o => o.id === Number(form.elements.place.value)) || vil[0], col = X.color(form, 'cover', '#2d6a4f'), r = H().r, x = H().x, vname = X.short(v.name);
                const extra = ro ? [] : String(form.elements.extra?.value || '').split('\n').map(s => s.trim().slice(0, 60)).filter(Boolean).slice(0, 12);
                const items = [...v.homes.slice(0, 4), ...SPOTS.map(s => i18n(s)), ...extra], A5 = [], hd = t => `<rect x="8" y="8" width="132.5" height="14" fill="${col}"/><text x="74.25" y="17.5" text-anchor="middle" font-size="6.5" font-weight="700" fill="#fff">${x(t)}</text>`;
                const line = (yy, lab) => `<text x="14" y="${r(yy)}" font-size="4">${x(lab)}</text><line x1="14" y1="${r(yy + 7)}" x2="134" y2="${r(yy + 7)}" stroke="#999" stroke-width="0.3"/>`;
                // la couverture
                let s = `<rect x="6" y="6" width="136.5" height="198" fill="none" stroke="${col}" stroke-width="2"/><text x="74.25" y="34" text-anchor="middle" font-size="9" font-weight="800" fill="${col}">${x(i18n('Carnet d’explorateur'))}</text>`;
                s += H().lines(74.25, 52, H().wrap(vname, 22).slice(0, 2), 11, 1.1, `text-anchor="middle" font-weight="800"`) + `<text x="74.25" y="74" text-anchor="middle" font-size="4.6">${x(i18n('Sur les traces de la famille {name}', {name: Y().surname(T, tr) || ''}))}</text>`;
                s += `<g transform="translate(74.25 112)"><circle r="20" fill="none" stroke="${col}" stroke-width="0.8"/><path d="M0,-18 L4,0 L0,18 L-4,0z" fill="${col}"/><path d="M-18,0 L0,4 L18,0 L0,-4z" fill="${col}" opacity="0.5"/><text y="-22" text-anchor="middle" font-size="5" font-weight="700">N</text></g>`;
                s += line(150, i18n('Explorateur ou exploratrice :')) + line(172, i18n('Date de l’expédition :')); A5.push(s);
                // ce que l'arbre dit du village
                const facts = v.facts.slice().sort((a, b) => a[0] - b[0]).map(f => f[1]); let pg = hd(i18n('Nos ancêtres à {place}', {place: vname})), yy = 32;
                facts.forEach(t => { const l = H().wrap(t, 50); if (yy + l.length * 4.8 > 200) { A5.push(pg); pg = hd(i18n('Nos ancêtres à {place}', {place: vname})); yy = 32; } pg += `<circle cx="13" cy="${r(yy - 1.2)}" r="1" fill="${col}"/>${H().lines(17, r(yy), l, 3.8, 1.25)}`; yy += l.length * 4.8 + 2; });
                A5.push(pg);
                // à trouver sur place
                pg = hd(i18n('À trouver sur place')); yy = 34;
                items.forEach(t => { const l = H().wrap(t, 38).slice(0, 2); if (yy + l.length * 5 + 6 > 204) { A5.push(pg); pg = hd(i18n('À trouver sur place')); yy = 34; }
                    pg += `<rect x="12" y="${r(yy - 4)}" width="5" height="5" fill="#fff" stroke="#111" stroke-width="0.4"/>${H().lines(21, r(yy), l, 4, 1.25)}<text x="134" y="${r(yy)}" text-anchor="end" font-size="2.8" fill="#777">${x(i18n('trouvé à … h …'))}</text>`; yy += l.length * 5 + 5; });
                A5.push(pg);
                // dessiner, coller, noter
                A5.push(hd(i18n('Mes dessins')) + `<rect x="12" y="30" width="124.5" height="76" fill="none" stroke="#111" stroke-width="0.4"/><text x="16" y="36" font-size="3.6" fill="#555">${x(i18n('Dessine la mairie ou l’école'))}</text><rect x="12" y="114" width="124.5" height="84" fill="none" stroke="#111" stroke-width="0.4"/><text x="16" y="120" font-size="3.6" fill="#555">${x(i18n('Dessine ce qui t’a le plus plu'))}</text>`);
                let nt = hd(i18n('Mes découvertes')) + `<text x="14" y="34" font-size="4">${x(i18n('Le temps qu’il faisait (entoure) :'))}</text><text x="74.25" y="46" text-anchor="middle" font-size="9" letter-spacing="6">☀ ☁ ☂ ❄</text>`;
                for (let k = 0; k < 7; k++) nt += `<line x1="14" y1="${62 + k * 9}" x2="134" y2="${62 + k * 9}" stroke="#999" stroke-width="0.3"/>`;
                nt += `<rect x="12" y="130" width="124.5" height="68" fill="none" stroke="#111" stroke-width="0.4" stroke-dasharray="2 1.5"/><text x="74.25" y="166" text-anchor="middle" font-size="3.8" fill="#777">${x(i18n('Colle ici un souvenir : une feuille, une fleur, un ticket'))}</text>`; A5.push(nt);
                A5.push(hd(i18n('Mon expédition en chiffres')) + line(36, i18n('Kilomètres parcourus :')) + line(56, i18n('Personnes rencontrées :')) + line(76, i18n('Lieux trouvés sur la liste :')) + line(96, i18n('Ce que je raconterai à la famille :')) + line(120, '') + line(144, i18n('Ma prochaine expédition :')));
                if (A5.length % 2) A5.push(hd(i18n('Mes notes')) + Array.from({length: 18}, (_, k) => `<line x1="14" y1="${34 + k * 9.5}" x2="134" y2="${34 + k * 9.5}" stroke="#bbb" stroke-width="0.3"/>`).join(''));
                const pages = []; for (let i = 0; i < A5.length; i += 2) pages.push(H().a4(`<g>${A5[i]}</g><g transform="translate(148.5 0)">${A5[i + 1] || ''}</g><line x1="148.5" y1="0" x2="148.5" y2="210" stroke="#999" stroke-width="0.3" stroke-dasharray="3 2"/><text x="146.5" y="207" text-anchor="end" font-size="2.4" fill="#999">${x(i18n('coupe ici'))} ✂</text><text x="8" y="207" font-size="2.6" fill="#999">${i + 1}</text><text x="289" y="207" text-anchor="end" font-size="2.6" fill="#999">${i + 2}</text>`, true));
                return {pages, land: true, title: i18n('Carnet d’explorateur : {place}', {place: vname}), name: `carnet-explorateur-${vname}`, facts, items};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<ul class="h-l27-list" data-ex-facts style="grid-column:1/-1">${res.facts.slice(0, 12).map(t => `<li>${esc(t)}</li>`).join('')}</ul>`)});
        X.setup(c.form, 'carnet-explorateur'); X.acts(host, T, c);
    }
    F.push({key: 'carnet-explorateur', group: 'lieux', icon: '🧭', title: 'Le carnet d’explorateur du village d’origine', desc: 'Un carnet A5 à emporter au village : ce que l’arbre dit de ce lieu, la mairie, l’école, le lavoir… à trouver et cocher sur place, et des cases à dessiner.', render: renderExplorer});
    ext.tresorRelated['carnet-explorateur'] = [[i18n('📍 Le passeport des lieux'), () => ext.tresors.open('passeport-lieux')], [i18n('🚶 La promenade guidée'), () => ext.tresors.open('promenade')]];

    /* ═════════ 🏠 10. Le diorama d'époque en boîte à chaussures ═════════ */
    const FARM = /cultiv|labour|agricult|fermi|métayer|metayer|journalier|berger|vigneron|vacher|bouvier|éleveu|eleveu|paysan|meunier|domestique de ferme|bûcheron|bucheron/i;
    const SHOP = /menuis|forgeron|maréchal|marechal|charpent|sabot|tisser|cordonn|maçon|macon|tailleur|charron|tonnel|ébén|eben|serrur|couvreur|tanneur|potier|horlog|artisan|ouvrier|tourneur|vannier/i;
    const SCENE = {ferme: N('La ferme'), atelier: N('L’atelier'), cuisine: N('La cuisine')};
    const PROPS = {ferme: [[N('la vache'), 62, 44], [N('les poules'), 30, 26], [N('la botte de foin'), 36, 30], [N('la charrette'), 62, 40], [N('le puits'), 32, 44]],
        atelier: [[N('l’établi'), 62, 38], [N('l’enclume'), 40, 30], [N('le tonneau'), 30, 38], [N('la roue'), 38, 40], [N('les outils'), 44, 34]],
        cuisine: [[N('la table'), 56, 32], [N('le buffet'), 40, 54], [N('la marmite'), 30, 26], [N('la chaise'), 24, 36], [N('l’horloge'), 20, 62]]};
    /** le dessin d'un objet à découper (w × h mm, sans la languette) */
    const propSvg = (scene, k, x0, y0, w, h) => { const r = H().r, st = 'stroke="#111" stroke-width="0.4"';
        const D = {ferme: [() => `<ellipse cx="${r(x0 + w * 0.45)}" cy="${r(y0 + h * 0.45)}" rx="${r(w * 0.34)}" ry="${r(h * 0.25)}" fill="#fff" ${st}/><circle cx="${r(x0 + w * 0.35)}" cy="${r(y0 + h * 0.4)}" r="4" fill="#3b2f2f"/><circle cx="${r(x0 + w * 0.55)}" cy="${r(y0 + h * 0.5)}" r="3" fill="#3b2f2f"/><rect x="${r(x0 + w * 0.76)}" y="${r(y0 + h * 0.18)}" width="${r(w * 0.18)}" height="${r(h * 0.28)}" fill="#fff" ${st}/>${[0.2, 0.32, 0.55, 0.66].map(f => `<rect x="${r(x0 + w * f)}" y="${r(y0 + h * 0.62)}" width="3" height="${r(h * 0.36)}" fill="#fff" ${st}/>`).join('')}`,
                () => [0.25, 0.7].map(f => `<ellipse cx="${r(x0 + w * f)}" cy="${r(y0 + h * 0.6)}" rx="${r(w * 0.18)}" ry="${r(h * 0.22)}" fill="#f4e9d8" ${st}/><circle cx="${r(x0 + w * f + w * 0.14)}" cy="${r(y0 + h * 0.36)}" r="${r(h * 0.11)}" fill="#f4e9d8" ${st}/><path d="M${r(x0 + w * f + w * 0.12)},${r(y0 + h * 0.24)} l2,-3 l2,3z" fill="#d62828"/>`).join(''),
                () => `<rect x="${x0 + 2}" y="${r(y0 + h * 0.25)}" width="${w - 4}" height="${r(h * 0.75)}" fill="#e9c46a" ${st}/>${[0.4, 0.6, 0.8].map(f => `<line x1="${x0 + 2}" y1="${r(y0 + h * f)}" x2="${x0 + w - 2}" y2="${r(y0 + h * f)}" stroke="#b08a2e" stroke-width="0.5"/>`).join('')}`,
                () => `<rect x="${x0 + 2}" y="${r(y0 + h * 0.2)}" width="${r(w * 0.7)}" height="${r(h * 0.4)}" fill="#a0522d" ${st}/><circle cx="${r(x0 + w * 0.36)}" cy="${r(y0 + h * 0.72)}" r="${r(h * 0.26)}" fill="#fff" ${st}/><line x1="${r(x0 + w * 0.72)}" y1="${r(y0 + h * 0.4)}" x2="${x0 + w - 1}" y2="${r(y0 + h * 0.62)}" stroke="#111" stroke-width="1"/>`,
                () => `<rect x="${x0 + 4}" y="${r(y0 + h * 0.55)}" width="${w - 8}" height="${r(h * 0.45)}" fill="#bfb8a8" ${st}/><line x1="${x0 + 6}" y1="${y0 + 3}" x2="${x0 + 6}" y2="${r(y0 + h * 0.55)}" stroke="#111" stroke-width="0.8"/><line x1="${x0 + w - 6}" y1="${y0 + 3}" x2="${x0 + w - 6}" y2="${r(y0 + h * 0.55)}" stroke="#111" stroke-width="0.8"/><path d="M${x0 + 2},${y0 + 4} L${r(x0 + w / 2)},${y0} L${x0 + w - 2},${y0 + 4}" fill="#8c5a3c" ${st}/>`],
            atelier: [() => `<rect x="${x0}" y="${r(y0 + h * 0.2)}" width="${w}" height="6" fill="#c08552" ${st}/><rect x="${x0 + 3}" y="${r(y0 + h * 0.2 + 6)}" width="4" height="${r(h * 0.8 - 6)}" fill="#c08552" ${st}/><rect x="${x0 + w - 7}" y="${r(y0 + h * 0.2 + 6)}" width="4" height="${r(h * 0.8 - 6)}" fill="#c08552" ${st}/><rect x="${x0 + 8}" y="${r(y0 + h * 0.2 - 7)}" width="10" height="7" fill="#777" ${st}/>`,
                () => `<path d="M${x0 + 2},${r(y0 + h * 0.15)} H${x0 + w - 2} Q${r(x0 + w * 0.62)},${r(y0 + h * 0.3)} ${r(x0 + w * 0.6)},${r(y0 + h * 0.45)} H${r(x0 + w * 0.4)} Q${r(x0 + w * 0.3)},${r(y0 + h * 0.3)} ${x0 + 2},${r(y0 + h * 0.15)}Z" fill="#555" ${st}/><rect x="${r(x0 + w * 0.3)}" y="${r(y0 + h * 0.45)}" width="${r(w * 0.4)}" height="${r(h * 0.55)}" fill="#8c5a3c" ${st}/>`,
                () => `<ellipse cx="${r(x0 + w / 2)}" cy="${r(y0 + h / 2)}" rx="${r(w / 2 - 1)}" ry="${r(h / 2 - 1)}" fill="#b5835a" ${st}/><line x1="${x0 + 2}" y1="${r(y0 + h * 0.25)}" x2="${x0 + w - 2}" y2="${r(y0 + h * 0.25)}" stroke="#333" stroke-width="1"/><line x1="${x0 + 2}" y1="${r(y0 + h * 0.75)}" x2="${x0 + w - 2}" y2="${r(y0 + h * 0.75)}" stroke="#333" stroke-width="1"/>`,
                () => `<circle cx="${r(x0 + w / 2)}" cy="${r(y0 + h / 2)}" r="${r(Math.min(w, h) / 2 - 1)}" fill="none" stroke="#8c5a3c" stroke-width="2"/>${[0, 45, 90, 135].map(a => `<line x1="${r(x0 + w / 2 - Math.cos(a * Math.PI / 180) * (h / 2 - 2))}" y1="${r(y0 + h / 2 - Math.sin(a * Math.PI / 180) * (h / 2 - 2))}" x2="${r(x0 + w / 2 + Math.cos(a * Math.PI / 180) * (h / 2 - 2))}" y2="${r(y0 + h / 2 + Math.sin(a * Math.PI / 180) * (h / 2 - 2))}" stroke="#8c5a3c" stroke-width="1"/>`).join('')}`,
                () => `<rect x="${x0 + 1}" y="${y0 + 1}" width="${w - 2}" height="${h - 2}" fill="#d9c2a3" ${st}/><rect x="${x0 + 6}" y="${y0 + 5}" width="3" height="${r(h * 0.6)}" fill="#7f5539"/><rect x="${x0 + 3}" y="${y0 + 4}" width="9" height="5" fill="#666"/><path d="M${x0 + 18},${y0 + 6} h18 v6 l-3,${r(h * 0.5)} h-12 l-3,-${r(h * 0.5)}z" fill="#aaa" ${st}/>`],
            cuisine: [() => `<rect x="${x0}" y="${r(y0 + h * 0.2)}" width="${w}" height="5" fill="#a0522d" ${st}/><rect x="${x0 + 3}" y="${r(y0 + h * 0.2 + 5)}" width="4" height="${r(h * 0.8 - 5)}" fill="#a0522d" ${st}/><rect x="${x0 + w - 7}" y="${r(y0 + h * 0.2 + 5)}" width="4" height="${r(h * 0.8 - 5)}" fill="#a0522d" ${st}/><ellipse cx="${r(x0 + w / 2)}" cy="${r(y0 + h * 0.15)}" rx="6" ry="2.5" fill="#fff" ${st}/>`,
                () => `<rect x="${x0 + 1}" y="${y0 + 1}" width="${w - 2}" height="${h - 2}" fill="#9c6644" ${st}/><rect x="${x0 + 4}" y="${y0 + 5}" width="${w - 8}" height="${r(h * 0.4)}" fill="#e9e3d5" ${st}/>${[0.25, 0.5, 0.75].map(f => `<circle cx="${r(x0 + w * f)}" cy="${r(y0 + 5 + h * 0.2)}" r="3.5" fill="#fff" stroke="#2a7de1" stroke-width="0.6"/>`).join('')}<rect x="${x0 + 4}" y="${r(y0 + h * 0.55)}" width="${r((w - 10) / 2)}" height="${r(h * 0.4)}" fill="#7f5539" ${st}/><rect x="${r(x0 + 6 + (w - 10) / 2)}" y="${r(y0 + h * 0.55)}" width="${r((w - 10) / 2)}" height="${r(h * 0.4)}" fill="#7f5539" ${st}/>`,
                () => `<path d="M${x0 + 3},${r(y0 + h * 0.3)} H${x0 + w - 3} L${x0 + w - 6},${y0 + h - 1} H${x0 + 6}Z" fill="#333" ${st}/><path d="M${x0 + 6},${r(y0 + h * 0.3)} Q${r(x0 + w / 2)},${y0} ${x0 + w - 6},${r(y0 + h * 0.3)}" fill="none" stroke="#111" stroke-width="0.6"/>`,
                () => `<rect x="${x0 + 3}" y="${y0 + 1}" width="${w - 6}" height="${r(h * 0.5)}" fill="#c08552" ${st}/><rect x="${x0 + 1}" y="${r(y0 + h * 0.5)}" width="${w - 2}" height="4" fill="#c08552" ${st}/><rect x="${x0 + 2}" y="${r(y0 + h * 0.5 + 4)}" width="3" height="${r(h * 0.5 - 4)}" fill="#c08552"/><rect x="${x0 + w - 5}" y="${r(y0 + h * 0.5 + 4)}" width="3" height="${r(h * 0.5 - 4)}" fill="#c08552"/>`,
                () => `<rect x="${x0 + 2}" y="${y0 + 1}" width="${w - 4}" height="${h - 2}" fill="#8c5a3c" ${st}/><circle cx="${r(x0 + w / 2)}" cy="${y0 + 10}" r="6" fill="#fff" ${st}/><line x1="${r(x0 + w / 2)}" y1="${y0 + 10}" x2="${r(x0 + w / 2)}" y2="${y0 + 6}" stroke="#111" stroke-width="0.5"/><line x1="${r(x0 + w / 2)}" y1="${y0 + 18}" x2="${r(x0 + w / 2)}" y2="${r(y0 + h * 0.7)}" stroke="#e9c46a" stroke-width="1"/><circle cx="${r(x0 + w / 2)}" cy="${r(y0 + h * 0.7)}" r="3" fill="#e9c46a"/>`]};
        return D[scene][k](); };
    /** le fond de la boîte (L × H mm) selon le décor */
    const backdrop = (scene, L, Hh, wall) => { const r = H().r, st = 'stroke="#111" stroke-width="0.5"';
        if (scene === 'ferme') return `<rect width="${L}" height="${Hh}" fill="#bfe3f5"/><circle cx="${r(L * 0.82)}" cy="${r(Hh * 0.2)}" r="${r(Hh * 0.09)}" fill="#ffd166"/><path d="M0,${r(Hh * 0.62)} Q${r(L * 0.3)},${r(Hh * 0.45)} ${r(L * 0.6)},${r(Hh * 0.58)} T${L},${r(Hh * 0.52)} V${Hh} H0Z" fill="#8ab17d"/><path d="M0,${r(Hh * 0.75)} Q${r(L * 0.5)},${r(Hh * 0.66)} ${L},${r(Hh * 0.74)} V${Hh} H0Z" fill="#6a994e"/>
            <rect x="${r(L * 0.08)}" y="${r(Hh * 0.38)}" width="${r(L * 0.3)}" height="${r(Hh * 0.36)}" fill="#b23a48" ${st}/><path d="M${r(L * 0.06)},${r(Hh * 0.38)} L${r(L * 0.23)},${r(Hh * 0.2)} L${r(L * 0.4)},${r(Hh * 0.38)}Z" fill="#6b4226" ${st}/><rect x="${r(L * 0.17)}" y="${r(Hh * 0.52)}" width="${r(L * 0.12)}" height="${r(Hh * 0.22)}" fill="#f2e8cf" ${st}/>${Array.from({length: 9}, (_, i) => `<rect x="${r(L * (0.5 + i * 0.055))}" y="${r(Hh * 0.68)}" width="1.6" height="${r(Hh * 0.1)}" fill="#7f5539"/>`).join('')}<line x1="${r(L * 0.5)}" y1="${r(Hh * 0.71)}" x2="${r(L * 0.96)}" y2="${r(Hh * 0.71)}" stroke="#7f5539" stroke-width="1"/>`;
        if (scene === 'atelier') return `<rect width="${L}" height="${Hh}" fill="${wall}"/>${Array.from({length: Math.ceil(L / 14)}, (_, i) => `<line x1="${i * 14}" y1="0" x2="${i * 14}" y2="${Hh}" stroke="#8c6a43" stroke-width="0.5"/>`).join('')}
            <rect x="${r(L * 0.62)}" y="${r(Hh * 0.12)}" width="${r(L * 0.26)}" height="${r(Hh * 0.34)}" fill="#cdeaf7" ${st}/><line x1="${r(L * 0.75)}" y1="${r(Hh * 0.12)}" x2="${r(L * 0.75)}" y2="${r(Hh * 0.46)}" stroke="#111" stroke-width="0.6"/><rect x="${r(L * 0.08)}" y="${r(Hh * 0.3)}" width="${r(L * 0.42)}" height="3" fill="#6b4226"/>
            <path d="M${r(L * 0.12)},${r(Hh * 0.3)} v-${r(Hh * 0.1)} h4 v${r(Hh * 0.1)}" fill="#777"/><path d="M${r(L * 0.22)},${r(Hh * 0.3)} l6,-${r(Hh * 0.12)} l2,1 l-5,${r(Hh * 0.11)}z" fill="#555"/><rect x="${r(L * 0.34)}" y="${r(Hh * 0.18)}" width="${r(L * 0.1)}" height="${r(Hh * 0.12)}" fill="#a0522d" ${st}/>`;
        return `<rect width="${L}" height="${Hh}" fill="${wall}"/><rect x="${r(L * 0.08)}" y="${r(Hh * 0.18)}" width="${r(L * 0.42)}" height="${r(Hh * 0.82)}" fill="#9c8f80" ${st}/><rect x="${r(L * 0.04)}" y="${r(Hh * 0.14)}" width="${r(L * 0.5)}" height="${r(Hh * 0.07)}" fill="#6b4226" ${st}/><rect x="${r(L * 0.15)}" y="${r(Hh * 0.42)}" width="${r(L * 0.28)}" height="${r(Hh * 0.58)}" fill="#2b2118"/>
            <path d="M${r(L * 0.22)},${r(Hh * 0.78)} q${r(L * 0.07)},-${r(Hh * 0.18)} ${r(L * 0.14)},0" fill="#f77f00"/><path d="M${r(L * 0.29)},${r(Hh * 0.42)} V${r(Hh * 0.6)}" stroke="#111" stroke-width="0.8"/><path d="M${r(L * 0.24)},${r(Hh * 0.6)} h${r(L * 0.1)} l-2,${r(Hh * 0.1)} h-${r(L * 0.1 - 4)}z" fill="#333"/>
            <rect x="${r(L * 0.62)}" y="${r(Hh * 0.14)}" width="${r(L * 0.24)}" height="${r(Hh * 0.3)}" fill="#cdeaf7" ${st}/><path d="M${r(L * 0.62)},${r(Hh * 0.14)} q${r(L * 0.05)},${r(Hh * 0.15)} 0,${r(Hh * 0.3)}z M${r(L * 0.86)},${r(Hh * 0.14)} q-${r(L * 0.05)},${r(Hh * 0.15)} 0,${r(Hh * 0.3)}z" fill="#e5989b"/><rect x="${r(L * 0.6)}" y="${r(Hh * 0.56)}" width="${r(L * 0.32)}" height="3" fill="#6b4226"/>${[0.64, 0.72, 0.8, 0.88].map(f => `<circle cx="${r(L * f)}" cy="${r(Hh * 0.53)}" r="3" fill="#fff" stroke="#2a7de1" stroke-width="0.6"/>`).join('')}`; };
    const floor = (scene, L, P) => { const r = H().r; if (scene === 'ferme') return `<rect width="${L}" height="${P}" fill="#a7c957"/>${Array.from({length: 60}, (_, i) => `<path d="M${r((i * 37) % L)},${r((i * 23) % P)} l1,-3 l1,3" stroke="#386641" stroke-width="0.4" fill="none"/>`).join('')}`;
        if (scene === 'atelier') return `<rect width="${L}" height="${P}" fill="#c9a27e"/>${Array.from({length: Math.ceil(P / 12)}, (_, i) => `<line x1="0" y1="${i * 12}" x2="${L}" y2="${i * 12}" stroke="#8c6a43" stroke-width="0.5"/>`).join('')}`;
        let s = `<rect width="${L}" height="${P}" fill="#e9dcc0"/>`; for (let i = 0; i * 15 < L; i++) for (let j = 0; j * 15 < P; j++) if ((i + j) % 2) s += `<rect x="${i * 15}" y="${j * 15}" width="15" height="15" fill="#b5654a"/>`; return s; };
    /** des pièces rangées en rangées sur des pages A4 (portrait) : items [{w, h, svg(x, y)}] → [pages] */
    X.pack = (items, title) => { const pages = [], x = H().x; let s = '', cx = 10, cy = 18, rowH = 0;
        const head = () => `<text x="105" y="11" text-anchor="middle" font-size="4.5" font-weight="700">${x(title)}</text>`;
        items.forEach(it => { if (cx + it.w > 200) { cx = 10; cy += rowH + 6; rowH = 0; } if (cy + it.h > 288) { pages.push(H().a4(head() + s)); s = ''; cx = 10; cy = 18; rowH = 0; }
            s += it.svg(cx, cy); cx += it.w + 6; rowH = Math.max(rowH, it.h); });
        if (s) pages.push(H().a4(head() + s)); return pages; };
    async function renderDiorama(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '🏠'); return; }
        const safe = tr.people.filter(H().safe), occ = {}; safe.forEach(p => { if (p.occ) occ[p.occ] = (occ[p.occ] || 0) + 1; });
        const nFarm = safe.filter(p => FARM.test(p.occ || '')).length, nShop = safe.filter(p => SHOP.test(p.occ || '')).length, auto = nFarm >= nShop && nFarm ? 'ferme' : nShop ? 'atelier' : 'cuisine';
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une scène d’autrefois dans une boîte à chaussures : le fond, le sol, les côtés, les meubles et les outils à découper, et les ancêtres en personnages. Le décor est choisi d’après les métiers notés dans les fiches ; mesure ta boîte et tout s’imprime à sa taille.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le décor'))}</span>${H().seg('scene', [['auto', i18n('D’après les métiers')], ['ferme', i18n(SCENE.ferme)], ['atelier', i18n(SCENE.atelier)], ['cuisine', i18n(SCENE.cuisine)]], 'auto')}</div>
                <label>${esc(i18n('Longueur (cm)'))}<input type="number" name="L" min="15" max="45" value="30" style="width:5em"></label><label>${esc(i18n('Hauteur (cm)'))}<input type="number" name="Hh" min="8" max="25" value="18" style="width:5em"></label><label>${esc(i18n('Profondeur (cm)'))}<input type="number" name="P" min="6" max="20" value="12" style="width:5em"></label>
                ${X.rootSel(T, tr, st)}<label>${esc(i18n('Personnages'))}<input type="number" name="n" min="0" max="8" value="3" style="width:5em"></label>
                ${X.colorSlot('wall', i18n('Les murs'), '#e9dcc0')}${X.colorSlot('ink', i18n('Les noms'), '#3d2c1e')}`,
            draw: form => {
                const pick = H().segVal(form, 'scene'), scene = SCENE[pick] ? pick : auto, cm = (n, lo, hi, d) => Math.max(lo, Math.min(hi, Number(form.elements[n].value) || d)) * 10;
                const L = cm('L', 15, 45, 30), Hh = cm('Hh', 8, 25, 18), P = cm('P', 6, 20, 12), wall = X.color(form, 'wall', '#e9dcc0'), ink = X.color(form, 'ink', '#3d2c1e'), r = H().r, x = H().x, root = X.root(form, tr, st), re = scene === 'ferme' ? FARM : scene === 'atelier' ? SHOP : null;
                const cast = X.list(T, tr, root, 6).map(a => a.p).sort((a, b) => Number(!!(re && re.test(b.occ || ''))) - Number(!!(re && re.test(a.occ || '')))).slice(0, Math.max(0, Math.min(8, Number(form.elements.n.value) || 0)));
                const big = (inner, w, h, t) => (Z()?.tiles ? Z().tiles(inner, w, h, {title: t}).pages : [H().a4(`<svg x="10" y="10" width="190" height="277" viewBox="0 0 ${w} ${h}">${inner}</svg>`)]);
                const pages = [...big(backdrop(scene, L, Hh, wall), L, Hh, i18n('Le fond de la boîte')), ...big(floor(scene, L, P), L, P, i18n('Le sol'))];
                const side = (w, h) => ({w, h, svg: (x0, y0) => `<svg x="${x0}" y="${y0}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${scene === 'ferme' ? `<rect width="${w}" height="${h}" fill="#bfe3f5"/><path d="M0,${r(h * 0.6)} Q${r(w / 2)},${r(h * 0.5)} ${w},${r(h * 0.62)} V${h} H0Z" fill="#8ab17d"/>` : `<rect width="${w}" height="${h}" fill="${wall}"/>`}</svg><rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="none" stroke="#111" stroke-width="0.3" stroke-dasharray="1.6 1"/><text x="${r(x0 + w / 2)}" y="${r(y0 + h - 3)}" text-anchor="middle" font-size="3" fill="#555">${x(i18n('un côté'))}</text>`});
                const props = PROPS[scene].map(([nm, w, h], k) => ({w, h: h + 10, svg: (x0, y0) => `${propSvg(scene, k, x0, y0, w, h)}<rect x="${x0}" y="${y0 + h}" width="${w}" height="10" fill="#eee" stroke="#111" stroke-width="0.3" stroke-dasharray="1.6 1"/><text x="${r(x0 + w / 2)}" y="${r(y0 + h + 6)}" text-anchor="middle" font-size="2.6" fill="#555">${x(i18n('plie : {name}', {name: i18n(nm)}))}</text><rect x="${x0}" y="${y0}" width="${w}" height="${h + 10}" fill="none" stroke="#999" stroke-width="0.25" stroke-dasharray="1.6 1"/>`}));
                const figs = cast.map(p => ({w: 40, h: 88, svg: (x0, y0) => Y().figure(T, tr, p, x0, y0, ink)}));
                pages.push(...X.pack([side(P, Hh), side(P, Hh), ...props, ...figs], i18n('Les côtés, les objets et les personnages à découper')));
                return {pages, title: i18n('Le diorama : {scene}', {scene: i18n(SCENE[scene])}), name: `diorama-${scene}`, scene, cast};
            },
            after: (res, out) => { const top = Object.entries(occ).sort((a, b) => b[1] - a[1]).slice(0, 6);
                out.insertAdjacentHTML('afterbegin', `<p class="h-l21-note" data-dio-scene style="grid-column:1/-1">${esc(i18n('Le décor : {scene}.', {scene: i18n(SCENE[res.scene])}))} ${top.length ? esc(i18n('Les métiers de la famille : {list}.', {list: top.map(([o, n]) => `${o} (${n})`).join(', ')})) : esc(i18n('Aucun métier noté : la cuisine, comme dans toutes les maisons.'))}</p>`); }});
        X.setup(c.form, 'diorama'); X.acts(host, T, c);
    }
    F.push({key: 'diorama', group: 'creer', icon: '🏠', title: 'Le diorama d’époque en boîte à chaussures', desc: 'La ferme, l’atelier ou la cuisine d’autrefois selon les métiers de la famille : le fond, le sol, les meubles et les ancêtres à découper, à la taille de ta boîte.', render: renderDiorama});
    ext.tresorRelated.diorama = [[i18n('🏘️ La maquette de la maison de famille'), () => ext.tresors.open('maquette-maison')], [i18n('🏠 La pièce de 1900 à explorer'), () => ext.tresors.open('piece-1900')]];

    /* ═════════ 🌍 11. Le globe à plier en fuseaux ═════════ */
    const lonHit = (x0, x1, lon0) => { const a = x0 / 100, b = x1 / 100; if (b - a >= 300) return true; const da = ((a - lon0 + 540) % 360) - 180; return da <= 17 && da + (b - a) >= -17; };
    /** un fuseau de 30° (lon0 au milieu) : largeur gw, hauteur gh (mm) ; la mer, les terres de Natural Earth et les lieux */
    X.gore = (Wd, lon0, cx, top, gw, gh, sea, land, dot, places) => { const r = H().r, half = gw / 2, Yp = lat => top + (90 - lat) / 180 * gh, Xp = (lat, dl) => cx + dl / 15 * half * Math.cos(lat * Math.PI / 180), id = X.uid();
        let o = ''; for (let lat = 90; lat >= -90; lat -= 3) o += `${o ? 'L' : 'M'}${r(Xp(lat, 15))},${r(Yp(lat))}`; for (let lat = -90; lat <= 90; lat += 3) o += `L${r(Xp(lat, -15))},${r(Yp(lat))}`; o += 'Z';
        let d = ''; (Wd?.countries || []).forEach(c => { if (!lonHit(c.b[0], c.b[2], lon0)) return;
            c.r.forEach(ring => { let path = '', prev = null, ok = true, any = false, lx = null, ly = null;
                for (let i = 0; i + 1 < ring.length; i += 2) { const lat = ring[i + 1] / 100, dl = ((ring[i] / 100 - lon0 + 540) % 360) - 180; if (prev != null && Math.abs(dl - prev) > 180) { ok = false; break; } prev = dl; if (Math.abs(dl) < 17) any = true;
                    const px = Xp(lat, dl), py = Yp(lat); if (lx != null && Math.abs(px - lx) < 0.3 && Math.abs(py - ly) < 0.3) continue; path += `${path ? 'L' : 'M'}${r(px)},${r(py)}`; lx = px; ly = py; }
                if (ok && any && path) d += path + 'Z'; }); });
        let s = `<clipPath id="${id}"><path d="${o}"/></clipPath><path d="${o}" fill="${sea}"/><g clip-path="url(#${id})"><path d="${d}" fill="${land}" stroke="#555" stroke-width="0.12"/>`;
        [-60, -30, 0, 30, 60].forEach(lat => { s += `<line x1="${r(Xp(lat, -15))}" y1="${r(Yp(lat))}" x2="${r(Xp(lat, 15))}" y2="${r(Yp(lat))}" stroke="#fff" stroke-width="${lat ? 0.15 : 0.3}" opacity="0.8"/>`; });
        places.forEach(p => { const dl = ((p.lng - lon0 + 540) % 360) - 180; if (Math.abs(dl) > 15) return; const px = Xp(p.lat, dl), py = Yp(p.lat); s += `<circle cx="${r(px)}" cy="${r(py)}" r="${r(Math.max(0.6, gw / 40))}" fill="${dot}" stroke="#fff" stroke-width="0.15"/><text x="${r(px + gw / 30 + 0.4)}" y="${r(py - 0.4)}" font-size="${r(Math.max(1.6, gw / 14))}" font-weight="700" fill="#111" stroke="#fff" stroke-width="0.25" paint-order="stroke" font-family="system-ui,sans-serif">${p.no}</text>`; });
        return s + `</g><path d="${o}" fill="none" stroke="#111" stroke-width="0.3"/>`; };
    async function renderGlobe(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), pls = Y().places(T, tr).sort((a, b) => a.first - b.first || a.name.localeCompare(b.name)), Wd = await Promise.resolve(ext.L21t?.data?.('ne-monde-50m.json.gz')).catch(() => null);
        if (!pls.length) { host.innerHTML = T.empty(i18n('Aucun lieu de la famille n’a encore de latitude et de longitude.'), {icon: '🌍', hint: i18n('Ouvre un lieu dans Listes › Lieux et place-le sur la carte.')}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un globe à fabriquer : douze fuseaux à découper et à coller sur une balle (ou une boule de polystyrène) du diamètre choisi, avec les lieux de la famille numérotés. La carte du monde est celle de Natural Earth (domaine public), livrée avec l’app.'))}</p>`,
            controls: `<label>${esc(i18n('Diamètre de la balle (cm)'))}<input type="number" name="d" min="5" max="17" step="0.5" value="8" style="width:5em"></label>
                <label>${esc(i18n('Lieux numérotés'))}<input type="number" name="n" min="1" max="60" value="30" style="width:5em"></label>
                ${X.colorSlot('sea', i18n('La mer'), '#9ccbe8')}${X.colorSlot('land', i18n('Les terres'), '#f3e2b8')}${X.colorSlot('dot', i18n('Les lieux'), '#c0392b')}`,
            draw: form => {
                const D = Math.max(50, Math.min(170, (Number(String(form.elements.d.value).replace(',', '.')) || 8) * 10)), gw = Math.PI * D / 12, gh = Math.PI * D / 2, land = gh <= 160, per = Math.min(12, Math.floor((land ? 275 : 188) / gw)), r = H().r, x = H().x;
                const places = pls.slice(0, Math.max(1, Math.min(60, Number(form.elements.n.value) || 30))).map((p, i) => ({...p, no: i + 1})), mean = places.reduce((t, p) => t + p.lng, 0) / places.length, start = mean - 15;
                const sea = X.color(form, 'sea', '#9ccbe8'), lnd = X.color(form, 'land', '#f3e2b8'), dot = X.color(form, 'dot', '#c0392b'), pages = [], PW = land ? 297 : 210;
                const legend = places.map(p => `${p.no}. ${p.name}${p.first < 9999 ? ` (${p.first})` : ''}`);
                for (let k0 = 0; k0 < 12; k0 += per) { const n = Math.min(per, 12 - k0), x0 = (PW - n * gw) / 2; let s = `<text x="${PW / 2}" y="9" text-anchor="middle" font-size="4.5" font-weight="700">${x(i18n('Le globe de la famille : fuseaux {a} à {b} sur 12 · balle de {d} cm', {a: String(k0 + 1), b: String(k0 + n), d: String(D / 10).replace('.', ',')}))}</text>`;
                    for (let k = 0; k < n; k++) s += X.gore(Wd, start + 15 + 30 * (k0 + k), x0 + (k + 0.5) * gw, 13, gw, gh, sea, lnd, dot, places);
                    if (land && k0 === 0 && per >= 12) { const yy = 13 + gh + 7; s += H().lines(14, r(yy), [i18n('Découpe autour des fuseaux sans les séparer à l’équateur, puis colle les bords deux à deux sur la balle, en partant du milieu.')], 3, 1.3);
                        legend.slice(0, Math.max(0, Math.floor((205 - yy - 5) / 3.6)) * 3).forEach((l, i, arr) => { const col = Math.floor(i / Math.ceil(arr.length / 3)); s += `<text x="${14 + col * 92}" y="${r(yy + 6 + (i % Math.ceil(arr.length / 3)) * 3.6)}" font-size="2.8">${x(H().wrap(l, 60)[0])}</text>`; }); }
                    else s += `<text x="${PW / 2}" y="${r(13 + gh + 6)}" text-anchor="middle" font-size="3">${x(i18n('Découpe autour des fuseaux sans les séparer à l’équateur, puis colle les bords deux à deux sur la balle, en partant du milieu.'))}</text>`;
                    pages.push(H().a4(s, land)); }
                if (!(land && per >= 12) || legend.length > 3 * Math.floor((205 - (13 + gh + 7) - 5) / 3.6)) {
                    let g = `<text x="${PW / 2}" y="16" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Les lieux de la famille sur le globe'))}</text>`; legend.forEach((l, i) => { g += `<text x="${14 + Math.floor(i / 40) * (PW / 2 - 4)}" y="${r(28 + (i % 40) * (land ? 4.2 : 6.2))}" font-size="${land ? 3.2 : 4}">${x(H().wrap(l, land ? 80 : 50)[0])}</text>`; }); pages.push(H().a4(g, land)); }
                return {pages, land, title: i18n('Le globe de la famille'), name: 'globe-fuseaux', places, D};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<div style="grid-column:1/-1" data-globe-legend><p class="h-l21-note">${esc(i18n('Fuseaux de {w} × {h} mm, pour une balle de {d} cm.', {w: String(Math.round(Math.PI * res.D / 12)), h: String(Math.round(Math.PI * res.D / 2)), d: String(res.D / 10).replace('.', ',')}))} ${H().src('https://www.naturalearthdata.com/about/terms-of-use/', i18n('Carte du monde : Natural Earth (domaine public)'))}</p><ol class="h-l27-list">${res.places.map(p => `<li>${esc(p.name)}${p.first < 9999 ? ` · ${p.first}` : ''}</li>`).join('')}</ol></div>`)});
        X.setup(c.form, 'globe'); X.acts(host, T, c);
    }
    F.push({key: 'globe-fuseaux', group: 'lieux', icon: '🌍', title: 'Le globe à plier de la famille', desc: 'Douze fuseaux à découper et coller sur une balle, la carte du monde et les lieux de la famille numérotés : la famille sur un vrai petit globe.', render: renderGlobe});
    ext.tresorRelated['globe-fuseaux'] = [[i18n('🌐 Les pays de la famille'), () => ext.tresors.open('pays-famille')], [i18n('🌍 Le tour du monde des ancêtres'), () => ext.tresors.open('tour-du-monde')]];

    /* ═════════ ☕ 12. Le bandeau de tasse ═════════ */
    async function renderMug(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '☕'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un bandeau à glisser dans une tasse transparente à double paroi, ou à faire imprimer sur une tasse : 20 × 9 cm par défaut, à régler selon ta tasse. Les traits fins marquent la découpe ; la bande près des bords reste libre pour l’anse.'))}</p>`,
            controls: `${X.rootSel(T, tr, st)}${X.gensSeg([2, 3, 4, 5], 4)}
                <label>${esc(i18n('Largeur (mm)'))}<input type="number" name="w" min="120" max="260" value="200" style="width:5.5em"></label><label>${esc(i18n('Hauteur (mm)'))}<input type="number" name="h" min="50" max="120" value="90" style="width:5.5em"></label>
                <div><span class="pk-lab">${esc(i18n('Le dessin'))}</span>${H().seg('kind', [['faces', i18n('Les portraits')], ['frise', i18n('La frise')], ['names', i18n('Les prénoms')]], 'faces')}</div>
                <label>${esc(i18n('Le texte'))}<input name="title" maxlength="40" value="${esc(i18n('Famille {name}', {name: X.surname(T, tr, st)}))}"></label>
                <label class="checkbox-line"><input type="checkbox" name="handle" checked> ${esc(i18n('Marquer la place de l’anse'))}</label><label class="checkbox-line"><input type="checkbox" name="mirror"> ${esc(i18n('En miroir (papier transfert)'))}</label>
                ${X.colorSlot('bg', i18n('Le fond'), '#fdf6e3')}${X.colorSlot('ink', i18n('Les écritures'), '#3d2c1e')}`,
            draw: form => {
                const root = X.root(form, tr, st), w = Math.max(120, Math.min(260, Number(form.elements.w.value) || 200)), h = Math.max(50, Math.min(120, Number(form.elements.h.value) || 90)), x0 = (297 - w) / 2, y0 = (210 - h) / 2, bg = X.color(form, 'bg', '#fdf6e3'), ink = X.color(form, 'ink', '#3d2c1e'), r = H().r, x = H().x;
                const kind = H().segVal(form, 'kind') || 'faces', title = form.elements.title.value.trim(), list = X.list(T, tr, root, X.gens(form, 4)).sort((a, b) => a.gen - b.gen || a.sosa - b.sosa).map(a => a.p), m = form.elements.handle.checked ? 12 : 4, iw = w - 2 * m, top = y0 + (title ? h * 0.2 : 4);
                let s = `<rect x="${r(x0)}" y="${r(y0)}" width="${w}" height="${h}" fill="${bg}"/>`;
                if (title) s += `<text x="${r(x0 + w / 2)}" y="${r(y0 + h * 0.14)}" text-anchor="middle" font-size="${r(Math.min(h * 0.11, iw * 1.7 / Math.max(8, title.length)))}" font-weight="800" fill="${ink}">${x(title)}</text>`;
                const ah = y0 + h - top - 3;
                if (kind === 'faces') { const n = Math.min(list.length, Math.max(3, Math.floor(iw / (ah * 0.62)))), sl = iw / Math.max(1, n), rr = Math.min(ah * 0.3, sl * 0.4);
                    list.slice(0, n).forEach((p, i) => { const cx = x0 + m + (i + 0.5) * sl, cy = top + rr + 2, fz = Math.min(4.2, sl / 6); s += X.disc(T, p, cx, cy, rr, ink) + `<text x="${r(cx)}" y="${r(cy + rr + fz + 2)}" text-anchor="middle" font-size="${r(fz)}" font-weight="700" fill="${ink}">${x(H().wrap(Y().first(p) || T.name(p), Math.floor(sl / (fz * 0.55)))[0])}</text><text x="${r(cx)}" y="${r(cy + rr + 2 * fz + 3)}" text-anchor="middle" font-size="${r(fz * 0.8)}" fill="${ink}">${x(T.life(p))}</text>`; }); }
                else if (kind === 'frise') { const dated = list.filter(p => p.by).sort((a, b) => a.by - b.by), y1 = X.year(), ya = dated[0]?.by || y1 - 100, ax = top + ah * 0.5, xa = y => x0 + m + (y - ya) / Math.max(1, y1 - ya) * iw;
                    s += `<line x1="${r(x0 + m)}" y1="${r(ax)}" x2="${r(x0 + w - m)}" y2="${r(ax)}" stroke="${ink}" stroke-width="0.8"/>`; for (let y = Math.ceil(ya / 50) * 50; y <= y1; y += 50) s += `<text x="${r(xa(y))}" y="${r(ax + 4)}" text-anchor="middle" font-size="2.6" fill="${ink}">${y}</text>`;
                    dated.slice(0, 16).forEach((p, i) => { const px = xa(p.by), up = i % 2 === 0, ly = up ? ax - 6 - (i % 4 === 0 ? 0 : ah * 0.18) : ax + 9 + (i % 4 === 1 ? 0 : ah * 0.18); s += `<circle cx="${r(px)}" cy="${r(ax)}" r="1.3" fill="${ink}"/><line x1="${r(px)}" y1="${r(ax)}" x2="${r(px)}" y2="${r(ly + (up ? 1 : -3))}" stroke="${ink}" stroke-width="0.25"/><text x="${r(px)}" y="${r(ly)}" text-anchor="middle" font-size="2.8" fill="${ink}">${x(`${Y().first(p)} ${p.by}`)}</text>`; }); }
                else { const words = [...new Set(list.map(p => Y().first(p)).filter(Boolean))], fz = Math.min(ah / 4.5, 9); let line = '', yy = top + fz, out = '';
                    const flush = () => { if (line) out += `<text x="${r(x0 + w / 2)}" y="${r(yy)}" text-anchor="middle" font-size="${r(fz)}" fill="${ink}" font-style="italic">${x(line)}</text>`; yy += fz * 1.35; line = ''; };
                    words.forEach(wd => { if ((line + ' · ' + wd).length * fz * 0.5 > iw && line) flush(); line = line ? `${line} · ${wd}` : wd; }); flush(); s += out; }
                if (form.elements.mirror.checked) s = `<g transform="translate(${r(2 * x0 + w)} 0) scale(-1 1)">${s}</g>`;
                if (form.elements.handle.checked) s += `<rect x="${r(x0)}" y="${r(y0)}" width="${m}" height="${h}" fill="#000" opacity="0.05"/><rect x="${r(x0 + w - m)}" y="${r(y0)}" width="${m}" height="${h}" fill="#000" opacity="0.05"/><text x="${r(x0 + m / 2)}" y="${r(y0 + h + 6)}" text-anchor="middle" font-size="2.6" fill="#777">${x(i18n('anse'))}</text><text x="${r(x0 + w - m / 2)}" y="${r(y0 + h + 6)}" text-anchor="middle" font-size="2.6" fill="#777">${x(i18n('anse'))}</text>`;
                const mk = (cx, cy, dx, dy) => `<line x1="${r(cx + dx * 3)}" y1="${r(cy)}" x2="${r(cx + dx * 10)}" y2="${r(cy)}" stroke="#111" stroke-width="0.25"/><line x1="${r(cx)}" y1="${r(cy + dy * 3)}" x2="${r(cx)}" y2="${r(cy + dy * 10)}" stroke="#111" stroke-width="0.25"/>`;
                s += mk(x0, y0, -1, -1) + mk(x0 + w, y0, 1, -1) + mk(x0, y0 + h, -1, 1) + mk(x0 + w, y0 + h, 1, 1) + `<rect x="${r(x0)}" y="${r(y0)}" width="${w}" height="${h}" fill="none" stroke="#bbb" stroke-width="0.15"/>`;
                s += `<text x="148.5" y="${r(y0 - 12)}" text-anchor="middle" font-size="3.6">${x(i18n('Bandeau de tasse : {w} × {h} mm · imprimer à 100 %', {w: String(w), h: String(h)}))}</text>`;
                return {pages: [H().a4(s, true)], land: true, title: i18n('Le bandeau de tasse'), name: 'bandeau-tasse'};
            }});
        X.setup(c.form, 'bandeau-tasse'); X.acts(host, T, c);
    }
    F.push({key: 'bandeau-tasse', group: 'creer', icon: '☕', title: 'Le bandeau de tasse de la famille', desc: 'Un bandeau de 20 × 9 cm (réglable) avec les portraits, la frise ou les prénoms de la famille : à glisser dans une tasse transparente ou à faire imprimer.', render: renderMug});
    ext.tresorRelated['bandeau-tasse'] = [[i18n('👕 Le motif de tee-shirt ou de sac de la cousinade'), () => ext.tresors.open('motif-cousinade')]];

    /* ═════════ 🏷 13. La planche d'autocollants ═════════ */
    // les formats courants de feuilles d'étiquettes A4 : [code, nom, colonnes, rangées, largeur, hauteur, marge haut, marge gauche, écart horizontal, écart vertical, rond]
    const FMT = [['21', N('21 étiquettes 63,5 × 38,1 mm (3 × 7)'), 3, 7, 63.5, 38.1, 15.15, 7.21, 2.54, 0, 0], ['24', N('24 étiquettes 70 × 37 mm (3 × 8)'), 3, 8, 70, 37, 0.5, 0, 0, 0, 0],
        ['14', N('14 étiquettes 99,1 × 38,1 mm (2 × 7)'), 2, 7, 99.1, 38.1, 15.15, 4.65, 2.54, 0, 0], ['8', N('8 étiquettes 99,1 × 67,7 mm (2 × 4)'), 2, 4, 99.1, 67.7, 13, 4.65, 2.54, 0, 0],
        ['65', N('65 étiquettes 38,1 × 21,2 mm (5 × 13)'), 5, 13, 38.1, 21.2, 10.7, 4.65, 2.54, 0, 0], ['r40', N('24 ronds de 40 mm (4 × 6)'), 4, 6, 40, 40, 13.5, 18, 4.67, 6, 1], ['perso', N('Sur mesure (mes dimensions)')]];
    const FIELDS = [['cols', N('Colonnes'), 1, 10], ['rows', N('Rangées'), 1, 20], ['lw', N('Largeur (mm)'), 10, 210], ['lh', N('Hauteur (mm)'), 10, 297], ['top', N('Marge du haut (mm)'), 0, 40], ['left', N('Marge de gauche (mm)'), 0, 40], ['gx', N('Écart entre colonnes (mm)'), 0, 20], ['gy', N('Écart entre rangées (mm)'), 0, 20]];
    async function renderStickers(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '🏷'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Les portraits et les prénoms des ancêtres sur une feuille d’étiquettes autocollantes : choisis le format écrit sur ta boîte (ou tes propres mesures). Fais d’abord un essai sur une feuille blanche, pose-la sur la planche à contre-jour, et règle le décalage si besoin.'))}</p>`,
            controls: `<label>${esc(i18n('Le format'))}<select name="fmt">${FMT.map(f => `<option value="${f[0]}">${esc(i18n(f[1]))}</option>`).join('')}</select></label>
                ${FIELDS.map(([n, l, a, b]) => `<label>${esc(i18n(l))}<input type="number" name="${n}" min="${a}" max="${b}" step="0.01" style="width:5.5em"></label>`).join('')}
                <label class="checkbox-line"><input type="checkbox" name="round"> ${esc(i18n('Étiquettes rondes'))}</label>
                <label>${esc(i18n('Décalage à droite (mm)'))}<input type="number" name="dx" min="-5" max="5" step="0.5" value="0" style="width:5em"></label><label>${esc(i18n('Décalage vers le bas (mm)'))}<input type="number" name="dy" min="-5" max="5" step="0.5" value="0" style="width:5em"></label>
                <div><span class="pk-lab">${esc(i18n('Sur chaque étiquette'))}</span>${H().seg('show', [['pf', i18n('Portrait et prénom')], ['p', i18n('Le prénom')], ['full', i18n('Portrait, nom et dates')]], 'pf')}</div>
                ${X.rootSel(T, tr, st)}${X.gensSeg([2, 3, 4, 5, 6], 4)}
                <div><span class="pk-lab">${esc(i18n('Remplir avec'))}</span>${H().seg('fill', [['all', i18n('Tous les ancêtres')], ['one', i18n('La personne choisie seulement')]], 'all')}</div>
                <label>${esc(i18n('Planches'))}<input type="number" name="sheets" min="1" max="10" value="1" style="width:5em"></label>
                <label class="checkbox-line"><input type="checkbox" name="outline" checked> ${esc(i18n('Montrer les contours (pour l’essai)'))}</label>
                ${X.colorSlot('bg', i18n('Le fond'), '#fff8e7')}${X.colorSlot('ink', i18n('Les écritures'), '#1b3a5c')}`,
            draw: form => {
                const e = form.elements, f = FMT.find(o => o[0] === e.fmt.value) || FMT[0], num = (n, d, a, b) => Math.max(a, Math.min(b, Number(e[n].value) || d));
                const [cols, rows, lw, lh, top, left, gx, gy, round] = f[0] === 'perso' ? [num('cols', 3, 1, 10), num('rows', 7, 1, 20), num('lw', 63.5, 10, 210), num('lh', 38.1, 10, 297), num('top', 0, 0, 40), num('left', 0, 0, 40), num('gx', 0, 0, 20), num('gy', 0, 0, 20), e.round.checked ? 1 : 0] : f.slice(2);
                const dx = Number(e.dx.value) || 0, dy = Number(e.dy.value) || 0, show = H().segVal(form, 'show') || 'pf', bg = X.color(form, 'bg', '#fff8e7'), ink = X.color(form, 'ink', '#1b3a5c'), r = H().r, x = H().x, root = X.root(form, tr, st);
                const who = H().segVal(form, 'fill') === 'one' ? [root] : X.list(T, tr, root, X.gens(form, 4)).sort((a, b) => a.sosa - b.sosa).map(a => a.p), sheets = num('sheets', 1, 1, 10), per = cols * rows, pages = [];
                if (left + cols * lw + (cols - 1) * gx > 210.5 || top + rows * lh + (rows - 1) * gy > 297.5) return {empty: T.empty(i18n('Ces mesures dépassent la feuille A4 : vérifie les marges et les dimensions.'), {icon: '🏷'})};
                const label = (p, lx, ly) => { const id = X.uid(), cx = lx + lw / 2, cy = ly + lh / 2, mn = Math.min(lw, lh);
                    let s = `<clipPath id="${id}">${round ? `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(mn / 2)}"/>` : `<rect x="${r(lx)}" y="${r(ly)}" width="${lw}" height="${lh}" rx="1.5"/>`}</clipPath><g clip-path="url(#${id})"><rect x="${r(lx)}" y="${r(ly)}" width="${lw}" height="${lh}" fill="${bg}"/>`;
                    const first = Y().first(p) || T.name(p);
                    if (show === 'p') s += `<text x="${r(cx)}" y="${r(cy + mn * 0.1)}" text-anchor="middle" font-size="${r(Math.min(mn * 0.32, lw * 1.6 / Math.max(4, first.length)))}" font-weight="700" fill="${ink}">${x(first)}</text>`;
                    else if (round || lw < lh * 1.3) { const rr = mn * 0.24; s += X.disc(T, p, cx, cy - mn * 0.14, rr, ink) + `<text x="${r(cx)}" y="${r(cy + mn * 0.24)}" text-anchor="middle" font-size="${r(Math.min(mn * 0.13, lw * 1.5 / Math.max(5, first.length)))}" font-weight="700" fill="${ink}">${x(first)}</text>`;
                        if (show === 'full') s += `<text x="${r(cx)}" y="${r(cy + mn * 0.36)}" text-anchor="middle" font-size="${r(mn * 0.07)}" fill="${ink}">${x(T.life(p))}</text>`; }
                    else { const ph = lh - 4, pw = r(ph * 0.8), tx = lx + 4 + pw, fz = Math.min(lh * 0.22, (lw - pw - 6) * 1.6 / Math.max(5, first.length)); s += H().face(T, p, r(lx + 2), r(ly + 2), pw, ph);
                        if (show === 'full') s += H().lines(r(tx), r(cy - lh * 0.08), H().wrap(T.name(p), Math.max(6, Math.floor((lw - pw - 6) / (lh * 0.08)))).slice(0, 2), r(Math.min(lh * 0.16, 5)), 1.15, `font-weight="700" fill="${ink}"`) + `<text x="${r(tx)}" y="${r(cy + lh * 0.3)}" font-size="${r(Math.min(lh * 0.1, 3.4))}" fill="${ink}">${x(T.life(p))}</text>`;
                        else s += `<text x="${r(tx)}" y="${r(cy + fz * 0.35)}" font-size="${r(fz)}" font-weight="700" fill="${ink}">${x(first)}</text>`; }
                    s += '</g>'; if (e.outline.checked) s += round ? `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(mn / 2)}" fill="none" stroke="#999" stroke-width="0.2"/>` : `<rect x="${r(lx)}" y="${r(ly)}" width="${lw}" height="${lh}" rx="1.5" fill="none" stroke="#999" stroke-width="0.2"/>`;
                    return s; };
                for (let sh = 0; sh < sheets; sh++) { let s = '';
                    for (let k = 0; k < per; k++) s += label(who[(sh * per + k) % who.length], left + dx + (k % cols) * (lw + gx), top + dy + Math.floor(k / cols) * (lh + gy));
                    pages.push(H().a4(s)); }
                return {pages, title: i18n('La planche d’autocollants'), name: 'planche-autocollants', per, dims: [cols, rows, lw, lh, top, left, gx, gy]};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<p class="h-l21-note" data-st-sum style="grid-column:1/-1">${esc(i18n('{n} étiquettes de {w} × {h} mm par feuille ; marges : {t} mm en haut, {l} mm à gauche.', {n: String(res.per), w: String(res.dims[2]).replace('.', ','), h: String(res.dims[3]).replace('.', ','), t: String(res.dims[4]).replace('.', ','), l: String(res.dims[5]).replace('.', ',')}))}</p>`)});
        const fillFmt = () => { const f = FMT.find(o => o[0] === c.form.elements.fmt.value); if (!f || f[0] === 'perso') return; FIELDS.forEach(([n], i) => { c.form.elements[n].value = String(f[2 + i]); }); c.form.elements.round.checked = !!f[10]; };
        X.setup(c.form, 'autocollants'); fillFmt(); c.form.addEventListener('change', e => { if (e.target.name === 'fmt') fillFmt(); });
        c.form.addEventListener('input', e => { if (FIELDS.some(([n]) => n === e.target.name) && c.form.elements.fmt.value !== 'perso') { c.form.elements.fmt.value = 'perso'; c.redraw(); } });
        X.acts(host, T, c);
    }
    F.push({key: 'planche-autocollants', group: 'creer', icon: '🏷', title: 'La planche d’autocollants des ancêtres', desc: 'Les portraits et les prénoms des ancêtres aux formats courants des feuilles d’étiquettes A4 (ou à tes mesures), avec le réglage des marges et du décalage.', render: renderStickers});
    ext.tresorRelated['planche-autocollants'] = [[i18n('🏷️ Les étiquettes de la famille'), () => ext.tresors.open('etiquettes')], [i18n('🧲 Les portraits-aimants'), () => ext.tresors.open('portraits-aimants')]];
})();
