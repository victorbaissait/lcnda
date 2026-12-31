/* LCNDA — ⤓ Un export dit toujours s'il a marché (docs/UI.md, « Le diagnostic d'un export »).
 *
 *  Avant, un téléchargement qui ratait donnait une page blanche, un faux fichier (le message d'erreur à la place des données), ou
 *  rien du tout. Ici : le fichier est demandé, regardé, puis donné ; s'il rate, une fenêtre dit pourquoi et quoi faire.
 *
 *  ext.exporte(adresse, {nom, nomme (le nom choisi par la personne), dit(d) → texte, envoi (fetch), cle, muet, silence}) →
 *    Promise<{nom, octets, n, attendu, laisses, entetes, blob…}> ; null si le
 *    même export est déjà en route ; lève une erreur s'il rate (e.vu : la fenêtre l'a déjà dit). ext.exporteLance : pareil, l'erreur est toujours dite.
 *  Attrapés tout seuls : les liens « télécharger » vers api.php, et les fichiers fabriqués dans la page (image trop grande, fichier vide ou coupé).
 *  La fenêtre (app-export-fenetre.js) et la relecture d'un fichier (app-export-verif.js) ne se chargent qu'au premier besoin (app-a-la-demande.js).
 *  Serveur : lib/export_diag.php. App de bureau : electron/main.js (enregistrement coupé → commande « download-cut »).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const T = (s, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const toast = (m, k, o) => A().toast?.(m, k, o);
    const compte = (n, un, des) => (A().plural ? A().plural(n, un, des) : `${n} ${n > 1 ? des : un}`);
    const LOURD = 150 * 1048576, LEGER = 20 * 1048576; // au-delà de LOURD : le navigateur télécharge lui-même ; jusqu'à LEGER : relu avant d'être donné
    const enCours = new Set();
    let dernier = null;

    const taille = b => { const n = (x, d) => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(x, {maximumFractionDigits: d}) : String(Math.round(x * 10 ** d) / 10 ** d));
        return b >= 1073741824 ? T('{n} Go', {n: n(b / 1073741824, 1)}) : b >= 10485760 ? T('{n} Mo', {n: n(b / 1048576, 0)}) : b >= 1048576 ? T('{n} Mo', {n: n(b / 1048576, 1)}) : T('{n} Ko', {n: n(Math.max(1, b / 1024), 0)}); };
    const simple = () => document.documentElement.classList.contains('ms-open');
    const charge = async g => { try { return !!(await window.LCNDA_LAZY?.load(g)); } catch (_) { return false; } };

    /** ce que le serveur répond quand il ne peut pas : sa phrase, et pourquoi (why, need, free…) */
    async function erreur(r) {
        let j = null; try { j = JSON.parse(await r.text()); } catch (_) {}
        const e = new Error(j?.error || T('Export impossible.'));
        return Object.assign(e, j && typeof j === 'object' ? j : {}, {status: r.status, error: undefined});
    }
    const GRAVES = ['busy', 'disk', 'corrupt', 'cut', 'memory', 'time', 'unknown'];
    /** un refus voulu (confidentialité, rien à exporter, session finie…) : sa phrase suffit, il n'y a rien à chercher */
    const refus = e => (e.envoi || !e.glock_backup) && !GRAVES.includes(e.why) && (e.why === 'refused' || e.why === 'gone' || (e.status >= 400 && e.status < 500));

    async function demande(u, init) {
        let r; try { r = await fetch(u, {credentials: 'same-origin', ...init}); } catch (_) { throw Object.assign(new Error(T('Export impossible.')), {why: 'net'}); }
        if (!r.ok) throw await erreur(r);
        return r;
    }
    /** le lien est suivi tel quel (déjà vérifié, ou trop gros pour passer par la page) */
    function suit(href, nom = '') {
        const a = document.createElement('a'); a.href = href; a.download = nom; a.dataset.exdDirect = a.dataset.pageImages = '1';
        document.body.append(a); a.click(); a.remove();
    }
    function donne(blob, nom) { const u = URL.createObjectURL(blob); suit(u, nom); setTimeout(() => URL.revokeObjectURL(u), 60000); }
    async function relit(blob, nom, table) {
        if (!blob || !await charge('exportVerif')) return null;
        try { return await window.LCNDA_EXPORT_VERIF.lire(blob, nom, {table}); } catch (_) { return null; }
    }
    /** « Préparation du fichier… » si l'attente se voit ; rend de quoi le fermer */
    function attente() { let t = null; const h = setTimeout(() => { t = toast(T('Préparation du fichier…'), '', {duration: 3600000, quiet: true}); }, 700); return () => { clearTimeout(h); t?.close?.(); }; }

    const gros = u => { const a = u.searchParams.get('action'), f = u.searchParams.get('format'); return a === 'export_full_backup' || a === 'export_sqlite' || (a === 'export_plus' && (f === 'gedzip' || f === 'gpkg')); };

    /** une fois l'adresse demandée : le fichier, regardé puis donné */
    async function fichier(ctx) {
        const {url: u, o} = ctx, d = {nom: o.nom || '', table: u.searchParams.get('type') || 'persons'};
        if (gros(u)) { // préparé et relu par le serveur, puis envoyé d'un coup
            const v = new URL(u); v.searchParams.set('prepare', '1');
            const j = await (await demande(v, o.envoi)).json(), t = new URL('api.php', location.href);
            t.searchParams.set('action', 'export_ticket'); t.searchParams.set('t', j.ticket); if (u.searchParams.get('g') != null) t.searchParams.set('g', u.searchParams.get('g'));
            suit(t.href, j.name);
            return {...d, nom: j.name, octets: j.bytes, bilan: j, manque: Number(j.missing) || 0, n: j.lu?.persons ?? j.compte?.persons};
        }
        const r = await demande(u, o.envoi), n = Number(r.headers.get('Content-Length') || 0), cd = r.headers.get('Content-Disposition') || '';
        d.nom = o.nomme || (cd.match(/filename="([^"]+)"/) || [])[1] || d.nom || 'export'; d.entetes = r.headers;
        d.attendu = Number(r.headers.get('X-LCNDA-Count')) || undefined; d.laisses = Number(r.headers.get('X-LCNDA-Skipped')) || 0;
        if (n > LOURD && !o.envoi && !o.nomme) { r.body?.cancel().catch(() => {}); suit(u.href, d.nom); return {...d, octets: n}; }
        try { d.blob = await r.blob(); } catch (_) { throw Object.assign(new Error(T('Export impossible.')), {why: 'net'}); }
        d.octets = d.blob.size;
        if (!d.octets) throw Object.assign(new Error(T('Export impossible.')), {why: 'vide'});
        if (d.octets <= LEGER) {
            d.lu = await relit(d.blob, d.nom, d.table);
            if (d.lu?.pourquoi === 'message' && d.lu.ok === false) throw Object.assign(new Error(T('Export impossible.')), {why: 'message'});
            d.doute = d.lu?.ok === false; // il a l'air incomplet : il est donné quand même, et c'est dit
            d.n = d.lu?.compte?.persons;
        }
        donne(d.blob, d.nom);
        return d;
    }

    /** le petit message quand tout va bien ; « Voir lesquelles » s'il manque des photos */
    function dit(ctx, d) {
        if (d.manque > 0) return toast(`⚠ ${T('Fichier prêt, mais il manque {quoi} dedans.', {quoi: compte(d.manque, 'photo', 'photos')})}`, '', {duration: 20000, action: {label: T('Voir lesquelles'), run: () => fenetre('manque', ctx, d)}});
        if (d.doute) return toast(`⚠ ${T('Fichier prêt, mais il a l’air incomplet.')}`, '', {duration: 20000, action: {label: `🔎 ${T('Vérifier ce fichier')}`, run: () => fenetre('verifie', ctx, d)}});
        const quoi = [d.n !== undefined && d.table === 'persons' ? compte(d.n, 'fiche', 'fiches') : '', taille(d.octets)].filter(Boolean).join(', ');
        const texte = ctx.o.dit ? ctx.o.dit(d) : T('Fichier prêt : {quoi}.', {quoi});
        return toast(texte, 'success', simple() ? {} : {action: {label: `🔎 ${T('Vérifier ce fichier')}`, run: () => fenetre('verifie', ctx, d)}});
    }

    async function fenetre(quoi, ...args) {
        if (!await charge('exportVerif') || !await charge('exportFenetre') || !ext.exportFenetre?.[quoi]) { toast(T('Export impossible.'), 'error'); return null; }
        return ext.exportFenetre[quoi](...args);
    }
    /** l'export a raté : la fenêtre du diagnostic, ou la phrase du serveur quand c'est un refus voulu */
    async function rate(ctx, e) {
        if (simple() || refus(e)) return false;
        e.vu = !!(await fenetre('rate', ctx, e));
        return e.vu;
    }

    async function exporte(adresse, o = {}) {
        const u = new URL(adresse, location.href), cle = u.search + (o.cle || '');
        if (enCours.has(cle)) return null; // un deuxième clic pendant que le fichier se prépare
        enCours.add(cle);
        const ctx = {url: u, action: u.searchParams.get('action') || '', o}, fini = attente();
        try {
            const d = await fichier(ctx); fini();
            // gardé pour « enregistrement coupé » et « refusé ailleurs » : jamais un envoi (il contient un mot de passe), ni un gros fichier
            dernier = {ctx: o.envoi ? {url: null, action: ctx.action, o: {nom: d.nom}} : ctx, d: d.octets > LEGER ? {...d, blob: null} : d};
            if (!o.muet) dit(ctx, d);
            return d;
        } catch (e) { fini(); enCours.delete(cle); if (o.envoi) e.envoi = true; if (!o.silence) await rate(ctx, e); throw e; } finally { fini(); enCours.delete(cle); }
    }
    /** le même, pour un bouton : l'erreur est toujours dite (fenêtre, ou message) */
    const lance = (adresse, o) => exporte(adresse, o).catch(e => { if (!e.vu) toast(e.message || T('Export impossible.'), 'error', refus(e) ? {} : {retry: () => lance(adresse, o)}); return null; });

    /* ═════ les liens « télécharger » vers le serveur ═════ */
    const lienServeur = a => !!a && a.hasAttribute('download') && a.dataset.exdDirect === undefined && /(?:^|\/)api\.php\?(?:[^#]*&)?action=/.test(a.getAttribute('href') || '') && new URL(a.href, location.href).origin === location.origin;
    document.addEventListener('click', e => {
        if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const a = e.target.closest?.('a[download]'); if (!lienServeur(a)) return;
        e.preventDefault(); lance(a.href, {nom: a.getAttribute('download') || ''});
    });

    /* ═════ les fichiers fabriqués dans la page ═════ */
    let muetJusqua = 0;
    /** rien d'autre ne l'a dit (ni message d'erreur, ni fenêtre du diagnostic) : le dire, une seule fois */
    function maison(why, nom = '', plus = {}) {
        if (Date.now() < muetJusqua) return; muetJusqua = Date.now() + 1000;
        setTimeout(() => {
            if (simple() || document.querySelector('.toast.error:not(.is-leaving), dialog.exd-dialog[open]')) return;
            fenetre('rate', {url: null, action: '', o: {nom}}, Object.assign(new Error(T('Export impossible.')), {why, ...plus}));
        }, 700);
    }
    const SIGNES = /\.(?:png|jpe?g|webp|gif|pdf|zip|docx|xlsx|odt|epub|gdz)$/i;
    function filet() {
        const creer = URL.createObjectURL, faits = new Map();
        if (creer.__lcndaExport) return;
        const w = function (o) {
            if (o === null || o === undefined) maison('image'); // une image trop grande : le navigateur n'a rien dessiné
            const url = creer.call(URL, o);
            if (o instanceof Blob && o.size <= LOURD) { faits.set(url, o); if (faits.size > 6) faits.delete(faits.keys().next().value); }
            return url;
        };
        w.__lcndaExport = true; if (creer.__lcndaPage) w.__lcndaPage = true; // (app-page-images.js ne se pose qu'une fois)
        URL.createObjectURL = w;
        const oublie = URL.revokeObjectURL;
        URL.revokeObjectURL = function (u) { faits.delete(u); return oublie.call(URL, u); };
        const clic = HTMLAnchorElement.prototype.click;
        HTMLAnchorElement.prototype.click = function () {
            if (this.hasAttribute('download') && this.dataset.exdDirect === undefined) {
                const h = this.getAttribute('href') || '', b = faits.get(this.href), nom = this.download;
                if (h === 'data:,') { maison('image', nom); return; }
                if (b && !b.size) { maison('vide', nom); return; }
                if (lienServeur(this)) { lance(this.href, {nom}); return; }
                if (b && SIGNES.test(nom)) relit(b, nom).then(lu => { if (lu && lu.ok === false) maison(lu.pourquoi === 'vide' ? 'vide' : 'abime', nom); });
            }
            clic.call(this);
        };
        const dessine = HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob = function (suite, ...r) {
            const w = this.width, h = this.height, grand = w > 8000 || h > 8000 || w * h > 6e7;
            return dessine.call(this, b => { if (!b && grand) maison('image', '', {w, h}); return suite(b); }, ...r);
        };
    }
    filet();

    // 💻 l'app de bureau (electron/main.js) : l'enregistrement s'est arrêté en route (clé retirée, disque plein), ou la fenêtre montrait la réponse
    // du serveur à la place de l'app (elle est revenue : l'export est refait ici, avec son diagnostic)
    const prete = async () => { for (let i = 0; i < 100 && !A().state?.csrf; i++) await new Promise(r => setTimeout(r, 200)); };
    try {
        window.lcnda?.onCommand?.(c => {
            const [quoi, ...reste] = String(c).split(':'), nom = reste.join(':');
            if (quoi === 'download-cut') fenetre('rate', dernier && dernier.d.nom === nom ? dernier.ctx : {url: null, action: '', o: {nom}}, Object.assign(new Error(T('Export impossible.')), {why: 'cut'}));
            if (quoi === 'export-failed') prete().then(() => (/[?&]action=(?:export_(?!ticket)|sources_export|sync_export)/.test(nom) ? lance(`api.php${nom}`) : toast(T('Export impossible.'), 'error')));
        });
    } catch (_) {}

    ext.exporte = exporte; ext.exporteLance = lance;
    // « Un autre logiciel refuse mon fichier… » (Réglages → Exporter)
    document.addEventListener('click', e => { if (e.target.closest?.('[data-exd-ailleurs]')) fenetre('ailleurs'); });
    ext.exportOutils = {taille, donne, relit, demande, erreur, refus, rate, fenetre, dernier: () => dernier, LOURD};
})();
