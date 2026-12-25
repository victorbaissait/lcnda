/* LCNDA — 🎢 Mouvement, les sorties (docs/design/videos-evolution.html, fonctions 17, 18 et 19). Le mouvement lui-même : heritage-diagram-course-mouvement.js.
 *   17. 🎬 vidéo MP4 ou WebM, 🎞 GIF, 🖼 une image par année (.zip), fond transparent possible : des choix de plus dans « ⤓ Exporter » (ext.diagramExportExtra),
 *       fabriqués par le moteur du Studio d'animation (ext.animExport.encodeFrames) ;
 *   18. 📤 vers tous les outils, par le menu commun (ext.sendTargets, ext.sendTo) : en film là où l'outil reçoit une vidéo, sinon l'image de l'année choisie ;
 *       le Studio d'animation, le site et le récit défilant restent liés au diagramme enregistré ;
 *   19. 🖱 une page à manipuler (.html, un seul fichier) et, sur le site, le bloc « diagramme » qui se lit, se met en pause et répond au survol
 *       (assets/js/site-course-vive.js, le même petit lecteur aux deux endroits).
 *  Tout ce qui sort est relu « pour partager » (resolveLive {share: true}) : ni vivants, ni confidentiels ; rien n'est demandé à Internet.
 *  API : ext.courseSorties = {openExport, send, toLayout, pack, packOf, pageHtml, rowsOf, planOf, makeFilm} · Essai : tests/test-course-mouvement.js */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const A = () => root.LCNDA_APP || {};
    const M = () => ext.courseMouvement;
    const DI = () => ext.diagramsInternals;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => A().toast?.(m, k);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════════ 19. Le paquet d'une course à manipuler : des dessins types, des nombres, des textes ═════════ */
    const NUMATTR = new Set(['x', 'y', 'x1', 'y1', 'x2', 'y2', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'dx', 'dy', 'font-size', 'opacity', 'fill-opacity', 'stroke-opacity', 'stroke-width', 'transform', 'd', 'points']);
    const unesc = s => String(s).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    const OKTAG = /^(svg|g|defs|clippath|lineargradient|radialgradient|stop|rect|circle|ellipse|line|polyline|polygon|path|text|tspan|title|desc|image|pattern|mask|use|filter|fe[a-z]+|marker)$/i;
    /** un SVG → {t (le dessin type), n: [nombres], s: [textes], css} */
    function cutSvg(svg) {
        const n = [], s = [], ids = new Map(), id = v => { if (!ids.has(v)) ids.set(v, '\uE002' + ids.size); return ids.get(v); }; let t = '', css = '', skip = '';
        (String(svg).replace(/<!--[\s\S]*?-->/g, '').match(/<[^>]+>|[^<]+/g) || []).forEach(tok => {
            if (tok[0] !== '<') { if (skip === 'style') { css += tok; return; } if (skip) return; if (!tok.trim()) return; t += '\uE001'; s.push(unesc(tok).slice(0, 600)); return; }
            const m = tok.match(/^<(\/?)([\w:-]+)([\s\S]*?)(\/?)>$/); if (!m) return; const [, end, tag, attrs, self] = m;
            if (skip) { if (end && tag === skip) skip = ''; return; }
            if (!OKTAG.test(tag)) { if (!end && !self) skip = tag; return; }
            if (end) { t += `</${tag}>`; return; }
            let out = '<' + tag; const top = tag === 'svg';
            for (const [, k, v] of attrs.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) {
                if (/^(on|data-|aria-)|^(tabindex|role|focusable|xmlns:?\w*)$/i.test(k)) continue;
                if (/^(xlink:)?href$/i.test(k)) { if (v[0] === '#') out += ` href="#${id(v.slice(1))}"`; else if (/^data:image\/(png|jpeg|webp|gif);base64,/.test(v)) { out += ' href="\uE003"'; s.push(v); } continue; }
                if (k === 'id') { out += ` id="${id(v)}"`; continue; }
                if (top && (k === 'width' || k === 'height')) continue;
                if (!top && NUMATTR.has(k)) { const r = /opacity|transform/.test(k) ? 1000 : 10; out += ` ${k}="${v.replace(/-?\d*\.?\d+(?:e-?\d+)?/gi, x => { n.push(Math.round(Number(x) * r) / r); return ' \uE000'; }).trim()}"`; continue; }
                out += ` ${k}="${v.replace(/url\(\s*(?:&quot;|')?#([\w:.-]+)(?:&quot;|')?\s*\)/g, (_, x) => `url(#${id(x)})`).replace(/url\((?!#)[^)]*\)/g, 'none')}"`;
            }
            t += out + (self ? '/>' : '>');
        });
        return {t, n, s, css};
    }
    /** pack([{svg, year}], {dur, hold}) → les données du petit lecteur (site-course-vive.js) */
    function pack(frames, {dur = 20, hold = 2} = {}) {
        const tm = new Map(), sm = new Map(), idx = (m, v) => { if (!m.has(v)) m.set(v, m.size); return m.get(v); }; let css = '';
        const f = frames.map(x => { const c = cutSvg(x.svg); css = css || c.css; return [idx(tm, c.t), Math.round(x.year * 1000) / 1000, c.n, c.s.map(v => idx(sm, v))]; });
        const vb = String(frames[0]?.svg || '').match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/);
        return {v: 1, w: Number(vb?.[1]) || 1280, h: Number(vb?.[2]) || 720, dur, hold, t: [...tm.keys()], s: [...sm.keys()], f, l: {play: T('Lire les années'), pause: T('Mettre en pause'), year: T('Année')}, ...(css ? {css} : {})};
    }
    /** le paquet d'un diagramme déjà relu pour partager ; limit : le poids à ne pas dépasser (moins d'images s'il le faut) */
    async function packOf(spec, {format = '', limit = 6e6} = {}) {
        await ext.courseDraw?.ready?.(spec); const F = M()?.film?.(spec); if (!F) return null;
        for (let n = clamp(Math.round(F.dur * 8), 40, 240); ; n = Math.floor(n / 2)) {
            const list = []; for (let i = 0; i <= n; i++) { const year = F.yearAt(F.dur * i / n); list.push({year, svg: await inline(F.svg(year, {format}), false)}); if (i % 20 === 19 && root.document) await new Promise(r => setTimeout(r, 0)); }
            const P = pack(list, {dur: F.dur, hold: F.hold}); P.still = list[n].svg; if (n <= 20 || JSON.stringify(P).length < limit) return P;
        }
    }
    /** les images de la base et les polices mises dans le dessin */
    async function inline(svg, fonts = true) { return ext.animRender?.inlineSvg ? ext.animRender.inlineSvg(svg, {fonts}) : svg; }

    const PAGE_CSS = ':root{color-scheme:light dark;--bg:#fff;--fg:#1d1d1f;--mute:#5f6368}@media(prefers-color-scheme:dark){:root{--bg:#17181a;--fg:#ececee;--mute:#a6abb2}}*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}main{max-width:1100px;margin:0 auto;padding:20px 16px 40px}h1{font-size:1.5rem;margin:0 0 6px}.mute{color:var(--mute);font-size:.9rem}';
    /** l'habit du lecteur (la page seule ; le site a le même dans sa feuille : lib/website.php) */
    const VIEW_CSS = '.lcc-view{background:#fff;color:#1d1d1f;border:1px solid #1d1d1f}.lcc-view svg{display:block;width:100%;height:auto;max-height:82vh}.lcc-view [tabindex]:focus-visible{outline:2px solid #1d1d1f}.lcc-bar{display:flex;gap:10px;align-items:center;margin:10px 0}.lcc-play{min-width:48px;min-height:44px;border:1px solid currentColor;border-radius:0;background:none;color:inherit;font-size:18px;cursor:pointer}.lcc-range{flex:1;min-width:0;min-height:32px;accent-color:currentColor}.lcc-year{font-weight:700;font-variant-numeric:tabular-nums;min-width:4ch;text-align:right}.lcc-tip{position:fixed;z-index:50;max-width:min(320px,90vw);padding:6px 9px;background:#1d1d1f;color:#fff;font-size:14px;pointer-events:none}';
    /** 🖱 la page web d'un seul fichier ; js : le texte de site-course-vive.js */
    function pageHtml(P, js, {title = '', subtitle = '', lang = 'fr'} = {}) {
        const {still = '', css = '', ...data} = P;
        return `<!doctype html>
<html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"><title>${esc(title)}</title><style>${PAGE_CSS}${VIEW_CSS}${css.replace(/<\//g, '')}</style></head>
<body><main><h1>${esc(title)}</h1>${subtitle ? `<p class="mute">${esc(subtitle)}</p>` : ''}
<div class="lc-course-vive" data-course="${esc(JSON.stringify(data))}">${still}</div>
<p class="mute">${esc(T('▶ pour lire, le curseur pour choisir une année ; passe la souris ou le doigt sur une barre, une courbe ou une bulle pour lire son chiffre.'))}</p>
<p class="mute">${esc(T('Aucune personne vivante ou confidentielle. Ce fichier se suffit : aucun lien vers Internet, aucun suivi.'))}</p></main>
<script>${String(js).replace(/<\/script/gi, '<\\/script')}</script></body></html>`;
    }
    const playerJs = async () => { const r = await fetch(root.document.querySelector('script[data-course-player]')?.dataset.coursePlayer || 'assets/js/site-course-vive.js?v=2'); if (!r.ok) throw new Error(T('Le lecteur de la page n’a pas pu être lu.')); return r.text(); };

    /** les chiffres, en lignes : [[Nom, Année, Valeur]…] */
    const rowsOf = spec => [[T('Nom'), T('Année'), T('Valeur')], ...(spec.rows || []).filter(r => r && (r.name || r.label)).map(r => [r.name ?? r.label, r.year ?? '', r.value ?? r.size ?? ''])];
    /** 📤 ce que reçoit chaque outil : [{t (la destination), kind}] — le film s'il le prend, sinon le dessin, l'image, puis les chiffres */
    const NOTFOR = ['compare', 'atelier', 'batch', 'ecriture', 'scanner', 'revealer', 'measure', 'metaw', 'redact', 'anim', 'anim-new', 'montage', 'slideshow', 'collage', 'gif'];
    const planOf = (targets = ext.sendTargets || []) => targets.filter(t => !NOTFOR.includes(t.key) && t.ready()).map(t => ({t, kind: ['video', 'svg', 'image', 'rows'].find(k => t.kinds.includes(k))})).filter(x => x.kind);

    ext.courseSorties = {pack, packOf, cutSvg, pageHtml, rowsOf, planOf, VIEW_CSS};
    if (typeof module === 'object' && module.exports) module.exports = ext.courseSorties;
    if (!root.document?.createElement) return;

    const kiosk = () => !!M()?.kiosk?.();
    const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    const share = async spec => { const I = DI(); if (!I?.resolveLive) throw new Error(T('Les diagrammes ne sont pas chargés.')); const s = await I.resolveLive(spec, {share: true}); await ext.courseDraw?.ready?.(s); return s; };
    const filmOf = s => { const F = M().film(s); if (!F) throw new Error(T('Il faut au moins deux années pour faire bouger ce diagramme.')); return F; };
    const loadImg = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(T('Image illisible.'))); i.src = src; });

    /* ═════════ 17. Vidéo, GIF, images ═════════ */
    const SIZE = {small: .5, normal: .75, big: 1}; // part de 1080p
    const dims = (fmt, k) => { const [w, h] = fmt === '1:1' ? [1080, 1080] : fmt === '9:16' ? [1080, 1920] : [1920, 1080]; return [w, h].map(v => Math.round(v * k / 2) * 2); };
    /** le peintre : une année → l'image, sur un canevas de W × H */
    function painter(F, W, H, {format, transparent}) {
        let key = '', img = null;
        return async (g, year) => { const k = year.toFixed(3);
            if (k !== key) { const svg = (await inline(F.svg(year, {format, transparent}))).replace(/(<svg[^>]*?)\swidth="[^"]*"/, '$1').replace(/(<svg[^>]*?)\sheight="[^"]*"/, '$1').replace('<svg', `<svg width="${W}" height="${H}"`); img = await loadImg('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(/<svg[^>]*\sxmlns=/.test(svg) ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"'))); key = k; }
            g.clearRect(0, 0, W, H); if (!transparent) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); } g.drawImage(img, 0, 0, W, H); };
    }
    /** makeFilm(spec relu, {format, kind: 'mp4' | 'webm' | 'gif', transparent, size, fps, onProgress, alive}) → {blob, ext} */
    async function makeFilm(spec, {format = '16:9', kind = 'mp4', transparent = false, size = 'normal', fps = 30, onProgress = null, alive = () => true} = {}) {
        const X = ext.animExport; if (!X?.encodeFrames) throw new Error(T('Le Studio d’animation n’est pas encore chargé : réessaie dans un instant.'));
        const F = filmOf(spec); let k = SIZE[size] || .75;
        if (kind === 'gif') { k = {small: .25, normal: .35, big: .5}[size] || .35; fps = Math.min(fps, 12, Math.max(4, Math.floor(320 / F.total))); } // un GIF pèse vite lourd : plus petit, moins d'images par seconde
        if (kind === 'mp4') transparent = false;
        const [W, H] = dims(format, k), paint = painter(F, W, H, {format, transparent});
        return X.encodeFrames({W, H, fps, total: F.total, format: kind, transparent, onProgress, draw: async (g, sec) => { if (!alive()) throw new Error(T('Arrêté.')); await paint(g, F.yearAt(sec)); }});
    }
    /** une image PNG d'une année */
    async function png(spec, year, {format = '', size = 'big', transparent = false} = {}) {
        const F = filmOf(spec), f = format || M().formatOf(spec), [W, H] = dims(f, SIZE[size] || 1), c = document.createElement('canvas'); c.width = W; c.height = H;
        await painter(F, W, H, {format: f, transparent})(c.getContext('2d'), clamp(year ?? F.to, F.from, F.to)); return new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error(T('Image illisible.')))), 'image/png'));
    }
    async function yearsZip(spec, {format, transparent, size, onProgress, alive, base}) {
        const F = filmOf(spec), [W, H] = dims(format, SIZE[size] || .75), paint = painter(F, W, H, {format, transparent}), c = document.createElement('canvas'), g = c.getContext('2d'), files = []; c.width = W; c.height = H;
        for (let i = 0; i < F.years.length; i++) { if (!alive()) throw new Error(T('Arrêté.')); await paint(g, F.years[i]); const b = await new Promise(r => c.toBlob(r, 'image/png')); files.push({name: `${base}-${F.years[i]}.png`, data: new Uint8Array(await b.arrayBuffer())}); onProgress?.((i + 1) / F.years.length); }
        return new Blob([ext.animExport.zip(files)], {type: 'application/zip'});
    }
    /** ce que la fenêtre « ⤓ Exporter » gagne pour une course (les autres diagrammes : rien ne change) */
    function extra({name, getSpec}) {
        const sp = getSpec(); if (!M()?.on?.(sp)) return null;
        const VID = ['mp4', 'webm', 'gif', 'frames'], fmt = M().formatOf(sp);
        const go = kind => async o => {
            const dlg = document.querySelector('dialog.ui-export[open]'), btn = dlg?.querySelector('[data-ui-go]'), alive = () => !dlg || dlg.isConnected, onProgress = k => { if (btn) btn.textContent = `⏳ ${Math.round(k * 100)} %`; }, f = o.fields || {};
            onProgress(0); const s = await share(getSpec()), opt = {format: f.cformat || fmt, transparent: f.cbg === 'clear', size: f.csize || 'normal', fps: Number(f.cfps) || 30, onProgress, alive};
            const out = kind === 'frames' ? {blob: await yearsZip(s, {...opt, base: o.base || 'course'}), ext: 'zip'} : await makeFilm(s, {...opt, kind});
            if (!alive()) return; download(out.blob, `${o.base || 'course'}.${out.ext}`);
            if (o.saveCopy && A().importMediaFile && kind !== 'frames') { try { await A().importMediaFile(new File([out.blob], `${o.base || 'course'}.${out.ext}`, {type: out.blob.type}), [kind === 'gif' ? 'image' : 'video']); toast(T('Une copie est rangée dans les médias.')); } catch (e) { toast(e.message, 'error'); } }
            else toast(T('✓ C’est prêt : {name}', {name: `${o.base || 'course'}.${out.ext}`}));
        };
        const page = async o => { const s = await share(getSpec()), P = await packOf(s, {format: o.fields?.cformat || fmt}); if (!P) throw new Error(T('Il faut au moins deux années pour faire bouger ce diagramme.'));
            download(new Blob([pageHtml(P, await playerJs(), {title: s.o?.title || name || T('Course animée'), subtitle: s.o?.subtitle || '', lang: document.documentElement.lang || 'fr'})], {type: 'text/html;charset=utf-8'}), `${o.base || 'course'}.html`); toast(T('✓ C’est prêt : {name}', {name: `${o.base || 'course'}.html`})); };
        const X = {quality: false, copy: true}, on = l => id => l.includes(id);
        return {fields: [
            {id: 'cformat', label: T('Forme de l’image'), value: fmt, options: [['16:9', T('Large (16:9)')], ['1:1', T('Carré')], ['9:16', T('Vertical (9:16)')]], show: on([...VID, 'course-page'])},
            {id: 'cbg', label: T('Fond'), value: sp.o?.bg === 'transparent' ? 'clear' : '', options: [['', T('Comme le diagramme')], ['clear', T('Transparent (à poser sur une autre vidéo)')]], show: on(['webm', 'gif', 'frames'])},
            {id: 'csize', label: T('Taille'), value: 'normal', options: [['small', T('Petite (rapide, légère)')], ['normal', T('Normale')], ['big', T('Grande (1080p, plus lourde)')]], show: on(VID)},
            {id: 'cfps', label: T('Images par seconde'), value: '30', options: [['15', '15'], ['24', '24'], ['30', '30'], ['60', '60']], show: on(['mp4', 'webm'])}],
        formats: [{id: 'mp4', label: '🎬 ' + T('Vidéo MP4'), hint: T('lue partout ; jamais de fond transparent'), ext: 'mp4', goLabel: '🎬 ' + T('Fabriquer la vidéo'), ...X, run: go('mp4')},
            {id: 'webm', label: '🎬 ' + T('Vidéo WebM'), hint: T('légère, fond transparent possible'), ext: 'webm', goLabel: '🎬 ' + T('Fabriquer la vidéo'), ...X, run: go('webm')},
            {id: 'gif', label: '🎞 ' + T('GIF animé'), hint: T('pour un message ; petit et sans son'), ext: 'gif', goLabel: '🎞 ' + T('Fabriquer le GIF'), ...X, run: go('gif')},
            {id: 'frames', label: '🖼 ' + T('Une image par année'), hint: T('des PNG dans un .zip'), ext: 'zip', goLabel: '🖼 ' + T('Fabriquer les images'), ...X, copy: false, run: go('frames')},
            {id: 'course-page', label: '🖱 ' + T('Page à manipuler'), hint: T('lecture, curseur, chiffres au survol ; un seul fichier'), ext: 'html', goLabel: '🖱 ' + T('Fabriquer la page'), ...X, copy: false, run: page}]};
    }
    const before = ext.diagramExportExtra;
    ext.diagramExportExtra = o => { const a = before ? before(o) : null; let b = null; try { b = extra(o); } catch (e) { console.error(e); } if (!b) return a; return {...(a || {}), fields: [...(a?.fields || []), ...b.fields], formats: [...b.formats, ...(a?.formats || [])]}; };
    const openExport = ({name = '', getSpec, value = 'mp4'}) => DI()?.exportDialog?.(name, getSpec, {value});

    /* ═════════ 18. 📤 Vers tous les outils ═════════ */
    async function send({spec, name = '', id = 0, year = null, anchor = null}) {
        if (kiosk()) return;
        if (ext.titreGarde && !await ext.titreGarde([name, spec.o?.title, spec.o?.subtitle])) return; // un nom de vivant dans le titre : on prévient
        const U = root.LCNDA_UI, title = name || spec.o?.title || T('Course animée'), y = Math.floor((year ?? filmOf(spec).to) + 1e-6);
        const busy = async (label, fn) => { const old = anchor?.textContent; if (anchor) anchor.disabled = true; const prog = k => { if (anchor) anchor.textContent = `⏳ ${label} ${Math.round(k * 100)} %`; }; prog(0); try { return await fn(prog); } catch (e) { toast(e.message || String(e), 'error'); } finally { if (anchor) { anchor.disabled = false; anchor.textContent = old; } } };
        const run = ({t, kind}) => busy(kind === 'video' ? T('Le film') : T('L’image'), async prog => {
            const s = await share(spec), to = {to: t.key, title: kind === 'video' ? title : `${title} — ${y}`, anchor};
            if (kind === 'video') { const cap = await ext.animExport.capabilities(1440, 810), out = await makeFilm(s, {format: M().formatOf(s), kind: cap.webcodecs && cap.avc ? 'mp4' : 'webm', onProgress: prog}); return ext.sendTo('video', {blob: out.blob}, to); }
            if (kind === 'rows') return ext.sendTo('rows', {rows: rowsOf(s), name: title}, to);
            if (kind === 'svg') return ext.sendTo('svg', {svg: await inline(filmOf(s).svg(year ?? filmOf(s).to, {format: M().formatOf(s)})), name: to.title}, to);
            return ext.sendTo('image', {blob: await png(s, year)}, to); });
        const what = {video: T('en film'), svg: T('le dessin de {y}', {y}), image: T('l’image de {y}', {y}), rows: T('les chiffres')}, items = [];
        if (ext.openAnimStudio) items.push({icon: '🎞', label: T('Dans un nouveau film du Studio d’animation'), help: id ? T('en film, reste lié au diagramme') : T('en film'), run: () => busy('', async () => ext.openAnimStudio({diagram: {spec: id ? spec : await share(spec), name: title, id}}))});
        const story = anchor?.closest?.('.h-dg-dlg')?.querySelector('[data-dg-story]:not([hidden])'); if (story) items.push({icon: '📖', label: T('Récit défilant'), help: T('des étapes qui suivent les années, dans ce diagramme'), run: () => story.click()});
        if (id && ext.siteReceive) items.push({icon: '🖱', label: T('Sur mon site, à manipuler…'), help: T('lecture, curseur, chiffres au survol ; reste lié au diagramme'), run: () => ext.siteReceive({type: 'diagram', diagram: {id, name: title}, name: title}, {anchor})});
        let last = ''; planOf().forEach(x => { if (x.t.group !== last && items.length) items.push('-'); last = x.t.group; items.push({icon: x.t.icon, label: T(x.t.label), help: what[x.kind], run: () => run(x)}); });
        if (!items.length) return toast(T('Aucun outil ne peut recevoir ça pour l’instant.'), 'error');
        U?.menuAt?.(anchor || document.body, items, {title: T('Envoyer vers…')});
    }
    async function toLayout({spec, name = '', year = null}) {
        if (!ext.diagramPlus7?.toLayout) return toast(T('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try { const s = await share(spec), F = filmOf(s); await ext.diagramPlus7.toLayout(await inline(F.svg(year ?? F.to)), {...s, o: {...s.o, title: s.o?.title || name}}); } catch (e) { toast(e.message || String(e), 'error'); }
    }
    Object.assign(ext.courseSorties, {openExport, send, toLayout, makeFilm, png, extra, playerJs});
})();
