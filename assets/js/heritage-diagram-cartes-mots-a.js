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
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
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
    const nomZ = z => String(z.name ?? '').replace(/'/g, '’'); // le nom d'une zone, tel qu'on l'écrit
    const cleZone = z => String(z.id || K.plat(z.name));
    /** des anneaux allégés (un point tous les tol pixels, sans les miettes) : pour les ombres, les reflets et les découpes */
    const leger = (rings, tol, dx = 0, dy = 0) => { let s = ''; for (const r of rings) { if (Math.abs(K.aire(r)) < tol * tol * 2) continue; let l = null, t = '', n = 0; for (const p of r) { if (l && Math.abs(p[0] - l[0]) + Math.abs(p[1] - l[1]) < tol * 1.3) continue; t += (l ? 'L' : 'M') + Math.round(p[0] + dx) + ' ' + Math.round(p[1] + dy); l = p; n++; } if (n > 2) s += t + 'Z'; } return s; };
    /** beaucoup trop de zones pour les dessiner une à une (les 35 000 communes de France : plus d'une minute). Un département choisi : ses communes, et les départements
     *  autour. Sinon tout ce qu'on voit, jusqu'à 900 zones ; au-delà : les départements (ou toutes les zones, d'un seul tracé), et seulement les zones qui ont un mot. */
    function allege(spec, o, plein, deps, view) {
        const noms = ['rows', 'mots'].flatMap(k => (Array.isArray(spec[k]) ? spec[k] : []).slice(0, 20000).flatMap(r => [str(r?.zone, 120), ...(r?.zones ? String(r.zones).split(/[,;\n]+/).map(t => t.trim().slice(0, 120)).slice(0, 3000) : [])])).filter(Boolean), uniques = [...new Set(noms)];
        return garde(`g|${plein.id}|${idOf({kind: [o.frame || '', o.frameZone || '', view], o: spec.places || '', rows: uniques})}`, () => {
            const chez = deps && o.frame === 'zone' && str(o.frameZone) ? GC.matchZone(deps, o.frameZone) : null, la = chez ? plein.zones.filter(z => String(z.parent) === String(chez.id)) : plein.zones.filter(z => z.bbox[2] > view[0] && z.bbox[0] < view[2] && z.bbox[3] > view[1] && z.bbox[1] < view[3]), grande = !chez && la.length > 900;
            const veut = new Set(), trouve = trouveur(spec, plein, chez ? la : null); uniques.forEach(t => { let z = trouve(t).z; if (!z) { const [a, b] = K.coupe(t); if (b) z = trouve(a).z; } if (z) veut.add(z); });
            const L = grande ? [...veut] : [...new Set([...la, ...veut])], fond = chez ? deps.zones.filter(z => z !== chez) : grande && deps ? deps.zones : [];
            return {chez, grande, trouve, veut, fond: new Set(fond), tous: grande && !deps ? {id: plein.id + ':vue' + view.map(v => Math.round(v * 100)).join(), zones: la} : null, base: {id: `${plein.id}:${chez ? chez.id : ''}:${fond.length}:${idOf({rows: L.map(z => z.id)})}`, zones: [...fond, ...L]}};
        });
    }
    /** un nom ou un code → sa zone : d'abord dans le département choisi (« Ussel » est alors sans ambiguïté), puis partout */
    const trouveur = (spec, plein, dedans) => { const M = new Map(); return nom => { const t = str(nom, 120); if (M.has(t)) return M.get(t); let m = dedans && !spec.places?.[fold(t)] ? K.trouve(dedans, t) : null; if (!m?.z) { m = GC.zoneOfRow(spec, plein, t); if (!m.z && !plein.communes) { const q = K.trouve(plein.zones, t); m = q.z ? q : {z: null, why: q.choix.length > 1 ? 'homonymes' : m.why || ''}; } } M.set(t, m); return m; }; };
    function fondDe(spec, W, o = spec.o || {}, motIles = false) {
        const M = GC.MAPS[GC.mapOf(o)], com = GC.levelOf(o)[0] === 'com', zb = M.zoneBase && (o.frame === 'zone' || com) ? M.zoneBase : '';
        let view = GC.viewOf(o); const id = GC.baseIdOf(o, view), cid = GC.ctxIdOf(o, id, view), wait = GC.needBases({...spec, o}, W, [zb, id, cid].filter(Boolean)); if (wait) return {wait};
        view = GC.viewOf(o); const plein = GC.loaded(id), deps = com && M.zoneBase ? GC.loaded(M.zoneBase) : null, ctx = cid ? GC.loaded(cid) : null, hh = num(o.height), air = clamp(n0(o.air, 4), 0, 60) / 200;
        const vue0 = view; if (air && view[2] - view[0] < 200) { const dx = (view[2] - view[0]) * air, dy = (view[3] - view[1]) * air; view = [Math.max(-180, view[0] - dx), Math.max(-85, view[1] - dy), Math.min(180, view[2] + dx), Math.min(85, view[3] + dy)]; }
        const C = plein.zones.length > 900 ? allege(spec, o, plein, deps, view) : null, base = C ? C.base : plein;
        const pr = GC.fitProj(GC.projOf(o, view), view, W, hh > 0 ? clamp(hh, 120, 3000) : W * 1.3, !(hh > 0)), HT = Math.round(pr.h);
        const ilesOn = !GC.okFrame(o.__frame) && !o.frame && !!M.insets && o.insets !== false, I = GC.islesCfg(o), iles = (ilesOn ? GC.islandGroups(o, C?.fond.size ? deps : plein) : []).map(g => (C?.fond.size ? {...g, zs: [...g.zs, ...[...C.veut].filter(z => g.zs.some(d => String(d.id) === String(z.parent)))]} : g)).filter(g => !C || C.fond.size || g.zs.some(z => C.veut.has(z)));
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
                const tientV = t => K.textW(t) * 8.8 <= S - 2, sansArt = nomZ(g).replace(/^(La|Le|Les|L’) ?/, ''); let court = [nomZ(g), sansArt].find(tientV); if (!court) { const v = /[aeiouyàâéèêëîïôöùûü]/i; let k = sansArt.length - 2; while (k > 3 && !(tientV(sansArt.slice(0, k) + '.') && !/[aeiouyqàâéèêëîïôöùûü]/i.test(sansArt[k - 1]) && v.test(sansArt[k]))) k--; court = sansArt.slice(0, k).trim() + '.'; } // une vraie abréviation : Guadel., Martin.
                const t = Math.max(8.6, Math.min(clamp(S / 8, 9, 13), (S - 2) / Math.max(1, K.textW(court) * 1.02))), cap = t * 1.4, mh = Math.max(10, S - cap - (motIles ? 15 * Math.max(.8, Math.min(1.2, W / 868)) : 0)), b = g.bbox, mx = Math.max(.05, (b[2] - b[0]) * .08), my = Math.max(.05, (b[3] - b[1]) * .08);
                const ipr = GC.fitProj('laea', [b[0] - mx, b[1] - my, b[2] + mx, b[3] + my], S, mh, false); ipr.allOutre = true; const dans = new Set(g.zs);
                tracesDe(base, ipr, S, mh).forEach(({z, d}) => { if (!dans.has(z)) return; const rings = K.anneaux(d).map(r => r.map(p => [p[0] + x, p[1] + y + cap])); if (rings.length) zones.push({z, d: K.trace(rings), rings, vig: g.k}); });
                vig.push({k: g.k, nom: nomZ(g), court, x, y, s: S, cap, t});
            });
            const vus = new Set(); zones.forEach(q => { let c = cleZone(q.z); while (vus.has(c)) c += '-' + K.plat(q.z.parent || 'bis'); vus.add(c); q.cle = c; if (C) q.dehors = C.fond.has(q.z); });
            return {zones, vig, tous: C?.tous ? tracesDe(C.tous, pr, W, HT).map(q => leger(K.anneaux(q.d), 1.3)).join('') : '', voisins: ctx ? garde('v|' + cle, () => tracesDe(ctx, pr, W, HT).map(q => leger(K.anneaux(q.d), 1.6)).join('')) : ''};
        });
        const F = {base, plein, pr, vue0, W, H: HT, cle, motIles, com, fines: com || !!C, grande: !!C?.grande, zones: Z.zones, vig: Z.vig, voisins: Z.voisins, tous: Z.tous, cadres: Z.vig.map(v => [v.x, v.y, v.s, v.s]), attribution: GC.attrOf(plein, ctx), parZ: new Map(Z.zones.map(q => [q.z, q]))};
        F.trouve = C ? C.trouve : trouveur(spec, plein, null); return F;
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
        const o = spec.o || {}, {W} = F, HT = F.H, u = th.u, D = {id: idOf(spec, q.suf || 'a'), grad: new Map(), clip: [], n: 0, simple: o.relief === false || formes.filter(f => f.mot || f.c).length > 130, sobre: formes.length > 36}, role = q.role || {}, R = Object.fromEntries(['zone', 'mot', 'nom', 'rappel', 'num', 'liste'].map(k => [k, (role[k] || k) + (q.qui ? ':' + q.qui : '')])), police = th.police, cadreId = D.id + 'k';
        const hors = f => { const b = K.boite(f.rings); return !f.vig && (b[0] < 1 || b[1] < 1 || b[2] > W - 1 || b[3] > HT - 1); }, coupe = (f, s) => (s && (q.coupe ? !f.entier || hors(f) : hors(f)) ? `<g clip-path="url(#${q.coupe || cadreId})">${s}</g>` : s), P = f => R.zone + ':' + f.cle;
        // beaucoup de petites zones (communes, comtés) : un contour fin, les zones du dehors plus pâles, et les mots posés sur les voisines vides
        const dehors = f => !!f.qs?.[0]?.dehors, thF = !(num(o.ep) >= 0) && (F.fines || formes.length > 130) ? {...th, ep: Math.min(th.ep, F.grande ? .7 * Math.max(.7, u) : Math.max(.4, Math.sqrt(W * HT / Math.max(1, formes.filter(f => !dehors(f)).length)) * .042))} : th, thDe = f => (dehors(f) ? th : thF);
        // les petits textes de la carte (attribution) : une place à eux, les mots des petites zones ne vont pas dessus
        const cadres = [...F.cadres, ...(q.reserve || [])], att = F.attribution, sa = 9 * Math.max(1, u * .95), wa = K.textW(att) * sa * .92, dansCarte = q.source !== false && wa < W * .62; if (dansCarte) cadres.push([W - wa - 10, HT - sa * 1.7, wa + 10, sa * 1.7]);
        const pleines = formes.filter(f => f.mot !== undefined && f.mot !== null && f.mot !== '' && (!Array.isArray(f.mot) || f.mot.length)), max = clamp(n0(o.max, q.max || 64), 6, 400) * u, min = Math.max(9, clamp(n0(o.min, q.min || 17), 4, 120) * u);
        const iles = new Map(); if (F.motIles) pleines.forEach(f => { const v = f.vig && F.vig.find(x => x.k === f.vig); if (!v || pleines.filter(x => x.vig === f.vig).length > 1) return; const t = (Array.isArray(f.mot) ? f.mot.map(l => l.t).join(' ') : String(f.mot)).replace(/ \/ /g, ', '), s = Math.min(13 * Math.max(.8, u), (v.s - 8) / Math.max(.1, K.mesure(t, police).w)); if (s >= 9) iles.set(f, {t, s, x: v.x + v.s / 2, y: v.y + v.s - s * .42}); });
        const marge = (q.marge ?? thF.ep / 2 + (th.matiere === 'papier' ? 3.4 : 2.6) * Math.max(.6, u)) + clamp(n0(o.marge, 0), 0, 30) * u, petits = ['trait', 'liste', 'petit'].includes(o.petits) ? o.petits : q.petits === 'petit' && W < 520 && !q.sansListe ? 'liste' : q.petits || 'trait';
        const opt = {L: W, H: HT, police, max, min, haut: q.haut || .5, plancher: o.petits === 'petit' ? 5 : 9, large: Math.max(W * .19, 88 * Math.max(.6, Math.min(1, u * 2))), sens: ['auto', 'droit', 'forme'].includes(o.sens) ? o.sens : q.sens || 'auto', lignes: clamp(Math.round(n0(o.lignes, 4)), 1, 5), marge, maj: !!o.maj, noms: !!(o.sur ?? q.sur), petits, cadres, taille: Math.max(12.5, clamp(n0(o.taillePetits, 16), 8, 40) * u), nb: petits === 'liste' ? 0 : Math.round(clamp(n0(o.nbTraits, F.fines ? (W < 520 ? 9 : 30) : q.nb || 14), 0, 60)), nbListe: Math.round(clamp(n0(o.nbListe, 100), 0, 1000)), surVides: F.fines, loin: W * clamp(n0(o.loin, 27), 5, 80) / 100};
        const parCle = new Map(formes.map(f => [f.cle, f])), dejaMis = new Set(pleines), aPlacer = formes.map(f => (dejaMis.has(f) && !iles.has(f) ? {cle: f.cle, nom: f.sansNom ? '' : f.nom, rings: f.rings, qs: f.qs, max: f.max, repli: f.repli, discret: f.vide, poids: F.fines ? f.poids : 0, texte: f.texte || (Array.isArray(f.mot) ? enTexte(f.mot) : ''), mot: Array.isArray(f.mot) && opt.noms ? [{t: f.nom, k: q.kNom || .42, acc: true}, ...f.mot] : f.mot} : {cle: f.cle, nom: f.nom, rings: f.rings, mot: ''})), relie = l => l.map(x => ({...x, f: parCle.get(x.f.cle)}));
        // la place de chaque mot, gardée d'un dessin à l'autre (▶ et les réglages de couleur ne la changent pas)
        const P0 = garde('p|' + F.cle + JSON.stringify([opt, aPlacer.map(f => [f.cle, f.mot, f.max || 0, f.nom, f.qs ? f.qs.length : 0, f.repli || 0, f.discret ? 1 : 0, f.texte || 0, f.poids || 0])]), () => K.place({...opt, formes: aPlacer})), Pl = {dedans: relie(P0.dedans), traits: relie(P0.traits), liste: relie(P0.liste)}, tus = [...(P0.tus || []).map(f => parCle.get(f.cle)), ...(q.sansListe ? Pl.liste.map(l => l.f) : [])].filter(f => f && !f.loin).length;
        // ▶ l'ordre d'arrivée des mots
        const a = clamp(n0(o.avance, 1), 0, 1), rang = new Map(); if (a < 1) { const m = f => K.ancre(f.rings), cl = {ouest: (x, y) => m(x)[0] - m(y)[0], nord: (x, y) => m(x)[1] - m(y)[1], hasard: (x, y) => H.hashN(x.cle + 'o') - H.hashN(y.cle + 'o')}[o.ordre || q.ordre || 'ouest']; (cl ? [...pleines].sort((x, y) => cl(x, y) || (x.cle < y.cle ? -1 : 1)) : pleines).forEach((f, i) => rang.set(f, i)); }
        const vu = f => (a >= 1 || !rang.has(f) ? 1 : arrive(a, rang.get(f), pleines.length)), pose = (f, t, s) => { const v = vu(f); if (v >= 1) return s; if (v <= 0) return ''; const k = .7 + .3 * v, [x, y] = t; return `<g opacity="${Math.round(v * 100) / 100}" transform="translate(${r1(x * (1 - k))} ${r1(y * (1 - k))}) scale(${Math.round(k * 1000) / 1000})">${s}</g>`; };
        const teinte = f => { const c0 = f.c || (dehors(f) ? th.terre : th.vide), c = f.pale ? mix(c0, th.sombre ? th.fond : '#fbf6ea', .62) : c0; return vu(f) >= 1 ? c : mix(th.vide, c, vu(f)); };
        // les zones
        let zones = F.tous ? pc('autour' + (q.qui ? ':' + q.qui : ''), i18n('Les zones sans mot, d’un bloc'), `<g clip-path="url(#${q.coupe || cadreId})"><path d="${F.tous}" fill="${th.vide}" stroke="${th.trait}" stroke-width="${r1(Math.min(.7, thF.ep))}" stroke-linejoin="round"/></g>`) : ''; const O = q.ordreZones || formes; [...O.filter(dehors), ...O.filter(f => !dehors(f))].forEach(f => { if (f.loin) return; const bz = F.grande && f.c && !f.vig ? K.boite(f.rings) : null, rond = bz && Math.max(bz[2] - bz[0], bz[3] - bz[1]) < 9 * Math.max(.8, u) ? `<circle cx="${r1((bz[0] + bz[2]) / 2)}" cy="${r1((bz[1] + bz[3]) / 2)}" r="${r1(3.4 * Math.max(.8, u))}" fill="${teinte(f)}" stroke="${th.trait}" stroke-width="${r1(.9 * Math.max(.7, u))}"/>` : ''; zones += pc(P(f), f.nom, tip(f.bulle || f.nom) + coupe(f, rond || (q.peau || ((g, c) => peau(thDe(g), g, c, D)))(f, teinte(f), D)), `data-cm-z="${esc(f.cle)}"`); });
        if (q.entre) zones += q.entre(D);
        const vig = F.vig.map(v => pc('vignette:' + (q.qui ? q.qui + ':' : '') + v.k, v.nom, `<rect x="${r1(v.x)}" y="${r1(v.y)}" width="${r1(v.s)}" height="${r1(v.s)}" rx="${r1(5 * u)}" fill="${mix(th.fond, th.sombre ? '#ffffff' : '#fffdf6', th.sombre ? .07 : .55)}" stroke="${mix(th.fond, th.encre, .3)}" stroke-width="1"/><text x="${r1(v.x + v.s / 2)}" y="${r1(v.y + v.cap * .8)}" font-size="${r1(v.t)}" text-anchor="middle" ${fontAttrs(PETITE)} fill="${th.encre}">${esc(v.court)}</text>`)).join('');
        // les mots
        const haloDe = (c, e) => (th.matiere === 'trame' ? {halo: K.clarte(c) > .3 ? '#ffffff' : mix(c, '#111111', .2), hw: .26} : th.matiere === 'craie' || th.matiere === 'lueur' ? {halo: mix(th.fond, c, th.matiere === 'craie' ? .4 : .7), hw: .16} : o.halo ? {halo: mix(c, e === '#ffffff' ? '#000000' : '#ffffff', .35), hw: .2} : {});
        let mots = ''; const FA = fontAttrs(police), dit = f => f.sansNom ? (Array.isArray(f.mot) ? enTexte(f.mot) : String(f.mot)) : `${f.nom} : ${Array.isArray(f.mot) ? enTexte(f.mot) : f.mot}`;
        Pl.dedans.forEach(({f, F: G}) => { if (f.loin) return; const c = teinte(f), e = f.encre || encreSur(th, c, o); mots += pc(`${R.mot}:${f.cle}`, dit(f), tip(f.bulle || dit(f)) + coupe(f, pose(f, [G.x, G.y], motSvg(G, e, {...haloDe(c, e), op: f.pale ? .75 : 1}))), FA); });
        iles.forEach((p, f) => { mots += pc(`${R.mot}:${f.cle}`, dit(f), tip(f.bulle || dit(f)) + pose(f, [p.x, p.y], `<text x="${r1(p.x)}" y="${r1(p.y)}" font-size="${r1(p.s)}" text-anchor="middle" fill="${th.encre}">${esc(o.maj ? p.t.toLocaleUpperCase('fr') : p.t)}</text>`), FA); });
        // le nom des zones sans mot
        const nomsVides = o.nomVide ?? q.nomVide ?? true, occupe = [...cadres, ...(F.fines ? Pl.traits.map(t => [t.x - 5, t.y - 4, t.w + 10, t.h + 8]) : [])]; if (nomsVides) formes.forEach(f => { if (f.loin || f.vig || (pleines.includes(f) && vu(f) > 0)) return; const G = K.ajuste(f.rings, f.nom, {police: PETITE, max: Math.max(9, 15 * u), marge: thDe(f).ep / 2 + 1.6, lignes: 2, sens: 'auto', cadre: [0, 0, W, HT]}); if (G && G.s >= 9 && !occupe.some(([x, y, w, h]) => { const c = Math.abs(Math.cos(G.a)), n = Math.abs(Math.sin(G.a)), l = (G.w * c + G.h * n) / 2 + 3, m = (G.w * n + G.h * c) / 2 + 3; return G.x + l > x && G.x - l < x + w && G.y + m > y && G.y - m < y + h; })) mots += pc(`${R.nom}:${f.cle}`, f.nom, motSvg(G, mix(th.vide, th.sombre ? '#ffffff' : th.encre, .52)), fontAttrs(PETITE)); });
        // les traits de rappel
        const ce = th.encre; Pl.traits.forEach(t => {
            const f = t.f; if (f.loin) return; const w = Math.max(1, 1.3 * u), P1 = PETITE, bt = K.boite(f.rings), point = F.fines && !f.vig && Math.max(bt[2] - bt[0], bt[3] - bt[1]) < 13; let s = `<path d="M${r1(t.ancre[0])} ${r1(t.ancre[1])}L${r1(t.bout[0])} ${r1(t.bout[1])}" fill="none" stroke="${ce}" stroke-width="${r1(w)}"/><circle cx="${r1(t.ancre[0])}" cy="${r1(t.ancre[1])}" r="${r1(point ? 4.4 * Math.max(.85, u) : w * 2.1)}" fill="${point ? teinte(f) : ce}"${point ? ` stroke="${ce}" stroke-width="${r1(w)}"` : ''}/>`;
            if (F.fines) { const e = t.taille / 21; s += `<rect x="${r1(t.x - 4 * e)}" y="${r1(t.y - 2 * e)}" width="${r1(t.w + 8 * e)}" height="${r1(t.h + 4 * e)}" rx="${r1(5 * e)}" fill="${mix(th.fond, th.sombre ? '#ffffff' : '#fffdf6', th.sombre ? .12 : .72)}" stroke="${mix(th.fond, th.encre, .4)}" stroke-width="${r1(Math.max(.7, .9 * u))}"/>`; } // sur les zones vides : une petite étiquette
            if (t.nom) s += `<text x="${r1(t.tx)}" y="${r1(t.nomY)}" font-size="${r1(t.tailleNom)}" text-anchor="${t.anchor}" ${fontAttrs({...P1, poids: 500})} fill="${ce}" fill-opacity=".8">${esc(t.nom)}</text>`;
            s += t.lignes.map((l, i) => `<text x="${r1(t.tx)}" y="${r1(t.ty[i])}" font-size="${r1(t.taille)}" text-anchor="${t.anchor}" ${FA} fill="${ce}">${esc(l)}</text>`).join('');
            mots += pc(`${R.rappel}:${f.cle}`, dit(f), tip(f.bulle || dit(f)) + (q.coupe ? `<g clip-path="url(#${q.coupe})">${pose(f, t.ancre, s)}</g>` : pose(f, t.ancre, s))); });
        // les numéros, et leur liste sous la carte
        if (q.sansListe) Pl.liste.length = 0;
        let liste = '', h = HT; const tl = Math.max(11, 12 * Math.min(1.25, u + .2));
        // un mot raccourci dans sa zone (repli) : son texte entier va dans la liste, à sa place dans l'ordre des noms, sans numéro
        const enListe = q.sansListe ? [] : [...Pl.liste, ...Pl.dedans.filter(x => x.repli && !(q.sansRepli && q.sansRepli(x.f))).map(x => ({f: x.f, t: x.f.texte}))].sort((x, y) => String(x.f.nom).localeCompare(String(y.f.nom), 'fr') || (x.f.cle < y.f.cle ? -1 : 1));
        if (enListe.length) {
            const rn = Math.max(7.6, 9 * u), L = K.liste(enListe.map(l => (l.n ? l.n + '. ' : '') + (l.f.sansNom ? '' : l.f.nom + ' : ') + l.t), W - 12, tl, PETITE, Math.round(clamp(n0(o.colonnes, 0), 0, 6))); h = HT + 8;
            const poses = [], libre = (x, y) => x > rn && y > rn && x < W - rn && y < HT - rn && !poses.some(p => Math.hypot(p[0] - x, p[1] - y) < rn * 2.15) && !Pl.traits.some(t => x > t.x - rn && x < t.x + t.w + rn && y > t.y - rn && y < t.y + t.h + rn);
            Pl.liste.forEach(l => { const x0 = l.x, y0 = l.y; let x = x0, y = y0; for (let k = 0; k < 40 && !libre(x, y); k++) { const e = rn * 2.3 * (1 + Math.floor(k / 8) * .8), a = (k % 8) * Math.PI / 4 - Math.PI / 2; x = x0 + Math.cos(a) * e; y = y0 + Math.sin(a) * e; if (k === 39 && !libre(x, y)) { x = x0; y = y0; } } l.x = x; l.y = y; poses.push([x, y]); l.fil = Math.hypot(x - x0, y - y0) > 1 ? [x0, y0] : null; });
            Pl.liste.forEach(l => { mots += pc(`${R.num}:${l.f.cle}`, dit(l.f), tip(l.f.bulle || dit(l.f)) + pose(l.f, [l.x, l.y], (l.fil ? `<path d="M${r1(l.fil[0])} ${r1(l.fil[1])}L${r1(l.x)} ${r1(l.y)}" fill="none" stroke="${th.encre}" stroke-width="${r1(Math.max(1, 1.2 * u))}"/><circle cx="${r1(l.fil[0])}" cy="${r1(l.fil[1])}" r="${r1(Math.max(1.8, 2.4 * u))}" fill="${th.encre}"/>` : '') + `<circle cx="${r1(l.x)}" cy="${r1(l.y)}" r="${r1(rn)}" fill="${th.sombre ? th.encre : '#ffffff'}" stroke="${th.sombre ? th.fond : th.encre}" stroke-width="1"/><text x="${r1(l.x)}" y="${r1(l.y + rn * .42)}" font-size="${r1(rn * 1.3 / (l.n > 99 ? 1.4 : l.n > 9 ? 1.12 : 1))}" text-anchor="middle" ${fontAttrs({...PETITE, poids: 700})} fill="#1f1913">${l.n}</text>`)); });
            enListe.forEach((l, i) => { liste += pc(`${R.liste}:${l.f.cle}`, dit(l.f), pose(l.f, [6, h], L.lignes.filter(x => x.i === i).map(x => `<text x="${r1(6 + x.x)}" y="${r1(h + x.y)}" font-size="${r1(tl)}" ${fontAttrs(PETITE)} fill="#2b2621">${esc(x.t)}</text>`).join(''))); });
            h += L.h + 2;
        }
        const S = attributionSvg(F, th, sa, dansCarte, h, q); h = S.h;
        const fond = q.fondA ? q.fondA(D) : q.fond === false ? '' : fondSvg(spec, F, th, D, formes, q);
        const defs = [...D.grad.values(), ...D.clip, ...(q.coupe ? [] : [`<clipPath id="${cadreId}"><rect width="${r1(W)}" height="${HT}" rx="${r1(9 * u)}"/></clipPath>`])].join('');
        return {svg: `<defs>${defs}</defs>${fond}${vig}${zones}${mots}${q.dessus || ''}${S.svg}${liste}`, h, D, place: Pl, pleines, teinte, tus};
    }
    function attributionSvg(F, th, sa, dansCarte, h, q) {
        if (q.source === false) return {svg: '', h}; const {W} = F, HT = F.H, t = F.attribution, y0 = q.sourceY ?? HT;
        if (dansCarte) return {svg: pc('source', i18n('Le fond de carte (sa source)'), `<text x="${r1(W - 7)}" y="${r1(y0 - sa * .6)}" font-size="${r1(sa)}" text-anchor="end" ${fontAttrs({...PETITE, poids: 400})} fill="${th.encre}" fill-opacity=".8" stroke="${th.fond}" stroke-width="2.5" stroke-opacity=".75" paint-order="stroke">${esc(t)}</text>`), h};
        const L = K.plie(t, PETITE, 9, W - 8); return {svg: pc('source', i18n('Le fond de carte (sa source)'), L.map((l, i) => `<text x="${r1(W - 2)}" y="${r1(h + 11 + i * 11)}" font-size="9" text-anchor="end" ${fontAttrs({...PETITE, poids: 400})} fill="#5f6670">${esc(l)}</text>`).join('')), h: h + 6 + L.length * 11};
    }
    /** le fond : la mer (ou la table), les pays autour, l'ombre du pays */
    function fondSvg(spec, F, th, D, formes, q = {}) {
        const o = spec.o || {}, {W} = F, HT = F.H, u = th.u, R = rnd('grain' + th.k), id = D.id + 'f'; let s = '';
        D.grad.set(id, `<radialGradient id="${id}" cx=".42" cy=".36" r=".8"><stop offset="0" stop-color="${mix(th.fond, '#ffffff', th.sombre ? .06 : .28)}"/><stop offset="1" stop-color="${mix(th.fond, '#000000', th.sombre ? .22 : .07)}"/></radialGradient>`);
        const plat = th.matiere === 'plat' || th.matiere === 'trame', rim = F.pr.explicit && F.pr.outline ? F.pr.outline() : '';
        s += rim ? `<path d="${rim}" fill="${plat ? th.fond : `url(#${id})`}"/><rect data-geo-hit="1" width="${r1(W)}" height="${HT}" fill="none"/>` : `<rect data-geo-hit="1" width="${r1(W)}" height="${HT}" rx="${r1(9 * u)}" fill="${plat ? th.fond : `url(#${id})`}"/>`;
        if (!plat && !rim && o.grain !== false) { let g = ''; const n = th.matiere === 'lueur' ? 90 : 170; for (let i = 0; i < n; i++) g += `M${Math.round(R() * (W - 8) + 4)} ${Math.round(R() * (HT - 8) + 4)}h${r1(.4 + R() * (th.matiere === 'papier' ? 3 : 1.2))}`; s += `<path d="${g}" fill="none" stroke="${th.sombre ? '#ffffff' : mix(th.fond, '#3a2410', .7)}" stroke-opacity="${th.matiere === 'lueur' ? .45 : .2}" stroke-width="${r1(1.2 * Math.max(.7, u))}" stroke-linecap="round"/>`; }
        const qui = q.qui ? ':' + q.qui : '', clip = q.coupe || D.id + 'k'; let out = pc('fond' + qui, i18n('Le fond de la carte'), q.coupe ? `<g clip-path="url(#${clip})">${s}</g>` : s); if (o.__frame?.bare) out = '';
        if (F.voisins && o.context !== false) out += pc('voisins' + qui, i18n('Les pays autour'), `<g clip-path="url(#${clip})"><path d="${F.voisins}" fill="${th.terre}" stroke="${mix(th.terre, th.encre, .3)}" stroke-width="${r1(.8 * Math.max(.7, u))}" stroke-linejoin="round"/></g>`);
        if (o.ombre !== false && th.matiere !== 'trame') { const d = F.tous || formes.filter(f => !f.vig && (F.grande || !f.qs?.[0]?.dehors)).map(f => leger(f.rings, 4)).join(''); if (d) out += pc('ombre' + qui, i18n('L’ombre'), `<g clip-path="url(#${clip})"><path d="${d}" fill="#1c1206" fill-opacity="${th.sombre ? .4 : .2}" stroke="#1c1206" stroke-opacity="${th.sombre ? .2 : .1}" stroke-width="${r1(5 * u)}" stroke-linejoin="round" transform="translate(${r1(4 * u)} ${r1(6 * u)})"/></g>`); }
        return out;
    }
    /** ce qu'on dit sous le dessin quand des lignes ne sont pas sur la carte */
    /** les mots dont la zone est sur la carte, mais hors de la partie montrée */
    const horsVue = (F, E, ok = e => e.mot) => [...E.par].filter(([z, l]) => !F.parZ.has(z) && l.some(ok)).map(([z]) => nomZ(z));
    const piedPerdus = (o, perdus, tus = 0, hors = []) => [...(hors.length && o.showMissing !== false ? [{k: 'note', text: i18n('Hors de la partie montrée : {list}.', {list: hors.slice(0, 8).join(', ') + (hors.length > 8 ? '…' : '')})}] : []), ...(tus ? [{k: 'note', text: i18n(tus > 1 ? '{n} autres mots n’ont pas la place de s’écrire : leur zone est en couleur. Rapproche la carte pour les lire.' : '{n} autre mot n’a pas la place de s’écrire : sa zone est en couleur. Rapproche la carte pour le lire.', {n: fmt(tus, 0)})}] : []), ...(perdus.length && o.showMissing !== false ? [{k: 'warn', text: i18n('Pas trouvé sur cette carte : {list}.', {list: [...new Set(perdus)].slice(0, 8).join(', ') + (perdus.length > 8 ? '…' : '')})}] : [])];
    const pasDeZone = (W, fs, t) => H.empty(W, fs, t);
    /** une zone ou un groupe de zones réunies → une forme à remplir */
    const formeDe = (F, qs, more = {}) => { const q = [...qs].sort((a, b) => (a.cle < b.cle ? -1 : 1)), u = union(F, q); return {cle: q[0].cle, nom: noms(q), d: u.d, rings: u.rings, qs: q, vig: q[0].vig, ...more}; };
    const noms = qs => (qs.length < 4 ? qs.map(q => nomZ(q.z)).join(', ') : i18n('{a} et {n} autres', {a: qs.slice(0, 2).map(q => nomZ(q.z)).join(', '), n: String(qs.length - 2)}));

    /* ═════════ 🏷 1. Un mot par zone ═════════ */
    /** les groupes de couleur : ceux du second tableau, puis ceux qu'on a seulement tapés dans la colonne « Groupe » */
    function groupesDe(spec, th, lignes) {
        const G = new Map(); rowsOf(spec, 'groupes', 60).forEach(g => { const n = str(g.nom, 60); if (n && !G.has(fold(n))) G.set(fold(n), {nom: n, c: g.coul}); });
        lignes.forEach(r => { let n = str(r.groupe, 60); if (!n) return; const k = Number(n); if (Number.isInteger(k) && k > 0 && k <= G.size && !G.has(fold(n))) return; if (!G.has(fold(n))) G.set(fold(n), {nom: n}); });
        const L = [...G.values()]; L.forEach((g, i) => { g.c = color(g.c, couleurN(spec, th, i)); g.n = 0; });
        return {L, de: n => { const s = str(n, 60); if (!s) return null; return G.get(fold(s)) || L[Number(s) - 1] || null; }};
    }
    function cmunmot(spec, W, fs) {
        const o = spec.o || {}, lignes = rowsOf(spec, 'rows', 20000), {F, E} = fondEt(spec, W, lignes, 'mot'); if (F.wait) return F.wait;
        const th = allureDe(o, W, 'papier', 'gras'), G = groupesDe(spec, th, lignes), formes = [];
        const dits = new Map(); E.par.forEach((l, z) => { const q = F.parZ.get(z); if (!q) return; const m = l.map(e => e.mot).filter(Boolean).join(' / '), g = G.de(l.find(e => e.r.groupe)?.r.groupe); dits.set(q, {mot: m, g, c: color(l.find(e => e.r.coul)?.r.coul, ''), i: l[0].i}); });
        const rien = !lignes.some(r => str(r.zone)) ? [{k: 'note', text: i18n('Écris un mot en face d’une zone : elle se remplit.')}] : []; // la carte reste là : on peut toucher sa première zone
        // réunir les voisines qui ont le même mot
        const Q = F.zones, vues = new Set(), ajoute = qs => { const d = dits.get(qs[0]) || {}, mot = d.mot || ''; qs.forEach(q => vues.add(q)); const f = formeDe(F, qs, {mot, dit: d}); f.poids = mot ? 1e6 - d.i : 0; f.bulle = f.nom + (mot ? ' : ' + mot.replace(/ \/ /g, ', ') : '') + (d.g ? ` (${d.g.nom})` : ''); formes.push(f); };
        if (o.unir && dits.size) { const de = new Map(Q.filter(q => !q.vig).map(q => [q.z, q])), Z = F.base.zones; K.grappes(Z.length, i => { const d = dits.get(de.get(Z[i])); return d?.mot ? fold(d.mot) + '|' + (d.g?.nom || d.c || '') : ''; }, limites(F)).forEach(g => { const qs = g.map(i => de.get(Z[i])).filter(Boolean); if (qs.length > 1) ajoute(qs); }); }
        Q.forEach(q => { if (!vues.has(q)) ajoute([q]); }); formes.sort((a, b) => (a.cle < b.cle ? -1 : 1));
        const pl = formes.filter(f => f.mot || f.dit.c || f.dit.g), nc = Math.max(4, th.pal.length), V = G.L.length ? null : couleursVoisines(F, pl, nc);
        pl.forEach(f => { const d = f.dit; f.c = d.c || d.g?.c || (V ? couleurN(spec, th, (V.get(f) + (n0(o.graine, 1) | 0) - 1 + nc * 9) % nc) : mix(th.vide, th.encre, .12)); if (d.g) d.g.n++; });
        const R = dessine(spec, F, th, formes, {max: 64, min: 15}), n = R.pleines.length;
        return {F, h: R.h, svg: R.svg, legend: G.L.filter(g => g.n).map(g => ({label: g.nom + (th.matiere === 'trame' && K.clarte(g.c) > .97 ? ' ' + i18n('(en blanc)') : ''), color: th.matiere === 'craie' ? mix(th.fond, g.c, .7) : g.c})), foot: [...rien, ...piedPerdus(o, E.perdus, R.tus, horsVue(F, E))],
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
            f.bulle = (g.mot || i18n('Une grande zone')) + ' : ' + f.qs.slice(0, 12).map(z => nomZ(z.z)).join(', ') + (f.qs.length > 12 ? '…' : ''); f.nom = g.mot || f.nom; f.sansNom = true; formes.push(f);
            if (sur.length) iles.forEach(z => formes.push(formeDe(F, [z], {mot: '', c, bulle: `${g.mot} : ${nomZ(z.z)}`})));
        });
        F.zones.forEach(z => { if (!prises.has(z)) formes.push(formeDe(F, [z], {mot: ''})); });
        const R = dessine(spec, F, th, formes, {max: 84, min: 15, nomVide: false, sur: false, ...q, entre: D => (o.pointilles === false ? '' : formes.filter(f => f.grande).map(f => { const s = pointilles(th, F, f, D, D.id + 'k', q.qui); return s; }).join(''))});
        return {...R, F, th, perdus, formes};
    }
    function cmmamie(spec, W, fs) {
        const o = spec.o || {}, L = rowsOf(spec, 'rows', 600), gens = [...new Set(L.map(r => str(r.vue, 60)))]; if (!L.length) return pasDeZone(W, fs, i18n('Donne des zones à un mot : « Corrèze, Creuse, 87 ».'));
        const de = v => L.filter(r => str(r.vue, 60) === v), signe = (y, th) => (str(o.signature, 120) ? pc('signature', i18n('La signature'), `<text x="${r1(W - 4)}" y="${r1(y + fs * 1.3)}" font-size="${r1(fs * 1.15)}" text-anchor="end" ${fontAttrs({...K.POLICES.main, penche: true})} fill="#3b2a1d">${esc(str(o.signature, 120))}</text>`) : '');
        if (o.qui === '*' && gens.length > 1) { // tout le monde, côte à côte
            const n = Math.round(clamp(n0(o.cols, 2), 1, 4)), nc = W < 520 ? 1 : Math.min(n, gens.length), e = 14, w = (W - e * (nc - 1)) / nc, lh = fs * 2.1; let svg = '', y = 0, h = 0, perdus = [];
            for (let i = 0; i < gens.length && i < 24; i++) { const k = i % nc; if (!k && i) { y += h + e; h = 0; } const R = carteDe(spec, w, fs, de(gens[i]), {suf: 'm' + i, min: nc > 1 ? 10 : 15, qui: K.plat(gens[i]).replace(/ /g, '-') || String(i + 1), source: i === gens.length - 1}); if (R.wait) return R.wait; perdus.push(...R.perdus);
                svg += `<g transform="translate(${r1(k * (w + e))} ${r1(y)})">` + pc('vue:' + (gens[i] || i + 1), gens[i], `<text x="${r1(w / 2)}" y="${r1(fs * 1.25)}" font-size="${r1(fs * 1.25)}" text-anchor="middle" ${fontAttrs(R.th.police)} fill="#2b2621">${esc(gens[i])}</text>`) + `<g transform="translate(0 ${r1(lh)})">${R.svg}</g></g>`; h = Math.max(h, R.h + lh); }
            y += h; const S = signe(y, null); return {h: y + (S ? fs * 1.8 : 0), svg: svg + S, legend: [], foot: piedPerdus(o, perdus), desc: i18n('{n} cartes à comparer : {list}.', {n: String(gens.length), list: gens.join(', ')})};
        }
        const v = gens.includes(str(o.qui, 60)) ? str(o.qui, 60) : gens[0], E0 = v ? etiquette(allureDe(o, W, 'ecole', 'ronde'), v, W) : null, R = carteDe(spec, W, fs, de(v), {reserve: E0 ? [E0.boite] : []}); if (R.wait) return R.wait;
        let svg = R.svg + (E0 ? pc('vue:' + v, v, E0.svg) : ''), h = R.h;
        const S = signe(h, R.th); if (S) { svg += S; h += fs * 1.8; }
        return {F: R.F, h, svg, legend: [], foot: piedPerdus(o, R.perdus), desc: (v ? v + ' : ' : '') + R.formes.filter(f => f.mot).map(f => f.mot).join(', ') + '.'};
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
    /** une étiquette en haut à gauche : de qui est la carte, de quel objet on parle */
    function etiquette(th, t, W) { const u = th.u, s = Math.max(12, 19 * u), L = K.plie(t, th.police, s, W * .5).slice(0, 3), w = Math.max(...L.map(l => K.mesure(l, th.police).w * s)) + s, h = s * (.6 + L.length * 1.18), x = 9 * u; return {boite: [x, x, w, h], svg: `<rect x="${r1(x)}" y="${r1(x)}" width="${r1(w)}" height="${r1(h)}" rx="${r1(s * .3)}" fill="${mix(th.fond, th.sombre ? '#000000' : '#ffffff', .55)}" fill-opacity=".92" stroke="${mix(th.fond, th.encre, .3)}"/>` + L.map((l, i) => `<text x="${r1(x + w / 2)}" y="${r1(x + s * (1.18 + i * 1.18))}" font-size="${r1(s)}" text-anchor="middle" ${fontAttrs(th.police)} fill="${th.encre}">${esc(l)}</text>`).join('')}; }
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
            const A = M.get(q), f = formeDe(F, [q], {mot: ''}); formes.push(f); if (!A) return; const D = dansPeriode(A, y, per), n = D.reduce((s, e) => s + e.n, 0); if (n < mini || !n) { f.bulle = f.nom; return; } vus += n; f.poids = n;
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
        return {F, h: R.h, svg, legend: k === 'annee' || k === 'nb' || ['une', 'nombre', 'age'].includes(o.couleurs) ? [] : legendeMots(R.pleines, cMot, th), foot: piedPerdus(o, E.perdus, R.tus), desc: i18n('{n} actes comptés.', {n: fmt(vus, 0)}) + ' ' + R.pleines.slice(0, 14).map(f => `${f.nom} : ${f.mot.map(l => l.t).join(', ')}`).join(' ; ') + '.'};
    }
    /** la légende : les mots écrits, du plus fréquent sur la carte au plus rare (12 au plus) */
    function legendeMots(L, c, th) { const n = new Map(); L.forEach(f => { const t = f.mot[0].t; n.set(t, (n.get(t) || 0) + 1); }); return n.size > 12 ? [] : [...n].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([label]) => ({label, color: th.matiere === 'craie' ? mix(th.fond, c(label), .7) : c(label)})); }

    /* ═════════ 🗣 4. Comment on dit chez nous ═════════ */
    const OUI = /^(oui|o|x|1|vrai|yes|y|si|sì|ja|j|sim|s|tak|t|✓|✔)$/i;
    function cmparler(spec, W, fs) {
        const o = spec.o || {}, tous = rowsOf(spec, 'rows', 20000), objets = [...new Set(tous.map(r => str(r.objet, 90)))], ob = objets.includes(str(o.objet, 90)) ? str(o.objet, 90) : objets[0] || '', lignes = tous.filter(r => str(r.objet, 90) === ob), {F, E} = fondEt(spec, W, lignes, 'mot'); if (F.wait) return F.wait;
        const th = allureDe(o, W, 'papier', 'ronde'), dits = new Map(); E.par.forEach((l, z) => { const q = F.parZ.get(z), A = l.filter(e => e.mot); if (!q || !A.length) return; const ok = A.some(e => OUI.test(str(e.r.ok))); dits.set(q, {mot: [...new Set(A.map(e => e.mot))].join(' / '), ok, qui: A.map(e => str(e.r.qui, 120)).filter(Boolean).join(', '), c: color(A.find(e => e.r.coul)?.r.coul, '')}); });
        const cMot = couleurMots(spec, th, [...dits.values()].map(d => ({r: {mot: d.mot}, n: 1})), 'mot'), pale = o.pale !== false, vu = o.vu !== false, formes = [], vues = new Set(), Z = F.base.zones, de = new Map(F.zones.filter(q => !q.vig).map(q => [q.z, q]));
        const ajoute = qs => { const d = dits.get(qs[0]); qs.forEach(q => vues.add(q)); const f = formeDe(F, qs, {mot: ''}); formes.push(f); if (!d) { if (o.question !== false && !f.vig && !qs[0].dehors) { f.mot = '?'; f.vide = true; f.encre = mix(th.vide, th.sombre ? '#ffffff' : th.encre, .5); f.max = 42 * th.u; f.bulle = i18n('{zone} : personne n’a encore répondu', {zone: f.nom}); } return; }
            f.mot = d.mot + (d.ok && vu ? '\u00a0✓' : ''); f.c = d.c || cMot(d.mot); f.pale = pale && !d.ok; f.poids = d.ok ? 2 : 1; const Q = [...new Set(qs.map(q => dits.get(q)?.qui).filter(Boolean))].join(', '); f.bulle = `${f.nom} : ${d.mot.replace(/ \/ /g, ', ')}` + (Q ? ` (${Q})` : d.ok ? '' : ` (${i18n('à vérifier')})`); };
        if (o.unir !== false && dits.size) K.grappes(Z.length, i => { const d = dits.get(de.get(Z[i])); return d ? fold(d.mot) + (pale || vu ? '|' + d.ok : '') + (d.c || '') : ''; }, limites(F)).forEach(g => { const qs = g.map(i => de.get(Z[i])).filter(Boolean); if (qs.length > 1) ajoute(qs); });
        F.zones.forEach(q => { if (!vues.has(q)) ajoute([q]); }); formes.sort((a, b) => (a.cle < b.cle ? -1 : 1));
        const E0 = ob ? etiquette(th, ob, W) : null, R = dessine(spec, F, th, formes, {max: 92, min: 11, nomVide: false, nb: 12, reserve: E0 ? [E0.boite] : [], entre: D => (o.pointilles ? formes.map(f => pointilles(th, F, f, D, D.id + 'k')).join('') : '')}), n = [...dits.values()].filter(d => d.ok).length;
        const note = dits.size && pale && n < dits.size ? [{k: 'note', text: i18n('Pâle : à vérifier. Vif ✓ : confirmé par quelqu’un de la famille ({a} sur {b}).', {a: String(n), b: String(dits.size)})}] : [];
        return {F, h: R.h, svg: R.svg + (E0 ? pc('objet', ob, E0.svg) : ''), legend: [], foot: [...note, ...piedPerdus(o, E.perdus, R.tus, horsVue(F, E))], desc: (ob ? ob + ' : ' : '') + [...new Set([...dits.values()].map(d => d.mot))].slice(0, 20).join(', ') + '.'};
    }

    /* ═════════ 🏅 5. Les records de la famille ═════════ */
    const EMAIL = {bleu: ['#143f8f', '#ffffff'], vert: ['#0e5a43', '#fdf6e3'], rouge: ['#a3231c', '#fff6e6'], creme: ['#f2e6c4', '#17356f'], noir: ['#23262b', '#f3d27a']}, SORTES = ['bleu', 'rouge', 'vert', 'creme', 'noir'];
    /** une plaque émaillée, taillée à la forme de la zone : le fond, le liseré, le reflet */
    function plaque(th, f, c, D) {
        const u = th.u, ink = f.encre, l = leger(f.rings, 2.4 * Math.max(.6, u)), l2 = leger(f.rings, 5.5 * Math.max(.5, u)) || l, id = `${D.id}g${c.slice(1).toLowerCase()}`, cid = `${D.id}c${D.n++}`, b = K.boite(f.rings), w = b[2] - b[0], h = b[3] - b[1], li = f.lisere;
        if (!D.grad.has(id)) D.grad.set(id, `<linearGradient id="${id}" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="${mix(c, '#ffffff', .22)}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${mix(c, '#000000', .3)}"/></linearGradient>`);
        D.clip.push(`<clipPath id="${cid}"><path d="${l}"/></clipPath>`); let s = '';
        if (li) s += `<path d="${l2}" fill="none" stroke="${ink}" stroke-width="${r1((14 + li * 2) * u)}" stroke-linejoin="round"/><path d="${l2}" fill="none" stroke="${c}" stroke-width="${r1(13 * u)}" stroke-linejoin="round"/>`;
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
        s = `<rect data-geo-hit="1" width="${r1(W)}" height="${HT}" rx="${r1(9 * th.u)}" fill="url(#${id})"/>`;
        if (k === 'pierre') { const h = 56 * u, w = 122 * u, T = ['', '', '']; let bord = ''; for (let j = 0, y = 0; y < HT; y += h, j++) for (let x = -(j % 2) * w / 2; x < W; ) { const lw = w * (.8 + R() * .4), x0 = Math.max(1, x + 1.5), x1 = Math.min(W - 1, x + lw - 1.5), y1 = Math.min(HT - 1, y + h - 1.5); if (x1 > x0 + 4 && y1 > y + 4) { const p = `M${r1(x0)} ${r1(y + 1.5)}H${r1(x1)}V${r1(y1)}H${r1(x0)}Z`; T[R() * 3 | 0] += p; bord += p; } x += lw; }
            s += T.map((d, i) => (d ? `<path d="${d}" fill="${[mix(c0, '#ffffff', .3), mix(c0, '#7a6a4c', .22), mix(c0, '#8b8f8a', .25)][i]}" fill-opacity=".45"/>` : '')).join('') + `<path d="${bord}" fill="none" stroke="${mix(c0, '#3a2f1e', .5)}" stroke-opacity=".3" stroke-width="1"/>`; }
        if (k === 'bois') { const w = 74 * u; let j = '', v = ''; for (let x = w; x < W; x += w) j += `M${r1(x)} 0V${HT}`; for (let i = 0; i < W / 7; i++) { const x = R() * W, y = R() * HT, l = 40 + R() * 160; const L2 = Math.min(l, HT - y - 2); if (L2 > 4) v += `M${r1(x)} ${r1(y)}q${r1(2 - R() * 4)} ${r1(L2 / 2)} 0 ${r1(L2)}`; } s += `<path d="${v}" fill="none" stroke="${mix(c0, '#2a1505', .5)}" stroke-opacity=".28" stroke-width="1"/><path d="${j}" fill="none" stroke="${mix(c0, '#1c0e03', .7)}" stroke-opacity=".6" stroke-width="${r1(1.6 * u)}"/>`; }
        return pc('fond', i18n('Le mur'), s);
    }
    function cmrecords(spec, W, fs) {
        const o = spec.o || {}, lignes = rowsOf(spec, 'rows', 5000), {F, E} = fondEt(spec, W, lignes, ''); if (F.wait) return F.wait; if (!lignes.some(r => str(r.zone) && (str(r.chiffre) || str(r.titre)))) return pasDeZone(W, fs, i18n('Aucun record dans le tableau : une zone, un record et son chiffre par ligne.'));
        const th = {...allureDe(o, W, 'papier', 'affiche')}, u = th.u, quel = str(o.quel, 90), sortes = [...new Set(lignes.map(r => fold(str(r.titre, 90))))], formes = [], M = new Map(), K0 = clamp(n0(o.chiffreK, 100), 30, 250) / 100, choisis = o.choix && typeof o.choix === 'object' ? o.choix : {}; th.encre = color(o.cEncre, '#2a2620'); th.fond = mix(color(o.cFond, o.mur === 'bois' ? '#9a7146' : '#cbc3b2'), '#ffffff', .22); th.sombre = false;
        E.par.forEach((l, z) => { const q = F.parZ.get(z), L = l.map(e => e.r).filter(r => str(r.chiffre) || str(r.titre)); if (!q || !L.length) return; const r = quel[0] === '=' ? L.find(x => fold(str(x.titre, 90)) === fold(quel.slice(1))) : L[Math.min(L.length - 1, Number.isInteger(choisis[q.cle]) ? choisis[q.cle] % L.length : /^[23]$/.test(quel) ? quel - 1 : 0)]; if (r) M.set(q, r); });
        F.zones.forEach(q => {
            const r = M.get(q), f = formeDe(F, [q], {mot: ''}); formes.push(f); if (!r) return; const so = o.email === 'sorte' ? EMAIL[SORTES[sortes.indexOf(fold(str(r.titre, 90))) % 5]] : EMAIL[o.email] || EMAIL.bleu, c = color(r.coul || (o.email === 'perso' ? o.cEmail : ''), so[0]);
            f.c = c; f.encre = o.cMot ? color(o.cMot, '#ffffff') : c === so[0] ? so[1] : K.encre(c, '#17356f', '#ffffff'); f.record = r; f.reflet = o.reflet !== false; f.lisere = clamp(n0(o.lisere, 4), 0, 14); const a = str(r.titre, 90), ch = str(r.chiffre, 60), d = str(r.detail, 90);
            f.mot = [...(a ? [{t: a, k: ch ? .66 : 1}] : []), ...(ch ? [{t: ch, k: K0}] : []), ...(d ? [{t: d, k: .56, acc: !!(a && ch)}] : [])]; f.texte = [a, ch, d].filter(Boolean).join(' · '); if (ch && (a || d)) f.repli = [{t: ch, k: 1}]; f.bulle = `${f.nom} : ${f.texte}` + (str(r.acte) ? ` (${str(r.acte, 200)})` : '');
        });
        const pl = formes.filter(f => f.record), nues = formes.filter(f => !f.record); if (!pl.length && !E.perdus.length) return pasDeZone(W, fs, i18n('Aucune plaque pour ce choix.'));
        const R = dessine({...spec, o: {...o, ombre: false, ep: 0, nomVide: o.nomVide ?? false}}, F, th, formes, {max: 62, min: 11, sens: 'droit', nomVide: false, sur: false, sansRepli: f => !!o.actes && !!str(f.record.acte), marge: (11 + clamp(n0(o.lisere, 4), 0, 14)) * u, haut: .85, nb: 10, peau: (f, c, D) => (f.record ? plaque(th, f, c, D) : `<path d="${f.d}" fill="#fffcf0" fill-opacity=".34" stroke="#3c3223" stroke-opacity=".38" stroke-width="${r1(1.3 * u)}" stroke-linejoin="round"/>`), ordreZones: [...nues, ...pl],
            fondA: D => murSvg(o, F, th, D) + (o.ombre === false ? '' : pc('ombre', i18n('L’ombre'), `<g clip-path="url(#${D.id}k)">${[[9, .13, 5], [4, .2, 3]].map(([w, a, d]) => `<path d="${pl.map(f => leger(f.rings, 4)).join('')}" fill="#140f05" fill-opacity="${a}" stroke="#140f05" stroke-opacity="${a}" stroke-width="${r1(w * u)}" stroke-linejoin="round" transform="translate(${r1(d * u)} ${r1(d * 1.7 * u)})"/>`).join('')}</g>`)),
            entre: () => (o.vis ? pl.map(f => pc('vis:' + f.cle, i18n('Les vis'), visDe(f, u))).join('') : '')});
        let svg = R.svg, h = R.h; if (o.actes) { const L = pl.filter(f => str(f.record.acte)).sort((x, y) => x.nom.localeCompare(y.nom, 'fr') || (x.cle < y.cle ? -1 : 1)), T = K.liste(L.map(f => `${f.nom}. ${f.texte} : ${str(f.record.acte, 200)}`), W - 8, Math.max(10.5, fs * .92), PETITE, W > 640 ? 2 : 1); h += 8; L.forEach((f, i) => { svg += pc('acte:' + f.cle, f.nom, T.lignes.filter(x => x.i === i).map(x => `<text x="${r1(4 + x.x)}" y="${r1(h + x.y)}" font-size="${r1(T.taille)}" ${fontAttrs({...PETITE, poids: x.suite ? 400 : 500})} fill="#2b2621">${esc(x.t)}</text>`).join('')); }); h += T.h; }
        return {F, h, svg, legend: [], foot: piedPerdus(o, E.perdus, R.tus, horsVue(F, E, e => str(e.r.chiffre) || str(e.r.titre))), desc: i18n('{n} records.', {n: String(pl.length)}) + ' ' + pl.slice(0, 14).map(f => f.bulle).join(' ; ') + '.'};
    }

    /* ═════════ ⚖️ 6. Mot contre mot ═════════ */
    function cmcontre(spec, W, fs) {
        const o = spec.o || {}, main = rowsOf(spec, 'mots', 2000), actes = rowsOf(spec, 'rows', 20000), vue = ['rideau', 'barre', 'cote'].includes(o.vue) ? o.vue : 'rideau', k = ['nom', 'prenom', 'metier'].includes(o.quoi) ? o.quoi : 'metier', y1 = n0(o.an1, 1740), y2 = n0(o.an2, 1910), per = o.periode === '' ? 0 : num(o.periode) > 0 ? num(o.periode) : 50;
        if (![...main, ...actes].some(r => str(r.zone))) return pasDeZone(W, fs, i18n('Aucun mot à comparer : une zone, le mot d’avant et le mot d’après.'));
        const nc = vue === 'cote' && W >= 520 ? 2 : 1, e = 12, w = (W - e * (nc - 1)) / nc, F = fondDe(spec, w); if (F.wait) return F.wait;
        const th1 = allureDe(o, w, 'ecole', 'gras'), th2 = allureDe({...o, hab: o.hab2 || 'affiche', cFond: '', cVide: '', cTrait: '', ep: ''}, w, 'affiche', 'gras'), EA = surZones(F, actes, ''), EM = surZones(F, main, ''), {M} = actesDe(F, EA), V = new Map(), tous = [];
        F.zones.forEach(q => { const h = (EM.par.get(q.z) || []).map(x => x.r)[0], A = M.get(q), top = y => { if (!A) return ''; const D = dansPeriode(A, y, per); tous.push(...D); return compte(D, k)[0]?.[0] || ''; }; const a = h ? str(h.avant, 120) : top(y1), b = h ? str(h.apres, 120) : top(y2); if (h) tous.push({r: {[k]: a}, n: 1}, {r: {[k]: b}, n: 1}); if (a || b) V.set(q, {a, b}); });
        const c1 = couleurMots(spec, th1, tous, k), c2 = couleurMots(spec, th2, tous, k), n1 = str(o.nom1, 40) || an(y1), n2 = str(o.nom2, 40) || an(y2), change = [...V].filter(([, v]) => v.a && v.b && fold(v.a) !== fold(v.b)).sort((x, y) => (x[0].z.name < y[0].z.name ? -1 : 1)), dit = v => (v.a === v.b ? v.a : `${v.a || '…'} → ${v.b || '…'}`);
        const formes = (th, c, g) => F.zones.map(q => { const v = V.get(q), f = formeDe(F, [q], {mot: ''}); if (v) { const m = v[g]; f.bulle = `${f.nom} : ${dit(v)}`; if (m) { f.mot = m; f.c = c(m); f.poids = 1 + (M.get(q)?.length || 0); } } return f; }), foot = piedPerdus(o, [...EA.perdus, ...EM.perdus]), desc = i18n('{n} changements entre {a} et {b}.', {n: String(change.length), a: n1, b: n2}) + ' ' + change.slice(0, 14).map(([q, v]) => `${nomZ(q.z)} : ${dit(v)}`).join(' ; ');
        const defaut = {max: 56, min: 13, sens: 'droit', petits: F.fines ? 'trait' : 'petit', nomVide: true, sur: false};
        // la liste des changements, sous la carte
        const listeChange = (y, max) => { const L = change.slice(0, max); if (!L.length) return {svg: '', h: 0}; const t = Math.max(11, fs), T = K.liste(L.map(([q, v]) => `${nomZ(q.z)} : ${dit(v)}`), W - 8, t, PETITE); return {svg: pc('change', i18n('La liste des changements'), `<text x="4" y="${r1(y + t * 1.25)}" font-size="${r1(t * 1.12)}" ${fontAttrs({...PETITE, poids: 700})} fill="#2b2621">${esc(i18n(change.length > 1 ? '{n} changements' : '{n} changement', {n: String(change.length)}))}</text>`) + L.map(([q], i) => pc('change:' + q.cle, nomZ(q.z), T.lignes.filter(x => x.i === i).map(x => `<text x="${r1(4 + x.x)}" y="${r1(y + t * 1.7 + x.y)}" font-size="${r1(t)}" ${fontAttrs({...PETITE, poids: 500})} fill="#2b2621">${esc(x.t)}</text>`).join(''))).join(''), h: t * 1.9 + T.h}; };
        if (vue === 'barre') {
            const fo = F.zones.map(q => { const v = V.get(q), f = formeDe(F, [q], {mot: ''}); if (!v) return f; const diff = v.a && v.b && fold(v.a) !== fold(v.b), m = v.b || v.a; f.bulle = `${f.nom} : ${dit(v)}`; f.c = diff ? c1(m) : mix(c1(m), th1.vide, .72); const ink = encreSur(th1, f.c, o); f.mot = diff ? [{t: v.a, k: .6, barre: true, acc: true, c: mix(f.c, ink, .72)}, {t: v.b, k: 1}] : [{t: m, k: .8}]; f.texte = dit(v); return f; });
            const A = panneau(th1, `${n1} → ${n2}`, i18n(change.length > 1 ? 'Le mot d’avant est barré, celui d’après est dessous : {n} changements.' : 'Le mot d’avant est barré, celui d’après est dessous : {n} changement.', {n: String(change.length)}), W, .62), R = dessine(spec, F, th1, fo, {...defaut, max: 54, reserve: [A.boite]});
            return {F, h: R.h, svg: R.svg + pc('annee', i18n('Les années'), A.svg), legend: [], foot: [...foot, ...piedPerdus(o, [], R.tus)], desc};
        }
        const ruban = (th, t, cote) => { const s = Math.max(15, 30 * th.u), lw = K.mesure(t, th.police).w * s + s * .9, x = cote ? F.W - lw - 9 * th.u : 9 * th.u, y = 9 * th.u; return {boite: [x, y, lw, s * 1.5], svg: `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(lw)}" height="${r1(s * 1.5)}" rx="${r1(6 * th.u)}" fill="${mix(th.fond, th.sombre ? '#000000' : '#ffffff', .5)}" fill-opacity=".92" stroke="${mix(th.fond, th.encre, .35)}"/><text x="${r1(x + lw / 2)}" y="${r1(y + s * 1.09)}" font-size="${r1(s)}" text-anchor="middle" ${fontAttrs(th.police)} fill="${th.encre}">${esc(t)}</text>`}; };
        if (vue === 'cote') {
            const A = ruban(th1, n1, 0), B = ruban(th2, n2, 0), R1 = dessine(spec, F, th1, formes(th1, c1, 'a'), {...defaut, max: 40, min: 11, suf: 'a', source: false, reserve: [A.boite]}), R2 = dessine(spec, F, th2, formes(th2, c2, 'b'), {...defaut, max: 40, min: 11, suf: 'b', qui: 'apres', role: {zone: 'apres', mot: 'motapres', nom: 'nomapres'}, reserve: [B.boite]}), x = nc > 1 ? w + e : 0, y = nc > 1 ? 0 : R1.h + e, h = Math.max(R1.h, y + R2.h) + 6, L = listeChange(h, Math.round(clamp(n0(o.nbChange, 12), 0, 60)));
            if (F.fines) foot.push(...piedPerdus(o, [], R1.tus + R2.tus)); return {h: h + L.h, svg: `<g>${R1.svg}${pc('annee:avant', n1, A.svg)}</g><g transform="translate(${r1(x)} ${r1(y)})">${R2.svg}${pc('annee:apres', n2, B.svg)}</g>${L.svg}`, legend: [], foot, desc};
        }
        // le rideau : à gauche l'époque d'avant, à droite celle d'après
        const p = clamp(n0(o.rideau, 50), 0, 100), x = Math.round(W * p) / 100, id = idOf(spec, 'r'), A = ruban(th1, n1, 0), B = ruban(th2, n2, 1), u = th1.u, voitA = x > A.boite[2] + 26 * u, voitB = x < W - B.boite[2] - 26 * u, petit = W < 520;
        const cote = (g, th, c, clip, gauche, more) => { const f = formes(th, c, g).map(q => { const b = K.boite(q.rings); return {...q, loin: gauche ? b[0] >= x : b[2] <= x, entier: gauche ? b[2] < x - 1 : b[0] > x + 1}; }); return dessine(spec, F, th, f, {...defaut, coupe: clip, sansListe: true, source: false, ...more}); };
        const R1 = p > 0 ? cote('a', th1, c1, id + '1', true, {suf: 'a', reserve: voitA ? [A.boite] : []}) : {svg: ''}, R2 = p < 100 ? cote('b', th2, c2, id + '2', false, {suf: 'b', qui: 'apres', role: {zone: 'apres', mot: 'motapres', nom: 'nomapres'}, reserve: voitB ? [B.boite] : []}) : {svg: ''}, hy = F.H / 2, rk = 22 * Math.max(.7, u);
        let svg = `<defs><clipPath id="${id}1"><rect x="0" y="0" width="${r1(x)}" height="${F.H}"/></clipPath><clipPath id="${id}2"><rect x="${r1(x)}" y="0" width="${r1(W - x)}" height="${F.H}"/></clipPath></defs>${R1.svg}${R2.svg}` + (voitA ? pc('annee:avant', n1, A.svg) : '') + (voitB ? pc('annee:apres', n2, B.svg) : '');
        if (p > 0 && p < 100) svg += pc('rideau', i18n('Le rideau'), `<rect x="${r1(x - 5 * u)}" y="0" width="${r1(10 * u)}" height="${F.H}" fill="#000000" fill-opacity=".16"/><rect x="${r1(x - 2.6 * Math.max(.7, u))}" y="0" width="${r1(5.2 * Math.max(.7, u))}" height="${F.H}" fill="#ffffff"/><circle cx="${r1(x + 1)}" cy="${r1(hy + 2.5)}" r="${r1(rk * 1.06)}" fill="#000000" fill-opacity=".2"/><circle cx="${r1(x)}" cy="${r1(hy)}" r="${r1(rk)}" fill="#ffffff" stroke="#22201c" stroke-width="1"/><path d="M${r1(x - rk * .28)} ${r1(hy - rk * .34)}L${r1(x - rk * .6)} ${r1(hy)}L${r1(x - rk * .28)} ${r1(hy + rk * .34)}M${r1(x + rk * .28)} ${r1(hy - rk * .34)}L${r1(x + rk * .6)} ${r1(hy)}L${r1(x + rk * .28)} ${r1(hy + rk * .34)}" fill="none" stroke="#22201c" stroke-width="${r1(rk * .13)}" stroke-linecap="round" stroke-linejoin="round"/>`);
        const S = attributionSvg(F, th2, 9 * Math.max(1, u * .95), K.textW(F.attribution) * 9 * Math.max(1, u * .95) * .92 < W * .62, F.H, {}), L = petit ? listeChange(S.h, 30) : {svg: '', h: 0};
        if (F.fines) foot.push(...piedPerdus(o, [], (R1.tus || 0) + (R2.tus || 0))); return {F, h: S.h + L.h, svg: svg + S.svg + L.svg, legend: [], foot, desc};
    }

    /* ═════════ « Partir des données » ═════════
     * Règle des exports (H.base) : une fiche confidentielle n'est jamais là, une personne vivante n'est ni nommée, ni datée, ni comptée. */
    const MARIAGE = /^(marr|mari)/, SORTE_ACTE = [[/^(birth|birt|naiss)/, () => i18n('une naissance')], [/^(bapt|bapm|chr)/, () => i18n('un baptême')], [MARIAGE, () => i18n('un mariage')], [/^(death|deat|deces|décès)/, () => i18n('un décès')], [/^(buri|inhu|sepul)/, () => i18n('une sépulture')]];
    const nomDe = p => String(p.l || '').trim().toUpperCase(), prenomDe = p => String(p.f || '').trim().split(/[\s,]+/)[0], metierDe = p => { const t = String(p.occ || '').split(/[,;/(]/)[0].trim(); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
    /** le fond choisi dans les réglages, chargé ; carte pas encore choisie : celle du pays où sont presque tous les lieux */
    async function fondChoisi(spec, points) {
        const o = spec.o = {...(spec.o || {})};
        if (!o.map && points?.length && GC.mapForPoints) { const m = await GC.mapForPoints(points).catch(() => null); if (m && m.map !== 'fr') { ['level', 'frame', 'view', 'frameZone'].forEach(k => delete o[k]); Object.assign(o, m); } }
        await GC.resolve({kind: 'cmunmot', o}); const b = GC.loaded(GC.baseIdOf(o, GC.viewOf(o))); if (!b) throw new Error(i18n('Le fond de carte n’a pas pu se charger : réessaie.')); return b;
    }
    /** la zone d'un lieu de la base : ses coordonnées, sinon ce que dit son nom (« Tulle, Corrèze, France ») */
    const zoneurDe = (D, b) => { const M = new Map(); return id => { if (!id) return null; if (M.has(id)) return M.get(id); const p = D.places?.[id]; let z = null; if (p) { const t = String(p[0] || '').split(',').map(x => x.trim()); z = GC.zoneOfPlace(b, {name: t[0], code: '', insee: '', county: t[1] || '', state: t[2] || '', country: t.length > 3 ? t[t.length - 1] : '', lat: p[1] ?? null, lon: p[2] ?? null}) || null; } M.set(id, z); return z; }; };
    /** le nom d'une zone dans le tableau : celui qui ne désigne qu'elle, sinon son code */
    const nommeur = (spec, b) => { const M = new Map(); return z => { if (!M.has(z)) M.set(z, [nomZ(z), `${nomZ(z)} (${z.id})`, `${nomZ(z)} (${z.parent || ''})`].find(v => !v.includes(',') && GC.zoneOfRow(spec, b, v).z === z) || String(z.id)); return M.get(z); }; };
    /** toi et tous tes ancêtres */
    const ancetres = (D, r = H.rootOf(D)) => { const S = new Set([r.id]), q = [r]; while (q.length) { const p = q.pop(); [p.fa, p.mo].forEach(k => { const x = k && D.byId.get(k); if (x && !S.has(x.id)) { S.add(x.id); q.push(x); } }); } return S; };
    /** les actes datés et placés sur la carte choisie : {z: zone, y: année, p: personne, s: sorte} */
    async function actesArbre(spec, quels) {
        const D = await H.base(), moi = quels === 'moi' ? ancetres(D) : null, E = (D.events || []).filter(e => { const p = D.byId.get(e[0]); return p && Number.isFinite(e[1]) && !D.isLiving(p) && (!moi || moi.has(p.id)) && (quels !== 'mariages' || MARIAGE.test(e[2])); });
        const b = await fondChoisi(spec, E.slice(0, 3000).map(e => D.ll(e[3])).filter(Boolean).map(([la, lo]) => [lo, la])), zo = zoneurDe(D, b), A = []; E.forEach(e => { const z = zo(e[3]); if (z) A.push({z, y: e[1], p: D.byId.get(e[0]), s: String(e[2] || '')}); });
        if (!A.length) throw new Error(i18n('Aucun acte daté et placé sur cette carte : choisis un autre pays ou un autre découpage, puis recommence.'));
        return {D, b, A, zo, N: nommeur(spec, b)};
    }
    /** le cadrage au plus près des zones qui ont des données (sauf si on a déjà cadré soi-même) */
    function cadreSur(o, b, zones) {
        if (o.frame && !(o.frame === 'custom' && DEF.CADRES.includes(String(o.view)))) return; delete o.frame; delete o.view; delete o.frameZone;
        const iles = new Set(GC.islandGroups(o, b).flatMap(g => g.zs)); if (!zones.length || zones.some(z => iles.has(z)) || String(b.id).startsWith('monde')) return;
        const B = zones.reduce((a, z) => [Math.min(a[0], z.bbox[0]), Math.min(a[1], z.bbox[1]), Math.max(a[2], z.bbox[2]), Math.max(a[3], z.bbox[3])], [180, 90, -180, -90]), V = GC.viewOf(o), m = Math.max(B[2] - B[0], (B[3] - B[1]) * 1.3) * .1 + .08, v = [B[0] - m, B[1] - m * .7, B[2] + m, B[3] + m * .7];
        if ((v[2] - v[0]) * (v[3] - v[1]) > (V[2] - V[0]) * (V[3] - V[1]) * .5) return; o.frame = 'custom'; o.view = v.map(x => Math.round(x * 100) / 100).join(', ');
    }
    /** les lignes du tableau des actes, les pareilles réunies (colonne « Nombre ») ; trop longues : seulement le mot demandé, puis par dix ans */
    function lignesActes(A, N, quoi) {
        const vieux = new Map(); A.forEach(e => { if (!vieux.has(e.z) || e.y < vieux.get(e.z).y) vieux.set(e.z, e); });
        const range = (cles, dix) => { const M = new Map(); A.forEach(e => { const y = dix && vieux.get(e.z) !== e ? Math.floor(e.y / 10) * 10 + 5 : e.y, r = {zone: N(e.z), annee: y}; if (cles.includes('nom')) r.nom = nomDe(e.p); if (cles.includes('prenom')) r.prenom = prenomDe(e.p); if (cles.includes('metier')) r.metier = metierDe(e.p); const k = JSON.stringify(r), x = M.get(k); if (x) x.n++; else M.set(k, {...r, n: 1}); }); return [...M.values()]; };
        let L = range(['nom', 'prenom', 'metier']); if (L.length > 3000) L = range([quoi]); if (L.length > 3000) L = range([quoi], true);
        return L.sort((a, b) => a.annee - b.annee || (a.zone < b.zone ? -1 : 1)).slice(0, 8000).map(r => ({...r, n: r.n > 1 ? r.n : ''}));
    }
    const noteActes = () => i18n('Chaque acte daté et placé compte une fois ; un mariage compte pour chacun des époux. Les personnes vivantes ne sont pas comptées.');
    const TITRES = () => ({nom: i18n('Les noms de la famille'), prenom: i18n('Les prénoms de la famille'), metier: i18n('Les métiers de la famille'), annee: i18n('Le plus vieil acte'), nb: i18n('Combien d’actes')});
    async function deSeule(spec, k) {
        const {b, A, N} = await actesArbre(spec, k), o = spec.o, quoi = ['nom', 'prenom', 'metier', 'annee', 'nb'].includes(o.quoi) ? o.quoi : 'nom'; cadreSur(o, b, [...new Set(A.map(e => e.z))]);
        return {...spec, rows: lignesActes(A, N, quoi), o: {...o, at: '', title: k === 'mariages' ? i18n('Les mariages de la famille') : TITRES()[quoi], note: noteActes()}};
    }
    async function deContre(spec, k) {
        const {b, A, N} = await actesArbre(spec, k), o = spec.o, quoi = ['nom', 'prenom', 'metier'].includes(o.quoi) ? o.quoi : 'metier', Y = A.map(e => e.y).sort((a, c) => a - c), q = p => Y[Math.min(Y.length - 1, Math.floor(Y.length * p))], y2 = Math.ceil(q(.97) / 10) * 10; let y1 = Math.ceil(q(.25) / 10) * 10; if (y2 - y1 < 40) y1 = Math.max(Math.ceil(Y[0] / 10) * 10, y2 - 60);
        cadreSur(o, b, [...new Set(A.map(e => e.z))]); return {...spec, mots: [], rows: lignesActes(A, N, quoi), o: {...o, an1: y1, an2: y2, title: {nom: i18n('Les noms, avant et après'), prenom: i18n('Les prénoms, avant et après'), metier: i18n('Les métiers, avant et après')}[quoi], note: noteActes()}};
    }
    /* ─── un mot par zone ─── */
    const EXEMPLES = {
        dep: {o: {level: 'dep', hab: 'affiche', min: 10}, t: 'Le plat du dimanche', g: ['À la cocotte ou au four', 'Sucré', 'Fromage', 'Charcuterie et poisson'], sur: true, m: '01|Quenelles|3;02|Maroilles|2;03|Pâté aux patates|0;04|Banon|2;05|Tourtons|0;06|Socca|0;07|Châtaignes|0;08|Cacasse à cul nu|0;09|Azinat|0;10|Andouillette|3;11|Cassoulet|0;12|Aligot|2;13|Aïoli|3;14|Tripes|3;15|Truffade|0;16|Cagouilles|3;17|Mouclade|3;18|Pâté berrichon|0;19|Tourtous|0;2A|Figatellu|3;2B|Fiadone|1;21|Époisses|2;22|Galettes|0;23|Fondu|2;24|Confit|0;25|Comté|2;26|Ravioles|0;27|Douillon|1;28|Pâté de Chartres|3;29|Kig ha farz|0;30|Brandade|3;31|Saucisse|3;32|Croustade|1;33|Canelés|1;34|Tielle|3;35|Galette saucisse|3;36|Citrouillat|0;37|Rillons|3;38|Gratin|0;39|Morbier|2;40|Tourtière|1;41|Tarte|1;42|Râpée|0;43|Lentilles|0;44|Beurre blanc|3;45|Cotignac|1;46|Pastis|1;47|Pruneaux|1;48|Tripoux|3;49|Fouées|0;50|Teurgoule|1;51|Potée|0;52|Langres|2;54|Quiche|0;55|Madeleines|1;56|Far|1;57|Pâté lorrain|0;58|Crapiaux|1;59|Carbonade|0;60|Chantilly|1;61|Boudin|3;62|Hareng|3;63|Fourme|2;64|Poule au pot|0;65|Garbure|0;66|Cargolade|3;67|Choucroute|0;68|Baeckeoffe|0;69|Rosette|3;70|Cancoillotte|2;71|Pôchouse|3;72|Rillettes|3;73|Crozets|0;74|Farçon|0;75|Soupe à l’oignon|0;76|Neufchâtel|2;77|Brie|2;79|Tourteau|1;80|Ficelle|0;81|Melsat|3;82|Chasselas|1;83|Anchoïade|3;84|Tian|0;85|Préfou|0;86|Farci|0;87|Clafoutis|1;88|Tofailles|0;89|Gougères|2'},
        prov: {o: {level: 'p1789', hab: 'ecole', pol: 'livre'}, t: 'Le carnet du colporteur, 1789', g: ['Bien vendu', 'Rien vendu', 'Bien mangé', 'À raconter aux enfants'], m: 'Bretagne|Pas compris un mot|3;Normandie|Des pommes, encore des pommes|2;Maine|Belles poules|2;Perche|Des chevaux énormes|3;Anjou|Vin doux|2;Touraine|Beaux châteaux, portes fermées|1;Saumurois|Noix|2;Poitou|Le marais : pris l’eau|3;Aunis|Sel|0;Saintonge|Des huîtres|2;Angoumois|Vendu du papier|0;Guyenne|Vin, vin et vin|2;Gascogne|De grandes histoires|3;Béarn|Trois bérets|0;Foix|Un ours !|3;Languedoc|Du vent|1;Roussillon|Trop chaud|1;Provence|Les cigales toute la nuit|3;Dauphiné|Rien que des côtes|1;Lyonnais|Douze rubans|0;Auvergne|Fromage et volcans|2;Limousin|Chez moi|3;Marche|Les maçons sont partis|1;Berry|Des moutons|1;Bourbonnais|Bonne auberge|2;Nivernais|Du bois qui flotte|3;Bourgogne|J’y retourne|2;Franche-Comté|De la neige en mai|1;Alsace|Tout vendu|0;Lorraine|Des mirabelles|2;Champagne|Tous mes boutons|0;Île-de-France|Perdu mon âne|3;Orléanais|Du brouillard|1;Picardie|Tout plat|1;Artois|Dentelle|0;Flandre|Des moulins|3;Hainaut|Charbon|1;Cambrésis|Bonbons|2;Trois-Évêchés|Des soldats|0;Barrois|Confiture|2;Clermontois|Pluie|1;Corse|Pas osé le bateau|3'},
        eu: {o: {map: 'eu', hab: 'craie', pol: 'ronde'}, t: 'Comment on dit « mamie »', g: ['Oma et ses cousines', 'Baba, babka, babouchka', 'Nonna, avó, abuela', 'Rien qu’à eux'], sur: true, m: 'FR|mamie|2;ES|abuela|2;PT|avó|2;IT|nonna|2;DE|Oma|0;AT|Oma|0;NL|oma|0;BE|bonne-maman|2;CH|Grosi|0;LU|Bomi|0;GB|granny|3;IE|mamó|3;DK|mormor|3;SE|mormor|3;NO|bestemor|3;FI|mummo|3;IS|amma|3;EE|vanaema|0;LV|vecmāmiņa|3;LT|močiutė|3;PL|babcia|1;CZ|babička|1;SK|babka|1;HU|nagymama|3;SI|babica|1;HR|baka|1;RS|baka|1;BA|nana|3;ME|baba|1;MK|baba|1;AL|gjyshe|3;GR|yiayia|3;BG|baba|1;RO|bunica|2;MD|bunica|2;UA|babusya|1;BY|babulya|1;RU|babouchka|1;TR|babaanne|3;GE|bebia|1;AM|tatik|3;MT|nanna|2'},
        ch: {o: {map: 'ch', level: 'cant'}, t: 'Comment on dit bonjour', g: ['Grüezi et ses cousins', 'En français', 'En italien', 'En romanche'], sur: true, m: 'CH040|Grüezi|0;CH021|Grüessech|0;CH011|Bonjour|1;CH013|Bonjour|1;CH070|Buongiorno|2;CH056|Allegra|3;CH012|Bonjour|1;CH024|Bonjour|1;CH025|Bonjour|1;CH022|Bonjour|1;CH061|Grüezi|0;CH033|Grüezi|0;CH055|Grüezi|0;CH057|Grüezi|0;CH051|Grüezi|0;CH062|Grüezi|0'},
        us: {o: {map: 'pays', country: 'US', hab: 'papier', min: 11}, t: 'L’oncle d’Amérique', g: ['Du travail', 'Des soucis', 'Des bêtes', 'Tout va bien'], m: 'WA|Il pleut|1;OR|Des arbres|3;CA|Cherché de l’or, trouvé du travail|0;NV|Perdu ma chemise|1;ID|Des patates|0;MT|Vu un ours|2;WY|Couru plus vite que l’ours|2;UT|Du sel partout|3;CO|Mal aux oreilles|1;AZ|Un très grand trou|3;NM|Ça pique|1;ND|Moins trente|1;SD|Moins vingt-huit|1;NE|Du maïs|0;KS|Encore du maïs|0;OK|Un vent !|1;TX|Tout est plus grand, même les mouches|2;MN|Zéro poisson|2;IA|Toujours du maïs|0;MO|Raté le bateau|1;AR|Aïe, ça vole|2;LA|Du jazz|3;WI|Un ami|3;IL|Monté tout en haut|3;MI|Appris à conduire|0;IN|Une panne|1;OH|Encore une panne|1;KY|Des poulains|2;TN|Acheté un banjo|3;MS|Vendu le banjo|0;AL|Trop chaud|1;GA|Des pêches|3;FL|Un croco au jardin|2;SC|On danse|3;NC|Un cousin LACOMBE ?|3;VA|Une mule|2;WV|Tunnels|0;PA|De l’acier|0;NY|Arrivé !|3;VT|Du sirop|3;NH|Neige|1;ME|Un homard|2;MA|Du thé|3;RI|Cligné des yeux, raté|1;CT|Rien à dire|3;NJ|Première chambre|0;DE|Déjà passé ?|1;MD|Un crabe|2;DC|Perdu mon chapeau|1;AK|Des moufles !|1;HI|N’écrit plus|3'}
    };
    /** un exemple tout fait : sa carte, ses groupes, ses mots */
    async function exemple(spec, k) {
        const x = EXEMPLES[k]; if (!x) throw new Error(i18n('Choix inconnu.')); const o0 = {...(spec.o || {})}; ['map', 'country', 'level', 'frame', 'view', 'frameZone', 'cmw', 'insets', 'note'].forEach(c => delete o0[c]);
        const s = {...spec, o: {...o0, ...x.o, title: i18n(x.t), ...(x.sur ? {note: i18n('Exemple donné de mémoire : mots à vérifier.')} : {})}}, b = await fondChoisi(s), N = nommeur(s, b), P = new Map(b.zones.flatMap(z => [[String(z.id), z], [nomZ(z), z]]));
        return {...s, groupes: x.g.map(nom => ({nom: i18n(nom)})), rows: x.m.split(';').map(q => { const [id, mot, g] = q.split('|'), z = P.get(id) || P.get('US-' + id); return {zone: z ? N(z) : id, mot: x.sur ? mot : i18n(mot), groupe: i18n(x.g[Number(g) || 0])}; })};
    }
    async function deUnMot(spec, k) {
        if (k.startsWith('x-')) return exemple(spec, k.slice(2));
        const {D, b, A, N} = await actesArbre(spec, k === 'anciens' ? 'moi' : 'tous'), o = spec.o, P = new Map(); A.forEach(e => { const l = P.get(e.z); if (l) l.push(e); else P.set(e.z, [e]); });
        const de = {metiers: metierDe, noms: nomDe, prenoms: prenomDe}[k], rows = [];
        P.forEach((L, z) => { let mot = ''; const v = L.reduce((a, e) => (e.y < a.y ? e : a)); if (k === 'vieux') mot = String(v.y); else if (k === 'anciens') mot = `${D.nameOf(v.p)} / ${v.y}`; else { const vus = new Set(), G = []; L.forEach(e => { if (!vus.has(e.p.id)) { vus.add(e.p.id); G.push({r: {m: de(e.p)}, n: 1}); } }); mot = compte(G, 'm')[0]?.[0] || ''; } if (mot) rows.push({zone: N(z), mot, groupe: ''}); });
        if (!rows.length) throw new Error(i18n('Rien à écrire : il manque ce renseignement dans ta base.')); cadreSur(o, b, [...P.keys()]);
        return {...spec, groupes: [], rows: rows.sort((x, y) => (fold(x.zone) < fold(y.zone) ? -1 : 1)), o: {...o, title: {metiers: i18n('Le métier de chaque zone'), noms: i18n('Le nom de chaque zone'), prenoms: i18n('Le prénom de chaque zone'), vieux: i18n('Le plus vieil acte'), anciens: i18n('L’ancêtre le plus ancien')}[k]}};
    }
    /* ─── la France vue par… ─── */
    async function deMamie(spec, k) {
        const o0 = {...(spec.o || {}), qui: ''}; if (k === 'vide') return {...spec, o: {...o0, title: i18n('La France vue par…'), nomVide: true}, rows: DEF.COULEURS.slice(0, 8).map(coul => ({vue: '', mot: '', zones: '', coul}))};
        const D = await H.base(), r = H.rootOf(D), S = H.sosaOf(D, r, 3), GP = [4, 5, 6, 7].map(s => [s, S.get(s)]).filter(x => x[1]); if (!GP.length) throw new Error(i18n('Il faut au moins un grand-parent dans l’arbre.'));
        const J = GP.map(([s, g]) => [s, g, [...ancetres(D, g)].map(id => D.byId.get(id)).filter(p => p && p.bp && !D.isLiving(p))]), sp = {...spec, o: o0}, b = await fondChoisi(sp, J.flatMap(x => x[2]).map(p => D.ll(p.bp)).filter(Boolean).map(([la, lo]) => [lo, la])), zo = zoneurDe(D, b), N = nommeur(sp, b), M = new Map();
        J.forEach(([s, , L]) => L.forEach(p => { const z = zo(p.bp); if (!z) return; const c = M.get(z) || M.set(z, new Map()).get(z); c.set(s, (c.get(s) || 0) + 1); })); if (!M.size) throw new Error(i18n('Aucun lieu de naissance sur cette carte.')); cadreSur(sp.o, b, [...M.keys()]);
        const cote = {4: i18n('Le père de papa'), 5: i18n('La mère de papa'), 6: i18n('Le père de maman'), 7: i18n('La mère de maman')}, noms = GP.map(([s, g]) => (D.isLiving(g) || !nomDe(g) ? '' : nomDe(g))), Zs = new Map(); M.forEach((c, z) => { const s = [...c].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0][0]; Zs.set(s, [...(Zs.get(s) || []), N(z)]); });
        return {...sp, rows: GP.map(([s, g], i) => ({vue: i18n('Mes grands-parents'), mot: !noms[i] ? cote[s] : noms.filter(n => n === noms[i]).length > 1 ? `${prenomDe(g)} ${noms[i]}` : noms[i], zones: (Zs.get(s) || []).sort().join(', '), coul: DEF.COULEURS[[0, 3, 4, 5][i]]})).filter(x => x.zones), o: {...sp.o, title: i18n('D’où viennent mes grands-parents')}};
    }
    /* ─── comment on dit chez nous ─── */
    const LANGUES = 'champenois|10,51,52,08;languedocien|11,12,30,31,34,46,48,81,82,09;provençal|13,83,84;normand|14,27,50,61,76;auvergnat|15,43,63;poitevin-saintongeais|16,17,79,85,86;berrichon|18,36;limousin|19,23,87;bourguignon|21,71,89;breton|22,29,56;occitan|24,04;franc-comtois|25,39,70,90;vivaro-alpin|26,05,07;langue d’oïl|28,37,41,45,53,72,77;gascon|32,33,40,47,65;gallo|35,44;francoprovençal|38,42,69,01;angevin|49;lorrain|54,55,88;francique lorrain|57;morvandiau|58;flamand occidental|59;picard|60,62,80,02;basque|64;catalan|66;alsacien|67,68;savoyard|73,74;français|75,78,91,92,93,94,95;bourbonnais|03;niçois|06;corse|2A,2B'; // la table des langues régionales de l'app (heritage-blocs-communs6.js) : la principale de chaque département
    async function deParler(spec, k) {
        if (k === 'langues') { const o = {...(spec.o || {})}; ['map', 'country', 'frame', 'view', 'frameZone', 'cmw', 'objet'].forEach(c => delete o[c]); const s = {...spec, o: {...o, level: 'dep', title: i18n('La langue d’avant'), note: i18n('La langue principale de chaque département ; il s’en parlait souvent deux.')}}, b = await fondChoisi(s), N = nommeur(s, b), P = new Map(b.zones.map(z => [String(z.id), z]));
            return {...s, rows: LANGUES.split(';').flatMap(x => { const [mot, l] = x.split('|'); return l.split(',').filter(id => P.has(id)).map(id => ({objet: i18n('La langue d’avant'), zone: N(P.get(id)), mot: i18n(mot), ok: ''})); })}; }
        const s = {...spec}, b = await fondChoisi(s), N = nommeur(s, b), iles = new Set(GC.islandGroups(s.o, b).flatMap(g => g.zs)), L = b.zones.filter(z => s.o.insets !== false || !iles.has(z)); if (L.length > 150) throw new Error(i18n('Trop de zones pour un tableau vide : choisis les régions, les départements ou les provinces.'));
        const objet = str(s.o.objet, 90) || str(rowsOf(spec, 'rows', 5)[0]?.objet, 90) || i18n('Le bout du pain'); return {...s, rows: L.map(z => ({objet, zone: N(z), mot: '', ok: ''})).sort((x, y) => (fold(x.zone) < fold(y.zone) ? -1 : 1)), o: {...s.o, objet: '', question: true}};
    }
    /* ─── les records de la famille ─── */
    async function deRecords(spec, k) {
        const {D, b, A, zo, N} = await actesArbre(spec, k), o = spec.o, moi = k === 'moi' ? ancetres(D) : null, morts = D.people.filter(p => !D.isLiving(p) && (!moi || moi.has(p.id))), C = new Map(), F = Number.isFinite;
        const vague = t => /vers|env|abt|about|circa|^ca\b|cal|est|~|≈|avant|apr|bef|aft|entre|bet|\?/i.test(String(t || '')), jour = t => (t && !vague(t) ? H.dayMonth(t) : null), g3 = (p, m, f, u) => (p.g === 'm' ? m : p.g === 'f' ? f : u), lieu = id => D.placeName(id).split(',')[0].trim();
        const pose = (z, sorte, v, r) => { if (!z || !F(v)) return; const l = C.get(z) || C.set(z, new Map()).get(z), x = l.get(sorte); if (!x || v > x.v) l.set(sorte, {...r, sorte, v}); }, annees = (p, a, c) => g3(p, i18n('né en {a}, mort en {b}', {a, b: c}), i18n('née en {a}, morte en {b}', {a, b: c}), `${a} – ${c}`);
        const par = new Map(); A.forEach(e => { const l = par.get(e.z) || par.set(e.z, new Map()).get(e.z); if (!l.has(e.p.id)) l.set(e.p.id, e.p); pose(e.z, 'acte', -e.y, {titre: i18n('Le plus vieil acte'), chiffre: String(e.y), detail: (SORTE_ACTE.find(([rx]) => rx.test(e.s)) || [0, () => i18n('un acte')])[1](), acte: `${D.nameOf(e.p)}, ${e.y}`}); });
        morts.forEach(p => {
            if (F(p.by) && F(p.dy)) { const j = jour(p.bt), m = jour(p.dt), a = p.dy - p.by - (j && m && (m[1] < j[1] || (m[1] === j[1] && m[0] < j[0])) ? 1 : 0); if (a >= 60 && a <= 115) pose(zo(p.dp) || zo(p.bp), 'age', a, {titre: g3(p, i18n('Le doyen'), i18n('La doyenne'), i18n('Le grand âge')), chiffre: (j && m ? '' : '≈ ') + i18n('{n} ans', {n: String(a)}), detail: D.nameOf(p), acte: annees(p, p.by, p.dy)}); }
            const x = D.ll(p.bp), y = D.ll(p.dp); if (x && y) { const d = Math.round(H.km(x, y)); if (d >= 100) pose(zo(p.bp), 'loin', d, {titre: g3(p, i18n('Parti à'), i18n('Partie à'), i18n('Le grand départ')), chiffre: `${fmt(d, 0)} km`, detail: '→ ' + lieu(p.dp), acte: `${D.nameOf(p)}, ${lieu(p.bp)} → ${lieu(p.dp)}`}); }
            const E = (p.g === 'f' || !D.byId.get(p.id)?.fa ? D.kids.get(p.id) || [] : []).map(id => D.byId.get(id)); if (p.g !== 'm' && E.length >= 5 && !E.some(D.isLiving)) { const M = new Map(); E.forEach(e => { const z = zo(e.bp); if (z) M.set(z, (M.get(z) || 0) + 1); }); const z = [...M].sort((q, w) => w[1] - q[1])[0]?.[0], ys = E.map(e => e.by).filter(F), nf = nomDe(E[0]); pose(z, 'fratrie', E.length, {titre: i18n('La grande fratrie'), chiffre: i18n('{n} enfants', {n: String(E.length)}), detail: nf ? i18n('chez les {nom}', {nom: nf}) : '', acte: D.nameOf(p) + (ys.length ? `, ${Math.min(...ys)} – ${Math.max(...ys)}` : '')});
                const J = new Map(); E.forEach(e => { if (F(e.by) && jour(e.bt)) { const c = e.by + '/' + jour(e.bt).join('/'); J.set(c, [...(J.get(c) || []), e]); } }); J.forEach(l => { if (l.length > 1) pose(zo(l[0].bp), 'jumeaux', l.length * 1e4 - l[0].by, {titre: l.length > 2 ? i18n('Des triplés') : i18n('Des jumeaux'), chiffre: String(l[0].by), detail: l.map(prenomDe).join(', '), acte: `${l.map(e => D.nameOf(e)).join(', ')}, ${l[0].bt}`}); }); }
        });
        const noces = new Map(); (D.couples || []).forEach(([a, c, y, pl]) => { const p = D.byId.get(a), q = D.byId.get(c); if (!p || !q || D.isLiving(p) || D.isLiving(q) || !F(y)) return;
            [p, q].forEach(x => { if (moi && !moi.has(x.id)) return; noces.set(x, [...(noces.get(x) || []), y]); const a2 = F(x.by) ? y - x.by : NaN; if (a2 >= 45 && a2 <= 95) pose(zo(pl) || zo(x.bp), 'noce', a2, {titre: g3(x, i18n('Marié à'), i18n('Mariée à'), i18n('Des noces à')), chiffre: '≈ ' + i18n('{n} ans', {n: String(a2)}), detail: D.nameOf(x), acte: `${D.nameOf(p)} × ${D.nameOf(q)}, ${y}`}); });
            const fin = F(p.dy) && F(q.dy) ? Math.min(p.dy, q.dy) : NaN, n = fin - y; if (n >= 40 && n <= 85 && [p, q].every(x => !F(x.by) || y - x.by >= 12) && (!moi || moi.has(p.id) || moi.has(q.id))) pose(zo(pl) || zo(p.bp), 'duree', n, {titre: i18n('Mariés'), chiffre: i18n('{n} ans', {n: String(n)}), detail: nomDe(p) ? i18n('les {nom}', {nom: nomDe(p)}) : '', acte: `${D.nameOf(p)} × ${D.nameOf(q)}, ${y} – ${fin}`}); });
        noces.forEach((l, p) => { if (l.length >= 3) pose(zo(p.bp) || zo(p.dp), 'fois', l.length, {titre: g3(p, SENS('Marié', 'married'), i18n('Mariée'), i18n('Des noces')), chiffre: i18n('{n} fois', {n: String(l.length)}), detail: D.nameOf(p), acte: `${D.nameOf(p)}, ${l.sort((x, y) => x - y).join(', ')}`}); });
        par.forEach((l, z) => { const G = [...l.values()], top = de => compte(G.map(p => ({r: {m: de(p)}, n: 1})), 'm')[0], p1 = top(prenomDe), n1 = top(nomDe), t = i18n('sur {n} personnes', {n: String(G.length)}); if (p1 && p1[1] >= 3) pose(z, 'prenom', p1[1], {titre: i18n('Le plus de {prenom}', {prenom: p1[0]}), chiffre: i18n('{n} fois', {n: String(p1[1])}), detail: t, acte: ''}); if (n1 && n1[1] >= 3) pose(z, 'nom', n1[1], {titre: i18n('Le nom d’ici'), chiffre: n1[0], detail: i18n('{a} sur {b}', {a: String(n1[1]), b: String(G.length)}), acte: ''}); });
        if (!C.size) throw new Error(i18n('Pas encore de record : il faut des personnes décédées, avec des dates et des lieux.'));
        // d'abord, dans chaque zone, ce qu'elle a de plus fort ; et pas le même record partout
        const lo = new Map(), hi = new Map(), pris = new Map(), rows = []; C.forEach(l => l.forEach(r => { lo.set(r.sorte, Math.min(lo.get(r.sorte) ?? Infinity, r.v)); hi.set(r.sorte, Math.max(hi.get(r.sorte) ?? -Infinity, r.v)); }));
        const force = r => (r.v - lo.get(r.sorte) + 1) / (hi.get(r.sorte) - lo.get(r.sorte) + 1) - (r.sorte === 'nom' || r.sorte === 'prenom' ? .25 : 0);
        [...C].sort((x, y) => x[1].size - y[1].size || (x[0].name < y[0].name ? -1 : 1)).forEach(([z, l]) => { const L = [...l.values()].sort((x, y) => force(y) - .3 * (pris.get(y.sorte) || 0) - force(x) + .3 * (pris.get(x.sorte) || 0) || (x.sorte < y.sorte ? -1 : 1)); pris.set(L[0].sorte, (pris.get(L[0].sorte) || 0) + 1); L.slice(0, 8).forEach(({titre, chiffre, detail, acte}) => rows.push({zone: N(z), titre, chiffre, detail, acte})); });
        cadreSur(o, b, [...C.keys()]); const P = {...o, title: i18n('Les records de la famille'), quel: ''}; delete P.choix; return {...spec, rows, o: P};
    }

    /* ═════════ Dans l'éditeur : cadrer à la souris, et toucher une zone ═════════ */
    const invite = () => !!(document.body?.classList?.contains?.('is-kiosk') || root.LCNDA_GUEST || document.documentElement?.classList?.contains?.('base-readonly'));
    /** une petite zone pas encore dessinée (une commune sans mot, sur la carte de tout le pays) : celle qui est sous le doigt */
    const auPoint = (F, x, y) => { if (F.base === F.plein || !GC.zoneAt) return null; const [lo, la] = F.pr.inv(x, y), z = Number.isFinite(lo) && Number.isFinite(la) ? GC.zoneAt(F.plein, lo, la) : null; return z ? {z, cle: cleZone(z), rings: []} : null; };
    /** la carte du dessin affiché, en pixels, et le point touché */
    function sousLeDoigt(prev, api, e) {
        const spec = api.spec(), vb = prev.querySelector('svg')?.viewBox?.baseVal, hit = prev.querySelector('[data-geo-hit]'); if (!vb?.width || !hit) return null; const F = fondDe(spec, vb.width - 32); if (F.wait) return null;
        const r = hit.getBoundingClientRect(), x = (e.clientX - r.left) / Math.max(1, r.width) * F.W, y = (e.clientY - r.top) / Math.max(1, r.height) * F.H; return {F, x, y, q: F.zones.find(z => !z.dehors && K.dedans(z.rings, x, y)) || F.zones.find(z => !z.dehors && z.cle === e.target.closest('[data-cm-z]')?.dataset.cmZ) || auPoint(F, x, y)};
    }
    const ligneDe = (F, L, q, more = () => true) => L.findIndex(r => r && more(r) && F.trouve(str(r.zone, 120)).z === q.z);
    /** le diagramme a changé : le dessin se refait, et le tableau aussi s'il est ouvert */
    const refais = (prev, api) => { const d = prev.closest?.('.h-dg-dlg'), t = d?.querySelector('[data-dg-tab="data"].is-active'), p = d?.querySelector('.h-dg-pane'), y = p?.scrollTop || 0; api.changed(); if (t) { t.click(); p.scrollTop = y; } };
    const aCote = (prev, s) => prev.parentElement?.querySelector(':scope > ' + s);
    /** l'allure du formulaire et du pinceau : une feuille construite (permise par la CSP), une seule fois */
    let habille = false; function habits() {
        if (habille) return; habille = true;
        try { const f = new CSSStyleSheet(); f.replaceSync(`.cm-saisie{display:flex;flex-wrap:wrap;align-items:end;gap:8px 12px;margin:12px 4px 6px 0;padding:10px 12px;border:2px solid var(--ink,#111);background:var(--card-bg,var(--white,#fff));box-shadow:4px 4px 0 var(--blue-bright,#055dff);font-size:13px}
.cm-saisie>b{flex:1 0 100%;font-size:15px}.cm-saisie label{display:grid;gap:3px;flex:1 1 170px;min-width:0;margin:0}.cm-saisie label input:not([type=checkbox]){width:100%;min-width:0;box-sizing:border-box}.cm-saisie label.is-ok{display:flex;flex:0 0 auto;align-items:center;gap:6px;padding-bottom:8px}.cm-saisie .button{flex:0 0 auto;margin:0}
.cm-pinceau{display:flex;flex-wrap:wrap;align-items:center;gap:6px;max-width:none;margin:0 0 10px;font-size:13px}.cm-pinceau select{max-width:100%;min-width:0}.cm-astuce{margin:0 0 8px}`); document.adoptedStyleSheets = [...document.adoptedStyleSheets, f]; } catch (_) {}
    }
    /** le petit formulaire sous l'aperçu : la zone touchée et ses cases */
    function formulaire(prev, api, q, champs, valide) {
        habits(); const f = document.createElement('form'); f.className = 'cm-saisie'; f.innerHTML = `<b>${esc(nomZ(q.z))}</b> ${champs.map(([k, l, v, t]) => `<label${t === 'check' ? ' class="is-ok"' : ''}>${esc(l)} <input ${t === 'check' ? `type="checkbox"${v ? ' checked' : ''}` : `type="text" value="${esc(v)}"`} name="${k}" autocomplete="off"></label>`).join(' ')} <button class="button small">${esc(i18n('Écrire sur la carte'))}</button> <button type="button" class="button small secondary" data-cm-non>${esc(i18n('Fermer'))}</button>`;
        aCote(prev, '.cm-saisie')?.remove(); (prev.nextElementSibling?.classList.contains('dgm-src') ? prev.nextElementSibling : prev).after(f); // sous la ligne « Source du fond de carte »
         const i = f.querySelector('input'); i?.focus(); i?.select?.();
        f.addEventListener('submit', e => { e.preventDefault(); const v = {}; champs.forEach(([k, , , t]) => { const c = f.elements.namedItem(k); v[k] = t === 'check' ? c.checked : c.value.trim(); }); f.remove(); valide(v); }); f.querySelector('[data-cm-non]').addEventListener('click', () => f.remove());
    }
    const TOUCHE = {
        cmunmot: (prev, api, d) => { const s = api.spec(), L = s.rows = Array.isArray(s.rows) ? s.rows : [], i = ligneDe(d.F, L, d.q); formulaire(prev, api, d.q, [['mot', i18n('Mot'), L[i]?.mot || ''], ['groupe', i18n('Groupe de couleur'), L[i]?.groupe || '']], v => { if (i >= 0) Object.assign(L[i], v); else L.push({zone: nommeur(s, d.F.plein)(d.q.z), ...v}); refais(prev, api); }); },
        cmparler: (prev, api, d) => { const s = api.spec(), L = s.rows = Array.isArray(s.rows) ? s.rows : [], ob = str(s.o?.objet, 90) || str(L[0]?.objet, 90), i = ligneDe(d.F, L, d.q, r => str(r.objet, 90) === ob); formulaire(prev, api, d.q, [['mot', i18n('On dit'), L[i]?.mot || ''], ['qui', i18n('Qui l’a dit, et quand'), L[i]?.qui || ''], ['ok', i18n('Confirmé'), OUI.test(str(L[i]?.ok)), 'check']], v => { v.ok = v.ok ? i18n('oui') : ''; if (i >= 0) Object.assign(L[i], v); else L.push({objet: ob, zone: nommeur(s, d.F.plein)(d.q.z), ...v}); refais(prev, api); }); },
        cmrecords: (prev, api, d) => { const s = api.spec(), n = (Array.isArray(s.rows) ? s.rows : []).filter(r => r && F1(d, r)).length; if (n > 1) { const c = {...(s.o?.choix || {})}; c[d.q.cle] = ((Number(c[d.q.cle]) || 0) + 1) % n; api.set({choix: c}); } },
        cmcontre: (prev, api, d) => { const o = api.spec().o || {}; if (!o.vue || o.vue === 'rideau') api.set({rideau: Math.round(clamp(d.x / d.F.W * 100, 0, 100))}); },
        cmmamie: (prev, api, d) => { const s = api.spec(), n = Number(prev._cmPinceau ?? -1), L = Array.isArray(s.rows) ? s.rows : []; if (n < 0 || s.o?.qui === '*' || !d.q) return; const vue = str(L[n]?.vue ?? L.find(r => r)?.vue, 60), sans = r => String(r.zones ?? '').split(/[,;\n]+/).map(t => t.trim()).filter(t => t && d.F.trouve(t).z !== d.q.z); L.forEach((r, i) => { if (r && str(r.vue, 60) === vue) r.zones = [...sans(r), ...(i === n ? [nommeur(s, d.F.plein)(d.q.z)] : [])].join(', '); }); refais(prev, api); },
    };
    const F1 = (d, r) => (str(r.chiffre) || str(r.titre)) && d.F.trouve(str(r.zone, 120)).z === d.q.z;
    /** 🖌 la France vue par Mamie : le pinceau, au-dessus de l'aperçu */
    function pinceau(prev, api) {
        let b = aCote(prev, '.cm-pinceau'); const s = api.spec(), on = s.kind === 'cmmamie' && s.o?.qui !== '*' && !invite(); if (!on) { b?.remove(); return; }
        const L = (Array.isArray(s.rows) ? s.rows : []), vues = [...new Set(L.map(r => str(r?.vue, 60)))], vue = vues.includes(str(s.o?.qui, 60)) ? str(s.o?.qui, 60) : vues[0], l = L.map((r, i) => [i, r]).filter(([, r]) => r && str(r.vue, 60) === vue);
        if (!b) { habits(); b = document.createElement('label'); b.className = 'cm-pinceau ui-hint'; b.innerHTML = `🖌 <span></span> <select></select>`; prev.before(b); b.querySelector('select').addEventListener('change', e => { prev._cmPinceau = Number(e.target.value); }); }
        b.querySelector('span').textContent = i18n('Choisis une grande zone, puis touche les départements à lui donner :'); const sel = b.querySelector('select'), v = l.some(([i]) => i === prev._cmPinceau) ? prev._cmPinceau : -1; prev._cmPinceau = v;
        sel.innerHTML = `<option value="-1">${esc(i18n('(aucune : je regarde)'))}</option>` + l.map(([i, r], k) => `<option value="${i}"${i === v ? ' selected' : ''}>${esc(str(r.mot, 60) || i18n('Grande zone {n}', {n: String(k + 1)}))}</option>`).join('');
    }
    /** autour de l'aperçu : une phrase d'aide, le pinceau, le petit formulaire. Une autre sorte est choisie : tout s'en va, et ses boutons de cadrage reviennent */
    const ASTUCE = {cmunmot: '👆 Touche une zone de la carte pour y écrire un mot.', cmparler: '👆 Touche une zone de la carte pour écrire ce qu’on y dit.', cmrecords: '👆 Touche une plaque pour voir un autre record de sa zone.', cmcontre: '👆 Touche la carte : le rideau vient là.'};
    function autour(prev) {
        const s = prev._cmApi?.spec?.(), k = s?.kind, mien = !!DESSINS[k], villes = aCote(prev, '.dgm-bar')?.querySelector('[data-dgm="villes"]'); if (villes) villes.hidden = mien; // les villes ne s'écrivent pas sur ces cartes
        if (k !== 'cmunmot' && k !== 'cmparler') aCote(prev, '.cm-saisie')?.remove(); if (k !== 'cmmamie') aCote(prev, '.cm-pinceau')?.remove();
        let a = aCote(prev, '.cm-astuce'); const t = mien && !invite() && ASTUCE[k] && !(k === 'cmcontre' && s.o?.vue && s.o.vue !== 'rideau') ? i18n(ASTUCE[k]) : ''; if (!t) { a?.remove(); return; }
        if (!a) { habits(); a = document.createElement('small'); a.className = 'cm-astuce ui-hint'; prev.before(a); } if (a.textContent !== t) a.textContent = t;
    }
    function apres(prev, api) {
        GC.afterDraw(prev, api); prev._cmApi = api; pinceau(prev, api); autour(prev); if (prev._cmClic) return; prev._cmClic = true;
        try { new MutationObserver(() => autour(prev)).observe(prev, {childList: true}); } catch (_) {}
        prev.addEventListener('click', e => { const a = prev._cmApi, t = a && TOUCHE[a.spec()?.kind]; if (!t || invite() || prev._dgmBox || !e.target.closest?.('[data-geo-map]')) return; const d = sousLeDoigt(prev, a, e); if (d && (d.q || a.spec().kind === 'cmcontre')) t(prev, a, d); });
    }
    /** une seule carte dans le dessin : elle se cadre à la souris dans l'éditeur (molette, glisser, tracer un cadre), comme les autres cartes de l'app */
    const enCarte = fn => GC.remember((spec, W, fs) => { const out = fn(spec, W, fs), F = out?.F; if (!F) return out; delete out.F; const uid = idOf(spec, 'geo') + Math.round(W); out.svg = `<g data-geo-map="${uid}">${out.svg}</g>`; out.geo = {uid, pr: Object.assign(Object.create(F.pr), {view: F.vue0}), w: F.W, h: F.H}; return out; });

    const DESSINS = {cmunmot: [cmunmot, deUnMot], cmmamie: [cmmamie, deMamie], cmseule: [cmseule, deSeule], cmparler: [cmparler, deParler], cmrecords: [cmrecords, deRecords], cmcontre: [cmcontre, deContre]};
    Object.keys(DESSINS).forEach(k => { const [f, from] = DESSINS[k]; DESSINS[k] = {render: enCarte(f), from, afterDraw: apres}; });

    DEF.pret = true; DEF.outils = {fondDe, dessine, surZones, union, limites, allureDe, couleurN, formeDe};
    TD.fill('cartes-mots-a', DESSINS);
})();
