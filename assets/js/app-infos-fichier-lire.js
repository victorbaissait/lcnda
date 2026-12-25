/* LCNDA — ℹ️ Infos du fichier : la LECTURE de toutes les informations cachées d'une image (maquette docs/design/infos-du-fichier.html).
 *  Rien ne part sur Internet : les octets du fichier sont lus ici, sur l'ordinateur.
 *   - exifr 7.1.3 (MIT, assets/vendor/exifr, chargé seulement quand on ouvre le volet ou « 🔎 Tout voir ») lit JPEG, PNG, TIFF (et les
 *     RAW faits sur TIFF), HEIC, AVIF : EXIF (IFD0, EXIF, interop, IFD1, MakerNote en octets), GPS, IPTC, XMP (tous les espaces de noms,
 *     et le paquet brut), ICC, JFIF, en-tête et textes PNG, vignette cachée. exifr ne reçoit JAMAIS une chaîne (il la prendrait pour une
 *     adresse à télécharger) : toujours des octets.
 *   - WebP et GIF (qu'exifr ne lit pas) : leurs morceaux sont lus ici (VP8X, EXIF, XMP, ICCP ; en-tête, commentaires, XMP du GIF),
 *     puis l'EXIF, le XMP et l'ICC passent par exifr. Le profil ICC d'un PNG (compressé) : décompressé ici si exifr ne l'a pas fait.
 *   - le fichier : nom, taille, format, dimensions, empreinte SHA-256 (crypto.subtle).
 *  Tout est rendu en TEXTE (jamais du HTML) ; un contenu binaire est montré en hexadécimal, avec sa longueur.
 *  Réutilise LCNDA_METAW.formatOf (app-meta-ecrire.js), LCNDA_PHOTOMETA.xmpCoord / frDate (app-photos-meta.js) quand ils sont là.
 *  window.LCNDA_INFOSF = {read, LABELS, labelOf, hexPreview, frDateTime, GROUPS} (aussi require() dans Node : tests/test-infos-fichier.js).
 */
(function (root, factory) {
    const M = factory(root);
    if (typeof module === 'object' && module.exports) module.exports = M;
    if (root) root.LCNDA_INFOSF = M;
})(typeof window !== 'undefined' ? window : null, function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const req = n => { try { return typeof require === 'function' ? require(n) : null; } catch (_) { return null; } };
    const METAW = () => (root && root.LCNDA_METAW) || req('./app-meta-ecrire.js');
    const PMETA = () => (root && root.LCNDA_PHOTOMETA) || req('./app-photos-meta.js');
    const ascii = (u, a, n) => { let s = ''; for (let i = 0; i < n && a + i < u.length; i++) s += String.fromCharCode(u[a + i]); return s; };
    const u8of = b => (b instanceof Uint8Array ? b : b instanceof ArrayBuffer ? new Uint8Array(b) : ArrayBuffer.isView(b) ? new Uint8Array(b.buffer, b.byteOffset, b.byteLength) : new Uint8Array(0));
    const clean = v => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim();
    const pad = n => String(n).padStart(2, '0');
    const nf = (n, d = 0) => Number(n).toLocaleString('fr-FR', {maximumFractionDigits: d});

    /* ═════ les rubriques ═════ */
    const GROUPS = [
        ['exif', '📷', 'EXIF — l’appareil et la prise de vue'], ['gps', '📍', 'GPS'], ['iptc', '📰', 'IPTC — légende, auteur, droits'],
        ['xmp', '🧾', 'XMP — Lightroom, Photos, logiciels'], ['icc', '🎨', 'Profil de couleur (ICC)'], ['file', '📄', 'Le fichier (nom, taille, format, empreinte)'],
    ];

    /* ═════ les noms en clair (français) ; sinon le nom technique ═════ */
    const LABELS = {
        // IFD0 / EXIF
        Make: 'Marque de l’appareil', Model: 'Modèle de l’appareil', LensMake: 'Marque de l’objectif', LensModel: SENS('Objectif', 'lens'), LensInfo: 'Plage de l’objectif', LensSerialNumber: 'Numéro de série de l’objectif',
        BodySerialNumber: 'Numéro de série de l’appareil', SerialNumber: 'Numéro de série', CameraOwnerName: 'Propriétaire de l’appareil', Software: 'Logiciel', HostComputer: 'Ordinateur',
        DateTimeOriginal: 'Date de prise', CreateDate: 'Date de numérisation', DateTimeDigitized: 'Date de numérisation', ModifyDate: 'Date de modification', DateTime: 'Date de modification',
        OffsetTime: 'Fuseau (modification)', OffsetTimeOriginal: 'Fuseau (prise)', OffsetTimeDigitized: 'Fuseau (numérisation)', SubSecTimeOriginal: 'Fraction de seconde (prise)', SubSecTime: 'Fraction de seconde', SubSecTimeDigitized: 'Fraction de seconde (numérisation)',
        ImageDescription: 'Description', Artist: 'Auteur', Copyright: 'Droits', XPTitle: 'Titre (Windows)', XPComment: 'Commentaire (Windows)', XPAuthor: 'Auteur (Windows)', XPKeywords: 'Mots-clés (Windows)', XPSubject: 'Sujet (Windows)', UserComment: 'Commentaire', ImageUniqueID: 'Identifiant de l’image',
        ImageWidth: 'Largeur', ImageHeight: 'Hauteur', ExifImageWidth: 'Largeur (EXIF)', ExifImageHeight: 'Hauteur (EXIF)', Orientation: 'Orientation', XResolution: 'Résolution horizontale', YResolution: 'Résolution verticale', ResolutionUnit: 'Unité de résolution',
        BitsPerSample: 'Bits par couleur', SamplesPerPixel: 'Couleurs par point', PhotometricInterpretation: 'Codage des couleurs', Compression: 'Compression', PlanarConfiguration: 'Rangement des couleurs', YCbCrPositioning: 'Position YCbCr', YCbCrSubSampling: 'Sous-échantillonnage YCbCr',
        ExposureTime: 'Temps de pose', FNumber: SENS('Ouverture', 'aperture'), ApertureValue: 'Ouverture (APEX)', MaxApertureValue: 'Ouverture la plus grande', ShutterSpeedValue: 'Vitesse (APEX)', ISO: 'Sensibilité ISO', ISOSpeedRatings: 'Sensibilité ISO', RecommendedExposureIndex: 'Indice d’exposition conseillé', SensitivityType: 'Sorte de sensibilité',
        ExposureProgram: 'Programme d’exposition', ExposureMode: 'Mode d’exposition', ExposureCompensation: 'Correction d’exposition', ExposureBiasValue: 'Correction d’exposition', MeteringMode: 'Mesure de la lumière', LightSource: 'Source de lumière', Flash: 'Flash', FlashEnergy: 'Énergie du flash',
        FocalLength: 'Focale', FocalLengthIn35mmFormat: 'Focale (équivalent 24 × 36)', FocalPlaneXResolution: 'Résolution du capteur (horizontale)', FocalPlaneYResolution: 'Résolution du capteur (verticale)', FocalPlaneResolutionUnit: 'Unité de résolution du capteur', SubjectDistance: 'Distance du sujet', SubjectDistanceRange: 'Distance du sujet (plage)',
        WhiteBalance: 'Balance des blancs', DigitalZoomRatio: 'Zoom numérique', SceneCaptureType: 'Sorte de scène', SceneType: 'Type de scène', GainControl: 'Gain', Contrast: 'Contraste', Saturation: 'Saturation', Sharpness: 'Netteté', BrightnessValue: 'Luminosité', SensingMethod: 'Sorte de capteur', FileSource: 'Origine du fichier', CustomRendered: 'Traitement de l’image', CompositeImage: 'Image composée',
        ColorSpace: 'Espace de couleur', ExifVersion: 'Version EXIF', FlashpixVersion: 'Version Flashpix', ComponentsConfiguration: 'Ordre des couleurs', CompressedBitsPerPixel: 'Bits compressés par point', MakerNote: 'Note du fabricant (octets)', InteropIndex: 'Interopérabilité', InteropVersion: 'Version d’interopérabilité', ExifIFDPointer: 'Lien vers le bloc EXIF', GPSInfo: 'Lien vers le bloc GPS',
        ThumbnailOffset: 'Vignette : position', ThumbnailLength: 'Vignette : taille', JPEGInterchangeFormat: 'Vignette : position', JPEGInterchangeFormatLength: 'Vignette : taille', Gamma: 'Gamma', Rating: 'Note (étoiles)', RatingPercent: 'Note (pourcentage)', DocumentName: 'Nom du document', PageName: 'Nom de la page',
        // GPS
        GPSVersionID: 'Version GPS', GPSLatitudeRef: 'Latitude : nord ou sud', GPSLatitude: 'Latitude', GPSLongitudeRef: 'Longitude : est ou ouest', GPSLongitude: 'Longitude', GPSAltitudeRef: 'Altitude : référence', GPSAltitude: 'Altitude',
        GPSTimeStamp: 'Heure GPS (UTC)', GPSDateStamp: 'Date GPS (UTC)', GPSSatellites: 'Satellites', GPSStatus: 'État du GPS', GPSMeasureMode: 'Mode de mesure', GPSDOP: 'Précision (DOP)', GPSSpeedRef: 'Unité de vitesse', GPSSpeed: 'Vitesse',
        GPSTrackRef: 'Direction : référence', GPSTrack: 'Direction du déplacement', GPSImgDirectionRef: 'Direction de la prise : référence', GPSImgDirection: 'Direction de la prise', GPSMapDatum: 'Système géodésique', GPSProcessingMethod: 'Méthode de localisation', GPSAreaInformation: 'Zone', GPSDifferential: 'Correction différentielle', GPSHPositioningError: 'Marge d’erreur',
        GPSDestLatitude: 'Latitude de la cible', GPSDestLongitude: 'Longitude de la cible', GPSDestBearing: 'Cap de la cible', GPSDestDistance: 'Distance de la cible', latitude: 'Latitude (degrés)', longitude: 'Longitude (degrés)',
        // IPTC
        ObjectName: 'Titre', Headline: 'Titre court', Caption: 'Légende', 'Caption-Abstract': 'Légende', Keywords: 'Mots-clés', Byline: 'Auteur', 'By-line': 'Auteur', BylineTitle: 'Fonction de l’auteur', 'By-lineTitle': 'Fonction de l’auteur', Credit: 'Crédit', Source: 'Source', CopyrightNotice: 'Droits',
        Contact: 'Contact', City: 'Ville', Sublocation: 'Lieu précis', 'Sub-location': 'Lieu précis', State: 'Région', 'Province-State': 'Région', Country: 'Pays', 'Country-PrimaryLocationName': 'Pays', CountryCode: 'Code du pays', 'Country-PrimaryLocationCode': 'Code du pays',
        DateCreated: 'Date de création', TimeCreated: 'Heure de création', DigitalCreationDate: 'Date de numérisation', DigitalCreationTime: 'Heure de numérisation', SpecialInstructions: 'Consignes', 'Writer-Editor': 'Rédacteur', WriterEditor: 'Rédacteur', Category: 'Catégorie', SupplementalCategories: 'Catégories en plus',
        OriginatingProgram: 'Programme d’origine', ProgramVersion: 'Version du programme', ObjectCycle: 'Cycle', Urgency: 'Urgence', ApplicationRecordVersion: 'Version IPTC', CodedCharacterSet: 'Jeu de caractères', TransmissionReference: 'Référence de transmission', EditStatus: 'État',
        // XMP (le nom sans son préfixe)
        title: 'Titre', description: 'Description', creator: 'Auteur', rights: 'Droits', subject: 'Mots-clés', format: 'Format', Marked: 'Protégé par des droits', UsageTerms: 'Conditions d’utilisation', WebStatement: 'Page des droits',
        CreatorTool: 'Logiciel', MetadataDate: 'Date des infos', Label: 'Étiquette', PersonInImage: 'Personnes sur la photo', hierarchicalSubject: 'Mots-clés rangés', Location: 'Lieu', CountryName: 'Pays', ProvinceState: 'Région', DocumentID: 'Identifiant du document', InstanceID: 'Identifiant de cette version',
        OriginalDocumentID: 'Identifiant d’origine', History: 'Historique', DerivedFrom: 'Tiré de', AuthorsPosition: 'Fonction de l’auteur', CaptionWriter: 'Auteur de la légende', Instructions: 'Consignes', TransmissionReferenceXmp: 'Référence de transmission', xmlns: 'Espace de noms', raw: 'Paquet XMP brut',
        // ICC
        ProfileCMMType: 'Moteur de couleur', ProfileVersion: 'Version du profil', ProfileClass: 'Sorte de profil', ColorSpaceData: 'Espace des couleurs', ProfileConnectionSpace: 'Espace de liaison', ProfileDateTime: 'Date du profil', ProfileFileSignature: 'Signature', PrimaryPlatform: 'Système',
        CMMFlags: 'Options du moteur', DeviceManufacturer: 'Fabricant de l’appareil', DeviceModel: 'Modèle de l’appareil', DeviceAttributes: 'Propriétés de l’appareil', RenderingIntent: 'Rendu voulu', ConnectionSpaceIlluminant: 'Éclairage de référence', ProfileCreator: 'Auteur du profil', ProfileID: 'Identifiant du profil',
        ProfileDescription: 'Nom du profil', ProfileCopyright: 'Droits du profil', MediaWhitePoint: 'Point blanc', MediaBlackPoint: 'Point noir', RedMatrixColumn: 'Rouge (matrice)', GreenMatrixColumn: 'Vert (matrice)', BlueMatrixColumn: 'Bleu (matrice)', RedTRC: 'Courbe du rouge', GreenTRC: 'Courbe du vert', BlueTRC: 'Courbe du bleu', ViewingCondDesc: 'Conditions de vue', Luminance: 'Luminance', Technology: 'Technologie', ChromaticAdaptation: 'Adaptation chromatique',
        // JFIF, PNG, WebP, GIF, fichier
        JFIFVersion: 'Version JFIF', ThumbnailWidth: 'Vignette JFIF : largeur', ThumbnailHeight: 'Vignette JFIF : hauteur', BitDepth: 'Bits par couleur', ColorType: 'Sorte de couleurs', Filter: 'Filtre', Interlace: 'Entrelacement', ProfileName: 'Nom du profil de couleur',
        Author: 'Auteur', Comment: 'Commentaire', Description: 'Description', Title: 'Titre', Disclaimer: 'Avertissement', Warning: 'Attention', CreationTime: 'Date de création', 'Creation Time': 'Date de création',
        FileName: 'Nom du fichier', FileSize: 'Taille', FileType: 'Format', MIMEType: 'Sorte de fichier (MIME)', Dimensions: 'Dimensions', Megapixels: 'Mégapixels', SHA256: 'Empreinte SHA-256', LastModified: 'Modifié le (sur l’ordinateur)', Thumbnail: 'Vignette cachée',
        Frames: 'Images (animation)', Animated: 'Animé', Loop: 'Boucle', Alpha: 'Transparence', Lossless: 'Sans perte', GIFVersion: 'Version GIF', CanvasWidth: 'Largeur', CanvasHeight: 'Hauteur', Chunks: 'Morceaux du fichier',
    };
    const labelOf = tech => LABELS[tech] || LABELS[String(tech).replace(/^[\w-]+:/, '')] || '';

    /* ═════ les valeurs, en texte ═════ */
    const isBin = v => v instanceof ArrayBuffer || ArrayBuffer.isView(v);
    /** octets → « ‹ 128 octets › 3c 3f 78 6d … » (24 premiers octets) */
    function hexPreview(v, max = 24) {
        const u = u8of(v), hex = Array.from(u.subarray(0, max), b => b.toString(16).padStart(2, '0')).join(' ');
        return `‹ ${nf(u.length)} octet${u.length > 1 ? 's' : ''} › ${hex}${u.length > max ? ' …' : ''}`;
    }
    /** une date (objet Date d'exifr, construit à l'heure locale, ou texte « 1998:08:14 16:22:05 ») → {iso, fr, raw} */
    function dateParts(v) {
        let y, mo, d, h = null, mi = null, s = null;
        if (v instanceof Date && !isNaN(v)) { y = v.getFullYear(); mo = v.getMonth() + 1; d = v.getDate(); h = v.getHours(); mi = v.getMinutes(); s = v.getSeconds(); }
        else {
            const m = clean(v).match(/^(\d{4})[:\-](\d{2})[:\-](\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/) || clean(v).match(/^(\d{4})(\d{2})(\d{2})$/);
            if (!m) return null; y = +m[1]; mo = +m[2]; d = +m[3]; if (m[4] != null) { h = +m[4]; mi = +m[5]; s = +(m[6] || 0); }
        }
        if (!y || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
        const time = h != null ? ` ${pad(h)}:${pad(mi)}:${pad(s)}` : '';
        const iso = `${y}-${pad(mo)}-${pad(d)}${time}`, raw = `${y}:${pad(mo)}:${pad(d)}${time}`;
        return {iso, raw, y, mo, d, h, mi, s, fr: frDateTime(iso)};
    }
    /** « 1998-08-14 16:22:05 » → « 14 août 1998, 16 h 22 » */
    function frDateTime(iso) {
        const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/); if (!m) return String(iso || '');
        const P = PMETA(), day = P?.frDate ? P.frDate(`${m[1]}-${m[2]}-${m[3]}`) : `${+m[3] === 1 ? '1er' : +m[3]} ${MONTHS[+m[2] - 1]} ${m[1]}`;
        return m[4] != null ? `${day}, ${+m[4]} h ${m[5]}` : day;
    }
    const RATIONAL = v => (Array.isArray(v) && v.length === 2 && v.every(Number.isFinite) && v[1] ? v[0] / v[1] : v);
    const exposure = t => { t = Number(RATIONAL(t)); if (!Number.isFinite(t) || t <= 0) return ''; return t >= 1 ? `${nf(t, 1)} s` : `1/${Math.round(1 / t)} s`; };
    const dms = (a, ref) => { if (!Array.isArray(a) || a.length < 3) return ''; return `${a[0]}° ${a[1]}′ ${nf(a[2], 2)}″${ref ? ` ${ref}` : ''}`; };
    const coordText = (lat, lon) => `${nf(Math.abs(lat), 4)} ${lat < 0 ? 'S' : 'N'} · ${nf(Math.abs(lon), 4)} ${lon < 0 ? 'O' : 'E'}`;
    const sizeText = n => (n >= 1048576 ? `${nf(n / 1048576, 1)} Mo` : n >= 1024 ? `${nf(n / 1024, 0)} Ko` : `${nf(n)} octets`);
    const VALUES_FR = {
        'Horizontal (normal)': 'Normale', 'Mirror horizontal': 'Retournée (miroir horizontal)', 'Rotate 180': 'Tournée de 180°', 'Mirror vertical': 'Retournée (miroir vertical)', 'Rotate 90 CW': 'Tournée de 90° (sens des aiguilles)', 'Rotate 270 CW': 'Tournée de 270° (sens des aiguilles)',
        'Mirror horizontal and rotate 270 CW': 'Miroir et 270°', 'Mirror horizontal and rotate 90 CW': 'Miroir et 90°', 'inches': 'pouces', 'cm': 'cm', 'None': 'Aucun', 'Auto': 'Automatique', 'Manual': 'Manuel', 'Normal': 'Normal', 'Low': 'Faible', 'High': 'Fort', 'Soft': 'Doux', 'Hard': 'Fort',
        'Not defined': 'Non précisé', 'Normal program': 'Programme normal', 'Aperture priority': 'Priorité à l’ouverture', 'Shutter priority': 'Priorité à la vitesse', 'Creative program': 'Programme créatif', 'Action program': 'Programme action', 'Portrait mode': 'Portrait', 'Landscape mode': 'Paysage',
        'Average': 'Moyenne', 'CenterWeightedAverage': 'Moyenne pondérée au centre', 'Center-weighted average': 'Moyenne pondérée au centre', 'Spot': 'Spot', 'MultiSpot': 'Plusieurs spots', 'Pattern': 'Matricielle', 'Partial': 'Partielle', 'Unknown': 'Inconnu', 'Other': 'Autre',
        'Flash did not fire': 'Flash non déclenché', 'Flash fired': 'Flash déclenché', 'No flash function': 'Pas de flash', 'Off, Did not fire': 'Éteint, non déclenché', 'Auto, Did not fire': 'Automatique, non déclenché', 'Auto, Fired': 'Automatique, déclenché', 'On, Fired': 'Allumé, déclenché',
        'Auto white balance': 'Automatique', 'Manual white balance': 'Manuelle', 'Standard': 'Standard', 'Landscape': 'Paysage', 'Portrait': 'Portrait', 'Night scene': 'Scène de nuit', 'Night': 'Nuit', 'Uncalibrated': 'Non calibré', 'sRGB': 'sRGB', 'Adobe RGB': 'Adobe RGB',
        'Daylight': 'Lumière du jour', 'Fluorescent': 'Fluorescent', 'Tungsten (incandescent light)': 'Tungstène (ampoule)', 'Cloudy weather': 'Temps couvert', 'Shade': 'Ombre', 'Fine weather': 'Beau temps',
        'Directly photographed': 'Photographié directement', 'Film scanner': 'Scanner de film', 'Reflection print scanner': 'Scanner à plat', 'Digital still camera': 'Appareil photo numérique', 'One-chip color area sensor': 'Capteur couleur à une puce',
        'Above sea level': 'Au-dessus du niveau de la mer', 'Below sea level': 'Au-dessous du niveau de la mer', 'Monitor': 'Écran', 'Input Device': 'Appareil d’entrée', 'Output Device': 'Appareil de sortie', 'Perceptual': 'Perceptuel', 'Relative Colorimetric': 'Colorimétrique relatif',
        'Saturation': 'Saturation', 'Absolute Colorimetric': 'Colorimétrique absolu', 'Noninterlaced': 'Non entrelacé', 'Adam7 Interlace': 'Entrelacé (Adam7)', 'RGB with Alpha': 'RGB avec transparence', 'Grayscale': 'Niveaux de gris', 'Grayscale with Alpha': 'Niveaux de gris avec transparence', 'Palette': 'Palette',
    };
    const vfr = v => (typeof v === 'string' && VALUES_FR[v] ? VALUES_FR[v] : v);
    /** une valeur quelconque → texte simple (jamais du HTML) ; tech : le nom de l'information (pour les unités) */
    function valueText(tech, v, {human = true} = {}) {
        if (v == null) return '';
        if (v instanceof Date) { const p = dateParts(v); return p ? (human ? p.fr : p.raw) : ''; }
        if (isBin(v)) return hexPreview(v);
        if (Array.isArray(v)) {
            if (v.length > 32 && v.every(x => typeof x === 'number')) return `‹ ${nf(v.length)} valeurs › ${v.slice(0, 12).join(' ')} …`;
            if (human && /^(GPS(Dest)?(Latitude|Longitude))$/.test(tech) && v.length === 3) return dms(v);
            if (human && tech === 'GPSTimeStamp' && v.length === 3) return `${pad(v[0])}:${pad(v[1])}:${pad(Math.round(v[2]))}`;
            return v.map(x => valueText(tech, x, {human})).filter(x => x !== '').join(', ');
        }
        if (typeof v === 'object') {
            if ('value' in v && Object.keys(v).length <= 2) return valueText(tech, v.value, {human}) + (v.lang && v.lang !== 'x-default' ? ` (${v.lang})` : '');
            try { return JSON.stringify(v, (k, x) => (isBin(x) ? hexPreview(x) : x)).slice(0, 4000); } catch (_) { return String(v); }
        }
        if (typeof v === 'boolean') return human ? (v ? 'oui' : 'non') : String(v);
        if (typeof v === 'number' && human) {
            switch (tech) {
                case 'ExposureTime': return exposure(v);
                case 'FNumber': case 'ApertureValue': case 'MaxApertureValue': return `f/${nf(v, 1)}`;
                case 'FocalLength': case 'FocalLengthIn35mmFormat': return `${nf(v, 1)} mm`;
                case 'ISO': case 'ISOSpeedRatings': return `${nf(v)} ISO`;
                case 'ExposureCompensation': case 'ExposureBiasValue': return `${v > 0 ? '+' : ''}${nf(v, 2)} IL`;
                case 'XResolution': case 'YResolution': return `${nf(v)} ppp`;
                case 'GPSAltitude': return `${nf(v, 1)} m`;
                case 'GPSImgDirection': case 'GPSTrack': case 'GPSDestBearing': return `${nf(v, 1)}°`;
                case 'GPSHPositioningError': case 'SubjectDistance': return `${nf(v, 2)} m`;
                case 'ImageWidth': case 'ImageHeight': case 'ExifImageWidth': case 'ExifImageHeight': case 'CanvasWidth': case 'CanvasHeight': return `${nf(v)} px`;
                case 'latitude': case 'longitude': return nf(v, 7);
                case 'JFIFVersion': return `${v >> 8}.${pad(v & 255)}`;
                default: return nf(v, 6);
            }
        }
        if (typeof v === 'string' && human && /^(DateTimeOriginal|CreateDate|ModifyDate|DateTime|DateTimeDigitized|MetadataDate|DateCreated|GPSDateStamp|DigitalCreationDate)$/.test(tech)) { const p = dateParts(v); if (p) return p.fr; }
        return clean(human ? vfr(v) : v).replace(/\s+\n/g, '\n');
    }
    /** l'IPTC lu en latin-1 alors qu'il est en UTF-8 (« Â© ») : relu */
    const fixUtf8 = s => { if (typeof s !== 'string' || !/[ÂÃ][\u0080-\u00bf]/.test(s)) return s; try { return decodeURIComponent(escape(s)); } catch (_) { return s; } };

    /* ═════ WebP, GIF, JPEG : ce qu'exifr ne fait pas ═════ */
    function riffChunks(u) {
        const out = []; for (let i = 12; i + 8 <= u.length && out.length < 400;) { const type = ascii(u, i, 4), len = (u[i + 4] | (u[i + 5] << 8) | (u[i + 6] << 16) | (u[i + 7] << 24)) >>> 0, d = i + 8; if (d + len > u.length) break; out.push({type, data: u.subarray(d, d + len)}); i = d + len + (len & 1); }
        return out;
    }
    function webpInfo(u) {
        const ch = riffChunks(u), info = {chunks: ch.map(c => c.type.trim()), exif: null, xmp: null, icc: null};
        for (const c of ch) {
            const d = c.data;
            if (c.type === 'VP8X' && d.length >= 10) { info.w = 1 + (d[4] | (d[5] << 8) | (d[6] << 16)); info.h = 1 + (d[7] | (d[8] << 8) | (d[9] << 16)); info.alpha = !!(d[0] & 0x10); info.animated = !!(d[0] & 0x02); }
            else if (c.type === 'VP8 ' && d.length >= 10 && !info.w) { info.w = (d[6] | (d[7] << 8)) & 0x3fff; info.h = (d[8] | (d[9] << 8)) & 0x3fff; info.lossless = false; }
            else if (c.type === 'VP8L' && d.length >= 5 && !info.w) { const b = d[1] | (d[2] << 8) | (d[3] << 16) | (d[4] << 24); info.w = (b & 0x3fff) + 1; info.h = ((b >> 14) & 0x3fff) + 1; info.lossless = true; }
            else if (c.type === 'EXIF') info.exif = ascii(d, 0, 6) === 'Exif\0\0' ? d.subarray(6) : d;
            else if (c.type === 'XMP ') info.xmp = d;
            else if (c.type === 'ICCP') info.icc = d;
        }
        if (info.lossless === undefined && ch.some(c => c.type === 'VP8L')) info.lossless = true;
        if (info.animated) info.frames = ch.filter(c => c.type === 'ANMF').length;
        return info;
    }
    function gifInfo(u) {
        const info = {version: ascii(u, 3, 3), w: u[6] | (u[7] << 8), h: u[8] | (u[9] << 8), frames: 0, comments: [], xmp: null, loop: null};
        let i = 13; if (u[10] & 0x80) i += 3 * (1 << ((u[10] & 7) + 1));
        const sub = at => { const parts = []; let p = at; while (p < u.length && u[p]) { parts.push(u.subarray(p + 1, p + 1 + u[p])); p += 1 + u[p]; } return {parts, end: p + 1}; };
        for (let guard = 0; i < u.length && guard < 100000; guard++) {
            const b = u[i];
            if (b === 0x3b) break;
            if (b === 0x2c) { info.frames++; let p = i + 10; const f = u[i + 9]; if (f & 0x80) p += 3 * (1 << ((f & 7) + 1)); p++; i = sub(p).end; continue; }
            if (b === 0x21) {
                const label = u[i + 1];
                if (label === 0xff && u[i + 2] === 11) {
                    const id = ascii(u, i + 3, 11);
                    if (id === 'XMP DataXMP') { let p = i + 14; const st = p; while (p < u.length && !(u[p] === 0x01 && u[p + 1] === 0xff && u[p + 2] === 0xfe)) p++; info.xmp = u.subarray(st, Math.min(p, u.length)); i = sub(i + 14).end; continue; } // le XMP du GIF : texte brut, terminé par la « rampe »
                    if (/^NETSCAPE2\.0|^ANIMEXTS1\.0/.test(id)) { const s = sub(i + 14); const d = s.parts[0]; if (d && d[0] === 1) info.loop = d[1] | (d[2] << 8); i = s.end; continue; }
                    i = sub(i + 14).end; continue;
                }
                const s = sub(i + 2);
                if (label === 0xfe) { const n = s.parts.reduce((a, x) => a + x.length, 0), all = new Uint8Array(n); let o = 0; s.parts.forEach(x => { all.set(x, o); o += x.length; }); info.comments.push(new TextDecoder('utf-8').decode(all)); }
                i = s.end; continue;
            }
            break;
        }
        return info;
    }
    /** la taille d'un JPEG (marqueur SOF) */
    function jpegSize(u) {
        for (let i = 2; i + 9 < u.length;) {
            if (u[i] !== 0xff) return null; const m = u[i + 1]; if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
            const len = (u[i + 2] << 8) | u[i + 3];
            if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return {h: (u[i + 5] << 8) | u[i + 6], w: (u[i + 7] << 8) | u[i + 8], progressive: m === 0xc2};
            if (m === 0xda || len < 2) return null; i += 2 + len;
        }
        return null;
    }
    /** le profil ICC compressé d'un PNG (iCCP) : décompressé ici (Node : zlib ; navigateur : DecompressionStream) */
    async function pngIcc(u) {
        for (let i = 8; i + 12 <= u.length;) {
            const len = ((u[i] << 24) | (u[i + 1] << 16) | (u[i + 2] << 8) | u[i + 3]) >>> 0, type = ascii(u, i + 4, 4), d = i + 8;
            if (d + len > u.length) return null;
            if (type === 'iCCP') {
                let p = d; while (p < d + len && u[p]) p++; const name = ascii(u, d, p - d), z = u.subarray(p + 2, d + len);
                const zl = req('zlib'); if (zl?.inflateSync) return {name, bytes: new Uint8Array(zl.inflateSync(z, {maxOutputLength: 16777216}))};
                if (root?.LCNDA_SHEET?.inflate) return {name, bytes: await root.LCNDA_SHEET.inflate(z, 16777216, 'deflate')}; // un profil de couleur tient dans 16 Mo
                return null;
            }
            if (type === 'IDAT' || type === 'IEND') return null;
            i = d + len + 4;
        }
        return null;
    }

    /* ═════ tout lire ═════ */
    const FORMAT_NAMES = {jpg: 'JPEG', png: 'PNG', webp: 'WebP', gif: 'GIF', avif: 'AVIF', heic: 'HEIC', tiff: 'TIFF'};
    function formatOf(u) {
        const W = METAW(); let f = W?.formatOf ? W.formatOf(u) : '';
        if (!f) { if (ascii(u, 0, 2) === 'BM') f = 'bmp'; else if (/^\s*<(\?xml|svg)/i.test(ascii(u, 0, 64))) f = 'svg'; }
        return f;
    }
    async function sha256(u) {
        const c = (typeof crypto !== 'undefined' && crypto.subtle) ? crypto : req('crypto')?.webcrypto;
        if (!c?.subtle) return '';
        const h = new Uint8Array(await c.subtle.digest('SHA-256', u));
        return Array.from(h, b => b.toString(16).padStart(2, '0')).join('');
    }
    const BLOCK_GROUP = {ifd0: 'exif', exif: 'exif', interop: 'exif', ifd1: 'exif', makerNote: 'exif', userComment: 'exif', gps: 'gps', iptc: 'iptc', icc: 'icc', jfif: 'file', ihdr: 'file'};
    const IHDR_KEYS = ['ImageWidth', 'ImageHeight', 'BitDepth', 'ColorType', 'Compression', 'Filter', 'Interlace'];
    const XMP_NS_ALIAS = {ifd0: 'tiff', ifd1: 'tiff'};

    /**
     * lire une image : bytes (Uint8Array), o = {exifr (la bibliothèque), name, size, type, lastModified, width, height (vus par le navigateur)}
     * → {format, groups: [{id, icon, title, fields: [{id, group, block, tech, label, text, raw, binary}]}], summary, gps, thumbnail, count, hidden}
     */
    async function read(bytes, o = {}) {
        const u = u8of(bytes), X = o.exifr || (root && root.exifr) || null, f = formatOf(u), notes = [];
        const fields = [];
        const add = (group, block, tech, v, extra = {}) => {
            if (v == null || v === '' || (Array.isArray(v) && !v.length)) return;
            if (typeof v === 'string' && group === 'iptc') v = fixUtf8(v);
            const text = valueText(tech, v), raw = valueText(tech, v, {human: false});
            if (text === '' && raw === '') return;
            fields.push({id: `${block}.${tech}`, group, block, tech, label: labelOf(tech), text: text || raw, raw: raw || text, binary: isBin(v), value: v, ...extra});
        };
        let ex = {}, xmpRaw = '', xmpObj = null, thumb = null, iccFromPng = null, web = null, gif = null;
        const opts = {tiff: true, ifd0: true, ifd1: true, exif: true, gps: true, interop: true, xmp: false, iptc: true, icc: true, jfif: true, ihdr: true, makerNote: true, userComment: true,
            mergeOutput: false, translateKeys: true, translateValues: true, reviveValues: true, sanitize: true, multiSegment: true, silentErrors: true};
        const xmpOf = async b => { if (!X?.sidecar || !b?.length) return null; try { return await X.sidecar(u8of(b), {mergeOutput: false}, 'xmp'); } catch (_) { return null; } };
        if (X?.parse) {
            try {
                if (f === 'webp') {
                    web = webpInfo(u);
                    if (web.exif) ex = (await X.parse(web.exif, opts)) || {};
                    if (web.icc) { try { ex.icc = await X.sidecar(web.icc, {}, 'icc'); } catch (_) {} }
                    if (web.xmp) xmpRaw = new TextDecoder('utf-8').decode(web.xmp);
                } else if (f === 'gif') {
                    gif = gifInfo(u);
                    if (gif.xmp) xmpRaw = new TextDecoder('utf-8').decode(gif.xmp);
                } else if (['jpg', 'png', 'tiff', 'heic', 'avif'].includes(f)) {
                    ex = (await X.parse(u, opts)) || {};
                    try { const r = await X.parse(u, {tiff: false, ifd0: false, exif: false, gps: false, interop: false, ifd1: false, iptc: false, icc: false, jfif: false, ihdr: false, xmp: {parse: false}, multiSegment: true, mergeOutput: false, silentErrors: true}); xmpRaw = typeof r?.xmp === 'string' ? r.xmp : ''; } catch (_) {}
                    if (['jpg', 'tiff'].includes(f) && X.thumbnail) { try { const t = await X.thumbnail(u); if (t && t.length > 4) thumb = u8of(t); } catch (_) {} }
                    if (f === 'png' && !ex.icc) { try { iccFromPng = await pngIcc(u); if (iccFromPng) ex.icc = await X.sidecar(iccFromPng.bytes, {}, 'icc'); } catch (_) {} }
                }
            } catch (e) { notes.push(String(e?.message || e)); }
        } else notes.push('exifr absent');
        if (xmpRaw) { const a = xmpRaw.indexOf('<'); xmpRaw = a > 0 ? xmpRaw.slice(a) : xmpRaw; xmpObj = await xmpOf(new TextEncoder().encode(xmpRaw)); }

        // EXIF, GPS, IPTC, ICC, JFIF, en-tête PNG
        for (const [block, obj] of Object.entries(ex || {})) {
            if (!obj || typeof obj !== 'object' || block === 'xmp' || block === 'errors') continue;
            const group = BLOCK_GROUP[block] || 'exif';
            if (isBin(obj)) { add(group, block, block === 'makerNote' ? 'MakerNote' : block, obj); continue; }
            for (const [k, v] of Object.entries(obj)) {
                if (block === 'ihdr' && !IHDR_KEYS.includes(k)) { add('file', 'png', k, v); continue; } // les textes d'un PNG (tEXt, iTXt) : avec le fichier
                add(group, block, k, v);
            }
        }
        // XMP : tous les espaces de noms, et le paquet brut
        if (xmpObj) {
            const nsUri = xmpObj.xmlns || {};
            for (const [ns, obj] of Object.entries(xmpObj)) {
                if (ns === 'xmlns' || !obj || typeof obj !== 'object') continue;
                const pre = XMP_NS_ALIAS[ns] || ns;
                for (const [k, v] of Object.entries(obj)) {
                    if (v && typeof v === 'object' && !Array.isArray(v) && !('value' in v) && !(v instanceof Date)) { for (const [k2, v2] of Object.entries(v)) add('xmp', `xmp-${pre}`, `${pre}:${k}.${k2}`, v2, {label: labelOf(k2) ? `${labelOf(k) || k} · ${labelOf(k2)}` : ''}); continue; }
                    add('xmp', `xmp-${pre}`, `${pre}:${k}`, v);
                }
            }
            for (const [pre, uri] of Object.entries(nsUri)) add('xmp', 'xmp-ns', `xmlns:${pre}`, uri, {label: `Espace de noms « ${pre} »`});
        }
        if (xmpRaw) add('xmp', 'xmp-raw', 'XMP', xmpRaw.slice(0, 200000), {label: 'Paquet XMP brut'});
        if (thumb) add('exif', 'ifd1', 'Thumbnail', `JPEG · ${sizeText(thumb.length)}`, {thumb: true});

        // le fichier
        const dims = (() => {
            if (o.width && o.height) return {w: o.width, h: o.height};
            if (f === 'jpg') { const s = jpegSize(u); if (s) return s; }
            if (web?.w) return {w: web.w, h: web.h}; if (gif?.w) return {w: gif.w, h: gif.h};
            if (ex.ihdr?.ImageWidth) return {w: ex.ihdr.ImageWidth, h: ex.ihdr.ImageHeight};
            const a = ex.exif?.ExifImageWidth || ex.ifd0?.ImageWidth, b = ex.exif?.ExifImageHeight || ex.ifd0?.ImageHeight; return a && b ? {w: a, h: b} : null;
        })();
        const fmtName = FORMAT_NAMES[f] || (f ? f.toUpperCase() : (String(o.name || '').split('.').pop() || '?').toUpperCase());
        const fileFields = [];
        const fadd = (tech, text, extra = {}) => { if (text !== '' && text != null) fileFields.push({id: `file.${tech}`, group: 'file', block: 'file', tech, label: labelOf(tech), text: String(text), raw: String(extra.raw ?? text), binary: false, value: extra.raw ?? text, ...extra}); };
        if (o.name) fadd('FileName', o.name);
        { const n = o.size ?? u.length; fadd('FileSize', n < 1024 ? sizeText(n) : `${sizeText(n)} (${nf(n)} octets)`, {raw: String(n)}); }
        fadd('FileType', fmtName);
        if (o.type) fadd('MIMEType', o.type);
        if (dims) { fadd('Dimensions', `${nf(dims.w)} × ${nf(dims.h)} px`, {raw: `${dims.w}x${dims.h}`}); if (dims.w * dims.h >= 50000) fadd('Megapixels', `${nf(dims.w * dims.h / 1e6, 1)} Mpx`, {raw: String(Math.round(dims.w * dims.h / 1e4) / 100)}); }
        if (o.lastModified) { const d = new Date(o.lastModified); if (!isNaN(d)) { const p = dateParts(d); fadd('LastModified', p.fr, {raw: p.raw}); } }
        if (web) { fadd('Chunks', web.chunks.join(', ')); if (web.alpha != null) fadd('Alpha', web.alpha ? 'oui' : 'non', {raw: String(web.alpha)}); if (web.lossless != null) fadd('Lossless', web.lossless ? 'oui' : 'non', {raw: String(web.lossless)}); if (web.animated) fadd('Frames', nf(web.frames || 0)); }
        if (gif) { fadd('GIFVersion', `GIF${gif.version}`); fadd('Frames', nf(gif.frames)); if (gif.loop != null) fadd('Loop', gif.loop === 0 ? 'sans fin' : nf(gif.loop), {raw: String(gif.loop)}); gif.comments.forEach((c, i) => fadd(i ? `Comment${i + 1}` : 'Comment', clean(c), {label: 'Commentaire'})); }
        if (iccFromPng?.name) fadd('ProfileName', iccFromPng.name);
        const hash = await sha256(u); if (hash) fadd('SHA256', hash);
        const all = [...fields.filter(x => x.group !== 'file'), ...fileFields, ...fields.filter(x => x.group === 'file')];

        // la position GPS
        let gps = null;
        const g = ex.gps || {}, P = PMETA();
        if (Number.isFinite(g.latitude) && Number.isFinite(g.longitude)) gps = {lat: g.latitude, lon: g.longitude};
        else if (xmpObj?.exif?.GPSLatitude && P?.xmpCoord) { const la = P.xmpCoord(xmpObj.exif.GPSLatitude), lo = P.xmpCoord(xmpObj.exif.GPSLongitude); if (Number.isFinite(la) && Number.isFinite(lo)) gps = {lat: la, lon: lo}; }
        if (gps && (Math.abs(gps.lat) > 90 || Math.abs(gps.lon) > 180 || (gps.lat === 0 && gps.lon === 0))) gps = null;
        if (gps) { gps.lat = Math.round(gps.lat * 1e7) / 1e7; gps.lon = Math.round(gps.lon * 1e7) / 1e7; }

        const summary = summarize({ex, xmp: xmpObj || {}, fields: all, gps, fmtName, dims, size: o.size ?? u.length});
        const groups = GROUPS.map(([id, icon, title]) => ({id, icon, title, fields: all.filter(x => x.group === id)}));
        const hidden = all.filter(x => x.group !== 'file').length;
        return {format: f, formatName: fmtName, groups, fields: all, summary, gps, thumbnail: thumb, count: all.length, hidden, notes, xmpRaw};
    }

    /** le résumé : date de prise, appareil, réglages, lieu, auteur, mots-clés, image */
    function summarize({ex, xmp, fields, gps, fmtName, dims, size}) {
        const e = ex.exif || {}, i0 = ex.ifd0 || {}, ip = ex.iptc || {}, s = {};
        const fx = id => fields.find(x => x.id === id);
        const firstOf = (...ids) => ids.map(fx).find(Boolean);
        const dField = firstOf('exif.DateTimeOriginal', 'exif.CreateDate', 'xmp-exif.exif:DateTimeOriginal', 'xmp-photoshop.photoshop:DateCreated', 'iptc.DateCreated', 'xmp-xmp.xmp:CreateDate', 'ifd0.ModifyDate');
        if (dField) {
            let p = dateParts(dField.value);
            if (p && dField.id === 'iptc.DateCreated' && ip.TimeCreated) { const m = String(ip.TimeCreated).match(/^(\d{2}):?(\d{2}):?(\d{2})?/); if (m) p = dateParts(`${p.raw.slice(0, 10)} ${m[1]}:${m[2]}:${m[3] || '00'}`); }
            if (p) s.date = {text: p.fr, iso: p.iso, field: dField.id, tech: dField.tech};
        }
        const make = clean(i0.Make), model = clean(i0.Model);
        const cam = [make && !model.toLowerCase().startsWith(make.toLowerCase().split(' ')[0]) ? make : '', model].filter(Boolean).join(' ') || clean(xmp.tiff?.Model || xmp.ifd0?.Model || '');
        if (cam) s.camera = {text: [cam, clean(e.LensModel)].filter(Boolean).join(' · '), field: model ? 'ifd0.Model' : 'ifd0.Make'};
        const st = [e.ExposureTime ? exposure(e.ExposureTime) : '', e.FNumber ? `f/${nf(e.FNumber, 1)}` : '', (e.ISO || e.ISOSpeedRatings) ? `${nf(Array.isArray(e.ISO) ? e.ISO[0] : (e.ISO || e.ISOSpeedRatings))} ISO` : '', e.FocalLength ? `${nf(e.FocalLength, 1)} mm` : ''].filter(Boolean);
        if (st.length) s.settings = {text: st.join(' · '), field: e.ExposureTime ? 'exif.ExposureTime' : e.FNumber ? 'exif.FNumber' : 'exif.FocalLength'};
        const city = clean(fixUtf8(ip.City) || xmp.photoshop?.City || ''), country = clean(fixUtf8(ip.Country) || xmp.photoshop?.Country || ''), where = [clean(fixUtf8(ip.Sublocation) || ''), city, country].filter((v, k, l) => v && l.indexOf(v) === k).join(', ');
        if (gps) s.place = {text: `${coordText(gps.lat, gps.lon)}${where ? ` — ${where}` : ''}`, lat: gps.lat, lon: gps.lon, where, field: 'gps.latitude'};
        else if (where) s.place = {text: where, where, field: ip.City ? 'iptc.City' : 'xmp-photoshop.photoshop:City'};
        const dc = xmp.dc || {}, alt = v => (v && typeof v === 'object' && 'value' in v ? v.value : Array.isArray(v) ? v.join(', ') : v);
        const author = clean(i0.Artist || fixUtf8(Array.isArray(ip.Byline) ? ip.Byline.join(', ') : ip.Byline) || alt(dc.creator) || '');
        if (author) s.author = {text: author, field: i0.Artist ? 'ifd0.Artist' : ip.Byline ? 'iptc.Byline' : 'xmp-dc.dc:creator'};
        const kw = [...[].concat(ip.Keywords || []).map(fixUtf8), ...[].concat(dc.subject || []), ...String(i0.XPKeywords || '').split(/\s*;\s*/)].map(x => clean(x)).filter(Boolean);
        const kws = [...new Map(kw.map(k => [k.toLowerCase(), k])).values()].slice(0, 40);
        if (kws.length) s.keywords = {text: kws.join(', '), list: kws, field: ip.Keywords ? 'iptc.Keywords' : dc.subject ? 'xmp-dc.dc:subject' : 'ifd0.XPKeywords'};
        const icc = ex.icc?.ProfileDescription || (e.ColorSpace === 1 || e.ColorSpace === 'sRGB' ? 'sRGB' : '');
        s.image = {text: [dims ? `${nf(dims.w)} × ${nf(dims.h)} px` : '', fmtName, sizeText(size), clean(icc)].filter(Boolean).join(' · '), field: 'file.Dimensions'};
        return s;
    }

    return {read, LABELS, labelOf, hexPreview, valueText, dateParts, frDateTime, GROUPS, webpInfo, gifInfo, jpegSize, formatOf, sizeText, coordText};
});
