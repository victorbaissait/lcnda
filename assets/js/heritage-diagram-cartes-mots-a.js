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
    function fondDe(spec, W, o = spec.o || {}) {
        const M = GC.MAPS[GC.mapOf(o)], com = GC.levelOf(o)[0] === 'com', zb = M.zoneBase && (o.frame === 'zone' || com) ? M.zoneBase : '';
        let view = GC.viewOf(o); const id = GC.baseIdOf(o, view), cid = GC.ctxIdOf(o, id, view), wait = GC.needBases({...spec, o}, W, [zb, id, cid].filter(Boolean)); if (wait) return {wait};
        view = GC.viewOf(o); const base = GC.loaded(id), ctx = cid ? GC.loaded(cid) : null, hh = num(o.height), air = clamp(n0(o.air, 4), 0, 60) / 200;
        if (air && view[2] - view[0] < 200) { const dx = (view[2] - view[0]) * air, dy = (view[3] - view[1]) * air; view = [Math.max(-180, view[0] - dx), Math.max(-85, view[1] - dy), Math.min(180, view[2] + dx), Math.min(85, view[3] + dy)]; }
        const pr = GC.fitProj(GC.projOf(o, view), view, W, hh > 0 ? clamp(hh, 120, 3000) : W * 1.3, !(hh > 0)), HT = Math.round(pr.h);
        const ilesOn = !GC.okFrame(o.__frame) && !o.frame && !!M.insets && o.insets !== false, I = GC.islesCfg(o), iles = ilesOn ? GC.islandGroups(o, base) : [];
        pr.allOutre = !ilesOn; if (iles.length) pr.away = new Set(iles.flatMap(g => g.zs));
        const cle = [base.id, pr.kind, view.map(v => Math.round(v * 1e3) / 1e3).join(), Math.round(W), HT, ilesOn ? 1 : 0, JSON.stringify(o.isles || 0)].join('|');
        const Z = garde('z|' + cle, () => {
            const zones = tracesDe(base, pr, W, HT).map(({z, d}) => ({z, d, rings: K.anneaux(d)})).filter(x => x.rings.length), vig = [];
            // les vignettes des îles : 2 colonnes en bas à gauche, ou une colonne, une rangée, à la main (⚙️ Personnaliser → Zooms et îles)
            const list = iles.filter(g => !I.hide.has(g.k)), S = clamp(Math.min(W * .115, HT * .14, 150) * I.size, 30, Math.min(W * .42, HT * .45, 260)), e = Math.max(3, S * .08), pas = S + e, n = list.length;
            list.forEach((g, i) => {
                let x, y; if (I.pos === 'left' || I.pos === 'right') { const per = Math.max(1, Math.floor((HT - e) / pas)), c = Math.floor(i / per), nr = Math.min(per, n - c * per); y = HT - (nr - i % per) * pas; x = I.pos === 'left' ? e + c * pas : W - (c + 1) * pas; }
                else if (I.pos === 'bottom') { const per = Math.max(1, Math.floor((W * .92 - e) / pas)); x = e + (i % per) * pas; y = HT - (Math.ceil(n / per) - Math.floor(i / per)) * pas; }
                else { const nr = Math.ceil(n / 2); x = e + (i % 2) * pas; y = HT - (nr - Math.floor(i / 2)) * pas; }
                if (I.pos === 'free' && I.at[g.k]) { x = I.at[g.k][0] * W; y = I.at[g.k][1] * HT; } x = clamp(x, 0, Math.max(0, W - S)); y = clamp(y, 0, Math.max(0, HT - S));
                const t = Math.min(clamp(S / 8, 9, 13), (S - 4) / Math.max(1, K.textW(g.name) * 1.02)), cap = t * 1.4, mh = Math.max(10, S - cap), b = g.bbox, mx = Math.max(.05, (b[2] - b[0]) * .08), my = Math.max(.05, (b[3] - b[1]) * .08);
                const ipr = GC.fitProj('laea', [b[0] - mx, b[1] - my, b[2] + mx, b[3] + my], S, mh, false); ipr.allOutre = true; const dans = new Set(g.zs);
                tracesDe(base, ipr, S, mh).forEach(({z, d}) => { if (!dans.has(z)) return; const rings = K.anneaux(d).map(r => r.map(p => [p[0] + x, p[1] + y + cap])); if (rings.length) zones.push({z, d: K.trace(rings), rings, vig: g.k}); });
                vig.push({k: g.k, nom: g.name, x, y, s: S, cap, t});
            });
            const vus = new Set(); zones.forEach(q => { let c = cleZone(q.z); while (vus.has(c)) c += '-' + K.plat(q.z.parent || 'bis'); vus.add(c); q.cle = c; });
            return {zones, vig, voisins: ctx ? garde('v|' + cle, () => tracesDe(ctx, pr, W, HT).map(q => leger(K.anneaux(q.d), 1.6)).join('')) : ''};
        });
        const F = {base, pr, W, H: HT, cle, com, zones: Z.zones, vig: Z.vig, voisins: Z.voisins, cadres: Z.vig.map(v => [v.x, v.y, v.s, v.s]), attribution: GC.attrOf(base, ctx), parZ: new Map(Z.zones.map(q => [q.z, q]))};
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
    /** des couleurs qui changent d'une zone à sa voisine : numéro de couleur de chaque forme (la même répartition à chaque dessin) */
    function couleursVoisines(F, formes, n) {
        const de = new Map(), out = new Map(), L = formes.map(f => { f.qs.forEach(q => de.set(q.z, f)); return f; }), vois = new Map(L.map(f => [f, new Set()])), Z = F.base.zones;
        limites(F).forEach(([a, b]) => { const p = de.get(Z[a]), q = de.get(Z[b]); if (p && q && p !== q) { vois.get(p).add(q); vois.get(q).add(p); } });
        [...L].sort((a, b) => vois.get(b).size - vois.get(a).size || (a.cle < b.cle ? -1 : 1)).forEach((f, k) => { const pris = new Map(); vois.get(f).forEach(g => { if (out.has(g)) pris.set(out.get(g), (pris.get(out.get(g)) || 0) + 1); }); let best = 0, bv = Infinity; for (let i = 0; i < n; i++) { const c = (i + k) % n, v = pris.get(c) || 0; if (v < bv) { bv = v; best = c; } } out.set(f, best); });
        return out;
    }

    /* ═════════ La peau d'une zone : papier, carte d'école, affiche, nuit, craie, encre ═════════ */
    function peau(th, f, c, D) {
        const m = th.matiere, bord = th.ep > 0 ? ` stroke="${th.trait}" stroke-width="${r1(th.ep)}" stroke-linejoin="round"` : '', simple = D.simple || !f.rings; let fill = m === 'craie' ? mix(th.fond, c, .5) : c;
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
    /** les mots arrivent l'un après l'autre (▶ avance) : combien de chacun on voit, de 0 à 1 */
    const arrive = (a, i, n) => { if (a >= 1) return 1; const d = Math.max(.08, 1.6 / (n + .6)), t = n > 1 ? i / (n - 1) * (1 - d) : 0, p = clamp((a - t) / d, 0, 1); return p * p * (3 - 2 * p); };

    /* ═════════ Toute la carte ═════════
     * formes : [{cle, nom, d, rings, qs: les zones, mot: texte ou lignes, c: couleur (vide : zone sans mot), pale, bulle, vig}] */
    function dessine(spec, F, th, formes, q = {}) {
        const o = spec.o || {}, {W} = F, HT = F.H, u = th.u, D = {id: idOf(spec, q.suf || 'a'), grad: new Map(), clip: [], n: 0, simple: formes.length > 130 || o.relief === false}, role = q.role || {}, R = {zone: 'zone', mot: 'mot', nom: 'nom', rappel: 'rappel', num: 'num', liste: 'liste', ...role}, police = th.police, cadreId = D.id + 'k';
        const hors = f => { const b = K.boite(f.rings); return !f.vig && (b[0] < 1 || b[1] < 1 || b[2] > W - 1 || b[3] > HT - 1); }, coupe = (f, s) => (s && (q.coupe || hors(f)) ? `<g clip-path="url(#${q.coupe || cadreId})">${s}</g>` : s), P = f => R.zone + ':' + f.cle;
        // les petits textes de la carte (attribution) : une place à eux, les mots des petites zones ne vont pas dessus
        const cadres = [...F.cadres], att = F.attribution, sa = 9 * Math.max(1, u * .95), wa = K.textW(att) * sa * .92, dansCarte = q.source !== false && wa < W * .62; if (dansCarte) cadres.push([W - wa - 10, HT - sa * 1.7, wa + 10, sa * 1.7]);
        const pleines = formes.filter(f => f.mot !== undefined && f.mot !== null && f.mot !== '' && (!Array.isArray(f.mot) || f.mot.length)), max = clamp(n0(o.max, q.max || 64), 6, 400) * u, min = Math.max(9, clamp(n0(o.min, q.min || 17), 4, 120) * u);
        const marge = th.ep / 2 + (th.matiere === 'papier' ? 3.4 : 2.6) * Math.max(.6, u) + clamp(n0(o.marge, 0), 0, 30) * u, petits = ['trait', 'liste', 'petit'].includes(o.petits) ? o.petits : q.petits || 'trait';
        const Pl = K.place({L: W, H: HT, formes: formes.map(f => (pleines.includes(f) ? f : {...f, mot: ''})), police, max, min, sens: ['auto', 'droit', 'forme'].includes(o.sens) ? o.sens : q.sens || 'auto', lignes: clamp(Math.round(n0(o.lignes, 4)), 1, 5), marge, maj: !!o.maj, noms: !!(o.sur ?? q.sur), petits, cadres, taille: Math.max(12.5, clamp(n0(o.taillePetits, 16), 8, 40) * u), nb: petits === 'liste' ? 0 : Math.round(clamp(n0(o.nbTraits, q.nb || 14), 0, 60)), loin: W * clamp(n0(o.loin, 27), 5, 80) / 100});
        // ▶ l'ordre d'arrivée des mots
        const a = clamp(n0(o.avance, 1), 0, 1), rang = new Map(); if (a < 1) { const m = f => K.ancre(f.rings), cl = {ouest: (x, y) => m(x)[0] - m(y)[0], nord: (x, y) => m(x)[1] - m(y)[1], hasard: (x, y) => H.hashN(x.cle + 'o') - H.hashN(y.cle + 'o')}[o.ordre || q.ordre || 'ouest']; (cl ? [...pleines].sort((x, y) => cl(x, y) || (x.cle < y.cle ? -1 : 1)) : pleines).forEach((f, i) => rang.set(f, i)); }
        const vu = f => (a >= 1 || !rang.has(f) ? 1 : arrive(a, rang.get(f), pleines.length)), pose = (f, t, s) => { const v = vu(f); if (v >= 1) return s; if (v <= 0) return ''; const k = .7 + .3 * v, [x, y] = t; return `<g opacity="${Math.round(v * 100) / 100}" transform="translate(${r1(x * (1 - k))} ${r1(y * (1 - k))}) scale(${Math.round(k * 1000) / 1000})">${s}</g>`; };
        const teinte = f => { const c0 = f.c || th.vide, c = f.pale ? mix(c0, th.sombre ? th.fond : '#fbf6ea', .62) : c0; return vu(f) >= 1 ? c : mix(th.vide, c, vu(f)); };
        // les zones
        let zones = ''; formes.forEach(f => { zones += pc(P(f), f.nom, tip(f.bulle || f.nom) + coupe(f, peau(th, f, teinte(f), D)), `data-cm-z="${esc(f.cle)}"`); });
        if (q.entre) zones += q.entre(D);
        const vig = F.vig.map(v => pc('vignette:' + v.k, v.nom, `<rect x="${r1(v.x)}" y="${r1(v.y)}" width="${r1(v.s)}" height="${r1(v.s)}" rx="${r1(5 * u)}" fill="${mix(th.fond, th.sombre ? '#ffffff' : '#fffdf6', th.sombre ? .07 : .55)}" stroke="${mix(th.fond, th.encre, .3)}" stroke-width="1"/><text x="${r1(v.x + v.s / 2)}" y="${r1(v.y + v.cap * .8)}" font-size="${r1(v.t)}" text-anchor="middle" ${fontAttrs(PETITE)} fill="${th.encre}">${esc(v.nom)}</text>`)).join('');
        // les mots
        const haloDe = (c, e) => (th.matiere === 'trame' ? {halo: K.clarte(c) > .3 ? '#ffffff' : mix(c, '#111111', .2), hw: .26} : th.matiere === 'craie' || th.matiere === 'lueur' ? {halo: mix(th.fond, c, th.matiere === 'craie' ? .4 : .7), hw: .16} : o.halo ? {halo: mix(c, e === '#ffffff' ? '#000000' : '#ffffff', .35), hw: .2} : {});
        let mots = ''; const FA = fontAttrs(police), dit = f => `${f.nom} : ${Array.isArray(f.mot) ? f.mot.map(l => l.t).join(' ') : f.mot}`;
        Pl.dedans.forEach(({f, F: G}) => { const c = teinte(f), e = f.encre || encreSur(th, c, o); mots += pc(`${R.mot}:${f.cle}`, dit(f), tip(f.bulle || dit(f)) + coupe(f, pose(f, [G.x, G.y], motSvg(G, e, {...haloDe(c, e), op: f.pale ? .75 : 1}))), FA); });
        // le nom des zones sans mot
        const nomsVides = o.nomVide ?? q.nomVide ?? true; if (nomsVides) formes.forEach(f => { if (pleines.includes(f) && vu(f) > 0) return; const G = K.ajuste(f.rings, f.nom, {police: PETITE, max: Math.max(9, 15 * u), marge: th.ep / 2 + 1.6, lignes: 2, sens: 'auto', cadre: [0, 0, W, HT]}); if (G && G.s >= 9) mots += pc(`${R.nom}:${f.cle}`, f.nom, motSvg(G, mix(th.vide, th.sombre ? '#ffffff' : th.encre, .52)), fontAttrs(PETITE)); });
        // les traits de rappel
        const ce = th.encre; Pl.traits.forEach(t => {
            const f = t.f, w = Math.max(1, 1.3 * u), P1 = PETITE; let s = `<path d="M${r1(t.ancre[0])} ${r1(t.ancre[1])}L${r1(t.bout[0])} ${r1(t.bout[1])}" fill="none" stroke="${ce}" stroke-width="${r1(w)}"/><circle cx="${r1(t.ancre[0])}" cy="${r1(t.ancre[1])}" r="${r1(w * 2.1)}" fill="${ce}"/>`;
            if (t.nom) s += `<text x="${r1(t.tx)}" y="${r1(t.nomY)}" font-size="${r1(t.tailleNom)}" text-anchor="${t.anchor}" ${fontAttrs({...P1, poids: 500})} fill="${ce}" fill-opacity=".8">${esc(t.nom)}</text>`;
            s += t.lignes.map((l, i) => `<text x="${r1(t.tx)}" y="${r1(t.ty[i])}" font-size="${r1(t.taille)}" text-anchor="${t.anchor}" ${FA} fill="${ce}">${esc(l)}</text>`).join('');
            mots += pc(`${R.rappel}:${f.cle}`, dit(f), tip(f.bulle || dit(f)) + pose(f, t.ancre, s)); });
        // les numéros, et leur liste sous la carte
        let liste = '', h = HT; const tl = Math.max(11, 12 * Math.min(1.25, u + .2));
        if (Pl.liste.length) {
            const rn = Math.max(6.5, 9 * u), L = K.liste(Pl.liste.map(l => `${l.n}. ${l.f.nom} : ${l.t}`), W - 12, tl, PETITE, Math.round(clamp(n0(o.colonnes, 0), 0, 6))); h = HT + 8;
            Pl.liste.forEach(l => { mots += pc(`${R.num}:${l.f.cle}`, dit(l.f), tip(l.f.bulle || dit(l.f)) + pose(l.f, [l.x, l.y], `<circle cx="${r1(l.x)}" cy="${r1(l.y)}" r="${r1(rn)}" fill="${th.sombre ? th.encre : '#ffffff'}" stroke="${th.sombre ? th.fond : th.encre}" stroke-width="1"/><text x="${r1(l.x)}" y="${r1(l.y + rn * .42)}" font-size="${r1(rn * 1.3 / (l.n > 99 ? 1.4 : l.n > 9 ? 1.12 : 1))}" text-anchor="middle" ${fontAttrs({...PETITE, poids: 700})} fill="#1f1913">${l.n}</text>`)); });
            Pl.liste.forEach((l, i) => { liste += pc(`${R.liste}:${l.f.cle}`, dit(l.f), pose(l.f, [6, h], L.lignes.filter(x => x.i === i).map(x => `<text x="${r1(6 + x.x)}" y="${r1(h + x.y)}" font-size="${r1(tl)}" ${fontAttrs(PETITE)} fill="#2b2621">${esc(x.t)}</text>`).join(''))); });
            h += L.h + 2;
        }
        const S = attributionSvg(F, th, sa, dansCarte, h, q); h = S.h;
        const fond = q.fond === false ? '' : fondSvg(spec, F, th, D, formes);
        const defs = [...D.grad.values(), ...D.clip, ...(q.coupe ? [] : [`<clipPath id="${cadreId}"><rect width="${r1(W)}" height="${HT}" rx="${r1(9 * u)}"/></clipPath>`])].join('');
        return {svg: `<defs>${defs}</defs>${fond}${vig}${zones}${mots}${q.dessus || ''}${S.svg}${liste}`, h, D, place: Pl, pleines, teinte};
    }
    function attributionSvg(F, th, sa, dansCarte, h, q) {
        if (q.source === false) return {svg: '', h}; const {W} = F, HT = F.H, t = F.attribution, y0 = q.sourceY ?? HT;
        if (dansCarte) return {svg: pc('source', i18n('Le fond de carte'), `<text x="${r1(W - 7)}" y="${r1(y0 - sa * .6)}" font-size="${r1(sa)}" text-anchor="end" ${fontAttrs({...PETITE, poids: 400})} fill="${th.encre}" fill-opacity=".8" stroke="${th.fond}" stroke-width="2.5" stroke-opacity=".75" paint-order="stroke">${esc(t)}</text>`), h};
        const L = K.plie(t, PETITE, 9, W - 8); return {svg: pc('source', i18n('Le fond de carte'), L.map((l, i) => `<text x="${r1(W - 2)}" y="${r1(h + 11 + i * 11)}" font-size="9" text-anchor="end" ${fontAttrs({...PETITE, poids: 400})} fill="#5f6670">${esc(l)}</text>`).join('')), h: h + 6 + L.length * 11};
    }
    /** le fond : la mer (ou la table), les pays autour, l'ombre du pays */
    function fondSvg(spec, F, th, D, formes) {
        const o = spec.o || {}, {W} = F, HT = F.H, u = th.u, R = rnd('grain' + th.k), id = D.id + 'f'; let s = '';
        D.grad.set(id, `<radialGradient id="${id}" cx=".42" cy=".36" r=".8"><stop offset="0" stop-color="${mix(th.fond, '#ffffff', th.sombre ? .06 : .28)}"/><stop offset="1" stop-color="${mix(th.fond, '#000000', th.sombre ? .22 : .07)}"/></radialGradient>`);
        const plat = th.matiere === 'plat' || th.matiere === 'trame', rim = F.pr.explicit && F.pr.outline ? F.pr.outline() : '';
        s += rim ? `<path d="${rim}" fill="${plat ? th.fond : `url(#${id})`}"/>` : `<rect width="${r1(W)}" height="${HT}" rx="${r1(9 * u)}" fill="${plat ? th.fond : `url(#${id})`}"/>`;
        if (!plat && !rim && o.grain !== false) { let g = ''; const n = th.matiere === 'lueur' ? 90 : 170; for (let i = 0; i < n; i++) g += `M${Math.round(R() * (W - 8) + 4)} ${Math.round(R() * (HT - 8) + 4)}h${r1(.4 + R() * (th.matiere === 'papier' ? 3 : 1.2))}`; s += `<path d="${g}" fill="none" stroke="${th.sombre ? '#ffffff' : mix(th.fond, '#3a2410', .7)}" stroke-opacity="${th.matiere === 'lueur' ? .45 : .2}" stroke-width="${r1(1.2 * Math.max(.7, u))}" stroke-linecap="round"/>`; }
        let out = pc('fond', i18n('Le fond'), s); if (o.__frame?.bare) out = '';
        if (F.voisins && o.context !== false) out += pc('voisins', i18n('Les pays autour'), `<g clip-path="url(#${D.id}k)"><path d="${F.voisins}" fill="${th.terre}" stroke="${mix(th.terre, th.encre, .3)}" stroke-width="${r1(.8 * Math.max(.7, u))}" stroke-linejoin="round"/></g>`);
        if (o.ombre !== false && th.matiere !== 'trame') { const d = formes.filter(f => !f.vig).map(f => leger(f.rings, 4)).join(''); if (d) out += pc('ombre', i18n('L’ombre'), `<g clip-path="url(#${D.id}k)"><path d="${d}" fill="#1c1206" fill-opacity="${th.sombre ? .4 : .2}" stroke="#1c1206" stroke-opacity="${th.sombre ? .2 : .1}" stroke-width="${r1(5 * u)}" stroke-linejoin="round" transform="translate(${r1(4 * u)} ${r1(6 * u)})"/></g>`); }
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
        const o = spec.o || {}, F = fondDe(spec, W); if (F.wait) return F.wait;
        const th = allureDe(o, W, 'papier', 'gras'), lignes = rowsOf(spec, 'rows', 2000), E = surZones(F, lignes), G = groupesDe(spec, th, lignes), formes = [];
        const dits = new Map(); E.par.forEach((l, z) => { const q = F.parZ.get(z); if (!q) return; const m = l.map(e => e.mot).filter(Boolean).join(' / '), g = G.de(l.find(e => e.r.groupe)?.r.groupe); dits.set(q, {mot: m, g, c: color(l.find(e => e.r.coul)?.r.coul, ''), i: l[0].i}); });
        if (!E.par.size && !lignes.some(r => str(r.zone))) return pasDeZone(W, fs, i18n('Écris un mot en face d’une zone : elle se remplit.'));
        // réunir les voisines qui ont le même mot
        const Q = F.zones, vues = new Set(), ajoute = qs => { const d = dits.get(qs[0]) || {}, mot = d.mot || ''; qs.forEach(q => vues.add(q)); const f = formeDe(F, qs, {mot, dit: d}); f.bulle = f.nom + (mot ? ' : ' + mot.replace(/ \/ /g, ', ') : '') + (d.g ? ` (${d.g.nom})` : ''); formes.push(f); };
        if (o.unir && dits.size) { const de = new Map(Q.filter(q => !q.vig).map(q => [q.z, q])), Z = F.base.zones; K.grappes(Z.length, i => { const d = dits.get(de.get(Z[i])); return d?.mot ? fold(d.mot) + '|' + (d.g?.nom || d.c || '') : ''; }, limites(F)).forEach(g => { const qs = g.map(i => de.get(Z[i])).filter(Boolean); if (qs.length > 1) ajoute(qs); }); }
        Q.forEach(q => { if (!vues.has(q)) ajoute([q]); }); formes.sort((a, b) => (a.cle < b.cle ? -1 : 1));
        const pl = formes.filter(f => f.mot || f.dit.c || f.dit.g), nc = Math.max(4, th.pal.length), V = G.L.length ? null : couleursVoisines(F, pl, nc);
        pl.forEach(f => { const d = f.dit; f.c = d.c || d.g?.c || (V ? couleurN(spec, th, (V.get(f) + (n0(o.graine, 1) | 0) - 1 + nc * 9) % nc) : mix(th.vide, th.encre, .12)); if (d.g) d.g.n++; });
        const R = dessine(spec, F, th, formes, {max: 64, min: 17}), n = R.pleines.length;
        return {h: R.h, svg: R.svg, legend: G.L.filter(g => g.n).map(g => ({label: g.nom, color: th.matiere === 'craie' ? mix(th.fond, g.c, .7) : g.c})), foot: piedPerdus(o, E.perdus),
            desc: i18n('{n} zones ont leur mot.', {n: String(n)}) + (n ? ' ' + formes.filter(f => f.mot).slice(0, 12).map(f => `${f.nom} : ${f.mot}`).join(' ; ') + '.' : '')};
    }

    const DESSINS = {cmunmot: {render: cmunmot}};
    //-- suite --
    DEF.pret = true; DEF.outils = {fondDe, dessine, surZones, union, limites, allureDe, couleurN, formeDe};
    TD.fill('cartes-mots-a', DESSINS);
})();
