/* LCNDA — 🎞 Faiseur de GIF (maquette approuvée : docs/design/petits-outils.html, partie 2).
 *  La version complète du « 🎞 GIF simple » du Montage (heritage-gif-simple.js, qui reste là pour quelques photos en boucle) :
 *   - partir de 🖼 images (médias de l'app ou fichiers de l'ordinateur), d'un 🎬 bout de vidéo (début, durée, images par seconde),
 *     ou d'une 🧩 animation du Studio d'animation (moteur ext.animRender) ;
 *   - la bande des images : une durée par image, ⠿ glisser pour ranger (ou ← →), ⧉ dupliquer, × enlever (↶ Annuler) ;
 *   - vitesse, effets (aucun, fondu, aller-retour, zoom doux), une légende ou un texte façon mème (ext.memes.draw), taille, boucle ;
 *   - ⚙️ Réglages avancés (fermés au départ) : couleurs 256 → 32, tramage, images par seconde des effets, recadrage, et d'autres
 *     sorties : WebP animé, APNG, petite vidéo MP4 / WebM (ext.animExport.encodeFrames, l'export vidéo de l'app) — chacune avec
 *     sa ligne « ✓ · ✗ » ;
 *   - poids estimé, aperçu, ⤓ ou 💾 rangé dans les médias (ext.saveFileToMedia, ↶ Annuler).
 *  Le GIF est fabriqué par l'encodeur qui existait déjà (ext.animExport.gif, heritage-anim-export.js : délais par image, nombre de
 *  couleurs, tramage et nombre de tours y ont été ajoutés) : pas de deuxième fabricant de GIF. WebP animé et APNG : les images de
 *  la toile du navigateur (PNG, WebP) rangées dans le conteneur animé (apng(), webpAnim() ci-dessous).
 *    ext.gifMaker = {open({images: [{src, name, mediaId?}], text: {mode, top, bottom}}), sequence, apng, webpAnim, OUTS}
 *  Réglages : genealogie-petits-outils → gif. Rien n'est envoyé en ligne. Essai : tests/test-petits-outils-a.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const PO = () => ext.petitsOutils;
    const EX = () => ext.animExport;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const te = new TextEncoder();
    const concat = parts => { const n = parts.reduce((s, p) => s + p.length, 0), out = new Uint8Array(n); let o = 0; parts.forEach(p => { out.set(p, o); o += p.length; }); return out; };
    const loadImg = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error(T('Image illisible.'))); i.src = src; });
    const fmtKo = b => (b >= 1048576 ? T('{n} Mo', {n: (b / 1048576).toLocaleString(undefined, {maximumFractionDigits: 1})}) : T('{n} Ko', {n: String(Math.max(1, Math.round(b / 1024)))}));
    const MAX_FRAMES = 300;

    /* ═════ les conteneurs animés (APNG, WebP) : les images une par une viennent de la toile ═════ */
    const be32 = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255], be16 = v => [(v >> 8) & 255, v & 255];
    const le32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255], le24 = v => [v & 255, (v >> 8) & 255, (v >> 16) & 255];
    /** les morceaux d'un PNG → [{type, data}] */
    function pngChunks(u8) {
        const out = [], dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let p = 8;
        while (p + 8 <= u8.length) { const len = dv.getUint32(p), type = String.fromCharCode(...u8.subarray(p + 4, p + 8)); out.push({type, data: u8.subarray(p + 8, p + 8 + len)}); p += 12 + len; if (type === 'IEND') break; }
        return out;
    }
    /** apng({w, h, pngs: [Uint8Array PNG], delays: [centièmes de s], loops (0 = sans fin)}) → Uint8Array */
    function apng({w, h, pngs, delays, loops = 0}) {
        const crc = EX().crc32, chunk = (type, data) => { const td = concat([te.encode(type), data instanceof Uint8Array ? data : Uint8Array.from(data)]); return concat([Uint8Array.from(be32(td.length - 4)), td, Uint8Array.from(be32(crc(td)))]); };
        const first = pngChunks(pngs[0]), ihdr = first.find(c => c.type === 'IHDR');
        const parts = [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr.data), chunk('acTL', [...be32(pngs.length), ...be32(loops)])];
        let seq = 0;
        pngs.forEach((png, i) => {
            const d = clamp(Math.round(delays[i] || 10), 1, 65535);
            parts.push(chunk('fcTL', [...be32(seq++), ...be32(w), ...be32(h), ...be32(0), ...be32(0), ...be16(d), ...be16(100), 0, 0]));
            pngChunks(png).filter(c => c.type === 'IDAT').forEach(c => parts.push(i === 0 ? chunk('IDAT', c.data) : chunk('fdAT', concat([Uint8Array.from(be32(seq++)), c.data]))));
        });
        parts.push(chunk('IEND', []));
        return concat(parts);
    }
    /** les morceaux d'un WebP (RIFF) → [{type, data}] */
    function webpChunks(u8) {
        const out = [], dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let p = 12;
        while (p + 8 <= u8.length) { const type = String.fromCharCode(...u8.subarray(p, p + 4)), len = dv.getUint32(p + 4, true); out.push({type, data: u8.subarray(p + 8, p + 8 + len)}); p += 8 + len + (len & 1); }
        return out;
    }
    /** webpAnim({w, h, webps: [Uint8Array WebP], delays: [centièmes de s], loops}) → Uint8Array (VP8X + ANIM + ANMF) */
    function webpAnim({w, h, webps, delays, loops = 0}) {
        const ch = (type, data) => { const d = data instanceof Uint8Array ? data : Uint8Array.from(data); return concat([te.encode(type), Uint8Array.from(le32(d.length)), d, d.length & 1 ? Uint8Array.of(0) : new Uint8Array(0)]); };
        const frames = webps.map((b, i) => {
            const cs = webpChunks(b).filter(c => ['VP8 ', 'VP8L', 'ALPH'].includes(c.type)), ms = clamp(Math.round((delays[i] || 10) * 10), 1, 16777215);
            return ch('ANMF', concat([Uint8Array.from([...le24(0), ...le24(0), ...le24(w - 1), ...le24(h - 1), ...le24(ms), 0b10]), ...cs.map(c => ch(c.type, c.data))]));
        });
        const body = concat([te.encode('WEBP'), ch('VP8X', [0x12, 0, 0, 0, ...le24(w - 1), ...le24(h - 1)]), ch('ANIM', [255, 255, 255, 255, loops & 255, (loops >> 8) & 255]) /* fond blanc, nombre de tours (0 = sans fin) */, ...frames]);
        return concat([te.encode('RIFF'), Uint8Array.from(le32(body.length)), body]);
    }
    const canWebp = (() => { let v = null; return () => { if (v === null) { try { const c = document.createElement('canvas'); c.width = c.height = 2; v = c.toDataURL('image/webp').startsWith('data:image/webp'); } catch (_) { v = false; } } return v; }; })();

    /* ═════ la suite des images à fabriquer ═════ */
    const frameList = (n, boom) => (ext.gifSimple?.frameList ? ext.gifSimple.frameList(n, boom) : Array.from({length: n}, (_, i) => i)); // l'ordre aller-retour du GIF simple
    const RATIOS = {square: 1, 43: 3 / 4, 169: 9 / 16, 916: 16 / 9};
    const srcW = f => f.img.naturalWidth || f.img.videoWidth || f.img.width, srcH = f => f.img.naturalHeight || f.img.videoHeight || f.img.height;
    /** la taille de sortie : largeur choisie (ou celle de la 1re image), forme du recadrage */
    function sizeOf(G, frames) {
        const f0 = frames[0], w0 = f0 ? srcW(f0) : 480, h0 = f0 ? srcH(f0) : 360;
        let w = Number(G.size) || Math.min(1280, w0); w = clamp(Math.round(w), 64, 1920);
        const r = RATIOS[G.crop] ?? (h0 / w0 || .75), h = clamp(Math.round(w * r), 32, 1920);
        return {w: w - (w % 2), h: h - (h % 2)};
    }
    function paint(g, w, h, f, alpha = 1, zoom = 1) {
        if (!f?.img) return; const iw = srcW(f), ih = srcH(f), k = Math.max(w / iw, h / ih) * zoom, dw = iw * k, dh = ih * k;
        g.globalAlpha = alpha; g.drawImage(f.img, (w - dw) / 2, (h - dh) / 2, dw, dh); g.globalAlpha = 1;
    }
    function textOn(g, w, h, X) {
        if (!X || X.mode === 'none') return;
        if (X.mode === 'meme' && ext.memes?.draw) return ext.memes.draw(g, w, h, {top: X.top, bottom: X.bottom, style: 'classic', font: 'anton', size: 11, stroke: 8, caps: true});
        const t = [X.top, X.bottom].filter(s => String(s || '').trim()).join(' — '); if (!t) return;
        let s = Math.round(h * .08); do { g.font = `700 ${s}px Georgia, serif`; if (g.measureText(t).width <= w * .9) break; s--; } while (s > 8);
        g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, h - s * 1.8, w, s * 1.8); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, h - s * .9);
    }
    /** sequence(G, frames) → [{a, b, t, zoom, cs}] : chaque image fabriquée (a, b : les images mêlées ; t : part de b ; cs : centièmes de s) */
    function sequence(G, frames) {
        const n = frames.length; if (!n) return [];
        const order = frameList(n, G.effect === 'boom'), sp = clamp(Number(G.speed) || 1, .1, 10), fps = clamp(Number(G.fps) || 10, 2, 30), out = [];
        order.forEach((i, j) => {
            const d = clamp(Number(frames[i].dur) || .5, .02, 30) / sp;
            if (G.effect === 'zoom') { const k = clamp(Math.round(d * fps), 1, 24); for (let s = 0; s < k; s++) { const p = k > 1 ? s / (k - 1) : 0; out.push({a: i, zoom: 1 + .08 * (j % 2 ? 1 - p : p), cs: d * 100 / k}); } return; }
            if (G.effect === 'fade' && n > 1 && (G.loop === 'inf' || j < order.length - 1)) {
                const ft = Math.min(.4, d * .6), m = clamp(Math.round(ft * fps), 2, 10), nx = order[(j + 1) % order.length];
                out.push({a: i, cs: (d - ft) * 100}); for (let s = 1; s <= m; s++) out.push({a: i, b: nx, t: s / (m + 1), cs: ft * 100 / m}); return;
            }
            out.push({a: i, cs: d * 100});
        });
        return out.slice(0, 600).map(x => ({...x, cs: clamp(Math.round(x.cs), 2, 65535)}));
    }
    const drawStep = (g, w, h, G, frames, x) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); paint(g, w, h, frames[x.a], 1, x.zoom || 1); if (x.b != null) paint(g, w, h, frames[x.b], x.t); textOn(g, w, h, G.text); };
    const loopsOf = G => (G.loop === '1' ? null : G.loop === '3' ? 2 : 0); // null : une seule fois (pas de boucle)

    /** fabrique la sortie → {blob, ext, w, h, n} */
    async function make(G, frames, {width = 0, out = G.out, onProgress = null} = {}) {
        if (!frames.length) throw new Error(T('Ajoute d’abord quelques images.'));
        const sz = sizeOf(width ? {...G, size: width} : G, frames), {w, h} = sz, seq = sequence(G, frames), lp = loopsOf(G);
        if (ext.memes?.ensureFont && G.text?.mode === 'meme') await ext.memes.ensureFont();
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: out === 'gif'});
        if (out === 'gif') {
            if (!EX()?.gif) throw new Error(T('Le fabricant de GIF n’est pas chargé.'));
            const rgba = [], delays = [];
            for (let i = 0; i < seq.length; i++) { drawStep(g, w, h, G, frames, seq[i]); rgba.push(new Uint8ClampedArray(g.getImageData(0, 0, w, h).data)); delays.push(seq[i].cs); if (i % 8 === 0) { onProgress?.(i / seq.length * .6); await new Promise(r => setTimeout(r, 0)); } }
            const bytes = EX().gif({w, h, frames: rgba, delays, loop: lp !== null, loops: lp || 0, colors: Number(G.colors) || 256, dither: !!G.dither});
            return {blob: new Blob([bytes], {type: 'image/gif'}), ext: 'gif', w, h, n: seq.length};
        }
        if (out === 'apng' || out === 'webp') {
            if (out === 'webp' && !canWebp()) throw new Error(T('Ce navigateur ne sait pas fabriquer de WebP.'));
            const imgs = [];
            for (let i = 0; i < seq.length; i++) { drawStep(g, w, h, G, frames, seq[i]); const b = await new Promise(r => c.toBlob(r, out === 'webp' ? 'image/webp' : 'image/png', .85)); imgs.push(new Uint8Array(await b.arrayBuffer())); onProgress?.(i / seq.length); }
            const delays = seq.map(x => x.cs), loops = lp === null ? 1 : lp ? lp + 1 : 0;
            return out === 'apng' ? {blob: new Blob([apng({w, h, pngs: imgs, delays, loops})], {type: 'image/apng'}), ext: 'png', w, h, n: seq.length}
                : {blob: new Blob([webpAnim({w, h, webps: imgs, delays, loops})], {type: 'image/webp'}), ext: 'webp', w, h, n: seq.length};
        }
        // 🎬 MP4 / WebM : l'export vidéo de l'app, image par image ; un tour seulement (une vidéo ne boucle pas toute seule)
        if (!EX()?.encodeFrames) throw new Error(T('L’export vidéo n’est pas chargé.'));
        const starts = []; let t = 0; seq.forEach(x => { starts.push(t); t += x.cs / 100; });
        const at = s => { let lo = 0; for (let i = 0; i < starts.length; i++) if (starts[i] <= s) lo = i; return seq[lo]; };
        const r = await EX().encodeFrames({W: w, H: h, fps: 30, total: t, format: out, onProgress, draw: async (gg, s) => drawStep(gg, gg.canvas.width, gg.canvas.height, G, frames, at(s))});
        return {...r, w, h, n: seq.length};
    }

    /* ═════ les choix, chacun avec sa ligne « ✓ · ✗ » ═════ */
    const EFFECTS = [['none', 'Aucun', '✓ net et léger · ✗ les images sautent de l’une à l’autre'], ['fade', 'Fondu', '✓ doux, élégant · ✗ plus d’images : plus lourd'], ['boom', 'Aller-retour', '✓ tourne sans à-coup · ✗ presque deux fois plus long'], ['zoom', 'Zoom doux', '✓ donne vie à des photos fixes · ✗ plus lourd']];
    const SIZES = [['320', '320', '✓ très léger, pour un message · ✗ petit à l’écran'], ['480', '480', '✓ le bon compromis · ✗ moins net en grand'], ['720', '720', '✓ net en grand · ✗ lourd (plusieurs Mo)'], ['0', 'Origine', '✓ toute la finesse des images · ✗ très lourd']];
    const LOOPS = [['inf', 'Sans fin', '✓ comme tous les GIF · ✗ peut lasser'], ['1', '1 fois', '✓ s’arrête sur la dernière image · ✗ on peut le rater'], ['3', '3 fois', '✓ le temps de voir, puis s’arrête · ✗ pas lu pareil partout']];
    const TEXTS = [['none', 'Aucun', '✓ l’image seule · ✗ rien à lire'], ['caption', 'Légende en bas', '✓ discret, sur une bande sombre · ✗ petit'], ['meme', 'Façon mème', '✓ blanc bordé de noir, se lit partout · ✗ cache le haut et le bas']];
    const COLORS = [['256', '256', '✓ fidèle aux photos · ✗ le plus lourd'], ['128', '128', '✓ presque pareil, plus léger · ✗ ciel un peu en bandes'], ['64', '64', '✓ léger · ✗ dégradés en bandes'], ['32', '32', '✓ très léger, dessins et schémas · ✗ photos abîmées']];
    const CROPS = [['first', 'Comme la 1re image', '✓ rien n’est coupé sur la 1re · ✗ les autres peuvent l’être'], ['square', 'Carré', '✓ réseaux, vignettes · ✗ coupe les côtés'], ['43', '4:3', '✓ photo classique · ✗ coupe un peu'], ['169', '16:9', '✓ écran large · ✗ coupe le haut et le bas'], ['916', '9:16', '✓ téléphone en hauteur · ✗ coupe beaucoup les côtés']];
    const OUTS = [['gif', 'GIF', '✓ s’ouvre partout, même dans un vieux courriel · ✗ 256 couleurs, lourd'],
        ['webp', 'WebP animé', '✓ bien plus léger, en vraies couleurs · ✗ certains vieux logiciels ne l’ouvrent pas'],
        ['apng', 'APNG', '✓ couleurs parfaites, sans perte · ✗ lourd ; ailleurs, parfois seulement la 1re image'],
        ['mp4', 'MP4', '✓ le plus léger, se lit partout · ✗ c’est une vidéo : ne boucle pas toute seule'],
        ['webm', 'WebM', '✓ très léger, format libre · ✗ c’est une vidéo, pas lue par tous les téléphones']];
    const segH = (name, opts, cur, dis = {}) => `<div class="po-seg-wrap">${UI().segmented({label: name, items: opts.map(([k, l, hint]) => ({on: String(k) === String(cur), attrs: `data-gf-${name}="${esc(k)}" data-hint="${esc(T(hint))}"`, html: esc(T(l)), disabled: !!dis[k], title: dis[k] || ''}))})}<p class="po-hint" data-hint-of="${esc(name)}">${esc(T((opts.find(x => String(x[0]) === String(cur)) || opts[0])[2]))}</p></div>`;

    /* ═════ la fenêtre ═════ */
    let uid = 0;
    const thumbOf = (img, w = 96, h = 72) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d'), w, h, {img}); return c.toDataURL('image/jpeg', .7); };
    async function open(o = {}) {
        const P0 = PO()?.getPart?.('gif') || {};
        const G = {source: 'images', speed: 1, effect: P0.effect || 'none', size: String(P0.size ?? '480'), loop: P0.loop || 'inf', colors: String(P0.colors || '256'), dither: !!P0.dither, fps: Number(P0.fps) || 10, crop: P0.crop || 'first', out: P0.out || 'gif',
            text: {mode: o.text?.mode || 'none', top: o.text?.top || '', bottom: o.text?.bottom || ''}};
        const frames = []; let name = T('Mon GIF'), last = null, url = '', tm = 0, run = 0, caps = null;
        document.querySelector('dialog.po-gif')?.close();
        const dlg = document.createElement('dialog'); dlg.className = 'modal po-dlg po-gif'; dlg.dataset.noFoot = '1'; dlg.setAttribute('aria-labelledby', 'po-gif-h');
        const hasAnim = !!(ext.animRender?.drawFrame && A().api);
        dlg.innerHTML = `<div class="po-head"><h2 id="po-gif-h">🎞 ${esc(T('Faiseur de GIF'))}</h2><input class="po-name" data-gf-name maxlength="120" aria-label="${esc(T('Nom du fichier'))}"><span class="spacer"></span>
            <button type="button" class="button small" data-gf="make">🎞 ${esc(T('Fabriquer'))}</button>
            <button type="button" class="button small secondary" data-gf="dl" disabled>⤓ ${esc(T('Télécharger'))}</button>
            <button type="button" class="button small secondary" data-gf="media" disabled>💾 ${esc(T('Ranger dans les médias'))}</button>
            <button type="button" class="icon-button" data-gf="close" aria-label="${esc(T('Fermer'))}" title="${esc(T('Fermer'))}">×</button></div>
            <div class="po-body">
            <div class="po-f"><span class="po-lab">${esc(T('Partir de'))}</span>${UI().segmented({label: T('Partir de'), items: [['images', '🖼 Des images'], ['video', '🎬 Un bout de vidéo'], ...(hasAnim ? [['anim', '🧩 Une animation']] : [])].map(([k, l]) => ({on: k === G.source, attrs: `data-gf-src="${k}"`, html: esc(T(l))}))})}</div>
            <div class="po-src" data-gf-pane="images"><button type="button" class="button small secondary" data-gf="pick">🖼 ${esc(T('Des médias de l’app…'))}</button><button type="button" class="button small secondary" data-gf="file">📁 ${esc(T('De l’ordinateur…'))}</button><input type="file" accept="image/*" multiple hidden data-gf-file></div>
            <div class="po-src" data-gf-pane="video" hidden><div class="po-row"><button type="button" class="button small secondary" data-gf="vpick">🎬 ${esc(T('Une vidéo de l’app…'))}</button><button type="button" class="button small secondary" data-gf="vfile">📁 ${esc(T('De l’ordinateur…'))}</button><input type="file" accept="video/*" hidden data-gf-vfile></div>
                <video data-gf-video controls muted playsinline preload="metadata" hidden></video>
                <div class="po-row" data-gf-vctl hidden><label>${esc(T('Début (s)'))}<input type="number" data-gf-vstart min="0" step="0.1" value="0"></label><label>${esc(T('Durée (s)'))}<input type="number" data-gf-vlen min="0.2" max="15" step="0.1" value="3"></label><label>${esc(T('Images par seconde'))}<input type="number" data-gf-vfps min="2" max="20" value="10"></label>
                <button type="button" class="button small secondary" data-gf="vnow" title="${esc(T('Le début = là où la vidéo est arrêtée'))}">⏱ ${esc(T('Début ici'))}</button><button type="button" class="button small" data-gf="vtake">📥 ${esc(T('Prendre les images'))}</button></div></div>
            ${hasAnim ? `<div class="po-src" data-gf-pane="anim" hidden><div class="po-row"><label>${esc(T('Animation'))}<select data-gf-anim><option value="">${esc(T('Chargement…'))}</option></select></label><button type="button" class="button small" data-gf="atake">📥 ${esc(T('Prendre les images'))}</button></div><p class="po-hint">${esc(T('Les animations du Studio d’animation (tableaux, diagrammes, cartes qui bougent), image par image.'))}</p></div>` : ''}
            <ol class="po-strip" data-gf-strip aria-label="${esc(T('Les images du GIF'))}"></ol>
            <p class="muted small">${esc(T('⠿ Glisser pour ranger (ou ← →), une durée par image, ⧉ dupliquer, × enlever (↶).'))}</p>
            <div class="po-gif-grid"><div class="po-gif-prev"><div data-gf-prev class="po-prev"></div><p class="muted small" data-gf-info aria-live="polite"></p><button type="button" class="button small secondary" data-gf="preview">▶ ${esc(T('Aperçu'))}</button></div>
            <form class="po-side" data-gf-form data-lc-nosubmit>
                <label class="po-f"><span class="po-lab">${esc(T('Vitesse'))} <output data-gf-speedv></output></span><input type="range" name="speed" min="0.25" max="4" step="0.25"></label>
                <div class="po-f"><span class="po-lab">${esc(T('Effets'))}</span>${segH('effect', EFFECTS, G.effect)}</div>
                <div class="po-f"><span class="po-lab">${esc(T('Texte'))}</span><div>${segH('tmode', TEXTS, G.text.mode)}<div class="po-row" data-gf-texts><input type="text" name="ttop" maxlength="120" placeholder="${esc(T('Texte en haut'))}" aria-label="${esc(T('Texte en haut'))}"><input type="text" name="tbottom" maxlength="120" placeholder="${esc(T('Texte en bas'))}" aria-label="${esc(T('Texte en bas'))}"></div></div></div>
                <div class="po-f"><span class="po-lab">${esc(T('Taille'))}</span>${segH('size', SIZES, G.size)}</div>
                <div class="po-f"><span class="po-lab">${esc(T('Boucle'))}</span>${segH('loop', LOOPS, G.loop)}</div>
                <details class="po-adv"><summary>⚙️ ${esc(T('Réglages avancés'))}</summary>
                    <div class="po-f"><span class="po-lab">${esc(T('Couleurs'))}</span>${segH('colors', COLORS, G.colors)}</div>
                    <div class="po-f"><span class="po-lab">${esc(T('Tramage'))}</span>${segH('dither', [['0', 'Sans', '✓ plus léger, aplats nets · ✗ dégradés en bandes'], ['1', 'Avec', '✓ dégradés doux · ✗ un léger grain, plus lourd']], G.dither ? '1' : '0')}</div>
                    <label class="po-f"><span class="po-lab">${esc(T('Images par seconde'))} <output data-gf-fpsv></output></span><input type="range" name="fps" min="4" max="25" step="1"></label>
                    <p class="po-hint">${esc(T('✓ plus d’images par seconde : fondus et zooms plus doux · ✗ plus lourd'))}</p>
                    <div class="po-f"><span class="po-lab">${esc(T('Recadrage'))}</span>${segH('crop', CROPS, G.crop)}</div>
                    <div class="po-f"><span class="po-lab">${esc(T('Sortie', {ctx: 'output'}))}</span><div data-gf-outs>${segH('out', OUTS, G.out)}</div></div>
                </details>
            </form></div></div>`;
        document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), form = $('[data-gf-form]');
        $('[data-gf-name]').value = name;
        const savePrefs = () => PO()?.setPart?.('gif', {effect: G.effect, size: G.size, loop: G.loop, colors: G.colors, dither: G.dither, fps: G.fps, crop: G.crop, out: G.out});
        const sync = () => { const f = form.elements; f.speed.value = G.speed; f.fps.value = G.fps; f.ttop.value = G.text.top; f.tbottom.value = G.text.bottom; $('[data-gf-speedv]').textContent = `× ${String(G.speed).replace('.', ',')}`; $('[data-gf-fpsv]').textContent = String(G.fps); $('[data-gf-texts]').hidden = G.text.mode === 'none'; };
        const strip = () => {
            $('[data-gf-strip]').innerHTML = frames.length ? frames.map((f, i) => `<li class="po-fr" draggable="true" data-i="${i}"><span class="po-fr-n" aria-hidden="true">⠿ ${i + 1}</span><img src="${esc(f.thumb)}" alt="${esc(f.name || T('Image {n}', {n: i + 1}))}">
                <label class="po-fr-d"><input type="number" min="0.02" max="30" step="0.1" value="${f.dur}" data-gf-dur="${i}" aria-label="${esc(T('Durée de l’image {n} (secondes)', {n: i + 1}))}" data-unit="s"></label>
                <span class="po-fr-b"><button type="button" class="icon-button small" data-gf-mv="${i}:-1" aria-label="${esc(T('Avancer'))}" title="${esc(T('Avancer'))}">←</button><button type="button" class="icon-button small" data-gf-mv="${i}:1" aria-label="${esc(T('Reculer'))}" title="${esc(T('Reculer'))}">→</button><button type="button" class="icon-button small" data-gf-dup="${i}" aria-label="${esc(T('Dupliquer'))}" title="${esc(T('Dupliquer'))}">⧉</button><button type="button" class="icon-button small" data-gf-del="${i}" aria-label="${esc(T('Enlever'))}" title="${esc(T('Enlever'))}">×</button></span></li>`).join('')
                : `<li class="po-fr is-empty">${esc(T('Aucune image : choisis des médias, des fichiers, ou un bout de vidéo.'))}</li>`;
        };
        const setOutput = r => { last = r; ['dl', 'media'].forEach(k => { $(`[data-gf="${k}"]`).disabled = !r; }); };
        /** l'aperçu : un petit GIF (le même calcul), et le poids estimé pour la vraie taille */
        const preview = (now = false) => { clearTimeout(tm); setOutput(null); tm = setTimeout(async () => { const my = ++run, box = $('[data-gf-prev]');
            if (!frames.length) { box.innerHTML = `<p class="muted">${esc(T('Ajoute des images : elles tourneront ici.'))}</p>`; $('[data-gf-info]').textContent = ''; return; }
            try {
                const full = sizeOf(G, frames), pw = Math.min(full.w, 240), r = await make({...G, size: String(pw)}, frames, {width: pw, out: 'gif'}); if (my !== run) return;
                if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(r.blob); box.innerHTML = `<img alt="${esc(T('Aperçu'))}" src="${url}">`;
                const k = {gif: 1, webp: .35, apng: 1.6, mp4: .12, webm: .1}[G.out] || 1, est = r.blob.size * (full.w * full.h) / (r.w * r.h) * .85 * k;
                $('[data-gf-info]').textContent = T('{w} × {h} px · {n} images · poids estimé : ≈ {kb}', {w: full.w, h: full.h, n: r.n, kb: fmtKo(est)});
            } catch (e) { box.innerHTML = `<p class="muted">${esc(e.message)}</p>`; } }, now ? 0 : 300); };
        const changed = () => { savePrefs(); sync(); preview(); };
        const addImg = async (img, nm, dur = .5, extra = {}) => { if (frames.length >= MAX_FRAMES) return false; frames.push({id: ++uid, img, name: nm || '', dur, thumb: thumbOf(img), ...extra}); return true; };
        const addSrcs = async list => { for (const x of list) { try { await addImg(await loadImg(x.src), x.name, x.dur || .5, {mediaId: x.mediaId || 0}); } catch (_) {} } strip(); preview(); };
        const addFiles = async files => { const im = [...files].filter(f => /^image\//.test(f.type)); if (!im.length) return toast(T('Choisis des images.'), 'error'); await addSrcs(im.map(f => ({src: URL.createObjectURL(f), name: f.name}))); };
        // 🎬 un bout de vidéo : la vidéo est arrêtée sur chaque instant, l'image est copiée
        const video = $('[data-gf-video]');
        const setVideo = (src, nm) => { video.src = src; video.hidden = false; $('[data-gf-vctl]').hidden = false; video.dataset.name = nm || ''; };
        const seek = t => new Promise((ok, ko) => { const on = () => { video.removeEventListener('seeked', on); ok(); }; video.addEventListener('seeked', on); video.addEventListener('error', () => ko(new Error(T('Vidéo illisible.'))), {once: true}); video.currentTime = t; });
        const takeVideo = async () => {
            if (!video.src) throw new Error(T('Choisis d’abord une vidéo.'));
            if (video.readyState < 1) await new Promise(r => video.addEventListener('loadedmetadata', r, {once: true}));
            const st = clamp(Number($('[data-gf-vstart]').value) || 0, 0, Math.max(0, (video.duration || 0) - .1)), len = clamp(Number($('[data-gf-vlen]').value) || 3, .2, 15), fps = clamp(Number($('[data-gf-vfps]').value) || 10, 2, 20);
            const n = Math.min(MAX_FRAMES - frames.length, Math.max(1, Math.round(len * fps))), vw = video.videoWidth, vh = video.videoHeight, k = Math.min(1, 960 / Math.max(vw, vh));
            if (!vw) throw new Error(T('Vidéo illisible.'));
            video.pause(); $('[data-gf-info]').textContent = T('Les images de la vidéo…');
            for (let i = 0; i < n; i++) { const t = st + i / fps; if (t > (video.duration || 0)) break; await seek(t); const c = document.createElement('canvas'); c.width = Math.round(vw * k); c.height = Math.round(vh * k); c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); await addImg(c, `${video.dataset.name} ${t.toFixed(1)} s`, Math.round(100 / fps) / 100); }
            strip(); preview(true);
        };
        // 🧩 une animation du Studio : le moteur de rendu de l'app, image par image
        const takeAnim = async () => {
            const id = Number($('[data-gf-anim]')?.value) || 0; if (!id) throw new Error(T('Choisis une animation.'));
            const R = ext.animRender, p = (await A().api('anim_project', {id})).project, proj = p.data || {}, total = Math.min(R.totalDur(proj) || 0, 20); if (!total) throw new Error(T('Cette animation est vide.'));
            const fps = clamp(G.fps, 4, 15), [W, H] = R.sizeOf ? R.sizeOf(proj.format, 360) : [640, 360];
            for (const s of proj.scenes || []) await R.prepare(s, W, H);
            const n = Math.min(MAX_FRAMES - frames.length, Math.round(total * fps));
            for (let i = 0; i < n; i++) { const c = document.createElement('canvas'); c.width = W; c.height = H; await R.drawFrame(c.getContext('2d'), proj, i / fps, W, H); await addImg(c, `${p.title || ''} ${i + 1}`, Math.round(100 / fps) / 100); if (i % 5 === 0) $('[data-gf-info]').textContent = T('Image {a} sur {b}', {a: i + 1, b: n}); }
            strip(); preview(true);
        };
        const fname = () => { const n = ($('[data-gf-name]').value || '').trim() || 'gif'; return `${A().safeExportFilename ? A().safeExportFilename(n, 'gif') : n.normalize('NFD').replace(/[^A-Za-z0-9]+/g, '-').toLowerCase()}.${last?.ext || 'gif'}`; };
        const checkCaps = async () => { // ✓ · ✗ des sorties : celles que cet ordinateur ne sait pas faire restent grisées, avec la raison
            try { caps = await EX()?.capabilities?.(640, 480); } catch (_) { caps = null; }
            const dis = {}; if (!canWebp()) dis.webp = T('Ce navigateur ne sait pas fabriquer de WebP.'); if (!caps?.webcodecs || !caps?.avc) dis.mp4 = T('Ce navigateur ne sait pas fabriquer de MP4 ici.'); if (!caps?.webcodecs || !(caps?.vp9 || caps?.vp8)) dis.webm = T('Ce navigateur ne sait pas fabriquer de vidéo WebM ici.');
            if (dis[G.out]) G.out = 'gif';
            $('[data-gf-outs]').innerHTML = segH('out', OUTS, G.out, dis);
        };
        dlg.addEventListener('click', async e => {
            if (e.target === dlg) return;
            const t = e.target, d = t.closest('button')?.dataset || {};
            try {
                const sb = t.closest('[data-gf-src]'); if (sb) { G.source = sb.dataset.gfSrc; UI().segPick?.(sb); dlg.querySelectorAll('[data-gf-pane]').forEach(p => { p.hidden = p.dataset.gfPane !== G.source; });
                    if (G.source === 'anim' && !$('[data-gf-anim]').dataset.ok) { const l = ((await A().api('anim_projects')).projects || []); $('[data-gf-anim]').innerHTML = l.length ? l.map(p => `<option value="${Number(p.id)}">${esc(p.title || T('Animation'))}</option>`).join('') : `<option value="">${esc(T('Aucune animation pour l’instant.'))}</option>`; $('[data-gf-anim]').dataset.ok = '1'; } return; }
                const opt = t.closest('[data-hint]'); if (opt && !opt.disabled) { const k = Object.keys(opt.dataset).find(x => x.startsWith('gf') && x !== 'gf'); if (k) { const name = k.slice(2).toLowerCase(), v = opt.dataset[k]; UI().segPick?.(opt); const h = opt.closest('.po-seg-wrap')?.querySelector('.po-hint'); if (h) h.textContent = opt.dataset.hint;
                    if (name === 'tmode') G.text.mode = v; else if (name === 'dither') G.dither = v === '1'; else G[name] = v; return changed(); } }
                if (d.gfMv) { const [i, s] = d.gfMv.split(':').map(Number), j = i + s; if (j < 0 || j >= frames.length) return; [frames[i], frames[j]] = [frames[j], frames[i]]; strip(); dlg.querySelector(`[data-gf-mv="${j}:${s}"]`)?.focus(); return preview(); }
                if (d.gfDup != null) { const i = Number(d.gfDup); if (frames.length >= MAX_FRAMES) return; frames.splice(i + 1, 0, {...frames[i], id: ++uid}); strip(); return preview(); }
                if (d.gfDel != null) { const i = Number(d.gfDel), f = frames.splice(i, 1)[0]; strip(); preview(); A().undoToast?.(T('Image enlevée du GIF'), {undo: () => { frames.splice(i, 0, f); strip(); preview(); }}); return; }
                const k = d.gf; if (!k) return;
                if (k === 'close') return dlg.close();
                if (k === 'pick') { const P = window.LCNDA_PICKER || A(); const l = await P.openMediaPicker?.({types: ['image'], multiple: true, eyebrow: T('FAISEUR DE GIF'), title: T('Les images du GIF'), okLabel: T('Ajouter')}); if (l?.length) await addSrcs(l.map(m => ({src: `media/${encodeURIComponent(m.filename)}`, name: m.title || m.filename, mediaId: Number(m.id) || 0}))); return; }
                if (k === 'file') return $('[data-gf-file]').click();
                if (k === 'vfile') return $('[data-gf-vfile]').click();
                if (k === 'vpick') { const P = window.LCNDA_PICKER || A(); const m = await P.openMediaPicker?.({types: ['video'], eyebrow: T('FAISEUR DE GIF'), title: T('Une vidéo'), okLabel: T('Prendre cette vidéo')}); if (m?.filename) setVideo(`media/${encodeURIComponent(m.filename)}`, m.title || m.filename); return; }
                if (k === 'vnow') { $('[data-gf-vstart]').value = (video.currentTime || 0).toFixed(1); return; }
                if (k === 'vtake') return await takeVideo();
                if (k === 'atake') return await takeAnim();
                if (k === 'preview') return preview(true);
                if (k === 'make') { const b = t.closest('button'); b.disabled = true; try { const r = await make(G, frames, {onProgress: p => { $('[data-gf-info]').textContent = T('Fabrication… {p} %', {p: Math.round((p || 0) * 100)}); }});
                    setOutput(r); if (G.out === 'gif' || G.out === 'webp' || G.out === 'apng') { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(r.blob); $('[data-gf-prev]').innerHTML = `<img alt="${esc(T('Aperçu'))}" src="${url}">`; }
                    else { if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(r.blob); $('[data-gf-prev]').innerHTML = `<video src="${url}" controls loop muted autoplay playsinline></video>`; }
                    $('[data-gf-info]').textContent = T('Prêt : {w} × {h} px · {n} images · {kb}', {w: r.w, h: r.h, n: r.n, kb: fmtKo(r.blob.size)}); } finally { b.disabled = false; } return; }
                if (k === 'dl' && last) return ext.downloadBlob ? ext.downloadBlob(last.blob, fname()) : null;
                if (k === 'media' && last) { if (PO()?.readOnly?.()) throw new Error(T('Mode consultation : on regarde, on ne change rien.')); if (!ext.saveFileToMedia) throw new Error(T('Pas disponible ici.')); const r = await ext.saveFileToMedia(last.blob, {mode: 'new', name: fname(), title: ($('[data-gf-name]').value || '').trim(), note: T('Faiseur de GIF')}); A().undoToast ? A().undoToast(T('Rangé dans les médias.'), {undo: r.undo}) : toast(T('Rangé dans les médias.')); }
            } catch (err) { toast(err.message || String(err), 'error'); }
        });
        // ⠿ glisser une image pour la ranger
        let dragI = -1;
        const st = $('[data-gf-strip]');
        st.addEventListener('dragstart', e => { const li = e.target.closest('.po-fr[data-i]'); if (!li) return; dragI = Number(li.dataset.i); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', String(dragI)); } catch (_) {} });
        st.addEventListener('dragover', e => { if (dragI >= 0) e.preventDefault(); });
        st.addEventListener('drop', e => { const li = e.target.closest('.po-fr[data-i]'); if (dragI < 0 || !li) return; e.preventDefault(); const j = Number(li.dataset.i); const [f] = frames.splice(dragI, 1); frames.splice(j, 0, f); dragI = -1; strip(); preview(); });
        st.addEventListener('dragend', () => { dragI = -1; });
        st.addEventListener('change', e => { const i = e.target.dataset.gfDur; if (i == null) return; frames[Number(i)].dur = clamp(Number(e.target.value) || .5, .02, 30); preview(); });
        form.addEventListener('input', e => { const t = e.target; if (t.name === 'speed') G.speed = clamp(Number(t.value) || 1, .25, 4); else if (t.name === 'fps') G.fps = clamp(Number(t.value) || 10, 4, 25); else if (t.name === 'ttop') G.text.top = t.value; else if (t.name === 'tbottom') G.text.bottom = t.value; else return; changed(); });
        $('[data-gf-file]').addEventListener('change', e => { const f = [...(e.target.files || [])]; e.target.value = ''; if (f.length) addFiles(f); });
        $('[data-gf-vfile]').addEventListener('change', e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) setVideo(URL.createObjectURL(f), f.name); });
        if (UI().bindFileDrop) UI().bindFileDrop($('[data-gf-strip]'), files => addFiles(files), {accept: 'image/*'});
        dlg.addEventListener('close', () => { clearTimeout(tm); if (url) URL.revokeObjectURL(url); dlg.remove(); });
        sync(); strip(); dlg.showModal(); checkCaps();
        if (Array.isArray(o.images) && o.images.length) await addSrcs(o.images.map(x => ({src: x.src, name: x.name, mediaId: x.mediaId, dur: x.dur || .8})));
        else preview(true);
        dlg._gif = {state: G, frames, make: (opt = {}) => make(G, frames, opt), get last() { return last; }, addImg, strip, preview};
        return dlg;
    }

    ext.gifMaker = {open, sequence, make, apng, webpAnim, pngChunks, webpChunks, sizeOf, OUTS, EFFECTS};
    const reg = x => (ext.petitsOutils?.add ? ext.petitsOutils.add(x) : (ext.petitsOutils ||= {_pending: [], add(y) { this._pending.push(y); }}).add(x));
    reg({key: 'gif', group: 'images', icon: '🎞', title: 'Faiseur de GIF', desc: 'Des images, un bout de vidéo ou une animation → un GIF', open: () => open(), words: 'gif anime animation webp apng boucle'});
})();
