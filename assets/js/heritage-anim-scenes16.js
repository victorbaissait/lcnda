/* LCNDA — 🎞 Studio d'animation : 32 sortes de scènes de plus (maquettes approuvées : docs/design/animations-douze.html, animations-cartes.html).
 *   🚂 voyage16      le voyage en diligence, train, bateau : un véhicule d'époque suit la route d'une vie, le temps de trajet compte
 *                    (vitesses du « Temps de trajet de l'époque », ext.diagramCartesPlus4.MODES ; le bateau : coches d'eau et vapeurs) ;
 *   🚶 cortege16     le cortège des générations : la lignée directe défile, une silhouette après l'autre, nom et dates ;
 *   🏘 village16     le village qui change : les maisons des recensements (sinon des résidences) apparaissent et s'en vont, la population compte ;
 *   🌗 naissance16   le jour de la naissance : le ciel de ce jour (lever, coucher, phase de la Lune : ext.diagramPousses) et la météo
 *                    d'autrefois si elle est installée, sinon « météo non connue » ;
 *   🕰 remonte16     la machine à remonter le temps : les années reculent, les photos de chaque époque défilent, la carte de l'ancêtre ;
 *   🧩 preuve16      le puzzle de la preuve : les pièces d'un dossier de preuve arrivent, puis la conclusion ;
 *   📖 album16       l'album qui se feuillette : pages cornées qui tournent, photos et légendes d'un album ;
 *   🖼 groupe16      la photo de groupe qui se présente : la caméra va de visage en visage DÉJÀ nommé, bandeau nom (aucune détection) ;
 *   📮 postale16     la carte postale qui se retourne : recto, retournement, verso et son texte, puis la route de l'envoi ;
 *   🎙 voix16        la voix sur la photo : la transcription s'allume mot à mot (heures des lignes du Studio son, sinon mots répartis) ;
 *   💰 prix16        le prix qui monte : un panier (pain, journée de travail, vache…) au prix de l'époque et en euros d'aujourd'hui ;
 *   🧬 adn16         l'ADN qui se dilue : la part théorique de chaque ancêtre, divisée par deux à chaque génération ;
 *   🌳 arbre3d16     l'arbre en 3D qui tourne : les générations en étages, la caméra tourne autour ;
 *   🎞 generique16   le générique de fin : les personnes du film (montrables), les sources, les archives, la musique ;
 *   📺 intertitre16  le carton du film muet (et le modèle « Le film muet » : noir et blanc, grain, cartons entre les scènes) ;
 *   🧭 sommaire16    le sommaire animé : les chapitres du film sur une frise, la caméra voyage de l'un à l'autre ;
 *   ⏩ recherche16   ma recherche en accéléré : l'éventail se remplit dans l'ordre où chaque ancêtre a été trouvé, la date défile ;
 *   🏛 musee16       la visite du musée : salle après salle, étage par étage, la caméra s'arrête devant chaque objet et son cartel ;
 *   📋 recensement16 le recensement qui se remplit : la feuille s'écrit ligne à ligne ;
 *   🔤 prenoms16     les prénoms qui pleuvent : un nuage de prénoms par décennie ;
 *   🛡 blason16      le blason qui se construit : les quartiers d'ascendance posés un à un ;
 *   ⚔️ soldat16      le parcours du soldat : unités, batailles, blessures sur la carte, une frise en même temps ;
 *   ⚖️ succession16  la succession qui se partage : les parts coulent vers chaque héritier ;
 *   🖼 mosaique16    le portrait en mosaïque : les photos de famille se rangent en portrait (calcul local sur les vignettes) ;
 *   💒 mariage16     le jour du mariage : l'heure, les témoins qui arrivent, les signatures, la météo connue ;
 *   🕯 veillee16     la veillée de la Toussaint : une bougie par ancêtre décédé, génération après génération ;
 *   🎀 parrain16     le prénom transmis : le prénom passe de parrain (marraine) à filleul, comme un relais ;
 *   🧳 valise16      la valise de l'émigrant : les objets tombent dans la valise, qui part sur la route d'une vie ;
 *   🎁 trouvailles16 mes trouvailles de l'année (et la rétrospective) : les vivants seulement comptés ;
 *   🕵️ mur16         le mur d'enquête qui se tisse : fiches épinglées, puis les fils rouges dans l'ordre où ils ont été tirés ;
 *   💌 fairepart16   le faire-part animé : naissance, mariage, cousinade (les modèles du 📰 faire-part, ext.cardInternals) ;
 *   📚 livre16       la bande-annonce du livre de famille : les pages se composent, les chapitres paraissent.
 * Contrat : ext.animSceneTypes (heritage-anim-render.js) — prepare() lit les données d'après la RECETTE de la scène (personne, album, dossier…,
 * jamais les données figées : relues à l'ouverture du Studio et par « ↻ Refaire avec les données », réglages et points ◆ gardés) ; draw() pose
 * le fond (« le dessin entier ») ; over() pose CHAQUE élément par fx() : ✎ police, taille, graisse, italique, couleur, place, alignement,
 * forme, opacité, lueur, ombre — et ◆ animable. Dessin image par image (aucun hasard : hash du numéro) : aperçu = vidéo.
 * Données : api.php?action=as16_data (lib/anim_scenes16.php) : jamais un vivant ni une fiche confidentielle (nom seul d'un vivant dans un
 * bandeau de photo de groupe, comme les bandeaux nom). Hors ligne. API : LCNDA_EXT.animScenes16 ; essai : tests/test-anim-scenes16.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (k, v) => (root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(k, v) : String(k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? ''));
    const A = () => root.LCNDA_APP;
    const RN = () => ext.animRender;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const lerp = (a, b, k) => a + (b - a) * k;
    const num = v => (v === null || v === undefined || v === '' ? NaN : Number(v));
    const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
    const colOr = (v, d) => (isHex(v) ? v : d);
    const hash = (n, s = 0) => { const x = Math.sin(n * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
    const hstr = str => { let h = 2166136261; for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
    const seg = (P, a, b) => clamp((P - a) / ((b - a) || 1e-9), 0, 1);
    const fmtN = (n, d = 0) => { try { return Number(n).toLocaleString(root.document?.documentElement?.lang || 'fr', {maximumFractionDigits: d, minimumFractionDigits: 0}); } catch (_) { return String(Math.round(n)); } };
    const EASE = {linear: x => x, smooth: x => x * x * (3 - 2 * x), inout: x => (x < .5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2), out: x => 1 - (1 - x) ** 3, in: x => x * x * x};
    const outBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * (x - 1) ** 3 + c1 * (x - 1) ** 2; };
    const bounce = x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375; return n * (x -= 2.625 / d) * x + .984375; };
    const KM = (a, b) => { const r = Math.PI / 180, d1 = (b.lat - a.lat) * r, d2 = (b.lon - a.lon) * r, x = Math.sin(d1 / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(d2 / 2) ** 2; return 12742 * Math.asin(Math.min(1, Math.sqrt(x))); };
    const okLL = p => p && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lon)) && Math.abs(p.lat) <= 85 && !(Number(p.lat) === 0 && Number(p.lon) === 0);
    const lifeY = p => (p ? [p.by || '', p.dy || ''].filter(Boolean).join(' – ') || (p.by ? String(p.by) : '') : '');

    /* ═════ ✎ les éléments (scene.els : même contrat que le Studio, plus italique, alignement, forme, lueur, ombre) ═════ */
    const POS9 = ['tl', 'tc', 'tr', 'ml', 'mc', 'mr', 'bl', 'bc', 'br'];
    const elc = (s, k) => { const e = s?.els?.[k]; return e && typeof e === 'object' ? e : {}; };
    const elSize = c => clamp(Number(c.size) || 1, .2, 6);
    const elOp = c => (c.op === undefined || c.op === null || c.op === '' || !Number.isFinite(Number(c.op)) ? 1 : clamp(Number(c.op), 0, 1));
    const elWeight = (c, w) => ([300, 400, 500, 600, 700, 800, 900].includes(Number(c.weight)) ? Number(c.weight) : w);
    const fontOf = (s, c, base) => { const F = RN()?.FONT; return (c.font && F?.[c.font]) || (s.fontKey && F?.[s.fontKey]) || base || 'system-ui, sans-serif'; };
    const SERIF = 'Georgia, "Times New Roman", serif', SCRIPT = '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive', MONO = '"Courier New", monospace';
    const placeBox = (pos, w, h, W, H, m) => [pos[1] === 'l' ? m : pos[1] === 'c' ? (W - w) / 2 : W - m - w, pos[0] === 't' ? m : pos[0] === 'm' ? (H - h) / 2 : H - m - h];
    const shapeOf = (c, d) => (typeof c.shape === 'string' && c.shape ? c.shape : d);
    const TXT = ['hide', 'text', 'size', 'color', 'font', 'weight', 'pos', 'move', 'op'], TXL = ['hide', 'size', 'color', 'font', 'weight', 'pos', 'move', 'op'], SHP = ['hide', 'size', 'color', 'move', 'op'], PIC = ['hide', 'size', 'move', 'op'];
    /** un élément : ses réglages du Studio (✎) + ses choix propres (el.opts du Studio : forme, italique) ; lueur, ombre, ◆ : les effets communs */
    const mkEl = (key, icon, label, props, extra = {}) => { const text = props.includes('font'), d = {key, icon, label, props: text ? [...props, 'align'] : props, tx: text, ...extra};
        d.opts = [...(extra.shapes?.length ? [{p: 'shape', label: 'Forme', list: [['', 'Comme au départ'], ...extra.shapes]}] : []), ...(text ? [{p: 'italic', label: 'Italique', list: [['', 'Comme au départ'], ['1', 'Italique'], ['0', 'Droit']]}] : [])];
        delete d.shapes; return d; };
    const italicOf = (c, def) => (c.italic === '1' || c.italic === true ? true : c.italic === '0' || c.italic === false ? false : !!def);
    const elT = (key, icon, label, extra = {}) => mkEl(key, icon, label, extra.field ? TXT : TXL, extra);
    const elS = (key, icon, label, shapes, extra = {}) => mkEl(key, icon, label, SHP, {shapes, ...extra});
    const elP = (key, icon, label, shapes, extra = {}) => mkEl(key, icon, label, PIC, {shapes, ...extra});
    const ELT = {title: elT('title', '🔤', 'Le titre', {field: 'title', hideField: 'showTitle'}), subtitle: elT('subtitle', '🔡', 'Le sous-titre', {field: 'subtitle'})};

    /** un texte (une ou plusieurs lignes) à sa place de départ, réglable ; → son cadre */
    function tx(g, s, c, lines, o) {
        const L = (Array.isArray(lines) ? lines : [lines]).map(t => String(t ?? '')).filter(t => t !== ''); if (!L.length) return null;
        const sz = Math.max(3, o.size * elSize(c)), f = fontOf(s, c, o.font), wt = elWeight(c, o.weight || 600), it = italicOf(c, o.italic) ? 'italic ' : '';
        g.font = `${it}${wt} ${sz}px ${f}`;
        const maxW = o.maxW || 0, fit = t => { if (!maxW || g.measureText(t).width <= maxW) return t; let u = t; while (u.length > 1 && g.measureText(u + '…').width > maxW) u = u.slice(0, -1); return u + '…'; };
        const LL = L.map(fit), tw = Math.max(...LL.map(t => g.measureText(t).width)), lh = sz * (o.lh || 1.2), bh = lh * LL.length;
        const al = ['left', 'center', 'right'].includes(c.align) ? c.align : (o.align || 'left');
        let bx = al === 'right' ? o.x - tw : al === 'center' ? o.x - tw / 2 : o.x, by = o.base === 'middle' ? o.y - bh / 2 : o.base === 'bottom' ? o.y - bh : o.y;
        if (POS9.includes(c.pos)) [bx, by] = placeBox(c.pos, tw, bh, o.W, o.H, o.W * .04);
        g.fillStyle = colOr(c.color, o.color || '#ffffff'); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
        LL.forEach((t, i) => { const w = g.measureText(t).width, x = al === 'right' ? bx + tw - w : al === 'center' ? bx + (tw - w) / 2 : bx; g.fillText(t, x, by + sz * .88 + i * lh); });
        return {x: bx, y: by, w: tw, h: bh};
    }
    /** un texte qui s'écrit (k = 0 → 1 : la part des lettres montrées) */
    const typed = (t, k) => { const a = [...String(t || '')]; return a.slice(0, Math.round(a.length * clamp(k, 0, 1))).join(''); };
    /** dessiner un élément : ses effets (fx : lueur, ombre, teinte, masque, ◆), son décalage, son opacité ; fn(gx, c) → son cadre */
    async function EL(C, key, fn) {
        const c0 = elc(C.s, key); if (c0.hide) return null;
        const draw = async gx => {
            const c = elc(C.s, key); if (c.hide) return null;
            const dx = clamp(Number(c.dx) || 0, -1, 1) * C.W, dy = clamp(Number(c.dy) || 0, -1, 1) * C.H, a0 = gx.globalAlpha;
            gx.save(); gx.globalAlpha = a0 * elOp(c); gx.translate(dx, dy);
            let b = null; try { b = await fn(gx, c); } finally { gx.restore(); gx.globalAlpha = a0; }
            return b && Number.isFinite(b.x) ? {x: b.x + dx, y: b.y + dy, w: b.w, h: b.h} : null;
        };
        return C.fx ? C.fx(key, draw) : draw(C.g);
    }
    const unionBox = list => { const L = list.filter(b => b && Number.isFinite(b.x)); if (!L.length) return null; const x0 = Math.min(...L.map(b => b.x)), y0 = Math.min(...L.map(b => b.y)), x1 = Math.max(...L.map(b => b.x + b.w)), y1 = Math.max(...L.map(b => b.y + b.h)); return {x: x0, y: y0, w: x1 - x0, h: y1 - y0}; };

    /* ═════ les formes (silhouettes, maisons, écus, pièces, cadres, points, véhicules) ═════ */
    function person(g, x, y, h, {shape = 'person', color = '#fff', walk = 0, sex = 'u'} = {}) { // (x, y) : les pieds
        g.fillStyle = color; g.strokeStyle = color;
        if (shape === 'circle') { g.beginPath(); g.arc(x, y - h * .5, h * .3, 0, Math.PI * 2); g.fill(); return; }
        if (shape === 'pawn') { g.beginPath(); g.arc(x, y - h * .82, h * .14, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x - h * .1, y - h * .68); g.lineTo(x + h * .1, y - h * .68); g.lineTo(x + h * .22, y); g.lineTo(x - h * .22, y); g.closePath(); g.fill(); return; }
        if (shape === 'frame') { g.lineWidth = Math.max(1, h * .04); g.strokeRect(x - h * .28, y - h, h * .56, h * .74); g.beginPath(); g.arc(x, y - h * .74, h * .11, 0, Math.PI * 2); g.fill(); g.fillRect(x - h * .17, y - h * .55, h * .34, h * .2); return; }
        const sw = Math.sin(walk * Math.PI * 2) * .35, lw = Math.max(1.5, h * .075);
        g.beginPath(); g.arc(x, y - h * .87, h * .11, 0, Math.PI * 2); g.fill();
        g.lineCap = 'round'; g.lineWidth = lw;
        if (sex === 'f' && shape !== 'stick') { g.beginPath(); g.moveTo(x - h * .09, y - h * .72); g.lineTo(x + h * .09, y - h * .72); g.lineTo(x + h * .2, y - h * .3); g.lineTo(x - h * .2, y - h * .3); g.closePath(); g.fill(); }
        else { g.beginPath(); g.moveTo(x, y - h * .74); g.lineTo(x, y - h * .4); g.stroke(); }
        g.beginPath(); g.moveTo(x, y - h * .68); g.lineTo(x + Math.sin(-sw) * h * .26, y - h * .45); g.moveTo(x, y - h * .68); g.lineTo(x + Math.sin(sw) * h * .26, y - h * .45); g.stroke();
        g.beginPath(); g.moveTo(x, y - h * .4); g.lineTo(x + Math.sin(sw) * h * .3, y); g.moveTo(x, y - h * .4); g.lineTo(x - Math.sin(sw) * h * .3, y); g.stroke();
    }
    function house(g, x, y, w, {shape = 'house', color = '#e8d9b8', roof = '#a0442c', ink = '#000'} = {}) { // (x, y) : le bas, au milieu
        const h = w * .75; g.lineWidth = Math.max(1, w * .04); g.strokeStyle = ink;
        if (shape === 'dot') { g.fillStyle = color; g.beginPath(); g.arc(x, y - w / 2, w / 2, 0, Math.PI * 2); g.fill(); return; }
        if (shape === 'square') { g.fillStyle = color; g.fillRect(x - w / 2, y - w, w, w); g.strokeRect(x - w / 2, y - w, w, w); return; }
        g.fillStyle = color; g.fillRect(x - w / 2, y - h * .62, w, h * .62); g.strokeRect(x - w / 2, y - h * .62, w, h * .62);
        g.fillStyle = roof; g.beginPath();
        if (shape === 'cottage') { g.moveTo(x - w * .6, y - h * .6); g.quadraticCurveTo(x, y - h * 1.45, x + w * .6, y - h * .6); }
        else { g.moveTo(x - w * .62, y - h * .6); g.lineTo(x, y - h * 1.15); g.lineTo(x + w * .62, y - h * .6); }
        g.closePath(); g.fill(); g.stroke();
        g.fillStyle = ink; g.fillRect(x - w * .1, y - h * .34, w * .2, h * .34);
    }
    function shieldPath(g, x, y, w, h, shape = 'heater') {
        g.beginPath();
        if (shape === 'round') { g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); return; }
        if (shape === 'lozenge') { g.moveTo(x + w / 2, y); g.lineTo(x + w, y + h / 2); g.lineTo(x + w / 2, y + h); g.lineTo(x, y + h / 2); g.closePath(); return; }
        if (shape === 'square') { g.rect(x, y, w, h); return; }
        g.moveTo(x, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h * .55); g.quadraticCurveTo(x + w, y + h * .9, x + w / 2, y + h); g.quadraticCurveTo(x, y + h * .9, x, y + h * .55); g.closePath();
    }
    function piecePath(g, x, y, w, h, shape, i) {
        g.beginPath();
        if (shape === 'round') { g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); return; }
        if (shape === 'hex') { for (let k = 0; k < 6; k++) { const a = Math.PI / 3 * k, px = x + w / 2 + Math.cos(a) * w / 2, py = y + h / 2 + Math.sin(a) * h / 2; if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.closePath(); return; }
        if (shape === 'square') { g.rect(x, y, w, h); return; }
        const k = Math.min(w, h) * .14, up = i % 2 ? 1 : -1, rt = (i >> 1) % 2 ? 1 : -1;
        g.moveTo(x, y); g.lineTo(x + w * .4, y); g.arc(x + w / 2, y, k, Math.PI, 0, up > 0); g.lineTo(x + w, y);
        g.lineTo(x + w, y + h * .4); g.arc(x + w, y + h / 2, k, -Math.PI / 2, Math.PI / 2, rt < 0); g.lineTo(x + w, y + h);
        g.lineTo(x, y + h); g.lineTo(x, y); g.closePath();
    }
    function dot(g, x, y, r, shape = 'circle') {
        g.beginPath();
        if (shape === 'square') { g.rect(x - r, y - r, r * 2, r * 2); return; }
        if (shape === 'diamond') { g.moveTo(x, y - r * 1.3); g.lineTo(x + r * 1.3, y); g.lineTo(x, y + r * 1.3); g.lineTo(x - r * 1.3, y); g.closePath(); return; }
        if (shape === 'star') { for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * .55 : r * 1.4; if (k) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); return; }
        if (shape === 'cross') { const t = r * .4; g.rect(x - t, y - r * 1.2, t * 2, r * 2.4); g.rect(x - r * 1.2, y - t, r * 2.4, t * 2); return; }
        g.arc(x, y, r, 0, Math.PI * 2);
    }
    /** un cadre d'image : simple, polaroïd, coins photo, rond, ovale, doré */
    function framed(g, im, x, y, w, h, shape = 'plain', {paper = '#ffffff', ink = '#000000', fill = 'cover'} = {}) {
        g.save();
        const pad = shape === 'polaroid' ? w * .05 : shape === 'gold' ? w * .06 : 0, bot = shape === 'polaroid' ? h * .16 : pad;
        if (shape === 'polaroid' || shape === 'gold') { g.fillStyle = shape === 'gold' ? '#b8860b' : paper; g.fillRect(x - pad, y - pad, w + pad * 2, h + pad + bot); g.strokeStyle = ink; g.lineWidth = Math.max(1, w * .006); g.strokeRect(x - pad, y - pad, w + pad * 2, h + pad + bot); }
        g.beginPath();
        if (shape === 'round') g.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2); else if (shape === 'oval') g.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); else g.rect(x, y, w, h);
        g.save(); g.clip();
        if (im && im.width) { const r = fill === 'contain' ? Math.min(w / im.width, h / im.height) : Math.max(w / im.width, h / im.height), iw = im.width * r, ih = im.height * r; g.fillStyle = '#000'; if (fill === 'contain') g.fillRect(x, y, w, h); g.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); }
        else { g.fillStyle = '#d8d2c4'; g.fillRect(x, y, w, h); g.fillStyle = '#8a8478'; g.font = `${Math.round(h * .3)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🖼', x + w / 2, y + h / 2); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }
        g.restore();
        g.strokeStyle = ink; g.lineWidth = Math.max(1, w * .006); g.stroke();
        if (shape === 'corners') { g.fillStyle = ink; const k = Math.min(w, h) * .1; [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]].forEach(([cx, cy, sx, sy]) => { g.beginPath(); g.moveTo(cx - sx * k * .2, cy - sy * k * .2); g.lineTo(cx + sx * k, cy - sy * k * .2); g.lineTo(cx - sx * k * .2, cy + sy * k); g.closePath(); g.fill(); }); }
        g.restore();
        return {x: x - pad, y: y - pad, w: w + pad * 2, h: h + pad + bot};
    }
    const VEHICLES = {auto: '', coach: '🐎', train: '🚂', boat: '⛵', steam: '🚢', horse: '🏇', walk: '🚶', car: '🚗', cart: '🛒', dot: '●'};

    /* ═════ les cartes (route d'une vie, envoi d'une carte postale, parcours du soldat, valise) ═════ */
    const mercN = (lon, lat) => { const r = Math.PI / 180, s2 = Math.sin(clamp(lat, -85, 85) * r); return [(lon + 180) / 360, .5 - Math.log((1 + s2) / (1 - s2)) / (4 * Math.PI)]; };
    function viewOf(pts, rect, pad = .78) {
        const ms = pts.map(p => mercN(Number(p.lon), Number(p.lat)));
        let x0 = Math.min(...ms.map(m => m[0])), x1 = Math.max(...ms.map(m => m[0])), y0 = Math.min(...ms.map(m => m[1])), y1 = Math.max(...ms.map(m => m[1]));
        if (!ms.length) { x0 = .49; x1 = .52; y0 = .3; y1 = .33; }
        const minS = .004; if (x1 - x0 < minS) { const c = (x0 + x1) / 2; x0 = c - minS / 2; x1 = c + minS / 2; } if (y1 - y0 < minS) { const c = (y0 + y1) / 2; y0 = c - minS / 2; y1 = c + minS / 2; }
        const k = Math.min(rect.w * pad / (x1 - x0), rect.h * pad / (y1 - y0)), ox = rect.x + rect.w / 2 - (x0 + x1) / 2 * k, oy = rect.y + rect.h / 2 - (y0 + y1) / 2 * k;
        return {k, proj: p => { const m = mercN(Number(p.lon), Number(p.lat)); return [ox + m[0] * k, oy + m[1] * k]; }};
    }
    async function landOf(view) {
        const GC = ext.diagramCartes; if (!GC?.load || typeof Path2D === 'undefined') return null;
        const geo = await Promise.race([GC.load('monde-110m').catch(() => null), new Promise(r => setTimeout(() => r(null), 8000))]); if (!geo?.zones) return null;
        const P2 = new Path2D();
        geo.zones.forEach(z => (z.polys || []).forEach(pp => pp.forEach(r => { if (!r || r.length < 6) return; for (let i = 0; i < r.length; i += 2) { const [x, y] = view.proj({lon: r[i], lat: r[i + 1]}); if (i) P2.lineTo(x, y); else P2.moveTo(x, y); } P2.closePath(); })));
        return P2;
    }
    function drawLand(g, s, st, W, H) {
        const pal = palOf(s); g.fillStyle = pal.bg; g.fillRect(-W, -H, W * 3, H * 3);
        if (st.land && s.land !== 'none') { g.fillStyle = colOr(s.landColor, pal.land); g.fill(st.land, 'evenodd'); g.strokeStyle = pal.mute; g.lineWidth = Math.max(.5, H / 900); g.stroke(st.land); }
        else { g.strokeStyle = pal.grid; g.lineWidth = 1; for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(W * i / 12, 0); g.lineTo(W * i / 12, H); g.moveTo(0, H * i / 12); g.lineTo(W, H * i / 12); g.stroke(); } }
    }
    /** la caméra ◆ du Studio (points de caméra) ; sinon auto (suivre un point, zoom z) */
    function camApply(g, s, p, W, H, auto = null) {
        const R = RN(); const keys = (s.cam?.mode === 'keys' && (s.cam.keys || []).length) || s.cam?.mode === 'kenburns';
        if (keys && R?.camAt) { const c = R.camAt(s.cam, p); const [rx, ry, w] = R.camRect(c, W, H), z = W / w; g.scale(z, z); g.translate(-rx, -ry); return {z, rx, ry}; }
        if (auto && auto.z > 1.001) { const z = auto.z, w = W / z, h = H / z, rx = clamp(auto.x - w / 2, 0, W - w), ry = clamp(auto.y - h / 2, 0, H - h); g.scale(z, z); g.translate(-rx, -ry); return {z, rx, ry}; }
        return {z: 1, rx: 0, ry: 0};
    }
    const polyAt = (pts, k) => { if (!pts.length) return [0, 0, 0]; if (pts.length === 1) return [pts[0][0], pts[0][1], 0]; const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const d = L[L.length - 1] * clamp(k, 0, 1); let i = 1; while (i < L.length - 1 && L[i] < d) i++; const f = (d - L[i - 1]) / ((L[i] - L[i - 1]) || 1); return [lerp(pts[i - 1][0], pts[i][0], f), lerp(pts[i - 1][1], pts[i][1], f), i - 1 + f]; };
    function strokeLine(g, pts, k, {color, width, shape = 'solid'}) {
        if (pts.length < 2) return; const end = polyAt(pts, k);
        g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash(shape === 'dashed' ? [width * 4, width * 3] : shape === 'dotted' ? [width * .1, width * 2.4] : []);
        g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); const n = Math.floor(end[2]); for (let i = 1; i <= n; i++) g.lineTo(pts[i][0], pts[i][1]); g.lineTo(end[0], end[1]); g.stroke(); g.setLineDash([]);
    }

    /* ═════ les allures (mode simple : 3 choix « ✓ · ✗ » par scène) ═════ */
    const LOOKS = {
        nuit: {label: 'Nuit', pro: '✓ très lisible en vidéo, les lueurs ressortent · ✗ sombre à l’impression', bg: '#0d1017', ink: '#ffffff', accent: '#ffcf5a', accent2: '#5aa2ee', mute: '#9aa3b2', land: '#1e2633', grid: 'rgba(255,255,255,.06)', paper: '#f4efe3'},
        clair: {label: 'Clair', pro: '✓ sobre, se lit partout · ✗ moins spectaculaire', bg: '#f6f5f1', ink: '#141414', accent: '#2f6fed', accent2: '#c2410c', mute: '#5f6570', land: '#e1ded5', grid: 'rgba(0,0,0,.06)', paper: '#ffffff'},
        ancien: {label: 'Ancien', pro: '✓ l’allure d’un vieux document · ✗ des couleurs moins vives', bg: '#efe3c6', ink: '#3b2a14', accent: '#8b2e16', accent2: '#3f5e3a', mute: '#7a6544', land: '#e2d0a4', grid: 'rgba(59,42,20,.08)', paper: '#f7efdc'},
    };
    const PAL_KEYS = ['bg', 'ink', 'accent', 'accent2', 'mute'];
    const palOf = s => { const L = LOOKS[s.look] || LOOKS.nuit; return {bg: colOr(s.bg, L.bg), ink: colOr(s.ink, L.ink), accent: colOr(s.accent, L.accent), accent2: colOr(s.accent2, L.accent2), mute: colOr(s.mute, L.mute), land: L.land, grid: L.grid, paper: colOr(s.paper, L.paper)}; };
    function applyLook(s, k) { const L = LOOKS[k] || LOOKS.nuit; s.look = k; PAL_KEYS.forEach(x => { s[x] = L[x]; }); s.paper = L.paper; const d = SC[s.type]; d?.look?.(s, k); return s; }

    /* ═════ les données : la RECETTE de la scène → api.php?action=as16_data (gardées tant que la recette ne change pas) ═════ */
    const dataCache = new Map(), imgCache = new Map();
    const recipeOf = s => { const d = SC[s.type]; const r = {kind: d?.kind || '', src: s.src || 'base'}; (d?.recipe || []).forEach(k => { if (s[k] !== undefined && s[k] !== '' && s[k] !== null && s[k] !== 0) r[k] = s[k]; }); return r; };
    async function fetchData(s) {
        const d = SC[s.type]; if (!d) return {};
        if (d.local) return d.local(s);
        if (s.src === 'sample' || !A()?.api) return {...(d.sample?.() || {}), sample: true};
        const q0 = {...recipeOf(s)}, q = {}; delete q0.src; Object.entries(q0).forEach(([k, v]) => { q[k.replace(/^_/, '')] = Array.isArray(v) ? v.join(',') : v; }); // _pids → pids (la liste tirée du film)
        const r = await A().api('as16_data', q); if (r?.error) throw new Error(r.error);
        return r;
    }
    function dataOf(s) {
        const key = JSON.stringify(recipeOf(s)) + '|' + s.type;
        if (!dataCache.has(key)) { dataCache.set(key, fetchData(s).catch(e => ({error: e.message || String(e)}))); if (dataCache.size > 60) dataCache.delete(dataCache.keys().next().value); }
        return dataCache.get(key);
    }
    const sigOf = d => { const t = JSON.stringify(d || {}); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h); };
    function refresh(scenes) {
        dataCache.clear(); RN()?.clearCache?.(false);
        if (Array.isArray(scenes)) filmLinks(scenes);
    }
    /** 🎞 le générique et 🧭 le sommaire suivent le film : les personnes des recettes, les chapitres (relus à l'ouverture et par « ↻ ») */
    function filmLinks(scenes) {
        const pids = new Set(); let withRoot = false;
        scenes.forEach(x => { const id = Number(x?.pid || x?.root || 0); if (id > 0) pids.add(id); else if (SC[x?.type]?.recipe?.includes('pid') || ['migrations', 'tree'].includes(x?.type)) withRoot = true; });
        scenes.forEach((s, i) => {
            if (s?.type === 'generique16') { s._pids = [...pids].slice(0, 200); s._root = withRoot ? 1 : 0; }
            if (s?.type === 'sommaire16') s._chapters = scenes.slice(i + 1).filter(x => x && !['generique16', 'sommaire16'].includes(x.type)).filter(x => (s.chapFrom || 'titles') === 'all' || ['title', 'intertitre16'].includes(x.type) || x.chapter).map(x => ({name: String(x.chapter || (x.type === 'title' || x.type === 'intertitre16' ? x.title : x.name) || '').split('\n')[0].slice(0, 80), icon: (SC[x.type] || ext.animSceneTypes?.[x.type])?.icon || ''})).filter(c => c.name).slice(0, 24);
        });
    }
    const mediaSrc = f => (f ? 'media/' + String(f).split('/').map(encodeURIComponent).join('/') : '');
    function loadImg(src) {
        if (!src || typeof Image === 'undefined') return Promise.resolve(null);
        if (!imgCache.has(src)) { imgCache.set(src, new Promise(res => { const im = new Image(); let done = false; const end = v => { if (!done) { done = true; res(v); } }; im.onload = () => end(im); im.onerror = () => end(null); setTimeout(() => end(null), 15000); im.src = src; })); if (imgCache.size > 900) imgCache.delete(imgCache.keys().next().value); }
        return imgCache.get(src);
    }
    const imgOf = m => (m?.filename ? loadImg(mediaSrc(m.filename)) : m?.url ? loadImg(m.url) : Promise.resolve(null));

    /* ═════ les heures (lever, coucher) et la Lune : le calcul de l'app (ext.diagramPousses), sinon un calcul court ═════ */
    const jd0 = (y, m, d) => { if (m <= 2) { y--; m += 12; } const a = Math.floor(y / 100), b = 2 - a + Math.floor(a / 4); return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524.5; };
    function skyOf(dateStr, lat, lon) {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr || ''); if (!m || !Number.isFinite(lat) || !Number.isFinite(lon)) return null;
        const y = +m[1], mo = +m[2], d = +m[3], P = ext.diagramPousses;
        let rise = NaN, set = NaN, e = NaN, off = lon / 15;
        if (P?.sunTimes) { const s = P.sunTimes(y, mo, d, lat, lon); rise = s.rise; set = s.set; try { off = P.offsetOf ? P.offsetOf('', y, mo, d, lat, lon) : off; } catch (_) {} }
        else { const N = Math.round(jd0(y, mo, d) - jd0(y, 1, 1)) + 1, decl = -23.44 * Math.cos(2 * Math.PI / 365 * (N + 10)) * Math.PI / 180, ch = -Math.tan(lat * Math.PI / 180) * Math.tan(decl); if (Math.abs(ch) <= 1) { const ha = Math.acos(ch) * 180 / Math.PI; rise = 720 - 4 * lon - 4 * ha; set = 720 - 4 * lon + 4 * ha; } }
        const J = jd0(y, mo, d) + .5;
        if (P?.moonElong) e = P.moonElong(J); else { const D = J - 2451545, s2 = x => Math.sin(x * Math.PI / 180), g = 357.529 + .98560028 * D, sl = 280.459 + .98564736 * D + 1.915 * s2(g), Mm = 134.963 + 13.064993 * D, De = 297.85 + 12.190749 * D, ml = 218.316 + 13.176396 * D + 6.289 * s2(Mm) + 1.274 * s2(2 * De - Mm) + .658 * s2(2 * De); e = ((ml - sl) % 360 + 360) % 360; }
        return {rise: rise + off * 60, set: set + off * 60, e};
    }
    const hm = mins => { if (!Number.isFinite(mins)) return '—'; const t = ((Math.round(mins) % 1440) + 1440) % 1440; return `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')}`; };
    const moonName = e => (e < 12 || e > 348 ? 'nouvelle lune' : e < 78 ? 'premier croissant' : e < 102 ? 'premier quartier' : e < 168 ? 'lune gibbeuse croissante' : e < 192 ? 'pleine lune' : e < 258 ? 'lune gibbeuse décroissante' : e < 282 ? 'dernier quartier' : 'dernier croissant');
    function moonGlyph(g, cx, cy, r, e, lit, dark, flat = false) {
        g.fillStyle = dark; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
        const k = Math.cos(e * Math.PI / 180) * r, wax = e < 180;
        g.fillStyle = lit; g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, Math.PI / 2, !wax); g.ellipse(cx, cy, Math.abs(k), r, 0, Math.PI / 2, -Math.PI / 2, (wax ? k > 0 : k < 0)); g.fill();
        if (!flat) { g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = Math.max(1, r * .04); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke(); }
    }

    /* ═════ ⏱ vitesses d'époque (le « Temps de trajet de l'époque » de l'app : ext.diagramCartesPlus4.MODES) ═════ */
    const SPEED0 = {walk: () => 4.5, horse: () => 8, coach: y => (y < 1775 ? 5 : y < 1815 ? 7 : 9.5), poste: () => 13, train: y => (y < 1842 ? 0 : y < 1870 ? 35 : 45), boat: y => (y < 1830 ? 2.5 : 12), car: y => (y < 1910 ? 0 : 40)};
    const MODE_LABEL = {walk: 'à pied', horse: 'à cheval', coach: 'en diligence', poste: 'par la poste aux chevaux', train: 'en train', boat: 'en bateau', car: 'en voiture'};
    const MODE_ICON = {walk: 'walk', horse: 'horse', coach: 'coach', poste: 'horse', train: 'train', boat: 'boat', car: 'car'};
    function speedOf(mode, year) {
        const M = ext.diagramCartesPlus4?.MODES, y = Number.isFinite(year) ? year : 1850;
        let v = M?.[mode]?.[2] ? M[mode][2](y) : (SPEED0[mode] || SPEED0.coach)(y), used = mode;
        if (!v) { used = 'coach'; v = (M?.coach?.[2] || SPEED0.coach)(y); }
        return {v, mode: used};
    }
    const autoMode = y => (y >= 1910 ? 'car' : y >= 1850 ? 'train' : 'coach');
    /** les étapes → les tronçons : km (vol d'oiseau × détour), heures, jours (journée de route), le mode de chaque tronçon */
    function tripOf(s, stops) {
        const detour = clamp(num(s.detour) || 1.25, 1, 2), day = clamp(num(s.dayHours) || 10, 4, 24), legs = [];
        for (let i = 1; i < stops.length; i++) {
            const a = stops[i - 1], b = stops[i], y = Number.isFinite(b.y) ? b.y : Number.isFinite(a.y) ? a.y : num(s.year) || 1850;
            const want = s.mode && s.mode !== 'auto' ? s.mode : autoMode(y), sp = speedOf(want, y), km = KM(a, b) * detour, h = km / Math.max(.1, sp.v);
            legs.push({a, b, km, h, days: h / day, mode: sp.mode, fallback: sp.mode !== want, y});
        }
        return {legs, km: legs.reduce((t, l) => t + l.km, 0), days: legs.reduce((t, l) => t + l.days, 0), day};
    }
    const daysText = (d, mode) => { const md = T(MODE_LABEL[mode] || ''); if (d < 1) { const h = Math.max(1, Math.round(d * 10)); return T('{n} h {m}', {n: String(h), m: md}); } const n = Math.round(d * 2) / 2; return T(n < 2 ? '{n} jour {m}' : '{n} jours {m}', {n: fmtN(n, 1), m: md}); };

    /* ═════ 💰 le panier (le convertisseur d'autrefois de l'app : LCNDA_AUTREFOIS, journalierWageSols) ═════ */
    function priceRows(s) {
        const AF = root.LCNDA_AUTREFOIS, y = clamp(Math.round(num(s.year) || 1850), 1600, 2001), rows = [];
        const euro = AF?.euroPerUnit ? AF.euroPerUnit(y) : null, k = euro?.k || 0;
        const near = (tab, yy) => { if (!Array.isArray(tab) || !tab.length) return NaN; let b = tab[0]; for (const r of tab) { if (r[0] <= yy) b = r; } const i = tab.indexOf(b), n = tab[i + 1]; return n && n[0] > b[0] ? lerp(b[1], n[1], (yy - b[0]) / (n[0] - b[0])) : b[1]; };
        const wageS = A()?.journalierWageSols ? A().journalierWageSols(y) : NaN, wage = Number.isFinite(wageS) ? (y >= 1960 ? wageS / 20 / 100 : wageS / 20) : NaN;
        const unit = y < 1795 ? T('livres') : y < 1960 ? T('francs') : T('nouveaux francs');
        if (s.bread !== false) { const v = near(AF?.BREAD, y); if (Number.isFinite(v)) rows.push({icon: '🥖', label: T('Un kilo de pain'), price: v, src: 'app'}); }
        if (s.wage !== false && Number.isFinite(wage)) rows.push({icon: '🧑‍🌾', label: T('Une journée de travail'), price: wage, src: 'app'});
        (Array.isArray(s.rows) ? s.rows : []).slice(0, 8).forEach(r => { const p = num(r?.price); if (r?.label && Number.isFinite(p)) rows.push({icon: String(r.icon || '•').slice(0, 4), label: String(r.label).slice(0, 60), price: p, src: 'user'}); });
        rows.forEach(r => { r.euros = k ? r.price * k : NaN; r.days = Number.isFinite(wage) && wage > 0 ? r.price / wage : NaN; });
        return {year: y, unit, rows, k, source: AF?.SOURCE || '', estimate: euro?.source === 'estimate'};
    }

    /* ═════════════ les sortes de scènes ═════════════ */
    const SC = {};
    const W0 = C => C.W, H0 = C => C.H;
    const titleEl = (C, text, o = {}) => (C.s.showTitle === false ? null : EL(C, 'title', (gx, c) => tx(gx, C.s, c, String(text || C.s.title || '').split(/\n|\s\/\/\s/), {x: o.x ?? C.W * .05, y: o.y ?? C.H * .05, size: C.H * (o.size || .06), weight: 800, color: C.pal.ink, align: o.align || 'left', W: C.W, H: C.H, maxW: C.W * .9, font: o.font, italic: o.italic})));
    const subEl = (C, text, o = {}) => EL(C, 'subtitle', (gx, c) => tx(gx, C.s, c, text || C.s.subtitle, {x: o.x ?? C.W * .05, y: o.y ?? C.H * .13, size: C.H * (o.size || .032), weight: 500, color: C.pal.mute, align: o.align || 'left', W: C.W, H: C.H, maxW: C.W * .9, italic: o.italic}));
    const emptyMsg = (C, why) => EL(C, 'title', (gx, c) => { gx.globalAlpha *= .25 + .75 * EASE.out(seg(C.P, 0, .3)); return tx(gx, C.s, c, [why], {x: C.W / 2, y: C.H / 2, size: C.H * .04, color: C.pal.mute, align: 'center', base: 'middle', W: C.W, H: C.H, maxW: C.W * .9}); });
    const fillBg = (g, s, W, H) => { g.fillStyle = palOf(s).bg; g.fillRect(0, 0, W, H); };

    /* ── 🚂 le voyage ── */
    SC.voyage16 = {icon: '🚂', label: 'Le voyage en diligence, train, bateau', kind: 'voyage', recipe: ['pid'], cam: true, dur: 24,
        defaults: {mode: 'auto', detour: 1.25, dayHours: 10, follow: 1.6, routeW: 1, title: ''},
        els: [ELT.title, elS('route', '〰', 'La route', [['solid', 'Trait plein'], ['dashed', 'Tirets'], ['dotted', 'Pointillés']]), elS('stops', '📍', 'Les étapes', [['circle', 'Rond'], ['square', 'Carré'], ['diamond', 'Losange'], ['star', 'Étoile']]),
            elT('stopnames', '🏷', 'Les noms des lieux'), elS('vehicle', '🚂', 'Le véhicule', [['auto', 'Selon le moyen'], ['coach', 'Diligence'], ['train', 'Train'], ['boat', 'Bateau'], ['steam', 'Vapeur'], ['horse', 'Cheval'], ['walk', 'Marcheur'], ['car', 'Voiture'], ['dot', 'Point']]), elT('counter', '⏱', 'Le compteur du trajet')],
        sample: () => ({who: {name: 'Jean MAZAUD', by: 1810, dy: 1880}, stops: [{n: 'Tulle', lat: 45.267, lon: 1.77, y: 1810}, {n: 'Limoges', lat: 45.833, lon: 1.262, y: 1832}, {n: 'Paris', lat: 48.857, lon: 2.352, y: 1848}, {n: 'Le Havre', lat: 49.494, lon: .108, y: 1856}]}),
        async prep(s, st, W, H) { const pts = (st.d.stops || []).filter(okLL); st.view = viewOf(pts, {x: 0, y: H * .12, w: W, h: H * .8}); st.pts = pts.map(p => st.view.proj(p)); st.trip = tripOf(s, pts); st.land = await landOf(st.view); },
        auto(s, st, P, W, H) { const k = EASE[s.ease || 'inout'](P), [x, y] = polyAt(st.pts || [], k); return {x, y, z: clamp(num(s.follow) || 1, 1, 4)}; },
        draw(g, s, st, p, W, H) { drawLand(g, s, st, W, H); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, pts = st.pts || [], k = EASE[s.ease || 'inout'](P);
            if (pts.length < 2) return emptyMsg(C, T('Pas assez d’étapes placées sur la carte pour un voyage.'));
            const cam = camAt0(C); await withCam(C, cam, async () => {
                await EL(C, 'route', (gx, c) => { strokeLine(gx, pts, 1, {color: pal.mute, width: H * .004 * (num(s.routeW) || 1) * elSize(c) / cam.z, shape: 'dotted'}); strokeLine(gx, pts, k, {color: colOr(c.color, pal.accent), width: H * .007 * (num(s.routeW) || 1) * elSize(c) / cam.z, shape: shapeOf(c, 'solid')}); return {x: 0, y: 0, w: W, h: H}; });
                await EL(C, 'stops', (gx, c) => { const r = H * .011 * elSize(c) / cam.z; pts.forEach((q, i) => { const on = polyAt(pts, k)[2] >= i - 1e-6; gx.fillStyle = on ? colOr(c.color, pal.accent) : pal.mute; dot(gx, q[0], q[1], r, shapeOf(c, 'circle')); gx.fill(); }); return null; });
                await EL(C, 'stopnames', (gx, c) => { const b = []; pts.forEach((q, i) => { if (polyAt(pts, k)[2] < i - .3) return; const sp = st.d.stops.filter(okLL)[i]; b.push(tx(gx, s, c, [sp.n + (sp.y ? ' · ' + sp.y : '')], {x: q[0] + H * .015 / cam.z, y: q[1] - H * .04 / cam.z, size: H * .026 / cam.z, color: pal.ink, weight: 600})); }); return unionBox(b); });
                await EL(C, 'vehicle', (gx, c) => { const [x, y, i] = polyAt(pts, k), leg = st.trip.legs[clamp(Math.floor(i), 0, st.trip.legs.length - 1)], sh = shapeOf(c, 'auto'), ic = VEHICLES[sh === 'auto' ? MODE_ICON[leg?.mode] || 'coach' : sh] || '🐎', sz = H * .06 * elSize(c) / cam.z;
                    if (sh === 'dot') { gx.fillStyle = colOr(c.color, pal.accent2); dot(gx, x, y, sz * .25); gx.fill(); return {x: x - sz / 2, y: y - sz / 2, w: sz, h: sz}; }
                    gx.font = `${sz}px system-ui, "Noto Color Emoji", sans-serif`; gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.save(); gx.translate(x, y - sz * .3); if ((pts[Math.min(pts.length - 1, Math.floor(i) + 1)][0] - pts[Math.floor(i)][0]) > 0) gx.scale(-1, 1); gx.fillText(ic, 0, 0); gx.restore(); gx.textAlign = 'left'; gx.textBaseline = 'alphabetic'; return {x: x - sz / 2, y: y - sz, w: sz, h: sz}; });
            });
            await titleEl(C, s.title || (st.d.who ? T('Le voyage de {n}', {n: st.d.who.name}) : T('Le voyage')));
            await EL(C, 'counter', (gx, c) => { const i = polyAt(pts, k)[2], L = st.trip.legs; let d = 0, km = 0; L.forEach((l, j) => { const f = clamp(i - j, 0, 1); d += l.days * f; km += l.km * f; }); const leg = L[clamp(Math.floor(i), 0, L.length - 1)];
                return tx(gx, s, c, [daysText(d, leg?.mode || 'coach'), T('{k} km', {k: fmtN(km)}) + (leg?.fallback ? ' · ' + T('pas encore de train : en diligence') : '')], {x: W * .95, y: H * .82, size: H * .05, weight: 800, color: pal.accent, align: 'right', W, H}); });
        }};
    const camAt0 = C => { const d = SC[C.s.type]; return d.auto && C.s.cam?.mode !== 'keys' ? d.auto(C.s, C.st, C.P, C.W, C.H) : {z: 1}; };
    async function withCam(C, auto, fn) { const g = C.g; g.save(); const cam = camApply(g, C.s, C.p, C.W, C.H, auto); try { await fn(cam); } finally { g.restore(); } }

    /* ── 🚶 le cortège des générations ── */
    SC.cortege16 = {icon: '🚶', label: 'Le cortège des générations', kind: 'cortege', recipe: ['pid', 'side', 'gens'], dur: 24, defaults: {side: 'pat', gens: 7, walkSpeed: 1, title: ''},
        els: [ELT.title, elS('walkers', '🚶', 'Les silhouettes', [['person', 'Silhouette'], ['stick', 'Bâtons'], ['pawn', 'Pion'], ['circle', 'Rond'], ['frame', 'Portrait encadré']]), elT('names', '🏷', 'Les noms'), elT('dates', '📅', 'Les dates'), elT('jobs', '🔨', 'Les métiers'), elS('ground', '➖', 'Le sol', [['line', 'Trait'], ['band', 'Bande'], ['none', 'Rien']])],
        sample: () => ({line: [['Pierre', 'MAZAUD', 'm', 1702, 1770, 'laboureur'], ['Jean', 'MAZAUD', 'm', 1731, 1799, 'tisserand'], ['Antoine', 'MAZAUD', 'm', 1760, 1830, 'meunier'], ['Jean', 'MAZAUD', 'm', 1790, 1861, 'cultivateur'], ['Pierre', 'MAZAUD', 'm', 1822, 1890, 'maçon'], ['Louis', 'MAZAUD', 'm', 1851, 1922, 'cheminot']].map(([f, l, g, by, dy, occ]) => ({name: `${f} ${l}`, first: f, last: l, g, by, dy, occ}))}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, L = st.d.line || []; if (!L.length) return emptyMsg(C, T('Aucune personne montrable dans cette lignée.'));
            const n = L.length, gy = H * .74, slot = W * .86 / n, hh = Math.min(H * .32, slot * 1.6), win = 1 / (n + .5);
            const posOf = i => { const t = seg(P, i * win * .85, i * win * .85 + win * 1.2), x1 = W * .07 + slot * (i + .5); return {x: lerp(W * 1.1, x1, EASE.out(t)), t, walk: t < 1 ? t * 8 * (num(s.walkSpeed) || 1) : 0}; };
            await EL(C, 'ground', (gx, c) => { const sh = shapeOf(c, 'line'); if (sh === 'none') return null; gx.fillStyle = colOr(c.color, pal.mute); if (sh === 'band') gx.fillRect(0, gy, W, H * .03 * elSize(c)); else gx.fillRect(0, gy, W, Math.max(1, H * .004 * elSize(c))); return {x: 0, y: gy, w: W, h: H * .03}; });
            await EL(C, 'walkers', (gx, c) => { const sh = shapeOf(c, 'person'); L.forEach((p, i) => { const q = posOf(i); if (q.t <= 0) return; person(gx, q.x, gy, hh * elSize(c), {shape: sh, color: colOr(c.color, i === n - 1 ? pal.accent : pal.ink), walk: q.walk, sex: p.g}); }); return {x: W * .05, y: gy - hh, w: W * .9, h: hh}; });
            const lab = (key, f, dy, size, weight, col) => EL(C, key, (gx, c) => { const b = []; L.forEach((p, i) => { const q = posOf(i); if (q.t < .9) return; gx.globalAlpha *= seg(q.t, .9, 1); b.push(tx(gx, s, c, [f(p)], {x: q.x, y: gy + H * dy, size: H * size, weight, color: col, align: 'center', maxW: slot * .98})); gx.globalAlpha = elOp(c); }); return unionBox(b); });
            await lab('names', p => p.name, .02, .026, 700, pal.ink); await lab('dates', lifeY, .062, .022, 500, pal.mute); await lab('jobs', p => p.occ || '', .095, .02, 400, pal.mute);
            await titleEl(C, s.title || T('{n} générations', {n: String(n)}));
        }};

    /* ── 🏘 le village qui change ── */
    SC.village16 = {icon: '🏘', label: 'Le village qui change', kind: 'village', recipe: ['place'], dur: 20, defaults: {title: ''},
        els: [ELT.title, elS('houses', '🏠', 'Les maisons', [['house', 'Maison'], ['cottage', 'Chaumière'], ['square', 'Carré'], ['dot', 'Point']]), elT('addresses', '🏷', 'Les adresses'), elT('counter', '🔢', 'Le compteur (année, habitants)'), elS('ground', '🟫', 'Le sol', [['band', 'Bande'], ['line', 'Trait'], ['none', 'Rien']])],
        sample: () => ({place: 'Meymac', from: 'census', years: [[1836, 14], [1846, 17], [1856, 21], [1866, 19], [1876, 15], [1886, 12], [1896, 9]].map(([year, n]) => ({year, houses: Array.from({length: n}, (_, i) => ({addr: i % 4 ? '' : T('rue {n}', {n: String(i + 1)}), n: 2 + (i * 7 + year) % 5})), pop: 0})).map(y => ({...y, pop: y.houses.reduce((t, h) => t + h.n, 0)}))}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, Y = st.d.years || []; if (!Y.length) return emptyMsg(C, T('Aucun recensement ni résidence notés dans ce lieu.'));
            const x = EASE[s.ease || 'linear'](P) * (Y.length - 1), i0 = Math.floor(x), f = x - i0, a = Y[i0], b = Y[Math.min(i0 + 1, Y.length - 1)];
            const maxN = Math.max(...Y.map(y => y.houses.length)), cols = Math.ceil(Math.sqrt(maxN * 2)), cw = W * .84 / cols, rows = Math.ceil(maxN / cols), rh = Math.min(H * .5 / rows, cw * 1.1), gy = H * .86;
            const spot = j => ({x: W * .08 + (j % cols + .5) * cw + (hash(j, 3) - .5) * cw * .3, y: gy - Math.floor(j / cols) * rh - hash(j, 5) * rh * .15});
            await EL(C, 'ground', (gx, c) => { const sh = shapeOf(c, 'band'); if (sh === 'none') return null; gx.fillStyle = colOr(c.color, pal.land); gx.fillRect(0, gy + 2, W, sh === 'band' ? H - gy : Math.max(1, H * .004)); return {x: 0, y: gy, w: W, h: H - gy}; });
            const vis = j => { const ia = j < a.houses.length ? 1 : 0, ib = j < b.houses.length ? 1 : 0, t0 = j / Math.max(1, maxN) * .2; return lerp(ia, ib, EASE.smooth(f)) * seg(P, t0, t0 + .06); }; // au début, les maisons se posent une à une
            await EL(C, 'houses', (gx, c) => { const sh = shapeOf(c, 'house'); for (let j = maxN - 1; j >= 0; j--) { const v = vis(j); if (v <= .01) continue; const q = spot(j), w = Math.min(cw, rh) * .62 * elSize(c) * outBack(clamp(v, 0, 1)); house(gx, q.x, q.y, Math.max(1, w), {shape: sh, color: colOr(c.color, pal.paper), roof: pal.accent, ink: pal.ink}); } return {x: W * .05, y: gy - rows * rh - rh, w: W * .9, h: rows * rh + rh}; });
            await EL(C, 'addresses', (gx, c) => { const b2 = []; (f < .5 ? a : b).houses.forEach((h, j) => { if (!h.addr) return; const q = spot(j); b2.push(tx(gx, s, c, [h.addr], {x: q.x, y: q.y + H * .005, size: H * .018, color: pal.mute, align: 'center', maxW: cw})); }); return unionBox(b2); });
            await EL(C, 'counter', (gx, c) => tx(gx, s, c, [String(Math.round(lerp(a.year, b.year, f))), T('{n} habitants · {h} foyers', {n: fmtN(Math.round(lerp(a.pop, b.pop, f))), h: fmtN(Math.round(lerp(a.houses.length, b.houses.length, f)))})], {x: W * .95, y: H * .05, size: H * .06, weight: 800, color: pal.accent, align: 'right', W, H}));
            await titleEl(C, s.title || st.d.place || T('Le village'));
        }};

    /* ── 🌗 le jour de la naissance ── */
    SC.naissance16 = {icon: '🌗', label: 'Le jour de la naissance', kind: 'naissance', recipe: ['pid'], dur: 14, defaults: {title: ''},
        els: [ELT.title, elS('sky', '🌌', 'Le ciel', [['gradient', 'Dégradé'], ['flat', 'Uni']]), elS('sun', '☀', 'Le soleil', [['disc', 'Disque'], ['rays', 'Rayons'], ['ring', 'Anneau']]), elS('moon', '🌙', 'La Lune', [['real', 'Ombrée'], ['flat', 'À plat']]), elT('datebig', '📅', 'La date'), elT('times', '🕰', 'Les heures du soleil'), elT('weather', '🌦', 'La météo')],
        sample: () => ({who: {name: 'Marie LACOMBE', by: 1755, bplace: 'Mauriac'}, date: '1755-03-21', lat: 45.22, lon: 2.33, meteo: null}),
        async prep(s, st) { st.sky = skyOf(st.d.date, Number(st.d.lat), Number(st.d.lon)); },
        draw(g, s, st, p, W, H) { const pal = palOf(s), c = elc(s, 'sky'), P = clamp(p, 0, 1), day = Math.sin(P * Math.PI); if (shapeOf(c, 'gradient') === 'flat') { g.fillStyle = colOr(c.color, pal.bg); g.fillRect(0, 0, W, H); return; } const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, mix('#0b1026', colOr(c.color, '#4a90d9'), day)); gr.addColorStop(1, mix('#1b2238', '#f3c98b', day * .8)); g.fillStyle = gr; g.fillRect(0, 0, W, H); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, d = st.d, sk = st.sky, cx = W / 2, by = H * .78, R = Math.min(W * .4, H * .58);
            await EL(C, 'sky', () => null);
            await EL(C, 'sun', (gx, c) => { const a = Math.PI * (1 - P), x = cx + Math.cos(a) * R, y = by - Math.sin(a) * R, r = H * .05 * elSize(c), sh = shapeOf(c, 'disc'); gx.fillStyle = colOr(c.color, '#ffd43b'); gx.strokeStyle = gx.fillStyle;
                if (sh === 'ring') { gx.lineWidth = r * .3; gx.beginPath(); gx.arc(x, y, r, 0, Math.PI * 2); gx.stroke(); } else { gx.beginPath(); gx.arc(x, y, r, 0, Math.PI * 2); gx.fill(); }
                if (sh === 'rays') { gx.lineWidth = r * .12; for (let k = 0; k < 12; k++) { const t = k / 12 * Math.PI * 2; gx.beginPath(); gx.moveTo(x + Math.cos(t) * r * 1.3, y + Math.sin(t) * r * 1.3); gx.lineTo(x + Math.cos(t) * r * 1.7, y + Math.sin(t) * r * 1.7); gx.stroke(); } }
                gx.strokeStyle = 'rgba(255,255,255,.25)'; gx.setLineDash([4, 6]); gx.lineWidth = 1; gx.beginPath(); gx.arc(cx, by, R, Math.PI, 0); gx.stroke(); gx.setLineDash([]); return {x: x - r, y: y - r, w: r * 2, h: r * 2}; });
            if (sk) await EL(C, 'moon', (gx, c) => { const r = H * .06 * elSize(c), x = W * .84, y = H * .24; moonGlyph(gx, x, y, r, sk.e, colOr(c.color, '#f1f3f5'), '#2b2f3a', shapeOf(c, 'real') === 'flat'); return {x: x - r, y: y - r, w: r * 2, h: r * 2}; });
            const dt = d.date ? (() => { try { return new Date(d.date + 'T12:00:00Z').toLocaleDateString(root.document?.documentElement?.lang || 'fr', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}); } catch (_) { return d.date; } })() : (d.who?.bt || String(d.who?.by || ''));
            await EL(C, 'datebig', (gx, c) => tx(gx, s, c, [dt, d.who?.bplace || ''], {x: W / 2, y: H * .84, size: H * .055, weight: 800, color: pal.ink, align: 'center', W, H}));
            await EL(C, 'times', (gx, c) => tx(gx, s, c, sk ? [T('Lever du soleil : {h}', {h: hm(sk.rise)}), T('Coucher du soleil : {h}', {h: hm(sk.set)}), T('La Lune : {p}', {p: T(moonName(sk.e))})] : [T('Date ou lieu incomplets : le ciel de ce jour n’est pas calculé.')], {x: W * .04, y: H * .2, size: H * .03, weight: 600, color: pal.ink, W, H}));
            await EL(C, 'weather', (gx, c) => { const m = d.meteo; const t = m ? [T('Météo : {a} à {b} °C', {a: m.tn ?? '?', b: m.tx ?? '?'}) + (m.rr ? ' · ' + T('{r} mm de pluie', {r: fmtN(m.rr, 1)}) : ''), m.station ? T('station de {s}', {s: m.station}) : ''] : [T('météo non connue')]; return tx(gx, s, c, t, {x: W * .96, y: H * .36, size: H * .028, color: pal.mute, align: 'right', W, H}); });
            await titleEl(C, s.title || (d.who ? T('Le jour où naquit {n}', {n: d.who.name}) : T('Le jour de la naissance')));
        }};
    const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A1 = p(a), B1 = p(b); return '#' + A1.map((v, i) => Math.round(lerp(v, B1[i], clamp(k, 0, 1))).toString(16).padStart(2, '0')).join(''); };

    /* ── 🕰 la machine à remonter le temps ── */
    SC.remonte16 = {icon: '🕰', label: 'La machine à remonter le temps', kind: 'timemachine', recipe: ['pid', 'max'], dur: 20, defaults: {max: 24, cardAt: .78, title: ''},
        els: [ELT.title, elT('counter', '🔢', 'Les années qui reculent'), elP('photos', '🖼', 'Les photos', [['polaroid', 'Polaroïd'], ['plain', 'Simple'], ['corners', 'Coins photo'], ['round', 'Rond'], ['oval', 'Ovale']]), elT('caption', '💬', 'La légende des photos'), elS('card', '🪪', 'La carte de l’ancêtre', [['card', 'Carte'], ['medallion', 'Médaillon']]), elT('cardtext', '🔤', 'Le texte de la carte')],
        sample: () => ({who: {name: 'Pierre MAZAUD', by: 1850, dy: 1921, bplace: 'Tulle', occ: 'maçon'}, target: 1850, now: 2026, photos: [2010, 1985, 1962, 1938, 1912, 1890].map((y, i) => ({id: i, title: T('Photo de {y}', {y: String(y)}), year: y, filename: ''})), portrait: null}),
        async prep(s, st) { st.imgs = await Promise.all((st.d.photos || []).map(imgOf)); st.portrait = await imgOf(st.d.portrait); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, d = st.d, ph = d.photos || [], ca = clamp(num(s.cardAt) || .78, .3, .95), k = EASE[s.ease || 'inout'](seg(P, 0, ca)), now = d.now || new Date().getFullYear(), Y = Math.round(lerp(now, d.target || 1850, k));
            await EL(C, 'counter', (gx, c) => tx(gx, s, c, [String(Y)], {x: W / 2, y: H * .06, size: H * .13, weight: 900, color: pal.accent, align: 'center', W, H}));
            const cur = ph.reduce((best, m, i) => (m.year >= Y ? i : best), -1);
            if (P < ca && cur >= 0) {
                await EL(C, 'photos', (gx, c) => { const b = []; for (let i = Math.max(0, cur - 2); i <= cur; i++) { const w = Math.min(W * .42, H * .5) * elSize(c), h = w * .75, dx = (cur - i) * W * .04, rot = (hash(i, 7) - .5) * .2; gx.save(); gx.translate(W / 2 - dx, H * .55 - (cur - i) * H * .02); gx.rotate(rot); b.push(framed(gx, st.imgs[i], -w / 2, -h / 2, w, h, shapeOf(c, 'polaroid'), {paper: pal.paper, ink: '#000'})); gx.restore(); } return {x: W / 2 - W * .25, y: H * .25, w: W * .5, h: H * .6}; });
                await EL(C, 'caption', (gx, c) => tx(gx, s, c, [ph[cur].title || '', ph[cur].date || String(ph[cur].year)], {x: W / 2, y: H * .88, size: H * .028, color: pal.ink, align: 'center', maxW: W * .9, W, H}));
            }
            if (P >= ca - .02) {
                const t = EASE.out(seg(P, ca - .02, Math.min(1, ca + .1)));
                await EL(C, 'card', (gx, c) => { const w = Math.min(W * .5, H * .7) * elSize(c), h = w * .62, x = W / 2 - w / 2, y = lerp(H, H * .32, t); gx.fillStyle = colOr(c.color, pal.paper); gx.strokeStyle = '#000'; gx.lineWidth = 2;
                    if (shapeOf(c, 'card') === 'medallion') { gx.beginPath(); gx.ellipse(W / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); gx.fill(); gx.stroke(); } else { gx.fillRect(x, y, w, h); gx.strokeRect(x, y, w, h); gx.fillStyle = pal.accent2; gx.fillRect(x + 6, y + 6, w - 12, h * .06); }
                    if (st.portrait) framed(gx, st.portrait, x + w * .06, y + h * .18, h * .55, h * .7, 'plain'); return {x, y, w, h}; });
                await EL(C, 'cardtext', (gx, c) => { const w = Math.min(W * .5, H * .7) * elSize(elc(s, 'card')), h = w * .62, x = W / 2 - w / 2 + (st.portrait ? h * .66 : w * .08), y = lerp(H, H * .32, t) + h * .22; const who = d.who || {}; return tx(gx, s, c, [who.name || '', lifeY(who), who.bplace || '', who.occ || ''], {x, y, size: h * .1, weight: 700, color: '#1a1a1a', maxW: W / 2 + w / 2 - x - 10, font: SERIF}); });
            }
            await titleEl(C, s.title || T('Remonter le temps'), {y: H * .9, size: .035});
        }};

    /* ── 🧩 le puzzle de la preuve ── */
    SC.preuve16 = {icon: '🧩', label: 'Le puzzle de la preuve', kind: 'preuve', recipe: ['case'], dur: 22, defaults: {conclAt: .75, title: ''},
        els: [ELT.title, elS('pieces', '🧩', 'Les pièces', [['jigsaw', 'Pièce de puzzle'], ['square', 'Carré'], ['round', 'Rond'], ['hex', 'Hexagone']]), elT('piecetext', '🔤', 'Le texte des pièces'), elT('conclusion', '✅', 'La conclusion'), elT('certainty', '🎯', 'La certitude')],
        sample: () => ({case: {question: T('Jean MAZAUD est-il le fils de Pierre MAZAUD ?'), who: 'Jean MAZAUD', related: 'Pierre MAZAUD', certainty: 'probable', conclusion: T('Oui : trois actes concordent, le parrain est l’oncle paternel.'), items: [['for', 'Acte de baptême, 1780 : père Pierre'], ['for', 'Contrat de mariage, 1808 : « fils de feu Pierre »'], ['against', 'Recensement 1806 : âge décalé de 4 ans'], ['for', 'Testament de Pierre, 1810'], ['neutral', 'Même métier : tisserand']].map(([kind, text]) => ({kind, text, media: null}))}}),
        async prep(s, st) { st.imgs = await Promise.all((st.d.case?.items || []).map(it => imgOf(it.media))); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, cs = st.d.case; if (!cs) return emptyMsg(C, T('Aucun dossier de preuve montrable.'));
            const it = cs.items || [], n = Math.max(1, it.length), cols = Math.min(4, Math.ceil(Math.sqrt(n * 1.6))), rows = Math.ceil(n / cols), ca = clamp(num(s.conclAt) || .75, .3, .95);
            const gw = W * .8, gh = H * .56, pw = gw / cols, ph = gh / rows, x0 = (W - gw) / 2, y0 = H * .2, colOf = kd => (kd === 'against' ? '#d9480f' : kd === 'neutral' ? pal.mute : pal.accent2);
            const at = i => { const t0 = i / n * ca * .85, t = EASE.out(seg(P, t0, t0 + ca / n * 1.4)), tx0 = x0 + (i % cols) * pw, ty0 = y0 + Math.floor(i / cols) * ph, a = hash(i, 9) * Math.PI * 2; return {t, x: lerp(W / 2 + Math.cos(a) * W, tx0, t), y: lerp(H / 2 + Math.sin(a) * H, ty0, t), r: (1 - t) * (hash(i, 4) - .5) * 2}; };
            await EL(C, 'pieces', (gx, c) => { it.forEach((p, i) => { const q = at(i); if (q.t <= 0) return; gx.save(); gx.translate(q.x + pw / 2, q.y + ph / 2); gx.rotate(q.r); piecePath(gx, -pw / 2 + 3, -ph / 2 + 3, pw - 6, ph - 6, shapeOf(c, 'jigsaw'), i); gx.fillStyle = colOr(c.color, colOf(p.kind)); gx.fill(); gx.lineWidth = 2; gx.strokeStyle = '#000'; gx.stroke(); if (st.imgs?.[i]) { gx.save(); gx.clip(); gx.globalAlpha *= .35; const im = st.imgs[i]; gx.drawImage(im, -pw / 2, -ph / 2, pw, ph); gx.restore(); } gx.restore(); }); return {x: x0, y: y0, w: gw, h: gh}; });
            await EL(C, 'piecetext', (gx, c) => { it.forEach((p, i) => { const q = at(i); if (q.t < .98) return; const lines = wrapText(gx, p.text, pw * .8, H * .022 * elSize(c), fontOf(s, c, 'system-ui, sans-serif')); tx(gx, s, c, lines.slice(0, 4), {x: q.x + pw / 2, y: q.y + ph / 2, base: 'middle', size: H * .022, weight: 600, color: '#ffffff', align: 'center'}); }); return null; });
            if (P > ca) {
                const t = EASE.out(seg(P, ca, Math.min(1, ca + .12)));
                await EL(C, 'conclusion', (gx, c) => { gx.globalAlpha *= t; const lines = wrapText(gx, cs.conclusion || T('Pas encore de conclusion.'), W * .7, H * .04 * elSize(c), fontOf(s, c, SERIF)); const w = W * .76, h = H * .08 + lines.length * H * .05, x = (W - w) / 2, y = H * .5 - h / 2; gx.fillStyle = pal.paper; gx.fillRect(x, y, w, h); gx.strokeStyle = '#000'; gx.lineWidth = 3; gx.strokeRect(x, y, w, h); gx.fillStyle = '#2f6fed'; gx.fillRect(x + 6, y + h, w, 6); tx(gx, s, c, lines, {x: W / 2, y: H * .5, base: 'middle', size: H * .04, weight: 700, color: '#141414', align: 'center', font: SERIF}); return {x, y, w, h}; });
                await EL(C, 'certainty', (gx, c) => { gx.globalAlpha *= t; return tx(gx, s, c, [T('Certitude : {c}', {c: T({tocheck: 'à vérifier', proved: 'prouvé', probable: 'probable', possible: 'possible', refuted: 'réfuté'}[cs.certainty] || '—')})], {x: W / 2, y: H * .78, size: H * .03, weight: 700, color: pal.accent, align: 'center', W, H}); });
            }
            await titleEl(C, s.title || cs.question, {size: .042});
        }};
    function wrapText(g, t, maxW, size, font) { g.font = `600 ${size}px ${font}`; const words = String(t || '').split(/\s+/), out = []; let cur = ''; words.forEach(w => { const x = cur ? cur + ' ' + w : w; if (g.measureText(x).width > maxW && cur) { out.push(cur); cur = w; } else cur = x; }); if (cur) out.push(cur); return out; }

    /* ── 📖 l'album qui se feuillette ── */
    SC.album16 = {icon: '📖', label: 'L’album qui se feuillette', kind: 'album', recipe: ['album'], dur: 24, defaults: {perPage: 1, title: ''},
        els: [ELT.title, elS('book', '📒', 'Les pages', [['classique', 'Classique'], ['noir', 'Noir'], ['kraft', 'Kraft']]), elP('photos', '🖼', 'Les photos', [['corners', 'Coins photo'], ['plain', 'Simple'], ['polaroid', 'Polaroïd'], ['oval', 'Ovale']]), elT('captions', '💬', 'Les légendes'), elT('pagenum', '🔢', 'Les numéros de page')],
        sample: () => ({album: {title: T('Album de la famille DURAND'), dates: '1920–1950', photos: [1921, 1928, 1934, 1939, 1947].map((y, i) => ({id: i, filename: '', caption: T('Été {y}', {y: String(y)}), year: y}))}}),
        async prep(s, st) { st.imgs = await Promise.all((st.d.album?.photos || []).map(imgOf)); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, al = st.d.album; if (!al || !al.photos.length) return emptyMsg(C, T('Aucun album montrable (ou un album vide).'));
            const ph = al.photos, n = ph.length, bw = Math.min(W * .86, H * 1.3), bh = bw * .62, bx = (W - bw) / 2, by = H * .2 + (1 - EASE.out(seg(P, 0, .12))) * H * .85, pw = bw / 2; // l'album arrive, puis se feuillette
            const sty = shapeOf(elc(s, 'book'), 'classique'), paper = colOr(elc(s, 'book').color, sty === 'noir' ? '#1d1d1d' : sty === 'kraft' ? '#c8a878' : pal.paper), ink = sty === 'noir' ? '#f1f1f1' : '#1a1a1a';
            const x = EASE[s.ease || 'linear'](P) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, turn = EASE.inout(seg(f, .55, 1));
            const page = (gx, j, px, c) => { if (j < 0 || j >= n) return; const m = pw * .12, w = pw - m * 2, h = bh * .7; framed(gx, st.imgs[j], px + m, by + m, w, h, shapeOf(c, 'corners'), {paper: '#fff', ink: '#000'}); };
            await EL(C, 'book', (gx, c) => { gx.fillStyle = paper; gx.fillRect(bx, by, bw, bh); gx.strokeStyle = '#000'; gx.lineWidth = 3; gx.strokeRect(bx, by, bw, bh); gx.fillStyle = 'rgba(0,0,0,.25)'; gx.fillRect(bx + pw - 2, by, 4, bh);
                // la page qui tourne : elle se plie autour de la reliure, avec son ombre et son coin corné
                if (turn > 0 && i < n - 1) { const w = pw * Math.cos(turn * Math.PI), x0 = bx + pw; gx.fillStyle = paper; gx.beginPath(); gx.moveTo(x0, by); gx.lineTo(x0 + w, by + bh * .02 * Math.sin(turn * Math.PI)); gx.lineTo(x0 + w, by + bh); gx.lineTo(x0, by + bh); gx.closePath(); gx.fill(); gx.stroke();
                    const gr = gx.createLinearGradient(x0, 0, x0 + w, 0); gr.addColorStop(0, 'rgba(0,0,0,.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); gx.fillStyle = gr; gx.fill(); }
                return {x: bx, y: by, w: bw, h: bh}; });
            await EL(C, 'photos', (gx, c) => { page(gx, i, bx, c); if (turn < .5) page(gx, i + 1, bx + pw, c); else if (i + 1 < n) { gx.save(); gx.beginPath(); gx.rect(bx + pw + pw * Math.cos(turn * Math.PI), by, bw, bh); gx.clip(); page(gx, i + 2, bx + pw, c); gx.restore(); } return {x: bx, y: by, w: bw, h: bh}; });
            await EL(C, 'captions', (gx, c) => unionBox([i, i + 1].filter(j => j < n && (j === i || turn < .5)).map((j, q) => tx(gx, s, c, [ph[j].caption || ''], {x: bx + pw * q + pw / 2, y: by + bh * .84, size: H * .026, color: ink, align: 'center', maxW: pw * .9, font: SCRIPT, italic: true}))));
            await EL(C, 'pagenum', (gx, c) => tx(gx, s, c, [`${i + 1} / ${n}`], {x: bx + bw - 10, y: by + bh + H * .01, size: H * .022, color: pal.mute, align: 'right'}));
            await titleEl(C, s.title || [al.title, al.dates].filter(Boolean).join(' · '));
        }};

    /* ── 🖼 la photo de groupe qui se présente ── */
    SC.groupe16 = {icon: '🖼', label: 'La photo de groupe qui se présente', kind: 'groupphoto', recipe: ['media'], dur: 24, defaults: {zoom: 2.4, hold: .12, title: ''},
        els: [ELT.title, elP('photo', '🖼', 'La photo', [['contain', 'Photo entière'], ['cover', 'Remplir l’image']]), elS('faces', '⭕', 'Le repère du visage', [['circle', 'Cercle'], ['square', 'Carré'], ['none', 'Rien']]), elS('lower', '▭', 'Le bandeau nom', [['bar', 'Barre'], ['ribbon', 'Ruban'], ['card', 'Carte']]), elT('lowername', '🏷', 'Le nom'), elT('lowerdates', '📅', 'Les dates et le métier')],
        sample: () => ({photo: {id: 0, filename: '', title: T('La noce, 1908')}, faces: [[.18, .3, 'Jean MAZAUD', '1880–1950'], [.38, .28, 'Rose LACOMBE', '1885–1962'], [.6, .32, 'Paul DURAND', '1878–1944'], [.8, .3, 'Louise MAZAUD', '1890–1971']].map(([x, y, name, dates]) => ({x, y, w: .1, h: .14, name, dates, living: false, occ: ''}))}),
        async prep(s, st) { st.img = await imgOf(st.d.photo); },
        camOf(s, st, P, W, H) { // la caméra : la photo entière, puis chaque visage tour à tour
            const F = st.d.faces || [], n = F.length, hold = clamp(num(s.hold) || .12, 0, .4); if (!n || P < hold) return {x: .5, y: .5, z: 1, i: -1};
            const x = (P - hold) / (1 - hold) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, z = clamp(num(s.zoom) || 2.4, 1, 6), fc = F[i], tgt = {x: fc.x + fc.w / 2, y: fc.y + fc.h / 2, z};
            const prev = i ? F[i - 1] : null, from = prev ? {x: prev.x + prev.w / 2, y: prev.y + prev.h / 2, z} : {x: .5, y: .5, z: 1}, k = EASE.inout(seg(f, 0, .35));
            return {x: lerp(from.x, tgt.x, k), y: lerp(from.y, tgt.y, k), z: lerp(from.z, tgt.z, k), i, f};
        },
        rectOf(s, st, W, H) { const im = st.img, c = elc(s, 'photo'), cover = shapeOf(c, 'contain') === 'cover', iw = im?.width || 4, ih = im?.height || 3, r = cover ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih) * .92; return {x: (W - iw * r) / 2, y: (H - ih * r) / 2, w: iw * r, h: ih * r}; },
        draw(g, s, st, p, W, H) { fillBg(g, s, W, H); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, d = SC.groupe16, F = st.d.faces || [];
            if (!st.d.photo) return emptyMsg(C, T('Aucune photo de groupe avec des visages nommés (ou elle montre une fiche confidentielle).'));
            const cam = s.cam?.mode === 'keys' ? null : d.camOf(s, st, P, W, H), R = d.rectOf(s, st, W, H);
            const view = (gx, fn) => { gx.save(); if (cam) { const z = cam.z, px = R.x + cam.x * R.w, py = R.y + cam.y * R.h; gx.translate(W / 2, H / 2); gx.scale(z, z); gx.translate(-px, -py); } else camApply(gx, s, C.p, W, H); fn(); gx.restore(); };
            await EL(C, 'photo', (gx, c) => { view(gx, () => { if (st.img) gx.drawImage(st.img, R.x, R.y, R.w, R.h); else { gx.fillStyle = '#c9c2b2'; gx.fillRect(R.x, R.y, R.w, R.h); F.forEach(f0 => person(gx, R.x + (f0.x + f0.w / 2) * R.w, R.y + R.h * .95, R.h * .75, {color: '#6b6457'})); } }); return {x: 0, y: 0, w: W, h: H}; });
            if (cam && cam.i >= 0) {
                const fc = F[cam.i], t = seg(cam.f, .3, .45) * (1 - seg(cam.f, .93, 1));
                await EL(C, 'faces', (gx, c) => { const sh = shapeOf(c, 'circle'); if (sh === 'none') return null; view(gx, () => { gx.globalAlpha *= t; gx.strokeStyle = colOr(c.color, pal.accent); gx.lineWidth = 3 / cam.z * elSize(c); const x = R.x + fc.x * R.w, y = R.y + fc.y * R.h, w = fc.w * R.w, h = fc.h * R.h; gx.beginPath(); if (sh === 'square') gx.rect(x, y, w, h); else gx.ellipse(x + w / 2, y + h / 2, w * .62, h * .62, 0, 0, Math.PI * 2); gx.stroke(); }); return null; });
                const lx = W * .05, ly = H * .76, lw = W * .5 * elSize(elc(s, 'lower')), lh = H * .14, slide = EASE.out(seg(cam.f, .35, .5)) * (1 - seg(cam.f, .92, 1));
                await EL(C, 'lower', (gx, c) => { const sh = shapeOf(c, 'bar'), x = lx - (1 - slide) * lw * 1.2; gx.fillStyle = colOr(c.color, 'rgba(0,0,0,.72)'); if (sh === 'ribbon') { gx.beginPath(); gx.moveTo(x, ly); gx.lineTo(x + lw, ly); gx.lineTo(x + lw - lh * .3, ly + lh / 2); gx.lineTo(x + lw, ly + lh); gx.lineTo(x, ly + lh); gx.closePath(); gx.fill(); } else { gx.fillRect(x, ly, lw, lh); if (sh === 'card') { gx.strokeStyle = '#fff'; gx.lineWidth = 2; gx.strokeRect(x + 4, ly + 4, lw - 8, lh - 8); } } gx.fillStyle = pal.accent; gx.fillRect(x, ly, H * .008, lh); return {x, y: ly, w: lw, h: lh}; });
                await EL(C, 'lowername', (gx, c) => { gx.globalAlpha *= slide; return tx(gx, s, c, [fc.name], {x: lx + W * .02, y: ly + lh * .14, size: lh * .36, weight: 800, color: '#ffffff', maxW: lw * .92}); });
                if (!fc.living) await EL(C, 'lowerdates', (gx, c) => { gx.globalAlpha *= slide; return tx(gx, s, c, [[fc.dates, fc.occ].filter(Boolean).join(' · ')], {x: lx + W * .02, y: ly + lh * .58, size: lh * .24, weight: 500, color: '#e6e6e6', maxW: lw * .92}); });
            }
            await titleEl(C, s.title || st.d.photo.title || '');
        }};

    /* ── 📮 la carte postale qui se retourne ── */
    SC.postale16 = {icon: '📮', label: 'La carte postale qui se retourne', kind: 'postcard', recipe: ['card'], dur: 22, defaults: {phases: ['recto', 'flip', 'verso', 'map'], title: ''},
        phases: [['recto', 'Le recto'], ['flip', 'Le retournement'], ['verso', 'Le verso et son texte'], ['map', 'La route de l’envoi']],
        els: [ELT.title, elS('card', '📮', 'La carte', [['rect', SENS('Droite', 'straight')], ['rounded', 'Coins ronds'], ['stamp', 'Bord dentelé']]), elT('text', '✍', 'Le texte écrit', {}), elS('route', '〰', 'La route', [['solid', 'Trait plein'], ['dashed', 'Tirets'], ['dotted', 'Pointillés']]), elT('places', '📍', 'Les lieux'), elS('stamp', '🏤', 'Le cachet', [['postmark', 'Cachet rond'], ['stamp', 'Timbre'], ['none', 'Rien']])],
        sample: () => ({card: {title: T('Souvenir de Royan'), date: '12 août 1912', text: T('Ma chère sœur, nous sommes bien arrivés, la mer est belle. Je t’embrasse. Jean'), writer: 'Jean MAZAUD', recipient: 'Louise MAZAUD', recto: null, verso: null, from: {n: 'Royan', lat: 45.62, lon: -1.03}, to: {n: 'Tulle', lat: 45.267, lon: 1.77}}}),
        async prep(s, st, W, H) { const cd = st.d.card; if (!cd) return; st.rec = await imgOf(cd.recto); st.ver = await imgOf(cd.verso); const pts = [cd.from, cd.to].filter(okLL); if (pts.length) { st.view = viewOf(pts, {x: 0, y: H * .15, w: W, h: H * .75}, .6); st.pts = pts.map(q => st.view.proj(q)); st.land = await landOf(st.view); } },
        async over(C) {
            const {s, st, P, W, H, pal} = C, cd = st.d.card; if (!cd) return emptyMsg(C, T('Aucune carte postale montrable.'));
            const order = phaseOrder(s, SC.postale16).filter(k => k !== 'map' || st.pts?.length === 2), n = order.length, x = P * n, i = Math.min(n - 1, Math.floor(x)), f = x - i, ph = order[i];
            if (ph === 'map') { const g = C.g; g.save(); drawLand(g, s, st, W, H); g.restore();
                await EL(C, 'route', (gx, c) => { const [a, b] = st.pts, mid = [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - H * .12], pts = Array.from({length: 24}, (_, j) => { const t = j / 23; return [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * mid[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * mid[1] + t * t * b[1]]; }); strokeLine(gx, pts, EASE.inout(f), {color: colOr(c.color, pal.accent), width: H * .007 * elSize(c), shape: shapeOf(c, 'dashed')}); const [px, py] = polyAt(pts, EASE.inout(f)); gx.font = `${H * .05}px system-ui`; gx.textAlign = 'center'; gx.fillText('✉', px, py); gx.textAlign = 'left'; return {x: 0, y: 0, w: W, h: H}; });
                await EL(C, 'places', (gx, c) => unionBox([[st.pts[0], cd.from.n || '', cd.writer], [st.pts[1], cd.to.n || '', cd.recipient]].map(([q, n0, who]) => tx(gx, s, c, [n0, who], {x: q[0], y: q[1] + H * .02, size: H * .028, weight: 700, color: pal.ink, align: 'center'}))));
            } else {
                const cw = Math.min(W * .7, H * 1.05) * elSize(elc(s, 'card')), chh = cw * .64, cx = W / 2, cy = H * .54, sc = ph === 'flip' ? Math.cos(f * Math.PI) : 1, back = ph === 'verso' || (ph === 'flip' && f > .5);
                await EL(C, 'card', (gx, c) => { gx.save(); gx.translate(cx, cy); gx.scale(Math.abs(sc) || .001, 1); const sh = shapeOf(c, 'stamp'); const pth = () => { gx.beginPath(); if (sh === 'rounded') gx.roundRect?.(-cw / 2, -chh / 2, cw, chh, cw * .03) ?? gx.rect(-cw / 2, -chh / 2, cw, chh); else gx.rect(-cw / 2, -chh / 2, cw, chh); };
                    pth(); gx.fillStyle = colOr(c.color, pal.paper); gx.fill(); gx.save(); gx.clip(); const im = back ? st.ver : st.rec; if (im) { const r = Math.max(cw / im.width, chh / im.height); gx.drawImage(im, -im.width * r / 2, -im.height * r / 2, im.width * r, im.height * r); } else if (back) { gx.strokeStyle = 'rgba(0,0,0,.25)'; gx.lineWidth = 1; for (let k = 1; k < 7; k++) { gx.beginPath(); gx.moveTo(cw * .05, -chh / 2 + chh * k / 7); gx.lineTo(cw * .45, -chh / 2 + chh * k / 7); gx.stroke(); } gx.beginPath(); gx.moveTo(0, -chh * .42); gx.lineTo(0, chh * .42); gx.stroke(); } else { gx.fillStyle = '#9db7c9'; gx.fillRect(-cw / 2, -chh / 2, cw, chh * .55); gx.fillStyle = '#d8c69a'; gx.fillRect(-cw / 2, chh * .05, cw, chh * .45); gx.fillStyle = '#222'; gx.font = `700 ${chh * .1}px ${SERIF}`; gx.textAlign = 'center'; gx.fillText(cd.title || '', 0, chh * .38); gx.textAlign = 'left'; }
                    gx.restore(); pth(); gx.strokeStyle = '#000'; gx.lineWidth = 3; if (sh === 'stamp') gx.setLineDash([6, 4]); gx.stroke(); gx.setLineDash([]); gx.restore(); return {x: cx - cw / 2, y: cy - chh / 2, w: cw, h: chh}; });
                if (ph === 'verso') {
                    await EL(C, 'text', (gx, c) => { const lines = wrapText(gx, cd.text || '', cw * .42, H * .026 * elSize(c), fontOf(s, c, SCRIPT)); const all = typed(lines.join('\n'), EASE.linear(seg(f, .05, .85))).split('\n'); return tx(gx, s, c, all, {x: cx - cw * .46, y: cy - chh * .4, size: H * .026, weight: 500, color: '#1f2a6b', font: SCRIPT, italic: true}); });
                    await EL(C, 'stamp', (gx, c) => { const sh = shapeOf(c, 'postmark'); if (sh === 'none') return null; const r = cw * .07, x = cx + cw * .38, y = cy - chh * .3; gx.globalAlpha *= seg(f, .2, .3); gx.strokeStyle = colOr(c.color, '#5b3a8a'); gx.fillStyle = gx.strokeStyle; gx.lineWidth = 2; if (sh === 'stamp') { gx.strokeRect(x - r, y - r * 1.2, r * 2, r * 2.4); gx.font = `${r}px system-ui`; gx.textAlign = 'center'; gx.fillText('✉', x, y + r * .3); } else { gx.beginPath(); gx.arc(x, y, r, 0, Math.PI * 2); gx.stroke(); gx.font = `700 ${r * .38}px ${MONO}`; gx.textAlign = 'center'; gx.fillText(String(cd.date || '').slice(0, 14), x, y + r * .12); } gx.textAlign = 'left'; return {x: x - r, y: y - r, w: r * 2, h: r * 2}; });
                }
            }
            await titleEl(C, s.title || [cd.title, cd.date].filter(Boolean).join(' · '));
        }};
    const phaseOrder = (s, def) => { const all = def.phases.map(x => x[0]), want = Array.isArray(s.phases) ? s.phases.filter(k => all.includes(k)) : []; return want.length ? want : all; };

    /* ── 🎙 la voix sur la photo ── */
    SC.voix16 = {icon: '🎙', label: 'La voix sur la photo', kind: 'voix', recipe: ['audio', 'photo'], dur: 30, defaults: {audioIn: 0, words: 12, z0: 1, z1: 1.15, title: ''},
        els: [ELT.title, elP('photo', '🖼', 'La photo', [['cover', 'Remplir l’image'], ['contain', 'Photo entière'], ['oval', 'Ovale']]), elT('words', '💬', 'Les mots (karaoké)'), elT('note', 'ℹ️', 'La note sur le minutage')],
        sample: () => ({audio: {id: 0, filename: '', title: T('Grand-mère raconte la moisson')}, lines: [{t: 0, text: T('On partait au lever du jour, avec les faux sur l’épaule.')}, {t: 6, text: T('À midi, la soupe arrivait dans les champs.')}, {t: 11, text: T('Le soir, on dansait dans la grange.')}], text: '', photo: null}),
        async prep(s, st) { st.img = await imgOf(st.d.photo); st.words = wordsOf(s, st.d, (Number(s.dur) || 30)); },
        draw(g, s, st, p, W, H) { fillBg(g, s, W, H); },
        async over(C) {
            const {s, st, P, W, H, pal, local} = C; if (!st.d.audio) return emptyMsg(C, T('Aucun son montrable dans la base.'));
            await EL(C, 'photo', (gx, c) => { const z = lerp(num(s.z0) || 1, num(s.z1) || 1.15, EASE.smooth(P)), sh = shapeOf(c, 'cover'); gx.save(); gx.translate(W / 2, H * .42); gx.scale(z, z); const w = W * (sh === 'contain' ? .7 : 1), h = H * (sh === 'contain' ? .6 : .84); const b = framed(gx, st.img, -w / 2, -h / 2, w, h, sh === 'oval' ? 'oval' : 'plain', {fill: sh === 'contain' ? 'contain' : 'cover'}); gx.restore(); return {x: W / 2 - w / 2, y: H * .42 - h / 2, w, h}; });
            const t = local + (num(s.audioIn) || 0), W2 = st.words.list, cur = W2.findIndex(w => t < w.t1), per = clamp(Math.round(num(s.words) || 12), 4, 30), i0 = Math.max(0, Math.floor(Math.max(0, cur < 0 ? W2.length - 1 : cur) / per) * per), chunk = W2.slice(i0, i0 + per);
            await EL(C, 'words', (gx, c) => { const sz = H * .042 * elSize(c), f = fontOf(s, c, 'system-ui, sans-serif'), wt = elWeight(c, 800), it = italicOf(c, false) ? 'italic ' : ''; gx.font = `${it}${wt} ${sz}px ${f}`; const sp = gx.measureText(' ').width, lines = [[]]; let lw = 0; chunk.forEach(w => { const ww = gx.measureText(w.w).width; if (lw + ww > W * .86 && lines[lines.length - 1].length) { lines.push([]); lw = 0; } lines[lines.length - 1].push({...w, ww}); lw += ww + sp; });
                const y0 = H * .9 - lines.length * sz * 1.25, box = {x: W * .05, y: y0 - sz, w: W * .9, h: lines.length * sz * 1.25 + sz * .5}; gx.fillStyle = 'rgba(0,0,0,.55)'; gx.fillRect(box.x, box.y, box.w, box.h);
                lines.forEach((L, li) => { const tw = L.reduce((a, w) => a + w.ww + sp, -sp); let x = c.align === 'left' ? W * .07 : c.align === 'right' ? W * .93 - tw : (W - tw) / 2; L.forEach(w => { const on = t >= w.t0; gx.fillStyle = on ? colOr(c.color, pal.accent) : 'rgba(255,255,255,.55)'; gx.fillText(w.w, x, y0 + li * sz * 1.25); x += w.ww + sp; }); }); return box; });
            if (!st.words.timed) await EL(C, 'note', (gx, c) => tx(gx, s, c, [T('Sans minutage des mots : les mots sont répartis également sur la durée.')], {x: W * .05, y: H * .955, size: H * .018, color: pal.mute, W, H}));
            await titleEl(C, s.title || st.d.audio.title);
        }};
    /** les mots et leurs heures : lignes horodatées (Studio son) → mots répartis dans chaque ligne ; sinon tout réparti sur la durée */
    function wordsOf(s, d, dur) {
        const lines = (d.lines || []).filter(l => l && l.text), out = [];
        if (lines.length) { lines.forEach((l, i) => { const t0 = Number(l.t) || 0, t1 = i + 1 < lines.length ? Number(lines[i + 1].t) : Math.max(t0 + 2, dur + (num(s.audioIn) || 0)), ws = String(l.text).split(/\s+/).filter(Boolean); ws.forEach((w, j) => out.push({w, t0: t0 + (t1 - t0) * j / ws.length, t1: t0 + (t1 - t0) * (j + 1) / ws.length})); }); return {list: out, timed: true}; }
        const ws = String(d.text || '').split(/\s+/).filter(Boolean).slice(0, 2000); ws.forEach((w, j) => out.push({w, t0: dur * j / ws.length, t1: dur * (j + 1) / ws.length}));
        return {list: out, timed: false};
    }

    /* ── 💰 le prix qui monte ── */
    SC.prix16 = {icon: '💰', label: 'Le prix qui monte', kind: '', recipe: ['year', 'rows', 'bread', 'wage'], dur: 18, defaults: {year: 1850, bread: true, wage: true, rows: [{icon: '🐄', label: 'Une vache', price: 150}], title: ''},
        local: s => priceRows(s),
        els: [ELT.title, elS('items', '🧺', 'Les articles', [['emoji', 'Image'], ['circle', 'Pastille'], ['none', 'Rien']]), elT('labels', '🏷', 'Les noms des articles'), elT('prices', '🪙', 'Le prix d’époque'), elT('euros', '💶', 'La valeur en euros'), elT('days', '🧑‍🌾', 'En jours de travail'), elT('note', '📚', 'La source')],
        async over(C) {
            const {s, st, P, W, H, pal} = C, d = st.d, R = d.rows || []; if (!R.length) return emptyMsg(C, T('Le convertisseur d’autrefois n’est pas chargé.'));
            const n = R.length, rh = Math.min(H * .7 / n, H * .2), y0 = H * .2;
            for (const [key, fn] of [['items', null], ['labels', 1], ['prices', 2], ['euros', 3], ['days', 4]]) {
                await EL(C, key, (gx, c) => { const b = []; R.forEach((r, i) => { const t = EASE.out(seg(P, i / n * .6, i / n * .6 + .25)), y = y0 + i * rh; if (t <= 0) return; gx.globalAlpha *= t;
                    if (!fn) { const sh = shapeOf(c, 'emoji'); if (sh === 'emoji') { gx.font = `${rh * .6 * elSize(c)}px system-ui, "Noto Color Emoji"`; gx.fillText(r.icon, W * .05, y + rh * .7); } else if (sh === 'circle') { gx.fillStyle = colOr(c.color, pal.accent2); dot(gx, W * .08, y + rh * .45, rh * .25 * elSize(c)); gx.fill(); } }
                    if (fn === 1) b.push(tx(gx, s, c, [r.label], {x: W * .16, y: y + rh * .1, size: rh * .3, weight: 700, color: pal.ink, maxW: W * .3}));
                    if (fn === 2) b.push(tx(gx, s, c, [`${fmtN(r.price, 2)} ${d.unit}`, String(d.year)], {x: W * .16, y: y + rh * .46, size: rh * .22, weight: 500, color: pal.mute}));
                    if (fn === 3) { const k = EASE.out(seg(P, i / n * .6 + .15, i / n * .6 + .5)); b.push(tx(gx, s, c, [Number.isFinite(r.euros) ? `≈ ${fmtN(r.euros * k, r.euros < 10 ? 2 : 0)} €` : '—'], {x: W * .62, y: y + rh * .12, size: rh * .42, weight: 900, color: pal.accent, align: 'right'})); }
                    if (fn === 4 && Number.isFinite(r.days)) b.push(tx(gx, s, c, [r.days < 1 ? T('{h} h de travail', {h: fmtN(r.days * 10, 1)}) : T('{n} jours de travail', {n: fmtN(r.days, 1)})], {x: W * .95, y: y + rh * .2, size: rh * .28, weight: 700, color: pal.accent2, align: 'right'}));
                    gx.globalAlpha = elOp(c); }); return unionBox(b); });
            }
            await EL(C, 'note', (gx, c) => tx(gx, s, c, [T('Euros d’aujourd’hui : {s}', {s: d.source || 'INSEE'}) + (d.estimate ? ' · ' + T('ordre de grandeur') : ''), R.some(r => r.src === 'user') ? T('Les autres prix : ceux que tu as écrits.') : ''], {x: W * .05, y: H * .93, size: H * .018, color: pal.mute, maxW: W * .9, W, H}));
            await titleEl(C, s.title || T('Combien ça coûtait en {y} ?', {y: String(d.year)}));
        }};

    /* ── 🧬 l'ADN qui se dilue ── */
    const sideCol = (sosa, gen, pal, by) => { if (gen === 0) return pal.ink; const first = sosa >> (gen - 1); const base = by === 'each' ? `hsl(${Math.round(hash(sosa, 2) * 360)},60%,55%)` : null; if (base) return base; const k = (sosa - 2 ** gen) / 2 ** gen; return first === 2 ? `hsl(${210 + k * 60},65%,${45 + k * 20}%)` : `hsl(${350 - k * 50},65%,${48 + k * 18}%)`; };
    SC.adn16 = {icon: '🧬', label: 'L’ADN qui se dilue', kind: 'adn', recipe: ['pid', 'gens'], dur: 20, defaults: {gens: 5, colorBy: 'side', title: ''},
        els: [ELT.title, elS('bar', '▬', 'La barre de la personne', [['bar', 'Barre'], ['ring', 'Anneau'], ['tube', 'Tube arrondi']]), elT('segnames', '🏷', 'Les noms des ancêtres'), elT('genlabel', '🔢', 'La part par génération'), elT('note', 'ℹ️', 'La note')],
        sample: () => ({gens: 4, rows: [[1, 'Louis MAZAUD'], [2, 'Pierre MAZAUD'], [3, 'Rose LACOMBE'], [4, 'Jean MAZAUD'], [5, 'Anne DURAND'], [6, 'Paul LACOMBE'], [7, 'Marie VALOMBRE'], [8, 'Antoine MAZAUD'], [9, 'Jeanne VIDAL'], [12, 'Louis LACOMBE'], [14, 'Joseph VALOMBRE']].map(([s0, name]) => ({s: s0, name, by: null, dy: null}))}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, rows = st.d.rows || [], G = clamp(Number(st.d.gens) || 5, 2, 8); if (!rows.length) return emptyMsg(C, T('Aucun ancêtre montrable.'));
            const bySosa = new Map(rows.map(r => [r.s, r])), x = EASE[s.ease || 'linear'](P) * (G - 1), g0 = Math.min(G - 1, Math.floor(x)), f = EASE.smooth(x - g0), gen = g0 + (f > .5 ? 1 : 0), cur = Math.min(G - 1, gen);
            const bx = W * .06, bw = W * .88, by = H * .38, bh = H * .14 * elSize(elc(s, 'bar'));
            const draw1 = (gx, g, alpha, c) => { const n = 2 ** g, sh = shapeOf(c, 'bar'); for (let i = 0; i < n; i++) { const so = n + i, r = bySosa.get(so); gx.globalAlpha = alpha * elOp(c); gx.fillStyle = r ? sideCol(so, g, pal, s.colorBy) : pal.grid; if (sh === 'ring') { const cx = W / 2, cy = H * .48, R0 = H * .25, a0 = -Math.PI / 2 + i / n * Math.PI * 2, a1 = a0 + Math.PI * 2 / n; gx.beginPath(); gx.arc(cx, cy, R0, a0, a1); gx.arc(cx, cy, R0 * .62, a1, a0, true); gx.closePath(); gx.fill(); } else { const x0 = bx + bw * i / n, w = bw / n; gx.fillRect(x0, by, Math.max(.5, w - (n < 64 ? 1 : 0)), bh); } } if (sh === 'tube' && alpha > .99) { gx.globalAlpha = 1; gx.strokeStyle = '#000'; gx.lineWidth = 3; gx.strokeRect(bx, by, bw, bh); } };
            await EL(C, 'bar', (gx, c) => { draw1(gx, g0, 1, c); if (f > 0 && g0 + 1 < G) draw1(gx, g0 + 1, f, c); return {x: bx, y: by, w: bw, h: bh}; });
            await EL(C, 'segnames', (gx, c) => { if (cur > 3 || shapeOf(elc(s, 'bar'), 'bar') === 'ring') return null; const n = 2 ** cur, b = []; for (let i = 0; i < n; i++) { const r = bySosa.get(n + i); if (!r) continue; const x0 = bx + bw * (i + .5) / n; b.push(tx(gx, s, c, [r.name], {x: x0, y: by + bh + H * .02 + (i % 2) * H * .035 * (n > 4 ? 1 : 0), size: H * .022, weight: 600, color: pal.ink, align: 'center', maxW: bw / n * (n > 4 ? 1.9 : .95)})); } return unionBox(b); });
            await EL(C, 'genlabel', (gx, c) => tx(gx, s, c, [cur ? T('Génération {g} : {p} % chacun, en théorie', {g: String(cur), p: fmtN(100 / 2 ** cur, cur > 4 ? 2 : 1)}) : T('Toi : 100 %')], {x: W / 2, y: H * .22, size: H * .045, weight: 800, color: pal.accent, align: 'center', W, H}));
            await EL(C, 'note', (gx, c) => tx(gx, s, c, [T('Part théorique : en réalité, l’ADN se transmet par morceaux, au hasard.')], {x: W / 2, y: H * .92, size: H * .02, color: pal.mute, align: 'center', W, H}));
            await titleEl(C, s.title || T('L’ADN qui se dilue'));
        }};

    /* ── 🌳 l'arbre en 3D qui tourne ── */
    SC.arbre3d16 = {icon: '🌳', label: 'L’arbre en 3D qui tourne', kind: 'tree3d', recipe: ['pid', 'gens'], dur: 20, defaults: {gens: 5, turns: 1, tilt: .5, title: ''},
        els: [ELT.title, elS('nodes', '⚪', 'Les personnes', [['sphere', 'Boule'], ['disc', 'Disque'], ['square', 'Carré'], ['star', 'Étoile']]), elS('links', '〰', 'Les liens', [['solid', 'Trait plein'], ['dashed', 'Tirets']]), elT('names', '🏷', 'Les noms'), elS('levels', '⭕', 'Les étages', [['ring', 'Anneau'], ['plate', SENS('Plateau', 'disc')], ['none', 'Rien']])],
        sample: () => SC.adn16.sample(),
        async over(C) {
            const {s, st, P, W, H, pal} = C, rows = st.d.rows || []; if (!rows.length) return emptyMsg(C, T('Aucun ancêtre montrable.'));
            const G = Math.max(...rows.map(r => Math.floor(Math.log2(r.s)))) + 1, ang = P * Math.PI * 2 * (num(s.turns) || 1), tilt = clamp(num(s.tilt) || .5, .1, 1), cx = W / 2, cy = H * .82, lv = H * .65 / Math.max(1, G - 1 || 1), R0 = Math.min(W, H) * .42;
            const pos = so => { const g = Math.floor(Math.log2(so)), n = 2 ** g, i = so - n, a = (i + .5) / n * Math.PI * 2 + ang, r = g ? R0 * (.25 + .75 * g / Math.max(1, G - 1)) : 0; const x3 = Math.cos(a) * r, z3 = Math.sin(a) * r; return {x: cx + x3, y: cy - g * lv + z3 * tilt * .35, z: z3, g}; };
            const grow = so => seg(P * 1.6, Math.floor(Math.log2(so)) / G, Math.floor(Math.log2(so)) / G + .3);
            await EL(C, 'levels', (gx, c) => { const sh = shapeOf(c, 'ring'); if (sh === 'none') return null; for (let g = 1; g < G; g++) { const r = R0 * (.25 + .75 * g / Math.max(1, G - 1)); gx.beginPath(); gx.ellipse(cx, cy - g * lv, r, r * tilt * .35, 0, 0, Math.PI * 2); if (sh === 'plate') { gx.fillStyle = colOr(c.color, pal.grid); gx.fill(); } else { gx.strokeStyle = colOr(c.color, pal.mute); gx.lineWidth = 1; gx.stroke(); } } return null; });
            const sorted = rows.slice().sort((a, b) => pos(a.s).z - pos(b.s).z);
            await EL(C, 'links', (gx, c) => { gx.strokeStyle = colOr(c.color, pal.mute); gx.lineWidth = Math.max(1, H * .002 * elSize(c)); gx.setLineDash(shapeOf(c, 'solid') === 'dashed' ? [6, 5] : []); rows.forEach(r => { if (r.s < 2) return; const ch = Math.floor(r.s / 2), a = pos(r.s), b = pos(ch), k = grow(r.s); if (k <= 0) return; gx.beginPath(); gx.moveTo(b.x, b.y); gx.lineTo(lerp(b.x, a.x, k), lerp(b.y, a.y, k)); gx.stroke(); }); gx.setLineDash([]); return null; });
            await EL(C, 'nodes', (gx, c) => { sorted.forEach(r => { const q = pos(r.s), k = grow(r.s); if (k < 1) return; const depth = (q.z / R0 + 1) / 2, rr = H * .012 * elSize(c) * (.6 + depth * .6), sh = shapeOf(c, 'sphere'); if (sh === 'sphere') { const gr = gx.createRadialGradient(q.x - rr * .3, q.y - rr * .3, rr * .1, q.x, q.y, rr); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, colOr(c.color, sideCol(r.s, q.g, pal, 'side'))); gx.fillStyle = gr; dot(gx, q.x, q.y, rr); } else { gx.fillStyle = colOr(c.color, sideCol(r.s, q.g, pal, 'side')); dot(gx, q.x, q.y, rr, sh === 'disc' ? 'circle' : sh); } gx.fill(); }); return {x: cx - R0, y: cy - G * lv, w: R0 * 2, h: G * lv}; });
            await EL(C, 'names', (gx, c) => { const b = []; sorted.forEach(r => { const q = pos(r.s); if (grow(r.s) < 1 || q.z < 0 || q.g > 3) return; b.push(tx(gx, s, c, [r.name], {x: q.x, y: q.y - H * .045, size: H * .02, weight: 600, color: pal.ink, align: 'center', maxW: W * .2})); }); return unionBox(b); });
            await titleEl(C, s.title || T('L’arbre en 3D'));
        }};

    /* ── 🎞 le générique de fin ── */
    SC.generique16 = {icon: '🎞', label: 'Le générique de fin', kind: 'credits', recipe: ['_pids', '_root'], dur: 24, defaults: {music: '', thanks: '', sections: ['people', 'sources', 'archives', 'music', 'thanks'], title: ''},
        phases: [['people', 'Les personnes du film'], ['sources', 'Les sources'], ['archives', 'Les archives remerciées'], ['music', 'La musique'], ['thanks', 'Les remerciements']],
        els: [ELT.title, elT('heads', '🔠', 'Les titres des parties'), elT('names', '🏷', 'Les noms'), elT('lines', '📚', 'Les sources et archives'), elS('rule', '➖', 'Les filets', [['line', 'Trait'], ['dots', 'Points'], ['none', 'Rien']])],
        sample: () => ({people: [['Pierre MAZAUD', 1750, 1810], ['Marie LACOMBE', 1755, 1820], ['Jean MAZAUD', 1780, 1850], ['Anne DURAND', 1785, 1860]].map(([name, by, dy]) => ({name, by, dy})), sources: [T('Registres paroissiaux de Tulle'), T('Recensement de 1836')], archives: [T('Archives départementales de la Corrèze')]}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, d = st.d, blocks = [];
            const order = Array.isArray(s.sections) && s.sections.length ? s.sections : SC.generique16.phases.map(x => x[0]);
            order.forEach(k => { if (k === 'people' && d.people?.length) blocks.push(['head', T('Avec')], ...d.people.map(p => ['name', p.name + (p.by || p.dy ? '  ' + lifeY(p) : '')])); if (k === 'sources' && d.sources?.length) blocks.push(['head', T('Sources')], ...d.sources.map(x => ['line', x])); if (k === 'archives' && d.archives?.length) blocks.push(['head', T('Merci aux archives')], ...d.archives.map(x => ['line', x])); if (k === 'music' && s.music) blocks.push(['head', T('Musique')], ['line', s.music]); if (k === 'thanks' && s.thanks) blocks.push(['head', T('Merci')], ...String(s.thanks).split('\n').map(x => ['line', x])); });
            const lh = H * .055, total = (blocks.length + 2) * lh, y0 = lerp(H, -total + H * .3, EASE[s.ease || 'linear'](P));
            await titleEl(C, s.title || T('Générique'), {x: W / 2, y: y0 - lh * 1.6, align: 'center', size: .07});
            await EL(C, 'rule', (gx, c) => { const sh = shapeOf(c, 'line'); if (sh === 'none') return null; gx.fillStyle = colOr(c.color, pal.accent); const w = W * .16 * elSize(c); blocks.forEach(([k], i) => { if (k !== 'head') return; const y = y0 + i * lh + lh * .3 + H * .05; if (y < -lh || y > H + lh) return; if (sh === 'dots') { for (let j = 0; j < 7; j++) { dot(gx, W / 2 - w / 2 + j * w / 6, y, H * .004); gx.fill(); } } else gx.fillRect(W / 2 - w / 2, y, w, Math.max(1, H * .003)); }); return null; });
            for (const [key, kind, size, col, wt] of [['heads', 'head', .034, pal.accent, 800], ['names', 'name', .032, pal.ink, 600], ['lines', 'line', .026, pal.mute, 500]]) {
                await EL(C, key, (gx, c) => unionBox(blocks.map(([k, t], i) => { if (k !== kind) return null; const y = y0 + i * lh + (k === 'head' ? lh * .3 : 0); if (y < -lh || y > H + lh) return null; return tx(gx, s, c, [k === 'head' ? t.toUpperCase() : t], {x: W / 2, y, size: H * size, weight: wt, color: col, align: 'center', maxW: W * .9}); })));
            }
        }};

    /* ── 📺 le carton du film muet ── */
    SC.intertitre16 = {icon: '📺', label: 'Carton de film muet', kind: '', recipe: [], dur: 4, defaults: {title: 'Et la famille s’installa à Tulle…', subtitle: '', bg: '#000000', ink: '#f2ede1', flicker: .5, look: 'nuit'},
        local: () => ({}),
        els: [mkEl('frame', '🖼', 'Le cadre', SHP, {shapes: [['nouveau', 'Art nouveau'], ['simple', 'Simple'], ['double', 'Double'], ['none', 'Rien']]}), elT('card', '🔤', 'Le texte du carton', {field: 'title'}), elT('small', '🔡', 'La petite ligne', {field: 'subtitle'})],
        draw(g, s, st, p, W, H) { g.fillStyle = colOr(s.bg, '#000'); g.fillRect(0, 0, W, H); const fl = clamp(num(s.flicker) || 0, 0, 1); if (fl) { g.fillStyle = `rgba(255,255,255,${(hash(Math.floor(p * 400), 1) * .05 * fl).toFixed(3)})`; g.fillRect(0, 0, W, H); } },
        async over(C) {
            const {s, P, W, H} = C, ink = colOr(s.ink, '#f2ede1'), t = EASE.out(seg(P, 0, .15)) * (1 - seg(P, .9, 1));
            await EL(C, 'frame', (gx, c) => { const sh = shapeOf(c, 'nouveau'); if (sh === 'none') return null; const m = Math.min(W, H) * .07 * elSize(c); gx.strokeStyle = colOr(c.color, ink); gx.lineWidth = Math.max(2, H * .005); gx.strokeRect(m, m, W - m * 2, H - m * 2); if (sh === 'double' || sh === 'nouveau') gx.strokeRect(m * 1.35, m * 1.35, W - m * 2.7, H - m * 2.7); if (sh === 'nouveau') { [[m, m], [W - m, m], [m, H - m], [W - m, H - m]].forEach(([x, y]) => { gx.beginPath(); gx.arc(x, y, m * .5, 0, Math.PI * 2); gx.stroke(); }); } return {x: m, y: m, w: W - m * 2, h: H - m * 2}; });
            await EL(C, 'card', (gx, c) => { gx.globalAlpha *= t; const lines = wrapText(gx, s.title || '', W * .7, H * .075 * elSize(c), fontOf(s, c, SERIF)); return tx(gx, s, c, lines, {x: W / 2, y: H * .48, base: 'middle', size: H * .075, weight: 600, color: ink, align: 'center', font: SERIF, italic: true, lh: 1.3}); });
            if (s.subtitle) await EL(C, 'small', (gx, c) => { gx.globalAlpha *= t; return tx(gx, s, c, [s.subtitle], {x: W / 2, y: H * .76, size: H * .035, color: ink, align: 'center', font: SERIF}); });
        }};

    /* ── 🧭 le sommaire animé ── */
    SC.sommaire16 = {icon: '🧭', label: 'Le sommaire animé', kind: '', recipe: ['_chapters', 'chapFrom'], dur: 16, cam: true, defaults: {chapFrom: 'titles', zoom: 1.8, title: ''},
        local: s => ({chapters: Array.isArray(s._chapters) && s._chapters.length ? s._chapters : (s.src === 'sample' || !A()?.api ? [{name: T('Les origines'), icon: '📺'}, {name: T('Le départ pour Paris'), icon: '🚂'}, {name: T('La grande guerre'), icon: '⚔️'}, {name: T('Aujourd’hui'), icon: '🌳'}] : [])}),
        els: [ELT.title, elS('frise', '➖', 'La frise', [['line', 'Trait'], ['band', 'Bande'], ['dashed', 'Tirets']]), elS('marks', '◆', 'Les repères', [['circle', 'Rond'], ['diamond', 'Losange'], ['square', 'Carré'], ['star', 'Étoile']]), elT('chapnames', '🏷', 'Les noms des chapitres'), elT('nums', '🔢', 'Les numéros')],
        auto(s, st, P, W, H) { const n = (st.d.chapters || []).length; if (!n) return {z: 1}; const x = EASE.inout(P) * (n - 1), i = Math.round(x); return {x: W * (.1 + .8 * (n > 1 ? x / (n - 1) : .5)), y: H * .55, z: lerp(1, clamp(num(s.zoom) || 1.8, 1, 4), Math.sin(P * Math.PI) ** .5) - Math.abs(x - i) * .3}; },
        async over(C) {
            const {s, st, P, W, H, pal} = C, ch = st.d.chapters || []; if (!ch.length) return emptyMsg(C, T('Pas de chapitre : ajoute des cartons de titre (ou des scènes nommées) après le sommaire.'));
            const n = ch.length, X = i => W * (.1 + .8 * (n > 1 ? i / (n - 1) : .5)), y = H * .55, cur = EASE.inout(P) * (n - 1);
            await withCam(C, camAt0(C), async cam => {
                await EL(C, 'frise', (gx, c) => { gx.strokeStyle = gx.fillStyle = colOr(c.color, pal.mute); const sh = shapeOf(c, 'line'); if (sh === 'band') gx.fillRect(W * .05, y - H * .015, W * .9, H * .03); else { gx.lineWidth = H * .006 * elSize(c); gx.setLineDash(sh === 'dashed' ? [12, 8] : []); gx.beginPath(); gx.moveTo(W * .05, y); gx.lineTo(W * .95, y); gx.stroke(); gx.setLineDash([]); } gx.fillStyle = pal.accent; gx.fillRect(W * .05, y - H * .004, (X(cur) - W * .05), H * .008); return {x: W * .05, y: y - H * .02, w: W * .9, h: H * .04}; });
                await EL(C, 'marks', (gx, c) => { ch.forEach((_, i) => { const on = Math.abs(cur - i) < .5; gx.fillStyle = on ? colOr(c.color, pal.accent) : pal.ink; dot(gx, X(i), y, H * (on ? .022 : .014) * elSize(c), shapeOf(c, 'diamond')); gx.fill(); gx.strokeStyle = '#000'; gx.lineWidth = 2; gx.stroke(); }); return null; });
                await EL(C, 'chapnames', (gx, c) => unionBox(ch.map((k, i) => tx(gx, s, c, [(k.icon ? k.icon + ' ' : '') + k.name], {x: X(i), y: y + (i % 2 ? H * .05 : -H * .1), size: H * (Math.abs(cur - i) < .5 ? .036 : .026), weight: 700, color: Math.abs(cur - i) < .5 ? pal.ink : pal.mute, align: 'center', maxW: W * .8 / Math.max(2, n) * 1.8}))));
                await EL(C, 'nums', (gx, c) => unionBox(ch.map((_, i) => tx(gx, s, c, [String(i + 1)], {x: X(i), y: y + (i % 2 ? -H * .06 : H * .03), size: H * .022, weight: 800, color: pal.mute, align: 'center'}))));
            });
            await titleEl(C, s.title || T('Sommaire'));
        }};

    /* ── ⏩ ma recherche en accéléré ── */
    const fanXY = (so, cx, cy, R, gens, open = Math.PI * 1.1) => { const g = Math.floor(Math.log2(so)), n = 2 ** g, i = so - n, a0 = -Math.PI / 2 - open / 2 + open * i / n, a1 = a0 + open / n, r0 = g ? R * (.18 + .82 * (g - 1) / gens) : 0, r1 = R * (.18 + .82 * g / gens); return {a0, a1, r0, r1, g}; };
    SC.recherche16 = {icon: '⏩', label: 'Ma recherche en accéléré', kind: 'recherche', recipe: ['pid', 'gens', 'order'], dur: 20, defaults: {gens: 6, order: 'created', title: ''},
        els: [ELT.title, elS('fan', '🌈', 'L’éventail', [['fan', 'Éventail'], ['dots', 'Points']]), elT('names', '🏷', 'Les noms'), elT('ticker', '📅', 'La date de la trouvaille'), elT('counter', '🔢', 'Le compteur')],
        sample: () => ({gens: 4, rows: SC.adn16.sample().rows.map((r, i) => ({...r, created: `20${String(18 + Math.floor(i / 3)).padStart(2, '0')}-${String(1 + (i * 5) % 12).padStart(2, '0')}-15`}))}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, rows = (st.d.rows || []).slice().sort((a, b) => String(a.created).localeCompare(String(b.created)) || a.s - b.s); if (!rows.length) return emptyMsg(C, T('Aucun ancêtre montrable.'));
            const G = Math.max(...rows.map(r => Math.floor(Math.log2(r.s)))) + 1, cx = W / 2, cy = H * .86, R = Math.min(W * .46, H * .72), k = EASE[s.ease || 'linear'](P) * rows.length, shown = rows.slice(0, Math.ceil(k));
            await EL(C, 'fan', (gx, c) => { const sh = shapeOf(c, 'fan'); shown.forEach((r, j) => { const q = fanXY(r.s, cx, cy, R, G), t = clamp(k - j, 0, 1); gx.globalAlpha = elOp(c) * t; gx.fillStyle = colOr(c.color, sideCol(r.s, q.g, pal, 'side')); if (sh === 'dots') { const a = (q.a0 + q.a1) / 2, rr = (q.r0 + q.r1) / 2; dot(gx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, H * .012 * elSize(c)); gx.fill(); return; } gx.beginPath(); gx.arc(cx, cy, Math.max(q.r1, 1), q.a0, q.a1); gx.arc(cx, cy, q.r0, q.a1, q.a0, true); gx.closePath(); gx.fill(); gx.strokeStyle = pal.bg; gx.lineWidth = 1; gx.stroke(); }); return {x: cx - R, y: cy - R, w: R * 2, h: R}; });
            await EL(C, 'names', (gx, c) => unionBox(shown.filter(r => r.s < 16).map(r => { const q = fanXY(r.s, cx, cy, R, G), a = (q.a0 + q.a1) / 2, rr = (q.r0 + q.r1) / 2; return tx(gx, s, c, [r.first || r.name], {x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr, base: 'middle', size: H * .02, weight: 700, color: '#ffffff', align: 'center', maxW: (q.r1 - q.r0) * 1.4}); })));
            const last = shown[shown.length - 1];
            await EL(C, 'ticker', (gx, c) => tx(gx, s, c, [last?.created ? fmtDate(last.created) : '', last ? T('trouvé·e : {n}', {n: last.name}) : ''], {x: W * .95, y: H * .05, size: H * .045, weight: 800, color: pal.accent, align: 'right', W, H, maxW: W * .5}));
            await EL(C, 'counter', (gx, c) => tx(gx, s, c, [T('{n} ancêtres', {n: String(shown.length)})], {x: W * .05, y: H * .14, size: H * .035, weight: 700, color: pal.ink, W, H}));
            await titleEl(C, s.title || T('Ma recherche en accéléré'));
        }};
    const fmtDate = d => { try { return new Date(String(d).slice(0, 10) + 'T12:00:00Z').toLocaleDateString(root.document?.documentElement?.lang || 'fr', {month: 'long', year: 'numeric', timeZone: 'UTC'}); } catch (_) { return String(d); } };

    /* ── 🏛 la visite du musée ── */
    SC.musee16 = {icon: '🏛', label: 'La visite du musée en vidéo', kind: 'musee', recipe: ['museum'], dur: 30, defaults: {zoom: 2, title: ''},
        els: [ELT.title, elS('wall', '🧱', 'Le mur', [['plain', 'Uni'], ['panels', 'Lambris']]), elP('frames', '🖼', 'Les cadres', [['gold', 'Doré'], ['plain', 'Simple'], ['polaroid', 'Passe-partout'], ['oval', 'Ovale']]), elT('cartel', '🏷', 'Le cartel'), elT('floor', '🪜', 'L’étage et la salle')],
        sample: () => ({museum: {title: T('Musée de la famille'), rooms: [{name: T('Les visages de la famille'), level: 0, items: [T('Portrait de Pierre'), T('La noce de 1908'), T('Le livret militaire')].map(t => ({kind: 'photo', title: t, cartel: T('Don de la famille DURAND'), media: null}))}, {name: T('Le grenier'), level: 1, items: [{kind: 'object', title: T('La malle de Louise'), cartel: '1912', media: null}]}]}}),
        async prep(s, st) { st.stops = []; for (const r of st.d.museum?.rooms || []) for (const it of r.items) st.stops.push({room: r, it, img: await imgOf(it.media || (it.url ? {url: it.url} : null))}); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, S = st.stops || []; if (!S.length) return emptyMsg(C, T('Le musée est vide (ou ne montre que des fiches cachées).'));
            const n = S.length, x = EASE.inout(P) * (n - .001), i = Math.floor(x), f = x - i, wallW = W * .7, pan = lerp(i, i + 1, EASE.inout(seg(f, .65, 1))), z = clamp(num(s.zoom) || 2, 1, 4);
            const g = C.g; g.save(); g.translate(W / 2, H * .5); const zz = lerp(1, z, Math.sin(clamp(f / .65, 0, 1) * Math.PI) ** .6 * (f < .65 ? 1 : 1 - seg(f, .65, 1))); g.scale(zz, zz); g.translate(-(pan * wallW + wallW / 2), -H * .5);
            await EL(C, 'wall', (gx, c) => { gx.fillStyle = colOr(c.color, pal.paper); gx.fillRect(-W, H * .1, wallW * (n + 2) + W, H * .7); if (shapeOf(c, 'plain') === 'panels') { gx.strokeStyle = 'rgba(0,0,0,.15)'; for (let k = 0; k < n * 3; k++) gx.strokeRect(k * wallW / 3 + 6, H * .62, wallW / 3 - 12, H * .15); } gx.fillStyle = '#6b4f2e'; gx.fillRect(-W, H * .8, wallW * (n + 2) + W, H * .2); return null; });
            await EL(C, 'frames', (gx, c) => { S.forEach((q, j) => { const w = wallW * .5 * elSize(c), h = w * (q.img ? q.img.height / q.img.width : .75); framed(gx, q.img, j * wallW + (wallW - w) / 2, H * .45 - h / 2, w, Math.min(h, H * .55), shapeOf(c, 'gold'), {paper: '#fff'}); }); return null; });
            g.restore();
            const q = S[i], t = seg(f, .15, .3) * (1 - seg(f, .6, .68));
            await EL(C, 'cartel', (gx, c) => { gx.globalAlpha *= t; const w = W * .42, h = H * .16, x0 = W * .54, y0 = H * .72; gx.fillStyle = '#ffffff'; gx.fillRect(x0, y0, w, h); gx.strokeStyle = '#000'; gx.lineWidth = 2; gx.strokeRect(x0, y0, w, h); tx(gx, s, c, [q.it.title, q.it.cartel], {x: x0 + w * .05, y: y0 + h * .12, size: h * .2, weight: 700, color: '#141414', maxW: w * .9, font: SERIF}); return {x: x0, y: y0, w, h}; });
            await EL(C, 'floor', (gx, c) => tx(gx, s, c, [T(q.room.level ? 'Étage {n}' : 'Rez-de-chaussée', {n: String(q.room.level)}) + ' · ' + q.room.name], {x: W * .05, y: H * .9, size: H * .03, weight: 700, color: pal.ink, W, H, maxW: W * .5}));
            await titleEl(C, s.title || st.d.museum.title);
        }};

    /* ── 📋 le recensement qui se remplit ── */
    SC.recensement16 = {icon: '📋', label: 'Le recensement qui se remplit', kind: 'recensement', recipe: ['census'], dur: 18, defaults: {title: ''},
        els: [ELT.title, elS('sheet', '📄', 'La feuille', [['old', 'Vieux papier'], ['ruled', 'Réglée'], ['plain', 'Unie']]), elT('headers', '🔠', 'Les en-têtes'), elT('rows', '✍', 'Les lignes écrites'), elT('place', '📍', 'Le lieu et l’année')],
        sample: () => ({census: {year: 1836, place: 'Meymac', address: T('Le bourg'), rows: [['Jean MAZAUD', '46', 'cultivateur', 'chef'], ['Anne DURAND', '41', '', 'épouse'], ['Pierre MAZAUD', '18', 'tisserand', 'fils'], ['Marie MAZAUD', '12', '', 'fille'], ['Antoine LACOMBE', '25', 'domestique', 'domestique']].map(([name, age, occ, pos]) => ({name, age, occ, pos, born: '', hidden: false}))}}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, cs = st.d.census; if (!cs) return emptyMsg(C, T('Aucun recensement noté.'));
            const R = cs.rows, n = Math.max(1, R.length), x0 = W * .06, w = W * .88, y0 = H * .22, rh = Math.min(H * .07, H * .66 / (n + 1)), cols = [[T('Nom et prénom'), .34], [T('Âge'), .1], [T('Profession'), .3], [T('Place dans le foyer'), .26]];
            await EL(C, 'sheet', (gx, c) => { const sh = shapeOf(c, 'old'); gx.fillStyle = colOr(c.color, sh === 'old' ? '#efe2c2' : '#ffffff'); gx.fillRect(x0, y0 - rh, w, rh * (n + 1.5)); gx.strokeStyle = '#000'; gx.lineWidth = 2; gx.strokeRect(x0, y0 - rh, w, rh * (n + 1.5)); if (sh !== 'plain') { gx.strokeStyle = 'rgba(60,40,10,.35)'; gx.lineWidth = 1; for (let i = 0; i <= n; i++) { gx.beginPath(); gx.moveTo(x0, y0 + i * rh); gx.lineTo(x0 + w, y0 + i * rh); gx.stroke(); } let cx = x0; cols.forEach(([, k]) => { cx += w * k; gx.beginPath(); gx.moveTo(cx, y0 - rh); gx.lineTo(cx, y0 + n * rh + rh * .5); gx.stroke(); }); } return {x: x0, y: y0 - rh, w, h: rh * (n + 1.5)}; });
            await EL(C, 'headers', (gx, c) => { let cx = x0; return unionBox(cols.map(([t, k]) => { const b = tx(gx, s, c, [t], {x: cx + w * .01, y: y0 - rh * .85, size: rh * .38, weight: 800, color: '#3b2a14', maxW: w * k * .95}); cx += w * k; return b; })); });
            await EL(C, 'rows', (gx, c) => { const b = []; R.forEach((r, i) => { const k = seg(P, .05 + i / n * .8, .05 + (i + 1) / n * .8); if (k <= 0) return; const vals = r.hidden ? [T('(personne vivante : non nommée)'), '', '', r.pos] : [r.name, r.age, r.occ, r.pos]; let cx = x0; const all = vals.join('\u0001'), shown = typed(all, k).split('\u0001'); cols.forEach(([, kk], j) => { if (shown[j]) b.push(tx(gx, s, c, [shown[j]], {x: cx + w * .01, y: y0 + i * rh + rh * .15, size: rh * .5, weight: 500, color: '#1f2a6b', font: SCRIPT, italic: true, maxW: w * kk * .95})); cx += w * kk; }); }); return unionBox(b); });
            await EL(C, 'place', (gx, c) => tx(gx, s, c, [T('Recensement de {y}', {y: String(cs.year)}) + (cs.place ? ' · ' + cs.place : '') + (cs.address ? ' · ' + cs.address : '')], {x: W * .06, y: H * .1, size: H * .035, weight: 700, color: pal.ink, W, H, maxW: W * .9}));
            await titleEl(C, s.title || '', {y: H * .03});
        }};

    /* ── 🔤 les prénoms qui pleuvent ── */
    SC.prenoms16 = {icon: '🔤', label: 'Les prénoms qui pleuvent', kind: 'prenoms', recipe: ['sex'], dur: 24, defaults: {sex: '', top: 24, title: ''},
        els: [ELT.title, elT('names', '🔤', 'Les prénoms', {shapes: [['cloud', 'Nuage'], ['rain', 'Pluie']]}), elT('decade', '📅', 'La décennie')],
        sample: () => ({decades: [[1780, {Jean: 9, Pierre: 7, Marie: 8, Anne: 5, Antoine: 3}], [1800, {Jean: 7, Marie: 9, Pierre: 5, Louise: 4, Antoine: 3}], [1820, {Marie: 6, Jean: 5, Louise: 5, Joseph: 4, Rose: 3}], [1840, {Louise: 6, Joseph: 5, Rose: 5, Marie: 4, Paul: 3}], [1860, {Paul: 6, Rose: 5, Louis: 5, Jeanne: 4, Marie: 3}]].map(([decade, names]) => ({decade, names}))}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, D = st.d.decades || []; if (!D.length) return emptyMsg(C, T('Aucune naissance datée de personne montrable.'));
            const top = clamp(Math.round(num(s.top) || 24), 5, 40), x = EASE[s.ease || 'linear'](P) * (D.length - 1), i = Math.floor(x), f = x - i, a = D[i].names, b = (D[i + 1] || D[i]).names;
            const all = [...new Set([...Object.keys(a).slice(0, top), ...Object.keys(b).slice(0, top)])], maxV = Math.max(1, ...Object.values(a), ...Object.values(b));
            await EL(C, 'names', (gx, c) => { const b0 = []; all.forEach(nm => { const va = a[nm] || 0, vb = b[nm] || 0, v = lerp(va, vb, EASE.smooth(f)); if (v <= .05) return; const h = hstr(nm), ang = h * Math.PI * 2, rr = (1 - v / maxV) * .38 + .04, rain = shapeOf(c, 'cloud') === 'rain', xx = rain ? W * (.08 + .84 * h) : W / 2 + Math.cos(ang) * W * rr, yy0 = rain ? H * (.25 + .6 * ((h * 7) % 1)) : H * .55 + Math.sin(ang) * H * rr * .9, enter = va === 0 ? EASE.out(f) : 1, leave = vb === 0 ? 1 - EASE.in(f) : 1, yy = lerp(-H * .1, yy0, enter) + (1 - leave) * H * .6;
                gx.globalAlpha = elOp(c) * Math.min(enter, leave); b0.push(tx(gx, s, c, [nm], {x: xx, y: yy, base: 'middle', size: H * (.02 + .07 * v / maxV), weight: 800, color: colOr(c.color, `hsl(${Math.round(h * 360)},70%,${(LOOKS[s.look] || LOOKS.nuit) === LOOKS.nuit ? 70 : 38}%)`), align: 'center'})); }); return unionBox(b0); });
            await EL(C, 'decade', (gx, c) => tx(gx, s, c, [T('Années {d}', {d: String(Math.round(lerp(D[i].decade, (D[i + 1] || D[i]).decade, f) / 10) * 10)})], {x: W * .95, y: H * .05, size: H * .06, weight: 900, color: pal.accent, align: 'right', W, H}));
            await titleEl(C, s.title || T('Les prénoms de la famille'));
        }};

    /* ── 🛡 le blason qui se construit ── */
    const TINCT = ['#c8102e', '#003da5', '#007a33', '#000000', '#7d2a8c', '#f4c300', '#e6e6e6', '#b45f06'];
    SC.blason16 = {icon: '🛡', label: 'Le blason qui se construit', kind: 'blason', recipe: ['pid', 'gens'], dur: 18, defaults: {gens: 3, title: ''},
        els: [ELT.title, elS('shield', '🛡', 'L’écu central', [['heater', 'Écu'], ['round', 'Rond'], ['lozenge', 'Losange'], ['square', 'Carré']]), elS('quarters', '▦', 'Les quartiers', [['heater', 'Écu'], ['round', 'Rond'], ['lozenge', 'Losange'], ['square', 'Carré']]), elT('names', '🏷', 'Les noms des quartiers'), elT('blazon', '📜', 'Le blasonnement')],
        sample: () => ({root: 'Louis MAZAUD', gens: 3, rows: ['MAZAUD', 'VIDAL', 'LACOMBE', 'VALOMBRE', 'DURAND', '', 'BESSE', 'MONS'].map((l, i) => ({s: 8 + i, name: l ? `Jean ${l}` : '', last: l, dates: '', coat: null}))}),
        async prep(s, st) { st.imgs = await Promise.all((st.d.rows || []).map(r => (r.coat?.img ? loadImg(mediaSrc(r.coat.img)) : null))); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, R = st.d.rows || []; if (!R.length) return emptyMsg(C, T('Aucun quartier : pas assez d’ancêtres montrables.'));
            const n = R.length, cols = n <= 8 ? 4 : 8, rows = Math.ceil(n / cols), sw = W * .8 / cols, shh = sw * 1.15, x0 = W * .1, y0 = H * .52;
            const tinct = r => (r.last ? TINCT[Math.floor(hstr(r.last) * TINCT.length)] : pal.grid);
            await EL(C, 'shield', (gx, c) => { const w = H * .2 * elSize(c), h = w * 1.18, x = W / 2 - w / 2, y = H * .16; shieldPath(gx, x, y, w, h, shapeOf(c, 'heater')); gx.save(); gx.clip(); const per = Math.ceil(Math.sqrt(n)); R.forEach((r, i) => { const t = seg(P, i / n * .7, i / n * .7 + .12); if (t <= 0) return; gx.globalAlpha = t * elOp(c); gx.fillStyle = tinct(r); gx.fillRect(x + (i % per) * w / per, y + Math.floor(i / per) * h / per, w / per + 1, h / per + 1); }); gx.restore(); gx.globalAlpha = elOp(c); shieldPath(gx, x, y, w, h, shapeOf(c, 'heater')); gx.strokeStyle = '#000'; gx.lineWidth = 3; gx.stroke(); return {x, y, w, h}; });
            await EL(C, 'quarters', (gx, c) => { R.forEach((r, i) => { const t = EASE.out(seg(P, i / n * .7, i / n * .7 + .12)); if (t <= 0) return; const w = sw * .6 * elSize(c), h = w * 1.18, x = x0 + (i % cols) * sw + (sw - w) / 2, y = lerp(-h, y0 + Math.floor(i / cols) * shh, t); shieldPath(gx, x, y, w, h, shapeOf(c, 'heater')); gx.fillStyle = tinct(r); gx.fill(); if (st.imgs?.[i]) { gx.save(); gx.clip(); gx.drawImage(st.imgs[i], x, y, w, h); gx.restore(); } shieldPath(gx, x, y, w, h, shapeOf(c, 'heater')); gx.strokeStyle = '#000'; gx.lineWidth = 2; gx.stroke(); }); return {x: x0, y: y0, w: sw * cols, h: shh * rows}; });
            await EL(C, 'names', (gx, c) => unionBox(R.map((r, i) => { if (seg(P, i / n * .7 + .1, i / n * .7 + .14) <= 0) return null; return tx(gx, s, c, [r.last || '—'], {x: x0 + (i % cols) * sw + sw / 2, y: y0 + Math.floor(i / cols) * shh + sw * .74, size: H * .02, weight: 700, color: pal.ink, align: 'center', maxW: sw * .95}); })));
            await EL(C, 'blazon', (gx, c) => tx(gx, s, c, [st.d.rootCoat?.blazon || T('{n} quartiers d’ascendance', {n: String(n)})], {x: W / 2, y: H * .93, size: H * .022, color: pal.mute, align: 'center', maxW: W * .9, italic: true, W, H}));
            await titleEl(C, s.title || (st.d.root ? T('Les quartiers de {n}', {n: st.d.root}) : T('Les quartiers')));
        }};

    /* ── ⚔️ le parcours du soldat ── */
    const KIND_ICON = k => (/bless/i.test(k) ? '✚' : /batail|combat|front/i.test(k) ? '⚔' : /unit|régi|incorp/i.test(k) ? '⚑' : /décès|mort|tué|disparu/i.test(k) ? '✝' : /captur|prison/i.test(k) ? '⛓' : /décor|médaill|citation/i.test(k) ? '✪' : '•');
    SC.soldat16 = {icon: '⚔️', label: 'Le parcours du soldat', kind: 'soldat', recipe: ['pid'], dur: 26, cam: true, defaults: {title: ''},
        els: [ELT.title, elS('route', '〰', 'Le chemin', [['solid', 'Trait plein'], ['dashed', 'Tirets'], ['dotted', 'Pointillés']]), elS('marks', '⚑', 'Les repères', [['icon', 'Symboles'], ['circle', 'Rond'], ['diamond', 'Losange']]), elT('labels', '🏷', 'Les noms des lieux'), elS('frise', '➖', 'La frise', [['line', 'Trait'], ['band', 'Bande']]), elT('frisetext', '📅', 'Les dates de la frise')],
        sample: () => ({who: {name: 'Paul DURAND', by: 1892, dy: 1958}, steps: [['1913-10-10', 'unit', '92e régiment d’infanterie', 'Clermont-Ferrand', 45.778, 3.087], ['1914-08-22', 'bataille', 'Bataille des frontières', 'Arlon', 49.68, 5.81], ['1916-03-04', 'bataille', 'Verdun', 'Verdun', 49.16, 5.38], ['1916-04-11', 'blessure', 'Blessé par éclat d’obus', 'Bar-le-Duc', 48.77, 5.16], ['1918-11-11', 'armistice', 'Armistice', 'Compiègne', 49.42, 2.83]].map(([date, kind, label, place, lat, lon]) => ({date, y: +date.slice(0, 4), kind, label, place, lat, lon}))}),
        async prep(s, st, W, H) { const pts = (st.d.steps || []).filter(okLL); st.view = viewOf(pts.length ? pts : [{lat: 48.8, lon: 2.3}], {x: 0, y: H * .12, w: W, h: H * .66}); st.pts = pts.map(p => ({...p, xy: st.view.proj(p)})); st.land = await landOf(st.view); },
        draw(g, s, st, p, W, H) { drawLand(g, s, st, W, H); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, S = st.d.steps || []; if (!S.length) return emptyMsg(C, T('Aucun parcours militaire noté (unités, faits du poilu, service militaire).'));
            const n = S.length, x = EASE[s.ease || 'linear'](P) * (n - 1 + .999), i = Math.min(n - 1, Math.floor(x)), placed = st.pts, pk = placed.filter(q => S.indexOf(S.find(z => z === q) || q) >= 0);
            const doneP = placed.filter(q => S.findIndex(z => z.sort === q.sort && z.label === q.label) <= i || S.indexOf(q) <= i);
            await withCam(C, {z: 1}, async cam => {
                await EL(C, 'route', (gx, c) => { const pts = placed.map(q => q.xy); const upto = Math.max(0, doneP.length - 1) / Math.max(1, placed.length - 1); strokeLine(gx, pts, Math.min(1, upto + (x - i) / Math.max(1, placed.length - 1)), {color: colOr(c.color, '#c92a2a'), width: H * .006 * elSize(c), shape: shapeOf(c, 'dashed')}); return {x: 0, y: 0, w: W, h: H}; });
                await EL(C, 'marks', (gx, c) => { doneP.forEach(q => { const sh = shapeOf(c, 'icon'), r = H * .02 * elSize(c); if (sh === 'icon') { gx.fillStyle = colOr(c.color, pal.ink); gx.font = `800 ${r * 2}px system-ui`; gx.textAlign = 'center'; gx.textBaseline = 'middle'; gx.fillText(KIND_ICON(q.kind), q.xy[0], q.xy[1]); gx.textAlign = 'left'; gx.textBaseline = 'alphabetic'; } else { gx.fillStyle = colOr(c.color, '#c92a2a'); dot(gx, q.xy[0], q.xy[1], r * .6, sh); gx.fill(); } }); return null; });
                await EL(C, 'labels', (gx, c) => unionBox(doneP.map(q => tx(gx, s, c, [q.place || q.label], {x: q.xy[0] + H * .02, y: q.xy[1] - H * .04, size: H * .022, weight: 700, color: pal.ink, maxW: W * .3}))));
            });
            const fy = H * .86, fx0 = W * .05, fw = W * .9;
            await EL(C, 'frise', (gx, c) => { gx.fillStyle = colOr(c.color, pal.mute); if (shapeOf(c, 'line') === 'band') gx.fillRect(fx0, fy - H * .012, fw, H * .024); else gx.fillRect(fx0, fy - 1, fw, Math.max(2, H * .004)); gx.fillStyle = '#c92a2a'; gx.fillRect(fx0, fy - H * .004, fw * (x / n), H * .008); S.forEach((q, j) => { gx.fillStyle = j <= i ? '#c92a2a' : pal.mute; dot(gx, fx0 + fw * (j + .5) / n, fy, H * .01); gx.fill(); }); return {x: fx0, y: fy - H * .02, w: fw, h: H * .04}; });
            await EL(C, 'frisetext', (gx, c) => { const q = S[i]; return tx(gx, s, c, [`${q.date} · ${KIND_ICON(q.kind)} ${q.label}`], {x: W / 2, y: fy + H * .03, size: H * .028, weight: 700, color: pal.ink, align: 'center', maxW: W * .92}); });
            await titleEl(C, s.title || (st.d.who ? T('Le parcours de {n}', {n: st.d.who.name}) : T('Le parcours du soldat')));
        }};

    /* ── ⚖️ la succession qui se partage ── */
    SC.succession16 = {icon: '⚖️', label: 'La succession qui se partage', kind: 'succession', recipe: ['act'], dur: 18, defaults: {title: ''},
        els: [ELT.title, elS('deceased', '⚱', 'Le défunt', [['circle', 'Rond'], ['square', 'Carré'], ['diamond', 'Losange']]), elS('flows', '🌊', 'Les parts qui coulent', [['ribbon', 'Ruban'], ['line', 'Trait']]), elS('heirs', '👪', 'Les héritiers', [['circle', 'Rond'], ['square', 'Carré'], ['diamond', 'Losange']]), elT('names', '🏷', 'Les noms'), elT('shares', '％', 'Les parts'), elT('goods', '🏠', 'Les biens')],
        sample: () => ({act: {title: T('Partage de la succession de Pierre MAZAUD'), date: '1811', deceased: 'Pierre MAZAUD', total: 4200, unit: 'F', equal: false, heirs: [['Jean MAZAUD', 'fils', .4, ['La maison du bourg']], ['Louise MAZAUD', 'fille', .3, ['Le pré du moulin']], ['Antoine MAZAUD', 'fils', .3, ['La vigne']]].map(([name, role, share, goods]) => ({name, role, share, goods})), goods: []}}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, a = st.d.act; if (!a || !a.heirs?.length) return emptyMsg(C, T('Aucun acte de succession avec des héritiers montrables.'));
            const hs = a.heirs, n = hs.length, dx = W / 2, dy = H * .26, hy = H * .72, hx = i => W * (.1 + .8 * (n > 1 ? i / (n - 1) : .5)), flowK = i => EASE.inout(seg(P, .15 + i / n * .5, .15 + i / n * .5 + .3));
            await EL(C, 'flows', (gx, c) => { hs.forEach((h, i) => { const k = flowK(i); if (k <= 0) return; const w = Math.max(2, H * .12 * h.share * elSize(c)), pts = Array.from({length: 30}, (_, j) => { const t = j / 29; return [lerp(dx, hx(i), EASE.inout(t)), lerp(dy, hy, t)]; }); strokeLine(gx, pts, k, {color: colOr(c.color, `hsl(${Math.round(i / n * 300)},60%,55%)`), width: shapeOf(c, 'ribbon') === 'line' ? 3 : w}); }); return null; });
            await EL(C, 'deceased', (gx, c) => { const r = H * .07 * elSize(c); gx.fillStyle = colOr(c.color, pal.mute); dot(gx, dx, dy, r, shapeOf(c, 'circle')); gx.fill(); gx.strokeStyle = '#000'; gx.lineWidth = 3; gx.stroke(); return {x: dx - r, y: dy - r, w: r * 2, h: r * 2}; });
            await EL(C, 'heirs', (gx, c) => { hs.forEach((h, i) => { const k = flowK(i), r = H * (.02 + .07 * Math.sqrt(h.share * k)) * elSize(c); if (k <= 0) return; gx.fillStyle = colOr(c.color, `hsl(${Math.round(i / n * 300)},60%,55%)`); dot(gx, hx(i), hy, r, shapeOf(c, 'circle')); gx.fill(); gx.strokeStyle = '#000'; gx.lineWidth = 2; gx.stroke(); }); return null; });
            await EL(C, 'names', (gx, c) => unionBox([tx(gx, s, c, [a.deceased || T('Le défunt')], {x: dx, y: dy - H * .13, size: H * .032, weight: 800, color: pal.ink, align: 'center'}), ...hs.map((h, i) => (flowK(i) > .9 ? tx(gx, s, c, [h.name, h.role], {x: hx(i), y: hy + H * .1, size: H * .024, weight: 700, color: pal.ink, align: 'center', maxW: W / Math.max(2, n) * .95}) : null))]));
            await EL(C, 'shares', (gx, c) => unionBox(hs.map((h, i) => (flowK(i) > .9 ? tx(gx, s, c, [`${fmtN(h.share * 100, 1)} %` + (a.total && !a.equal ? ` · ${fmtN(a.total * h.share)} ${a.unit}` : '')], {x: hx(i), y: hy - H * .02, base: 'middle', size: H * .026, weight: 900, color: '#ffffff', align: 'center'}) : null))));
            await EL(C, 'goods', (gx, c) => unionBox(hs.map((h, i) => (flowK(i) > .95 && h.goods?.length ? tx(gx, s, c, h.goods.slice(0, 3), {x: hx(i), y: hy + H * .17, size: H * .02, color: pal.mute, align: 'center', maxW: W / Math.max(2, n) * .95}) : null))));
            await titleEl(C, s.title || [a.title, a.date].filter(Boolean).join(' · '), {size: .04});
        }};

    /* ── 🖼 le portrait en mosaïque ── */
    SC.mosaique16 = {icon: '🧩', label: 'Le portrait en mosaïque', kind: 'mosaique', recipe: ['pid', 'media', 'tiles'], dur: 16, defaults: {cols: 36, tiles: 300, reveal: .35, title: ''},
        els: [ELT.title, elS('tiles', '▦', 'Les vignettes', [['square', 'Carré'], ['round', 'Rond'], ['hex', 'Hexagone']]), elP('portrait', '🖼', 'Le portrait révélé', []), elT('caption', '💬', 'Le nom')],
        sample: () => ({who: {name: 'Marie LACOMBE', by: 1755, dy: 1820}, target: null, tiles: []}),
        async prep(s, st, W, H) {
            const d = st.d; st.target = await imgOf(d.target); const cols = clamp(Math.round(num(s.cols) || 36), 8, 80), rows = Math.round(cols * .75), N = cols * rows;
            const thumbs = []; for (const t of (d.tiles || []).slice(0, clamp(num(s.tiles) || 300, 20, 600))) { const im = await loadImg(mediaSrc(t.thumb)); if (im) thumbs.push({im, c: avgColor(im)}); }
            const tgt = st.target ? cellColors(st.target, cols, rows) : Array.from({length: N}, (_, i) => { const x = i % cols / cols - .5, y = Math.floor(i / cols) / rows - .45, r = Math.hypot(x * 1.2, y); const v = r < .3 ? 200 : 60; return [v, v * .85, v * .7]; });
            st.cells = tgt.map((c, i) => { let best = -1, bd = Infinity; thumbs.forEach((t, j) => { const dd = (t.c[0] - c[0]) ** 2 + (t.c[1] - c[1]) ** 2 + (t.c[2] - c[2]) ** 2 + hash(i, j) * 300; if (dd < bd) { bd = dd; best = j; } }); return {c, t: best}; });
            st.thumbs = thumbs; st.cols = cols; st.rows = rows;
        },
        async over(C) {
            const {s, st, P, W, H, pal} = C, cols = st.cols || 36, rows = st.rows || 27, sz = Math.min(W * .8 / cols, H * .8 / rows), x0 = (W - sz * cols) / 2, y0 = (H - sz * rows) / 2, rv = clamp(num(s.reveal) || .35, 0, .8);
            await EL(C, 'tiles', (gx, c) => { const sh = shapeOf(c, 'square'), k = elSize(c); gx.strokeStyle = pal.mute; gx.lineWidth = Math.max(1, H * .003); gx.strokeRect(x0 - 3, y0 - 3, sz * cols + 6, sz * rows + 6); (st.cells || []).forEach((cell, i) => { const t = EASE.out(seg(P, hash(i, 1) * .45, hash(i, 1) * .45 + .3)); if (t <= 0) return; const tx0 = x0 + (i % cols) * sz, ty0 = y0 + Math.floor(i / cols) * sz, a = hash(i, 2) * Math.PI * 2, x = lerp(W / 2 + Math.cos(a) * W, tx0, t), y = lerp(H / 2 + Math.sin(a) * H, ty0, t), w = sz * k;
                gx.save(); piecePath(gx, x, y, w, w, sh === 'round' ? 'round' : sh === 'hex' ? 'hex' : 'square', i); gx.clip(); const th = st.thumbs?.[cell.t]; if (th) { const r = Math.max(w / th.im.width, w / th.im.height); gx.drawImage(th.im, x + (w - th.im.width * r) / 2, y + (w - th.im.height * r) / 2, th.im.width * r, th.im.height * r); gx.fillStyle = `rgba(${cell.c.map(v => Math.round(v)).join(',')},.45)`; gx.fillRect(x, y, w, w); } else { gx.fillStyle = `rgb(${cell.c.map(v => Math.round(v)).join(',')})`; gx.fillRect(x, y, w, w); } gx.restore(); }); return {x: x0, y: y0, w: sz * cols, h: sz * rows}; });
            if (st.target) await EL(C, 'portrait', gx => { gx.globalAlpha *= EASE.smooth(seg(P, 1 - rv, 1)) * .55; gx.drawImage(st.target, x0, y0, sz * cols, sz * rows); return {x: x0, y: y0, w: sz * cols, h: sz * rows}; });
            await EL(C, 'caption', (gx, c) => { gx.globalAlpha *= seg(P, .75, .9); return tx(gx, s, c, [st.d.who?.name || '', lifeY(st.d.who)], {x: W / 2, y: H * .91, size: H * .035, weight: 800, color: pal.ink, align: 'center', W, H}); });
            if (!st.thumbs?.length) await EL(C, 'title', (gx, c) => tx(gx, s, c, [T('Pas de vignettes montrables : la mosaïque est faite de couleurs.')], {x: W / 2, y: H * .04, size: H * .022, color: pal.mute, align: 'center', W, H}));
            else await titleEl(C, s.title || '');
        }};
    function avgColor(im) { try { const c = mkCanvas(8, 8), g = c.getContext('2d'); g.drawImage(im, 0, 0, 8, 8); const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gg = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; } return [r / 64, gg / 64, b / 64]; } catch (_) { return [128, 128, 128]; } }
    function cellColors(im, cols, rows) { try { const c = mkCanvas(cols, rows), g = c.getContext('2d'); const r = Math.max(cols / im.width, rows / im.height); g.drawImage(im, (cols - im.width * r) / 2, (rows - im.height * r) / 2, im.width * r, im.height * r); const d = g.getImageData(0, 0, cols, rows).data, out = []; for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]); return out; } catch (_) { return Array.from({length: cols * rows}, () => [128, 128, 128]); } }
    const mkCanvas = (w, h) => (RN()?.makeCanvas ? RN().makeCanvas(w, h) : typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), {width: w, height: h}));

    /* ── 💒 le jour du mariage ── */
    SC.mariage16 = {icon: '💒', label: 'Le jour du mariage', kind: 'mariage', recipe: ['event', 'pid'], dur: 22, defaults: {title: ''},
        els: [ELT.title, elS('clock', '🕰', 'L’horloge', [['round', 'Ronde'], ['none', 'Rien']]), elT('couple', '💍', 'Les mariés'), elS('witnesses', '🚶', 'Les témoins', [['person', 'Silhouette'], ['pawn', 'Pion'], ['circle', 'Rond']]), elT('witnames', '🏷', 'Les noms des témoins'), elT('signatures', '✍', 'Les signatures'), elT('weather', '🌦', 'La météo')],
        sample: () => ({wedding: {date: '1808-05-17', dateText: '17 mai 1808', year: 1808, time: '10:00', place: 'Tulle', a: {name: 'Jean MAZAUD', occ: 'tisserand', signed: 1}, b: {name: 'Anne DURAND', occ: '', signed: 0}, witnesses: [['Pierre MAZAUD', 'père', 1], ['Antoine LACOMBE', 'oncle', 0], ['Joseph VALOMBRE', 'ami', 1]].map(([name, role, signed]) => ({name, role, signed, occ: ''})), meteo: null}}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, w = st.d.wedding; if (!w) return emptyMsg(C, T('Aucun mariage entre personnes montrables.'));
            const tm = /^(\d{1,2})[:h](\d{2})?/.exec(w.time || ''), mins = tm ? (+tm[1]) * 60 + (+(tm[2] || 0)) : NaN, W2 = w.witnesses || [], n = W2.length;
            await EL(C, 'clock', (gx, c) => { if (shapeOf(c, 'round') === 'none') return null; const r = H * .08 * elSize(c), x = W * .88, y = H * .18; gx.fillStyle = pal.paper; gx.beginPath(); gx.arc(x, y, r, 0, Math.PI * 2); gx.fill(); gx.strokeStyle = '#000'; gx.lineWidth = 3; gx.stroke(); const m = Number.isFinite(mins) ? lerp(mins - 60, mins, EASE.out(seg(P, 0, .2))) : 0; const hand = (a, l, wd) => { gx.lineWidth = wd; gx.beginPath(); gx.moveTo(x, y); gx.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); gx.stroke(); }; if (Number.isFinite(mins)) { hand(m / 720 * Math.PI * 2, r * .5, 4); hand(m % 60 / 60 * Math.PI * 2, r * .8, 2); } tx(gx, s, c, [Number.isFinite(mins) ? w.time.replace(':', ' h ') : T('heure non notée')], {x, y: y + r * 1.2, size: H * .024, color: pal.ink, align: 'center'}); return {x: x - r, y: y - r, w: r * 2, h: r * 2.6}; });
            await EL(C, 'couple', (gx, c) => { gx.globalAlpha *= EASE.out(seg(P, .05, .2)); return tx(gx, s, c, [`${w.a?.name || ''}  &  ${w.b?.name || ''}`, [w.dateText || w.year, w.place].filter(Boolean).join(' · ')], {x: W / 2, y: H * .2, size: H * .05, weight: 800, color: pal.ink, align: 'center', maxW: W * .7, font: SERIF, W, H}); });
            const gy = H * .7, slot = W * .8 / Math.max(1, n), wx = i => W * .1 + slot * (i + .5), arr = i => EASE.out(seg(P, .2 + i / Math.max(1, n) * .35, .2 + i / Math.max(1, n) * .35 + .2));
            await EL(C, 'witnesses', (gx, c) => { W2.forEach((q, i) => { const t = arr(i); if (t <= 0) return; person(gx, lerp(i % 2 ? W * 1.1 : -W * .1, wx(i), t), gy, H * .22 * elSize(c), {shape: shapeOf(c, 'person'), color: colOr(c.color, pal.ink), walk: t < 1 ? t * 6 : 0}); }); return {x: W * .1, y: gy - H * .22, w: W * .8, h: H * .22}; });
            await EL(C, 'witnames', (gx, c) => unionBox(W2.map((q, i) => (arr(i) >= 1 ? tx(gx, s, c, [q.name, q.role || T('témoin')], {x: wx(i), y: gy + H * .02, size: H * .022, weight: 700, color: pal.ink, align: 'center', maxW: slot * .95}) : null))));
            const sig = (o, i, x, y) => { const k = seg(P, .62 + i * .05, .7 + i * .05); if (k <= 0 || !o) return null; const t = o.signed === 1 ? o.name : o.signed === 0 ? '✗ ' + T('ne sait pas signer') : '?'; return [typed(t, k), x, y]; };
            await EL(C, 'signatures', (gx, c) => unionBox([sig(w.a, 0, W * .3, H * .9), sig(w.b, 1, W * .7, H * .9), ...W2.map((q, i) => sig(q, i + 2, wx(i), gy + H * .1))].filter(Boolean).map(([t, x, y]) => tx(gx, s, c, [t], {x, y, size: H * .028, weight: 500, color: '#1f2a6b', align: 'center', font: SCRIPT, italic: true}))));
            await EL(C, 'weather', (gx, c) => { const m = w.meteo; return tx(gx, s, c, [m ? T('Ce jour-là : {a} à {b} °C', {a: m.tn ?? '?', b: m.tx ?? '?'}) + (m.rr ? ' · ' + T('{r} mm de pluie', {r: fmtN(m.rr, 1)}) : ' · ' + T('pas de pluie notée')) : T('météo non connue')], {x: W * .05, y: H * .32, size: H * .024, color: pal.mute, W, H}); });
            await titleEl(C, s.title || T('Le jour du mariage'), {size: .04});
        }};

    /* ── 🕯 la veillée de la Toussaint ── */
    SC.veillee16 = {icon: '🕯', label: 'La veillée de la Toussaint', kind: 'veillee', recipe: ['pid', 'gens'], dur: 26, defaults: {gens: 5, flicker: .4, title: '', look: 'nuit', bg: '#07080c'},
        els: [ELT.title, elS('candles', '🕯', 'Les bougies', [['candle', 'Bougie'], ['lantern', 'Lumignon'], ['dot', 'Point de lumière']]), elS('flames', '🔥', 'Les flammes', [['flame', 'Flamme'], ['halo', 'Halo']]), elT('names', '🏷', 'Les noms'), elT('gens', '🔢', 'Les générations')],
        sample: () => ({gens: 4, rows: SC.adn16.sample().rows.filter(r => r.s > 1).map((r, i) => ({...r, mem: i === 4 ? 1 : 0, dy: 1800 + i * 7}))}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, rows = (st.d.rows || []).filter(r => r.s > 1); if (!rows.length) return emptyMsg(C, T('Aucun ancêtre décédé montrable.'));
            const G = Math.max(...rows.map(r => Math.floor(Math.log2(r.s)))), byG = g => rows.filter(r => Math.floor(Math.log2(r.s)) === g), fl = clamp(num(s.flicker) || 0, 0, 1);
            const place = r => { const g = Math.floor(Math.log2(r.s)), L = byG(g), i = L.indexOf(r), n = L.length, y = H * (.86 - (g - 1) / Math.max(1, G) * .62), x = W * (.5 + (i - (n - 1) / 2) * Math.min(.9 / Math.max(1, n), .16)); return {x, y, g, light: seg(P * 1.15, (g - 1) / G * .85 + i / n * .85 / G, (g - 1) / G * .85 + (i + 1) / n * .85 / G)}; };
            await EL(C, 'candles', (gx, c) => { const sh = shapeOf(c, 'candle'), k = elSize(c); rows.forEach(r => { const q = place(r), h = H * .06 * k, w = h * .28; gx.fillStyle = r.mem ? '#ffffff' : colOr(c.color, '#efe6cf'); if (sh === 'lantern') { gx.fillRect(q.x - w, q.y - h * .5, w * 2, h * .5); gx.strokeStyle = '#000'; gx.strokeRect(q.x - w, q.y - h * .5, w * 2, h * .5); } else if (sh === 'candle') { gx.fillRect(q.x - w / 2, q.y - h, w, h); } if (r.mem) { gx.fillStyle = '#9aa3b2'; gx.fillRect(q.x - w * .8, q.y - h * .35, w * 1.6, h * .08); } }); return null; });
            await EL(C, 'flames', (gx, c) => { const sh = shapeOf(c, 'flame'); rows.forEach((r, j) => { const q = place(r); if (q.light <= 0) return; const h = H * .06 * elSize(elc(s, 'candles')), f0 = r.mem ? 1 : 1 + (hash(Math.floor(C.local * 12), j) - .5) * .25 * fl, fh = h * .45 * f0 * EASE.out(q.light), fx0 = q.x, fy0 = q.y - (shapeOf(elc(s, 'candles'), 'candle') === 'candle' ? h : h * .5);
                const gr = gx.createRadialGradient(fx0, fy0 - fh * .4, 1, fx0, fy0 - fh * .4, fh * 2.2); gr.addColorStop(0, 'rgba(255,200,90,.35)'); gr.addColorStop(1, 'rgba(255,200,90,0)'); gx.fillStyle = gr; gx.fillRect(fx0 - fh * 2.2, fy0 - fh * 2.6, fh * 4.4, fh * 4.4);
                if (sh === 'flame') { gx.fillStyle = colOr(c.color, '#ffcf5a'); gx.beginPath(); gx.moveTo(fx0, fy0 - fh); gx.quadraticCurveTo(fx0 + fh * .35, fy0 - fh * .3, fx0, fy0); gx.quadraticCurveTo(fx0 - fh * .35, fy0 - fh * .3, fx0, fy0 - fh); gx.fill(); } }); return null; });
            await EL(C, 'names', (gx, c) => unionBox(rows.map(r => { const q = place(r); if (q.light < 1 || q.g > 4) return null; return tx(gx, s, c, [r.name, r.dy ? '† ' + r.dy : ''], {x: q.x, y: q.y + H * .012, size: H * (q.g > 3 ? .015 : .019), weight: 600, color: pal.ink, align: 'center', maxW: W * .15, font: SERIF}); })));
            await EL(C, 'gens', (gx, c) => unionBox(Array.from({length: G}, (_, g) => { const y = H * (.86 - g / Math.max(1, G) * .62); return P * 1.15 > g / G * .85 ? tx(gx, s, c, [T('Génération {g}', {g: String(g + 1)})], {x: W * .02, y: y - H * .03, size: H * .018, color: pal.mute}) : null; })));
            await titleEl(C, s.title || T('Nous nous souvenons'), {x: W / 2, align: 'center', font: SERIF, italic: true});
        }};

    /* ── 🎀 le prénom transmis ── */
    SC.parrain16 = {icon: '🎀', label: 'Le prénom transmis', kind: 'prenomtransmis', recipe: ['name'], dur: 18, defaults: {name: '', chain: 0, title: ''},
        els: [ELT.title, elT('first', '🔤', 'Le prénom'), elS('people', '👤', 'Les personnes', [['circle', 'Rond'], ['person', 'Silhouette'], ['square', 'Carré']]), elT('names', '🏷', 'Les noms'), elS('baton', '🎀', 'Le relais', [['ribbon', 'Ruban'], ['baton', SENS('Bâton', 'baton')], ['star', 'Étoile']]), elT('roles', '🔗', 'Parrain, marraine')],
        sample: () => ({chains: [{first: 'Antoine', links: [['Antoine LACOMBE', 1740, ''], ['Antoine MAZAUD', 1765, 'parrain'], ['Antoine DURAND', 1792, 'parrain'], ['Antoine MAZAUD', 1821, 'parrain']].map(([name, by, role]) => ({name, by, role}))}]}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, ch = (st.d.chains || [])[clamp(Math.round(num(s.chain) || 0), 0, Math.max(0, (st.d.chains || []).length - 1))]; if (!ch) return emptyMsg(C, T('Aucun prénom reçu d’un parrain ou d’une marraine (témoins de baptême notés « parrain », « marraine »).'));
            const L = ch.links, n = L.length, X = i => W * (.1 + .8 * (n > 1 ? i / (n - 1) : .5)), y = H * .6, x = EASE.inout(P) * (n - 1);
            await EL(C, 'first', (gx, c) => tx(gx, s, c, [ch.first], {x: W / 2, y: H * .17, size: H * .11, weight: 900, color: pal.accent, align: 'center', font: SERIF, italic: true, W, H}));
            await EL(C, 'people', (gx, c) => { L.forEach((p, i) => { const on = x >= i - .05; gx.fillStyle = on ? colOr(c.color, pal.ink) : pal.mute; const sh = shapeOf(c, 'circle'); if (sh === 'person') person(gx, X(i), y + H * .05, H * .16 * elSize(c), {color: gx.fillStyle}); else { dot(gx, X(i), y, H * .035 * elSize(c), sh === 'square' ? 'square' : 'circle'); gx.fill(); } }); return null; });
            await EL(C, 'baton', (gx, c) => { const bx = lerp(X(Math.floor(x)), X(Math.min(n - 1, Math.floor(x) + 1)), EASE.inout(x - Math.floor(x))), by = y - H * .1 - Math.sin((x - Math.floor(x)) * Math.PI) * H * .08, sh = shapeOf(c, 'ribbon'), r = H * .03 * elSize(c); gx.fillStyle = colOr(c.color, '#e64980'); if (sh === 'star') { dot(gx, bx, by, r, 'star'); gx.fill(); } else if (sh === 'baton') { gx.fillRect(bx - r * 1.4, by - r * .25, r * 2.8, r * .5); } else { gx.font = `${r * 2}px system-ui, "Noto Color Emoji"`; gx.textAlign = 'center'; gx.fillText('🎀', bx, by + r * .6); gx.textAlign = 'left'; } return {x: bx - r, y: by - r, w: r * 2, h: r * 2}; });
            await EL(C, 'names', (gx, c) => unionBox(L.map((p, i) => tx(gx, s, c, [p.name, p.by ? String(p.by) : ''], {x: X(i), y: y + H * .08, size: H * .024, weight: 700, color: x >= i - .05 ? pal.ink : pal.mute, align: 'center', maxW: W * .8 / Math.max(2, n)}))));
            await EL(C, 'roles', (gx, c) => unionBox(L.map((p, i) => (i && x >= i - .3 ? tx(gx, s, c, [T(p.role === 'marraine' ? '→ sa marraine' : '→ son parrain')], {x: (X(i - 1) + X(i)) / 2, y: y - H * .2, size: H * .02, color: pal.mute, align: 'center', italic: true}) : null))));
            await titleEl(C, s.title || T('Le prénom transmis'));
        }};

    /* ── 🧳 la valise de l'émigrant ── */
    SC.valise16 = {icon: '🧳', label: 'La valise de l’émigrant', kind: 'valise', recipe: ['pid', 'max'], dur: 24, cam: true, defaults: {max: 6, packAt: .45, title: ''},
        els: [ELT.title, elS('suitcase', '🧳', 'La valise', [['valise', 'Valise'], ['malle', 'Malle'], ['sac', 'Baluchon']]), elP('objects', '🏺', 'Les objets', [['plain', 'Simple'], ['polaroid', 'Polaroïd'], ['round', 'Rond']]), elT('objnames', '🏷', 'Les noms des objets'), elS('route', '〰', 'La route', [['dashed', 'Tirets'], ['solid', 'Trait plein'], ['dotted', 'Pointillés']]), elT('places', '📍', 'Les lieux')],
        sample: () => ({who: {name: 'Louise MAZAUD', by: 1890, dy: 1960}, objects: [T('Le missel'), T('La montre du grand-père'), T('Le châle brodé'), T('Les photos de la noce')].map(t => ({title: t, media: null})), stops: [{n: 'Tulle', lat: 45.267, lon: 1.77, y: 1890}, {n: 'Bordeaux', lat: 44.838, lon: -.579, y: 1912}, {n: 'Buenos Aires', lat: -34.6, lon: -58.38, y: 1913}]}),
        async prep(s, st, W, H) { st.imgs = await Promise.all((st.d.objects || []).map(o => imgOf(o.media))); const pts = (st.d.stops || []).filter(okLL); if (pts.length) { st.view = viewOf(pts, {x: 0, y: H * .12, w: W, h: H * .78}); st.pts = pts.map(q => st.view.proj(q)); st.land = await landOf(st.view); } },
        async over(C) {
            const {s, st, P, W, H, pal} = C, O = st.d.objects || [], pa = clamp(num(s.packAt) || .45, .1, .9), n = Math.max(1, O.length), packed = P < pa;
            if (!packed && st.pts?.length) { const g = C.g; g.save(); drawLand(g, s, st, W, H); g.restore(); }
            const k = EASE.inout(seg(P, pa + .05, 1)), pts = st.pts || [], pos = packed || pts.length < 2 ? [W / 2, H * .72] : polyAt(pts, k);
            if (!packed && pts.length >= 2) {
                await EL(C, 'route', (gx, c) => { strokeLine(gx, pts, k, {color: colOr(c.color, pal.accent), width: H * .006 * elSize(c), shape: shapeOf(c, 'dashed')}); return {x: 0, y: 0, w: W, h: H}; });
                await EL(C, 'places', (gx, c) => unionBox(pts.map((q, i) => (polyAt(pts, k)[2] >= i - .2 ? tx(gx, s, c, [st.d.stops.filter(okLL)[i].n + (st.d.stops.filter(okLL)[i].y ? ' · ' + st.d.stops.filter(okLL)[i].y : '')], {x: q[0] + H * .015, y: q[1] - H * .04, size: H * .024, weight: 700, color: pal.ink}) : null))));
            }
            await EL(C, 'suitcase', (gx, c) => { const sc = (packed ? 1 : .35) * elSize(c), w = W * .3 * sc, h = w * .62, x = pos[0] - w / 2, y = pos[1] - h / 2, sh = shapeOf(c, 'valise'), lid = packed ? seg(P, pa * .85, pa) : 1; gx.fillStyle = colOr(c.color, sh === 'malle' ? '#6b4f2e' : sh === 'sac' ? '#c8a878' : '#8b2e16'); gx.strokeStyle = '#000'; gx.lineWidth = 3;
                if (sh === 'sac') { gx.beginPath(); gx.ellipse(pos[0], pos[1], w / 2, h / 2, 0, 0, Math.PI * 2); gx.fill(); gx.stroke(); } else { gx.fillRect(x, y, w, h); gx.strokeRect(x, y, w, h); gx.save(); gx.translate(x, y); gx.rotate(-(1 - lid) * 1.2); gx.fillRect(0, -h * .18, w, h * .18); gx.strokeRect(0, -h * .18, w, h * .18); gx.restore(); gx.fillStyle = '#000'; gx.fillRect(pos[0] - w * .1, y - h * .28, w * .2, h * .06); }
                return {x, y: y - h * .3, w, h: h * 1.3}; });
            if (packed) {
                await EL(C, 'objects', (gx, c) => { O.forEach((o, i) => { const t0 = i / n * pa * .8, t = seg(P, t0, t0 + pa * .3); if (t <= 0 || t >= 1) return; const w = W * .1 * elSize(c), x = W * (.2 + .6 * i / Math.max(1, n - 1 || 1)), y = lerp(-w, H * .72, bounce(t)); framed(gx, st.imgs[i], lerp(x, W / 2, t) - w / 2, y - w / 2, w, w, shapeOf(c, 'polaroid')); }); return null; });
                await EL(C, 'objnames', (gx, c) => { const i = Math.min(O.length - 1, Math.floor(P / pa * .8 * n / .8)); if (i < 0 || !O[i]) return null; return tx(gx, s, c, [O[i].title], {x: W / 2, y: H * .3, size: H * .04, weight: 800, color: pal.ink, align: 'center', W, H}); });
            }
            await titleEl(C, s.title || (st.d.who ? T('La valise de {n}', {n: st.d.who.name}) : T('La valise de l’émigrant')));
        }};

    /* ── 🎁 mes trouvailles de l'année ── */
    SC.trouvailles16 = {icon: '🎁', label: 'Mes trouvailles de l’année, en vidéo', kind: 'trouvailles', recipe: ['year'], dur: 22, defaults: {year: new Date().getFullYear(), title: ''},
        els: [ELT.title, elS('confetti', '🎊', 'Les confettis', [['confetti', 'Confettis'], ['star', 'Étoiles'], ['none', 'Rien']]), elT('counters', '🔢', 'Les grands chiffres'), elT('names', '🏷', 'Les ancêtres trouvés'), elT('best', '⭐', 'La plus belle trouvaille'), elT('visits', '🏛', 'Les archives visitées'), elT('retro', '🎂', 'L’année de la famille')],
        sample: () => ({year: 2026, touched: 42, hiddenCount: 5, named: [['Pierre MAZAUD', 1750, 1810, 2], ['Marie LACOMBE', 1755, 1820, 3], ['Joseph VALOMBRE', 1702, 1771, 7], ['Rose DURAND', 1845, 1910, 11]].map(([name, by, dy, month]) => ({name, by, dy, month})), best: {name: 'Joseph VALOMBRE', by: 1702, dy: 1771}, visits: [T('Archives départementales de la Corrèze')], events: {BIRT: 3, MARR: 1, DEAT: 2}}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, d = st.d, N = d.named || [];
            await EL(C, 'confetti', (gx, c) => { const sh = shapeOf(c, 'confetti'); if (sh === 'none') return null; const cols = [pal.accent, pal.accent2, '#e64980', '#40c057', colOr(c.color, pal.ink)]; for (let i = 0; i < 90; i++) { const x = hash(i, 1) * W, y = ((hash(i, 2) * 1.2 + P * (.5 + hash(i, 3))) % 1.2 - .1) * H, r = H * .008 * elSize(c) * (.6 + hash(i, 4)); gx.fillStyle = cols[i % cols.length]; if (sh === 'star') { dot(gx, x, y, r, 'star'); gx.fill(); } else { gx.save(); gx.translate(x, y); gx.rotate(hash(i, 5) * 6 + P * 8); gx.fillRect(-r, -r * .4, r * 2, r * .8); gx.restore(); } } return {x: 0, y: 0, w: W, h: H}; });
            await EL(C, 'counters', (gx, c) => { const k = EASE.out(seg(P, 0, .25)); return unionBox([[d.touched, T('fiches enrichies')], [N.length, T('ancêtres nommés')], [d.hiddenCount || 0, T('vivants ou confidentiels, seulement comptés')]].map(([v, l], i) => tx(gx, s, c, [fmtN(Math.round((v || 0) * k)), l], {x: W * (.18 + i * .32), y: H * .2, size: H * .07, weight: 900, color: i === 2 ? pal.mute : pal.accent, align: 'center', maxW: W * .3}))); });
            await EL(C, 'names', (gx, c) => unionBox(N.slice(0, 12).map((p, i) => { const t = EASE.out(seg(P, .2 + i * .03, .3 + i * .03)); if (t <= 0) return null; gx.globalAlpha = elOp(c) * t; return tx(gx, s, c, [`${p.name}  ${lifeY(p)}`], {x: W * (i % 2 ? .53 : .06), y: H * .44 + Math.floor(i / 2) * H * .05, size: H * .026, weight: 600, color: pal.ink, maxW: W * .42}); })));
            if (d.best) await EL(C, 'best', (gx, c) => { gx.globalAlpha *= EASE.out(seg(P, .65, .78)); return tx(gx, s, c, ['⭐ ' + T('La plus belle trouvaille'), `${d.best.name}  ${lifeY(d.best)}`], {x: W / 2, y: H * .76, size: H * .035, weight: 800, color: pal.accent2, align: 'center', W, H}); });
            if (d.visits?.length) await EL(C, 'visits', (gx, c) => { gx.globalAlpha *= seg(P, .78, .85); return tx(gx, s, c, [T('Archives visitées : {a}', {a: d.visits.slice(0, 3).join(', ')})], {x: W / 2, y: H * .88, size: H * .022, color: pal.mute, align: 'center', maxW: W * .9, W, H}); });
            if (d.events) await EL(C, 'retro', (gx, c) => { gx.globalAlpha *= seg(P, .85, .95); return tx(gx, s, c, [`🎂 ${d.events.BIRT || 0}   💍 ${d.events.MARR || 0}   🕯️ ${d.events.DEAT || 0}`], {x: W / 2, y: H * .93, size: H * .026, weight: 700, color: pal.ink, align: 'center', W, H}); });
            await titleEl(C, s.title || T('Mes trouvailles de {y}', {y: String(d.year || s.year)}), {x: W / 2, align: 'center'});
        }};

    /* ── 🕵️ le mur d'enquête qui se tisse ── */
    SC.mur16 = {icon: '🕵️', label: 'Le mur d’enquête qui se tisse', kind: 'mur', recipe: ['inv'], dur: 22, defaults: {pinAt: .5, bg: '#b88a5a', title: ''},
        els: [ELT.title, elS('board', '🟫', 'Le liège', [['cork', 'Liège'], ['plain', 'Uni']]), elS('cards', '🗂', 'Les fiches', [['note', 'Papillon'], ['index', 'Fiche bristol'], ['polaroid', 'Polaroïd']]), elT('cardtext', '🔤', 'Le texte des fiches'), elS('pins', '📌', 'Les punaises', [['pin', 'Punaise'], ['tape', 'Scotch'], ['none', 'Rien']]), elS('threads', '🧶', 'Les fils rouges', [['sag', 'Fil qui pend'], ['straight', 'Fil tendu']])],
        sample: () => ({wall: {title: T('Qui était le père de Jean ?'), cards: [['a', 'Jean MAZAUD, né 1780', 20, 20], ['b', 'Pierre MAZAUD, tisserand', 280, 40], ['c', 'Acte de baptême 1780', 40, 200], ['d', 'Contrat de mariage 1808', 300, 220], ['e', 'Recensement 1806', 560, 120]].map(([id, t, x, y]) => ({id, t, x, y, c: ''})), links: [['a', 'c'], ['c', 'b'], ['a', 'd'], ['d', 'b'], ['a', 'e']].map(([a, b]) => ({a, b, t: ''}))}}),
        async over(C) {
            const {s, st, P, W, H, pal} = C, w = st.d.wall; if (!w || !w.cards?.length) return emptyMsg(C, T('Aucun mur d’enquête rempli.'));
            const cards = w.cards, maxX = Math.max(...cards.map(c => c.x)) + 230, maxY = Math.max(...cards.map(c => c.y)) + 120, k = Math.min(W * .9 / maxX, H * .75 / maxY), ox = (W - maxX * k) / 2, oy = H * .16, cw = 210 * k, ch = 95 * k, pa = clamp(num(s.pinAt) || .5, .1, .9);
            const at = c => [ox + c.x * k, oy + c.y * k], pin = i => EASE.out(seg(P, i / cards.length * pa * .9, i / cards.length * pa * .9 + pa * .2)), byId = new Map(cards.map((c, i) => [c.id, i]));
            await EL(C, 'board', (gx, c) => { gx.fillStyle = colOr(c.color, colOr(s.bg, '#b88a5a')); gx.fillRect(0, 0, W, H); if (shapeOf(c, 'cork') === 'cork') { for (let i = 0; i < 1400; i++) { gx.fillStyle = hash(i, 1) > .5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.07)'; gx.fillRect(hash(i, 2) * W, hash(i, 3) * H, 2, 2); } } return null; });
            await EL(C, 'cards', (gx, c) => { cards.forEach((cd, i) => { const t = pin(i); if (t <= 0) return; const [x, y] = at(cd), sh = shapeOf(c, 'note'), yy = lerp(y - H * .3, y, t); gx.save(); gx.translate(x + cw / 2, yy + ch / 2); gx.rotate((hash(i, 6) - .5) * .08); gx.fillStyle = colOr(c.color, cd.c || (sh === 'note' ? '#fff3a3' : '#ffffff')); gx.fillRect(-cw / 2, -ch / 2, cw, ch); gx.strokeStyle = '#000'; gx.lineWidth = 1.5; gx.strokeRect(-cw / 2, -ch / 2, cw, ch); if (sh === 'index') { gx.strokeStyle = '#e03131'; gx.beginPath(); gx.moveTo(-cw / 2, -ch * .22); gx.lineTo(cw / 2, -ch * .22); gx.stroke(); } gx.restore(); }); return null; });
            await EL(C, 'cardtext', (gx, c) => { cards.forEach((cd, i) => { if (pin(i) < 1) return; const [x, y] = at(cd), lines = wrapText(gx, cd.t, cw * .86, ch * .17 * elSize(c), fontOf(s, c, 'system-ui, sans-serif')); tx(gx, s, c, lines.slice(0, 3), {x: x + cw / 2, y: y + ch / 2, base: 'middle', size: ch * .17, weight: 700, color: '#141414', align: 'center'}); }); return null; });
            await EL(C, 'pins', (gx, c) => { const sh = shapeOf(c, 'pin'); if (sh === 'none') return null; cards.forEach((cd, i) => { if (pin(i) < 1) return; const [x, y] = at(cd); if (sh === 'tape') { gx.fillStyle = 'rgba(255,255,255,.6)'; gx.fillRect(x + cw / 2 - cw * .15, y - ch * .08, cw * .3, ch * .16); } else { gx.fillStyle = colOr(c.color, '#e03131'); gx.beginPath(); gx.arc(x + cw / 2, y + ch * .06, ch * .08 * elSize(c), 0, Math.PI * 2); gx.fill(); gx.strokeStyle = '#000'; gx.stroke(); } }); return null; });
            await EL(C, 'threads', (gx, c) => { const L = w.links || [], nL = Math.max(1, L.length); L.forEach((l, i) => { const ia = byId.get(l.a), ib = byId.get(l.b); if (ia === undefined || ib === undefined) return; const kk = EASE.inout(seg(P, pa + i / nL * (1 - pa) * .9, pa + (i + 1) / nL * (1 - pa) * .9)); if (kk <= 0) return; const [ax, ay] = at(cards[ia]), [bx, by] = at(cards[ib]), a0 = [ax + cw / 2, ay + ch * .06], b0 = [bx + cw / 2, by + ch * .06], sag = shapeOf(c, 'sag') === 'sag' ? Math.hypot(b0[0] - a0[0], b0[1] - a0[1]) * .12 : 0; const pts = Array.from({length: 20}, (_, j) => { const t = j / 19; return [lerp(a0[0], b0[0], t), lerp(a0[1], b0[1], t) + Math.sin(t * Math.PI) * sag]; }); strokeLine(gx, pts, kk, {color: colOr(c.color, '#d00000'), width: Math.max(1.5, H * .004 * elSize(c))}); }); return null; });
            await titleEl(C, s.title || w.title);
        }};

    /* ── 💌 le faire-part animé ── */
    const FP_STYLES = {naissance: {paper: '#fdf6ec', ink: '#3b4a6b', accent: '#7aa6c2'}, mariage: {paper: '#fffaf0', ink: '#4a3b2a', accent: '#c9a227'}, cousinade: {paper: '#f3f0e6', ink: '#2f3d2a', accent: '#6b8e23'}};
    SC.fairepart16 = {icon: '💌', label: 'Le faire-part animé', kind: 'fairepart', recipe: ['fp', 'pid', 'event', 'cous'], dur: 14, defaults: {fp: 'naissance', look: 'clair', title: ''},
        els: [elS('card', '💌', 'La carte', [['classic', 'Classique'], ['rounded', 'Coins ronds'], ['ornate', 'Ornée']]), elS('ornament', '❦', 'L’ornement', [['vine', 'Rinceau'], ['line', 'Filet'], ['none', 'Rien']]), elT('intro', '🔡', 'La phrase d’ouverture'), elT('name', '🔤', 'Le nom (grand)'), elT('date', '📅', 'La date et le lieu'), elT('detail', '📝', 'Le détail'), elT('family', '👪', 'La famille')],
        sample: () => ({fp: 'naissance', fields: {intro: T('Nous avons la joie de vous annoncer la naissance de'), name: 'Louise', date: '12 mars 1890 · Tulle', detail: '', family: 'Jean MAZAUD et Anne DURAND'}}),
        async over(C) {
            const {s, P, W, H, st} = C, f = st.d.fields; if (!f) return emptyMsg(C, T('Rien à annoncer avec ces données (personne montrable, mariage, cousinade).'));
            const K = ext.cardInternals?.KINDS?.[st.d.fp || s.fp], S0 = FP_STYLES[st.d.fp || s.fp] || FP_STYLES.naissance, St = ext.cardInternals?.STYLES?.[K?.style] || {}, paper = colOr(St.paper, S0.paper), ink = colOr(St.ink, S0.ink), accent = colOr(St.accent, S0.accent), script = St.script || SCRIPT, serif = St.serif || SERIF;
            const cw = Math.min(W * .62, H * .9), chh = cw * 1.25 > H * .9 ? H * .9 : cw * 1.25, x0 = (W - cw) / 2, y0 = (H - chh) / 2;
            await EL(C, 'card', (gx, c) => { gx.fillStyle = colOr(c.color, paper); gx.beginPath(); if (shapeOf(c, 'classic') === 'rounded' && gx.roundRect) gx.roundRect(x0, y0, cw, chh, cw * .04); else gx.rect(x0, y0, cw, chh); gx.fill(); gx.strokeStyle = '#000'; gx.lineWidth = 3; gx.stroke(); if (shapeOf(c, 'classic') === 'ornate') { gx.strokeStyle = accent; gx.lineWidth = 2; gx.strokeRect(x0 + cw * .04, y0 + cw * .04, cw * .92, chh - cw * .08); } return {x: x0, y: y0, w: cw, h: chh}; });
            await EL(C, 'ornament', (gx, c) => { const sh = shapeOf(c, 'vine'); if (sh === 'none') return null; const k = EASE.inout(seg(P, 0, .4)), m = cw * .08; gx.strokeStyle = colOr(c.color, accent); gx.lineWidth = Math.max(1.5, H * .003 * elSize(c)); const pts = sh === 'line' ? [[x0 + m, y0 + chh * .22], [x0 + cw - m, y0 + chh * .22]] : Array.from({length: 60}, (_, j) => { const t = j / 59; return [x0 + m + (cw - m * 2) * t, y0 + chh * .22 + Math.sin(t * Math.PI * 6) * chh * .015]; }); strokeLine(gx, pts, k, {color: gx.strokeStyle, width: gx.lineWidth}); strokeLine(gx, pts.map(([x, y]) => [x, y + chh * .58]), k, {color: gx.strokeStyle, width: gx.lineWidth}); return null; });
            const show = (key, text, y, size, font, wt, it, i) => EL(C, key, (gx, c) => { const t = EASE.out(seg(P, .15 + i * .12, .3 + i * .12)); if (t <= 0 || !text) return null; gx.globalAlpha *= t; const lines = wrapText(gx, text, cw * .8, H * size * elSize(c), fontOf(s, c, font)); return tx(gx, s, c, lines, {x: W / 2, y: y0 + chh * y + (1 - t) * H * .03, size: H * size, weight: wt, color: ink, align: 'center', font, italic: it}); });
            await show('intro', T(f.intro), .1, .028, serif, 500, true, 0); await show('name', f.name, .3, .085, script, 500, true, 1); await show('date', f.date, .52, .03, serif, 600, false, 2); await show('detail', f.detail, .6, .024, serif, 400, false, 3); await show('family', f.family, .7, .026, serif, 500, true, 4);
        }};

    /* ── 📚 la bande-annonce du livre de famille ── */
    const BOOK_CHAPTERS = [['cover', 'Couverture'], ['preface', 'Préface'], ['stats', 'La famille en chiffres'], ['tree', 'L’arbre'], ['people', 'Les fiches'], ['chronology', 'Chronologie'], ['places', 'Les lieux de la famille'], ['index', 'Index des noms'], ['epilogue', 'Mot de la fin']];
    SC.livre16 = {icon: '📚', label: 'La bande-annonce du livre de famille', kind: 'livre', recipe: ['pid', 'gens'], dur: 24, defaults: {gens: 4, chapters: ['tree', 'people', 'chronology', 'places'], tagline: 'Bientôt, le livre de la famille', title: ''},
        phases: BOOK_CHAPTERS,
        els: [ELT.title, elT('chapter', '🔠', 'Les titres des chapitres'), elS('page', '📄', 'La page', [['classic', 'Classique'], ['modern', 'Moderne'], ['sepia', 'Sépia']]), elP('portraits', '🖼', 'Les portraits', [['oval', 'Ovale'], ['plain', 'Simple'], ['round', 'Rond']]), elT('pagetext', '✍', 'Le texte des pages'), elT('tagline', '📣', 'La phrase de fin', {field: 'tagline'})],
        sample: () => ({title: 'La famille MAZAUD', from: 1702, to: 1922, count: 15, places: ['Tulle', 'Meymac', 'Paris'], pages: SC.cortege16.sample().line.map(p => ({name: p.name, by: p.by, dy: p.dy, occ: p.occ, place: 'Tulle', portrait: null}))}),
        async prep(s, st) { st.imgs = await Promise.all((st.d.pages || []).map(p => imgOf(p.portrait))); },
        async over(C) {
            const {s, st, P, W, H, pal} = C, d = st.d, pages = d.pages || [], ch = (Array.isArray(s.chapters) && s.chapters.length ? s.chapters : SC.livre16.defaults.chapters).map(k => BOOK_CHAPTERS.find(x => x[0] === k)).filter(Boolean), n = ch.length;
            const span = .8 / Math.max(1, n), cur = Math.min(n - 1, Math.floor(Math.max(0, P - .1) / span)), f = (Math.max(0, P - .1) - cur * span) / span;
            if (P < .1) { await titleEl(C, s.title || d.title || T('Le livre de la famille'), {x: W / 2, y: H * .4, align: 'center', size: .09, font: SERIF}); await EL(C, 'pagetext', (gx, c) => tx(gx, s, c, [d.from && d.to ? `${d.from} – ${d.to}` : '', T('{n} ancêtres', {n: String(d.count || 0)})], {x: W / 2, y: H * .58, size: H * .035, color: pal.mute, align: 'center', W, H})); return; }
            if (P > .9) { await EL(C, 'tagline', (gx, c) => tx(gx, s, c, [s.tagline || ''], {x: W / 2, y: H * .45, size: H * .06, weight: 800, color: pal.accent, align: 'center', font: SERIF, italic: true, W, H, maxW: W * .9})); return; }
            await EL(C, 'chapter', (gx, c) => { gx.globalAlpha *= seg(f, 0, .15) * (1 - seg(f, .9, 1)); return tx(gx, s, c, [`${cur + 1}. ${T(ch[cur][1])}`], {x: W * .06, y: H * .08, size: H * .06, weight: 800, color: pal.ink, font: SERIF, W, H}); });
            const pw = Math.min(W * .4, H * .6), ph = pw * 1.35, px = W * .56, py = H * .16, sh = shapeOf(elc(s, 'page'), 'classic'), paper = sh === 'sepia' ? '#efe2c2' : '#ffffff';
            await EL(C, 'page', (gx, c) => { const t = EASE.out(seg(f, .05, .3)); gx.save(); gx.translate(px + pw / 2, py + ph / 2); gx.rotate((1 - t) * .3); gx.scale(lerp(.6, 1, t), lerp(.6, 1, t)); gx.fillStyle = colOr(c.color, paper); gx.fillRect(-pw / 2, -ph / 2, pw, ph); gx.strokeStyle = '#000'; gx.lineWidth = 2; gx.strokeRect(-pw / 2, -ph / 2, pw, ph); if (sh === 'modern') { gx.fillStyle = pal.accent; gx.fillRect(-pw / 2, -ph / 2, pw * .04, ph); } gx.fillStyle = 'rgba(0,0,0,.14)'; for (let i = 0; i < 9; i++) gx.fillRect(-pw * .4, ph * (.08 + i * .045), pw * .8 * EASE.out(seg(f, .3 + i * .03, .45 + i * .03)), ph * .012); gx.restore(); return {x: px, y: py, w: pw, h: ph}; });
            const p = pages[cur % Math.max(1, pages.length)];
            if (p) {
                await EL(C, 'portraits', (gx, c) => { gx.globalAlpha *= seg(f, .3, .45); return framed(gx, st.imgs[cur % pages.length], px + pw * .3, py + ph * .55, pw * .4, pw * .5, shapeOf(c, 'oval')); });
                await EL(C, 'pagetext', (gx, c) => { gx.globalAlpha *= seg(f, .4, .55); return tx(gx, s, c, [p.name, lifeY(p), p.occ || '', p.place || ''], {x: W * .06, y: H * .32, size: H * .04, weight: 700, color: pal.ink, font: SERIF, maxW: W * .46}); });
            }
        }};

    /* ═════════════ le modèle « 📺 Le film muet » (cartons + noir et blanc, grain, vignette ; le piano : la musique de ton choix) ═════════════ */
    const MUET_FX = {gray: 1, grain: .55, vignette: .5, contrast: .15};
    function filmMuet(newScene) {
        const card = (title, extra = {}) => newScene('intertitre16', {title, dur: 4, trans: 'black', ...extra});
        const fx = sc => ({...sc, fx: {...MUET_FX}});
        return [card(T('La famille, en film muet'), {subtitle: T('Un film de famille')}), fx(newScene('cortege16', {trans: 'black'})), card(T('Et les générations se suivirent…')), fx(newScene('arbre3d16', {trans: 'black'})), card(T('Fin'))];
    }

    /* ═════════════ les réglages (Studio : simple d'abord, puis « ⚙️ Réglages avancés ▸ ») ═════════════ */
    const PICK = {voyage16: 'pid', cortege16: 'pid', naissance16: 'pid', remonte16: 'pid', adn16: 'pid', arbre3d16: 'pid', recherche16: 'pid', blason16: 'pid', soldat16: 'pid', mosaique16: 'pid', veillee16: 'pid', valise16: 'pid', livre16: 'pid', mariage16: 'pid', fairepart16: 'pid'};
    const LISTS = {preuve16: ['case', 'cases', 'Le dossier de preuve'], album16: ['album', 'albums', 'L’album'], groupe16: ['media', 'groupphotos', 'La photo de groupe'], postale16: ['card', 'postcards', 'La carte postale'], voix16: ['audio', 'audios', 'Le son'],
        musee16: ['museum', 'museums', 'Le musée'], recensement16: ['census', 'census', 'Le recensement'], succession16: ['act', 'successions', 'L’acte de succession'], mariage16: ['event', 'marriages', 'Le mariage'], village16: ['place', 'places', 'Le lieu'], soldat16: ['pid', 'soldiers', 'Le soldat'], mur16: ['inv', 'walls', 'L’enquête'], fairepart16: ['cous', 'cousinades', 'La cousinade']};
    function paneHtml(s, st, ctx) {
        const {fieldHtml, ro, H: {SEL, NUM, TOG, COL, TXT}} = ctx, d = SC[s.type], row = (label, f) => fieldHtml([label, f]);
        const looks = Object.entries(LOOKS).map(([k, L]) => `<button type="button" class="a16-look${(s.look || 'nuit') === k ? ' is-on' : ''}" data-a16-look="${k}" aria-pressed="${(s.look || 'nuit') === k}" ${ro ? 'disabled' : ''}><b><i style="background:${L.bg};border-color:${L.accent}"></i>${esc(T(L.label))}</b><small>${esc(T(L.pro))}</small></button>`).join('');
        const badge = st?.fresh === false ? `<span class="a16-badge is-old" data-a16-badge>↻ ${esc(T('à refaire'))}</span>` : `<span class="a16-badge" data-a16-badge>⛓ ${esc(T('à jour'))}</span>`;
        let data = '';
        if (d.kind) data += row('Source', SEL('src', [['base', 'Ma base'], ['sample', 'L’exemple (famille inventée)']]));
        if (PICK[s.type] && s.type !== 'soldat16') data += `<div class="a16-row"><span>👤 ${esc(s.pidName || T('La personne de départ'))}</span>${ro ? '' : `<button type="button" class="button small secondary" data-a16-person>${esc(T('Choisir…'))}</button>${s.pid ? `<button type="button" class="link-button" data-a16-noperson>${esc(T('La personne de départ'))}</button>` : ''}`}</div>`;
        if (LISTS[s.type]) { const [k, , lab] = LISTS[s.type]; data += `<div class="a16-row"><span>${esc(T(lab))} : ${esc(s[k + 'Name'] || T('le premier trouvé'))}</span>${ro ? '' : `<button type="button" class="button small secondary" data-a16-list>${esc(T('Choisir…'))}</button>`}</div>`; }
        const simple = (d.simple || (() => []))(s, ctx.H).map(([l, f]) => row(l, f)).join('');
        const msg = `<p class="a16-msg" data-a16-msg>${esc(st?.msg || '')}</p>`;
        const ps = {...s, phases: s[d.phaseKey || 'phases']}, phases = d.phases ? `<h5>↕ ${esc(T('L’ordre des parties'))}</h5><ol class="a16-order">${phaseOrder(ps, d).concat(d.phases.map(x => x[0]).filter(k => !phaseOrder(ps, d).includes(k))).map((k, i, L) => { const on = phaseOrder(ps, d).includes(k); return `<li><label class="ui-toggle"><input type="checkbox" data-a16-ph="${esc(k)}" ${on ? 'checked' : ''} ${ro ? 'disabled' : ''}><i></i>${esc(T(d.phases.find(x => x[0] === k)[1]))}</label>${ro ? '' : `<button type="button" class="icon-button small" data-a16-mv="${esc(k)}|-1" aria-label="${esc(T('Monter'))}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="icon-button small" data-a16-mv="${esc(k)}|1" aria-label="${esc(T('Descendre'))}" ${i < L.length - 1 ? '' : 'disabled'}>↓</button>`}</li>`; }).join('')}</ol>` : '';
        const adv = `<h5>🎨 ${esc(T('Couleurs'))}</h5>${row('Fond', COL('bg'))}${row('Texte', COL('ink'))}${row('Couleur principale', COL('accent'))}${row('Seconde couleur', COL('accent2'))}${row('Petits textes', COL('mute'))}${row('Papier', COL('paper'))}
            <h5>🔤 ${esc(T('Textes'))}</h5>${row('Police de tous les textes', {k: 'fontKey', type: 'font'})}${row('Titre', TXT('title'))}
            <h5>⏱ ${esc(T('Mouvement'))}</h5>${row('Caméra', SEL('cam.mode', [['fit', 'Automatique'], ['keys', 'Points de caméra ◆'], ['kenburns', 'Avance doucement']]))}${row('Allure du mouvement', SEL('ease', [['', 'Comme au départ'], ['linear', 'Régulière'], ['smooth', 'Douce'], ['inout', 'Lente au début et à la fin'], ['out', 'Rapide puis lente'], ['in', 'Lente puis rapide']]))}
            ${(d.adv || (() => []))(s, ctx.H).map(([l, f]) => row(l, f)).join('')}${phases}
            <p class="muted a16-hint">${esc(T('Police, taille, graisse, italique, couleur, place, alignement, forme, lueur et ombre de chaque élément : « ✎ Personnaliser chaque élément » en haut. Chaque élément s’anime aussi avec des points ◆.'))}</p>`;
        return `<h4>✨ ${esc(T('Allure'))}</h4><div class="a16-looks" role="group" aria-label="${esc(T('Allure'))}">${looks}</div>
            <h4>📍 ${esc(T('Données'))} ${badge}</h4>${data}${simple}${msg}<button type="button" class="button small secondary" data-a16-redo title="${esc(T('Relit la base : tes réglages (couleurs, textes, caméra, points ◆) sont gardés.'))}" >↻ ${esc(T('Refaire avec les données'))}</button>
            <details class="an-sec a16-adv"${advOpen ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))} ▸</summary>${adv}</details>`;
    }
    let advOpen = false;
    const SIMPLE = {
        voyage16: (s, {SEL}) => [['Comment on voyage', SEL('mode', [['auto', 'Selon l’époque (diligence, train, voiture)'], ['walk', '🚶 À pied'], ['horse', '🐎 À cheval'], ['coach', '🚌 En diligence'], ['poste', '🐴 Par la poste aux chevaux'], ['train', '🚂 En train'], ['boat', '⛵ En bateau'], ['car', '🚗 En voiture']])]],
        cortege16: (s, {SEL, NUM}) => [['La lignée', SEL('side', [['pat', 'Côté du père'], ['mat', 'Côté de la mère'], ['alt', 'En alternant']])], ['Générations', NUM('gens', 2, 20, 1)]],
        adn16: (s, {NUM, SEL}) => [['Générations', NUM('gens', 2, 8, 1)], ['Couleurs', SEL('colorBy', [['side', 'Côté du père en bleu, de la mère en rouge'], ['each', 'Une couleur par ancêtre']])]],
        arbre3d16: (s, {NUM}) => [['Générations', NUM('gens', 2, 8, 1)], ['Tours de caméra', NUM('turns', .25, 4, .25)]],
        recherche16: (s, {NUM, SEL}) => [['Générations', NUM('gens', 2, 9, 1)], ['L’ordre', SEL('order', [['created', 'L’ordre où la fiche a été créée'], ['source', 'La date de sa première source, si plus tardive']])]],
        veillee16: (s, {NUM}) => [['Générations', NUM('gens', 2, 9, 1)]],
        blason16: (s, {NUM}) => [['Génération des quartiers (2 : 4 quartiers, 3 : 8, 4 : 16)', NUM('gens', 2, 4, 1)]],
        prix16: (s, {NUM, TOG}) => [['L’année', NUM('year', 1600, 2001, 1)], ['Le pain', TOG('bread', true)], ['La journée de travail', TOG('wage', true)]],
        prenoms16: (s, {SEL, NUM}) => [['Qui', SEL('sex', [['', 'Tout le monde'], ['m', 'Les garçons'], ['f', 'Les filles']])], ['Prénoms montrés', NUM('top', 5, 40, 1)]],
        parrain16: (s, {TXT, NUM}) => [['Un seul prénom (facultatif)', TXT('name')], ['La chaîne (0 : la plus longue)', NUM('chain', 0, 11, 1)]],
        trouvailles16: (s, {NUM}) => [['L’année', NUM('year', 1990, 2200, 1)]],
        fairepart16: (s, {SEL}) => [['Le faire-part', SEL('fp', [['naissance', '👶 Naissance'], ['mariage', '💍 Mariage'], ['cousinade', '🌳 Cousinade']])]],
        generique16: (s, {TXT}) => [['La musique (crédit)', TXT('music')], ['Merci à… (une ligne par nom)', TXT('thanks')]],
        sommaire16: (s, {SEL}) => [['Les chapitres', SEL('chapFrom', [['titles', 'Les cartons de titre après le sommaire'], ['all', 'Toutes les scènes après le sommaire']])]],
        intertitre16: (s, {TXT}) => [['Le texte du carton', TXT('title')], ['La petite ligne', TXT('subtitle')]],
        livre16: (s, {TXT, NUM}) => [['Générations', NUM('gens', 2, 6, 1)], ['La phrase de fin', TXT('tagline')]],
        valise16: (s, {NUM}) => [['Objets dans la valise', NUM('max', 1, 20, 1)]],
        remonte16: (s, {NUM}) => [['Photos au plus', NUM('max', 2, 80, 1)]],
    };
    const ADV = {
        voyage16: (s, {NUM}) => [['Détour de la route (× la ligne droite)', NUM('detour', 1, 2, .05)], ['Heures de route par jour', NUM('dayHours', 4, 24, 1)], ['La caméra suit (zoom, 1 : non)', NUM('follow', 1, 4, .1)], ['Épaisseur de la route', NUM('routeW', .2, 5, .1)]],
        cortege16: (s, {NUM}) => [['Vitesse de la marche', NUM('walkSpeed', .2, 4, .1)]],
        naissance16: () => [],
        remonte16: (s, {NUM}) => [['La carte arrive à (part de la scène)', NUM('cardAt', .3, .95, .01)]],
        preuve16: (s, {NUM}) => [['La conclusion arrive à (part de la scène)', NUM('conclAt', .3, .95, .01)]],
        groupe16: (s, {NUM}) => [['Zoom sur chaque visage', NUM('zoom', 1, 6, .1)], ['Photo entière au début (part)', NUM('hold', 0, .4, .01)]],
        voix16: (s, {NUM}) => [['Le son commence à (secondes)', NUM('audioIn', 0, 3600, .5)], ['Mots par ligne', NUM('words', 4, 30, 1)], ['Zoom au début', NUM('z0', 1, 3, .05)], ['Zoom à la fin', NUM('z1', 1, 3, .05)]],
        arbre3d16: (s, {NUM}) => [['Inclinaison', NUM('tilt', .1, 1, .05)]],
        sommaire16: (s, {NUM}) => [['Zoom de la caméra', NUM('zoom', 1, 4, .1)]],
        musee16: (s, {NUM}) => [['Zoom devant chaque objet', NUM('zoom', 1, 4, .1)]],
        mosaique16: (s, {NUM}) => [['Colonnes de vignettes', NUM('cols', 8, 80, 1)], ['Vignettes au plus', NUM('tiles', 20, 600, 10)], ['Le portrait paraît (part de la fin)', NUM('reveal', 0, .8, .05)]],
        veillee16: (s, {NUM}) => [['Les flammes vacillent (0 à 1)', NUM('flicker', 0, 1, .05)]],
        intertitre16: (s, {NUM}) => [['Scintillement (0 à 1)', NUM('flicker', 0, 1, .05)]],
        valise16: (s, {NUM}) => [['La valise part à (part de la scène)', NUM('packAt', .1, .9, .01)]],
        mur16: (s, {NUM}) => [['Les fils commencent à (part de la scène)', NUM('pinAt', .1, .9, .01)]],
    };
    Object.entries(SIMPLE).forEach(([k, f]) => { if (SC[k]) SC[k].simple = f; });
    Object.entries(ADV).forEach(([k, f]) => { if (SC[k]) SC[k].adv = f; });
    // les phases du générique : son ordre est « sections » (même liste)
    SC.generique16.phaseKey = 'sections'; SC.livre16.phaseKey = 'chapters';
    ['voyage16', 'sommaire16', 'soldat16', 'groupe16'].forEach(k => { SC[k].ownCam = true; });

    async function pane(host, s, ctx) {
        const paint = st => { const pn = host.closest('[data-an-pane]'), y = pn?.scrollTop; host.innerHTML = paneHtml(s, st, ctx); if (pn && y !== undefined) pn.scrollTop = y; };
        const R = RN(), stOf = async () => { const [W, H] = R.sizeOf('16:9', 360); try { return await R.prepare(s, W, H); } catch (_) { return null; } };
        paint(null);
        const check = async () => { const st = await stOf(); let fresh = true; try { if (SC[s.type]?.kind && s.src !== 'sample') { const now = await fetchData(s); fresh = sigOf(now) === st?.sig; } } catch (_) {} if (host.isConnected) paint({...(st || {}), msg: st?.msg || '', fresh}); };
        check();
        if (host._a16) return; host._a16 = true;
        host.addEventListener('toggle', e => { if (e.target.matches?.('.a16-adv')) advOpen = e.target.open; }, true);
        host.addEventListener('change', e => {
            const ph = e.target.closest('[data-a16-ph]'); if (ph && !ctx.ro) { const d = SC[s.type], key = d.phaseKey || 'phases', cur = phaseOrder({...s, phases: s[key]}, d); const k = ph.dataset.a16Ph; s[key] = ph.checked ? [...cur, k] : cur.filter(x => x !== k); if (!s[key].length) s[key] = [k]; ctx.changed({pane: true}); return; }
            const f = e.target.closest('[data-an-f]'); if (f && ['src', 'gens', 'side', 'order', 'sex', 'name', 'fp', 'year', 'max', 'tiles', 'chapFrom'].includes(f.dataset.anF)) setTimeout(check, 0);
        });
        host.addEventListener('click', async e => {
            const b = e.target.closest('[data-a16-look], [data-a16-redo], [data-a16-person], [data-a16-noperson], [data-a16-list], [data-a16-mv]'); if (!b) return;
            if (b.matches('[data-a16-redo]')) { refresh(ctx.proj ? ctx.proj().scenes : null); ctx.changed?.({pane: false, list: false, tl: false}); ctx.draw(); await check(); A()?.toast?.(T('↻ Refait avec les données d’aujourd’hui : tes réglages sont gardés.')); return; }
            if (ctx.ro) return;
            if (b.matches('[data-a16-look]')) { applyLook(s, b.dataset.a16Look); ctx.changed({pane: true}); return; }
            if (b.matches('[data-a16-noperson]')) { delete s.pid; delete s.pidName; ctx.changed({pane: true}); return; }
            if (b.matches('[data-a16-person]')) { const P2 = root.LCNDA_PICKER || A(); if (!P2?.openPicker) return; const it = await P2.openPicker({kind: 'person', title: T('La personne')}); const x = Array.isArray(it) ? it[0] : it; if (x && Number(x.id) > 0) { s.pid = Number(x.id); s.pidName = String(x.title || x.name || '').slice(0, 120); ctx.changed({pane: true}); } return; }
            if (b.matches('[data-a16-mv]')) { const d = SC[s.type], key = d.phaseKey || 'phases', [k, dd] = b.dataset.a16Mv.split('|'), L = phaseOrder({...s, phases: s[key]}, d).concat(d.phases.map(x => x[0]).filter(x => !phaseOrder({...s, phases: s[key]}, d).includes(x))), i = L.indexOf(k), j = i + Number(dd); if (i < 0 || j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; const on = new Set(phaseOrder({...s, phases: s[key]}, d)); s[key] = L.filter(x => on.has(x)); ctx.changed({pane: true}); return; }
            if (b.matches('[data-a16-list]')) {
                const [k, what] = LISTS[s.type]; let items = []; try { items = (await A().api('as16_pick', {what})).items || []; } catch (err) { A()?.toast?.(err.message, 'error'); return; }
                if (!items.length) { A()?.toast?.(T('Rien à choisir dans la base pour l’instant.'), 'error'); return; }
                const UI = root.LCNDA_UI; UI?.menuAt?.(b, items.slice(0, 80).map(x => ({icon: SC[s.type].icon, label: x.name, run: () => { s[k] = x.id; s[k + 'Name'] = x.name; if (k === 'pid') s.pidName = x.name; ctx.changed({pane: true}); }})), {title: T('Choisir')});
            }
        });
    }

    /* ═════════════ l'enregistrement (contrat ext.animSceneTypes) ═════════════ */
    const REG = ext.animSceneTypes = ext.animSceneTypes || {};
    const TYPES = {};
    Object.entries(SC).forEach(([type, d]) => {
        const make = () => ({src: 'base', look: d.defaults?.look || 'nuit', ...Object.fromEntries(PAL_KEYS.map(k => [k, LOOKS[d.defaults?.look || 'nuit'][k]])), paper: LOOKS[d.defaults?.look || 'nuit'].paper, fontKey: '', ease: '', showTitle: true, cam: {mode: 'fit', keys: []}, dur: d.dur || 20, ...JSON.parse(JSON.stringify(d.defaults || {})), ...(d.defaults?.title ? {title: T(d.defaults.title)} : {}), ...(d.defaults?.tagline ? {tagline: T(d.defaults.tagline)} : {})});
        TYPES[type] = REG[type] = {
            icon: d.icon, label: d.label, make, ownTitle: true, ownYear: true, ownLegend: true, dated: false, cam: true, pane, refresh,
            elements: () => d.els,
            async prepare(s, st, W, H, o) {
                o?.onStep?.(T('Lecture des données…'));
                try { if (s.fontKey && root.LCNDA_FONTS?.ready) await root.LCNDA_FONTS.ready([RN()?.FONT?.[s.fontKey]].filter(Boolean)); } catch (_) {}
                st.d = await dataOf(s); st.sig = sigOf(st.d);
                if (st.d?.error) { st.msg = st.d.error; st.d = {}; }
                else if (st.d?.sample && s.src !== 'sample') st.msg = T('Exemple (famille inventée) : la base n’est pas lue ici.');
                else if (st.d?.kiosk) st.msg = T('Mode consultation : seulement les personnes décédées, sans fiche confidentielle.');
                if (d.prep) { try { await d.prep(s, st, W, H); } catch (e) { st.msg = e.message || String(e); } }
            },
            draw(g, s, st, p, year, W, H) { if (d.draw) d.draw(g, s, st, p, W, H); else fillBg(g, s, W, H); return []; },
            async over({g, s, st, p, W, H, font, local, fx}) {
                const C = {g, s, st: {...st, d: st.d || {}}, p, P: clamp(p, 0, 1), W, H, font, fx, local: Number(local) || 0, pal: palOf(s)};
                if (d.ownCam) return d.over(C);
                g.save(); try { camApply(g, s, p, W, H, null); await d.over(C); } finally { g.restore(); } // 📷 points de caméra ◆ (ou « avance doucement ») sur toute la scène
            },
        };
    });
    // 📺 le modèle « Le film muet » (cartons + scènes en noir et blanc, grain) : dans « ＋ Scène » et les modèles du Studio
    const TPL = ext.animSceneTemplates = ext.animSceneTemplates || {};
    TPL.filmmuet16 = {icon: '📺', label: 'Modèle : le film muet (noir et blanc, grain, cartons)', make: filmMuet};

    ext.animScenes16 = {SC, TYPES, LOOKS, applyLook, refresh, dataOf, fetchData, recipeOf, filmLinks, filmMuet, MUET_FX, core: {tripOf, speedOf, wordsOf, priceRows, skyOf, moonName, phaseOrder, sigOf, viewOf, polyAt, hm, daysText, sideCol, fanXY}};
    if (typeof module === 'object' && module.exports) module.exports = ext.animScenes16;

    if (typeof document !== 'undefined') {
        const css = `.a16-looks{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:6px}
.a16-look{display:flex;flex-direction:column;gap:2px;text-align:left;font:inherit;border:2px solid var(--ink,#111);border-radius:0;box-shadow:3px 3px 0 var(--blue,#2f6fed);background:var(--card-bg,#fff);color:inherit;padding:6px 8px;cursor:pointer;min-height:44px;min-width:0}
.a16-look.is-on{outline:3px solid var(--blue,#2f6fed);outline-offset:1px}.a16-look b{display:flex;align-items:center;gap:6px}.a16-look i{display:inline-block;width:14px;height:14px;border:2px solid}.a16-look small{opacity:.8;overflow-wrap:anywhere}
.a16-badge{display:inline-block;font-size:12px;font-weight:700;border:2px solid var(--ink,#111);padding:0 6px;margin-left:6px;background:#e6f4ea;color:#14532d}.a16-badge.is-old{background:#fff4e5;color:#7c2d12}
.a16-msg{font-size:13px;border-left:3px solid var(--blue,#2f6fed);padding-left:8px;overflow-wrap:anywhere}.a16-msg:empty{display:none}
.a16-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0;min-width:0}.a16-row span{overflow-wrap:anywhere;min-width:0}.a16-adv summary{cursor:pointer;font-weight:700;min-height:32px}.a16-adv h5{margin:10px 0 4px}
.a16-order{list-style:none;padding:0;margin:4px 0}.a16-order li{display:flex;align-items:center;gap:6px;min-width:0}.a16-order li label{flex:1;min-width:0;overflow-wrap:anywhere}.a16-hint{font-size:12px}
@media (prefers-reduced-motion: reduce){.a16-look,.a16-badge{transition:none!important;animation:none!important}}`;
        const put = () => { if (document.getElementById('a16-css') || !document.head) return; const st = document.createElement('style'); st.id = 'a16-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener('DOMContentLoaded', put);
    }
})();
