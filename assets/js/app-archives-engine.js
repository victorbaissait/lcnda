/**
 * LCNDA — 🗜 Compresser en archive et ouvrir les archives reçues : le MOTEUR (maquette docs/design/compresser-archives.html).
 * Écran : assets/js/app-archives.js. Essai : tests/test-archives.js.
 *
 * LE SEUL FABRICANT DE ZIP RESTE app-tableur-engine.js (LCNDA_SHEET.makeZip / zipStore / unzip) : il est enrichi (niveau, mot de
 * passe AES-256, lecture des ZIP chiffrés, chemins piégés refusés) et passe ici seulement pour ce qu'il ne sait pas faire seul
 * (zip.js). Ce moteur s'en sert pour tout ZIP ; il ajoute les autres formats, le découpage en parties et la lecture des archives.
 *
 * Bibliothèques libres, chargées seulement à la demande (assets/vendor, chacune avec LICENSE et README.txt) :
 *   zip.js 2.7.62 (BSD-3-Clause)         ZIP avec mot de passe AES-256, niveaux, lecture des ZIP chiffrés
 *   libarchive.js 2.0.2 (MIT ; libarchive BSD-2-Clause, zlib, bzip2, xz)  TAR.BZ2/XZ/LZ/LZMA/Z, CPIO, AR, SHAR, ISO, WARC ;
 *                                        ouverture de RAR, CAB, LHA, RPM, DEB, ISO, XAR, WARC…
 *   7z-wasm 1.2.0 (7-Zip 24.09 recompilé SANS le code RAR, LGPL 2.1)  7z avec mot de passe et noms chiffrés ; ouverture des 7z,
 *                                        DMG, WIM, ARJ, ZIP en parties .z01, et des .bz2 / .xz / .lzma / .lz seuls
 *   @bokuweb/zstd-wasm 0.0.27 (MIT ; Zstandard BSD) et fzstd 0.1.1 (MIT)    .zst (compresser / ouvrir)
 *   lz4js 0.2.0 (ISC)                    .lz4
 * Le TAR lui-même (en-têtes ustar + pax pour les noms accentués ou longs, dates gardées) est écrit et lu ici, sans bibliothèque ;
 * le gzip est celui du navigateur (CompressionStream / DecompressionStream).
 *
 * Garde-fous à l'ouverture (comme LCNDA_SHEET.unzip) : nombre d'éléments, taille totale et par élément, « bombe zip » (rapport
 * décompressé / compressé), chemins piégés (« ../ », chemin absolu, lettre de lecteur) refusés et comptés. Rien n'est envoyé.
 * window.LCNDA_ARCHIVER (navigateur) ; module.exports (Node, pour les essais des parties sans bibliothèque).
 */
(function (root, factory) {
    const A = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = A;
    if (typeof window !== 'undefined') window.LCNDA_ARCHIVER = A;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (G) {
    'use strict';
    const T = (s, v) => (G && G.LCNDA_I18N && typeof G.LCNDA_I18N.t === 'function' ? G.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const S = () => G.LCNDA_SHEET || (typeof require === 'function' ? (() => { try { return require('./app-tableur-engine.js'); } catch (_) { return null; } })() : null);
    const MB = 1048576;

    /* ═════════ Les formats : une ligne « ✓ avantage · ✗ inconvénient » pour chacun (règle de l'appli) ═════════ */
    /** id, nom, extension, ce qu'on sait faire (create / open), mode simple, mot de passe, niveaux, la ligne d'explication */
    const FORMATS = [
        {id: 'zip', label: 'ZIP', ext: '.zip', mime: 'application/zip', create: true, open: true, simple: true, password: true, level: true, line: '✓ s’ouvre partout, sans rien installer · ✗ compresse moins que 7z'},
        {id: '7z', label: '7z', ext: '.7z', mime: 'application/x-7z-compressed', create: true, open: true, simple: true, password: true, level: true, encNames: true, line: '✓ le plus petit, mot de passe solide · ✗ il faut un logiciel d’archives pour l’ouvrir (7-Zip, Keka… gratuits)'},
        {id: 'tar.gz', label: 'TAR.GZ', ext: '.tar.gz', mime: 'application/gzip', create: true, open: true, simple: true, line: '✓ le classique de Mac et Linux, rapide · ✗ pas de mot de passe, Windows l’ouvre moins bien'},
        {id: 'tar.xz', label: 'TAR.XZ', ext: '.tar.xz', mime: 'application/x-xz', create: true, open: true, simple: true, line: '✓ très petit, comme le 7z · ✗ lent à faire, pas de mot de passe'},
        {id: 'tar.zst', label: 'TAR.ZST', ext: '.tar.zst', mime: 'application/zstd', create: true, open: true, simple: true, level: true, line: '✓ presque aussi petit que xz, bien plus rapide · ✗ récent : les vieux logiciels ne le connaissent pas'},
        {id: 'iso', label: 'ISO', ext: '.iso', mime: 'application/x-iso9660-image', create: true, open: true, simple: true, line: '✓ à graver tel quel sur un CD ou un DVD · ✗ ne compresse pas du tout'},
        {id: 'tar', label: 'TAR', ext: '.tar', mime: 'application/x-tar', create: true, open: true, line: '✓ réunit sans rien changer, très rapide · ✗ aucune compression'},
        {id: 'tar.bz2', label: 'TAR.BZ2', ext: '.tar.bz2', mime: 'application/x-bzip2', create: true, open: true, line: '✓ un peu plus petit que gzip · ✗ plus lent'},
        {id: 'tar.lz4', label: 'TAR.LZ4', ext: '.tar.lz4', mime: 'application/x-lz4', create: true, open: true, line: '✓ le plus rapide de tous · ✗ compresse peu'},
        {id: 'tar.lz', label: 'TAR.LZ (lzip)', ext: '.tar.lz', mime: 'application/x-lzip', create: true, open: true, line: '✓ très petit, pensé pour l’archivage long · ✗ rare, lent'},
        {id: 'tar.lzma', label: 'TAR.LZMA', ext: '.tar.lzma', mime: 'application/x-lzma', create: true, open: true, line: '✓ très petit · ✗ ancien, remplacé par xz'},
        {id: 'tar.Z', label: 'TAR.Z (compress)', ext: '.tar.Z', mime: 'application/x-compress', create: true, open: true, line: '✓ s’ouvre sur les très vieux Unix · ✗ compresse mal'},
        {id: 'cpio', label: 'CPIO', ext: '.cpio', mime: 'application/x-cpio', create: true, open: true, tech: true, line: '✓ format Unix des paquets et des systèmes · ✗ technique, ne compresse pas, sans les dates'},
        {id: 'ar', label: 'AR', ext: '.a', mime: 'application/x-archive', create: true, open: true, tech: true, flat: true, line: '✓ format Unix (bibliothèques, paquets .deb) · ✗ technique, sans dossiers ni compression'},
        {id: 'shar', label: 'SHAR', ext: '.shar', mime: 'application/x-shar', create: true, open: false, tech: true, line: '✓ un script qui recrée les fichiers sous Unix · ✗ technique, ne se rouvre pas ici'},
        {id: 'warc', label: 'WARC', ext: '.warc', mime: 'application/warc', create: true, open: true, tech: true, line: '✓ le format des archives du Web (bibliothèques, archivistes) · ✗ pour spécialistes, ne compresse pas'},
        {id: 'gz', label: 'GZ (un fichier)', ext: '.gz', mime: 'application/gzip', create: true, open: true, single: true, line: '✓ compresse un seul gros fichier, rapide · ✗ un seul fichier'},
        {id: 'bz2', label: 'BZ2 (un fichier)', ext: '.bz2', mime: 'application/x-bzip2', create: true, open: true, single: true, line: '✓ un seul fichier, un peu plus petit que gz · ✗ plus lent'},
        {id: 'xz', label: 'XZ (un fichier)', ext: '.xz', mime: 'application/x-xz', create: true, open: true, single: true, line: '✓ un seul fichier, très petit · ✗ lent à faire'},
        {id: 'zst', label: 'ZST (un fichier)', ext: '.zst', mime: 'application/zstd', create: true, open: true, single: true, level: true, line: '✓ un seul fichier, petit et rapide · ✗ récent'},
        {id: 'lz4', label: 'LZ4 (un fichier)', ext: '.lz4', mime: 'application/x-lz4', create: true, open: true, single: true, line: '✓ un seul fichier, ultra-rapide · ✗ compresse peu'},
        {id: 'lz', label: 'LZ (un fichier)', ext: '.lz', mime: 'application/x-lzip', create: true, open: false, single: true, line: '✓ un seul fichier, très petit · ✗ rare, ne se rouvre pas ici (un TAR.LZ, si)'},
        {id: 'lzma', label: 'LZMA (un fichier)', ext: '.lzma', mime: 'application/x-lzma', create: true, open: true, single: true, line: '✓ un seul fichier, très petit · ✗ ancien'},
        // ouverture seulement
        {id: 'rar', label: 'RAR', ext: '.rar', open: true, line: '✗ impossible à créer en logiciel libre (format propriétaire) · ✓ s’ouvre ici ; pour en faire, prends ZIP ou 7z'},
        {id: 'cab', label: 'CAB', ext: '.cab', open: true, line: '✓ s’ouvre (vieux format de Windows) · ✗ ne se crée pas ici'},
        {id: 'lha', label: 'LHA / LZH', ext: '.lzh', open: true, line: '✓ s’ouvre (vieux format japonais, Amiga) · ✗ ne se crée pas ici'},
        {id: 'deb', label: 'DEB', ext: '.deb', open: true, line: '✓ s’ouvre (paquet Linux) · ✗ ne se crée pas ici'},
        {id: 'rpm', label: 'RPM', ext: '.rpm', open: true, line: '✓ s’ouvre (paquet Linux) · ✗ ne se crée pas ici'},
        {id: 'xar', label: 'XAR', ext: '.xar', open: true, line: '✓ s’ouvre (paquets Mac) · ✗ ne se crée pas ici'},
        {id: 'dmg', label: 'DMG', ext: '.dmg', open: true, line: '✓ s’ouvre le plus souvent (image disque Mac) · ✗ ne se crée pas ici'},
        {id: 'wim', label: 'WIM', ext: '.wim', open: true, line: '✓ s’ouvre (image Windows) · ✗ ne se crée pas ici'},
        {id: 'arj', label: 'ARJ', ext: '.arj', open: true, line: '✓ s’ouvre (vieux format DOS) · ✗ ne se crée pas ici'},
        {id: 'ace', label: 'ACE', ext: '.ace', open: false, line: '✗ aucun lecteur libre : ouvre-le avec le logiciel qui l’a fait, puis refais un ZIP'},
    ];
    const FMT = Object.fromEntries(FORMATS.map(f => [f.id, f]));
    const SIMPLE = FORMATS.filter(f => f.simple).map(f => f.id);
    /** niveaux : la ligne de chacun */
    const LEVELS = [
        {id: 'fast', label: 'Rapide', line: '✓ vite fait · ✗ un peu plus gros'},
        {id: 'normal', label: 'Normal', line: '✓ le bon équilibre (conseillé) · ✗ rien de particulier'},
        {id: 'max', label: 'Maximum', line: '✓ le plus petit possible · ✗ plus long à faire'},
        {id: 'store', label: 'Sans compression', line: '✓ immédiat, rien n’est changé · ✗ aussi gros que les fichiers'},
    ];
    /** découper en parties (octets) */
    const SPLITS = [
        {id: 'none', label: 'non, un seul fichier', size: 0, line: '✓ le plus simple à rouvrir · ✗ peut être trop gros pour un envoi'},
        {id: 'mail', label: 'pour un mail (20 Mo)', size: 20 * MB, line: '✓ passe dans la plupart des messageries · ✗ beaucoup de parties si c’est gros'},
        {id: 'wetransfer', label: 'envoi gratuit en ligne (2 Go)', size: 2048 * MB, line: '✓ la limite des envois gratuits courants · ✗ rien'},
        {id: 'cd', label: 'CD (700 Mo)', size: 700 * MB, line: '✓ une partie par CD · ✗ il faut tous les CD pour rouvrir'},
        {id: 'fat32', label: 'clé USB ancienne, FAT32 (4 Go)', size: 4095 * MB, line: '✓ passe sur toutes les clés USB · ✗ rien'},
        {id: 'custom', label: 'taille à choisir…', size: -1, line: '✓ la taille que tu veux · ✗ à connaître'},
    ];
    const LIMITS = {entries: 20000, total: 2048 * MB, entry: 1024 * MB, ratio: 400, file: 4096 * MB};

    /* ═════════ Petits outils ═════════ */
    const enc8 = s => new TextEncoder().encode(s);
    const u8of = async d => (d instanceof Uint8Array ? d : d instanceof ArrayBuffer ? new Uint8Array(d) : typeof d === 'string' ? enc8(d) : d && typeof d.arrayBuffer === 'function' ? new Uint8Array(await d.arrayBuffer()) : new Uint8Array(0));
    const concatU8 = list => { const n = list.reduce((a, x) => a + x.length, 0), out = new Uint8Array(n); let o = 0; for (const x of list) { out.set(x, o); o += x.length; } return out; };
    const sameBytes = (a, b) => { if (!a || !b || a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
    /** un chemin dans une archive : jamais « ../ », jamais absolu, jamais de lettre de lecteur ni de caractère de contrôle */
    function isSafePath(p) {
        const s = String(p ?? '');
        if (!s || s.length > 1024 || /[\0-\x1f]/.test(s)) return false;
        if (/^[\\/]/.test(s) || /^[a-z]:/i.test(s)) return false;
        return !s.split(/[\\/]+/).some(x => x === '..');
    }
    /** un nom de fichier propre (garde les accents ; enlève / \ : * ? " < > | et les espaces en trop) */
    function cleanName(s, fallback = 'fichier') {
        let t = String(s ?? '').normalize('NFC').replace(/[\0-\x1f\x7f/\\:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '').slice(0, 90).trim();
        if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(t)) t = '_' + t;
        return t || fallback;
    }
    const extOf = name => (String(name || '').match(/\.([a-z0-9]{1,5})$/i) || ['', ''])[1].toLowerCase();
    /** un nom unique dans un dossier de l'archive */
    function uniqueIn(used, folder, base, ext) {
        const key = n => (folder ? folder + '/' : '') + n;
        let n = base + (ext ? '.' + ext : ''), k = 2;
        while (used.has(key(n).toLowerCase())) n = `${base} (${k++})${ext ? '.' + ext : ''}`;
        used.add(key(n).toLowerCase());
        return key(n);
    }
    const KIND_DIR = {image: 'Photos', video: 'Vidéos', audio: 'Sons', document: 'Documents', source: 'Sources', other: 'Autres'};
    /** le chemin d'un élément dans l'archive : rangement (kind | person | year | flat) et nom (title | orig | date) */
    function pathFor(item, {layout = 'kind', naming = 'title', used = new Set()} = {}) {
        const ext = extOf(item.filename || item.name) || extOf(item.ext ? 'x.' + item.ext : '');
        const titleBase = cleanName(String(item.title || '').replace(new RegExp(`\\.${ext}$`, 'i'), ''), 'fichier');
        let base = naming === 'orig' ? cleanName(String(item.orig || item.filename || item.title || '').replace(/\.[a-z0-9]{1,5}$/i, ''), titleBase)
            : naming === 'date' ? cleanName(`${item.year ? String(item.year) + ' - ' : ''}${titleBase}`) : titleBase;
        let folder = '';
        if (layout === 'kind') folder = T(KIND_DIR[item.kind] || KIND_DIR.other);
        else if (layout === 'person') folder = cleanName(item.persons?.[0] || '', T('Sans personne'));
        else if (layout === 'year') folder = item.year ? String(item.year) : T('Sans date');
        return uniqueIn(used, folder, base, ext);
    }
    /** taille lisible : « 1,7 Go » */
    function sizeText(n) {
        n = Number(n) || 0;
        const f = (v, u) => `${v.toLocaleString('fr-FR', {maximumFractionDigits: v < 10 ? 1 : 0})} ${u}`;
        return n >= 1073741824 ? f(n / 1073741824, T('Go')) : n >= MB ? f(n / MB, T('Mo')) : n >= 1024 ? f(n / 1024, T('Ko')) : f(n, T('octets'));
    }
    /** combien pèsera l'archive (environ) : photos, vidéos, sons et PDF sont déjà compressés */
    function estimate(items, format = 'zip', level = 'normal') {
        const f = FMT[format] || FMT.zip, store = level === 'store' || ['tar', 'iso', 'cpio', 'ar', 'shar', 'warc'].includes(f.id);
        const strong = ['7z', 'tar.xz', 'xz', 'tar.lz', 'lz', 'tar.lzma', 'lzma', 'tar.zst', 'zst'].includes(f.id) || level === 'max';
        const weak = ['tar.lz4', 'lz4', 'tar.Z'].includes(f.id) || level === 'fast';
        let before = 0, after = 0;
        for (const it of items) {
            const n = Number(it.size) || 0; before += n;
            const e = extOf(it.filename || it.name);
            const packed = ['image', 'video', 'audio'].includes(it.kind) || /^(jpe?g|png|gif|webp|avif|heic|mp[34]|m4a|ogg|webm|mov|flac|zip|7z|gz|xz|docx|xlsx|odt|ods|pptx|epub)$/.test(e);
            const pdf = e === 'pdf';
            const r = store ? 1 : packed ? 0.985 : pdf ? (strong ? 0.82 : 0.9) : strong ? 0.22 : weak ? 0.5 : 0.32;
            after += n * r + (f.id === 'tar' || f.id.startsWith('tar') ? 1024 : 120);
        }
        if (f.id === 'iso') after += 400 * 1024;
        return {before, after: Math.round(after), alreadyPacked: items.length && items.every(it => ['image', 'video', 'audio'].includes(it.kind))};
    }
    /** 📤 Partager : ce qui part et ce qui reste de côté (le serveur marque blocked + why) ; 👤 Moi : tout */
    function shareSplit(items, purpose = 'share') {
        if (purpose !== 'share') return {kept: items.slice(), left: []};
        const kept = [], left = [];
        for (const it of items) (it.blocked ? left : kept).push(it);
        return {kept, left};
    }
    /** le sommaire (qui, quoi, quand) et la façon de rouvrir les parties */
    function summaryText({title = '', entries = [], purpose = 'share', left = 0, parts = 0, format = 'zip', password = false, date = new Date()} = {}) {
        const f = FMT[format] || FMT.zip, L = [];
        L.push(T('Sommaire — {t}', {t: title}), T('Archive faite avec LCNDA le {d}.', {d: date.toLocaleDateString('fr-FR')}), '');
        if (purpose === 'share') L.push(T('Pour partager : les éléments confidentiels et ceux qui touchent une personne vivante n’y sont pas ({n} laissé(s) de côté).', {n: String(left)}), '');
        for (const e of entries) L.push(`- ${e.path}${e.title && e.title !== e.path ? ` — ${e.title}` : ''}${e.date ? ` (${e.date})` : ''}${e.persons?.length ? ` · ${e.persons.join(', ')}` : ''}`);
        if (parts > 1) L.push('', T('Cette archive est découpée en {n} parties ({x}.001, .002…). Mets-les toutes dans le même dossier, puis ouvre la première (.001) avec 7-Zip, Keka ou LCNDA : les parties se recollent toutes seules.', {n: String(parts), x: f.ext}));
        if (password) L.push('', T('Il faut le mot de passe pour l’ouvrir (il n’est écrit nulle part dans l’archive).'));
        return L.join('\r\n');
    }

    /* ═════════ Découper, recoller ═════════ */
    /** une archive en parties .001, .002… (comme 7-Zip, Keka, WinRAR : il suffit de les mettre bout à bout) */
    function splitBlob(blob, size, name) {
        if (!size || size <= 0 || blob.size <= size) return [{name, blob}];
        const parts = []; let i = 0;
        for (let o = 0; o < blob.size; o += size) parts.push({name: `${name}.${String(++i).padStart(3, '0')}`, blob: blob.slice(o, Math.min(blob.size, o + size), blob.type)});
        return parts;
    }
    /** des fichiers déposés → l'archive entière : .001/.002… recollées ; .z01 + .zip et .partN.rar laissés à 7-Zip (span) */
    function joinParts(files) {
        const list = [...files].filter(Boolean);
        if (list.length <= 1) return {name: list[0]?.name || '', blob: list[0] || null, kind: 'one', files: list};
        const num = list.map(f => ({f, m: String(f.name || '').match(/^(.*)\.(\d{3})$/)}));
        if (num.every(x => x.m) && new Set(num.map(x => x.m[1])).size === 1) {
            num.sort((a, b) => Number(a.m[2]) - Number(b.m[2]));
            const miss = num.findIndex((x, i) => Number(x.m[2]) !== i + 1);
            if (miss >= 0) throw new Error(T('Il manque la partie .{n} : mets toutes les parties ensemble.', {n: String(miss + 1).padStart(3, '0')}));
            return {name: num[0].m[1], blob: new Blob(num.map(x => x.f)), kind: 'joined', files: list};
        }
        const zipMain = list.find(f => /\.zip$/i.test(f.name)), zParts = list.filter(f => /\.z\d{2}$/i.test(f.name));
        if (zipMain && zParts.length) return {name: zipMain.name, blob: zipMain, kind: 'span', files: list};
        const rar = list.filter(f => /\.part\d+\.rar$/i.test(f.name) || /\.r\d{2}$/i.test(f.name) || /\.rar$/i.test(f.name));
        if (rar.length === list.length) { const main = rar.find(f => /\.part0*1\.rar$/i.test(f.name)) || rar.find(f => /\.rar$/i.test(f.name)); return {name: main.name, blob: main, kind: 'span', files: list}; }
        return {name: list[0].name, blob: list[0], kind: 'many', files: list};
    }

    /* ═════════ Reconnaître une archive (les premiers octets) ═════════ */
    function sniff(u8, name = '') {
        const b = u8 || new Uint8Array(0), at = (o, sig) => sig.every((v, i) => b[o + i] === v), str = (o, s) => at(o, [...s].map(c => c.charCodeAt(0)));
        if (at(0, [0x50, 0x4b, 0x03, 0x04]) || at(0, [0x50, 0x4b, 0x05, 0x06]) || at(0, [0x50, 0x4b, 0x07, 0x08])) return 'zip';
        if (at(0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c])) return '7z';
        if (str(0, 'Rar!\x1a\x07')) return 'rar';
        if (at(0, [0x1f, 0x8b])) return 'gz';
        if (str(0, 'BZh')) return 'bz2';
        if (at(0, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00])) return 'xz';
        if (at(0, [0x28, 0xb5, 0x2f, 0xfd])) return 'zst';
        if (at(0, [0x04, 0x22, 0x4d, 0x18])) return 'lz4';
        if (str(0, 'LZIP')) return 'lz';
        if (at(0, [0x1f, 0x9d])) return 'Z';
        if (at(0, [0x5d, 0x00, 0x00]) && /\.(lzma|tlz)$/i.test(name)) return 'lzma';
        if (str(0, 'MSCF')) return 'cab';
        if (str(0, '!<arch>\n')) return /\.deb$/i.test(name) ? 'deb' : 'ar';
        if (str(0, 'xar!')) return 'xar';
        if (at(0, [0xed, 0xab, 0xee, 0xdb])) return 'rpm';
        if (str(0, 'WARC/')) return 'warc';
        if (str(0, '070707') || str(0, '070701') || str(0, '070702') || at(0, [0xc7, 0x71]) || at(0, [0x71, 0xc7])) return 'cpio';
        if (str(0, 'MSWIM')) return 'wim';
        if (at(0, [0x60, 0xea])) return 'arj';
        if (str(7, '**ACE**')) return 'ace';
        if (b[2] === 0x2d && b[3] === 0x6c && b[4] === 0x68 && b[6] === 0x2d) return 'lha';
        if (str(257, 'ustar')) return 'tar';
        if (str(32769, 'CD001') || str(34817, 'CD001')) return 'iso';
        if (str(0, '#!/bin/sh') && /\.shar$/i.test(name)) return 'shar';
        if (b.length >= 512 && /\.dmg$/i.test(name)) return 'dmg';
        if (b.length >= 512 && tarChecksumOk(b.subarray(0, 512))) return 'tar';
        return '';
    }

    /* ═════════ TAR (ustar + pax), écrit et lu ici ═════════ */
    function tarChecksumOk(h) {
        if (h.length < 512) return false;
        const want = parseInt(new TextDecoder().decode(h.subarray(148, 156)).replace(/[\0 ]+$/g, '').trim(), 8);
        if (!Number.isFinite(want)) return false;
        let sum = 0; for (let i = 0; i < 512; i++) sum += i >= 148 && i < 156 ? 32 : h[i];
        return sum === want;
    }
    function tarHeader(name, size, mtime, type = '0') {
        const h = new Uint8Array(512), put = (o, len, s) => { const b = enc8(s); h.set(b.subarray(0, len), o); };
        const oct = (n, len) => n.toString(8).padStart(len - 1, '0') + '\0';
        put(0, 100, name); put(100, 8, '0000644\0'); put(108, 8, '0000000\0'); put(116, 8, '0000000\0');
        put(124, 12, oct(size, 12)); put(136, 12, oct(Math.max(0, Math.floor(mtime)), 12)); put(148, 8, '        '); put(156, 1, type);
        put(257, 6, 'ustar\0'); put(263, 2, '00'); put(265, 32, 'lcnda'); put(297, 32, 'lcnda');
        let sum = 0; for (let i = 0; i < 512; i++) sum += h[i];
        put(148, 8, sum.toString(8).padStart(6, '0') + '\0 ');
        return h;
    }
    const pad512 = n => (512 - (n % 512)) % 512;
    /** files [{name, data: Uint8Array, date?}] → Uint8Array (TAR ; un en-tête pax quand le nom est accentué ou long) */
    function tarWrite(files) {
        const out = [];
        for (const f of files) {
            const data = f.data, name = String(f.name).replace(/\\/g, '/'), mtime = (f.date instanceof Date ? f.date.getTime() : Date.now()) / 1000;
            const nb = enc8(name), ascii = /^[\x20-\x7e]*$/.test(name);
            if (!ascii || nb.length > 99 || data.length > 0o77777777777) {
                const recs = [`path=${name}`, ...(data.length > 0o77777777777 ? [`size=${data.length}`] : [])].map(r => { const body = ` ${r}\n`; let n = enc8(body).length + 1; while (String(n).length + enc8(body).length !== n) n = String(n).length + enc8(body).length; return `${n}${body}`; }).join('');
                const pb = enc8(recs);
                out.push(tarHeader(`PaxHeaders/${ascii ? name.slice(-80) : 'f'}`.slice(0, 99), pb.length, mtime, 'x'), pb, new Uint8Array(pad512(pb.length)));
            }
            const fallback = ascii && nb.length <= 99 ? name : name.normalize('NFD').replace(/[^\x20-\x7e]/g, '_').slice(-99);
            out.push(tarHeader(fallback, Math.min(data.length, 0o77777777777), mtime, '0'), data, new Uint8Array(pad512(data.length)));
        }
        out.push(new Uint8Array(1024));
        const total = out.reduce((a, x) => a + x.length, 0);
        out.push(new Uint8Array((10240 - (total % 10240)) % 10240));
        return concatU8(out);
    }
    /** Uint8Array (TAR) → [{path, size, dir, date, data}] ; pax « path », « size » et noms longs GNU (« L ») compris */
    /** WARC (non compressé) : notre lecteur, car celui de libarchive.wasm rend le contenu du premier enregistrement pour les suivants.
     *  Les enregistrements « resource » et « response » deviennent des fichiers (nom tiré de WARC-Target-URI, %XX décodés). */
    function warcRead(u8, {maxEntries = LIMITS.entries} = {}) {
        const out = [], dec = new TextDecoder();
        let o = 0;
        const find = (pat, from) => { outer: for (let i = from; i <= u8.length - pat.length; i++) { for (let k = 0; k < pat.length; k++) if (u8[i + k] !== pat[k]) continue outer; return i; } return -1; };
        const SEP = [13, 10, 13, 10];
        while (o < u8.length) {
            while (o < u8.length && (u8[o] === 13 || u8[o] === 10)) o++;
            if (o >= u8.length) break;
            const h = find(SEP, o); if (h < 0 || dec.decode(u8.subarray(o, o + 5)) !== 'WARC/') throw new Error(T('Cette archive ne s’ouvre pas (abîmée, ou format inconnu).'));
            const head = {}; dec.decode(u8.subarray(o, h)).split('\r\n').slice(1).forEach(l => { const i = l.indexOf(':'); if (i > 0) head[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim(); });
            const len = Number(head['content-length']); if (!Number.isFinite(len) || len < 0 || h + 4 + len > u8.length) throw new Error(T('Cette archive ne s’ouvre pas (abîmée, ou format inconnu).'));
            const body = u8.subarray(h + 4, h + 4 + len); o = h + 4 + len;
            if (!/^(resource|response)$/i.test(head['warc-type'] || '')) continue;
            if (out.length >= maxEntries) throw new Error(T('archive refusée : trop d’éléments'));
            let uri = (head['warc-target-uri'] || '').replace(/^<|>$/g, ''), path = uri.replace(/^file:\/\//i, '').replace(/^[a-z]+:\/\//i, '').replace(/[?#].*$/, '');
            try { path = decodeURIComponent(path); } catch (_) {}
            const lm = Date.parse(head['last-modified'] || '');
            out.push({path: path || `enregistrement-${out.length + 1}`, size: body.length, data: body, date: Number.isFinite(lm) && lm > 0 ? new Date(lm) : null});
        }
        return out;
    }
    function tarRead(u8, {maxEntries = LIMITS.entries} = {}) {
        const dec = new TextDecoder(), str = (o, n) => dec.decode(u8.subarray(o, o + n)).replace(/\0.*$/s, '');
        const num = (o, n) => { if (u8[o] & 0x80) { let v = 0; for (let i = o + 1; i < o + n; i++) v = v * 256 + u8[i]; return v; } return parseInt(str(o, n).trim() || '0', 8) || 0; };
        const out = []; let p = 0, pax = {}, longName = '';
        while (p + 512 <= u8.length) {
            const h = u8.subarray(p, p + 512);
            if (h.every(x => x === 0)) break;
            if (!tarChecksumOk(h)) throw new Error(T('archive TAR abîmée'));
            const type = String.fromCharCode(h[156] || 48), size = pax.size != null ? Number(pax.size) : num(p + 124, 12), mtime = num(p + 136, 12);
            const prefix = str(p + 345, 155), name0 = str(p, 100);
            const start = p + 512; p = start + size + pad512(size);
            if (p > u8.length + 512) throw new Error(T('archive TAR coupée'));
            if (type === 'x') { // « longueur clé=valeur\n », la longueur comptée en octets
                const body = u8.subarray(start, start + size); pax = {}; let i = 0;
                while (i < body.length) { const sp = body.indexOf(0x20, i); if (sp < 0) break; const len = parseInt(dec.decode(body.subarray(i, sp)), 10); if (!len) break; const rec = dec.decode(body.subarray(sp + 1, i + len - 1)), eq = rec.indexOf('='); if (eq > 0) pax[rec.slice(0, eq)] = rec.slice(eq + 1); i += len; }
                continue;
            }
            if (type === 'g') continue;
            if (type === 'L') { longName = dec.decode(u8.subarray(start, start + size)).replace(/\0.*$/s, ''); continue; }
            const path = pax.path || longName || (prefix ? `${prefix}/${name0}` : name0);
            pax = {}; longName = '';
            if (!['0', '\0', '5', '7'].includes(type)) continue; // liens et fichiers spéciaux : ignorés
            out.push({path, size, dir: type === '5' || path.endsWith('/'), date: mtime ? new Date(mtime * 1000) : null, data: type === '5' ? null : u8.subarray(start, start + size)});
            if (out.length > maxEntries) throw new Error(T('archive refusée : trop d’éléments'));
        }
        return out;
    }

    /* ═════════ Compresseurs ═════════ */
    async function streamThrough(u8, ts, cap = Infinity) {
        const reader = new Blob([u8]).stream().pipeThrough(ts).getReader(), chunks = []; let got = 0;
        for (;;) { const {done, value} = await reader.read(); if (done) break; got += value.length; if (got > cap) { try { await reader.cancel(); } catch (_) {} throw new Error(T('archive refusée : elle se décompresse en beaucoup trop gros (bombe)')); } chunks.push(value); }
        return concatU8(chunks);
    }
    const gzip = u8 => streamThrough(u8, new CompressionStream('gzip'));
    const gunzip = (u8, cap) => streamThrough(u8, new DecompressionStream('gzip'), cap);

    /* ═════════ Chargement des bibliothèques (navigateur) ═════════ */
    const VENDOR = 'assets/vendor/';
    const vurl = p => (typeof document !== 'undefined' ? new URL(VENDOR + p, document.baseURI).href : VENDOR + p);
    const memo = {};
    const once = (k, fn) => (memo[k] = memo[k] || fn().catch(e => { delete memo[k]; throw e; }));
    const script = (src, test) => new Promise((res, rej) => { if (test()) return res(test()); const s = document.createElement('script'); s.src = src; s.onload = () => (test() ? res(test()) : rej(new Error('lib'))); s.onerror = () => rej(new Error(T('Bibliothèque introuvable : {f}', {f: src}))); document.head.appendChild(s); });
    const loadZipJs = () => once('zip', async () => { const z = await script(vurl('zipjs/zip-full.min.js'), () => G.zip?.ZipWriter && G.zip); z.configure({useWebWorkers: false}); return z; });
    const loadLibarchive = () => once('la', async () => { const m = await import(vurl('libarchive/libarchive.js')); m.Archive.init({workerUrl: vurl('libarchive/worker-bundle.js')}); return m.Archive; });
    const load7zMod = () => once('7z', async () => (await import(vurl('7z-wasm/7zz.es6.js'))).default);
    const loadZstd = () => once('zstd', async () => {
        const m = await import(vurl('zstd/zstd.js')), M = m.Module;
        await new Promise(res => { M.onRuntimeInitialized = res; M.init(vurl('zstd/zstd.wasm')); });
        return M;
    });
    const loadFzstd = () => once('fzstd', () => script(vurl('zstd/fzstd.min.js'), () => G.fzstd));
    const loadLz4 = () => once('lz4', () => script(vurl('lz4js/lz4.js'), () => G.lz4js));
    /** les bibliothèques qu'un format demande (pour dire ce qui se charge, et pour l'essai) */
    const LIBS_OF = {zip: ['zipjs'], '7z': ['7z-wasm'], 'tar.zst': ['zstd'], zst: ['zstd'], 'tar.lz4': ['lz4js'], lz4: ['lz4js']};

    async function zstdCompress(u8, level = 3) {
        const M = await loadZstd(), bound = M._ZSTD_compressBound(u8.length), dst = M._malloc(bound), src = M._malloc(u8.length);
        try { M.HEAPU8.set(u8, src); const n = M._ZSTD_compress(dst, bound, src, u8.length, level); if (M._ZSTD_isError(n)) throw new Error('zstd'); return M.HEAPU8.slice(dst, dst + n); }
        finally { M._free(dst); M._free(src); }
    }
    async function zstdDecompress(u8, cap) {
        const F = await loadFzstd(), chunks = []; let got = 0;
        const s = new F.Decompress((chunk) => { got += chunk.length; if (got > cap) throw new Error(T('archive refusée : elle se décompresse en beaucoup trop gros (bombe)')); chunks.push(chunk); });
        for (let o = 0; o < u8.length; o += 1 << 20) s.push(u8.subarray(o, Math.min(u8.length, o + (1 << 20))), o + (1 << 20) >= u8.length);
        return concatU8(chunks);
    }
    async function lz4Compress(u8) { const L = await loadLz4(); return Uint8Array.from(L.compress(u8)); }
    async function lz4Decompress(u8, cap) { const L = await loadLz4(); const out = Uint8Array.from(L.decompress(u8)); if (out.length > cap) throw new Error(T('archive refusée : elle se décompresse en beaucoup trop gros (bombe)')); return out; }

    /** libarchive : écrire. Sans compression, cette version rend un fichier vide : on écrit en gzip et on décompresse aussitôt. */
    async function laWrite(files, format, filter) {
        const Archive = await loadLibarchive();
        const out = await Archive.write({files: files.map(f => ({file: new Blob([f.data]), pathname: f.name})), outputFileName: 'archive', compression: filter || 'gzip', format, passphrase: null});
        const u8 = new Uint8Array(await out.arrayBuffer());
        if (!u8.length) throw new Error(T('Ce format n’a pas pu être fabriqué.'));
        return filter ? u8 : gunzip(u8);
    }
    const LA_FILTER = {'tar.bz2': 'bzip2', 'tar.xz': 'xz', 'tar.lz': 'lzip', 'tar.lzma': 'lzma', 'tar.Z': 'compress', bz2: 'bzip2', xz: 'xz', lz: 'lzip', lzma: 'lzma'};
    const LA_FORMAT = {cpio: 'newc', ar: 'arbsd' /* BSD : les noms longs (« #1/longueur ») ; le GNU s'arrête dessus dans libarchive.wasm */, shar: 'shar', iso: 'iso9660', warc: 'warc'};

    /** 7-Zip : une instance neuve par travail (la mémoire repart à zéro) */
    async function sevenZip() {
        const Mod = await load7zMod(), out = [];
        const sz = await Mod({print: s => out.push(String(s)), printErr: s => out.push('E: ' + s), locateFile: f => vurl('7z-wasm/' + f)});
        const mkdirp = p => { let cur = ''; for (const seg of p.split('/').filter(Boolean)) { cur += '/' + seg; try { sz.FS.mkdir(cur); } catch (_) {} } };
        return {sz, out, mkdirp, run: args => { out.length = 0; let rc, crashed = false; try { rc = sz.callMain(args); } catch (e) { crashed = typeof e?.status !== 'number'; rc = crashed ? 2 : e.status; } return {rc, crashed, text: out.join('\n')}; }};
    }
    const MX = {store: 0, fast: 1, normal: 5, max: 9};
    async function sevenCreate(files, {level = 'normal', password = '', encryptNames = false, control} = {}) {
        const {sz, mkdirp, run} = await sevenZip(), FS = sz.FS;
        mkdirp('/in'); const list = [];
        for (const f of files) {
            await control?.check();
            const p = '/in/' + f.name; mkdirp(p.slice(0, p.lastIndexOf('/')));
            FS.writeFile(p, f.data); if (f.date instanceof Date) { const t = f.date.getTime(); try { FS.utime(p, t, t); } catch (_) {} }
            list.push(f.name);
        }
        FS.writeFile('/list.txt', list.join('\n'));
        FS.chdir('/in');
        const args = ['a', '-t7z', `-mx=${MX[level] ?? 5}`, '-scsUTF-8', '-bd', '-y', ...(password ? [`-p${password}`, `-mhe=${encryptNames ? 'on' : 'off'}`] : []), '/out.7z', '@/list.txt'];
        const r = run(args);
        if (r.rc !== 0) throw new Error(T('7-Zip n’a pas pu faire l’archive.') + ' ' + r.text.split('\n').filter(l => /^E:|ERROR/i.test(l)).slice(0, 2).join(' '));
        return FS.readFile('/out.7z');
    }

    /* ═════════ Créer ═════════ */
    /** un « pilote » : ⏸ Pause, Arrêter, et l'avancement */
    function makeControl() {
        let paused = false, stopped = false, wake = null;
        return {
            get paused() { return paused; }, get stopped() { return stopped; },
            pause() { paused = true; }, resume() { paused = false; wake?.(); wake = null; }, stop() { stopped = true; paused = false; wake?.(); wake = null; },
            async check() { while (paused && !stopped) await new Promise(r => { wake = r; }); if (stopped) { const e = new Error(T('Arrêté.')); e.stopped = true; throw e; } },
        };
    }
    /**
     * files [{name (chemin dans l'archive), data (Uint8Array | Blob | texte), date?}] → {blob, name, parts: [{name, blob}], size}
     * format : un id de FORMATS ; level fast|normal|max|store ; password (ZIP, 7z) ; encryptNames (7z) ; split (octets, 0 = non)
     */
    async function create({format = 'zip', files = [], level = 'normal', password = '', encryptNames = false, split = 0, baseName = 'archive', control = null, onProgress = null} = {}) {
        const f = FMT[format]; if (!f || !f.create) throw new Error(T('Ce format ne se crée pas ici : {f}', {f: format}));
        if (password && !f.password) throw new Error(T('Le mot de passe se met seulement sur un ZIP ou un 7z.'));
        if (f.single && files.length !== 1) throw new Error(T('{f} ne prend qu’un seul fichier : choisis plutôt une archive (ZIP, 7z, TAR…).', {f: f.label}));
        const list = [], used = new Set();
        for (let i = 0; i < files.length; i++) {
            await control?.check(); onProgress?.(i, files.length, files[i].name);
            let name = String(files[i].name || `fichier-${i + 1}`).replace(/\\/g, '/').replace(/^\/+/, '');
            if (!isSafePath(name)) name = cleanName(name.split('/').pop());
            if (f.flat) name = name.split('/').pop();
            let n = name, k = 2; while (used.has(n.toLowerCase())) n = name.replace(/(\.[^./]+)?$/, m => ` (${k++})${m}`); used.add(n.toLowerCase());
            list.push({name: n, data: await u8of(files[i].data), date: files[i].date instanceof Date ? files[i].date : null});
        }
        onProgress?.(files.length, files.length, '');
        await control?.check();
        let out;
        if (f.id === 'zip') {
            const SH = S(); if (!SH?.makeZip) throw new Error(T('Le ZIP n’est pas disponible ici.'));
            out = await u8of(await SH.makeZip(list.map(x => ({name: x.name, data: x.data, date: x.date})), 'application/zip', {level, password}));
        } else if (f.id === '7z') out = await sevenCreate(list, {level, password, encryptNames, control});
        else if (f.id === 'tar') out = tarWrite(list);
        else if (f.id === 'tar.gz') out = await gzip(tarWrite(list));
        else if (f.id === 'tar.zst') out = await zstdCompress(tarWrite(list), {fast: 1, normal: 6, max: 19, store: 1}[level] || 6);
        else if (f.id === 'tar.lz4') out = await lz4Compress(tarWrite(list));
        else if (f.id.startsWith('tar.')) out = await laWrite([{name: `${cleanName(baseName)}.tar`, data: tarWrite(list)}], 'raw', LA_FILTER[f.id]);
        else if (f.id === 'gz') out = await gzip(list[0].data);
        else if (f.id === 'zst') out = await zstdCompress(list[0].data, {fast: 1, normal: 6, max: 19, store: 1}[level] || 6);
        else if (f.id === 'lz4') out = await lz4Compress(list[0].data);
        else if (LA_FILTER[f.id]) out = await laWrite([list[0]], 'raw', LA_FILTER[f.id]);
        else if (f.id === 'warc') out = await laWrite(list.map(x => ({...x, name: x.name.split('/').map(encodeURIComponent).join('/')})), 'warc', null); // une adresse WARC sans espace ni accent bruts
        else if (LA_FORMAT[f.id]) out = await laWrite(list, LA_FORMAT[f.id], null);
        else throw new Error(T('Ce format ne se crée pas ici : {f}', {f: format}));
        await control?.check();
        const name = `${cleanName(baseName, 'archive')}${f.ext}`, blob = new Blob([out], {type: f.mime || 'application/octet-stream'});
        return {blob, name, size: blob.size, format: f.id, parts: splitBlob(blob, split, name)};
    }

    /* ═════════ Ouvrir ═════════ */
    const needPw = () => { const e = new Error(T('Cette archive demande un mot de passe.')); e.needsPassword = true; return e; };
    const wrongPw = () => { const e = new Error(T('Mot de passe incorrect.')); e.needsPassword = true; e.wrong = true; return e; };
    /** une liste d'éléments lus : refuse les chemins piégés (comptés), vérifie les tailles annoncées */
    function guardList(entries, lim, packed) {
        if (entries.length > lim.entries) throw new Error(T('archive refusée : trop d’éléments ({n})', {n: String(entries.length)}));
        const ok = [], refused = []; let total = 0;
        for (const e of entries) {
            if (!isSafePath(e.path)) { refused.push(e.path); continue; }
            if (e.dir) continue;
            if (e.size > lim.entry) throw new Error(T('archive refusée : un élément est trop gros une fois décompressé'));
            total += e.size || 0; ok.push(e);
        }
        if (total > lim.total) throw new Error(T('archive refusée : trop grosse une fois décompressée'));
        if (packed && total > MB && total / packed > lim.ratio) throw new Error(T('archive refusée : elle se décompresse en beaucoup trop gros (bombe zip)'));
        return {entries: ok, refused, total};
    }
    /** un résultat d'ouverture : {format, entries [{path, size, encrypted}], refused [chemins], read(path), readAll()} */
    function result(format, list, refused, read, extra = {}) {
        return {format, entries: list.map(e => ({path: e.path, size: e.size, csize: e.csize ?? null, encrypted: !!e.encrypted, date: e.date || null})), refused, read,
            async readAll(onProgress) { const out = []; for (let i = 0; i < list.length; i++) { onProgress?.(i, list.length); out.push({path: list[i].path, data: await read(list[i].path)}); } return out; }, ...extra};
    }

    /** ZIP : le lecteur commun (LCNDA_SHEET.unzip : garde-fous, chemins piégés refusés ; chiffré : zip.js avec le mot de passe) */
    async function openZip(u8, {password = '', lim}) {
        const z = await S().unzip(u8, {maxTotal: lim.total, maxEntry: lim.entry, maxEntries: lim.entries, maxFile: lim.file, password});
        const all = z.names.map(n => ({path: n, ...(z.info(n) || {}), dir: /\/$/.test(n)}));
        const g = guardList([...all, ...(z.refused || []).map(p => ({path: p, size: 0}))], lim, u8.length);
        const enc = all.some(x => x.encrypted);
        if (enc && !password) throw needPw();
        const first = g.entries.find(e => e.encrypted); if (first) await z.read(first.path); // le mot de passe est vérifié tout de suite
        return result('zip', g.entries, g.refused, p => z.read(p), {encrypted: enc});
    }

    async function openTarBytes(tar, format, lim) {
        const ent = tarRead(tar, {maxEntries: lim.entries});
        const g = guardList(ent.map(e => ({path: e.path, size: e.size, dir: e.dir, date: e.date})), lim, 0);
        const by = new Map(ent.map(e => [e.path, e]));
        return result(format, g.entries, g.refused, async p => (isSafePath(p) ? by.get(p)?.data || null : null));
    }
    const isTar = u8 => u8.length >= 512 && (String.fromCharCode(...u8.subarray(257, 262)) === 'ustar' || tarChecksumOk(u8.subarray(0, 512)));
    /** un Blob avec un nom (File) */
    const named = (b, name) => (b && b.name ? b : new File([b], String(name || 'archive')));
    const stripExt = (name, ...exts) => { let n = String(name || 'fichier').split(/[\\/]/).pop(); for (const e of exts) n = n.replace(new RegExp(`\\.${e}$`, 'i'), ''); return n || 'fichier'; };

    async function openLibarchive(blob, format, {password = '', lim}) {
        const Archive = await loadLibarchive(), a = await Archive.open(blob);
        if (password) await a.usePassword(password);
        const arr = await a.getFilesArray();
        const unUri = r => { try { return /%[0-9a-f]{2}/i.test(r) ? decodeURIComponent(r) : r; } catch (_) { return r; } }; // WARC : les noms sont écrits en adresse (%20…)
        const list = arr.map(x => { const raw = `${x.path || ''}${x.file.name}`; return {path: format === 'warc' ? unUri(raw) : raw, raw, size: Number(x.file.size) || 0, ref: x.file}; });
        const g = guardList(list, lim, blob.size);
        const by = new Map(list.map(e => [e.path, e]));
        let all = null;
        const read = async p => {
            const e = by.get(p); if (!e || !isSafePath(p)) return null;
            if (!all) { // une seule extraction (libarchive ferme ensuite son travail) : tout, puis gardé en mémoire
                all = new Map();
                const obj = await a.extractFiles();
                const walk = (o, pre) => { for (const [k, v] of Object.entries(o || {})) { if (v && typeof v.arrayBuffer === 'function' && !(v.extract)) all.set(pre + k, v); else if (v && typeof v === 'object') walk(v, pre + k + '/'); } };
                walk(obj, '');
            }
            const f = all.get(e.raw); if (!f) return null;
            const out = new Uint8Array(await f.arrayBuffer()); if (out.length > lim.entry) throw new Error(T('archive refusée : un élément est trop gros une fois décompressé'));
            return out;
        };
        return result(format, g.entries, g.refused, read);
    }

    /** -slt de 7-Zip → éléments */
    function parse7zList(text) {
        const at = text.indexOf('\n----------'); const body = at >= 0 ? text.slice(at + 11) : text;
        const out = [];
        for (const block of body.split(/\n\s*\n/)) {
            const kv = {}; block.split('\n').forEach(l => { const m = l.match(/^([A-Za-z ]+?) = (.*)$/); if (m) kv[m[1].trim()] = m[2]; });
            if (kv.Path == null) continue;
            out.push({path: kv.Path.replace(/\\/g, '/'), size: Number(kv.Size) || 0, csize: Number(kv['Packed Size']) || 0, dir: kv.Folder === '+' || /D/.test(kv.Attributes || ''), encrypted: kv.Encrypted === '+'});
        }
        return out;
    }
    async function open7z(files, mainName, format, {password = '', lim}) {
        const {sz, mkdirp, run} = await sevenZip(), FS = sz.FS;
        mkdirp('/a');
        for (const f of files) FS.writeFile('/a/' + String(f.name).split(/[\\/]/).pop(), await u8of(f));
        const main = '/a/' + String(mainName).split(/[\\/]/).pop(), pw = `-p${password || 'lcnda-sans-mot-de-passe'}`;
        const l = run(['l', '-slt', '-scsUTF-8', pw, main]);
        if (l.rc !== 0) { if (/Wrong password|encrypted|Can ?not open encrypted/i.test(l.text) || (l.crashed && format === '7z' && /Listing archive/.test(l.text))) throw password ? wrongPw() : needPw(); /* 7z aux noms chiffrés : 7-Zip (wasm) s'arrête net, sans message, quand le mot de passe manque ou est faux */ throw new Error(T('Cette archive ne s’ouvre pas (abîmée, ou format inconnu).')); }
        let list = parse7zList(l.text);
        const size = files.reduce((a, f) => a + (f.size || 0), 0);
        const single = ['gz', 'bz2', 'xz', 'lzma', 'lz', 'Z', 'zst'].includes(format);
        if (single && !list.length) list = [{path: '', size: 0, csize: files[0]?.size || 0}]; // bzip2, xz… : 7-Zip ne donne ni nom ni taille
        if (single && list.length === 1) list[0].path = list[0].path && list[0].path !== mainName.replace(/^.*\//, '') ? list[0].path : stripExt(mainName, 'bz2', 'xz', 'lzma', 'lz', 'z', 'gz', 'zst');
        const g = guardList(list, lim, size);
        if (list.some(e => e.encrypted) && !password) throw needPw();
        let extracted = false;
        const read = async p => {
            if (!isSafePath(p) || !list.some(e => e.path === p)) return null;
            if (!extracted) {
                // bzip2, xz… ne disent pas leur taille d'avance : ce que 7-Zip écrit en mémoire est compté, et arrêté à la même borne que les .gz
                const cap = Math.min(lim.total, Math.max(MB, size * lim.ratio)), write = FS.write; let wrote = 0, over = false;
                FS.write = (...a) => { wrote += a[3]; if (wrote > cap) { over = true; throw new FS.ErrnoError(51); /* plus de place */ } return write(...a); };
                mkdirp('/x'); let x; try { x = run(['x', '-scsUTF-8', '-y', '-o/x', pw, main]); } finally { FS.write = write; }
                if (over) throw new Error(T('archive refusée : elle se décompresse en beaucoup trop gros (bombe)'));
                if (x.rc !== 0) { if (/Wrong password|Data Error in encrypted/i.test(x.text)) throw wrongPw(); throw new Error(T('Extraction impossible : l’archive est abîmée ou incomplète.')); }
                extracted = true;
            }
            let path = '/x/' + p;
            if (single) { const names = FS.readdir('/x').filter(n => n !== '.' && n !== '..'); path = '/x/' + names[0]; }
            try { const out = FS.readFile(path); if (out.length > lim.entry) throw new Error(T('archive refusée : un élément est trop gros une fois décompressé')); return out; } catch (e) { if (e.message && /refusée/.test(e.message)) throw e; return null; }
        };
        if (password && list.some(e => e.encrypted)) { const first = g.entries[0]; if (first) await read(first.path); }
        return result(format, g.entries, g.refused, read, {encrypted: list.some(e => e.encrypted)});
    }

    /**
     * Ouvrir une archive reçue : un fichier (File / Blob avec .name) ou plusieurs (les parties : .001, .z01 + .zip, .part1.rar…).
     * {password} ; {limits} pour des bornes plus petites. Lance une erreur .needsPassword quand il faut un mot de passe.
     */
    async function open(input, {password = '', limits = {}} = {}) {
        const lim = {...LIMITS, ...limits};
        const files = Array.isArray(input) || (input && typeof input.length === 'number' && !(input instanceof Blob)) ? [...input] : [input];
        const j = joinParts(files); if (!j.blob) throw new Error(T('Aucun fichier.'));
        if (j.blob.size > lim.file) throw new Error(T('fichier trop gros (plus de {n} Mo)', {n: String(Math.round(lim.file / MB))}));
        const name = j.name || '';
        if (j.kind === 'span' && /\.rar$/i.test(name)) { if (j.files.length > 1) throw new Error(T('RAR en plusieurs parties : pas de lecteur libre ici. Ouvre-le avec le logiciel qui l’a fait, puis refais un ZIP ou un 7z.')); return open(j.files[0], {password, limits}); } // RAR : libarchive (le code RAR de 7-Zip n'est pas libre, il n'est pas inclus)
        if (j.kind === 'span') return open7z(j.files, name, 'zip', {password, lim});
        const head = await u8of(j.blob.slice(0, 40000));
        const fmt = sniff(head, name) || ({'7z': '7z', rar: 'rar', dmg: 'dmg', wim: 'wim', arj: 'arj', zip: 'zip', iso: 'iso'}[extOf(name)] || '');
        if (fmt === 'ace') throw new Error(T('ACE : aucun lecteur libre. Ouvre-le avec le logiciel qui l’a fait, puis refais un ZIP.'));
        const one = named(j.blob, name || 'archive');
        if (fmt === 'zip') return openZip(await u8of(j.blob), {password, lim});
        if (['bz2', 'xz', 'lzma', 'lz', 'Z'].includes(fmt)) { // un TAR compressé : libarchive ; un fichier seul compressé : 7-Zip
            const plain = /\.(bz2|xz|lzma|lz|z)$/i.test(name) && !/\.(tar\.[a-z0-9]+|tbz2?|txz|tlz|taz|tz)$/i.test(name); // « acte.txt.bz2 » : un seul fichier, 7-Zip directement (libarchive écrirait des erreurs dans la console)
            if (!plain || fmt === 'lz') try { const r = await openLibarchive(one, `tar.${fmt}`, {password, lim}); if (r.entries.length) return r; } catch (e) { if (/refusée/.test(e.message)) throw e; }
            return open7z([one], name || `archive.${fmt}`, fmt, {password, lim});
        }
        if (fmt === 'rar') { // libarchive (BSD) : le code RAR de 7-Zip n'est pas libre, il n'est pas inclus
            try { return await openLibarchive(one, 'rar', {password, lim}); }
            catch (e) { if (e.needsPassword || /refusée/.test(e.message)) throw e; throw new Error(T('Ce RAR ne s’ouvre pas ici (protégé par mot de passe, en plusieurs parties, ou abîmé). Ouvre-le avec le logiciel qui l’a fait, puis refais un ZIP ou un 7z.')); }
        }
        if (['7z', 'dmg', 'wim', 'arj'].includes(fmt)) return open7z([one], name || `archive.${fmt}`, fmt, {password, lim});
        if (fmt === 'gz' || fmt === 'zst' || fmt === 'lz4') {
            const u8 = await u8of(j.blob), cap = Math.min(lim.total, Math.max(MB, u8.length * lim.ratio));
            const inner = fmt === 'gz' ? await gunzip(u8, cap) : fmt === 'zst' ? await zstdDecompress(u8, cap) : await lz4Decompress(u8, cap);
            if (isTar(inner)) return openTarBytes(inner, `tar.${fmt === 'gz' ? 'gz' : fmt}`, lim);
            const path = stripExt(name, 'gz', 'zst', 'lz4');
            return result(fmt, [{path, size: inner.length}], [], async p => (p === path ? inner : null));
        }
        if (fmt === 'tar') return openTarBytes(await u8of(j.blob), 'tar', lim);
        if (fmt === 'warc') { const ent = warcRead(await u8of(j.blob), {maxEntries: lim.entries}), g = guardList(ent, lim, 0), by = new Map(ent.map(e => [e.path, e])); return result('warc', g.entries, g.refused, async p => (isSafePath(p) ? by.get(p)?.data || null : null)); }
        if (['tar', 'cpio', 'ar', 'deb', 'iso', 'cab', 'lha', 'rpm', 'warc', 'xar', 'shar', ''].includes(fmt)) {
            try { return await openLibarchive(one, fmt || 'archive', {password, lim}); }
            catch (e) { if (e.needsPassword || /refusée/.test(e.message)) throw e; if (fmt === '') return open7z([named(one, name || 'archive')], name || 'archive', 'archive', {password, lim}); throw new Error(T('Cette archive ne s’ouvre pas (abîmée, ou format inconnu).')); }
        }
        throw new Error(T('Format d’archive inconnu.'));
    }

    /** ✔ Tester l'archive après l'avoir faite : on la rouvre et on compare chaque fichier */
    async function verify(made, sources, {password = ''} = {}) {
        const r = await open(made.parts.length > 1 ? made.parts.map(p => named(p.blob, p.name)) : named(made.blob, made.name), {password});
        let checked = 0, bad = [];
        for (const s of sources) {
            const want = await u8of(s.data), got = await r.read(s.name);
            if (!got || !sameBytes(want, got)) bad.push(s.name); else checked++;
        }
        return {ok: !bad.length, checked, bad};
    }

    /** la petite carte « mot de passe » à imprimer (UI.printDocument) : le mot de passe n'est jamais enregistré */
    function passwordCardHtml({name = '', password = '', date = new Date()} = {}) {
        const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
        return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${e(T('Mot de passe de l’archive'))}</title><style>@page{size:A6 landscape;margin:10mm}body{font:14px/1.4 system-ui,sans-serif;color:#111}.c{border:2px solid #111;padding:12px}.p{font:700 20px/1.3 ui-monospace,monospace;letter-spacing:.06em;border:2px dashed #111;padding:8px;margin:8px 0;word-break:break-all}</style></head><body><div class="c"><b>🔑 ${e(T('Mot de passe de l’archive'))}</b><div>${e(name)}</div><div class="p">${e(password)}</div><small>${e(T('Faite le {d}. Garde cette carte à part de l’archive : sans le mot de passe, personne ne peut l’ouvrir, pas même toi.', {d: date.toLocaleDateString('fr-FR')}))}</small></div></body></html>`;
    }

    return {FORMATS, FMT, SIMPLE, LEVELS, SPLITS, LIMITS, LIBS_OF, isSafePath, cleanName, pathFor, sizeText, estimate, shareSplit, summaryText, splitBlob, joinParts, sniff,
        tarWrite, tarRead, warcRead, parse7zList, makeControl, create, open, verify, passwordCardHtml, sameBytes,
        _load: {zip: loadZipJs, libarchive: loadLibarchive, sevenZip: load7zMod, zstd: loadZstd, fzstd: loadFzstd, lz4: loadLz4}};
});
