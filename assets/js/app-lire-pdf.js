/* LCNDA — 📄 Lire un PDF sans jamais rester bloqué (« Un document », « Tout d'un coup »).
 * Chaque page est lue à part : une page abîmée, ou qui demande trop de temps, est passée et dite, toutes les autres sont lues. Le lecteur (pdf.js)
 * travaille dans son propre ouvrier : quand il se bloque, on l'arrête pour de bon, on en ouvre un autre, et la lecture continue à la page suivante.
 * Un mot de passe sert à ouvrir, il n'est ni gardé ni envoyé. Toute erreur devient une phrase en français (dire) : le message technique reste dans
 * la console. Rien ne part sur Internet.   Essais : tests/test-lire-pdf.js
 *   LCNDA_LIRE_PDF.lire(fichier, {alive, dire(texte, part), motDePasse(rate)}) → {lecteur, pdf, pages, dims, signets, joints, xfa}
 *   lecteur : {doc, n, rouvrir(), fermer()} ; pages : [{n, w, h, items: [{s, x, y, w, h, f, r}], souci}] ; souci : 'illisible' | 'long' */
(function () {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const nb = n => (Number(n) || 0).toLocaleString(document.documentElement.lang || 'fr'), pause = (ms = 0) => new Promise(r => setTimeout(r, ms));
    /** le temps laissé, en secondes : ouvrir le fichier, lire une page, une page quand une autre a déjà bloqué, une page quand cinq ont bloqué d'affilée, dessiner une page ; suite : tant de pages trop longues d'affilée, on arrête là */
    const LIM = {ouvrir: 120, page: 20, ensuite: 6, vite: 2, dessin: 20, suite: 40};
    const faute = (name, message = '') => Object.assign(new Error(message), {name});

    let libP = null;
    const lib = () => (libP ||= (async () => { const m = await import(new URL('assets/vendor/pdfjs/pdf.min.mjs?v=1', location.href).href); m.GlobalWorkerOptions.workerSrc = new URL('assets/vendor/pdfjs/pdf.worker.min.mjs?v=1', location.href).href; return m; })().catch(e => { libP = null; throw faute('Chargement', e?.message); }));

    /** attendre au plus tant de secondes. On compte des demi-secondes éveillées : un ordinateur qui s'endort, un onglet caché ne font pas croire à un blocage */
    function borne(p, s, {alive = null, repos = null} = {}) {
        let t = 0, n = 0; const fin = new Promise((_, ko) => { t = setInterval(() => { if (alive && !alive()) return ko(faute('AbortError')); if (repos?.() || document.visibilityState === 'hidden') return; if (++n >= s * 2) ko(faute('TropLong')); }, 500); });
        p.catch?.(() => {}); return Promise.race([p, fin]).finally(() => clearInterval(t));
    }

    /** ce qu'est vraiment un fichier, d'après ses premiers octets */
    function nature(u8) {
        const tete = u8.subarray(0, 1024); let s = ''; for (const c of tete) s += String.fromCharCode(c); const t = s.replace(/^\u00ef\u00bb\u00bf/, '').trimStart().toLowerCase();
        if (s.includes('%PDF-')) return 'pdf'; if (!tete.some(Boolean)) return 'zero'; if (/^(?:<\?xml[^>]*>\s*)?(?:<!doctype html|<html|<head|<body)/.test(t)) return 'web'; if (s.startsWith('PK\u0003\u0004')) return 'zip';
        return /^(?:\u00ff\u00d8\u00ff|\u0089PNG|II\*\u0000|MM\u0000\*|GIF8|RIFF[^]{4}WEBP|[^]{4}ftyp(?:heic|heix|mif1|avif))/.test(s) ? 'image' : '';
    }
    const FAUX = {zero: 'Ce fichier est vide à l’intérieur : le téléchargement n’est pas allé au bout. Télécharge-le de nouveau.', web: 'Ce fichier porte le nom d’un PDF, mais c’est une page web : le site a sans doute répondu autre chose que le document. Télécharge-le de nouveau.',
        image: 'Ce fichier porte le nom d’un PDF, mais c’est une image. Passe par la transcription, puis reviens avec le texte.', zip: 'Ce fichier porte le nom d’un PDF, mais c’est un Word, un LibreOffice ou un dossier compressé. Redonne-lui son vrai nom.', '': 'Ce fichier porte le nom d’un PDF, mais ce n’en est pas un.'};
    const fauxPdf = u8 => new Error(T(FAUX[nature(u8)] || FAUX['']));

    /** une erreur → une phrase en français ; « AbortError » : c'est toi qui as arrêté, rien à dire. Une phrase de l'app (new Error('…')) reste telle quelle. */
    function dire(e) {
        const n = String(e?.name || ''), m = String(e?.message || ''); if (n === 'AbortError') return ''; if (n === 'Error' && m && !e.technique) return m;
        console.warn('LCNDA, lecture du document :', n, m); // le message technique, pour qui le cherche
        if (n === 'Chargement' || /dynamically imported|module script/i.test(m)) return T('Cet écran n’a pas pu se charger. Recharge la page.');
        if (n === 'PasswordException' || n === 'MotDePasse') return T('Ce PDF est protégé par un mot de passe. Sans lui, l’app ne peut pas lire ce qu’il dit.');
        if (n === 'TropLong') return T('Ce PDF met trop de temps à s’ouvrir. Enregistre-le de nouveau depuis ton lecteur de PDF, puis redonne-le.');
        if (/^(InvalidPDF|FormatError|MissingPDF|XRef|UnknownError|UnexpectedResponse)/.test(n)) return T('Ce PDF est abîmé ou incomplet : il ne s’ouvre pas.');
        if (/^(NotReadable|NotFound|Security)Error$/.test(n)) return T('Je n’arrive pas à ouvrir ce fichier. S’il est dans un nuage (iCloud, Drive…), ouvre-le une fois sur ton ordinateur, puis redonne-le.');
        if (n === 'RangeError' || n === 'QuotaExceededError' || /allocation|out of memory|too large/i.test(m)) return T('Ce fichier est trop gros pour être lu d’un seul coup ici. Coupe-le en plusieurs morceaux.');
        return T('Je n’arrive pas à lire ce fichier.');
    }

    /** ouvrir : un ouvrier rien que pour ce fichier. rouvrir() : arrêter l'ouvrier, même bloqué, et reprendre avec un neuf. fermer() : libérer la mémoire. */
    async function ouvrir(source, o = {}) {
        const blob = source instanceof Blob ? source : new Blob([source]), P = await lib(); let passe = null, W = null, task = null;
        const tuer = () => { const t = task, w = W; task = W = null; try { t?.destroy?.()?.catch?.(() => {}); } catch (_) { /* déjà fermé */ } try { w?.destroy(); } catch (_) { /* déjà arrêté */ } };
        const L = {
            doc: null, n: 0, ferme: false,
            async rouvrir() {
                tuer(); if (L.ferme) throw faute('AbortError'); const data = new Uint8Array(await blob.arrayBuffer()); W = new P.PDFWorker({name: 'lcnda-document', verbosity: 0}); let demande = false, non = null; const refus = new Promise((_, ko) => { non = ko; }); refus.catch(() => {});
                task = P.getDocument({data, worker: W, verbosity: 0, isEvalSupported: false, enableXfa: false, ...(passe != null ? {password: passe} : {})});
                task.onPassword = async (maj, code) => { let m = null; demande = true; try { m = o.motDePasse ? await o.motDePasse(code === 2) : null; } catch (_) { m = null; } demande = false; if (m == null || m === '') return non(faute('MotDePasse')); passe = m; maj(m); };
                try { L.doc = await borne(Promise.race([task.promise, refus]), LIM.ouvrir, {alive: o.alive, repos: () => demande}); } catch (e) { tuer(); throw e; }
                L.n = L.doc.numPages; return L.doc;
            },
            fermer() { L.ferme = true; L.doc = null; tuer(); },
        };
        await L.rouvrir(); return L;
    }

    /** demander le mot de passe d'un PDF protégé (nom : le fichier, quand il y en a plusieurs) : il sert à l'ouvrir ici, il n'est écrit nulle part ; rate : celui d'avant n'était pas le bon */
    const demander = (nom = '') => rate => new Promise(res => {
        const ext = window.LCNDA_EXT, UI = window.LCNDA_UI, esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`); let m = null;
        const d = ext.openDialog({eyebrow: nom || T('UN DOCUMENT'), title: T('Ce PDF demande un mot de passe'), body: `${rate ? UI.notice('warn', T('Ce n’est pas le bon mot de passe.')) : ''}<label>${esc(T('Mot de passe'))}<input type="password" name="mdp" autocomplete="off" required></label><p class="muted">${esc(T('Il ouvre le fichier ici, maintenant. L’app ne le garde pas : elle te le redemandera la prochaine fois.'))}</p>`, submitLabel: T('Ouvrir'), onSubmit: () => { m = d.querySelector('[name="mdp"]').value; return true; }});
        d.addEventListener('close', () => res(m)); setTimeout(() => d.querySelector('[name="mdp"]')?.focus(), 60);
    });

    /** une page : ses morceaux de texte et leur place, vus comme à l'écran (r : le texte est écrit tourné, en quarts de tour ; -1 : de travers) */
    const propre = s => (/[\u0300-\u036f\ufb00-\ufb06]/.test(s) ? s.normalize('NFC').replace(/[\ufb00-\ufb06]/g, c => c.normalize('NFKC')) : s);
    function morceaux(tc, m) {
        const out = [];
        for (const i of tc.items) {
            if (i.str === undefined) continue; const t = i.transform, x = m[0] * t[4] + m[2] * t[5] + m[4], y = m[1] * t[4] + m[3] * t[5] + m[5], a = m[0] * t[0] + m[2] * t[1], b = m[1] * t[0] + m[3] * t[1], h = Math.hypot(t[2], t[3]) || i.height || 10; if (!Number.isFinite(x + y + h) || !Number.isFinite(i.width)) continue;
            const z = {s: propre(i.str), x, y, w: Math.abs(i.width), h, f: i.fontName}; if (Math.abs(b) > Math.abs(a) * .09 || a < 0) { const g = Math.atan2(b, a) / (Math.PI / 2), q = Math.round(g); z.r = Math.abs(g - q) < .12 ? (q + 4) % 4 : -1; if (!z.r) delete z.r; } out.push(z);
        }
        return out;
    }
    /** ce qui est écrit par-dessus la page, et que son texte ne contient pas : la réponse tapée dans un formulaire (plus: 1), une zone de texte ou une note ajoutée (plus: 2) */
    function dessus(L, m) {
        const out = []; for (const a of L || []) {
            if (a.hidden || !a.rect) continue; const s = a.subtype === 'Widget' ? (a.checkBox || a.radioButton || a.pushButton || a.password ? '' : Array.isArray(a.fieldValue) ? a.fieldValue.join(', ') : a.fieldValue) : /^(FreeText|Text)$/.test(a.subtype) ? a.contentsObj?.str || a.contents : ''; if (typeof s !== 'string' || !s.trim() || a.popupRef && a.subtype === 'Popup') continue;
            const [x0, y0, x1, y1] = a.rect, X = [x0, x1].map(x => m[0] * x + m[2] * y0 + m[4]), Y = [y0, y1].map(y => m[1] * x0 + m[3] * y + m[5]), g = Math.min(...X), h = Math.min(...Y), l = propre(s).split(/\r\n?|\n/).filter(z => z.trim()), pas = Math.max(6, Math.min(12, Math.abs(Y[1] - Y[0]) / l.length)); l.forEach((z, k) => out.push({s: z, x: g, y: h + pas * (k + .86), w: Math.min(Math.abs(X[1] - X[0]) || 60, z.length * pas * .5), h: pas * .82, f: 'ajout', plus: a.subtype === 'Widget' ? 1 : 2}));
        }
        return out;
    }

    /** lire tout le fichier, page par page ; ce qui bloque est passé et noté dans la page (souci) */
    async function lire(source, o = {}) {
        const alive = o.alive || (() => true), dit = o.dire || (() => {}); let L; try { L = await ouvrir(source, o); } catch (e) { if (!alive()) throw faute('AbortError'); throw e; }
        try {
            const pages = []; let t0 = performance.now(), lent = 0, suite = 0, taille = [595, 842];
            for (let n = 1; n <= L.n; n++) {
                const p = {n, w: taille[0], h: taille[1], items: []}; pages.push(p); if (suite >= LIM.suite) { p.souci = 'long'; continue; }
                const att = setTimeout(() => dit(T('La page {n} résiste. Je lui laisse encore un peu de temps, puis je passe à la suite…', {n: nb(n)}), n / L.n), 2500);
                try {
                    const s = !lent ? LIM.page : suite < 5 ? LIM.ensuite : LIM.vite, pg = await borne(L.doc.getPage(n), s, {alive}), v = pg.getViewport({scale: 1}); if (v.width > 1 && v.height > 1 && Number.isFinite(v.width * v.height)) { p.w = v.width; p.h = v.height; taille = [v.width, v.height]; }
                    const [tc, an] = await borne(Promise.all([pg.getTextContent(), pg.getAnnotations().catch(() => [])]), s, {alive}); p.items = [...morceaux(tc, v.transform), ...dessus(an, v.transform)]; pg.cleanup(); suite = 0;
                } catch (e) {
                    if (e?.name === 'AbortError' || !alive()) throw faute('AbortError'); p.items = [];
                    if (e?.name === 'TropLong') { p.souci = 'long'; lent++; suite++; await L.rouvrir(); } else { p.souci = 'illisible'; console.warn('LCNDA, page', n, ':', e?.name, e?.message); if (L.doc?.loadingTask?.destroyed) await L.rouvrir(); }
                } finally { clearTimeout(att); }
                if (performance.now() - t0 > 60) { dit(T('Je lis la page {n} sur {t}…', {n: nb(n), t: nb(L.n)}), n / L.n); await pause(); t0 = performance.now(); if (!alive()) throw faute('AbortError'); }
            }
            const R = {lecteur: L, pdf: L.doc, pages, dims: pages.map(p => [p.w, p.h]), signets: [], joints: [], xfa: false};
            const plus = async f => { try { return await borne(f(L.doc), 8, {alive}); } catch (e) { if (e?.name === 'AbortError') throw e; if (e?.name === 'TropLong') { await L.rouvrir(); R.pdf = L.doc; } return null; } };
            R.signets = await plus(d => sommaire(d)) || []; const J = await plus(d => d.getAttachments()); R.joints = J ? Object.values(J).map(z => String(z.filename || '')).filter(Boolean) : []; R.xfa = !!(await plus(d => d.getMetadata()))?.info?.IsXFAPresent;
            return R;
        } catch (e) { L.fermer(); throw e; }
    }

    /** le sommaire enregistré dans le PDF : [{titre, niv, page, y}] dans l'ordre (page : 0 quand il ne mène nulle part) */
    async function sommaire(doc) {
        const L = [], vu = new Set(), go = (l, niv) => { for (const x of l || []) { if (L.length >= 20000 || niv > 12 || vu.has(x)) return; vu.add(x); const titre = String(x.title || '').replace(/\s+/g, ' ').trim(); if (titre) L.push({titre, niv, d: x.dest}); go(x.items, niv + 1); } };
        go(await doc.getOutline(), 0); if (!L.length) return [];
        // les places qui ont un nom : demandées toutes ensemble, puis le numéro de chaque page une seule fois (cent questions à la fois)
        const noms = L.some(x => typeof x.d === 'string') ? await doc.getDestinations().catch(() => null) || {} : {}, dest = x => { const d = typeof x.d === 'string' ? (noms instanceof Map ? noms.get(x.d) : noms[x.d]) : x.d; return Array.isArray(d) ? d : null; };
        const cle = r => (r && typeof r === 'object' ? r.num + '-' + r.gen : 'p' + r), refs = new Map(); for (const x of L) { x.D = dest(x); if (x.D) refs.set(cle(x.D[0]), x.D[0]); }
        const num = new Map(), K = [...refs]; for (let i = 0; i < K.length; i += 100) await Promise.all(K.slice(i, i + 100).map(async ([k, r]) => { try { num.set(k, typeof r === 'number' ? r + 1 : await doc.getPageIndex(r) + 1); } catch (_) { num.set(k, 0); } }));
        return L.map(({titre, niv, D}) => { const t = D?.[1]?.name, y = t === 'XYZ' ? D[3] : t === 'FitH' || t === 'FitBH' ? D[2] : null; return {titre, niv, page: D ? num.get(cle(D[0])) || 0 : 0, y: typeof y === 'number' ? y : null}; });
    }

    window.LCNDA_LIRE_PDF = {lib, ouvrir, lire, sommaire, demander, dire, nature, fauxPdf, estPdf: u8 => nature(u8) === 'pdf', borne, LIM};
})();
