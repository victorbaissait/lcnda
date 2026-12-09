/* 🎨 Design des arbres : les deux calques des vrais arbres de Graphiques (ascendants, descendants, sablier, comparaison).
 *  1. les liens en SVG : la forme (aussi ✎ ma forme de lien, 'custom' + shapeMk, et « Mes formes de liens », 'mine:<id>'), le trait, les flèches et pastilles, la couleur (ou celle du sexe du parent) et l'épaisseur du design,
 *     dessinés par la boîte à formes (LCNDA_EXT.treeDesignShapes.linksSvg) dans UN SVG sous les cases ; les liens CSS (.tree li::before…)
 *     sont alors cachés (classe gp-svg-links sur .tree) ;
 *  2. la bande des générations (layout.band) : une bande par rangée derrière l'arbre, nom (bandLabel : préréglages, ✎ mes propres
 *     noms, numérotation) et dessin (bandLook : couleurs, place de l'étiquette).
 * Les deux calques vivent DANS chaque .tree (div.gp-calques, premier enfant) : l'impression, l'export PNG / SVG et le grand format
 * à assembler les copient avec l'arbre. Les id des flèches, filtres et dégradés sont propres à chaque arbre (gpl<n>…).
 *
 * Repli sur les liens CSS d'avant : 🪶 aperçu allégé (gp-lite), plus de ~1 500 cases, boîte à formes absente, lien « Aucun »,
 * liens coudés d'avant avec un trait d'avant (plein, tirets, pointillé) sans « couleur du parent » (dessin CSS identique),
 * repères de solidité des preuves (lc-sol-on). L'éventail et les diagrammes spéciaux gardent leur propre dessin.
 * Un lien d'avant (coudé, droit, courbe, accolade) avec un trait d'avant passe par le même tracé (linkGeo) que l'aperçu :
 * l'équerre retombe exactement sur les liens CSS (milieu = haut du <li>, départ = centre du <ul> parent).
 *
 * Performances : une seule passe de mesure par dessin (toutes les lectures, puis toutes les écritures), 60 ms d'attente
 * entre deux demandes, un ResizeObserver par arbre (repli/dépli d'une branche, images, polices).
 *
 * API : window.LCNDA_EXT.treeLayers
 *   draw(root?)      → dessine tout de suite les calques des .tree[data-gp-kind] de root (par défaut #workspace)
 *   schedule(root?)  → la même chose, un peu plus tard (zoom, taille, design changé…)
 *   clear(tree)      → enlève les calques d'un arbre (les liens CSS reviennent)
 *   wanted(tree, d?) → {links, band, why} : ce qui serait dessiné et, sinon, pourquoi
 *   stats            → {draws, passes, trees, ms} (pour les essais)
 */
(() => {
    'use strict';
    const W = window;
    const ext = W.LCNDA_EXT = W.LCNDA_EXT || {};
    const t = (s, v) => (W.LCNDA_I18N ? W.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m))); // 🌐 docs/I18N.md
    const N = s => s;
    const SH = () => ext.treeDesignShapes || null;
    const TD = () => ext.treeDesign || null;
    const HEX = /^#[0-9a-f]{6}$/i;
    const MAX_CARDS = 1500;
    const SENT = '#010203'; // couleur « comme l'app » : remplacée par currentColor (le thème clair ou sombre, via --td-link-color)
    const OLD_SHAPES = ['elbow', 'straight', 'curve', 'bracket'];
    const OLD_STYLES = ['solid', 'dashed', 'dotted'];
    const DESC_WORDS = [N('Moi'), N('Enfants'), N('Petits-enfants'), N('Arrière-petits-enfants')];
    const stats = {draws: 0, passes: 0, trees: 0, ms: 0};
    const r1 = n => Math.round(n * 10) / 10;
    const css = s => String(s || '').replace(/[<>"]/g, '');
    let seq = 0, timer = 0, raf = 0, ro = null, hooked = null;
    const observed = new Set();

    const design = () => { try { const d = TD()?.current?.(); return d && typeof d === 'object' ? d : null; } catch (e) { console.error(e); return null; } };
    /** les liens ont-ils besoin du SVG ? (non : le dessin CSS d'avant est déjà exactement celui-là) */
    function linkNeedsSvg(L) {
        if (!L || !L.shape || L.shape === 'none') return false;
        const style = L.style || L.dash || 'solid';
        return !(L.shape === 'elbow' && OLD_STYLES.includes(style) && !L.bySex);
    }
    function wanted(tree, d = design()) {
        const sh = SH();
        if (!tree || !d) return {links: false, band: false, why: 'design'};
        if (!sh?.linksSvg || !sh.linkMeta) return {links: false, band: false, why: 'shapes'};
        if (tree.classList.contains('gp-lite') || tree.closest('.gp-lite')) return {links: false, band: false, why: 'lite'};
        const band = !!d.layout?.band?.on && !!sh.bandLook && !!sh.bandLabel;
        if (tree.getElementsByClassName('tree-card').length > MAX_CARDS) return {links: false, band, why: 'big'};
        if (tree.classList.contains('lc-sol-on')) return {links: false, band, why: 'proof'};
        const links = linkNeedsSvg(d.link);
        return {links, band, why: links ? '' : 'css'};
    }

    /* ── 1. une passe de lecture : les <li> (centre, haut), leur case (haut, bas), le <ul> des enfants (centre, haut) ── */
    const sexOfShell = shell => {
        const c = shell && shell.querySelector(':scope > .tree-person-unit > .tree-card');
        return !c ? '' : c.classList.contains('gender-male') ? 'male' : c.classList.contains('gender-female') ? 'female' : '';
    };
    /** l'année de naissance écrite sur la case (la première année lue), pour la règle des années */
    const yearOfShell = shell => { const c = shell && shell.querySelector('.tree-card:not(.tree-card-unknown)'), m = c && String(c.textContent || '').match(/(?:^|\D)(1[0-9]{3}|20[0-9]{2})(?!\d)/); return m ? Number(m[1]) : 0; };
    function measure(tree) {
        const T = tree.getBoundingClientRect(), w0 = tree.offsetWidth || 1, h0 = tree.offsetHeight || 1, k = T.width / w0 || 1;
        const X = x => (x - T.left) / k, Y = y => (y - T.top) / k;
        const nodes = [];
        const walk = (ul, depth, parent) => {
            for (const li of ul.children) {
                if (li.tagName !== 'LI' || li.hidden) continue;
                const shell = li.firstElementChild && li.firstElementChild.tagName !== 'UL' ? li.firstElementChild : null;
                const r = li.getBoundingClientRect(); if (!r.width && !r.height) continue;
                const s = shell ? shell.getBoundingClientRect() : r;
                const n = {depth, parent, cx: X(r.left + r.width / 2), liTop: Y(r.top), top: Y(s.top), bottom: Y(s.bottom), sex: sexOfShell(shell),
                    unk: !!(shell && shell.querySelector(':scope > .tree-card-unknown')), yr: yearOfShell(shell), ulCx: 0, ulTop: 0};
                nodes.push(n);
                const sub = li.lastElementChild && li.lastElementChild.tagName === 'UL' ? li.lastElementChild : null;
                if (sub && !sub.hidden) {
                    const u = sub.getBoundingClientRect();
                    if (u.width || u.height) { n.ulCx = X(u.left + u.width / 2); n.ulTop = Y(u.top); walk(sub, depth + 1, n); }
                }
            }
        };
        const root = Array.from(tree.children).find(x => x.tagName === 'UL');
        if (root) walk(root, 0, null);
        return {w: Math.ceil(Math.max(w0, tree.scrollWidth || 0)), h: Math.ceil(Math.max(h0, tree.scrollHeight || 0)), size: `${w0}x${h0}`, nodes};
    }

    /* ── 2. les liens ── */
    function linksHtml(m, d, kind) {
        const sh = SH(), L = d.link, LS = (() => { try { return TD()?.linkStyle?.() || null; } catch (_) { return null; } })();
        const w = Math.max(0, Math.min(20, Number(L.width) || 2)), h = w / 2;
        const groups = new Map(), seen = new Set(), bg = HEX.test(d.bg?.c1 || '') ? d.bg.c1 : 'var(--white, #fff)'; let bh = 0, nb = 0;
        m.nodes.forEach(n => {
            bh += n.bottom - n.top; nb++;
            const p = n.parent; if (!p) return;
            // la couleur : celle du design, ou celle du sexe du parent (l'ancêtre : la case du <li> en ascendance, celle d'au-dessus en descendance)
            const who = kind === 'desc' ? p.sex : n.sex;
            let c = L.color && HEX.test(L.color) ? L.color : SENT;
            if (L.bySex && LS?.colorFor && who) { const x = LS.colorFor({gender: who}); c = HEX.test(String(x || '')) ? x : c; }
            const key = `${c}|${n.unk ? 1 : 0}`;
            if (!groups.has(key)) groups.set(key, {c, unk: n.unk, pairs: []});
            // enfant (la case du <li>) → parent (le centre du <ul>), à l'endroit exact des liens CSS (trait centré sur leur bordure)
            groups.get(key).pairs.push([r1(n.cx + h), r1(n.top + h), r1(p.ulCx + h), r1(p.ulTop + h)]);
        });
        if (!groups.size) return '';
        const uid = `gpl${(++seq).toString(36)}`, style = L.style || L.dash || 'solid';
        let i = 0, inner = '';
        groups.forEach(g => {
            const s = String(sh.linksSvg(g.pairs, {shape: L.shape, shapeMk: LS?.shapeMk || L.shapeMk || {}, style, color: g.c, width: w, mk: LS?.mk || L.mk || {}, curve: L.curve, horiz: false, bh: nb ? bh / nb : 60, uid: `${uid}g${i++}`, inner: true, seen, bg, joinEnd: true}) || '');
            inner += `<g${g.unk ? ' class="gp-l-unk"' : ''}>${s}</g>`;
        });
        inner = inner.split(SENT).join('currentColor');
        return `<svg class="gp-links" width="${m.w}" height="${m.h}" viewBox="0 0 ${m.w} ${m.h}" aria-hidden="true" focusable="false">${inner}</svg>`;
    }

    /* ── 3. la bande des générations : une par rangée (la profondeur dans l'arbre = la génération) ── */
    function bandName(d, g, kind) {
        const sh = SH(), b = d.layout.band, nm = String(b.names || 'word').replace(/^preset:/, '');
        // en descendance, les noms « Parents, Grands-parents… » deviennent « Enfants, Petits-enfants… » (le reste ne change pas)
        if (kind === 'desc' && g > 0 && ['word', 'sosa', 'lignee'].includes(nm)) return sh.bandLabel({...b, names: 'custom', custom: DESC_WORDS.map(x => t(x))}, g);
        return sh.bandLabel(d, g);
    }
    /** « vers 1903 » : l'année du milieu de la rangée (la règle des années : 'ruler', 'regle') */
    const yearsOf = ys => { if (!ys.length) return ''; const s = [...ys].sort((a, b) => a - b); return t('vers {y}', {y: String(s[Math.floor((s.length - 1) / 2)])}); };
    function bandsHtml(m, d, kind) {
        const sh = SH(), b = d.layout.band, rows = [];
        m.nodes.forEach(n => { const r = rows[n.depth] || (rows[n.depth] = {top: Infinity, bottom: -Infinity, yrs: []}); r.top = Math.min(r.top, n.top); r.bottom = Math.max(r.bottom, n.bottom); if (n.yr) r.yrs.push(n.yr); });
        if (!rows.length) return '';
        const mk = b.kind === 'custom' ? b.mk || {} : {};
        let out = '';
        for (let g = 0; g < rows.length; g++) {
            const r = rows[g]; if (!r || !Number.isFinite(r.top)) continue;
            const prev = rows[g - 1], next = rows[g + 1];
            const y0 = Math.max(0, prev ? (prev.bottom + r.top) / 2 : r.top - 18), y1 = Math.min(m.h, next ? (r.bottom + next.top) / 2 : r.bottom + 18);
            let look = null;
            try { look = sh.bandLook(b.kind || 'band', g, mk, {color: HEX.test(b.color || '') ? b.color : '#0066cc', label: bandName(d, g, kind), years: yearsOf(r.yrs)}); } catch (e) { console.error(e); }
            if (!look) continue;
            out += `<div class="gp-band" data-gen="${g}" style="top:${r1(y0)}px;height:${r1(Math.max(4, y1 - y0))}px;${css(look.css)}">${String(look.html || '')}</div>`;
        }
        return out ? `<div class="gp-bands">${out}</div>` : '';
    }

    /* ── dessin ── */
    function clear(tree) {
        if (!tree) return;
        tree.classList.remove('gp-svg-links');
        Array.from(tree.children).forEach(x => { if (x.classList?.contains('gp-calques')) x.remove(); });
    }
    const treesOf = root => Array.from((root || document.getElementById('workspace') || document).querySelectorAll('.tree[data-gp-kind]'));
    function draw(root) {
        clearTimeout(timer); cancelAnimationFrame(raf); timer = 0; raf = 0;
        const t0 = performance.now(), d = design(), trees = treesOf(root);
        hook(); watch(trees);
        if (!trees.length) return;
        stats.draws++; stats.passes++;
        // lectures d'abord (une seule mise en page), écritures ensuite
        const plan = trees.map(tree => { const w = wanted(tree, d), m = w.links || w.band ? measure(tree) : null; return {tree, w, m, size: m ? m.size : `${tree.offsetWidth}x${tree.offsetHeight}`}; });
        plan.forEach(({tree, w, m, size}) => {
            tree._gpSize = size;
            if (!m) { clear(tree); return; }
            let html = '';
            try { html = (w.band ? bandsHtml(m, d, tree.dataset.gpKind) : '') + (w.links ? linksHtml(m, d, tree.dataset.gpKind) : ''); } catch (e) { console.error(e); html = ''; }
            let lay = Array.from(tree.children).find(x => x.classList?.contains('gp-calques'));
            if (!html) { clear(tree); return; }
            if (!lay) { lay = document.createElement('div'); lay.className = 'gp-calques'; lay.setAttribute('aria-hidden', 'true'); tree.insertBefore(lay, tree.firstChild); }
            lay.innerHTML = html;
            tree.classList.toggle('gp-svg-links', w.links && !!lay.querySelector('svg.gp-links'));
        });
        stats.trees = trees.length; stats.ms = Math.round(performance.now() - t0);
    }
    function schedule(root) {
        clearTimeout(timer); cancelAnimationFrame(raf);
        timer = setTimeout(() => { raf = requestAnimationFrame(() => draw(root)); }, 60);
    }
    /** un arbre qui change de taille (branche repliée ou dépliée, images, polices) : redessiné */
    function watch(trees) {
        if (!W.ResizeObserver) return;
        if (!ro) ro = new ResizeObserver(entries => {
            // (le premier appel, juste après observe(), a la taille déjà dessinée : rien à refaire)
            if (entries.some(e => { const r = e.borderBoxSize?.[0]; return e.target.isConnected && (!r || `${Math.round(r.inlineSize)}x${Math.round(r.blockSize)}` !== e.target._gpSize); })) schedule();
        });
        observed.forEach(x => { if (!x.isConnected) { ro.unobserve(x); observed.delete(x); } });
        trees.forEach(x => { if (!observed.has(x)) { observed.add(x); ro.observe(x); } });
    }
    /** le design changé dans l'éditeur : redessiné (l'arbre l'est aussi par app-graphiques.js ; l'attente évite le double travail) */
    function hook() {
        const T = TD(); if (!T?.onChange || T === hooked) return; hooked = T;
        try { T.onChange(() => schedule()); } catch (e) { console.error(e); }
    }

    ext.treeLayers = {draw, schedule, clear, wanted, stats, linkNeedsSvg};
})();
