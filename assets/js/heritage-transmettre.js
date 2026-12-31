/* LCNDA — 🕊 Transmettre ma généalogie et 💾 Sur une clé USB, sans installer (maquette docs/design/ce-qui-manque.html,
 * « Garder et transmettre » ; serveur : lib/transmettre.php).
 * - Réglages → « 🕊 Transmettre ma généalogie » : un assistant pas à pas qui RASSEMBLE ce qui existe déjà : 1. qui reprendra mes
 *   recherches (texte libre, gardé dans la base, jamais envoyé) ; 2. ce que contient le paquet : GedZip (GEDCOM 7 + médias, export
 *   de heritage-echanges.js), sauvegarde complète (Exporter (GEDCOM, PDF…)), livre de famille en PDF/A (atelier de mise en page,
 *   ext.layoutPdfA), inventaire des objets de famille (Trésors, « à qui il ira »), une page LISEZ-MOI.html et une lettre à
 *   imprimer (fabriquées ici) ; 3. l'idée d'un dépôt (conseils seulement) ; 4. « ✓ J'ai rangé le paquet » et un rappel dans un an
 *   (les Rappels de l'app). « 🔒 Sans les vivants » est coché au départ. Rien d'automatique, rien sur Internet.
 * - « 💾 Préparer une clé USB » (ext.openPortableGuide) : les étapes du mode portable de l'app de bureau (electron/main.js,
 *   portableDataDir : portable.txt ou un dossier LCNDA-donnees à côté du programme), et ses précautions.
 * - Liens : Réglages → Sauvegarde automatique (« Autres protections »), Réglages → Exporter (GEDCOM, PDF…) (un cadre).
 */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const S = () => A().state || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    ext.maintenance = ext.maintenance || {};
    ext.exportPanels = ext.exportPanels || [];
    ext.afterExport = ext.afterExport || [];
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const post = (action, body = {}) => api(action, {}, {method: 'POST', body});
    const toast = (m, k) => A().toast?.(m, k);
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));
    const notice = (k, t) => (UI().notice ? UI().notice(k, t) : `<p class="tm-msg">${esc(t)}</p>`);
    const kiosk = () => document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly');
    const goPage = tab => { S().maintenanceTab = tab; A().setModule?.('maintenance'); };
    const today = () => new Date().toLocaleDateString(document.documentElement.lang || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'});
    const pc = (plus, minus) => `<span class="tm-pc"><span class="tm-plus">✓ ${esc(plus)}</span> · <span class="tm-minus">✗ ${esc(minus)}</span></span>`;
    function exportUrl(action, params = {}) {
        const url = new URL('api.php', location.href);
        url.searchParams.set('action', action);
        if (typeof window.LCNDA_GENEALOGY === 'string') url.searchParams.set('g', window.LCNDA_GENEALOGY);
        Object.entries(params).forEach(([k, v]) => { if (v !== '' && v != null) url.searchParams.set(k, String(v)); });
        return url.toString();
    }
    const saveFile = (name, text, type = 'text/html') => {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type: type + ';charset=utf-8'})); a.download = name;
        document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    };

    /* ═══════════ Onglet des Réglages ═══════════ */
    function registerTab() {
        const tabs = A()?.defaultMaintenanceTabs;
        if (tabs && !tabs.some(t => t[0] === 'transmettre')) tabs.push(['transmettre', '14c', '🕊 Transmettre ma généalogie']);
    }
    registerTab(); document.addEventListener('DOMContentLoaded', registerTab, {once: true});

    /* ce que contient le paquet : [clé, icône, titre, ✓, ✗] */
    const PARTS = () => [
        ['gedzip', '📦', T('L’arbre en GEDCOM 7, avec les photos (GedZip)'), T('se lit dans presque tous les logiciels de généalogie, aujourd’hui et dans 20 ans'), T('les outils propres à l’app (tableaux, Atelier…) n’y sont pas')],
        ['backup', '💾', T('La sauvegarde complète de l’app'), T('tout, pour rouvrir ta généalogie telle quelle dans l’app'), T('elle contient aussi les vivants : protège-la par un mot de passe')],
        ['book', '📖', T('Le livre de famille en PDF/A'), T('un PDF fait pour être gardé longtemps (archives, notaire)'), T('se fabrique dans l’atelier de mise en page')],
        ['objects', '🏺', T('L’inventaire des objets de famille (à qui il revient)'), T('la bague, l’horloge : leur histoire et leur héritier'), T('seulement les objets notés dans l’app')],
        ['readme', '📄', T('Une page LISEZ-MOI.html'), T('explique en mots simples ce qu’il y a et comment l’ouvrir'), T('à refaire quand le paquet change')],
        ['letter', '✉️', T('Une lettre d’explication à imprimer'), T('une lettre sur papier, glissée avec la clé ou le disque'), T('à signer et dater à la main')],
    ];
    const DEPOTS = () => [
        ['famille', '👪', T('Dans la famille'), T('Donne une copie à deux personnes au moins, dans deux maisons différentes : un incendie ou une clé perdue ne suffit plus à tout perdre.')],
        ['cercle', '🏛', T('À un cercle généalogique'), T('Beaucoup de cercles acceptent les dépôts de travaux (livre imprimé, fichier GEDCOM). Demande-leur d’abord comment ils les gardent et qui pourra les consulter.')],
        ['ad', '🗄', T('Aux archives départementales'), T('Les archives départementales reçoivent des dons de papiers de famille et de travaux généalogiques. Écris au service avant : un livre imprimé et un PDF/A sont les plus faciles à garder. Sans les vivants.')],
        ['autre', '📍', T('Ailleurs'), T('Une bibliothèque, une association du village, un notaire avec tes papiers… Note où, dans « Où est rangé le paquet ».')],
    ];

    let plan = null, stats = {}, saveTimer = 0;
    const readPlan = root => {
        const v = k => root.querySelector(`[data-tm="${k}"]`);
        return {...plan, successor: v('successor').value, link: v('link').value, contact: v('contact').value, where: v('where').value, note: v('note').value,
            parts: [...root.querySelectorAll('[data-tm-part]:checked')].map(c => c.dataset.tmPart), no_living: v('no_living').checked,
            depot: root.querySelector('[data-tm-depot]:checked')?.value || '', reminder: v('reminder').checked, name_in_readme: v('name_in_readme').checked};
    };
    function scheduleSave(root) {
        clearTimeout(saveTimer);
        const st = root.querySelector('[data-tm-saved]'); if (st) st.textContent = T('…');
        saveTimer = setTimeout(async () => {
            try { const r = await post('transm_save', {plan: readPlan(root)}); plan = r.plan; if (st) st.textContent = T('✓ Enregistré'); }
            catch (e) { if (st) st.textContent = ''; toast(e.message, 'error'); }
        }, 500);
    }

    /* ═══════════ 📄 LISEZ-MOI.html et ✉️ la lettre ═══════════ */
    const PAGE_CSS = 'body{font:16px/1.55 Georgia,serif;color:#111;max-width:46em;margin:2em auto;padding:0 1em}h1{font-size:1.6em;margin:0 0 .3em}h2{font-size:1.15em;margin:1.4em 0 .3em;border-bottom:2px solid #111}li{margin:.3em 0}.m{color:#555;font-size:.92em}code{font-family:ui-monospace,monospace;background:#f2f2f2;padding:0 .2em}@page{size:A4;margin:18mm}';
    const partFiles = p => ({
        gedzip: [T('Un fichier qui finit par .gdz (GedZip)'), T('C’est un zip : décompresse-le. Le fichier .ged s’ouvre dans n’importe quel logiciel de généalogie (Gramps est gratuit) ; le dossier « media » contient les photos et les actes.')],
        backup: [T('Un fichier qui finit par .zip (sauvegarde de l’app)'), T('Il se rouvre dans l’app « Carnet numérique des ancêtres » : écran de démarrage → « Importer un fichier ». Sans l’app, décompresse-le (Keka sur Mac, 7-Zip sous Windows) : la base est un fichier SQLite, lisible avec « DB Browser for SQLite ». S’il a un mot de passe, il faut le connaître.')],
        book: [T('Le livre de famille (PDF)'), T('Il s’ouvre avec n’importe quel lecteur de PDF et peut s’imprimer. Le format PDF/A est fait pour durer.')],
        objects: [T('L’inventaire des objets de famille (PDF ou papier)'), T('Chaque objet, son histoire, où il est et à qui il doit revenir.')],
        letter: [T('Une lettre sur papier'), T('Elle explique pourquoi ce paquet existe et ce que j’attends de toi.')],
    }[p]);
    function readmeHtml(p) {
        const who = p.name_in_readme && p.successor ? T('Ce paquet est destiné à {who}.', {who: p.successor}) : '';
        const items = p.parts.filter(k => k !== 'readme').map(k => partFiles(k)).filter(Boolean);
        return `<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(T('LISEZ-MOI — ma généalogie'))}</title><style>${PAGE_CSS}</style></head><body>
<h1>🕊 ${esc(T('Ma généalogie : ce qu’il y a dans ce paquet'))}</h1>
<p class="m">${esc(T('Fait le {d}.', {d: today()}))} ${esc(who)}</p>
<p>${esc(T('Ce paquet garde des années de recherches sur notre famille : les personnes, les dates, les lieux, les photos et les actes retrouvés. Il est fait pour être ouvert dans 20 ans, même si le logiciel qui l’a fabriqué n’existe plus.'))}</p>
<h2>${esc(T('Ce qu’il contient'))}</h2><ul>${items.map(([a, b]) => `<li><b>${esc(a)}</b><br>${esc(b)}</li>`).join('')}</ul>
<h2>${esc(T('Par où commencer'))}</h2><ol><li>${esc(T('Fais d’abord une copie de tout le paquet sur un autre support (clé, disque, ordinateur).'))}</li>
<li>${esc(T('Pour lire tout de suite : ouvre le livre de famille (PDF).'))}</li>
<li>${esc(T('Pour continuer les recherches : ouvre le fichier GEDCOM (.ged, dans le .gdz) avec un logiciel de généalogie, ou la sauvegarde avec l’app « Carnet numérique des ancêtres ».'))}</li></ol>
${p.no_living ? `<p class="m">${esc(T('Les personnes vivantes ne sont pas dans les fichiers partagés de ce paquet (le GEDCOM les cache).'))}</p>` : ''}
<h2>${esc(T('Si un fichier ne s’ouvre plus'))}</h2><p>${esc(T('GEDCOM est un format ouvert, en texte, utilisé par tous les logiciels de généalogie depuis 1984 : un simple éditeur de texte le lit. Le PDF/A est une norme d’archivage (ISO 19005). Les photos sont des fichiers ordinaires (JPEG, PNG).'))}</p>
${p.where ? `<h2>${esc(T('Où sont rangées les autres copies'))}</h2><p>${esc(p.where)}</p>` : ''}
</body></html>`;
    }
    function letterHtml(p) {
        const dep = DEPOTS().find(d => d[0] === p.depot);
        return `<!doctype html><html lang="${esc(document.documentElement.lang || 'fr')}"><head><meta charset="utf-8"><title>${esc(T('Lettre — ma généalogie'))}</title><style>${PAGE_CSS}</style></head><body>
<p class="m" style="text-align:right">${esc(T('Le {d}', {d: today()}))}</p>
<p>${esc(p.successor ? T('À {who},', {who: p.successor}) : T('À toi qui reprendras mes recherches,'))}</p>
<p>${esc(T('Pendant des années, j’ai cherché d’où venait notre famille. Tout ce que j’ai trouvé est dans ce paquet. Je te le confie pour que ce travail ne se perde pas.'))}</p>
<p>${esc(T('Tu y trouveras :'))}</p><ul>${p.parts.map(k => PARTS().find(x => x[0] === k)).filter(Boolean).map(x => `<li>${esc(x[1] + ' ' + x[2])}</li>`).join('')}</ul>
<p>${esc(T('La page LISEZ-MOI.html explique comment tout ouvrir. Fais-en une copie dès que possible, et garde-la ailleurs.'))}</p>
${dep ? `<p>${esc(T('Mon souhait pour le dépôt : {d}.', {d: dep[2]}))}</p>` : ''}
${p.where ? `<p>${esc(T('Les autres copies : {w}', {w: p.where}))}</p>` : ''}
${p.note ? `<p style="white-space:pre-wrap">${esc(p.note)}</p>` : ''}
<p style="margin-top:3em">${esc(T('Signature :'))} ______________________</p></body></html>`;
    }

    /* ═══════════ la page ═══════════ */
    ext.maintenance.transmettre = async token => {
        const ws = document.querySelector('#workspace'); if (!ws) return;
        let r; try { r = await api('transm_plan'); } catch (e) { ws.innerHTML = `<section class="page">${notice('error', e.message)}</section>`; return; }
        if (token !== S().workspaceToken || S().module !== 'maintenance' || S().maintenanceTab !== 'transmettre') return;
        plan = r.plan; stats = r.stats || {};
        const head = UI().pageHeader ? UI().pageHeader({where: T('Réglages'), icon: '🕊', title: T('Transmettre ma généalogie'),
            help: esc(T('Un paquet qui durera, pour la personne qui reprendra tes recherches. Rien n’est automatique et rien ne part sur Internet : c’est toi qui le remets.'))}) : `<h2>🕊 ${esc(T('Transmettre ma généalogie'))}</h2>`;
        if (r.kiosk || kiosk()) { ws.innerHTML = `<section class="page tm-page">${head}${notice('info', T('En mode consultation, cette page ne s’ouvre pas.'))}</section>`; return; }
        const p = plan, on = k => p.parts.includes(k);
        const partRow = ([k, ico, title, plus, minus]) => `<li class="tm-part" data-tm-row="${k}"><label class="checkbox-line"><input type="checkbox" data-tm-part="${k}"${on(k) ? ' checked' : ''}> <span><b>${ico} ${esc(title)}</b>${k === 'objects' ? ` <small class="muted">(${esc(T('{n} objets', {n: stats.objects || 0}))})</small>` : ''}<br>${pc(plus, minus)}</span></label>
            <div class="tm-part-do">${{
                gedzip: `<button type="button" class="button small" data-tm-do="gedzip">⤓ ${esc(T('Fabriquer le GedZip'))}</button>`,
                backup: `<a class="button small secondary" href="${esc(exportUrl('export_full_backup'))}" download data-tm-do="backup">⤓ ${esc(T('Sauvegarde complète'))}</a><button type="button" class="button small secondary" data-tm-do="backup-pw">🔐 ${esc(T('Avec un mot de passe…'))}</button>`,
                book: `<button type="button" class="button small" data-open-layout-studio>📐 ${esc(T('Atelier de mise en page (⤓ PDF/A)'))}</button><button type="button" class="button small secondary" data-tm-do="book">📖 ${esc(T('Livre simple'))}</button>`,
                objects: `<button type="button" class="button small secondary" data-tm-do="objects">🏺 ${esc(T('Ouvrir l’inventaire (🖨 Imprimer)'))}</button>`,
                readme: `<button type="button" class="button small" data-tm-do="readme">⤓ LISEZ-MOI.html</button><button type="button" class="button small secondary" data-tm-do="readme-see">👁 ${esc(T('Voir'))}</button>`,
                letter: `<button type="button" class="button small" data-tm-do="letter">🖨 ${esc(T('Imprimer la lettre'))}</button>`,
            }[k]}</div>${k === 'backup' ? `<p class="tm-warn" data-tm-backup-warn ${p.no_living ? '' : 'hidden'}>⚠️ ${esc(T('« Sans les vivants » : la sauvegarde complète les contient quand même. Garde-la pour toi, ou protège-la par un mot de passe.'))}</p><p class="muted">${esc(T('🔒 Tes carnets confidentiels, tes coins secrets et « Préparer l’après » y sont aussi, mais chiffrés : sur un autre ordinateur, il faut ton mot de passe de secours ou ta feuille (Réglages → Sauvegarde automatique).'))}</p>` : ''}</li>`;
        ws.innerHTML = `<section class="page tm-page" data-tm-page>${head}
            ${r.due ? notice('warn', T('Ton dernier paquet date de plus d’un an : c’est le moment de le refaire.')) : ''}
            <p class="tm-saved-line"><span class="muted" data-tm-saved aria-live="polite">${p.updated_at ? esc(T('✓ Enregistré')) : ''}</span>${p.last_made ? ` · ${esc(T('Dernier paquet rangé le {d}', {d: new Date(window.LCNDA_I18N.jourIci(p.last_made) + 'T12:00:00').toLocaleDateString(document.documentElement.lang || 'fr-FR')}))}` : ''}</p>
            <section class="maintenance-panel tm-step"><h3>1. ${esc(T('Qui reprendra mes recherches ?'))}</h3>
                <div class="tm-grid"><label class="trm-f"><span>${esc(T('Son nom'))}</span><input data-tm="successor" value="${esc(p.successor)}" maxlength="160" placeholder="Claire VALOMBRE"></label>
                <label class="trm-f"><span>${esc(T('Son lien avec moi'))}</span><input data-tm="link" value="${esc(p.link)}" maxlength="120" placeholder="${esc(T('ma nièce'))}"></label></div>
                <label class="trm-f"><span>${esc(T('Comment la joindre'))}</span><textarea data-tm="contact" rows="2" maxlength="600" placeholder="${esc(T('adresse, téléphone, courriel…'))}">${esc(p.contact)}</textarea></label>
                <p class="ui-hint">🔒 ${esc(T('Reste dans ta généalogie, sur cet ordinateur : jamais envoyé, jamais dans un export.'))}</p></section>
            <section class="maintenance-panel tm-step"><h3>2. ${esc(T('Ce que contient le paquet'))}</h3>
                <label class="ui-toggle"><input type="checkbox" data-tm="no_living"${p.no_living ? ' checked' : ''}><i></i>🔒 ${esc(T('Sans les vivants (conseillé)'))}</label>
                <p class="ui-hint">${pc(T('le paquet peut circuler dans la famille sans exposer personne'), T('les branches récentes sont anonymes'))}</p>
                <p class="ui-hint">${esc(T('Range tous les fichiers dans un même dossier, sur une clé ou un disque : chaque bouton en fabrique un.'))}</p>
                <ul class="tm-parts">${PARTS().map(partRow).join('')}</ul></section>
            <section class="maintenance-panel tm-step"><h3>3. ${esc(T('Où le déposer ?'))} <small class="muted">${esc(T('(conseils seulement : rien n’est envoyé)'))}</small></h3>
                <div class="tm-depots">${DEPOTS().map(([k, ico, t, adv]) => `<label class="tm-depot"><input type="radio" name="tm-depot" value="${k}" data-tm-depot${p.depot === k ? ' checked' : ''}> <span><b>${ico} ${esc(t)}</b><small>${esc(adv)}</small></span></label>`).join('')}</div>
                <label class="trm-f"><span>${esc(T('Où est rangé le paquet (et ses copies)'))}</span><input data-tm="where" value="${esc(p.where)}" maxlength="300" placeholder="${esc(T('une clé dans le secrétaire, une copie chez Paul'))}"></label></section>
            <section class="maintenance-panel tm-step"><h3>4. ${esc(T('Ranger, et se le rappeler'))}</h3>
                <div class="page-actions"><button type="button" class="button" data-tm-do="done">✓ ${esc(T('J’ai rangé le paquet'))}</button></div>
                <label class="ui-toggle"><input type="checkbox" data-tm="reminder"${p.reminder ? ' checked' : ''}><i></i>🗓 ${esc(T('Me rappeler de refaire le paquet dans un an'))}</label>
                <p class="ui-hint">${esc(T('Un rappel ordinaire dans tes Rappels, ajouté quand tu cliques « J’ai rangé le paquet ».'))}</p></section>
            <details class="maintenance-panel tm-adv"><summary>⚙️ ${esc(T('Réglages avancés ▸'))}</summary>
                <label class="trm-f"><span>${esc(T('Un mot personnel pour la lettre'))}</span><textarea data-tm="note" rows="4" maxlength="4000">${esc(p.note)}</textarea></label>
                <label class="ui-toggle"><input type="checkbox" data-tm="name_in_readme"${p.name_in_readme ? ' checked' : ''}><i></i>${esc(T('Écrire son nom dans le LISEZ-MOI'))}</label>
                <p class="ui-hint">${pc(T('on sait tout de suite à qui est le paquet'), T('le LISEZ-MOI peut circuler : son nom aussi'))}</p></details>
            <section class="maintenance-panel tm-step"><h3>💾 ${esc(T('Sur une clé USB, sans installer'))}</h3>
                <p>${esc(T('L’app de bureau peut tourner depuis une clé, avec tes données dessus : pratique chez un cousin.'))}</p>
                <div class="page-actions"><button type="button" class="button secondary" data-tm-do="usb">💾 ${esc(T('Préparer une clé USB'))}</button></div></section>
            ${ext.gia ? `<section class="maintenance-panel tm-step"><h3>🕊️ ${esc(T('Préparer l’après'))}</h3><p>${esc(T('Tes comptes en ligne, tes volontés, tes directives anticipées, les papiers importants : ce que tes proches auront besoin de savoir.'))}</p>
                <div class="page-actions"><button type="button" class="button secondary" data-gia-go="preparer_apres:digital">🗝️ ${esc(T('Mon héritage numérique'))}</button><button type="button" class="button secondary" data-gia-go="preparer_apres:funeral">🕊️ ${esc(T('Mes volontés funéraires'))}</button></div></section>` : ''}</section>`;
        const root = ws.querySelector('[data-tm-page]');
        root.addEventListener('input', e => { if (e.target.closest('[data-tm]')) scheduleSave(root); });
        root.addEventListener('change', e => {
            const t = e.target;
            if (t.matches('[data-tm="no_living"]')) {
                root.querySelector('[data-tm-backup-warn]').hidden = !t.checked;
                const b = root.querySelector('[data-tm-part="backup"]'); if (t.checked && b) b.checked = false; // la sauvegarde complète garde les vivants : décochée
            }
            if (t.matches('[data-tm], [data-tm-part], [data-tm-depot]')) scheduleSave(root);
        });
        root.addEventListener('click', async e => {
            const b = e.target.closest('[data-tm-do]'); if (!b) return;
            const cur = readPlan(root), k = b.dataset.tmDo;
            if (k === 'gedzip') {
                e.preventDefault();
                const params = {format: 'gedzip', share: cur.no_living ? '1' : '0', living: 'anon'};
                try {
                    const est = await fetch(exportUrl('export_plus', {...params, estimate: '1'}), {credentials: 'same-origin'}).then(x => x.json());
                    if (est.error) throw new Error(est.error);
                    if (est.too_big) throw new Error(T('Les médias font plus de 4 Go : fais plutôt une sauvegarde complète.'));
                    const a = document.createElement('a'); a.href = exportUrl('export_plus', params); a.download = ''; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
                    toast(T('⤓ GedZip : {p} personnes, {m} médias.', {p: est.persons || 0, m: est.media || 0}));
                } catch (err) { toast(err.message, 'error'); }
            } else if (k === 'backup-pw' || k === 'book') {
                goPage('export');
                setTimeout(() => document.querySelector(k === 'book' ? '.h-book' : '#protected-backup-form')?.scrollIntoView({block: 'center'}), 400);
            } else if (k === 'objects') {
                if (ext.tresors?.open) ext.tresors.open('objets-famille'); else A().setModule?.('tresors');
            } else if (k === 'readme') saveFile('LISEZ-MOI.html', readmeHtml(cur));
            else if (k === 'readme-see') { const w = window.open('', '_blank', 'noopener'); if (w) { w.document.write(readmeHtml(cur)); w.document.close(); } else saveFile('LISEZ-MOI.html', readmeHtml(cur)); }
            else if (k === 'letter') { if (UI().printDocument) UI().printDocument(letterHtml(cur), {title: T('Lettre — ma généalogie')}); }
            else if (k === 'usb') ext.openPortableGuide();
            else if (k === 'done') {
                const before = plan.last_made || ''; b.disabled = true; // double clic : un seul rappel
                try {
                    const res = await post('transm_done', {}); plan = res.plan;
                    let remId = 0;
                    if (cur.reminder) {
                        const d = new Date(); d.setFullYear(d.getFullYear() + 1);
                        try { const rr = await post('save_standalone_reminder', {title: T('🕊 Refaire le paquet de ma généalogie'), notes: T('Réglages → 🕊 Transmettre ma généalogie.'), reminder_mode: 'on', reminder_due_at: new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), reminder_category: 'autre'}); remId = Number(rr?.id || rr?.result?.id || 0); } catch (_) {}
                    }
                    undoToast(cur.reminder ? T('🕊 Paquet noté, rappel dans un an.') : T('🕊 Paquet noté.'), {icon: '🕊', undo: async () => { await post('transm_done', {undo: before}); if (remId) { try { await post('delete_standalone_reminder', {id: remId}); } catch (_) {} } if (S().module === 'maintenance' && S().maintenanceTab === 'transmettre') ext.maintenance.transmettre(++S().workspaceToken); }});
                    ext.maintenance.transmettre(++S().workspaceToken);
                } catch (err) { b.disabled = false; toast(err.message, 'error'); }
            }
        });
    };

    /* ═══════════ 💾 Préparer une clé USB ═══════════ */
    ext.openPortableGuide = async () => {
        let st = {portable: false}; try { st = await api('portable_status'); } catch (_) {}
        const desktop = !!window.lcnda;
        const steps = [
            T('Copie sur la clé le programme de l’app, dans la version de l’ordinateur où tu la brancheras (Windows : le fichier « …-windows-x64-portable.exe », un seul fichier sans installation ; Mac ou Linux).'),
            T('À côté du programme, sur la clé, pose le fichier « portable.txt » (bouton ci-dessous) ou crée un dossier vide « LCNDA-donnees ».'),
            T('Ici : Réglages → Exporter (GEDCOM, PDF…) → « Sauvegarde complète », protégée par un mot de passe ; copie le .zip sur la clé.'),
            T('Lance l’app depuis la clé, puis écran de démarrage → « Importer un fichier » → ce .zip. Tes données restent alors sur la clé.'),
            T('Avant de débrancher la clé : quitte l’app, puis éjecte la clé proprement.'),
        ];
        const body = `<div class="tm-usb">
            ${st.portable ? notice('ok', T('L’app tourne en ce moment depuis une clé : tes données sont dans le dossier « {f} », à côté du programme.', {f: st.folder || 'LCNDA-donnees'})) : ''}
            ${st.refused ? notice('warn', T('Le dossier « {f} » à côté du programme ne peut pas être écrit (clé verrouillée ou protégée) : tes données sont pour l’instant sur cet ordinateur.', {f: st.refused})) : ''}
            ${st.exe && !st.portable && !st.refused ? notice('info', T('Tu utilises la version portable, mais sans « portable.txt » à côté d’elle : tes données sont sur cet ordinateur. Pose le fichier ci-dessous à côté du .exe, puis relance l’app.')) : ''}
            ${!desktop ? notice('info', T('Le mode portable concerne l’app de bureau (Windows, Mac, Linux).')) : ''}
            <ol class="tm-usb-steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
            <p>${pc(T('rien à installer chez le cousin, ta généalogie dans la poche'), T('une clé se perd et s’abîme : garde aussi une sauvegarde ailleurs'))}</p>
            ${notice('warn', T('Une clé se perd : protège ta sauvegarde par un mot de passe, ou ta généalogie (🔐 Mot de passe de cette généalogie).'))}
            ${notice('warn', T('N’ouvre pas la même généalogie sur deux ordinateurs en même temps : l’app le voit (« Généalogie ouverte ailleurs ») et te prévient. Pour travailler à deux endroits : « 🔄 Deux ordinateurs ».'))}
            <details class="tm-adv"><summary>⚙️ ${esc(T('Réglages avancés ▸'))}</summary><p class="ui-hint">${esc(T('Mac : une app lancée depuis une clé peut être bloquée la première fois ; clic droit sur l’app → « Ouvrir ». Windows : la version « portable » (un seul .exe) se met directement sur la clé.'))}</p></details>
            <div class="page-actions"><button type="button" class="button" data-tm-usb="txt">⤓ portable.txt</button><button type="button" class="button secondary" data-tm-usb="export">↗ ${esc(T('Exporter (GEDCOM, PDF…)'))}</button><button type="button" class="button secondary" data-tm-usb="sync">🔄 ${esc(T('Deux ordinateurs'))}</button></div></div>`;
        const onOpen = dl => dl.addEventListener('click', e => {
            const b = e.target.closest('[data-tm-usb]'); if (!b) return;
            if (b.dataset.tmUsb === 'txt') { saveFile('portable.txt', T('Ce fichier, posé à côté du programme de l’app « Carnet numérique des ancêtres », la fait tourner en mode portable : toutes les données vont dans le dossier « LCNDA-donnees », à côté de lui.') + '\n', 'text/plain'); return; }
            dl.close?.(); dl.closest('dialog')?.close(); goPage(b.dataset.tmUsb);
        });
        if (ext.openDialog) ext.openDialog({eyebrow: T('SUR UNE CLÉ USB'), title: `💾 ${T('Préparer une clé USB')}`, body, submitLabel: 'Fermer', onOpen, onSubmit: () => true});
    };

    /* les chemins vers la page : Sauvegarde automatique (« Autres protections ») et Exporter (GEDCOM, PDF…) */
    ext.exportPanels.push(() => kiosk() ? '' : `<section class="maintenance-panel tm-export"><h3>🕊 ${esc(T('Transmettre ma généalogie'))}</h3>
        <p>${esc(T('Un assistant pas à pas : qui reprendra tes recherches, un paquet qui durera (GEDCOM, photos, livre en PDF/A, LISEZ-MOI), une lettre, l’idée d’un dépôt.'))}</p>
        <div class="page-actions"><button type="button" class="button secondary" data-tm-open>🕊 ${esc(T('Ouvrir l’assistant'))}</button><button type="button" class="button secondary" data-tm-usb-open>💾 ${esc(T('Préparer une clé USB'))}</button></div></section>`);
    document.addEventListener('click', e => {
        if (e.target.closest?.('[data-tm-open]')) { e.preventDefault(); goPage('transmettre'); }
        else if (e.target.closest?.('[data-tm-usb-open]')) { e.preventDefault(); ext.openPortableGuide(); }
    });
})();
