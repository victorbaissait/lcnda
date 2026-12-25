/* LCNDA — 🔵 Carte à pastilles : le dessin sur les cartes de l'app, et « Partir des données » (chargé à la demande, groupe pastilles).
 * Le calcul : app-pastilles-core.js ; la déclaration : heritage-diagram-pastilles-def.js ; le serveur : lib/diagram_pastilles.php.
 * Les contours, le cadrage et la projection sont ceux de la carte colorée (ext.diagramCartes). Essai : tests/test-diagrammes-pastilles.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis, ext = root.LCNDA_EXT, TD = ext?.diagramTard, GC = ext?.diagramCartes, CP = root.LCNDA_PASTILLES; if (!TD || !GC || !CP) return;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const A = () => root.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[’']/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();
    const liste = v => String(v ?? '').split(/[;\n]/).map(x => x.trim()).filter(Boolean);
    const num = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : 0; const n = parseFloat(String(v ?? '').replace(/[\s  %]/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const hex = (c, d) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? String(c) : d);
    const COULEURS = () => ext.diagramRender.KINDS.pastilles.couleurs;
    const NB = n => CP.nf(n);

    /** ce que compte un rond : [au singulier, au pluriel] */
    function mots(o) {
        const M = {personnes: [T('personne'), T('personnes')], voix: [T('voix', {ctx: 'votes'}), T('voix', {ctx: 'votes'})], actes: [T('acte'), T('actes')], maisons: [T('maison'), T('maisons')]};
        const libre = String(o.motLibre || '').trim().slice(0, 30);
        return M[o.mot] || (o.mot === 'autre' && libre ? [libre.replace(/(?<=..)s$/, ''), libre] : [T('unité'), T('unités')]);
    }

    /* ═════════ Le tableau ═════════ */
    const rowsOf = spec => (Array.isArray(spec.rows) ? spec.rows : []).filter(r => r && typeof r === 'object').slice(0, 6000);
    /** les catégories = les colonnes de chiffres ; leur couleur, leur nom, « vide » (à trouver) */
    function categories(spec) {
        const o = spec.o || {}, rows = rowsOf(spec);
        let n = Array.isArray(spec.series) ? spec.series.length : 0;
        rows.slice(0, 300).forEach(r => Object.keys(r).forEach(k => { const m = /^s(\d{1,2})$/.exec(k); if (m && String(r[k]).trim() !== '') n = Math.max(n, Number(m[1]) + 1); }));
        n = Math.min(Math.max(n, 1), 16);
        const vides = new Set(liste(o.vides).map(fold));
        let cats = Array.from({length: n}, (_, j) => { const s = spec.series?.[j] || {}, nom = String(s.name || T('Série {num}', {num: j + 1})).slice(0, 60); return {k: 's' + j, n: nom, c: hex(s.color, COULEURS()[j % 10]), vide: vides.has(fold(nom)) ? 1 : 0}; });
        const ordre = liste(o.ordreCats).map(fold);
        if (ordre.length) { const rang = c => { const i = ordre.indexOf(fold(c.n)); return i < 0 ? 99 : i; }; cats = [...cats].sort((a, b) => rang(a) - rang(b)); }
        return cats;
    }

    /* ═════════ Les zones de la carte ═════════ */
    /** le fond (et celui des départements quand on cadre sur l'un d'eux) */
    function fonds(o) {
        if (GC.mapOf(o) === 'pays') GC.paysIndex().catch(() => {});
        const view = GC.viewOf(o), M = GC.MAPS[GC.mapOf(o)], ids = [GC.baseIdOf(o, view)];
        if (M.zoneBase && (o.frame === 'zone' || GC.levelOf(o)[0] === 'com')) ids.push(M.zoneBase);
        if (/^fr-(departements|regions)/.test(ids[0]) && !o.frame && o.insets !== false) ids.push('fr-outre-mer');
        return ids;
    }
    /** le centre d'un lieu écrit : une zone de la carte, sinon une commune, sinon « latitude, longitude » */
    function centre(spec, base, texte) {
        const s = String(texte || '').trim(); if (!s) return null;
        const m = /^(-?\d+(?:[.,]\d+)?)\s*[,; ]\s*(-?\d+(?:[.,]\d+)?)$/.exec(s); if (m) return [num(m[2]), num(m[1])];
        const z = GC.matchZone(base, s) || GC.zoneOfRow?.(spec, base, s)?.z; if (z) return z.label;
        const com = GC.mapOf(spec.o || {}) === 'fr' ? GC.loaded('fr-communes') : null, c = com && GC.matchZone(com, s);
        return c ? c.label : null;
    }
    const km = (a, b) => { const R = Math.PI / 180, x = (a[0] - b[0]) * R * Math.cos((a[1] + b[1]) / 2 * R), y = (a[1] - b[1]) * R; return Math.hypot(x, y) * 6371; };
    const zonesDe = (base, noms) => noms.map(x => GC.matchZone(base, x)).filter(Boolean);
    const court = (base, z) => (/^([0-9]{2,3}|2[AB])$/i.test(String(z.id)) || /^[A-Z]{2}$/.test(String(z.id)) ? String(z.id) : z.name.length > 10 ? z.name.slice(0, 4) + '.' : z.name);
    /** les zones dans la partie de la carte montrée */
    function dansLeCadre(spec, base) {
        const o = spec.o || {}, M = GC.MAPS[GC.mapOf(o)], view = GC.viewOf(o);
        const zb = M.zoneBase ? GC.loaded(M.zoneBase) : null, fz = o.frame === 'zone' && zb ? GC.matchZone(zb, o.frameZone) : null;
        return base.zones.filter(z => {
            if (z.old) return false;
            if (z.outre) return GC.mapOf(o) === 'fr' && !o.frame && o.insets !== false;
            if (fz && z.parent === fz.id) return true;
            if (fz && z.parent) return false;
            return !o.frame || (z.label[0] >= view[0] && z.label[0] <= view[2] && z.label[1] >= view[1] && z.label[1] <= view[3]);
        });
    }
    /** les contours projetés (mille unités de large), arrondis au même pas pour que deux voisines gardent le même trait ; l'outre-mer en rang sous la métropole */
    const DOM = {971: 'Guadeloupe', 972: 'Martinique', 973: 'Guyane', 974: 'La Réunion', 975: 'Saint-Pierre-et-Miquelon', 976: 'Mayotte'}, DOM_REG = {'01': '971', '02': '972', '03': '973', '04': '974', '06': '976'};
    const domDe = z => (/^97\d/.exec(z.id) || /^97\d/.exec(z.parent) || [DOM_REG[z.id] || String(z.id)])[0];
    function projeter(spec, Z, W) {
        const o = spec.o || {}, view = GC.viewOf(o), pr = GC.fitProj(GC.projZones(o, view), view, 1000, 1400, true), jump = 550;
        const q = v => Math.round(v * 2) / 2;
        const net = pts => { const l = []; pts.forEach(p => { const a = [q(p[0]), q(p[1])], d = l[l.length - 1]; if (!d || d[0] !== a[0] || d[1] !== a[1]) l.push(a); }); if (l.length > 2 && l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1]) l.pop(); return l.length > 2 ? l : null; };
        const anneau = r => {
            if (pr.cut) { const pcs = pr.cut(r); if (pcs) return pcs.map(a => { const l = []; for (let i = 0; i < a.length; i += 2) if (Number.isFinite(a[i]) && Number.isFinite(a[i + 1])) l.push([a[i], a[i + 1]]); return net(l); }).filter(Boolean); }
            const l = []; let off = 0, plo = NaN;
            for (let i = 0; i < r.length; i += 2) {
                if (r[i] - plo > 180) off -= 360; else if (r[i] - plo < -180) off += 360; plo = r[i];
                const [x, y] = pr.p(r[i] + off, r[i + 1]); if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
                if (l.length && Math.abs(x - l[l.length - 1][0]) > jump) return [];
                l.push([x, y]);
            }
            const n = net(l); return n ? [n] : [];
        };
        const aire = r => Math.abs(r.reduce((s, p, i) => { const b = r[(i + 1) % r.length]; return s + p[0] * b[1] - b[0] * p[1]; }, 0)) / 2;
        const out = [], outre = [];
        Z.forEach(z => {
            if (z.outre) { outre.push(z); return; }
            let P = []; z.polys.forEach(poly => { const ext0 = anneau(poly[0]); if (!ext0.length) return; const trous = poly.slice(1).flatMap(anneau); ext0.forEach(e => P.push([e, ...trous.splice(0)])); });
            if (!P.length) return;
            const A0 = P.map(p => aire(p[0])), max = Math.max(...A0); P = P.filter((p, i) => A0[i] >= Math.min(max, 2.5));
            P.sort((a, b) => aire(b[0]) - aire(a[0]));
            out.push({z, p: P});
        });
        let x0 = Infinity, y1 = -Infinity, x1 = -Infinity, y0 = Infinity;
        out.forEach(e => e.p.forEach(p => p[0].forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })));
        if (!out.length) { x0 = 0; x1 = 1000; y0 = 0; y1 = 0; }
        /* l'outre-mer : une vignette par département, toutes ses îles à la même échelle (les îlots trop petits pour se voir sont laissés) */
        const G = new Map(), noms = []; outre.forEach(z => { const k = domDe(z); (G.get(k) || G.set(k, []).get(k)).push(z); });
        const fin = GC.loaded('fr-outre-mer'), L = [...G].sort((a, b) => (a[0] < b[0] ? -1 : 1)), cote = Math.min(W < 620 ? 186 : 130, Math.max(60, (x1 - x0) / Math.max(5, L.length) - 14)), xg = x0, pas = L.length > 1 ? Math.max(cote + 14, Math.min(cote * 1.75, (x1 - x0 - cote) / (L.length - 1))) : 0;
        L.forEach(([k, zs], i) => {
            const seul = zs.length === 1 && (zs[0].id === k || DOM_REG[zs[0].id] === k), lat = Math.cos((zs[0].label[1] || 0) * Math.PI / 180);
            const Q = zs.map(z => ({z, p: ((seul && fin?.zones.find(q => q.id === k)) || z).polys.map(poly => poly.map(r => { const l = []; for (let j = 0; j < r.length; j += 2) l.push([r[j] * lat, -r[j + 1]]); return l; })).sort((a, b) => aire(b[0]) - aire(a[0]))}));
            const max = Math.max(...Q.map(q => aire(q.p[0][0]))); Q.forEach(q => { q.p = q.p.filter((p, n) => !n || aire(p[0]) >= max * .002); });
            const tous = Q.flatMap(q => q.p.flatMap(p => p[0])), bx = Math.min(...tous.map(p => p[0])), by = Math.min(...tous.map(p => p[1])), w = Math.max(...tous.map(p => p[0])) - bx, h = Math.max(...tous.map(p => p[1])) - by, s = cote / Math.max(w, h, 1e-6), X = xg + i * pas;
            Q.forEach(q => { const p = q.p.map(poly => poly.map(r => net(r.map(a => [X + (a[0] - bx) * s + (cote - w * s) / 2, y1 + 24 + (a[1] - by) * s + (cote - h * s) / 2])))).filter(poly => poly[0]).map(poly => poly.filter(Boolean)); if (p.length) out.push({z: q.z, p}); });
            noms.push({x: X + cote / 2, y: y1 + 24 + cote, w: Math.max(pas, cote + 14), t: DOM[k] || zs[0].name, zs, seul}); x1 = Math.max(x1, X + cote);
        });
        if (L.length) y1 += 24 + cote;
        out.forEach(e => e.p.forEach(p => p.forEach(a => a.forEach(pt => { pt[0] -= x0; pt[1] -= y0; })))); noms.forEach(n => { n.x -= x0; n.y -= y0; });
        return {W: Math.max(1, x1 - x0), H: Math.max(1, y1 - y0), z: out, noms};
    }

    /** tout ce que la carte montre : les zones retenues, leurs chiffres, les noms introuvables */
    function preparer(spec, base) {
        const o = spec.o || {}, cats = categories(spec), valeurs = new Map(), lignes = new Map(), inconnus = [];
        rowsOf(spec).forEach(r => {
            const nom = String(r.label ?? r.zone ?? '').trim(); if (!nom) return;
            const z = GC.matchZone(base, nom) || GC.zoneOfRow?.(spec, base, nom)?.z || ['Canton de ', 'Canton d’'].map(p => GC.matchZone(base, p + nom)).find(Boolean);
            if (!z) { inconnus.push(nom); return; }
            const v = valeurs.get(z) || {}; cats.forEach(c => { const n = num(r[c.k]); if (n > 0) v[c.k] = (v[c.k] || 0) + n; }); valeurs.set(z, v);
            if (!lignes.has(z)) lignes.set(z, nom);
        });
        let Z = dansLeCadre(spec, base);
        const aChiffre = z => Object.keys(valeurs.get(z) || {}).length > 0, hors = [...valeurs.keys()].filter(z => aChiffre(z) && !Z.includes(z)).length;
        let choisies = null, alerte = '';
        if (o.quelles === 'chiffres') Z = Z.filter(aChiffre);
        else if (o.quelles === 'autour' && String(o.lieu || '').trim()) {
            const c = centre(spec, base, o.lieu), d = clamp(num(o.km) || 50, 1, 20000);
            if (!c) alerte = T('« {lieu} » : lieu pas trouvé sur cette carte.', {lieu: o.lieu});
            else Z = Z.filter(z => km(c, z.label) <= d || (c[0] >= z.bbox[0] && c[0] <= z.bbox[2] && c[1] >= z.bbox[1] && c[1] <= z.bbox[3] && z.polys.some(p => dansAnneau(c, p[0]))));
        } else if (o.quelles === 'choix') {
            const S = new Set(zonesDe(base, liste(o.zonesSel)));
            if (o.choisir) choisies = new Set([...S].map(z => z.id)); else if (S.size) Z = Z.filter(z => S.has(z));
        }
        return {cats, valeurs, lignes, inconnus, Z, hors, choisies, alerte};
    }
    const dansAnneau = ([x, y], r) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > y) !== (r[j + 1] > y) && x < (r[j] - r[i]) * (y - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };

    /* ═════════ Le dessin ═════════ */
    function reglages(spec, extra) {
        const o = spec.o || {};
        return {...CP.DEPART, couleurs: {}, pos: {}, taille: clamp(num(o.taille) || 1, .6, 2), rang: {lignes: 'lignes', colonnes: 'colonnes', triangle: 'triangle', rond: 'rond', demi: 'demi', ligne: 'ligne'}[o.rang] || 'grille',
            parRang: clamp(Math.round(num(o.parRang)), 0, 30), ordre: o.ordre === 'nombre' ? 'nombre' : 'legende', jeton: String(o.jeton || 'rond'), trait: clamp(num(o.contour) || 2.4, .8, 4),
            part: o.compte === 'parts' ? [10, 20, 50, 100].find(x => x === num(o.part)) || 20 : 0, unite: o.compte === 'parts' ? 0 : Math.max(0, Math.round(num(o.unite))), reste: o.reste === 'entame' ? 'entame' : 'arrondi',
            chiffres: o.chiffres === 'aucun' ? false : o.chiffres === 'part' || o.chiffres === 'tous' ? o.chiffres : true, loupe: o.loupe === 'non' ? 'non' : o.loupe === 'moi' ? 'moi' : 'auto',
            noms: o.noms === 'non' ? 'non' : o.noms === 'chiffres' ? 'chiffres' : 'oui', fond: ['pale', 'blanc', 'total', 'main'].includes(o.fond) ? o.fond : 'majorite',
            ombre: o.sansOmbre ? 0 : 7, cOmbre: hex(o.ombreC, '#055dff'), limites: hex(o.traitC, ''), dispo: o.dispo === 'liste' || o.dispo === 'carte' ? o.dispo : 'auto', maxZones: clamp(Math.round(num(o.maxZones)) || 150, 5, 150),
            initiales: null, dedans: o.initiales ? '1' : '', ...extra};
    }
    /** des lignes de texte qui tiennent dans la largeur */
    function phrases(l, W, fs, y) {
        let svg = '';
        l.filter(Boolean).forEach(t => {
            let cur = '';
            const pose = () => { svg += `<text x="2" y="${Math.round(y + fs)}" font-size="${fs}" fill="#4b4b4b">${esc(cur)}</text>`; y += fs * 1.35; };
            String(t).split(' ').forEach(m => { const essai = cur ? cur + ' ' + m : m; if (cur && CP.larg(essai, fs) > W - 4) { pose(); cur = m; } else cur = essai; });
            if (cur) pose();
            y += 3;
        });
        return {svg, y};
    }
    const message = (W, t) => { const p = phrases([t], W, 14, 16); return {h: p.y + 16, svg: p.svg, legend: [], desc: t}; };

    function dessin(spec, W) {
        const o = spec.o || {}, ids = fonds(o);
        if (o.quelles === 'autour' && GC.mapOf(o) === 'fr' && String(o.lieu || '').trim() && !GC.loaded(ids[0])?.index?.has(fold(o.lieu))) ids.push('fr-communes');
        const attente = GC.needBases(spec, W, ids); if (attente) return attente;
        const base = GC.loaded(ids[0]), P = preparer(spec, base);
        if (P.Z.length > 4000) return message(W, T('Cette carte a {n} zones, c’est trop : choisis une partie de la carte, ou « Autour d’un lieu ».', {n: NB(P.Z.length)}));
        const T0 = projeter(spec, P.Z, W);
        if (!T0.z.length) return message(W, P.alerte || T('Aucune zone à montrer : élargis la partie de la carte ou le nombre de kilomètres.'));
        // une clé à part pour chaque zone : certains découpages (anciens cantons) donnent le même code à plusieurs zones
        const noms = new Map(), clef = new Map(), prises = new Set();
        T0.z.forEach(({z}) => { let k = String(z.id), n = 1; while (prises.has(k)) k = `${z.id}~${++n}`; prises.add(k); clef.set(z, k); });
        const geo = {W: T0.W, H: T0.H, noms: T0.noms.map(n => ({...n, zs: null, l: n.zs.map(z => clef.get(z))})), z: T0.z.map(({z, p}) => { const nom = z.name; noms.set(clef.get(z), nom); return {i: clef.get(z), n: o.courts ? court(base, z) : nom, nom, p}; })};
        const D = {cats: P.cats, z: Object.fromEntries(T0.z.map(({z}) => [clef.get(z), P.valeurs.get(z) || {}]))};
        const zDe = new Map(T0.z.map(({z}) => [clef.get(z), z])), rang = new Map([...P.valeurs.keys()].map((z, i) => [clef.get(z), i])), total = Math.max(1, P.valeurs.size);
        const avance = o.avance === undefined || o.avance === '' ? 1 : clamp(num(o.avance), 0, 1);
        const cle = new Map(); geo.z.forEach(z => cle.set(z.n, z.i));
        const caches = avance < 1 ? new Set(T0.z.filter(({z}) => (rang.get(clef.get(z)) ?? 0) >= Math.round(avance * total)).map(({z}) => clef.get(z))) : null;
        const main = {}; if (o.fond === 'main') liste(o.couleursZ).forEach(x => { const [a, b] = x.split('='), z = a && GC.matchZone(base, a.trim()); if (z && hex(String(b || '').trim(), '')) main[clef.get(z)] = String(b).trim(); });
        const somme = v => P.cats.reduce((s, c) => s + (v[c.k] || 0), 0);
        const [un, des] = mots(o), combien = n => `${NB(n)} ${n >= 2 ? des : un}`;
        const bulle = z => {
            const v = D.z[z.i] || {}, t = somme(v), zz = zDe.get(z.i), ecrit = P.lignes.get(zz), n = o.pcIds?.[ecrit];
            const detail = P.cats.filter(c => v[c.k]).map(c => `${c.n} : ${NB(v[c.k])} (${Math.round(v[c.k] / (t || 1) * 100)} %)`).join(' · ');
            return `data-bl="1" data-bl-t="${esc(z.nom)}" data-bl-v="${Math.round(t * 100) / 100}" data-bl-vt="${esc(combien(t))}" data-bl-note="${esc(detail)}"${n && n[0] === t ? ` data-bl-ids="${esc(String(n[1]).slice(0, 6000))}"` : ''}`;
        };
        const pc = (k, nom, inner, more = '') => {
            const i = k.indexOf(':'), role = k.slice(0, i), qui = k.slice(i + 1), cache = caches && ['paquet', 'liste', 'trait'].includes(role) && caches.has(cle.get(qui));
            return TD.pc(k, nom, inner, `${more}${cache ? ' visibility="hidden"' : ''}`.trim());
        };
        const opt = reglages(spec, {pc, bl: bulle, choisies: P.choisies && new Set(T0.z.filter(({z}) => P.choisies.has(z.id)).map(({z}) => clef.get(z))), couleurs: main, motLoupe: T('La loupe'), loupeZ: zonesDe(base, liste(o.loupeZ)).map(z => clef.get(z))});
        if (opt.dedans) opt.initiales = (z, i, c) => (P.cats.find(x => x.k === c)?.n || '').replace(/^(Côté|Liste (du|de la|des)) /, '').slice(0, 1).toUpperCase();
        const R = CP.carte(geo, D, opt, W);
        const fs = W < 500 ? 12 : 13, notes = [];
        if (R.total) notes.push(R.part ? T('Chaque zone a {n} ronds : 1 rond = {p} % des {mot}.', {n: R.part, p: CP.nf(100 / R.part), mot: des})
            : R.unite > 1 && o.reste !== 'entame' ? T('1 rond = {n} (nombre arrondi).', {n: combien(R.unite)}) : T('1 rond = {n}.', {n: combien(R.unite)}));
        else notes.push(T('Aucun chiffre pour ces zones : remplis le tableau.'));
        if (R.liste) notes.push(T('Il y a trop de zones pour la largeur : les ronds sont dans la liste sous la carte.'));
        if (R.coupees) notes.push(T('La liste montre les {n} zones les plus fortes ; autres zones non montrées : {m}.', {n: 300, m: NB(R.coupees)}));
        if (R.loupe?.length) notes.push(T('La loupe montre : {zones}.', {zones: R.loupe.flat().slice(0, 12).map(i => noms.get(i)).join(', ') + (R.loupe.flat().length > 12 ? '…' : '')}));
        if (P.hors) notes.push(T('Zones avec un chiffre hors de la partie montrée : {n}.', {n: P.hors}));
        if (P.inconnus.length) notes.push(T('Pas trouvé sur cette carte : {noms}.', {noms: P.inconnus.slice(0, 8).join(', ') + (P.inconnus.length > 8 ? '…' : '')}));
        if (P.alerte) notes.push(P.alerte);
        if (o.source) notes.push(T('Source : {source}', {source: String(o.source).slice(0, 300)}));
        notes.push(base.attr || '');
        const p = phrases(notes, W, fs, R.h + 6);
        const totaux = P.cats.map(c => ({c, n: T0.z.reduce((s, {z}) => s + (P.valeurs.get(z)?.[c.k] || 0), 0)}));
        return {h: Math.ceil(p.y + 2), svg: `<g data-pa-unite="${R.unite}" data-pa-part="${R.part}">${R.svg}</g>${TD.pc('note:source', T('La phrase et la source'), p.svg)}`,
            legend: totaux.map(({c, n}) => ({label: `${c.n} · ${NB(n)}`, color: c.vide ? '#ffffff' : c.c})), desc: T('Carte à pastilles : {a}.', {a: notes[0]}), res: R};
    }

    /* ═════════ 📊 Partir des données ═════════ */
    const SOURCES = [['branch', 'Mes ancêtres par branche (mes 4 grands-parents)'], ['century', 'Mes personnes par siècle'], ['surname', 'Mes personnes par nom de famille'], ['trade', 'Mes personnes par famille de métiers'],
        ['acts', 'Mes actes : trouvés, à vérifier, à trouver'], ['vote', '🗳 Une élection d’autrefois']];
    const get = (params) => A().api('diagram_pastilles', params);
    const charger = async o => { await Promise.all(fonds(o).map(id => GC.load(id))); return GC.loaded(fonds(o)[0]); };
    /** chaque fiche comptée dans la zone de son lieu */
    async function deMonArbre(spec, what) {
        const d = await get({what}), o = spec.o || {}, base = await charger(o);
        if (base.parentBase) await GC.load(base.parentBase).catch(() => {});
        const lieux = new Map(d.places.map(p => [p.id, p])), zones = new Map(), parLieu = new Map(); let perdus = 0;
        d.items.forEach(([lieu, k, id]) => {
            if (!parLieu.has(lieu)) parLieu.set(lieu, lieux.has(lieu) ? GC.zoneOfPlace(base, lieux.get(lieu)) : null);
            const z = parLieu.get(lieu); if (!z) { perdus++; return; }
            let e = zones.get(z); if (!e) zones.set(z, e = {by: {}, ids: new Set(), n: 0});
            e.by[k] = (e.by[k] || 0) + 1; e.n++; if (e.ids.size < 300) e.ids.add(id);
        });
        if (!zones.size) throw new Error(T('Rien à montrer : aucun lieu de ton arbre ne tombe sur cette carte.'));
        const pcIds = {};
        const rows = [...zones].sort((a, b) => b[1].n - a[1].n).map(([z, e]) => { const label = base.dupNames?.has(fold(z.name)) ? `${z.name} (${z.id})` : z.name; pcIds[label] = [e.n, [...e.ids].join(',')]; return {label, ...Object.fromEntries(d.cats.map((c, i) => ['s' + i, e.by[c.k] || 0]))}; });
        const titre = {branch: 'Nos ancêtres, branche par branche', century: 'Nos personnes, siècle par siècle', surname: 'Nos noms de famille', trade: 'Les métiers de la famille', acts: 'Nos actes : trouvés, à vérifier, à trouver'}[what];
        return {...spec, rows, series: d.cats.map(c => ({name: T(c.n), color: c.c})), o: {...o, title: T(titre), pcIds, source: '', vides: what === 'acts' ? T('À trouver') : '', compte: '', unite: '', chiffres: '', mot: what === 'acts' ? 'actes' : 'personnes'},
            resume: {zones: zones.size, perdus: perdus + d.sans}};
    }
    /** une élection d'autrefois, additionnée par zone */
    async function election(spec, id, count) {
        const o = spec.o || {}, base = await charger(o), lv = GC.levelOf(o)[0], france = GC.mapOf(o) === 'fr';
        if (!france) throw new Error(T('Les élections d’autrefois sont en France : choisis la carte de France.'));
        const simple = lv === 'dep' || lv === 'reg';
        let deps = '';
        if (!simple) { await GC.load('fr-departements'); const zb = GC.loaded('fr-departements'); if (o.frame === 'zone') deps = GC.matchZone(zb, o.frameZone)?.id || ''; else if (o.frame) { const v = GC.viewOf(o); deps = zb.zones.filter(z => z.bbox[2] >= v[0] && z.bbox[0] <= v[2] && z.bbox[3] >= v[1] && z.bbox[1] <= v[3]).map(z => z.id).join(','); } }
        const d = await get({what: 'vote', election: String(id), count, by: simple ? 'dep' : 'com', deps});
        const sommes = new Map();
        const ajoute = (z, l) => { if (!z) return; const v = sommes.get(z) || l.map(() => 0); l.forEach((n, i) => { v[i] += n; }); sommes.set(z, v); };
        const point = (x, y) => base.zones.find(z => x >= z.bbox[0] && x <= z.bbox[2] && y >= z.bbox[1] && y <= z.bbox[3] && z.polys.some(p => dansAnneau([x, y], p[0])));
        if (lv === 'dep') Object.entries(d.rows).forEach(([code, l]) => ajoute(GC.matchZone(base, code), l));
        else {
            await GC.load(lv === 'reg' ? 'fr-departements' : 'fr-communes');
            const src = GC.loaded(lv === 'reg' ? 'fr-departements' : 'fr-communes'), memo = new Map();
            Object.entries(d.rows).forEach(([code, l]) => { const c = src.index.get(fold(code)); if (!c) return; if (lv === 'com') { ajoute(c, l); return; } if (!memo.has(c)) memo.set(c, point(c.label[0], c.label[1])); ajoute(memo.get(c), l); });
        }
        if (!sommes.size) throw new Error(T('Cette élection n’a pas de chiffres pour cette partie de la carte.'));
        const rows = [...sommes].map(([z, l]) => ({label: base.communes || base.dupNames?.has(fold(z.name)) ? `${z.name} (${z.id})` : z.name, ...Object.fromEntries(l.map((n, i) => ['s' + i, n]))}));
        return {...spec, rows, series: d.cats.map(c => ({name: c.n, color: c.c})), o: {...o, title: d.label, source: d.source, compte: 'parts', part: o.part || '20', chiffres: 'part', vides: '', ordreCats: '', mot: 'voix', pcIds: undefined}, resume: {zones: sommes.size, perdus: 0}};
    }

    const fromApp = {
        html: () => `<div class="h-dg-app" data-pa-app><h4>${esc(T('📊 Partir des données'))}</h4>
            <p class="muted">${esc(T('Remplace le tableau par ce qui est pris dans ta base, compté dans les zones de la carte choisie (onglet Réglages). Jamais un vivant ni une fiche confidentielle.'))}</p>
            ${SOURCES.map(([k, l], i) => `<label class="checkbox-line"><input type="radio" name="pa-src" value="${k}" ${i ? '' : 'checked'}> ${esc(T(l))}</label>`).join('')}
            <div data-pa-vote hidden></div>
            <p><button type="button" class="button small" data-pa-go>${esc(T('Prendre ces chiffres'))}</button></p><p data-pa-msg role="status"></p></div>`,
        bind: (pane, api) => {
            const box = pane.querySelector('[data-pa-app]'); if (!box) return;
            const msg = t => { box.querySelector('[data-pa-msg]').textContent = t; }, zone = box.querySelector('[data-pa-vote]');
            const vote = async () => {
                zone.hidden = false; zone.innerHTML = `<p>${esc(T('Lecture…'))}</p>`;
                try {
                    const d = await get({what: 'elections'});
                    if (!d.installed) {
                        zone.innerHTML = `<p>${esc(T('Les données des élections ne sont pas encore sur ton ordinateur. Elles se prennent une fois, dans les réglages.'))}</p><button type="button" class="button small secondary" data-pa-regler>${esc(T('Ouvrir la page des élections'))}</button>`;
                        zone.querySelector('[data-pa-regler]').addEventListener('click', () => { const st = A().state; if (!st) return; pane.closest('dialog')?.close(); st.maintenanceTab = 'elections'; A().persistUiState?.(); A().setModule?.('maintenance'); });
                        return;
                    }
                    zone.innerHTML = `<label>${esc(T('Quelle élection ?'))}<select data-pa-el>${d.list.map(e => `<option value="${e.id}">${esc(e.label)}</option>`).join('')}</select></label>
                        <label class="checkbox-line"><input type="radio" name="pa-count" value="family" checked> ${esc(T('Compter par familles (gauche, centre, droite…)'))}</label><label class="checkbox-line"><input type="radio" name="pa-count" value="label"> ${esc(T('Compter par étiquettes (chaque liste ou candidat)'))}</label>`;
                } catch (e) { zone.innerHTML = ''; msg(e.message); }
            };
            box.querySelectorAll('[name="pa-src"]').forEach(r => r.addEventListener('change', () => { msg(''); if (r.value === 'vote') vote(); else zone.hidden = true; }));
            box.querySelector('[data-pa-go]').addEventListener('click', async e => {
                const b = e.currentTarget, what = box.querySelector('[name="pa-src"]:checked')?.value, el = box.querySelector('[data-pa-el]');
                if (what === 'vote' && !el) return;
                b.disabled = true; msg(T('Lecture…'));
                try {
                    const s = what === 'vote' ? await election(api.spec(), el.value, box.querySelector('[name="pa-count"]:checked')?.value) : await deMonArbre(api.spec(), what);
                    const r = s.resume; delete s.resume;
                    A().toast?.(r.perdus ? T('Zones remplies : {n}. Sans place sur cette carte : {p}.', {n: r.zones, p: r.perdus}) : T('Zones remplies : {n}.', {n: r.zones}));
                    api.apply(s);
                } catch (err) { msg(err.message || String(err)); } finally { b.disabled = false; }
                return undefined;
            });
        },
    };

    /* ═════════ Choisir des zones en touchant la carte ═════════ */
    function afterDraw(prev, api) {
        const spec = api.spec(), o = spec.o || {}, champ = o.quelles === 'choix' && o.choisir ? 'zonesSel' : o.loupe === 'moi' && o.choisirLoupe ? 'loupeZ' : '';
        prev._paChamp = champ; prev._paApi = api;
        // sur un téléphone, l'aperçu est redessiné à sa largeur (au lieu de 900 rétréci) : les noms restent lisibles
        const svg = prev.querySelector('svg'), large = Math.floor(svg?.getBoundingClientRect().width || 0);
        if (svg && (root.innerWidth || 9999) < 700 && large > 200 && large < 620 && svg.viewBox?.baseVal?.width > large + 40 && !prev.querySelector('[data-geo-wait]')) svg.outerHTML = ext.diagramRender.svg(spec, large);
        if (prev._paBranche) return;
        prev._paBranche = true;
        prev.addEventListener('click', e => {
            const champ = prev._paChamp, el = champ && e.target.closest?.('[data-pcz], [data-bl-t]'); if (!el) return;
            const o = prev._paApi.spec().o || {}, base = GC.loaded(fonds(o)[0]); if (!base) return;
            const z = el.dataset.pcz ? base.zones.find(x => x.id === el.dataset.pcz.split('~')[0]) : GC.matchZone(base, el.dataset.blT); if (!z) return;
            e.preventDefault(); e.stopPropagation();
            const l = liste(o[champ]), i = l.findIndex(x => GC.matchZone(base, x) === z);
            if (i >= 0) l.splice(i, 1); else l.push(GC.matchZone(base, z.name) === z ? z.name : z.id);
            prev._paApi.set({[champ]: l.join('; ')});
        }, true);
    }

    TD.fill('pastilles', {pastilles: {
        render: GC.remember((spec, W) => { const r = dessin(spec, W); if (r.res) delete r.res; return r; }),
        resolve: async spec => { const o = spec?.o || {}; if (GC.mapOf(o) === 'pays') await GC.paysIndex().catch(() => {}); await charger(o).catch(() => {}); if (o.quelles === 'autour' && GC.mapOf(o) === 'fr') await GC.load('fr-communes').catch(() => {}); return spec; },
        fromApp, afterDraw,
    }});
    ext.diagramPastilles = {dessin, preparer, categories, projeter, deMonArbre, election, fromApp};
})();
