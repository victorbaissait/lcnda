/**
 * ⚙️ Le moteur des traitements par lot (window.LCNDA_BATCH ; aussi require() dans Node pour les essais).
 * Sans écran : les actions possibles et leurs réglages bornés (cleanRecipe), les recettes prêtes, la sorte d'un fichier,
 * le nom après « Renommer » (séquence, date, titre, personne, lieu, chercher/remplacer, majuscules, sans accents),
 * la taille après « Rogner » et « Redimensionner », l'aperçu « Voilà ce qui va se passer » (plan), des noms uniques
 * pour un ZIP, et l'effacement des métadonnées sans perte (JPEG : Exif, XMP, GPS, commentaires ; PNG : textes, eXIf, tIME).
 * L'écran et le travail sur les pixels sont dans heritage-lot.js (Listes → 🛠️ Outils de modification → ⚙️ Traitements par lot).
 */
(function (root, factory) {
    const B = factory();
    if (typeof module === 'object' && module.exports) module.exports = B;
    if (typeof window !== 'undefined') window.LCNDA_BATCH = B;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const i18n = (s, v) => { const I = (typeof window !== 'undefined' ? window : globalThis).LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s); }; // 🌐 textes traduits (docs/I18N.md) ; nombres gardés tels quels
    const PL = (n, one, many) => { const I = (typeof window !== 'undefined' ? window : globalThis).LCNDA_I18N, v = Number(n); return I && I.plural ? I.plural(v, one, many) : `${v.toLocaleString('fr-FR')} ${Math.abs(v) < 2 ? one : (many || one + 's')}`; };
    const clamp = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
    const str = (v, max = 120) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, max);
    const oneOf = (v, list, d) => (list.includes(v) ? v : d);
    const bool = (v, d = false) => (v === undefined ? d : !!v);
    const ids = (v, max = 30) => (Array.isArray(v) ? v : String(v || '').split(',')).map(x => Math.trunc(Number(x))).filter(x => x > 0).filter((x, i, a) => a.indexOf(x) === i).slice(0, max);

    /* ═════ Les sortes de fichiers ═════ */
    const EXT_KIND = {jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', avif: 'image', gif: 'image', bmp: 'image',
        docx: 'doc', odt: 'doc', rtf: 'doc', md: 'doc', markdown: 'doc', txt: 'doc', html: 'doc', htm: 'doc',
        xlsx: 'sheet', ods: 'sheet', csv: 'sheet', tsv: 'sheet',
        pdf: 'pdf', mp3: 'audio', wav: 'audio', ogg: 'audio', flac: 'audio', m4a: 'audio', aiff: 'audio', aif: 'audio',
        mp4: 'video', mov: 'video', webm: 'video',
        tif: 'image', tiff: 'image', heic: 'image', heif: 'image', opus: 'audio'}; // 🔄 TIFF et HEIC lus par app-convertir.js (UTIF.js, libheif-js)
    const KIND_LABEL = {image: 'image', doc: 'document', sheet: 'classeur', pdf: 'PDF', audio: 'son', video: i18n('vidéo'), other: 'fichier'};
    const KIND_ICON = {image: '🖼', doc: '📝', sheet: '🧾', pdf: '📄', audio: '🎧', video: '🎬', other: '📁'};
    const extOf = name => { const m = /\.([a-z0-9]{1,8})$/i.exec(String(name || '')); return m ? m[1].toLowerCase() : ''; };
    const baseOf = name => String(name || '').replace(/\.[a-z0-9]{1,8}$/i, '');
    const normExt = e => ({jpeg: 'jpg', htm: 'html', markdown: 'md', aif: 'aiff', tif: 'tiff', heif: 'heic'}[e] || e);
    const kindOf = (name, mime = '') => {
        const k = EXT_KIND[extOf(name)]; if (k) return k;
        const m = String(mime || '');
        if (m.startsWith('image/')) return 'image'; if (m.startsWith('audio/')) return 'audio'; if (m.startsWith('video/')) return 'video'; if (m === 'application/pdf') return 'pdf';
        return 'other';
    };
    /** les formats qu'on sait écrire pour chaque sorte (AVIF et Opus : seulement si le navigateur sait) */
    const FORMATS = {
        image: [['keep', i18n('Garder le format')], ['jpg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP'], ['avif', 'AVIF'], ['tiff', 'TIFF']], // 🔄 TIFF : app-convertir.js
        doc: [['keep', i18n('Garder le format')], ['docx', 'Word (.docx)'], ['odt', 'LibreOffice (.odt)'], ['rtf', 'RTF'], ['md', 'Markdown (.md)'], ['html', 'Page web (.html)'], ['txt', 'Texte (.txt)']],
        sheet: [['keep', i18n('Garder le format')], ['xlsx', 'Excel (.xlsx)'], ['ods', 'LibreOffice (.ods)'], ['csv', 'CSV']],
        audio: [['keep', i18n('Garder le format')], ['mp3', 'MP3'], ['wav', 'WAV'], ['flac', 'FLAC'], ['ogg', 'Opus (.ogg)'], ['aiff', 'AIFF']], // 🔄 Opus et AIFF : le moteur du son les écrivait déjà
    };
    const MIME = {jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', avif: 'image/avif', gif: 'image/gif', bmp: 'image/bmp', pdf: 'application/pdf',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', odt: 'application/vnd.oasis.opendocument.text', rtf: 'application/rtf',
        md: 'text/markdown;charset=utf-8', txt: 'text/plain;charset=utf-8', html: 'text/html;charset=utf-8', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ods: 'application/vnd.oasis.opendocument.spreadsheet', csv: 'text/csv;charset=utf-8', mp3: 'audio/mpeg', wav: 'audio/wav', flac: 'audio/flac', ogg: 'audio/ogg', m4a: 'audio/mp4', aiff: 'audio/aiff',
        tiff: 'image/tiff', heic: 'image/heic', webm: 'video/webm', mp4: 'video/mp4', tsv: 'text/tab-separated-values;charset=utf-8', ged: 'text/plain;charset=utf-8', zip: 'application/zip'}; // 🔄
    /** ce que le serveur accepte de ranger dans les médias (lib/lots.php, LOT_TYPES) */
    const STORABLE = ['jpg', 'png', 'webp', 'avif', 'gif', 'pdf', 'docx', 'odt', 'rtf', 'md', 'txt', 'html', 'xlsx', 'ods', 'csv', 'mp3', 'wav', 'ogg', 'flac', 'm4a', 'aiff', 'tiff', 'webm', 'mp4']; // 🔄 tiff, webm (lib/lots.php)

    /* ═════ Les actions (une carte chacune) ═════ */
    const IMG = ['image'];
    const ACTIONS = {
        rename: {icon: '✎', label: i18n('Renommer'), kinds: ['image', 'doc', 'sheet', 'pdf', 'audio', 'video'], help: i18n('Un nom fixe, une séquence 001, 002…, la date, le titre, la personne ou le lieu.'),
            def: {pattern: '{nom}', text: '', start: 1, step: 1, digits: 3, find: '', repl: '', cas: 'keep', noAccents: false, spaces: 'keep', title: true, folder: ''}},
        resize: {icon: '↔', label: 'Redimensionner', kinds: IMG, help: i18n('Plus grand côté, largeur, hauteur, cadre ou pourcentage.'), def: {by: 'long', long: 1600, w: 1600, h: 1200, pct: 50, keep: true, noUp: true}},
        crop: {icon: '✂️', label: 'Rogner, pivoter, miroir', kinds: IMG, help: i18n('Couper les bords, recadrer au format voulu (centré), tourner d’un quart de tour, retourner.'), def: {margin: 0, ratio: '', rotate: 0, flipH: false, flipV: false}},
        gray: {icon: '◐', label: i18n('Noir et blanc'), kinds: IMG, help: i18n('Gris ou sépia.'), def: {mode: 'gray'}},
        retouch: {icon: '🎚️', label: i18n('Une action de la Retouche'), kinds: IMG, help: i18n('Une action enregistrée dans la Retouche des photos (Fichier → Actions), sur chaque image.'), def: {action: '', name: ''}},
        watermark: {icon: '💧', label: 'Filigrane', kinds: IMG, help: i18n('Un texte posé dans un coin, au milieu ou répété.'), def: {text: '© Ma famille', pos: 'br', size: 4, opacity: 60, color: '#ffffff'}},
        format: {icon: '🔁', label: i18n('Changer de format'), kinds: ['image', 'doc', 'sheet', 'audio'], help: i18n('Images, documents, classeurs et sons : chacun vers un format de sa sorte.'), def: {image: 'jpg', doc: 'docx', sheet: 'xlsx', audio: 'mp3'}},
        quality: {icon: '🗜', label: i18n('Qualité et poids'), kinds: IMG, help: i18n('Qualité JPG / WebP / AVIF et un poids à ne pas dépasser.'), def: {q: 85, maxKb: 0}},
        strip: {icon: '🧹', label: i18n('Effacer les métadonnées'), kinds: IMG, help: i18n('Appareil, date de prise, position GPS… : effacés (sans perte pour un JPG ou un PNG).'), def: {}},
        tags: {icon: '🏷', label: i18n('Étiquettes et personne'), kinds: ['image', 'doc', 'sheet', 'pdf', 'audio', 'video'], base: true, help: i18n('Ajouter des étiquettes, relier à une personne (dans la base seulement).'), def: {labels: [], person: 0, personName: ''}},
        pdf: {icon: '📄', label: i18n('Assembler en un PDF'), kinds: IMG, help: i18n('Toutes les images dans un seul PDF, une page par image.'), def: {name: 'Scans', page: 'a4', margin: 10, keep: false}},
        // ⬛ caviardage et 🕐 dates décalées (heritage-caviardage.js, heritage-meta-ecrire.js)
        redact: {icon: '⬛', label: i18n('Caviarder avant de partager'), kinds: IMG, help: i18n('Des zones masquées en noir, floutées ou pixellisées, au même endroit sur chaque image ; les métadonnées partent aussi.'), def: {zones: [], mode: 'black'}},
        exifdate: {icon: '🕐', label: i18n('Décaler la date de prise'), kinds: IMG, help: i18n('Un appareil mal réglé : toutes les dates de prise avancées ou reculées d’autant (JPG et PNG, sans toucher à l’image).'), def: {sign: 1, years: 0, days: 0, hours: 0, minutes: 0}},
        // v4a (app-lot-v4a.js) : 🔤 OCR, 📐 redresser et niveaux, 📖 doubles pages, 👯 doublons, 🎧 sons, 🔪 netteté
        dupes: {icon: '👯', label: i18n('Repérer les doublons'), kinds: IMG, help: i18n('Les images presque pareilles (empreintes calculées sur cet ordinateur) : laissées de côté ou seulement signalées.'), def: {action: 'skip', dist: 6}},
        autofix: {icon: '📐', label: i18n('Redresser et niveaux automatiques'), kinds: IMG, help: i18n('Un scan penché remis droit (jusqu’à 5°) et les gris délavés étalés du noir au blanc.'), def: {deskew: true, levels: true, maxAngle: 5}},
        split: {icon: '📖', label: i18n('Couper les doubles pages'), kinds: IMG, help: i18n('Un registre scanné ouvert : deux images, page de gauche et page de droite (la reliure est cherchée).'), def: {mode: 'auto', order: 'lr'}},
        sharpen: {icon: '🔪', label: i18n('Netteté'), kinds: IMG, help: i18n('Un peu plus de piqué (masque flou), pour une écriture pâle ou une photo douce.'), def: {amount: 60, radius: 1}},
        ocr: {icon: '🔤', label: i18n('Lire le texte (OCR)'), kinds: IMG, help: i18n('Le texte des images, lu sur cet ordinateur : un .txt dans le ZIP, ou ajouté à la transcription du média.'), def: {lang: 'fra'}},
        sound: {icon: '🎧', label: i18n('Arranger les sons'), kinds: ['audio'], help: i18n('Normaliser le volume, raccourcir les blancs, fondus, réduction du souffle : sur chaque son du lot.'), def: {normalize: true, peak: -1, silences: false, silMin: 2, fade: 0, denoise: 0}},
    };
    const ORDER = ['rename', 'dupes', 'resize', 'crop', 'split', 'autofix', 'gray', 'sharpen', 'retouch', 'watermark', 'redact', 'format', 'quality', 'strip', 'exifdate', 'ocr', 'sound', 'tags', 'pdf'];
    const OCR_LANGS = ['fra', 'fra+lat', 'eng', 'deu', 'ita', 'spa', 'nld', 'pol', 'por'];
    const RATIOS = [['', i18n('Ne pas recadrer')], ['1:1', i18n('Carré 1:1')], ['4:3', '4:3'], ['3:2', '3:2'], ['16:9', '16:9'], ['3:4', '3:4 (portrait)'], ['2:3', '2:3 (portrait)'], ['9:16', '9:16 (portrait)']];
    const POSITIONS = [['br', i18n('En bas à droite')], ['bl', i18n('En bas à gauche')], ['tr', i18n('En haut à droite')], ['tl', i18n('En haut à gauche')], ['c', i18n('Au milieu')], ['tile', i18n('Répété en biais')]];
    const TOKENS = [['{texte}', 'Texte'], ['{n}', '001'], ['{nom}', i18n('Nom d’origine')], ['{titre}', 'Titre'], ['{date}', i18n('Date du jour')], ['{annee}', i18n('Année')], ['{personne}', i18n('Personne')], ['{lieu}', i18n('Lieu')], ['{prise}', i18n('Date de prise')], ['{lieu-prise}', i18n('Lieu de prise')]]; // 🗂️ la date et le lieu écrits dans la photo (EXIF, idées inattendues 3)

    function cleanParams(type, p = {}) {
        const d = ACTIONS[type].def; p = p && typeof p === 'object' ? p : {};
        switch (type) {
            case 'rename': return {pattern: str(p.pattern ?? d.pattern, 200), text: str(p.text, 80), start: Math.round(clamp(p.start, 0, 999999, 1)), step: Math.round(clamp(p.step, 1, 1000, 1)), digits: Math.round(clamp(p.digits, 1, 6, 3)),
                find: str(p.find, 80), repl: str(p.repl, 80), cas: oneOf(p.cas, ['keep', 'upper', 'lower', 'title'], 'keep'), noAccents: bool(p.noAccents), spaces: oneOf(p.spaces, ['keep', 'dash', 'under'], 'keep'), title: bool(p.title, true),
                folder: str(p.folder, 120)}; // 🗂️ ranger dans des dossiers (dans le ZIP) : « {prise:AAAA}/{lieu-prise} »
            case 'resize': return {by: oneOf(p.by, ['long', 'width', 'height', 'box', 'pct'], 'long'), long: Math.round(clamp(p.long, 16, 16000, 1600)), w: Math.round(clamp(p.w, 16, 16000, 1600)), h: Math.round(clamp(p.h, 16, 16000, 1200)),
                pct: clamp(p.pct, 1, 400, 50), keep: bool(p.keep, true), noUp: bool(p.noUp, true)};
            case 'crop': return {margin: clamp(p.margin, 0, 40, 0), ratio: oneOf(p.ratio, RATIOS.map(r => r[0]), ''), rotate: oneOf(Number(p.rotate) || 0, [0, 90, 180, 270], 0), flipH: bool(p.flipH), flipV: bool(p.flipV)};
            case 'gray': return {mode: oneOf(p.mode, ['gray', 'sepia'], 'gray')};
            case 'retouch': return {action: str(p.action, 80), name: str(p.name, 120)};
            case 'watermark': return {text: str(p.text ?? d.text, 120), pos: oneOf(p.pos, POSITIONS.map(x => x[0]), 'br'), size: clamp(p.size, 1, 30, 4), opacity: clamp(p.opacity, 5, 100, 60), color: /^#[0-9a-f]{6}$/i.test(p.color || '') ? p.color.toLowerCase() : '#ffffff'};
            case 'format': return Object.fromEntries(Object.keys(FORMATS).map(k => [k, oneOf(p[k], FORMATS[k].map(f => f[0]), d[k])]));
            case 'quality': return {q: Math.round(clamp(p.q, 10, 100, 85)), maxKb: Math.round(clamp(p.maxKb, 0, 50000, 0))};
            case 'strip': return {};
            case 'tags': return {labels: ids(p.labels), person: Math.max(0, Math.trunc(Number(p.person) || 0)), personName: str(p.personName, 120)};
            case 'pdf': return {name: str(p.name ?? d.name, 80) || 'Scans', page: oneOf(p.page, ['a4', 'image'], 'a4'), margin: clamp(p.margin, 0, 40, 10), keep: bool(p.keep)};
            case 'redact': { let z = p.zones; if (typeof z === 'string') { try { z = JSON.parse(z); } catch (_) { z = []; } }
                const mode = oneOf(p.mode, ['black', 'blur', 'pixel'], 'black');
                return {mode, zones: (Array.isArray(z) ? z : []).slice(0, 200).map(r => ({x: clamp(r?.x, 0, 1, 0), y: clamp(r?.y, 0, 1, 0), w: clamp(r?.w, 0, 1, 0), h: clamp(r?.h, 0, 1, 0), m: oneOf(r?.m, ['black', 'blur', 'pixel'], mode)})).filter(r => r.w > 0.001 && r.h > 0.001)}; }
            case 'dupes': return {action: oneOf(p.action, ['skip', 'flag'], 'skip'), dist: Math.round(clamp(p.dist, 0, 20, 6))};
            case 'autofix': return {deskew: bool(p.deskew, true), levels: bool(p.levels, true), maxAngle: clamp(p.maxAngle, 1, 10, 5)};
            case 'split': return {mode: oneOf(p.mode, ['auto', 'middle'], 'auto'), order: oneOf(p.order, ['lr', 'rl'], 'lr')};
            case 'sharpen': return {amount: Math.round(clamp(p.amount, 10, 300, 60)), radius: Math.round(clamp(p.radius, 1, 4, 1))};
            case 'ocr': return {lang: oneOf(p.lang, OCR_LANGS, 'fra')};
            case 'sound': return {normalize: bool(p.normalize, true), peak: clamp(p.peak, -12, 0, -1), silences: bool(p.silences), silMin: clamp(p.silMin, 0.5, 10, 2), fade: clamp(p.fade, 0, 30, 0), denoise: Math.round(clamp(p.denoise, 0, 100, 0))};
            case 'exifdate': return {sign: Number(p.sign) < 0 ? -1 : 1, years: Math.round(clamp(p.years, 0, 200, 0)), days: Math.round(clamp(p.days, 0, 36500, 0)), hours: Math.round(clamp(p.hours, 0, 23, 0)), minutes: Math.round(clamp(p.minutes, 0, 59, 0))};
        }
        return {};
    }
    let seq = 0;
    const newId = () => `c${Date.now().toString(36)}${(seq++).toString(36)}`;
    const newCard = (type, p) => ({id: newId(), type, on: true, p: cleanParams(type, p || ACTIONS[type].def)});
    /** une recette (forme sûre et bornée) : {v, cards:[{id, type, on, p}], out: 'version'|'copy'|'zip'} */
    function cleanRecipe(r) {
        r = r && typeof r === 'object' ? r : {};
        const cards = (Array.isArray(r.cards) ? r.cards : []).filter(c => c && typeof c.type === 'string' && Object.prototype.hasOwnProperty.call(ACTIONS, c.type)).slice(0, 30)
            .map(c => ({id: /^[a-z0-9]{2,24}$/i.test(c.id || '') ? c.id : newId(), type: c.type, on: c.on !== false, p: cleanParams(c.type, c.p)}));
        return {v: 1, cards, out: oneOf(r.out, ['version', 'copy', 'zip'], 'zip')};
    }
    /** les ensembles prêts (💾 Réglages enregistrés) */
    const BUILTIN = [
        {name: `🌐 ${i18n('Photos pour le web')}`, summary: i18n('1 600 px au plus, JPG 82 %, sans GPS'), recipe: {out: 'zip', cards: [{type: 'resize', p: {by: 'long', long: 1600, noUp: true}}, {type: 'format', p: {image: 'jpg'}}, {type: 'quality', p: {q: 82}}, {type: 'strip'}]}},
        {name: `🔢 ${i18n('Renommer en séquence')}`, summary: 'photo-001, photo-002…', recipe: {out: 'version', cards: [{type: 'rename', p: {pattern: '{texte}-{n}', text: 'photo', start: 1, step: 1, digits: 3, title: true}}]}},
        {name: `📄 ${i18n('Scans en PDF')}`, summary: i18n('les images dans un seul PDF A4'), recipe: {out: 'zip', cards: [{type: 'pdf', p: {name: 'Scans', page: 'a4', margin: 10}}]}},
        {name: `⬛ ${i18n('Vignettes carrées')}`, summary: i18n('carré 1:1, 400 px, JPG'), recipe: {out: 'zip', cards: [{type: 'crop', p: {ratio: '1:1'}}, {type: 'resize', p: {by: 'long', long: 400}}, {type: 'format', p: {image: 'jpg'}}, {type: 'quality', p: {q: 80}}]}},
        {name: `🛰 ${i18n('Partager sans la position GPS')}`, summary: i18n('métadonnées effacées'), recipe: {out: 'zip', cards: [{type: 'strip'}]}},
        {name: `📝 ${i18n('Documents en Word')}`, summary: i18n('tous en .docx'), recipe: {out: 'zip', cards: [{type: 'format', p: {doc: 'docx'}}]}},
        {name: `🧾 ${i18n('Classeurs en CSV')}`, summary: i18n('la 1re feuille en CSV'), recipe: {out: 'zip', cards: [{type: 'format', p: {sheet: 'csv'}}]}},
    ].map(b => ({...b, recipe: cleanRecipe(b.recipe)}));

    /* ═════ Renommer ═════ */
    const noAccents = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/g, 'oe').replace(/Œ/g, 'OE').replace(/æ/g, 'ae').replace(/Æ/g, 'AE').replace(/ß/g, 'ss');
    /** un nom de fichier sûr : sans chemin ni caractère interdit (Windows, Mac, Linux), 120 caractères au plus */
    function safeName(s, fallback = 'fichier') {
        let t = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^[. ]+|[. ]+$/g, '');
        if (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(t)) t = `_${t}`;
        return t.slice(0, 120).trim() || fallback;
    }
    const pad = (n, d) => { const s = String(Math.abs(n)); return (n < 0 ? '-' : '') + (s.length >= d ? s : '0'.repeat(d - s.length) + s); };
    const today = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
    const titleCase = s => s.toLocaleLowerCase('fr').replace(/(^|[\s\-_'’(])(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase('fr'));
    /** le nom (sans extension) d'un fichier après « Renommer » ; i = sa place dans le lot (0, 1, 2…) */
    /** 🗂️ la date de prise de vue (EXIF) au format voulu : AAAA (YYYY), AA, MM, JJ (DD), hh, mn ; sans date : '' */
    const takenFmt = (t, f) => { const d = t && /^\d{4}-\d{2}-\d{2}$/.test(t.date || '') ? t.date : ''; if (!d) return ''; const [y, mo, dd] = d.split('-'), [hh = '', mn = ''] = String(t.time || '').split(':');
        return String(f || 'AAAA-MM-JJ').replace(/AAAA|YYYY|AA|YY|MM|JJ|DD|hh|mn/g, k => ({AAAA: y, YYYY: y, AA: y.slice(2), YY: y.slice(2), MM: mo, JJ: dd, DD: dd, hh, mn}[k])); };
    /** 🗂️ {prise}, {prise:AAAA-MM}, {lieu-prise} : la date et le lieu de la photo (item.taken = {date, time}, item.takenPlace = un nom) */
    const takenTokens = (pattern, item) => String(pattern || '').replace(/\{prise(?::([A-Za-z \-_.]{1,20}))?\}/gi, (m, f) => takenFmt(item.taken, f)).replace(/\{lieu-prise\}/gi, () => item.takenPlace || '');
    /** 🗂️ le dossier d'un fichier dans le ZIP (« 1987/1987-08 Saint-Clair ») : chaque morceau nettoyé, sans « .. », 3 niveaux au plus */
    function folderOf(item, p) {
        p = cleanParams('rename', p); if (!p.folder) return '';
        const v = {annee: item.year ? String(item.year) : '', personne: item.person || '', lieu: item.place || '', titre: item.title || ''};
        return takenTokens(p.folder, item).replace(/\{(annee|année|personne|lieu|titre)\}/gi, (m, k) => v[noAccents(k.toLowerCase())] ?? '').split('/').map(x => safeName(x, '')).filter(x => x && x !== '.' && x !== '..').slice(0, 3).join('/') || i18n('Sans date');
    }
    function renameBase(item, i, p, now = new Date()) {
        p = cleanParams('rename', p);
        const orig = baseOf(item.name || '');
        const val = {texte: p.text, n: pad(p.start + i * p.step, p.digits), nom: orig, titre: item.title || orig, date: today(now), annee: item.year ? String(item.year) : '', personne: item.person || '', lieu: item.place || ''};
        let s = takenTokens(p.pattern || '{nom}', item).replace(/\{(texte|n|nom|titre|date|annee|année|personne|lieu)\}/gi, (m, k) => val[noAccents(k.toLowerCase())] ?? '');
        if (p.find) { const re = new RegExp(p.find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'); s = s.replace(re, p.repl); }
        s = s.replace(/\s*([-_])\s*/g, '$1').replace(/([-_ ])[-_ ]+/g, '$1').replace(/^[-_ ]+|[-_ ]+$/g, ''); // pas de « photo--001 » quand un morceau est vide
        if (p.cas === 'upper') s = s.toLocaleUpperCase('fr'); else if (p.cas === 'lower') s = s.toLocaleLowerCase('fr'); else if (p.cas === 'title') s = titleCase(s);
        if (p.noAccents) s = noAccents(s);
        if (p.spaces === 'dash') s = s.replace(/\s+/g, '-'); else if (p.spaces === 'under') s = s.replace(/\s+/g, '_');
        return safeName(s, orig || 'fichier');
    }
    /** des noms tous différents (dans un ZIP, ou pour ne pas se marcher dessus) : « photo.jpg », « photo (2).jpg » */
    function uniqueNames(names) {
        const seen = new Map();
        return names.map(n => {
            const e = extOf(n), b = e ? n.slice(0, -(e.length + 1)) : n; let k = 1, out = n;
            while (seen.has(out.toLowerCase())) { k++; out = `${b} (${k})${e ? `.${e}` : ''}`; }
            seen.set(out.toLowerCase(), 1); return out;
        });
    }

    /* ═════ Tailles ═════ */
    const RATIO = r => { const m = /^(\d+):(\d+)$/.exec(r || ''); return m ? Number(m[1]) / Number(m[2]) : 0; };
    /** la zone gardée par « Rogner » (dans l'image d'origine) et la taille après la rotation */
    function cropBox(w, h, p) {
        p = cleanParams('crop', p);
        const mx = Math.round(w * p.margin / 100), my = Math.round(h * p.margin / 100);
        let x = mx, y = my, cw = Math.max(1, w - 2 * mx), ch = Math.max(1, h - 2 * my);
        const r = RATIO(p.ratio);
        if (r) { if (cw / ch > r) { const nw = Math.max(1, Math.round(ch * r)); x += Math.round((cw - nw) / 2); cw = nw; } else { const nh = Math.max(1, Math.round(cw / r)); y += Math.round((ch - nh) / 2); ch = nh; } }
        const turn = p.rotate === 90 || p.rotate === 270;
        return {x, y, w: cw, h: ch, outW: turn ? ch : cw, outH: turn ? cw : ch};
    }
    /** la taille après « Redimensionner » */
    function fitSize(w, h, p) {
        p = cleanParams('resize', p);
        let W = w, H = h;
        if (p.by === 'pct') { W = w * p.pct / 100; H = h * p.pct / 100; }
        else if (p.by === 'long') { const k = p.long / Math.max(w, h); W = w * k; H = h * k; }
        else if (p.by === 'width') { W = p.w; H = p.keep ? h * p.w / w : h; }
        else if (p.by === 'height') { H = p.h; W = p.keep ? w * p.h / h : w; }
        else if (p.by === 'box') { if (p.keep) { const k = Math.min(p.w / w, p.h / h); W = w * k; H = h * k; } else { W = p.w; H = p.h; } }
        if (p.noUp && (W > w || H > h)) { if (p.keep || p.by === 'pct' || p.by === 'long') { const k = Math.min(w / W, h / H); W *= k; H *= k; } else { W = Math.min(W, w); H = Math.min(H, h); } }
        return {w: Math.max(1, Math.min(16384, Math.round(W))), h: Math.max(1, Math.min(16384, Math.round(H)))};
    }

    /* ═════ « Voilà ce qui va se passer » ═════ */
    /** 👯 l'index du premier fichier dont chacun est le double (-1 : aucun) ; ham : la distance entre deux hachages (LCNDA_IMGPRINT.ham64) */
    function dupOf(items, ham, dist = 6) {
        const out = items.map(() => -1);
        for (let i = 0; i < items.length; i++) { const a = items[i]?.fp; if (!a) continue;
            for (let j = 0; j < i; j++) { const b = items[j]?.fp; if (!b || out[j] >= 0) continue; if (ham(a.p, b.p) <= dist && ham(a.d, b.d) <= dist + 4) { out[i] = j; break; } } }
        return out;
    }
    const on = (chain, type) => chain.filter(c => c.on && c.type === type);
    const last = (chain, type) => { const l = on(chain, type); return l[l.length - 1] || null; };
    const fmtLabel = e => (e ? e.toUpperCase() : '?');
    /**
     * items : [{name, kind?, title, year, person, place, w, h, bytes, base (dans la base), exif: {gps, orientation}}]
     * opts  : {out: 'version'|'copy'|'zip', avif: bool, now: Date}
     * rend  : {rows: [{i, before: {name, fmt, w, h, bytes}, after: {name, fmt, w, h}, ops: [types], mode, notes: [], changed, encode}], pdf: {name, pages} | null, warnings: []}
     */
    function plan(items, recipe, opts = {}) {
        const R = cleanRecipe(recipe), chain = R.cards, out = opts.out || R.out, warnings = [];
        const rn = last(chain, 'rename'), fmtC = last(chain, 'format'), q = last(chain, 'quality'), st = last(chain, 'strip'), tg = last(chain, 'tags'), pdfC = last(chain, 'pdf');
        const pixel = chain.filter(c => c.on && ['crop', 'resize', 'gray', 'retouch', 'watermark', 'redact', 'split', 'autofix', 'sharpen'].includes(c.type));
        const ocrC = last(chain, 'ocr'), dupC = last(chain, 'dupes'), sndC = last(chain, 'sound'); // v4a
        const dupIdx = dupC && typeof opts.ham === 'function' ? dupOf(items, opts.ham, dupC.p.dist) : items.map(() => -1);
        const dateC = last(chain, 'exifdate'), dateOn = !!dateC && (dateC.p.years || dateC.p.days || dateC.p.hours || dateC.p.minutes); // 🕐 réécrit le fichier sans toucher à l'image
        const pdfOnly = pdfC && !pdfC.p.keep;
        const rows = items.map((it, i) => {
            const kind = it.kind || kindOf(it.name, it.mime), ext0 = normExt(extOf(it.name)), notes = [], ops = [];
            const applies = c => ACTIONS[c.type].kinds.includes(kind);
            const notFor = [...new Set(chain.filter(c => c.on && !applies(c) && c.type !== 'pdf').map(c => ACTIONS[c.type].label))];
            if (notFor.length && !['pdf', 'other', 'video'].includes(kind)) notes.push(i18n('{x} : pas pour un {x2}', {x: notFor.join(', '), x2: KIND_LABEL[kind]}));
            let ext = ext0, w = it.w || 0, h = it.h || 0, encode = false;
            if (kind === 'image') {
                let px = 0; // les retouches qui changent vraiment quelque chose (un « ne pas agrandir » sur une petite image ne compte pas)
                for (const c of pixel) {
                    let did = true;
                    if (c.type === 'crop') { did = !!(c.p.rotate || c.p.flipH || c.p.flipV || c.p.margin || c.p.ratio); if (w && h) { const b = cropBox(w, h, c.p); did = !!(c.p.rotate || c.p.flipH || c.p.flipV) || b.w !== w || b.h !== h; w = b.outW; h = b.outH; } }
                    if (c.type === 'resize' && w && h) { const s = fitSize(w, h, c.p); did = s.w !== w || s.h !== h; w = s.w; h = s.h; }
                    if (c.type === 'watermark') did = !!String(c.p.text || '').trim();
                    if (c.type === 'retouch') did = !!String(c.p.action || '').trim();
                    if (c.type === 'redact') did = !!(c.p.zones || []).length;
                    if (c.type === 'split' && w) w = Math.max(1, Math.round(w / 2)); // 📖 la moitié (la reliure exacte est cherchée au moment du travail)
                    if (c.type === 'autofix') did = !!(c.p.deskew || c.p.levels);
                    if (did) { ops.push(c.type); px++; } else notes.push(i18n('{x} : rien à changer', {x: ACTIONS[c.type].label}));
                }
                if (fmtC && fmtC.p.image !== 'keep') { ext = fmtC.p.image; ops.push('format'); }
                if (ext === 'avif' && opts.avif === false) { ext = 'webp'; notes.push(i18n('Ton navigateur ne sait pas écrire l’AVIF : WebP à la place')); }
                const writable = ['jpg', 'png', 'webp', 'avif', 'tiff']; // 🔄 TIFF : app-convertir.js (UTIF.js)
                if (q) ops.push('quality');
                if (st) ops.push('strip');
                encode = px > 0 || ext !== ext0 || !!q || (!!st && (!['jpg', 'png'].includes(ext0) || (it.exif?.orientation || 1) !== 1));
                if (encode && !writable.includes(ext)) { notes.push(i18n('{x} ne s’écrit pas ici : PNG à la place', {x: fmtLabel(ext)})); ext = 'png'; }
                if (st && ext0 === 'gif' && !encode) notes.push(i18n('Un GIF n’a pas de position GPS à effacer'));
                if (q && q.p.maxKb && ext === 'png') notes.push(i18n('PNG : le poids baisse en réduisant la taille de l’image'));
                if (dateOn && ['jpg', 'png'].includes(ext) && !st && !ops.includes('redact')) { ops.push('exifdate'); if (!encode) encode = 'meta'; }
                else if (dateOn) notes.push(st || ops.includes('redact') ? i18n('Décaler la date : les métadonnées sont effacées dans ce lot') : i18n('Décaler la date : seulement en JPG ou PNG'));
            } else if (kind === 'doc' || kind === 'sheet' || kind === 'audio') {
                if (fmtC && fmtC.p[kind] !== 'keep' && fmtC.p[kind] !== ext0) { ext = fmtC.p[kind]; ops.push('format'); encode = true; }
                if (kind === 'audio' && sndC && (sndC.p.normalize || sndC.p.silences || sndC.p.fade || sndC.p.denoise)) { // 🎧
                    ops.push('sound'); encode = true;
                    if (!['mp3', 'wav', 'flac', 'ogg', 'aiff'].includes(ext)) { notes.push(i18n('{x} ne s’écrit pas ici : WAV à la place', {x: fmtLabel(ext)})); ext = 'wav'; }
                }
                if (kind === 'sheet' && ext === 'csv' && encode) notes.push(i18n('CSV : seulement la 1re feuille, sans mise en forme'));
                if (kind === 'doc' && ['txt', 'md'].includes(ext) && encode) notes.push(i18n('{x} : le texte seul, sans images ni mise en forme', {x: fmtLabel(ext)}));
            } else if (kind === 'pdf') {
                if (chain.some(c => c.on && !['rename', 'tags', 'pdf'].includes(c.type))) notes.push(i18n('PDF : en lecture seule (seulement renommé, étiqueté ou relié)'));
            } else if (chain.some(c => c.on && !['rename', 'tags'].includes(c.type))) notes.push(i18n('{x} : seulement renommé, étiqueté ou relié', {x: kind === 'video' ? i18n('Vidéo') : 'Fichier'}));
            const baseName = rn ? renameBase(it, i, rn.p, opts.now) : baseOf(it.name);
            if (rn) ops.unshift('rename');
            let mode = out === 'zip' ? 'zip' : out === 'copy' ? (it.base ? 'copy' : 'new') : (it.base ? (encode ? 'version' : 'meta') : 'new');
            if (it.base && out === 'version' && encode && kind === 'image' && ext !== ext0 && !['jpg', 'png', 'webp', 'avif', 'gif'].includes(ext)) mode = 'copy';
            if (mode !== 'zip' && !STORABLE.includes(ext)) { notes.push(i18n('.{ext} ne se range pas dans les médias : ⤓ ZIP seulement', {ext})); mode = 'skip'; }
            if (tg && mode !== 'zip' && (tg.p.labels.length || tg.p.person)) ops.push('tags');
            if (tg && mode === 'zip' && (tg.p.labels.length || tg.p.person)) notes.push(i18n('Étiquettes et personne : seulement dans la base (pas dans un ZIP)'));
            if (!it.base && out === 'version' && mode === 'new') notes.push(i18n('Venu de l’ordinateur : rangé comme nouveau média'));
            const inPdf = !!pdfC && kind === 'image';
            if (inPdf) ops.push('pdf');
            if (ocrC && kind === 'image') ops.push('ocr'); // 🔤 le texte : .txt dans le ZIP, ou dans la transcription
            const dupI = kind === 'image' ? dupIdx[i] : -1;
            if (dupI >= 0) notes.push(i18n('👯 double de « {name} »', {name: items[dupI].name || ''}));
            const titleChange = mode !== 'zip' && rn && rn.p.title && (it.base ? baseName !== (it.title || baseOf(it.name)) : true);
            const changed = encode || (rn && baseName !== baseOf(it.name)) || titleChange || ops.includes('tags');
            if (mode === 'meta' && !titleChange && !ops.includes('tags')) mode = ops.includes('ocr') && it.base ? 'ocr' : 'none';
            if (dupI >= 0 && dupC.p.action === 'skip') mode = 'skip';
            const fm = inPdf && pdfOnly && mode !== 'skip' ? 'pdf' : mode;
            return {i, kind, todo: fm === 'zip' || fm === 'pdf' || fm === 'ocr' || ((!!changed || ops.includes('ocr')) && !['none', 'skip'].includes(fm)), dup: dupI, before: {name: it.name, fmt: fmtLabel(ext0), w: it.w || 0, h: it.h || 0, bytes: it.bytes || 0},
                after: {name: `${baseName}.${ext}`, base: baseName, ext, fmt: fmtLabel(ext), w, h, dir: rn && rn.p.folder && fm === 'zip' ? folderOf(it, rn.p) : ''}, ops, mode: fm, notes, changed: !!changed || inPdf, encode, title: rn && rn.p.title ? baseName : '', gps: !!it.exif?.gps};
        });
        // 📖 une double page coupée : deux lignes (page 1, page 2) ; dans la base, la 2de devient un nouveau média
        for (let k = rows.length - 1; k >= 0; k--) {
            const r = rows[k]; if (!r.ops.includes('split') || r.mode === 'skip') continue;
            const two = [0, 1].map(part => ({...r, part, notes: part ? [] : r.notes, ops: [...r.ops], after: {...r.after, base: `${r.after.base}-${part + 1}`, name: `${r.after.base}-${part + 1}.${r.after.ext}`}, title: r.title ? `${r.title}-${part + 1}` : r.title,
                mode: part && ['version', 'meta'].includes(r.mode) ? 'new' : r.mode}));
            rows.splice(k, 1, ...two);
        }
        if (rn && rn.p.folder && out !== 'zip') warnings.push(i18n('Ranger dans des dossiers : seulement dans un ZIP (⤓ Télécharger en ZIP)'));
        rows.forEach(r => { if (r.after.dir) r.after.name = `${r.after.dir}/${r.after.name}`; }); // 🗂️ « 1987/1987-08-12 Saint-Clair.jpg » dans le ZIP
        if (out === 'zip') { const u = uniqueNames(rows.filter(r => r.mode === 'zip').map(r => r.after.name)); rows.filter(r => r.mode === 'zip').forEach((r, k) => { r.after.name = u[k]; }); }
        const pages = rows.filter(r => r.ops.includes('pdf')).length;
        const pdf = pdfC && pages ? {name: `${safeName(pdfC.p.name, 'Scans')}.pdf`, pages, page: pdfC.p.page, margin: pdfC.p.margin, keep: pdfC.p.keep} : null;
        if (pdfC && !pages) warnings.push(i18n('« Assembler en un PDF » : aucune image dans le lot'));
        if (on(chain, 'format').length > 1 || on(chain, 'rename').length > 1) warnings.push(i18n('Une action en double : seule la dernière carte compte pour « Renommer » et « Changer de format »'));
        return {rows, pdf, warnings, out};
    }

    /* ═════ Métadonnées ═════ */
    const u8of = b => (b instanceof Uint8Array ? b : new Uint8Array(b));
    /** Exif d'un JPEG : orientation (1 à 8) et présence d'une position GPS */
    function exifInfo(bytes) {
        const u = u8of(bytes), res = {orientation: 1, gps: false, exif: false};
        if (u[0] !== 0xff || u[1] !== 0xd8) return res;
        let i = 2;
        while (i + 4 < u.length) {
            if (u[i] !== 0xff) break; const m = u[i + 1]; if (m === 0xda || m === 0xd9) break;
            const len = (u[i + 2] << 8) | u[i + 3];
            if (m === 0xe1 && u[i + 4] === 0x45 && u[i + 5] === 0x78 && u[i + 6] === 0x69 && u[i + 7] === 0x66) { // « Exif »
                res.exif = true; const t = i + 10, le = u[t] === 0x49;
                const r16 = o => (le ? u[o] | (u[o + 1] << 8) : (u[o] << 8) | u[o + 1]), r32 = o => (le ? (u[o] | (u[o + 1] << 8) | (u[o + 2] << 16)) + u[o + 3] * 16777216 : u[o] * 16777216 + ((u[o + 1] << 16) | (u[o + 2] << 8) | u[o + 3]));
                try { const ifd = t + r32(t + 4), n = r16(ifd); for (let k = 0; k < n && k < 400; k++) { const e = ifd + 2 + k * 12; if (e + 12 > u.length) break; const tag = r16(e); if (tag === 0x0112) res.orientation = r16(e + 8) || 1; if (tag === 0x8825 && r32(e + 8)) res.gps = true; } } catch (_) {}
            }
            i += 2 + len;
        }
        return res;
    }
    /** où finit l'image d'un JPEG (après sa marque de fin), depuis le début i de ses données ; sans marque de fin (fichier coupé) : tout le reste */
    function jpegEnd(u, i) {
        while (i >= 0 && i + 1 < u.length) {
            const m = u[i + 1];
            if (u[i] !== 0xff || m === 0 || m === 0xff || (m >= 0xd0 && m <= 0xd7)) { i = u.indexOf(0xff, i + 1); continue; }
            if (m === 0xd9) return i + 2;
            i += 2 + ((u[i + 2] << 8) | u[i + 3]); // une image progressive : ses tables et ses balayages suivants
        }
        return u.length;
    }
    /** JPEG sans métadonnées, sans perte : Exif, XMP, IPTC, commentaires partent, et ce qui est collé après l'image (la vidéo d'une « photo animée » de téléphone, avec sa position) ; le profil de couleur (ICC) et JFIF restent */
    function stripJpeg(bytes) {
        const u = u8of(bytes); if (u[0] !== 0xff || u[1] !== 0xd8) return u;
        const parts = [u.subarray(0, 2)]; let i = 2;
        while (i + 4 <= u.length) {
            if (u[i] !== 0xff) { i = u.indexOf(0xff, i); if (i < 0) return u; continue; } // des octets perdus entre deux blocs : sautés, comme dans les lecteurs d'images
            const m = u[i + 1]; if (m === 0xff) { i++; continue; }
            if (m === 0xda) { parts.push(u.subarray(i, jpegEnd(u, i))); break; } // l'image elle-même : telle quelle
            if (m === 0xd9) { parts.push(u.subarray(i, i + 2)); break; }
            if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { parts.push(u.subarray(i, i + 2)); i += 2; continue; }
            const len = (u[i + 2] << 8) | u[i + 3]; if (len < 2 || i + 2 + len > u.length) return u; // coupé avant l'image : il n'y a rien à montrer
            const seg = u.subarray(i, i + 2 + len);
            const icc = m === 0xe2 && String.fromCharCode(...u.subarray(i + 4, i + 15)) === 'ICC_PROFILE';
            const drop = (m >= 0xe1 && m <= 0xef && !icc) || m === 0xfe;
            if (!drop) parts.push(seg);
            i += 2 + len;
        }
        const n = parts.reduce((s, p) => s + p.length, 0), outB = new Uint8Array(n); let o = 0; parts.forEach(p => { outB.set(p, o); o += p.length; });
        return outB;
    }
    /** PNG sans textes (tEXt, zTXt, iTXt), sans eXIf ni tIME, sans perte */
    function stripPng(bytes) {
        const u = u8of(bytes), sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
        if (!sig.every((b, k) => u[k] === b)) return u;
        const parts = [u.subarray(0, 8)]; let i = 8;
        while (i + 12 <= u.length) {
            const len = ((u[i] << 24) >>> 0) + (u[i + 1] << 16) + (u[i + 2] << 8) + u[i + 3], type = String.fromCharCode(u[i + 4], u[i + 5], u[i + 6], u[i + 7]);
            if (!['tEXt', 'zTXt', 'iTXt', 'eXIf', 'tIME'].includes(type)) parts.push(u.subarray(i, i + 12 + len));
            i += 12 + len; if (type === 'IEND') break;
        }
        const n = parts.reduce((s, p) => s + p.length, 0), outB = new Uint8Array(n); let o = 0; parts.forEach(p => { outB.set(p, o); o += p.length; });
        return outB;
    }
    /** 🔒 une photo qui part chez quelqu'un : sans métadonnées (lieu GPS, appareil, date), dans le bon sens (comme image_strip_metadata, lib/text.php) */
    function noMeta(bytes) {
        const u = u8of(bytes), four = i => String.fromCharCode(...u.subarray(i, i + 4));
        if (u[0] === 0x89 && u[1] === 0x50) return stripPng(u);
        if (four(0) === 'RIFF' && four(8) === 'WEBP') { // WebP : sans les blocs EXIF ni XMP, et sans leur drapeau
            const parts = []; let i = 12;
            while (i + 8 <= u.length) {
                const n = (u[i + 4] | (u[i + 5] << 8) | (u[i + 6] << 16)) + u[i + 7] * 16777216, end = i + 8 + n + (n & 1); // (un fichier coupé garde ce qui reste de son image)
                if (!['EXIF', 'XMP '].includes(four(i))) { const c = u.slice(i, Math.min(end, u.length)); if (four(i) === 'VP8X') c[8] &= ~0x0c; parts.push(c); }
                i = end;
            }
            const n = parts.reduce((s, p) => s + p.length, 4), r = new Uint8Array(n + 8); r.set(u.subarray(0, 12)); [0, 8, 16, 24].forEach((k, j) => { r[4 + j] = (n >>> k) & 255; });
            let o = 12; parts.forEach(p => { r.set(p, o); o += p.length; }); return r;
        }
        if (u[0] !== 0xff || u[1] !== 0xd8) return u;
        const o = Number(exifInfo(u)?.orientation) || 1, out = stripJpeg(u); if (!(o > 1 && o < 9)) return out;
        const seg = [0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x12, 1, 3, 0, 1, 0, 0, 0, o, 0, 0, 0, 0, 0, 0, 0]; // l'orientation seule
        const at = out[2] === 0xff && out[3] === 0xe0 ? 4 + ((out[4] << 8) | out[5]) : 2, r = new Uint8Array(out.length + seg.length); // après le JFIF
        r.set(out.subarray(0, at)); r.set(seg, at); r.set(out.subarray(at), at + seg.length); return r;
    }
    /** des métadonnées repérables (pour les essais et l'aperçu) : Exif/XMP d'un JPEG, textes d'un PNG */
    function hasMeta(bytes) {
        const u = u8of(bytes);
        if (u[0] === 0xff && u[1] === 0xd8) return stripJpeg(u).length !== u.length;
        if (u[0] === 0x89 && u[1] === 0x50) return stripPng(u).length !== u.length;
        return false;
    }
    const sizeText = b => (!b ? '' : b < 1024 ? `${b} o` : b < 1048576 ? `${Math.round(b / 1024).toLocaleString('fr-FR')} Ko` : `${(b / 1048576).toFixed(1).replace('.', ',')} Mo`);
    /** un résumé d'une carte, pour son titre replié et la liste des recettes */
    function summary(c) {
        const p = c.p || {};
        switch (c.type) {
            case 'rename': return (p.pattern || '').replace(/\{texte\}/g, p.text || 'texte').replace(/\{n\}/g, pad(p.start ?? 1, p.digits ?? 3)).replace(/\{(\w+)\}/g, '‹$1›').slice(0, 60);
            case 'resize': return p.by === 'pct' ? `${String(p.pct).replace('.', ',')} %` : p.by === 'long' ? i18n('plus grand côté {long} px', {long: p.long}) : p.by === 'width' ? `largeur ${p.w} px` : p.by === 'height' ? `hauteur ${p.h} px` : `${p.w} × ${p.h} px`;
            case 'crop': return [p.margin ? `bords ${p.margin} %` : '', p.ratio ? `format ${p.ratio}` : '', p.rotate ? `${p.rotate}°` : '', p.flipH ? 'miroir' : '', p.flipV ? i18n('tête en bas') : ''].filter(Boolean).join(' · ') || i18n('rien à faire');
            case 'gray': return p.mode === 'sepia' ? i18n('sépia') : 'gris';
            case 'retouch': return p.action ? `« ${p.name || p.action} »` : i18n('aucune action choisie');
            case 'watermark': return `« ${p.text || ''} »`;
            case 'format': return Object.entries(p).filter(([, v]) => v !== 'keep').map(([k, v]) => `${KIND_LABEL[k]} → ${v.toUpperCase()}`).join(' · ') || i18n('rien ne change');
            case 'quality': return `${p.q} %${p.maxKb ? ` · ${p.maxKb.toLocaleString('fr-FR')} ${i18n('Ko au plus')}` : ''}`;
            case 'strip': return 'Exif, GPS, XMP';
            case 'tags': return [p.labels?.length ? PL(p.labels.length, 'étiquette') : '', p.personName || (p.person ? i18n('une personne') : '')].filter(Boolean).join(' · ') || i18n('rien de choisi');
            case 'pdf': return `« ${p.name} » · ${p.page === 'a4' ? 'pages A4' : i18n('à la taille des images')}`;
            case 'redact': return (p.zones || []).length ? `${PL(p.zones.length, 'zone')} · ${{black: i18n('en noir'), blur: i18n('floutées'), pixel: i18n('pixellisées')}[p.mode] || ''}` : i18n('aucune zone dessinée');
            case 'dupes': return `${p.action === 'flag' ? i18n('seulement signalés') : i18n('laissés de côté')} · ${i18n('écart {n}', {n: p.dist})}`;
            case 'autofix': return [p.deskew ? i18n('redresser') : '', p.levels ? i18n('niveaux') : ''].filter(Boolean).join(' · ') || i18n('rien à faire');
            case 'split': return `${p.mode === 'middle' ? i18n('au milieu') : i18n('reliure cherchée')} · ${p.order === 'rl' ? i18n('droite d’abord') : i18n('gauche d’abord')}`;
            case 'sharpen': return `${p.amount} % · ${i18n('rayon {n}', {n: p.radius})}`;
            case 'ocr': return p.lang;
            case 'sound': return [p.normalize ? i18n('normaliser') : '', p.silences ? i18n('blancs raccourcis') : '', p.fade ? i18n('fondus {n} s', {n: p.fade}) : '', p.denoise ? i18n('souffle −{n} %', {n: p.denoise}) : ''].filter(Boolean).join(' · ') || i18n('rien à faire');
            case 'exifdate': return p.years || p.days || p.hours || p.minutes ? `${p.sign < 0 ? '−' : '+'} ${[p.years ? PL(p.years, 'an') : '', p.days ? PL(p.days, 'jour') : '', p.hours ? `${p.hours} h` : '', p.minutes ? `${p.minutes} min` : ''].filter(Boolean).join(' ')}` : i18n('aucun décalage');
        }
        return '';
    }

    return {ACTIONS, ORDER, FORMATS, RATIOS, POSITIONS, TOKENS, MIME, STORABLE, KIND_LABEL, KIND_ICON, EXT_KIND, BUILTIN,
        extOf, baseOf, normExt, kindOf, cleanParams, cleanRecipe, newCard, renameBase, folderOf, takenFmt, safeName, uniqueNames, noAccents,
        cropBox, fitSize, plan, dupOf, OCR_LANGS, exifInfo, stripJpeg, stripPng, noMeta, hasMeta, sizeText, summary, today};
});
