/* LCNDA — 🔎 Enquête photo : 19 guides de plus pour dater et situer une photo ancienne (les faits : heritage-enquete-photo-guides2-data.js).
 *
 *  💇 coiffures et barbes · 🕶 accessoires · 👰 robes de mariée, communion, deuil · 🏫 photos de classe · 🧸 jouets et poussettes ·
 *  🏮 mobilier urbain · 🏪 devantures · 🎨 publicités peintes · 📰 une date sur un journal ou une affiche · 🐄 animaux et races locales ·
 *  ⛵ bateaux régionaux · ✈ avions · 🚜 machines agricoles · 🪗 instruments régionaux · 🌉 ponts · 🪦 tombes · 📬 oblitérations ·
 *  ⛰ profil de montagne · 📷 ce lieu aujourd'hui (Panoramax).
 *
 * Chaque guide : ses critères (seulement ceux que ses faits ont vraiment, chacun avec son nombre ; un critère : l'un OU l'autre ; deux
 * critères : l'un ET l'autre ; « 📅 Vers l'année » quand des faits sont datés), ses faits « de … à … » avec leur source ↗, des croquis
 * faits ici (formes simples : aucune marque, aucun logo, aucun emblème), « ＋ Indice » (la fourchette du fait, « Supposé » quand le fait
 * est « ⚠️ à confirmer »), et « 🖼 Mes images téléchargées » quand une galerie va avec (heritage-enquete-photo-donnees.js, guideSection).
 * Des aides de l'app branchées : 🐄 les races (données livrées), 🏫 photo de classe, ⚓ / ✈ lire une coque, un avion, ⛰ tracer l'horizon,
 * 🪧 affiches ; 🌉 les ponts datés près du lieu supposé (assets/data/et-ouvrages : Wikidata, CC0, livré avec l'app) ; 📰 les années de
 * parution d'un journal d'après son titre (assets/data/l9b-journaux : BnF, Licence Ouverte, livré avec l'app).
 *
 * Règles :
 *  - Rien ne part sur Internet : les seules lectures sont des fichiers de l'app (assets/data/…). Aucun visage n'est cherché, rien de
 *    personnel n'est envoyé. Panoramax et les modèles de relief (Copernicus) : licence pas relue ici → un lien ↗ seulement ; les
 *    coordonnées du lieu supposé sont montrées pour être recopiées par la personne, jamais mises dans un lien.
 *  - Mode consultation et invités du réseau : on lit, rien ne s'écrit (ni ＋ Indice, ni aide qui écrit), pas de lien vers un site en ligne.
 * window.LCNDA_EXT.enquetePhotoGuides2 = {open, has, AIDES, KEYS, critsOf, filterItems, clueOf, svgOf, SVGS, bridgesNear, papersFind, install}
 * Essai : tests/test-enquete-photo-guides2.js.
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const UI = () => window.LCNDA_UI || {};
    const D = () => ext.guides2Data || {GUIDES: {}, ORDER: []};
    const X = () => ext.enquetePhotoAides || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const http = u => (/^https:\/\/[^\s"'<>]+$/i.test(String(u || '')) ? String(u) : '');
    const link = (u, n) => (http(u) ? (UI().extLink ? UI().extLink(http(u), n) : `<a href="${esc(http(u))}" target="_blank" rel="noopener noreferrer">↗ ${esc(n)}</a>`) : '');
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!window.LCNDA_GUEST;
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’‘]/g, "'");
    const Y = y => String(y);
    const period = (f, t) => (f && t ? T('{a} à {b}', {a: Y(f), b: Y(t)}) : f ? T('pas avant {y}', {y: Y(f)}) : t ? T('pas après {y}', {y: Y(t)}) : '');
    const guide = k => D().GUIDES[k] || null;
    const KEYS = () => D().ORDER.filter(k => guide(k));

    /* ═════ ✏ les croquis (SVG fait ici : traits noirs, formes simples ; aucune marque, aucun logo, aucun emblème) ═════ */
    const L = 'fill="none" stroke="#111" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"';
    const SVGS = {
        wave: `<path d="M18 50 Q18 14 40 12 Q62 14 62 50" ${L}/><path d="M20 24 q5 -5 10 0 t10 0 t10 0 t10 0 M19 33 q5 -5 10 0 t10 0 t10 0 t11 0 M19 42 q5 -5 10 0 t10 0 t10 0 t11 0" ${L}/>`,
        bob: `<circle cx="40" cy="30" r="13" fill="#e9dcc6" stroke="#111" stroke-width="2.5"/><path d="M24 40 Q22 12 40 11 Q58 12 56 40 L50 40 L50 24 Q40 20 30 24 L30 40 Z" fill="#4a3826" stroke="#111" stroke-width="2.5"/>`,
        moustache: `<path d="M40 30 Q30 22 20 30 Q14 34 10 26 Q14 40 26 36 Q34 34 40 32 Q46 34 54 36 Q66 40 70 26 Q66 34 60 30 Q50 22 40 30 Z" fill="#3a2c20" stroke="#111" stroke-width="2"/>`,
        melon: `<path d="M22 40 Q22 14 40 14 Q58 14 58 40 Z" fill="#2a2a2a" stroke="#111" stroke-width="2.5"/><path d="M10 42 Q40 50 70 42" ${L}/><path d="M23 36 H57" stroke="#777" stroke-width="3"/>`,
        watch: `<rect x="33" y="6" width="14" height="48" fill="#8a6a44" stroke="#111" stroke-width="2"/><circle cx="40" cy="30" r="12" fill="#f4efe3" stroke="#111" stroke-width="2.5"/><path d="M40 30 V22 M40 30 L46 33" ${L}/>`,
        teddy: `<circle cx="28" cy="14" r="6" fill="#b07a42" stroke="#111" stroke-width="2"/><circle cx="52" cy="14" r="6" fill="#b07a42" stroke="#111" stroke-width="2"/><circle cx="40" cy="22" r="12" fill="#b07a42" stroke="#111" stroke-width="2.5"/><ellipse cx="40" cy="44" rx="14" ry="12" fill="#b07a42" stroke="#111" stroke-width="2.5"/>`,
        pram: `<path d="M16 22 H58 Q58 40 40 40 H20 Z" fill="#45536b" stroke="#111" stroke-width="2.5"/><path d="M16 22 Q18 6 36 8 L36 22" fill="#5c6c86" stroke="#111" stroke-width="2.5"/><path d="M58 22 L68 12" ${L}/><circle cx="24" cy="48" r="7" ${L}/><circle cx="52" cy="48" r="7" ${L}/>`,
        morris: `<path d="M30 14 Q40 4 50 14 Z" fill="#2f5d3a" stroke="#111" stroke-width="2"/><rect x="30" y="14" width="20" height="38" fill="#e8dcc0" stroke="#111" stroke-width="2.5"/><path d="M33 20 H47 M33 26 H45 M33 32 H47 M33 38 H44" stroke="#8a7a5c" stroke-width="2"/><rect x="28" y="52" width="24" height="5" fill="#2f5d3a" stroke="#111" stroke-width="2"/>`,
        lamp: `<path d="M40 56 V20" stroke="#111" stroke-width="4"/><path d="M32 20 L48 20 L44 8 L36 8 Z" fill="#f5e7a0" stroke="#111" stroke-width="2.5"/><path d="M32 56 H48" ${L}/>`,
        neon: `<rect x="6" y="14" width="68" height="30" fill="#1b1b2b" stroke="#111" stroke-width="2.5"/><path d="M14 36 V22 L24 36 V22 M32 22 H40 M32 29 H38 M32 36 H40 M32 22 V36 M48 29 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0" fill="none" stroke="#ff4fa3" stroke-width="2.5"/>`,
        shopfront: `<rect x="6" y="8" width="68" height="46" fill="#5a2f22" stroke="#111" stroke-width="2.5"/><rect x="10" y="12" width="60" height="8" fill="#2b1810"/><path d="M16 16 H64" stroke="#d4af37" stroke-width="2.5" stroke-dasharray="4 2"/><rect x="12" y="24" width="24" height="26" fill="#cfe3ea" stroke="#111" stroke-width="2"/><rect x="44" y="24" width="24" height="26" fill="#cfe3ea" stroke="#111" stroke-width="2"/>`,
        cow: `<ellipse cx="40" cy="30" rx="22" ry="11" fill="#9a3d1e" stroke="#111" stroke-width="2.5"/><circle cx="64" cy="24" r="6" fill="#9a3d1e" stroke="#111" stroke-width="2"/><path d="M62 18 Q60 8 66 6 M68 19 Q74 10 72 6" ${L}/><path d="M24 40 V52 M32 40 V52 M48 40 V52 M56 40 V52" ${L}/>`,
        horse: `<ellipse cx="38" cy="30" rx="22" ry="10" fill="#8b8b8b" stroke="#111" stroke-width="2.5"/><path d="M56 26 L64 10 L70 14 L64 30" fill="#8b8b8b" stroke="#111" stroke-width="2.5"/><path d="M22 38 V54 M30 39 V54 M46 39 V54 M54 38 V54" ${L}/>`,
        dress: `<circle cx="40" cy="10" r="6" fill="#e9dcc6" stroke="#111" stroke-width="2"/><path d="M34 16 H46 L48 28 L62 56 H18 L32 28 Z" fill="#f7f7f2" stroke="#111" stroke-width="2.5"/><path d="M28 6 Q40 -2 52 6 L60 40" fill="none" stroke="#999" stroke-width="1.5"/>`,
        slate: `<rect x="12" y="10" width="56" height="40" fill="#8a5a32" stroke="#111" stroke-width="2.5"/><rect x="17" y="15" width="46" height="30" fill="#2e3a3a"/><text x="40" y="35" font-family="DejaVu Sans, sans-serif" font-size="12" fill="#f4f4ef" text-anchor="middle">1912</text>`,
        pointu: `<path d="M6 40 Q40 54 74 40 L66 34 H14 Z" fill="#2f6fa8" stroke="#111" stroke-width="2.5"/><path d="M38 34 V8" stroke="#111" stroke-width="2.5"/><path d="M38 8 L62 30 L22 30 Z" fill="#f1e8d6" stroke="#111" stroke-width="2"/>`,
        monoplane: `<path d="M10 30 H62 L70 26 L70 34 L62 30" fill="#c9b48a" stroke="#111" stroke-width="2.5"/><path d="M26 30 L22 14 H34 L36 30 Z" fill="#e8dcc0" stroke="#111" stroke-width="2"/><path d="M10 22 V38" stroke="#111" stroke-width="3"/><circle cx="30" cy="42" r="4" ${L}/>`,
        biplane: `<path d="M14 18 H66 M14 34 H66" stroke="#111" stroke-width="4"/><path d="M22 18 V34 M58 18 V34 M30 18 L34 34 M50 18 L46 34" stroke="#111" stroke-width="1.5"/><path d="M34 26 H74" stroke="#111" stroke-width="3"/><path d="M10 22 V30" stroke="#111" stroke-width="3"/>`,
        jet: `<path d="M8 32 Q12 26 22 26 H64 L72 16 H76 L72 30 Q70 34 64 34 H22 Q12 34 8 32 Z" fill="#e6e6e6" stroke="#111" stroke-width="2.5"/><ellipse cx="58" cy="24" rx="6" ry="3" fill="#bbb" stroke="#111" stroke-width="1.5"/><path d="M30 34 L40 46 H46 L42 34" fill="#cfcfcf" stroke="#111" stroke-width="2"/>`,
        thresher: `<rect x="10" y="16" width="46" height="24" fill="#c0392b" stroke="#111" stroke-width="2.5"/><path d="M56 22 L72 14" stroke="#111" stroke-width="3"/><circle cx="20" cy="46" r="7" ${L}/><circle cx="46" cy="46" r="7" ${L}/><path d="M14 22 H50" stroke="#7a1f16" stroke-width="2"/>`,
        tractor: `<path d="M18 34 V20 H34 V12 H44 V34 Z" fill="#8f8f8f" stroke="#111" stroke-width="2.5"/><path d="M44 26 H64 V36 H44 Z" fill="#8f8f8f" stroke="#111" stroke-width="2.5"/><circle cx="28" cy="42" r="12" fill="#fff" ${L}/><circle cx="60" cy="46" r="7" fill="#fff" ${L}/>`,
        suspension: `<path d="M4 44 H76" stroke="#111" stroke-width="4"/><path d="M18 44 V8 M62 44 V8" stroke="#111" stroke-width="4"/><path d="M4 20 Q18 4 18 8 Q40 40 62 8 Q62 4 76 20" ${L}/><path d="M26 25 V44 M32 31 V44 M40 34 V44 M48 31 V44 M54 25 V44" stroke="#111" stroke-width="1.2"/>`,
        arch: `<path d="M4 22 H76 V30 H4 Z" fill="#c8b48f" stroke="#111" stroke-width="2.5"/><path d="M4 30 V52 H10 Q22 30 34 52 H46 Q58 30 70 52 H76 V30" fill="#c8b48f" stroke="#111" stroke-width="2.5"/><path d="M4 54 H76" stroke="#4a7ab0" stroke-width="3"/>`,
        medallion: `<rect x="22" y="6" width="36" height="48" fill="#b5b0a6" stroke="#111" stroke-width="2.5"/><ellipse cx="40" cy="24" rx="9" ry="12" fill="#ddd2bd" stroke="#111" stroke-width="2"/><path d="M28 44 H52" stroke="#555" stroke-width="2"/>`,
        stele: `<path d="M24 56 V18 Q40 4 56 18 V56 Z" fill="#2d2d33" stroke="#111" stroke-width="2.5"/><path d="M30 30 H50 M32 36 H48" stroke="#c9c9c9" stroke-width="2"/><rect x="16" y="54" width="48" height="5" fill="#6b6b6b" stroke="#111" stroke-width="1.5"/>`,
        losange: `<g fill="#111">${[...Array(7)].map((_, r) => [...Array(7)].map((__, c) => (Math.abs(r - 3) + Math.abs(c - 3) <= 3 && !(Math.abs(r - 3) + Math.abs(c - 3) <= 1) ? `<circle cx="${22 + c * 6}" cy="${12 + r * 6}" r="1.8"/>` : '')).join('')).join('')}</g><text x="40" y="33" font-family="DejaVu Sans, sans-serif" font-size="8" font-weight="700" fill="#111" text-anchor="middle">1818</text>`,
        round: `<circle cx="40" cy="30" r="20" ${L}/><circle cx="40" cy="30" r="13" fill="none" stroke="#111" stroke-width="1.5"/><path d="M30 30 H50" stroke="#111" stroke-width="2"/>`,
        flamme: `<circle cx="18" cy="30" r="12" ${L}/><path d="M34 22 q5 -4 10 0 t10 0 t10 0 t10 0 M34 30 q5 -4 10 0 t10 0 t10 0 t10 0 M34 38 q5 -4 10 0 t10 0 t10 0 t10 0" fill="none" stroke="#111" stroke-width="2"/>`,
        ridge: `<path d="M2 50 L14 34 L22 40 L34 14 L42 26 L50 18 L62 36 L70 30 L78 50 Z" fill="#9aa7b4" stroke="#111" stroke-width="2.5"/><path d="M30 22 L34 14 L38 21 Z M47 22 L50 18 L54 24 Z" fill="#fff"/>`,
        vielle: `<path d="M14 30 Q14 14 30 16 Q40 10 50 16 Q66 14 66 30 Q66 46 50 44 Q40 50 30 44 Q14 46 14 30 Z" fill="#a06a35" stroke="#111" stroke-width="2.5"/><path d="M18 30 H74" stroke="#111" stroke-width="1.5"/><circle cx="22" cy="30" r="5" fill="none" stroke="#111" stroke-width="2"/><path d="M66 30 L74 24" ${L}/>`,
        accordion: `<rect x="8" y="16" width="14" height="30" fill="#7a1f1f" stroke="#111" stroke-width="2.5"/><rect x="58" y="16" width="14" height="30" fill="#7a1f1f" stroke="#111" stroke-width="2.5"/><path d="M22 18 L28 44 L34 18 L40 44 L46 18 L52 44 L58 18" fill="#e8dcc0" stroke="#111" stroke-width="2"/>`,
        paper: `<rect x="12" y="6" width="56" height="48" fill="#f2ecdc" stroke="#111" stroke-width="2.5"/><path d="M18 14 H62" stroke="#111" stroke-width="4"/><path d="M18 21 H40" stroke="#111" stroke-width="1.5"/><path d="M18 28 H38 M18 33 H38 M18 38 H38 M18 43 H38 M44 28 H62 M44 33 H62 M44 38 H62 M44 43 H62" stroke="#888" stroke-width="1.5"/>`,
        phone: `<rect x="8" y="16" width="64" height="28" fill="#fff" stroke="#111" stroke-width="2.5"/><text x="40" y="35" font-family="DejaVu Sans Mono, monospace" font-size="10" font-weight="700" fill="#111" text-anchor="middle">12 34 56 78</text>`,
        turbine: `<path d="M40 58 L38 26 H42 Z" fill="#f2f2f2" stroke="#111" stroke-width="2"/><circle cx="40" cy="24" r="3" fill="#f2f2f2" stroke="#111" stroke-width="2"/><path d="M40 21 L38 2 L42 2 Z M37 26 L20 36 L22 39 Z M43 26 L60 36 L58 39 Z" fill="#f2f2f2" stroke="#111" stroke-width="2" stroke-linejoin="round"/><path d="M2 58 H78" ${L}/>`,
        roundabout: `<path d="M34 0 V18 M46 0 V18 M34 42 V60 M46 42 V60 M0 24 H18 M0 36 H18 M62 24 H80 M62 36 H80" stroke="#111" stroke-width="2.5"/><circle cx="40" cy="30" r="17" fill="#cfcfcf" stroke="#111" stroke-width="2.5"/><circle cx="40" cy="30" r="8" fill="#6aa84f" stroke="#111" stroke-width="2"/>`,
        wall: `<rect x="8" y="4" width="64" height="52" fill="#d9c7a7" stroke="#111" stroke-width="2.5"/><rect x="14" y="10" width="52" height="30" fill="#2a5aa8" stroke="#111" stroke-width="1.5"/><path d="M20 18 H60 M20 25 H54 M20 32 H48" stroke="#f4e6b0" stroke-width="3"/><path d="M8 46 H72" stroke="#a8916a" stroke-width="1.5"/>`};
    const svgOf = k => (SVGS[k] ? `<svg class="g2-svg" viewBox="0 0 80 60" aria-hidden="true" focusable="false">${SVGS[k]}</svg>` : '');

    /* ═════ les critères (seulement ceux que les faits ont vraiment ; une seule valeur : pas montré) ═════ */
    function critsOf(g) {
        const out = (g.crit || []).map(([k, icon, l]) => { const vals = [...new Set(g.items.map(it => it.c?.[k]).filter(Boolean))]; return {k, icon, l, vals}; }).filter(c => c.vals.length > 1);
        const dated = g.items.filter(it => it.from || it.to).length;
        return {list: out, year: dated > 1};
    }
    /** les faits qui passent les critères : sel = {k: Set(valeurs)} (l'un OU l'autre), year (en usage cette année-là ; sans date : passe) ; but : ce critère ignoré (pour compter) */
    function filterItems(g, sel = {}, year = null, but = '') {
        const y = Number(year) || 0;
        return g.items.filter(it => Object.entries(sel).every(([k, s]) => k === but || !s || !s.size || s.has(it.c?.[k]))
            && (!y || ((!it.from || it.from <= y) && (!it.to || it.to >= y))));
    }
    /** un fait devenu indice : sa sorte, sa fourchette, « Supposé » s'il est à confirmer */
    function clueOf(key, it, imgId) {
        const g = guide(key) || {};
        return {kind: g.kind || 'objet', text: T(it.n), certainty: it.cert === 'supposed' || g.cert === 'supposed' ? 'supposed' : 'probable', date_from: it.from || null, date_to: it.to || null,
            why: [it.t ? T(it.t) : '', T('Guide : {g}', {g: T(g.title || '')}), it.cert === 'supposed' ? T('à confirmer') : ''].filter(Boolean).join(' · ').slice(0, 590), url: http(it.w), images: imgId ? {[imgId]: 'yes'} : {}};
    }

    /* ═════ les données livrées avec l'app (assets/data : lues sur ce serveur, jamais sur Internet) ═════ */
    const cache = {};
    async function readGz(file) {
        if (cache[file]) return cache[file];
        cache[file] = fetch(`assets/data/${file}`, {credentials: 'same-origin'}).then(async r => {
            if (!r.ok) throw new Error(T('Le fichier {f} est introuvable.', {f: file}));
            const buf = new Uint8Array(await r.arrayBuffer());
            if (buf[0] !== 0x1f || buf[1] !== 0x8b) return JSON.parse(new TextDecoder().decode(buf));
            return JSON.parse(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
        }).catch(e => { delete cache[file]; throw e; });
        return cache[file];
    }
    const km = (a, b, c, d) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(c - a), dn = r(d - b); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
    /** 🌉 les ponts datés (Wikidata, CC0 ; et-ouvrages) : près d'un point (lat, lon, rayon) et/ou dont le nom ou la rivière contient q */
    async function bridgesNear({lat = null, lon = null, radius = 15, q = ''} = {}) {
        const f = await readGz('et-ouvrages.json.gz'), cols = f.fields || [];
        const rows = (f.rows || []).map(r => Object.fromEntries(cols.map((c, i) => [c, r[i]]))).filter(r => r.k === 'pont' && Number.isFinite(r.y));
        const w = fold(q).trim(), near = Number.isFinite(lat) && Number.isFinite(lon);
        const list = rows.map(r => ({...r, km: near && Number.isFinite(r.lat) ? km(lat, lon, r.lat, r.lon) : null}))
            .filter(r => (!near || (r.km != null && r.km <= radius)) && (!w || fold(`${r.n} ${r.cross || ''}`).includes(w)));
        list.sort((a, b) => (a.km ?? 0) - (b.km ?? 0) || a.y - b.y);
        return {list: list.slice(0, 40), total: list.length, meta: {source: f.source, licence: f.licence, url: f.url}};
    }
    /** 📰 un titre de journal (BnF, Licence Ouverte ; l9b-journaux) → ses années de parution */
    async function papersFind(q) {
        const w = fold(q).trim(); if (w.length < 3) return {list: [], meta: {}};
        const f = await readGz('l9b-journaux.json.gz');
        const list = (f.rows || []).filter(r => fold(r.t).includes(w)).sort((a, b) => (fold(a.t).startsWith(w) ? 0 : 1) - (fold(b.t).startsWith(w) ? 0 : 1) || (a.y1 || 0) - (b.y1 || 0));
        return {list: list.slice(0, 30), total: list.length, meta: {source: f.src, licence: f.licence, url: f.url}};
    }

    /* ═════ l'écran d'un guide ═════ */
    const certNote = it => (it.cert === 'supposed' ? ` <span class="g2-sup" title="${esc(T('À confirmer : la source ne le dit pas assez clairement'))}">⚠️ ${esc(T('à confirmer'))}</span>` : '');
    const TOOL_LABEL = {races: '🐄 Chercher une race (données de l’app)', classe: '🏫 Photo de classe : l’âge des élèves', coque: '⚓ Lire une coque', avion: '✈ Lire une immatriculation d’avion', horizon: '⛰ Tracer la ligne d’horizon', affiches: '🪧 Affiches et enseignes'};
    const TOOL_WRITES = new Set(['classe', 'horizon', 'affiches']);
    function open(k, api = null) {
        const key = String(k || '').replace(/^g2:/, ''), g = guide(key); if (!g) return null;
        const can = !!api && !api.ro && !kiosk(), ro = !can;
        const st = {sel: {}, year: '', bridges: null, papers: null};
        const C = critsOf(g);
        const tools = (g.tools || []).filter(t => TOOL_LABEL[t] && (!TOOL_WRITES.has(t) || can) && (t !== 'races' || !!ext.enquetePhotoPlus?.has?.('animaux')) && (!['coque', 'avion'].includes(t) || !!ext.enquetePhotoPlaques));
        const body = `<div class="g2" data-g2="${esc(key)}">
            <p class="ui-hint">${esc(T(g.intro))}</p>
            <p class="g2-safe">🔒 ${esc(T('Tout se lit sur cet ordinateur : rien de ta photo ni de ton arbre ne part sur Internet.'))}</p>
            ${tools.length ? `<div class="g2-tools">${tools.map(t => `<button type="button" class="button small secondary" data-g2-tool="${t}">${esc(T(TOOL_LABEL[t]))}</button>`).join('')}</div>` : ''}
            ${(g.tools || []).includes('ponts') ? bridgesBox() : ''}${(g.tools || []).includes('journaux') ? papersBox() : ''}${(g.tools || []).includes('panoramax') ? todayBox(api) : ''}
            ${C.list.length || C.year ? `<div class="g2-crit" data-g2-crit aria-label="${esc(T('Critères'))}"></div>` : ''}
            <p class="g2-count" data-g2-count aria-live="polite"></p>
            <ul class="g2-list" data-g2-list></ul>
            ${g.note ? `<p class="g2-note">ℹ️ ${esc(T(g.note))}</p>` : ''}
            ${g.links?.length ? `<p class="g2-links"><span class="muted">${esc(T('Pour en savoir plus :'))}</span> ${g.links.map(([u, n]) => link(u, T(n))).join(' ')}</p>` : ''}
            <p class="ui-hint">${esc(T('Chaque fait a sa source. « Pas avant » dit quand la chose est apparue : elle a souvent servi longtemps ensuite. « ⚠️ à confirmer » : une tendance, à croiser avec un autre indice.'))}</p></div>`;
        const dg = ext.openDialog?.({eyebrow: T('🔎 GUIDE'), title: `${g.icon} ${T(g.title)}`, submitLabel: T('Fermer'), wide: true, body, onSubmit: () => true, onOpen: d => {
            d.classList.add('g2-dlg');
            const root = d.querySelector('[data-g2]');
            const critHtml = () => {
                const row = c => { const s = st.sel[c.k] || new Set(), base = filterItems(g, st.sel, st.year, c.k);
                    return `<div class="g2-crow"><span class="g2-cl">${esc(c.icon)} ${esc(T(c.l))}</span><div class="ep-chipset">${c.vals.map(v => { const n = base.filter(it => it.c?.[c.k] === v).length, on = s.has(v);
                        return `<button type="button" class="ep-tag${on ? ' is-on' : ''}" aria-pressed="${on}" data-g2-c="${esc(c.k)}" data-g2-v="${esc(v)}">${esc(T(v))} <small>${n}</small></button>`; }).join('')}</div></div>`; };
                return C.list.map(row).join('') + (C.year ? `<label class="g2-year">📅 ${esc(T('Vers l’année'))}<input type="number" inputmode="numeric" min="1700" max="2100" step="1" data-g2-year value="${esc(st.year)}" placeholder="1925"></label>` : '')
                    + ` <button type="button" class="link-button" data-g2-reset${Object.values(st.sel).some(s => s?.size) || st.year ? '' : ' hidden'}>${esc(T('Tout montrer'))}</button>`;
            };
            const itemHtml = it => { const i = g.items.indexOf(it), p = period(it.from, it.to), tags = (g.crit || []).map(([ck]) => it.c?.[ck]).filter(Boolean);
                return `<li class="g2-it" data-g2-i="${i}">${it.svg ? `<span class="g2-draw">${svgOf(it.svg)}</span>` : ''}<div class="g2-txt"><b>${esc(T(it.n))}</b>${p ? ` <span class="ui-badge is-date">${esc(p)}</span>` : ''}${certNote(it)}
                    ${tags.length ? `<br><small class="muted">${tags.map(v => esc(T(v))).join(' · ')}</small>` : ''}${it.t ? `<br><small>${esc(T(it.t))}</small>` : ''}<br>${link(it.w, T('Source'))}
                    ${can ? `<br><button type="button" class="button small secondary" data-g2-add="${i}">＋ ${esc(T('Indice'))}</button>` : ''}</div></li>`; };
            const draw = () => {
                const list = filterItems(g, st.sel, st.year);
                const cb = root.querySelector('[data-g2-crit]');
                if (cb) { const typing = cb.contains(document.activeElement) && document.activeElement.matches('[data-g2-year]'); // la saisie en cours n'est jamais remplacée
                    if (!typing) cb.innerHTML = critHtml();
                    else { const tmp = document.createElement('div'); tmp.innerHTML = critHtml(); const nw = tmp.querySelectorAll('.g2-crow'); cb.querySelectorAll('.g2-crow').forEach((el, j) => { if (nw[j]) el.replaceWith(nw[j]); });
                        const rs = cb.querySelector('[data-g2-reset]'); if (rs) rs.hidden = !(Object.values(st.sel).some(x => x?.size) || st.year); } }
                root.querySelector('[data-g2-count]').textContent = T('{n} faits sur {m}', {n: list.length, m: g.items.length});
                root.querySelector('[data-g2-list]').innerHTML = list.length ? list.map(itemHtml).join('') : `<li class="empty-line">${esc(T('Aucun fait ne correspond : enlève un critère.'))}</li>`;
            };
            const addClue = c => { if (!can) return; d.close(); api.editClue(c); };
            d.addEventListener('click', e => {
                const t = e.target;
                const c = t.closest('[data-g2-c]'); if (c) { const s = st.sel[c.dataset.g2C] = st.sel[c.dataset.g2C] || new Set(); if (s.has(c.dataset.g2V)) s.delete(c.dataset.g2V); else s.add(c.dataset.g2V); draw(); return; }
                if (t.closest('[data-g2-reset]')) { st.sel = {}; st.year = ''; draw(); return; }
                const a = t.closest('[data-g2-add]'); if (a) { const it = g.items[Number(a.dataset.g2Add)]; if (it) addClue(clueOf(key, it, api?.img?.id)); return; }
                const tl = t.closest('[data-g2-tool]'); if (tl) { e.preventDefault(); runTool(tl.dataset.g2Tool, api, d); return; }
                const bn = t.closest('[data-g2-bnear]'); if (bn) { e.preventDefault(); bridges(d, api, true); return; }
                const bq = t.closest('[data-g2-bfind]'); if (bq) { e.preventDefault(); bridges(d, api, false); return; }
                const bc = t.closest('[data-g2-bmat]'); if (bc) { st.bmat = st.bmat === bc.dataset.g2Bmat ? '' : bc.dataset.g2Bmat; paintBridges(d); return; }
                const ba = t.closest('[data-g2-badd]'); if (ba && st.bridges) { const r = st.bridges.list[Number(ba.dataset.g2Badd)]; if (r) addClue({kind: 'lieu', text: T('Pont reconnu : {n} ({y})', {n: r.n, y: Y(r.y)}).slice(0, 590), certainty: 'supposed', date_from: r.y, date_to: null,
                    why: [T('Construit ou mis en service en {y} (Wikidata) : la photo n’est pas d’avant', {y: Y(r.y)}), r.cross ? T('Franchit : {r}', {r: r.cross}) : ''].filter(Boolean).join(' · '), url: r.frwiki ? `https://fr.wikipedia.org/wiki/${encodeURIComponent(String(r.frwiki).replace(/ /g, '_'))}` : `https://www.wikidata.org/wiki/${encodeURIComponent(r.q)}`, images: {[api?.img?.id]: 'yes'}}); return; }
                const pf = t.closest('[data-g2-pfind]'); if (pf) { e.preventDefault(); papers(d); return; }
                const pa = t.closest('[data-g2-padd]'); if (pa && st.papers) { const r = st.papers.list[Number(pa.dataset.g2Padd)]; if (r) addClue({kind: 'texte', text: T('Journal lu : « {t} » ({p})', {t: r.t, p: period(r.y1, r.y2)}).slice(0, 590), certainty: 'supposed', date_from: r.y1 || null, date_to: r.y2 || null,
                    why: T('Années de parution d’après la BnF ; un vieux journal a pu être gardé, d’où « Supposé »'), url: r.a ? `https://catalogue.bnf.fr/ark:/12148/${encodeURIComponent(r.a)}` : '', images: {[api?.img?.id]: 'yes'}}); return; }
            });
            d.addEventListener('input', e => { if (e.target.matches('[data-g2-year]')) { st.year = e.target.value; draw(); } });
            d.addEventListener('keydown', e => { if (e.key !== 'Enter') return; if (e.target.matches('[data-g2-year]')) e.preventDefault(); if (e.target.matches('[data-g2-bq]')) { e.preventDefault(); bridges(d, api, false); } if (e.target.matches('[data-g2-pq]')) { e.preventDefault(); papers(d); } });
            async function bridges(dd, a, near) {
                const out = dd.querySelector('[data-g2-bout]'), pl = X().placeOf?.(a) || null, q = dd.querySelector('[data-g2-bq]')?.value || '';
                if (near && (pl?.lat == null)) { out.innerHTML = `<p class="empty-line">${esc(T('Aucun lieu supposé placé sur la carte dans cette enquête : cherche le pont par son nom ou sa rivière.'))}</p>`; return; }
                if (!near && fold(q).trim().length < 3) { out.innerHTML = `<p class="empty-line">${esc(T('Écris au moins trois lettres du nom du pont ou de la rivière.'))}</p>`; return; }
                out.innerHTML = `<p class="muted"><small>${esc(T('Chargement…'))}</small></p>`;
                try { st.bridges = await bridgesNear(near ? {lat: pl.lat, lon: pl.lon, radius: 15} : {q}); st.bridges.where = near ? pl.name : ''; st.bmat = ''; } catch (err) { out.innerHTML = `<p class="muted">${esc(err.message || err)}</p>`; return; }
                paintBridges(dd);
            }
            function paintBridges(dd) {
                const out = dd.querySelector('[data-g2-bout]'), r = st.bridges; if (!r) return;
                const mats = [...new Set(r.list.map(x => x.mat).filter(Boolean))], shown = r.list.filter(x => !st.bmat || x.mat === st.bmat);
                out.innerHTML = `${r.where ? `<p class="ui-hint">${esc(T('Les ponts datés à moins de 15 km de {p} :', {p: r.where}))}</p>` : ''}
                    ${mats.length > 1 ? `<div class="g2-crow"><span class="g2-cl">🧱 ${esc(T('Matériau'))}</span><div class="ep-chipset">${mats.map(m => `<button type="button" class="ep-tag${st.bmat === m ? ' is-on' : ''}" aria-pressed="${st.bmat === m}" data-g2-bmat="${esc(m)}">${esc(m)} <small>${r.list.filter(x => x.mat === m).length}</small></button>`).join('')}</div></div>` : ''}
                    ${shown.length ? `<ul class="g2-list">${shown.map(x => { const i = r.list.indexOf(x); return `<li class="g2-it"><div class="g2-txt"><b>${esc(x.n)}</b> <span class="ui-badge is-date">${esc(T('pas avant {y}', {y: Y(x.y)}))}</span>
                        <br><small>${esc([x.cross ? T('Franchit : {r}', {r: x.cross}) : '', x.mat, x.country, x.km != null ? T('{n} km', {n: String(Math.round(x.km * 10) / 10).replace('.', ',')}) : ''].filter(Boolean).join(' · '))}</small>
                        <br>${x.frwiki ? link(`https://fr.wikipedia.org/wiki/${encodeURIComponent(String(x.frwiki).replace(/ /g, '_'))}`, 'Wikipédia') + ' ' : ''}${link(`https://www.wikidata.org/wiki/${encodeURIComponent(x.q)}`, 'Wikidata')}
                        ${can ? `<br><button type="button" class="button small secondary" data-g2-badd="${i}">＋ ${esc(T('Indice'))}</button>` : ''}</div></li>`; }).join('')}</ul>` : `<p class="empty-line">${esc(T('Aucun pont daté trouvé.'))}</p>`}
                    <p class="muted"><small>${esc(T('Source : {s} ({l}), livré avec l’app.', {s: r.meta.source || 'Wikidata', l: r.meta.licence || 'CC0'}))} ${esc(T('L’année est celle de la construction ou de la mise en service écrite dans Wikidata.'))}</small></p>`;
            }
            async function papers(dd) {
                const out = dd.querySelector('[data-g2-pout]'), q = dd.querySelector('[data-g2-pq]')?.value || '';
                if (fold(q).trim().length < 3) { out.innerHTML = `<p class="empty-line">${esc(T('Écris au moins trois lettres du titre.'))}</p>`; return; }
                out.innerHTML = `<p class="muted"><small>${esc(T('Chargement…'))}</small></p>`;
                try { st.papers = await papersFind(q); } catch (err) { out.innerHTML = `<p class="muted">${esc(err.message || err)}</p>`; return; }
                const r = st.papers;
                out.innerHTML = `${r.list.length ? `<ul class="g2-list">${r.list.map((x, i) => `<li class="g2-it"><div class="g2-txt"><b>${esc(x.t)}</b> <span class="ui-badge is-date">${esc(period(x.y1, x.y2))}</span><br><small>${esc(x.p || '')}</small>
                    ${x.a ? `<br>${link(`https://catalogue.bnf.fr/ark:/12148/${encodeURIComponent(x.a)}`, 'BnF')}` : ''}${can ? `<br><button type="button" class="button small secondary" data-g2-padd="${i}">＋ ${esc(T('Indice'))}</button>` : ''}</div></li>`).join('')}</ul>${r.total > r.list.length ? `<p class="muted"><small>${esc(T('{n} titres : précise la recherche.', {n: r.total}))}</small></p>` : ''}`
                    : `<p class="empty-line">${esc(T('Aucun titre de la presse locale ancienne ne correspond.'))}</p>`}
                    <p class="muted"><small>${esc(T('Source : {s} ({l}), livré avec l’app.', {s: r.meta.source || 'BnF', l: r.meta.licence || ''}))}</small></p>`;
            }
            draw();
            if (g.fams?.length) { const Dn = ext.enquetePhotoDonnees; if (Dn?.guideSection && Dn.GUIDE_FAMS) { Dn.GUIDE_FAMS[`g2-${key}`] = g.fams; try { Dn.guideSection(`g2-${key}`, d, api); } catch (_) { /* la galerie n'est pas là : le guide marche sans */ } } }
        }});
        return dg;
    }
    const bridgesBox = () => `<fieldset class="g2-box"><legend>🌉 ${esc(T('Les ponts datés de l’app'))}</legend>
        <div class="g2-row"><button type="button" class="button small" data-g2-bnear>📍 ${esc(T('Près du lieu supposé'))}</button>
        <input type="search" data-g2-bq placeholder="${esc(T('Nom du pont ou de la rivière'))}" aria-label="${esc(T('Nom du pont ou de la rivière'))}"><button type="button" class="button small secondary" data-g2-bfind>🔍 ${esc(T('Chercher'))}</button></div><div data-g2-bout aria-live="polite"></div></fieldset>`;
    const papersBox = () => `<fieldset class="g2-box"><legend>📰 ${esc(T('Le titre du journal → ses années de parution'))}</legend>
        <div class="g2-row"><input type="search" data-g2-pq placeholder="${esc(T('ex. : Le Petit Journal, L’Écho de…'))}" aria-label="${esc(T('Titre du journal'))}"><button type="button" class="button small secondary" data-g2-pfind>🔍 ${esc(T('Chercher'))}</button></div><div data-g2-pout aria-live="polite"></div></fieldset>`;
    /** 📷 Ce lieu aujourd'hui : les coordonnées choisies (à recopier soi-même) et un lien ↗ ; rien n'est envoyé */
    function todayBox(api) {
        const pl = api ? X().placeOf?.(api) : null, ll = pl?.lat != null ? `${Number(pl.lat).toFixed(5)}, ${Number(pl.lon).toFixed(5)}` : '';
        return `<fieldset class="g2-box"><legend>📷 ${esc(T('Voir la rue aujourd’hui'))}</legend>
            ${ll ? `<p>${esc(T('Lieu supposé : {p}', {p: pl.name || ''}))}<br><code class="g2-ll" data-g2-ll>${esc(ll)}</code> <small class="muted">${esc(T('à recopier toi-même dans la carte du site'))}</small></p>` : `<p class="muted"><small>${esc(T('Aucun lieu supposé placé sur la carte dans cette enquête.'))}</small></p>`}
            ${kiosk() ? `<p class="muted"><small>🔒 ${esc(T('Mode consultation : rien ne part sur Internet.'))}</small></p>` : `<p>${link('https://panoramax.fr/', 'panoramax.fr')}</p>`}</fieldset>`;
    }
    function runTool(t, api, dg) {
        const a = X();
        if (t === 'races') { dg.close(); return a.open?.('animaux', api); }
        if (t === 'coque' || t === 'avion') { dg.close(); return ext.enquetePhotoPlaques?.open(t, api); }
        if (!api || api.ro || kiosk()) return null;
        if (t === 'classe') { dg.close(); return a.open?.('classe', api); }
        if (t === 'horizon') { dg.close(); return a.open?.('horizon', api); }
        if (t === 'affiches') { dg.close(); return a.open?.('affiches', api); }
        return null;
    }

    /* ═════ la grille des aides, les questions guidées ═════ */
    const GROUPS = [['👗 Les gens, leurs habits', ['coiffures', 'accessoires', 'robes']], ['🧸 Les enfants', ['classe', 'jouets']], ['🏘 La rue et les commerces', ['mobilier', 'devantures', 'pubs', 'journal']],
        ['🐄 Les bêtes, les bateaux, les machines', ['animaux', 'bateaux', 'avions', 'machines', 'instruments']], ['⛰ Le paysage', ['ponts', 'tombes', 'montagne', 'aujourdhui']], ['📬 Le dos de la carte', ['obliterations']]];
    const AIDES = GROUPS.map(([gl, ks]) => [gl, ks.map(k => [`g2:${k}`, D().GUIDES[k]?.icon || '🔎', D().GUIDES[k]?.title || k])]);
    const STEPS = {gens: ['coiffures', 'accessoires', 'robes', 'classe'], objets: ['jouets', 'machines', 'instruments', 'bateaux', 'avions'], lieu: ['mobilier', 'devantures', 'animaux', 'ponts', 'tombes', 'montagne', 'aujourdhui'],
        texte: ['journal', 'pubs'], dos: ['obliterations'], date: ['journal', 'coiffures']};
    const has = k => String(k || '').startsWith('g2:') && !!guide(String(k).slice(3));
    function stepButtons(k, mk) {
        const ks = (STEPS[k] || []).filter(guide); if (!ks.length) return '';
        return `<div class="ep-row ep-plusrow g2-steprow">${ks.map(x => mk(`data-ep-aide="g2:${x}"`, `${guide(x).icon} ${T(guide(x).title)}`)).join('')}</div>`;
    }
    function install() {
        const P = ext.enquetePhotoPlus; if (!P) return false; if (P._guides2) return true; P._guides2 = true;
        (P.READONLY = P.READONLY || []).push(...KEYS().map(x => `g2:${x}`)); // on lit aussi en consultation (rien ne s'écrit)
        const step0 = P.stepButtons; P.stepButtons = (k, mk) => (step0 ? step0(k, mk) : '') + stepButtons(k, mk);
        return true;
    }
    if (!install()) setTimeout(install, 0);
    ext.enquetePhotoGuides2 = {open, has, AIDES, KEYS, critsOf, filterItems, clueOf, svgOf, SVGS, bridgesNear, papersFind, install, stepButtons};
})();
