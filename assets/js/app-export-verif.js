/* LCNDA — 🔎 Rouvrir un fichier exporté : est-il entier, que contient-il ? Des calculs seulement (aucun écran, aucune connexion).
 *
 *  LCNDA_EXPORT_VERIF.lire(blob, nom, {table}) → Promise<{sorte, ok, pourquoi, compte, version, accents, longues, propres, dedans}>
 *    ok       : true (entier), false (voir pourquoi), null (sorte de fichier que l'app ne sait pas rouvrir)
 *    pourquoi : 'vide' (0 octet) · 'coupe' (il manque la fin) · 'message' (un message d'erreur à la place des données) · 'abime' (illisible)
 *    compte   : {persons, families, events, media, sources, notes, places, changes, items…} : ce qui est vraiment dans le fichier
 *    GEDCOM   : version ('7.0', '5.5.1'…), accents ('utf-8' ou ce qui est écrit), longues (lignes de plus de 255 signes, avant la version 7), propres (balises propres à un logiciel)
 *  Écran : app-export-fenetre.js. Essais : tests/test-export-diagnostic.js.
 */
(function (root, make) {
    const api = make();
    if (typeof module === 'object' && module.exports) module.exports = api; else root.LCNDA_EXPORT_VERIF = api;
})(typeof self !== 'undefined' ? self : this, function () {
    'use strict';
    const GROS = 150 * 1048576, BOUT = 66000; // au-delà : seulement le début et la fin
    const octets = async (b, a = 0, z = b.size) => new Uint8Array(await b.slice(Math.max(0, a), z).arrayBuffer());
    const debute = (u, s, at = 0) => { for (let i = 0; i < s.length; i++) if (u[at + i] !== (typeof s === 'string' ? s.charCodeAt(i) : s[i])) return false; return true; };
    const dernier = (u, s) => { for (let i = u.length - s.length; i >= 0; i--) if (debute(u, s, i)) return i; return -1; };
    const fois = (t, re) => { let n = 0; re.lastIndex = 0; while (re.exec(t)) n++; return n; };
    const nombre = (u, at, n) => { let v = 0; for (let i = n - 1; i >= 0; i--) v = v * 256 + u[at + i]; return v; };

    /** le texte et sa façon d'écrire les accents */
    function texte(u) {
        if (debute(u, [0xFF, 0xFE]) || debute(u, [0xFE, 0xFF])) return {t: new TextDecoder(u[0] === 0xFF ? 'utf-16le' : 'utf-16be').decode(u), accents: 'utf-16'};
        try { return {t: new TextDecoder('utf-8', {fatal: true}).decode(u).replace(/^\uFEFF/, ''), accents: 'utf-8'}; }
        catch (_) { return {t: new TextDecoder('windows-1252').decode(u), accents: 'autre'}; }
    }
    /** le message d'erreur du serveur, seul ou collé à la fin : le faux fichier des versions 0.12.0 et plus anciennes */
    const messageErreur = t => /(?:^|[\r\n"}\]>]|\s)\{"error":"(?:[^"\\]|\\.)*"(?:,"[a-z_]+":(?:"(?:[^"\\]|\\.)*"|[^,{}"]+))*\}\s*$/.test(t.slice(-4000));

    async function degonfle(u, sorte) {
        const s = new Blob([u]).stream().pipeThrough(new DecompressionStream(sorte));
        return new Uint8Array(await new Response(s).arrayBuffer());
    }

    /* ─── tableur ─── */
    const PARTIES = {PERSONNES: 'persons', EVENEMENTS: 'events', MEDIAS: 'media', 'JOURNAL DES MODIFICATIONS': 'changes'};
    /** nombre de lignes par partie (« ## NOM ») ; entre guillemets, un retour à la ligne ne compte pas ; entier : aucun guillemet resté ouvert, autant de colonnes à la dernière ligne qu'au titre */
    function tableur(t, table = 'persons') {
        const compte = {}; let cle = table, tete = true, debut = 0, dans = false, vide = true, sep = 0, voulu = 0, vu = 0;
        const fin = i => {
            if (!vide) {
                const m = /^"?## ([A-Z ]+)"?/.exec(t.slice(debut, Math.min(i, debut + 60)));
                if (m) { cle = PARTIES[m[1].trim()] || m[1].trim(); compte[cle] = 0; tete = true; }
                else if (tete) { tete = false; compte[cle] = compte[cle] || 0; voulu = vu = sep; }
                else { compte[cle]++; vu = sep; }
            }
            debut = i + 1; vide = true; sep = 0;
        };
        for (let i = 0; i < t.length; i++) {
            const c = t.charCodeAt(i);
            if (c === 34) { dans = !dans; vide = false; }
            else if (dans) continue;
            else if (c === 10) fin(i);
            else if (c !== 13) { vide = false; if (c === 44 || c === 59 || c === 9) sep++; }
        }
        fin(t.length);
        return {compte, entier: !dans && !tete && vu >= voulu};
    }

    /* ─── GEDCOM ─── */
    function gedcom(t, accents) {
        const tete = t.slice(0, 6000), v = /^\s*1 GEDC\s*[\r\n]+(?:\s*[3-9][^\r\n]*[\r\n]+)*\s*2 VERS ([^\r\n]+)/m.exec(tete), dit = /^\s*1 CHAR ([^\r\n]+)/m.exec(tete);
        const version = v ? v[1].trim() : '';
        let longues = 0, propres = 0;
        for (let a = 0; a < t.length && !/^7/.test(version);) { // (le GEDCOM 7 n'a plus de limite)
            let z = t.indexOf('\n', a); if (z < 0) z = t.length;
            if (z - a > 256 && z - a - (t[z - 1] === '\r' ? 1 : 0) > 255) longues++;
            a = z + 1;
        }
        propres = fois(t, /^[ \t]*\d+ (?:@[^@\r\n]+@ )?_[A-Z0-9_]+/gm);
        return {sorte: 'ged', version, accents: accents === 'utf-8' && dit && /ANSEL|ANSI|ASCII|MACINTOSH|IBM/i.test(dit[1]) && /[^\x00-\x7F]/.test(t) ? dit[1].trim() : accents,
            longues, propres, compte: {persons: fois(t, /^[ \t]*0 @[^@\r\n]+@ INDI\b/gm), families: fois(t, /^[ \t]*0 @[^@\r\n]+@ FAM\b/gm), sources: fois(t, /^[ \t]*0 @[^@\r\n]+@ SOUR\b/gm)},
            ok: /[\r\n][ \t]*0 TRLR\s*$/.test(t.slice(-200)), pourquoi: 'coupe'};
    }

    /* ─── JSON ─── */
    function donnees(t) {
        let j; try { j = JSON.parse(t); } catch (_) { return {sorte: 'json', ok: false, pourquoi: /[}\]]\s*$/.test(t) ? 'abime' : 'coupe', compte: {}}; }
        const n = k => (Array.isArray(j[k]) ? j[k].length : undefined), compte = {};
        if (j && typeof j.error === 'string' && Object.keys(j).length < 5) return {sorte: 'json', ok: false, pourquoi: 'message', compte};
        if (j && j.type === 'FeatureCollection') return {sorte: 'geojson', ok: true, compte: {items: n('features')}};
        const gx = j && Array.isArray(j.sourceDescriptions) && j.persons; // GEDCOM-X
        for (const k of gx ? ['persons', 'places'] : ['persons', 'families', 'events', 'notes', 'sources', 'places']) if (j && n(k) !== undefined) compte[k] = n(k);
        return {sorte: gx ? 'gedcomx' : 'json', ok: true, compte};
    }

    /* ─── fichiers compressés ─── */
    async function zip(b) {
        const queue = await octets(b, b.size - BOUT), at = dernier(queue, [0x50, 0x4B, 5, 6]);
        if (at < 0) return {sorte: 'zip', ok: false, pourquoi: 'coupe', compte: {}};
        let n = nombre(queue, at + 10, 2), taille = nombre(queue, at + 12, 4), ou = nombre(queue, at + 16, 4);
        if (n === 0xFFFF || ou === 0xFFFFFFFF) return {sorte: 'zip', ok: true, compte: {files: n === 0xFFFF ? undefined : n}, dedans: []}; // plus de 4 Go ou 65 535 fichiers
        if (ou + taille > b.size) return {sorte: 'zip', ok: false, pourquoi: 'coupe', compte: {}};
        const liste = await octets(b, ou, ou + taille), dec = new TextDecoder(), dedans = []; let i = 0;
        while (i + 46 <= liste.length && debute(liste, [0x50, 0x4B, 1, 2], i)) {
            const l = nombre(liste, i + 28, 2);
            dedans.push({nom: dec.decode(liste.subarray(i + 46, i + 46 + l)), par: nombre(liste, i + 10, 2), serre: nombre(liste, i + 20, 4), taille: nombre(liste, i + 24, 4), ou: nombre(liste, i + 42, 4)});
            i += 46 + l + nombre(liste, i + 30, 2) + nombre(liste, i + 32, 2);
        }
        if (dedans.length !== n) return {sorte: 'zip', ok: false, pourquoi: 'abime', compte: {}};
        const compte = {files: dedans.filter(x => !x.nom.endsWith('/')).length}, a = x => dedans.find(y => y.nom === x);
        const ged = a('gedcom.ged'), base = a('genealogie.db');
        if (base) { compte.media = dedans.filter(x => /^media\/./.test(x.nom)).length; return {sorte: 'sauvegarde', ok: base.taille > 0, pourquoi: 'abime', compte, dedans}; }
        if (ged) {
            const h = await octets(b, ged.ou, ged.ou + 30), deb = ged.ou + 30 + nombre(h, 26, 2) + nombre(h, 28, 2);
            let u = await octets(b, deb, deb + ged.serre);
            try { if (ged.par === 8) u = await degonfle(u, 'deflate-raw'); } catch (_) { return {sorte: 'gdz', ok: false, pourquoi: 'abime', compte: {}}; }
            const {t, accents} = texte(u), g = gedcom(t, accents);
            return {...g, sorte: 'gdz', compte: {...g.compte, media: compte.files - 1}, dedans};
        }
        const sorte = a('word/document.xml') ? 'docx' : a('xl/workbook.xml') ? 'xlsx' : a('content.xml') ? 'odt' : a('META-INF/container.xml') ? 'epub' : 'zip';
        return {sorte, ok: true, compte, dedans};
    }

    /* ─── textes à balises ─── */
    function balises(t, nom) {
        const queue = t.slice(-400).trimEnd(), tete = t.slice(0, 3000), f = (sorte, bout, compte = {}) => ({sorte, ok: bout.test(queue), pourquoi: 'coupe', compte});
        if (/^BEGIN:VCALENDAR/.test(tete)) return f('ics', /END:VCALENDAR$/, {items: fois(t, /^BEGIN:VEVENT/gm)});
        if (/^BEGIN:VCARD/.test(tete)) return f('vcf', /END:VCARD$/, {items: fois(t, /^BEGIN:VCARD/gm)});
        if (/^TY {2}- /.test(tete)) return f('ris', /(?:^|\n)ER {2}-\s*$/, {sources: fois(t, /^TY {2}- /gm)});
        if (/^\s*(?:%[^\n]*\n\s*)*@\w+\s*\{/.test(tete)) return f('bib', /\}$/, {sources: fois(t, /^\s*@(?!comment|string|preamble)\w+\s*\{/gim)});
        if (/<svg[\s>]/i.test(tete) && !/<html/i.test(tete)) return f('svg', /<\/svg>\s*(?:<!--[\s\S]*-->\s*)?$/i);
        if (/<kml[\s>]/.test(tete)) return f('kml', /<\/kml>$/, {items: fois(t, /<Placemark[\s>]/g)});
        if (/<graphml[\s>]/.test(tete)) return f('graphml', /<\/graphml>$/, {persons: fois(t, /<node[\s>]/g)});
        if (/<database[\s>]/.test(tete)) return f('gramps', /<\/database>$/, {persons: fois(t, /<person[\s>]/g), families: fois(t, /<family[\s>]/g), events: fois(t, /<event[\s>]/g), sources: fois(t, /<source[\s>]/g)});
        if (/<html[\s>]/i.test(tete)) return f('html', /<\/html>\s*(?:<!--[\s\S]*-->\s*)?$/i);
        return {sorte: /\.md$/i.test(nom) ? 'md' : 'txt', ok: null, compte: {}};
    }

    const lire = async (b, nom = '', o = {}) => { const r = await lit(b, nom, o); if (r && r.ok !== false) r.pourquoi = ''; return r; };
    async function lit(b, nom, o) {
        const vide = {sorte: '', ok: false, pourquoi: 'vide', compte: {}};
        if (!b || !b.size) return vide;
        const u = await octets(b, 0, Math.min(b.size, 4096)), queue = await octets(b, b.size - 4096);
        const f = (sorte, ok, compte = {}) => ({sorte, ok, pourquoi: 'coupe', compte});
        // image : elle s'ouvre (dans un navigateur, si elle n'est pas énorme) ; sinon, sa signature et sa fin. PDF, base : la signature et la fin
        const image = async (sorte, fin, points = b.size * 4) => {
            if (typeof createImageBitmap !== 'function' || points > 4e7) return f(sorte, fin);
            try { const i = await createImageBitmap(b); i.close(); return f(sorte, true); } catch (_) { return {...f(sorte, false), pourquoi: 'abime'}; }
        };
        if (debute(u, [0x89, 0x50, 0x4E, 0x47])) return image('png', dernier(queue, [0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82]) >= 0, (((u[16] * 256 + u[17]) * 256 + u[18]) * 256 + u[19]) * (((u[20] * 256 + u[21]) * 256 + u[22]) * 256 + u[23]));
        if (debute(u, [0xFF, 0xD8, 0xFF])) return image('jpg', dernier(queue, [0xFF, 0xD9]) >= 0);
        if (debute(u, 'GIF8')) return image('gif', dernier(queue, [0x3B]) >= queue.length - 4);
        if (debute(u, 'RIFF') && debute(u, 'WEBP', 8)) return image('webp', nombre(u, 4, 4) + 8 <= b.size);
        if (debute(u, '%PDF-')) return f('pdf', dernier(queue, '%%EOF') >= 0);
        if (debute(u, 'SQLite format 3')) { const page = u[16] * 256 + u[17]; return f('db', b.size >= (page === 1 ? 65536 : page) * (((u[28] * 256 + u[29]) * 256 + u[30]) * 256 + u[31])); }
        if (debute(u, [0x50, 0x4B, 3, 4]) || debute(u, [0x50, 0x4B, 5, 6])) return zip(b);
        if (b.size > GROS) return {sorte: '', ok: null, compte: {}};
        let tout = await octets(b), gz = false;
        if (debute(u, [0x1F, 0x8B])) { try { tout = await degonfle(tout, 'gzip'); gz = true; } catch (_) { return f(/\.gpkg$/i.test(nom) ? 'gpkg' : 'gramps', false); } }
        if (gz && debute(tout, 'data.gramps')) { // .gpkg : un dossier (tar) dont le premier fichier est l'arbre, lui-même serré
            const n = parseInt(new TextDecoder().decode(tout.subarray(124, 136)), 8), dedans = tout.subarray(512, 512 + n);
            try { const r = balises(texte(await degonfle(dedans, 'gzip')).t, 'data.gramps'); return {...r, sorte: 'gpkg'}; } catch (_) { return f('gpkg', false); }
        }
        const {t, accents} = texte(tout);
        if (messageErreur(t) && !/^\s*[{[]/.test(t)) return {sorte: 'txt', ok: false, pourquoi: 'message', compte: {}};
        if (/^\s*0 HEAD\b/.test(t)) return gedcom(t, accents);
        if (/^\s*[{[]/.test(t)) return donnees(t);
        if (/\.csv$/i.test(nom) || /^"?## [A-Z]/.test(t)) { const r = tableur(t, o.table); return {sorte: 'csv', ok: r.entier, pourquoi: 'coupe', compte: r.compte, accents}; }
        return {...balises(t, nom), accents};
    }

    /** ce que l'app devait mettre dans le fichier, et ce qui y est : [{cle, base, fichier, ok}] */
    function comparer(attendu, compte) {
        return Object.keys(attendu || {}).filter(k => compte && compte[k] !== undefined).map(k => ({cle: k, base: attendu[k], fichier: compte[k], ok: attendu[k] === compte[k]}));
    }
    return {lire, comparer, tableur, gedcom, messageErreur, GROS};
});
