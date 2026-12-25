/**
 * 🌳 Arbre décoratif (heritage-vector-tree.js) — ajouts v2b, branchés par ext.decorTreeV2b :
 *  69 ⏳ arbre en sablier : les ancêtres au-dessus, la personne au milieu, les descendants en dessous ;
 *     les vivants : « Personne vivante » (règle de l'app), sauf « Montrer aussi les vivants » (jamais en kiosque) ;
 *  70 ⟲ surligner l'implexe : l'arbre est lu avec ses cases de renvoi, les ancêtres présents plusieurs fois sont entourés ;
 *  71 🎨 couleurs selon un critère : métier, lieu de naissance, siècle, nom de famille, les quatre grands-parents
 *     (en plus de côté paternel / maternel, hommes / femmes, génération, qui existaient déjà), avec leur légende ;
 *  72 ⚭ le mariage écrit sur le lien du couple (année, lieu) — lib/outils_v2b.php ;
 *  73 les noms des générations : « Arrière-grands-parents », « Trisaïeuls »… (les numéros existaient déjà) ;
 *  74 ▦ un QR code vers l'arbre en ligne (ext.qr) ;
 *  75 🧩 imprimer en plusieurs feuilles (ext.tiledPrint) ; 📐 « Améliorer dans l'atelier de mise en page ».
 * Textes : assets/i18n/src/outils-v2b.tsv. Essai : tests/test-outils-v2b.js
 */
(() => {
    'use strict';
    const ndName = (p, legacy, o) => (globalThis.LCNDA_NOMS_DATES?.nameOr ? globalThis.LCNDA_NOMS_DATES.nameOr(p, legacy, o) : legacy); // ✍️ Noms et dates : sans réglage, le nom comme avant
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (...a) => A()?.toast?.(...a);
    const n2 = v => Math.round((Number(v) || 0) * 100) / 100;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const kiosk = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || A()?.state?.kiosk); // mode consultation / invité du réseau (lecture seule)
    const I = () => ext.decorTreeInternals || {};
    const VI = () => ext.vectorInternals || {};
    let seq = 0; const uid = () => 'v2t' + Date.now().toString(36) + (++seq).toString(36);
    const PALS = {vive: ['#2f6fdf', '#d9534f', '#2e9d5b', '#e08a1e', '#8a4fd0', '#1aa3a3', '#c2185b', '#7a6243', '#5b8c00'], douce: ['#a9cdee', '#f4b2c2', '#b9dfb0', '#f6d49a', '#cdb8ec', '#a6e0dd', '#f1b7d0', '#d8c7ae', '#d4e6a5']};
    const OTHER = '#c9c9c9';
    const CRIT = [['job', 'Métier'], ['place', 'Lieu de naissance'], ['century', 'Siècle de naissance'], ['surname', 'Nom de famille'], ['quarter', 'Les quatre grands-parents (quartiers)']];

    /* ═════ 71 couleurs selon un critère ═════ */
    const yearOf = p => { const y = Number(p?.birth_year) || Number(String(p?.birth_date || '').match(/\b(1[0-9]{3}|20[0-9]{2})\b/)?.[1]) || 0; return y; };
    function keyFor(crit, p, s) {
        if (!p) return '';
        if (crit === 'job') return String(p.occupation || '').trim().split(/[,;(]/)[0].trim().toLocaleLowerCase('fr-FR');
        if (crit === 'place') return String(p.birth_place || '').split(',')[0].trim();
        if (crit === 'century') { const y = yearOf(p); return y ? `${Math.floor((y - 1) / 100) + 1}` : ''; }
        if (crit === 'surname') return String(p.last_name || '').trim().toLocaleUpperCase('fr-FR');
        if (crit === 'quarter') { const g = Math.floor(Math.log2(s)); if (g < 2) return ''; return String(s >> (g - 2)); }
        return '';
    }
    const roman = n => { const R = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let o = ''; R.forEach(([v, r]) => { while (n >= v) { o += r; n -= v; } }); return o; };
    function labelFor(crit, k, people) {
        if (crit === 'century') return T('{s}ᵉ siècle', {s: roman(Number(k))});
        if (crit === 'quarter') { const p = people.get(Number(k)), nm = p && !(people._hideLiving && maybeLiving(p)) && Number(p.is_private) !== 1 ? ndName(p, `${String(p.first_name || '').trim()} ${String(p.last_name || '').trim().toLocaleUpperCase('fr-FR')}`.trim(), {caps: true}) : ''; return [T('Grand-père paternel'), T('Grand-mère paternelle'), T('Grand-père maternel'), T('Grand-mère maternelle')][Number(k) - 4] + (nm ? ` (${nm})` : ''); }
        if (crit === 'job') return k.charAt(0).toLocaleUpperCase('fr-FR') + k.slice(1);
        return k;
    }
    function prepare(people, o, Th) {
        if (!CRIT.some(c => c[0] === o.colors)) { delete o._v2b; return; }
        const count = new Map(); people.forEach((p, s) => { if (s === 1) return; const k = keyFor(o.colors, p, s); if (k) count.set(k, (count.get(k) || 0) + 1); });
        const pal = o.v2bPalette === 'style' && Th ? [...Th.pat, ...Th.mat, ...(Th.leaf || [])].filter((c, i, a) => a.indexOf(c) === i) : PALS[o.v2bPalette] || PALS.vive;
        const top = [...count.entries()].sort((a, b) => (o.colors === 'century' || o.colors === 'quarter' ? Number(a[0]) - Number(b[0]) : b[1] - a[1])).slice(0, pal.length).map(x => x[0]);
        const map = new Map(top.map((k, i) => [k, pal[i % pal.length]]));
        o._v2b = {crit: o.colors, map, legend: [...top.map(k => [labelFor(o.colors, k, people), map.get(k)]), ...(count.size > top.length ? [[T('Autres'), OTHER]] : [])], people};
    }
    // vivant ou peut-être vivant (la règle de l'app, cl_hidden_people) : « vivant », ou ni décès ni naissance de plus de 100 ans
    const maybeLiving = p => !!p && (p.living_status === 'living' || (p.living_status !== 'deceased' && !p.death_date && !Number(p.death_year) && !(yearOf(p) && yearOf(p) <= new Date().getFullYear() - 100)));
    function fill(s, p, o) { const X = o?._v2b; if (!X || !p) return null; const k = keyFor(X.crit, p, s); return k ? (X.map.get(k) || OTHER) : OTHER; }

    /* ═════ outils de dessin ═════ */
    const groupsOf = doc => { const L = (doc.objs || []).find(l => l.layer && (l.name === 'Ancêtres' || l.name === 'Descendants')); return L?.children || []; };
    const bySosaName = doc => { const m = new Map(); (doc.objs || []).forEach(l => (l.layer ? l.children || [] : []).forEach(g => { const k = /^(\d+)\. /.exec(String(g.name || '')); if (g.type === 'group' && k && !m.has(Number(k[1]))) m.set(Number(k[1]), g); })); return m; };
    const shapeOf = g => (g.children || []).find(c => ['rect', 'path', 'svgpath', 'ellipse'].includes(c.type));
    const bx = o => { try { return VI().box ? VI().box(o) : {x: o.x, y: o.y, w: o.w, h: o.h}; } catch (_) { return {x: o.x || 0, y: o.y || 0, w: o.w || 0, h: o.h || 0}; } };
    const layer = (name, children) => ({id: uid(), type: 'group', layer: true, name, children});
    const unitOf = doc => Math.min(doc.w, doc.h) / 1000;

    /* 73 les noms des générations */
    const GEN_NAMES = ['', 'Parents', 'Grands-parents', 'Arrière-grands-parents', 'Trisaïeuls', 'Quadrisaïeuls', 'Quintisaïeuls', 'Sextisaïeuls', 'Septisaïeuls', 'Octisaïeuls', 'Nonisaïeuls', 'Décisaïeuls'];
    const genName = (g, style) => { const nm = GEN_NAMES[g] ? T(GEN_NAMES[g]) : T('{n}ᵉ génération', {n: g + 1}); return style === 'both' ? `${nm} · ${T('{n}ᵉ gén.', {n: g + 1})}` : nm; };
    // le numéro de la génération d'après le nom du texte (« Génération 3 », « Parents », « 5ᵉ génération »…, selon la forme)
    const genOfName = nm => { nm = String(nm || ''); const m = /Génération (\d+)/.exec(nm) || /^(\d+)ᵉ gén/.exec(nm); return m ? Number(m[1]) - 1 : ({'Parents': 1, 'Grands-parents': 2, 'Arrière-grands-parents': 3}[nm] || 0); };
    function renameGenerations(doc, style) {
        if (!style || style === 'num') return 0; let n = 0;
        (doc.objs || []).filter(l => l.layer && l.name === 'Générations').forEach(l => (l.children || []).forEach(t => { const g = genOfName(t.name); if (t.type === 'text' && g > 0) { t.text = genName(g, style); n++; } }));
        return n;
    }

    /* 74 ▦ QR code */
    function qrObj(url, x, y, size, ink = '#111111') {
        const Q = ext.qr; if (!Q?.encode) return null; const q = Q.encode(url), k = size / (q.size + 2); let d = '';
        q.modules.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${n2((c + 1) * k)} ${n2((r + 1) * k)}h${n2(k)}v${n2(k)}h${n2(-k)}z`; }));
        return {id: uid(), type: 'group', name: T('QR code'), children: [{id: uid(), type: 'rect', name: T('Fond du QR code'), x: n2(x), y: n2(y), w: n2(size), h: n2(size), fill: '#ffffff', stroke: 'none', sw: 0}, {id: uid(), type: 'svgpath', name: T('QR code'), d: d.replace(/M([\d.]+) ([\d.]+)/g, (m, a, b) => `M${n2(+a + x)} ${n2(+b + y)}`), fill: ink, stroke: 'none', sw: 0}]};
    }
    const urlOk = u => /^https?:\/\/[^\s<>"']{3,}$/i.test(String(u || '').trim()) && new TextEncoder().encode(String(u).trim()).length <= Math.min(200, typeof ext.qr?.maxBytes === 'function' ? ext.qr.maxBytes() : 200);

    /** après le dessin : implexe, légende des couleurs, mariages, noms des générations, QR code */
    async function post(doc, {people, o, T: Th}) {
        const u = unitOf(doc), ink = Th?.ink || '#111', extra = [], groups = bySosaName(doc);
        // 70 ⟲ implexe
        if (o.implexe && people) {
            const where = new Map(); people.forEach((p, s) => { if (p?.id) where.set(p.id, [...(where.get(p.id) || []), s]); });
            const dup = [...where.entries()].filter(([, ss]) => ss.length > 1); let marked = 0;
            dup.forEach(([, ss]) => ss.forEach(s => { const g = groups.get(s), sh = g && shapeOf(g); if (!sh) return; sh.stroke = '#d4145a'; sh.sw = n2(Math.max(2, (Number(sh.sw) || 1) * 2.4)); sh.dash = 'dash'; marked++;
                const b = bx(sh), others = ss.filter(x => x !== s).slice(0, 3).join(', ');
                g.children.push({id: uid(), type: 'text', name: T('Implexe'), text: `⟲ ${others}`, x: n2(b.x + b.w - 2 * u), y: n2(b.y + Math.min(b.h * .22, 16 * u) + 2 * u), size: n2(clamp(Math.min(b.h, b.w) * .14, 5 * u, 16 * u)), font: 'Arial', align: 'end', bold: true, fill: '#d4145a', halo: '#ffffff', sw: 0}); }));
            if (dup.length) extra.push({id: uid(), type: 'text', name: T('Implexe'), text: T('⟲ Implexe : {n} ancêtre(s) présents plusieurs fois (cases entourées ; le numéro renvoie à l’autre case)', {n: dup.length}), x: n2(doc.w * .04), y: n2(doc.h - doc.h * .02 - 4 * u), size: n2(13 * u * 1.2), font: Th?.font || 'Georgia', fill: '#d4145a', sw: 0});
            o._implexe = {persons: dup.length, boxes: marked};
        }
        // 71 la légende des couleurs
        const X = o._v2b;
        if (X?.legend?.length) { const s = 12 * u * 1.3, x0 = doc.w * .03, y0 = doc.h * .03 + 4 * u, kids = [{id: uid(), type: 'text', name: T('Titre de la légende'), text: T(CRIT.find(c => c[0] === X.crit)?.[1] || 'Couleurs'), x: n2(x0), y: n2(y0 + s), size: n2(s * 1.1), bold: true, font: Th?.font || 'Georgia', fill: ink, sw: 0}];
            X.legend.forEach(([l, c], i) => { const y = y0 + s * 1.6 + i * s * 1.45; kids.push({id: uid(), type: 'rect', name: l, x: n2(x0), y: n2(y), w: n2(s), h: n2(s), fill: c, stroke: ink, sw: n2(.6 * u)}, {id: uid(), type: 'text', name: l, text: String(l).slice(0, 50), x: n2(x0 + s * 1.5), y: n2(y + s * .85), size: n2(s * .9), font: Th?.font || 'Georgia', fill: ink, sw: 0}); });
            doc.objs.push(layer(T('Légende des couleurs'), kids)); }
        // 72 ⚭ mariages sur le lien du couple
        if (o.marriage && people) {
            const ids = [...people.values()].filter(p => p?.id).map(p => p.id); let couples = [];
            try { couples = ids.length ? ((await A().api('v2b_marriages', {ids: ids.slice(0, 500).join(',')})).couples || []) : []; } catch (_) { couples = []; }
            const byPair = new Map(couples.map(c => [`${Math.min(c.a, c.b)}-${Math.max(c.a, c.b)}`, c])), kids = [];
            people.forEach((p, s) => { if (s % 2 || s < 2 || !p) return; const q = people.get(s + 1); if (!q) return; if (o._hideLiving && (maybeLiving(p) || maybeLiving(q))) return; const c = byPair.get(`${Math.min(p.id, q.id)}-${Math.max(p.id, q.id)}`); if (!c) return;
                const ga = groups.get(s), gb = groups.get(s + 1), sa = ga && shapeOf(ga), sb = gb && shapeOf(gb); if (!sa || !sb) return;
                const a = bx(sa), b = bx(sb), cx = (a.x + a.w / 2 + b.x + b.w / 2) / 2, cy = (a.y + a.h / 2 + b.y + b.h / 2) / 2, size = clamp(Math.min(a.h, a.w, b.h, b.w) * .16, 4 * u, 14 * u);
                const txt = o.marrWhat === 'year' ? (c.year || '') : o.marrWhat === 'full' ? [c.date || c.year, c.place].filter(Boolean).join(', ') : [c.year, c.place].filter(Boolean).join(', ');
                if (!txt) return; kids.push({id: uid(), type: 'text', name: T('Mariage'), text: `⚭ ${txt}`.slice(0, 80), x: n2(cx), y: n2(cy + size * .35), size: n2(size), font: Th?.font || 'Georgia', align: 'middle', italic: true, fill: ink, halo: Th?.paper || '#ffffff', sw: 0}); });
            if (kids.length) doc.objs.push(layer(T('Mariages'), kids));
            o._marriages = kids.length;
        }
        // 73 les noms des générations
        if (o.genLabels) renameGenerations(doc, o.genStyle);
        // 74 ▦ QR code
        if (o.qr && urlOk(o.qrUrl)) { const size = Math.min(doc.w, doc.h) * .11, m = Math.min(doc.w, doc.h) * .04, q = qrObj(String(o.qrUrl).trim(), doc.w - size - m, doc.h - size - m - 14 * u, size, ink === '#e9d9a6' || ink === '#eef3ff' ? '#111111' : ink);
            if (q) { q.children.push({id: uid(), type: 'text', name: T('Légende du QR code'), text: T('L’arbre en ligne'), x: n2(doc.w - m - size / 2), y: n2(doc.h - m - 2 * u), size: n2(11 * u * 1.2), font: Th?.font || 'Georgia', align: 'middle', fill: ink, sw: 0}); extra.push(q); } }
        if (extra.length) doc.objs.push(layer(T('Repères', {ctx: 'markers'}), extra));
        return doc;
    }

    /* ═════ 69 ⏳ le sablier ═════ */
    async function hourglass(o) {
        const D = I(); if (!D.themeOf || !D.linesOf) throw new Error(T('L’arbre décoratif n’est pas chargé.'));
        const Th = D.themeOf(o.theme), fmt = D.formats().find(f => f[0] === o.format) || D.formats().find(f => f[0] === 'a3'), land = o.orient !== 'port';
        const W = land ? fmt[3] : fmt[2], H = land ? fmt[2] : fmt[3], band = (o.title || o.subtitle) ? Math.min(W, H) * .1 : 0, u = Math.min(W, H) / 1000;
        const up = clamp((Number(o.gens) || 4) - 1, 1, 4), down = clamp(Number(o.hgDown) || 2, 1, 4), living = !!o.hgLiving && !kiosk();
        const [ra, rd] = await Promise.all([A().api('tree', {id: o.person, mode: 'ancestors', depth: up, places: 1, ...(o.implexe ? {repeats: 1} : {})}), A().api('tree', {id: o.person, mode: 'descendants', depth: down, places: 1})]);
        if (!ra.tree) throw new Error(T('Aucune ascendance pour cette personne.'));
        const people = D.bySosa(ra.tree); people._hideLiving = !living; prepare(people, o, Th);
        const hide = p => p && !living && maybeLiving(p), ok = p => p && Number(p.is_private) !== 1;
        const linesOf = (p, s) => (hide(p) ? [T('Personne vivante')] : D.linesOf(p, o, s));
        const m = Math.min(W, H) * .05, top = o.titlePos === 'top' ? band : 0, bottom = o.titlePos === 'bottom' ? band : 0, x0 = m, w = W - 2 * m, rows = up + 1 + down, rowH = (H - 2 * m - top - bottom) / rows, y0 = m + top;
        const groups = [], links = [], sw = n2(Math.max(.6, 1.4 * u)), lab = o.genLabels ? w * .09 : 0;
        const box = (cx, row, bw) => { const bh = rowH * .62; return {x: cx - bw / 2, y: y0 + row * rowH + (rowH - bh) / 2, w: bw, h: bh}; };
        const card = (b, p, s, name, fillC) => { const kids = [{id: uid(), type: 'rect', name: 'Case', x: n2(b.x), y: n2(b.y), w: n2(b.w), h: n2(b.h), r: n2(Math.min(b.w, b.h) * .12), fill: fillC, stroke: Th.ink, sw}];
            const L = p ? linesOf(p, s) : ['?'], {lines, size} = D.fitLines(L, b.w * .88, b.h * .8, Th, (s === 1 ? 30 : 22) * u * 1.5, 4 * u);
            if (lines.length) kids.push(D.textObj(lines, b.x + b.w / 2, b.y + b.h / 2, size, 0, p ? D.ink(fillC, Th) : Th.ink, Th));
            groups.push({id: uid(), type: 'group', name, children: kids}); };
        const elbow = (ax, ay, bx2, by) => { const my = (ay + by) / 2; links.push({id: uid(), type: 'svgpath', name: T('Lien'), d: `M${n2(ax)} ${n2(ay)}V${n2(my)}H${n2(bx2)}V${n2(by)}`, fill: 'none', stroke: Th.ink, sw}); };
        // les ancêtres (rangées 0 … up − 1), la personne (rangée up)
        const pos = new Map();
        for (let g = up; g >= 0; g--) { const n = 2 ** g, slot = (w - lab) / n;
            for (let i = 0; i < n; i++) { const s = n + i, p = people.get(s); if (!p && (!o.empty || g === 0)) continue; if (p && !ok(p)) continue;
                const b = box(x0 + lab + slot * (i + .5), up - g, Math.min(slot * .9, w * .24)); pos.set(s, b);
                const fillC = !p ? Th.empty : s === 1 ? Th.center : (fill(s, p, o) || (((s >> Math.max(0, g - 1)) === 2) ? Th.pat : Th.mat)[(g + s) % 2]);
                card(b, p, s, p ? `${s}. ${hide(p) ? T('Personne vivante') : A().personName ? A().personName(p) : `${p.first_name || ''} ${p.last_name || ''}`}` : `${s}. ${T('(à trouver)')}`, fillC); } }
        pos.forEach((b, s) => { if (s < 2) return; const c = pos.get(s >> 1); if (c) elbow(c.x + c.w / 2, c.y, b.x + b.w / 2, b.y + b.h); });
        // les descendants : chaque enfant sous son parent, la place selon le nombre de feuilles
        const kidsOf = nd => (nd?.children || []).filter(c => ok(c.person));
        const leaves = nd => { const k = kidsOf(nd); return k.length ? k.reduce((a, c) => a + leaves(c), 0) : 1; };
        let shown = 0; const MAXD = 60;
        const place = (nd, d, xa, xb, parentB) => { const k = kidsOf(nd), tot = k.reduce((a, c) => a + leaves(c), 0) || 1; let x = xa;
            k.forEach((c, i) => { if (shown >= MAXD) return; const span = (xb - xa) * leaves(c) / tot, b = box(x + span / 2, up + d, Math.min(span * .9, w * .22)); shown++;
                const p = c.person, fillC = fill(0, p, o) || [Th.pat[0], Th.mat[0], Th.pat[1], Th.mat[1]][i % 4];
                card(b, p, 0, hide(p) ? T('Personne vivante') : (A().personName ? A().personName(p) : `${p.first_name || ''} ${p.last_name || ''}`), fillC);
                elbow(parentB.x + parentB.w / 2, parentB.y + parentB.h, b.x + b.w / 2, b.y);
                if (d < down) place(c, d + 1, x, x + span, b); x += span; }); };
        const root = pos.get(1); if (rd.tree && root) place(rd.tree, 1, x0 + lab, x0 + w, root);
        // les noms des rangées
        const labels = []; if (o.genLabels) { const fs = Math.min(13 * u * 1.4, rowH * .16);
            for (let r = 0; r < rows; r++) { const g = up - r; const text = g > 0 ? genName(g, o.genStyle === 'num' ? 'names' : o.genStyle) : g === 0 ? T('Personne au centre') : g === -1 ? T('Enfants') : g === -2 ? T('Petits-enfants') : g === -3 ? T('Arrière-petits-enfants') : T('{n}ᵉ génération de descendants', {n: -g});
                labels.push({id: uid(), type: 'text', name: `Génération ${g + 1}`, text, x: n2(x0), y: n2(y0 + r * rowH + rowH / 2 + fs / 3), size: n2(fs), font: Th.font, italic: true, fill: Th.ink, sw: 0}); } }
        const d = D.decor(o, Th, W, H, band);
        const objs = [layer('Cadre et ornements', d.frame), layer('Liens', links), layer('Ancêtres', groups), ...(labels.length ? [layer('Générations', labels)] : []), layer('Titre', d.titles)];
        const doc = {w: W, h: H, bg: Th.paper, grid: 0, snap: false, kind: 'tree', objs, count: groups.length};
        await post(doc, {people, o: {...o, genLabels: false, _hideLiving: !living}, T: Th});
        if (shown >= MAXD) toast(T('Beaucoup de descendants : seuls les {n} premiers sont dessinés.', {n: MAXD}));
        return doc;
    }

    /* ═════ la fenêtre de l'arbre : choix en plus, 🧩 et 📐 ═════ */
    function optionsHtml(saved = {}) {
        const v = (k, d) => saved[k] ?? d, chk = (n, l, on) => `<label class="checkbox-line"><input type="checkbox" name="${n}" ${on ? 'checked' : ''}> ${esc(T(l))}</label>`;
        const sel = (n, list, cur) => `<select name="${n}">${list.map(([k, l]) => `<option value="${esc(k)}" ${String(cur) === String(k) ? 'selected' : ''}>${esc(T(l))}</option>`).join('')}</select>`;
        return `<fieldset class="h-dt-checks v2b-dt"><legend>${esc(T('Plus de choix'))}</legend>
            <div class="v2b-dt-grid"><label class="v2b-f"><span>${esc(T('Teintes des couleurs par critère'))}</span>${sel('v2bPalette', [['vive', 'Vives'], ['douce', 'Douces'], ['style', 'Celles du style']], v('v2bPalette', 'vive'))}</label>
            <label class="v2b-f"><span>${esc(T('Écrire les générations'))}</span>${sel('genStyle', [['num', 'Parents, Grands-parents, 4ᵉ gén. (comme avant)'], ['names', 'Arrière-grands-parents, Trisaïeuls…'], ['both', 'Les deux']], v('genStyle', 'num'))}</label></div>
            <div class="v2b-row">${chk('implexe', 'Surligner l’implexe (un même ancêtre par plusieurs chemins)', v('implexe', false))}${chk('marriage', 'Le mariage sur le lien du couple', v('marriage', false))}</div>
            <label class="v2b-f" data-v2b-marr><span>${esc(T('Pour le mariage, écrire'))}</span>${sel('marrWhat', [['year', 'l’année'], ['yearplace', 'l’année et le lieu'], ['full', 'la date complète et le lieu']], v('marrWhat', 'yearplace'))}</label>
            <div class="v2b-row">${chk('qr', 'Un QR code vers l’arbre en ligne', v('qr', false))}</div>
            <label class="v2b-f" data-v2b-qr><span>${esc(T('Adresse de l’arbre en ligne'))}</span><input name="qrUrl" maxlength="200" value="${esc(v('qrUrl', ''))}" placeholder="https://…"></label>
            <div class="v2b-dt-hg" data-v2b-hg><label class="v2b-f"><span>${esc(T('Générations de descendants (sablier)'))}</span>${sel('hgDown', [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']], v('hgDown', '2'))}</label>
            ${kiosk() ? `<p class="muted small">${esc(T('Les personnes vivantes sont masquées, selon les règles de l’app.'))}</p>` : chk('hgLiving', 'Montrer aussi les vivants (arbre imprimé pour la famille)', v('hgLiving', false))}</div></fieldset>`;
    }
    function read(f) {
        const g = n => f.querySelector(`[name=${n}]`), c = n => !!g(n)?.checked;
        const qrUrl = String(g('qrUrl')?.value || '').trim().slice(0, 200);
        if (c('qr') && !urlOk(qrUrl)) toast(T('Adresse du QR code à vérifier (https://…, 200 caractères au plus) : pas de QR code.'), 'error');
        return {v2bPalette: g('v2bPalette')?.value || 'vive', genStyle: g('genStyle')?.value || 'num', implexe: c('implexe'), marriage: c('marriage'), marrWhat: g('marrWhat')?.value || 'yearplace', qr: c('qr'), qrUrl, hgDown: Number(g('hgDown')?.value) || 2, hgLiving: !kiosk() && c('hgLiving')};
    }
    function onOpen(dg, saved = {}, {read: readM, build} = {}) {
        const cs = dg.querySelector('select[name=colors]');
        if (cs && !cs.querySelector('[value=job]')) { const og = document.createElement('optgroup'); og.label = T('Selon un critère'); CRIT.forEach(([k, l]) => { const op = document.createElement('option'); op.value = k; op.textContent = T(l); og.appendChild(op); }); cs.appendChild(og); if (CRIT.some(c => c[0] === saved.colors)) cs.value = saved.colors; }
        const sync = () => { const sh = dg.querySelector('input[name=shape]')?.value; const hg = dg.querySelector('[data-v2b-hg]'); if (hg) hg.hidden = sh !== 'hourglass';
            const mq = dg.querySelector('[data-v2b-qr]'); if (mq) mq.hidden = !dg.querySelector('[name=qr]')?.checked; const mm = dg.querySelector('[data-v2b-marr]'); if (mm) mm.hidden = !dg.querySelector('[name=marriage]')?.checked; };
        dg.addEventListener('click', e => { if (e.target.closest('[data-dt-shape]')) setTimeout(sync, 0); });
        dg.addEventListener('change', sync); sync();
        const tools = dg.querySelector('.h-dt-tools');
        if (tools && !tools.querySelector('[data-v2b-dt]')) tools.insertAdjacentHTML('beforeend', `<button type="button" class="button small secondary" data-v2b-dt="tiles" title="${esc(T('A4 ou A3, avec recouvrement et repères de coupe'))}">🧩 ${esc(T('Imprimer en plusieurs feuilles'))}</button><button type="button" class="button small secondary" data-v2b-dt="layout" title="${esc(T('L’arbre en image dans une page, avec un titre et une légende à écrire'))}">📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button>`);
        dg.addEventListener('click', async e => { const b = e.target.closest('[data-v2b-dt]'); if (!b || !readM || !build) return; e.preventDefault();
            const o = readM(); if (!o) return; toast(T('Fabrication de l’arbre…'));
            try { const doc = await build(o); if (!doc.count) return toast(T('Aucun ancêtre trouvé.'), 'error'); delete doc.count; const title = o.title || T('Arbre de la famille');
                if (b.dataset.v2bDt === 'tiles') ext.tiledPrint?.open({doc, title}); else await ext.v2bToLayout?.doc(doc, title, o.subtitle || ''); }
            catch (err) { toast(err.message || String(err), 'error'); } });
    }
    ext.decorTreeV2b = {optionsHtml, read, onOpen, prepare, fill, post, hourglass, renameGenerations, genName, qrObj, keyFor, CRIT};

    if (!document.getElementById('v2b-dt-css')) { const st = document.createElement('style'); st.id = 'v2b-dt-css'; st.textContent = `
.v2b-dt{display:grid;gap:12px}.v2b-dt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px}.v2b-dt .v2b-f{display:grid;gap:4px;min-width:0}.v2b-dt .v2b-f>span{font-weight:600}
.v2b-dt .v2b-row{display:flex;flex-wrap:wrap;gap:6px 16px}.v2b-dt-hg{display:grid;gap:8px}.v2b-dt select,.v2b-dt input{max-width:100%}`; document.head.appendChild(st); }
})();
