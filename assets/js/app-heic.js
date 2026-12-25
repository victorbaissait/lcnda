/* LCNDA — 📷 Les photos HEIC (iPhone) : « 🔄 Convertir en JPEG et importer », à tous les endroits où l'on ajoute une photo.
 * La conversion se fait ici, sur cet appareil (ce que le navigateur sait lire, sinon libheif, livré avec l'app : assets/vendor/libheif).
 * La date, le lieu (bloc Exif, recopié tel quel), le XMP et le profil de couleur suivent ; le HEIC d'origine est gardé de côté
 * (api.php?action=photo_orig_heic, lib/photo_originaux.php).
 * Les envois vers upload.php (et les autres portes des médias) passent par window.fetch : un seul endroit les rattrape tous.
 * window.LCNDA_HEIC = {is, info, toJpeg, agree} (aussi require() dans Node : tests/test-choix-photos.js). */
(function (root, factory) {
    const M = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = M;
    if (root) { root.LCNDA_HEIC = M; if (root.document) M.install(); }
})(typeof window !== 'undefined' ? window : null, function (root) {
    'use strict';
    const T = (s, v) => (root?.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ascii = (u, a, n) => { let s = ''; for (let i = 0; i < n && a + i < u.length; i++) s += String.fromCharCode(u[a + i]); return s; };
    const cat = list => { const out = new Uint8Array(list.reduce((n, x) => n + x.length, 0)); let o = 0; for (const x of list) { out.set(x, o); o += x.length; } return out; };
    const bytesOf = s => Uint8Array.from(s, c => c.charCodeAt(0));
    const BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'];
    const isHead = u => ascii(u, 4, 4) === 'ftyp' && BRANDS.includes(ascii(u, 8, 4)) && !/avif|avis/.test(ascii(u, 8, Math.max(0, Math.min(56, u.length - 8))));
    /** un fichier HEIC ? (son contenu, pas seulement son nom) */
    async function is(file) {
        if (!file || typeof file.slice !== 'function' || !(/\.(heic|heif)$/i.test(file.name || '') || /hei[cf]/i.test(file.type || ''))) return false;
        return isHead(new Uint8Array(await file.slice(0, 64).arrayBuffer()));
    }

    /* ═════ ce que le HEIC sait de la photo : Exif (bloc TIFF, tel quel), XMP, profil de couleur ═════ */
    function boxes(u, from, to) {
        const out = [];
        for (let p = from; p + 8 <= to;) {
            let size = ((u[p] << 24) >>> 0) + (u[p + 1] << 16) + (u[p + 2] << 8) + u[p + 3], head = 8;
            if (size === 1 && p + 16 <= to) { size = 0; for (let i = 8; i < 16; i++) size = size * 256 + u[p + i]; head = 16; } else if (size === 0) size = to - p;
            if (size < head || p + size > to) break;
            out.push({type: ascii(u, p + 4, 4), start: p + head, end: p + size});
            p += size;
        }
        return out;
    }
    function info(u) {
        const out = {exif: null, xmp: null, icc: null};
        const meta = boxes(u, 0, u.length).find(b => b.type === 'meta'); if (!meta) return out;
        const kids = boxes(u, meta.start + 4, meta.end), kid = t => kids.find(b => b.type === t);
        const num = (p, n) => { let v = 0; for (let i = 0; i < n; i++) v = v * 256 + u[p + i]; return v; };
        const items = new Map();
        const iinf = kid('iinf');
        if (iinf) {
            const skip = u[iinf.start] ? 8 : 6;
            for (const b of boxes(u, iinf.start + skip, iinf.end)) {
                const v = u[b.start]; if (b.type !== 'infe' || v < 2) continue;
                const idLen = v === 2 ? 2 : 4, id = num(b.start + 4, idLen), t = b.start + 4 + idLen + 2, type = ascii(u, t, 4);
                let p = t + 4; while (p < b.end && u[p]) p++; // le nom
                let mime = ''; if (type === 'mime') { let q = p + 1; while (q < b.end && u[q]) mime += String.fromCharCode(u[q++]); }
                items.set(id, {type, mime});
            }
        }
        const iloc = kid('iloc'), idat = kid('idat'), where = new Map();
        if (iloc) {
            const v = u[iloc.start]; let p = iloc.start + 4;
            const offS = u[p] >> 4, lenS = u[p] & 15, baseS = u[p + 1] >> 4, idxS = v ? u[p + 1] & 15 : 0; p += 2;
            const n = num(p, v < 2 ? 2 : 4); p += v < 2 ? 2 : 4;
            for (let i = 0; i < n && p < iloc.end; i++) {
                const id = num(p, v < 2 ? 2 : 4); p += v < 2 ? 2 : 4;
                const method = v ? num(p, 2) & 15 : 0; if (v) p += 2;
                p += 2; const base = num(p, baseS); p += baseS;
                const m = num(p, 2); p += 2; const ext = [];
                for (let k = 0; k < m && p < iloc.end; k++) { p += idxS; const off = num(p, offS); p += offS; const len = num(p, lenS); p += lenS; ext.push([(method === 1 && idat ? idat.start : 0) + base + off, len]); }
                if (method < 2) where.set(id, ext);
            }
        }
        const read = id => cat((where.get(id) || []).map(([a, n]) => u.subarray(a, Math.min(u.length, a + n))));
        for (const [id, it] of items) {
            if (it.type === 'Exif' && !out.exif) {
                const d = read(id); if (d.length < 12) continue;
                const t = d.subarray(4 + (((d[0] << 24) >>> 0) + (d[1] << 16) + (d[2] << 8) + d[3]));
                if (ascii(t, 0, 2) === 'II' || ascii(t, 0, 2) === 'MM') out.exif = t;
            } else if (it.type === 'mime' && it.mime === 'application/rdf+xml' && !out.xmp) out.xmp = read(id);
        }
        const iprp = kid('iprp'), ipco = iprp && boxes(u, iprp.start, iprp.end).find(b => b.type === 'ipco');
        const colr = ipco && boxes(u, ipco.start, ipco.end).find(b => b.type === 'colr' && /^(prof|rICC)$/.test(ascii(u, b.start, 4)));
        if (colr) out.icc = u.subarray(colr.start + 4, colr.end);
        out.items = items.size;
        return out;
    }

    const segment = (marker, data) => cat([Uint8Array.of(0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 255), data]);
    /** les informations du HEIC dans le JPEG neuf (l'image est déjà droite : orientation 1). `icc` : seulement quand les couleurs ne sont pas converties. */
    function withInfo(jpeg, meta, {icc = false, convert = null} = {}) {
        let out = jpeg;
        const C = convert || root?.LCNDA_CONVERT, W = root?.LCNDA_METAW;
        let exif = meta.exif;
        if (exif && exif.length > 65500 && W?.parseTiff) { const t = W.parseTiff(exif); if (t) exif = W.buildTiff(t, {thumb: false}); }
        const app1 = [];
        if (exif && exif.length <= 65500) app1.push(segment(0xe1, cat([bytesOf('Exif\0\0'), exif])));
        if (meta.xmp && meta.xmp.length <= 65000) app1.push(segment(0xe1, cat([bytesOf('http://ns.adobe.com/xap/1.0/\0'), meta.xmp])));
        const after = u => { let p = 2; while (p + 4 <= u.length && u[p] === 0xff && u[p + 1] === 0xe0) p += 2 + ((u[p + 2] << 8) | u[p + 3]); return p; };
        if (icc && meta.icc && ascii(meta.icc, 16, 4) === 'RGB ') {
            const n = Math.ceil(meta.icc.length / 65000), parts = [];
            for (let i = 0; i < n; i++) parts.push(segment(0xe2, cat([bytesOf('ICC_PROFILE\0'), Uint8Array.of(i + 1, n), meta.icc.subarray(i * 65000, (i + 1) * 65000)])));
            const at = after(out); out = cat([out.subarray(0, at), ...parts, out.subarray(at)]);
        }
        if (app1.length) {
            const fake = cat([Uint8Array.of(0xff, 0xd8), ...app1, Uint8Array.of(0xff, 0xd9)]);
            if (C?.jpegCopyExif) out = C.jpegCopyExif(fake, out); // recopie et remet l'orientation à 1
            else { const at = after(out); out = cat([out.subarray(0, at), ...app1.map(oriented), out.subarray(at)]); }
        }
        return out;
    }
    /** sans le Convertisseur (page du téléphone) : l'Orientation du bloc Exif remise à 1 */
    function oriented(seg) {
        const s = seg.slice(); if (ascii(s, 4, 4) !== 'Exif') return s;
        const dv = new DataView(s.buffer), t = 10, le = s[t] === 0x49;
        try { const ifd = t + dv.getUint32(t + 4, le), n = dv.getUint16(ifd, le); for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (dv.getUint16(e, le) === 0x0112) dv.setUint16(e + 8, 1, le); } } catch (_) {}
        return s;
    }

    /* ═════ la conversion (dans le navigateur) ═════ */
    let lib = null;
    const HEIF = () => root.LCNDA_HEIF_SRC || 'assets/vendor/libheif/libheif.js?v=1';
    const script = src => new Promise((ok, ko) => { const s = root.document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { s.remove(); ko(new Error(T('HEIC illisible.'))); }; root.document.head.appendChild(s); });
    function libheif() {
        if (root.LCNDA_EXT?.convert?.loadHeif) return root.LCNDA_EXT.convert.loadHeif();
        lib ||= (async () => { if (!root.libheif) await script(HEIF()); let m = root.libheif(); if (m && typeof m.then === 'function') m = await m; if (m?.ready?.then) await m.ready; return m; })();
        lib.catch(() => { lib = null; });
        return lib;
    }
    async function decode(file) {
        try { return {bitmap: await root.createImageBitmap(file, {imageOrientation: 'from-image'}), raw: false}; } catch (_) { /* le navigateur ne sait pas : libheif */ }
        const m = await libheif(), img = new m.HeifDecoder().decode(new Uint8Array(await file.arrayBuffer()))[0];
        if (!img) throw new Error(T('HEIC illisible.'));
        const data = new root.ImageData(img.get_width(), img.get_height());
        await new Promise((ok, ko) => img.display(data, r => (r ? ok() : ko(new Error(T('HEIC illisible.'))))));
        img.free?.();
        return {bitmap: await root.createImageBitmap(data), raw: true};
    }
    /** File HEIC → File JPEG (même nom, en .jpg) */
    async function toJpeg(file) {
        const meta = info(new Uint8Array(await file.arrayBuffer()));
        const {bitmap, raw} = await decode(file);
        const c = root.document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height;
        c.getContext('2d').drawImage(bitmap, 0, 0); bitmap.close?.();
        const blob = await new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error(T('HEIC illisible.')))), 'image/jpeg', 0.92));
        const bytes = withInfo(new Uint8Array(await blob.arrayBuffer()), meta, {icc: raw});
        c.width = c.height = 1;
        return new root.File([bytes], String(file.name || 'photo.heic').replace(/\.(heic|heif)$/i, '') + '.jpg', {type: 'image/jpeg', lastModified: file.lastModified || Date.now()});
    }

    /* ═════ « veux-tu les convertir ? » ═════ */
    let agreedUntil = 0, declinedUntil = 0, asking = null;
    const agree = () => { agreedUntil = Date.now() + 120000; };
    function ask(names) {
        if (Date.now() < agreedUntil) return Promise.resolve(true);
        if (Date.now() < declinedUntil) return Promise.resolve(false); // un « non » vaut pour toute la série en cours
        asking ||= new Promise(resolve => {
            let done = false; const end = v => { if (done) return; done = true; asking = null; if (v) agree(); else declinedUntil = Date.now() + 4000; resolve(v); };
            const list = names.slice(0, 6).join(' · ') + (names.length > 6 ? ' …' : '');
            const title = names.length > 1 ? T('{n} photos au format HEIC (iPhone)', {n: names.length}) : T('Une photo au format HEIC (iPhone)');
            const body = `<p>${esc(T('L’app ne peut pas les montrer telles quelles. Elles peuvent devenir des JPEG, ici, sur cet appareil. La date et le lieu sont gardés.'))}</p><p class="muted" data-i18n-off>${esc(list)}</p>${root.LCNDA_HEIC_NOTE === false || !root.LCNDA_APP ? '' : `<p class="muted">${esc(T('Le fichier HEIC d’origine est gardé de côté : tu le retrouves dans la fiche de la photo.'))}</p>`}`;
            const go = T('🔄 Convertir en JPEG et importer');
            const open = root.LCNDA_EXT?.openDialog;
            let dlg;
            if (open) dlg = open({eyebrow: T('PHOTOS HEIC'), title, body, submitLabel: go, closeLabel: T('Annuler'), onSubmit: () => { end(true); return true; }});
            else {
                dlg = root.document.createElement('dialog'); dlg.className = 'heic-ask';
                dlg.innerHTML = `<h2>${esc(title)}</h2>${body}<p><button type="button" class="tw-big" data-go>${esc(go)}</button> <button type="button" class="tw-big is-2" data-no>${esc(T('Annuler'))}</button></p>`;
                root.document.body.appendChild(dlg);
                dlg.querySelector('[data-go]').addEventListener('click', () => { end(true); dlg.close(); });
                dlg.querySelector('[data-no]').addEventListener('click', () => dlg.close());
                dlg.addEventListener('close', () => dlg.remove());
                dlg.showModal();
            }
            dlg.addEventListener('close', () => end(false));
        });
        return asking;
    }

    /* ═════ les envois ═════ */
    const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
    /** garde le HEIC d'origine à côté de la photo importée (retrouvée par son contenu) */
    async function keepOriginal(send, heic, jpeg, headers) {
        const fd = new root.FormData(); fd.append('heic', heic, heic.name);
        fd.append('sha256', hex(await root.crypto.subtle.digest('SHA-256', await jpeg.arrayBuffer()))); fd.append('size', String(jpeg.size));
        const fetch = (url, opts) => send.call(root, url, opts); // l'envoi d'origine : il ne repasse pas par cette porte
        const r = await fetch('api.php?action=photo_orig_heic', {method: 'POST', body: fd, headers});
        const j = await r.json(); if (!r.ok || j.error) throw new Error(j.error || r.status);
        return j.result;
    }
    /** ce fichier part-il vers une porte des médias ? 'media' (on garde l'original), 'famille' (une proposition), '' */
    function door(url, body) {
        const u = new root.URL(url, root.location.href);
        if (u.origin !== root.location.origin) return '';
        if (/(^|\/)upload\.php$/.test(u.pathname)) return 'media';
        if (/(^|\/)famille\.php$/.test(u.pathname)) return 'famille';
        if (!/(^|\/)api\.php$/.test(u.pathname)) return '';
        const a = u.searchParams.get('action') || '';
        if (['lot_item', 'photomap_upload', 'museum_upload'].includes(a)) return 'media';
        return a === 'compl_write' && body.get('op') === 'visite_photos' ? 'media' : '';
    }
    const refuse = msg => new root.Response(JSON.stringify({error: msg}), {status: 422, headers: {'Content-Type': 'application/json'}});
    async function sendConverted(orig, self, input, init, kind) {
        const entries = [...init.body.entries()], heic = [];
        for (let i = 0; i < entries.length; i++) if (typeof entries[i][1] !== 'string' && await is(entries[i][1])) heic.push(i);
        if (!heic.length) return orig.call(self, input, init);
        if (!await ask(heic.map(i => entries[i][1].name))) return refuse(T('Photos HEIC non converties : rien n’a été ajouté.'));
        const fd = new root.FormData(), done = [], made = new Map();
        for (const i of heic) {
            const v = entries[i][1];
            try { made.set(i, await toJpeg(v)); } catch (_) { return refuse(T('Impossible de convertir « {name} » : rien n’a été ajouté.', {name: v.name})); }
            done.push([v, made.get(i)]); agree();
        }
        // le champ « name » (Importer des photos, lot_item) suit le nouveau nom : sinon le serveur y lit encore « .heic »
        const renamed = new Map(done.map(([a, b]) => [a.name, b.name]));
        for (let i = 0; i < entries.length; i++) {
            const [k, v] = entries[i];
            if (made.has(i)) fd.append(k, made.get(i), made.get(i).name);
            else if (typeof v === 'string') fd.append(k, k === 'name' && renamed.has(v) ? renamed.get(v) : v);
            else fd.append(k, v, v.name);
        }
        const r = await orig.call(self, input, {...init, body: fd});
        if (kind === 'media' && r.ok) {
            const j = await r.clone().json().catch(() => null);
            if (j && !j.error) {
                try { for (const [a, b] of done) await keepOriginal(orig, a, b, init.headers || {'X-CSRF-Token': String(init.body.get('csrf') || '')}); }
                catch (_) { root.LCNDA_APP?.toast?.(T('La photo est importée, mais son fichier HEIC n’a pas pu être gardé : ne l’efface pas de ton ordinateur.'), 'error'); }
            }
        }
        return r;
    }

    /* ═════ 📥 le dossier « Scans » : les HEIC que l'ordinateur ne sait pas convertir ═════ */
    const scanDeclined = new Set();
    async function scan(names, {again = false} = {}) {
        const list = names.filter(n => again || !scanDeclined.has(n)); if (!list.length) return 0;
        if (!await ask(list)) { list.forEach(n => scanDeclined.add(n)); return 0; }
        const A = root.LCNDA_APP; let n = 0;
        for (const name of list) {
            try {
                const r = await fetch(`api.php?action=photo_orig_scan&name=${encodeURIComponent(name)}`, {cache: 'no-store'});
                if (!r.ok) throw new Error('');
                const jpg = await toJpeg(new root.File([await r.blob()], name, {type: 'image/heic'})); agree();
                const fd = new root.FormData(); fd.append('name', name); fd.append('file', jpg, jpg.name); fd.append('csrf', A.state.csrf);
                const s = await fetch('api.php?action=photo_orig_scan_done', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A.state.csrf}});
                const j = await s.json(); if (!s.ok || j.error) throw new Error(j.error);
                n++;
            } catch (e) { scanDeclined.add(name); A.toast(e.message || T('Impossible de convertir « {name} » : rien n’a été ajouté.', {name}), 'error'); }
        }
        return n;
    }

    function install() {
        if (!root.fetch || root.fetch.__lcndaHeic) return;
        const orig = root.fetch;
        const wrapped = function (input, init) {
            const body = init?.body;
            if (body && root.FormData && body instanceof root.FormData && [...body.values()].some(v => typeof v !== 'string' && (/\.(heic|heif)$/i.test(v.name || '') || /hei[cf]/i.test(v.type || '')))) {
                let kind = ''; try { kind = door(String(input?.url || input), body); } catch (_) {}
                if (kind) return sendConverted(orig, this, input, init, kind);
            }
            return orig.call(this, input, init);
        };
        wrapped.__lcndaHeic = true; if (orig.__lcndaGen) wrapped.__lcndaGen = true; if (orig.__lcndaMedia) wrapped.__lcndaMedia = true;
        root.fetch = wrapped;
    }

    return {is, isHead, info, withInfo, toJpeg, ask, agree, scan, install, door};
});
