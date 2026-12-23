/* LCNDA — 🌐 Mon site web → « 🚀 Diffusion » et « ♿ » (idées 14 à 26 de docs/design/site-web-avance.html ; serveur : lib/website_avance_b.php,
 * lib/website_publish.php). Réglages du site : site.avb (enregistrés avec le site, revérifiés par le serveur) ; réglages perso :
 * clé « genealogie-site-avance-b » (le dernier onglet ouvert). Essai : tests/test-site-avance-b.js
 *  14 🔁 publier seulement ce qui a changé, journal, « ↶ revenir à la publication d'avant » (fenêtre 📤 Publier) ;
 *  15 🌐 nom de domaine : le guide de chaque destination, et le HTTPS vérifié sur un clic ;
 *  16 🗄️ WebDAV (https) et SFTP avec une clé (rangés dans 🔑 Mes clés, jamais montrés) ;
 *  17 🔗 vérifier les liens extérieurs (sur un clic : c'est le serveur de l'app qui essaie, adresses publiques seulement) ;
 *  18 📱 site installable et lisible hors ligne (seulement dans le site exporté) ;
 *  19 📕 le site en livre (sommaire, numéros de page, index des noms) → 🖨 ou 📐 atelier de mise en page ;
 *  20 ♿ contrôle d'accessibilité avec « corriger », et Aa mode lecture pour les visiteurs ;
 *  21 🔎 moteurs : « ne pas indexer » au départ ; « être trouvé » seulement sur choix, avec mise en garde ; schema.org des décédés ;
 *  22 🌍 traduire ses pages écrites à la main (une version par langue, « pas traduite » ou « à revoir » signalé ; IA en ligne si allumée) ;
 *  23 📊 mesure des visites : rien au départ ; un outil libre de mesure hébergé par soi, dit dans les mentions légales ;
 *  24 ✍️ livre d'or et contact : rien au départ ; formulaire vers l'adresse choisie, ou courriel préparé ; on recopie les messages relus ;
 *  25 🤝 plusieurs auteurs : brouillon d'une page en fichier, relu (différences), commenté, accepté ; l'auteur de chaque page ;
 *  26 🖥️ mode présentation : dans le site exporté ; et dans l'app, avec la télécommande d'un téléphone relié par 🖧 Plusieurs ordinateurs.
 * Rien ne part sur Internet sans un clic du propriétaire ; rien en consultation (kiosque, invités).
 */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const UI = () => root.LCNDA_UI || {};
    const C = () => ext.siteCode || {};
    const i18n = (s, v) => { const w = v && Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return root.LCNDA_I18N ? root.LCNDA_I18N.t(s, w) : String(s).replace(/\{(\w+)\}/g, (m, k) => (w && w[k] != null ? w[k] : m)); };
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const api = (a, q) => A().api(a, q || {});
    const post = (a, body) => A().api(a, {}, {method: 'POST', body});
    const KEY = 'genealogie-site-avance-b';
    const pref = () => { try { const o = JSON.parse(root.localStorage?.getItem(KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (_) { return {}; } };
    const savePref = patch => { try { root.localStorage.setItem(KEY, JSON.stringify({...pref(), ...patch})); } catch (_) { /* navigation privée */ } };
    const roNow = () => !!(root.document && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || root.LCNDA_GUEST));
    const LANGS = [['fr', 'Français'], ['en', 'English'], ['es', 'Español'], ['de', 'Deutsch'], ['it', 'Italiano'], ['pt', 'Português'], ['pl', 'Polski'], ['nl', 'Nederlands']];
    const LNAME = Object.fromEntries(LANGS);
    const hex = (v, d) => (/^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v).toLowerCase() : d);
    const today = () => new Date().toISOString().slice(0, 10);
    const F = (label, html, note = '') => `<label class="avb-f"><span>${esc(i18n(label))}</span>${html}${note ? `<small class="avb-note">${esc(i18n(note))}</small>` : ''}</label>`;
    const CB = (name, label, on, extra = '') => `<label class="checkbox-line"><input type="checkbox" name="${name}"${on ? ' checked' : ''}${extra}> ${esc(i18n(label))}</label>`;
    /** une case ronde empilée : « ✓ avantage · ✗ inconvénient » */
    const RADIO = (name, value, on, title, plus, minus) => `<label class="avb-choice"><input type="radio" name="${name}" value="${esc(value)}"${on ? ' checked' : ''}><span><b>${esc(i18n(title))}</b><small>✓ ${esc(i18n(plus))} · ✗ ${esc(i18n(minus))}</small></span></label>`;

    /* ═════ calculs purs (essayés sans navigateur) ═════ */
    const httpsUrl = u => { const s = String(u ?? '').trim(); if (!s) return ''; return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(:\d{1,5})?(\/[^\s"'<>\\`]*)?$/i.test(s) && s.length <= 500 ? s : null; };
    const domainOf = h => { const s = String(h ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, ''); if (!s) return ''; return /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(s) ? s : null; };
    const DEF = () => ({pwa: false, pwaName: '', pwaColor: '#7a2a2a', read: false, seo: {findable: false, jsonld: false}, stats: {on: false, url: ''},
        contact: {on: false, mode: 'mailto', email: '', endpoint: '', guestbook: false, title: '', entries: []}, present: {on: false, delay: 12}, domain: '', tr: {langs: [], pages: {}}, authors: {}});
    function clean(v) {
        const d = DEF(), o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
        const obj = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
        const out = {...d, pwa: !!o.pwa, pwaName: String(o.pwaName || '').slice(0, 40), pwaColor: hex(o.pwaColor, d.pwaColor), read: !!o.read,
            seo: {findable: !!obj(o.seo).findable, jsonld: !!obj(o.seo).jsonld}, domain: domainOf(o.domain) || ''};
        const st = obj(o.stats); out.stats = {url: httpsUrl(st.url) || '', on: false}; out.stats.on = !!st.on && !!out.stats.url;
        const c = obj(o.contact); out.contact = {on: !!c.on, mode: c.mode === 'form' ? 'form' : 'mailto', email: /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(String(c.email || '').trim()) ? String(c.email).trim().slice(0, 200) : '',
            endpoint: httpsUrl(c.endpoint) || '', guestbook: !!c.guestbook, title: String(c.title || '').slice(0, 80),
            entries: (Array.isArray(c.entries) ? c.entries : []).filter(e => e && String(e.text || '').trim()).slice(0, 200).map(e => ({name: String(e.name || '').slice(0, 80), text: String(e.text).slice(0, 2000), date: /^\d{4}-\d\d-\d\d$/.test(e.date || '') ? e.date : today()}))};
        const p = obj(o.present); out.present = {on: !!p.on, delay: Math.max(4, Math.min(120, Math.round(Number(p.delay) || 12)))};
        const tr = obj(o.tr); out.tr = {langs: [...new Set((Array.isArray(tr.langs) ? tr.langs : []).filter(l => LNAME[l]))], pages: {}};
        Object.entries(obj(tr.pages)).forEach(([slug, by]) => { Object.entries(obj(by)).forEach(([l, t]) => { if (!LNAME[l] || !t || typeof t.html !== 'string' || !t.html.trim()) return; (out.tr.pages[slug] = out.tr.pages[slug] || {})[l] = {name: String(t.name || '').slice(0, 80), html: t.html, src: /^[a-f0-9]{8,64}$/.test(t.src || '') ? t.src : '', ai: !!t.ai}; }); });
        Object.entries(obj(o.authors)).forEach(([slug, a]) => { const n = String(obj(a).name || '').trim().slice(0, 60); if (n) out.authors[slug] = {name: n, at: /^\d{4}-\d\d-\d\d$/.test(obj(a).at || '') ? a.at : ''}; });
        return out;
    }
    /** l'empreinte courte d'un texte (FNV-1a 64 bits en hexadécimal) : « la page a changé depuis sa traduction » */
    function hash(s) {
        let h1 = 0x811c9dc5, h2 = 0xcbf29ce4; s = String(s ?? '');
        for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 16777619) >>> 0; h2 = Math.imul(h2 ^ (c * 31 + i), 2246822519) >>> 0; }
        return (h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0'));
    }
    /** l'état de chaque page dans chaque langue : 'ok' | 'stale' (la page a changé depuis) | 'none' */
    function trStatus(site, v) {
        const main = site.settings?.lang || 'fr', langs = v.tr.langs.filter(l => l !== main), out = [];
        (site.pages || []).forEach(p => { const row = {slug: p.slug, name: p.name, cells: {}}; langs.forEach(l => { const t = v.tr.pages[p.slug]?.[l]; row.cells[l] = !t ? 'none' : (t.src && t.src !== hash(p.html) ? 'stale' : 'ok'); }); out.push(row); });
        return {langs, rows: out, missing: out.reduce((n, r) => n + Object.values(r.cells).filter(c => c !== 'ok').length, 0)};
    }

    /* ── ♿ l'audit d'une page : contrastes, textes des images, ordre des titres, liens vagues, petits textes ── */
    const VAGUE = /^(cliquez ici|cliquer ici|clique ici|ici|là|lire la suite|la suite|en savoir plus|plus|voir|lien|cette page|click here|here|more|read more|link|aquí|hier|qui|mehr|leggi|więcej|meer)$/i;
    const blank = s => s.replace(/<!--[\s\S]*?-->/g, m => m.replace(/[^\n]/g, ' ')).replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, m => m.replace(/[^\n]/g, ' '));
    const textOf = h => String(h).replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
    function lumOK(fg, bg) { const P = C().parseColor, R = C().contrastRatio; if (!P || !R) return null; const a = P(fg, {}), b = P(bg, {}); if (!a || !b || a.a < 1 || b.a < 1) return null; return {r: R(a, b), a, b}; }
    /** une couleur de texte qui atteint 4,5:1 sur ce fond (en assombrissant ou en éclaircissant), en #rrggbb */
    function fixColor(fg, bg) {
        const P = C().parseColor, R = C().contrastRatio; const a = P(fg, {}), b = P(bg, {}); if (!a || !b) return '';
        const lum = c => { const f = x => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
        const dark = lum(b) > 0.18, toHex = c => '#' + [c.r, c.g, c.b].map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('');
        for (let t = 0.05; t <= 1.001; t += 0.05) { const c = {r: a.r + ((dark ? 0 : 255) - a.r) * t, g: a.g + ((dark ? 0 : 255) - a.g) * t, b: a.b + ((dark ? 0 : 255) - a.b) * t, a: 1}; if (R(c, b) >= 4.6) return toHex(c); }
        return dark ? '#000000' : '#ffffff';
    }
    function audit(html, css) {
        html = String(html ?? ''); css = String(css ?? ''); const out = [], h = blank(html);
        // textes des images
        for (const m of h.matchAll(/<img\b[^>]*>/gi)) {
            if (/\salt\s*=\s*"[^"]*\S[^"]*"/i.test(m[0]) || /\srole\s*=\s*"presentation"/i.test(m[0]) || /\salt\s*=\s*""/i.test(m[0]) && /\saria-hidden\s*=\s*"true"/i.test(m[0])) continue;
            const src = (m[0].match(/\ssrc\s*=\s*"([^"]*)"/i) || [])[1] || '';
            const guess = decodeURIComponent((src.split('/').pop() || '').replace(/\.[a-z0-9]+$/i, '')).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();
            out.push({kind: 'alt', where: 'html', at: m.index, len: m[0].length, msg: i18n('Image sans texte de remplacement (« {f} ») : un lecteur d’écran ne peut pas la décrire.', {f: src.split('/').pop() || '?'}), guess: guess ? guess[0].toUpperCase() + guess.slice(1) : ''});
        }
        // ordre des titres
        let prev = 0;
        for (const m of h.matchAll(/<h([1-6])\b/gi)) { const n = +m[1]; if (prev && n > prev + 1) out.push({kind: 'heading', where: 'html', at: m.index, level: n, to: prev + 1, msg: i18n('Le titre <h{n}> saute un niveau après un <h{p}> : mettre <h{q}>.', {n, p: prev, q: prev + 1})}); prev = n; }
        // liens vagues
        for (const m of h.matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)) { const t = textOf(m[1]); if (t && VAGUE.test(t.replace(/[.…!:→›»\s]+$/, ''))) out.push({kind: 'link', where: 'html', at: m.index, len: m[0].length, text: t, msg: i18n('Lien au texte vague (« {t} ») : on ne sait pas où il mène quand on le lit seul.', {t})}); }
        // petits textes et contrastes : attributs style et règles CSS
        const smallIn = (decls, where, base) => { for (const m of decls.matchAll(/font-size\s*:\s*([0-9.]+)(px|pt|rem|em)\b/gi)) { const v = +m[1], px = m[2] === 'pt' ? v * 4 / 3 : /r?em/i.test(m[2]) ? v * 16 : v; if (px > 0 && px < 12) out.push({kind: 'small', where, at: base + m.index, len: m[0].length, val: m[0], msg: i18n('Texte très petit ({v}) : 12 px au moins, 16 px pour le texte courant.', {v: m[1] + m[2]})}); } };
        for (const m of h.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)) {
            const base = m.index + m[0].indexOf('"') + 1; smallIn(m[1], 'html', base);
            const fg = (m[1].match(/(?:^|;)\s*color\s*:\s*([^;]+)/i) || [])[1], bg = (m[1].match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;]+)/i) || [])[1];
            if (fg && bg) { const k = lumOK(fg.trim(), bg.trim()); if (k && k.r < 4.5) out.push({kind: 'contrast', where: 'html', at: base + m[1].search(/(?:^|;)\s*color\s*:/i), fg: fg.trim(), bg: bg.trim(), r: k.r, msg: i18n('Contraste faible ({r}:1) entre {fg} et {bg} : il faut 4,5:1.', {r: k.r.toFixed(1).replace('.', ','), fg: fg.trim(), bg: bg.trim()})}); }
        }
        const cssBlank = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
        for (const m of cssBlank.matchAll(/([^{}@;]+)\{([^{}]*)\}/g)) {
            const base = m.index + m[0].indexOf('{') + 1; smallIn(m[2], 'css', base);
            const fg = (m[2].match(/(?:^|;)\s*color\s*:\s*([^;!]+)/i) || [])[1], bg = (m[2].match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;!]+)/i) || [])[1];
            if (fg && bg) { const k = lumOK(fg.trim(), bg.trim()); if (k && k.r < 4.5) { const at = base + m[2].search(/(?:^|;)\s*color\s*:/i); out.push({kind: 'contrast', where: 'css', at, sel: m[1].trim(), fg: fg.trim(), bg: bg.trim(), r: k.r, msg: i18n('Contraste faible ({r}:1) dans « {s} » entre {fg} et {bg} : il faut 4,5:1.', {r: k.r.toFixed(1).replace('.', ','), s: m[1].trim().slice(0, 60), fg: fg.trim(), bg: bg.trim()})}); } }
        }
        return out;
    }
    /** corriger un point de l'audit → {html, css} (ce qui a changé) ; null si plus à sa place */
    function fixOne(item, html, css, value) {
        const at = item.at;
        if (item.kind === 'alt') { const tag = html.slice(at, at + item.len); if (!/^<img\b/i.test(tag)) return null; const alt = String(value ?? item.guess ?? '').replace(/"/g, '”').trim(); const t2 = /\salt\s*=\s*"[^"]*"/i.test(tag) ? tag.replace(/\salt\s*=\s*"[^"]*"/i, () => ` alt="${esc(alt)}"`) : tag.replace(/^<img\b/i, () => `<img alt="${esc(alt)}"`); return {html: html.slice(0, at) + t2 + html.slice(at + item.len), css}; }
        if (item.kind === 'heading') {
            if (!new RegExp(`^<h${item.level}\\b`, 'i').test(html.slice(at))) return null;
            const close = new RegExp(`</h${item.level}\\s*>`, 'i'), rest = html.slice(at + 3), cm = rest.match(close);
            const r2 = cm ? rest.slice(0, cm.index) + `</h${item.to}>` + rest.slice(cm.index + cm[0].length) : rest;
            return {html: html.slice(0, at) + `<h${item.to}` + r2, css};
        }
        if (item.kind === 'link') { const tag = html.slice(at, at + item.len); const m = tag.match(/^(<a\b[^>]*>)([\s\S]*)(<\/a>)$/i); const t = String(value ?? '').trim(); if (!m || !t) return null; return {html: html.slice(0, at) + m[1] + esc(t) + m[3] + html.slice(at + item.len), css}; }
        if (item.kind === 'small') { const src = item.where === 'css' ? css : html; if (src.slice(at, at + item.len) !== item.val) return null; const s2 = src.slice(0, at) + 'font-size: 14px' + src.slice(at + item.len); return item.where === 'css' ? {html, css: s2} : {html: s2, css}; }
        if (item.kind === 'contrast') {
            const src = item.where === 'css' ? css : html, nc = fixColor(item.fg, item.bg); if (!nc) return null;
            const seg = src.slice(at, at + 200), m = seg.match(/(color\s*:\s*)([^;"}!]+)/i); if (!m) return null;
            const s2 = src.slice(0, at + m.index) + m[1] + nc + src.slice(at + m.index + m[0].length);
            return item.where === 'css' ? {html, css: s2} : {html: s2, css};
        }
        return null;
    }

    /* ── 🤝 brouillons de page (fichier .json) ── */
    function draftOf(site, slug, author, comment = '', base = null) {
        const p = (site.pages || []).find(x => x.slug === slug); if (!p) return null;
        return {kind: 'lcnda-page-draft', v: 1, site: String(site.settings?.title || '').slice(0, 120), slug, name: p.name, author: String(author || '').slice(0, 60), at: new Date().toISOString(), comment: String(comment || '').slice(0, 4000), base: base ?? hash(p.html), html: p.html};
    }
    function readDraft(text) {
        let o; try { o = JSON.parse(String(text || '')); } catch (_) { return {error: i18n('Ce fichier n’est pas un brouillon de page.')}; }
        if (!o || o.kind !== 'lcnda-page-draft' || typeof o.html !== 'string' || typeof o.slug !== 'string') return {error: i18n('Ce fichier n’est pas un brouillon de page.')};
        if (o.html.length > 2000000) return {error: i18n('Brouillon trop lourd.')};
        return {draft: {slug: o.slug.slice(0, 80), name: String(o.name || '').slice(0, 80), author: String(o.author || '').trim().slice(0, 60), at: String(o.at || '').slice(0, 30), comment: String(o.comment || '').slice(0, 4000), base: String(o.base || ''), html: o.html}};
    }
    const download = (name, text, type = 'application/json') => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); };
    const pickFile = accept => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.hidden = true; document.body.appendChild(i); i.addEventListener('change', () => { const f = i.files?.[0]; i.remove(); if (!f) return res(null); if (f.size > 4e6) { toast(i18n('Fichier trop lourd.'), 'error'); return res(null); } f.text().then(res, () => res(null)); }); i.click(); });

    /* ═════ appliquer au site (historique de l'éditeur, « ↶ Annuler ») ═════ */
    function setAvb(ed, v, label) {
        const before = ed.site.avb ? JSON.parse(JSON.stringify(ed.site.avb)) : undefined;
        if (JSON.stringify(before) === JSON.stringify(v)) return;
        ed.site.avb = v; ed.changed(true);
        if (label) A().undoToast?.(i18n(label), {undo: () => { if (before === undefined) delete ed.site.avb; else ed.site.avb = before; ed.changed(true); }, redo: () => { ed.site.avb = v; ed.changed(true); }});
    }
    function setPage(ed, idx, html, css, label) {
        const p = ed.site.pages[idx]; if (!p) return;
        const before = {html: p.html, css: ed.site.css};
        const put = s => { ed.site.pages[idx].html = s.html; ed.site.css = s.css; ed.afterRestore(); ed.changed(true); };
        put({html, css});
        A().undoToast?.(i18n(label), {undo: () => put(before), redo: () => put({html, css})});
    }

    /* ═════ ♿ l'audit, dans l'éditeur visuel ═════ */
    function auditDialog(ed) {
        addCss();
        if (!ed?.site) return;
        if (roNow()) return toast(i18n('Mode consultation : le site ne peut pas être changé.'), 'error');
        const idx = ed.pageIdx ?? 0;
        const paint = d => {
            const p = ed.site.pages[idx] || ed.site.pages[0], items = audit(p.html, ed.site.css), box = d.querySelector('[data-avb-audit]');
            const md = typeof p.md === 'string';
            const KIND = {alt: '🖼', heading: '🔠', link: '🔗', small: '🔍', contrast: '🌓'};
            box.innerHTML = items.length ? `<p class="avb-note">${esc(i18n('{n} point(s) à revoir sur « {p} ».', {n: items.length, p: p.name}))}</p><ol class="avb-audit">${items.map((it, i) => `<li data-avb-i="${i}"><span>${KIND[it.kind]} ${esc(it.msg)}</span>
                ${md && it.where === 'html' ? `<small class="avb-note">${esc(i18n('Page en Markdown : corrige dans le texte.'))}</small>` : `<span class="avb-row">${it.kind === 'alt' ? `<input name="fix${i}" maxlength="200" value="${esc(it.guess)}" aria-label="${esc(i18n('Texte de l’image'))}" placeholder="${esc(i18n('Ce que montre l’image'))}">` : it.kind === 'link' ? `<input name="fix${i}" maxlength="120" aria-label="${esc(i18n('Nouveau texte du lien'))}" placeholder="${esc(i18n('Où mène le lien, en clair'))}">` : ''}
                <button type="button" class="button small secondary" data-avb-fix="${i}">✓ ${esc(i18n('corriger'))}</button>${it.kind === 'contrast' ? `<span class="avb-swatch" data-avb-sw="${esc(fixColor(it.fg, it.bg))}"></span>` : ''}</span>`}</li>`).join('')}</ol>`
                : UI().notice('ok', esc(i18n('Rien à signaler sur « {p} » : contrastes, textes des images, titres, liens et tailles de texte sont bons.', {p: p.name})));
            box.querySelectorAll('[data-avb-sw]').forEach(s => { s.style.background = s.dataset.avbSw; s.title = s.dataset.avbSw; });
            box._items = items;
        };
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title: i18n('♿ Accessibilité de la page'), wide: true, submitLabel: i18n('Fermer'),
            body: `<div class="avb">${UI().notice('info', esc(i18n('Ce contrôle aide, il ne remplace pas un essai avec un lecteur d’écran. Chaque « corriger » s’annule avec ↶.')))}<div data-avb-audit aria-live="polite"></div>
                <p class="avb-note">${esc(i18n('Pour les visiteurs : le mode lecture (gros texte, sans décor) s’allume dans 🚀 Diffusion → Visiteurs.'))}</p></div>`,
            onOpen: d => {
                paint(d);
                d.addEventListener('click', e => {
                    const b = e.target.closest('[data-avb-fix]'); if (!b) return; e.preventDefault();
                    const i = +b.dataset.avbFix, it = d.querySelector('[data-avb-audit]')._items?.[i], p = ed.site.pages[idx]; if (!it || !p) return;
                    const val = d.querySelector(`[name=fix${i}]`)?.value;
                    if (it.kind === 'link' && !String(val || '').trim()) return UI().fail?.(d.querySelector(`[name=fix${i}]`), i18n('⛔ Écris où mène le lien.'));
                    const r = fixOne(it, p.html, ed.site.css, val); if (!r) { paint(d); return toast(i18n('La page a changé : la liste est remise à jour.')); }
                    setPage(ed, idx, r.html, r.css, 'Corrigé (accessibilité)'); paint(d);
                });
            }, onSubmit: () => true});
    }

    /* ═════ 🚀 le panneau « Diffusion et qualité » ═════ */
    const TABS = [['qualite', '🔗 Liens'], ['moteurs', '🔎 Moteurs'], ['langues', '🌍 Langues'], ['visiteurs', '👥 Visiteurs'], ['auteurs', '🤝 Auteurs'], ['presentation', '🖥️ Présentation'], ['livre', '📕 Livre'], ['domaine', '🌐 Domaine']];
    function open(ed, tab0) {
        addCss();
        if (!ed?.site) return;
        if (roNow()) return toast(i18n('Mode consultation : le site ne peut pas être changé ni publié.'), 'error');
        let v = clean(ed.site.avb);
        const tab = TABS.some(([k]) => k === tab0) ? tab0 : (TABS.some(([k]) => k === pref().tab) ? pref().tab : 'qualite');
        const color = UI().colorField ? UI().colorField({name: 'pwaColor', value: v.pwaColor}) : null;
        const main = ed.site.settings?.lang || 'fr';
        const pagesOpt = (ed.site.pages || []).map(p => `<option value="${esc(p.slug)}">${esc(p.name)}</option>`).join('');
        const entriesHtml = () => v.contact.entries.length ? v.contact.entries.map((e, i) => `<li data-avb-e="${i}"><b>${esc(e.name || i18n('(sans nom)'))}</b> · ${esc(e.date)}<span class="avb-note">${esc(e.text.slice(0, 200))}</span><button type="button" class="link-button" data-avb-edel>🗑 ${esc(i18n('Retirer'))}</button></li>`).join('') : `<li class="avb-note">${esc(i18n('Pas encore de message.'))}</li>`;
        const authorsHtml = () => (ed.site.pages || []).map(p => `<li><span>${esc(p.name)}</span><input name="au_${esc(p.slug)}" maxlength="60" value="${esc(v.authors[p.slug]?.name || '')}" placeholder="${esc(i18n('Qui l’a écrite ?'))}" aria-label="${esc(i18n('Auteur de {p}', {p: p.name}))}"></li>`).join('');
        const trHtml = () => { const s = trStatus(ed.site, v); if (!s.langs.length) return `<p class="avb-note">${esc(i18n('Coche une ou plusieurs langues ci-dessus.'))}</p>`;
            return `<div class="avb-tablewrap"><table class="avb-table"><thead><tr><th>${esc(i18n('Page'))}</th>${s.langs.map(l => `<th>${esc(LNAME[l])}</th>`).join('')}</tr></thead><tbody>${s.rows.map(r => `<tr><td>${esc(r.name)}</td>${s.langs.map(l => `<td><button type="button" class="avb-cell is-${r.cells[l]}" data-avb-tr="${esc(r.slug)}" data-avb-lang="${l}">${r.cells[l] === 'ok' ? '✓ ' + esc(i18n('traduite')) : r.cells[l] === 'stale' ? '⚠ ' + esc(i18n('à revoir')) : '✗ ' + esc(i18n('pas traduite'))}</button></td>`).join('')}</tr>`).join('')}</tbody></table></div>
                ${s.missing ? `<p class="avb-note">${esc(i18n('{n} traduction(s) manquante(s) ou à revoir : ces pages restent dans la langue du site, le sélecteur de langue ne les propose pas.', {n: s.missing}))}</p>` : ''}`; };
        const body = `<div class="avb">
            <div class="segmented avb-tabs" role="tablist">${TABS.map(([k, l]) => `<button type="button" data-avb-tab="${k}">${esc(i18n(l))}</button>`).join('')}</div>
            <section class="avb-sec" data-avb-pane="qualite"><h3>🔗 ${esc(i18n('Vérifier les liens extérieurs'))}</h3>
                <p class="avb-note">${esc(i18n('Le serveur de l’app essaie chaque adresse une fois (adresses publiques seulement ; jamais celles de ton réseau). Rien ne part sans ce clic.'))}</p>
                <button type="button" class="button small" data-avb-links>🔗 ${esc(i18n('Vérifier les liens maintenant'))}</button><div data-avb-linksout aria-live="polite"></div>
                <h3>♿ ${esc(i18n('Accessibilité'))}</h3><button type="button" class="button small secondary" data-avb-audit-open>♿ ${esc(i18n('Contrôler la page ouverte'))}</button></section>
            <section class="avb-sec" data-avb-pane="moteurs"><h3>🔎 ${esc(i18n('Moteurs de recherche'))}</h3>
                ${RADIO('findable', '0', !v.seo.findable, 'Ne pas être indexé (conseillé)', 'les noms de la famille ne sortent pas dans les moteurs', 'il faut donner l’adresse pour trouver le site')}
                ${RADIO('findable', '1', v.seo.findable, 'Être trouvé par les moteurs de recherche', 'des cousins inconnus peuvent te trouver', 'tout ce qui est publié peut être copié, gardé et recoupé pendant des années')}
                <div class="avb-warn" data-avb-findwarn${v.seo.findable ? '' : ' hidden'}>${UI().notice('warn', esc(i18n('Attention : une page indexée reste souvent dans les moteurs et les archives même après l’avoir retirée. Seules les personnes décédées et non confidentielles paraissent ; relis tes pages écrites à la main.')))}</div>
                <details class="avb-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary>${CB('jsonld', 'Données structurées (schema.org Person) sur les pages des personnes décédées seulement', v.seo.jsonld, v.seo.findable ? '' : ' disabled')}<p class="avb-note">${esc(i18n('Seulement si « être trouvé » est choisi. Titres, descriptions et balises de partage existent déjà (🎨 Styles, 🌳 Familial).'))}</p></details></section>
            <section class="avb-sec" data-avb-pane="langues"><h3>🌍 ${esc(i18n('Traduire mes pages écrites à la main'))}</h3>
                <p class="avb-note">${esc(i18n('Une version de chaque page par langue (index.en.html…) et un sélecteur de langue en haut des pages. Les pages de la généalogie suivent les langues de 🌳 Familial.'))}</p>
                <div class="avb-langs">${LANGS.filter(([c]) => c !== main).map(([c, l]) => `<label class="checkbox-line"><input type="checkbox" name="trlang" value="${c}"${v.tr.langs.includes(c) ? ' checked' : ''}> ${esc(l)}</label>`).join('')}</div>
                <div data-avb-trtable>${trHtml()}</div></section>
            <section class="avb-sec" data-avb-pane="visiteurs">
                <h3>📱 ${esc(i18n('Site installable et lisible hors ligne'))}</h3>${CB('pwa', 'Le site exporté s’installe sur un téléphone et se lit sans réseau', v.pwa)}
                <details class="avb-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary>${F('Nom sur l’écran d’accueil', `<input name="pwaName" maxlength="40" value="${esc(v.pwaName)}" placeholder="${esc(ed.site.settings?.title || '')}">`)}<span class="avb-f"><span>${esc(i18n('Couleur'))}</span><span data-avb-color></span></span><p class="avb-note">${esc(i18n('Seulement dans le site exporté ; il faut une adresse https:// pour l’installer. Les vidéos ne sont gardées qu’une fois regardées.'))}</p></details>
                <h3>Aa ${esc(i18n('Mode lecture'))}</h3>${CB('read', 'Un bouton « Aa Lecture » pour les visiteurs : gros texte, sans décor', v.read)}
                <h3>📊 ${esc(i18n('Mesure des visites'))}</h3>
                ${RADIO('stats', '0', !v.stats.on, 'Pas de mesure (conseillé)', 'rien ne part chez personne', 'tu ne sais pas combien de visites')}
                ${RADIO('stats', '1', v.stats.on, 'Un outil libre de mesure que j’héberge', 'le nombre de visites, sans cookie', 'il faut l’installer et le tenir à jour toi-même')}
                <div data-avb-statsbox${v.stats.on ? '' : ' hidden'}>${F('Adresse de son script (https://…)', `<input name="statsUrl" maxlength="500" inputmode="url" spellcheck="false" value="${esc(v.stats.url)}" placeholder="https://mesure.famille-mazaud.example/script.js">`, 'Une phrase est ajoutée aux mentions légales. Rien d’autre n’est ajouté.')}</div>
                <h3>✍️ ${esc(i18n('Livre d’or et contact'))}</h3>${CB('contact', 'Une page « Livre d’or et contact »', v.contact.on)}
                <div data-avb-contactbox${v.contact.on ? '' : ' hidden'}>
                    ${RADIO('cmode', 'mailto', v.contact.mode === 'mailto', 'Un courriel préparé', 'rien d’autre à installer', 'le visiteur voit ton adresse')}
                    ${RADIO('cmode', 'form', v.contact.mode === 'form', 'Un formulaire vers une adresse que je choisis', 'pas de logiciel de courriel chez le visiteur', 'il faut un service qui reçoit le formulaire')}
                    ${F('Ton adresse électronique', `<input name="email" type="email" maxlength="200" value="${esc(v.contact.email)}" placeholder="famille@mazaud.example">`)}
                    <div data-avb-endpoint${v.contact.mode === 'form' ? '' : ' hidden'}>${F('Adresse qui reçoit le formulaire (https://…)', `<input name="endpoint" maxlength="500" inputmode="url" spellcheck="false" value="${esc(v.contact.endpoint)}">`)}</div>
                    ${CB('guestbook', 'Afficher les messages du livre d’or (ceux que tu recopies ici, après relecture)', v.contact.guestbook)}
                    <ul class="avb-list" data-avb-entries>${entriesHtml()}</ul>
                    <div class="avb-g2">${F('Nom', '<input name="ename" maxlength="80">')}${F('Message', '<textarea name="etext" rows="2" maxlength="2000"></textarea>')}</div>
                    <button type="button" class="button small secondary" data-avb-eadd>＋ ${esc(i18n('Ajouter le message'))}</button>
                    <p class="avb-note">${esc(i18n('Modération : rien ne paraît tout seul. Tu lis les messages reçus, puis tu recopies ici ceux à afficher. Les noms des personnes cachées sont retirés.'))}</p></div></section>
            <section class="avb-sec" data-avb-pane="auteurs"><h3>🤝 ${esc(i18n('Plusieurs auteurs'))}</h3>
                <p class="avb-note">${esc(i18n('Un cousin écrit une page chez lui : tu lui envoies le brouillon (fichier), il le renvoie, tu vois les différences, tu commentes ou tu acceptes.'))}</p>
                <div class="avb-row"><select data-avb-dpage aria-label="${esc(i18n('Page'))}">${pagesOpt}</select><button type="button" class="button small secondary" data-avb-dexp>⤓ ${esc(i18n('Exporter le brouillon'))}</button><button type="button" class="button small secondary" data-avb-dimp>⤒ ${esc(i18n('Relire un brouillon reçu…'))}</button></div>
                <h3>${esc(i18n('Qui a écrit chaque page'))}</h3><ul class="avb-authors">${authorsHtml()}</ul><p class="avb-note">${esc(i18n('« Page écrite par … » en bas de la page publiée.'))}</p></section>
            <section class="avb-sec" data-avb-pane="presentation"><h3>🖥️ ${esc(i18n('Mode présentation'))}</h3>
                ${CB('present', 'Un bouton « Présentation » dans le site exporté : plein écran, les pages l’une après l’autre', v.present.on)}
                ${F('Secondes par page', `<input type="number" name="delay" min="4" max="120" value="${v.present.delay}">`)}
                <h3>📱 ${esc(i18n('Présenter ici, avec un téléphone comme télécommande'))}</h3>
                <p class="avb-note">${esc(i18n('Le téléphone doit être relié par 🖧 Plusieurs ordinateurs (Réglages). Il ouvre l’app, puis l’adresse …#telecommande, et tape le code.'))}</p>
                <button type="button" class="button small" data-avb-pstart>▶ ${esc(i18n('Présenter maintenant'))}</button></section>
            <section class="avb-sec" data-avb-pane="livre"><h3>📕 ${esc(i18n('Le site en livre'))}</h3>
                <p class="avb-note">${esc(i18n('Toutes les pages, un sommaire, les numéros de page et l’index des noms (personnes qui paraissent). Le filtre des personnes cachées s’applique.'))}</p>
                <button type="button" class="button small" data-avb-book>📕 ${esc(i18n('Fabriquer le livre'))}</button><div data-avb-bookout aria-live="polite"></div></section>
            <section class="avb-sec" data-avb-pane="domaine"><h3>🌐 ${esc(i18n('Mon nom de domaine'))}</h3>
                ${F('Nom de domaine', `<input name="domain" maxlength="253" spellcheck="false" value="${esc(v.domain)}" placeholder="famille-mazaud.fr">`, 'Acheté chez un registraire (bureau d’enregistrement).')}
                <div data-avb-guide>${guideHtml(v.domain)}</div>
                <button type="button" class="button small secondary" data-avb-https>🔒 ${esc(i18n('Vérifier le HTTPS'))}</button><div data-avb-httpsout aria-live="polite"></div></section></div>`;
        const read = f => { const e = f.elements, val = n => e[n]?.value?.trim?.() ?? '';
            const authors = {}; (ed.site.pages || []).forEach(p => { const n = (e['au_' + p.slug]?.value || '').trim(); if (n) authors[p.slug] = {name: n, at: v.authors[p.slug]?.name === n ? v.authors[p.slug].at : today()}; });
            return clean({...v, pwa: e.pwa.checked, pwaName: val('pwaName'), pwaColor: hex(e.pwaColor?.value, v.pwaColor), read: e.read.checked,
                seo: {findable: f.querySelector('[name=findable]:checked')?.value === '1', jsonld: e.jsonld.checked},
                stats: {on: f.querySelector('[name=stats]:checked')?.value === '1', url: val('statsUrl')},
                contact: {...v.contact, on: e.contact.checked, mode: f.querySelector('[name=cmode]:checked')?.value || 'mailto', email: val('email'), endpoint: val('endpoint'), guestbook: e.guestbook.checked},
                present: {on: e.present.checked, delay: Number(val('delay')) || 12}, domain: val('domain'),
                tr: {...v.tr, langs: [...f.querySelectorAll('[name=trlang]:checked')].map(x => x.value)}, authors}); };
        const valid = f => { const e = f.elements;
            if (f.querySelector('[name=stats]:checked')?.value === '1' && !httpsUrl(e.statsUrl.value)) { UI().fail?.(e.statsUrl, i18n('⛔ Une adresse https:// complète du script de ton outil de mesure.')); return false; }
            if (e.contact.checked && e.email.value.trim() && !/^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(e.email.value.trim())) { UI().fail?.(e.email, i18n('⛔ Adresse électronique incorrecte.')); return false; }
            if (e.contact.checked && f.querySelector('[name=cmode]:checked')?.value === 'form' && !httpsUrl(e.endpoint.value)) { UI().fail?.(e.endpoint, i18n('⛔ Le formulaire a besoin d’une adresse https:// qui le reçoit.')); return false; }
            if (e.contact.checked && f.querySelector('[name=cmode]:checked')?.value === 'mailto' && !e.email.value.trim()) { UI().fail?.(e.email, i18n('⛔ Donne ton adresse électronique.')); return false; }
            if (e.domain.value.trim() && !domainOf(e.domain.value)) { UI().fail?.(e.domain, i18n('⛔ Un nom comme famille-mazaud.fr, sans https:// ni chemin.')); return false; }
            return true; };
        const apply = (f, quiet = false) => { if (!valid(f)) return false; v = read(f); setAvb(ed, v, quiet ? '' : 'Réglages de diffusion du site changés'); return true; };
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title: i18n('🚀 Diffusion et qualité'), wide: true, submitLabel: i18n('Enregistrer les réglages'), body,
            onOpen: d => {
                const f = d.querySelector('form') || d;
                if (color) d.querySelector('[data-avb-color]')?.appendChild(color);
                const show = t => { d.querySelectorAll('[data-avb-tab]').forEach(b => { b.classList.toggle('is-active', b.dataset.avbTab === t); b.setAttribute('aria-selected', b.dataset.avbTab === t ? 'true' : 'false'); }); d.querySelectorAll('[data-avb-pane]').forEach(p => { p.hidden = p.dataset.avbPane !== t; }); savePref({tab: t}); };
                show(tab);
                const sync = () => { const fi = d.querySelector('[name=findable]:checked')?.value === '1'; d.querySelector('[data-avb-findwarn]').hidden = !fi; d.querySelector('[name=jsonld]').disabled = !fi;
                    d.querySelector('[data-avb-statsbox]').hidden = d.querySelector('[name=stats]:checked')?.value !== '1';
                    d.querySelector('[data-avb-contactbox]').hidden = !d.querySelector('[name=contact]').checked;
                    d.querySelector('[data-avb-endpoint]').hidden = d.querySelector('[name=cmode]:checked')?.value !== 'form';
                    d.querySelector('[data-avb-guide]').innerHTML = guideHtml(domainOf(d.querySelector('[name=domain]').value) || ''); };
                d.addEventListener('change', e => { sync(); if (e.target.name === 'trlang') { v = clean({...v, tr: {...v.tr, langs: [...d.querySelectorAll('[name=trlang]:checked')].map(x => x.value)}}); d.querySelector('[data-avb-trtable]').innerHTML = trHtml(); } });
                d.querySelector('[name=domain]').addEventListener('input', sync);
                d.addEventListener('click', async e => {
                    const b = e.target.closest('button'); if (!b || !d.contains(b)) return;
                    if (b.dataset.avbTab) { e.preventDefault(); return show(b.dataset.avbTab); }
                    if (b.matches('[data-avb-audit-open]')) { e.preventDefault(); return auditDialog(ed); }
                    if (b.matches('[data-avb-links]')) { e.preventDefault(); return checkLinks(ed, b, d.querySelector('[data-avb-linksout]')); }
                    if (b.matches('[data-avb-https]')) { e.preventDefault(); const dom = domainOf(d.querySelector('[name=domain]').value); if (!dom) return UI().fail?.(d.querySelector('[name=domain]'), i18n('⛔ Écris d’abord le nom de domaine.')); return checkHttps(dom, b, d.querySelector('[data-avb-httpsout]')); }
                    if (b.matches('[data-avb-book]')) { e.preventDefault(); return makeBook(ed, b, d.querySelector('[data-avb-bookout]')); }
                    if (b.matches('[data-avb-pstart]')) { e.preventDefault(); if (!apply(f, true)) return; return presenter(ed); }
                    if (b.matches('[data-avb-dexp]')) { e.preventDefault(); const slug = d.querySelector('[data-avb-dpage]').value, dr = draftOf(ed.site, slug, v.authors[slug]?.name || ''); if (!dr) return; download(`brouillon-${slug}.json`, JSON.stringify(dr, null, 1)); return toast(i18n('Brouillon exporté : envoie le fichier à qui va écrire la page.'), 'success'); }
                    if (b.matches('[data-avb-dimp]')) { e.preventDefault(); const txt = await pickFile('.json,application/json'); if (txt == null) return; const r = readDraft(txt); if (r.error) return toast(r.error, 'error'); return reviewDraft(ed, r.draft, () => { v = clean(ed.site.avb); d.querySelector('.avb-authors').innerHTML = authorsHtml(); }); }
                    if (b.matches('[data-avb-tr]')) { e.preventDefault(); if (!apply(f, true)) return; return translateDialog(ed, b.dataset.avbTr, b.dataset.avbLang, () => { v = clean(ed.site.avb); d.querySelector('[data-avb-trtable]').innerHTML = trHtml(); }); }
                    if (b.matches('[data-avb-eadd]')) { e.preventDefault(); const t = d.querySelector('[name=etext]').value.trim(); if (!t) return UI().fail?.(d.querySelector('[name=etext]'), i18n('⛔ Recopie le message.'));
                        v.contact.entries.unshift({name: d.querySelector('[name=ename]').value.trim(), text: t, date: today()}); d.querySelector('[name=etext]').value = ''; d.querySelector('[name=ename]').value = ''; d.querySelector('[data-avb-entries]').innerHTML = entriesHtml(); apply(f, true); return; }
                    if (b.matches('[data-avb-edel]')) { e.preventDefault(); const i = +b.closest('[data-avb-e]').dataset.avbE, old = v.contact.entries[i]; v.contact.entries.splice(i, 1); d.querySelector('[data-avb-entries]').innerHTML = entriesHtml(); apply(f, true);
                        A().undoToast?.(i18n('Message retiré'), {undo: () => { v.contact.entries.splice(i, 0, old); if (d.isConnected) { d.querySelector('[data-avb-entries]').innerHTML = entriesHtml(); apply(f, true); } else setAvb(ed, clean({...clean(ed.site.avb), contact: {...v.contact}}), ''); }}); }
                });
            },
            onSubmit: f => apply(f) ? true : false});
    }

    /** 🌐 le guide pas à pas : GitHub Pages, Netlify, ton hébergeur (FTPS, WebDAV, SFTP) */
    function guideHtml(dom) {
        const d = dom || 'famille-mazaud.fr', www = d.startsWith('www.') ? d : 'www.' + d;
        const ol = a => `<ol>${a.map(x => `<li>${esc(i18n(x, {d, www}))}</li>`).join('')}</ol>`;
        return `<details class="avb-guide"><summary>${esc(i18n('GitHub Pages'))}</summary>${ol(['Publie une fois vers GitHub Pages : l’app ajoute le fichier CNAME avec « {d} ».', 'Chez ton registraire, ajoute un enregistrement CNAME : « {www} » → « ton-compte.github.io ». Pour « {d} » tout court : les 4 enregistrements A que GitHub donne dans sa documentation.', 'Dans GitHub → le dépôt → Settings → Pages : vérifie « {d} », puis coche « Enforce HTTPS » quand c’est proposé.', 'Attends (jusqu’à une journée), puis « 🔒 Vérifier le HTTPS ».'])}</details>
            <details class="avb-guide"><summary>${esc(i18n('Netlify'))}</summary>${ol(['Dans Netlify → ton site → Domain management → « Add a domain » : écris « {d} ».', 'Chez ton registraire : un CNAME « {www} » → l’adresse …netlify.app de ton site (ou les serveurs DNS de Netlify).', 'Netlify fabrique le certificat HTTPS tout seul (Let’s Encrypt).', 'Puis « 🔒 Vérifier le HTTPS ».'])}</details>
            <details class="avb-guide"><summary>${esc(i18n('Mon hébergeur (FTP sécurisé, WebDAV, SFTP)'))}</summary>${ol(['Dans l’espace client de l’hébergeur, rattache « {d} » (et « {www} ») à ton hébergement.', 'Si le domaine est acheté ailleurs : un enregistrement A vers l’adresse IP donnée par l’hébergeur.', 'Active le certificat HTTPS gratuit de l’hébergeur (souvent « Let’s Encrypt » ou « SSL »).', 'Puis « 🔒 Vérifier le HTTPS ».'])}</details>`;
    }

    /* ═════ les actions sur un clic (réseau seulement ici) ═════ */
    const busy = (b, on, t) => { if (!b) return; if (on) { b.dataset.old = b.innerHTML; b.disabled = true; b.textContent = '⏳ ' + i18n(t || 'Un instant…'); } else { b.disabled = false; if (b.dataset.old) b.innerHTML = b.dataset.old; } };
    async function checkLinks(ed, b, out) {
        if (!await ed.ensureSaved()) return;
        busy(b, true, 'Vérification des liens…'); out.innerHTML = '';
        try {
            const r = await post('website_avb', {op: 'links', id: ed.id}), res = r.result || r, L = res.links || [];
            const bad = L.filter(x => !x.ok && !x.doubtful), doubt = L.filter(x => x.doubtful);
            const row = x => `<tr class="${x.ok ? 'is-ok' : x.doubtful ? 'is-doubt' : 'is-bad'}"><td>${x.ok ? '✓' : x.doubtful ? '?' : '✗'}</td><td class="avb-url">${esc(x.url)}${x.final ? `<br><small>→ ${esc(x.final)}</small>` : ''}</td><td>${esc(x.code || '')} ${esc(x.error || (x.doubtful ? i18n('le site refuse les robots : vérifie à la main') : ''))}</td><td>${esc((x.pages || []).join(', '))}</td></tr>`;
            out.innerHTML = (L.length ? UI().notice(bad.length ? 'warn' : 'ok', esc(i18n('{n} lien(s) vérifié(s) : {b} cassé(s) ou refusé(s), {d} à vérifier à la main.', {n: L.length, b: bad.length, d: doubt.length})))
                + `<div class="avb-tablewrap"><table class="avb-table"><thead><tr><th></th><th>${esc(i18n('Adresse'))}</th><th>${esc(i18n('Réponse'))}</th><th>${esc(i18n('Pages'))}</th></tr></thead><tbody>${[...bad, ...doubt, ...L.filter(x => x.ok)].map(row).join('')}</tbody></table></div>`
                : UI().notice('info', esc(i18n('Aucun lien extérieur dans le site.'))));
        } catch (e) { out.innerHTML = UI().notice('error', esc(e.message)); }
        busy(b, false);
    }
    async function checkHttps(dom, b, out) {
        busy(b, true, 'Vérification…'); out.innerHTML = '';
        try { const r = await post('website_avb', {op: 'https', domain: dom}), res = r.result || r; out.innerHTML = UI().notice(res.https ? 'ok' : 'warn', esc(i18n(res.message))); }
        catch (e) { out.innerHTML = UI().notice('error', esc(e.message)); }
        busy(b, false);
    }
    async function makeBook(ed, b, out) {
        if (!await ed.ensureSaved()) return;
        busy(b, true, 'Fabrication du livre…'); out.innerHTML = '';
        try {
            const r = await post('website_avb', {op: 'book', id: ed.id}), res = r.result || r;
            out.innerHTML = `${UI().notice('ok', esc(i18n('Livre prêt : {c} chapitre(s), {n} nom(s) dans l’index.', {c: res.chapters, n: res.names})))}<div class="avb-row"><button type="button" class="button small" data-avb-print>🖨 ${esc(i18n('Imprimer ou enregistrer en PDF'))}</button><button type="button" class="button small secondary" data-avb-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button></div>`;
            out.querySelector('[data-avb-print]').addEventListener('click', () => { if (UI().printDocument) UI().printDocument(res.html, {title: res.title}); else download('livre.html', res.html, 'text/html'); });
            out.querySelector('[data-avb-layout]').addEventListener('click', () => bookToLayout(res));
        } catch (e) { out.innerHTML = UI().notice('error', esc(e.message)); }
        busy(b, false);
    }
    function bookToLayout(res) {
        const K = ext.layoutKit; if (!K?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        const th = (K.THEMES || [])[0], doc = K.themeDoc(th, ''); doc.title = res.title; doc.pages = [];
        K.baseStyles?.({titleFont: th?.titleFont, bodyFont: th?.bodyFont, bodySize: 11}).forEach(s => { if (!doc.paraStyles.some(x => x.id === s.id)) doc.paraStyles.push(s); });
        const pg = {id: K.nid('p'), master: 'A', items: []}; doc.pages.push(pg);
        const box = new DOMParser().parseFromString(res.html, 'text/html').body;
        box.querySelectorAll('.lc-book-toc a').forEach(a => a.removeAttribute('href'));
        const paras = [...box.querySelectorAll('h1,h2,h3,h4,p,li,figcaption,blockquote')].map(el => ({ps: /^H[12]$/.test(el.tagName) ? 'ps-chapter' : /^H[34]$/.test(el.tagName) ? 'ps-head' : el.tagName === 'LI' ? 'ps-list' : 'ps-body', text: el.textContent.replace(/\s+/g, ' ').trim()})).filter(p => p.text);
        K.flow(doc, paras.length ? paras : [{ps: 'ps-body', text: res.title}], {first: pg});
        Promise.resolve(K.openEditor({id: 0, name: String(res.title).slice(0, 160), doc})).catch(e => toast(e.message, 'error'));
        toast(i18n('Posé dans un nouveau livre de la Mise en page : vérifie, puis enregistre-le.'));
    }

    /* ═════ 🌍 une traduction ═════ */
    async function translateDialog(ed, slug, lang, after) {
        const p = ed.site.pages.find(x => x.slug === slug); if (!p) return;
        const v = clean(ed.site.avb), t = v.tr.pages[slug]?.[lang];
        let ia = null; try { const s = await ext.iaEnLigne?.state?.(); ia = s && !s.guest && s.enabled ? s : null; } catch (_) { ia = null; }
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title: i18n('🌍 « {p} » en {l}', {p: p.name, l: LNAME[lang]}), wide: true, submitLabel: i18n('Garder la traduction'),
            body: `<div class="avb">${t && t.src && t.src !== hash(p.html) ? UI().notice('warn', esc(i18n('La page a changé depuis cette traduction : relis-la.'))) : ''}
                ${F('Nom de la page dans cette langue', `<input name="tname" maxlength="80" value="${esc(t?.name || '')}" placeholder="${esc(p.name)}">`)}
                ${F('La page traduite (HTML)', `<textarea name="thtml" rows="14" spellcheck="true" lang="${lang}" class="avb-code">${esc(t?.html || p.html)}</textarea>`, 'Remplace le texte ; garde les balises. Les noms des personnes cachées sont retirés à l’export.')}
                ${ia ? `<div class="avb-row"><button type="button" class="button small secondary" data-avb-ia>🤖 ${esc(i18n('Traduire avec l’IA en ligne…'))}</button><small class="avb-note">${esc(i18n('une fenêtre montre ce qui part, chez qui et combien, avant l’envoi'))}</small></div>` : `<p class="avb-note">${esc(i18n('Traduction automatique : allume l’IA en ligne (Réglages → 🤖 IA), sinon traduis à la main.'))}</p>`}
                ${t ? `<button type="button" class="link-button" data-avb-trdel>🗑 ${esc(i18n('Retirer cette traduction'))}</button>` : ''}</div>`,
            onOpen: d => d.addEventListener('click', async e => {
                const b = e.target.closest('button'); if (!b) return;
                if (b.matches('[data-avb-ia]')) { e.preventDefault(); busy(b, true, 'Envoi en cours…'); const r = await ext.iaEnLigne.run({task: 'traduire_page', text: p.html, lang}); busy(b, false); if (!r || !d.isConnected) return;
                    d.querySelector('[name=thtml]').value = String(r.text || '').replace(/^```(?:html)?\s*|\s*```\s*$/g, ''); d.querySelector('[name=thtml]').dataset.ai = '1'; toast(i18n('Traduction reçue : relis-la avant de la garder.')); }
                if (b.matches('[data-avb-trdel]')) { e.preventDefault(); const v2 = clean(ed.site.avb); delete v2.tr.pages[slug]?.[lang]; setAvb(ed, v2, 'Traduction retirée'); after?.(); d.querySelector('[data-h-close]')?.click(); }
            }),
            onSubmit: f => { const html = f.elements.thtml.value; if (!html.trim()) return UI().fail?.(f.elements.thtml, i18n('⛔ La page est vide.')) && false;
                const v2 = clean(ed.site.avb); (v2.tr.pages[slug] = v2.tr.pages[slug] || {})[lang] = {name: f.elements.tname.value.trim(), html, src: hash(p.html), ai: f.elements.thtml.dataset.ai === '1' || !!t?.ai};
                setAvb(ed, v2, 'Traduction gardée'); after?.(); return true; }});
    }

    /* ═════ 🤝 relire un brouillon reçu ═════ */
    function reviewDraft(ed, dr, after) {
        const idx = ed.site.pages.findIndex(p => p.slug === dr.slug);
        if (idx < 0) return toast(i18n('Ce brouillon est pour une page qui n’existe pas dans ce site (« {p} »).', {p: dr.name || dr.slug}), 'error');
        const p = ed.site.pages[idx], c = C();
        const d0 = c.lineDiff ? c.lineDiff(p.html, dr.html) : null;
        const add = d0?.added ?? 0, del = d0?.removed ?? 0;
        const moved = dr.base && dr.base !== hash(p.html);
        ext.openDialog({eyebrow: i18n('MON SITE WEB'), title: i18n('🤝 Brouillon de « {p} »', {p: p.name}), wide: true, submitLabel: i18n('✓ Accepter le brouillon'),
            body: `<div class="avb"><p>${esc(i18n('Écrit par {a}', {a: dr.author || i18n('(sans nom)')}))}${dr.at ? ' · ' + esc(dr.at.slice(0, 10)) : ''}</p>
                ${dr.comment ? `<blockquote class="avb-quote">${esc(dr.comment)}</blockquote>` : ''}
                ${moved ? UI().notice('warn', esc(i18n('La page a changé ici depuis l’envoi du brouillon : accepter remplace aussi ces changements (↶ Annuler reste possible).'))) : ''}
                ${d0 && c.diffHtml ? `<details class="sw-vdiff" open><summary>${esc(p.name)} · <span class="sw-add">+${add}</span> <span class="sw-del">−${del}</span></summary><div class="sw-vdl-box">${c.diffHtml(d0)}</div></details>` : ''}
                ${F('Ton commentaire (pour le renvoyer)', '<textarea name="comment" rows="3" maxlength="4000"></textarea>')}
                <button type="button" class="button small secondary" data-avb-dback>✉️ ${esc(i18n('Renvoyer avec mon commentaire (fichier)'))}</button></div>`,
            onOpen: d => d.addEventListener('click', e => { const b = e.target.closest('[data-avb-dback]'); if (!b) return; e.preventDefault();
                const cm = d.querySelector('[name=comment]').value.trim(); if (!cm) return UI().fail?.(d.querySelector('[name=comment]'), i18n('⛔ Écris ton commentaire.'));
                download(`brouillon-${dr.slug}-commente.json`, JSON.stringify({kind: 'lcnda-page-draft', v: 1, slug: dr.slug, name: dr.name, author: dr.author, at: new Date().toISOString(), comment: cm, base: hash(p.html), html: dr.html}, null, 1));
                toast(i18n('Brouillon commenté enregistré : renvoie le fichier.'), 'success'); }),
            onSubmit: () => {
                const before = {html: p.html, avb: ed.site.avb ? JSON.parse(JSON.stringify(ed.site.avb)) : undefined};
                const v2 = clean(ed.site.avb); if (dr.author) v2.authors[dr.slug] = {name: dr.author, at: today()};
                const put = (html, avb) => { ed.site.pages[idx].html = html; if (avb === undefined) delete ed.site.avb; else ed.site.avb = avb; ed.afterRestore(); ed.changed(true); after?.(); };
                put(dr.html, v2);
                A().undoToast?.(i18n('Brouillon accepté'), {undo: () => put(before.html, before.avb), redo: () => put(dr.html, v2)});
                return true;
            }});
    }

    /* ═════ 🖥️ présenter dans l'app (le téléphone, relié par 🖧, sert de télécommande) ═════ */
    async function presenter(ed) {
        if (!await ed.ensureSaved()) return;
        const pages = ed.site.pages.filter(p => p.ext !== 'php'); if (!pages.length) return;
        const v = clean(ed.site.avb), delay = v.present.delay * 1000;
        let code = ''; try { const r = await post('website_avb', {op: 'present_start'}); code = (r.result || r).code; } catch (e) { toast(e.message, 'error'); }
        const ov = document.createElement('div'); ov.className = 'avb-show'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', i18n('Présentation'));
        ov.innerHTML = `<iframe class="avb-show-frame" sandbox="allow-scripts" referrerpolicy="no-referrer" title="${esc(i18n('Page du site'))}"></iframe>
            <div class="avb-show-bar"><button type="button" class="button small secondary" data-p="prev">‹ ${esc(i18n('Précédente'))}</button><button type="button" class="button small secondary" data-p="pause" aria-pressed="false">⏸ ${esc(i18n('Pause'))}</button><button type="button" class="button small secondary" data-p="next">${esc(i18n('Suivante'))} ›</button>
            <span class="avb-show-code">${code ? esc(i18n('📱 Télécommande : …#telecommande, code {c}', {c: code})) : ''}</span><button type="button" class="button small" data-p="close">✕ ${esc(i18n('Fermer'))}</button></div>`;
        document.body.appendChild(ov);
        const fr = ov.querySelector('iframe'); let at = Math.max(0, pages.indexOf(ed.page())), paused = false, t = 0, last = 0, poll = 0;
        const go = i => { at = (i + pages.length) % pages.length; fr.src = `api.php?action=website_preview&id=${encodeURIComponent(ed.id)}&page=${encodeURIComponent(pages[at].slug)}`; clearTimeout(t); if (!paused) t = setTimeout(() => go(at + 1), delay); };
        const pause = on => { paused = on; ov.querySelector('[data-p=pause]').setAttribute('aria-pressed', on ? 'true' : 'false'); go(at); };
        const close = () => { clearTimeout(t); clearInterval(poll); document.removeEventListener('keydown', key, true); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); ov.remove(); post('website_avb', {op: 'present_stop'}).catch(() => {}); };
        const key = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'ArrowRight' || e.key === 'PageDown') go(at + 1); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') go(at - 1); };
        document.addEventListener('keydown', key, true);
        ov.addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; ({prev: () => go(at - 1), next: () => go(at + 1), pause: () => pause(!paused), close})[b.dataset.p](); });
        ov.requestFullscreen?.().catch(() => {});
        go(at);
        if (code) poll = setInterval(async () => { if (!ov.isConnected) return clearInterval(poll); try { const r = await api('website_avb_poll', {after: last}); (r.cmds || []).forEach(c => { last = Math.max(last, c.n); ({next: () => go(at + 1), prev: () => go(at - 1), pause: () => pause(true), play: () => pause(false), hello: () => toast(i18n('📱 Télécommande reliée.'), 'success')})[c.cmd]?.(); }); } catch (_) { /* coupé : on garde la présentation */ } }, 1500);
    }
    /** 📱 la télécommande, sur le téléphone relié (…/#telecommande) */
    function remote() {
        if (location.hash !== '#telecommande' || document.querySelector('.avb-remote')) return;
        addCss();
        const box = document.createElement('div'); box.className = 'avb-remote';
        box.innerHTML = `<h2>🖥️ ${esc(i18n('Télécommande de la présentation'))}</h2><label class="avb-f"><span>${esc(i18n('Code affiché sur l’ordinateur'))}</span><input inputmode="numeric" maxlength="6" autocomplete="off" data-r-code></label>
            <div class="avb-remote-btns"><button type="button" class="button" data-r="prev">‹ ${esc(i18n('Précédente'))}</button><button type="button" class="button" data-r="next">${esc(i18n('Suivante'))} ›</button><button type="button" class="button secondary" data-r="pause">⏸ ${esc(i18n('Pause'))}</button><button type="button" class="button secondary" data-r="play">▶ ${esc(i18n('Reprendre'))}</button></div>
            <p class="avb-note" data-r-out aria-live="polite"></p><button type="button" class="link-button" data-r="x">✕ ${esc(i18n('Fermer'))}</button>`;
        document.body.appendChild(box);
        box.addEventListener('click', async e => { const b = e.target.closest('[data-r]'); if (!b) return;
            if (b.dataset.r === 'x') { box.remove(); history.replaceState(null, '', location.pathname); return; }
            const code = box.querySelector('[data-r-code]').value.trim(); if (!/^\d{6}$/.test(code)) return UI().fail?.(box.querySelector('[data-r-code]'), i18n('⛔ Les 6 chiffres affichés sur l’ordinateur.'));
            try { await post('website_present_remote', {code, cmd: b.dataset.r}); box.querySelector('[data-r-out]').textContent = '✓'; } catch (err) { box.querySelector('[data-r-out]').textContent = err.message; } });
    }

    /* ═════ 📤 Publier : WebDAV, SFTP, journal, ↶ publication d'avant, nom de domaine ═════ */
    function pubTabs(st) { return [...(st.webdav ? [['webdav', 'WebDAV']] : []), ...(st.sftp?.available ? [['sftp', 'SFTP (clé)']] : [])]; }
    function pubPanes(st, ed) {
        const w = st.webdav || {}, s = st.sftp || {};
        return `${st.webdav ? `<div class="form-grid one-column" data-pub-pane="webdav" hidden><p class="sw-hint">${esc(i18n('Ton stockage en ligne ou le NAS de la maison (WebDAV), en https:// seulement. Le mot de passe est rangé chiffré dans 🔑 Mes clés.'))}</p>
                <label>${esc(i18n('Adresse WebDAV du dossier'))}<input type="text" name="dav_url" maxlength="500" inputmode="url" spellcheck="false" value="${esc(w.url || '')}" placeholder="https://nas.famille.example/remote.php/dav/files/moi/site/"></label>
                <label>${esc(i18n('Identifiant'))}<input type="text" name="dav_user" maxlength="120" spellcheck="false" autocomplete="off" value="${esc(w.user || '')}"></label>
                <label>${esc(i18n('Mot de passe'))}<input type="password" name="dav_pass" autocomplete="off" placeholder="${esc(w.has_password ? i18n('Gardé dans 🔑 Mes clés (laisse vide pour le garder)') : '')}"></label>
                <label class="checkbox-line"><input type="checkbox" name="dav_private"${w.private_ok ? ' checked' : ''}> ${esc(i18n('C’est un serveur de mon réseau (NAS de la maison)'))}</label>${w.has ? '<button type="button" class="button small secondary" data-pub-forget="webdav">× ' + esc(i18n('Oublier cet accès WebDAV')) + '</button>' : ''}</div>` : ''}
            ${s.available ? `<div class="form-grid one-column" data-pub-pane="sftp" hidden><p class="sw-hint">${esc(i18n('SFTP avec une clé : la clé privée est rangée chiffrée dans 🔑 Mes clés, jamais montrée. La clé publique du serveur est obligatoire : un autre serveur serait refusé.'))}</p>
                <label>${esc(i18n('Serveur'))}<input type="text" name="sftp_host" maxlength="253" spellcheck="false" value="${esc(s.host || '')}" placeholder="ssh.mon-hebergeur.fr"></label>
                <label>${esc(i18n('Port'))}<input type="number" name="sftp_port" min="1" max="65535" value="${Number(s.port) || 22}"></label>
                <label>${esc(i18n('Identifiant'))}<input type="text" name="sftp_user" maxlength="120" spellcheck="false" autocomplete="off" value="${esc(s.user || '')}"></label>
                <label>${esc(i18n('Dossier du site sur le serveur'))}<input type="text" name="sftp_dir" maxlength="200" spellcheck="false" value="${esc(s.dir || '/www/')}"></label>
                <label>${esc(i18n('Clé publique du serveur'))}<input type="text" name="sftp_hostkey" maxlength="2100" spellcheck="false" autocomplete="off" placeholder="${esc(s.hostkey ? i18n('Gardée ({t}) — colle-la pour la changer', {t: s.hostkey}) : 'ssh-ed25519 AAAA…')}"></label>
                <label>${esc(i18n('Ta clé privée'))}<textarea name="sftp_key" rows="4" maxlength="8000" autocomplete="off" spellcheck="false" class="avb-secret" placeholder="${esc(s.has_key ? i18n('Gardée dans 🔑 Mes clés (laisse vide pour la garder)') : '-----BEGIN OPENSSH PRIVATE KEY-----')}"></textarea></label>${s.has ? '<button type="button" class="button small secondary" data-pub-forget="sftp">× ' + esc(i18n('Oublier cet accès SFTP')) + '</button>' : ''}</div>` : ''}
            <details class="avb-adv" data-avb-pubjournal><summary>${esc(i18n('🔁 Journal des publications ▸'))}</summary>${journalHtml(st)}</details>
            <details class="avb-adv"><summary>${esc(i18n('🌐 Mon nom de domaine ▸'))}</summary>${st.domain ? `<p>${esc(i18n('Nom de domaine : {d}', {d: st.domain}))}</p>` : `<p class="avb-note">${esc(i18n('Pas encore de nom de domaine : 🚀 Diffusion → 🌐 Domaine.'))}</p>`}${guideHtml(st.domain)}</details>`;
    }
    function journalHtml(st) {
        const J = st.journal || []; if (!J.length) return `<p class="avb-note">${esc(i18n('Pas encore de publication.'))}</p>`;
        const NAME = {netlify: 'Netlify', github: 'GitHub Pages', ftps: i18n('FTP sécurisé'), webdav: 'WebDAV', sftp: 'SFTP'};
        return `<p class="avb-note">${esc(i18n('Seuls les fichiers changés partent ; ceux qui ont disparu sont effacés.'))}</p><ul class="avb-list">${J.map((e, i) => `<li><b>${esc(String(e.at || '').slice(0, 16).replace('T', ' '))}</b> · ${esc(NAME[e.provider] || e.provider)} · ${esc(i18n('{s} envoyé(s) sur {t}, {r} effacé(s)', {s: e.sent ?? 0, t: e.total ?? 0, r: e.removed ?? 0}))}${e.revert_of ? ' · ↶' : ''}
            ${i > 0 && e.snap ? `<button type="button" class="link-button" data-avb-revert="${esc(e.n)}" data-avb-prov="${esc(e.provider)}">↶ ${esc(i18n('revenir à cette publication'))}</button>` : ''}</li>`).join('')}</ul>${J.length > 1 && J[1].snap ? `<button type="button" class="button small secondary" data-avb-revert="${esc(J[1].n)}" data-avb-prov="${esc(J[1].provider)}">↶ ${esc(i18n('Revenir à la publication d’avant'))}</button>` : ''}`;
    }
    function pubOpen(d, st, ed) {
        addCss();
        d.addEventListener('click', async e => {
            const b = e.target.closest('[data-avb-revert]'); if (!b) return; e.preventDefault();
            busy(b, true, 'Envoi…');
            try {
                const r = await post('website_publish', {id: ed.id, provider: b.dataset.avbProv, revert: Number(b.dataset.avbRevert)}), res = r.result || r;
                toast(i18n('↶ Le site en ligne est revenu à la publication choisie ({s} fichier(s) envoyé(s)).', {s: res.sent}), 'success');
                const st2 = await api('website_publish_state', {id: ed.id}); const j = d.querySelector('[data-avb-pubjournal]'); if (j) j.innerHTML = `<summary>${esc(i18n('🔁 Journal des publications ▸'))}</summary>${journalHtml(st2)}`;
            } catch (err) { toast(err.message, 'error'); busy(b, false); }
        });
    }
    function pubBody(tab, form, st, body) {
        const v = n => form.elements[n]?.value?.trim() || '', U = UI();
        if (tab === 'webdav') {
            if (!httpsUrl(v('dav_url'))) { U.fail(form.elements.dav_url, i18n('⛔ Une adresse https:// (le WebDAV en clair n’est pas proposé).')); return false; }
            if (!v('dav_user')) { U.fail(form.elements.dav_user, i18n('⛔ Donne l’identifiant.')); return false; }
            if (!v('dav_pass') && !st.webdav?.has_password) { U.fail(form.elements.dav_pass, i18n('⛔ Donne le mot de passe.')); return false; }
            Object.assign(body, {url: v('dav_url'), user: v('dav_user'), pass: form.elements.dav_pass.value, private_ok: !!form.elements.dav_private?.checked});
        }
        if (tab === 'sftp') {
            if (!/^([a-z0-9-]+\.)+[a-z]{2,}$|^\d{1,3}(\.\d{1,3}){3}$/i.test(v('sftp_host'))) { U.fail(form.elements.sftp_host, i18n('⛔ Donne le nom du serveur (exemple : ssh.mon-hebergeur.fr).')); return false; }
            if (!v('sftp_user')) { U.fail(form.elements.sftp_user, i18n('⛔ Donne l’identifiant.')); return false; }
            if (!v('sftp_hostkey') && !st.sftp?.hostkey) { U.fail(form.elements.sftp_hostkey, i18n('⛔ Colle la clé publique du serveur (ssh-ed25519 AAAA…).')); return false; }
            if (!v('sftp_key') && !st.sftp?.has_key) { U.fail(form.elements.sftp_key, i18n('⛔ Colle ta clé privée.')); return false; }
            Object.assign(body, {host: v('sftp_host'), port: Number(v('sftp_port')) || 22, user: v('sftp_user'), dir: v('sftp_dir') || '/', hostkey: v('sftp_hostkey'), key: form.elements.sftp_key.value});
        }
        return true;
    }
    function pubDone(form, res) {
        const out = form.querySelector('[data-pub-out]'); if (!out || res.sent == null) return;
        out.insertAdjacentHTML('beforeend', `<p class="avb-note">🔁 ${esc(i18n('{s} fichier(s) envoyé(s), {u} inchangé(s), {r} effacé(s).', {s: res.sent, u: res.unchanged ?? 0, r: res.removed ?? 0}))}</p>`);
        if (form.elements.sftp_key) form.elements.sftp_key.value = '';
    }

    function addCss() {
        if (!root.document || document.querySelector('link[data-avb-css]') || document.querySelector('link[href*="site-web-avb.css"]')) return;
        const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'assets/css/site-web-avb.css?v=1'; l.dataset.avbCss = '1'; document.head.appendChild(l);
    }

    const API = {open, audit: auditDialog, clean, DEF, hash, trStatus, auditHtml: audit, fixOne, fixColor, draftOf, readDraft, guideHtml, httpsUrl, domainOf,
        pubTabs, pubPanes, pubOpen, pubBody, pubDone, presenter, remote};
    if (typeof module === 'object' && module.exports) module.exports = API;
    else {
        ext.siteAvb = API;
        if (root.document) { root.addEventListener('hashchange', remote); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', remote); else setTimeout(remote, 0); }
    }
})(typeof window !== 'undefined' ? window : globalThis);
