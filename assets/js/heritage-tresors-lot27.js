/**
 * ✨ Trésors — lot 27 (1/2). Les aides communes de cette moitié du lot (ext.L27) sont ici, lues par heritage-tresors-lot27b.js ; celles
 * des lots 21 (ext.L21), 25 (ext.L25 : les grandes images en feuilles A4 à assembler) et 26 (ext.L26 : styles, arbre, lieux) sont
 * reprises telles quelles. Tout vient de l'arbre léger (tresor_tree) et, pour les marque-places, de la première note des fiches
 * (lib/tresors_lot27.php) ; le fond de la carte murale est le fond de carte hors ligne de l'app. Rien ne part sur Internet.
 * Ici : 🍽 les marque-places « Tu es assis à la place de… », 🥤 les sous-verres des ancêtres, 🖼 le cadre photo géant de la
 * cousinade, 🌳 l'arbre vivant à jouer dans le jardin, 📌 la carte murale à punaises et fils, 🧤 les marionnettes à doigts,
 * 📦 les boîtes gigognes des générations.
 * Règles : tout s'imprime en A4 à la taille réelle ; ni vivants ni fiches confidentielles dans ce qui s'imprime ou s'exporte (H.safe) ;
 * les réglages de chaque trésor sont gardés sous « genealogie-tresors-lot27 » (réglages enregistrés, partagé avec lot27c/d) ;
 * couleurs : UI.colorField ; consultation : lecture seule (rien n'est envoyé, pas de prénoms d'invités à taper).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, Y = () => ext.L26, Z = () => ext.L25, A = () => window.LCNDA_APP || {};
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════════ Les aides communes (ext.L27) ═════════ */
    const STYLE = `.h-l27-flaps{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:14px;margin:0 0 14px}
.h-l27-flap{position:relative;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);min-height:190px;min-width:0;overflow:hidden;border-radius:0}
.h-l27-under{padding:12px;display:grid;gap:6px;justify-items:center;text-align:center;overflow-wrap:anywhere}
.h-l27-under img,.h-l27-ini{width:76px;height:76px;object-fit:cover;border:2px solid #111;display:grid;place-items:center;font-size:28px;background:#f1ece0;color:#8a6b3a}
.h-l27-flap>button{position:absolute;inset:0;width:100%;border:0;border-bottom:2px solid #111;background:var(--l27-flap,#ffd166);color:#111;font:inherit;text-align:left;padding:12px;cursor:pointer;display:grid;align-content:start;gap:6px;transition:transform .35s;transform-origin:top;overflow-wrap:anywhere;border-radius:0}
.h-l27-flap.is-open>button{transform:perspective(700px) rotateX(-80deg)}
.h-l27-flap>button b{font-size:15px}
.h-l27-list{margin:0 0 14px;padding-left:22px;min-width:0;overflow-wrap:anywhere}
.h-l27-list li{margin:0 0 4px}
.h-l27-sw{display:inline-block;width:14px;height:14px;border:1px solid #111;vertical-align:-2px;margin-right:4px}`;
    const css = () => { Y().css(); if (document.getElementById('h-l27-css')) return; const st = document.createElement('style'); st.id = 'h-l27-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const X = ext.L27 = Object.assign(ext.L27 || {}, {css, N, esc, i18n});
    X.kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    X.ro = () => H().ro();
    /** les réglages de chaque trésor : un seul réglage gardé (« genealogie-tresors-lot27 », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot27';
    X.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    X.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    X.colorSlot = (name, label, def) => `<div class="h-l24-colf"><span class="pk-lab">${esc(label)}</span><span data-l27-color="${esc(name)}" data-def="${esc(def)}"></span></div>`;
    X.color = (form, name, def = '#1f4e9a') => { const v = String(form.elements[name]?.value || ''); return /^#[0-9a-f]{6}$/i.test(v) ? v : def; };
    /** pose les couleurs (UI.colorField), remet les réglages gardés, et les garde à chaque changement (jamais les champs data-nosave) */
    X.setup = (form, key) => {
        const saved = X.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !['file', 'submit', 'button'].includes(el.type);
        form.querySelectorAll('[data-l27-color]').forEach(sl => { const n = sl.dataset.l27Color; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || colors.has(n) || !keep(el)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); X.setPref(key, o); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l27); form._l27 = setTimeout(save, 400); });
        return saved;
    };
    /** les images d'un SVG gardées dedans (photos des fiches et tuiles du fond de carte hors ligne) : pour le SVG et le PNG téléchargés */
    X.inline = async svg => { let out = await H().inline(svg); const urls = [...new Set([...String(out).matchAll(/href="(api\.php\?action=offline_tile[^"]+)"/g)].map(m => m[1]))];
        for (const u of urls) { const d = await H().dataUrl(u.replace(/&amp;/g, '&')); if (d) out = out.split(`href="${u}"`).join(`href="${d}"`); } return out; };
    /** les boutons d'une page de création (🖨 Imprimer, ⤓ SVG, PNG, et des exports en plus) */
    X.acts = (host, T, c, extra = []) => {
        const name = e => `${H().slug(c.last?.name || c.last?.title || 'tresor')}${e}`;
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Aperçu, A4, ⤓ PDF'), run: () => { if (c.last?.pages?.length) H().print(c.last.title || '', c.last.printPages || c.last.pages, !!c.last.land); }},
            exports: [{icon: '⤓', label: i18n('Image SVG (page 1)'), name: () => name('.svg'), make: async () => (c.last?.pages?.[0] ? X.inline(c.last.pages[0]) : null), media: false},
                {icon: '🖼', label: i18n('Image PNG (page 1)'), name: () => name('.png'), make: async () => (c.last?.pages?.[0] ? T.svgPng(await X.inline(c.last.pages[0]), 2400) : null)}, ...extra],
            media: X.ro() ? null : true});
    };
    X.empty = (T, icon) => T.empty(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'), {icon});
    /** le menu « À partir de » (les personnes qu'on peut montrer) et la personne choisie */
    X.rootSel = (T, tr, st) => `<label>${esc(i18n('À partir de'))}<select name="who">${H().personOptions(T, tr.people.filter(H().safe), st.id)}</select></label>`;
    X.root = (form, tr, st) => { const p = tr.byId.get(Number(form.elements.who?.value)); return H().safe(p) ? p : st; };
    X.gensSeg = (list, def) => `<div><span class="pk-lab">${esc(i18n('Générations'))}</span>${H().seg('gens', list.map(n => [String(n), String(n)]), String(def))}</div>`;
    X.gens = (form, def) => Number(H().segVal(form, 'gens')) || def;
    /** la personne et ses ancêtres sur gens générations (elle comprise), qu'on peut montrer : [{p, gen, sosa}] */
    X.list = (T, tr, root, gens) => Y().tree(T, tr, root, gens - 1).filter(a => H().safe(a.p));
    let uid = 0; X.uid = () => `l27u${++uid}`;
    /** un portrait (ou les initiales) dans un rond */
    X.disc = (T, p, cx, cy, rr, ring = '#111') => { const r = H().r, u = T.portraitUrl(p), id = X.uid(), ini = H().x(`${(p.first || '?')[0]}${(p.last || '')[0] || ''}`);
        return u ? `<clipPath id="${id}"><circle cx="${r(cx)}" cy="${r(cy)}" r="${r(rr)}"/></clipPath><image href="${esc(u)}" x="${r(cx - rr)}" y="${r(cy - rr)}" width="${r(2 * rr)}" height="${r(2 * rr)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/><circle cx="${r(cx)}" cy="${r(cy)}" r="${r(rr)}" fill="none" stroke="${ring}" stroke-width="0.6"/>`
            : `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(rr)}" fill="#f1ece0" stroke="${ring}" stroke-width="0.6"/><text x="${r(cx)}" y="${r(cy + rr * 0.3)}" text-anchor="middle" font-size="${r(rr * 0.8)}" fill="#8a6b3a">${ini}</text>`; };
    X.short = s => String(s || '').split(',')[0].trim();
    X.year = () => new Date().getFullYear();
    /** l'anecdote vraie d'une personne : la première note de sa fiche, sinon un événement décrit, sinon ce que dit sa fiche */
    let anP = null;
    X.anecdotes = T => (anP ||= Promise.resolve(T.api('tresor27', {what: 'anecdotes'})).then(r => new Map((r?.rows || []).map(x => [Number(x.id), String(x.text || '')]))).catch(() => { anP = null; return new Map(); }));
    X.anecdote = (T, tr, p, notes) => {
        const n = notes?.get(p.id); if (n) return {text: n, from: i18n('D’après une note de sa fiche')};
        const ev = (tr.evBy?.get('p' + p.id) || []).find(e => e.what && e.what.length > 6 && !['BIRT', 'DEAT', 'BURI', 'OCCU', 'CHR', 'BAPM'].includes(e.tag));
        if (ev) return {text: `${ev.y ? ev.y + ' — ' : ''}${ev.label ? ev.label + ' : ' : ''}${ev.what}`, from: i18n('D’après un événement de sa fiche')};
        const s = T.story(tr, p); return {text: s.slice(1, 4).join(' ') || s.join(' '), from: i18n('D’après sa fiche')};
    };
    /** le nom de famille le plus porté de la lignée */
    X.surname = (T, tr, root) => { const c = {}; X.list(T, tr, root, 6).forEach(({p}) => { const l = (p.last || '').toUpperCase(); if (l) c[l] = (c[l] || 0) + 1; }); return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || (root.last || '').toUpperCase(); };
    /** une grande image à la taille réelle, découpée en feuilles A4 à assembler (ext.L25), avec la planche « comment assembler » */
    X.big = (inner, W, Hh, title, lines = []) => { const L = Z(); if (!L?.tiles) return [H().a4(`<svg x="10" y="10" width="190" height="277" viewBox="0 0 ${W} ${Hh}">${inner}</svg>`)];
        const {pages, cols, rows} = L.tiles(inner, W, Hh, {title}); return [L.planPage(inner, W, Hh, cols, rows, title, lines), ...pages]; };
    /** une ligne de couleur (pour les légendes à l'écran) */
    X.sw = c => `<span class="h-l27-sw" style="background:${esc(c)}"></span>`;

    /* ═════════ 🍽 1. Les marque-places « Tu es assis à la place de… » ═════════ */
    async function renderPlaceCards(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '🍽'); return; }
        const notes = await X.anecdotes(T), ro = X.ro(), sample = ['Camille', 'Hugo', 'Lina', 'Noé', 'Rose', 'Malo'].join('\n');
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un carton plié par invité : devant, son prénom ; au dos, l’ancêtre dont il prend la place à table, avec une anecdote vraie tirée de sa fiche (sa première note, sinon ce que dit la fiche). Imprime à 100 %, découpe, plie au milieu.'))}</p>`,
            controls: `${X.rootSel(T, tr, st)}${X.gensSeg([3, 4, 5, 6, 7], 5)}
                ${ro ? '' : `<label style="flex:1 1 220px">${esc(i18n('Les invités (un prénom par ligne)'))}<textarea name="guests" rows="5" maxlength="4000">${esc(sample)}</textarea></label>`}
                <label>${esc(i18n('Cartons sans prénom'))}<input type="number" name="blank" min="0" max="60" value="${ro ? 8 : 0}" style="width:5em"></label>
                <div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('size', [['s', i18n('9 × 4,5 cm (6 par page)')], ['l', i18n('9,5 × 6,5 cm (4 par page)')]], 's')}</div>
                ${X.colorSlot('accent', i18n('La couleur'), '#7a1f2b')}${X.colorSlot('paper', i18n('Le fond'), '#fffaf0')}`,
            draw: form => {
                const root = X.root(form, tr, st), cast = X.list(T, tr, root, X.gens(form, 5)).sort((a, b) => a.gen - b.gen || a.sosa - b.sosa).map(a => a.p);
                const guests = ro ? [] : String(form.elements.guests?.value || '').split('\n').map(s => s.trim().slice(0, 40)).filter(Boolean).slice(0, 120);
                const seats = [...guests, ...Array(Math.max(0, Math.min(60, Number(form.elements.blank.value) || 0))).fill('')];
                if (!seats.length) return {empty: T.empty(i18n('Écris au moins un prénom, ou choisis des cartons sans prénom.'), {icon: '🍽'})};
                const cards = seats.map((g, i) => ({guest: g, p: cast[i % cast.length], an: X.anecdote(T, tr, cast[i % cast.length], notes)}));
                const big = H().segVal(form, 'size') === 'l', w = big ? 95 : 90, h = big ? 65 : 45, rows = big ? 2 : 3, per = 2 * rows, gx = 8, gy = big ? 8 : 6, accent = X.color(form, 'accent', '#7a1f2b'), paper = X.color(form, 'paper', '#fffaf0');
                const r = H().r, x = H().x, x0 = (210 - 2 * w - gx) / 2, y0 = (297 - rows * 2 * h - (rows - 1) * gy) / 2, pages = [];
                const card = ({guest, p, an}, cx0, cy0) => { const cx = cx0 + w / 2;
                    let s = `<rect x="${r(cx0)}" y="${r(cy0)}" width="${w}" height="${2 * h}" fill="${paper}" stroke="#111" stroke-width="0.3" stroke-dasharray="1.5 1"/><line x1="${r(cx0)}" y1="${r(cy0 + h)}" x2="${r(cx0 + w)}" y2="${r(cy0 + h)}" stroke="#999" stroke-width="0.25" stroke-dasharray="3 1.5"/>`;
                    s += `<rect x="${r(cx0 + 3)}" y="${r(cy0 + h + 3)}" width="${w - 6}" height="${h - 6}" fill="none" stroke="${accent}" stroke-width="0.6"/>`;
                    s += guest ? `<text x="${r(cx)}" y="${r(cy0 + h * 1.55)}" text-anchor="middle" font-size="${big ? 12 : 9.5}" font-weight="700" fill="${accent}">${x(guest)}</text>` : `<line x1="${r(cx0 + 14)}" y1="${r(cy0 + h * 1.6)}" x2="${r(cx0 + w - 14)}" y2="${r(cy0 + h * 1.6)}" stroke="#aaa" stroke-width="0.3"/>`;
                    s += `<text x="${r(cx)}" y="${r(cy0 + 2 * h - 6.5)}" text-anchor="middle" font-size="2.6" fill="#555">${x(i18n('Retourne le carton : tu es assis à la place de…'))}</text>`;
                    const ph = h - 15, pw = r(ph * 0.78), tx = cx0 + 6 + pw, chars = Math.floor((cx0 + w - 3 - tx) / (big ? 1.45 : 1.35)), all = H().wrap(an.text, chars), lines = all.slice(0, big ? 8 : 4);
                    if (all.length > lines.length) lines[lines.length - 1] = lines[lines.length - 1].replace(/[\s.,;:]*$/, '…');
                    let b = `<text x="${r(cx)}" y="${r(cy0 + 7)}" text-anchor="middle" font-size="3.4" font-style="italic" fill="${accent}">${x(i18n('Tu es assis à la place de…'))}</text>${H().face(T, p, r(cx0 + 4), r(cy0 + 10), pw, ph)}`;
                    b += `<text x="${r(tx)}" y="${r(cy0 + 14)}" font-size="${big ? 4.4 : 3.8}" font-weight="700">${x(H().wrap(T.name(p), Math.floor(chars / 1.25))[0])}</text><text x="${r(tx)}" y="${r(cy0 + 18.5)}" font-size="2.8" fill="#555">${x(T.life(p))}</text>`;
                    b += H().lines(r(tx), r(cy0 + 23), lines, 2.6, 1.3) + `<text x="${r(tx)}" y="${r(cy0 + h - 2.5)}" font-size="2" fill="#777" font-style="italic">${x(an.from)}</text>`;
                    return s + `<g transform="rotate(180 ${r(cx)} ${r(cy0 + h / 2)})">${b}</g>`; };
                for (let i = 0; i < cards.length; i += per) { let s = '';
                    cards.slice(i, i + per).forEach((cd, k) => { s += card(cd, x0 + (k % 2) * (w + gx), y0 + Math.floor(k / 2) * (2 * h + gy)); }); pages.push(H().a4(s)); }
                return {pages, title: i18n('Les marque-places'), name: 'marque-places', cards};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<ol class="h-l27-list" data-mp-list style="grid-column:1/-1">${res.cards.map(cd => `<li><b>${esc(cd.guest || i18n('(à écrire à la main)'))}</b> → ${esc(T.name(cd.p))} <span class="h-l26-muted">${esc(cd.an.text.slice(0, 90))}${cd.an.text.length > 90 ? '…' : ''}</span></li>`).join('')}</ol>`)});
        X.setup(c.form, 'marque-places');
        X.acts(host, T, c, [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'marque-places.csv', make: () => Y().csv([[i18n('Invité'), i18n('Ancêtre'), i18n('Dates'), i18n('Anecdote')], ...(c.last?.cards || []).map(cd => [cd.guest, T.name(cd.p), T.life(cd.p), cd.an.text])])}]);
    }
    F.push({key: 'marque-places', group: 'creer', icon: '🍽', title: 'Les marque-places « Tu es assis à la place de… »', desc: 'Un carton plié par invité : son prénom devant, et au dos l’ancêtre dont il prend la place, avec une anecdote vraie tirée de sa fiche.', render: renderPlaceCards});
    ext.tresorRelated['marque-places'] = [[i18n('🍽 Le plan de table des cousins'), () => ext.tresors.open('plan-table-cousins')]];

    /* ═════════ 🥤 2. Les sous-verres des ancêtres ═════════ */
    async function renderCoasters(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '🥤'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Des sous-verres ronds à découper : le portrait, le nom, les dates et le lieu de naissance de chaque ancêtre. Colle-les sur du carton épais ou du liège, puis protège-les avec du vernis colle.'))}</p>`,
            controls: `${X.rootSel(T, tr, st)}${X.gensSeg([2, 3, 4, 5], 4)}
                <div><span class="pk-lab">${esc(i18n('Le diamètre'))}</span>${H().seg('d', [['90', '9 cm'], ['100', '10 cm']], '90')}</div>
                <label class="checkbox-line"><input type="checkbox" name="back"> ${esc(i18n('Avec une page de dos (impression recto verso)'))}</label>
                ${X.colorSlot('ring', i18n('Le cercle'), '#2f4858')}${X.colorSlot('paper', i18n('Le fond'), '#f6efe2')}`,
            draw: form => {
                const root = X.root(form, tr, st), list = X.list(T, tr, root, X.gens(form, 4)).sort((a, b) => a.sosa - b.sosa), d = Number(H().segVal(form, 'd')) || 90, R = d / 2, ring = X.color(form, 'ring', '#2f4858'), paper = X.color(form, 'paper', '#f6efe2');
                const rows = d <= 92 ? 3 : 2, per = 2 * rows, r = H().r, x = H().x, gap = 4, y0 = (297 - rows * d - (rows - 1) * gap) / 2 + R, xs = [105 - R - 3, 105 + R + 3], pages = [];
                const coaster = ({p}, cx, cy) => { const id = X.uid(), a = R - 8.5;
                    let s = `<circle cx="${r(cx)}" cy="${r(cy)}" r="${R}" fill="${paper}" stroke="#111" stroke-width="0.35" stroke-dasharray="1.6 1"/><circle cx="${r(cx)}" cy="${r(cy)}" r="${R - 2.5}" fill="none" stroke="${ring}" stroke-width="3"/>`;
                    s += `<path id="${id}" d="M${r(cx - a)},${r(cy)} A${a},${a} 0 0 1 ${r(cx + a)},${r(cy)}" fill="none"/><text font-size="3.8" font-weight="700" fill="${ring}" letter-spacing="0.5"><textPath href="#${id}" startOffset="50%" text-anchor="middle">${x(i18n('Famille {name}', {name: (p.last || '').toUpperCase()}))}</textPath></text>`;
                    s += X.disc(T, p, cx, cy - R * 0.2, R * 0.3, ring);
                    const nm = H().wrap(T.name(p), Math.floor(d / 4.2)).slice(0, 2), ny = cy + R * 0.27;
                    s += H().lines(r(cx), r(ny), nm, 4.4, 1.2, `text-anchor="middle" font-weight="700" fill="${ring}"`);
                    const yy = ny + (nm.length - 1) * 5.3; s += `<text x="${r(cx)}" y="${r(yy + 5)}" text-anchor="middle" font-size="3.4">${x(T.life(p))}</text>`;
                    const pl = X.short(T.place(tr, p.bplace)); if (pl) s += `<text x="${r(cx)}" y="${r(yy + 9.5)}" text-anchor="middle" font-size="3" fill="#555">${x(H().wrap(pl, Math.floor(d / 3.6))[0])}</text>`;
                    return s; };
                const backOf = ({p, sosa, gen}, cx, cy) => `<circle cx="${r(cx)}" cy="${r(cy)}" r="${R}" fill="${ring}"/><circle cx="${r(cx)}" cy="${r(cy)}" r="${R - 4}" fill="none" stroke="${paper}" stroke-width="0.6"/><text x="${r(cx)}" y="${r(cy + 4)}" text-anchor="middle" font-size="${r(R * 0.55)}" font-weight="800" fill="${paper}">${x(Y().ini(p))}</text><text x="${r(cx)}" y="${r(cy + R * 0.55)}" text-anchor="middle" font-size="3.4" fill="${paper}">${x(gen ? i18n('Sosa {n} · génération {g}', {n: String(sosa), g: String(gen + 1)}) : T.name(p))}</text>`;
                for (let i = 0; i < list.length; i += per) { let s = '', b = '';
                    list.slice(i, i + per).forEach((a, k) => { const cy = y0 + Math.floor(k / 2) * (d + gap); s += coaster(a, xs[k % 2], cy); b += backOf(a, xs[1 - (k % 2)], cy); });
                    pages.push(H().a4(s)); if (form.elements.back.checked) pages.push(H().a4(b)); }
                return {pages, title: i18n('Les sous-verres des ancêtres'), name: 'sous-verres', list};
            }});
        X.setup(c.form, 'sous-verres'); X.acts(host, T, c);
    }
    F.push({key: 'sous-verres', group: 'creer', icon: '🥤', title: 'Les sous-verres des ancêtres', desc: 'Des ronds à découper, un par ancêtre : son portrait, son nom, ses dates et son village, à coller sur du carton ou du liège.', render: renderCoasters});
    ext.tresorRelated['sous-verres'] = [[i18n('🧲 Les portraits-aimants'), () => ext.tresors.open('portraits-aimants')]];

    /* ═════════ 🖼 3. Le cadre photo géant pour la cousinade ═════════ */
    async function renderBigFrame(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '🖼'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un grand cadre à tenir devant soi pour les photos de la cousinade : imprimé en plusieurs feuilles A4 à assembler grâce aux repères, avec en bas la frise de la famille. Colle-le sur un grand carton, puis découpe le milieu.'))}</p>`,
            controls: `${X.rootSel(T, tr, st)}
                <label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('La cousinade {name} {year}', {name: X.surname(T, tr, st), year: String(X.year())}))}"></label>
                <div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('grid', [['2x2', '37 × 52 cm'], ['3x2', '55 × 52 cm'], ['3x3', '55 × 78 cm'], ['4x3', '73 × 78 cm']], '3x2')}</div>
                <label>${esc(i18n('Largeur du bord (cm)'))}<input type="number" name="border" min="8" max="20" value="12" style="width:5em"></label>
                ${X.colorSlot('frame', i18n('Le cadre'), '#1f4e9a')}${X.colorSlot('ink', i18n('Les écritures'), '#ffffff')}`,
            draw: form => {
                const root = X.root(form, tr, st), [cols, rows] = (H().segVal(form, 'grid') || '3x2').split('x').map(Number), W = cols * 180 + 10, Hh = rows * 257 + 10;
                const b = Math.max(80, Math.min(200, (Number(form.elements.border.value) || 12) * 10)), frame = X.color(form, 'frame', '#1f4e9a'), ink = X.color(form, 'ink', '#ffffff'), r = H().r, x = H().x, title = form.elements.title.value.trim();
                const lin = X.list(T, tr, root, 7), dated = lin.map(a => a.p).filter(p => p.by).sort((a, b2) => a.by - b2.by), n = Math.min(dated.length, Math.floor((W - b) / 32)), people = dated.filter((_, i) => n && (dated.length <= n || i % Math.ceil(dated.length / n) === 0)).slice(0, n);
                let s = `<rect width="${W}" height="${Hh}" fill="${frame}"/><rect x="${b}" y="${b}" width="${W - 2 * b}" height="${Hh - 2 * b}" fill="#fff" stroke="#111" stroke-width="0.8" stroke-dasharray="6 4"/>`;
                s += `<text x="${W / 2}" y="${Hh / 2}" text-anchor="middle" font-size="12" fill="#aaa">${x(i18n('à découper : ici, les visages !'))}</text>`;
                const fs = Math.min(b * 0.4, (W - 60) * 1.8 / Math.max(8, title.length)); s += `<text x="${W / 2}" y="${r(b * 0.55)}" text-anchor="middle" font-size="${r(fs)}" font-weight="800" fill="${ink}">${x(title)}</text>`;
                const y0 = people[0]?.by || X.year(), y1 = X.year(), ax = Hh - b * 0.2, X0 = b * 0.5, X1 = W - b * 0.5, xa = y => X0 + (y - y0) / Math.max(1, y1 - y0) * (X1 - X0);
                s += `<text x="${W / 2}" y="${r(b * 0.55 + fs * 0.55)}" text-anchor="middle" font-size="${r(Math.min(9, fs * 0.35))}" fill="${ink}">${x(i18n('{n} ancêtres, de {a} à aujourd’hui', {n: String(lin.length), a: String(y0)}))}</text>`;
                s += `<line x1="${r(X0)}" y1="${r(ax)}" x2="${r(X1)}" y2="${r(ax)}" stroke="${ink}" stroke-width="1.2"/>`;
                for (let y = Math.ceil(y0 / 25) * 25; y <= y1; y += 25) s += `<line x1="${r(xa(y))}" y1="${r(ax - 2.5)}" x2="${r(xa(y))}" y2="${r(ax + 2.5)}" stroke="${ink}" stroke-width="0.8"/><text x="${r(xa(y))}" y="${r(ax + 9)}" text-anchor="middle" font-size="5.5" fill="${ink}">${y}</text>`;
                const slot = (X1 - X0) / Math.max(1, people.length), pr = Math.min(b * 0.17, slot * 0.36);
                people.forEach((p, i) => { const sx = X0 + (i + 0.5) * slot, sy = Hh - b + pr + 8, fz = Math.min(5, slot / 6.5);
                    s += X.disc(T, p, sx, sy, pr, ink) + `<text x="${r(sx)}" y="${r(sy + pr + fz + 2)}" text-anchor="middle" font-size="${r(fz)}" font-weight="700" fill="${ink}">${x(H().wrap(T.name(p), Math.floor(slot / (fz * 0.55)))[0])}</text><text x="${r(sx)}" y="${r(sy + pr + 2 * fz + 3)}" text-anchor="middle" font-size="${r(fz * 0.85)}" fill="${ink}">${x(T.life(p))}</text>`;
                    s += `<line x1="${r(sx)}" y1="${r(sy + pr + 2 * fz + 5)}" x2="${r(xa(p.by))}" y2="${r(ax)}" stroke="${ink}" stroke-width="0.4" opacity="0.8"/><circle cx="${r(xa(p.by))}" cy="${r(ax)}" r="1.6" fill="${ink}"/>`; });
                const names = [...new Set(lin.map(a => (a.p.last || '').toUpperCase()).filter(Boolean))].slice(0, 8).join('  ·  '), vs = Math.min(b * 0.22, (Hh - 2 * b) * 1.7 / Math.max(10, names.length));
                [[b / 2, -90], [W - b / 2, 90]].forEach(([cx, rot]) => { s += `<text x="${r(cx)}" y="${r(Hh / 2)}" transform="rotate(${rot} ${r(cx)} ${r(Hh / 2)})" text-anchor="middle" dominant-baseline="middle" font-size="${r(vs)}" font-weight="700" letter-spacing="1" fill="${ink}">${x(names)}</text>`; });
                const pages = X.big(s, W, Hh, title || i18n('Le cadre photo géant'), [i18n('1. Imprime toutes les feuilles à 100 % (taille réelle).'), i18n('2. Assemble-les dans l’ordre A1, A2… en recouvrant les bandes bleues ; aligne les croix rouges.'), i18n('3. Colle le tout sur un grand carton, laisse sécher, puis découpe le rectangle du milieu en suivant les pointillés.'), i18n('4. Chacun passe la tête dans le cadre : clic !')]);
                return {pages, title: title || i18n('Le cadre photo géant'), name: 'cadre-photo-geant'};
            }});
        X.setup(c.form, 'cadre-photo'); X.acts(host, T, c);
    }
    F.push({key: 'cadre-photo', group: 'creer', icon: '🖼', title: 'Le cadre photo géant de la cousinade', desc: 'Un grand cadre à tenir pour les photos de groupe, imprimé en feuilles A4 à assembler (avec les repères), la frise de la famille en bas.', render: renderBigFrame});
    ext.tresorRelated['cadre-photo'] = [[i18n('📸 Le gabarit de la photo de groupe'), () => ext.tresors.open('gabarit-photo')], [i18n('🎪 Le kit de la cousinade'), () => ext.tresors.open('kit-cousinade')]];

    /* ═════════ 🌳 4. L'arbre vivant à jouer dans le jardin ═════════ */
    const LIVE_STEPS = [N('Avant : imprime une fiche par ancêtre, perce les deux trous et passe une ficelle pour la porter autour du cou. Prépare les rubans (voir la liste).'),
        N('Sur l’herbe, marque les places avec des piquets, des cailloux ou de la craie, en suivant le plan : le premier rang devant, les plus anciens au fond.'),
        N('Distribue les fiches : chacun devient un ancêtre. Les plus jeunes peuvent jouer leurs propres arrière-grands-parents !'),
        N('Appelle les joueurs rang par rang, du plus ancien au plus récent : chacun lit à voix haute son nom, ses dates et son métier, puis va à sa place.'),
        N('Chaque joueur tend un ruban vers son père et un autre vers sa mère, de la couleur indiquée sur sa fiche. Les époux se tiennent par un ruban de la troisième couleur.'),
        N('Quand tout l’arbre est tendu, prends la photo d’en haut (d’une fenêtre ou d’un escabeau) : l’arbre de la famille, en vrai !'),
        N('Pour finir : chacun pose une question à son « enfant » dans l’arbre, ou raconte ce qu’il sait de la personne qu’il joue.')];
    async function renderLivingTree(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '🌳'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une animation pour la fête de famille : chacun joue un ancêtre, porte sa fiche, et se place sur la pelouse selon le plan. Puis on tend les rubans entre parents et enfants : l’arbre prend vie. Le plan, les fiches, la liste des rubans et le déroulé s’impriment ensemble.'))}</p>`,
            controls: `${X.rootSel(T, tr, st)}${X.gensSeg([3, 4, 5], 4)}
                <label>${esc(i18n('Écart entre les places (m)'))}<input type="number" name="step" min="0.8" max="4" step="0.1" value="1.5" style="width:5em"></label>
                ${X.colorSlot('cf', i18n('Ruban vers le père'), '#2a7de1')}${X.colorSlot('cm', i18n('Ruban vers la mère'), '#d2483f')}${X.colorSlot('cc', i18n('Ruban entre époux'), '#e0a800')}`,
            draw: form => {
                const root = X.root(form, tr, st), gens = X.gens(form, 4), step = Math.max(0.8, Math.min(4, Number(String(form.elements.step.value).replace(',', '.')) || 1.5)), r = H().r, x = H().x;
                const cf = X.color(form, 'cf', '#2a7de1'), cm = X.color(form, 'cm', '#d2483f'), cc = X.color(form, 'cc', '#e0a800'), list = X.list(T, tr, root, gens), by = new Map(list.map(a => [a.sosa, a]));
                const Wm = 2 ** (gens - 1) * step, gapY = step * 1.4, Hm = (gens - 1) * gapY, pos = a => ({x: (a.sosa - 2 ** a.gen + 0.5) / 2 ** a.gen * Wm, y: (gens - 1 - a.gen) * gapY});
                const ribbons = []; list.forEach(a => { const me = pos(a); [[2 * a.sosa, cf, 'f'], [2 * a.sosa + 1, cm, 'm']].forEach(([s2, col, k]) => { const q = by.get(s2); if (!q) return; const o = pos(q); ribbons.push({a, q, col, k, len: Math.ceil((Math.hypot(me.x - o.x, me.y - o.y) + 1) * 2) / 2}); });
                    if (a.sosa % 2 === 0 && by.get(a.sosa + 1)) { const o = pos(by.get(a.sosa + 1)); ribbons.push({a, q: by.get(a.sosa + 1), col: cc, k: 'c', len: Math.ceil((Math.hypot(me.x - o.x, me.y - o.y) + 1) * 2) / 2}); } });
                const tot = k => ribbons.filter(b2 => b2.k === k), sum = l => String(l.reduce((t, b2) => t + b2.len, 0)).replace('.', ','), KL = {f: [cf, i18n('Vers le père')], m: [cm, i18n('Vers la mère')], c: [cc, i18n('Entre les époux')]};
                // le plan des places
                const k = Math.min(186 / Math.max(Wm, 1), 190 / Math.max(Hm, 1)), ox = 105 - Wm * k / 2, oy = 40, P = a => { const o = pos(a); return [ox + o.x * k, oy + o.y * k]; };
                let s = `<text x="105" y="16" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('L’arbre vivant : le plan des places'))}</text><text x="105" y="24" text-anchor="middle" font-size="4">${x(i18n('Terrain de {w} × {h} m environ · {n} joueurs', {w: String(Math.ceil(Wm + 2)), h: String(Math.ceil(Hm + 3)), n: String(list.length)}))}</text>`;
                s += `<text x="105" y="34" text-anchor="middle" font-size="3.4" fill="#555">${x(i18n('↑ le fond : les plus anciens'))}</text><text x="105" y="${r(oy + Hm * k + 14)}" text-anchor="middle" font-size="3.4" fill="#555">${x(i18n('↓ le devant : le photographe est ici'))}</text>`;
                ribbons.forEach(b2 => { const [x1, y1] = P(b2.a), [x2, y2] = P(b2.q); s += `<line x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}" stroke="${b2.col}" stroke-width="0.9"${b2.k === 'c' ? ' stroke-dasharray="2 1.2"' : ''}/>`; });
                const rad = Math.min(5.5, step * k * 0.42);
                list.forEach(a => { const [px, py] = P(a); s += `<circle cx="${r(px)}" cy="${r(py)}" r="${r(rad)}" fill="#fff" stroke="#111" stroke-width="0.4"/><text x="${r(px)}" y="${r(py + rad * 0.35)}" text-anchor="middle" font-size="${r(rad * 0.9)}" font-weight="700">${a.sosa}</text><text x="${r(px)}" y="${r(py + rad + 3)}" text-anchor="middle" font-size="${r(Math.min(3, rad * 0.6))}">${x(Y().first(a.p))}</text>`; });
                let ly = oy + Hm * k + 26; Object.entries(KL).forEach(([kk, [col, lab]]) => { const l = tot(kk); s += `<rect x="20" y="${r(ly - 3.5)}" width="10" height="4" fill="${col}" stroke="#111" stroke-width="0.3"/><text x="34" y="${r(ly)}" font-size="4">${x(i18n('{label} : {n} rubans, {m} m en tout', {label: lab, n: String(l.length), m: sum(l)}))}</text>`; ly += 7; });
                s += `<text x="20" y="${r(ly + 2)}" font-size="3.4" fill="#555">${x(i18n('Le numéro de chaque place est le numéro Sosa de l’ancêtre ; une place sans numéro reste vide.'))}</text>`;
                const pages = [H().a4(s)];
                // les rubans, un par un, et le déroulé
                let d = `<text x="105" y="18" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('Le déroulé de l’animation'))}</text>`, yy = 32;
                LIVE_STEPS.forEach((t, i) => { const l = H().wrap(`${i + 1}. ${i18n(t)}`, 92); d += H().lines(18, yy, l, 4, 1.35); yy += l.length * 5.4 + 3; });
                d += `<text x="18" y="${r(yy + 6)}" font-size="5" font-weight="700">${x(i18n('Les rubans à préparer'))}</text>`; yy += 14;
                ribbons.slice(0, 40).forEach(b2 => { if (yy > 285) return; d += `<rect x="18" y="${r(yy - 3)}" width="8" height="3.5" fill="${b2.col}" stroke="#111" stroke-width="0.25"/><text x="30" y="${r(yy)}" font-size="3.4">${x(`${b2.a.sosa} ${Y().first(b2.a.p)} → ${b2.q.sosa} ${Y().first(b2.q.p)} · ${String(b2.len).replace('.', ',')} m`)}</text>`; yy += 5; });
                pages.push(H().a4(d));
                // une fiche à porter par joueur (A6, 4 par page)
                for (let i = 0; i < list.length; i += 4) { let f = '';
                    list.slice(i, i + 4).forEach((a, j) => { const bx = (j % 2) * 105, byy = Math.floor(j / 2) * 148.5, p = a.p, fa = by.get(2 * a.sosa), mo = by.get(2 * a.sosa + 1), kid = a.gen ? by.get(Math.floor(a.sosa / 2)) : null, side = a.gen ? (a.sosa < 1.5 * 2 ** a.gen ? cf : cm) : '#555';
                        f += `<rect x="${bx + 1}" y="${r(byy + 1)}" width="103" height="146.5" fill="#fff" stroke="#999" stroke-width="0.3" stroke-dasharray="2 1.2"/><circle cx="${bx + 30}" cy="${r(byy + 8)}" r="2.2" fill="none" stroke="#111" stroke-width="0.3"/><circle cx="${bx + 75}" cy="${r(byy + 8)}" r="2.2" fill="none" stroke="#111" stroke-width="0.3"/><text x="${bx + 52.5}" y="${r(byy + 9)}" text-anchor="middle" font-size="2.4" fill="#777">${x(i18n('perce ici'))}</text>`;
                        f += `<circle cx="${bx + 20}" cy="${r(byy + 30)}" r="11" fill="${side}"/><text x="${bx + 20}" y="${r(byy + 34)}" text-anchor="middle" font-size="11" font-weight="800" fill="#fff">${a.sosa}</text>${H().face(T, p, bx + 40, r(byy + 15), 30, 38)}`;
                        f += H().lines(bx + 52.5, r(byy + 64), H().wrap(T.name(p), 24).slice(0, 2), 6, 1.15, 'text-anchor="middle" font-weight="700"') + `<text x="${bx + 52.5}" y="${r(byy + 79)}" text-anchor="middle" font-size="4.2">${x(T.life(p))}</text>`;
                        if (p.occ) f += `<text x="${bx + 52.5}" y="${r(byy + 85)}" text-anchor="middle" font-size="3.6" fill="#555">${x(H().wrap(p.occ, 36)[0])}</text>`;
                        f += `<text x="${bx + 8}" y="${r(byy + 96)}" font-size="4" font-weight="700">${x(i18n('Ta place : rang {row}, numéro {n}', {row: String(gens - a.gen), n: String(a.sosa)}))}</text>`;
                        let ry = byy + 105; [[fa, cf, N('Ton ruban vers ton père : {name}')], [mo, cm, N('Ton ruban vers ta mère : {name}')], [kid, '#888', N('Ton enfant dans l’arbre : {name}')]].forEach(([q, col, txt]) => { if (!q) return;
                            f += `<rect x="${bx + 8}" y="${r(ry - 3.2)}" width="7" height="3.6" fill="${col}" stroke="#111" stroke-width="0.25"/>${H().lines(bx + 18, r(ry), H().wrap(i18n(txt, {name: `${q.sosa} · ${T.name(q.p)}`}), 40).slice(0, 2), 3.4, 1.25)}`; ry += 10; }); });
                    pages.push(H().a4(f)); }
                return {pages, title: i18n('L’arbre vivant'), name: 'arbre-vivant', list, ribbons};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<p class="h-l21-note" data-lt-sum style="grid-column:1/-1">${esc(i18n('{n} joueurs, {m} rubans : le plan, le déroulé, puis une fiche à porter par joueur.', {n: String(res.list.length), m: String(res.ribbons.length)}))}</p>`)});
        X.setup(c.form, 'arbre-vivant'); X.acts(host, T, c);
    }
    F.push({key: 'arbre-vivant', group: 'jouer', icon: '🌳', title: 'L’arbre vivant à jouer dans le jardin', desc: 'Chacun joue un ancêtre : une fiche à porter, le plan des places sur la pelouse, des rubans de couleur entre parents et enfants, et le déroulé de l’animation.', render: renderLivingTree});
    ext.tresorRelated['arbre-vivant'] = [[i18n('🎪 Le kit de la cousinade'), () => ext.tresors.open('kit-cousinade')]];

    /* ═════════ 📌 5. La carte murale à punaises et fils ═════════ */
    const THREADS = [['#d62828', N('rouge')], ['#1d4ed8', N('bleu')], ['#2a9d4b', N('vert')], ['#f4c20d', N('jaune')], ['#7b2cbf', N('violet')], ['#f77f00', N('orange')], ['#111111', N('noir')], ['#ff70a6', N('rose')], ['#8d5524', N('marron')], ['#0fa3b1', N('turquoise')], ['#8a8a8a', N('gris')], ['#9ef01a', N('vert clair')]];
    const mx = (lng, z) => (lng + 180) / 360 * 256 * 2 ** z, my = (lat, z) => { const s = Math.sin(Math.max(-85, Math.min(85, lat)) * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; };
    const tileUrl = (z, tx, ty) => (A().offlineTileUrl ? A().offlineTileUrl(z, tx, ty) : `api.php?action=offline_tile&z=${z}&x=${((tx % 2 ** z) + 2 ** z) % 2 ** z}&y=${ty}`);
    /** le cadrage de la carte : le zoom le plus fin où tous les lieux tiennent (mm par pixel de tuile) → {z, s, left, top, X(lng), Y(lat), tiles} */
    X.frameMap = (pts, W, Hh) => { let z = 3, s = 0.3;
        for (let zz = 12; zz >= 2; zz--) { const xs = pts.map(p => mx(p.lng, zz)), ys = pts.map(p => my(p.lat, zz)), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys), fit = Math.min(W * 0.78 / Math.max(w, 1), Hh * 0.78 / Math.max(h, 1));
            if (fit >= 0.3 || zz === 2) { z = zz; s = Math.min(fit, 0.6); break; } }
        const xs = pts.map(p => mx(p.lng, z)), ys = pts.map(p => my(p.lat, z)), left = (Math.max(...xs) + Math.min(...xs)) / 2 - W / 2 / s, top = (Math.max(...ys) + Math.min(...ys)) / 2 - Hh / 2 / s, r = H().r;
        let tiles = ''; for (let tx = Math.floor(left / 256); tx <= Math.floor((left + W / s) / 256); tx++) for (let ty = Math.max(0, Math.floor(top / 256)); ty <= Math.min(2 ** z - 1, Math.floor((top + Hh / s) / 256)); ty++)
            tiles += `<image href="${esc(tileUrl(z, tx, ty))}" x="${r((tx * 256 - left) * s)}" y="${r((ty * 256 - top) * s)}" width="${r(256 * s + 0.15)}" height="${r(256 * s + 0.15)}" preserveAspectRatio="none"/>`;
        const mpp = 156543.03 * Math.cos(((Math.max(...pts.map(p => p.lat)) + Math.min(...pts.map(p => p.lat))) / 2) * Math.PI / 180) / 2 ** z;
        return {z, s, tiles, X: lng => (mx(lng, z) - left) * s, Y: lat => (my(lat, z) - top) * s, kmPerMm: mpp / s / 1000}; };
    async function renderWallMap(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), all = Y().places(T, tr).sort((a, b) => a.first - b.first || a.name.localeCompare(b.name));
        if (!all.length) { host.innerHTML = T.empty(i18n('Aucun lieu de la famille n’a encore de latitude et de longitude.'), {icon: '📌', hint: i18n('Ouvre un lieu dans Listes › Lieux et place-le sur la carte.')}); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une grande carte à afficher au mur, sur le fond de carte hors ligne de l’app, en feuilles A4 à assembler. Chaque lieu de la famille a son numéro : plante une punaise dessus, puis tends un fil de couleur par ancêtre, de sa naissance à son mariage puis à son décès.'))}</p>`,
            controls: `<label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('Les chemins de la famille {name}', {name: (Y().surname(T, tr) || 'MAZAUD')}))}"></label>
                <div><span class="pk-lab">${esc(i18n('La taille'))}</span>${H().seg('grid', [['2x2', '37 × 52 cm'], ['3x2', '55 × 52 cm'], ['3x3', '55 × 78 cm'], ['4x3', '73 × 78 cm']], '2x2')}</div>
                <label>${esc(i18n('Fils (ancêtres)'))}<input type="number" name="n" min="0" max="12" value="8" style="width:5em"></label>
                <label class="checkbox-line"><input type="checkbox" name="lines" checked> ${esc(i18n('Dessiner les fils sur la carte'))}</label>
                ${X.colorSlot('pin', i18n('Les punaises'), '#c0392b')}`,
            draw: form => {
                const [cols, rows] = (H().segVal(form, 'grid') || '2x2').split('x').map(Number), W = cols * 180 + 10, Hh = rows * 257 + 10, pin = X.color(form, 'pin', '#c0392b'), r = H().r, x = H().x, title = form.elements.title.value.trim();
                const pts = all.slice(0, 99), num = new Map(pts.map((p, i) => [p.id, i + 1])), M = X.frameMap(pts, W, Hh);
                // les fils : naissance → mariage(s) → décès, pour les ancêtres qui ont le plus d'étapes
                const want = Math.max(0, Math.min(12, Number(form.elements.n.value) || 0)), threads = [];
                tr.people.filter(H().safe).forEach(p => { const st2 = []; const add = (id, kind, y) => { const k = num.get(Number(id)); if (k && st2[st2.length - 1]?.k !== k) st2.push({k, kind, y}); };
                    add(p.bplace, 'b', p.by); (tr.fams.get(p.id) || []).filter(f => f.mplace).sort((a, b) => (a.my || 0) - (b.my || 0)).forEach(f => { const o = tr.byId.get(f.a === p.id ? f.b : f.a); if (!o || H().safe(o)) add(f.mplace, 'm', f.my); }); add(p.dplace, 'd', p.dy);
                    if (st2.length >= 2) threads.push({p, st: st2}); });
                const chosen = threads.sort((a, b) => b.st.length - a.st.length || (a.p.by || 9999) - (b.p.by || 9999)).slice(0, want).map((t, i) => ({...t, col: THREADS[i % THREADS.length]}));
                let s = `<rect width="${W}" height="${Hh}" fill="#d7e6f2"/>${M.tiles}`;
                if (form.elements.lines.checked) chosen.forEach(t => { s += `<polyline points="${t.st.map(q => `${r(M.X(pts[q.k - 1].lng))},${r(M.Y(pts[q.k - 1].lat))}`).join(' ')}" fill="none" stroke="${t.col[0]}" stroke-width="1" stroke-dasharray="4 2" opacity="0.85"/>`; });
                pts.forEach((p, i) => { const px = M.X(p.lng), py = M.Y(p.lat); s += `<circle cx="${r(px)}" cy="${r(py)}" r="4.2" fill="${pin}" stroke="#fff" stroke-width="0.8"/><text x="${r(px)}" y="${r(py + 1.5)}" text-anchor="middle" font-size="4" font-weight="800" fill="#fff" font-family="system-ui,sans-serif">${i + 1}</text>`;
                    s += `<text x="${r(px + 6)}" y="${r(py + 1.6)}" font-size="4.6" font-weight="700" fill="#111" stroke="#fff" stroke-width="1.2" paint-order="stroke" font-family="system-ui,sans-serif">${x(X.short(p.name))}</text>`; });
                const tw = Math.min(W - 40, Math.max(120, title.length * 6.2 + 20)); s += `<rect x="15" y="15" width="${r(tw)}" height="22" fill="#fffdf6" stroke="#111" stroke-width="0.8"/><text x="${r(15 + tw / 2)}" y="31" text-anchor="middle" font-size="11" font-weight="800">${x(title)}</text>`;
                const nice = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000].find(v => v / M.kmPerMm >= 40) || 2000, bl = nice / M.kmPerMm;
                s += `<rect x="15" y="${r(Hh - 22)}" width="${r(bl + 10)}" height="14" fill="#fffdf6" stroke="#111" stroke-width="0.4"/><rect x="20" y="${r(Hh - 13)}" width="${r(bl)}" height="2" fill="#111"/><text x="20" y="${r(Hh - 15)}" font-size="4" font-family="system-ui,sans-serif">${x(i18n('{n} km', {n: String(nice)}))}</text>`;
                const leg = []; pts.forEach((p, i) => leg.push(`${i + 1}. ${p.name}${p.first < 9999 ? ` (${p.first})` : ''}${p.who.length ? ' — ' + p.who.slice(0, 3).map(q => T.name(q)).join(', ') : ''}`));
                const KIND = {b: i18n('naissance'), m: i18n('mariage'), d: i18n('décès')}, tl = chosen.map(t => ({col: t.col, txt: `${i18n('Fil {color}', {color: i18n(t.col[1])})} — ${T.name(t.p)} : ${t.st.map(q => `${q.k} (${KIND[q.kind]}${q.y ? ', ' + q.y : ''})`).join(' → ')}`}));
                const legend = []; let g = `<text x="105" y="16" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('La légende de la carte'))}</text><text x="18" y="28" font-size="5" font-weight="700">${x(i18n('Les punaises'))}</text>`, yy = 35;
                const flush = () => { legend.push(H().a4(g)); g = ''; yy = 16; };
                leg.forEach(l => { const w2 = H().wrap(l, 95); if (yy + w2.length * 4.6 > 285) flush(); g += H().lines(18, yy, w2, 3.6, 1.25); yy += w2.length * 4.6 + 0.6; });
                if (tl.length) { if (yy > 260) flush(); g += `<text x="18" y="${r(yy + 6)}" font-size="5" font-weight="700">${x(i18n('Les fils à tendre'))}</text>`; yy += 13;
                    tl.forEach(t => { const w2 = H().wrap(t.txt, 88); if (yy + w2.length * 4.8 > 285) flush(); g += `<rect x="18" y="${r(yy - 3)}" width="8" height="3.6" fill="${t.col[0]}" stroke="#111" stroke-width="0.25"/>${H().lines(30, yy, w2, 3.6, 1.3)}`; yy += w2.length * 4.8 + 1.5; }); }
                flush();
                const pages = X.big(s, W, Hh, title || i18n('La carte murale'), [i18n('1. Imprime toutes les feuilles à 100 % et assemble-les (bandes bleues, croix rouges).'), i18n('2. Colle la carte sur un panneau de liège ou de carton épais.'), i18n('3. Plante une punaise sur chaque numéro.'), i18n('4. Pour chaque fil de la légende, noue le fil sur la première punaise et tends-le de punaise en punaise, dans l’ordre.'), i18n('Fond de carte hors ligne de l’app (Natural Earth, domaine public, et contours des communes).')]);
                return {pages: [pages[0], ...legend, ...pages.slice(1)], title: title || i18n('La carte murale'), name: 'carte-murale', pts, tl};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<div style="grid-column:1/-1" data-wm-legend><ol class="h-l27-list">${res.pts.map(p => `<li><b>${esc(p.name)}</b>${p.first < 9999 ? ` · ${p.first}` : ''}</li>`).join('')}</ol>${res.tl.length ? `<ul class="h-l27-list" data-wm-threads>${res.tl.map(t => `<li>${X.sw(t.col[0])}${esc(t.txt)}</li>`).join('')}</ul>` : ''}<p class="h-l21-note">${H().src('https://www.naturalearthdata.com/about/terms-of-use/', i18n('Carte du monde : Natural Earth (domaine public)'))}</p></div>`)});
        X.setup(c.form, 'carte-murale'); X.acts(host, T, c);
    }
    F.push({key: 'carte-murale', group: 'lieux', icon: '📌', title: 'La carte murale à punaises et fils', desc: 'Une grande carte en feuilles A4 à assembler, les lieux de la famille numérotés, la légende, et quels fils tendre de la naissance au mariage puis au décès.', render: renderWallMap});
    ext.tresorRelated['carte-murale'] = [[i18n('🏴‍☠️ La carte au trésor du village'), () => ext.tresors.open('carte-tresor')]];

    /* ═════════ 🧤 6. Les marionnettes à doigts ═════════ */
    const ERA = {1800: N('Avant 1850'), 1850: N('1850 – 1890'), 1900: N('1890 – 1925'), 1930: N('1925 – 1960')};
    /** une marionnette (figure 44 × 72 mm et son anneau à enrouler autour du doigt) */
    X.puppet = (T, p, x0, y0, L, color) => { const r = H().r, x = H().x, era = H().eraOf(p.by ? p.by + 25 : null), fem = p.gender === 'female', cx = x0 + Math.max(L, 46) / 2, c = (a, b) => (color ? a : b);
        const PAL = {1800: ['#7f5539', '#ede0d4', '#386641'], 1850: ['#1d3557', '#f1faee', '#6b705c'], 1900: ['#3d405b', '#f2cc8f', '#81b29a'], 1930: ['#5f0f40', '#e9d8a6', '#0f4c5c']}[era];
        let s = `<path d="M${r(cx - 22)},${r(y0 + 1)} H${r(cx + 22)} V${r(y0 + 72)} H${r(cx + L / 2)} V${r(y0 + 92)} H${r(cx - L / 2)} V${r(y0 + 72)} H${r(cx - 22)} Z" fill="#fff" stroke="#111" stroke-width="0.3" stroke-dasharray="1.6 1"/>`;
        // le corps et les habits de l'époque
        if (fem) s += `<path d="M${r(cx - 8)},${r(y0 + 29)} L${r(cx + 8)},${r(y0 + 29)} L${r(cx + (era === '1930' ? 13 : 18))},${r(y0 + 64)} L${r(cx - (era === '1930' ? 13 : 18))},${r(y0 + 64)} Z" fill="${c(PAL[0], '#fff')}" stroke="#111" stroke-width="0.4"/>${era !== '1930' ? `<path d="M${r(cx - 7)},${r(y0 + 40)} L${r(cx + 7)},${r(y0 + 40)} L${r(cx + 10)},${r(y0 + 62)} L${r(cx - 10)},${r(y0 + 62)} Z" fill="${c(PAL[1], '#fff')}" stroke="#111" stroke-width="0.3"/>` : ''}`;
        else s += `<path d="M${r(cx - 9)},${r(y0 + 29)} L${r(cx + 9)},${r(y0 + 29)} L${r(cx + (era === '1850' ? 14 : 10))},${r(y0 + 52)} L${r(cx - (era === '1850' ? 14 : 10))},${r(y0 + 52)} Z" fill="${c(era === '1850' ? '#3a6ea5' : PAL[0], '#fff')}" stroke="#111" stroke-width="0.4"/><rect x="${r(cx - 8)}" y="${r(y0 + 52)}" width="7" height="12" fill="${c(PAL[2], '#fff')}" stroke="#111" stroke-width="0.3"/><rect x="${r(cx + 1)}" y="${r(y0 + 52)}" width="7" height="12" fill="${c(PAL[2], '#fff')}" stroke="#111" stroke-width="0.3"/>${era === '1900' || era === '1930' ? `<path d="M${r(cx - 2)},${r(y0 + 29)} L${r(cx)},${r(y0 + 38)} L${r(cx + 2)},${r(y0 + 29)}" fill="${c(PAL[1], '#fff')}" stroke="#111" stroke-width="0.3"/>` : ''}`;
        s += `<line x1="${r(cx - 8)}" y1="${r(y0 + 31)}" x2="${r(cx - 15)}" y2="${r(y0 + 46)}" stroke="#111" stroke-width="2.4" stroke-linecap="round"/><line x1="${r(cx + 8)}" y1="${r(y0 + 31)}" x2="${r(cx + 15)}" y2="${r(y0 + 46)}" stroke="#111" stroke-width="2.4" stroke-linecap="round"/>`;
        // la tête (portrait ou visage dessiné) et le chapeau ou la coiffe
        const u = T.portraitUrl(p); s += u ? X.disc(T, p, cx, y0 + 17, 10) : `<circle cx="${r(cx)}" cy="${r(y0 + 17)}" r="10" fill="${c('#f6d5b5', '#fff')}" stroke="#111" stroke-width="0.4"/><circle cx="${r(cx - 3.5)}" cy="${r(y0 + 16)}" r="0.9" fill="#111"/><circle cx="${r(cx + 3.5)}" cy="${r(y0 + 16)}" r="0.9" fill="#111"/><path d="M${r(cx - 3)},${r(y0 + 21)} q3,2.5 6,0" fill="none" stroke="#111" stroke-width="0.5"/>`;
        const hat = fem ? {1800: `<path d="M${r(cx - 11)},${r(y0 + 15)} Q${r(cx)},${r(y0 - 1)} ${r(cx + 11)},${r(y0 + 15)} L${r(cx + 12)},${r(y0 + 19)} Q${r(cx)},${r(y0 + 9)} ${r(cx - 12)},${r(y0 + 19)} Z" fill="#fff" stroke="#111" stroke-width="0.4"/>`,
            1850: `<path d="M${r(cx - 11)},${r(y0 + 13)} Q${r(cx)},${r(y0 - 3)} ${r(cx + 11)},${r(y0 + 13)} L${r(cx + 13)},${r(y0 + 22)} L${r(cx + 9)},${r(y0 + 14)} Q${r(cx)},${r(y0 + 7)} ${r(cx - 9)},${r(y0 + 14)} L${r(cx - 13)},${r(y0 + 22)} Z" fill="#fff" stroke="#111" stroke-width="0.4"/>`,
            1900: `<circle cx="${r(cx)}" cy="${r(y0 + 5)}" r="5" fill="${c('#6f4518', '#fff')}" stroke="#111" stroke-width="0.4"/><path d="M${r(cx - 10)},${r(y0 + 14)} Q${r(cx)},${r(y0 + 4)} ${r(cx + 10)},${r(y0 + 14)}" fill="${c('#6f4518', '#fff')}" stroke="#111" stroke-width="0.4"/>`,
            1930: `<path d="M${r(cx - 12)},${r(y0 + 14)} Q${r(cx - 10)},${r(y0 + 1)} ${r(cx)},${r(y0 + 2)} Q${r(cx + 10)},${r(y0 + 1)} ${r(cx + 12)},${r(y0 + 14)} Z" fill="${c(PAL[0], '#fff')}" stroke="#111" stroke-width="0.4"/>`}[era]
            : {1800: `<path d="M${r(cx - 14)},${r(y0 + 10)} L${r(cx)},${r(y0 + 1)} L${r(cx + 14)},${r(y0 + 10)} L${r(cx)},${r(y0 + 7)} Z" fill="${c('#222', '#fff')}" stroke="#111" stroke-width="0.4"/>`,
                1850: `<rect x="${r(cx - 7)}" y="${r(y0 + 2)}" width="14" height="7" fill="${c('#222', '#fff')}" stroke="#111" stroke-width="0.4"/><ellipse cx="${r(cx)}" cy="${r(y0 + 9)}" rx="14" ry="2" fill="${c('#222', '#fff')}" stroke="#111" stroke-width="0.4"/>`,
                1900: `<rect x="${r(cx - 7)}" y="${r(y0 + 4)}" width="14" height="5" fill="${c('#e9c46a', '#fff')}" stroke="#111" stroke-width="0.4"/><rect x="${r(cx - 7)}" y="${r(y0 + 6.5)}" width="14" height="1.5" fill="${c('#9b2226', '#fff')}"/><ellipse cx="${r(cx)}" cy="${r(y0 + 9)}" rx="13" ry="1.8" fill="${c('#e9c46a', '#fff')}" stroke="#111" stroke-width="0.4"/>`,
                1930: `<ellipse cx="${r(cx)}" cy="${r(y0 + 8.5)}" rx="11" ry="3.5" fill="${c('#22223b', '#fff')}" stroke="#111" stroke-width="0.4"/><line x1="${r(cx)}" y1="${r(y0 + 5)}" x2="${r(cx)}" y2="${r(y0 + 3)}" stroke="#111" stroke-width="0.8"/>`}[era];
        s += hat;
        s += `<text x="${r(cx)}" y="${r(y0 + 67.5)}" text-anchor="middle" font-size="2.9" font-weight="700">${x(H().wrap(T.name(p), 24)[0])}</text><text x="${r(cx)}" y="${r(y0 + 71)}" text-anchor="middle" font-size="2.4">${x(T.life(p))}</text>`;
        // l'anneau : à enrouler autour du doigt, la languette collée dessous
        s += `<line x1="${r(cx - L / 2)}" y1="${r(y0 + 72)}" x2="${r(cx + L / 2)}" y2="${r(y0 + 72)}" stroke="#888" stroke-width="0.25" stroke-dasharray="2 1.2"/><rect x="${r(cx + L / 2 - 8)}" y="${r(y0 + 72)}" width="8" height="20" fill="#e9e9e9"/><text x="${r(cx + L / 2 - 4)}" y="${r(y0 + 83)}" text-anchor="middle" font-size="2.2" fill="#555" transform="rotate(-90 ${r(cx + L / 2 - 4)} ${r(y0 + 83)})">${x(i18n('colle ici'))}</text>`;
        s += `<text x="${r(cx - 4)}" y="${r(y0 + 81)}" text-anchor="middle" font-size="2.6" fill="#555">${x(i18n('enroule autour du doigt'))}</text><text x="${r(cx - 4)}" y="${r(y0 + 86)}" text-anchor="middle" font-size="2.4" fill="#777">${x(i18n(ERA[era]))}</text>`;
        return s; };
    async function renderPuppets(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '🧤'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Des marionnettes à enfiler sur les doigts : chaque ancêtre en habits de son époque (d’après son année de naissance), avec son portrait s’il y en a un. Découpe, enroule l’anneau autour du doigt et colle la languette.'))}</p>`,
            controls: `${X.rootSel(T, tr, st)}${X.gensSeg([2, 3, 4, 5], 3)}
                <div><span class="pk-lab">${esc(i18n('Les doigts'))}</span>${H().seg('finger', [['kid', i18n('d’enfant')], ['adult', i18n('d’adulte')]], 'kid')}</div>
                <label class="checkbox-line"><input type="checkbox" name="color" checked> ${esc(i18n('En couleurs (sinon, à colorier)'))}</label>`,
            draw: form => {
                const root = X.root(form, tr, st), list = X.list(T, tr, root, X.gens(form, 3)).sort((a, b) => a.sosa - b.sosa).map(a => a.p), L = H().segVal(form, 'finger') === 'adult' ? 75 : 58, cw = Math.max(L, 46) + 4, cols = Math.floor(190 / cw), per = cols * 3, pages = [];
                for (let i = 0; i < list.length; i += per) { let s = ''; const x0 = (210 - cols * cw) / 2 + 2;
                    list.slice(i, i + per).forEach((p, k) => { s += X.puppet(T, p, x0 + (k % cols) * cw, 8 + Math.floor(k / cols) * 96, L, form.elements.color.checked); });
                    s += `<text x="105" y="293" text-anchor="middle" font-size="3" fill="#555">${H().x(i18n('Imprime à 100 % : l’anneau mesure {n} cm avec la languette.', {n: String(L / 10).replace('.', ',')}))}</text>`; pages.push(H().a4(s)); }
                return {pages, title: i18n('Les marionnettes à doigts'), name: 'marionnettes-doigts'};
            }});
        X.setup(c.form, 'marionnettes'); X.acts(host, T, c);
    }
    F.push({key: 'marionnettes-doigts', group: 'jouer', icon: '🧤', title: 'Les marionnettes à doigts des ancêtres', desc: 'Chaque ancêtre en petite marionnette à enfiler sur le doigt, avec les habits de son époque : à découper, enrouler et coller.', render: renderPuppets});
    ext.tresorRelated['marionnettes-doigts'] = [[i18n('👗 Habiller l’ancêtre'), () => ext.tresors.open('habiller-ancetre')], [i18n('🎭 Le théâtre de papier'), () => ext.tresors.open('theatre-papier')]];

    /* ═════════ 📦 7. Les boîtes gigognes des générations ═════════ */
    /** le patron d'une boîte ouverte (fond carré de s mm, 4 côtés de h mm, languettes) ; faces : texte du fond et des 4 côtés */
    X.boxNet = (cx, cy, s, h, fill, ink, faces = {}) => { const r = H().r, x = H().x, a = s / 2, t = Math.min(8, h * 0.35), fs = Math.max(2, Math.min(4.2, s / 13));
        const wall = (bx, by, w, hh) => `<rect x="${r(bx)}" y="${r(by)}" width="${r(w)}" height="${r(hh)}" fill="${fill}"/>`;
        let g = wall(cx - a, cy - a, s, s) + wall(cx - a, cy - a - h, s, h) + wall(cx - a, cy + a, s, h) + wall(cx - a - h, cy - a, h, s) + wall(cx + a, cy - a, h, s);
        const tab = (x1, y1, x2, y2, dx) => `<path d="M${r(x1)},${r(y1)} L${r(x1 + dx)},${r(y1 + (y2 > y1 ? 2 : -2))} L${r(x2 + dx)},${r(y2 + (y2 > y1 ? -2 : 2))} L${r(x2)},${r(y2)}" fill="#ececec" stroke="#111" stroke-width="0.3"/>`;
        g += tab(cx - a, cy - a - h, cx - a, cy - a, -t) + tab(cx + a, cy - a - h, cx + a, cy - a, t) + tab(cx - a, cy + a, cx - a, cy + a + h, -t) + tab(cx + a, cy + a, cx + a, cy + a + h, t);
        g += `<path d="M${r(cx - a)},${r(cy - a - h)} H${r(cx + a)} V${r(cy - a)} H${r(cx + a + h)} V${r(cy + a)} H${r(cx + a)} V${r(cy + a + h)} H${r(cx - a)} V${r(cy + a)} H${r(cx - a - h)} V${r(cy - a)} H${r(cx - a)} Z" fill="none" stroke="#111" stroke-width="0.4"/>`;
        g += `<rect x="${r(cx - a)}" y="${r(cy - a)}" width="${r(s)}" height="${r(s)}" fill="none" stroke="#666" stroke-width="0.3" stroke-dasharray="2 1.2"/><path d="M${r(cx - a)},${r(cy - a - h)} V${r(cy - a)} M${r(cx + a)},${r(cy - a - h)} V${r(cy - a)} M${r(cx - a)},${r(cy + a)} V${r(cy + a + h)} M${r(cx + a)},${r(cy + a)} V${r(cy + a + h)}" stroke="#666" stroke-width="0.3" stroke-dasharray="2 1.2"/>`;
        const txt = (lines, tx, ty, rot) => (lines?.length ? `<g transform="rotate(${rot} ${r(tx)} ${r(ty)})">${H().lines(r(tx), r(ty - (lines.length - 1) * fs * 0.62), lines, fs, 1.25, `text-anchor="middle" fill="${ink}"`)}</g>` : '');
        g += txt(faces.base, cx, cy, 0) + txt(faces.n, cx, cy - a - h / 2, 0) + txt(faces.s, cx, cy + a + h / 2, 180) + txt(faces.w, cx - a - h / 2, cy, -90) + txt(faces.e, cx + a + h / 2, cy, 90);
        return g; };
    const mixCol = (a, b, t) => { const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), A1 = p(a), B1 = p(b); return '#' + A1.map((v, i) => Math.round(v + (B1[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
    const GEN_LAB = [null, N('ses parents'), N('ses grands-parents'), N('ses arrière-grands-parents'), N('ses arrière-arrière-grands-parents'), N('la génération {n}')];
    async function renderNesting(host, T) {
        css(); host.classList.add('h-l24'); const tr = await T.tree(), st = H().startSafe(T, tr);
        if (!st) { host.innerHTML = X.empty(T, '📦'); return; }
        const c = H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Une boîte par génération, qui rentrent les unes dans les autres : la plus petite pour la personne de départ, la plus grande pour les ancêtres les plus anciens, leurs noms écrits sur les côtés. Découpe, plie les côtés vers l’arrière (le dessin dehors), colle les languettes.'))}</p>`,
            controls: `${X.rootSel(T, tr, st)}${X.gensSeg([3, 4, 5, 6], 4)}
                <label>${esc(i18n('La plus petite boîte (mm)'))}<input type="number" name="small" min="25" max="45" value="32" style="width:5em"></label>
                <label class="checkbox-line"><input type="checkbox" name="lids" checked> ${esc(i18n('Avec les couvercles'))}</label>
                ${X.colorSlot('c1', i18n('La plus petite'), '#ffd166')}${X.colorSlot('c2', i18n('La plus grande'), '#118ab2')}${X.colorSlot('ink', i18n('Les écritures'), '#1b1b1b')}`,
            draw: form => {
                const root = X.root(form, tr, st), gens = X.gens(form, 4), list = X.list(T, tr, root, gens), smin = Math.max(25, Math.min(45, Number(form.elements.small.value) || 32)), stp = Math.min(8, (56 - smin) / Math.max(1, gens - 1));
                const c1 = X.color(form, 'c1', '#ffd166'), c2 = X.color(form, 'c2', '#118ab2'), ink = X.color(form, 'ink', '#1b1b1b'), x = H().x, pages = [], sizes = [];
                for (let g = 0; g < gens; g++) { const s = Math.round((smin + g * stp) * 10) / 10, fill = mixCol(c1, c2, gens > 1 ? g / (gens - 1) : 0), lab = g ? i18n(GEN_LAB[Math.min(g, 5)], {n: String(g + 1)}) : T.name(root);
                    const who = list.filter(a => a.gen === g).sort((a, b) => a.sosa - b.sosa), names = who.map(a => `${T.name(a.p)}${a.p.by ? ` (${a.p.by})` : ''}`), per = Math.ceil(names.length / 4) || 1, wrapN = Math.max(10, Math.floor(s / 2.3));
                    const part = k => names.slice(k * per, (k + 1) * per).flatMap(n => H().wrap(n, wrapN)).slice(0, Math.max(2, Math.floor(s / 6)));
                    const faces = {base: [i18n('Génération {n}', {n: String(g + 1)}), ...H().wrap(lab, wrapN).slice(0, 2)], n: part(0), e: part(1), s: part(2), w: part(3)};
                    let pg = `<text x="105" y="12" text-anchor="middle" font-size="5.5" font-weight="700">${x(i18n('Boîte {k} sur {m} · génération {n} : {label}', {k: String(g + 1), m: String(gens), n: String(g + 1), label: lab}))}</text>`;
                    const cy = 20 + s + s / 2; pg += X.boxNet(105, cy, s, s, fill, ink, faces);
                    if (form.elements.lids.checked) { const ls = s + 2, lh = 12, ly = cy + s / 2 + s + 18 + lh + ls / 2; pg += `<text x="105" y="${H().r(ly - ls / 2 - lh - 6)}" text-anchor="middle" font-size="3.6">${x(i18n('Le couvercle ({n} mm)', {n: String(ls)}))}</text>` + X.boxNet(105, ly, ls, lh, fill, ink, {base: [i18n('Génération {n}', {n: String(g + 1)}), ...H().wrap(lab, wrapN).slice(0, 2)]}); }
                    pg += `<text x="105" y="292" text-anchor="middle" font-size="3" fill="#555">${x(i18n('Fond de {n} mm : elle se range dans la boîte suivante. Imprime à 100 %.', {n: String(s)}))}</text>`;
                    pages.push(H().a4(pg)); sizes.push(s); }
                return {pages, title: i18n('Les boîtes gigognes des générations'), name: 'boites-gigognes', sizes};
            },
            after: (res, out) => out.insertAdjacentHTML('afterbegin', `<p class="h-l21-note" data-box-sizes style="grid-column:1/-1">${esc(i18n('Côtés des boîtes : {list} mm.', {list: res.sizes.map(s => String(s).replace('.', ',')).join(' · ')}))}</p>`)});
        X.setup(c.form, 'boites-gigognes'); X.acts(host, T, c);
    }
    F.push({key: 'boites-gigognes', group: 'creer', icon: '📦', title: 'Les boîtes gigognes des générations', desc: 'Une boîte par génération, qui s’emboîtent les unes dans les autres, les noms des ancêtres sur les côtés : les patrons à imprimer, plier et coller.', render: renderNesting});
    ext.tresorRelated['boites-gigognes'] = [[i18n('🎲 Le cube photo à plier'), () => ext.tresors.open('cube-photo')]];
})();
