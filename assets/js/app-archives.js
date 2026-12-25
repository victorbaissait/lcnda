/**
 * LCNDA — 🗜 Compresser en archive (ZIP, 7z, TAR…) et 📂 ouvrir les archives reçues : l'ÉCRAN (maquette docs/design/compresser-archives.html).
 * Moteur : assets/js/app-archives-engine.js (LCNDA_ARCHIVER) ; le ZIP passe toujours par le fabricant commun LCNDA_SHEET.makeZip.
 * Serveur : api.php?action=arch_items (lib/archives.php) dit quoi mettre dedans et ce qui reste de côté pour partager ;
 * « 📂 Garder dans mes documents » et « ⤒ Importer les fichiers cochés » passent par lot_begin / lot_item (lib/lots.php, ↶ Annuler).
 *
 * Où : le menu de l'app (clic droit, ou ⋯) sur une fiche, un panier, un album, une enquête, un tableau, une source ; la barre
 *   « ☑ Cocher » de Documents et ce que montre sa liste (filtre) ; 🧰 Petits outils (« 🗜 Compresser des fichiers », « 📂 Ouvrir une
 *   archive ») ; le Convertisseur peut appeler ext.archiver.open(files) et ext.archiver.compressFiles(files).
 * La fenêtre : ce qu'on met dedans, « C'est pour : 📤 Partager / 👤 Moi » (Partager : sans 🔒 confidentiel ni personne vivante, le nombre
 *   laissé de côté et « Voir lesquels »), le format (mode simple : ZIP, 7z, TAR.GZ, TAR.XZ, TAR.ZST, ISO ; les autres dans
 *   « ⚙️ Réglages avancés », fermés au départ), 🔑 mot de passe (jamais enregistré ; 🖨 petite carte), ✂️ découper en parties, avant →
 *   après (environ), la barre d'avancement avec ⏸ Pause et Arrêter, puis ⤓ Télécharger ou 📂 Garder dans mes documents.
 *   Chaque format et chaque réglage : une ligne « ✓ avantage · ✗ inconvénient ».
 * Consultation (kiosque) et invités : pas de « Compresser ». Rien n'est envoyé en ligne.
 * Réglages retenus (jamais le mot de passe) : localStorage « genealogie-archives ».
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, AR = () => window.LCNDA_ARCHIVER, SH = () => window.LCNDA_SHEET;
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : console.info(m));
    const kiosk = () => !!(document.body?.classList.contains('is-kiosk') || window.LCNDA_GUEST);
    const KEY = 'genealogie-archives';
    const prefs = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    const setPrefs = o => { try { localStorage.setItem(KEY, JSON.stringify({...prefs(), ...o})); } catch (_) {} };
    const nf = n => Number(n || 0).toLocaleString('fr-FR');
    const plural = (n, w, pl) => (A().plural ? A().plural(n, w, pl) : `${nf(n)} ${n > 1 ? (pl || w + 's') : w}`);
    const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
    const SCOPE_LABEL = {person: '👤 la fiche', basket: '🧺 le panier', album: '📒 l’album', investigation: '🔎 l’enquête', board: '🧩 le tableau', source: '📚 la source', media: '🖼 les documents', files: '📁 les fichiers'};
    const KINDS = [['image', '🖼', 'Photos'], ['video', '🎬', 'Vidéos'], ['audio', '🎧', 'Sons'], ['document', '📄', 'Documents'], ['source', '📚', 'Sources (texte)'], ['note', '📝', 'Notes du panier']];
    const OPT_LINES = {
        purposeShare: '✓ sans 🔒 confidentiel ni personne vivante : prêt à envoyer · ✗ certaines choses restent de côté',
        purposeMe: '✓ tout, comme une sauvegarde · ✗ à ne pas envoyer tel quel',
        password: '✓ personne ne l’ouvre sans lui (AES-256) · ✗ s’il est perdu, l’archive est perdue',
        encNames: '✓ on ne voit même pas la liste des fichiers sans le mot de passe · ✗ 7z seulement',
        lighten: '✓ photos bien plus légères (2 000 px, JPEG) · ✗ un peu moins nettes ; les vidéos restent telles quelles',
        dates: '✓ chaque fichier garde sa date · ✗ rien',
        gps: '✓ ni l’endroit (GPS) ni l’auteur ne partent avec les photos · ✗ ces infos sont perdues dans l’archive',
        test: '✓ on rouvre l’archive et on compare chaque fichier · ✗ un peu plus long',
        summary: '✓ dit qui, quoi, quand, et comment rouvrir les parties · ✗ un petit fichier de plus',
        fiche: '✓ la fiche lisible dans n’importe quel navigateur (s’imprime en PDF) · ✗ rien',
        gedcom: '✓ la personne pour un autre logiciel de généalogie · ✗ rien',
        layout: {kind: '✓ un dossier par sorte, facile à parcourir · ✗ rien', person: '✓ un dossier par personne · ✗ un document à plusieurs personnes n’est rangé qu’une fois', year: '✓ un dossier par année · ✗ « Sans date » pour le reste', flat: '✓ tout au même endroit · ✗ en vrac s’il y en a beaucoup'},
        naming: {title: '✓ le titre lisible donné dans l’appli · ✗ rien', orig: '✓ le nom du fichier gardé par l’appli · ✗ souvent illisible', date: '✓ triés par année dans l’explorateur · ✗ noms plus longs'},
    };

    /* ═════════ Où sommes-nous ? (le menu de l'app) ═════════ */
    const num = v => Number(v) || 0;
    const titleNear = el => (el?.closest('tr, li, article, [class*="-row"], [class*="-card"], [class*="-item"]')?.querySelector('.table-link, h3, h4, strong, b')?.textContent || el?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    function scopeAt(t) {
        if (!(t instanceof Element)) return null;
        let el;
        if ((el = t.closest('.cx-panel'))) { const id = num(el.querySelector('[data-cx-bsel]')?.value) || num((() => { try { return JSON.parse(localStorage.getItem('genealogie-connexions-panier') || '0'); } catch (_) { return 0; } })()); return id ? {kind: 'basket', id, title: T('Panier')} : null; }
        if ((el = t.closest('[data-alb-card], [data-alb-open], [data-alb-id]'))) { const id = num(el.dataset.albCard || el.dataset.albOpen || el.dataset.albId); if (id) return {kind: 'album', id, title: titleNear(el)}; }
        if ((el = t.closest('[data-open-investigation]'))) { const id = num(el.dataset.openInvestigation); if (id) return {kind: 'investigation', id, title: titleNear(el)}; }
        if ((el = t.closest('[data-edit-source]'))) { const id = num(el.dataset.editSource); if (id) return {kind: 'source', id, title: titleNear(el)}; }
        if ((el = t.closest('[data-open-person], [data-open-dashboard-person]'))) { const id = num(el.dataset.openPerson || el.dataset.openDashboardPerson); if (id) return {kind: 'person', id, title: titleNear(el)}; }
        const st = A().state || {};
        if (st.module === 'documents' && t.closest('[data-ong-list], #workspace')) { const ids = ext.onglets?.documents?.visibleIds?.() || []; if (ids.length) return {kind: 'media', ids, title: T('Ce que montre la liste ({n})', {n: nf(ids.length)})}; }
        if (!t.closest('#workspace')) return null;
        if (st.module === 'personnes' && st.currentPersonId) return {kind: 'person', id: num(st.currentPersonId), title: (document.querySelector('#workspace .page-header h1, #workspace h1')?.textContent || '').trim().slice(0, 60)};
        if (st.currentBoardId) return {kind: 'board', id: num(st.currentBoardId), title: T('Tableau', {ctx: 'enquete'})};
        if (st.currentInvestigationId) return {kind: 'investigation', id: num(st.currentInvestigationId), title: T('Enquête')};
        return null;
    }
    function ctxArchive(e) {
        if (kiosk() || !AR()) return [];
        const sc = scopeAt(e.target); if (!sc) return [];
        return [{icon: '🗜', label: T('Compresser…'), help: `${T(SCOPE_LABEL[sc.kind])}${sc.title ? ' · ' + sc.title : ''}`, run: () => compress(sc)}];
    }
    ctxArchive._archives = true;
    const addCtx = () => { const U = window.LCNDA_UI; if (!U) return false; if (!(U.ctxExtras || []).some(f => f._archives)) (U.ctxExtras = U.ctxExtras || []).push(ctxArchive); return true; };
    if (!addCtx()) document.addEventListener('DOMContentLoaded', addCtx, {once: true});

    /* ═════════ La fenêtre « 🗜 Compresser » ═════════ */
    /** sc : {kind: person|basket|album|investigation|board|source|media|files, id?, ids?, files?, title?} */
    async function compress(sc) {
        if (sc && !sc.kind && sc.files) return compressFiles(sc.files); // ext.archiver.compress({files}) : des fichiers de l'ordinateur (👁 Regarder un fichier, Convertisseur)
        if (kiosk()) return toast(T('Mode consultation : pas de « Compresser ».'), 'error');
        if (!AR()) return toast(T('L’outil d’archives n’est pas chargé.'), 'error');
        let data;
        if (sc.kind === 'files') data = {title: sc.title || T('Fichiers'), items: [...sc.files].map((f, i) => ({id: i + 1, title: f.name, name: f.name, filename: f.name, size: f.size, kind: /^image\//.test(f.type) ? 'image' : /^video\//.test(f.type) ? 'video' : /^audio\//.test(f.type) ? 'audio' : 'document', file: f, blocked: 0, date: '', persons: []})), texts: []};
        else {
            try { data = await A().api('arch_items', {scope: sc.kind, id: sc.id || 0, ...(sc.ids ? {ids: sc.ids.join(',')} : {})}); }
            catch (e) { return toast(e.message, 'error'); }
        }
        openWindow(sc, data);
    }

    function openWindow(sc, data) {
        const P = prefs(), R = AR(), local = sc.kind === 'files';
        const items = (data.items || []).filter(it => !it.missing || local), texts = data.texts || [];
        const counts = Object.fromEntries(KINDS.map(([k]) => [k, k === 'source' || k === 'note' ? texts.filter(x => x.kind === k).length : items.filter(x => x.kind === k).length]));
        const st = {purpose: local ? 'me' : (P.purpose === 'me' ? 'me' : 'share'), format: R.FMT[P.format]?.create ? P.format : 'zip', level: P.level || 'normal', split: P.split || 'none', custom: P.custom || 100,
            layout: P.layout || 'kind', naming: P.naming || 'title', dates: P.dates !== false, gps: P.gps !== false, test: !!P.test, lighten: !!P.lighten, encNames: !!P.encNames,
            on: Object.fromEntries(KINDS.map(([k]) => [k, counts[k] > 0])), fiche: sc.kind === 'person' && P.fiche !== false, gedcom: sc.kind === 'person' && !!P.gedcom, summary: P.summary !== false};
        const title = data.title || sc.title || T('Archive');
        const chip = (attr, val, on, label, line, extra = '') => `<button type="button" class="arv-chip${on ? ' is-on' : ''}" ${attr}="${esc(val)}" aria-pressed="${on}" title="${esc(T(line || ''))}"${extra}>${label}</button>`;
        const fmtChip = f => chip('data-ar-fmt', f.id, st.format === f.id, `<b>${esc(f.label)}</b>`, f.line);
        const body = `<div class="arv-dlg">
            <section class="arv-sec"><h3>${esc(T('Ce qu’on met dedans'))}</h3><div class="arv-chips" data-ar-kinds>${KINDS.filter(([k]) => counts[k]).map(([k, ic, lab]) => `<label class="arv-chip arv-chk${st.on[k] ? ' is-on' : ''}"><input type="checkbox" data-ar-kind="${k}"${st.on[k] ? ' checked' : ''}> ${ic} ${esc(T(lab))} (${nf(counts[k])})</label>`).join('')}
                ${sc.kind === 'person' ? `<label class="arv-chip arv-chk${st.fiche ? ' is-on' : ''}" title="${esc(T(OPT_LINES.fiche))}"><input type="checkbox" data-ar-opt="fiche"${st.fiche ? ' checked' : ''}> 📝 ${esc(T('La fiche (page web, s’imprime en PDF)'))}</label><label class="arv-chip arv-chk${st.gedcom ? ' is-on' : ''}" title="${esc(T(OPT_LINES.gedcom))}"><input type="checkbox" data-ar-opt="gedcom"${st.gedcom ? ' checked' : ''}> 🌳 ${esc(T('Un GEDCOM de la personne'))}</label>` : ''}
                <label class="arv-chip arv-chk${st.summary ? ' is-on' : ''}" title="${esc(T(OPT_LINES.summary))}"><input type="checkbox" data-ar-opt="summary"${st.summary ? ' checked' : ''}> 📋 ${esc(T('Un sommaire (qui, quoi, quand)'))}</label></div>
                ${!items.length && !texts.length ? `<p class="arv-note">${esc(T('Rien à mettre dans l’archive ici (aucun fichier).'))}</p>` : ''}</section>
            ${local ? '' : `<section class="arv-sec"><h3>${esc(T('C’est pour'))}</h3><div class="segmented arv-seg" role="group">${['share', 'me'].map(p => `<button type="button" data-ar-purpose="${p}"${st.purpose === p ? ' class="is-active"' : ''} aria-pressed="${st.purpose === p}">${p === 'share' ? '📤 ' + esc(T('Partager')) : '👤 ' + esc(T('Moi (tout garder)'))}</button>`).join('')}</div><p class="arv-line" data-ar-purpose-line></p><div data-ar-left></div></section>`}
            <section class="arv-sec"><h3>${esc(T('Format'))}</h3><div class="arv-chips" data-ar-fmts>${R.FORMATS.filter(f => f.simple).map(fmtChip).join('')}</div><p class="arv-line" data-ar-fmt-line></p></section>
            <section class="arv-sec arv-grid">
                <label class="arv-f"><span>🔑 ${esc(T('Mot de passe'))}</span><span class="arv-pw"><input type="password" data-ar-pw autocomplete="new-password" spellcheck="false" aria-describedby="ar-pw-line"><button type="button" class="icon-button" data-ar-pwshow aria-label="${esc(T('Montrer le mot de passe'))}" title="${esc(T('Montrer le mot de passe'))}">👁</button></span></label>
                <p class="arv-line" id="ar-pw-line" data-ar-pw-line></p>
                <label class="arv-f"><span>✂️ ${esc(T('Découper en parties'))}</span><select data-ar-split>${R.SPLITS.map(s => `<option value="${s.id}"${st.split === s.id ? ' selected' : ''}>${esc(T(s.label))}</option>`).join('')}</select></label>
                <label class="arv-f" data-ar-custom-wrap hidden><span>${esc(T('Taille d’une partie (Mo)'))}</span><input type="number" min="1" max="100000" step="1" data-ar-custom value="${esc(st.custom)}"></label>
                <p class="arv-line" data-ar-split-line></p>
            </section>
            <div class="arv-ba" data-ar-ba aria-live="polite"></div>
            <p class="arv-note" data-ar-packed hidden>${esc(T('Les photos et vidéos sont déjà compressées : l’archive les réunit surtout en un seul fichier. Pour gagner vraiment de la place, coche « Alléger les photos » dans les réglages avancés.'))}</p>
            <details class="arv-adv"><summary>⚙️ ${esc(T('Réglages avancés'))}</summary><div class="arv-adv-body">
                <div class="arv-f2"><span>${esc(T('Niveau'))}</span><div class="arv-chips" data-ar-levels>${R.LEVELS.map(l => chip('data-ar-level', l.id, st.level === l.id, esc(T(l.label)), l.line)).join('')}</div></div><p class="arv-line" data-ar-level-line></p>
                <div class="arv-f2"><span>${esc(T('Tous les formats'))}</span><div class="arv-chips arv-allfmts" data-ar-fmts2>${R.FORMATS.filter(f => f.create && !f.simple).map(fmtChip).join('')}</div></div>
                <div class="arv-f2"><span>${esc(T('Alléger avant'))}</span><label class="arv-cb"><input type="checkbox" data-ar-opt="lighten"${st.lighten ? ' checked' : ''}> ${esc(T('Alléger les photos'))}<small>${esc(T(OPT_LINES.lighten))}</small></label></div>
                <div class="arv-f2"><span>${esc(T('Rangement'))}</span><div class="arv-chips">${[['kind', 'Un dossier par sorte (Photos, Vidéos…)'], ['person', 'Un dossier par personne'], ['year', 'Par année'], ['flat', 'Tout à plat']].map(([k, l]) => chip('data-ar-layout', k, st.layout === k, esc(T(l)), OPT_LINES.layout[k])).join('')}</div></div><p class="arv-line" data-ar-layout-line></p>
                <div class="arv-f2"><span>${esc(T('Noms des fichiers'))}</span><div class="arv-chips">${[['title', 'Titre dans l’appli'], ['orig', 'Nom du fichier'], ['date', 'Année + titre']].map(([k, l]) => chip('data-ar-naming', k, st.naming === k, esc(T(l)), OPT_LINES.naming[k])).join('')}</div></div><p class="arv-line" data-ar-naming-line></p>
                <div class="arv-f2"><span>${esc(T('Chiffrer aussi les noms'))}</span><label class="arv-cb"><input type="checkbox" data-ar-opt="encNames"${st.encNames ? ' checked' : ''}> ${esc(T('On ne voit pas la liste des fichiers sans le mot de passe (7z)'))}<small>${esc(T(OPT_LINES.encNames))}</small></label></div>
                <div class="arv-f2"><span>${esc(T('Dates'))}</span><label class="arv-cb"><input type="checkbox" data-ar-opt="dates"${st.dates ? ' checked' : ''}> ${esc(T('Garder les dates des fichiers'))}<small>${esc(T(OPT_LINES.dates))}</small></label></div>
                <div class="arv-f2"><span>${esc(T('Infos cachées'))}</span><label class="arv-cb"><input type="checkbox" data-ar-opt="gps"${st.gps ? ' checked' : ''}> ${esc(T('Retirer le GPS et l’auteur des photos'))}<small>${esc(T(OPT_LINES.gps))}</small></label></div>
                <div class="arv-f2"><span>${esc(T('Vérifier'))}</span><label class="arv-cb"><input type="checkbox" data-ar-opt="test"${st.test ? ' checked' : ''}> ${esc(T('Tester l’archive après l’avoir faite'))}<small>${esc(T(OPT_LINES.test))}</small></label></div>
            </div></details>
            <div class="arv-run" data-ar-run hidden><progress max="1" value="0" data-ar-bar></progress><div class="arv-run-row"><span data-ar-now aria-live="polite"></span><span class="spacer"></span><button type="button" class="button small secondary" data-ar-pause>⏸ ${esc(T('Pause'))}</button><button type="button" class="button small secondary danger" data-ar-stop>■ ${esc(T('Arrêter'))}</button></div></div>
            <div class="arv-done" data-ar-done hidden></div>
        </div>`;
        const dlg = ext.openDialog({eyebrow: T('ARCHIVE'), title: `🗜 ${T('Compresser « {t} »', {t: title})}`, wide: true, submitLabel: `🗜 ${T('Compresser')}`, body, onSubmit: async form => { await run(form.closest('dialog')); return false; }});
        if (!dlg) return;
        dlg.classList.add('arv-modal');
        const $ = s => dlg.querySelector(s), $$ = s => [...dlg.querySelectorAll(s)];
        const fmt = () => R.FMT[st.format];
        const picked = () => items.filter(it => st.on[it.kind] && !it.masked);
        const pickedTexts = () => texts.filter(x => st.on[x.kind]);
        const share = () => st.purpose === 'share' && !local;
        const said = x => (share() ? {...x, title: x.share_title ?? x.title, ...(x.text != null ? {text: x.share_text ?? x.text} : {})} : x); // 📤 sans le nom d'une personne cachée (lib/archives.php)
        const kept = () => R.shareSplit(picked(), share() ? 'share' : 'me').kept.map(said);
        const keptTexts = () => pickedTexts().filter(x => !share() || !x.blocked).map(said);
        const outTitle = () => (share() && data.share_title) || title;
        const left = () => [...(share() && data.person_why && (st.fiche || st.gedcom) ? [{title: T('La fiche et le GEDCOM'), why: data.person_why}] : []), ...(share() ? picked().filter(x => x.blocked) : []), ...items.filter(x => st.on[x.kind] && x.masked), ...(share() ? pickedTexts().filter(x => x.blocked) : [])];
        const splitSize = () => { const s = R.SPLITS.find(x => x.id === st.split) || R.SPLITS[0]; return s.size < 0 ? Math.max(1, Number(st.custom) || 1) * 1048576 : s.size; };
        function paint() {
            $$('[data-ar-fmt]').forEach(b => { const on = b.dataset.arFmt === st.format; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
            $$('[data-ar-level]').forEach(b => { const on = b.dataset.arLevel === st.level; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
            $$('[data-ar-layout]').forEach(b => { const on = b.dataset.arLayout === st.layout; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
            $$('[data-ar-naming]').forEach(b => { const on = b.dataset.arNaming === st.naming; b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', on); });
            $$('[data-ar-purpose]').forEach(b => window.LCNDA_UI?.segMark?.(b, b.dataset.arPurpose === st.purpose));
            $$('label.arv-chk input').forEach(i => i.closest('label').classList.toggle('is-on', i.checked));
            const f = fmt();
            $('[data-ar-fmt-line]').textContent = `${f.label} — ${T(f.line)}${f.single ? ' · ' + T('un seul fichier') : ''}`;
            $('[data-ar-level-line]').textContent = (f.level || f.id === 'zip' ? '' : T('Ce format n’a pas de niveau : il compresse toujours de la même façon.') + ' ') + T(R.LEVELS.find(l => l.id === st.level)?.line || '');
            $('[data-ar-layout-line]').textContent = T(OPT_LINES.layout[st.layout]); $('[data-ar-naming-line]').textContent = T(OPT_LINES.naming[st.naming]);
            const pw = $('[data-ar-pw]'); pw.disabled = !f.password; if (!f.password) pw.value = '';
            $('[data-ar-pw-line]').textContent = f.password ? T(OPT_LINES.password) : T('Pas de mot de passe avec {f} : prends ZIP ou 7z pour en mettre un.', {f: f.label});
            const enc = $('[data-ar-opt="encNames"]'); enc.disabled = !f.encNames;
            $('[data-ar-custom-wrap]').hidden = st.split !== 'custom';
            $('[data-ar-split-line]').textContent = T(R.SPLITS.find(s => s.id === st.split)?.line || '');
            if (!local) {
                $('[data-ar-purpose-line]').textContent = T(st.purpose === 'share' ? OPT_LINES.purposeShare : OPT_LINES.purposeMe);
                const l = left(), box = $('[data-ar-left]');
                box.innerHTML = l.length ? `<p class="arv-note">${esc(share() ? T('📤 Partager : {n} restent de côté (🔒 confidentiels, ou qui touchent une personne vivante).', {n: plural(l.length, T('élément'), T('éléments'))}) : T('{n} : image masquée, son fichier ne sort pas.', {n: plural(l.length, T('élément'), T('éléments'))}))} <button type="button" class="link-button" data-ar-showleft aria-expanded="false">${esc(T('Voir lesquels'))}</button></p><ul class="arv-leftlist" data-ar-leftlist hidden>${l.map(x => `<li>${esc(x.title)} <small>— ${esc(T(x.why || 'image masquée'))}</small></li>`).join('')}</ul>` : '';
                box.querySelector('[data-ar-showleft]')?.addEventListener('click', e => { const ul = box.querySelector('[data-ar-leftlist]'); ul.hidden = !ul.hidden; e.currentTarget.setAttribute('aria-expanded', String(!ul.hidden)); });
            }
            const k = kept(), est = R.estimate(k, st.format, st.level), extraN = keptTexts().length + (st.fiche ? 1 : 0) + (st.gedcom ? 1 : 0) + (st.summary ? 1 : 0);
            const size = st.lighten ? est.after * 0.55 : est.after, sp = splitSize(), parts = sp ? Math.max(1, Math.ceil(size / sp)) : 1;
            $('[data-ar-ba]').innerHTML = `<div><small>${esc(T('Fichiers'))}</small><b>${nf(k.length + extraN)}</b></div><div><small>${esc(T('Avant'))}</small><b>${esc(R.sizeText(est.before))}</b></div><div><small>${esc(T('Archive (environ)'))}</small><b>${esc(R.sizeText(size))}</b></div><div><small>${esc(T('Parties', {ctx: 'parts'}))}</small><b>${nf(parts)}</b></div>`;
            $('[data-ar-packed]').hidden = !(est.alreadyPacked && k.length && !st.lighten);
            const sub = dlg.querySelector('[type=submit]'); if (sub) sub.disabled = !(k.length + keptTexts().length + (st.fiche ? 1 : 0) + (st.gedcom ? 1 : 0)) || (f.single && k.length + keptTexts().length !== 1);
        }
        dlg.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b || !dlg.contains(b)) return;
            if (b.dataset.arFmt) { st.format = b.dataset.arFmt; setPrefs({format: st.format}); paint(); }
            else if (b.dataset.arLevel) { st.level = b.dataset.arLevel; setPrefs({level: st.level}); paint(); }
            else if (b.dataset.arLayout) { st.layout = b.dataset.arLayout; setPrefs({layout: st.layout}); paint(); }
            else if (b.dataset.arNaming) { st.naming = b.dataset.arNaming; setPrefs({naming: st.naming}); paint(); }
            else if (b.dataset.arPurpose) { st.purpose = b.dataset.arPurpose; setPrefs({purpose: st.purpose}); paint(); }
            else if (b.hasAttribute('data-ar-pwshow')) { const i = $('[data-ar-pw]'); i.type = i.type === 'password' ? 'text' : 'password'; }
        });
        dlg.addEventListener('change', e => {
            const i = e.target;
            if (i.dataset.arKind) st.on[i.dataset.arKind] = i.checked;
            else if (i.dataset.arOpt) { st[i.dataset.arOpt] = i.checked; setPrefs({[i.dataset.arOpt]: i.checked}); }
            else if (i.matches('[data-ar-split]')) { st.split = i.value; setPrefs({split: st.split}); }
            else if (i.matches('[data-ar-custom]')) { st.custom = Math.max(1, Number(i.value) || 1); setPrefs({custom: st.custom}); }
            paint();
        });
        paint();

        /* ─── la fabrication ─── */
        let control = null;
        async function gather(setNow) {
            const used = new Set(), files = [], summary = [];
            const B = window.LCNDA_BATCH, k = kept();
            for (let i = 0; i < k.length; i++) {
                await control.check(); const it = k[i]; setNow(i, k.length, it.title);
                let data, date = null;
                if (it.file) { data = new Uint8Array(await it.file.arrayBuffer()); date = it.file.lastModified ? new Date(it.file.lastModified) : null; }
                else {
                    const r = await fetch(`media/${encodeURIComponent(it.filename)}`); if (!r.ok) { summary.push({path: '', title: `${it.title} — ${T('fichier absent')}`}); continue; }
                    data = new Uint8Array(await r.arrayBuffer()); const lm = r.headers.get('Last-Modified'); date = lm ? new Date(lm) : null;
                }
                const e = (it.filename || it.name || '').toLowerCase();
                if (st.lighten && it.kind === 'image' && /\.(jpe?g|webp)$/.test(e)) data = await lighten(data) || data;
                if (st.gps && B && it.kind === 'image') data = B.noMeta(data); // (le sens de la photo est gardé)
                const path = R.pathFor({...it, kind: it.kind}, {layout: st.layout, naming: st.naming, used});
                files.push({name: path, data, date: st.dates ? date : null});
                summary.push({path, title: it.title, date: it.date, persons: it.persons});
            }
            for (const x of keptTexts()) { const path = R.pathFor({title: x.title, filename: x.title + '.txt', kind: x.kind === 'source' ? 'source' : 'document', year: null, persons: []}, {layout: st.layout === 'flat' ? 'flat' : 'kind', naming: 'title', used}); files.push({name: path, data: x.text}); summary.push({path, title: x.title}); }
            if (sc.kind === 'person' && (st.fiche || st.gedcom) && !(share() && data.person_why)) { // une fiche vivante ou 🔒 : ni la fiche ni le GEDCOM ne partent en partage
                const FE = window.LCNDA_FICHE_EXPORTS, privacy = share() ? 'hide' : 'show';
                if (st.fiche && FE?.buildModel) { try { const detail = await A().api('person', {id: sc.id, ...(share() ? {share: 1} : {})}); const m = FE.buildModel(detail, {privacy}); const path = R.pathFor({title: T('Fiche de {n}', {n: m.name || title}), filename: 'x.html', kind: 'other'}, {layout: 'flat', used}); files.push({name: path, data: FE.toHtml(m)}); summary.push({path, title: T('La fiche')}); } catch (_) { summary.push({path: '', title: T('La fiche n’a pas pu être ajoutée.')}); } }
                if (st.gedcom && FE?.gedcomUrl) { try { const r = await fetch(FE.gedcomUrl(sc.id, {scope: 'person', privacy}), {credentials: 'same-origin', headers: typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {}}); if (r.ok) { const path = R.pathFor({title, filename: 'x.ged', kind: 'other'}, {layout: 'flat', used}); files.push({name: path, data: new Uint8Array(await r.arrayBuffer())}); summary.push({path, title: 'GEDCOM'}); } } catch (_) {} }
            }
            return {files, summary};
        }
        async function run(d) {
            const f = fmt(), pw = $('[data-ar-pw]').value;
            const runBox = $('[data-ar-run]'), bar = $('[data-ar-bar]'), now = $('[data-ar-now]'), pauseB = $('[data-ar-pause]'), sub = d.querySelector('[type=submit]');
            control = R.makeControl(); runBox.hidden = false; $('[data-ar-done]').hidden = true; sub.disabled = true; pauseB.textContent = `⏸ ${T('Pause')}`;
            pauseB.onclick = () => { if (control.paused) { control.resume(); pauseB.textContent = `⏸ ${T('Pause')}`; } else { control.pause(); pauseB.textContent = `▶ ${T('Reprendre')}`; } };
            $('[data-ar-stop]').onclick = () => control.stop();
            try {
                const setNow = (i, n, t) => { bar.max = Math.max(1, n * 2); bar.value = i; now.textContent = `${nf(i + 1)} / ${nf(n)} · ${t}`; };
                const {files, summary} = await gather(setNow);
                if (st.summary && !f.single) {
                    const nParts = splitSize() ? '…' : 1;
                    files.push({name: R.pathFor({title: T('Sommaire'), filename: 'x.txt', kind: 'other'}, {layout: 'flat', used: new Set(files.map(x => x.name.toLowerCase()))}), data: R.summaryText({title: outTitle(), entries: summary.filter(x => x.path), purpose: share() ? 'share' : 'me', left: left().length, parts: nParts === 1 ? 1 : Math.ceil((files.reduce((a, x) => a + (x.data.length || 0), 0)) / splitSize()), format: st.format, password: !!pw})});
                }
                now.textContent = T('Compression ({f})…', {f: f.label});
                const made = await R.create({format: st.format, files, level: st.level, password: pw, encryptNames: st.encNames && !!pw, split: splitSize(), baseName: outTitle(), control,
                    onProgress: (i, n) => { bar.max = Math.max(1, n * 2); bar.value = n + i; }});
                let check = null;
                if (st.test && !['shar'].includes(f.id)) { now.textContent = T('Vérification…'); check = await R.verify(made, files, {password: pw}); }
                bar.value = bar.max; runBox.hidden = true;
                done(made, check, pw);
            } catch (e) {
                runBox.hidden = true; sub.disabled = false;
                if (e.stopped) toast(T('Compression arrêtée.')); else toast(e.message || String(e), 'error');
            }
        }
        function done(made, check, pw) {
            const box = $('[data-ar-done]'); box.hidden = false;
            const parts = made.parts;
            box.innerHTML = `<p><b>✓ ${esc(T('Archive prête : {n} ({s})', {n: made.name, s: R.sizeText(made.size)}))}</b>${check ? ` · ${check.ok ? esc(T('✓ vérifiée : {n} fichiers identiques', {n: nf(check.checked)})) : esc(T('⚠️ {n} fichier(s) différent(s) à la vérification', {n: nf(check.bad.length)}))}` : ''}</p>
                <div class="arv-row">${parts.length > 1 ? `<button type="button" class="button" data-ar-dlall>⤓ ${esc(T('Télécharger les {n} parties', {n: nf(parts.length)}))}</button>` : `<button type="button" class="button" data-ar-dl="0">⤓ ${esc(T('Télécharger'))}</button>`}
                ${local ? '' : `<button type="button" class="button secondary" data-ar-keep title="${esc(T('L’archive entière rangée dans Documents (↶ Annuler)'))}">📂 ${esc(T('Garder dans mes documents'))}</button>`}
                ${pw ? `<button type="button" class="button secondary" data-ar-card>🖨 ${esc(T('Petite carte « mot de passe »'))}</button>` : ''}</div>
                ${parts.length > 1 ? `<ul class="arv-parts">${parts.map((p, i) => `<li><button type="button" class="link-button" data-ar-dl="${i}">⤓ ${esc(p.name)}</button> <small>${esc(R.sizeText(p.blob.size))}</small></li>`).join('')}</ul>` : ''}
                ${pw ? `<p class="arv-note">${esc(T('Le mot de passe n’est enregistré nulle part : note-le (ou imprime la petite carte). Sans lui, l’archive ne s’ouvre plus.'))}</p>` : ''}`;
            box.querySelectorAll('[data-ar-dl]').forEach(b => b.addEventListener('click', () => { const p = parts[Number(b.dataset.arDl)]; download(p.blob, p.name); }));
            box.querySelector('[data-ar-dlall]')?.addEventListener('click', async () => { for (const p of parts) { download(p.blob, p.name); await new Promise(r => setTimeout(r, 400)); } });
            box.querySelector('[data-ar-card]')?.addEventListener('click', () => UI().printDocument?.(R.passwordCardHtml({name: made.name, password: pw})));
            box.querySelector('[data-ar-keep]')?.addEventListener('click', e => keepInDocuments(made, {title, personId: sc.kind === 'person' && !share() ? sc.id : 0, button: e.currentTarget}));
            dlg.querySelector('[type=submit]').disabled = false;
            box.querySelector('button')?.focus();
        }
    }

    /** une photo plus légère (2 000 px au plus, JPEG 0,85) ; null si ce n'est pas plus petit */
    async function lighten(u8) {
        try {
            const bmp = await createImageBitmap(new Blob([u8])), max = 2000, k = Math.min(1, max / Math.max(bmp.width, bmp.height));
            const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
            c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close?.();
            const b = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)); if (!b || b.size >= u8.length) return null;
            return new Uint8Array(await b.arrayBuffer());
        } catch (_) { return null; }
    }

    /* ═════════ ⤒ ranger dans Documents (Traitements par lot : lot_begin / lot_item, ↶ Annuler) ═════════ */
    async function lotSend(list, {personId = 0, label = ''} = {}) {
        const begin = await A().api('lot_begin', {}, {method: 'POST', body: {count: list.length, name: label.slice(0, 80)}}), token = begin.result.token;
        const ids = [], refused = [];
        for (const it of list) {
            const fd = new FormData(); fd.append('csrf', A().state.csrf); fd.append('token', token); fd.append('mode', 'new'); fd.append('name', it.name); fd.append('title', it.title || it.name.replace(/\.[^.]+$/, ''));
            if (personId) fd.append('person_id', String(personId));
            fd.append('file', it.blob, it.name);
            const r = await fetch('api.php?action=lot_item', {method: 'POST', body: fd, headers: {'X-CSRF-Token': A().state.csrf, ...(typeof window.LCNDA_GENEALOGY === 'string' ? {'X-Genealogy': window.LCNDA_GENEALOGY} : {})}});
            const j = await r.json().catch(() => ({error: T('Réponse illisible du serveur')}));
            if (!r.ok || j.error) refused.push(`${it.name} : ${j.error || r.status}`); else ids.push(j.result?.media_id);
        }
        return {token, ids, refused};
    }
    async function keepInDocuments(made, {title, personId = 0, button} = {}) {
        if (button) button.disabled = true;
        try {
            const r = await lotSend([{name: made.name, title: `🗜 ${title}`, blob: made.blob}], {personId, label: `🗜 ${made.name}`});
            if (r.refused.length) throw new Error(r.refused[0]);
            (A().refreshMediaViews || A().refreshScreen)?.();
            const undo = async () => { await A().api('lot_undo', {}, {method: 'POST', body: {token: r.token}}); (A().refreshMediaViews || A().refreshScreen)?.(); };
            if (A().undoToast) A().undoToast(T('📂 Archive gardée dans Documents : {n}', {n: made.name}), {undo}); else toast(T('📂 Archive gardée dans Documents : {n}', {n: made.name}));
        } catch (e) { toast(e.message, 'error'); if (button) button.disabled = false; }
    }

    /* ═════════ 📂 Ouvrir une archive reçue ═════════ */
    function chooseFiles(accept, cb) { const i = document.createElement('input'); i.type = 'file'; i.multiple = true; if (accept) i.accept = accept; i.addEventListener('change', () => { if (i.files?.length) cb([...i.files]); }); i.click(); }
    const ACCEPT = '.zip,.7z,.rar,.tar,.gz,.tgz,.bz2,.xz,.zst,.lz4,.lz,.lzma,.z,.iso,.cpio,.a,.deb,.rpm,.cab,.lzh,.lha,.xar,.warc,.dmg,.wim,.arj,.001,.002,.003,.z01,.z02';
    const MEDIA_EXT = /\.(jpe?g|png|gif|webp|avif|pdf|docx|odt|rtf|md|txt|html|xlsx|ods|csv|mp3|wav|ogg|flac|m4a|aiff|mp4|mov|webm|tiff?)$/i;
    async function open(files, {password = ''} = {}) {
        if (kiosk()) return toast(T('Mode consultation : pas d’archives.'), 'error');
        if (!AR()) return toast(T('L’outil d’archives n’est pas chargé.'), 'error');
        if (files && !(files instanceof Blob) && !Array.isArray(files) && files.files) { password = password || files.password || ''; files = files.files; } // ext.archiver.open({files})
        if (files instanceof Blob) files = [files];
        files = [...(files || [])]; if (!files.length) return chooseFiles(ACCEPT, f => open(f));
        const name = files.length > 1 ? AR().joinParts(files).name : files[0].name;
        let r;
        const wait = toast(T('Ouverture de « {n} »…', {n: name}));
        try { r = await AR().open(files, {password}); }
        catch (e) {
            if (e.needsPassword) return askPassword(files, name, e.wrong);
            return toast(e.message || String(e), 'error');
        }
        void wait;
        if (!r.entries.length && !r.refused?.length) return toast(T('Rien à ouvrir : cette archive est vide, ou ce n’est pas une archive (fichier abîmé ou mauvaise extension).'), 'error');
        showArchive(r, name, password);
    }
    function askPassword(files, name, wrong) {
        ext.openDialog({eyebrow: T('ARCHIVE'), title: `🔑 ${T('Mot de passe de « {n} »', {n: name})}`, submitLabel: T('Ouvrir'),
            body: `<div class="arv-dlg">${wrong ? `<p class="arv-note">${esc(T('Mot de passe incorrect.'))}</p>` : ''}<label class="arv-f"><span>🔑 ${esc(T('Mot de passe'))}</span><input type="password" name="pw" autocomplete="off" required data-ar-askpw></label><p class="arv-line">${esc(T('Il n’est pas enregistré : il sert seulement à ouvrir cette archive.'))}</p></div>`,
            onOpen: d => setTimeout(() => d.querySelector('[data-ar-askpw]')?.focus(), 30),
            onSubmit: form => { const pw = form.querySelector('[data-ar-askpw]').value; setTimeout(() => open(files, {password: pw}), 0); }});
    }
    function showArchive(r, name, password) {
        const icon = p => (/\.(jpe?g|png|gif|webp|avif)$/i.test(p) ? '🖼' : /\.(mp4|mov|webm)$/i.test(p) ? '🎬' : /\.(mp3|wav|ogg|flac|m4a)$/i.test(p) ? '🎧' : /\.pdf$/i.test(p) ? '📄' : '📎');
        const R = AR(), total = r.entries.reduce((a, e) => a + (e.size || 0), 0);
        const body = `<div class="arv-dlg"><p class="arv-line">${esc(T('{f} · {n} · {s} une fois ouverte', {f: (R.FMT[r.format]?.label || r.format || '').toUpperCase(), n: plural(r.entries.length, T('fichier'), T('fichiers')), s: R.sizeText(total)}))}${r.encrypted ? ' · 🔑' : ''}</p>
            ${r.refused?.length ? `<p class="arv-note">${esc(T('{n} refusé(s) : chemin piégé (« ../ » ou chemin absolu), jamais ouvert.', {n: nf(r.refused.length)}))}</p>` : ''}
            <div class="arv-row"><label class="arv-cb"><input type="checkbox" data-ar-all checked> ${esc(T('Tout cocher'))}</label></div>
            <ul class="arv-list" data-ar-list>${r.entries.map((e, i) => `<li><label><input type="checkbox" data-ar-e="${i}" checked> <span aria-hidden="true">${icon(e.path)}</span> <span class="arv-p">${esc(e.path)}</span> <small>${esc(R.sizeText(e.size))}</small></label><button type="button" class="icon-button small" data-ar-prev="${i}" aria-label="${esc(T('Aperçu'))}" title="${esc(T('Aperçu'))}">👁</button></li>`).join('')}</ul>
            <div class="arv-prev" data-ar-preview hidden></div>
            <div class="arv-row"><button type="button" class="button" data-ar-import>⤒ ${esc(T('Importer les fichiers cochés'))}</button><button type="button" class="button secondary" data-ar-extract>⤓ ${esc(T('Extraire sur l’ordinateur'))}</button></div>
            <p class="arv-line">${esc(T('⤒ Importer : photos, documents, sons et vidéos vont dans Documents (↶ Annuler) ; les autres fichiers restent de côté. ⤓ Extraire : un fichier tel quel, ou un ZIP des fichiers cochés.'))}</p></div>`;
        const dlg = ext.openDialog({eyebrow: T('ARCHIVE'), title: `📂 ${name}`, wide: true, submitLabel: T('Fermer'), body, onSubmit: () => true});
        if (!dlg) return; dlg.classList.add('arv-modal');
        const $ = s => dlg.querySelector(s), $$ = s => [...dlg.querySelectorAll(s)];
        const chosen = () => $$('[data-ar-e]').filter(c => c.checked).map(c => r.entries[Number(c.dataset.arE)]);
        $('[data-ar-all]').addEventListener('change', e => $$('[data-ar-e]').forEach(c => { c.checked = e.target.checked; }));
        const urls = [];
        dlg.addEventListener('close', () => urls.forEach(u => URL.revokeObjectURL(u)));
        $$('[data-ar-prev]').forEach(b => b.addEventListener('click', async () => {
            const e = r.entries[Number(b.dataset.arPrev)], box = $('[data-ar-preview]');
            try {
                const data = await r.read(e.path); if (!data) return;
                const type = /\.(jpe?g)$/i.test(e.path) ? 'image/jpeg' : /\.png$/i.test(e.path) ? 'image/png' : /\.gif$/i.test(e.path) ? 'image/gif' : /\.webp$/i.test(e.path) ? 'image/webp' : /\.(txt|md|csv|ged|json|xml|html?)$/i.test(e.path) ? 'text/plain' : /\.pdf$/i.test(e.path) ? 'application/pdf' : /\.mp3$/i.test(e.path) ? 'audio/mpeg' : /\.(mp4)$/i.test(e.path) ? 'video/mp4' : '';
                box.hidden = false;
                if (/^image\//.test(type)) { const u = URL.createObjectURL(new Blob([data], {type})); urls.push(u); box.innerHTML = `<img alt="${esc(e.path)}" src="${u}">`; }
                else if (type === 'text/plain') box.innerHTML = `<pre>${esc(new TextDecoder().decode(data.subarray(0, 20000)))}</pre>`;
                else if (/^(audio|video)\//.test(type)) { const u = URL.createObjectURL(new Blob([data], {type})); urls.push(u); box.innerHTML = `<${type.split('/')[0]} controls src="${u}"></${type.split('/')[0]}>`; }
                else box.innerHTML = `<p class="arv-line">${esc(T('Pas d’aperçu pour ce fichier ({s}).', {s: R.sizeText(data.length)}))}</p>`;
            } catch (err) { toast(err.message, 'error'); }
        }));
        $('[data-ar-extract]').addEventListener('click', async e => {
            const list = chosen(), btn = e.currentTarget; if (!list.length) return toast(T('Coche au moins un fichier.'), 'error');
            btn.disabled = true;
            try {
                if (list.length === 1) { download(new Blob([await r.read(list[0].path)]), list[0].path.split('/').pop()); return; }
                const files = []; for (const x of list) files.push({name: x.path, data: await r.read(x.path), store: true});
                download(await SH().makeZip(files), `${name.replace(/\.(zip|7z|rar|tar(\.\w+)?|tgz|\w+)(\.\d{3})?$/i, '') || 'extrait'}-extrait.zip`);
            } catch (err) { toast(err.message, 'error'); } finally { btn.disabled = false; }
        });
        $('[data-ar-import]').addEventListener('click', async e => {
            const list = chosen(); if (!list.length) return toast(T('Coche au moins un fichier.'), 'error');
            const ok = list.filter(x => MEDIA_EXT.test(x.path)), skip = list.length - ok.length;
            if (!ok.length) return toast(T('Aucun de ces fichiers ne se range dans Documents (photos, documents, sons, vidéos).'), 'error');
            const btn = e.currentTarget; btn.disabled = true;
            try {
                const send = []; for (const x of ok) send.push({name: x.path.split('/').pop(), title: x.path.split('/').pop().replace(/\.[^.]+$/, ''), blob: new Blob([await r.read(x.path)])});
                const res = await lotSend(send, {label: `📂 ${name}`});
                (A().refreshMediaViews || A().refreshScreen)?.();
                const msg = T('⤒ {n} importés dans Documents', {n: plural(res.ids.length, T('fichier'), T('fichiers'))}) + (skip || res.refused.length ? ' · ' + T('{n} laissés de côté', {n: nf(skip + res.refused.length)}) : '');
                if (A().undoToast && res.ids.length) A().undoToast(msg, {undo: async () => { await A().api('lot_undo', {}, {method: 'POST', body: {token: res.token}}); (A().refreshMediaViews || A().refreshScreen)?.(); }}); else toast(msg);
            } catch (err) { toast(err.message, 'error'); } finally { btn.disabled = false; }
        });
    }

    /** des fichiers de l'ordinateur (Convertisseur, 🧰 Petits outils) → la même fenêtre */
    function compressFiles(files) { files = [...(files || [])]; if (!files.length) return chooseFiles('', f => compressFiles(f)); return compress({kind: 'files', files, title: files.length === 1 ? files[0].name.replace(/\.[^.]+$/, '') : T('{n} fichiers', {n: nf(files.length)})}); }

    const isArchive = name => /\.(zip|7z|rar|tar|tgz|tbz2?|txz|gz|bz2|xz|zst|lz4|lz|lzma|z|iso|cpio|deb|rpm|cab|lzh|lha|xar|warc|dmg|wim|arj|\d{3}|z\d{2}|part\d+\.rar)$/i.test(String(name || ''));
    ext.archiver = {compress, compressFiles, open, isArchive, scopeAt, prefsKey: KEY};

    /* 🧰 Petits outils (app-petits-outils.js) : deux entrées, jamais en consultation ni pour un invité */
    const po = (ext.petitsOutils = ext.petitsOutils || {_pending: [], add(o) { this._pending.push(o); }});
    po.add({key: 'archives_compresser', group: 'fichiers', icon: '🗜', title: 'Compresser des fichiers', desc: 'ZIP, 7z, TAR… avec mot de passe, en parties', guest: false, ro: true, open: () => compressFiles([]), words: 'zip 7z tar archive compresser rar keka winzip mot de passe decouper'});
    po.add({key: 'archives_ouvrir', group: 'fichiers', icon: '📂', title: 'Ouvrir une archive', desc: 'ZIP, 7z, RAR, TAR, ISO… voir, extraire, importer', guest: false, ro: true, open: () => open([]), words: 'zip 7z rar tar iso dezipper extraire decompresser archive'});
})();
