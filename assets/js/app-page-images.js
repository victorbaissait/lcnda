/* LCNDA — 🌐 « Page web (.html) » : les images sont DANS le fichier, pour qu'on les voie quand on l'envoie à quelqu'un.
 * Toutes les sorties .html de l'app finissent par un lien « télécharger » : il est rattrapé ici, en un seul endroit. Si la page cite
 * des images de l'ordinateur (media/…, assets/…, vignettes) ou des feuilles de style, elles sont lues, réduites (1 600 points au plus
 * sur le grand côté, réglable) et mises dans le fichier ; le poids est annoncé avant ; au-delà d'un poids de courriel, le .zip est
 * proposé. Une image confidentielle ou masquée n'y entre jamais (api.php?action=photo_orig_share_check).
 * window.LCNDA_PAGE_IMAGES = {refs, build, needs} (aussi require() dans Node : tests/test-choix-photos.js). */
(function (root, factory) {
    const M = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = M;
    if (root) { root.LCNDA_PAGE_IMAGES = M; if (root.document) M.install(); }
})(typeof window !== 'undefined' ? window : null, function (root) {
    'use strict';
    const T = (s, v) => (root?.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const SIDES = [800, 1200, 1600], KEY = 'genealogie-page-images';
    const HEAVY = () => (root?.LCNDA_CONVERT?.MAIL_MB || 10) * 1048576;
    const unent = s => s.replace(/&amp;/g, '&').replace(/&#0?39;|&apos;/g, '\'').replace(/&quot;/g, '"');

    /** l'adresse dans la page → ce que c'est : {url, name?, id?} pour une image de cet ordinateur ; null sinon (Internet, ancre…) */
    function local(value, base) {
        const v = unent(String(value).trim());
        if (/^(data:|#|mailto:|javascript:)/i.test(v) || !v) return null; // déjà dans la page (panorama, carte à agrandir…) : elle garde sa taille
        let u; try { u = new URL(v, base); } catch (_) { return null; }
        const b = new URL(base);
        if (u.origin !== b.origin) return null;
        const dir = b.pathname.replace(/[^/]*$/, '');
        const path = u.pathname.startsWith(dir) ? u.pathname.slice(dir.length) : u.pathname.slice(1);
        if (path.startsWith('media/')) { let name; try { name = decodeURIComponent(path.slice(6)); } catch (_) { return null; } return {url: u.href, name}; }
        if (path.startsWith('assets/')) return {url: u.href};
        if (path === 'api.php') { const id = Number(u.searchParams.get('m') || u.searchParams.get('media_id') || 0); return /thumb|tile|media/.test(u.searchParams.get('action') || '') ? {url: u.href, id} : null; }
        return null;
    }
    /** les images citées (<img>, <image>, url()) → Map(valeur écrite → ce qu'elle désigne) */
    function refs(html, base) {
        const out = new Map();
        const add = v => { const x = local(v, base); if (x) out.set(v, x); };
        for (const tag of html.match(/<(?:img|image|source)\b[^>]*>/gi) || []) for (const m of tag.matchAll(/\s(?:src|href|xlink:href)\s*=\s*(["'])([\s\S]*?)\1/gi)) add(m[2]);
        for (const m of html.matchAll(/url\(\s*(&quot;|&#39;|["']?)([^)"']*?(?:\([^)]*\)[^)"']*?)*)\1\s*\)/gi)) if (/media\//.test(m[2])) add(m[2]);
        return out;
    }
    const sheets = html => [...html.matchAll(/<link\b[^>]*rel=["']stylesheet["'][^>]*>/gi)].map(m => ({tag: m[0], href: unent((/href=(["'])([\s\S]*?)\1/i.exec(m[0]) || [])[2] || '')})).filter(x => x.href);
    const needs = (html, base) => refs(html, base).size > 0 || sheets(html).length > 0;

    /* ═════ la mise en forme : seulement les règles dont les classes sont dans la page (toutes les feuilles de l'app pèsent 8 Mo) ═════ */
    /** « .a:not(.b), .c » → les morceaux séparés par une virgule, sans ce qui est entre parenthèses (là, une classe absente n'empêche rien) */
    const selectors = sel => { const out = ['']; let depth = 0; for (const c of sel) { if (c === '(') depth++; else if (c === ')') depth--; else if (!depth) { if (c === ',') out.push(''); else out[out.length - 1] += c; } } return out; };
    const serves = (sel, words) => !words || selectors(sel).some(one => (one.match(/[.#](?:\\.|[\w-]|[^\x00-\x7f])+/g) || []).every(w => words.has(w.replace(/\\/g, ''))));
    /** les règles gardées, en texte ; frames : les animations, reprises ensuite si une règle gardée les cite */
    function kept(rules, words, frames) {
        let out = '';
        for (const r of rules) {
            if (r.selectorText !== undefined) { if (serves(r.selectorText, words)) out += r.cssText + '\n'; }
            else if (r.styleSheet) { try { out += kept(r.styleSheet.cssRules, words, frames); } catch (_) {} }
            else if (/^@(-webkit-)?keyframes/.test(r.cssText)) frames.set(r.name, r.cssText);
            else if (/^@font-face/.test(r.cssText)) { if (/url\(["']?data:/.test(r.cssText)) out += r.cssText + '\n'; } // ses fichiers restent dans l'app
            else if (r.cssRules) { const inside = kept(r.cssRules, words, frames); if (inside) out += r.cssText.slice(0, r.cssText.indexOf('{') + 1) + '\n' + inside + '}\n'; }
            else out += r.cssText + '\n';
        }
        return out;
    }
    /** une page, ses feuilles de style → le texte de chacune, réduit à ce qui sert (déjà lues par l'app : rien à redemander) */
    async function styles(html, base, list) {
        let words = null;
        if (!/<script\b/i.test(html)) { // une page qui a un programme peut poser d'autres classes : tout est gardé
            words = new Set();
            for (const e of new root.DOMParser().parseFromString(html, 'text/html').querySelectorAll('[class], [id]')) { e.classList.forEach(c => words.add('.' + c)); if (e.id) words.add('#' + e.id); }
        }
        const frames = new Map(), here = new Map([...root.document.styleSheets].filter(s => s.href).map(s => [s.href, s]));
        const texts = await Promise.all(list.map(async s => {
            try {
                const u = new URL(s.href, base); if (u.origin !== new URL(base).origin) return '';
                let rules = null; try { rules = here.get(u.href)?.cssRules || null; } catch (_) {}
                if (!rules) { const r = await fetch(u.href); if (!r.ok) return ''; const own = new root.CSSStyleSheet(); own.replaceSync((await r.text()).replace(/@import[^;]+;/gi, '')); rules = own.cssRules; }
                const media = here.get(u.href)?.media?.mediaText, text = kept(rules, words, frames);
                return text && media && media !== 'all' ? `@media ${media} {\n${text}}\n` : text;
            } catch (_) { return ''; }
        }));
        const all = texts.join('\n'), used = [...frames].filter(([name]) => all.includes(name)).map(([, text]) => text).join('\n');
        if (used && texts.length) texts[0] = used + '\n' + texts[0];
        return texts.map(t => t.replace(/<\/style/gi, '<\\/style'));
    }

    async function shrink(blob, side) {
        if (!/^image\/(jpeg|png|webp|bmp|avif)/.test(blob.type)) return blob;
        let bm; try { bm = await root.createImageBitmap(blob, {imageOrientation: 'from-image'}); } catch (_) { return blob; }
        const k = Math.min(1, side / Math.max(bm.width, bm.height));
        const c = root.document.createElement('canvas'); c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
        // un fond transparent le reste (PNG, WebP) ; les autres deviennent des JPEG
        const type = blob.type === 'image/png' || blob.type === 'image/webp' ? blob.type : 'image/jpeg', ctx = c.getContext('2d');
        if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); }
        ctx.drawImage(bm, 0, 0, c.width, c.height); bm.close?.();
        const out = await new Promise(ok => c.toBlob(ok, type, 0.85));
        // réenregistrée, l'image ne garde ni position GPS ni appareil ; plus petite et plus légère, ou rien à retirer : sinon l'ancienne
        return out && (blob.type !== 'image/png' || k < 1 || out.size < blob.size) ? out : blob;
    }
    const b64 = async blob => { const u = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return root.btoa(s); };
    async function hiddenOf(list) {
        const names = [...new Set(list.map(x => x.name).filter(Boolean))], ids = [...new Set(list.map(x => x.id).filter(Boolean))];
        const hidden = new Set(), hiddenIds = new Set();
        for (let i = 0; i < Math.max(names.length, ids.length); i += 40) {
            const r = await root.LCNDA_APP.api('photo_orig_share_check', {names: JSON.stringify(names.slice(i, i + 40)), ids: ids.slice(i, i + 40).join(',')});
            if (!r.hidden) return null;
            r.hidden.forEach(n => hidden.add(n)); (r.ids || []).forEach(n => hiddenIds.add(n));
        }
        return x => (x.name && hidden.has(x.name)) || (x.id && hiddenIds.has(x.id));
    }

    /** html → {html (tout dedans), zip: [fichiers], n, size, left} */
    async function build(html, {base, side = 1600, progress = null} = {}) {
        const found = refs(html, base);
        const list = [...found.values()];
        const isHidden = list.length ? await hiddenOf(list) : () => false;
        const done = new Map(), files = []; let n = 0, left = 0, i = 0;
        for (const [written, x] of found) {
            progress?.(++i, found.size);
            if (!isHidden || isHidden(x)) { done.set(written, null); left++; continue; }
            if (done.has(x.url)) { done.set(written, done.get(x.url)); continue; }
            try {
                const r = await fetch(x.url); if (!r.ok) throw new Error('');
                const raw = await r.blob(); if (!/^image\//.test(raw.type)) throw new Error('');
                const blob = await shrink(raw, side);
                const file = `images/image-${++n}.${(blob.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg').replace('svg+xml', 'svg')}`;
                files.push({name: file, data: new Uint8Array(await blob.arrayBuffer()), store: true});
                const v = {url: `data:${blob.type};base64,${await b64(blob)}`, file};
                done.set(written, v); done.set(x.url, v);
            } catch (_) { done.set(written, null); left++; }
        }
        let css = html;
        const read = sheets(html), texts = read.length ? await styles(html, base, read) : [];
        read.forEach((s, k) => { css = css.replace(s.tag, () => (texts[k] ? `<style>${texts[k]}</style>` : '')); });
        css = css.replace(/<base\b[^>]*>/gi, '');
        const writtenList = [...found.keys()].sort((a, b) => b.length - a.length);
        const none = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw==';
        // seulement dans les images et les url() : un lien « <a href> » ne porte pas une deuxième fois le poids
        const put = key => css.replace(/<(?:img|image|source)\b[^>]*>|url\([^)]*(?:\)[^)"']*)*?\)/gi, part => writtenList.reduce((out, w) => (out.includes(w) ? out.split(w).join(done.get(w) ? done.get(w)[key] : none) : out), part));
        const inline = put('url');
        return {html: inline, zip: files, page: () => put('file'), n, left, size: new Blob([inline]).size};
    }

    /* ═════ la fenêtre : « voici le poids » ═════ */
    const sizeText = n => (root.LCNDA_CONVERT?.sizeText ? root.LCNDA_CONVERT.sizeText(n) : `${Math.max(0.1, Math.round(n / 104857.6) / 10)} Mo`);
    const savedSide = () => { try { const v = Number(JSON.parse(root.localStorage.getItem(KEY))); return SIDES.includes(v) ? v : 1600; } catch (_) { return 1600; } };
    function give(blob, name) {
        const a = root.document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.dataset.pageImages = '1';
        root.document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    }
    async function propose(html, name) {
        const base = root.location.href.replace(/[#?].*$/, '');
        const UI = root.LCNDA_UI || {}, ext = root.LCNDA_EXT || {};
        let side = savedSide(), result = null, turn = 0;
        if (!ext.openDialog) return give(new Blob([html], {type: 'text/html'}), name);
        const spin = () => (UI.spinner ? UI.spinner(T('Les images entrent dans le fichier…')) : esc(T('Les images entrent dans le fichier…')));
        const show = async box => {
            const mine = ++turn; result = null; box.innerHTML = spin();
            let r; try { r = await build(html, {base, side}); } catch (e) { if (mine === turn) box.innerHTML = `<p class="error-text">${esc(e.message)}</p>`; return; }
            if (mine !== turn || !box.isConnected) return;
            result = r;
            box.innerHTML = `<p><b>${esc(T('Poids du fichier : {s} · images dedans : {n}', {s: sizeText(r.size), n: r.n}))}</b></p>
                ${r.left ? `<p class="muted">${esc(T('Images laissées de côté (confidentielles, masquées ou introuvables) : {n}', {n: r.left}))}</p>` : ''}
                ${r.size > HEAVY() && root.LCNDA_SHEET?.makeZip ? `<p>${esc(T('C’est lourd pour un courriel. Le .zip contient la page et ses images à côté : il faut l’ouvrir avant de lire la page.'))}</p><p><button type="button" class="button secondary" data-pi-zip>${esc(T('📦 Télécharger en .zip'))}</button></p>` : ''}`;
            box.querySelector('[data-pi-zip]')?.addEventListener('click', async () => {
                const zip = await root.LCNDA_SHEET.makeZip([{name: name.replace(/\.[^.]+$/, '') + '.html', data: result.page()}, ...result.zip], 'application/zip');
                give(zip instanceof Blob ? zip : new Blob([zip], {type: 'application/zip'}), name.replace(/\.[^.]+$/, '') + '.zip');
                box.closest('dialog')?.close();
            });
        };
        ext.openDialog({eyebrow: T('🌐 Page web'), title: T('Les images dans le fichier'), submitLabel: T('⤓ Télécharger la page'), closeLabel: T('Annuler'),
            body: `<label>${esc(T('Grand côté des images'))}<select data-pi-side>${SIDES.map(s => `<option value="${s}"${s === side ? ' selected' : ''}>${esc(T('{n} points', {n: s}))}</option>`).join('')}</select></label><div data-pi-box role="status"></div>`,
            onOpen: dlg => {
                const box = dlg.querySelector('[data-pi-box]');
                dlg.querySelector('[data-pi-side]').addEventListener('change', e => { side = Number(e.target.value); try { root.localStorage.setItem(KEY, JSON.stringify(side)); } catch (_) {} show(box); });
                setTimeout(() => show(box), 0);
            },
            onSubmit: () => { if (!result) return false; give(new Blob([result.html], {type: 'text/html;charset=utf-8'}), name); return true; }});
    }

    /** l'outil a déjà mis ses images dans le fichier (l'atelier de mise en page) et les autres n'existent plus : rien à demander */
    async function absentes(found) {
        for (const x of new Map([...found.values()].map(v => [v.url, v])).values()) {
            try { const r = await fetch(x.url); if (r.ok && /^image\//.test(r.headers.get('content-type') || '')) return false; } catch (_) { /* introuvable */ }
        }
        return true;
    }

    /* ═════ rattraper le lien « télécharger » ═════ */
    function install() {
        if (root.URL.createObjectURL.__lcndaPage) return;
        const made = new Map(), create = root.URL.createObjectURL.bind(root.URL);
        const wrapped = blob => {
            const url = create(blob);
            if (blob && /^text\/html/i.test(blob.type || '')) { made.set(url, blob); if (made.size > 8) made.delete(made.keys().next().value); }
            return url;
        };
        wrapped.__lcndaPage = true;
        root.URL.createObjectURL = wrapped;
        const take = a => {
            if (!a.download || !/\.html?$/i.test(a.download) || a.dataset.pageImages) return false;
            const blob = made.get(a.href); if (!blob) return false;
            const name = a.download;
            const base = root.location.href.replace(/[#?].*$/, '');
            blob.text().then(async html => {
                const reste = refs(html, base);
                if (reste.size && !(/data:image\//.test(html) && await absentes(reste))) return propose(html, name);
                // aucune image : rien à demander, seule la mise en forme entre dans le fichier
                give(sheets(html).length ? new Blob([(await build(html, {base})).html], {type: 'text/html;charset=utf-8'}) : blob, name);
            }).catch(() => give(blob, name));
            return true;
        };
        const click = root.HTMLAnchorElement.prototype.click;
        root.HTMLAnchorElement.prototype.click = function () { if (!take(this)) click.call(this); };
    }

    return {refs, needs, build, install, propose, SIDES};
});
