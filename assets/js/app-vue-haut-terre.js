/* LCNDA — 🌍 La Terre vue de l'espace, posée dans n'importe quelle carte de l'app (diagrammes « vus d'en haut »).
 *
 * Les images légères (nuit, jour) sont livrées avec l'app : assets/data/vue-terre/ (NASA, domaine public ; scripts/build-vue-terre.py).
 * Elles sont redressées point par point dans la projection de la carte, avec les couleurs choisies, puis mises DANS le dessin (data:) :
 * l'image exportée est donc la même que l'aperçu, sans Internet.
 * Une image plus fine (NASA, IGN) n'est demandée que sur un clic (fine), jamais pour un invité ni en mode consultation ;
 * elle est gardée dans le diagramme (spec.o.vhImgs), pour ne plus être redemandée.
 *
 *   const E = LCNDA_EXT.vuHaut.terre;
 *   E.pose(spec, genre, pr, w, h, {…}) → {svg, attend}      genre : 'nuit' | 'jour' | 'jour+nuit' ; pr : la projection (diagramCartes.fitProj)
 *       tant que l'image n'est pas prête : attend = true et svg = un fond uni ; la sorte rend alors E.attente(spec, W) et le dessin se refait tout seul
 *       couleurs de la nuit : {teinte: 'naturelle' | 'glace' | 'braise' | '#rrggbb', force: 1, fond: '#05070d', seuil: 0…1 (petites lumières effacées), sol: 0…1 (le sol un peu visible)}
 *       couleurs du jour : {gris: 0…1, clair: -1…1, contraste: 1, teinteJour: '#rrggbb', part: 0…1}
 *       'jour+nuit' : {soleil: [lon, lat]} l'endroit où le soleil est au zénith ; soleilA(date) → [lon, lat] ; lumieres: 0…1
 *   E.fine(spec, source, [ouest, sud, est, nord], {px, sur}) → Promise<clé> : demande l'image fine (un clic) et la range dans spec.o.vhImgs
 *   E.photo(spec, clé) → {src, b, w, h, credit} : une image fine déjà rangée · E.posePhoto(spec, clé, pr, w, h, {…}) → {svg, attend} : la même, redressée
 *   E.SOURCES : {clé: {nom, url, zmax, credit, licence, lien, zone}} · E.credit(genre) → la phrase à écrire sous l'image
 * Sans toile de dessin (essais sans navigateur) : un fond uni ; un essai peut en donner une (E.moteur = {toile(w, h), image(chemin) → Promise, data(toile), finesse}).
 * Essai : tests/test-diagrammes-haut.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, V = ext.vuHaut;
    if (!V || V.terre) return;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), RAD = Math.PI / 180;
    const rgb = c => { const n = parseInt(String(c || '#000000').slice(1), 16) || 0; return [n >> 16, n >> 8 & 255, n & 255]; };
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    const DIR = 'assets/data/vue-terre/';
    /** les images livrées : leur zoom et leurs premières tuiles (scripts/build-vue-terre.py) */
    const IMAGES = {'nuit-europe': [6, 29, 17, 10, 9], 'nuit-monde': [4, 0, 0, 16, 12], 'jour-europe': [6, 29, 17, 10, 9], 'jour-monde': [4, 0, 0, 16, 12]};
    const X = (lon, z) => (lon + 180) / 360 * 2 ** z * 256, Y = (lat, z) => { const s = Math.sin(clamp(lat, -85.05, 85.05) * RAD); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z * 256; };
    const GIBS = 'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/', IGN = 'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0';
    const ign = (layer, style, fmt, set = 'PM') => (z, x, y) => `${IGN}&LAYER=${layer}&STYLE=${style}&TILEMATRIXSET=${set}&TILEMATRIX=${z}&TILECOL=${x}&TILEROW=${y}&FORMAT=image/${fmt}`;
    const SOURCES = {
        nuit: {nom: 'La nuit, vue de l’espace', url: (z, x, y) => `${GIBS}VIIRS_Black_Marble/default/2016-01-01/GoogleMapsCompatible_Level8/${z}/${y}/${x}.png`, zmax: 8, site: 'NASA', credit: 'Image : NASA, Black Marble 2016 (domaine public)', lien: 'https://earthobservatory.nasa.gov/features/NightLights'},
        jour: {nom: 'Le jour, vu de l’espace', url: (z, x, y) => `${GIBS}BlueMarble_ShadedRelief_Bathymetry/default//GoogleMapsCompatible_Level8/${z}/${y}/${x}.jpg`, zmax: 8, site: 'NASA', credit: 'Image : NASA, Blue Marble (domaine public)', lien: 'https://visibleearth.nasa.gov/collection/1484/blue-marble'},
        photo: {nom: 'Photo aérienne d’aujourd’hui', url: ign('ORTHOIMAGERY.ORTHOPHOTOS', 'normal', 'jpeg'), zmax: 19, site: 'IGN', credit: 'Photo aérienne : IGN (Licence Ouverte 2.0)', lien: 'https://geoservices.ign.fr/bdortho', zone: [-63.2, -21.5, 55.9, 51.2]},
        photo1950: {nom: 'Photo aérienne de 1950 à 1965', url: ign('ORTHOIMAGERY.ORTHOPHOTOS.1950-1965', 'normal', 'png'), zmax: 18, site: 'IGN', credit: 'Photo aérienne de 1950 à 1965 : IGN (Licence Ouverte 2.0)', lien: 'https://geoservices.ign.fr/bdorthohisto', zone: [-5.3, 41.2, 9.7, 51.2]},
        relief: {nom: 'Relief ombré', url: ign('ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW', 'estompage_grayscale', 'png', 'PM_0_15'), zmax: 15, site: 'IGN', credit: 'Relief : IGN (Licence Ouverte 2.0)', lien: 'https://geoservices.ign.fr/rgealti', zone: [-63.2, -21.5, 55.9, 51.2]},
    };
    const credit = g => (g === 'jour+nuit' ? T('Images : NASA, Blue Marble et Black Marble 2016 (domaine public)') : SOURCES[g] ? T(SOURCES[g].credit) : '');

    /* ═════════ La toile de dessin ═════════ */
    const E = {moteur: null};
    const dom = () => typeof document !== 'undefined' && typeof document.createElement === 'function' && typeof Image !== 'undefined';
    let canOk = null;
    const canvasOk = () => { if (E.moteur) return true; if (canOk === null) { try { canOk = dom() && !!document.createElement('canvas').getContext?.('2d'); } catch (_) { canOk = false; } } return canOk; };
    const toile = (w, h) => { if (E.moteur) return E.moteur.toile(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const image = src => (E.moteur ? E.moteur.image(src) : new Promise((ok, ko) => { const im = new Image(); im.decoding = 'async'; im.onload = () => ok(im); im.onerror = () => ko(new Error(T('Image introuvable.'))); im.src = src; }));

    /* ═════════ Les images chargées, les dessins faits ═════════ */
    const pics = new Map(), done = new Map(), MAX = 24;
    const jeton = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + s.length.toString(36); };
    function load(key, src) { const hit = pics.get(key); if (hit) return hit; const o = {im: null, err: false, p: null}; o.p = image(src).then(im => { o.im = im; }, () => { o.err = true; }); pics.set(key, o); return o; }
    /** les longitudes et latitudes vues dans la boîte */
    function vue(pr, w, h) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i <= 16; i++) for (let j = 0; j <= 16; j++) { let q; try { q = pr.inv(w * i / 16, h * j / 16); } catch (_) { continue; } if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) continue; a = Math.min(a, q[0]); c = Math.max(c, q[0]); b = Math.min(b, q[1]); d = Math.max(d, q[1]); } return Number.isFinite(a) ? [a, b, c, d] : [-180, -60, 180, 80]; }
    const inside = (B, z, x0, y0, nx, ny) => X(B[0], z) >= x0 * 256 && X(B[2], z) <= (x0 + nx) * 256 && Y(B[3], z) >= y0 * 256 && Y(B[1], z) <= (y0 + ny) * 256;
    /** l'image livrée qui couvre la vue */
    const best = (g, B) => { const [z, x, y, nx, ny] = IMAGES[`${g}-europe`]; return inside(B, z, x, y, nx, ny) ? `${g}-europe` : `${g}-monde`; };

    /** les points de l'image source utiles à la vue : {d, w, h, ox, oy, z, tour} */
    function points(im, z, x0, y0, nx, ny, B) {
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, sc = iw / (nx * 256), tour = z === 4 && nx === 16;
        let ax = Math.floor((X(B[0], z) - x0 * 256) * sc) - 2, bx = Math.ceil((X(B[2], z) - x0 * 256) * sc) + 2, ay = Math.floor((Y(B[3], z) - y0 * 256) * sc) - 2, by = Math.ceil((Y(B[1], z) - y0 * 256) * sc) + 2;
        if (tour && (ax < 0 || bx > iw)) { ax = 0; bx = iw; } ax = clamp(ax, 0, iw - 2); bx = clamp(bx, ax + 2, iw); ay = clamp(ay, 0, ih - 2); by = clamp(by, ay + 2, ih);
        const W = bx - ax, H = by - ay, c = toile(W, H), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(im, ax, ay, W, H, 0, 0, W, H);
        return {d: g.getImageData(0, 0, W, H).data, W, H, ox: ax + x0 * 256 * sc, oy: ay + y0 * 256 * sc, sc, z, tour, monde: 2 ** z * 256 * sc};
    }
    /** les couleurs de la nuit : [r, v, b] de l'image → la couleur choisie (le sol bleuté est retiré, les lumières sont renforcées) */
    function nuance(o) {
        const f = clamp(Number(o.force ?? 1) || 0, 0, 4), seuil = clamp(Number(o.seuil) || 0, 0, 1) * 70, sol = clamp(o.sol ?? .5, 0, 1), F = rgb(hexOk(o.fond) ? o.fond : '#05070d'), t = o.teinte || 'naturelle';
        const C = t === 'glace' ? [[120, 165, 215], [226, 240, 255], [255, 255, 255]] : t === 'braise' ? [[190, 40, 12], [255, 138, 34], [255, 236, 170]] : hexOk(t) ? [rgb(t).map(v => v * .7), rgb(t), rgb(t).map(v => v + (255 - v) * .75)] : [[196, 132, 58], [255, 212, 140], [255, 250, 232]];
        return (r, g, b, out) => { const lum = r * .5 + g * .4 + b * .1, bleu = Math.max(0, b - (r + g) / 2), l = clamp((lum - 26 - bleu * 1.2 - seuil) / (200 - seuil), 0, 1), k = clamp(Math.pow(l, .72) * f, 0, 1.6), s = sol * clamp(lum / 60, 0, 1);
            const a = k < .5 ? C[0] : C[1], c = k < .5 ? C[1] : C[2], u = k < .5 ? k * 2 : Math.min(1, (k - .5) * 1.5), al = clamp(k * 2.4, 0, 1);
            for (let i = 0; i < 3; i++) { const base = F[i] + s * [16, 20, 34][i]; out[i] = base + (a[i] + (c[i] - a[i]) * u - base) * al; } };
    }
    function jourFn(o) {
        const gr = clamp(Number(o.gris) || 0, 0, 1), cl = clamp(Number(o.clair) || 0, -1, 1) * 90, ct = clamp(Number(o.contraste ?? 1) || 1, .3, 3), te = hexOk(o.teinteJour) ? rgb(o.teinteJour) : null, pa = clamp(o.part ?? (te ? .5 : 0), 0, 1);
        return (r, g, b, out) => { const y = r * .3 + g * .55 + b * .15, a = [r, g, b]; for (let i = 0; i < 3; i++) { let v = a[i] + (y - a[i]) * gr; v = (v - 110) * ct + 110 + cl; if (te) v += (y / 150 * te[i] - v) * pa; out[i] = v; } };
    }
    /** l'endroit où le soleil est au zénith à cet instant (Date) : longitude, latitude ; précis à un demi-degré */
    function soleilA(date) {
        const j = date.getTime() / 864e5 + 2440587.5 - 2451545, g = (357.529 + .98560028 * j) * RAD, q = 280.459 + .98564736 * j, l = (q + 1.915 * Math.sin(g) + .02 * Math.sin(2 * g)) * RAD, e = (23.439 - 3.6e-7 * j) * RAD;
        const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD, dec = Math.asin(Math.sin(e) * Math.sin(l)) / RAD, eq = ((q - ra) % 360 + 540) % 360 - 180, h = (date.getTime() / 36e5) % 24; let lon = -15 * (h - 12) - eq; lon = ((lon + 540) % 360 + 360) % 360 - 180; return [lon, dec];
    }

    /** redresse une image (Mercator) dans la projection de la carte ; peint(point source → couleur) ; rend une toile */
    function redresse(pr, w, h, k, couches, peint) {
        const W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)), c = toile(W, H), g = c.getContext('2d'), I = g.createImageData(W, H), O = I.data, P = 8, gx = Math.ceil(W / P) + 1, gy = Math.ceil(H / P) + 1, LO = new Float64Array(gx * gy), MY = new Float64Array(gx * gy), LA = new Float64Array(gx * gy);
        for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { let q = null; try { q = pr.inv(i * P / k, j * P / k); } catch (_) { q = null; } const n = j * gx + i; if (!q || !Number.isFinite(q[0]) || !Number.isFinite(q[1])) { LO[n] = NaN; continue; } LO[n] = q[0]; LA[n] = q[1]; const s = Math.sin(clamp(q[1], -85.05, 85.05) * RAD); MY[n] = .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); }
        const col = couches.map(() => [0, 0, 0]), out = [0, 0, 0];
        const lire = (S, lon, my, o) => { let x = (lon + 180) / 360 * S.monde - S.ox, y = my * S.monde - S.oy; if (S.tour) x = ((x % S.monde) + S.monde) % S.monde; x -= .5; y -= .5; const x0 = clamp(Math.floor(x), 0, S.W - 1), y0 = clamp(Math.floor(y), 0, S.H - 1), x1 = Math.min(S.W - 1, x0 + 1), y1 = Math.min(S.H - 1, y0 + 1), u = clamp(x - x0, 0, 1), v = clamp(y - y0, 0, 1), D = S.d, a = (y0 * S.W + x0) * 4, b = (y0 * S.W + x1) * 4, c2 = (y1 * S.W + x0) * 4, d = (y1 * S.W + x1) * 4; for (let i = 0; i < 3; i++) { const m = D[a + i] + (D[b + i] - D[a + i]) * u, n = D[c2 + i] + (D[d + i] - D[c2 + i]) * u; o[i] = m + (n - m) * v; } };
        for (let y = 0, n = 0; y < H; y++) { const j = Math.floor(y / P), v = (y - j * P) / P; for (let x = 0; x < W; x++, n += 4) {
            const i = Math.floor(x / P), u = (x - i * P) / P, a = j * gx + i, b = a + 1, c2 = a + gx, d = c2 + 1; let la = LO[a], lb = LO[b], lc = LO[c2], ld = LO[d], lon, my, lat;
            if (la !== la || lb !== lb || lc !== lc || ld !== ld || Math.abs(la - lb) > 90 || Math.abs(la - lc) > 90 || Math.abs(la - ld) > 90) { let q = null; try { q = pr.inv(x / k, y / k); } catch (_) { q = null; } if (!q || q[0] !== q[0] || q[1] !== q[1]) continue; lon = q[0]; lat = q[1]; const s = Math.sin(clamp(lat, -85.05, 85.05) * RAD); my = .5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI); }
            else { const f = 1 - u, e = 1 - v; lon = (la * f + lb * u) * e + (lc * f + ld * u) * v; my = (MY[a] * f + MY[b] * u) * e + (MY[c2] * f + MY[d] * u) * v; lat = (LA[a] * f + LA[b] * u) * e + (LA[c2] * f + LA[d] * u) * v; }
            for (let s = 0; s < couches.length; s++) lire(couches[s], lon, my, col[s]);
            peint(col, lon, lat, out); O[n] = clamp(out[0], 0, 255); O[n + 1] = clamp(out[1], 0, 255); O[n + 2] = clamp(out[2], 0, 255); O[n + 3] = 255; } }
        g.putImageData(I, 0, 0); return c;
    }
    const enData = (c, q = .84, type = 'image/jpeg') => (E.moteur?.data ? E.moteur.data(c, type, q) : c.toDataURL(type, q));
    const imgSvg = (src, w, h, x = 0, y = 0) => `<image x="${x}" y="${y}" width="${Math.round(w * 10) / 10}" height="${Math.round(h * 10) / 10}" preserveAspectRatio="none" href="${src}"/>`;
    const vide = (w, h, c) => `<rect width="${Math.round(w)}" height="${Math.round(h)}" fill="${c}"/>`;
    /** la vue, en quelques nombres : deux projections qui donnent les mêmes points donnent la même image */
    const signe = (pr, w, h) => [[0, 0], [w, 0], [0, h], [w, h], [w / 2, h / 2], [w / 3, h / 4]].map(([x, y]) => { try { return pr.inv(x, y).map(v => Math.round(v * 1e4)).join(','); } catch (_) { return '-'; } }).join(';');
    const garde = (key, v) => { done.set(key, v); if (done.size > MAX) done.delete(done.keys().next().value); return v; };
    const flou = (w, h) => E.moteur?.finesse || clamp(Math.min(2, 1900 / Math.max(w, h)), .5, 2); // un essai peut demander une image plus petite

    function pose(spec, genre, pr, w, h, o = {}) {
        const nuitOn = genre !== 'jour', fond = genre === 'nuit' ? (hexOk(o.fond) ? o.fond : '#05070d') : '#17406b';
        if (!canvasOk()) return {svg: vide(w, h, fond), attend: false};
        const key = jeton(JSON.stringify([genre, Math.round(w), Math.round(h), signe(pr, w, h), o])); if (done.has(key)) return {svg: done.get(key), attend: false};
        const B = vue(pr, w, h), noms = genre === 'jour+nuit' ? [best('jour', B), best('nuit', B)] : [best(genre, B)], L = noms.map(n => load(n, DIR + n + '.webp'));
        if (L.some(l => l.err)) return {svg: vide(w, h, fond), attend: false, erreur: true};
        if (L.some(l => !l.im)) return {svg: vide(w, h, fond), attend: true, quand: Promise.all(L.map(l => l.p))};
        const S = L.map((l, i) => points(l.im, ...IMAGES[noms[i]], B)), nu = nuitOn ? nuance(o) : null, jo = genre !== 'nuit' ? jourFn(o) : null; let peint;
        if (genre === 'nuit') peint = (c, a, b, out) => nu(c[0][0], c[0][1], c[0][2], out); else if (genre === 'jour') peint = (c, a, b, out) => jo(c[0][0], c[0][1], c[0][2], out);
        else { const [sl, sd] = (o.soleil || [0, 0]).map(v => v * RAD), li = clamp(o.lumieres ?? 1, 0, 1), J = [0, 0, 0], N = [0, 0, 0]; peint = (c, lon, lat, out) => { const f = lat * RAD, s = Math.sin(f) * Math.sin(sd) + Math.cos(f) * Math.cos(sd) * Math.cos(lon * RAD - sl), t = clamp((s + .1) / .22, 0, 1), u = t * t * (3 - 2 * t); jo(c[0][0], c[0][1], c[0][2], J); nu(c[1][0], c[1][1], c[1][2], N); for (let i = 0; i < 3; i++) { const nn = [5, 8, 18][i] + J[i] * .07 + Math.max(0, N[i] - [5, 7, 13][i]) * li; out[i] = nn + (J[i] * (.72 + .34 * clamp(s, 0, 1)) - nn) * u; } }; }
        const c = redresse(pr, w, h, flou(w, h), S, peint);
        return {svg: garde(key, imgSvg(enData(c), w, h)), attend: false};
    }
    /** ce que la sorte rend tant que l'image arrive : le dessin se refait tout seul (l'export l'attend aussi) */
    function attente(spec, W, h, quand) { const t = ext.diagramTard; return t?.attendre ? t.attendre(spec, W, h || Math.round(W / V.ratio(spec)), quand || Promise.all([...pics.values()].map(p => p.p)), T('Chargement de l’image…')) : {h: h || Math.round(W / 1.5), svg: ''}; }

    /* ═════════ Une image plus fine, sur un clic ═════════ */
    const invite = () => dom() && !!(document.body?.classList?.contains('is-kiosk') || root.LCNDA_GUEST || document.documentElement?.classList?.contains('base-readonly'));
    const TAILLE = 1150000; // le diagramme entier tient sous 1,5 Mo (lib/diagrams.php)
    async function fine(spec, source, B, {px = 1300, sur = null, tuiles = 90} = {}) {
        const S = SOURCES[source]; if (!S) throw new Error(T('Image inconnue.')); if (invite()) throw new Error(T('En mode consultation, rien n’est demandé sur Internet.'));
        if (S.zone && (B[2] < S.zone[0] || B[0] > S.zone[2] || B[3] < S.zone[1] || B[1] > S.zone[3])) throw new Error(T('Ce service ne couvre que la France : choisis un lieu en France.'));
        if (!canvasOk()) throw new Error(T('Le dessin d’image n’est pas disponible ici.'));
        let z = clamp(Math.ceil(Math.log2(px / 256 * 360 / Math.max(1e-7, B[2] - B[0]))), 1, S.zmax); const cadre = zz => [X(B[0], zz), Y(B[3], zz), X(B[2], zz), Y(B[1], zz)], nb = zz => { const c = cadre(zz); return (Math.floor(c[2] / 256) - Math.floor(c[0] / 256) + 1) * (Math.floor(c[3] / 256) - Math.floor(c[1] / 256) + 1); };
        while (z > 1 && nb(z) > tuiles) z--; const [ax, ay, bx, by] = cadre(z), list = []; for (let x = Math.floor(ax / 256); x <= Math.floor(bx / 256); x++) for (let y = Math.floor(ay / 256); y <= Math.floor(by / 256); y++) list.push([x, y]);
        const W = Math.max(2, Math.round(bx - ax)), H = Math.max(2, Math.round(by - ay)), k = Math.min(1, px / Math.max(W, H)), c = toile(Math.round(W * k), Math.round(H * k)), g = c.getContext('2d'); g.fillStyle = '#e4e7ec'; g.fillRect(0, 0, c.width, c.height); /* une tuile qui manque reste gris clair, pas noire */ let n = 0, ok = 0, i = 0;
        const un = async () => { while (i < list.length) { const [x, y] = list[i++]; try { const r = await fetch(S.url(z, x, y), {credentials: 'omit', referrerPolicy: 'no-referrer'}); if (!r.ok) throw new Error(String(r.status)); const bl = await r.blob(), im = E.moteur ? await E.moteur.image(bl) : await createImageBitmap(bl); g.drawImage(im, (x * 256 - ax) * k, (y * 256 - ay) * k, 256 * k + .6, 256 * k + .6); ok++; } catch (_) { /* une tuile qui manque : un trou, pas un échec */ } sur?.(++n / list.length); } };
        await Promise.all(Array.from({length: Math.min(6, list.length)}, un)); if (!ok) throw new Error(T('L’image n’a pas pu être demandée : vérifie la connexion, puis réessaie.'));
        let q = .82, src = enData(c, q); while (src.length > TAILLE * .75 && q > .4) { q -= .12; src = enData(c, q); }
        const key = `${source}-${jeton(JSON.stringify([source, B.map(v => Math.round(v * 1e5)), px]))}`; spec.o = spec.o || {}; const old = spec.o.vhImgs && typeof spec.o.vhImgs === 'object' ? spec.o.vhImgs : {}, all = {...old, [key]: {src, s: source, b: B.map(v => Math.round(v * 1e6) / 1e6), z, w: c.width, h: c.height}};
        const poids = () => Object.values(all).reduce((a, v) => a + String(v.src || '').length, 0); for (const kk of Object.keys(all)) { if (poids() <= TAILLE) break; if (kk !== key) delete all[kk]; }
        spec.o.vhImgs = all; return key;
    }
    /** les images fines rangées dans le diagramme, vérifiées (un diagramme importé ne peut rien glisser d'autre) */
    function photo(spec, key) { const p = spec?.o?.vhImgs?.[key]; return p && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(p.src || '')) && Array.isArray(p.b) && p.b.length === 4 && p.b.every(Number.isFinite) ? {...p, credit: credit(p.s)} : null; }
    /** celle qui couvre la vue, la plus fine d'abord */
    const cherche = (spec, source, B) => Object.keys(spec?.o?.vhImgs || {}).map(k => [k, photo(spec, k)]).filter(([, p]) => p && p.s === source && (!B || (p.b[0] <= B[0] + 1e-4 && p.b[1] <= B[1] + 1e-4 && p.b[2] >= B[2] - 1e-4 && p.b[3] >= B[3] - 1e-4))).sort((a, b) => b[1].z - a[1].z)[0]?.[0] || '';
    function posePhoto(spec, key, pr, w, h, o = {}) {
        const p = photo(spec, key); if (!p || !canvasOk()) return {svg: vide(w, h, '#7d8a72'), attend: false}; const k0 = jeton(JSON.stringify([key, Math.round(w), Math.round(h), signe(pr, w, h), o])); if (done.has(k0)) return {svg: done.get(k0), attend: false};
        const l = load('p:' + key, p.src); if (l.err) return {svg: vide(w, h, '#7d8a72'), attend: false}; if (!l.im) return {svg: vide(w, h, '#7d8a72'), attend: true, quand: l.p};
        const iw = l.im.naturalWidth || l.im.width, ih = l.im.naturalHeight || l.im.height, c = toile(iw, ih), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(l.im, 0, 0); const mw = X(p.b[2], 0) - X(p.b[0], 0), monde = iw / mw * 256;
        const S = {d: g.getImageData(0, 0, iw, ih).data, W: iw, H: ih, ox: X(p.b[0], 0) / 256 * monde, oy: Y(p.b[3], 0) / 256 * monde, monde, tour: false}, f = p.s === 'nuit' ? nuance(o) : jourFn(o);
        return {svg: garde(k0, imgSvg(enData(redresse(pr, w, h, flou(w, h), [S], (q, a, b, out) => f(q[0][0], q[0][1], q[0][2], out))), w, h)), attend: false};
    }
    Object.assign(E, {pose, attente, fine, photo, posePhoto, cherche, credit, soleilA, SOURCES, IMAGES, vue, invite, canvasOk, _vide: () => { pics.clear(); done.clear(); }});
    V.terre = E;
})();
