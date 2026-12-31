/* LCNDA — 🔎 La fenêtre du diagnostic d'un export (chargée au premier besoin ; le filet est dans app-export-diagnostic.js ; docs/UI.md).
 *
 *  ext.exportFenetre = {
 *    rate(ctx, erreur)   « L’export n’a pas pu se faire » : la raison, ce que l'app a vérifié, ce qu'on peut faire. Raison inconnue : l'app
 *                        refait l'export pour de faux, fiche par fiche (essai=1, seul=, sauf=), pour trouver celle qui bloque ;
 *    manque(ctx, d)      « Il manque des photos dans ton fichier » : lesquelles, et chez qui ;
 *    verifie(ctx, d)     « Le fichier est bon » : le fichier est rouvert et compté, à côté de ce qu'il y a dans LCNDA ;
 *    ailleurs(form)      « Pourquoi mon fichier est refusé ailleurs » : un fichier déjà fait, relu ici.
 *  }
 *  Rien ne part tout seul. Le texte à copier ne contient ni nom, ni date, ni lieu, ni nom de dossier : les noms restent à l'écran.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, O = () => ext.exportOutils, V = () => window.LCNDA_EXPORT_VERIF;
    const T = (s, v) => (window.LCNDA_I18N?.t ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = n => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(Number(n) || 0) : String(Number(n) || 0));
    const compte = (n, un, des) => (A().plural ? A().plural(n, un, des) : `${n} ${n > 1 ? des : un}`);
    const propre = (s, v) => String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)); // le texte à copier reste en français
    const nomSur = n => `<span data-i18n-off>${esc(n)}</span>`;
    /** une phrase qui contient un nom : le nom n'est jamais traduit */
    const avecNom = (s, v, nom) => esc(T(s, {...v, nom: `<\u0001>${nom}`})).replace(`&lt;\u0001&gt;${esc(nom)}`, () => nomSur(nom)); // (la marque « <…> » laisse voir la première lettre : « d’Anne »)

    const adresse = (action, q = {}, ctx = null) => {
        const u = new URL('api.php', location.href); u.searchParams.set('action', action);
        const g = ctx?.url?.searchParams.get('g') ?? (typeof window.LCNDA_GENEALOGY === 'string' ? window.LCNDA_GENEALOGY : null); if (g !== null) u.searchParams.set('g', g);
        Object.entries(q).forEach(([k, v]) => u.searchParams.set(k, v)); return u;
    };
    const variante = (u, q) => { const v = new URL(u); Object.entries(q).forEach(([k, x]) => (x === null ? v.searchParams.delete(k) : v.searchParams.set(k, x))); return v; };
    const lis = async u => (await O().demande(u)).json();

    /* ═════ quelle sorte d'export (à l'écran, et en français dans le texte à copier) ═════ */
    const PLUS = {gedzip: 'GedZip (.gdz)', gpkg: 'Gramps (.gpkg)', gramps: 'Gramps (.gramps)', gedcomx: 'GEDCOM-X', obsidian: 'Obsidian (.zip)', kml: 'KML', geojson: 'GeoJSON', graphml: 'GraphML', dot: 'Graphviz (.dot)', vcard: 'vCard (.vcf)'};
    function sorte(ctx, t = T, nom = '') {
        const q = ctx?.url?.searchParams, a = ctx?.action || '', f = q?.get('format') || '';
        const bout = (/\.([a-z0-9]{1,8})$/i.exec(nom || ctx?.o?.nom || '') || [])[1];
        const S = {export_gedcom: () => `GEDCOM ${q.get('gedcom_version') === '7' ? '7.0' : '5.5.1'}`, export_csv: () => `${t('Tableur')} (.csv)`, export_csv_global: () => `${t('Tableur')} (.csv)`, export_json: () => `${t('Données')} (.json)`,
            export_full_backup: () => `${t('Sauvegarde complète')} (.zip)`, export_sqlite: () => `${t('La base')} (.db)`, export_research_report: () => t('Rapport de recherche'), export_family_book: () => t('Livre de famille'),
            sources_export: () => `${t('Sources')} (.${f || 'ris'})`, sync_export: () => t('Travail à deux'), museum_export: () => t('Musée'), website_export: () => t('Site web'), website_avance: () => t('Site web'), website_v5a: () => t('Site web'),
            family_share_export: () => t('📤 Partager avec la famille').replace(/^\P{L}+/u, ''), vault_export: () => t('Copie chez un cousin'), export_plus: () => (f === 'ics' ? `${t('Agenda')} (.ics)` : PLUS[f] || f)};
        return S[a] ? S[a]() : bout ? `${t('Fichier')} .${bout.toLowerCase()}` : '';
    }

    /* ═════ la fenêtre : la même dans tous les cas ═════ */
    function ouvre(titre, {sur = '', signale = true, pied = ''} = {}) {
        document.querySelectorAll('dialog.exd-dialog[open]').forEach(d => d.close());
        return ext.openDialog({eyebrow: `${T('Exporter')}${sur ? ` · ${sur}` : ''}`, title: `🔎 ${titre}`, body: '<div class="exd"></div>', submitLabel: 'Fermer', onSubmit: () => true, onOpen: dlg => {
            dlg.classList.add('exd-dialog');
            dlg.querySelector('.modal-actions').innerHTML = `${signale ? `<button type="button" class="button secondary" data-exd-copie>📋 ${esc(T('Copier le diagnostic'))}</button><button type="button" class="button secondary" data-exd-signale>🐞 ${esc(T('Signaler'))}</button>` : ''}${pied}<span class="spacer"></span><button type="submit" class="button secondary">${esc(T('Fermer'))}</button>`;
        }});
    }
    const titre = (dlg, s) => { const h = dlg.querySelector('.modal-head h2'); if (h) h.textContent = `🔎 ${s}`; };
    /** le même cadre que UI.notice (dont le texte est échappé) : une phrase forte, puis une phrase */
    const avis = (k, fort, texte = '') => `<div class="ui-notice ui-notice-${k}" role="${k === 'error' ? 'alert' : 'status'}"><span class="ui-notice-ico" aria-hidden="true">${{error: '⛔', warn: '⚠️', ok: '✓', info: 'ℹ️'}[k]}</span><span class="exd-avis"><b>${fort}</b>${texte}</span></div>`;
    /** ce que l'app a vérifié : [état ok|ko|so, libellé, résultat (déjà échappé)] */
    const controles = L => (L.length ? `<h4>${esc(T('Ce que l’app a vérifié'))}</h4><ul class="exd-v">${L.map(([k, l, r]) => `<li class="${k}"><b aria-hidden="true">${{ok: '✓', ko: '✗', so: '–'}[k]}</b><span>${esc(l)}</span><span>${r}</span></li>`).join('')}</ul>` : '');
    /** les boutons proposés : [{t: texte échappé, run, fort}] ; dessinés, puis branchés */
    function pose(dlg, html, boutons = [], suite = '') {
        const z = dlg.querySelector('.exd'), B = boutons.filter(Boolean); if (!z) return;
        z.innerHTML = `${html}${B.length ? `<h4>${esc(T('Ce que tu peux faire'))}</h4><div class="exd-act">${B.map((b, i) => `<button type="button" class="button${b.fort ? '' : ' secondary'}" data-exd-b="${i}">${b.t}</button>`).join('')}</div>` : ''}${suite}`;
        z.querySelectorAll('[data-exd-b]').forEach(b => b.addEventListener('click', () => B[b.dataset.exdB].run(b)));
        z.querySelectorAll('[data-exd-p]').forEach(b => b.addEventListener('click', () => { dlg.close(); A().openPersonById?.(Number(b.dataset.exdP)); }));
    }
    function pied(dlg, texte) {
        dlg.querySelector('[data-exd-copie]')?.addEventListener('click', async e => {
            const b = e.currentTarget, t = texte(); let ok = true; try { await navigator.clipboard.writeText(t); } catch (_) { ok = false; }
            if (!ok) { const z = Object.assign(document.createElement('textarea'), {value: t, className: 'exd-copie', readOnly: true}); dlg.querySelector('.exd').append(z); z.focus(); z.select(); try { ok = document.execCommand('copy'); } catch (_) {} if (ok) z.remove(); }
            if (ok) { const avant = b.innerHTML; b.textContent = `✓ ${T('Copié')}`; setTimeout(() => { b.innerHTML = avant; }, 2500); }
        });
        dlg.querySelector('[data-exd-signale]')?.addEventListener('click', () => { const t = texte(); dlg.close(); ext.reportProblem?.open({what: t}); });
    }
    const relance = (dlg, ctx, u = ctx.url) => { dlg.close(); return ext.exporteLance(u.href, ctx.o); };

    /** le texte à copier : aucun nom, aucune date, aucun lieu, aucun dossier */
    function texteCopie(ctx, resultat, lignes = []) {
        const sys = navigator.userAgentData?.platform || navigator.platform || '';
        return [`LCNDA · ${window.lcnda ? 'app de bureau' : 'navigateur'}${sys ? ` · ${sys}` : ''}`, `Export : ${sorte(ctx, propre) || 'fichier fait dans la page'}`, `Résultat : ${resultat}`, ...lignes.filter(Boolean)].join('\n');
    }
    const octetsFr = b => (b >= 1048576 ? `${Math.round(b / 1048576)} Mo` : `${Math.max(1, Math.round(b / 1024))} Ko`);

    /* ═════ 1. L'export n'a pas pu se faire ═════ */
    // ce que chaque raison dit : [phrase forte, phrase, en français pour le texte à copier]
    const RAISONS = {
        disk: ['Il n’y a plus assez de place sur ton disque.', '', 'arrêté, plus assez de place sur le disque'],
        busy: ['Ta base est occupée.', 'Un autre programme s’en sert : une synchronisation (OneDrive, Dropbox, iCloud) ou une autre fenêtre de l’app.', 'arrêté, base occupée par un autre programme'],
        corrupt: ['Ta base est abîmée.', 'Une partie ne se lit plus : c’est elle qu’il faut réparer d’abord.', 'arrêté, une partie de la base ne se lit plus'],
        verrou: ['Ton carnet est protégé par un mot de passe.', 'Une copie sans mot de passe est refusée exprès : elle s’ouvrirait chez n’importe qui.', 'refusé exprès, carnet protégé par un mot de passe'],
        cut: ['L’enregistrement a été coupé.', 'Le fichier n’est pas complet : ne t’en sers pas. C’est souvent une clé ou un disque retiré trop tôt, ou un disque plein.', 'enregistrement coupé en route'],
        coupe: ['Le fichier n’est pas complet.', 'Il s’arrête avant la fin : ne t’en sers pas.', 'fichier incomplet'],
        vide: ['Le fichier est vide.', 'Rien n’a été écrit dedans.', 'fichier vide'],
        message: ['Ce n’est pas un vrai fichier.', 'Il contient un message d’erreur à la place de tes données. L’app 0.12.0 et celles d’avant pouvaient en faire.', 'message d’erreur à la place du fichier'],
        abime: ['Le fichier ne s’ouvre pas.', 'L’app l’a fabriqué, puis n’a pas réussi à le relire.', 'fichier fabriqué, mais illisible'],
        memory: ['L’ordinateur n’a plus assez de mémoire.', 'Ferme les autres programmes, puis réessaie.', 'arrêté, plus assez de mémoire'],
        time: ['L’export a pris trop de temps.', 'Ferme les autres programmes, puis réessaie.', 'arrêté, trop long'],
        net: ['L’app ne répond plus.', 'Ferme-la et ouvre-la de nouveau, puis refais l’export.', 'aucune réponse de l’app'],
        image: ['L’image est trop grande.', '', 'image trop grande pour être dessinée'],
        fiche: ['Une fiche ne peut pas être écrite dans le fichier.', 'L’app a refait l’export pour de faux, fiche par fiche, pour trouver laquelle.', 'une fiche ne peut pas être écrite'],
        unknown: ['L’app n’a pas trouvé la raison.', 'Ce n’est pas ta faute : c’est sans doute un défaut de l’app.', 'raison inconnue'],
    };
    /** la plus grande image que tous les navigateurs savent dessiner, dans les mêmes proportions */
    const plusGrande = (w, h) => { const k = Math.min(1, 16000 / Math.max(w, h), Math.sqrt(1.2e8 / (w * h))); return [Math.floor(w * k), Math.floor(h * k)]; };

    /** un fichier de l'arbre (la copie de la base peut le remplacer) ; pas un site, un musée ni un partage */
    const delArbre = ctx => /^(?:export_|sources_export$)/.test(ctx.action);
    /** les exports qu'on peut refaire sans certaines fiches, et l'adresse qui sert d'essai (sans les photos des paquets) */
    function essayable(ctx) {
        if (!ctx.url || ctx.o.envoi) return null;
        const f = ctx.url.searchParams.get('format');
        if (['export_csv', 'export_csv_global', 'export_json', 'export_gedcom', 'export_family_book'].includes(ctx.action)) return ctx.url;
        if (ctx.action !== 'export_plus') return null;
        if (f === 'gedzip') return variante(ctx.url, {action: 'export_gedcom', gedcom_version: '7', format: null});
        if (f === 'gpkg') return variante(ctx.url, {format: 'gramps'});
        return ['gramps', 'gedcomx', 'obsidian', 'graphml', 'dot'].includes(f) ? ctx.url : null;
    }
    /**
     * La fiche qui bloque : l'export est refait pour de faux avec une moitié des fiches, puis la moitié de cette moitié… (17 essais au plus
     * pour 100 000 fiches). Rend {passe: true} (cette fois, tout passe), {fiches: [{id, name}]} ou null (ce n'est pas une fiche).
     */
    async function cherche(base, max, suivi) {
        const essai = async q => { suivi.n++; suivi.dit?.(); if (suivi.stop) throw new Error('stop');
            try { await O().demande(variante(base, {...q, essai: '1'}), {signal: suivi.fil?.signal}); return true; } catch (e) { if (['busy', 'disk', 'net', 'corrupt'].includes(e.why)) throw e; return O().refus(e); } };
        const ids = [], sauf = () => (ids.length ? {sauf: ids.join(',')} : {});
        if (await essai({})) return {passe: true};
        if (!max || !await essai({seul: '0-0'})) return null; // même sans personne : ce n'est pas une fiche
        while (ids.length < 5) {
            let a = 1, z = max;
            while (a < z) { const m = Math.floor((a + z) / 2); if (await essai({...sauf(), seul: `${a}-${m}`})) a = m + 1; else z = m; }
            if (await essai({seul: `${a}-${a}`})) return ids.length ? {fiches: ids, reste: true} : null; // seule, elle passe : la raison est ailleurs
            ids.push(a);
            if (await essai(sauf())) return {fiches: ids};
        }
        return {fiches: ids, reste: true};
    }

    async function rate(ctx, e) {
        const page = !ctx.url, st = {why: e.glock_backup ? 'verrou' : RAISONS[e.why] ? e.why : 'unknown', need: e.need, free: e.free, diag: null, fiches: null, cherche: false};
        const dlg = ouvre(T('L’export n’a pas pu se faire'), {sur: sorte(ctx)}), O_ = O(), 
            // enregistrement coupé : le même fichier est redonné s'il est encore là (un paquet du travail à deux ne se refait pas : ses modifications sont déjà notées « envoyées »)
            refaire = {t: esc(T('↻ Réessayer')), run: () => { const g = O_.dernier(); if (e.why === 'cut' && g?.ctx === ctx && g.d.blob) { dlg.close(); O_.donne(g.d.blob, g.d.nom); } else relance(dlg, ctx); }};
        const ouvert = () => dlg.isConnected && dlg.open, suivi = {n: 0, stop: false, fil: null, dit: null};
        let horloge = 0; dlg.addEventListener('close', () => { clearInterval(horloge); suivi.stop = true; suivi.fil?.abort(); });

        /** la place qui reste, et celle qu'il faut ; pas de chiffre « il en faut » quand la place est revenue depuis (le fichier raté a été retiré) */
        const place = () => { const n = st.need || st.diag?.place?.need || 0, F = [st.diag?.place?.free, st.free].filter(x => x != null), f = F.find(x => x < n) ?? F[0] ?? 0; return {f, n: f < n ? n : 0}; };
        const lignes = () => { // ce que l'app a vérifié
            const d = st.diag, w = st.why, L = [], attend = esc(T('pas encore regardé'));
            if (w === 'verrou') return []; // refusé exprès : il n'y a rien à vérifier
            if (page) return w === 'image' && e.w ? [['ko', T('La taille'), esc(T('{w} × {h} points', {w: num(e.w), h: num(e.h)}))]] : [];
            if (w === 'cut' || w === 'coupe' || w === 'vide') L.push(['ko', T('Le fichier'), esc(w === 'vide' ? T('vide') : T('pas complet'))]);
            L.push(w === 'busy' ? ['ko', T('La base'), esc(T('occupée'))] : w === 'corrupt' ? ['ko', T('La base'), esc(T('abîmée'))] : d?.base ? ['ok', T('La base'), esc(T('en bon état'))] : ['so', T('La base'), attend]);
            const {f, n} = place();
            L.push(w === 'disk' ? ['ko', T('Place sur le disque'), esc(n ? T('{free} libres, il en faut {need}', {free: O_.taille(f), need: O_.taille(n)}) : T('{free} libres', {free: O_.taille(f)}))] : d?.place ? ['ok', T('Place sur le disque'), d.place.free ? esc(T('{free} libres', {free: O_.taille(d.place.free)})) : '✓'] : ['so', T('Place sur le disque'), attend]);
            if (d?.photos && d.photos.found + d.photos.missing) L.push([d.photos.missing ? 'so' : 'ok', T('Les photos'), esc(T('{a} sur {b}', {a: num(d.photos.found), b: num(d.photos.found + d.photos.missing)}))]);
            else if (!d) L.push(['so', T('Les photos'), attend]);
            L.push(w === 'fiche' ? ['ko', T('Les fiches'), st.fiches.map(x => avecNom('{nom} bloque', {}, x.name)).join('<br>') + `<br>${esc(st.reste ? T('peut-être d’autres aussi') : T('les autres passent'))}`]
                : st.cherche ? ['so', T('Les fiches'), `<span data-exd-suivi>${esc(T('Recherche…'))}</span>`] : d?.fiches ? ['ok', T('Les fiches'), esc(num(d.fiches.n))] : ['so', T('Les fiches'), attend]);
            return L;
        };
        const boutons = () => {
            const w = st.why, gros = ctx.action === 'export_full_backup' || ['gedzip', 'gpkg'].includes(ctx.url?.searchParams.get('format')), db = adresse('export_sqlite', {}, ctx);
            const base = fort => ({t: esc(T('⤓ Prendre la copie de la base (.db)')), fort, run: () => relance(dlg, {...ctx, o: {}}, db)});
            const reglage = (texte, tab, id = '', fort = false) => ({t: esc(texte), fort, run: () => { dlg.close(); A().openReglage?.(tab, id); }});
            if (page) return [];
            if (w === 'busy') return [{...refaire, t: esc(T('↻ Réessayer maintenant')), fort: true, run: () => encore()}];
            if (w === 'verrou') return [reglage(T('Faire la sauvegarde protégée'), 'export', 'protected-backup-form', true)];
            if (w === 'corrupt') return [reglage(T('Reprendre la dernière bonne copie'), 'sauvegarde', '', true), refaire];
            if (w === 'disk') return [{...refaire, fort: true}, gros && ctx.action === 'export_full_backup' && !ctx.o.envoi ? {t: esc(`${T('⤓ Exporter sans les photos')} (${O_.taille(st.diag?.base?.bytes || 0)})`), run: () => relance(dlg, {...ctx, o: {}}, db)}
                : gros && !ctx.o.envoi ? {t: esc(T('⤓ Exporter sans les photos')), run: () => relance(dlg, ctx, essayable(ctx))} : null, ['export_full_backup', 'export_sqlite'].includes(ctx.action) ? reglage(T('Choisir un autre disque…'), 'sauvegarde') : null];
            if (w === 'fiche') { const ids = st.fiches.map(x => x.id).join(',');
                return [...st.fiches.map((x, i) => ({t: avecNom('Ouvrir la fiche de {nom}', {}, x.name), fort: !i, run: () => { dlg.close(); A().openPersonById?.(x.id); }})),
                    st.reste ? null : {t: esc(T('⤓ Exporter les autres fiches')), run: () => relance(dlg, ctx, variante(ctx.url, {sauf: ids}))}, refaire]; }
            if (w === 'unknown') return st.cherche ? [{t: esc(T('Passer')), run: () => { suivi.stop = true; suivi.fil?.abort(); }}]
                : [{t: `🐞 ${esc(T('Signaler ce problème'))}`, fort: true, run: () => { const t = copie(); dlg.close(); ext.reportProblem?.open({what: t}); }}, refaire, ctx.action !== 'export_sqlite' && delArbre(ctx) ? base(false) : null];
            return [{...refaire, fort: true}, ['memory', 'time'].includes(w) && ctx.action !== 'export_sqlite' && delArbre(ctx) ? base(false) : null];
        };
        const dessine = () => {
            if (!ouvert()) return;
            const [fort, dit] = RAISONS[st.why]; let plus = dit ? esc(T(dit)) : '', suite = '';
            if (st.why === 'disk') { const {f, n} = place(); plus = n ? esc(T('Il en faut {need}, il en reste {free}.', {need: O_.taille(n), free: O_.taille(f)})) : ''; }
            const bonne = new Date(st.diag?.copie?.time || NaN);
            if (st.why === 'corrupt' && !Number.isNaN(bonne.getTime())) plus += ` ${esc(T('La dernière bonne copie date du {date}.', {date: bonne.toLocaleDateString(globalThis.LCNDA_I18N?.intlLocale?.() || 'fr-FR', {dateStyle: 'long'})}))}`;
            if (st.why === 'image') { const [w, h] = e.w ? plusGrande(e.w, e.h) : []; plus = esc(`${w ? `${T('Au plus : {w} × {h} points.', {w: num(w), h: num(h)})} ` : ''}${T('Prends une taille plus petite, ou un PDF en plusieurs pages.')}`); }
            if (st.why === 'unknown' && !st.cherche && delArbre(ctx)) plus += ` ${esc(T('En attendant, la copie de la base contient tout.'))}`;
            if (st.why === 'busy') suite = `<p class="exd-note" data-exd-encore></p>`;
            const tete = st.why === 'unknown' && st.cherche ? avis('info', esc(T('L’app cherche la raison…')), esc(T('Elle refait l’export pour de faux, avec une partie des fiches.'))) : avis('error', esc(T(fort)), plus);
            const calme = `${T('Ton carnet n’a pas bougé : rien n’est perdu.')}${page || ['cut', 'message'].includes(st.why) ? '' : ` ${T('Aucun fichier à moitié fait n’a été gardé.')}`}`;
            pose(dlg, `${tete}<p class="exd-calme">${esc(calme)}</p>${controles(lignes())}`, boutons(), suite);
        };
        const copie = () => {
            const d = st.diag, p = d?.place, f = d?.fiches, dit = st.why === 'busy' ? 'occupée' : st.why === 'corrupt' ? 'une partie ne se lit plus' : d?.base ? 'en bon état' : 'pas regardée';
            const message = window.LCNDA_JOURNAL?.scrub && st.why === 'unknown' && e.message ? window.LCNDA_JOURNAL.scrub(e.message) : '';
            return texteCopie(ctx, RAISONS[st.why][2], page ? [st.why === 'image' && e.w ? `Taille : ${e.w} × ${e.h} points` : ''] : [
                p || st.need ? `Place : ${octetsFr(p?.free ?? st.free ?? 0)} libres, ${octetsFr(st.need || p?.need || 0)} nécessaires` : '',
                `Base : ${dit}${f ? ` · ${f.n} fiche${f.n > 1 ? 's' : ''}` : ''}${d?.photos ? ` · ${d.photos.found} photo${d.photos.found > 1 ? 's' : ''}${d.photos.missing ? ` (${d.photos.missing} introuvable${d.photos.missing > 1 ? 's' : ''})` : ''}` : ''}`,
                st.fiches ? `Fiches qui bloquent : ${st.fiches.length}` : '', message ? `Message : ${message}` : '', e.status ? `Réponse : ${e.status}` : '']);
        };

        /* base occupée : l'app réessaie toute seule, sans fermer la fenêtre */
        let essaie = false;
        const encore = async () => {
            if (essaie || !ouvert()) return; essaie = true; clearInterval(horloge);
            const z = dlg.querySelector('[data-exd-encore]'); if (z) z.textContent = T('Nouvel essai…');
            try { await ext.exporte(ctx.url.href, {...ctx.o, silence: true}); if (ouvert()) dlg.close(); }
            catch (x) { essaie = false; if (!ouvert()) return; if (x.why === 'busy') compteARebours(); else { dlg.close(); if (!await O().rate(ctx, x)) A().toast?.(x.message, 'error'); } }
        };
        const compteARebours = () => { let n = 10; const z = () => dlg.querySelector('[data-exd-encore]'), dit = () => { if (z()) z().textContent = T('L’app réessaie toute seule dans {n} s.', {n}); }; dit(); clearInterval(horloge); horloge = setInterval(() => { if (--n <= 0) encore(); else dit(); }, 1000); };

        pied(dlg, copie); dessine();
        if (page || st.why === 'verrou') return dlg;
        (async () => {
            if (st.why === 'busy') { compteARebours(); return; }
            try { st.diag = await lis(adresse('export_diag', {quoi: ctx.action, format: ctx.url.searchParams.get('format') || ''}, ctx)); } catch (x) { if (x.why === 'busy' && st.why === 'unknown') { st.why = 'busy'; dessine(); compteARebours(); return; } }
            if (!ouvert()) return;
            const d = st.diag; // ce que l'app vient de voir dit mieux la raison que l'erreur elle-même
            if (d?.base && !d.base.ok) st.why = d.base.why === 'busy' ? 'busy' : 'corrupt';
            else if (d?.place && !d.place.ok && ['unknown', 'cut', 'time'].includes(st.why)) st.why = 'disk';
            const u = st.why === 'unknown' && d?.fiches ? essayable(ctx) : null;
            if (!u) { dessine(); if (st.why === 'busy') compteARebours(); return; }
            st.cherche = true; suivi.fil = new AbortController(); suivi.dit = () => { const z = dlg.querySelector('[data-exd-suivi]'); if (z) z.textContent = T('{n} essais', {n: num(suivi.n)}); };
            dessine();
            let r = null; try { r = await cherche(u, d.fiches.max, suivi); } catch (x) { if (x.why === 'busy' || x.why === 'disk') { st.why = x.why; st.need = x.need; st.free = x.free; } }
            if (!ouvert()) return;
            st.cherche = false;
            if (r?.passe) { relance(dlg, ctx); return; } // cette fois, tout passe : le fichier est donné
            if (r?.fiches) {
                st.fiches = await Promise.all(r.fiches.map(id => lis(adresse('export_diag', {fiche: id}, ctx)).catch(() => ({id, name: T('Fiche sans nom')})))); st.reste = !!r.reste; st.why = 'fiche';
                if (!ouvert()) return;
            }
            dessine(); if (st.why === 'busy') compteARebours();
        })();
        return dlg;
    }

    /* ═════ 2. Il manque des photos dans le fichier ═════ */
    async function manque(ctx, d) {
        const dlg = ouvre(T('Il manque {quoi} dans ton fichier', {quoi: compte(d.manque, 'photo', 'photos')}), {sur: sorte(ctx)}), total = (d.bilan?.compte?.media ?? 0) || 0;
        let L = [], n = d.manque;
        const dessine = attend => {
            const vus = Math.max(0, n - L.length);
            pose(dlg, `${avis('warn', esc(T('Le fichier est bon et il s’ouvre.')), esc(T('Mais ces photos n’ont pas pu être mises dedans : elles ne sont plus dans le dossier des photos, ou elles sont vides.')))}
<h4>${esc(T('Lesquelles'))}</h4>${attend ? (window.LCNDA_UI?.spinner?.(T('Recherche…')) || '') : L.length ? `<ul class="exd-ph">${L.map(p => `<li><i aria-hidden="true">?</i><span><b data-i18n-off>${esc(p.title || p.person?.name || '')}</b>${!p.title && !p.person?.name ? esc(T('Photo sans titre')) : ''}<small>${esc(p.why === 'vide' ? T('L’image est vide (0 octet).') : T('L’image n’est plus dans le dossier des photos.'))}</small></span>${p.person ? `<button type="button" class="button small secondary" data-exd-p="${Number(p.person.id)}">${esc(T('Ouvrir la fiche'))}</button>` : ''}</li>`).join('')}</ul>${vus ? `<p class="muted">${esc(T('… et {n} de plus.', {n: num(vus)}))}</p>` : ''}` : `<p class="muted">${esc(T('Aucune photo introuvable maintenant.'))}</p>`}`,
                [{t: esc(T('↻ Refaire l’export')), fort: true, run: () => relance(dlg, ctx)}, {t: esc(T('✓ Garder ce fichier')), run: () => dlg.close()}]);
        };
        pied(dlg, () => texteCopie(ctx, `fichier prêt, ${n} photo${n > 1 ? 's' : ''} en moins`, [total ? `Photos dans la base : ${total}` : '', L.length ? `Absentes : ${L.filter(p => p.why !== 'vide').length} · vides : ${L.filter(p => p.why === 'vide').length}` : '']));
        dessine(true);
        try { const j = await lis(adresse('export_diag', {photos: '1', ids: (d.bilan?.missing_ids || []).join(',')}, ctx)); L = j.photos?.list || []; } catch (_) {}
        if (dlg.open) dessine(false);
        return dlg;
    }

    /* ═════ 3. Le fichier est bon ═════ */
    const NOMS = {persons: 'Personnes', families: 'Familles', events: 'Événements', media: 'Médias', notes: 'Notes', sources: 'Sources', places: 'Lieux', changes: 'Journal', items: 'Éléments', files: 'Fichiers'};
    const enregistre = (texte, nom) => O().donne(new Blob([`\uFEFF${texte}`], {type: 'text/plain;charset=utf-8'}), nom);
    const tableau = R => `<div class="exd-tab"><table><thead><tr><th scope="col">${esc(T('Sorte'))}</th><th scope="col">${esc(T('Dans LCNDA'))}</th><th scope="col">${esc(T('Dans le fichier'))}</th><th scope="col"><span class="sr-only">${esc(T('Résultat'))}</span></th></tr></thead><tbody>${R.map(r => `<tr${r.ok === false ? ' class="ko"' : ''}><th scope="row">${esc(r.nom)}</th><td>${r.base === undefined ? '–' : esc(num(r.base))}</td><td>${esc(num(r.fichier))}</td><td><span aria-label="${esc(r.ok === false ? T('écart') : T('identique'))}">${r.ok === false ? '✗' : r.base === undefined ? '' : '✓'}</span></td></tr>`).join('')}</tbody></table></div>`;

    async function verifie(ctx, d) {
        const dlg = ouvre(T('Vérifier ce fichier'), {sur: sorte(ctx, T, d.nom), signale: false, pied: `<button type="button" class="button secondary" data-exd-txt hidden>⤓ ${esc(T('Télécharger le rapport (.txt)'))}</button>`});
        const dit = (h, b) => { if (dlg.open) pose(dlg, h, b); };
        dit(window.LCNDA_UI?.spinner?.(T('Lecture du fichier…')) || esc(T('Lecture du fichier…')));
        let R = [], ged = null, lu = d.lu, texteServeur = '';
        if (!lu && d.blob) lu = await O().relit(d.blob, d.nom, d.table);
        try {
            if (d.bilan) R = V() ? V().comparer(d.bilan.compte, d.bilan.lu) : [];
            else if (['export_csv', 'export_csv_global', 'export_json'].includes(ctx.action)) R = V().comparer((await lis(variante(ctx.url, {compte: '1'}))).compte, lu?.compte);
            else if (ctx.action === 'export_gedcom' && lu) {
                ged = await lis(variante(ctx.url, {action: 'gedcom_rapport_export'})); texteServeur = ged.text || '';
                R = (ged.rows || []).filter(r => r.base || r.file).map(r => { const mien = {person: 'persons', persons: 'persons', individu: 'persons', family: 'families', families: 'families', source: 'sources', sources: 'sources'}[r.kind], f = mien ? lu.compte[mien] : r.file; return {nom: r.label, base: r.written, fichier: f, ok: r.ok && f === r.file, cote: r.base > r.written}; });
            }
        } catch (_) { R = []; }
        if (!dlg.open) return dlg;
        if (!R.length && lu) { const k = d.attendu !== undefined ? ['persons', 'sources', 'items'].find(x => lu.compte[x] !== undefined) : null;
            R = Object.entries(lu.compte || {}).filter(([, n]) => n !== undefined).map(([x, n]) => ({cle: x, fichier: n, ...(x === k ? {base: d.attendu, ok: n === d.attendu} : {})})); }
        R = R.map(r => ({nom: T(NOMS[r.cle] || r.nom), ...r, ...(r.cle ? {nom: T(NOMS[r.cle])} : {})}));
        const mal = lu?.ok === false ? lu.pourquoi : '', ecarts = R.filter(r => r.ok === false).length, ok = !mal && !ecarts, connu = !!(lu || d.bilan), compare = R.some(r => r.base !== undefined);
        titre(dlg, ok ? (connu && (R.length || lu?.ok) ? T('Le fichier est bon') : T('Vérifier ce fichier')) : T('Le fichier n’est pas bon'));
        const entete = mal ? avis('error', esc(T(RAISONS[mal]?.[0] || RAISONS.abime[0])), esc(T(RAISONS[mal]?.[1] || RAISONS.abime[1])))
            : ecarts ? avis('warn', esc(T('Il manque quelque chose dans le fichier.')), esc(T('Les nombres ne sont pas les mêmes : regarde les lignes marquées ✗.')))
                : connu && compare ? avis('ok', esc(T('Tout y est.')), esc(T('L’app a rouvert le fichier et compté ce qu’il y a dedans.')))
                    : connu && lu?.ok ? avis('ok', esc(T('Le fichier est complet.')), esc(T('L’app l’a rouvert et lu jusqu’à la fin.')))
                    : connu ? avis('info', esc(T('Il n’est pas vide.')), esc(T('L’app ne sait pas compter ce qu’il y a dans cette sorte de fichier.')))
                    : avis('info', esc(T('Ce fichier est trop gros pour être relu ici.')), '');
        const cache = R.some(r => r.cote) || ['privacy', 'share'].some(k => ctx.url?.searchParams.get(k) === '1') || ctx.url?.searchParams.get('include_living') === '0';
        const perdu = (cache && R.length ? `<p class="exd-note">${esc(T('Ce que tes réglages laissent de côté n’est pas compté.'))}</p>` : '') + (ged?.lost?.length ? `<p class="exd-note">${esc(T('Certaines choses ne vont jamais dans un GEDCOM : le détail est dans le rapport.'))}</p>` : '');
        dit(`${entete}<p class="exd-calme"><b data-i18n-off>${esc(d.nom)}</b> · ${esc(O().taille(d.octets))}</p>${R.length ? tableau(R) : ''}${perdu}`, ok ? [] : [{t: esc(T('↻ Refaire l’export')), fort: true, run: () => relance(dlg, ctx)}]);
        const b = dlg.querySelector('[data-exd-txt]');
        if (b && (R.length || lu)) { b.hidden = false; b.addEventListener('click', () => enregistre(texteServeur || [`LCNDA · ${T('Vérification')}`, `${T('Fichier')} : ${d.nom} (${O().taille(d.octets)})`, '', ok ? (compare ? T('Tout y est.') : lu?.ok ? T('Le fichier est complet.') : T('Il n’est pas vide.')) : T('Le fichier n’est pas bon'), '',
            ...R.map(r => `${r.ok === false ? '✗' : '✓'} ${r.nom} : ${r.base === undefined ? '' : `${T('Dans LCNDA')} ${num(r.base)} · `}${T('Dans le fichier')} ${num(r.fichier)}`)].join('\r\n'), `verification-${String(d.nom).replace(/\.[a-z0-9]+$/i, '')}.txt`)); }
        return dlg;
    }

    /* ═════ 4. Pourquoi mon fichier est refusé ailleurs ═════ */
    /** la raison la plus probable, dans l'ordre : [clé, phrase forte, phrase, bouton proposé] */
    function refuse(lu, ou) {
        const c = lu.compte || {}, arbre = ['ged', 'gdz'].includes(lu.sorte);
        if (lu.ok === false) return [lu.pourquoi, RAISONS[lu.pourquoi]?.[0] || RAISONS.abime[0], RAISONS[lu.pourquoi]?.[1] || RAISONS.coupe[1], '551'];
        if (!arbre) return ['sorte', 'Ce fichier n’est pas un arbre GEDCOM.', 'Les logiciels et les sites de généalogie lisent le GEDCOM (.ged).', '551'];
        if (!c.persons) return ['personne', 'Il n’y a personne dans ce fichier.', 'Regarde les cases cochées avant l’export.', ''];
        if (lu.sorte === 'gdz') return ['paquet', 'Ton fichier est un paquet : l’arbre et les photos ensemble.', 'Beaucoup de logiciels et de sites veulent l’arbre tout seul (.ged).', '551'];
        if (/^7/.test(lu.version)) return ['version', 'C’est sans doute la version.', 'Ton fichier est un GEDCOM 7.0. Certains logiciels et sites ne lisent que le 5.5.1.', '551'];
        if (lu.accents !== 'utf-8') return ['accents', 'Ce sont sans doute les accents.', 'Ils ne sont pas écrits en UTF-8, la façon que tout le monde lit.', '551'];
        if (lu.longues) return ['longues', 'Des lignes sont trop longues.', 'Le GEDCOM 5.5.1 en accepte 255 signes au plus.', '551'];
        if (lu.propres && ou !== 'autre') return ['propres', 'Ton fichier contient des choses que ce site ne connaît pas.', 'L’app sait faire un fichier préparé pour lui.', 'site'];
        if (lu.propres) return ['propres', 'Ce sont peut-être des lignes que l’autre logiciel ne connaît pas.', 'Elles gardent ce que le GEDCOM ne sait pas dire (étiquettes, animaux…). C’est permis, mais certains logiciels s’arrêtent dessus.', 'propres'];
        return ['', 'L’app n’a rien trouvé d’anormal.', 'Lis bien le message de l’autre logiciel : il dit souvent quelle ligne le gêne.', ''];
    }
    function ailleurs(form = document.getElementById('gedcom-export-form')) {
        const der = O().dernier(), a = der?.d?.blob && /\.(?:ged|gdz|gramps|csv|json|zip)$/i.test(der.d.nom) ? {nom: der.d.nom, blob: der.d.blob, lu: der.d.lu} : null;
        const dlg = ouvre(T('Pourquoi mon fichier est refusé ailleurs'), {sur: T('fichier déjà fait')}), st = {f: a, ou: 'geneanet', lu: null, r: null};
        pose(dlg, `<div class="exd-lig"><label>${esc(T('Quel fichier ?'))}<select data-exd-f>${a ? `<option value="der">${esc(T('Mon dernier export : {nom}', {nom: a.nom}))}</option>` : `<option value="">${esc(T('Aucun pour l’instant'))}</option>`}<option value="autre">${esc(T('Choisir un fichier…'))}</option></select></label>
<label>${esc(T('Refusé par qui ?'))}<select data-exd-ou><option value="geneanet" data-i18n-off>Geneanet</option><option value="ancestry" data-i18n-off>Ancestry</option><option value="autre">${esc(T('Un autre logiciel ou site'))}</option></select></label></div>
<input type="file" data-exd-choix hidden accept=".ged,.gdz,.zip,.gramps,.csv,.json,.txt"><div data-exd-r></div>`);
        const z = dlg.querySelector('[data-exd-r]'), choix = dlg.querySelector('[data-exd-choix]'), sel = dlg.querySelector('[data-exd-f]');
        const refais = q => { dlg.close(); if (form?.isConnected && form.elements.gedcom_version) { form.elements.gedcom_version.value = '5.5.1'; if (q === 'propres') form.dataset.sansExt = '1'; form.requestSubmit(); delete form.dataset.sansExt; return; }
            ext.exporteLance(adresse('export_gedcom', {gedcom_version: '5.5.1', ...(q === 'propres' ? {ext_tags: '0'} : {})}).href); };
        const montre = async () => {
            if (!st.f) { z.innerHTML = `<div class="exd-act"><button type="button" class="button" data-exd-ouvre>${esc(T('Choisir un fichier…'))}</button></div>`; z.querySelector('button').addEventListener('click', () => choix.click()); return; }
            const f = st.f; z.innerHTML = window.LCNDA_UI?.spinner?.(T('Lecture du fichier…')) || '';
            const lu = f.lu || await O().relit(f.blob, f.nom); if (!dlg.open || st.f !== f) return; f.lu = st.lu = lu;
            if (!lu) { z.innerHTML = avis('error', esc(T('Le fichier ne s’ouvre pas.'))); return; }
            const [k, fort, dit, quoi] = st.r = refuse(lu, st.ou), arbre = ['ged', 'gdz'].includes(lu.sorte), L = [];
            L.push([lu.ok === false ? 'ko' : 'ok', T('Le fichier'), esc(lu.ok === false ? (lu.pourquoi === 'vide' ? T('vide') : T('pas complet')) : T('complet, du début à la fin'))]);
            if (arbre) {
                L.push([k === 'version' ? 'ko' : 'ok', T('La version du fichier'), esc(k === 'version' ? T('7.0 : trop récente pour certains') : lu.version || T('inconnue'))]);
                L.push([lu.accents === 'utf-8' ? 'ok' : 'ko', T('Les accents'), esc(lu.accents === 'utf-8' ? T('bien écrits (UTF-8)') : T('pas en UTF-8'))]);
                L.push([lu.compte.persons ? 'ok' : 'ko', T('Les personnes'), esc(T('{n} dans le fichier', {n: num(lu.compte.persons)}))]);
                if (lu.longues) L.push(['ko', T('Les lignes trop longues'), esc(num(lu.longues))]);
                if (k === 'propres') L.push(['ko', T('Les lignes propres à un logiciel'), esc(num(lu.propres))]);
            }
            const site = st.ou === 'ancestry' ? {t: `🌐 ${esc(T('Préparer pour Ancestry…'))}`, run: () => { dlg.close(); A().openReglage?.('arbres_en_ligne', ''); }} : {t: `🌐 ${esc(T('Préparer pour Geneanet…'))}`, run: () => { dlg.close(); ext.openExportFormat?.('geneanet'); }};
            const B = [quoi === '551' || quoi === 'propres' ? {t: esc(quoi === 'propres' ? T('⤓ Refaire le fichier sans elles') : T('⤓ Refaire le fichier en 5.5.1')), fort: true, run: () => refais(quoi)} : null, st.ou !== 'autre' ? {...site, fort: quoi === 'site'} : null].filter(Boolean);
            z.innerHTML = `${avis(k ? (lu.ok === false ? 'error' : 'warn') : 'ok', esc(T(fort)), esc(T(dit)))}${controles(L)}${B.length ? `<h4>${esc(T('Ce que tu peux faire'))}</h4><div class="exd-act">${B.map((b, i) => `<button type="button" class="button${b.fort ? '' : ' secondary'}" data-exd-c="${i}">${b.t}</button>`).join('')}</div>` : ''}`;
            z.querySelectorAll('[data-exd-c]').forEach(b => b.addEventListener('click', () => B[b.dataset.exdC].run()));
        };
        sel.addEventListener('change', () => { if (sel.value === 'autre') { choix.value = ''; choix.click(); } else { st.f = a; montre(); } });
        choix.addEventListener('change', () => { const f = choix.files[0]; if (!f) return; st.f = {nom: f.name, blob: f, lu: null}; let o = sel.querySelector('[value="choisi"]'); if (!o) { o = new Option('', 'choisi'); o.dataset.i18nOff = ''; sel.prepend(o); } o.textContent = f.name; sel.value = 'choisi'; montre(); });
        dlg.querySelector('[data-exd-ou]').addEventListener('change', e => { st.ou = e.target.value; montre(); });
        pied(dlg, () => { const l = st.lu || {}; return [`LCNDA · ${window.lcnda ? 'app de bureau' : 'navigateur'}`, `Fichier refusé par : ${{geneanet: 'Geneanet', ancestry: 'Ancestry'}[st.ou] || 'un autre logiciel ou site'}`, st.r ? `Résultat : ${st.r[1]}` : 'Résultat : aucun fichier regardé',
            st.lu ? `Fichier : ${l.sorte || 'inconnu'}${l.version ? ` ${l.version}` : ''} · ${l.ok === false ? 'incomplet' : 'complet'} · accents ${l.accents || '?'} · ${l.compte?.persons ?? 0} fiches · ${l.longues || 0} lignes trop longues · ${l.propres || 0} balises propres` : ''].filter(Boolean).join('\n'); });
        montre();
        return dlg;
    }

    ext.exportFenetre = {rate, manque, verifie, ailleurs, refuse, cherche, essayable};
})();
