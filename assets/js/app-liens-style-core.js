/* LCNDA — 🔗 Style des liens : le moteur, sans interface (l'interface : assets/js/app-liens-style.js, Réglages → Apparence).
 * Chargé dans <head> SANS defer : la feuille est posée avant le premier dessin (pas de clignotement).
 *
 * Réglage (un seul, gardé dans les « 💾 Réglages enregistrés » : SITE_DEFAULT_KEYS d'app.js, site_defaults_allowed_keys d'api.php) :
 *   localStorage['genealogie-liens-style'] = {v: 1,
 *     int: côté | absent,     // 🔗 liens dans l'app (lieu, personne, fiche…)
 *     ext: côté | absent,     // ↗ liens externes (http/https, ils sortent de l'app)
 *     mine: {ul: {m_x: {n, cust: trait}}, bx: {m_x: {n, cust: cadre}}, st: {m_x: {n, t: 'int'|'ext', s: côté}}}}
 *   un côté = {c, h, v (couleur, au survol, déjà visité : #rrggbb), b, i, caps (1 | 0), ul (trait), bx (cadre), ico, ip, isz, igap, ihov (icône)}
 *   Chaque réglage à null (ou absent) = comme l'app aujourd'hui : rien n'est posé. Tout à null = aucune règle (l'app ne bouge pas d'un pixel).
 *
 * Les sélecteurs (seulement de vrais liens de texte ; jamais les boutons, onglets, menus, barres d'outils, cartes) :
 *   INT : .link-button, .table-link (les « boutons dessinés en lien » de l'app : lieu sur la fiche, nom d'une personne, fiche…), sans href http.
 *   EXT : a[href^="http"] (les liens qui sortent de l'app, ex. UI.extLink « ↗ Geneawiki »).
 *   Jamais : .button, .icon-button, .ui-card-thumb, .ui-card-open, .nav-item, .brand, [role=tab|menuitem|option|button],
 *            un lien qui contient une image ou un dessin (img, svg, canvas, video, picture),
 *            ni ce qui est dans nav, .topbar, .sidebar, [role=menu|menubar|tablist|toolbar], .segmented, .ui-ph-menu, .ui-actmenu,
 *            .ui-ig, [class*=toolbar], .ms-pagetabs, .ui-tabs, [data-lks-off].
 *   Les aperçus de la page de réglage : .lks-demo-int, .lks-demo-ext (et .lks-vis = « déjà vu »).
 * Couleurs : des variables sur :root (--lk-int-c, --lk-int-h, --lk-ext-v…, --lk-int-0…), redéfinies pour le thème sombre (:root[data-theme="dark"]) :
 *   un texte trop foncé y est éclairci, un fond trop clair assombri. Les dessins (trait « main levée ») : des images SVG en data: URI, rien d'extérieur.
 * Animations : coupées si prefers-reduced-motion. Le soulignement forcé de l'accessibilité (html.a11y-underline) reste prioritaire.
 * window.LCNDA_LIENS = {KEY, UL, BX, PRE, EMO, NAMES, SEL, read, write, clean, cleanSide, cleanUl, cleanBx, css, apply, base, emptySide, isEmpty, ulCss, bxCss, Pal}
 */
(() => {
    'use strict';
    const KEY = 'genealogie-liens-style';
    const NOT_SELF = ':not(.button, .icon-button, .ui-card-thumb, .ui-card-open, .nav-item, .brand, [role=tab], [role=menuitem], [role=option], [role=button]):not(:has(img, svg, canvas, video, picture))';
    const NOT_IN = ':not(:is(nav, .topbar, .sidebar, [role=menu], [role=menubar], [role=tablist], [role=toolbar], .segmented, .ui-ph-menu, .ui-actmenu, .ui-ig, [class*=toolbar], .ms-pagetabs, .ui-tabs, [data-lks-off]) *)';
    const SEL = {
        int: `:is(.link-button, .table-link):not([href^="http"])${NOT_SELF}${NOT_IN}`,
        ext: `a[href^="http"]${NOT_SELF}${NOT_IN}`,
    };
    const DEMO = {int: '.lks-demo-int', ext: '.lks-demo-ext'};

    /* ═════ Les tout prêts (les mêmes que la maquette validée) ═════ */
    const UL = {classique: {n: 'Classique', u: 'solid', w: 1, o: 3}, aucun: {n: 'Aucun', u: 'none'}, survol: {n: 'Seulement au survol', u: 'solid', w: 1, o: 3, hov: 1},
        pointille: {n: 'Points', u: 'dotted', w: 2, o: 4}, tirets: {n: 'Tirets', u: 'dashed', w: 1, o: 4}, courts: {n: 'Petits tirets', u: 'custom', w: 2, o: 4, d: 3, g: 3}, pointtiret: {n: 'Point-tiret', u: 'custom', w: 2, o: 4, d: 8, g: 3, dd: 1},
        ondule: {n: 'Ondulé fin', u: 'wavy', w: 1, o: 3}, onduleL: {n: 'Ondulé large', u: 'wavy', w: 2, o: 5}, double: {n: 'Double', u: 'double', w: 3, o: 3},
        epais: {n: 'Barre épaisse décalée', u: 'solid', w: 4, o: 6}, feutre: {n: 'Feutre bas', u: 'hl', w: 8}, bicolore: {n: 'Double 2 couleurs', u: 'two'}, degrade: {n: 'Dégradé', u: 'grad', w: 3},
        main: {n: 'Main levée', u: 'sketch', w: 2}, dessine: {n: 'Se dessine au survol', u: 'draw', w: 2}, dessus: {n: 'Dessus et dessous', u: 'both', w: 1}};
    // un cadre : b / bl / bb = [épaisseur, forme, couleur | 'cur'] ; bg ; sh = [x, y, couleur] ; p (marge) ; r (coins) ; rot ; hl (surligneur) ; inv (inversé au survol)
    const BX = {aucun: {n: 'Aucun'}, fin: {n: 'Fin', b: [1, 'solid', 'cur'], p: 3}, epais: {n: 'Épais', b: [3, 'solid', 'cur'], p: 4}, double: {n: 'Double', b: [4, 'double', 'cur'], p: 4}, tirets: {n: 'Tirets', b: [2, 'dashed', 'cur'], p: 4},
        pastille: {n: 'Pastille', bg: '#e3eaff', p: 6, r: 20}, bouton: {n: 'Bouton (ombre bleue)', b: [2, 'solid', '#111111'], bg: '#ffffff', sh: [3, 3, '#9db4ff'], p: 6}, etiquette: {n: 'Étiquette', b: [2, 'solid', 'cur'], bg: '#fff8d6', p: 5, r: 3},
        autocollant: {n: 'Autocollant', bg: '#fff1a8', sh: [2, 2, '#595959'], p: 6, rot: 1}, barreG: {n: 'Barre à gauche', bl: [4, 'solid', 'cur'], p: 5}, barreB: {n: 'Barre dessous', bb: [3, 'solid', 'cur'], p: 2},
        surligne: {n: 'Surligneur', hl: '#fff1a8'}, inverse: {n: 'Inversé au survol', b: [2, 'solid', 'cur'], p: 4, inv: 1}};
    const PRE = {classique: {n: 'Classique', ul: 'classique', bx: 'aucun', ico: '', ip: 'none', c: '#2f5bea', h: '#1a3bb0'}, discret: {n: 'Discret', ul: 'survol', bx: 'aucun', ico: '', ip: 'none', c: '#333333', h: '#2f5bea'},
        surligne: {n: 'Surligné', ul: 'aucun', bx: 'surligne', ico: '', ip: 'none', c: '#111111', h: '#111111'}, pastille: {n: 'Pastille', ul: 'aucun', bx: 'pastille', ico: '📍', ip: 'before', c: '#1a3bb0', h: '#0b2280', b: 1},
        bouton: {n: 'Bouton', ul: 'aucun', bx: 'bouton', ico: '↗', ip: 'after', c: '#111111', h: '#2f5bea', b: 1}, pointille: {n: 'Pointillé', ul: 'pointille', bx: 'aucun', ico: '↗', ip: 'after', c: '#2f5bea', h: '#1a3bb0'},
        feutre: {n: 'Feutre', ul: 'feutre', bx: 'aucun', ico: '', ip: 'none', c: '#111111', h: '#2f5bea'}, archive: {n: 'Archive', ul: 'main', bx: 'etiquette', ico: '📜', ip: 'before', c: '#5a3a18', h: '#2f5bea', i: 1}};
    const EMO = '↗ ➜ → ⇢ ➚ 🔗 🌐 📍 🗺 🏠 🏛 ⛪ 📜 📖 📚 🗂 📁 🔎 👤 👥 🌳 ✦ ★ ☆ • ◆ ▸ ❯ » ✎ 📷 🎵 📅 ⏳ 🧭 ⚓ 🏰 🌾 ✉ 📌 🔖 🏷 💡 ⚑ ❖'.split(' ');
    const NAMES = {'↗': 'flèche externe', '➜': 'flèche', '→': 'flèche', '⇢': 'flèche', '➚': 'flèche', '🔗': 'lien chaîne', '🌐': 'internet monde', '📍': 'lieu épingle', '🗺': 'carte', '🏠': 'maison', '🏛': 'archives mairie', '⛪': 'église',
        '📜': 'acte parchemin', '📖': 'livre', '📚': 'livres', '🗂': 'dossier', '📁': 'dossier', '🔎': 'chercher loupe', '👤': 'personne', '👥': 'personnes famille', '🌳': 'arbre', '📅': 'date calendrier', '🧭': 'boussole', '🏰': 'château', '✉': 'lettre',
        '📌': 'épingle', '🔖': 'marque-page', '🏷': 'étiquette'};

    /* ═════ Nettoyage (le stockage, un fichier, le défaut du site : seulement des nombres, des couleurs, des clés connues) ═════ */
    const hex = v => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
    const nb = (v, lo, hi, d) => { const n = Number(v); return v === null || v === '' || !Number.isFinite(n) ? d : Math.max(lo, Math.min(hi, Math.round(n))); };
    const tri = v => (v === 1 || v === true || v === '1' ? 1 : v === 0 || v === false || v === '0' ? 0 : null);
    const pick = (v, list, d = null) => (list.includes(v) ? v : d);
    const KEY_OK = /^[A-Za-z0-9_]{1,40}$/;
    const keyOf = v => (typeof v === 'string' && KEY_OK.test(v) ? v : null);
    const name = (v, d) => String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40) || d;
    /** l'icône : un court texte (pas de guillemet, de barre oblique inverse ni de caractère de contrôle : il va dans « content: "…" ») */
    const icoText = v => [...String(typeof v === 'string' ? v : '').replace(/[\u0000-\u001f\u007f"'\\<>{};]/g, '')].slice(0, 6).join('');
    const IP = ['none', 'after', 'before', 'both'];
    function emptySide() { return {c: null, h: null, v: null, b: null, i: null, caps: null, ul: null, bx: null, ico: null, ip: null, isz: null, igap: null, ihov: null}; }
    function cleanSide(s) {
        const o = emptySide(); if (!s || typeof s !== 'object') return o;
        o.c = hex(s.c); o.h = hex(s.h); o.v = hex(s.v); o.b = tri(s.b); o.i = tri(s.i); o.caps = tri(s.caps);
        o.ul = keyOf(s.ul); o.bx = keyOf(s.bx);
        o.ico = s.ico == null ? null : icoText(s.ico); o.ip = pick(s.ip, IP);
        o.isz = s.isz == null ? null : nb(s.isz, 60, 160, 90); o.igap = s.igap == null ? null : nb(s.igap, 0, 10, 3); o.ihov = tri(s.ihov);
        return o;
    }
    const isEmpty = s => !s || Object.values(cleanSide(s)).every(v => v === null);
    function cleanUl(u) {
        if (!u || typeof u !== 'object') return null;
        return {style: pick(u.style, ['solid', 'dashed', 'dotted', 'double', 'wavy', 'custom', 'sketch'], 'solid'), pos: pick(u.pos, ['under', 'over', 'both', 'strike'], 'under'),
            w: nb(u.w, 1, 12, 2), off: nb(u.off, -6, 10, 3), c1: hex(u.c1) || '#2f5bea', c2: hex(u.c2) || '#e8467c', grad: !!u.grad && u.grad !== '0',
            dash: nb(u.dash, 2, 20, 6), gap: nb(u.gap, 1, 16, 4), when: pick(u.when, ['always', 'hover', 'nohover'], 'always'), anim: pick(u.anim, ['none', 'draw', 'grow'], 'none')};
    }
    function cleanBx(c) {
        if (!c || typeof c !== 'object') return null;
        return {style: pick(c.style, ['none', 'solid', 'dashed', 'dotted', 'double'], 'solid'), w: nb(c.w, 1, 6, 2), c: hex(c.c) || '#111111', sides: pick(c.sides, ['all', 'left', 'bottom', 'tb'], 'all'),
            bg: hex(c.bg) || '#e3eaff', nobg: !!c.nobg && c.nobg !== '0', sx: nb(c.sx, 0, 8, 3), sy: nb(c.sy, 0, 8, 3), sc: hex(c.sc) || '#9db4ff', r: nb(c.r, 0, 20, 0), p: nb(c.p, 0, 12, 5),
            hov: pick(c.hov, ['none', 'inv', 'lift', 'fill'], 'none')};
    }
    const MINE_ID = /^m_[a-z0-9]{1,24}$/;
    function clean(raw) {
        const o = {v: 1, int: null, ext: null, mine: {ul: {}, bx: {}, st: {}}};
        if (!raw || typeof raw !== 'object') return o;
        ['int', 'ext'].forEach(t => { if (raw[t] && !isEmpty(raw[t])) o[t] = cleanSide(raw[t]); });
        const m = raw.mine && typeof raw.mine === 'object' ? raw.mine : {};
        const each = (obj, fn) => Object.entries(obj && typeof obj === 'object' ? obj : {}).filter(([k]) => MINE_ID.test(k)).slice(0, 60).forEach(([k, v]) => fn(k, v || {}));
        each(m.ul, (k, v) => { const c = cleanUl(v.cust); if (c) o.mine.ul[k] = {n: name(v.n, 'Mon trait'), cust: c}; });
        each(m.bx, (k, v) => { const c = cleanBx(v.cust); if (c) o.mine.bx[k] = {n: name(v.n, 'Mon cadre'), cust: c}; });
        each(m.st, (k, v) => { o.mine.st[k] = {n: name(v.n, 'Mon style'), t: v.t === 'ext' ? 'ext' : 'int', s: cleanSide(v.s)}; });
        return o;
    }
    function read() { try { return clean(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch (_) { return clean(null); } }
    function write(st) {
        const c = clean(st);
        const empty = !c.int && !c.ext && !Object.keys(c.mine.ul).length && !Object.keys(c.mine.bx).length && !Object.keys(c.mine.st).length;
        try { if (empty) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(c)); } catch (_) { return false; }
        apply(true); return true;
    }
    /** un tout prêt → un côté complet */
    function base(k) {
        const p = PRE[k]; if (!p) return emptySide();
        return {...emptySide(), c: p.c, h: p.h, ul: p.ul, bx: p.bx, ico: p.ico, ip: p.ip, isz: 90, igap: 3, ihov: 0, b: p.b ? 1 : null, i: p.i ? 1 : null};
    }

    /* ═════ Couleurs : une variable par couleur, sa valeur en clair et en sombre ═════ */
    const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
    const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const lum = h => { const [r, g, b] = rgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
    /** un texte en thème sombre : éclairci jusqu'à se lire sur un fond sombre */
    const fgDark = h => { let t = 0, out = h; while (lum(out) < .3 && t < 1) { t += .1; out = mix(h, '#ffffff', t); } return out; };
    /** un fond en thème sombre : un clair devient sombre (la teinte reste) */
    const bgDark = h => (lum(h) > .2 ? mix(h, '#242424', .78) : h);
    /** ♿ un texte posé sur un fond (thème sombre) : éclairci, même teinte, jusqu'à 4,5:1 au moins (WCAG AA) */
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    const fgOn = (h, bg) => { let t = 0, out = h; while (ratio(out, bg) < 4.6 && t < 1) { t += .05; out = mix(h, '#ffffff', t); } return out; };
    /** ♿ un cadre à fond (pastille, bouton, étiquette, autocollant…) : en sombre, le lien éclairci pour se lire sur le fond assombri */
    function boxText(ctx, bgLight) {
        const bgD = bgDark(bgLight), c = ctx.hexC || '#2f5bea', d = fgOn(fgDark(c), bgD);
        let r = '';
        ctx.dark.forEach(x => { r += rule(`${x} ${ctx.sel}`, `color:${d}`); if (ctx.hexH) r += rule(`${x} ${ctx.hov}`, `color:${fgOn(fgDark(ctx.hexH), bgD)}`); });
        (ctx.light || []).forEach(l => { r += rule(`${l} ${ctx.sel}`, `color:${c}`); if (ctx.hexH) r += rule(`${l} ${ctx.hov}`, `color:${ctx.hexH}`); });
        return r;
    }
    function Pal(prefix) {
        const L = [], D = []; let n = 0;
        const add = (h, dark, nm) => { const v = `--${prefix}${nm ?? n++}`; L.push(`${v}:${h}`); D.push(`${v}:${dark}`); return `var(${v})`; };
        return {
            fg: (h, nm) => add(h, fgDark(h), nm),
            bg: (h, nm) => add(h, bgDark(h), nm),
            any: () => L.length > 0,
            css: (light, dark) => (L.length ? `${light}{${L.join(';')}}${dark}{${D.join(';')}}` : ''),
            dark: fgDark,
        };
    }
    /** chaque déclaration passe en !important (les liens de l'app ont déjà leur style) */
    const imp = body => body.split(';').map(d => d.trim()).filter(Boolean).map(d => (/!important$/.test(d) ? d : d + '!important')).join(';');
    const rule = (sel, body) => (body && body.trim() ? `${sel}{${imp(body)}}` : '');
    const sketchUrl = (h, w) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 6' preserveAspectRatio='none'%3E%3Cpath d='M1 4 C20 1 40 6 60 3 S90 2 99 4' stroke='${encodeURIComponent(h)}' stroke-width='${w}' fill='none'/%3E%3C/svg%3E")`;

    /* ═════ Le trait dessous ═════
     * ctx = {sel, hov (sélecteur au survol), P (couleurs), c (la couleur du lien : var() ou currentColor), hexC (sa valeur, pour un dessin SVG), dark: [sélecteurs du thème sombre]} */
    function sketchRules(ctx, hexC, w, size, pad) {
        const light = hexC || '#2f5bea', dark = ctx.P.dark(light);
        let r = rule(ctx.sel, `text-decoration:none;background:${sketchUrl(light, w)} left bottom/100% ${size}px no-repeat;padding-bottom:${pad}px`);
        ctx.dark.forEach(d => { r += rule(`${d} ${ctx.sel}`, `background-image:${sketchUrl(dark, w)}`); });
        (ctx.light || []).forEach(l => { r += rule(`${l} ${ctx.sel}`, `background-image:${sketchUrl(light, w)}`); });
        return r;
    }
    function ulCss(k, ctx, mine = {}) {
        const u = UL[k] || mine[k]; if (!u) return '';
        if (u.cust) return custUl(u.cust, ctx);
        const c = ctx.c, P = ctx.P;
        let r = '', h = '';
        const deco = (st, w, o) => `text-decoration:underline ${st} ${c};text-decoration-thickness:${w}px;text-underline-offset:${o}px`;
        switch (u.u) {
            case 'none': r = 'text-decoration:none'; break;
            case 'solid': case 'dotted': case 'dashed': case 'wavy': case 'double': r = deco(u.u, u.w, u.o); if (u.hov) { r = 'text-decoration:none'; h = deco('solid', u.w, u.o); } break;
            case 'custom': r = `text-decoration:none;background:repeating-linear-gradient(90deg,${c} 0 ${u.d}px,transparent ${u.d}px ${u.d + u.g}px${u.dd ? `,${c} ${u.d + u.g}px ${u.d + u.g + 2}px,transparent ${u.d + u.g + 2}px ${u.d + 2 * u.g + 2}px` : ''}) left bottom/100% ${u.w}px no-repeat;padding-bottom:${u.o}px`; break;
            case 'hl': r = `text-decoration:none;background:linear-gradient(transparent 62%,${P.bg('#ffe066')} 62%)`; break;
            case 'two': r = `text-decoration:none;border-bottom:2px solid ${c};box-shadow:0 3px 0 ${P.fg('#e8467c')}`; break;
            case 'grad': r = `text-decoration:none;background:linear-gradient(90deg,${c},${P.fg('#e8467c')}) left bottom/100% 3px no-repeat;padding-bottom:3px`; break;
            case 'sketch': return sketchRules(ctx, ctx.hexC, 1.6, 6, 4);
            case 'draw': r = `text-decoration:none;background:linear-gradient(${c},${c}) left bottom/0% 2px no-repeat;transition:background-size .3s;padding-bottom:2px`; h = 'background-size:100% 2px'; break;
            case 'both': r = `text-decoration:underline overline ${c};text-decoration-thickness:1px`; break;
        }
        return rule(ctx.sel, r) + rule(ctx.hov, h);
    }
    function custUl(u, ctx) {
        u = cleanUl(u); if (!u) return '';
        const P = ctx.P, c = P.fg(u.c1), w = u.w, o = u.off;
        let r = '', h = '';
        const img = u.grad ? `linear-gradient(90deg,${c},${P.fg(u.c2)})` : u.style === 'custom' ? `repeating-linear-gradient(90deg,${c} 0 ${u.dash}px,transparent ${u.dash}px ${u.dash + u.gap}px)` : '';
        if (u.style === 'sketch' && !u.grad) {
            r = sketchRules(ctx, u.c1, w, w + 4, Math.max(o, 0) + 3);
            if (u.when === 'hover') return r + rule(ctx.sel, 'background-size:0 0') + rule(ctx.hov, `background-size:100% ${w + 4}px`);
            if (u.when === 'nohover') r += rule(ctx.hov, 'background-size:0 0');
            return r;
        }
        if (img) {
            const pos = u.pos === 'over' ? 'left top' : u.pos === 'strike' ? 'left center' : 'left bottom';
            r = `text-decoration:none;background:${img} ${pos}/${u.anim === 'draw' ? '0%' : '100%'} ${w}px no-repeat${u.pos === 'both' ? `,${img} left top/100% ${w}px no-repeat` : ''};padding:${u.pos !== 'under' ? Math.max(o, 0) : 0}px 0 ${Math.max(o, 0)}px;transition:background-size .3s`;
        } else {
            const line = u.pos === 'over' ? 'overline' : u.pos === 'both' ? 'underline overline' : u.pos === 'strike' ? 'line-through' : 'underline';
            r = `text-decoration:${line} ${u.style} ${c};text-decoration-thickness:${w}px;text-underline-offset:${o}px;transition:text-decoration-thickness .2s`;
        }
        if (u.anim === 'draw' && img) h = `background-size:100% ${w}px`;
        if (u.anim === 'grow') h = img ? `background-size:100% ${w + 3}px` : `text-decoration-thickness:${w + 3}px`;
        if (u.when === 'hover') { h = r + ';' + h; r = 'text-decoration:none;background:none'; }
        if (u.when === 'nohover') h = 'text-decoration:none;background:none';
        return rule(ctx.sel, r) + rule(ctx.hov, h);
    }

    /* ═════ Le cadre ═════ */
    function bxCss(k, ctx, mine = {}) {
        const b = BX[k] || mine[k]; if (!b) return '';
        if (b.cust) return custBx(b.cust, ctx);
        const P = ctx.P, col = x => (x === 'cur' ? 'currentColor' : P.fg(x)), line = a => `${a[0]}px ${a[1]} ${col(a[2])}`;
        let r = '', h = '';
        if (b.b) r += `border:${line(b.b)};`; if (b.bl) r += `border-left:${line(b.bl)};`; if (b.bb) r += `border-bottom:${line(b.bb)};`;
        if (b.bg) r += `background-color:${P.bg(b.bg)};`; if (b.sh) r += `box-shadow:${b.sh[0]}px ${b.sh[1]}px 0 ${P.fg(b.sh[2])};`;
        if (b.p) r += `padding:0 ${b.p}px;`; if (b.r) r += `border-radius:${b.r}px;`; if (b.rot) r += 'display:inline-block;transform:rotate(-1.5deg);';
        if (b.hl) r += `background-image:linear-gradient(transparent 55%,${P.bg(b.hl)} 55%);`;
        if (b.inv) h = `background:${ctx.hexC ? ctx.c : 'var(--ink, #111)'};color:var(--white, #fff)`;
        return rule(ctx.sel, r) + rule(ctx.hov, h) + (b.bg ? boxText(ctx, b.bg) : '');
    }
    function custBx(c, ctx) {
        c = cleanBx(c); if (!c) return '';
        const P = ctx.P, bc = P.fg(c.c), bd = c.style === 'none' ? '' : `${c.w}px ${c.style} ${bc}`, sc = P.fg(c.sc);
        let r = '', h = '';
        if (bd) { if (c.sides === 'all') r += `border:${bd};`; if (c.sides === 'left') r += `border-left:${bd};`; if (c.sides === 'bottom') r += `border-bottom:${bd};`; if (c.sides === 'tb') r += `border-top:${bd};border-bottom:${bd};`; }
        const bg = c.nobg ? '' : P.bg(c.bg);
        if (bg) r += `background-color:${bg};`; if (c.sx || c.sy) r += `box-shadow:${c.sx}px ${c.sy}px 0 ${sc};`;
        r += `border-radius:${c.r}px;padding:0 ${c.p}px;transition:transform .15s,box-shadow .15s`;
        if (c.hov === 'inv') h = `background:${bc};color:${bg || 'var(--white, #fff)'}`;
        if (c.hov === 'lift') h = `transform:translate(-2px,-2px);box-shadow:${c.sx + 2}px ${c.sy + 2}px 0 ${sc};display:inline-block`;
        if (c.hov === 'fill') h = `background-color:${P.bg(c.sc)}`;
        return rule(ctx.sel, r) + rule(ctx.hov, h) + (bg && c.hov !== 'inv' ? boxText(ctx, c.bg) : '');
    }

    /* ═════ L'icône ═════ */
    function icoCss(s, ctx) {
        if (!s.ip || s.ip === 'none' || !s.ico) return '';
        const q = JSON.stringify(s.ico), isz = s.isz ?? 90, gap = s.igap ?? 3;
        const st = `font-size:${isz}%;display:inline-block;text-decoration:none;position:static;inset:auto;${s.ihov ? 'opacity:0;transition:opacity .15s;' : ''}`;
        let r = '';
        if (s.ip === 'before' || s.ip === 'both') r += rule(`${ctx.base}::before`, `content:${q};margin-right:${gap}px;${st}`);
        if (s.ip === 'after' || s.ip === 'both') r += rule(`${ctx.base}::after`, `content:${q};margin-left:${gap}px;${st}`);
        if (s.ihov) r += rule(`${ctx.base}:is(:hover, :focus-visible)::before, ${ctx.base}:is(:hover, :focus-visible)::after`, 'opacity:1');
        return r;
    }

    /** la feuille d'un côté. o = {sel (la liste de sélecteurs), P, dark: [...], light: [...], mine, t} */
    function sideCss(s, o) {
        s = cleanSide(s); if (isEmpty(s)) return '';
        const P = o.P, base = `:is(${o.sel})`, hov = `${base}:is(:hover, :focus-visible)`;
        const c = s.c ? P.fg(s.c, 'c') : 'currentColor';
        const ctx = {sel: base, hov, base, P, c, hexC: s.c, hexH: s.h, dark: o.dark, light: o.light};
        let r = '';
        let txt = '';
        if (s.c) txt += `color:${c};`;
        if (s.b != null) txt += `font-weight:${s.b ? 700 : 400};`;
        if (s.i != null) txt += `font-style:${s.i ? 'italic' : 'normal'};`;
        if (s.caps != null) txt += `font-variant:${s.caps ? 'small-caps' : 'normal'};`;
        r += rule(base, txt);
        if (s.h) r += rule(hov, `color:${P.fg(s.h, 'h')}`);
        if (o.t === 'ext' && s.v) { const v = P.fg(s.v, 'v'); r += rule(`${base}:visited, ${o.vis}`, `color:${v}`); }
        if (s.ul) r += ulCss(s.ul, ctx, o.mine.ul);
        /* 🔗 « Liens toujours soulignés » (Accessibilité, aussi en tête de ce panneau) ne se bat plus avec « Trait dessous » :
           allumé, il garde le trait choisi (ou « Classique » si « Aucun » était choisi) — maquette docs/design/look-navigation-bilan.html */
        if (s.ul) { const a = ':root.a11y-underline '; r += ulCss(UL[s.ul]?.u === 'none' ? 'classique' : s.ul, {...ctx, sel: a + base, hov: a + hov}, o.mine.ul); }
        if (s.bx) r += bxCss(s.bx, ctx, o.mine.bx);
        r += icoCss(s, ctx);
        return r;
    }
    const DARK = [':root[data-theme="dark"]', '.lks-pv.lks-pv-d'], LIGHT = ['.lks-pv.lks-pv-l'];
    /** toute la feuille : variables (clair, sombre, aperçus), règles, mouvement réduit, accessibilité */
    function css(st = read()) {
        st = clean(st);
        let body = '', vars = '';
        const any = [];
        ['int', 'ext'].forEach(t => {
            if (!st[t]) return;
            const P = Pal(t === 'int' ? 'lk-int-' : 'lk-ext-'), sel = `${SEL[t]}, ${DEMO[t]}`;
            const r = sideCss(st[t], {t, sel, P, dark: DARK, light: LIGHT, mine: st.mine, vis: `${DEMO[t]}.lks-vis`});
            if (!r) return;
            body += r; any.push(sel);
            vars += P.css(':root, .lks-pv.lks-pv-l', DARK.join(', ')) ;
        });
        if (!any.length) return '';
        const all = `:is(${any.join(', ')})`;
        // 🐢 « Réduire les animations » du système : aucun mouvement (le trait « se dessine » apparaît d'un coup)
        const calm = `@media (prefers-reduced-motion: reduce){${all}, ${all}::before, ${all}::after{transition:none!important;animation:none!important}${all}:hover{transform:none!important}}`;
        // ♿ Accessibilité → « Souligner les liens » reste prioritaire
        const a11y = `html.a11y-underline ${all}{text-decoration-line:underline!important}`;
        return `/* 🔗 Style des liens (app-liens-style-core.js) */\n${vars}\n${body}\n${calm}\n${a11y}`;
    }
    let lastRaw = null;
    /** pose (ou retire) la feuille <style id="lc-liens-style"> ; sans changement du réglage, rien ne bouge */
    function apply(force = false) {
        let raw = null; try { raw = localStorage.getItem(KEY); } catch (_) { raw = null; }
        if (!force && raw === lastRaw && document.getElementById('lc-liens-style')) return;
        lastRaw = raw;
        let text = '';
        try { text = css(read()); } catch (e) { console.warn(e); text = ''; }
        let el = document.getElementById('lc-liens-style');
        if (!text) { el?.remove(); document.documentElement.classList.remove('lk-on'); return; }
        if (!el) { el = document.createElement('style'); el.id = 'lc-liens-style'; (document.head || document.documentElement).appendChild(el); }
        if (el.textContent !== text) el.textContent = text;
        document.documentElement.classList.add('lk-on');
    }
    window.LCNDA_LIENS = {KEY, UL, BX, PRE, EMO, NAMES, SEL, DEMO, read, write, clean, cleanSide, cleanUl, cleanBx, css, apply, base, emptySide, isEmpty, ulCss, bxCss, custUl, custBx, Pal, sideCss};
    apply(true);
    // un autre onglet, « ↶ Annuler », le défaut du site posé au démarrage : la feuille suit
    window.addEventListener('storage', e => { if (!e.key || e.key === KEY) apply(); });
})();
