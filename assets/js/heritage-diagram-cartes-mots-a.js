/* LCNDA — 🗺️✍ Cartes à mots, première moitié (cartes 1 à 6 de la maquette validée docs/design/cartes-a-mots.html) : les dessins.
 * Gros fichier, chargé à la demande (groupe « cartes-mots-a ») après app-cartes-mots-core.js ; les noms, les tableaux, les réglages et les
 * exemples sont dans heritage-diagram-cartes-mots-a-def.js.
 *   cmunmot — un mot par zone ; cmmamie — la France vue par Mamie ; cmseule — la carte qui s'écrit toute seule ;
 *   cmparler — comment on dit chez nous ; cmrecords — les records de la famille ; cmcontre — mot contre mot.
 * Les fonds, le cadrage, la projection et l'attribution : ceux des autres cartes (ext.diagramCartes). Le plus grand mot dans une forme : app-cartes-mots-core.js.
 * Le dessin est fait de morceaux nommés (ext.diagramTard.pc) : fond, voisins, ombre, zone:19, mot:19, rappel:19, num:19, liste:19, nom:19…
 * Essai : tests/test-diagrammes-cartes-mots-a.js. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const TD = ext.diagramTard, H = ext.diagramLot17?.H, GC = ext.diagramCartes, K = root.LCNDA_CARTES_MOTS, DEF = ext.cartesMotsA;
    if (!TD || !H || !GC || !K || !DEF || DEF.pret) return;
    const {i18n, num, color, clamp, r1, fmt, rowsOf, str, fold, mix, pick, rnd, yearOf, shownYear} = H, {pc, idOf} = TD;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const n0 = (v, d) => (Number.isFinite(num(v)) ? num(v) : d), tip = s => (s ? `<title>${esc(s)}</title>` : ''), an = y => String(Math.round(y));

    /* ═════════ Une petite mémoire : les zones en pixels d'un fond, à une taille (le moteur y garde ses calculs : ▶ va vite) ═════════ */
    const MEM = new Map(), garde = (k, f) => { let v = MEM.get(k); if (v !== undefined) { MEM.delete(k); MEM.set(k, v); return v; } v = f(); MEM.set(k, v); if (MEM.size > 24) MEM.delete(MEM.keys().next().value); return v; };

    /* ═════════ L'allure : habillage, couleurs, police ═════════ */
    function policeDe(v, def) {
        if (K.POLICES[v]) return K.POLICES[v]; let f = null; try { f = v && root.LCNDA_FONTS?.LIST?.find(x => x[0] === v); } catch (_) {} if (!f) return K.POLICES[def] || K.POLICES.gras;
        const css = String(root.LCNDA_FONTS.stack?.(v) || f[2] || f[1]); return /mono|courier|typewriter|machine/i.test(css + f[1]) ? {css, poids: 700, k: 1, mono: .64} : {css, poids: 700, k: 1.17};
    }
    function allureDe(o, W, hab, pol) {
        const k = K.HABILLAGES[o.hab] ? o.hab : hab, t = K.HABILLAGES[k], bd = o.cq?.bd || {}, u = clamp(W / 868, .42, 4), th = {...t, k, u};
        th.fond = color(o.cFond || o.cq?.sea || o.seaColor, t.fond); th.trait = color(o.cTrait || bd.zones?.c || o.borderColor, t.trait); th.ep = clamp(n0(o.ep, t.ep), 0, 14) * Math.max(.55, u);
        th.encre = color(o.cEncre, t.encre); th.vide = color(o.cVide, t.vide); th.terre = color(o.landColor || bd.ctx?.c, mix(th.fond, th.vide, .55)); th.sombre = K.clarte(th.fond) < .2; th.police = policeDe(o.pol, pol);
        if (o.graisse) th.police = {...th.police, poids: clamp(n0(o.graisse, th.police.poids), 300, 900)};
        return th;
    }
    /** la i-ème couleur : celles de l'habillage, ou la palette choisie ; au-delà, des teintes voisines */
    const couleurN = (spec, th, i) => { if (spec.o?.palette || Array.isArray(spec.o?.colors)) return pick(spec, i); const p = th.pal, n = p.length, c = p[i % n], t = Math.floor(i / n) % 3; return t ? mix(c, t === 1 ? (th.sombre ? '#ffffff' : '#2b1d12') : (th.sombre ? th.fond : '#ffffff'), th.matiere === 'trame' ? .18 : .3) : c; };
    /** l'encre d'un mot posé sur cette couleur */
    const encreSur = (th, c, o = {}) => (o.cMot ? color(o.cMot, th.encre) : th.matiere === 'craie' ? th.encre : th.matiere === 'lueur' ? '#ffffff' : K.encre(c));
    const fontAttrs = p => `font-family="${esc(p.css)}" font-weight="${p.poids || 700}"${p.penche ? ' font-style="italic"' : ''}`;
    const PETITE = {css: 'Inter,"Segoe UI",Roboto,Arial,sans-serif', poids: 600, k: 1.04}; // les petits textes : toujours lisibles

    /* ═════════ Le fond : ext.diagramCartes, zones en pixels, vignettes des îles ═════════ */
    const NU = {__frame: {bare: true}}, RIEN = () => ({}); // drawBase « nu » : seulement les tracés
    const tracesDe = (base, pr, w, h) => GC.drawBase({o: NU}, base, null, pr, w, h, RIEN, 'x').zones;
    const cleZone = z => String(z.id || K.plat(z.name));
    /** des anneaux allégés (un point tous les tol pixels, sans les miettes) : pour les ombres, les reflets et les découpes */
    const leger = (rings, tol, dx = 0, dy = 0) => { let s = ''; for (const r of rings) { if (Math.abs(K.aire(r)) < tol * tol * 2) continue; let l = null, t = '', n = 0; for (const p of r) { if (l && Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) < tol * 1.3) continue; t += (l ? 'L' : 'M') + Math.round(p[0] + dx) + ' ' + Math.round(p[1] + dy); l = p; n++; } if (n > 2) s += t + 'Z'; } return s; };
    function fondDe(spec, W, o = spec.o || {}, motIles = false) {
        const M = GC.MAPS[GC.mapOf(o)], com = GC.levelOf(o)[0] === 'com', zb = M.zoneBase && (o.frame === 'zone' || com) ? M.zoneBase : '';
        let view = GC.viewOf(o); const id = GC.baseIdOf(o, view), cid = GC.ctxIdOf(o, id, view), wait = GC.needBases({...spec, o}, W, [zb, id, cid].filter(Boolean)); if (wait) return {wait};
        view = GC.viewOf(o); const base = GC.loaded(id), ctx = cid ? GC.loaded(cid) : null, hh = num(o.height), air = clamp(n0(o.air, 4), 0, 60) / 200;
        if (air && view[2] - view[0] < 200) { const dx = (view[2] - view[0]) * air, dy = (view[3] - view[1]) * air; view = [Math.max(-180, view[0] - dx), Math.max(-85, view[1] - dy), Math.min(180, view[2] + dx), Math.min(85, view[3] + dy)]; }
        const pr = GC.fitProj(GC.projOf(o, view), view, W, hh > 0 ? clamp(hh, 120, 3000) : W * 1.3, !(hh > 0)), HT = Math.round(pr.h);
        const ilesOn = !GC.okFrame(o.__frame) && !o.frame && !!M.insets && o.insets !== false, I = GC.islesCfg(o), iles = ilesOn ? GC.islandGroups(o, base) : [];
        pr.allOutre = !ilesOn; if (iles.length) pr.away = new Set(iles.flatMap(g => g.zs));
        const cle = [base.id, pr.kind, view.map(v => Math.round(v * 1e3) / 1e3).join(), Math.round(W), HT, ilesOn ? 1 : 0, motIles ? 1 : 0, JSON.stringify(o.isles || 0)].join('|');
        const Z = garde('z|' + cle, () => {
            const zones = tracesDe(base, pr, W, HT).map(({z, d}) => ({z, d, rings: K.anneaux(d)})).filter(x => x.rings.length), vig = [];
            // les vignettes des îles : 2 colonnes en bas à gauche, ou une colonne, une rangée, à la main (⚙️ Personnaliser → Zooms et îles)
            const list = iles.filter(g => !I.hide.has(g.k)), S = clamp(Math.min(W * .115, HT * .14, 150) * I.size, 30, Math.min(W * .42, HT * .45, 260)), e = Math.max(3, S * .08), pas = S + e, n = list.length;
            list.forEach((g, i) => {
                let x, y; if (I.pos === 'left' || I.pos === 'right') { const per = Math.max(1, Math.floor((HT - e) / pas)), c = Math.floor(i / per), nr = Math.min(per, n - c * per); y = HT - (nr - i % per) * pas; x = I.pos === 'left' ? e + c * pas : W - (c + 1) * pas; }
                else if (I.pos === 'bottom') { const per = Math.max(1, Math.floor((W * .92 - e) / pas)); x = e + (i % per) * pas; y = HT - (Math.ceil(n / per) - Math.floor(i / per)) * pas; }
                else { const nr = Math.ceil(n / 2); x = e + (i % 2) * pas; y = HT - (nr - Math.floor(i / 2)) * pas; }
                if (I.pos === 'free' && I.at[g.k]) { x = I.at[g.k][0] * W; y = I.at[g.k][1] * HT; } x = clamp(x, 0, Math.max(0, W - S)); y = clamp(y, 0, Math.max(0, HT - S));
                const t = Math.min(clamp(S / 8, 9, 13), (S - 4) / Math.max(1, K.textW(g.name) * 1.02)), cap = t * 1.4, mh = Math.max(10, S - cap - (motIles ? 15 * Math.max(.8, Math.min(1.2, W / 868)) : 0)), b = g.bbox, mx = Math.max(.05, (b[2] - b[0]) * .08), my = Math.max(.05, (b[3] - b[1]) * .08);
                const ipr = GC.fitProj('laea', [b[0] - mx, b[1] - my, b[2] + mx, b[3] + my], S, mh, false); ipr.allOutre = true; const dans = new Set(g.zs);
                tracesDe(base, ipr, S, mh).forEach(({z, d}) => { if (!dans.has(z)) return; const rings = K.anneaux(d).map(r => r.map(p => [p[0] + x, p[1] + y + cap])); if (rings.length) zones.push({z, d: K.trace(rings), rings, vig: g.k}); });
                vig.push({k: g.k, nom: g.name, x, y, s: S, cap, t});
            });
            const vus = new Set(); zones.forEach(q => { let c = cleZone(q.z); while (vus.has(c)) c += '-' + K.plat(q.z.parent || 'bis'); vus.add(c); q.cle = c; });
            return {zones, vig, voisins: ctx ? garde('v|' + cle, () => tracesDe(ctx, pr, W, HT).map(q => leger(K.anneaux(q.d), 1.6)).join('')) : ''};
        });
        const F = {base, pr, W, H: HT, cle, motIles, com, zones: Z.zones, vig: Z.vig, voisins: Z.voisins, cadres: Z.vig.map(v => [v.x, v.y, v.s, v.s]), attribution: GC.attrOf(base, ctx), parZ: new Map(Z.zones.map(q => [q.z, q]))};
        F.trouve = nom => { const m = GC.zoneOfRow(spec, base, nom); if (m.z || base.communes) return m; const q = K.trouve(base.zones, nom); return q.z ? q : {z: null, why: q.choix.length > 1 ? 'homonymes' : m.why || ''}; };
        return F;
    }
    /** qui touche qui (les limites communes des zones du fond), une fois par fond */
    const limites = F => garde('w|' + F.base.id, () => (F.base.zones.length > 1500 ? [] : K.voisines(F.base.zones.map(z => z.polys.flat()))));
    /** des zones réunies en une seule forme : les limites communes disparaissent */
    function union(F, qs) {
        const dedans = qs.filter(q => !q.vig), T = dedans.length ? dedans : qs; if (T.length === 1) return T[0];
        const ids = T.map(q => q.cle).sort().join(',');
        return garde(`u|${F.cle}|${ids}`, () => {
            if (T[0].vig) { const rings = T.flatMap(q => q.rings); return {d: K.trace(rings), rings}; }
            const R = K.reunit(T.map(q => q.z.polys.flat())), polys = R.map(r => [Float64Array.from(r.flat())]), faux = {id: `cm:${F.base.id}:${ids}`, zones: [{i: 0, id: 'u', name: '', polys, bbox: K.boite(R), label: [0, 0]}]}, d = tracesDe(faux, F.pr, F.W, F.H)[0]?.d || '';
            return {d, rings: K.anneaux(d)};
        });
    }

    /* ═════════ Les lignes du tableau, chacune sur sa zone ═════════ */
    /** « Bretagne : crêpes » tapé ou collé dans la case de la zone est coupé tout seul ; perdus : ce qui n'est pas sur cette carte */
    function surZones(F, lignes, champ = 'mot') {
        const par = new Map(), perdus = [];
        lignes.forEach((r, i) => {
            const nom = str(r.zone, 120); if (!nom) return; let mot = champ ? str(r[champ], 200) : '', q = F.trouve(nom);
            if (!q.z && champ && !mot) { const [a, b] = K.coupe(nom); if (b) { const y = F.trouve(a); if (y.z) { q = y; mot = b; } } }
            if (!q.z) { if (perdus.length < 40) perdus.push(nom + (q.why === 'homonymes' ? ' ' + i18n('(plusieurs zones de ce nom : ajoute le département)') : '')); return; }
            const l = par.get(q.z), e = {r, mot, z: q.z, i}; if (l) l.push(e); else par.set(q.z, [e]);
        });
        return {par, perdus};
    }
    /** le fond et les lignes posées dessus ; des îles qui ont un mot : leur vignette garde une ligne pour lui */
    function fondEt(spec, W, lignes, champ) {
        let F = fondDe(spec, W); if (F.wait) return {F}; let E = surZones(F, lignes, champ);
        if (F.vig.length && [...E.par].some(([z, l]) => F.parZ.get(z)?.vig && (!champ || l.some(e => e.mot)))) { F = fondDe(spec, W, spec.o || {}, true); E = surZones(F, lignes, champ); }
        return {F, E};
    }
    /** des couleurs qui changent d'une zone à sa voisine : numéro de couleur de chaque forme (la même répartition à chaque dessin) */
    function couleursVoisines(F, formes, n) {
        const de = new Map(), out = new Map(), L = formes.map(f => { f.qs.forEach(q => de.set(q.z, f)); return f; }), vois = new Map(L.map(f => [f, new Set()])), Z = F.base.zones;
        limites(F).forEach(([a, b]) => { const p = de.get(Z[a]), q = de.get(Z[b]); if (p && q && p !== q) { vois.get(p).add(q); vois.get(q).add(p); } });
        [...L].sort((a, b) => vois.get(b).size - vois.get(a).size || (a.cle < b.cle ? -1 : 1)).forEach((f, k) => { const pris = new Map(); vois.get(f).forEach(g => { if (out.has(g)) pris.set(out.get(g), (pris.get(out.get(g)) || 0) + 1); }); let best = 0, bv = Infinity; for (let i = 0; i < n; i++) { const c = (i + k) % n, v = pris.get(c) || 0; if (v < bv) { bv = v; best = c; } } out.set(f, best); });
        return out;
    }

    /* ═════════ La peau d'une zone : papier, carte d'école, affiche, nuit, craie, encre ═════════ */
    function peau(th, f, c, D) {
        const m = th.matiere, bord = th.ep > 0 ? ` stroke="${th.trait}" stroke-width="${r1(th.ep)}" stroke-linejoin="round"` : '', simple = D.simple || (D.sobre && !f.mot && !f.c); let fill = m === 'craie' ? mix(th.fond, c, .5) : c;
        if (m === 'papier' || m === 'teinte') { const id = `${D.id}g${c.slice(1).toLowerCase()}`; if (!D.grad.has(id)) D.grad.set(id, `<linearGradient id="${id}" x1="0" y1="0" x2=".7" y2="1"><stop offset="0" stop-color="${mix(c, '#ffffff', m === 'papier' ? .13 : .16)}"/><stop offset=".55" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#000000', .1)}"/></linearGradient>`); fill = `url(#${id})`; }
        const corps = `<path d="${f.d}" fill="${fill}" fill-rule="evenodd"${bord}/>`; if (simple || m === 'plat') return corps;
        const b = K.boite(f.rings), cid = `${D.id}c${D.n++}`, u = th.u, l = leger(f.rings, 2.6 * Math.max(.6, u)); if (!l || b[2] - b[0] < 14 * u) return corps;
        let dedans = '';
        if (m === 'papier') dedans = `<path d="${l}" fill="none" stroke="#ffffff" stroke-opacity=".4" stroke-width="${r1(th.ep + 3 * u)}" transform="translate(${r1(1.5 * u)} ${r1(2 * u)})"/><path d="${l}" fill="none" stroke="#2a1505" stroke-opacity=".2" stroke-width="${r1(th.ep + 3 * u)}" transform="translate(${r1(-1.6 * u)} ${r1(-2.2 * u)})"/>`;
        else if (m === 'teinte') dedans = `<path d="${l}" fill="none" stroke="${mix(c, '#6b2f0c', .35)}" stroke-opacity=".34" stroke-width="${r1(15 * u)}" stroke-linejoin="round"/><path d="${l}" fill="none" stroke="${mix(c, '#6b2f0c', .45)}" stroke-opacity=".3" stroke-width="${r1(7 * u)}" stroke-linejoin="round"/>`;
        else if (m === 'lueur') dedans = [[26, .13], [15, .17], [7, .28]].map(([w, a]) => `<path d="${l}" fill="none" stroke="${mix(c, '#ffffff', .5)}" stroke-opacity="${a}" stroke-width="${r1(w * u)}" stroke-linejoin="round"/>`).join('');
        else { // craie et encre : des hachures en travers
            const R = rnd('h' + f.cle), fin = m === 'craie', pas = (fin ? 6 : 7) * Math.max(.6, u), haut = b[3] - b[1]; let s = ''; if (!fin && K.clarte(c) > .97) return corps;
            for (let x = b[0] - haut, k = 0; x < b[2] && k < 240; x += pas, k++) s += `M${Math.round(x + R() * (fin ? 3 : 0))} ${Math.round(b[3])}L${Math.round(x + haut + R() * (fin ? 4 : 0))} ${Math.round(b[1])}`;
            dedans = `<path d="${s}" fill="none" stroke="${fin ? c : mix(c, '#111111', K.clarte(c) < .2 ? 0 : .28)}" stroke-opacity="${fin ? .4 : .55}" stroke-width="${r1((fin ? 2.4 : 1.1) * Math.max(.6, u))}"/>`;
        }
        D.clip.push(`<clipPath id="${cid}"><path d="${l}"/></clipPath>`);
        return corps + `<g clip-path="url(#${cid})">${dedans}</g>`;
    }
    /** un mot posé : un <text> par ligne, tourné comme la forme */
    function motSvg(F, encre, {halo = '', hw = 0, op = 1} = {}) {
        return K.lignes(F).map(l => {
            const c = l.l.c || encre, rot = Math.abs(l.deg) > .05 ? ` transform="rotate(${r1(l.deg)} ${r1(l.x)} ${r1(l.y)})"` : '', h = halo && hw ? ` stroke="${halo}" stroke-width="${r1(l.taille * hw)}" stroke-linejoin="round" paint-order="stroke"` : '';
            let s = `<text x="${r1(l.x)}" y="${r1(l.y)}" font-size="${r1(l.taille)}" text-anchor="middle" fill="${c}"${op < 1 ? ` opacity="${r1(op * 10) / 10}"` : ''}${h}${rot}>${esc(l.t)}</text>`;
            if (l.l.barre) { const w = l.l.w * F.s / 2 + l.taille * .12, y = l.y - l.taille * .27; s += `<line x1="${r1(l.x - w)}" y1="${r1(y)}" x2="${r1(l.x + w)}" y2="${r1(y)}" stroke="${c}" stroke-width="${r1(Math.max(1, l.taille * .1))}" stroke-linecap="round"${rot}/>`; }
            return s; }).join('');
    }
    /** un mot fait de plusieurs lignes, en une phrase : le compte entre parenthèses */
    const enTexte = L => { const a = L.filter(l => !l.acc).map(l => l.t).join(' '), b = L.filter(l => l.acc).map(l => l.t).join(', '); return a + (b ? ` (${b})` : ''); };
    /** les mots arrivent l'un après l'autre (▶ avance) : combien de chacun on voit, de 0 à 1 */
    const arrive = (a, i, n) => { if (a >= 1) return 1; const d = Math.max(.08, 1.6 / (n + .6)), t = n > 1 ? i / (n - 1) * (1 - d) : 0, p = clamp((a - t) / d, 0, 1); return p * p * (3 - 2 * p); };

    /* ═════════ Toute la carte ═════════
     * formes : [{cle, nom, d, rings, qs: les zones, mot: texte ou lignes, c: couleur (vide : zone sans mot), pale, bulle, vig}] */
    function dessine(spec, F, th, formes, q = {}) {
        const o = spec.o || {}, {W} = F, HT = F.H, u = th.u, D = {id: idOf(spec, q.suf || 'a'), grad: new Map(), clip: [], n: 0, simple: formes.length > 130 || o.relief === false, sobre: formes.length > 36}, role = q.role || {}, R = Object.fromEntries(['zone', 'mot', 'nom', 'rappel', 'num', 'liste'].map(k => [k, (role[k] || k) + (q.qui ? ':' + q.qui : '')])), police = th.police, cadreId = D.id + 'k';
        const hors = f => { const b = K.boite(f.rings); return !f.vig && (b[0] < 1 || b[1] < 1 || b[2] > W - 1 || b[3] > HT - 1); }, coupe = (f, s) => (s && (q.coupe ? !f.entier || hors(f) : hors(f)) ? `<g clip-path="url(#${q.coupe || cadreId})">${s}</g>` : s), P = f => R.zone + ':' + f.cle;
        // les petits textes de la carte (attribution) : une place à eux, les mots des petites zones ne vont pas dessus
        const cadres = [...F.cadres, ...(q.reserve || [])], att = F.attribution, sa = 9 * Math.max(1, u * .95), wa = K.textW(att) * sa * .92, dansCarte = q.source !== false && wa < W * .62; if (dansCarte) cadres.push([W - wa - 10, HT - sa * 1.7, wa + 10, sa * 1.7]);
        const pleines = formes.filter(f => f.mot !== undefined && f.mot !== null && f.mot !== '' && (!Array.isArray(f.mot) || f.mot.length)), max = clamp(n0(o.max, q.max || 64), 6, 400) * u, min = Math.max(9, clamp(n0(o.min, q.min || 17), 4, 120) * u);
        const iles = new Map(); if (F.motIles) pleines.forEach(f => { const v = f.vig && F.vig.find(x => x.k === f.vig); if (!v || pleines.filter(x => x.vig === f.vig).length > 1) return; const t = (Array.isArray(f.mot) ? f.mot.map(l => l.t).join(' ') : String(f.mot)).replace(/ \/ /g, ', '), s = Math.min(13 * Math.max(.8, u), (v.s - 8) / Math.max(.1, K.mesure(t, police).w)); if (s >= 9) iles.set(f, {t, s, x: v.x + v.s / 2, y: v.y + v.s - s * .42}); });
        const marge = (q.marge ?? th.ep / 2 + (th.matiere === 'papier' ? 3.4 : 2.6) * Math.max(.6, u)) + clamp(n0(o.marge, 0), 0, 30) * u, petits = ['trait', 'liste', 'petit'].includes(o.petits) ? o.petits : q.petits === 'petit' && W < 520 ? 'liste' : q.petits || 'trait';
        const opt = {L: W, H: HT, police, max, min, sens: ['auto', 'droit', 'forme'].includes(o.sens) ? o.sens : q.sens || 'auto', lignes: clamp(Math.round(n0(o.lignes, 4)), 1, 5), marge, maj: !!o.maj, noms: !!(o.sur ?? q.sur), petits, cadres, taille: Math.max(12.5, clamp(n0(o.taillePetits, 16), 8, 40) * u), nb: petits === 'liste' ? 0 : Math.round(clamp(n0(o.nbTraits, q.nb || 14), 0, 60)), loin: W * clamp(n0(o.loin, 27), 5, 80) / 100};
        const parCle = new Map(formes.map(f => [f.cle, f])), dejaMis = new Set(pleines), aPlacer = formes.map(f => (dejaMis.has(f) && !iles.has(f) ? {cle: f.cle, nom: f.sansNom ? '' : f.nom, rings: f.rings, qs: f.qs, max: f.max, texte: f.texte || (Array.isArray(f.mot) ? enTexte(f.mot) : ''), mot: Array.isArray(f.mot) && opt.noms ? [{t: f.nom, k: q.kNom || .42, acc: true}, ...f.mot] : f.mot} : {cle: f.cle, nom: f.nom, rings: f.rings, mot: ''})), relie = l => l.map(x => ({...x, f: parCle.get(x.f.cle)}));
        // la place de chaque mot, gardée d'un dessin à l'autre (▶ et les réglages de couleur ne la changent pas)
        const P0 = garde('p|' + F.cle + JSON.stringify([opt, aPlacer.map(f => [f.cle, f.mot, f.max || 0, f.nom, f.qs ? f.qs.length : 0])]), () => K.place({...opt, formes: aPlacer})), Pl = {dedans: relie(P0.dedans), traits: relie(P0.traits), liste: relie(P0.liste)};
        // ▶ l'ordre d'arrivée des mots
        const a = clamp(n0(o.avance, 1), 0, 1), rang = new Map(); if (a < 1) { const m = f => K.ancre(f.rings), cl = {ouest: (x, y) => m(x)[0] - m(y)[0], nord: (x, y) => m(x)[1] - m(y)[1], hasard: (x, y) => H.hashN(x.cle + 'o') - H.hashN(y.cle + 'o')}[o.ordre || q.ordre || 'ouest']; (cl ? [...pleines].sort((x, y) => cl(x, y) || (x.cle < y.cle ? -1 : 1)) : pleines).forEach((f, i) => rang.set(f, i)); }
        const vu = f => (a >= 1 || !rang.has(f) ? 1 : arrive(a, rang.get(f), pleines.length)), pose = (f, t, s) => { const v = vu(f); if (v >= 1) return s; if (v <= 0) return ''; const k = .7 + .3 * v, [x, y] = t; return `<g opacity="${Math.round(v * 100) / 100}" transform="translate(${r1(x * (1 - k))} ${r1(y * (1 - k))}) scale(${Math.round(k * 1000) / 1000})">${s}</g>`; };
        const teinte = f => { const c0 = f.c || th.vide, c = f.pale ? mix(c0, th.sombre ? th.fond : '#fbf6ea', .62) : c0; return vu(f) >= 1 ? c : mix(th.vide, c, vu(f)); };
        // les zones
        let zones = ''; (q.ordreZones || formes).forEach(f => { if (f.loin) return; zones += pc(P(f), f.nom, tip(f.bulle || f.nom) + coupe(f, (q.peau || ((g, c) => peau(th, g, c, D)))(f, teinte(f), D)), `data-cm-z="${esc(f.cle)}"`); });
        if (q.entre) zones += q.entre(D);
        const vig = F.vig.map(v => pc('vignette:' + v.k, v.nom, `<rect x="${r1(v.x)}" y="${r1(v.y)}" width="${r1(v.s)}" height="${r1(v.s)}" rx="${r1(5 * u)}" fill="${mix(th.fond, th.sombre ? '#ffffff' : '#fffdf6', th.sombre ? .07 : .55)}" stroke="${mix(th.fond, th.encre, .3)}" stroke-width="1"/><text x="${r1(v.x + v.s / 2)}" y="${r1(v.y + v.cap * .8)}" font-size="${r1(v.t)}" text-anchor="middle" ${fontAttrs(PETITE)} fill="${th.encre}">${esc(v.nom)}</text>`)).join('');
        // les mots
        const haloDe = (c, e) => (th.matiere === 'trame' ? {halo: K.clarte(c) > .3 ? '#ffffff' : mix(c, '#111111', .2), hw: .26} : th.matiere === 'craie' || th.matiere === 'lueur' ? {halo: mix(th.fond, c, th.matiere === 'craie' ? .4 : .7), hw: .16} : o.halo ? {halo: mix(c, e === '#ffffff' ? '#000000' : '#ffffff', .35), hw: .2} : {});
        let mots = ''; const FA = fontAttrs(police), dit = f => f.sansNom ? (Array.isArray(f.mot) ? enTexte(f.mot) : String(f.mot)) : `${f.nom} : ${Array.isArray(f.mot) ? enTexte(f.mot) : f.mot}`;
        Pl.dedans.forEach(({f, F: G}) => { if (f.loin) return; const c = teinte(f), e = f.encre || encreSur(th, c, o); mots += pc(`${R.mot}:${f.cle}`, dit(f), tip(f.bulle || dit(f)) + coupe(f, pose(f, [G.x, G.y], motSvg(G, e, {...haloDe(c, e), op: f.pale ? .75 : 1}))), FA); });
        iles.forEach((p, f) => { mots += pc(`${R.mot}:${f.cle}`, dit(f), tip(f.bulle || dit(f)) + pose(f, [p.x, p.y], `<text x="${r1(p.x)}" y="${r1(p.y)}" font-size="${r1(p.s)}" text-anchor="middle" fill="${th.encre}">${esc(o.maj ? p.t.toLocaleUpperCase('fr') : p.t)}</text>`), FA); });
        // le nom des zones sans mot
        const nomsVides = o.nomVide ?? q.nomVide ?? true; if (nomsVides) formes.forEach(f => { if (f.loin || f.vig || (pleines.includes(f) && vu(f) > 0)) return; const G = K.ajuste(f.rings, f.nom, {police: PETITE, max: Math.max(9, 15 * u), marge: th.ep / 2 + 1.6, lignes: 2, sens: 'auto', cadre: [0, 0, W, HT]}); if (G && G.s >= 9 && !(q.reserve || []).some(([x, y, w, h]) => { const c = Math.abs(Math.cos(G.a)), n = Math.abs(Math.sin(G.a)), l = (G.w * c + G.h * n) / 2 + 3, m = (G.w * n + G.h * c) / 2 + 3; return G.x + l > x && G.x - l < x + w && G.y + m > y && G.y - m < y + h; })) mots += pc(`${R.nom}:${f.cle}`, f.nom, motSvg(G, mix(th.vide, th.sombre ? '#ffffff' : th.encre, .52)), fontAttrs(PETITE)); });
        // les traits de rappel
        const ce = th.encre; Pl.traits.forEach(t => {
            const f = t.f, w = Math.max(1, 1.3 * u), P1 = PETITE; let s = `<path d="M${r1(t.ancre[0])} ${r1(t.ancre[1])}L${r1(t.bout[0])} ${r1(t.bout[1])}" fill="none" stroke="${ce}" stroke-width="${r1(w)}"/><circle cx="${r1(t.ancre[0])}" cy="${r1(t.ancre[1])}" r="${r1(w * 2.1)}" fill="${ce}"/>`;
            if (t.nom) s += `<text x="${r1(t.tx)}" y="${r1(t.nomY)}" font-size="${r1(t.tailleNom)}" text-anchor="${t.anchor}" ${fontAttrs({...P1, poids: 500})} fill="${ce}" fill-opacity=".8">${esc(t.nom)}</text>`;
            s += t.lignes.map((l, i) => `<text x="${r1(t.tx)}" y="${r1(t.ty[i])}" font-size="${r1(t.taille)}" text-anchor="${t.anchor}" ${FA} fill="${ce}">${esc(l)}</text>`).join('');
            mots += pc(`${R.rappel}:${f.cle}`, dit(f), tip(f.bulle || dit(f)) + pose(f, t.ancre, s)); });
        // les numéros, et leur liste sous la carte
        if (q.sansListe) Pl.liste.length = 0;
        let liste = '', h = HT; const tl = Math.max(11, 12 * Math.min(1.25, u + .2));
        if (Pl.liste.length) {
            const rn = Math.max(6.5, 9 * u), L = K.liste(Pl.liste.map(l => l.f.sansNom ? `${l.n}. ${l.t}` : `${l.n}. ${l.f.nom} : ${l.t}`), W - 12, tl, PETITE, Math.round(clamp(n0(o.colonnes, 0), 0, 6))); h = HT + 8;
            Pl.liste.forEach(l => { mots += pc(`${R.num}:${l.f.cle}`, dit(l.f), tip(l.f.bulle || dit(l.f)) + pose(l.f, [l.x, l.y], `<circle cx="${r1(l.x)}" cy="${r1(l.y)}" r="${r1(rn)}" fill="${th.sombre ? th.encre : '#ffffff'}" stroke="${th.sombre ? th.fond : th.encre}" stroke-width="1"/><text x="${r1(l.x)}" y="${r1(l.y + rn * .42)}" font-size="${r1(rn * 1.3 / (l.n > 99 ? 1.4 : l.n > 9 ? 1.12 : 1))}" text-anchor="middle" ${fontAttrs({...PETITE, poids: 700})} fill="#1f1913">${l.n}</text>`)); });
            Pl.liste.forEach((l, i) => { liste += pc(`${R.liste}:${l.f.cle}`, dit(l.f), pose(l.f, [6, h], L.lignes.filter(x => x.i === i).map(x => `<text x="${r1(6 + x.x)}" y="${r1(h + x.y)}" font-size="${r1(tl)}" ${fontAttrs(PETITE)} fill="#2b2621">${esc(x.t)}</text>`).join(''))); });
            h += L.h + 2;
        }
        const S = attributionSvg(F, th, sa, dansCarte, h, q); h = S.h;
        const fond = q.fondA ? q.fondA(D) : q.fond === false ? '' : fondSvg(spec, F, th, D, formes, q);
        const defs = [...D.grad.values(), ...D.clip, ...(q.coupe ? [] : [`<clipPath id="${cadreId}"><rect width="${r1(W)}" height="${HT}" rx="${r1(9 * u)}"/></clipPath>`])].join('');
        return {svg: `<defs>${defs}</defs>${fond}${vig}${zones}${mots}${q.dessus || ''}${S.svg}${liste}`, h, D, place: Pl, pleines, teinte};
    }
    function attributionSvg(F, th, sa, dansCarte, h, q) {
        if (q.source === false) return {svg: '', h}; const {W} = F, HT = F.H, t = F.attribution, y0 = q.sourceY ?? HT;
        if (dansCarte) return {svg: pc('source', i18n('Le fond de carte'), `<text x="${r1(W - 7)}" y="${r1(y0 - sa * .6)}" font-size="${r1(sa)}" text-anchor="end" ${fontAttrs({...PETITE, poids: 400})} fill="${th.encre}" fill-opacity=".8" stroke="${th.fond}" stroke-width="2.5" stroke-opacity=".75" paint-order="stroke">${esc(t)}</text>`), h};
        const L = K.plie(t, PETITE, 9, W - 8); return {svg: pc('source', i18n('Le fond de carte'), L.map((l, i) => `<text x="${r1(W - 2)}" y="${r1(h + 11 + i * 11)}" font-size="9" text-anchor="end" ${fontAttrs({...PETITE, poids: 400})} fill="#5f6670">${esc(l)}</text>`).join('')), h: h + 6 + L.length * 11};
    }
    /** le fond : la mer (ou la table), les pays autour, l'ombre du pays */
    function fondSvg(spec, F, th, D, formes, q = {}) {
        const o = spec.o || {}, {W} = F, HT = F.H, u = th.u, R = rnd('grain' + th.k), id = D.id + 'f'; let s = '';
        D.grad.set(id, `<radialGradient id="${id}" cx=".42" cy=".36" r=".8"><stop offset="0" stop-color="${mix(th.fond, '#ffffff', th.sombre ? .06 : .28)}"/><stop offset="1" stop-color="${mix(th.fond, '#000000', th.sombre ? .22 : .07)}"/></radialGradient>`);
        const plat = th.matiere === 'plat' || th.matiere === 'trame', rim = F.pr.explicit && F.pr.outline ? F.pr.outline() : '';
        s += rim ? `<path d="${rim}" fill="${plat ? th.fond : `url(#${id})`}"/>` : `<rect width="${r1(W)}" height="${HT}" rx="${r1(9 * u)}" fill="${plat ? th.fond : `url(#${id})`}"/>`;
        if (!plat && !rim && o.grain !== false) { let g = ''; const n = th.matiere === 'lueur' ? 90 : 170; for (let i = 0; i < n; i++) g += `M${Math.round(R() * (W - 8) + 4)} ${Math.round(R() * (HT - 8) + 4)}h${r1(.4 + R() * (th.matiere === 'papier' ? 3 : 1.2))}`; s += `<path d="${g}" fill="none" stroke="${th.sombre ? '#ffffff' : mix(th.fond, '#3a2410', .7)}" stroke-opacity="${th.matiere === 'lueur' ? .45 : .2}" stroke-width="${r1(1.2 * Math.max(.7, u))}" stroke-linecap="round"/>`; }
        const qui = q.qui ? ':' + q.qui : '', clip = q.coupe || D.id + 'k'; let out = pc('fond' + qui, i18n('Le fond'), q.coupe ? `<g clip-path="url(#${clip})">${s}</g>` : s); if (o.__frame?.bare) out = '';
        if (F.voisins && o.context !== false) out += pc('voisins' + qui, i18n('Les pays autour'), `<g clip-path="url(#${clip})"><path d="${F.voisins}" fill="${th.terre}" stroke="${mix(th.terre, th.encre, .3)}" stroke-width="${r1(.8 * Math.max(.7, u))}" stroke-linejoin="round"/></g>`);
        if (o.ombre !== false && th.matiere !== 'trame') { const d = formes.filter(f => !f.vig).map(f => leger(f.rings, 4)).join(''); if (d) out += pc('ombre' + qui, i18n('L’ombre'), `<g clip-path="url(#${clip})"><path d="${d}" fill="#1c1206" fill-opacity="${th.sombre ? .4 : .2}" stroke="#1c1206" stroke-opacity="${th.sombre ? .2 : .1}" stroke-width="${r1(5 * u)}" stroke-linejoin="round" transform="translate(${r1(4 * u)} ${r1(6 * u)})"/></g>`); }
        return out;
    }
    /** ce qu'on dit sous le dessin quand des lignes ne sont pas sur la carte */
    const piedPerdus = (o, perdus) => (perdus.length && o.showMissing !== false ? [{k: 'warn', text: i18n('Pas trouvé sur cette carte : {list}.', {list: [...new Set(perdus)].slice(0, 8).join(', ') + (perdus.length > 8 ? '…' : '')})}] : []);
    const pasDeZone = (W, fs, t) => H.empty(W, fs, t);
    /** une zone ou un groupe de zones réunies → une forme à remplir */
    const formeDe = (F, qs, more = {}) => { const q = [...qs].sort((a, b) => (a.cle < b.cle ? -1 : 1)), u = union(F, q); return {cle: q[0].cle, nom: noms(q), d: u.d, rings: u.rings, qs: q, vig: q[0].vig, ...more}; };
    const noms = qs => (qs.length < 4 ? qs.map(q => q.z.name).join(', ') : i18n('{a} et {n} autres', {a: qs.slice(0, 2).map(q => q.z.name).join(', '), n: String(qs.length - 2)}));

    /* ═════════ 🏷 1. Un mot par zone ═════════ */
    /** les groupes de couleur : ceux du second tableau, puis ceux qu'on a seulement tapés dans la colonne « Groupe » */
    function groupesDe(spec, th, lignes) {
        const G = new Map(); rowsOf(spec, 'groupes', 60).forEach(g => { const n = str(g.nom, 60); if (n && !G.has(fold(n))) G.set(fold(n), {nom: n, c: g.coul}); });
        lignes.forEach(r => { let n = str(r.groupe, 60); if (!n) return; const k = Number(n); if (Number.isInteger(k) && k > 0 && k <= G.size && !G.has(fold(n))) return; if (!G.has(fold(n))) G.set(fold(n), {nom: n}); });
        const L = [...G.values()]; L.forEach((g, i) => { g.c = color(g.c, couleurN(spec, th, i)); g.n = 0; });
        return {L, de: n => { const s = str(n, 60); if (!s) return null; return G.get(fold(s)) || L[Number(s) - 1] || null; }};
    }
    function cmunmot(spec, W, fs) {
        const o = spec.o || {}, lignes = rowsOf(spec, 'rows', 2000), {F, E} = fondEt(spec, W, lignes, 'mot'); if (F.wait) return F.wait;
        const th = allureDe(o, W, 'papier', 'gras'), G = groupesDe(spec, th, lignes), formes = [];
        const dits = new Map(); E.par.forEach((l, z) => { const q = F.parZ.get(z); if (!q) return; const m = l.map(e => e.mot).filter(Boolean).join(' / '), g = G.de(l.find(e => e.r.groupe)?.r.groupe); dits.set(q, {mot: m, g, c: color(l.find(e => e.r.coul)?.r.coul, ''), i: l[0].i}); });
        if (!E.par.size && !lignes.some(r => str(r.zone))) return pasDeZone(W, fs, i18n('Écris un mot en face d’une zone : elle se remplit.'));
        // réunir les voisines qui ont le même mot
        const Q = F.zones, vues = new Set(), ajoute = qs => { const d = dits.get(qs[0]) || {}, mot = d.mot || ''; qs.forEach(q => vues.add(q)); const f = formeDe(F, qs, {mot, dit: d}); f.bulle = f.nom + (mot ? ' : ' + mot.replace(/ \/ /g, ', ') : '') + (d.g ? ` (${d.g.nom})` : ''); formes.push(f); };
        if (o.unir && dits.size) { const de = new Map(Q.filter(q => !q.vig).map(q => [q.z, q])), Z = F.base.zones; K.grappes(Z.length, i => { const d = dits.get(de.get(Z[i])); return d?.mot ? fold(d.mot) + '|' + (d.g?.nom || d.c || '') : ''; }, limites(F)).forEach(g => { const qs = g.map(i => de.get(Z[i])).filter(Boolean); if (qs.length > 1) ajoute(qs); }); }
        Q.forEach(q => { if (!vues.has(q)) ajoute([q]); }); formes.sort((a, b) => (a.cle < b.cle ? -1 : 1));
        const pl = formes.filter(f => f.mot || f.dit.c || f.dit.g), nc = Math.max(4, th.pal.length), V = G.L.length ? null : couleursVoisines(F, pl, nc);
        pl.forEach(f => { const d = f.dit; f.c = d.c || d.g?.c || (V ? couleurN(spec, th, (V.get(f) + (n0(o.graine, 1) | 0) - 1 + nc * 9) % nc) : mix(th.vide, th.encre, .12)); if (d.g) d.g.n++; });
        const R = dessine(spec, F, th, formes, {max: 64, min: 15}), n = R.pleines.length;
        return {h: R.h, svg: R.svg, legend: G.L.filter(g => g.n).map(g => ({label: g.nom, color: th.matiere === 'craie' ? mix(th.fond, g.c, .7) : g.c})), foot: piedPerdus(o, E.perdus),
            desc: i18n('{n} zones ont leur mot.', {n: String(n)}) + (n ? ' ' + formes.filter(f => f.mot).slice(0, 12).map(f => `${f.nom} : ${f.mot}`).join(' ; ') + '.' : '')};
    }

    /* ═════════ 👵 2. La France vue par… ═════════ */
    /** « Corrèze, 23, Haute-Vienne » → ses zones ; ce qui n'est pas sur la carte part dans « perdus » */
    function zonesDe(F, texte, perdus) {
        const out = []; String(texte ?? '').split(/[,;\n]+/).map(t => t.trim()).filter(Boolean).slice(0, 3000).forEach(t => { const m = F.trouve(t), q = m.z && F.parZ.get(m.z); if (q) { if (!out.includes(q)) out.push(q); } else if (!m.z && perdus.length < 40) perdus.push(t); });
        return out;
    }
    /** les petites limites en pointillé, à l'intérieur d'une grande zone */
    const pointilles = (th, F, f, D, cadre, qui) => (f.qs.length < 2 ? '' : pc('pointilles:' + (qui ? qui + ':' : '') + f.cle, i18n('Les petites limites'), `<g${cadre ? ` clip-path="url(#${cadre})"` : ''}><path d="${f.qs.filter(q => !q.vig).map(q => leger(q.rings, 2)).join('')}" fill="none" stroke="${th.sombre ? '#ffffff' : '#2a1a10'}" stroke-opacity=".34" stroke-width="${r1(Math.max(.7, th.u))}" stroke-dasharray="${r1(3 * th.u + 1)} ${r1(4 * th.u + 1)}"/></g>`));
    /** la carte d'une personne : ses grandes zones, puis les zones que personne n'a prises */
    function carteDe(spec, W, fs, lignes, q = {}) {
        const o = spec.o || {}, F = fondDe(spec, W); if (F.wait) return {wait: F.wait};
        const th = allureDe(o, W, 'ecole', 'ronde'), perdus = [], prises = new Map(), grandes = lignes.map((r, i) => ({r, i, mot: str(r.mot, 200), qs: []}));
        grandes.forEach(g => zonesDe(F, g.r.zones, perdus).forEach(z => { const avant = prises.get(z); if (avant) avant.qs = avant.qs.filter(x => x !== z); prises.set(z, g); g.qs.push(z); })); // une zone prise deux fois : la dernière ligne la garde
        const formes = []; grandes.forEach(g => {
            if (!g.qs.length) return; const c = color(g.r.coul, couleurN(spec, th, g.i)), sur = g.qs.filter(z => !z.vig), iles = g.qs.filter(z => z.vig), f = formeDe(F, sur.length ? sur : iles, {mot: g.mot, c, grande: g}); f.cle = 'g' + (K.plat(g.mot).replace(/ /g, '-') || f.cle); let n = 2; while (formes.some(x => x.cle === f.cle)) f.cle = f.cle.replace(/~\d+$/, '') + '~' + n++;
            f.bulle = (g.mot || i18n('Une grande zone')) + ' : ' + f.qs.slice(0, 12).map(z => z.z.name).join(', ') + (f.qs.length > 12 ? '…' : ''); f.nom = g.mot || f.nom; f.sansNom = true; formes.push(f);
            if (sur.length) iles.forEach(z => formes.push(formeDe(F, [z], {mot: '', c, bulle: `${g.mot} : ${z.z.name}`})));
        });
        F.zones.forEach(z => { if (!prises.has(z)) formes.push(formeDe(F, [z], {mot: ''})); });
        const R = dessine(spec, F, th, formes, {max: 84, min: 15, nomVide: false, sur: false, ...q, entre: D => (o.pointilles === false ? '' : formes.filter(f => f.grande).map(f => { const s = pointilles(th, F, f, D, D.id + 'k', q.qui); return s; }).join(''))});
        return {...R, F, th, perdus, formes};
    }
    function cmmamie(spec, W, fs) {
        const o = spec.o || {}, L = rowsOf(spec, 'rows', 600), gens = [...new Set(L.map(r => str(r.vue, 60)))]; if (!L.some(r => str(r.zones))) return pasDeZone(W, fs, i18n('Donne des zones à un mot : « Corrèze, Creuse, 87 ».'));
        const de = v => L.filter(r => str(r.vue, 60) === v), signe = (y, th) => (str(o.signature, 120) ? pc('signature', i18n('La signature'), `<text x="${r1(W - 4)}" y="${r1(y + fs * 1.3)}" font-size="${r1(fs * 1.15)}" text-anchor="end" ${fontAttrs({...K.POLICES.main, penche: true})} fill="#3b2a1d">${esc(str(o.signature, 120))}</text>`) : '');
        if (o.qui === '*' && gens.length > 1) { // tout le monde, côte à côte
            const n = Math.round(clamp(n0(o.cols, 2), 1, 4)), nc = W < 520 ? 1 : Math.min(n, gens.length), e = 14, w = (W - e * (nc - 1)) / nc, lh = fs * 2.1; let svg = '', y = 0, h = 0, perdus = [];
            for (let i = 0; i < gens.length && i < 24; i++) { const k = i % nc; if (!k && i) { y += h + e; h = 0; } const R = carteDe(spec, w, fs, de(gens[i]), {suf: 'm' + i, min: nc > 1 ? 10 : 15, qui: K.plat(gens[i]).replace(/ /g, '-') || String(i + 1), source: i === gens.length - 1}); if (R.wait) return R.wait; perdus.push(...R.perdus);
                svg += `<g transform="translate(${r1(k * (w + e))} ${r1(y)})">` + pc('titre:' + (gens[i] || i + 1), gens[i], `<text x="${r1(w / 2)}" y="${r1(fs * 1.25)}" font-size="${r1(fs * 1.25)}" text-anchor="middle" ${fontAttrs(R.th.police)} fill="#2b2621">${esc(gens[i])}</text>`) + `<g transform="translate(0 ${r1(lh)})">${R.svg}</g></g>`; h = Math.max(h, R.h + lh); }
            y += h; const S = signe(y, null); return {h: y + (S ? fs * 1.8 : 0), svg: svg + S, legend: [], foot: piedPerdus(o, perdus), desc: i18n('{n} cartes à comparer : {list}.', {n: String(gens.length), list: gens.join(', ')})};
        }
        const v = gens.includes(str(o.qui, 60)) ? str(o.qui, 60) : gens[0], R = carteDe(spec, W, fs, de(v)); if (R.wait) return R.wait;
        let svg = R.svg, h = R.h; if (v) { const t = Math.max(12, 19 * R.th.u), w = K.mesure(v, R.th.police).w * t + t; svg += pc('titre:' + v, v, `<rect x="${r1(9 * R.th.u)}" y="${r1(9 * R.th.u)}" width="${r1(w)}" height="${r1(t * 1.7)}" rx="${r1(t * .3)}" fill="${mix(R.th.fond, R.th.sombre ? '#000000' : '#ffffff', .55)}" stroke="${mix(R.th.fond, R.th.encre, .3)}"/><text x="${r1(9 * R.th.u + w / 2)}" y="${r1(9 * R.th.u + t * 1.18)}" font-size="${r1(t)}" text-anchor="middle" ${fontAttrs(R.th.police)} fill="${R.th.encre}">${esc(v)}</text>`); }
        const S = signe(h, R.th); if (S) { svg += S; h += fs * 1.8; }
        return {h, svg, legend: [], foot: piedPerdus(o, R.perdus), desc: (v ? v + ' : ' : '') + R.formes.filter(f => f.mot).map(f => f.mot).join(', ') + '.'};
    }

    /* ═════════ 🪄 3. La carte qui s'écrit toute seule ═════════ */
    /** ce qui revient le plus : [[mot, combien]…] du plus fréquent au plus rare (à égalité, l'ordre des lettres) */
    function compte(actes, k) { const C = new Map(); actes.forEach(e => { const t = str(e.r[k], 80); if (!t) return; const q = fold(t), x = C.get(q); if (x) x[1] += e.n; else C.set(q, [t, e.n]); }); return [...C.values()].sort((a, b) => b[1] - a[1] || (fold(a[0]) < fold(b[0]) ? -1 : 1)); }
    /** les actes de chaque zone : [{r, y: année, n}] ; an0, an1 : première et dernière année */
    function actesDe(F, E) { const M = new Map(); let a = Infinity, b = -Infinity; E.par.forEach((l, z) => { const q = F.parZ.get(z); if (!q) return; const A = l.map(e => ({r: e.r, y: yearOf(e.r.annee), n: Math.max(1, Math.round(n0(e.r.n, 1)))})); A.forEach(e => { if (e.y !== null) { a = Math.min(a, e.y); b = Math.max(b, e.y); } }); M.set(q, A); }); return {M, a: Number.isFinite(a) ? a : 0, b: Number.isFinite(b) ? b : 0}; }
    /** les actes comptés : jusqu'en « an », et pas plus vieux que la période */
    const dansPeriode = (A, y, per) => A.filter(e => (e.y === null ? !per : e.y <= y && (!per || e.y > y - per)));
    /** une couleur par mot : la même toute l'histoire (l'ordre des mots les plus fréquents de toute la base) */
    function couleurMots(spec, th, tous, k) { const P = ['#b5432e', '#1f6f78', '#d99a2b', '#5d4a8a', '#5f8f3e', '#a8527c', '#37618f', '#8a5a33', '#3d8b74', '#c76b3a', '#7a7a2f', '#6b3f3f'], propre = spec.o?.palette || Array.isArray(spec.o?.colors), L = new Map(compte(tous, k).map(([t], i) => [fold(t), propre ? pick(spec, i) : th.matiere === 'trame' ? couleurN(spec, th, i % 4) : th.matiere === 'craie' ? mix(P[i % 12], '#ffffff', .45) : i < 12 ? P[i] : mix(P[i % 12], '#ffffff', .22)])); return t => L.get(fold(t)) || th.pal[0]; }
    /** un petit panneau en haut à gauche : un texte en grand (l'année), une ligne dessous */
    function panneau(th, grand, petit, W, kt = 1) {
        const u = th.u, t = Math.max(18, 44 * u * kt), s = Math.max(9.5, 13 * u), L = K.plie(petit, PETITE, s, Math.max(W * .3, 120)), w = Math.max(K.mesure(grand, th.police).w * t, ...L.map(l => K.mesure(l, PETITE).w * s)) + 20 * Math.max(.6, u), x = 9 * u, y = 9 * u, h = t * 1.12 + L.length * s * 1.3 + 9 * Math.max(.6, u);
        return {boite: [x, y, w, h], svg: `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(7 * u)}" fill="${mix(th.fond, th.sombre ? '#000000' : '#ffffff', .45)}" fill-opacity=".9" stroke="${mix(th.fond, th.encre, .28)}"/><text x="${r1(x + 10 * Math.max(.6, u))}" y="${r1(y + t * .98)}" font-size="${r1(t)}" ${fontAttrs(th.police)} fill="${th.encre}">${esc(grand)}</text>`
            + L.map((l, i) => `<text x="${r1(x + 10 * Math.max(.6, u))}" y="${r1(y + t * 1.12 + (i + .85) * s * 1.3)}" font-size="${r1(s)}" ${fontAttrs(PETITE)} fill="${th.encre}">${esc(l)}</text>`).join('')};
    }
    const etSur = (n, t) => i18n('{n} sur {t}', {n: fmt(n, 0), t: fmt(t, 0)});
    function cmseule(spec, W, fs) {
        const o = spec.o || {}, lignes = rowsOf(spec, 'rows', 20000), {F, E} = fondEt(spec, W, lignes, ''); if (F.wait) return F.wait;
        if (!lignes.some(r => str(r.zone))) return pasDeZone(W, fs, i18n('Aucun acte dans le tableau : une zone, une année et un mot par ligne.'));
        const th = allureDe(o, W, 'papier', 'gras'), k = ['nom', 'prenom', 'metier', 'annee', 'nb'].includes(o.quoi) ? o.quoi : 'nom', {M, a, b} = actesDe(F, E), y = shownYear(o, a, b), per = num(o.periode) > 0 ? num(o.periode) : 0, mini = clamp(n0(o.mini, 1), 1, 1e6), tous = [...M.values()].flat();
        const cMot = couleurMots(spec, th, tous, k), c1 = color(o.c1, '#b5432e'), formes = [], tot = [...M].map(([, A]) => dansPeriode(A, y, per).reduce((s, e) => s + e.n, 0)), maxN = Math.max(1, ...tot); let vus = 0;
        F.zones.forEach(q => {
            const A = M.get(q), f = formeDe(F, [q], {mot: ''}); formes.push(f); if (!A) return; const D = dansPeriode(A, y, per), n = D.reduce((s, e) => s + e.n, 0); if (n < mini || !n) { f.bulle = f.nom; return; } vus += n;
            const an0 = Math.min(...D.map(e => (e.y === null ? Infinity : e.y))), actes = i18n(n > 1 ? '{n} actes' : '{n} acte', {n: fmt(n, 0)}), kk = clamp(o.grandir ? .45 + .55 * Math.sqrt(n / maxN) : 1, .3, 1);
            let L = [], sous = '', cle = ''; if (k === 'annee') { if (!Number.isFinite(an0)) return; L = [an(an0)]; sous = actes; } else if (k === 'nb') { L = [fmt(n, 0)]; sous = n > 1 ? i18n('actes') : i18n('acte'); }
            else { const T = compte(D, k); if (!T.length) return; const avec = T.reduce((s, t) => s + t[1], 0), rang = o.rang === 'rare' ? T.length - 1 : o.rang === '2' ? 1 : 0; if (!T[rang]) return; cle = T[rang][0];
                L = o.rang === '3' ? T.slice(0, 3).map(t => t[0]) : o.exaequo && T.filter(t => t[1] === T[rang][1]).length === 2 ? T.filter(t => t[1] === T[rang][1]).map(t => t[0]) : [cle]; sous = etSur(T[rang][1], avec); f.bulle = f.nom + ' : ' + T.slice(0, 5).map(t => `${t[0]} (${fmt(t[1], 0)})`).join(', '); f.passe = T[rang][1] / avec; }
            f.mot = L.map((t, i) => ({t, k: i && o.rang === '3' ? .62 : 1})); if (o.compte !== false && o.rang !== '3') f.mot.push({t: sous, k: .5, acc: true}); f.maxi = kk; if (kk < 1) f.max = Math.max(9, clamp(n0(o.max, 58), 6, 400) * th.u * kk);
            f.bulle = f.bulle && f.bulle !== f.nom ? f.bulle : `${f.nom} : ${L.join(', ')} (${actes})`;
            f.c = o.couleurs === 'une' ? c1 : o.couleurs === 'nombre' ? mix(mix(th.vide, c1, .18), c1, Math.sqrt(n / maxN)) : o.couleurs === 'age' || k === 'annee' ? mix(o.couleurs === 'age' ? c1 : '#8c2f1b', '#f2d08a', clamp((an0 - a) / Math.max(1, b - a), 0, 1)) : k === 'nb' ? mix(mix(th.vide, c1, .18), c1, Math.sqrt(n / maxN)) : cMot(cle);
        });
        const dates = E.par.size && b > 0 && o.grandeAnnee !== false, dep = per ? i18n('de {a} à {b}', {a: an(y - per + 1), b: an(y)}) : i18n('jusqu’en {b}', {b: an(y)}), A = dates ? panneau(th, an(y), i18n(vus > 1 ? '{n} actes comptés, {p}' : '{n} acte compté, {p}', {n: fmt(vus, 0), p: dep}), W) : null;
        const R = dessine(spec, F, th, formes, {max: 58, min: 13, sens: 'droit', sur: true, nb: 8, reserve: A ? [A.boite] : []}), svg = R.svg + (A ? pc('annee', i18n('L’année'), A.svg) : '');
        return {h: R.h, svg, legend: k === 'annee' || k === 'nb' || ['une', 'nombre', 'age'].includes(o.couleurs) ? [] : legendeMots(R.pleines, cMot, th), foot: piedPerdus(o, E.perdus), desc: i18n('{n} actes comptés.', {n: fmt(vus, 0)}) + ' ' + R.pleines.slice(0, 14).map(f => `${f.nom} : ${f.mot.map(l => l.t).join(', ')}`).join(' ; ') + '.'};
    }
    /** la légende : les mots écrits, du plus fréquent sur la carte au plus rare (12 au plus) */
    function legendeMots(L, c, th) { const n = new Map(); L.forEach(f => { const t = f.mot[0].t; n.set(t, (n.get(t) || 0) + 1); }); return n.size > 12 ? [] : [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([label]) => ({label, color: th.matiere === 'craie' ? mix(th.fond, c(label), .7) : c(label)})); }

    /* ═════════ 🗣 4. Comment on dit chez nous ═════════ */
    const OUI = /^(oui|o|x|1|vrai|yes|y|si|sì|ja|j|sim|s|tak|t|✓|✔)$/i;
    function cmparler(spec, W, fs) {
        const o = spec.o || {}, tous = rowsOf(spec, 'rows', 20000), objets = [...new Set(tous.map(r => str(r.objet, 90)))], ob = objets.includes(str(o.objet, 90)) ? str(o.objet, 90) : objets[0] || '', lignes = tous.filter(r => str(r.objet, 90) === ob), {F, E} = fondEt(spec, W, lignes, 'mot'); if (F.wait) return F.wait;
        const th = allureDe(o, W, 'papier', 'ronde'), dits = new Map(); E.par.forEach((l, z) => { const q = F.parZ.get(z), A = l.filter(e => e.mot); if (!q || !A.length) return; const ok = A.some(e => OUI.test(str(e.r.ok))); dits.set(q, {mot: [...new Set(A.map(e => e.mot))].join(' / '), ok, qui: A.map(e => str(e.r.qui, 120)).filter(Boolean).join(', '), c: color(A.find(e => e.r.coul)?.r.coul, '')}); });
        const cMot = couleurMots(spec, th, [...dits.values()].map(d => ({r: {mot: d.mot}, n: 1})), 'mot'), pale = o.pale !== false, vu = o.vu !== false, formes = [], vues = new Set(), Z = F.base.zones, de = new Map(F.zones.filter(q => !q.vig).map(q => [q.z, q]));
        const ajoute = qs => { const d = dits.get(qs[0]); qs.forEach(q => vues.add(q)); const f = formeDe(F, qs, {mot: ''}); formes.push(f); if (!d) { if (o.question !== false && !f.vig) { f.mot = '?'; f.vide = true; f.encre = mix(th.vide, th.sombre ? '#ffffff' : th.encre, .5); f.max = 42 * th.u; f.bulle = i18n('{zone} : personne n’a encore répondu', {zone: f.nom}); } return; }
            f.mot = d.mot + (d.ok && vu ? '\u00a0✓' : ''); f.c = d.c || cMot(d.mot); f.pale = pale && !d.ok; const Q = [...new Set(qs.map(q => dits.get(q)?.qui).filter(Boolean))].join(', '); f.bulle = `${f.nom} : ${d.mot.replace(/ \/ /g, ', ')}` + (Q ? ` (${Q})` : d.ok ? '' : ` (${i18n('à vérifier')})`); };
        if (o.unir !== false && dits.size) K.grappes(Z.length, i => { const d = dits.get(de.get(Z[i])); return d ? fold(d.mot) + (pale || vu ? '|' + d.ok : '') + (d.c || '') : ''; }, limites(F)).forEach(g => { const qs = g.map(i => de.get(Z[i])).filter(Boolean); if (qs.length > 1) ajoute(qs); });
        F.zones.forEach(q => { if (!vues.has(q)) ajoute([q]); }); formes.sort((a, b) => (a.cle < b.cle ? -1 : 1));
        const R = dessine(spec, F, th, formes, {max: 92, min: 14, nomVide: false, nb: 12, entre: D => (o.pointilles ? formes.map(f => pointilles(th, F, f, D, D.id + 'k')).join('') : '')}), n = [...dits.values()].filter(d => d.ok).length;
        const note = dits.size && pale && n < dits.size ? [{k: 'note', text: i18n('Pâle : à vérifier. Vif ✓ : confirmé par quelqu’un de la famille ({a} sur {b}).', {a: String(n), b: String(dits.size)})}] : [];
        return {h: R.h, svg: R.svg, legend: [], foot: [...note, ...piedPerdus(o, E.perdus)], desc: (ob ? ob + ' : ' : '') + [...new Set([...dits.values()].map(d => d.mot))].slice(0, 20).join(', ') + '.'};
    }

    /* ═════════ 🏅 5. Les records de la famille ═════════ */
    const EMAIL = {bleu: ['#143f8f', '#ffffff'], vert: ['#0e5a43', '#fdf6e3'], rouge: ['#a3231c', '#fff6e6'], creme: ['#f2e6c4', '#17356f'], noir: ['#23262b', '#f3d27a']}, SORTES = ['bleu', 'rouge', 'vert', 'creme', 'noir'];
    /** une plaque émaillée, taillée à la forme de la zone : le fond, le liseré, le reflet */
    function plaque(th, f, c, D) {
        const u = th.u, ink = f.encre, l = leger(f.rings, 2.4 * Math.max(.6, u)), id = `${D.id}g${c.slice(1).toLowerCase()}`, cid = `${D.id}c${D.n++}`, b = K.boite(f.rings), w = b[2] - b[0], h = b[3] - b[1], li = f.lisere;
        if (!D.grad.has(id)) D.grad.set(id, `<linearGradient id="${id}" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="${mix(c, '#ffffff', .22)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#000000', .3)}"/></linearGradient>`);
        D.clip.push(`<clipPath id="${cid}"><path d="${l}"/></clipPath>`); let s = '';
        if (li) s += `<path d="${l}" fill="none" stroke="${ink}" stroke-width="${r1((14 + li * 2) * u)}" stroke-linejoin="round"/><path d="${l}" fill="none" stroke="${c}" stroke-width="${r1(13 * u)}" stroke-linejoin="round"/>`;
        s += `<path d="${l}" fill="none" stroke="#ffffff" stroke-opacity=".3" stroke-width="${r1(4.5 * u)}" transform="translate(${r1(u)} ${r1(1.4 * u)})"/>`;
        if (f.reflet) { const x = b[0] + w * .3, y = b[1] + h * .1; s += `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(w * .75)}" ry="${r1(h * .38)}" fill="#ffffff" fill-opacity=".15" transform="rotate(-14 ${r1(x)} ${r1(y)})"/>`; }
        return `<path d="${f.d}" fill="url(#${id})" fill-rule="evenodd" stroke="${mix(c, '#000000', .5)}" stroke-width="${r1(2.6 * u)}" stroke-linejoin="round"/><g clip-path="url(#${cid})">${s}</g>`;
    }
    /** deux à quatre vis, dans les coins de la plaque, bien à l'intérieur */
    function visDe(f, u) {
        const m = K.ancre(f.rings), P = f.rings.reduce((a, r) => (Math.abs(K.aire(r)) > Math.abs(K.aire(a)) ? r : a), f.rings[0]), out = [], R = rnd('vis' + f.cle);
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([dx, dy]) => { let b = null, v = -Infinity; P.forEach(p => { const w = p[0] * dx + p[1] * dy; if (w > v) { v = w; b = p; } }); if (!b) return; const n = Math.hypot(m[0] - b[0], m[1] - b[1]) || 1, x = b[0] + (m[0] - b[0]) / n * 17 * u, y = b[1] + (m[1] - b[1]) / n * 17 * u; if (n > 34 * u && K.dedans(f.rings, x, y) && !out.some(o => Math.hypot(o[0] - x, o[1] - y) < 24 * u)) out.push([x, y, R() * 3]); });
        return out.map(([x, y, a]) => { const r = 3.6 * u, c = Math.cos(a) * r * .75, s = Math.sin(a) * r * .75; return `<circle cx="${r1(x + u * .8)}" cy="${r1(y + u * 1.2)}" r="${r1(r * 1.05)}" fill="#000000" fill-opacity=".35"/><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="#c9c4b6" stroke="#6c675c" stroke-width="${r1(.7 * u)}"/><line x1="${r1(x - c)}" y1="${r1(y - s)}" x2="${r1(x + c)}" y2="${r1(y + s)}" stroke="#5b564b" stroke-width="${r1(1.2 * u)}"/>`; }).join('');
    }
    /** le mur derrière les plaques : pierres, planches ou uni */
    function murSvg(o, F, th, D) {
        const {W} = F, HT = F.H, u = Math.max(.55, th.u), R = rnd('mur'), k = ['pierre', 'bois', 'uni'].includes(o.mur) ? o.mur : 'pierre', c0 = color(o.cFond, k === 'bois' ? '#9a7146' : '#cbc3b2'), id = D.id + 'f'; let s = '';
        D.grad.set(id, `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(c0, '#ffffff', .25)}"/><stop offset="1" stop-color="${mix(c0, '#000000', .16)}"/></linearGradient>`);
        s = `<rect width="${r1(W)}" height="${HT}" rx="${r1(9 * th.u)}" fill="url(#${id})"/>`;
        if (k === 'pierre') { const h = 56 * u, w = 122 * u, T = ['', '', '']; let bord = ''; for (let j = 0, y = 0; y < HT; y += h, j++) for (let x = -(j % 2) * w / 2; x < W; ) { const lw = w * (.8 + R() * .4), x0 = Math.max(1, x + 1.5), x1 = Math.min(W - 1, x + lw - 1.5), y1 = Math.min(HT - 1, y + h - 1.5); if (x1 > x0 + 4 && y1 > y + 4) { const p = `M${r1(x0)} ${r1(y + 1.5)}H${r1(x1)}V${r1(y1)}H${r1(x0)}Z`; T[R() * 3 | 0] += p; bord += p; } x += lw; }
            s += T.map((d, i) => (d ? `<path d="${d}" fill="${[mix(c0, '#ffffff', .3), mix(c0, '#7a6a4c', .22), mix(c0, '#8b8f8a', .25)][i]}" fill-opacity=".45"/>` : '')).join('') + `<path d="${bord}" fill="none" stroke="${mix(c0, '#3a2f1e', .5)}" stroke-opacity=".3" stroke-width="1"/>`; }
        if (k === 'bois') { const w = 74 * u; let j = '', v = ''; for (let x = w; x < W; x += w) j += `M${r1(x)} 0V${HT}`; for (let i = 0; i < W / 7; i++) { const x = R() * W, y = R() * HT, l = 40 + R() * 160; v += `M${r1(x)} ${r1(y)}q${r1(2 - R() * 4)} ${r1(l / 2)} 0 ${r1(Math.min(l, HT - y))}`; } s += `<path d="${v}" fill="none" stroke="${mix(c0, '#2a1505', .5)}" stroke-opacity=".28" stroke-width="1"/><path d="${j}" fill="none" stroke="${mix(c0, '#1c0e03', .7)}" stroke-opacity=".6" stroke-width="${r1(1.6 * u)}"/>`; }
        return pc('fond', i18n('Le mur'), s);
    }
    function cmrecords(spec, W, fs) {
        const o = spec.o || {}, lignes = rowsOf(spec, 'rows', 5000), {F, E} = fondEt(spec, W, lignes, ''); if (F.wait) return F.wait; if (!lignes.some(r => str(r.zone) && (str(r.chiffre) || str(r.titre)))) return pasDeZone(W, fs, i18n('Aucun record dans le tableau : une zone, un record et son chiffre par ligne.'));
        const th = {...allureDe(o, W, 'papier', 'affiche')}, u = th.u, quel = str(o.quel, 90), sortes = [...new Set(lignes.map(r => fold(str(r.titre, 90))))], formes = [], M = new Map(), K0 = clamp(n0(o.chiffreK, 100), 30, 250) / 100, choisis = o.choix && typeof o.choix === 'object' ? o.choix : {}; th.encre = color(o.cEncre, '#2a2620'); th.fond = color(o.cFond, o.mur === 'bois' ? '#9a7146' : '#cbc3b2'); th.sombre = false;
        E.par.forEach((l, z) => { const q = F.parZ.get(z), L = l.map(e => e.r).filter(r => str(r.chiffre) || str(r.titre)); if (!q || !L.length) return; const r = quel[0] === '=' ? L.find(x => fold(str(x.titre, 90)) === fold(quel.slice(1))) : L[Math.min(L.length - 1, Number.isInteger(choisis[q.cle]) ? choisis[q.cle] % L.length : /^[23]$/.test(quel) ? quel - 1 : 0)]; if (r) M.set(q, r); });
        F.zones.forEach(q => {
            const r = M.get(q), f = formeDe(F, [q], {mot: ''}); formes.push(f); if (!r) return; const so = o.email === 'sorte' ? EMAIL[SORTES[sortes.indexOf(fold(str(r.titre, 90))) % 5]] : EMAIL[o.email] || EMAIL.bleu, c = color(r.coul || (o.email === 'perso' ? o.cEmail : ''), so[0]);
            f.c = c; f.encre = o.cMot ? color(o.cMot, '#ffffff') : c === so[0] ? so[1] : K.encre(c, '#17356f', '#ffffff'); f.record = r; f.reflet = o.reflet !== false; f.lisere = clamp(n0(o.lisere, 4), 0, 14); const a = str(r.titre, 90), ch = str(r.chiffre, 60), d = str(r.detail, 90);
            f.mot = [...(a ? [{t: a, k: .6, ...(ch ? {} : {k: 1})}] : []), ...(ch ? [{t: ch, k: K0}] : []), ...(d ? [{t: d, k: .56, acc: !!(a && ch)}] : [])]; f.texte = [a, ch, d].filter(Boolean).join(', '); f.bulle = `${f.nom} : ${f.texte}` + (str(r.acte) ? ` (${str(r.acte, 200)})` : '');
        });
        const pl = formes.filter(f => f.record), nues = formes.filter(f => !f.record); if (!pl.length && !E.perdus.length) return pasDeZone(W, fs, i18n('Aucune plaque pour ce choix.'));
        const R = dessine({...spec, o: {...o, ombre: false, ep: 0, nomVide: o.nomVide ?? false}}, F, th, formes, {max: 62, min: 11, sens: 'droit', nomVide: false, sur: false, marge: (8 + clamp(n0(o.lisere, 4), 0, 14)) * u, nb: 10, peau: (f, c, D) => (f.record ? plaque(th, f, c, D) : `<path d="${f.d}" fill="#fffcf0" fill-opacity=".34" stroke="#3c3223" stroke-opacity=".38" stroke-width="${r1(1.3 * u)}" stroke-linejoin="round"/>`), ordreZones: [...nues, ...pl],
            fondA: D => murSvg(o, F, th, D) + (o.ombre === false ? '' : pc('ombre', i18n('L’ombre'), `<g clip-path="url(#${D.id}k)">${[[9, .13, 5], [4, .2, 3]].map(([w, a, d]) => `<path d="${pl.map(f => leger(f.rings, 4)).join('')}" fill="#140f05" fill-opacity="${a}" stroke="#140f05" stroke-opacity="${a}" stroke-width="${r1(w * u)}" stroke-linejoin="round" transform="translate(${r1(d * u)} ${r1(d * 1.7 * u)})"/>`).join('')}</g>`)),
            entre: () => (o.vis ? pl.map(f => pc('vis:' + f.cle, i18n('Les vis'), visDe(f, u))).join('') : '')});
        let svg = R.svg, h = R.h; if (o.actes) { const L = pl.filter(f => str(f.record.acte)), T = K.liste(L.map(f => `${f.nom}. ${f.texte} : ${str(f.record.acte, 200)}`), W - 8, Math.max(10.5, fs * .92), PETITE, W > 640 ? 2 : 1); h += 8; L.forEach((f, i) => { svg += pc('acte:' + f.cle, f.nom, T.lignes.filter(x => x.i === i).map(x => `<text x="${r1(4 + x.x)}" y="${r1(h + x.y)}" font-size="${r1(T.taille)}" ${fontAttrs({...PETITE, poids: x.suite ? 400 : 500})} fill="#2b2621">${esc(x.t)}</text>`).join('')); }); h += T.h; }
        return {h, svg, legend: [], foot: piedPerdus(o, E.perdus), desc: i18n('{n} records.', {n: String(pl.length)}) + ' ' + pl.slice(0, 14).map(f => f.bulle).join(' ; ') + '.'};
    }

    /* ═════════ ⚖️ 6. Mot contre mot ═════════ */
    function cmcontre(spec, W, fs) {
        const o = spec.o || {}, main = rowsOf(spec, 'mots', 2000), actes = rowsOf(spec, 'rows', 20000), vue = ['rideau', 'barre', 'cote'].includes(o.vue) ? o.vue : 'rideau', k = ['nom', 'prenom', 'metier'].includes(o.quoi) ? o.quoi : 'metier', y1 = n0(o.an1, 1740), y2 = n0(o.an2, 1910), per = o.periode === '' ? 0 : num(o.periode) > 0 ? num(o.periode) : 50;
        if (![...main, ...actes].some(r => str(r.zone))) return pasDeZone(W, fs, i18n('Aucun mot à comparer : une zone, le mot d’avant et le mot d’après.'));
        const nc = vue === 'cote' && W >= 520 ? 2 : 1, e = 12, w = (W - e * (nc - 1)) / nc, F = fondDe(spec, w); if (F.wait) return F.wait;
        const th1 = allureDe(o, w, 'ecole', 'gras'), th2 = allureDe({...o, hab: o.hab2 || 'affiche', cFond: '', cVide: '', cTrait: '', ep: ''}, w, 'affiche', 'gras'), EA = surZones(F, actes, ''), EM = surZones(F, main, ''), {M} = actesDe(F, EA), V = new Map(), tous = [];
        F.zones.forEach(q => { const h = (EM.par.get(q.z) || []).map(x => x.r)[0], A = M.get(q), top = y => { if (!A) return ''; const D = dansPeriode(A, y, per); tous.push(...D); return compte(D, k)[0]?.[0] || ''; }; const a = h ? str(h.avant, 120) : top(y1), b = h ? str(h.apres, 120) : top(y2); if (h) tous.push({r: {[k]: a}, n: 1}, {r: {[k]: b}, n: 1}); if (a || b) V.set(q, {a, b}); });
        const c1 = couleurMots(spec, th1, tous, k), c2 = couleurMots(spec, th2, tous, k), n1 = str(o.nom1, 40) || an(y1), n2 = str(o.nom2, 40) || an(y2), change = [...V].filter(([, v]) => v.a && v.b && fold(v.a) !== fold(v.b)).sort((x, y) => (x[0].z.name < y[0].z.name ? -1 : 1)), dit = v => (v.a === v.b ? v.a : `${v.a || '…'} → ${v.b || '…'}`);
        const formes = (th, c, g) => F.zones.map(q => { const v = V.get(q), f = formeDe(F, [q], {mot: ''}); if (v) { const m = v[g]; f.bulle = `${f.nom} : ${dit(v)}`; if (m) { f.mot = m; f.c = c(m); } } return f; }), foot = piedPerdus(o, [...EA.perdus, ...EM.perdus]), desc = i18n('{n} changements entre {a} et {b}.', {n: String(change.length), a: n1, b: n2}) + ' ' + change.slice(0, 14).map(([q, v]) => `${q.z.name} : ${dit(v)}`).join(' ; ');
        const defaut = {max: 56, min: 13, sens: 'droit', petits: 'petit', nomVide: true, sur: false};
        // la liste des changements, sous la carte
        const listeChange = (y, max) => { const L = change.slice(0, max); if (!L.length) return {svg: '', h: 0}; const t = Math.max(11, fs), T = K.liste(L.map(([q, v]) => `${q.z.name} : ${dit(v)}`), W - 8, t, PETITE); return {svg: pc('change', i18n('La liste des changements'), `<text x="4" y="${r1(y + t * 1.25)}" font-size="${r1(t * 1.12)}" ${fontAttrs({...PETITE, poids: 700})} fill="#2b2621">${esc(i18n(change.length > 1 ? '{n} changements' : '{n} changement', {n: String(change.length)}))}</text>`) + L.map(([q], i) => pc('change:' + q.cle, q.z.name, T.lignes.filter(x => x.i === i).map(x => `<text x="${r1(4 + x.x)}" y="${r1(y + t * 1.7 + x.y)}" font-size="${r1(t)}" ${fontAttrs({...PETITE, poids: 500})} fill="#2b2621">${esc(x.t)}</text>`).join(''))).join(''), h: t * 1.9 + T.h}; };
        if (vue === 'barre') {
            const fo = F.zones.map(q => { const v = V.get(q), f = formeDe(F, [q], {mot: ''}); if (!v) return f; const diff = v.a && v.b && fold(v.a) !== fold(v.b), m = v.b || v.a; f.bulle = `${f.nom} : ${dit(v)}`; f.c = diff ? c1(m) : mix(c1(m), th1.vide, .72); const ink = encreSur(th1, f.c, o); f.mot = diff ? [{t: v.a, k: .6, barre: true, acc: true, c: mix(f.c, ink, .72)}, {t: v.b, k: 1}] : [{t: m, k: .8}]; f.texte = dit(v); return f; });
            const A = panneau(th1, `${n1} → ${n2}`, i18n(change.length > 1 ? 'Le mot d’avant est barré, celui d’après est dessous : {n} changements.' : 'Le mot d’avant est barré, celui d’après est dessous : {n} changement.', {n: String(change.length)}), W, .62), R = dessine(spec, F, th1, fo, {...defaut, max: 54, reserve: [A.boite]});
            return {h: R.h, svg: R.svg + pc('annee', i18n('Les années'), A.svg), legend: [], foot, desc};
        }
        const ruban = (th, t, cote) => { const s = Math.max(15, 30 * th.u), lw = K.mesure(t, th.police).w * s + s * .9, x = cote ? F.W - lw - 9 * th.u : 9 * th.u, y = 9 * th.u; return {boite: [x, y, lw, s * 1.5], svg: `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(lw)}" height="${r1(s * 1.5)}" rx="${r1(6 * th.u)}" fill="${mix(th.fond, th.sombre ? '#000000' : '#ffffff', .5)}" fill-opacity=".92" stroke="${mix(th.fond, th.encre, .35)}"/><text x="${r1(x + lw / 2)}" y="${r1(y + s * 1.09)}" font-size="${r1(s)}" text-anchor="middle" ${fontAttrs(th.police)} fill="${th.encre}">${esc(t)}</text>`}; };
        if (vue === 'cote') {
            const A = ruban(th1, n1, 0), B = ruban(th2, n2, 0), R1 = dessine(spec, F, th1, formes(th1, c1, 'a'), {...defaut, max: 40, min: 11, suf: 'a', source: false, reserve: [A.boite]}), R2 = dessine(spec, F, th2, formes(th2, c2, 'b'), {...defaut, max: 40, min: 11, suf: 'b', qui: 'apres', role: {zone: 'apres', mot: 'motapres', nom: 'nomapres'}, reserve: [B.boite]}), x = nc > 1 ? w + e : 0, y = nc > 1 ? 0 : R1.h + e, h = Math.max(R1.h, y + R2.h) + 6, L = listeChange(h, Math.round(clamp(n0(o.nbChange, 12), 0, 60)));
            return {h: h + L.h, svg: `<g>${R1.svg}${pc('annee:avant', n1, A.svg)}</g><g transform="translate(${r1(x)} ${r1(y)})">${R2.svg}${pc('annee:apres', n2, B.svg)}</g>${L.svg}`, legend: [], foot, desc};
        }
        // le rideau : à gauche l'époque d'avant, à droite celle d'après
        const p = clamp(n0(o.rideau, 50), 0, 100), x = Math.round(W * p) / 100, id = idOf(spec, 'r'), A = ruban(th1, n1, 0), B = ruban(th2, n2, 1), u = th1.u, voitA = x > A.boite[2] + 26 * u, voitB = x < W - B.boite[2] - 26 * u, petit = W < 520;
        const cote = (g, th, c, clip, gauche, more) => { const f = formes(th, c, g).map(q => { const b = K.boite(q.rings); return {...q, loin: gauche ? b[0] >= x : b[2] <= x, entier: gauche ? b[2] < x - 1 : b[0] > x + 1}; }); return dessine(spec, F, th, f, {...defaut, coupe: clip, sansListe: true, source: false, ...more}); };
        const R1 = p > 0 ? cote('a', th1, c1, id + '1', true, {suf: 'a', reserve: voitA ? [A.boite] : []}) : {svg: ''}, R2 = p < 100 ? cote('b', th2, c2, id + '2', false, {suf: 'b', qui: 'apres', role: {zone: 'apres', mot: 'motapres', nom: 'nomapres'}, reserve: voitB ? [B.boite] : []}) : {svg: ''}, hy = F.H / 2, rk = 22 * Math.max(.7, u);
        let svg = `<defs><clipPath id="${id}1"><rect x="0" y="0" width="${r1(x)}" height="${F.H}"/></clipPath><clipPath id="${id}2"><rect x="${r1(x)}" y="0" width="${r1(W - x)}" height="${F.H}"/></clipPath></defs>${R1.svg}${R2.svg}` + (voitA ? pc('annee:avant', n1, A.svg) : '') + (voitB ? pc('annee:apres', n2, B.svg) : '');
        if (p > 0 && p < 100) svg += pc('rideau', i18n('Le rideau'), `<rect x="${r1(x - 5 * u)}" y="0" width="${r1(10 * u)}" height="${F.H}" fill="#000000" fill-opacity=".16"/><rect x="${r1(x - 2.6 * Math.max(.7, u))}" y="0" width="${r1(5.2 * Math.max(.7, u))}" height="${F.H}" fill="#ffffff"/><circle cx="${r1(x + 1)}" cy="${r1(hy + 2.5)}" r="${r1(rk * 1.06)}" fill="#000000" fill-opacity=".2"/><circle cx="${r1(x)}" cy="${r1(hy)}" r="${r1(rk)}" fill="#ffffff" stroke="#22201c" stroke-width="1"/><path d="M${r1(x - rk * .28)} ${r1(hy - rk * .34)}L${r1(x - rk * .6)} ${r1(hy)}L${r1(x - rk * .28)} ${r1(hy + rk * .34)}M${r1(x + rk * .28)} ${r1(hy - rk * .34)}L${r1(x + rk * .6)} ${r1(hy)}L${r1(x + rk * .28)} ${r1(hy + rk * .34)}" fill="none" stroke="#22201c" stroke-width="${r1(rk * .13)}" stroke-linecap="round" stroke-linejoin="round"/>`);
        const S = attributionSvg(F, th2, 9 * Math.max(1, u * .95), K.textW(F.attribution) * 9 * Math.max(1, u * .95) * .92 < W * .62, F.H, {}), L = petit ? listeChange(S.h, 30) : {svg: '', h: 0};
        return {h: S.h + L.h, svg: svg + S.svg + L.svg, legend: [], foot, desc};
    }

    const DESSINS = {cmunmot: {render: cmunmot}, cmmamie: {render: cmmamie}, cmseule: {render: cmseule}, cmparler: {render: cmparler}, cmrecords: {render: cmrecords}, cmcontre: {render: cmcontre}};
    //-- suite --
    DEF.pret = true; DEF.outils = {fondDe, dessine, surZones, union, limites, allureDe, couleurN, formeDe};
    TD.fill('cartes-mots-a', DESSINS);
})();
