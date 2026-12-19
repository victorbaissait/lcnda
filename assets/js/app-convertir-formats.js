/**
 * 🔄 Convertir, compresser, recadrer — le moteur sans écran (window.LCNDA_CONVERT ; aussi require() dans Node pour les essais).
 * Maquette validée : docs/design/convertir-fichiers.html.
 *  - les sortes de fichiers (celles de « ⚙️ Traitements par lot », LCNDA_BATCH, + TIFF, HEIC, Opus, vidéos, GEDCOM) et la
 *    reconnaissance par les premiers octets (un fichier mal nommé, ou sans extension) ;
 *  - le catalogue des formats : ce qu'on lit, ce qu'on écrit, avec UNE ligne « ✓ avantage · ✗ inconvénient » pour chacun,
 *    et ce qui n'est pas possible dans l'appli (M4A/AAC, HEIC en sortie…) avec la raison ;
 *  - « Que veux-tu ? » (Plus léger / Autre format / Couper-recadrer) × « Pour quoi faire ? » (mail, message, bonne qualité,
 *    poids précis) → des réglages tout faits ; les ⚙️ Réglages avancés de chaque sorte (bornés, expliqués) ;
 *  - l'estimation « avant → après » ; la recette pour « ⚙️ Traitements par lot » (le même moteur : LCNDA_BATCH) ;
 *  - quelques fabriques d'octets : APNG et WebP animé (à partir d'images PNG / WebP), points par pouce d'un JPEG ou d'un PNG,
 *    Exif recopié d'un JPEG à l'autre, WAV 24 bits / 32 bits flottants.
 * L'écran et le travail sur les fichiers : assets/js/app-convertir.js. Essais : tests/test-convertir.js.
 */
(function (root, factory) {
    const C = factory();
    if (typeof module === 'object' && module.exports) module.exports = C;
    if (typeof window !== 'undefined') window.LCNDA_CONVERT = C;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const G = typeof window !== 'undefined' ? window : globalThis;
    const t = (s, v) => { const I = G.LCNDA_I18N; if (v) v = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, typeof x === 'number' ? String(x) : x])); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m)) : s); };
    const clamp = (v, a, b, d) => { const n = Number(v); return Number.isFinite(n) ? Math.min(b, Math.max(a, n)) : d; };
    const oneOf = (v, list, d) => (list.includes(v) ? v : d);
    const B = () => G.LCNDA_BATCH || (typeof require === 'function' ? (() => { try { return require('./app-lot-engine.js'); } catch (_) { return null; } })() : null);

    /* ═════ Les sortes ═════ */
    const EXT_KIND = {tif: 'image', tiff: 'image', heic: 'image', heif: 'image', opus: 'audio', oga: 'audio', aac: 'audio', mkv: 'video', m4v: 'video', ogv: 'video', avi: 'video', ged: 'gedcom'};
    const KIND = {image: ['🖼', 'Image'], pdf: ['📄', 'PDF'], doc: ['📝', 'Document'], sheet: ['🧾', 'Classeur'], audio: ['🎧', 'Son'], video: ['🎬', 'Vidéo'], gedcom: ['🌳', 'Généalogie (GEDCOM)'], other: ['📁', 'Fichier']};
    const extOf = name => { const m = /\.([a-z0-9]{1,8})$/i.exec(String(name || '')); return m ? m[1].toLowerCase() : ''; };
    const baseOf = name => String(name || '').replace(/\.[a-z0-9]{1,8}$/i, '');
    function kindOf(name, mime = '') {
        const e = extOf(name);
        if (EXT_KIND[e]) return EXT_KIND[e];
        const b = B(); const k = b ? b.kindOf(name, mime) : 'other';
        return k;
    }
    const ascii = (u, a, n) => String.fromCharCode(...u.subarray(a, a + n));
    /** ce que disent les premiers octets : l'extension vraie (ou '') */
    function sniff(bytes) {
        const u = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || []);
        if (u.length < 4) return '';
        if (u[0] === 0xff && u[1] === 0xd8 && u[2] === 0xff) return 'jpg';
        if (u[0] === 0x89 && ascii(u, 1, 3) === 'PNG') return 'png';
        if (ascii(u, 0, 4) === 'GIF8') return 'gif';
        if (ascii(u, 0, 2) === 'BM') return 'bmp';
        if ((u[0] === 0x49 && u[1] === 0x49 && u[2] === 42 && u[3] === 0) || (u[0] === 0x4d && u[1] === 0x4d && u[2] === 0 && u[3] === 42)) return 'tiff';
        if (ascii(u, 0, 4) === 'RIFF' && u.length >= 12) { const k = ascii(u, 8, 4); if (k === 'WEBP') return 'webp'; if (k === 'WAVE') return 'wav'; if (k === 'AVI ') return 'avi'; }
        if (ascii(u, 0, 4) === '%PDF') return 'pdf';
        if (ascii(u, 0, 4) === 'fLaC') return 'flac';
        if (ascii(u, 0, 4) === 'OggS') return u.length > 36 && ascii(u, 28, 8) === 'OpusHead' ? 'opus' : 'ogg';
        if (ascii(u, 0, 3) === 'ID3' || (u[0] === 0xff && (u[1] & 0xe0) === 0xe0 && u[1] !== 0xff)) return 'mp3';
        if (ascii(u, 0, 4) === 'FORM' && u.length >= 12 && /^AIF[FC]$/.test(ascii(u, 8, 4))) return 'aiff';
        if (u[0] === 0x1a && u[1] === 0x45 && u[2] === 0xdf && u[3] === 0xa3) { const s = ascii(u, 0, Math.min(u.length, 64)); return s.includes('webm') ? 'webm' : 'mkv'; }
        if (u.length >= 12 && ascii(u, 4, 4) === 'ftyp') {
            const brand = ascii(u, 8, 4);
            if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(brand)) return 'heic';
            if (/^avi[fs]$/.test(brand)) return 'avif';
            if (/^M4A |^M4B /.test(brand)) return 'm4a';
            if (brand === 'qt  ') return 'mov';
            return 'mp4';
        }
        if (ascii(u, 0, 2) === 'PK') return 'zip';
        if (ascii(u, 0, 5) === '{\\rtf') return 'rtf';
        const head = new TextDecoder('latin1').decode(u.subarray(0, Math.min(u.length, 512))).replace(/^\uFEFF|^ï»¿/, '');
        if (/^\s*0\s+HEAD\b/.test(head)) return 'ged';
        return '';
    }

    /* ═════ Le catalogue : une ligne « ✓ … · ✗ … » par format ═════ */
    // [id, extension, nom, ✓ avantage, ✗ inconvénient, besoin (ce que l'ordinateur doit savoir faire)]
    const F = (id, ext, label, pro, con, needs = '') => ({id, ext, label, pro, con, needs});
    const OUT = {
        image: [
            F('jpg', 'jpg', 'JPG', 'se lit partout, léger pour les photos', 'perd un peu de qualité à chaque enregistrement'),
            F('png', 'png', 'PNG', 'aucune perte, garde la transparence', 'lourd pour une photo'),
            F('webp', 'webp', 'WebP', 'plus léger que le JPG à qualité égale', 'mal lu par de vieux logiciels'),
            F('avif', 'avif', 'AVIF', 'le plus léger de tous', 'récent : pas lu partout, lent à fabriquer', 'avif'),
            F('tiff', 'tiff', 'TIFF', 'aucune perte, le format des archives', 'très lourd, ne s’affiche pas dans un navigateur'),
            F('gif', 'gif', 'GIF', 'lu partout, même très vieux', '256 couleurs seulement'),
            F('pdf', 'pdf', 'PDF', 'une page prête à imprimer ou à joindre', 'plus lourd, l’image n’est plus modifiable'),
        ],
        pdf: [
            F('pdf-light', 'pdf', 'PDF plus léger', 'même pages, beaucoup moins lourd', 'les pages deviennent des images (texte non sélectionnable)'),
            F('pdf-a', 'pdf', 'PDF/A (archives)', 'fait pour durer : tout est dans le fichier', 'pages en images, un peu plus lourd'),
            F('pdf-png', 'zip', 'Images PNG (une par page)', 'aucune perte, à retoucher ou à mettre dans un montage', 'lourd ; un ZIP s’il y a plusieurs pages'),
            F('pdf-jpg', 'zip', 'Images JPG (une par page)', 'léger, se lit partout', 'perd un peu de qualité'),
            F('pdf-txt', 'txt', 'Texte (.txt)', 'le texte seul, à copier ou chercher', 'sans mise en page ni images ; pages scannées : lecture automatique (OCR)'),
        ],
        doc: [
            F('docx', 'docx', 'Word (.docx)', 'le plus courant, s’ouvre partout', 'format de Microsoft (mais ouvert et documenté)'),
            F('odt', 'odt', 'LibreOffice (.odt)', 'format libre et normalisé', 'moins connu des non-initiés'),
            F('rtf', 'rtf', 'RTF', 'très ancien, lu par tous les traitements de texte', 'perd une partie de la mise en forme'),
            F('md', 'md', 'Markdown (.md)', 'texte simple, lisible partout, durable', 'sans images ni mise en page'),
            F('html', 'html', 'Page web (.html)', 's’ouvre dans n’importe quel navigateur', 'les images restent à part'),
            F('txt', 'txt', 'Texte (.txt)', 'le plus simple et le plus durable', 'le texte seul, sans mise en forme'),
            F('pdf', 'pdf', 'PDF', 'identique partout, prêt à imprimer', 'ne se modifie plus facilement'),
        ],
        sheet: [
            F('xlsx', 'xlsx', 'Excel (.xlsx)', 'le plus courant pour les tableaux', 'format de Microsoft (mais ouvert et documenté)'),
            F('ods', 'ods', 'LibreOffice (.ods)', 'format libre et normalisé', 'moins connu des non-initiés'),
            F('csv', 'csv', 'CSV', 'lu par tous les logiciels, très léger', 'la 1re feuille seule, sans mise en forme'),
            F('tsv', 'tsv', 'TSV (tabulations)', 'comme le CSV, sans souci de virgules', 'la 1re feuille seule, sans mise en forme'),
            F('pdf', 'pdf', 'PDF', 'identique partout, prêt à imprimer', 'les nombres ne se recalculent plus'),
        ],
        audio: [
            F('mp3', 'mp3', 'MP3', 'se lit partout (téléphones, voitures, vieux lecteurs)', 'perd un peu de qualité'),
            F('ogg', 'ogg', 'Opus (.ogg)', 'le meilleur son pour le moins de poids, libre', 'pas lu par de vieux appareils', 'opus'),
            F('flac', 'flac', 'FLAC', 'aucune perte, libre', 'fichier 3 à 5 fois plus gros qu’un MP3'),
            F('wav', 'wav', 'WAV', 'aucune perte, lu par tous les logiciels de son', 'énorme : 10 fois un MP3'),
            F('aiff', 'aiff', 'AIFF', 'aucune perte, le WAV des Mac', 'énorme, peu lu sous Windows'),
        ],
        video: [
            F('webm', 'webm', 'WebM (VP9)', 'léger, libre, lu par les navigateurs et VLC', 'pas lu par QuickTime ni de vieilles télés', 'vp'),
            F('webm-av1', 'webm', 'WebM (AV1)', 'encore plus léger que le VP9, libre', 'récent, lent à fabriquer, pas lu partout', 'av1'),
            F('mp4', 'mp4', 'MP4 (H.264)', 'se lit partout (Mac, Windows, téléphones, télés)', 'le H.264 a encore des brevets : seulement si l’ordinateur sait le faire, ou avec FFmpeg', 'h264'),
            F('gif', 'gif', 'GIF animé (court)', 'tourne en boucle partout, même dans un mail', 'sans son, 256 couleurs, lourd au-delà de 15 s'),
            F('webp-anim', 'webp', 'WebP animé', 'comme un GIF, en millions de couleurs et plus léger', 'sans son, mal lu par de vieux logiciels'),
            F('apng', 'png', 'APNG (PNG animé)', 'animé sans perte, avec la transparence', 'sans son, lourd'),
            F('png-zip', 'zip', 'Images PNG (une par seconde ou plus)', 'chaque image sans perte, à retoucher', 'un ZIP, sans son'),
            F('mp3', 'mp3', 'Son seul : MP3', 'garder la voix ou la musique, se lit partout', 'sans l’image'),
            F('ogg', 'ogg', 'Son seul : Opus (.ogg)', 'le son le plus léger, libre', 'sans l’image, pas lu par de vieux appareils', 'opus'),
            F('wav', 'wav', 'Son seul : WAV', 'aucune perte', 'sans l’image, énorme'),
            F('flac', 'flac', 'Son seul : FLAC', 'aucune perte, libre, plus petit que le WAV', 'sans l’image, plus gros qu’un MP3'),
        ],
        gedcom: [
            F('ged7', 'ged', 'GEDCOM 7', 'la version récente : UTF-8, notes et médias mieux rangés', 'encore mal lue par de vieux logiciels'),
            F('ged551', 'ged', 'GEDCOM 5.5.1', 'lue par tous les logiciels de généalogie', 'ancienne : perd quelques détails'),
            F('utf8', 'ged', 'Même GEDCOM, en UTF-8', 'les accents (ANSEL, Windows, Mac, DOS) réparés, rien d’autre ne change', 'certains très vieux logiciels veulent de l’ANSEL'),
            F('csv', 'csv', 'Tableau CSV (une ligne par personne)', 'à ouvrir dans un tableur, trier, filtrer', 'seulement noms, dates, lieux et parents'),
            F('xlsx', 'xlsx', 'Tableau Excel (.xlsx)', 'à ouvrir dans un tableur, avec plusieurs feuilles', 'seulement noms, dates, lieux et parents'),
        ],
    };
    /** les formats qu'on ne PEUT pas écrire ici, et pourquoi (jamais de bouton muet) */
    const NOT_WRITABLE = {
        m4a: {kind: 'audio', why: 'M4A / AAC : pas d’encodeur libre qu’on puisse mettre dans l’appli. Choisis Opus (meilleur et libre) ou MP3 (lu partout).', instead: ['ogg', 'mp3']},
        aac: {kind: 'audio', why: 'M4A / AAC : pas d’encodeur libre qu’on puisse mettre dans l’appli. Choisis Opus (meilleur et libre) ou MP3 (lu partout).', instead: ['ogg', 'mp3']},
        heic: {kind: 'image', why: 'HEIC : l’appli sait le lire (photos d’iPhone), pas l’écrire (brevets du HEVC). Choisis JPG ou AVIF.', instead: ['jpg', 'avif']},
        wma: {kind: 'audio', why: 'WMA : format fermé de Microsoft, ni lu ni écrit ici. Convertis-le d’abord avec VLC (libre), puis reviens.', instead: []},
        mov: {kind: 'video', why: 'MOV : on en lit l’image et le son, mais on n’écrit pas de MOV. Choisis MP4 ou WebM.', instead: ['mp4', 'webm']},
    };
    /** ce qu'on lit (pour le tableau « Ce qu'on peut convertir » et le message d'un format inconnu) */
    const READS = {image: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif', 'tif', 'tiff', 'heic', 'heif'], pdf: ['pdf'], doc: ['docx', 'odt', 'rtf', 'md', 'markdown', 'txt', 'html', 'htm'],
        sheet: ['xlsx', 'ods', 'csv', 'tsv'], audio: ['mp3', 'wav', 'ogg', 'opus', 'oga', 'flac', 'm4a', 'aac', 'aiff', 'aif'], video: ['mp4', 'mov', 'webm', 'mkv', 'm4v', 'ogv'], gedcom: ['ged']};
    const canRead = name => { const e = extOf(name), k = kindOf(name); return !!(READS[k] || []).includes(e); };
    const formatsFor = (kind, caps = {}) => (OUT[kind] || []).map(f => ({...f, off: f.needs && !capOk(f.needs, caps) ? whyOff(f.needs, caps) : ''}));
    function capOk(need, c) {
        if (need === 'avif') return c.avif !== false;
        if (need === 'opus') return c.opus !== false;
        if (need === 'vp') return c.vp9 !== false || c.vp8 === true;
        if (need === 'av1') return c.av1 === true;
        if (need === 'h264') return !!(c.avc || c.ffmpeg);
        return true;
    }
    function whyOff(need, c) {
        if (need === 'avif') return t('Ton navigateur ne sait pas écrire l’AVIF : WebP à la place.');
        if (need === 'opus') return t('Cet ordinateur ne sait pas écrire l’Opus : MP3 à la place.');
        if (need === 'vp') return t('Cet ordinateur ne sait pas fabriquer de WebM.');
        if (need === 'av1') return t('Cet ordinateur ne sait pas encore fabriquer d’AV1 : choisis le VP9.');
        if (need === 'h264') return c.ffmpegChecked && !c.electron ? t('MP4 : ce navigateur ne sait pas le fabriquer. Dans l’application de bureau, avec FFmpeg installé, c’est possible.') : c.ffmpegChecked ? t('MP4 : il faut FFmpeg (libre et gratuit) sur cet ordinateur. Voir comment l’installer.') : t('MP4 : on regarde si l’ordinateur sait le faire…');
        return '';
    }
    /** la ligne « ✓ … · ✗ … » d'un format */
    const proCon = f => `✓ ${t(f.pro)} · ✗ ${t(f.con)}`;

    /* ═════ Que veux-tu ? Pour quoi faire ? ═════ */
    const MODES = [['light', '🪶', 'Plus léger'], ['format', '🔁', 'Autre format'], ['cut', '✂️', 'Couper / recadrer']];
    const GOALS = [['mail', '📧', 'Envoyer par mail', 'moins de 20 Mo'], ['msg', '💬', 'Message / téléphone', 'petit'], ['quality', '🗄', 'Garder en bonne qualité', 'sans perte visible'], ['size', '🎯', 'Un poids précis…', '']];
    const MAIL_MB = 20, MSG_MB = 4;
    const MODES_FOR = {image: ['light', 'format', 'cut'], pdf: ['light', 'format'], doc: ['format'], sheet: ['format'], audio: ['light', 'format', 'cut'], video: ['light', 'format', 'cut'], gedcom: ['format'], other: []};

    /* ═════ ⚙️ Réglages avancés (fermés au départ) ═════ */
    // {k, label, help, type: select|range|check|number|text|info, choices: [[valeur, nom, ✓/✗]], def, min, max, step, unit}
    const S = (k, label, help, type, extra = {}) => ({k, label, help, type, ...extra});
    const ADV = {
        image: [
            S('maxSide', 'Plus grand côté', 'Réduire la taille en pixels : le moyen le plus sûr d’alléger une photo.', 'select', {choices: [[0, 'Comme l’original'], [4000, '4 000 px (impression A3)'], [2400, '2 400 px (impression A4)'], [2000, '2 000 px (écran, mail)'], [1600, '1 600 px (site)'], [1280, '1 280 px (message)'], [800, '800 px (vignette)']], def: 0}),
            S('q', 'Qualité', '100 : le plus fidèle, le plus lourd. 80 : la différence ne se voit presque pas. En dessous de 60, des taches apparaissent.', 'range', {min: 30, max: 100, step: 1, def: 85, unit: '%'}),
            S('maxKb', 'Poids au plus', '0 : pas de limite. Sinon la qualité baisse, puis la taille, jusqu’à tenir.', 'number', {min: 0, max: 50000, step: 10, def: 0, unit: 'Ko'}),
            S('dpi', 'Points par pouce (DPI)', 'Écrit dans le fichier pour l’imprimeur : ne change pas les pixels. 300 pour une belle impression.', 'select', {choices: [[0, 'Ne pas changer'], [72, '72 (écran)'], [150, '150 (impression courante)'], [300, '300 (belle impression)'], [600, '600 (archives)']], def: 0}),
            S('meta', 'Informations du fichier (Exif, GPS…)', 'L’appareil, la date de prise, la position GPS : à garder pour soi, à effacer avant de partager.', 'select', {choices: [['keep', 'Garder (JPG vers JPG)', '✓ la date de prise reste · ✗ la position GPS aussi'], ['strip', 'Effacer', '✓ rien de privé ne part · ✗ la date de prise est perdue']], def: 'keep'}),
            S('lossless', 'WebP sans perte', 'Pour un WebP : qualité maximale (presque sans perte), comme un PNG mais plus léger.', 'check', {def: false}),
            S('chroma', 'Sous-échantillonnage des couleurs', 'Le navigateur le choisit seul (4:2:0, invisible sur une photo). Pour 4:4:4 (textes en couleur, dessins), choisis PNG ou WebP sans perte.', 'info'),
            S('profile', 'Profil de couleur', 'L’image est toujours ramenée en sRGB, le profil que tous les écrans et imprimeurs comprennent.', 'info'),
            S('progressive', 'JPEG progressif', 'Le navigateur n’écrit que des JPEG « de base » (lus partout). Le progressif n’apporte presque rien aujourd’hui.', 'info'),
        ],
        audio: [
            S('codec', 'Format', 'Le format du son (voir la ligne sous chaque choix).', 'format'),
            S('kbps', 'Débit', 'Plus le débit est haut, plus c’est fidèle et lourd. Voix : 48 à 64 kb/s suffisent. Musique : 160 à 256 kb/s.', 'select', {choices: [[32, '32 kb/s (voix, très léger)'], [48, '48 kb/s (voix)'], [64, '64 kb/s (voix claire)'], [96, '96 kb/s'], [128, '128 kb/s (musique correcte)'], [160, '160 kb/s'], [192, '192 kb/s (bonne musique)'], [256, '256 kb/s'], [320, '320 kb/s (maximum MP3)']], def: 128}),
            S('vbr', 'Débit variable (VBR)', 'Opus : toujours variable (plus de bits là où il y en a besoin). MP3 : débit constant (CBR) ici, le plus sûr pour les vieux lecteurs.', 'info'),
            S('rate', 'Échantillonnage', '44,1 kHz : le CD. 48 kHz : la vidéo. 22 ou 16 kHz : une voix, deux à trois fois plus léger en WAV / FLAC.', 'select', {choices: [[0, 'Comme l’original'], [48000, '48 kHz'], [44100, '44,1 kHz (CD)'], [32000, '32 kHz'], [22050, '22 kHz (voix)'], [16000, '16 kHz (voix, téléphone)']], def: 0}),
            S('bits', 'Profondeur (WAV)', '16 bits : le CD, suffisant pour écouter. 24 bits : pour retravailler le son. 32 bits flottants : studio.', 'select', {choices: [[16, '16 bits'], [24, '24 bits'], [32, '32 bits flottants']], def: 16}),
            S('channels', 'Canaux', 'Mono : une voix, deux fois plus léger. Stéréo : la musique, la place des sons.', 'select', {choices: [[0, 'Comme l’original'], [1, 'Mono'], [2, 'Stéréo']], def: 0}),
            S('normalize', 'Normaliser le volume', 'Monte le son au plus fort sans saturer : un enregistrement trop faible devient audible.', 'check', {def: false}),
            S('title', 'Titre (étiquette)', 'Écrit dans le fichier : les lecteurs l’affichent à la place du nom.', 'text', {def: ''}),
            S('artist', 'Artiste / auteur', 'Écrit dans le fichier, avec le titre.', 'text', {def: ''}),
        ],
        video: [
            S('codec', 'Format', 'Le format de la vidéo (voir la ligne sous chaque choix).', 'format'),
            S('height', 'Taille', 'La hauteur de l’image. 720p suffit pour un ordinateur ; 480p pour un téléphone.', 'select', {choices: [[0, 'Comme l’original'], [1080, '1080p (télé)'], [720, '720p'], [480, '480p (téléphone)'], [360, '360p (très léger)']], def: 0}),
            S('fps', 'Images par seconde', '25 ou 30 : un film normal. 15 : plus léger, un peu saccadé pour ce qui bouge vite.', 'select', {choices: [[0, 'Comme l’original (30 au plus)'], [30, '30'], [25, '25'], [24, '24 (cinéma)'], [15, '15 (léger)'], [10, '10 (GIF)']], def: 0}),
            S('quality', 'Qualité', '1 : très léger, flou. 10 : très fidèle, lourd. 5 convient presque toujours.', 'range', {min: 1, max: 10, step: 1, def: 5}),
            S('vkbps', 'Débit vidéo', '0 : réglé par la qualité. Sinon un débit fixe (kb/s) : 1 000 pour du 480p, 2 500 pour du 720p, 5 000 pour du 1080p.', 'number', {min: 0, max: 50000, step: 100, def: 0, unit: 'kb/s'}),
            S('keyint', 'Image clé toutes les', 'Plus souvent : on avance plus vite dans la vidéo, un peu plus lourd.', 'select', {choices: [[1, '1 s'], [2, '2 s'], [5, '5 s'], [10, '10 s']], def: 2}),
            S('akbps', 'Son', 'Le débit du son. « Sans son » le retire.', 'select', {choices: [[0, 'Sans son'], [48, '48 kb/s (voix)'], [96, '96 kb/s'], [128, '128 kb/s'], [192, '192 kb/s']], def: 128}),
            S('start', 'Début', 'Couper le début : en secondes (ex. 12,5).', 'number', {min: 0, max: 86400, step: 0.1, def: 0, unit: 's'}),
            S('end', 'Fin', 'Couper la fin : en secondes (0 = jusqu’au bout).', 'number', {min: 0, max: 86400, step: 0.1, def: 0, unit: 's'}),
            S('crop', 'Recadrer', 'Garder seulement le milieu de l’image, à ce format.', 'select', {choices: [['', 'Ne pas recadrer'], ['16:9', '16:9'], ['4:3', '4:3'], ['1:1', 'Carré'], ['9:16', 'Vertical 9:16']], def: ''}),
        ],
        pdf: [
            S('dpi', 'Netteté des pages', 'En points par pouce : 96 pour l’écran, 150 pour lire et imprimer, 200 à 300 pour les archives.', 'select', {choices: [[72, '72 (très léger)'], [96, '96 (écran)'], [120, '120'], [150, '150 (impression)'], [200, '200'], [300, '300 (archives)']], def: 150}),
            S('q', 'Qualité des images', 'JPEG des pages : 60 très léger, 85 très propre.', 'range', {min: 30, max: 95, step: 1, def: 75, unit: '%'}),
            S('gray', 'En noir et blanc', 'Les pages en gris : souvent deux fois plus léger pour un acte ou une lettre.', 'check', {def: false}),
            S('pdfa', 'PDF/A (archivage)', 'Le PDF fait pour durer (norme ISO) : profil de couleur et informations dans le fichier.', 'check', {def: false}),
            S('ocr', 'Lire les pages scannées (OCR)', 'Pour « Texte » : une page sans texte est lue automatiquement (lecteur livré avec l’app, en français : rien n’est téléchargé).', 'check', {def: true}),
        ],
    };
    const advFor = kind => ADV[kind] || [];
    function cleanAdv(kind, a = {}) {
        a = a && typeof a === 'object' ? a : {};
        const out = {};
        for (const s of advFor(kind)) {
            if (s.type === 'info') continue;
            const v = a[s.k];
            if (s.type === 'format') { out.codec = typeof v === 'string' && /^[a-z0-9-]{2,12}$/.test(v) ? v : ''; continue; }
            if (s.type === 'check') out[s.k] = v === undefined ? s.def : !!v;
            else if (s.type === 'text') out[s.k] = String(v == null ? s.def : v).replace(/[\u0000-\u001f\u007f]/g, '').slice(0, 120);
            else if (s.type === 'select') { const vals = s.choices.map(c => c[0]); const n = typeof vals[0] === 'number' ? Number(v) : v; out[s.k] = vals.includes(n) ? n : s.def; }
            else out[s.k] = clamp(v, s.min, s.max, s.def);
        }
        return out;
    }

    /* ═════ Les réglages tout faits ═════ */
    /**
     * settings(kind, {mode, goal, sizeKb, out, adv, info: {bytes, w, h, dur, pages, ext}, caps})
     *   → {kind, mode, out (id du catalogue), ext, ...paramètres}  — le « ⚙️ avancé » choisi passe par-dessus le but
     */
    function settings(kind, o = {}) {
        const info = o.info || {}, caps = o.caps || {}, goal = oneOf(o.goal, GOALS.map(g => g[0]), 'mail');
        const modes = MODES_FOR[kind] || [], mode = oneOf(o.mode, modes, modes[0] || 'format');
        const adv = cleanAdv(kind, o.adv), advOn = !!o.advOpen;
        const target = goal === 'mail' ? MAIL_MB * 1024 : goal === 'msg' ? MSG_MB * 1024 : goal === 'size' ? clamp(o.sizeKb, 10, 4e6, 1024) : 0; // Ko
        const outs = formatsFor(kind, caps).filter(f => !f.off), INSTEAD = {avif: 'webp', ogg: 'mp3', 'webm-av1': 'webm'}; // ce qu'on prend quand l'ordinateur ne sait pas (le message le dit)
        const firstOk = id => (outs.find(f => f.id === id) ? id : outs.find(f => f.id === INSTEAD[id])?.id || outs[0]?.id || '');
        const pick = (want, ...alts) => [want, ...alts].find(id => outs.some(f => f.id === id)) || outs[0]?.id || '';
        let s = {kind, mode, goal, targetKb: target};
        if (kind === 'image') {
            const e0 = (info.ext || '').replace('jpeg', 'jpg');
            const keepable = ['jpg', 'png', 'webp', 'avif'].includes(e0) ? e0 : 'jpg';
            let out = mode === 'format' ? firstOk(o.out || (e0 === 'png' ? 'jpg' : 'png')) : (goal === 'quality' ? keepable : (e0 === 'png' && goal !== 'msg' ? 'jpg' : keepable === 'png' ? 'jpg' : keepable));
            if (mode === 'light' && goal === 'msg' && caps.webp !== false && e0 !== 'jpg') out = 'webp';
            const side = {mail: 2000, msg: 1280, quality: 0, size: 0}[goal];
            s = {...s, out, maxSide: mode === 'format' ? 0 : side, q: {mail: 82, msg: 72, quality: 92, size: 85}[goal], maxKb: mode === 'format' ? 0 : goal === 'quality' ? 0 : target, dpi: 0, meta: goal === 'quality' ? 'keep' : 'strip', lossless: false, crop: o.crop || null};
            if (mode === 'cut') s = {...s, out: keepable, maxSide: 0, maxKb: 0, q: 92, meta: 'keep'};
            if (advOn) { s = {...s, ...adv}; if (adv.codec) s.out = firstOk(adv.codec); }
        } else if (kind === 'audio') {
            const dur = Math.max(1, Number(info.dur) || 60), voice = !(Number(info.channels) > 1) || dur > 600;
            let out = mode === 'format' ? firstOk(o.out || 'mp3') : goal === 'quality' ? 'flac' : goal === 'msg' ? pick('ogg', 'mp3') : 'mp3';
            const fit = kb => { const k = Math.floor(kb * 8 * 1024 / 1000 / dur * 0.96); return [320, 256, 192, 160, 128, 96, 64, 48, 32].find(x => x <= k) || 32; };
            let kbps = goal === 'quality' ? 256 : goal === 'msg' ? (out === 'ogg' ? 32 : 48) : voice ? 64 : 128;
            if (mode !== 'format' && target && ['mp3', 'ogg'].includes(out)) kbps = Math.min(kbps === 32 ? 32 : 192, fit(target));
            if (mode === 'format') kbps = out === 'ogg' ? 96 : 192;
            s = {...s, out, kbps, rate: 0, bits: 16, channels: goal === 'msg' && voice ? 1 : 0, normalize: false, title: '', artist: '', start: 0, end: 0, voice};
            if (mode === 'cut') s = {...s, out: pick(info.ext === 'mp3' ? 'mp3' : 'flac', 'mp3'), kbps: 192, start: clamp(o.start, 0, 86400, 0), end: clamp(o.end, 0, 86400, 0)};
            if (advOn) { s = {...s, ...adv}; if (adv.codec) s.out = firstOk(adv.codec); }
            if (out === 'mp3') s.kbps = Math.min(320, s.kbps);
        } else if (kind === 'video') {
            const dur = Math.max(1, Number(info.dur) || 30), h0 = Number(info.h) || 720;
            let out = mode === 'format' ? firstOk(o.out || 'webm') : pick('webm', 'mp4');
            const height = {mail: Math.min(h0, 720), msg: Math.min(h0, 480), quality: Math.min(h0, 1080), size: Math.min(h0, 720)}[goal];
            let akbps = goal === 'msg' ? 48 : 128;
            let vkbps = 0;
            if (mode !== 'format' && target) vkbps = Math.max(150, Math.floor((target * 8 * 1024 / 1000) / dur * 0.92 - akbps));
            if (mode !== 'format' && goal === 'quality') vkbps = 0;
            s = {...s, out, height: mode === 'format' ? 0 : height, fps: goal === 'msg' ? 25 : 0, quality: goal === 'quality' ? 8 : goal === 'msg' ? 4 : 5, vkbps, keyint: 2, akbps, start: 0, end: 0, crop: ''};
            if (['gif', 'webp-anim', 'apng'].includes(out)) s = {...s, height: Math.min(h0, 360), fps: 10, akbps: 0};
            if (mode === 'cut') s = {...s, out: pick('webm', 'mp4'), height: 0, vkbps: 0, quality: 7, start: clamp(o.start, 0, 86400, 0), end: clamp(o.end, 0, 86400, 0), crop: o.crop || ''};
            if (advOn) { s = {...s, ...adv}; if (adv.codec) s.out = firstOk(adv.codec); }
        } else if (kind === 'pdf') {
            const out = mode === 'format' ? firstOk(o.out || 'pdf-light') : 'pdf-light';
            s = {...s, out, dpi: {mail: 120, msg: 96, quality: 200, size: 120}[goal], q: {mail: 70, msg: 55, quality: 85, size: 72}[goal], gray: false, pdfa: false, ocr: true, maxKb: mode === 'light' && goal !== 'quality' ? target : 0};
            if (advOn) s = {...s, ...adv};
            if (s.pdfa && s.out === 'pdf-light') s.out = 'pdf-a';
        } else if (kind === 'doc' || kind === 'sheet') {
            s = {...s, mode: 'format', out: firstOk(o.out || (kind === 'doc' ? 'docx' : 'xlsx'))};
        } else if (kind === 'gedcom') {
            s = {...s, mode: 'format', out: firstOk(o.out || 'ged7')};
        }
        const f = (OUT[kind] || []).find(x => x.id === s.out);
        s.ext = f ? f.ext : (info.ext || '');
        return s;
    }

    /* ═════ Avant → après (environ) ═════ */
    const BPP = {jpg: q => 0.04 + 1.6 * Math.pow(q / 100, 4), webp: q => 0.03 + 1.1 * Math.pow(q / 100, 4), avif: q => 0.02 + 0.7 * Math.pow(q / 100, 4), png: () => 1.6, tiff: () => 3.05, gif: () => 0.6, pdf: q => 0.05 + 1.6 * Math.pow(q / 100, 4)};
    /** estimate(kind, s, info) → {bytes, w, h, fmt, detail} */
    function estimate(kind, s, info = {}) {
        const bytes0 = Number(info.bytes) || 0;
        if (kind === 'image') {
            let w = Number(info.w) || 0, h = Number(info.h) || 0;
            if (s.crop?.w && s.crop?.h) { w = Math.round(s.crop.w); h = Math.round(s.crop.h); }
            if (s.maxSide && Math.max(w, h) > s.maxSide) { const k = s.maxSide / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
            const q = s.lossless ? 100 : s.q;
            let b = w && h ? Math.round(w * h * (BPP[s.out] || BPP.jpg)(q)) : bytes0;
            // une photo déjà compressée (JPG, WebP, AVIF) : on part de son poids à elle, pas d'une photo « moyenne »
            const w0 = Number(info.w) || 0, h0 = Number(info.h) || 0, e0 = String(info.ext || '').replace('jpeg', 'jpg');
            if (bytes0 && w0 && h0 && ['jpg', 'webp', 'avif'].includes(e0) && ['jpg', 'webp', 'avif'].includes(s.out) && !s.lossless) {
                const fromSrc = Math.round(bytes0 / (w0 * h0) * (BPP[s.out](q) / BPP.jpg(90)) * w * h);
                b = Math.min(b, Math.max(fromSrc, 1024));
                if (s.mode === 'light' && s.out === e0 && w * h >= w0 * h0) b = Math.min(b, bytes0); // jamais plus lourd : l'original est gardé (app-convertir.js)
            }
            if (s.out === 'png' && info.ext === 'png' && !s.maxSide) b = bytes0;
            if (s.maxKb && b > s.maxKb * 1024) b = s.maxKb * 1024;
            return {bytes: b, w, h, fmt: (s.ext || '').toUpperCase(), detail: w && h ? `${w} × ${h} px` : ''};
        }
        if (kind === 'audio') {
            const dur = Math.max(0, (s.end || Number(info.dur) || 0) - (s.start || 0)), ch = s.channels || Number(info.channels) || 2, sr = s.rate || Number(info.rate) || 44100;
            const pcm = dur * sr * ch * (s.out === 'wav' ? s.bits / 8 : 2);
            const b = s.out === 'wav' || s.out === 'aiff' ? pcm : s.out === 'flac' ? pcm * 0.55 : dur * s.kbps * 1000 / 8;
            const detail = ['wav', 'aiff', 'flac'].includes(s.out) ? `${Math.round(sr / 100) / 10} kHz · ${ch === 1 ? t('mono') : t('stéréo')}` : `${s.kbps} kb/s${s.voice && s.kbps <= 64 ? ` · ${t('voix')}` : ''}`;
            return {bytes: Math.round(b), fmt: (OUT.audio.find(f => f.id === s.out)?.label || s.out).replace(/ \(.*$/, ''), detail};
        }
        if (kind === 'video') {
            const dur = Math.max(0, (s.end || Number(info.dur) || 0) - (s.start || 0)), h0 = Number(info.h) || 720, w0 = Number(info.w) || Math.round(h0 * 16 / 9);
            const h = s.height && s.height < h0 ? s.height : h0, w = Math.round(w0 * h / h0), fps = s.fps || Math.min(30, Number(info.fps) || 30);
            const out = OUT.video.find(f => f.id === s.out);
            if (['mp3', 'ogg', 'wav', 'flac'].includes(s.out)) return {...estimate('audio', {...s, kbps: s.out === 'ogg' ? 96 : 192, bits: 16, channels: 2, rate: 48000}, {dur}), fmt: out.label};
            if (s.out === 'gif') return {bytes: Math.round(w * h * fps * Math.min(dur, 60) * 0.35), w, h, fmt: 'GIF', detail: `${w} × ${h} · ${fps} ${t('images/s')}`};
            if (s.out === 'webp-anim') return {bytes: Math.round(w * h * fps * Math.min(dur, 60) * 0.12), w, h, fmt: 'WebP', detail: `${w} × ${h} · ${fps} ${t('images/s')}`};
            if (s.out === 'apng') return {bytes: Math.round(w * h * fps * Math.min(dur, 60) * 0.9), w, h, fmt: 'APNG', detail: `${w} × ${h} · ${fps} ${t('images/s')}`};
            if (s.out === 'png-zip') return {bytes: Math.round(w * h * 1.6 * Math.max(1, dur)), w, h, fmt: 'ZIP', detail: `${Math.max(1, Math.round(dur))} PNG`};
            const vk = s.vkbps || videoKbps(w, h, fps, s.quality, s.out);
            return {bytes: Math.round(dur * (vk + (s.akbps || 0)) * 1000 / 8), w, h, fmt: out ? out.label : s.out, detail: `${h}p · ${Math.round(vk)} kb/s`};
        }
        if (kind === 'pdf') {
            const pages = Math.max(1, Number(info.pages) || 1), px = (8.27 * s.dpi) * (11.69 * s.dpi);
            if (s.out === 'pdf-txt') return {bytes: pages * 2500, fmt: 'TXT', detail: t('{n} pages', {n: pages})};
            if (s.out === 'pdf-png') return {bytes: Math.round(pages * px * (s.gray ? 0.5 : 1.3)), fmt: 'PNG', detail: t('{n} pages', {n: pages})};
            const b = Math.round(pages * px * BPP.pdf(s.q) * (s.gray ? 0.55 : 1) * 0.6);
            const capped = s.maxKb && b > s.maxKb * 1024 ? s.maxKb * 1024 : b;
            return {bytes: s.out === 'pdf-light' && bytes0 && capped > bytes0 ? bytes0 : capped, fmt: s.out === 'pdf-a' ? 'PDF/A' : s.out === 'pdf-jpg' ? 'JPG' : 'PDF', detail: `${s.dpi} dpi`};
        }
        if (kind === 'doc' || kind === 'sheet') {
            const k = {txt: 0.3, md: 0.35, csv: 0.4, tsv: 0.4, html: 1.2, rtf: 2, docx: 1, odt: 0.9, xlsx: 1, ods: 0.9, pdf: 1.5}[s.out] || 1;
            return {bytes: Math.round(bytes0 * k), fmt: (s.ext || '').toUpperCase(), detail: ''};
        }
        if (kind === 'gedcom') return {bytes: Math.round(bytes0 * (s.out === 'csv' ? 0.25 : s.out === 'xlsx' ? 0.2 : 1)), fmt: s.out === 'ged7' ? 'GEDCOM 7' : s.out === 'ged551' ? 'GEDCOM 5.5.1' : (s.ext || '').toUpperCase(), detail: ''};
        return {bytes: bytes0, fmt: '', detail: ''};
    }
    /** le débit vidéo (kb/s) pour une qualité de 1 à 10 */
    function videoKbps(w, h, fps, quality = 5, out = 'webm') {
        const bppf = 0.025 + (clamp(quality, 1, 10, 5) - 1) * 0.012; // bits par pixel et par image
        const k = out === 'mp4' ? 1.25 : out === 'webm-av1' ? 0.7 : 1;
        return Math.max(100, Math.round(w * h * fps * bppf * k / 1000));
    }
    const sizeText = b => { b = Number(b) || 0; return b < 1024 ? `${b} o` : b < 1048576 ? `${Math.max(1, Math.round(b / 1024)).toLocaleString('fr-FR')} Ko` : `${(b / 1048576).toFixed(b < 10485760 ? 1 : 0).replace('.', ',')} Mo`; };
    /** la petite aide sous l'estimation */
    function hint(kind, s) {
        if (kind === 'audio' && ['mp3', 'ogg'].includes(s.out) && s.kbps <= 64) return t('Pour une voix, {k} kb/s reste très clair. Pour de la musique, choisis « Garder en bonne qualité ».', {k: s.kbps});
        if (kind === 'image' && s.meta === 'strip') return t('La position GPS et l’appareil photo sont effacés de la copie : rien de privé ne part.');
        if (kind === 'video' && s.out === 'gif') return t('Un GIF n’a pas de son et devient lourd au-delà de 15 secondes : choisis « Couper » pour n’en garder qu’un passage.');
        if (kind === 'pdf' && ['pdf-light', 'pdf-a'].includes(s.out)) return t('Les pages deviennent des images : le texte ne se sélectionne plus. Garde l’original pour chercher dedans.');
        if (kind === 'video' && s.out === 'mp4') return t('MP4 (H.264) : fabriqué par l’ordinateur s’il sait le faire, sinon par FFmpeg s’il est installé.');
        return '';
    }

    /* ═════ La recette pour « ⚙️ Traitements par lot » (le même moteur) ═════ */
    /** recipeFor(kind, s) → recette LCNDA_BATCH (cleanRecipe), ou null si la conversion n'est pas une affaire du lot */
    function recipeFor(kind, s, out = 'zip') {
        const b = B(); if (!b) return null;
        const cards = [];
        if (kind === 'image') {
            if (s.crop && s.crop.ratio) cards.push({type: 'crop', p: {ratio: s.crop.ratio, rotate: s.crop.rotate || 0, flipH: !!s.crop.flipH}});
            if (s.maxSide) cards.push({type: 'resize', p: {by: 'long', long: s.maxSide, noUp: true}});
            if (['jpg', 'png', 'webp', 'avif', 'tiff'].includes(s.out)) cards.push({type: 'format', p: {image: s.out}});
            cards.push({type: 'quality', p: {q: s.lossless ? 100 : s.q, maxKb: s.maxKb || 0}});
            if (s.meta === 'strip') cards.push({type: 'strip'});
            if (s.out === 'pdf') cards.push({type: 'pdf', p: {name: 'Images', page: 'a4', margin: 10}});
        } else if (kind === 'doc' && ['docx', 'odt', 'rtf', 'md', 'html', 'txt'].includes(s.out)) cards.push({type: 'format', p: {doc: s.out}});
        else if (kind === 'sheet' && ['xlsx', 'ods', 'csv'].includes(s.out)) cards.push({type: 'format', p: {sheet: s.out}});
        else if (kind === 'audio' && ['mp3', 'wav', 'flac', 'ogg', 'aiff'].includes(s.out)) {
            cards.push({type: 'format', p: {audio: s.out}});
            if (s.normalize) cards.push({type: 'sound', p: {normalize: true, peak: -1}});
        } else return null;
        return b.cleanRecipe({out, cards});
    }
    /** les sortes que « ⚙️ Traitements par lot » sait faire (sinon : nos propres chemins, dans app-convertir.js) */
    const batchPath = (kind, s) => (kind === 'image' && ['jpg', 'png', 'webp', 'avif', 'tiff'].includes(s.out) && !s.dpi && !(s.meta === 'keep' && s.out === 'jpg'))
        || (kind === 'doc' && s.out !== 'pdf') || (kind === 'sheet' && ['xlsx', 'ods', 'csv'].includes(s.out))
        || (kind === 'audio' && ['mp3', 'wav', 'flac'].includes(s.out) && !s.rate && !s.channels && s.bits === 16 && !s.start && !s.end && !s.title && !s.artist && s.kbps === 192);

    /* ═════ Fabriques d'octets ═════ */
    const u8 = b => (b instanceof Uint8Array ? b : new Uint8Array(b));
    const cat = parts => { const n = parts.reduce((s, p) => s + p.length, 0), o = new Uint8Array(n); let k = 0; parts.forEach(p => { o.set(p, k); k += p.length; }); return o; };
    const CRC = (() => { const tb = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; tb[n] = c >>> 0; } return tb; })();
    const crc32 = (d, c = 0xffffffff) => { for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8); return c; };
    const be32 = v => [(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255], be16 = v => [(v >> 8) & 255, v & 255];
    const le32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255], le24 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255];
    function pngChunks(png) {
        const p = u8(png), out = []; let i = 8;
        while (i + 12 <= p.length) { const len = ((p[i] << 24) >>> 0) + (p[i + 1] << 16) + (p[i + 2] << 8) + p[i + 3], type = ascii(p, i + 4, 4); out.push({type, data: p.subarray(i + 8, i + 8 + len)}); i += 12 + len; if (type === 'IEND') break; }
        return out;
    }
    const chunk = (type, data) => { const td = cat([Uint8Array.from([...type].map(c => c.charCodeAt(0))), u8(data)]); return cat([Uint8Array.from(be32(data.length)), td, Uint8Array.from(be32((crc32(td) ^ 0xffffffff) >>> 0))]); };
    /** APNG : des PNG de même taille → un PNG animé (délai en ms, boucle sans fin) */
    function apng(pngs, delayMs = 100) {
        if (!pngs.length) throw new Error('aucune image');
        const first = pngChunks(pngs[0]), ihdr = first.find(c => c.type === 'IHDR').data, w = (ihdr[0] << 24 | ihdr[1] << 16 | ihdr[2] << 8 | ihdr[3]) >>> 0, h = (ihdr[4] << 24 | ihdr[5] << 16 | ihdr[6] << 8 | ihdr[7]) >>> 0;
        const parts = [Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('acTL', Uint8Array.from([...be32(pngs.length), ...be32(0)]))];
        const d = Math.max(1, Math.round(delayMs)); let seq = 0;
        pngs.forEach((png, k) => {
            const cs = pngChunks(png);
            parts.push(chunk('fcTL', Uint8Array.from([...be32(seq++), ...be32(w), ...be32(h), ...be32(0), ...be32(0), ...be16(d), ...be16(1000), 0, 0])));
            cs.filter(c => c.type === 'IDAT').forEach(c => parts.push(k === 0 ? chunk('IDAT', c.data) : chunk('fdAT', cat([Uint8Array.from(be32(seq++)), c.data]))));
        });
        parts.push(chunk('IEND', new Uint8Array(0)));
        return cat(parts);
    }
    /** WebP animé : des WebP fixes de même taille (VP8 ou VP8L) → un WebP animé (ANIM / ANMF), boucle sans fin */
    function webpAnim(webps, w, h, delayMs = 100) {
        const fr = webps.map(x => { const b = u8(x); if (ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') throw new Error('pas un WebP'); let i = 12; const keep = []; while (i + 8 <= b.length) { const id = ascii(b, i, 4), len = b[i + 4] | b[i + 5] << 8 | b[i + 6] << 16 | b[i + 7] << 24; if (id === 'VP8 ' || id === 'VP8L' || id === 'ALPH') keep.push(b.subarray(i, i + 8 + len + (len & 1))); i += 8 + len + (len & 1); } return cat(keep); });
        const ch = (id, data) => cat([Uint8Array.from([...id].map(c => c.charCodeAt(0))), Uint8Array.from(le32(data.length)), data, data.length & 1 ? new Uint8Array(1) : new Uint8Array(0)]);
        const vp8x = ch('VP8X', Uint8Array.from([0x12, 0, 0, 0, ...le24(w - 1), ...le24(h - 1)])); // animation + alpha
        const anim = ch('ANIM', Uint8Array.from([0, 0, 0, 0, 0, 0]));
        const d = Math.max(1, Math.round(delayMs));
        const frames = fr.map(f => ch('ANMF', cat([Uint8Array.from([0, 0, 0, 0, 0, 0, ...le24(w - 1), ...le24(h - 1), ...le24(d), 0]), f])));
        const body = cat([Uint8Array.from([...'WEBP'].map(c => c.charCodeAt(0))), vp8x, anim, ...frames]);
        return cat([Uint8Array.from([...'RIFF'].map(c => c.charCodeAt(0))), Uint8Array.from(le32(body.length)), body]);
    }
    /** JPEG : les points par pouce écrits dans l'en-tête JFIF (ajouté s'il manque) */
    function jpegDpi(jpg, dpi) {
        const b = u8(jpg).slice(); if (b[0] !== 0xff || b[1] !== 0xd8) return b;
        if (b[2] === 0xff && b[3] === 0xe0 && ascii(b, 6, 5) === 'JFIF\0') { b[13] = 1; b[14] = (dpi >> 8) & 255; b[15] = dpi & 255; b[16] = (dpi >> 8) & 255; b[17] = dpi & 255; return b; }
        const app0 = Uint8Array.from([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, ...be16(dpi), ...be16(dpi), 0, 0]);
        return cat([b.subarray(0, 2), app0, b.subarray(2)]);
    }
    /** PNG : les points par pouce (pHYs, en points par mètre), avant le premier IDAT */
    function pngDpi(png, dpi) {
        const p = u8(png), ppm = Math.round(dpi / 0.0254), parts = [p.subarray(0, 8)]; let i = 8, done = false;
        while (i + 12 <= p.length) { const len = ((p[i] << 24) >>> 0) + (p[i + 1] << 16) + (p[i + 2] << 8) + p[i + 3], type = ascii(p, i + 4, 4);
            if (type === 'pHYs') { i += 12 + len; continue; }
            if (type === 'IDAT' && !done) { parts.push(chunk('pHYs', Uint8Array.from([...be32(ppm), ...be32(ppm), 1]))); done = true; }
            parts.push(p.subarray(i, i + 12 + len)); i += 12 + len; if (type === 'IEND') break; }
        return cat(parts);
    }
    /** les points par pouce lus dans un JPEG (JFIF) ou un PNG (pHYs) ; 0 si rien */
    function readDpi(bytes) {
        const b = u8(bytes);
        if (b[0] === 0xff && b[1] === 0xd8 && b[3] === 0xe0 && ascii(b, 6, 5) === 'JFIF\0' && b[13] === 1) return (b[14] << 8) | b[15];
        if (b[0] === 0x89) { const c = pngChunks(b).find(x => x.type === 'pHYs'); if (c && c.data[8] === 1) return Math.round((((c.data[0] << 24) >>> 0) + (c.data[1] << 16) + (c.data[2] << 8) + c.data[3]) * 0.0254); }
        return 0;
    }
    /** JPEG → JPEG : les segments Exif / XMP de l'original recopiés dans le nouveau (« Garder les informations ») ; l'orientation remise à 1 */
    function jpegCopyExif(src, dst) {
        const s = u8(src), d = u8(dst); if (s[0] !== 0xff || s[1] !== 0xd8 || d[0] !== 0xff || d[1] !== 0xd8) return d;
        const keep = []; let i = 2;
        while (i + 4 <= s.length && s[i] === 0xff) { const m = s[i + 1]; if (m === 0xda || m === 0xd9) break; const len = (s[i + 2] << 8) | s[i + 3]; if (m === 0xe1) keep.push(s.slice(i, i + 2 + len)); i += 2 + len; }
        if (!keep.length) return d;
        // orientation → 1 (l'image est déjà tournée par le navigateur)
        keep.forEach(seg => { if (ascii(seg, 4, 4) !== 'Exif') return; const tt = 10, le = seg[tt] === 0x49; const r16 = o => (le ? seg[o] | seg[o + 1] << 8 : seg[o] << 8 | seg[o + 1]), r32 = o => (le ? (seg[o] | seg[o + 1] << 8 | seg[o + 2] << 16) + seg[o + 3] * 16777216 : seg[o] * 16777216 + (seg[o + 1] << 16 | seg[o + 2] << 8 | seg[o + 3]));
            try { const ifd = tt + r32(tt + 4), n = r16(ifd); for (let k = 0; k < n && k < 400; k++) { const e = ifd + 2 + k * 12; if (e + 12 > seg.length) break; if (r16(e) === 0x0112) { if (le) { seg[e + 8] = 1; seg[e + 9] = 0; } else { seg[e + 8] = 0; seg[e + 9] = 1; } } } } catch (_) {} });
        let j = 2; while (j + 4 <= d.length && d[j] === 0xff && d[j + 1] === 0xe0) j += 2 + ((d[j + 2] << 8) | d[j + 3]); // après JFIF
        return cat([d.subarray(0, j), ...keep, d.subarray(j)]);
    }
    /** WAV : 16 ou 24 bits entiers, 32 bits flottants. chans : [Float32Array…] */
    function wav(chans, rate, bits = 16) {
        const ch = chans.length, len = chans[0]?.length || 0, bps = bits / 8, fmt = bits === 32 ? 3 : 1, data = len * ch * bps;
        const out = new DataView(new ArrayBuffer(44 + data)), w = (o, s) => [...s].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
        w(0, 'RIFF'); out.setUint32(4, 36 + data, true); w(8, 'WAVE'); w(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, fmt, true); out.setUint16(22, ch, true);
        out.setUint32(24, rate, true); out.setUint32(28, rate * ch * bps, true); out.setUint16(32, ch * bps, true); out.setUint16(34, bits, true); w(36, 'data'); out.setUint32(40, data, true);
        let o = 44;
        for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) {
            const v = Math.max(-1, Math.min(1, chans[c][i] || 0));
            if (bits === 32) { out.setFloat32(o, v, true); o += 4; }
            else if (bits === 24) { const n = Math.round(v < 0 ? v * 8388608 : v * 8388607); out.setUint8(o, n & 255); out.setUint8(o + 1, (n >> 8) & 255); out.setUint8(o + 2, (n >> 16) & 255); o += 3; }
            else { out.setInt16(o, Math.round(v < 0 ? v * 32768 : v * 32767), true); o += 2; }
        }
        return new Uint8Array(out.buffer);
    }

    /* ═════ FFmpeg : les étapes d'installation (jamais livré avec l'appli) ═════ */
    const FFMPEG_STEPS = {
        mac: ['Ouvre l’app « Terminal ».', 'Si Homebrew n’est pas là : va sur brew.sh et copie la ligne d’installation.', 'Tape : brew install ffmpeg', 'Reviens ici et clique « ↻ Chercher FFmpeg ».'],
        windows: ['Ouvre le menu Démarrer, tape « PowerShell » et ouvre-le.', 'Tape : winget install --id Gyan.FFmpeg -e', 'Ferme puis rouvre LCNDA.', 'Ou télécharge FFmpeg depuis ffmpeg.org (« Windows builds »), et mets le dossier « bin » dans C:\\ffmpeg\\bin.'],
        linux: ['Ouvre un terminal.', 'Debian, Ubuntu, Mint : sudo apt install ffmpeg', 'Fedora : sudo dnf install ffmpeg-free (ou ffmpeg depuis RPM Fusion)', 'Arch : sudo pacman -S ffmpeg'],
    };

    /* ═════ Le réglage gardé (genealogie-convertir) ═════ */
    const KEY = 'genealogie-convertir';
    function cleanPrefs(p) {
        p = p && typeof p === 'object' ? p : {};
        const kinds = Object.keys(ADV), adv = {}, last = {};
        kinds.forEach(k => { if (p.adv && p.adv[k]) adv[k] = cleanAdv(k, p.adv[k]); });
        Object.keys(OUT).forEach(k => { const l = p.last && p.last[k]; if (l && typeof l === 'object') last[k] = {mode: oneOf(l.mode, MODES.map(m => m[0]), 'light'), goal: oneOf(l.goal, GOALS.map(g => g[0]), 'mail'), out: (OUT[k].find(f => f.id === l.out) || {}).id || ''}; });
        return {advOpen: !!p.advOpen, original: oneOf(p.original, ['copy', 'version', 'download'], 'copy'), sizeKb: clamp(p.sizeKb, 10, 4e6, 1024), adv, last};
    }

    return {EXT_KIND, KIND, OUT, NOT_WRITABLE, READS, MODES, GOALS, MODES_FOR, ADV, MAIL_MB, MSG_MB, KEY, FFMPEG_STEPS,
        extOf, baseOf, kindOf, sniff, canRead, formatsFor, proCon, advFor, cleanAdv, settings, estimate, videoKbps, sizeText, hint, recipeFor, batchPath,
        apng, webpAnim, jpegDpi, pngDpi, readDpi, jpegCopyExif, wav, pngChunks, crc32, cleanPrefs};
});
