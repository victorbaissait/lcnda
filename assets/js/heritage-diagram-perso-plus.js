/* LCNDA — 📊 Diagrammes : « ⚙️ Personnaliser + », pour TOUS les diagrammes (y compris ceux à venir : rien à déclarer par sorte).
 *  Sections ajoutées au panneau « ⚙️ Personnaliser » (ext.diagramPersoExtra), chacune gardée DANS le diagramme (spec.o.pp, sauf mention) :
 *   🎨 Couleurs : couleurs par défaut (o.palette, ou celle du type), couleurs FIXÉES PAR NOM, communes à tous les diagrammes
 *      (localStorage « genealogie-diagram-couleurs-noms » : « Hommes » toujours bleu, « Branche MAZAUD » toujours verte…),
 *      ▦ hachures au lieu des couleurs (les motifs des cartes : ext.diagramCartes.patternsFor / patternize), ✨ mettre en avant
 *      un élément et griser le reste.
 *   🔢 Nombres : décimales, séparateur des milliers, unité ajoutée, et les nombres écrits sur le dessin (l'option « values » du type).
 *   🏷 Légende : place (en bas, en haut, à droite, aucune), titre, ordre ; pour une carte, nombre de classes et découpage.
 *   ✍️ Signature : pied de page (famille, date, source automatique), numéro de figure, image à soi (blason, logo) dans un coin,
 *      filigrane (texte ou image).
 *   ✨ Effets : ombre portée, trait « à la main », vieux papier, noir et blanc.
 *   🧭 Carte (cartes seulement) : style de la flèche du nord (flèche, rose des vents, étoile) et de l'échelle (damier, trait, barre) ;
 *      les vignettes Corse / outre-mer, les noms des lieux et le relief ombré restent où ils étaient (🗂 Calques, 🔍 Zooms, 🗺 Fond).
 *   🌐 Langue du diagramme : ses textes (mois, libellés, « Source »…) dans une autre langue que l'app ; jamais les données.
 *   ♿ Accessibilité : description écrite toute seule (copiable, mise dans l'image), la mienne à la place, alerte de contraste.
 *  Le cadre (marges, bordure, ombre du cadre) et la largeur se règlent dans « 🖼 Format, note, modèle » (heritage-diagram-donnees.js),
 *  le titre, le sous-titre et la note dans « 🔤 Textes autour du dessin » (heritage-diagram-textes.js) : un seul endroit pour chaque chose.
 * Branché sur le dessin commun sans rien changer aux sortes : R.prepare (couleurs par nom, mise en avant) et R.finish (le reste) ;
 * sans spec.o.pp et sans couleur nommée, le dessin est le même à l'octet près. Export SVG / PNG / PDF et impression : ils partent de
 * R.svg, donc tout y est (l'image à soi est DANS le SVG, en data:, rien n'est envoyé ailleurs, mode kiosque compris).
 * Textes : assets/i18n/src/diagrammes-perso-plus.tsv. Test : tests/test-diagrammes-perso-plus.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const I = () => root.LCNDA_I18N;
    const i18n = (s, v) => (I() ? I().t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R = () => ext.diagramRender;
    const A = () => root.LCNDA_APP;
    const DS = () => ext.diagramSource;
    const hasDom = typeof document !== 'undefined' && !!document.createElement && typeof document.querySelectorAll === 'function';
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const num = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : NaN; const t = String(v ?? '').replace(/[\s  ]/g, '').replace(',', '.'); return t === '' ? NaN : Number(t); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r1 = v => Math.round(v * 10) / 10;
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    const kiosk = () => hasDom && !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const ls = {get(k, d) { try { const v = JSON.parse(root.localStorage?.getItem(k) || 'null'); return v ?? d; } catch (_) { return d; } }, set(k, v) { try { root.localStorage?.setItem(k, JSON.stringify(v)); } catch (_) {} }};
    const kindOf = k => R()?.KINDS?.[k] || null;
    const isMap = k => kindOf(k)?.group === 'Cartes';
    const ppOf = o => (o?.pp && typeof o.pp === 'object' && !Array.isArray(o.pp) ? o.pp : {});

    /* ═════════ 🎨 Couleurs fixées par nom (communes à tous les diagrammes) ═════════ */
    const NAMED_KEY = 'genealogie-diagram-couleurs-noms';
    const normName = s => String(s ?? '').normalize('NFC').trim().toLowerCase().replace(/\s+/g, ' ');
    /** {nom: '#hex'} — rien d'autre qu'une couleur sûre, 200 noms au plus */
    function named() {
        const v = ls.get(NAMED_KEY, {}), out = {};
        if (v && typeof v === 'object' && !Array.isArray(v)) Object.entries(v).slice(0, 200).forEach(([k, c]) => { const n = String(k).trim().slice(0, 80); if (n && hexOk(c)) out[n] = c.toLowerCase(); });
        return out;
    }
    const putNamed = m => ls.set(NAMED_KEY, m);
    const backNamed = (from, to) => { const U = window.LCNDA_UI; putNamed(U?.undoOnly ? U.undoOnly(named(), from, to) : to); }; // ↶ ce nom-là seulement : les couleurs choisies depuis restent
    const namedMap = () => { const m = new Map(); Object.entries(named()).forEach(([k, c]) => m.set(normName(k), c)); return m; };

    /* ═════════ R.prepare : couleurs par nom, mise en avant ═════════ */
    const GREY = '#c8c8c8';
    const labelOf = r => r?.label ?? r?.name ?? r?.l ?? '';
    /** les noms qu'on peut fixer ou mettre en avant dans ce diagramme : séries et lignes du tableau */
    function namesIn(spec) {
        const out = [], seen = new Set(), add = v => { const t = String(v ?? '').trim(); if (!t || t.length > 80 || seen.has(normName(t))) return; seen.add(normName(t)); out.push(t); };
        (Array.isArray(spec?.series) ? spec.series : []).forEach(s => add(s?.name));
        (Array.isArray(spec?.rows) ? spec.rows : []).slice(0, 400).forEach(r => add(labelOf(r)));
        return out.slice(0, 300);
    }
    function preColors(s) {
        const fig = String(ppOf(s.o).sig?.fig || '').trim().slice(0, 12); // 🔢 le numéro de figure, devant le titre
        if (fig) s.o.title = s.o.title ? i18n('Figure {n} — {t}', {n: fig, t: s.o.title}) : i18n('Figure {n}', {n: fig});
        const pp = ppOf(s.o), M = pp.named === false ? new Map() : namedMap(), hl = normName(pp.hl);
        if (!M.size && !hl) return;
        const ser = Array.isArray(s.series) ? s.series : null, rows = Array.isArray(s.rows) ? s.rows : null;
        const serHit = hl && ser?.some(x => normName(x?.name) === hl), rowHit = hl && rows?.some(r => normName(labelOf(r)) === hl);
        if (ser) s.series = ser.map(x => { if (!x || typeof x !== 'object') return x; const n = normName(x.name); let c = M.get(n);
            if (serHit) c = n === hl ? (c || x.color) : GREY; return c ? {...x, color: c} : x; });
        if (rows) s.rows = rows.map(r => { if (!r || typeof r !== 'object') return r; const n = normName(labelOf(r)); let c = M.get(n);
            if (rowHit && !serHit) c = n === hl ? (c || r.color) : GREY; return c ? {...r, color: c} : r; });
        // la palette suit aussi : une sorte qui colore par rang (pick) prend la couleur fixée de son rang
        if (rows && (rowHit && !serHit || M.size) && !Array.isArray(s.o.colors)) {
            const base = (R().PALETTES?.[s.o.palette] || R().PALETTES?.vive || []).slice();
            if (base.length) { let touched = false; const pal = rows.slice(0, 60).map((r, i) => { const c = s.rows[i]?.color; if (hexOk(c) && (M.has(normName(labelOf(r))) || rowHit)) { touched = true; return c; } return base[i % base.length]; });
                if (touched && (rowHit || rows.length <= 60)) s.o.colors = pal; }
        }
    }

    /* ═════════ Dans le SVG : outils ═════════ */
    const HEAD_RE = /^<svg\b[^>]*>/;
    const sizeOf = svg => { const m = svg.match(/^<svg\b[^>]*viewBox="0 0 ([\d.]+) ([\d.]+)"/); return m ? [Number(m[1]), Number(m[2])] : null; };
    let uidSeq = 0;
    /** le dessin dans un cadre plus grand : W2 × H2, décalé de dx, dy ; under = dessous (fond, ombre), over = dessus */
    function reframe(svg, W2, H2, dx, dy, under = '', over = '', defs = '') {
        const w = Math.ceil(W2), h = Math.ceil(H2);
        return svg.replace(/viewBox="0 0 [\d.]+ [\d.]+" width="[\d.]+" height="[\d.]+"/, `viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"`)
            .replace(HEAD_RE, m => `${m}${defs ? `<defs>${defs}</defs>` : ''}${under}<g class="dgpp-in" transform="translate(${r1(dx)} ${r1(dy)})">`).replace(/<\/svg>\s*$/, `</g>${over}</svg>`);
    }
    /** où commence le dessin : après la balise <svg>, la description, le style, les définitions et le fond (pas filtrés) */
    function headEnd(svg) {
        let i = svg.match(HEAD_RE)?.[0].length || 0;
        const PARTS = [/^<title>[\s\S]*?<\/title>/, /^<desc>[\s\S]*?<\/desc>/, /^<style>[\s\S]*?<\/style>/, /^<defs>[\s\S]*?<\/defs>/, /^<rect class="(?:dg-bg|dgd-frame)"[^>]*\/>/, /^<g class="dgpp-paper">[\s\S]*?<\/g>/];
        for (let guard = 0; guard < 12; guard++) { const rest = svg.slice(i), m = PARTS.map(r => rest.match(r)).find(Boolean); if (!m) break; i += m[0].length; }
        return i;
    }
    /** tout le dessin (sauf le fond) dans un groupe : pour un filtre (ombre, trait à la main, noir et blanc) */
    function wrapContent(svg, attrs, defs) {
        const at = headEnd(svg);
        return svg.slice(0, at) + `${defs ? `<defs>${defs}</defs>` : ''}<g ${attrs}>` + svg.slice(at).replace(/<\/svg>\s*$/, '</g></svg>');
    }
    const textNodes = (svg, fn) => svg.replace(/(<text\b[^>]*>)([^<]*)(<\/text>)/g, (all, a, t, b) => { const out = fn(t, a); return out === null || out === undefined ? all : a + out + b; });
    const unesc = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

    /* ─── 🔢 Nombres ─── */
    const NUM_RE = /^\s*(-|−)?(\d{1,3}(?:[   ]\d{3})+|\d+)(?:[,.](\d+))?\s*(%?)\s*$/;
    /** un texte qui est seulement un nombre (« 1 234 », « 12,5 », « 40 % ») → écrit selon nf = {dec, grp, unit} ; sinon null */
    function fmtNum(text, nf, locale) {
        const t = unesc(text), m = t.match(NUM_RE); if (!m) return null;
        const intPart = m[2].replace(/[   ]/g, ''), n = Number(`${m[1] ? '-' : ''}${intPart}${m[3] ? '.' + m[3] : ''}`); if (!Number.isFinite(n)) return null;
        // une année (4 chiffres, sans décimale ni %) reste telle quelle : « 1850 », pas « 1 850 »
        if (!m[3] && !m[4] && /^\d{4}$/.test(intPart) && n >= 1000 && n <= 2200) return null;
        const dec = nf.dec === '' || nf.dec === undefined || nf.dec === null ? (m[3] ? Math.min(3, m[3].length) : 0) : clamp(Math.round(num(nf.dec)), 0, 4);
        let s;
        try { s = new Intl.NumberFormat(locale || 'fr-FR', {minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: nf.grp !== 'none'}).format(n); } catch (_) { s = n.toFixed(dec); }
        if (nf.grp === 'space') s = s.replace(/[.,\u00a0\u202f ’'](?=\d{3}(\D|$))/g, '\u00a0'); // une espace insécable : « 1 234 » ne se coupe pas
        const unit = String(nf.unit || '').slice(0, 12);
        return esc(s + (m[4] ? ' %' : '') + (unit ? ' ' + unit : ''));
    }

    /* ─── 🌐 Langue du diagramme ─── */
    const revCache = new Map();
    /** un texte de l'app (dans la langue de l'app) → le même dans la langue lang ; null si ce n'est pas un texte connu */
    function trText(t, lang) {
        const api = I(); if (!api || !lang) return null;
        const cur = api.getLang ? api.getLang() : 'fr'; if (lang === cur) return null;
        let key = t;
        if (cur !== 'fr') { // retrouver la clé française
            if (!revCache.has(cur)) { const d = api._dict?.() || {}, m = new Map(); Object.entries(d).forEach(([k, v]) => { if (typeof v === 'string' && !m.has(v)) m.set(v, k.replace(/^[a-z0-9-]+\|/, '')); }); revCache.set(cur, m); }
            key = revCache.get(cur).get(t); if (!key) return null;
        }
        if (lang === 'fr') return key === t ? null : key;
        const d = api.load ? api.load(lang) : null, v = d && d[key];
        return typeof v === 'string' && v !== t ? v : null;
    }
    const localeOf = lang => { try { return I()?.intlLocale?.(lang) || I()?.info?.(lang)?.locale || 'fr-FR'; } catch (_) { return 'fr-FR'; } };

    /* ─── ▦ Hachures ─── */
    const lum = c => { const h = c.replace('#', ''), [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(x => (x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
    function hatch(svg) {
        const C = ext.diagramCartes; if (!C?.patternsFor || !C?.patternize) return svg;
        const seen = new Set();
        for (const m of svg.matchAll(/<(?:rect|path|circle|polygon|ellipse)\b([^>]*?)\sfill="(#[0-9a-fA-F]{6})"/g)) { if (/class="dg-bg"|width="100%"|class="dgd-frame"/.test(m[1])) continue; const c = m[2].toLowerCase(); if (lum(c) < .9 && lum(c) > .004) seen.add(c); }
        if (!seen.size) return svg;
        const P = C.patternsFor([...seen].map(fill => ({fill})), 'dgpph' + (++uidSeq)); if (!P) return svg;
        const withDefs = svg.replace(HEAD_RE, m => m + P.defs);
        return C.patternize(withDefs, P.defs);
    }

    /* ─── ✍️ Signature, image à soi, filigrane ─── */
    const POS = ['br', 'bl', 'tr', 'tl'];
    const imgOk = d => typeof d === 'string' && d.length < 400000 && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(d);
    function footerText(spec) {
        const pp = ppOf(spec.o), sg = pp.sig || {}, parts = [];
        if (String(sg.family || '').trim()) parts.push(String(sg.family).trim().slice(0, 80));
        if (sg.date) parts.push(String(sg.dateText || '').trim() || new Date().toLocaleDateString(localeOf(pp.lang || I()?.getLang?.() || 'fr'), {year: 'numeric', month: 'long', day: 'numeric'}));
        if (sg.src) { const own = String(spec.o?.source || '').trim(); parts.push(own ? '' : (spec.live || spec.dataRecipe ? i18n('Source : ma base de généalogie') : i18n('Source : mes recherches'))); }
        return parts.filter(Boolean).join(' · ');
    }
    /** pied de page, image dans un coin, filigrane — sur un dessin W × H */
    function signature(svg, spec, fg) {
        const pp = ppOf(spec.o), sg = pp.sig || {}, sz = sizeOf(svg); if (!sz) return svg;
        let [W, H] = sz; const fs = 12 * clamp(num(spec.o?.fontScale) || num(spec.o?.scale) || 1, .5, 3);
        let over = '', under = '', addH = 0;
        const foot = footerText(spec);
        if (foot) { addH = fs * 1.9; over += `<text class="dgpp-foot" x="${r1(W - 16)}" y="${r1(H + fs * .7)}" font-size="${r1(fs * .78)}" text-anchor="end" dominant-baseline="middle" fill="${esc(fg)}" fill-opacity=".75">${esc(foot)}</text>`; }
        const H2 = H + addH;
        const logo = imgOk(sg.logo) ? sg.logo : '';
        if (logo && sg.logoPos !== 'none') {
            const s = clamp(num(sg.logoSize) || 64, 24, 240), pos = POS.includes(sg.logoPos) ? sg.logoPos : 'br', m = 10;
            const x = pos.endsWith('l') ? m : W - s - m, y = pos.startsWith('t') ? m : H2 - s - m - (foot && pos.startsWith('b') ? fs * 1.6 : 0);
            over += `<image class="dgpp-logo" href="${logo}" x="${r1(x)}" y="${r1(y)}" width="${r1(s)}" height="${r1(s)}" preserveAspectRatio="xMidYMid meet"/>`;
        }
        const wm = sg.wm || {}, op = clamp(num(wm.op) || 12, 3, 60) / 100;
        if (wm.on && (String(wm.text || '').trim() || (wm.img && logo))) {
            if (wm.img && logo) { const s = Math.min(W, H) * .55; under += `<image class="dgpp-wm" href="${logo}" x="${r1((W - s) / 2)}" y="${r1((H - s) / 2)}" width="${r1(s)}" height="${r1(s)}" opacity="${op}" preserveAspectRatio="xMidYMid meet"/>`; }
            else { const t = String(wm.text).trim().slice(0, 60), f = clamp(W / Math.max(4, t.length) * 1.1, 14, 140); over += `<text class="dgpp-wm" x="${r1(W / 2)}" y="${r1(H / 2)}" font-size="${r1(f)}" font-weight="800" text-anchor="middle" dominant-baseline="middle" fill="${esc(fg)}" fill-opacity="${op}" transform="rotate(-28 ${r1(W / 2)} ${r1(H / 2)})">${esc(t)}</text>`; }
        }
        if (!over && !under) return svg;
        // le filigrane image : sous le dessin, au-dessus du fond
        let out = svg;
        if (under) { const bgm = out.match(/<rect class="(?:dg-bg|dgd-frame)"[^>]*\/>/); out = bgm ? out.replace(bgm[0], () => bgm[0] + under) : out.replace(HEAD_RE, m => m + under); }
        if (addH) { const bgc = (out.match(/<rect class="(?:dgd-frame|dg-bg)"[^>]*fill="([^"]+)"/) || [])[1];
            out = out.replace(/viewBox="0 0 [\d.]+ [\d.]+" width="[\d.]+" height="[\d.]+"/, `viewBox="0 0 ${Math.ceil(W)} ${Math.ceil(H2)}" width="${Math.ceil(W)}" height="${Math.ceil(H2)}"`);
            if (bgc) over = `<rect class="dgpp-footbg" x="0" y="${r1(H)}" width="${Math.ceil(W)}" height="${r1(addH + 1)}" fill="${esc(bgc)}"/>` + over; }
        return out.replace(/<\/svg>\s*$/, () => over + '</svg>');
    }

    /* ─── ✨ Effets ─── */
    function effects(svg, spec) {
        const fx = ppOf(spec.o).fx || {}, id = 'dgppfx' + (++uidSeq); let out = svg;
        if (fx.paper) { // vieux papier : teinte, grain, bords assombris (sous le dessin)
            const sz = sizeOf(out); if (sz) { const [W, H] = sz;
                const defs = `<filter id="${id}p" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 .45 0 0 0 0 .34 0 0 0 0 .18 0 0 0 -1.2 .55"/></filter><radialGradient id="${id}v" cx="50%" cy="50%" r="75%"><stop offset="60%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#5a3d12" stop-opacity=".32"/></radialGradient>`;
                const paper = `<g class="dgpp-paper"><rect width="${W}" height="${H}" fill="#f3e6c8"/><rect width="${W}" height="${H}" filter="url(#${id}p)"/><rect width="${W}" height="${H}" fill="url(#${id}v)"/></g>`;
                const bgm = out.match(/<rect class="(?:dg-bg|dgd-frame)"[^>]*\/>/);
                out = bgm ? out.replace(bgm[0], `<defs>${defs}</defs>${paper}`) : out.replace(HEAD_RE, m => `${m}<defs>${defs}</defs>${paper}`);
                out = out.replace(/(<rect class="dg-bg"[^>]*?)fill="[^"]*"/g, '$1fill="none"'); } // le fond blanc d'origine laisse voir le papier
        }
        const f = [], defs = [];
        if (fx.hand) { defs.push(`<filter id="${id}h" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="turbulence" baseFrequency=".035" numOctaves="2" seed="3" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="${r1(clamp(num(fx.handK) || 3, 1, 8))}" xChannelSelector="R" yChannelSelector="G"/></filter>`); f.push(`url(#${id}h)`); }
        if (fx.shadow) { defs.push(`<filter id="${id}s" x="-5%" y="-5%" width="115%" height="115%"><feDropShadow dx="2" dy="3" stdDeviation="2.2" flood-color="#000" flood-opacity=".28"/></filter>`); f.push(`url(#${id}s)`); }
        if (fx.gray) { defs.push(`<filter id="${id}g"><feColorMatrix type="saturate" values="0"/></filter>`); f.push(`url(#${id}g)`); }
        if (!f.length) return out;
        // plusieurs filtres : un groupe chacun (l'un dans l'autre)
        let res = out;
        f.forEach((u, i) => { res = wrapContent(res, `class="dgpp-fx" filter="${u}"`, i === 0 ? defs.join('') : ''); });
        return res;
    }

    /* ─── 🖼 Cadre : marges, bordure, ombre du cadre ─── */
    function frame(svg, spec) {
        const fr = ppOf(spec.o).frame || {}, sz = sizeOf(svg); if (!sz) return svg;
        const m = clamp(num(fr.margin) || 0, 0, 200), bw = clamp(num(fr.bw) || 0, 0, 20), sh = fr.shadow === 'offset' || fr.shadow === 'soft' ? fr.shadow : '';
        if (!m && !bw && !sh) return svg;
        const [W, H] = sz, bc = hexOk(fr.bc) ? fr.bc : '#1d1d1f', so = sh === 'offset' ? 6 : sh === 'soft' ? 10 : 0;
        const bg = (svg.match(/<rect class="(?:dgd-frame|dg-bg)"[^>]*fill="([^"]+)"/) || [])[1] || (spec.o?.bg === 'transparent' ? '' : '#ffffff');
        const W2 = W + 2 * m + 2 * bw + so, H2 = H + 2 * m + 2 * bw + so, id = 'dgppfr' + (++uidSeq);
        const iw = W + 2 * m + 2 * bw, ih = H + 2 * m + 2 * bw;
        let under = '', defs = '';
        if (sh === 'offset') under += `<rect class="dgpp-frsh" x="${so}" y="${so}" width="${r1(iw)}" height="${r1(ih)}" fill="${hexOk(fr.sc) ? fr.sc : '#3b6fd8'}"/>`;
        if (sh === 'soft') { defs = `<filter id="${id}" x="-10%" y="-10%" width="125%" height="125%"><feDropShadow dx="3" dy="4" stdDeviation="4" flood-color="#000" flood-opacity=".3"/></filter>`; }
        under += `<rect class="dgpp-frame" x="0" y="0" width="${r1(iw)}" height="${r1(ih)}" fill="${esc(bg || 'none')}"${sh === 'soft' ? ` filter="url(#${id})"` : ''}${bw ? ` stroke="${esc(bc)}" stroke-width="${r1(bw)}"` : ''}/>`;
        if (bw) under = under.replace(`x="0" y="0" width="${r1(iw)}" height="${r1(ih)}" fill`, `x="${r1(bw / 2)}" y="${r1(bw / 2)}" width="${r1(iw - bw)}" height="${r1(ih - bw)}" fill`);
        // le fond d'origine (100 % de l'image) garde la taille du dessin : sinon il couvrirait les marges et l'ombre
        const inner = svg.replace(/<rect class="dg-bg" width="100%" height="100%"/, `<rect class="dg-bg" width="${Math.ceil(W)}" height="${Math.ceil(H)}"`);
        return reframe(inner, W2, H2, m + bw, m + bw, under, '', defs);
    }

    /* ─── ♿ Description ─── */
    function describe(spec) {
        const K = kindOf(spec?.kind), o = spec?.o || {}, parts = [];
        const kl = K ? i18n(K.label) : i18n('Diagramme');
        parts.push(o.title ? i18n('{kind} : « {t} ».', {kind: kl, t: String(o.title).slice(0, 120)}) : kl + '.');
        if (o.subtitle) parts.push(String(o.subtitle).slice(0, 160) + '.');
        const ser = (Array.isArray(spec?.series) ? spec.series : []).map(s => String(s?.name || '').trim()).filter(Boolean);
        const rows = (Array.isArray(spec?.rows) ? spec.rows : []).filter(r => r && typeof r === 'object');
        if (ser.length > 1) parts.push(i18n('{n} séries : {list}.', {n: ser.length, list: ser.slice(0, 6).join(', ') + (ser.length > 6 ? '…' : '')}));
        if (rows.length) {
            const vals = rows.map(r => ({l: String(labelOf(r)).slice(0, 60), v: num(r.s0 ?? r.value ?? r.v ?? r.n)})).filter(x => Number.isFinite(x.v));
            parts.push(i18n('{n} éléments.', {n: rows.length}));
            if (vals.length >= 2) { const hi = vals.reduce((a, b) => (b.v > a.v ? b : a)), lo = vals.reduce((a, b) => (b.v < a.v ? b : a)), f = v => v.toLocaleString(localeOf(I()?.getLang?.() || 'fr'), {maximumFractionDigits: 2});
                parts.push(i18n('Le plus haut : {a} ({va}) ; le plus bas : {b} ({vb}).', {a: hi.l || '—', va: f(hi.v), b: lo.l || '—', vb: f(lo.v)})); }
        }
        if (o.source) parts.push(String(o.source).slice(0, 160));
        return parts.join(' ');
    }
    const altOf = spec => { const pp = ppOf(spec.o); return String(pp.alt || pp.dsc?.fix || '').trim().slice(0, 800) || describe(spec); }; // ♿ pp.dsc.fix : la phrase réécrite à la main (heritage-diagram-description.js)
    function a11y(svg, spec) {
        const t = altOf(spec), ttl = String(spec.o?.title || kindOf(spec.kind)?.label || '').slice(0, 160);
        let out = svg.replace(/<desc>[\s\S]*?<\/desc>/, '');
        return out.replace(HEAD_RE, m => `${m}<title>${esc(ttl)}</title><desc>${esc(t)}</desc>`);
    }
    /** ♿ contraste : texte / fond, couleurs du dessin / fond (WCAG : 4,5 pour le texte, 3 pour les formes) */
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
    function contrastIssues(spec, svg) {
        const o = spec.o || {}, out = [];
        const bg = o.bg === 'custom' && hexOk(o.bgColor) ? o.bgColor : ppOf(o).fx?.paper ? '#f3e6c8' : '#ffffff', fg = hexOk(o.fg) ? o.fg : '#1d1d1f';
        if (o.bg !== 'transparent') {
            const r = ratio(fg, bg); if (r < 4.5) out.push({what: i18n('Les textes sur le fond'), r, c: fg});
            const T0 = o.tx || {}; ['title', 'sub', 'leg', 'note', 'src'].forEach(k => { const c = T0[k]?.color; if (hexOk(c) && ratio(c, bg) < 4.5) out.push({what: i18n('Couleur d’un texte ({k})', {k}), r: ratio(c, bg), c}); });
            const fills = new Set(); if (svg) for (const m of svg.matchAll(/<(?:rect|path|circle)\b[^>]*?\sfill="(#[0-9a-fA-F]{6})"/g)) fills.add(m[1].toLowerCase());
            [...fills].filter(c => c !== bg.toLowerCase() && lum(c) < .97).slice(0, 40).forEach(c => { const r = ratio(c, bg); if (r < 1.6) out.push({what: i18n('Une couleur du dessin presque comme le fond'), r, c}); });
        }
        return out.slice(0, 8);
    }

    /* ─── 🧭 Carte : style du nord et de l'échelle (dans le SVG des calques) ─── */
    function mapMarks(svg, spec) {
        const cq = spec.o?.cq, ns = cq?.ns, ss = cq?.ss; if (!ns && !ss) return svg;
        let out = svg;
        if (ns === 'rose' || ns === 'star') out = out.replace(/(<g data-cq="nord"[^>]*>)<circle r="([\d.]+)"[^>]*\/><g transform="rotate\(([-\d.]+)\)">[\s\S]*?<\/g><\/g>/, (all, open, rr, ang) => {
            const r = Number(rr), s = r / 1.55, pts = ns === 'rose' ? 8 : 4; let p = '';
            for (let i = 0; i < pts; i++) { const a = i * Math.PI * 2 / pts, L = i % 2 && pts === 8 ? s * .62 : s, w = s * .2; const tip = [Math.sin(a) * L, -Math.cos(a) * L], l = [Math.sin(a - Math.PI / 2) * w, -Math.cos(a - Math.PI / 2) * w], rt = [-l[0], -l[1]];
                p += `<path d="M${r1(tip[0])} ${r1(tip[1])}L${r1(l[0])} ${r1(l[1])}L0 0Z" fill="#1d1d1f"/><path d="M${r1(tip[0])} ${r1(tip[1])}L${r1(rt[0])} ${r1(rt[1])}L0 0Z" fill="#ffffff" stroke="#1d1d1f" stroke-width=".7"/>`; }
            return `${open}<circle r="${r1(r)}" fill="#ffffff" fill-opacity=".72" stroke="#1d1d1f" stroke-width=".6"/><g transform="rotate(${ang})">${p}<text y="${r1(-s * 1.15)}" font-size="${r1(s * .7)}" font-weight="700" text-anchor="middle" fill="#1d1d1f">N</text></g></g>`; });
        if (ss === 'line' || ss === 'bar') out = out.replace(/(<g data-cq="echelle"[^>]*>)([\s\S]*?)<\/g>/, (all, open, inner) => {
            const rects = [...inner.matchAll(/<rect x="([\d.]+)" y="0" width="([\d.]+)" height="([\d.]+)"/g)]; if (!rects.length) return all;
            const x0 = Number(rects[0][1]), last = rects[rects.length - 1], x1 = Number(last[1]) + Number(last[2]), h = Number(rects[0][3]);
            const keep = inner.replace(/<rect x="[\d.]+" y="0"[^>]*\/>/g, '');
            const mark = ss === 'bar' ? `<rect x="${r1(x0)}" y="0" width="${r1(x1 - x0)}" height="${r1(h)}" fill="#1d1d1f"/>` : `<path d="M${r1(x0)} ${r1(-h * .4)}V${r1(h)}H${r1(x1)}V${r1(-h * .4)}" fill="none" stroke="#1d1d1f" stroke-width="1.4"/>`;
            return `${open}${keep}${mark}</g>`; });
        return out;
    }

    /* ═════════ R.finish : tout dans l'ordre ═════════ */
    function finish(svg, spec) {
        if (typeof svg !== 'string' || !spec?.o) return svg;
        const o = spec.o, pp = ppOf(o), has = Object.keys(pp).length > 0;
        let out = mapMarks(svg, spec);
        if (!has) return out;
        const lang = pp.lang && pp.lang !== (I()?.getLang?.() || 'fr') ? pp.lang : '';
        const nf = pp.nf && typeof pp.nf === 'object' ? pp.nf : null, nfOn = nf && (nf.dec !== undefined && nf.dec !== '' || nf.grp || nf.unit);
        if (lang || nfOn) { const loc = localeOf(lang || I()?.getLang?.() || 'fr');
            out = textNodes(out, t => { if (nfOn) { const n = fmtNum(t, nf, loc); if (n !== null) return n; } if (lang) { const raw = unesc(t).trim(); const v = trText(raw, lang); if (v) return esc(v); } return null; });
            if (lang) out = out.replace(HEAD_RE, m => (/\sxml:lang=/.test(m) ? m : m.replace(/^<svg\b/, `<svg xml:lang="${esc(lang)}" lang="${esc(lang)}"`))); }
        if (pp.hatch && !o.patterns) { try { out = hatch(out); } catch (e) { console.error(e); } }
        out = effects(out, spec);
        out = frame(out, spec);
        if (pp.desc !== false) out = a11y(out, spec);
        return out;
    }

    /* ═════════ ⚙️ Les sections de Personnaliser ═════════ */
    const optHtml = (o, s) => (ext.diagramOptHtml ? ext.diagramOptHtml(o, s) : '');
    const commonOpt = k => (R()?.COMMON || []).find(x => x.k === k);
    const ownPres = (s, place) => (DS()?.ownPresentation?.(s.kind) || []).filter(o => DS().presPlace(o) === place);
    /** une option commune, sauf si le type a la sienne (même clé : c'est la sienne qui compte) */
    const commonOrOwn = (s, k) => { const own = (kindOf(s.kind)?.options || []).find(o => o.k === k); return own ? '' : optHtml(commonOpt(k), s); };
    /** raw : des libellés à ne pas traduire (noms de langues, noms des données, chiffres) ; un tableau [k, l, true] : celui-là seulement */
    const sel = (attr, list, v, raw = false) => `<select ${attr}>${list.map(([k, l, r]) => `<option value="${esc(k)}"${String(v ?? '') === String(k) ? ' selected' : ''}>${esc(raw || r ? l : i18n(l))}</option>`).join('')}</select>`;
    const row = (label, ctl) => `<label class="h-dgp-row"><span>${esc(i18n(label))}</span>${ctl}</label>`;
    const tog = (attr, on, label) => `<label class="ui-toggle"><input type="checkbox" ${attr}${on ? ' checked' : ''}><i></i>${esc(i18n(label))}</label>`;
    const ro = () => (kiosk() ? ' disabled' : '');

    /** 🖼 le cadre, dans la section « Format » (heritage-diagram-donnees.js) */
    function frameHtml(s) {
        const fr = ppOf(s.o).frame || {};
        return `<div class="dgpp-frame" data-dgpp-pane>
            ${commonOrOwn(s, 'width')}
            ${row('Marges', `<input type="number" min="0" max="200" step="4" value="${esc(fr.margin ?? '')}" placeholder="0" data-dgpp="frame.margin" data-unit="px"${ro()}>`)}
            ${row('Bordure', `<input type="number" min="0" max="20" step="1" value="${esc(fr.bw ?? '')}" placeholder="0" data-dgpp="frame.bw" data-unit="px"${ro()}>`)}
            ${num(fr.bw) > 0 ? row('Couleur de la bordure', `<input type="color" value="${esc(hexOk(fr.bc) ? fr.bc : '#1d1d1f')}" data-dgpp="frame.bc"${ro()}>`) : ''}
            ${row('Ombre du cadre', sel(`data-dgpp="frame.shadow"${ro()}`, [['', 'Aucune'], ['offset', 'Décalée (bleue)'], ['soft', 'Douce']], fr.shadow))}
            ${fr.shadow === 'offset' ? row('Couleur de l’ombre', `<input type="color" value="${esc(hexOk(fr.sc) ? fr.sc : '#3b6fd8')}" data-dgpp="frame.sc"${ro()}>`) : ''}</div>`;
    }
    function colorsHtml(s) {
        const pp = ppOf(s.o), M = named(), names = namesIn(s), shown = names.filter(n => Object.keys(M).some(k => normName(k) === normName(n)));
        const own = ownPres(s, 'colors'), others = Object.entries(M).filter(([k]) => !names.some(n => normName(n) === normName(k)));
        return `<div class="dgpp" data-dgpp-pane>
            <div class="dgpp-grp"><h5>${esc(i18n('Couleurs par défaut'))}</h5>${commonOrOwn(s, 'palette')}${own.map(o => optHtml(o, s)).join('')}
              <p class="ui-hint">${esc(i18n('Chaque couleur se retouche une à une dans « 🎨 Style ».'))}</p></div>
            <div class="dgpp-grp"><h5>${esc(i18n('Couleurs fixées par nom'))}</h5>
              <p class="ui-hint">${esc(i18n('Une couleur pour un nom, dans TOUS tes diagrammes : « Hommes » toujours bleu, « Branche MAZAUD » toujours verte. Gardé sur cet ordinateur.'))}</p>
              ${names.length ? `<ul class="dgpp-names" data-i18n-off>${names.slice(0, 40).map(n => { const k = Object.keys(M).find(x => normName(x) === normName(n)); return `<li data-dgpp-name="${esc(n)}"><span>${esc(n)}</span><input type="color" value="${esc(k ? M[k] : '#4e79a7')}" data-dgpp-ncol aria-label="${esc(i18n('Couleur de « {n} »', {n}))}"${ro()}>${k ? `<button type="button" class="h-dg-x" data-dgpp-nunset title="${esc(i18n('Ne plus fixer'))}" aria-label="${esc(i18n('Ne plus fixer la couleur de « {n} »', {n}))}"${ro()}>×</button>` : `<small class="muted">${esc(i18n('libre'))}</small>`}</li>`; }).join('')}</ul>` : `<p class="muted">${esc(i18n('Pas de nom dans ce diagramme.'))}</p>`}
              ${others.length ? `<p class="ui-hint">${esc(i18n('Aussi fixées : {list}', {list: others.slice(0, 12).map(([k]) => k).join(', ') + (others.length > 12 ? '…' : '')}))}</p>` : ''}
              ${tog(`data-dgpp="named" data-dgpp-inv${ro()}`, pp.named === false, 'Ne pas les appliquer à ce diagramme')}
              ${shown.length && pp.named !== false ? `<p class="ui-hint">${esc(i18n('{n} nom(s) de ce diagramme ont leur couleur fixée.', {n: shown.length}))}</p>` : ''}</div>
            <div class="dgpp-grp"><h5>${esc(i18n('Hachures'))}</h5>${tog(`data-dgpp="hatch"${ro()}`, !!pp.hatch, '▦ Hachures et motifs au lieu des couleurs (impression en noir et blanc)')}</div>
            <div class="dgpp-grp"><h5>${esc(i18n('Mettre en avant'))}</h5>${row('Élément mis en avant', sel(`data-dgpp="hl" data-i18n-off${ro()}`, [['', '— aucun —'], ...names.map(n => [n, n, true])], pp.hl))}
              <p class="ui-hint">${esc(i18n('Il garde sa couleur, tout le reste passe en gris.'))}</p></div></div>`;
    }
    function numHtml(s) {
        const nf = ppOf(s.o).nf || {}, own = ownPres(s, 'num');
        return `<div class="dgpp" data-dgpp-pane>
            ${own.length ? `<div class="dgpp-grp"><h5>${esc(i18n('Nombres écrits sur le dessin'))}</h5>${own.map(o => optHtml(o, s)).join('')}</div>` : ''}
            <div class="dgpp-grp"><h5>${esc(i18n('Écriture des nombres'))}</h5>
            ${row('Chiffres après la virgule', sel(`data-dgpp="nf.dec"${ro()}`, [['', 'Comme le dessin'], ['0', '0', true], ['1', '1', true], ['2', '2', true], ['3', '3', true]], nf.dec))}
            ${row('Séparateur des milliers', sel(`data-dgpp="nf.grp"${ro()}`, [['', 'Selon la langue'], ['space', 'Espace (1 234)'], ['none', 'Aucun (1234)']], nf.grp))}
            ${row('Unité ajoutée', `<input type="text" maxlength="12" value="${esc(nf.unit || '')}" placeholder="${esc(i18n('ex. pers.'))}" data-dgpp="nf.unit"${ro()}>`)}
            <p class="ui-hint">${esc(i18n('Seuls les textes qui sont un nombre changent ; une année (1850) reste écrite telle quelle.'))}</p></div></div>`;
    }
    function legendHtml(s) {
        const pp = ppOf(s.o), own = ownPres(s, 'legend'), map = isMap(s.kind);
        return `<div class="dgpp" data-dgpp-pane>
            ${commonOrOwn(s, 'legend')}${own.filter(o => o.k === 'legend' || o.k === 'legendStyle').map(o => optHtml(o, s)).join('')}
            ${row('Titre de la légende', `<input type="text" maxlength="80" value="${esc(pp.legT || '')}" placeholder="${esc(i18n('ex. Nombre de naissances'))}" data-dgpp="legT"${ro()}>`)}
            ${row('Ordre', sel(`data-dgpp="legO"${ro()}`, [['', 'Comme le dessin'], ['rev', 'À l’envers'], ['az', 'De A à Z'], ['za', 'De Z à A']], pp.legO))}
            ${map ? `<div class="dgpp-grp"><h5>${esc(i18n('Classes de la carte'))}</h5>${own.filter(o => !['legend', 'legendStyle'].includes(o.k)).map(o => optHtml(o, s)).join('') || `<p class="ui-hint">${esc(i18n('Pour des classes (quantiles, même largeur, seuils), choisis « Couleurs : par classes » dans Réglages.'))}</p>`}</div>` : ''}
            <p class="ui-hint">${esc(i18n('La taille, la couleur et la police des noms de la légende : « 🔤 Textes autour du dessin ».'))}</p></div>`;
    }
    function sigHtml(s) {
        const sg = ppOf(s.o).sig || {}, wm = sg.wm || {}, logo = imgOk(sg.logo);
        return `<div class="dgpp" data-dgpp-pane>
            <div class="dgpp-grp"><h5>${esc(i18n('Pied de page'))}</h5>
            ${row('Famille', `<input type="text" maxlength="80" value="${esc(sg.family || '')}" placeholder="${esc(i18n('ex. Famille MAZAUD'))}" data-dgpp="sig.family"${ro()}>`)}
            ${tog(`data-dgpp="sig.date"${ro()}`, !!sg.date, 'Écrire la date du jour')}
            ${tog(`data-dgpp="sig.src"${ro()}`, !!sg.src, 'Source automatique (si tu n’as pas écrit la tienne)')}
            ${row('Numéro de figure', `<input type="text" maxlength="12" value="${esc(sg.fig || '')}" placeholder="${esc(i18n('ex. 3'))}" data-dgpp="sig.fig"${ro()}>`)}</div>
            <div class="dgpp-grp"><h5>${esc(i18n('Mon image (blason, logo)'))}</h5>
            ${logo ? `<p class="dgpp-logo"><img src="${sg.logo}" alt="${esc(i18n('Mon image'))}" width="48" height="48"><button type="button" class="button small secondary" data-dgpp-logodel${ro()}>${esc(i18n('Retirer l’image'))}</button></p>
              ${row('Coin', sel(`data-dgpp="sig.logoPos"${ro()}`, [['br', 'En bas à droite'], ['bl', 'En bas à gauche'], ['tr', 'En haut à droite'], ['tl', 'En haut à gauche'], ['none', 'Seulement en filigrane']], sg.logoPos || 'br'))}
              ${row('Taille', `<input type="range" min="24" max="240" step="4" value="${esc(sg.logoSize || 64)}" data-dgpp="sig.logoSize" data-unit="px"${ro()}>`)}`
            : `<label class="button small secondary dgpp-file">${esc(i18n('＋ Choisir une image'))}<input type="file" accept="image/png,image/jpeg,image/webp" data-dgpp-logo hidden${ro()}></label>`}
            <p class="ui-hint">${esc(i18n('L’image est gardée dans le diagramme (réduite), rien n’est envoyé.'))}</p></div>
            <div class="dgpp-grp"><h5>${esc(i18n('Filigrane'))}</h5>
            ${tog(`data-dgpp="sig.wm.on"${ro()}`, !!wm.on, 'Un filigrane au milieu du dessin')}
            ${wm.on ? `${row('Texte du filigrane', `<input type="text" maxlength="60" value="${esc(wm.text || '')}" placeholder="${esc(i18n('ex. Brouillon'))}" data-dgpp="sig.wm.text"${ro()}>`)}
              ${logo ? tog(`data-dgpp="sig.wm.img"${ro()}`, !!wm.img, 'Mon image en filigrane (au lieu du texte)') : ''}
              ${row('Opacité', `<input type="range" min="3" max="60" step="1" value="${esc(wm.op || 12)}" data-dgpp="sig.wm.op" data-unit="%"${ro()}>`)}` : ''}</div></div>`;
    }
    function fxHtml(s) {
        const fx = ppOf(s.o).fx || {};
        return `<div class="dgpp" data-dgpp-pane>
            ${tog(`data-dgpp="fx.shadow"${ro()}`, !!fx.shadow, 'Ombre portée sous le dessin')}
            ${tog(`data-dgpp="fx.hand"${ro()}`, !!fx.hand, 'Trait « à la main » (un peu tremblé)')}
            ${fx.hand ? row('Tremblement', `<input type="range" min="1" max="8" step="1" value="${esc(fx.handK || 3)}" data-dgpp="fx.handK"${ro()}>`) : ''}
            ${tog(`data-dgpp="fx.paper"${ro()}`, !!fx.paper, 'Vieux papier (grain et bords jaunis)')}
            ${tog(`data-dgpp="fx.gray"${ro()}`, !!fx.gray, 'Noir et blanc (pour l’imprimante)')}</div>`;
    }
    function mapHtml(s) {
        const cq = s.o?.cq || {};
        return `<div class="dgpp" data-dgpp-pane>
            ${row('Flèche du nord', sel(`data-dgpp-cq="ns"${ro()}`, [['', 'Flèche (comme avant)'], ['rose', 'Rose des vents'], ['star', 'Étoile à quatre branches'], ['off', 'Pas de nord']], cq.ns || (cq.L?.nord?.on ? '' : 'off')))}
            ${row('Échelle', sel(`data-dgpp-cq="ss"${ro()}`, [['', 'Damier noir et blanc (comme avant)'], ['line', 'Trait fin'], ['bar', 'Barre pleine'], ['off', 'Pas d’échelle']], cq.ss || (cq.L?.echelle?.on ? '' : 'off')))}
            <p class="ui-hint">${esc(i18n('Les vignettes (Corse, outre-mer, zooms) : « 🔍 Zooms et îles ». Les noms des lieux et l’ordre des éléments : « 🗂 Calques ». Le relief ombré et les autres fonds : « 🗺 Fond de carte ».'))}</p></div>`;
    }
    function langHtml(s) {
        const pp = ppOf(s.o), L = I()?.LANGS || [{code: 'fr', name: 'Français'}];
        return `<div class="dgpp" data-dgpp-pane>${row('Langue du diagramme', sel(`data-dgpp="lang"${ro()}`, [['', 'Comme l’app'], ...L.map(l => [l.code, `${l.flag || ''} ${l.name}`.trim(), true])], pp.lang))}
            <p class="ui-hint">${esc(i18n('Les textes du diagramme (mois, libellés, « Source »…) et l’écriture des nombres. Les noms, les lieux et tes notes ne sont jamais traduits.'))}</p></div>`;
    }
    function a11yHtml(s) {
        const pp = ppOf(s.o), DD = ext.diagramDescribe, auto = DD ? '' : describe(s); let issues = []; try { issues = contrastIssues(s, R().svg(s)); } catch (_) {}
        // ♿ la phrase qui décrit le diagramme (heritage-diagram-description.js) : sous le diagramme, exports, recalculée, courte / détaillée
        return `<div class="dgpp" data-dgpp-pane>${DD ? DD.paneHtml(s) : `
            <p class="dgpp-auto"><b>${esc(i18n('Description écrite toute seule :'))}</b> <span data-dgpp-autotext>${esc(auto)}</span></p>
            <p><button type="button" class="button small secondary" data-dgpp-copy>${esc(i18n('⧉ Copier la description'))}</button></p>
            ${row('Ma description (à la place)', `<textarea rows="3" maxlength="800" data-dgpp="alt" placeholder="${esc(i18n('Vide : la description écrite toute seule'))}"${ro()}>${esc(pp.alt || '')}</textarea>`)}
            ${tog(`data-dgpp="desc" data-dgpp-inv${ro()}`, pp.desc === false, 'Ne pas mettre la description dans l’image')}`}
            <div class="dgpp-contrast" data-dgpp-contrast>${issues.length ? `<p class="dgpp-warn">⚠ ${esc(i18n('Contraste faible :'))}</p><ul>${issues.map(x => `<li><i class="dgpp-sw" style="background:${esc(x.c)}"></i>${esc(x.what)} — ${esc(r1(x.r).toLocaleString(localeOf(I()?.getLang?.() || 'fr')))} : 1</li>`).join('')}</ul><p class="ui-hint">${esc(i18n('Il faut au moins 4,5 : 1 pour un texte. Change la couleur des textes ou du fond dans « 🎨 Style ».'))}</p>` : `<p class="dgpp-ok">✓ ${esc(i18n('Contraste suffisant pour les textes.'))}</p>`}</div></div>`;
    }

    /* ─── écrire un réglage : o.pp.a.b = v (une valeur vide s'efface, o.pp vide disparaît) ─── */
    function setPath(s, path, v) {
        s.o = s.o || {}; const pp = clone(ppOf(s.o)), keys = path.split('.');
        let cur = pp; for (let i = 0; i < keys.length - 1; i++) { if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {}; cur = cur[keys[i]]; }
        const last = keys[keys.length - 1];
        if (v === '' || v === null || v === undefined) delete cur[last]; else cur[last] = v;
        const prune = o => { Object.keys(o).forEach(k => { if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) { prune(o[k]); if (!Object.keys(o[k]).length) delete o[k]; } }); };
        prune(pp);
        if (Object.keys(pp).length) s.o.pp = pp; else delete s.o.pp;
    }
    const NUMERIC = new Set(['frame.margin', 'frame.bw', 'sig.logoSize', 'sig.wm.op', 'fx.handK']);
    /** une image choisie → réduite (256 px au plus), en PNG ou JPEG, gardée en data: */
    function shrinkImage(file) {
        return new Promise((ok, ko) => {
            if (!file || !/^image\/(png|jpeg|webp)$/.test(file.type)) return ko(new Error(i18n('Choisis une image PNG, JPEG ou WebP.')));
            if (file.size > 8e6) return ko(new Error(i18n('Image trop grosse (8 Mo au plus).')));
            const url = URL.createObjectURL(file), img = new Image();
            img.onload = () => { try { const k = Math.min(1, 256 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k)); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                let d = c.toDataURL('image/png'); if (d.length > 300000) d = c.toDataURL('image/jpeg', .85); URL.revokeObjectURL(url); ok(d); } catch (e) { ko(e); } };
            img.onerror = () => { URL.revokeObjectURL(url); ko(new Error(i18n('Image illisible.'))); };
            img.src = url;
        });
    }
    function bind(el, api, sig) {
        if (el._dgppBound) return; el._dgppBound = true; sig?.signal?.addEventListener?.('abort', () => { el._dgppBound = false; });
        const val = t => (t.type === 'checkbox' ? (t.hasAttribute('data-dgpp-inv') ? (t.checked ? false : '') : (t.checked || '')) : NUMERIC.has(t.dataset.dgpp) ? (t.value === '' ? '' : Number(t.value)) : t.value);
        const live = e => {
            const t = e.target; if (kiosk()) return;
            if (t.dataset?.dgpp) { const s = api.spec(); setPath(s, t.dataset.dgpp, val(t)); return api.changed(e.type === 'change' && (t.tagName === 'SELECT' || t.type === 'checkbox')); }
            if (t.dataset?.dgppCq !== undefined && e.type === 'change') { const s = api.spec(); s.o = s.o || {}; const cq = s.o.cq && typeof s.o.cq === 'object' ? clone(s.o.cq) : {}, k = t.dataset.dgppCq, lay = k === 'ns' ? 'nord' : 'echelle';
                cq.L = cq.L || {}; cq.L[lay] = {...(cq.L[lay] || {})};
                if (t.value === 'off') { delete cq[k]; delete cq.L[lay].on; } else { cq.L[lay].on = true; if (t.value) cq[k] = t.value; else delete cq[k]; delete cq.L[lay].h; }
                if (!Object.keys(cq.L[lay]).length) delete cq.L[lay]; if (!Object.keys(cq.L).length) delete cq.L;
                if (Object.keys(cq).length) s.o.cq = cq; else delete s.o.cq; return api.changed(); }
            if (t.hasAttribute?.('data-dgpp-ncol') && e.type === 'change') { const n = t.closest('[data-dgpp-name]')?.dataset.dgppName; if (!n) return; const M = named(), before = clone(M), k = Object.keys(M).find(x => normName(x) === normName(n)) || n; M[k] = t.value.toLowerCase(); putNamed(M); const now = named();
                A()?.undoToast?.(i18n('« {n} » aura cette couleur dans tous tes diagrammes.', {n}), {undo: () => { backNamed(now, before); api.changed(); }}); return api.changed(); }
        };
        el.addEventListener('input', e => { const t = e.target; if (t.dataset?.dgpp && (t.type === 'range' || t.type === 'color' || t.type === 'number')) live(e); }, sig);
        el.addEventListener('change', live, sig);
        el.addEventListener('change', async e => {
            const f = e.target.closest?.('[data-dgpp-logo]'); if (!f?.files?.[0] || kiosk()) return;
            try { const d = await shrinkImage(f.files[0]); const s = api.spec(); setPath(s, 'sig.logo', d); api.changed(); }
            catch (err) { A()?.toast?.(err.message, 'error'); }
        }, sig);
        el.addEventListener('click', e => {
            const b = e.target.closest?.('button'); if (!b || !el.contains(b)) return;
            const s = api.spec();
            if (b.hasAttribute('data-dgpp-logodel')) { const was = ppOf(s.o).sig?.logo; setPath(s, 'sig.logo', ''); api.changed(); A()?.undoToast?.(i18n('Image retirée'), {undo: () => { setPath(api.spec(), 'sig.logo', was); api.changed(); }}); return; }
            if (b.hasAttribute('data-dgpp-nunset')) { const n = b.closest('[data-dgpp-name]')?.dataset.dgppName, M = named(), before = clone(M); Object.keys(M).forEach(k => { if (normName(k) === normName(n)) delete M[k]; }); putNamed(M); const now = named(); api.changed();
                A()?.undoToast?.(i18n('« {n} » n’a plus de couleur fixée.', {n}), {undo: () => { backNamed(now, before); api.changed(); }}); return; }
            if (b.hasAttribute('data-dgpp-copy')) window.LCNDA_UI?.colors?.copyText?.(altOf(s)).then(ok => A()?.toast?.(ok ? i18n('Description copiée.') : i18n('Copie impossible ici.'), ok ? undefined : 'error'));
        }, sig);
    }

    const SECTIONS = [
        {id: 'pp-colors', title: '🎨 ' + i18n('Couleurs fixes, hachures, mise en avant'), hint: i18n('Les couleurs par défaut, une couleur par nom pour tous tes diagrammes, des hachures pour l’imprimante, un élément mis en avant.'), html: colorsHtml},
        {id: 'pp-num', title: '🔢 ' + i18n('Nombres'), html: numHtml},
        {id: 'pp-legend', title: '🏷 ' + i18n('Légende', {ctx: 'legend'}), when: s => !kindOf(s.kind)?.noLegend || isMap(s.kind), html: legendHtml},
        {id: 'pp-sig', title: '✍️ ' + i18n('Signature, image, filigrane'), html: sigHtml},
        {id: 'pp-fx', title: '✨ ' + i18n('Effets'), html: fxHtml},
        {id: 'pp-map', title: '🧭 ' + i18n('Nord et échelle de la carte'), when: s => isMap(s.kind), html: mapHtml},
        {id: 'pp-lang', title: '🌐 ' + i18n('Langue du diagramme'), html: langHtml},
        {id: 'pp-a11y', title: '♿ ' + i18n('Accessibilité'), hint: i18n('Une description pour les lecteurs d’écran, mise dans l’image (SVG, PNG, PDF) ; une alerte quand un texte se lit mal sur le fond.'), html: a11yHtml},
    ];
    SECTIONS.forEach((x, i) => (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({...x, bind: i === 0 ? bind : undefined}));

    /* ═════════ Branchement ═════════ */
    function install() {
        const DR = R(); if (!DR) return false;
        if (!DR.__ppPrepare && DR.__perso) { DR.__ppPrepare = true; const before = DR.prepare;
            DR.prepare = (s, kind, W) => { try { preColors(s); } catch (e) { console.error(e); } return typeof before === 'function' ? before(s, kind, W) : null; }; }
        if (!DR.__ppFinish) { DR.__ppFinish = true; const before = typeof DR.finish === 'function' ? DR.finish : null;
            // ✍️ la signature avant les autres (le format garde alors sa forme : 16:9, A4…), le reste après
            DR.finish = (svg, spec) => { if (api.off) return before ? before(svg, spec) : svg; let a = svg; try { if (spec?.o?.pp) a = signature(svg, spec, hexOk(spec.o.fg) ? spec.o.fg : '#1d1d1f'); } catch (e) { console.error(e); a = svg; }
                const out = before ? before(a, spec) : a; try { return finish(out, spec); } catch (e) { console.error(e); return out; } };
            DR.finish.__pp = true; }
        return !!DR.__ppPrepare;
    }
    if (!install() && hasDom) document.addEventListener('DOMContentLoaded', install);
    else if (hasDom) document.addEventListener('DOMContentLoaded', install); // un module chargé après (calques) peut avoir repris finish : on s'assure d'y être
    const api = ext.diagramPersoPlus = {off: false, finish, preColors, named, putNamed, NAMED_KEY, namesIn, describe, altOf, contrastIssues, fmtNum, trText, hatch, frame, signature, effects, mapMarks, setPath, frameHtml, footerText, SECTIONS, install, headEnd};
})();
