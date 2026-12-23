/**
 * ✨ Trésors — lot 25 (1/4). Les aides communes du lot (ext.L25) sont ici, lues par heritage-tresors-lot25b.js, -lot25c.js et
 * -lot25d.js ; celles des lots 21 (ext.L21) et 24 (ext.L24) sont reprises telles quelles. Tout vient de l'arbre léger (tresor_tree),
 * des fichiers déjà livrés avec l'app (départements, gentilés : lib/tresors_lot25.php) ; rien ne part sur Internet.
 * Ici, des jeux de mots et de questions : 🪢 le pendu des prénoms et des lieux, 🧩 les charades, 🔀 les anagrammes, 🧬 « Devine le lien
 * de parenté » (avec l'explication), 🎡 la roue à tourner à table, 🏷 le quiz des gentilés.
 * Règles : ni vivants ni fiches confidentielles dans ce qui s'affiche, s'imprime ou s'exporte (H.safe) ; dans les jeux, pas non plus
 * les personnes « respect » (H.play) ; réglages de chaque trésor gardés sous « genealogie-tresors-lot25 » (réglages enregistrés) ;
 * couleurs : UI.colorField ; consultation : lecture seule (rien n'est envoyé).
 * Les charades sont des jeux de mots en français : leurs devinettes ne se traduisent pas (le cadre, lui, est traduit).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, Y = () => ext.L24, A = () => window.LCNDA_APP;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s; // 🌐 une phrase traduite plus loin (i18n(variable)) : marquée pour les essais
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));

    /* ═════════ Les aides communes du lot 25 (ext.L25) ═════════ */
    const STYLE = `.h-l25-keys{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.h-l25-keys button,.h-l25-tile{font:inherit;font-weight:700;min-width:36px;min-height:36px;padding:4px 8px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;cursor:pointer;border-radius:0}
.h-l25-keys button:disabled{opacity:.35;cursor:default}
.h-l25-keys button.is-ok{background:#cfe9d4;color:#111}.h-l25-keys button.is-ko{background:#f3d0cc;color:#111}
.h-l25-word{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0;font:700 clamp(20px,6vw,30px)/1.2 Georgia,serif}
.h-l25-word span{display:inline-block;min-width:.9em;border-bottom:3px solid var(--ink,#111);text-align:center}
.h-l25-word span.is-sp{border:0}
.h-l25-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px;align-items:start}
.h-l25-opts{display:grid;gap:8px;margin:10px 0}
.h-l25-opts button{font:inherit;text-align:left;padding:8px 10px;border:2px solid var(--ink,#111);background:var(--card-bg,#fff);color:inherit;cursor:pointer;border-radius:0;overflow-wrap:anywhere}
.h-l25-opts button.is-ok{background:#cfe9d4;color:#111}.h-l25-opts button.is-ko{background:#f3d0cc;color:#111}
.h-l25-score{font-weight:700}
.h-l25-wheel{max-width:440px;margin:0 auto}
.h-l25-wheel svg{display:block;width:100%;height:auto}
.h-l25-wheel [data-rw-rot]{transform-origin:200px 200px;transition:transform 3.2s cubic-bezier(.15,.8,.2,1)}
.h-l25-pass{border:2px solid var(--ink,#111);background:var(--card-bg,#fff);box-shadow:var(--shadow-small,4px 4px 0 #2a7de1);padding:24px 12px;text-align:center;margin:0 0 14px}
.h-l25-grid{display:grid;gap:2px;touch-action:none;user-select:none;max-width:min(100%,440px)}
.h-l25-grid button{aspect-ratio:1;font:inherit;font-weight:700;border:2px solid var(--ink,#111);background:#fff;color:#111;padding:0;cursor:pointer;min-width:0;border-radius:0;overflow:hidden}
@media (prefers-color-scheme: dark){:root:not([data-theme="light"]) .h-l25-keys button.is-ok,:root:not([data-theme="light"]) .h-l25-opts button.is-ok{background:#2e5d39;color:#fff}:root:not([data-theme="light"]) .h-l25-keys button.is-ko,:root:not([data-theme="light"]) .h-l25-opts button.is-ko{background:#6b2b25;color:#fff}}
:root[data-theme="dark"] .h-l25-keys button.is-ok,:root[data-theme="dark"] .h-l25-opts button.is-ok{background:#2e5d39;color:#fff}
:root[data-theme="dark"] .h-l25-keys button.is-ko,:root[data-theme="dark"] .h-l25-opts button.is-ko{background:#6b2b25;color:#fff}`;
    const css = () => { Y().css(); if (document.getElementById('h-l25-css')) return; const st = document.createElement('style'); st.id = 'h-l25-css'; st.textContent = STYLE; document.head.appendChild(st); };
    const X = ext.L25 = {css, N, esc, i18n};
    X.host = host => { css(); host.classList.add('h-l24', 'h-l25'); };
    X.kiosk = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST;
    X.ro = () => H().ro();
    /** les réglages de chaque trésor du lot : un seul réglage gardé (« genealogie-tresors-lot25 », dans les réglages enregistrés) */
    const P_KEY = 'genealogie-tresors-lot25';
    X.pref = k => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}'); return (o && typeof o[k] === 'object' && o[k]) || {}; } catch (_) { return {}; } };
    X.setPref = (k, v) => { try { const o = JSON.parse(localStorage.getItem(P_KEY) || '{}') || {}; o[k] = v; localStorage.setItem(P_KEY, JSON.stringify(o)); } catch (_) {} };
    X.patchPref = (k, v) => X.setPref(k, {...X.pref(k), ...v});
    X.colorSlot = (name, label, def) => Y().colorSlot(name, label, def);
    X.color = (form, name, def) => Y().color(form, name, def);
    /** pose les couleurs (UI.colorField), remet les réglages gardés et les garde à chaque changement (jamais les champs data-nosave) */
    X.setup = (form, key) => {
        const saved = X.pref(key), U = window.LCNDA_UI, colors = new Set(), keep = el => el.name && !el.hasAttribute('data-nosave') && !['file', 'submit', 'button'].includes(el.type);
        form.querySelectorAll('[data-l24-color]').forEach(sl => { const n = sl.dataset.l24Color; colors.add(n); const v = /^#[0-9a-f]{6}$/i.test(saved[n] || '') ? saved[n] : sl.dataset.def;
            if (U?.colorField) sl.replaceWith(U.colorField({name: n, value: v, compact: true})); else sl.outerHTML = `<input type="color" name="${esc(n)}" value="${esc(v)}">`; });
        Object.entries(saved).forEach(([n, v]) => {
            const sg = form.querySelector(`[data-seg="${n}"]`); if (sg) { if ([...sg.querySelectorAll('[data-v]')].some(b => b.dataset.v === String(v))) sg.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(v)))); return; }
            const el = form.elements[n]; if (!el || el instanceof RadioNodeList || colors.has(n) || !keep(el)) return;
            if (el.type === 'checkbox') el.checked = !!v; else if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === String(v))) el.value = String(v); } else el.value = String(v ?? '');
        });
        const save = () => { const o = {}; [...form.elements].forEach(el => { if (keep(el)) o[el.name] = el.type === 'checkbox' ? el.checked : el.value; });
            form.querySelectorAll('[data-seg]').forEach(sg => { o[sg.dataset.seg] = sg.querySelector('[aria-pressed="true"]')?.dataset.v ?? ''; }); X.setPref(key, {...X.pref(key), ...o}); };
        form.addEventListener('change', save); form.addEventListener('click', e => { if (e.target.closest('[data-seg] [data-v]')) setTimeout(save, 0); });
        form.addEventListener('input', () => { clearTimeout(form._l25); form._l25 = setTimeout(save, 400); });
        return saved;
    };
    X.first = p => String(p?.first || '').split(/[\s-]/)[0] || '';
    X.csv = rows => Y().csv(rows);
    X.tree = (T, tr, root, gens) => Y().tree(T, tr, root, gens);
    X.shuffle = (a, R = Math.random) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    X.seed = () => (Date.now() % 2147483000) + 7;
    /** en capitales, sans accents (garde les espaces, les traits d'union et les apostrophes) */
    X.caps = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[œŒ]/g, 'OE').replace(/[æÆ]/g, 'AE').toUpperCase().replace(/[’']/g, "'").replace(/[^A-Z '-]/g, '').replace(/\s+/g, ' ').trim();
    /** les mots de l'arbre : prénoms, noms, lieux → {first, last, places} ; chaque mot : {w (tel quel), up (capitales), kind, who: [personnes]} */
    X.pool = (T, tr) => {
        const maps = {first: new Map(), last: new Map(), places: new Map()};
        const add = (kind, w, p) => { w = String(w || '').trim(); const up = X.caps(w); if (up.replace(/[^A-Z]/g, '').length < 3 || up.length > 22) return; const m = maps[kind]; if (!m.has(up)) m.set(up, {w, up, kind, who: []}); const o = m.get(up); if (p && !o.who.includes(p)) o.who.push(p); };
        tr.people.filter(H().play).forEach(p => { add('first', X.first(p), p); add('last', p.last, p); [p.bplace, p.dplace].forEach(id => add('places', T.place(tr, id), p)); });
        tr.events.forEach(e => { const p = e.p ? tr.byId.get(e.p) : null; if (e.place && p && H().play(p)) add('places', T.place(tr, e.place), p); });
        return {first: [...maps.first.values()], last: [...maps.last.values()], places: [...maps.places.values()]};
    };
    X.KIND = {first: N('Un prénom de la famille'), last: N('Un nom de famille'), places: N('Un lieu de la famille')};
    X.whoLine = (T, o) => (o?.who?.length ? i18n('Porté par {list}', {list: T.and(o.who.slice(0, 3).map(p => T.name(p) + (T.life(p) ? ` (${T.life(p)})` : '')))}) : '');
    X.km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
    /** les lieux de l'arbre qu'on peut montrer, avec latitude et longitude → [{id, name, lat, lng, who: [personnes]}] */
    X.geoPlaces = (T, tr, fn = H().safe) => { const m = new Map(); const add = (id, p) => { const pl = tr.places[id]; if (!pl || pl.lat == null || pl.lng == null || !fn(p)) return; if (!m.has(id)) m.set(id, {id: Number(id), name: pl.name, lat: pl.lat, lng: pl.lng, who: []}); const o = m.get(id); if (!o.who.includes(p)) o.who.push(p); };
        tr.people.forEach(p => { add(p.bplace, p); add(p.dplace, p); }); tr.events.forEach(e => { if (e.place && e.p) add(e.place, tr.byId.get(e.p)); }); return [...m.values()]; };
    /** le code commune, le département et le gentilé des lieux (lib/tresors_lot25.php), gardé en mémoire */
    let p25 = null;
    X.places25 = () => (p25 ||= A().api('tresor25', {what: 'places'}).then(r => ({rows: r.rows || [], near: r.near || [], extra: r.extra || [], src: r.src || {}})).catch(() => { p25 = null; return {rows: [], near: [], extra: [], src: {}}; }));
    /** les départements livrés (IGN Admin Express, Licence Ouverte) → [{code, name, rings: [[[lng, lat]…]…]}] (sans l'outre-mer) */
    let depP = null;
    X.deps = () => (depP ||= fetch('assets/data/geo/fr-departements.json?v=2', {credentials: 'same-origin'}).then(r => { if (!r.ok) throw new Error('fr-departements'); return r.json(); }).then(raw => {
        const t = raw.topo, [sx, sy] = t.transform?.scale || [1, 1], [tx, ty] = t.transform?.translate || [0, 0];
        const arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
        const ring = idx => { const out = []; idx.forEach(i => { const a = arcs[i < 0 ? ~i : i]; if (!a) return; (i < 0 ? [...a].reverse() : a).forEach((p, j) => { if (j || !out.length) out.push(p); }); }); return out; };
        return t.objects.z.geometries.filter(g => !g.properties?.o && !/^97/.test(String(g.properties?.i))).map(g => { const p = g.properties || {}, polys = g.type === 'Polygon' ? [g.arcs] : g.arcs;
            return {code: String(p.i), name: String(p.n || p.i), rings: polys.map(pp => pp.map(ring))}; });
    }).catch(() => { depP = null; return []; }));
    X.DEP_SRC = () => H().src('https://geoservices.ign.fr/adminexpress', i18n('Départements : IGN Admin Express (Licence Ouverte)'));
    /** une projection simple (la France métropolitaine, ou la boîte des points) → {x(lng), y(lat), w, h, inv(x, y)} */
    X.proj = (w, h, box = [-5.3, 41.3, 9.7, 51.2], pad = 8) => { const [a, b, c, d] = box, k = Math.cos(((b + d) / 2) * Math.PI / 180), s = Math.min((w - 2 * pad) / ((c - a) * k), (h - 2 * pad) / (d - b)), ox = (w - (c - a) * k * s) / 2, oy = (h - (d - b) * s) / 2;
        return {w, h, s, x: lng => H().r(ox + (lng - a) * k * s), y: lat => H().r(oy + (d - lat) * s), inv: (x, y) => [a + (x - ox) / (k * s), d - (y - oy) / s]}; };
    X.depPath = (P, dep) => dep.rings.map(poly => poly.map(r => r.map((pt, i) => `${i ? 'L' : 'M'}${P.x(pt[0])},${P.y(pt[1])}`).join('') + 'Z').join('')).join('');
    X.inFrance = pl => pl.lat > 41.2 && pl.lat < 51.3 && pl.lng > -5.5 && pl.lng < 9.8;
    /** une copie de l'image avec ses propres identifiants (clipPath, dégradés…) : chaque feuille et la planche répètent la même image,
     *  et deux copies dans la page avec le même id se marchent dessus (url(#id) prend la première, même cachée) */
    let copyN = 0;
    X.ownIds = inner => { const ids = new Set([...String(inner).matchAll(/\sid="([^"]+)"/g)].map(m => m[1])); if (!ids.size) return inner; const k = `c${++copyN}`;
        return String(inner).replace(/(\sid="|url\(#|href="#)([^")]+)/g, (m, a, id) => ids.has(id) ? `${a}${id}-${k}` : m); };
    /** une grande image découpée en feuilles A4 (portrait), avec 10 mm de recouvrement et des repères d'assemblage → [pages SVG] */
    X.tiles = (inner, W, Hh, {title = '', label = ''} = {}) => {
        const PW = 190, PH = 267, ov = 10, step = [PW - ov, PH - ov], cols = Math.max(1, Math.ceil((W - ov) / step[0])), rows = Math.max(1, Math.ceil((Hh - ov) / step[1])), pages = [], x = H().x;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            const x0 = i * step[0], y0 = j * step[1], id = `${String.fromCharCode(65 + j)}${i + 1}`, cross = (cx, cy) => `<path d="M${cx - 4},${cy} H${cx + 4} M${cx},${cy - 4} V${cy + 4}" stroke="#d00" stroke-width="0.3"/><circle cx="${cx}" cy="${cy}" r="2" fill="none" stroke="#d00" stroke-width="0.3"/>`;
            let s = `<svg x="10" y="18" width="${PW}" height="${PH}" viewBox="${x0} ${y0} ${PW} ${PH}" overflow="hidden">${X.ownIds(inner)}</svg><rect x="10" y="18" width="${PW}" height="${PH}" fill="none" stroke="#999" stroke-width="0.3" stroke-dasharray="2 2"/>`;
            if (i < cols - 1) s += `<rect x="${10 + PW - ov}" y="18" width="${ov}" height="${PH}" fill="#2a7de1" fill-opacity="0.07"/>${cross(10 + PW - ov / 2, 30)}${cross(10 + PW - ov / 2, 18 + PH - 12)}`;
            if (j < rows - 1) s += `<rect x="10" y="${18 + PH - ov}" width="${PW}" height="${ov}" fill="#2a7de1" fill-opacity="0.07"/>${cross(22, 18 + PH - ov / 2)}${cross(10 + PW - 12, 18 + PH - ov / 2)}`;
            s += `<text x="10" y="12" font-size="4" font-family="system-ui,sans-serif">${x(title)}${label ? ' · ' + x(label) : ''}</text><text x="200" y="12" text-anchor="end" font-size="6" font-weight="700" font-family="system-ui,sans-serif">${x(i18n('Feuille {id} ({n} sur {t})', {id, n: String(j * cols + i + 1), t: String(cols * rows)}))}</text>
                <text x="105" y="292" text-anchor="middle" font-size="3.2" fill="#555" font-family="system-ui,sans-serif">${x(i18n('Imprimer à 100 % (taille réelle). La bande bleue se recouvre avec la feuille voisine ; aligner les croix rouges.'))}</text>`;
            pages.push(H().a4(s));
        }
        return {pages, cols, rows};
    };
    /** la petite planche « comment assembler » (la première page des grands gabarits) */
    X.planPage = (inner, W, Hh, cols, rows, title, lines = []) => { const x = H().x, k = Math.min(170 / W, 150 / Hh), ow = W * k, oh = Hh * k, ox = 105 - ow / 2, oy = 40;
        let s = `<text x="105" y="22" text-anchor="middle" font-size="8" font-weight="700">${x(title)}</text><text x="105" y="31" text-anchor="middle" font-size="4">${x(i18n('{w} × {h} cm, en {n} feuilles A4', {w: String(Math.round(W / 10)), h: String(Math.round(Hh / 10)), n: String(cols * rows)}))}</text>
            <svg x="${H().r(ox)}" y="${oy}" width="${H().r(ow)}" height="${H().r(oh)}" viewBox="0 0 ${W} ${Hh}">${X.ownIds(inner)}</svg><rect x="${H().r(ox)}" y="${oy}" width="${H().r(ow)}" height="${H().r(oh)}" fill="none" stroke="#111" stroke-width="0.4"/>`;
        const sw = (W - 10) / cols, sh = (Hh - 10) / rows;
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) s += `<rect x="${H().r(ox + i * sw * k)}" y="${H().r(oy + j * sh * k)}" width="${H().r(sw * k)}" height="${H().r(sh * k)}" fill="none" stroke="#d00" stroke-width="0.25"/><text x="${H().r(ox + (i + 0.5) * sw * k)}" y="${H().r(oy + (j + 0.5) * sh * k + 1.5)}" text-anchor="middle" font-size="4.5" fill="#d00" font-family="system-ui,sans-serif">${String.fromCharCode(65 + j)}${i + 1}</text>`;
        s += `<line x1="20" y1="${oy + oh + 12}" x2="70" y2="${oy + oh + 12}" stroke="#111" stroke-width="0.8"/><text x="45" y="${oy + oh + 18}" text-anchor="middle" font-size="3.5">${x(i18n('5 cm : vérifier à la règle après l’impression'))}</text>`;
        s += H().lines(20, oy + oh + 28, lines.flatMap(l => H().wrap(l, 90)), 4, 1.45);
        return H().a4(s); };
    /** un menu des ancêtres qu'on peut montrer */
    X.personSelect = (T, tr, name, list, cur, label) => `<label>${esc(label)}<select name="${name}">${H().personOptions(T, list, cur)}</select></label>`;
    /** dans une feuille A4 : la grille et la solution d'une liste de questions → {pages} */
    X.quizPages = (title, qs, sol) => { const x = H().x, pages = [];
        for (let i = 0; i < qs.length; i += 12) { let s = `<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700">${x(title)}</text>`;
            qs.slice(i, i + 12).forEach((q, k) => { s += H().lines(16, 34 + k * 21, H().wrap(`${i + k + 1}. ${q[0]}`, 88).slice(0, 2), 4.2, 1.3); if (q[1]) s += H().lines(22, 44 + k * 21, H().wrap(q[1], 92).slice(0, 2), 3.6, 1.3, 'fill="#333"'); });
            pages.push(H().a4(s)); }
        let s = `<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Les réponses'))}</text>`;
        s += H().lines(16, 32, sol.flatMap((l, i) => H().wrap(`${i + 1}. ${l}`, 96)).slice(0, 56), 3.8, 1.3); pages.push(H().a4(s));
        return pages; };
    /** retirer l'écoute du clavier quand la page est quittée */
    X.keys = (host, fn) => { const on = e => { if (!host.isConnected) { document.removeEventListener('keydown', on); return; } if (e.target.closest('input,textarea,select,[contenteditable]') || e.ctrlKey || e.metaKey || e.altKey) return; fn(e); }; document.addEventListener('keydown', on); };
    X.undo = (msg, undo) => { if (A().undoToast) A().undoToast(msg, {undo}); else A().toast(msg); };

    /* ═════════ 🪢 1. Le pendu des prénoms et des noms de lieux ═════════ */
    const MAXM = 7;
    /** le dessin du pendu après n erreurs sur m (7 traits ; avec un autre maximum, les traits suivent la proportion) — aussi pour le 🪢 Pendu des Jeux (app-jeu-mots.js) */
    const gallows = (e, m = MAXM) => { const n = m === MAXM ? e : Math.min(MAXM, Math.ceil(e * MAXM / m)); return `<svg viewBox="0 0 120 130" width="140" role="img" aria-label="${esc(i18n('Le pendu : {n} erreurs sur {m}', {n: String(e), m: String(m)}))}" style="max-width:40vw"><g fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round">
        ${n > 0 ? '<path d="M10,122 H80 M30,122 V10"/>' : ''}${n > 1 ? '<path d="M30,10 H82 M30,32 L52,10"/>' : ''}${n > 2 ? '<path d="M82,10 V28"/>' : ''}${n > 3 ? '<circle cx="82" cy="38" r="10"/>' : ''}${n > 4 ? '<path d="M82,48 V82"/>' : ''}${n > 5 ? '<path d="M82,58 L68,72 M82,58 L96,72"/>' : ''}${n > 6 ? '<path d="M82,82 L70,102 M82,82 L94,102"/>' : ''}</g></svg>`; };
    X.gallows = gallows; X.MAXM = MAXM;
    async function renderPendu(host, T) {
        X.host(host); const tr = await T.tree(), P = X.pool(T, tr), saved = X.pref('pendu-noms');
        if (!P.first.length && !P.last.length && !P.places.length) { host.innerHTML = T.empty(i18n('Il faut des ancêtres disparus avec un prénom, un nom ou un lieu.'), {icon: '🪢'}); return; }
        let kind = ['tout', 'first', 'last', 'places'].includes(saved.kind) ? saved.kind : 'tout', word = null, found = new Set(), miss = [], R = T.rng(X.seed()), score = {w: Number(saved.w) || 0, l: Number(saved.l) || 0};
        const list = () => (kind === 'tout' ? [...P.first, ...P.last, ...P.places] : P[kind]);
        const letters = () => [...new Set(word.up.replace(/[^A-Z]/g, ''))];
        const won = () => letters().every(c => found.has(c)), lost = () => miss.length >= MAXM;
        const next = () => { const L = list().filter(o => o !== word); word = L.length ? L[Math.floor(R() * L.length)] : list()[0] || null; found = new Set(); miss = []; draw(); };
        const draw = () => {
            if (!word) { host.innerHTML = T.empty(i18n('Aucun mot de cette sorte dans l’arbre.'), {icon: '🪢'}); return; }
            const end = won() || lost();
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Devine le mot lettre par lettre (souris, doigt ou clavier) : à la septième erreur, c’est perdu. Les mots viennent de l’arbre : prénoms, noms de famille et lieux.'))}</p>
                <div class="h-l21-panel h-tr-noprint">${H().seg('kind', [['tout', i18n('Tout')], ['first', i18n('Prénoms')], ['last', i18n('Noms')], ['places', i18n('Lieux')]], kind)}</div>
                <div class="h-l25-two"><div class="h-l24-card"><p><b>${esc(i18n(X.KIND[word.kind]))}</b> · ${esc(i18n('{n} lettres', {n: String(word.up.replace(/[^A-Z]/g, '').length)}))}</p>
                    <div class="h-l25-word" data-pd-word>${[...word.up].map(c => (/[A-Z]/.test(c) ? `<span>${found.has(c) || lost() ? esc(c) : '&nbsp;'}</span>` : `<span class="is-sp">${c === ' ' ? '&nbsp;' : esc(c)}</span>`)).join('')}</div>
                    <p data-pd-state>${end ? (won() ? `🎉 <b>${esc(i18n('Gagné !'))}</b>` : `<b>${esc(i18n('Perdu ! C’était « {w} ».', {w: word.w}))}</b>`) + ` ${esc(X.whoLine(T, word))}` : esc(i18n('Erreurs : {n} sur {m}', {n: String(miss.length), m: String(MAXM)}))}</p></div>
                    <div class="h-l24-card" style="text-align:center">${gallows(miss.length)}<p class="h-l25-score" data-pd-score>${esc(i18n('{w} gagnés · {l} perdus', {w: String(score.w), l: String(score.l)}))}</p></div></div>
                <div class="h-l25-keys" data-pd-keys>${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c => `<button type="button" data-pd-k="${c}" ${found.has(c) || miss.includes(c) || end ? 'disabled' : ''} class="${found.has(c) ? 'is-ok' : miss.includes(c) ? 'is-ko' : ''}">${c}</button>`).join('')}</div>`;
        };
        const play = c => { if (!word || won() || lost() || found.has(c) || miss.includes(c)) return; if (word.up.includes(c)) found.add(c); else miss.push(c);
            if (won() || lost()) { if (won()) score.w++; else score.l++; X.patchPref('pendu-noms', {w: score.w, l: score.l}); } draw(); };
        host.addEventListener('click', e => { const k = e.target.closest('[data-pd-k]'); if (k) { play(k.dataset.pdK); return; }
            const s = e.target.closest('[data-seg="kind"] [data-v]'); if (s) { kind = s.dataset.v; X.patchPref('pendu-noms', {kind}); next(); } });
        X.keys(host, e => { const c = X.caps(e.key); if (/^[A-Z]$/.test(c)) play(c); else if (e.key === 'Enter' && (won() || lost())) next(); });
        const sheet = () => { const L = X.shuffle(list(), T.rng(X.seed())).slice(0, 10), x = H().x; let s = `<text x="105" y="20" text-anchor="middle" font-size="8" font-weight="700">${x(i18n('Le pendu de la famille'))}</text><text x="105" y="28" text-anchor="middle" font-size="3.8">${x(i18n('Un joueur choisit un mot de la liste en secret ; les autres proposent des lettres.'))}</text>`;
            L.forEach((o, i) => { const y = 42 + i * 24; s += `<text x="16" y="${y}" font-size="4" fill="#555">${x(`${i + 1}. ${i18n(X.KIND[o.kind])}`)}</text>`; [...o.up].forEach((c, k) => { if (/[A-Z]/.test(c)) s += `<line x1="${18 + k * 8}" y1="${y + 12}" x2="${24 + k * 8}" y2="${y + 12}" stroke="#111" stroke-width="0.5"/>${k ? '' : `<text x="${21 + k * 8}" y="${y + 10}" text-anchor="middle" font-size="6">${c}</text>`}`; }); });
            return [H().a4(s), H().a4(`<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('Les réponses'))}</text>${H().lines(16, 34, L.map((o, i) => `${i + 1}. ${o.w} — ${X.whoLine(T, o)}`).flatMap(t => H().wrap(t, 90)), 4, 1.5)}`)]; };
        T.actions(host, {primary: {label: i18n('🔄 Un autre mot'), attrs: 'data-pd-next', run: next}, print: {attrs: 'data-l21-print', title: i18n('Dix mots à deviner, et les réponses'), run: () => H().print(i18n('Le pendu de la famille'), sheet())}});
        next();
    }
    F.push({key: 'pendu-noms', group: 'jouer', icon: '🪢', title: 'Le pendu des prénoms et des lieux', desc: 'Le jeu du pendu avec les prénoms, les noms de famille et les villages de l’arbre : au clavier ou au doigt, et une feuille à imprimer.', render: renderPendu});
    ext.tresorRelated['pendu-noms'] = [[i18n('🔀 Les anagrammes des noms'), () => ext.tresors.open('anagrammes-noms')]];

    /* ═════════ 🧩 5. Les charades des noms et des villages ═════════ */
    // les devinettes : des jeux de mots en français (sons → indice) ; non traduites, elles ne marchent qu'en français
    const LEX = {a: 'la première lettre de l’alphabet', ba: 'on le porte aux pieds (un bas)', be: 'le cri du mouton', bo: 'le contraire de laid', bon: 'le contraire de mauvais', bu: 'le verbe boire, au passé : « j’ai ___ »',
        ka: 'une situation, un exemple : « dans ce ___ »', kan: 'on y dort sous la tente (un camp)', konb: 'une petite vallée entre deux collines (une combe)', ki: 'le mot pour demander une personne : « ___ est là ? »', chan: 'on y cultive le blé (un champ)', cha: 'il miaule',
        che: 'à la maison de : « ___ mamie »', cho: 'le contraire de froid', dan: 'on en a trente-deux dans la bouche', de: 'on le lance au jeu de l’oie', di: 'le nombre après neuf', do: 'la partie du corps qu’on ne voit pas soi-même', don: 'un cadeau',
        du: 'un petit mot : « ___ pain, ___ lait »', fa: 'la note après mi', fe: 'un petit être magique, avec une baguette', fo: 'le contraire de vrai', fon: 'le bas d’un puits', fil: 'on coud avec', gan: 'on le met aux mains l’hiver', gran: 'le contraire de petit',
        la: 'la note après sol', lan: 'le contraire de rapide', le: 'on le boit au petit-déjeuner (du lait)', li: 'on y dort', lo: 'on la boit quand on a soif (l’eau)', lon: 'le contraire de court', lou: 'il hurle dans la forêt', lak: 'une grande étendue d’eau douce',
        ma: 'à moi, au féminin : « ___ maison »', me: 'le mois du muguet', mi: 'la note après ré', mo: 'on l’écrit ou on le dit', mon: 'une montagne', mou: 'le contraire de dur', mer: 'on s’y baigne l’été', mar: 'le mois du printemps', mur: 'on y accroche les tableaux', min: 'on écrit avec',
        ne: 'on respire avec', ni: 'les oiseaux le construisent', nu: 'sans aucun vêtement', nou: 'toi et moi ensemble', o: 'elle coule du robinet', pa: 'on le fait en marchant', pan: 'un morceau de mur ou de tissu', pe: 'le contraire de la guerre', pi: 'un oiseau noir et blanc qui aime ce qui brille',
        po: 'on y met la confiture', pon: 'il passe au-dessus de la rivière', pre: 'un champ d’herbe', pri: 'ce que coûte une chose', pin: 'un arbre à aiguilles', por: 'les bateaux s’y abritent', ra: 'un petit rongeur à longue queue', ran: 'une file de chaises ou de soldats',
        re: 'la note après do', ri: 'on le mange avec la sauce, en grains', ron: 'la forme d’un cercle', rou: 'la voiture en a quatre', sa: 'à lui ou à elle, au féminin : « ___ maison »', san: 'dix fois dix', si: 'le nombre après cinq', so: 'on y porte l’eau', sol: 'la note après fa',
        son: 'ce que l’on entend', sou: 'une ancienne petite pièce de monnaie', sak: 'on y met ses affaires', ta: 'à toi, au féminin : « ___ maison »', tan: 'il fait beau ou il pleut', te: 'on le boit chaud, avec un nuage de lait', to: 'le contraire de tard', tou: 'on tousse quand on l’a',
        tour: 'le château en a une', four: 'on y cuit le pain', tre: 'beaucoup, devant un mot : « ___ beau »', va: 'le verbe aller : « il ___ »', vi: 'le contraire de la mort', vin: 'il vieillit dans la cave', vo: 'le petit de la vache', zo: 'on y voit des lions et des girafes',
        ver: 'il vit dans la terre', fer: 'un métal qui rouille', bin: 'on le prend dans la baignoire', kou: 'il relie la tête au corps', kor: 'on en joue à la chasse', bou: 'l’extrémité d’un bâton', chou: 'un légume tout rond', kar: 'un autobus pour voyager', gar: 'les trains s’y arrêtent',
        dur: 'le contraire de mou', bak: 'un examen à la fin du lycée', ban: 'on s’y assoit dans le parc', mor: 'la fin de la vie', nor: 'le contraire du sud'};
    const CLUST = /^(bl|br|ch|cl|cr|dr|fl|fr|gl|gr|gn|ph|pl|pr|qu|tr|vr|th)/;
    /** les syllabes écrites d'un mot (assez simple : on coupe avant « consonne + voyelle », les groupes bl, br, ch… restent ensemble) */
    X.syllables = w => { const s = X.caps(w).toLowerCase().replace(/[^a-z]/g, ''), V = /[aeiouy]/, out = []; let cur = '', i = 0;
        while (i < s.length) { cur += s[i]; const rest = s.slice(i + 1);
            if (V.test(s[i]) && rest.length) { const m = rest.match(/^[^aeiouy]+/); const cons = m ? m[0] : '';
                if (cons && rest.length > cons.length) { let cut = cons.length - 1; if (cons.length >= 2 && CLUST.test(cons.slice(-2))) cut = cons.length - 2; cur += cons.slice(0, cut); out.push(cur); cur = ''; i += 1 + cut; continue; } }
            i++; }
        if (cur) { if (out.length && !V.test(cur)) out[out.length - 1] += cur; else if (out.length && /^[^aeiouy]*e$/.test(cur)) out[out.length - 1] += cur; else out.push(cur); }
        return out; };
    /** le son d'une syllabe (une clé du lexique) */
    X.sound = (syl, last) => { let s = (last && syl.length > 2 ? syl.replace(/([^aeiouy])e$/, '$1') : syl).replace(/(.)\1/g, '$1').replace(/^qu/, 'k').replace(/ph/g, 'f').replace(/y/g, 'i').replace(/eau|au/g, 'o').replace(/ai|ei/g, 'e').replace(/c(?=[aou]|$)/g, 'k').replace(/ck/g, 'k');
        if (last) s = s.replace(/(ds|ts|d|t|s|x|z)$/, '').replace(/er$|ez$|et$/, 'e');
        s = s.replace(/[ae][nm](?![aeiou])/g, 'an').replace(/o[nm](?![aeiou])/g, 'on').replace(/[ie][nm](?![aeiou])/g, 'in');
        return s || syl; };
    const ORD = [N('Mon premier'), N('Mon deuxième'), N('Mon troisième'), N('Mon quatrième'), N('Mon cinquième')];
    X.charade = o => { const sy = X.syllables(o.w); if (sy.length < 2 || sy.length > 5) return null; let known = 0;
        const lines = sy.map((s, i) => { const k = X.sound(s, i === sy.length - 1), c = LEX[k] || LEX[k.replace(/e$/, '')]; if (c) known++; return [i, c || '', s.toUpperCase()]; });
        return {o, lines, known, ratio: known / sy.length}; };
    async function renderCharades(host, T) {
        X.host(host); const tr = await T.tree(), P = X.pool(T, tr);
        const all = [...P.last, ...P.places, ...P.first].map(X.charade).filter(c => c && c.known).sort((a, b) => b.ratio - a.ratio || a.o.w.localeCompare(b.o.w, 'fr'));
        if (!all.length) { host.innerHTML = T.empty(i18n('Aucun nom de la famille ne se découpe en charade.'), {icon: '🧩'}); return; }
        const line = c => c.lines.map(([i, clue, syl]) => `${i18n(ORD[i])} : ${clue || i18n('il s’écrit « {s} »', {s: syl})}.`);
        const whole = c => i18n('Mon tout : {what}.', {what: i18n(X.KIND[c.o.kind]).toLowerCase()});
        const shown = new Set();
        const draw = () => { host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les noms de famille, les villages et les prénoms de l’arbre découpés en syllabes : « Mon premier… mon deuxième… mon tout ». Touche une charade pour voir la réponse. (Les devinettes sont des jeux de mots en français.)'))}</p>
            <ol class="h-l21-list" data-ch-list>${all.slice(0, 24).map((c, i) => `<li><p>${line(c).map(esc).join('<br>')}<br><b>${esc(whole(c))}</b></p><button type="button" class="h-l24-chip ${shown.has(i) ? 'is-on' : ''}" data-ch-show="${i}">${shown.has(i) ? `✓ ${esc(c.o.w)}${X.whoLine(T, c.o) ? ' — ' + esc(X.whoLine(T, c.o)) : ''}` : esc(i18n('👀 La réponse'))}</button></li>`).join('')}</ol>`; };
        host.addEventListener('click', e => { const b = e.target.closest('[data-ch-show]'); if (!b) return; const i = Number(b.dataset.chShow); if (shown.has(i)) shown.delete(i); else shown.add(i); draw(); });
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les charades, et les réponses'), run: () => H().print(i18n('Les charades de la famille'), X.quizPages(i18n('Les charades de la famille'), all.slice(0, 24).map(c => [line(c).join(' '), whole(c)]), all.slice(0, 24).map(c => c.o.w)))},
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'charades.csv', make: async () => X.csv([[i18n('Charade'), i18n('Réponse')], ...all.map(c => [line(c).join(' ') + ' ' + whole(c), c.o.w])])}]});
        draw();
    }
    F.push({key: 'charades-noms', group: 'jouer', icon: '🧩', title: 'Les charades des noms et des villages', desc: '« Mon premier est la note après sol, mon deuxième… » : les noms de famille et les villages de l’arbre en charades, à lire à voix haute ou à imprimer.', render: renderCharades});
    ext.tresorRelated['charades-noms'] = [[i18n('🧩 Le rébus des prénoms'), () => ext.tresors.open('rebus-prenoms')]];

    /* ═════════ 🔀 6. Les anagrammes des noms de la famille ═════════ */
    X.scramble = (up, R) => { const l = up.replace(/[^A-Z]/g, '').split(''); if (l.length < 2) return l.join(''); for (let t = 0; t < 12; t++) { const s = X.shuffle(l, R).join(''); if (s !== l.join('')) return s; } return l.reverse().join(''); };
    async function renderAnagrams(host, T) {
        X.host(host); const tr = await T.tree(), P = X.pool(T, tr), saved = X.pref('anagrammes-noms');
        let kind = ['tout', 'first', 'last', 'places'].includes(saved.kind) ? saved.kind : 'tout', R = T.rng(X.seed()), cur = null, mix = '', used = [], best = Number(saved.best) || 0, streak = 0, done = false;
        const list = () => (kind === 'tout' ? [...P.first, ...P.last, ...P.places] : P[kind]).filter(o => o.up.replace(/[^A-Z]/g, '').length <= 12);
        if (!list().length && !P.first.length) { host.innerHTML = T.empty(i18n('Il faut des ancêtres disparus avec un prénom, un nom ou un lieu.'), {icon: '🔀'}); return; }
        const target = () => cur.up.replace(/[^A-Z]/g, '');
        const next = () => { const L = list().filter(o => o !== cur); cur = L[Math.floor(R() * L.length)] || list()[0]; if (!cur) { draw(); return; } mix = X.scramble(cur.up, R); used = []; done = false; draw(); };
        const draw = () => { if (!cur) { host.innerHTML = T.empty(i18n('Aucun mot de cette sorte dans l’arbre.'), {icon: '🔀'}); return; }
            const ans = used.map(i => mix[i]).join(''), ok = ans === target();
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Les lettres d’un prénom, d’un nom ou d’un lieu de la famille sont mélangées : remets-les dans l’ordre en touchant les lettres.'))}</p>
                <div class="h-l21-panel h-tr-noprint">${H().seg('kind', [['tout', i18n('Tout')], ['first', i18n('Prénoms')], ['last', i18n('Noms')], ['places', i18n('Lieux')]], kind)}</div>
                <div class="h-l24-card"><p><b>${esc(i18n(X.KIND[cur.kind]))}</b></p>
                <div class="h-l25-keys" data-an-mix>${[...mix].map((c, i) => `<button type="button" class="h-l25-tile" data-an-i="${i}" ${used.includes(i) || done ? 'disabled' : ''}>${c}</button>`).join('')}</div>
                <div class="h-l25-word" data-an-ans>${[...target()].map((_, i) => `<span>${ans[i] ? esc(ans[i]) : '&nbsp;'}</span>`).join('')}</div>
                <p data-an-state>${done ? (ok ? `🎉 <b>${esc(i18n('Bravo : « {w} » !', {w: cur.w}))}</b> ${esc(X.whoLine(T, cur))}` : `<b>${esc(i18n('Pas tout à fait… c’était « {w} ».', {w: cur.w}))}</b>`) : ''}</p>
                <div class="h-l21-acts"><button type="button" class="btn" data-an-back ${!used.length || done ? 'disabled' : ''}>⌫ ${esc(i18n('Effacer'))}</button><button type="button" class="btn" data-an-hint ${done ? 'disabled' : ''}>💡 ${esc(i18n('Une lettre'))}</button></div>
                <p class="h-l25-score" data-an-score>${esc(i18n('Série : {n} · record : {b}', {n: String(streak), b: String(best)}))}</p></div>`; };
        const finish = () => { done = true; if (used.map(i => mix[i]).join('') === target()) { streak++; if (streak > best) { best = streak; X.patchPref('anagrammes-noms', {best}); } } else streak = 0; draw(); };
        host.addEventListener('click', e => {
            const b = e.target.closest('[data-an-i]'); if (b && !done) { used.push(Number(b.dataset.anI)); if (used.length === target().length) finish(); else draw(); return; }
            if (e.target.closest('[data-an-back]')) { used.pop(); draw(); return; }
            if (e.target.closest('[data-an-hint]')) { const want = target(); let k = 0; while (k < used.length && mix[used[k]] === want[k]) k++; used = used.slice(0, k); const i = [...mix].findIndex((c, j) => c === want[k] && !used.includes(j)); if (i >= 0) used.push(i); streak = 0; if (used.length === want.length) finish(); else draw(); return; }
            const s = e.target.closest('[data-seg="kind"] [data-v]'); if (s) { kind = s.dataset.v; X.patchPref('anagrammes-noms', {kind}); next(); } });
        X.keys(host, e => { if (done) { if (e.key === 'Enter') next(); return; } if (e.key === 'Backspace') { used.pop(); draw(); return; } const c = X.caps(e.key); const i = [...mix].findIndex((m, j) => m === c && !used.includes(j)); if (/^[A-Z]$/.test(c) && i >= 0) { used.push(i); if (used.length === target().length) finish(); else draw(); } });
        const sheet = () => { const L = X.shuffle(list(), T.rng(X.seed())).slice(0, 12), R2 = T.rng(5); return X.quizPages(i18n('Les anagrammes de la famille'), L.map(o => [X.scramble(o.up, R2).split('').join(' '), i18n(X.KIND[o.kind])]), L.map(o => o.w)); };
        T.actions(host, {primary: {label: i18n('🔄 Un autre mot'), attrs: 'data-an-next', run: next}, print: {attrs: 'data-l21-print', title: i18n('Douze anagrammes, et les réponses'), run: () => H().print(i18n('Les anagrammes de la famille'), sheet())}});
        next();
    }
    F.push({key: 'anagrammes-noms', group: 'jouer', icon: '🔀', title: 'Les anagrammes des noms de la famille', desc: 'Les lettres des prénoms, des noms et des villages de l’arbre sont mélangées : remets-les dans l’ordre. À l’écran, ou une feuille à imprimer.', render: renderAnagrams});
    ext.tresorRelated['anagrammes-noms'] = [[i18n('🪢 Le pendu des prénoms et des lieux'), () => ext.tresors.open('pendu-noms')]];

    /* ═════════ 🧬 10. Devine le lien de parenté ═════════ */
    /** le plus proche ancêtre commun de a et b → {anc, da, db, pa: [a…anc], pb: [b…anc], half} ou null */
    X.kin = (tr, a, b) => {
        const up = id => { const m = new Map([[id, [id]]]); let cur = [id]; for (let g = 1; g <= 5 && cur.length; g++) { const nx = []; cur.forEach(c => { const p = tr.byId.get(c); [p?.father, p?.mother].filter(Boolean).forEach(x => { if (m.has(x)) return; m.set(x, [...m.get(c), x]); nx.push(x); }); }); cur = nx; } return m; };
        const A1 = up(a), B1 = up(b); let best = null;
        A1.forEach((pa, id) => { const pb = B1.get(id); if (pb && (!best || pa.length + pb.length < best.pa.length + best.pb.length)) best = {anc: id, pa, pb}; });
        if (!best || a === b) return null; const da = best.pa.length - 1, db = best.pb.length - 1;
        let half = false; if (da && db) { const ca = tr.byId.get(best.pa[da - 1]), cb = tr.byId.get(best.pb[db - 1]); half = ['father', 'mother'].some(k => (ca?.[k] || 0) !== (cb?.[k] || 0)); } // un parent qu’on ne connaît pas ne prouve pas un demi-frère (comme qm_kinship)
        return {...best, da, db, half};
    };
    const KIN = {'0,1': [N('fils'), N('fille')], '0,2': [N('petit-fils'), N('petite-fille')], '0,3': [N('arrière-petit-fils'), N('arrière-petite-fille')], '0,4': [N('arrière-arrière-petit-fils'), N('arrière-arrière-petite-fille')],
        '1,0': [N('père'), N('mère')], '2,0': [N('grand-père'), N('grand-mère')], '3,0': [N('arrière-grand-père'), N('arrière-grand-mère')], '4,0': [N('arrière-arrière-grand-père'), N('arrière-arrière-grand-mère')],
        '1,1': [N('frère'), N('sœur')], 'h1,1': [N('demi-frère'), N('demi-sœur')], '1,2': [N('neveu'), N('nièce')], '1,3': [N('petit-neveu'), N('petite-nièce')], '1,4': [N('arrière-petit-neveu'), N('arrière-petite-nièce')],
        '2,1': [N('oncle'), N('tante')], '3,1': [N('grand-oncle'), N('grand-tante')], '4,1': [N('arrière-grand-oncle'), N('arrière-grand-tante')],
        '2,2': [N('cousin germain'), N('cousine germaine')], '3,3': [N('cousin issu de germain'), N('cousine issue de germain')], '4,4': [N('cousin issu d’issu de germain'), N('cousine issue d’issue de germain')],
        '2,3': [N('neveu à la mode de Bretagne'), N('nièce à la mode de Bretagne')], '3,2': [N('oncle à la mode de Bretagne'), N('tante à la mode de Bretagne')]};
    X.kinTerm = (k, female) => { const t = KIN[(k.half && k.da === 1 && k.db === 1 ? 'h' : '') + `${k.da},${k.db}`]; return t ? i18n(t[female ? 1 : 0]) : ''; };
    X.kinWhy = k => (k.da === 0 || k.db === 0 ? i18n('L’un descend directement de l’autre : on compte les générations qui les séparent.')
        : k.da === 1 && k.db === 1 ? i18n('Ils ont les mêmes parents : frère ou sœur (un seul parent en commun : demi-frère ou demi-sœur).')
            : k.da === 1 || k.db === 1 ? i18n('D’un côté, une seule génération jusqu’à l’ancêtre commun : c’est le frère ou la sœur d’un ancêtre (oncle, tante, grand-oncle…) ou l’enfant d’un frère ou d’une sœur (neveu, nièce…).')
                : k.da === k.db ? i18n('Autant de générations des deux côtés : 2 = cousins germains (mêmes grands-parents), 3 = cousins issus de germains (mêmes arrière-grands-parents), 4 = issus d’issus de germains.')
                    : i18n('Le cousin germain d’un parent : on dit « oncle (ou tante) à la mode de Bretagne » ; dans l’autre sens, « neveu (ou nièce) à la mode de Bretagne ».'));
    X.kinQuestions = (T, tr, n = 10, seed = X.seed()) => {
        const R = T.rng(seed), pool = tr.people.filter(p => H().play(p) && (p.father || p.mother || (tr.kids.get(p.id) || []).length)), out = [], seen = new Set(), types = new Map();
        for (let t = 0; t < 900 && out.length < n && pool.length > 1; t++) { const a = pool[Math.floor(R() * pool.length)], b = pool[Math.floor(R() * pool.length)]; if (a === b || seen.has(a.id + ':' + b.id)) continue; seen.add(a.id + ':' + b.id);
            const k = X.kin(tr, a.id, b.id); if (!k || !H().safe(tr.byId.get(k.anc))) continue; const term = X.kinTerm(k, b.gender === 'female'); if (!term) continue;
            const key = `${k.da},${k.db}`; if ((types.get(key) || 0) >= Math.max(2, Math.ceil(n / 4)) && t < 600) continue; types.set(key, (types.get(key) || 0) + 1);
            const others = X.shuffle([...new Set(Object.values(KIN).map(v => i18n(v[b.gender === 'female' ? 1 : 0])).filter(x => x !== term))], R).slice(0, 3);
            out.push({a, b, k, term, choices: X.shuffle([term, ...others], R)}); }
        return out; };
    X.kinPath = (T, tr, k) => [...k.pa.map(id => T.name(tr.byId.get(id))).join(' → '), ...k.pb.slice(0, -1).reverse().map(id => ' ← ' + T.name(tr.byId.get(id)))].join('');
    async function renderKin(host, T) {
        X.host(host); const tr = await T.tree(), saved = X.pref('devine-lien'); let qs = X.kinQuestions(T, tr), i = 0, good = 0, picked = null, best = Number(saved.best) || 0;
        if (!qs.length) { host.innerHTML = T.empty(i18n('Il faut des familles sur deux ou trois générations (des parents, leurs enfants, leurs petits-enfants).'), {icon: '🧬'}); return; }
        const draw = () => { const q = qs[i]; if (!q) { if (good > best) { best = good; X.patchPref('devine-lien', {best}); }
            host.innerHTML = `<div class="h-l25-pass"><p class="h-l21-big">${esc(i18n('{n} sur {m}', {n: String(good), m: String(qs.length)}))}</p><p>${esc(i18n('Meilleur score : {b}', {b: String(best)}))}</p></div>`; return; }
            const anc = tr.byId.get(q.k.anc);
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Deux personnes de l’arbre : quel est le lien entre elles ? Après ta réponse, l’explication : l’ancêtre commun et les générations de chaque côté.'))}</p>
                <div class="h-l24-card"><p class="h-l25-score">${esc(i18n('Question {n} sur {m} · {g} bonne(s) réponse(s)', {n: String(i + 1), m: String(qs.length), g: String(good)}))}</p>
                <h3 data-kin-q>${esc(i18n('{b} est… de {a} ?', {a: T.name(q.a), b: T.name(q.b)}))}</h3>
                <div class="h-l25-opts" data-kin-opts>${q.choices.map(c => `<button type="button" data-kin-c="${esc(c)}" ${picked ? 'disabled' : ''} class="${picked && c === q.term ? 'is-ok' : picked === c ? 'is-ko' : ''}">${esc(c)}</button>`).join('')}</div>
                ${picked ? `<div data-kin-why><p><b>${esc(picked === q.term ? i18n('Bonne réponse !') : i18n('Non : {b} est {t} de {a}.', {a: T.name(q.a), b: T.name(q.b), t: q.term}))}</b></p>
                    <p>${esc(i18n('L’ancêtre commun le plus proche : {anc}. On remonte de {da} génération(s) depuis {a}, et de {db} depuis {b}.', {anc: T.name(anc), da: String(q.k.da), db: String(q.k.db), a: X.first(q.a) || T.name(q.a), b: X.first(q.b) || T.name(q.b)}))}</p>
                    <p>${esc(X.kinWhy(q.k))}</p><p class="h-l21-note">${esc(X.kinPath(T, tr, q.k))}</p>
                    <button type="button" class="btn primary" data-kin-next>${esc(i18n('Question suivante →'))}</button></div>` : ''}</div>`; };
        host.addEventListener('click', e => { const c = e.target.closest('[data-kin-c]'); if (c && !picked) { picked = c.dataset.kinC; if (picked === qs[i].term) good++; draw(); return; }
            if (e.target.closest('[data-kin-next]')) { i++; picked = null; draw(); } });
        const again = () => { qs = X.kinQuestions(T, tr); i = 0; good = 0; picked = null; draw(); };
        T.actions(host, {primary: {label: i18n('🔄 Nouvelle partie'), attrs: 'data-kin-new', run: again},
            print: {attrs: 'data-l21-print', title: i18n('Les questions, et les réponses expliquées'), run: () => H().print(i18n('Devine le lien de parenté'), X.quizPages(i18n('Devine le lien de parenté'), qs.map(q => [i18n('{b} est… de {a} ?', {a: T.name(q.a), b: T.name(q.b)}), q.choices.join(' · ')]), qs.map(q => `${q.term} — ${X.kinPath(T, tr, q.k)}`)))}});
        draw();
    }
    F.push({key: 'devine-lien', group: 'jouer', icon: '🧬', title: 'Devine le lien de parenté', desc: '« Cousin issu de germain ? Oncle à la mode de Bretagne ? » Deux personnes de l’arbre, quatre réponses, et l’explication : l’ancêtre commun et les générations de chaque côté.', render: renderKin});
    ext.tresorRelated['devine-lien'] = [[i18n('🎲 Tous les jeux de la famille'), () => A().setModule('jeu')]];

    /* ═════════ 🎡 11. La roue à tourner : un ancêtre ou une question à table ═════════ */
    const WQ = [N('Raconte un souvenir chez tes grands-parents.'), N('Quel plat de famille aimerais-tu savoir cuisiner ?'), N('Quel ancêtre aimerais-tu rencontrer, et pourquoi ?'), N('Quel métier d’autrefois aurais-tu aimé faire ?'),
        N('Quelle est la plus vieille photo de famille que tu connais ?'), N('Quel objet de famille faudrait-il garder pour toujours ?'), N('Raconte une fête de famille dont tu te souviens.'), N('Quel surnom avait-on dans la famille ?'),
        N('Quelle chanson chantait-on en famille ?'), N('Quel village de la famille aimerais-tu visiter ?'), N('Quelle question poserais-tu à ton arrière-grand-mère ?'), N('Quelle tradition de famille faut-il continuer ?')];
    const PAL = ['#e76f51', '#f4a261', '#e9c46a', '#8ab17d', '#2a9d8f', '#457b9d', '#9c89b8', '#f08080', '#b5838d', '#6d9dc5', '#c9a227', '#7fb069'];
    X.wheelSvg = (items, ink = '#111', print = false) => { const n = items.length, r = 190, cx = 200, cy = 200, x = H().x, R = H().r; let s = '';
        items.forEach((t, i) => { const a0 = (i / n) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / n) * 2 * Math.PI - Math.PI / 2, am = (a0 + a1) / 2, large = a1 - a0 > Math.PI ? 1 : 0;
            s += `<path d="M${cx},${cy} L${R(cx + r * Math.cos(a0))},${R(cy + r * Math.sin(a0))} A${r},${r} 0 ${large} 1 ${R(cx + r * Math.cos(a1))},${R(cy + r * Math.sin(a1))} Z" fill="${print ? '#fff' : PAL[i % PAL.length]}" stroke="${ink}" stroke-width="2"/>`;
            const lab = String(t).length > 18 ? String(t).slice(0, 17) + '…' : String(t);
            s += `<text transform="translate(${R(cx + r * 0.6 * Math.cos(am))},${R(cy + r * 0.6 * Math.sin(am))}) rotate(${R(am * 180 / Math.PI)})" text-anchor="middle" dominant-baseline="middle" font-size="${n > 10 ? 13 : 15}" font-weight="700" fill="#111" font-family="system-ui,sans-serif">${x(lab)}</text>`; });
        return s + `<circle cx="${cx}" cy="${cy}" r="14" fill="#fff" stroke="${ink}" stroke-width="3"/>`; };
    async function renderWheel(host, T) {
        X.host(host); const tr = await T.tree(), saved = X.pref('roue-tirage'), R = T.rng(X.seed());
        const anc = X.shuffle(tr.people.filter(p => H().play(p) && p.first), R).slice(0, 12);
        let mode = saved.mode === 'questions' || !anc.length ? 'questions' : 'ancetres', drawn = [], angle = 0, last = null, busy = false;
        const items = () => (mode === 'ancetres' ? anc.filter(p => !drawn.includes(p.id)) : WQ.map((q, i) => i).filter(i => !drawn.includes(i)));
        const label = it => (mode === 'ancetres' ? X.first(it) + (it.last ? ' ' + it.last[0] + '.' : '') : String(it + 1));
        const draw = () => { const L = items();
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Fais tourner la roue à table : elle tire un ancêtre à raconter, ou une question à poser. Chaque tirage sort de la roue, jusqu’à la remettre à zéro.'))}</p>
                <div class="h-l21-panel h-tr-noprint">${H().seg('mode', [...(anc.length ? [['ancetres', i18n('Un ancêtre')]] : []), ['questions', i18n('Une question')]], mode)}</div>
                <div class="h-l25-two"><div class="h-l25-wheel">${L.length ? `<svg viewBox="0 0 400 430" role="img" aria-label="${esc(i18n('La roue'))}"><g data-rw-rot style="transform:rotate(${angle}deg)">${X.wheelSvg(L.map(label))}</g><path d="M200,6 L188,-14 H212 Z" transform="translate(0,22)" fill="#d00" stroke="#111" stroke-width="2"/></svg>`
                    : T.empty(i18n('Tout a été tiré : remets la roue à zéro.'), {icon: '🎡'})}</div>
                <div class="h-l24-card" data-rw-out>${last ? out(last) : `<p>${esc(i18n('Touche « 🎡 Tourner » !'))}</p>`}</div></div>`; };
        const out = it => { if (mode === 'questions') return `<h3>❓ ${esc(i18n(WQ[it]))}</h3>`;
            const qs = Y().tableQuestions ? Y().tableQuestions(T, tr, it) : [];
            return `<h3>${esc(T.name(it))}</h3><p class="h-l21-note">${esc(T.life(it))}</p><p>${H().kidStory(T, tr, it).slice(0, 3).map(esc).join(' ')}</p>${qs.length ? `<p><b>${esc(i18n('À demander à table :'))}</b> ${esc(qs[0][0])}</p>` : ''}`; };
        const spin = () => { const L = items(); if (busy || !L.length) return; busy = true; const k = Math.floor(R() * L.length), n = L.length, seg = 360 / n;
            angle += 360 * 4 + ((360 - (k + 0.5) * seg - (angle % 360)) % 360 + 360) % 360; const g = host.querySelector('[data-rw-rot]'); if (g) g.style.transform = `rotate(${angle}deg)`;
            const done = () => { busy = false; last = L[k]; drawn.push(mode === 'ancetres' ? L[k].id : L[k]); draw(); };
            if (matchMedia('(prefers-reduced-motion: reduce)').matches || !g) done(); else setTimeout(done, 3300); };
        const reset = () => { const before = drawn.slice(), l0 = last; drawn = []; last = null; draw(); X.undo(i18n('La roue est remise à zéro.'), () => { drawn = before; last = l0; draw(); }); };
        host.addEventListener('click', e => { const s = e.target.closest('[data-seg="mode"] [data-v]'); if (s) { mode = s.dataset.v; drawn = []; last = null; X.patchPref('roue-tirage', {mode}); draw(); } });
        const sheet = () => { const L = mode === 'ancetres' ? anc.map(label) : WQ.map((q, i) => String(i + 1)), x = H().x;
            let s = `<text x="105" y="18" text-anchor="middle" font-size="7" font-weight="700">${x(i18n('La roue à découper'))}</text><svg x="25" y="24" width="160" height="160" viewBox="0 0 400 400">${X.wheelSvg(L, '#111', true)}</svg>
                <path d="M170,200 L186,232 L174,232 L174,262 L166,262 L166,232 L154,232 Z" fill="#fff" stroke="#111" stroke-width="0.5"/><circle cx="170" cy="250" r="1.2" fill="none" stroke="#111" stroke-width="0.3"/>
                ${H().lines(16, 205, H().wrap(i18n('Découpe la roue et la flèche, colle la roue sur un carton, et fixe la flèche au centre avec une attache parisienne : elle doit tourner librement.'), 60), 3.8, 1.4)}`;
            if (mode === 'questions') s += H().lines(16, 236, WQ.map((q, i) => `${i + 1}. ${i18n(q)}`).flatMap(t => H().wrap(t, 70)), 3.6, 1.35);
            return [H().a4(s)]; };
        T.actions(host, {primary: {label: i18n('🎡 Tourner'), attrs: 'data-rw-spin', run: spin}, more: [{label: i18n('↺ Remettre la roue à zéro'), attrs: 'data-rw-reset', run: reset}],
            print: {attrs: 'data-l21-print', title: i18n('La roue à découper'), run: () => H().print(i18n('La roue à tourner'), sheet())}});
        draw();
    }
    F.push({key: 'roue-tirage', group: 'jouer', icon: '🎡', title: 'La roue à tourner à table', desc: 'Une roue qui tire au sort un ancêtre à raconter ou une question à poser à table. Et la roue en papier à découper, avec sa flèche.', render: renderWheel});
    ext.tresorRelated['roue-tirage'] = [[i18n('🍽 L’ancêtre du jour à raconter à table'), () => ext.tresors.open('ancetre-table')]];

    /* ═════════ 🏷 13. Le quiz des gentilés ═════════ */
    X.gentile = g => { const names = (g || []).map(x => x.name).filter(Boolean); const m = names.find(n => !/es$/i.test(n)) || names[0] || ''; return m ? m[0].toUpperCase() + m.slice(1) : ''; };
    async function renderGentiles(host, T) {
        X.host(host); const [tr, D] = await Promise.all([T.tree(), X.places25()]), saved = X.pref('quiz-gentiles'), used = new Set(X.geoPlaces(T, tr).map(p => p.id));
        tr.people.filter(H().safe).forEach(p => { [p.bplace, p.dplace].forEach(id => id && used.add(Number(id))); }); tr.events.forEach(e => { if (e.place && (!e.p || H().safe(tr.byId.get(e.p)))) used.add(Number(e.place)); });
        const fam = D.rows.filter(r => used.has(r.id) && r.gentiles.length).map(r => ({commune: T.place(tr, r.id), dep: r.dep_name, g: r.gentiles, fam: true}));
        const seenC = new Set(fam.map(f => H().fold(f.commune))), near = D.near.filter(r => !seenC.has(H().fold(r.commune))).map(r => ({commune: r.commune, dep: r.dep_name, g: r.gentiles, fam: false}));
        const items = [...fam, ...near].filter(o => X.gentile(o.g)).slice(0, 30);
        const srcLine = `<p class="h-l21-note">${H().src(D.src.url || 'https://www.wikidata.org/wiki/Property:P1549', i18n('Gentilés : Wikidata (CC0), données livrées avec l’app'))}</p>`;
        if (items.length < 2) { host.innerHTML = T.empty(i18n('Aucun gentilé connu pour les communes de la famille ni pour leurs départements (données Wikidata livrées avec l’app).'), {icon: '🏷'}) + srcLine; return; }
        const R = T.rng(X.seed()), wrong = [...new Set([...items.map(o => X.gentile(o.g)), ...D.extra.map(n => n[0].toUpperCase() + n.slice(1))])];
        const mk = () => X.shuffle(items, R).slice(0, Math.min(10, items.length)).map(o => { const ok = X.gentile(o.g); return {...o, ok, choices: X.shuffle([ok, ...X.shuffle(wrong.filter(w => w !== ok), R).slice(0, 3)], R)}; });
        let qs = mk(), i = 0, good = 0, picked = null, best = Number(saved.best) || 0;
        const draw = () => { const q = qs[i]; if (!q) { if (good > best) { best = good; X.patchPref('quiz-gentiles', {best}); } host.innerHTML = `<div class="h-l25-pass"><p class="h-l21-big">${esc(i18n('{n} sur {m}', {n: String(good), m: String(qs.length)}))}</p><p>${esc(i18n('Meilleur score : {b}', {b: String(best)}))}</p></div>${srcLine}`; return; }
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Comment s’appellent les habitants des communes de la famille ? Quand la famille en a peu, le quiz pioche dans les mêmes départements (🏡 = une commune de la famille).'))}</p>
                <div class="h-l24-card"><p class="h-l25-score">${esc(i18n('Question {n} sur {m} · {g} bonne(s) réponse(s)', {n: String(i + 1), m: String(qs.length), g: String(good)}))}</p>
                <h3 data-gt-q>${q.fam ? '🏡 ' : ''}${esc(i18n('Comment appelle-t-on les habitants de {c} ?', {c: q.commune}))}</h3>${q.dep ? `<p class="h-l21-note">${esc(q.dep)}</p>` : ''}
                <div class="h-l25-opts">${q.choices.map(c => `<button type="button" data-gt-c="${esc(c)}" ${picked ? 'disabled' : ''} class="${picked && c === q.ok ? 'is-ok' : picked === c ? 'is-ko' : ''}">${esc(c)}</button>`).join('')}</div>
                ${picked ? `<p data-gt-why><b>${esc(picked === q.ok ? i18n('Bonne réponse !') : i18n('Non : ce sont les {g}.', {g: q.ok}))}</b> ${esc(q.g.map(x => x.name).join(', '))}</p><button type="button" class="btn primary" data-gt-next>${esc(i18n('Question suivante →'))}</button>` : ''}</div>${srcLine}`; };
        host.addEventListener('click', e => { const c = e.target.closest('[data-gt-c]'); if (c && !picked) { picked = c.dataset.gtC; if (picked === qs[i].ok) good++; draw(); return; } if (e.target.closest('[data-gt-next]')) { i++; picked = null; draw(); } });
        T.actions(host, {primary: {label: i18n('🔄 Nouvelle partie'), attrs: 'data-gt-new', run: () => { qs = mk(); i = 0; good = 0; picked = null; draw(); }},
            print: {attrs: 'data-l21-print', title: i18n('Le quiz, et les réponses'), run: () => H().print(i18n('Le quiz des gentilés'), X.quizPages(i18n('Le quiz des gentilés'), qs.map(q => [i18n('Comment appelle-t-on les habitants de {c} ?', {c: q.commune}), q.choices.join(' · ')]), qs.map(q => `${q.commune} : ${q.ok}`)))},
            exports: [{icon: '📊', label: i18n('Tableau (CSV)'), name: 'gentiles.csv', make: async () => X.csv([[i18n('Commune'), i18n('Département'), i18n('Habitants')], ...items.map(o => [o.commune, o.dep, o.g.map(x => x.name).join(', ')])])}]});
        draw();
    }
    F.push({key: 'quiz-gentiles', group: 'jouer', icon: '🏷', title: 'Le quiz des gentilés', desc: 'Comment s’appellent les habitants des villages de la famille ? Un quiz à quatre réponses, avec les gentilés livrés avec l’app (Wikidata).', render: renderGentiles});
    ext.tresorRelated['quiz-gentiles'] = [[i18n('📍 Le passeport des lieux'), () => ext.tresors.open('passeport-lieux')]];
})();
