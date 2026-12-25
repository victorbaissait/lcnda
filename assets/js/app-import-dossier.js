/* LCNDA — 📁 Importer un dossier (avec ses sous-dossiers) : Documents → « 📁 Importer un dossier ».
 *  - navigateur : <input type="file" webkitdirectory> (tous les fichiers du dossier et de ses sous-dossiers) ;
 *    application de bureau : la fenêtre système (window.lcnda.importFolder, electron/import-folder.js : chemins relatifs
 *    seulement, aucun lien symbolique suivi, rien lu hors du dossier choisi) ;
 *  - on garde les images, PDF, sons et vidéos que les médias acceptent, dans la taille réglée (Réglages → Fichiers des médias, et
 *    la limite des traitements par lot, lib/lots.php) ; le contenu de chaque fichier est vérifié (premiers octets) ; les fichiers
 *    identiques (empreinte sha256) n'entrent qu'une fois, et pas du tout s'ils sont déjà dans les médias (lot_dup_check) ;
 *  - « Voilà ce qui va entrer » : le nombre par sous-dossier, les doublons, les fichiers laissés de côté et pourquoi ;
 *  - rangement : les sous-dossiers deviennent des « 📁 Dossiers » de Documents (app-side-folders.js, 3 niveaux au plus), ou des
 *    🏷 étiquettes, ou rien ;
 *  - barre de progression, « Arrêter » ; à la fin « ↶ Annuler » retire tout le lot (lot_undo) et les dossiers créés.
 *  Envoi : les traitements par lot (lot_begin, lot_item « new », lot_undo) : liste blanche, premiers octets, noms tirés au hasard.
 *  Les fonctions de tri n'ont pas besoin de la page : tests/test-import-dossier.js les essaie dans Node.
 */
(function (root, factory) {
    const M = factory(root);
    root.LCNDA_IMPORT_DOSSIER = M;
    if (typeof module === 'object' && module.exports) module.exports = M;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (G) {
    'use strict';
    const T = (k, v) => (G.LCNDA_I18N?.t ? G.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => (v && x in v ? v[x] : `{${x}}`)));
    const A = () => G.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const plural = (n, a, b) => (A().plural ? A().plural(n, a, b) : `${n} ${n > 1 ? (b || a + 's') : a}`);

    /** extension → [sorte, Mo au plus] : les médias que lib/lots.php accepte (LOT_TYPES), sans les documents de bureau */
    const TYPES = {heic: ['image', 60], heif: ['image', 60], jpg: ['image', 60], jpeg: ['image', 60], /* HEIC : converti à l’envoi (app-heic.js) */ png: ['image', 60], webp: ['image', 60], gif: ['image', 60], avif: ['image', 60], pdf: ['pdf', 120],
        mp3: ['audio', 400], wav: ['audio', 400], ogg: ['audio', 400], flac: ['audio', 400], m4a: ['audio', 400], aiff: ['audio', 400], mp4: ['video', 1024], mov: ['video', 1024]};
    const MAX_FILES = 2000, MAX_DEPTH = 3, MAX_FOLDERS = 200;
    const WHY_FORMAT = {tif: 'TIFF', tiff: 'TIFF', bmp: 'BMP', psd: 'Photoshop', raw: 'RAW', cr2: 'RAW', nef: 'RAW', dng: 'RAW', doc: 'Word', docx: 'Word', odt: 'LibreOffice', xls: 'Excel', xlsx: 'Excel', txt: 'texte', zip: 'ZIP'};

    /** un chemin relatif sûr (« Mariage/photo 1.jpg ») → ses morceaux, ou null (« .. », chemin absolu, caractère nul…) */
    function cleanRel(rel) {
        const r = String(rel ?? '').replace(/\\/g, '/');
        if (!r || r.includes('\0') || r.startsWith('/') || /^[a-zA-Z]:/.test(r)) return null;
        const parts = r.split('/');
        if (parts.some(s => s === '' || s === '.' || s === '..') || parts.length > 40) return null;
        return parts.map(s => s.replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 200));
    }
    const extOf = name => { const m = /\.([a-z0-9]{1,5})$/i.exec(name || ''); return m ? m[1].toLowerCase() : ''; };
    const mb = n => `${Math.max(0.1, Math.round(n / 104857.6) / 10).toLocaleString('fr-FR')} Mo`;
    /** la taille la plus grande pour cette sorte : la plus petite des deux limites (lot, Réglages → Fichiers des médias) */
    function maxBytes(kind) {
        const lot = Object.values(TYPES).find(t => t[0] === kind)?.[1] || 60;
        const set = A().mediaLimits?.maxBytes ? A().mediaLimits.maxBytes(kind === 'pdf' ? 'image' : kind) : Infinity;
        return Math.min(lot * 1048576, set);
    }

    /**
     * Trie les fichiers du dossier : entries [{rel, size}] (rel commence par le nom du dossier choisi) →
     * {items: [{i, rel, dir: [dossiers], name, ext, kind, size}], skipped: [{rel, why}]}
     */
    function classify(entries, {limit = maxBytes, maxFiles = MAX_FILES} = {}) {
        const items = [], skipped = [];
        (entries || []).forEach((e, i) => {
            const parts = cleanRel(e.rel);
            if (!parts) { skipped.push({rel: String(e.rel ?? ''), why: T('chemin refusé')}); return; }
            const name = parts[parts.length - 1], ext = extOf(name), t = TYPES[ext], size = Number(e.size) || 0;
            if (parts.some(s => s.startsWith('.'))) { skipped.push({rel: parts.join('/'), why: T('fichier caché')}); return; }
            if (!t) { skipped.push({rel: parts.join('/'), why: WHY_FORMAT[ext] ? T('format {f} non accepté', {f: WHY_FORMAT[ext]}) : ext ? T('pas une image, un PDF, un son ni une vidéo (.{ext})', {ext}) : T('fichier sans extension')}); return; }
            if (size <= 0) { skipped.push({rel: parts.join('/'), why: T('fichier vide')}); return; }
            if (size > limit(t[0])) { skipped.push({rel: parts.join('/'), why: T('trop gros ({s}, au plus {m})', {s: mb(size), m: mb(limit(t[0]))})}); return; }
            if (items.length >= maxFiles) { skipped.push({rel: parts.join('/'), why: T('plus de {n} fichiers d’un coup', {n: String(maxFiles)})}); return; }
            items.push({i, rel: parts.join('/'), dir: parts.slice(0, -1), name, ext, kind: t[0], size});
        });
        return {items, skipped};
    }

    /** les premiers octets correspondent-ils à l'extension ? (comme lib/lots.php, qui revérifie) */
    function sniff(u8, ext) {
        const s = (a, o = 0) => a.every((x, k) => u8[o + k] === (typeof x === 'string' ? x.charCodeAt(0) : x));
        const str = (t, o = 0) => s([...t], o);
        switch (ext === 'jpeg' ? 'jpg' : ext) {
            case 'heic': case 'heif': return str('ftyp', 4) && ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'].some(t => str(t, 8));
            case 'jpg': return s([0xFF, 0xD8, 0xFF]);
            case 'png': return s([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
            case 'gif': return str('GIF87a') || str('GIF89a');
            case 'webp': return str('RIFF') && str('WEBP', 8);
            case 'avif': return str('ftyp', 4) && (str('avif', 8) || str('avis', 8));
            case 'pdf': return str('%PDF-');
            case 'mp3': return str('ID3') || (u8[0] === 0xFF && (u8[1] & 0xE0) === 0xE0);
            case 'wav': return str('RIFF') && str('WAVE', 8);
            case 'ogg': return str('OggS');
            case 'flac': return str('fLaC');
            case 'm4a': return str('ftyp', 4);
            case 'aiff': return str('FORM') && (str('AIFF', 8) || str('AIFC', 8));
            case 'mp4': case 'mov': return ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].some(t => str(t, 4));
            default: return false;
        }
    }

    /** sha256 en hexadécimal (crypto.subtle ; sinon le calcul ici, pour une page ouverte sans https sur un autre ordinateur) */
    async function sha256Hex(u8) {
        const subtle = G.crypto?.subtle;
        if (subtle) { try { const h = new Uint8Array(await subtle.digest('SHA-256', u8)); return [...h].map(b => b.toString(16).padStart(2, '0')).join(''); } catch (_) {} }
        return sha256js(u8);
    }
    function sha256js(data) {
        const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
        const H = new Uint32Array([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
        const n = data.length, total = Math.ceil((n + 9) / 64) * 64, buf = new Uint8Array(total);
        buf.set(data); buf[n] = 0x80; const dv = new DataView(buf.buffer); dv.setUint32(total - 4, (n * 8) >>> 0); dv.setUint32(total - 8, Math.floor(n / 0x20000000));
        const W = new Uint32Array(64), r = (x, k) => (x >>> k) | (x << (32 - k));
        for (let o = 0; o < total; o += 64) {
            for (let t = 0; t < 16; t++) W[t] = dv.getUint32(o + t * 4);
            for (let t = 16; t < 64; t++) { const a = W[t - 15], b = W[t - 2]; W[t] = (W[t - 16] + (r(a, 7) ^ r(a, 18) ^ (a >>> 3)) + W[t - 7] + (r(b, 17) ^ r(b, 19) ^ (b >>> 10))) >>> 0; }
            let [a, b, c, d, e, f, g, h] = H;
            for (let t = 0; t < 64; t++) {
                const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + W[t]) >>> 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
                h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
            }
            H[0] += a; H[1] += b; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
        }
        return [...H].map(x => x.toString(16).padStart(8, '0')).join('');
    }

    /**
     * Lit chaque fichier gardé (contenu vérifié, empreinte) : les doublons dans le dossier même sont mis à part.
     * read(item) → Uint8Array ; onProgress(n, total) ; stop() → true pour arrêter. Rend {items, skipped, dupInside}.
     */
    async function fingerprint(items, read, {onProgress = null, stop = null} = {}) {
        const kept = [], skipped = [], dupInside = [], seen = new Map();
        for (let k = 0; k < items.length; k++) {
            if (stop?.()) throw Object.assign(new Error(T('Arrêté.')), {stopped: true});
            const it = items[k]; onProgress?.(k + 1, items.length);
            let u8; try { u8 = await read(it); } catch (e) { skipped.push({rel: it.rel, why: T('illisible ({x})', {x: String(e?.message || e).slice(0, 80)})}); continue; }
            if (!sniff(u8, it.ext)) { skipped.push({rel: it.rel, why: T('le contenu ne correspond pas à l’extension .{ext}', {ext: it.ext})}); continue; }
            const h = await sha256Hex(u8);
            if (seen.has(h)) { dupInside.push({...it, sha256: h, of: seen.get(h).rel}); continue; }
            const x = {...it, sha256: h}; seen.set(h, x); kept.push(x);
        }
        return {items: kept, skipped, dupInside};
    }

    /** les sous-dossiers et leurs nombres : [{dir: 'Photos/Mariage', n, dups, skipped}] (dans l'ordre alphabétique) */
    function groupsOf(items, {dups = [], skipped = []} = {}) {
        const g = new Map(), key = rel => { const p = String(rel).split('/'); return p.slice(0, -1).join('/'); };
        const add = (rel, f) => { const k = key(rel); if (!g.has(k)) g.set(k, {dir: k, n: 0, dups: 0, skipped: 0}); g.get(k)[f]++; };
        items.forEach(x => add(x.rel, 'n')); dups.forEach(x => add(x.rel, 'dups')); skipped.forEach(x => add(x.rel, 'skipped'));
        return [...g.values()].sort((a, b) => a.dir.localeCompare(b.dir, 'fr', {numeric: true}));
    }
    /** 🏷 les étiquettes d'un fichier : un nom de dossier par étiquette (80 caractères, 40 au plus) */
    const tagsOf = dir => [...new Set(dir.map(s => s.trim().slice(0, 80)).filter(Boolean))].slice(0, 40);

    /**
     * 📁 Les dossiers de Documents à créer (ou à reprendre s'ils existent au même endroit avec le même nom) pour ces sous-dossiers.
     * Trois niveaux au plus : au-delà, les noms se joignent dans le troisième (« Vacances › 1962 › Été »). 200 dossiers au plus.
     * data : SF.read('document') (non modifié) → {data (copie avec les nouveaux), created: [ids], folderOf: Map('a/b' → id)}
     */
    function folderPlan(dirs, data, {newId = () => 'f_' + Math.random().toString(36).slice(2, 12), maxDepth = MAX_DEPTH, maxFolders = MAX_FOLDERS} = {}) {
        const d = JSON.parse(JSON.stringify(data || {folders: [], of: {}, closed: []}));
        d.folders = d.folders || []; d.of = d.of || {}; d.closed = d.closed || [];
        const created = [], folderOf = new Map();
        const find = (name, parent) => d.folders.find(f => (f.parent || null) === (parent || null) && f.name.toLowerCase() === name.toLowerCase());
        for (const dir of dirs) {
            const key = dir.join('/'); if (!dir.length || folderOf.has(key)) continue;
            const segs = dir.length > maxDepth ? [...dir.slice(0, maxDepth - 1), dir.slice(maxDepth - 1).join(' › ')] : dir;
            let parent = null;
            for (const raw of segs) {
                const name = String(raw).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || T('Dossier');
                let f = find(name, parent);
                if (!f) { if (d.folders.length >= maxFolders) break; f = {id: newId(), name, parent}; d.folders.push(f); created.push(f.id); }
                parent = f.id;
            }
            if (parent) folderOf.set(key, parent);
        }
        return {data: d, created, folderOf};
    }

    /* ═════════════ la fenêtre ═════════════ */
    const kiosk = () => !!G.document?.body?.classList.contains('is-kiosk');
    const SF = () => G.LCNDA_SIDE_FOLDERS;
    const csrf = () => A().state?.csrf || '';
    const headers = () => ({'X-CSRF-Token': csrf(), ...(typeof G.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': G.LCNDA_GENEALOGY} : {})});
    const post = async (action, body) => { const r = await A().api(action, {}, {method: 'POST', body}); return r.result || r; };

    /** choisir le dossier : l'application de bureau (fenêtre système) ou le navigateur (<input webkitdirectory>) → {name, entries, skipped} | null */
    function chooseFolder() {
        const D = G.lcnda?.importFolder;
        if (D?.choose) return D.choose().then(r => {
            if (!r || r.canceled) return null; if (!r.ok) throw new Error(r.error || T('Dossier illisible.'));
            const entries = (r.files || []).map((f, i) => ({rel: `${r.name}/${f.rel}`, size: f.size, read: async () => { const x = await D.read(r.token, i); if (!x?.ok) throw new Error(x?.error || T('illisible')); return x.data instanceof Uint8Array ? x.data : new Uint8Array(x.data); }}));
            return {name: r.name, entries, skipped: (r.skipped || []).map(s => ({rel: `${r.name}/${s.rel}`, why: T(s.why)})), forget: () => D.forget?.(r.token)};
        });
        return new Promise(resolve => {
            const inp = G.document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.webkitdirectory = true; inp.setAttribute('webkitdirectory', ''); inp.hidden = true;
            let done = false; const finish = v => { if (done) return; done = true; inp.remove(); resolve(v); };
            inp.addEventListener('change', () => {
                const files = [...(inp.files || [])]; if (!files.length) return finish(null);
                const name = String(files[0].webkitRelativePath || files[0].name).split('/')[0] || T('Dossier');
                finish({name, entries: files.map(f => ({rel: f.webkitRelativePath || f.name, size: f.size, read: async () => new Uint8Array(await f.arrayBuffer())})), skipped: []});
            });
            inp.addEventListener('cancel', () => finish(null));
            G.document.body.appendChild(inp); inp.click();
        });
    }

    function open({onDone = null} = {}) {
        if (kiosk()) { A().toast?.(T('Mode consultation : rien ne peut être ajouté.'), 'error'); return null; }
        const UI = G.LCNDA_UI || {};
        const dlg = G.document.createElement('dialog'); dlg.className = 'modal idos';
        const pref = (() => { try { return G.localStorage.getItem('lcnda-import-dossier-rangement') || 'folders'; } catch (_) { return 'folders'; } })();
        let pick = null, an = null, stop = false, busy = false, mode = ['folders', 'tags', 'none'].includes(pref) ? pref : 'folders';
        dlg.innerHTML = `<form method="dialog"><div class="modal-head"><div><span class="eyebrow">${esc(T('DOCUMENTS'))}</span><h2>${esc(T('📁 Importer un dossier (avec ses sous-dossiers)'))}</h2></div><button type="button" class="icon-button" data-idos-x aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="modal-body idos-body" data-idos-body></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button secondary" data-idos-x>${esc(T('Annuler'))}</button><button type="button" class="button" data-idos-go hidden></button></div></form>`;
        G.document.body.appendChild(dlg);
        const $ = s => dlg.querySelector(s), body = $('[data-idos-body]'), go = $('[data-idos-go]');
        const close = () => { stop = true; if (!busy) { pick?.forget?.(); dlg.close(); } };
        dlg.addEventListener('close', () => dlg.remove());
        dlg.addEventListener('cancel', e => { if (busy) { e.preventDefault(); stop = true; } });
        dlg.querySelectorAll('[data-idos-x]').forEach(b => b.addEventListener('click', close));
        const progress = (label, n, total) => `<div class="idos-prog" role="status"><span>${esc(label)}</span><progress max="${Math.max(1, total)}" value="${n}"></progress><small>${esc(`${n} / ${total}`)}</small></div>`;
        const start = () => {
            go.hidden = true;
            body.innerHTML = `<p>${esc(T('Choisis un dossier de ton ordinateur : ses photos, PDF, sons et vidéos entrent dans Documents, avec ceux de ses sous-dossiers.'))}</p>
                <ul class="idos-rules"><li>${esc(T('Les autres fichiers (Word, TIFF, fichiers cachés…) sont laissés de côté : tu verras lesquels et pourquoi avant d’importer.'))}</li>
                <li>${esc(T('Un fichier en double (identique, même sous un autre nom) n’entre qu’une fois, et pas du tout s’il est déjà dans les médias.'))}</li>
                <li>${esc(T('Les raccourcis (liens) vers d’autres dossiers ne sont pas suivis.'))}</li></ul>
                <p><button type="button" class="button" data-idos-pick>${esc(T('📁 Choisir le dossier…'))}</button></p>${G.LCNDA_EXT?.rangerTrouve?.porte ? `<p class="k-import-ens"><span>${esc(T('Un PDF, une page web ou un tableau parle de ces photos ? L’app peut tout relier.'))}</span>${G.LCNDA_EXT.rangerTrouve.porte('button small secondary')}</p>` : ''}`;
            $('[data-idos-pick]').addEventListener('click', async () => {
                try { pick = await chooseFolder(); } catch (e) { body.insertAdjacentHTML('beforeend', UI.notice ? UI.notice('error', e.message) : `<p class="error-text">${esc(e.message)}</p>`); return; }
                if (pick) analyze();
            });
        };
        async function analyze() {
            busy = true; stop = false;
            const c = classify(pick.entries);
            body.innerHTML = progress(T('Lecture des fichiers de « {d} »…', {d: pick.name}), 0, c.items.length);
            try {
                const f = await fingerprint(c.items, it => pick.entries[it.i].read(), {stop: () => stop, onProgress: (n, t) => { const p = body.querySelector('progress'); if (p) { p.value = n; p.max = t; body.querySelector('.idos-prog small').textContent = `${n} / ${t}`; } }});
                let inBase = {};
                if (f.items.length) { try { inBase = (await post('lot_dup_check', {items: f.items.map(x => ({size: x.size, sha256: x.sha256}))})).dups || {}; } catch (_) { inBase = {}; } }
                const already = f.items.filter(x => inBase[x.sha256]), items = f.items.filter(x => !inBase[x.sha256]);
                an = {items, already, dupInside: f.dupInside, skipped: [...pick.skipped, ...c.skipped, ...f.skipped]};
                busy = false; preview();
            } catch (e) { busy = false; if (e.stopped) { pick?.forget?.(); dlg.close(); return; } body.innerHTML = UI.notice ? UI.notice('error', e.message) : esc(e.message); }
        }
        function preview() {
            const {items, already, dupInside, skipped} = an, dups = [...dupInside, ...already];
            const groups = groupsOf(items, {dups, skipped});
            const size = items.reduce((s, x) => s + x.size, 0);
            const seg = UI.segmented ? UI.segmented({label: T('Les sous-dossiers deviennent'), cls: 'idos-mode', items: [['folders', T('📁 Dossiers de Documents')], ['tags', T('🏷 Étiquettes')], ['none', T('Rien')]].map(([k, l]) => ({on: mode === k, attrs: `data-idos-mode="${k}"`, html: esc(l)}))}) : '';
            body.innerHTML = `<p class="idos-sum"><b>${esc(plural(items.length, 'fichier à importer', 'fichiers à importer'))}</b>${items.length ? ` (${esc(mb(size))})` : ''} · ${esc(plural(groups.filter(g => g.n).length, 'dossier', 'dossiers'))}${dups.length ? ` · ${esc(plural(dups.length, 'doublon', 'doublons'))}` : ''}${skipped.length ? ` · ${esc(plural(skipped.length, 'laissé de côté', 'laissés de côté'))}` : ''}</p>
                ${items.length ? `<div class="idos-opt"><span class="idos-lab">${esc(T('Les sous-dossiers deviennent'))}</span>${seg}</div>` : ''}
                <div class="idos-groups" role="table" aria-label="${esc(T('Par sous-dossier'))}"><div class="idos-row idos-head" role="row"><span role="columnheader">${esc(T('Dossier'))}</span><span role="columnheader">${esc(T('À importer'))}</span><span role="columnheader">${esc(T('Doublons'))}</span><span role="columnheader">${esc(T('Laissés'))}</span></div>
                ${groups.slice(0, 300).map(g => `<div class="idos-row" role="row"><span role="cell" class="idos-dir">📁 ${esc(g.dir || pick.name)}</span><span role="cell">${g.n || '—'}</span><span role="cell">${g.dups || '—'}</span><span role="cell">${g.skipped || '—'}</span></div>`).join('')}</div>
                ${dups.length ? `<details class="idos-det"><summary>${esc(T('Doublons : pas importés ({n})', {n: String(dups.length)}))}</summary><ul>${dups.slice(0, 300).map(x => `<li>${esc(x.rel)} <small class="muted">— ${esc(x.of ? T('identique à {f}', {f: x.of}) : T('déjà dans les médias'))}</small></li>`).join('')}</ul></details>` : ''}
                ${skipped.length ? `<details class="idos-det"${items.length ? '' : ' open'}><summary>${esc(T('Laissés de côté ({n})', {n: String(skipped.length)}))}</summary><ul>${skipped.slice(0, 300).map(x => `<li>${esc(x.rel)} <small class="muted">— ${esc(x.why)}</small></li>`).join('')}${skipped.length > 300 ? `<li>…</li>` : ''}</ul></details>` : ''}
                ${items.length ? '' : (A().empty ? A().empty(T('Rien à importer dans ce dossier.'), {icon: '📁'}) : `<p>${esc(T('Rien à importer dans ce dossier.'))}</p>`)}
                <p><button type="button" class="button small secondary" data-idos-other>${esc(T('📁 Choisir un autre dossier…'))}</button></p>`;
            body.querySelectorAll('[data-idos-mode]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.idosMode; UI.segPick ? UI.segPick(b) : null; try { G.localStorage.setItem('lcnda-import-dossier-rangement', mode); } catch (_) {} }));
            body.querySelector('[data-idos-other]').addEventListener('click', () => { pick?.forget?.(); start(); $('[data-idos-pick]').click(); });
            go.hidden = !items.length; go.disabled = false; go.textContent = T('⤒ Importer {x}', {x: plural(items.length, 'fichier', 'fichiers')});
        }
        go.addEventListener('click', async () => {
            if (!an?.items.length || busy) return;
            busy = true; stop = false; go.disabled = true;
            const items = an.items, total = items.length, errors = [], made = [];
            body.innerHTML = progress(T('Import de « {d} »…', {d: pick.name}), 0, total) + `<p><button type="button" class="button small secondary" data-idos-stop>${esc(T('⏹ Arrêter'))}</button></p>`;
            body.querySelector('[data-idos-stop]').addEventListener('click', e => { stop = true; e.currentTarget.disabled = true; e.currentTarget.textContent = T('Arrêt après ce fichier…'); });
            let token = '';
            try { token = (await post('lot_begin', {count: total, name: T('Dossier « {d} »', {d: pick.name}).slice(0, 80)})).token; }
            catch (e) { busy = false; body.innerHTML = UI.notice ? UI.notice('error', e.message) : esc(e.message); return; }
            for (let k = 0; k < total && !stop; k++) {
                const it = items[k];
                try {
                    const u8 = await pick.entries[it.i].read();
                    const fd = new FormData();
                    fd.append('csrf', csrf()); fd.append('token', token); fd.append('mode', 'new'); fd.append('name', it.name); fd.append('title', it.name.replace(/\.[^.]+$/, ''));
                    fd.append('file', new Blob([u8]), it.name);
                    if (mode === 'tags' && it.dir.length) fd.append('label_names', tagsOf(it.dir).join('\n'));
                    const r = await fetch('api.php?action=lot_item', {method: 'POST', body: fd, headers: headers()});
                    const j = await r.json().catch(() => ({}));
                    if (!r.ok || j.error) throw new Error(j.error || T('envoi impossible'));
                    made.push({id: Number(j.result?.media_id), dir: it.dir});
                } catch (e) { errors.push(`${it.rel} : ${e.message || e}`); }
                const p = body.querySelector('progress'); if (p) { p.value = k + 1; body.querySelector('.idos-prog small').textContent = `${k + 1} / ${total}`; }
            }
            // 📁 les sous-dossiers deviennent des dossiers de Documents (seulement ceux qui ont reçu un fichier)
            let createdFolders = [];
            if (mode === 'folders' && made.length && SF()?.read) {
                const plan = folderPlan([...new Map(made.filter(m => m.dir.length).map(m => [m.dir.join('/'), m.dir])).values()], SF().read('document'));
                made.forEach(m => { const f = plan.folderOf.get(m.dir.join('/')); if (f && m.id) plan.data.of[String(m.id)] = f; });
                SF().write('document', plan.data); createdFolders = plan.created;
            }
            busy = false; pick?.forget?.(); dlg.close();
            const ids = made.map(m => m.id);
            try { G.document.dispatchEvent(new CustomEvent('lcnda:media-changed', {detail: {source: 'import-dossier', action: 'create', ids}})); } catch (_) {}
            A().renderSidebar?.();
            const msg = (stop ? T('Import arrêté : {x} depuis « {d} »', {x: plural(made.length, 'fichier importé', 'fichiers importés'), d: pick.name}) : T('{x} depuis « {d} »', {x: plural(made.length, 'fichier importé', 'fichiers importés'), d: pick.name}))
                + (errors.length ? ' · ' + T('{n} refusé(s) : {e}', {n: String(errors.length), e: errors.slice(0, 2).join(' ; ')}) : '');
            if (!made.length) { A().toast?.(msg, 'error'); return; }
            const undo = async () => {
                await post('lot_undo', {token});
                if (SF()?.read) { // les dossiers créés repartent s'ils sont vides ; les fichiers importés ne sont plus rangés
                    const d = SF().read('document'); ids.forEach(id => { delete d.of[String(id)]; });
                    const used = new Set(Object.values(d.of)); let again = true;
                    while (again) { again = false; d.folders = d.folders.filter(f => { const keep = !createdFolders.includes(f.id) || used.has(f.id) || d.folders.some(x => x.parent === f.id); if (!keep) again = true; return keep; }); }
                    SF().write('document', d);
                }
                try { G.document.dispatchEvent(new CustomEvent('lcnda:media-changed', {detail: {source: 'import-dossier', action: 'undo', ids}})); } catch (_) {}
                A().renderSidebar?.(); await onDone?.();
            };
            if (A().undoToast) A().undoToast(msg, {icon: '📁', undoneText: T('Dossier « {d} »', {d: pick.name}), undo}); else A().toast?.(msg, errors.length ? 'error' : 'success');
            await onDone?.();
        });
        dlg.showModal(); start();
        return dlg;
    }

    return {TYPES, cleanRel, classify, sniff, sha256Hex, sha256js, fingerprint, groupsOf, tagsOf, folderPlan, maxBytes, open, chooseFolder};
});
